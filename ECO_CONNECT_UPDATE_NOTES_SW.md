# ECO CONNECT – Maboresho ya UI, chati, logo na wasifu

Toleo hili limejengwa juu ya `ECO_CONNECT_DATE_PICKER_ONLY_UPDATE.zip`. Mabadiliko yaliyoongezwa:

- Sehemu ya kuandika maswali ya AI sasa ina background nyeupe, maandishi meusi na placeholder yenye contrast nzuri hata kama kompyuta iko Dark Mode.
- Chati za SVG kwenye Dashboard (akiba kwa kikundi, muundo wa wanachama, na mwenendo wa amana/mikopo) zina vitufe vya kunakili picha na kupakua PNG.
- Mwonekano wa chati umeboreshwa kwa vitufe vinavyoonekana vizuri na mpangilio unaojirekebisha kwenye simu.
- SYSTEM_ADMIN anaweza kupakia, kubadilisha au kuondoa logo ya mfumo.
- Mtumiaji anaweza kubadilisha jina, simu na picha ya wasifu. Usajili wa mtumiaji mpya una sehemu ya kuchagua picha; picha hutumwa pamoja na ombi la Edge Function na huunganishwa kwenye wasifu baada ya akaunti kuundwa.

## Hatua ya lazima ya Supabase kabla ya kutumia logo/picha

1. Fungua Supabase Dashboard → SQL Editor.
2. Fungua faili `supabase/migrations/20261222_eco_connect_branding_profiles.sql`.
3. Copy SQL yote, ibandike SQL Editor na ubonyeze Run mara moja.
4. Hakikisha SQL imekamilika bila error.

Migration inaongeza `avatar_url` kwenye `eco_profiles`, jedwali `eco_system_settings`, bucket `eco-assets`, na RLS policies zake. Haifuti wala kubadilisha rekodi za wanachama, akiba, mikopo au miamala.

## Muhimu kuhusu picha wakati wa kusajili akaunti

Frontend inatuma `avatar_url` kwenye Supabase Edge Function `eco-admin-create-user`, kisha inajaribu kusasisha wasifu ulioundwa kwa kutumia `username` (email). Kama Edge Function yako ina validation inayokataa field za ziada, au haijazi `username` kwa email, sehemu hii itahitaji marekebisho madogo kwenye Edge Function. Usibadilishe Edge Function iliyopo bila kuikagua kwanza.

## Build / deployment

Mabadiliko ya TypeScript/JSX yamekaguliwa kwa parser na hakuna syntax diagnostics. `npm run build` haikuweza kuthibitishwa kwenye mazingira haya kwa sababu utegemezi wa npm haukukamilika kupakuliwa (aina za `vite/client`, `node` na `react` hazikuwepo). Kagua build kwenye Codespaces kabla ya ku-deploy: `npm ci` kisha `npm run build`.

Hakuna Supabase data iliyofutwa au kuingizwa upya na ZIP hii.

## Marekebisho ya ziada ya lugha (22 Desemba 2026)
- Chaguo la Kiswahili/English sasa linahifadhiwa kwenye kivinjari baada ya kubadilisha ukurasa au kufungua tena mfumo.
- Majina ya menyu yaliyokuwa yamebaki kwa Kiingereza kwenye Kiswahili yameboreshwa.
- Muhtasari wa Excel unaonyesha majina ya laha na vichwa vya safu kwa lugha iliyochaguliwa bila kubadilisha majina halisi ya columns yanayotumiwa na import.
- Majina ya wanachama, vikundi, thamani za fedha na maudhui halisi ya workbook hayatafsiriwi, ili kuepusha kubadilisha data rasmi.
- Tafsiri za maandishi mengine yaliyobaki kwenye baadhi ya kurasa zinahitaji ukaguzi wa mwisho wa mfumo mzima baada ya kupakia build hii.
