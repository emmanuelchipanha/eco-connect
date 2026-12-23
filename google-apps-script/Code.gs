/** ECO CONNECT Google Forms -> Supabase pending queue.
 * Set Script Properties: ECO_WEBHOOK_URL and ECO_FORM_SECRET.
 * Form headers expected: member_code, group_name, type, amount, date, phone_number, consent, collector_name, receipt_url, notes.
 */
function onFormSubmit(e) {
  const props = PropertiesService.getScriptProperties();
  const url = props.getProperty('ECO_WEBHOOK_URL');
  const secret = props.getProperty('ECO_FORM_SECRET');
  if (!url || !secret) throw new Error('Set ECO_WEBHOOK_URL and ECO_FORM_SECRET in Script Properties first.');
  const values = e.namedValues || {};
  const get = (key) => (values[key] && values[key][0] ? String(values[key][0]).trim() : '');
  const payload = {
    submission_ref: 'GF-' + Utilities.getUuid(),
    member_code: get('member_code'), group_name: get('group_name'), type: get('type').toUpperCase(),
    amount: Number(get('amount')), date: get('date'), phone_number: get('phone_number'),
    consent: ['yes','ndiyo','true','1'].includes(get('consent').toLowerCase()),
    collector_name: get('collector_name'), receipt_url: get('receipt_url'), notes: get('notes')
  };
  const response = UrlFetchApp.fetch(url, {method:'post', contentType:'application/json', payload:JSON.stringify(payload), headers:{'x-eco-form-secret':secret}, muteHttpExceptions:true});
  const code = response.getResponseCode();
  if (code < 200 || code >= 300) throw new Error('ECO CONNECT webhook failed (' + code + '): ' + response.getContentText());
}
