-- ECO CONNECT: system logo and profile photo support
-- Run once in Supabase SQL Editor before deploying this update.

alter table public.eco_profiles
  add column if not exists avatar_url text;

create table if not exists public.eco_system_settings (
  setting_key text primary key,
  setting_value text,
  updated_by uuid references auth.users(id),
  updated_at timestamptz not null default now()
);

alter table public.eco_system_settings enable row level security;

drop policy if exists "Authenticated users can read ECO system settings" on public.eco_system_settings;
create policy "Authenticated users can read ECO system settings"
  on public.eco_system_settings for select to authenticated using (true);

drop policy if exists "System admins can manage ECO system settings" on public.eco_system_settings;
create policy "System admins can manage ECO system settings"
  on public.eco_system_settings for all to authenticated
  using (exists (select 1 from public.eco_profiles p where p.user_id = auth.uid() and p.role = 'SYSTEM_ADMIN'))
  with check (exists (select 1 from public.eco_profiles p where p.user_id = auth.uid() and p.role = 'SYSTEM_ADMIN'));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eco-assets', 'eco-assets', true, 5242880, array['image/png','image/jpeg','image/webp','image/svg+xml'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/png','image/jpeg','image/webp','image/svg+xml'];

drop policy if exists "Authenticated users can view ECO assets" on storage.objects;
create policy "Authenticated users can view ECO assets" on storage.objects
  for select to authenticated using (bucket_id = 'eco-assets');

drop policy if exists "Authenticated users can upload ECO assets" on storage.objects;
create policy "Authenticated users can upload ECO assets" on storage.objects
  for insert to authenticated with check (bucket_id = 'eco-assets');

drop policy if exists "Owners and admins can update ECO assets" on storage.objects;
create policy "Owners and admins can update ECO assets" on storage.objects
  for update to authenticated using (bucket_id = 'eco-assets' and (owner = auth.uid() or exists (select 1 from public.eco_profiles p where p.user_id = auth.uid() and p.role = 'SYSTEM_ADMIN')));

drop policy if exists "Owners and admins can delete ECO assets" on storage.objects;
create policy "Owners and admins can delete ECO assets" on storage.objects
  for delete to authenticated using (bucket_id = 'eco-assets' and (owner = auth.uid() or exists (select 1 from public.eco_profiles p where p.user_id = auth.uid() and p.role = 'SYSTEM_ADMIN')));
