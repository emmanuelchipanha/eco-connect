-- ECO CONNECT: unified pending intake for app and Google Forms.
-- Apply this migration before deploying the updated frontend/functions.
create table if not exists public.eco_pending_submissions (
  id uuid primary key default gen_random_uuid(),
  submission_ref text not null unique,
  source text not null check (source in ('APP','GOOGLE_FORM')),
  submission_type text not null check (submission_type in ('DEPOSIT','SHARE','WITHDRAWAL','LOAN_DISBURSEMENT','LOAN_REPAYMENT','LOAN_APPLICATION')),
  member_id uuid,
  group_id uuid,
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED')),
  submitted_by uuid,
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);
create index if not exists eco_pending_submissions_status_created_idx
  on public.eco_pending_submissions(status, created_at desc);
create index if not exists eco_pending_submissions_member_idx
  on public.eco_pending_submissions(member_id);

alter table public.eco_pending_submissions enable row level security;
drop policy if exists "Managers read pending submissions" on public.eco_pending_submissions;
create policy "Managers read pending submissions" on public.eco_pending_submissions
for select to authenticated using (
  exists (select 1 from public.eco_profiles p where p.user_id = auth.uid()
    and p.is_active = true and p.role in ('SYSTEM_ADMIN','PROJECT_MANAGER','WCS_STAFF','COORDINATOR'))
);
drop policy if exists "Managers update pending submissions" on public.eco_pending_submissions;
create policy "Managers update pending submissions" on public.eco_pending_submissions
for update to authenticated using (
  exists (select 1 from public.eco_profiles p where p.user_id = auth.uid()
    and p.is_active = true and p.role in ('SYSTEM_ADMIN','PROJECT_MANAGER','WCS_STAFF','COORDINATOR'))
) with check (
  exists (select 1 from public.eco_profiles p where p.user_id = auth.uid()
    and p.is_active = true and p.role in ('SYSTEM_ADMIN','PROJECT_MANAGER','WCS_STAFF','COORDINATOR'))
);
-- No direct client insert policy: app inserts should be authenticated and scoped by the Edge Function in production.
-- The current app's authenticated insert path is enabled only for active managers.
drop policy if exists "Managers submit pending records" on public.eco_pending_submissions;
create policy "Managers submit pending records" on public.eco_pending_submissions
for insert to authenticated with check (
  exists (select 1 from public.eco_profiles p where p.user_id = auth.uid()
    and p.is_active = true and p.role in ('SYSTEM_ADMIN','PROJECT_MANAGER','WCS_STAFF','COORDINATOR'))
);
grant select, insert, update on public.eco_pending_submissions to authenticated;
