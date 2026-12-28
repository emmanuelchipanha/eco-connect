-- Public self-registration requests are isolated from operational profiles.
create or replace function public.eco_signup_email_verified(p_email text)
returns boolean
language sql
stable
security definer
set search_path = auth, pg_temp
as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid()
      and email_confirmed_at is not null
      and lower(email) = lower(trim(p_email))
  );
$$;
revoke all on function public.eco_signup_email_verified(text) from public, anon;
grant execute on function public.eco_signup_email_verified(text) to authenticated;

create table if not exists public.eco_signup_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  display_name text not null,
  phone_number text,
  requested_position text not null,
  requested_group text,
  applicant_notes text,
  status text not null default 'PENDING'
    check (status in ('PENDING','APPROVED','REJECTED')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists eco_signup_requests_status_created_idx
  on public.eco_signup_requests(status, created_at desc);

alter table public.eco_signup_requests enable row level security;
grant select, insert, update, delete on public.eco_signup_requests to authenticated;

drop policy if exists "Applicants can create their own signup request" on public.eco_signup_requests;
create policy "Applicants can create their own signup request"
  on public.eco_signup_requests for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.eco_signup_email_verified(email)
    and not exists (select 1 from public.eco_profiles p where p.user_id = auth.uid())
    and status = 'PENDING'
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists "Applicants can view their own signup request" on public.eco_signup_requests;
create policy "Applicants can view their own signup request"
  on public.eco_signup_requests for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "Admins can manage signup requests" on public.eco_signup_requests;
create policy "Admins can manage signup requests"
  on public.eco_signup_requests for all to authenticated
  using (public.eco_is_admin())
  with check (public.eco_is_admin());

drop trigger if exists eco_signup_requests_updated on public.eco_signup_requests;
create trigger eco_signup_requests_updated
  before update on public.eco_signup_requests
  for each row execute function public.eco_set_updated_at();

comment on table public.eco_signup_requests is
  'Email-verified self-registration applications. This table does not grant access to operational ECO CONNECT data.';
