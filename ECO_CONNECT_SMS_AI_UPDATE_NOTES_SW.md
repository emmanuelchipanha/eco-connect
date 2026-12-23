# ECO CONNECT — SMS na AI Analyst Update

## Maboresho yaliyomo

### SMS
- Kuchagua mwanachama na aina ya SMS kunatengeneza rasimu ya ujumbe.
- Template ya ukumbusho wa mkopo inachukua mkopo wa mwisho, tarehe ya mwisho ya miezi sita, kiasi cha mikopo kilichorekodiwa na marejesho yaliyorekodiwa kwenye Master Data.
- Template ya mkopo, uthibitisho wa muamala na ombi la mkopo zimeongezwa.
- Rasimu inaweza kuhaririwa kabla ya kuwekwa kwenye `eco_sms_outbox`.
- Ujumbe unaowekwa kwenye outbox bado haujatumwa moja kwa moja.

### AI Analyst
- Copy ya jibu la AI imehifadhiwa.
- Pakua ripoti ya maandishi (TXT) imeongezwa.
- Chati za sasa zinaweza kunakiliwa au kupakuliwa kama PNG; canvas hutengenezwa kwa background nyeupe ili kuzuia picha nyeusi.
- Print / Save as PDF hutumia print dialog ya browser.

## Muhimu kabla ya SMS kuwa automatic kabisa

Hii ZIP haiwashi utumaji wa SMS kwa kampuni yoyote bila taarifa za provider. Ili kutuma SMS halisi tunahitaji:
1. Jina la SMS gateway/provider inayotumiwa na WCS au mnayotaka kutumia.
2. API credentials zitunzwe kwenye Supabase Edge Function Secrets (si kwenye frontend wala GitHub).
3. Edge Function ya dispatcher na scheduled/trigger workflow iunganishwe na `eco_sms_outbox`.
4. Google Forms ziunganishwe kwa webhook/Apps Script inayotuma event iliyothibitishwa kwenda endpoint salama ya ECO CONNECT.

Usiweke API key, password au service-role key ndani ya ZIP, GitHub au frontend.

## Kuthibitisha

Baada ya kuunganisha ZIP kwenye project:

```bash
npm ci
npm run build
```

Kisha jaribu SMS template kwa mwanachama mwenye taarifa sahihi za mkopo na marejesho. Hakiki kiasi na tarehe dhidi ya rekodi rasmi kabla ya kutuma ujumbe kwa wanachama.
