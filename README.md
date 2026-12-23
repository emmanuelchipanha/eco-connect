# ECO CONNECT — Hisa Eco Save & Credit

React + TypeScript + Vite application connected to the existing Supabase project.

## Run locally

1. Install Node.js (current LTS).
2. Run `npm install`.
3. Create a local `.env` using `.env.example` and enter the existing `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Do not commit `.env` to GitHub. Keep the same Vercel environment variables already configured for the live project.
4. Run `npm run dev`.
5. For a production build, run `npm run build`.

Never put a Supabase `service_role` or secret key in the browser application. The app uses the public publishable/anon key and Supabase Row Level Security.

## Excel workbook import

The Administration page includes an `.xlsx` uploader for the latest **Credit and Savings Registry - WCS** workbook. It expects these six sheet names:

- `Users`
- `Deposits`
- `Loans`
- `Reports`
- `Bank Accounts`
- `Bank Transactions`

The importer reads the workbook in the browser without adding a third-party Excel package. It previews the workbook, then allows a `SYSTEM_ADMIN` to confirm import. It maps Excel fields into the existing `eco_*` tables; it does not create a new database or delete existing records.

Import behaviour:

- `Users`: matches members by `Member ID`; updates identity/group and opening snapshot fields. `Initial Deposit` is used for opening savings. `Amount Deposited` is not imported because detailed deposit rows are imported separately.
- `Deposits`: uses `Deposit ID` as `transaction_id`; existing IDs are updated instead of inserted again.
- `Loans`: uses `Loan ID` as `transaction_id`; existing IDs are updated instead of inserted again. `Reason for Loan` maps to `loan_reason`.
- `Bank Accounts`: matches by bank name + account number; signatory names are saved in `account_holder`.
- `Bank Transactions`: matches existing rows by account, date, type and amount before inserting.
- `Reports`: not imported; reports should be calculated from live database records. Formula errors in the workbook's Reports sheet are therefore not copied into the system.

The import is performed as a sequence of Supabase operations, not one database transaction. If a permission or validation error interrupts an import, correct the cause and re-run the same workbook; member IDs and transaction IDs are used to avoid re-creating the same records. Review the import summary and database records after each import.

## Existing workflows retained

Dashboard, groups, members, savings/repayments, loans, loan applications, SMS queue, banking, CSV reports, login and role-based access remain in the application.

## AI VSLA Data Analyst (new)

The sidebar now includes **AI VSLA Data Analyst**. It can answer questions about the current ECO CONNECT data using aggregated statistics limited to the signed-in user's permitted groups. It can also summarize an additional `.xlsx` workbook in the browser and submit sheet-level numeric aggregates and category counts for analysis.

### One-time AI setup

1. Create an AI Gateway key in the Vercel AI Gateway dashboard. The AI feature will show a setup message until the server-side secret is configured.
2. Set it in Supabase Edge Function secrets (server-side only):

   `supabase secrets set AI_GATEWAY_API_KEY=YOUR_KEY`

3. Optional model override:

   `supabase secrets set AI_GATEWAY_MODEL=provider/model-slug`

4. Deploy the function:

   `supabase functions deploy eco-ai-analyst`

The default model is `openai/gpt-4.1-mini` (verified in the current Vercel AI Gateway model catalog). You can change it by setting `AI_GATEWAY_MODEL` to another exact `provider/model` ID from the catalog. AI calls are made by the Supabase Edge Function, never directly from the browser. The function checks the caller's Supabase session and active `eco_profiles` record. It is read-only and does not update financial records. For more detail, see `supabase/functions/eco-ai-analyst/README.md`.

**Privacy:** The live database context contains aggregated statistics only, not member names, phone numbers, emails or bank account numbers. Uploaded workbook analysis is summarized locally and excludes sample records; columns that appear to contain personal identifiers are redacted in category summaries. Do not upload confidential or personally identifying data unless your organisation has approved that processing.

AI analysis is decision support. Verify important calculations against the official workbook/database before making financial or programme decisions.

## Pending review + Google Forms + SMS
See `ECO_CONNECT_PENDING_GOOGLE_FORMS_SMS_SETUP_SW.md` before deploying. Apply the SQL migration and configure Edge Function secrets/provider before enabling live intake or SMS.
