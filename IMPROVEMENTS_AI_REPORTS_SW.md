# ECO CONNECT – AI, Charts and Reports improvements

This update builds on the existing ECO CONNECT application and preserves the existing database tables, workflows, role checks, Excel import logic and current Master Data calculations.

## Included
- Expanded AI analysis context with account-scoped group performance, repayment coverage, monthly deposits/loan activity and basic data-quality indicators.
- Excel AI summaries now include missing-value counts and up to four privacy-filtered sample rows per worksheet. Personal identifiers and account details are excluded from sample rows and sensitive category values are redacted.
- Improved AI analyst instructions for executive summaries, group rankings, clear ratio explanations, risk/data-quality notes and prioritised follow-up actions.
- Rebuilt Reports page with accessible-group filtering, date filters for dated transaction/register activity, current Master Data snapshot KPIs, monthly deposits-versus-loans chart, ranked savings comparison and group performance table.
- Print / Save PDF uses the browser print dialog. CSV downloads use the selected group/date filters where applicable.
- Responsive styling for reports and mobile screens.
- Safer Excel member matching: uses `Member ID`, `Old Member ID`, then a unique exact `Full Name + Group Name` fallback. A name/group match that is ambiguous is skipped with a warning rather than creating another duplicate. Both old and new IDs resolve to the same database member when importing deposit and loan rows.
- Dashboard includes a separate uploaded-workbook snapshot: member/gender totals, workbook savings/loans, dated deposit/loan row totals and group savings bars. It is clearly separated from live database totals to avoid double counting.

## Excel member matching and safety
- `Old Member ID` is used to find the existing database member when the workbook now has a different `Member ID`.
- If the old ID is unavailable, the importer tries the new ID, then a unique exact full-name + group match. Ambiguous matches are skipped for manual review.
- Both old and new IDs are mapped to the same database member during that import, so the Deposits and Loans sheets can still link to the correct person.
- The importer does not delete existing members, transactions, loans or bank history. Review any skipped/ambiguous rows in the import warning before relying on totals.

## Important calculation notes
- Master Data figures are a current snapshot. Date filters do not recalculate historical snapshots.
- Date filters apply to dated savings transactions and loan-register rows.
- Repayment coverage is portfolio repayments divided by portfolio loans received. It is not proof that every individual loan has been cleared.
- Member-ledger balances are estimates and are not bank-confirmed balances.
- AI is read-only and uses only aggregated data permitted by the signed-in account.

## Apply in an existing project
1. Back up the current project folder.
2. Replace only these two files from this package:
   - `src/App.tsx`
   - `src/App.css`
3. Run `npm ci` and `npm run build` in the project terminal.
4. If the build passes, push the two updated files to the existing GitHub `main` branch so Vercel can deploy the frontend. No database migration or Edge Function redeployment is required for these changes.

Do not replace `.env`, Supabase project settings, database tables or historical records. Do not commit API keys or service-role keys.

## AI provider billing note
The frontend and Edge Function improvements do not remove the provider's billing requirements. The previously tested Vercel AI Gateway returned `customer_verification_required` until the Vercel team adds a payment method. No claim is made that AI requests will work for free until a provider with an available free tier is configured and tested. Keep provider keys only in Supabase Edge Function secrets.
