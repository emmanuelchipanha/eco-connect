# ECO CONNECT — Hisa Eco Save & Credit

React + TypeScript + Vite application connected to the existing Supabase project.

## Run locally

1. Install Node.js (current LTS).
2. Run `npm install`.
3. Confirm `.env` contains the correct `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` for the existing Supabase project.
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
