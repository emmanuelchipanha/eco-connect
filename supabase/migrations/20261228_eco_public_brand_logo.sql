-- Allow unauthenticated login screens to retrieve only the saved branding logo.
-- The settings table itself remains private and the storage bucket remains private.
create or replace function public.eco_public_brand_logo_path()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select logo_path
  from public.eco_app_settings
  where id = 'branding'
  limit 1;
$$;

revoke all on function public.eco_public_brand_logo_path() from public;
grant execute on function public.eco_public_brand_logo_path() to anon, authenticated;

grant select on storage.objects to anon;

drop policy if exists "Public can read only ECO CONNECT branding logo" on storage.objects;
create policy "Public can read only ECO CONNECT branding logo"
on storage.objects
for select
to anon
using (
  bucket_id = 'eco-brand-assets'
  and name = public.eco_public_brand_logo_path()
);
