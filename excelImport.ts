export type ExcelSheet = { name: string; rows: Record<string, any>[] };

function columnIndex(cellRef: string): number {
  const letters = cellRef.replace(/[0-9]/g, '');
  let n = 0;
  for (const char of letters) n = n * 26 + char.charCodeAt(0) - 64;
  return Math.max(0, n - 1);
}

async function unzipEntries(file: File): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('Faili hii si Excel .xlsx halali.');
  const count = view.getUint16(eocd + 10, true);
  let cursor = view.getUint32(eocd + 16, true);
  const entries = new Map<string, Uint8Array>();
  for (let i = 0; i < count; i++) {
    if (view.getUint32(cursor, true) !== 0x02014b50) throw new Error('Muundo wa Excel haujasomeka.');
    const method = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const name = new TextDecoder().decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const compressed = bytes.slice(dataStart, dataStart + compressedSize);
    let output: Uint8Array;
    if (method === 0) output = compressed;
    else if (method === 8) {
      if (typeof DecompressionStream === 'undefined') throw new Error('Browser yako haiwezi kusoma Excel hii. Tumia Chrome ya sasa.');
      const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream('deflate-raw' as CompressionFormat));
      output = new Uint8Array(await new Response(stream).arrayBuffer());
    } else throw new Error(`Excel compression method ${method} haitumiki.`);
    entries.set(name, output);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function xmlDoc(entries: Map<string, Uint8Array>, path: string): Document {
  const data = entries.get(path);
  if (!data) throw new Error(`Excel sheet haijapatikana: ${path}`);
  return new DOMParser().parseFromString(new TextDecoder().decode(data), 'application/xml');
}

function firstChildByName(element: Element, name: string): Element | null {
  return Array.from(element.getElementsByTagName('*')).find(child => child.localName === name) || null;
}

function elementsByName(element: Document | Element, name: string): Element[] {
  return Array.from(element.getElementsByTagName('*')).filter(child => child.localName === name);
}

function cellValue(cell: Element, shared: string[]): any {
  const type = cell.getAttribute('t');
  if (type === 'inlineStr') return firstChildByName(cell, 'is')?.textContent || '';
  const raw = firstChildByName(cell, 'v')?.textContent ?? '';
  if (type === 's') return shared[Number(raw)] ?? '';
  if (type === 'b') return raw === '1';
  if (type === 'str' || type === 'e') return raw;
  if (raw === '') return '';
  const n = Number(raw);
  return Number.isFinite(n) ? n : raw;
}

export async function readExcelWorkbook(file: File): Promise<ExcelSheet[]> {
  const entries = await unzipEntries(file);
  const workbook = xmlDoc(entries, 'xl/workbook.xml');
  const rels = xmlDoc(entries, 'xl/_rels/workbook.xml.rels');
  const relMap = new Map<string, string>();
  elementsByName(rels, 'Relationship').forEach(rel => {
    const id = rel.getAttribute('Id');
    const target = rel.getAttribute('Target');
    if (id && target) relMap.set(id, target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//, '')}`);
  });
  const sharedDoc = entries.has('xl/sharedStrings.xml') ? xmlDoc(entries, 'xl/sharedStrings.xml') : null;
  const shared = sharedDoc ? elementsByName(sharedDoc, 'si').map(si => si.textContent || '') : [];
  const sheets: ExcelSheet[] = [];
  for (const sheet of elementsByName(workbook, 'sheet')) {
    const name = sheet.getAttribute('name') || 'Sheet';
    const relationId = sheet.getAttribute('r:id') || sheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') || '';
    const path = relMap.get(relationId);
    if (!path) continue;
    const doc = xmlDoc(entries, path);
    const grid: any[][] = [];
    elementsByName(doc, 'row').forEach(row => {
      const values: any[] = [];
      Array.from(row.children).filter(cell => (cell as Element).localName === 'c').forEach(cell => { const item = cell as Element; values[columnIndex(item.getAttribute('r') || 'A1')] = cellValue(item, shared); });
      grid.push(values);
    });
    const headerIndex = grid.findIndex(row => row.some(value => String(value ?? '').trim() !== ''));
    if (headerIndex < 0) { sheets.push({ name, rows: [] }); continue; }
    const headers = (grid[headerIndex] || []).map(v => String(v ?? '').trim());
    const rows = grid.slice(headerIndex + 1).map(values => {
      const row: Record<string, any> = {};
      headers.forEach((header, index) => { if (header) row[header] = values[index] ?? ''; });
      return row;
    }).filter(row => Object.values(row).some(value => value !== '' && value != null));
    sheets.push({ name, rows });
  }
  return sheets;
}

export function excelDate(value: any): string | null {
  if (value == null || value === '') return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  if (typeof value === 'number' && value > 20000 && value < 80000) {
    const date = new Date(Date.UTC(1899, 11, 30) + value * 86400000);
    return date.toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  const dmy = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

export function excelNumber(value: any): number {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : 0;
  const n = Number(String(value ?? '').replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? Math.round(n) : 0;
}
