# ECO CONNECT — Pending Review, Google Forms na SMS

## Kilichoongezwa kwenye project
- Ukurasa mpya wa **Uhakiki wa taarifa / Pending review**.
- Amana/hisa na utoaji wa fedha unaoingizwa kwenye app huwekwa Pending badala ya kuingia moja kwa moja kwenye ledger.
- Mikopo inayowasilishwa kupitia fomu ya app huwekwa Pending.
- Google Forms webhook huingiza submissions kwenye jedwali hilo hilo la Pending.
- Approval function huandika DEPOSIT/SHARE/WITHDRAWAL kwenye `eco_monthly_transactions` na LOAN_DISBURSEMENT kwenye `eco_loan_register`.
- Ujumbe wa uthibitisho hutengenezwa baada ya approval. Kwa mkopo tarehe ya mwisho huhesabiwa miezi 6 kutoka `loan_date`.
- SMS hutumwa tu ikiwa mwanachama ametoa ridhaa (`consent=true`) na gateway secrets zimewekwa.

## Muhimu: usi-deploy kabla ya migration
1. Fungua Supabase SQL Editor.
2. Tekeleza faili `supabase/migrations/20261223_pending_intake_approval.sql`.
3. Hakikisha jedwali `eco_members` lina `phone_number`, na `eco_sms_outbox` lina columns zinazotumika na project (sms_id, member_id, group_id, phone_number, sms_type, reference_id, message_body, consent_confirmed, created_by). Ikiwa schema yenu inatofautiana, rekebisha migration/function kulingana na schema halisi kwanza.
4. Deploy Edge Functions: `eco-google-form-webhook`, `eco-review-submission`, `eco-send-sms`.

## Supabase secrets
Weka kupitia Supabase Dashboard → Edge Functions → Secrets:
- `GOOGLE_FORM_WEBHOOK_SECRET`: secret ndefu ya kubahatisha.
- `SMS_API_URL`: endpoint ya provider wenu.
- `SMS_API_TOKEN`: API token ya provider.
- `SMS_SENDER_ID`: jina la mtumaji lililoidhinishwa, mfano ECO CONNECT.

**SMS gateway haijachaguliwa ndani ya ZIP.** `eco-send-sms` ina adapter ya kawaida inayotuma JSON `{to, from, message, client_reference}`. Lazima ibadilishwe kulingana na API rasmi ya provider wa Tanzania kabla ya kutuma SMS halisi. Sender ID `ECO CONNECT` lazima iidhinishwe na provider; haiwezi kulazimishwa na app.

## Google Form
Form iwe na headers hizi (majina ya maswali ya Google Form yaendane nazo):
- `member_code`
- `group_name`
- `type` (DEPOSIT, SHARE, WITHDRAWAL, LOAN_DISBURSEMENT, LOAN_REPAYMENT, LOAN_APPLICATION)
- `amount`
- `date` (YYYY-MM-DD inapendekezwa)
- `phone_number`
- `consent` (Yes/No)
- `collector_name`
- `receipt_url`
- `notes`

Katika Apps Script ya Google Form, ongeza `google-apps-script/Code.gs`, kisha weka Script Properties:
- `ECO_WEBHOOK_URL` = `https://YOUR_PROJECT.supabase.co/functions/v1/eco-google-form-webhook`
- `ECO_FORM_SECRET` = thamani ileile ya `GOOGLE_FORM_WEBHOOK_SECRET`

Tengeneza installable trigger ya function `onFormSubmit` kwa event **From form → On form submit**. Test kwa record moja.

## Uhakiki na SMS
- Manager/WCS staff huona Pending na anaweza Approve au Reject.
- Approval huingiza ledger na kuunda SMS outbox ikiwa ridhaa na namba ya simu vipo.
- Bila gateway secrets, SMS haitatumwa; ujumbe utabaki kwenye outbox kwa ajili ya setup/testing.
- Mfumo huu haujapewa credentials za SMS provider, hivyo usidhani SMS halisi zinafanya kazi mpaka API ya provider iwe imeunganishwa na kupimwa.

## Loan reminders
Muda wa mkopo huhesabiwa miezi 6 kuanzia tarehe ya kupokea mkopo. Ratiba ya kutuma reminders za kabla ya tarehe ya mwisho inahitaji scheduler/cron na uthibitisho wa source sahihi ya salio la mkopo/marejesho katika database yenu. Haijawezeshwa moja kwa moja katika package hii ili kuepuka kutuma kiasi kisicho sahihi.

## Build
```bash
npm ci
npm run build
```
Kisha tumia GitHub/Vercel baada ya migration na Edge Functions kukamilika.

## Kazi zinazohitaji uthibitisho kabla ya production
- Package hii ni hatua ya kuunganisha intake/approval; haijathibitishwa dhidi ya Supabase schema halisi ya project yenu kwa sababu schema dump/credentials hazipo hapa.
- Build haikuweza kuendeshwa kwenye mazingira haya: archive ya awali ilikuwa na `node_modules` tupu/za sehemu, na dependency install haikukamilika. Endesha `npm ci && npm run build` kwenye Codespaces kabla ya commit.
- Loan application na loan repayment zimeainishwa kwenye Google webhook, lakini approval processor kwa sasa inakubali deposit/share/withdrawal/loan disbursement tu. Usitume aina hizo mbili kutoka Form mpaka ledger schema na approval workflow zake ziongezwe.
- Vikumbusho vya moja kwa moja vya mkopo kabla ya due date havijawezeshwa bado; vinahitaji ratiba ya cron na field/ledger ya salio la sasa la mkopo ili SMS isiseme kiasi kisicho sahihi.
