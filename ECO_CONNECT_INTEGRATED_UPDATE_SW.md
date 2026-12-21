# ECO CONNECT — Integrated update

This ZIP combines the latest user-registration update with AI VSLA Data Analyst, Excel import, reports, and dashboard chart improvements.

## Included updates
- Modern Light Professional Fintech dashboard styling.
- Dashboard KPI cards, savings-by-group chart, member gender donut, loan/repayment indicators, and monthly deposits-vs-loans trend chart based on dated database records.
- AI VSLA Data Analyst and reports from the existing chart/AI package.
- Latest WCS Staff / Group Leader registration form and secure `eco-admin-create-user` Edge Function.
- Excel import matching by Member ID, Old Member ID, and unique name/group fallback.
- After a successful full Users-sheet match, members absent from the latest uploaded `Users` sheet are marked `EXITED` and hidden from the active Members list. Their savings, loan, and transaction history is retained. If any Users rows cannot be safely matched, the importer skips this deactivation step and reports a warning.
- Existing database schema, login, roles, and history are retained. No database reset or destructive deletion is included.

## Deploy steps
1. Extract this ZIP into a clean project folder or copy its project files over the existing project. Keep your existing `.env` values; do not replace them with example values.
2. Run `npm ci` then `npm run build`.
3. Push the frontend files to GitHub `main` for Vercel deployment.
4. Deploy both Supabase functions if they are not already deployed or if their code changed:
   - `npx supabase functions deploy eco-ai-analyst`
   - `npx supabase functions deploy eco-admin-create-user`
5. Keep `SUPABASE_SERVICE_ROLE_KEY` and AI provider keys in Supabase Edge Function secrets only. Never expose them in frontend code.

## Important
- Charts use actual rows loaded from Supabase; they do not invent financial values.
- The monthly dashboard chart uses dated transaction and loan register rows. Opening Master Data snapshot figures are shown separately.
- Member deactivation runs only after every valid row in the uploaded Users sheet has been mapped safely. It changes status to `EXITED`; it does not delete member or financial history.
- Confirm financial totals against the workbook and bank statements before formal reporting.
