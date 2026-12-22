# ECO CONNECT — maboresho ya muundo wa Excel

## Mpangilio wa menyu

Menyu kuu sasa imepangwa kufuata workbook ya Credit and Savings Registry:

1. Muhtasari (umeachwa kama ulivyokuwa)
2. Users — muhtasari wa wanachama na jedwali la wanachama kwa vikundi
3. Deposits — amana na marejesho
4. Loans — mikopo
5. Reports — ripoti zinazochaguliwa kwa aina, kikundi na tarehe
6. Bank Registration — usajili wa akaunti za benki
7. Bank Transactions — miamala ya benki

Vikundi, maombi ya mikopo, SMS, AI Analyst na Usimamizi vimebaki kama sehemu za ziada.

## Ripoti

Ripoti sasa ina aina hizi: muhtasari wa fedha, Users/wanachama, Deposits, Loans na Bank Transactions. Mtumiaji anaweza kuchagua kikundi kimoja au vikundi vyote vinavyoonekana kwa ruhusa za akaunti, na kuweka tarehe ya kuanzia na mwisho kwa taarifa za miamala. Ripoti za miamala zinaweza kupakuliwa CSV.

## Majina yanayojirudia

Ulinganishaji wa wanachama wakati wa Excel import unatumia mpangilio huu:

1. Member ID ya sasa
2. Old Member ID
3. Jina kamili + kikundi + jinsia + kijiji + elimu + shughuli kuu, pale tu matokeo yanapokuwa ya kipekee

Majina yanayofanana peke yake hayatoshi kuunganisha watu. Hii ni muhimu kwa sababu workbook ina watu wawili wenye jina `MARYAM HAJI SALIM` ndani ya WEMA HAUOZI, lakini wana Member ID na taarifa tofauti. Mfumo haupaswi kuwachanganya.

## AI Analyst

AI sasa inaelekezwa kutumia ECO CONNECT live database kama chanzo kikuu cha takwimu za sasa. Uploaded workbook ni nyenzo ya ziada ya kulinganisha tu; haipaswi kuongezwa juu ya takwimu za database au kuchukua nafasi ya data mpya. Vielelezo vya AI vinatokana moja kwa moja na takwimu za sasa za database na vimetenganishwa na maelezo ya AI.

## Usalama wa data

- Muhtasari na ripoti zinafuata ruhusa za vikundi vya akaunti iliyoingia.
- Hakuna taarifa binafsi za wanachama zinazopelekwa kwa AI.
- Import haifuti historia ya miamala, mikopo au akaunti za benki.
- Rekodi zinazokosekana kwenye Users sheet zinaweza kuwekwa EXITED tu pale ulinganishaji wote wa Users sheet umefanikiwa; hakiki matokeo ya import kabla ya kuendelea.

## Hatua za kupeleka mabadiliko

1. Pakia/replace mafaili ya mradi kwa yaliyomo kwenye ZIP hii kwenye GitHub.
2. Endesha `npm ci` kisha `npm run build`.
3. Commit na push mabadiliko ili Vercel ijenge upya frontend.
4. Kwa mabadiliko ya maelekezo ya AI, deploy upya Supabase Edge Function `eco-ai-analyst`.
5. Hakuna SQL migration mpya iliyoongezwa kwenye update hii.

**Muhimu:** Huu ni update ya code. Haufanyi mabadiliko kwenye database ya moja kwa moja mpaka code mpya ipelekwe na import ya workbook ithibitishwe na SYSTEM_ADMIN.
