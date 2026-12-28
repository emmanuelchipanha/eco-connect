create or replace function public.eco_approve_signup_request(
  p_request_id uuid,
  p_role text,
  p_group_ids uuid[] default '{}'::uuid[],
  p_can_edit_transactions boolean default false
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_request public.eco_signup_requests%rowtype;
  v_user_id uuid;
begin
  if not public.eco_is_admin() then
    raise exception 'Only SYSTEM_ADMIN can approve signup requests';
  end if;

  if p_role not in (
    'COORDINATOR','WCS_STAFF','GROUP_LEADER','GROUP_TREASURER',
    'GROUP_SECRETARY','BANK_REPRESENTATIVE'
  ) then
    raise exception 'Invalid role';
  end if;

  select * into v_request
  from public.eco_signup_requests
  where id = p_request_id
  for update;

  if not found then raise exception 'Signup request not found'; end if;
  if v_request.status <> 'PENDING' then raise exception 'Request is no longer pending'; end if;

  if p_role not in ('WCS_STAFF','COORDINATOR')
     and coalesce(array_length(p_group_ids,1),0) = 0 then
    raise exception 'Select at least one group for this role';
  end if;

  if p_role in ('WCS_STAFF','COORDINATOR')
     and coalesce(array_length(p_group_ids,1),0) > 0 then
    raise exception 'Global staff roles must not be assigned to a group';
  end if;

  if exists (
    select 1 from unnest(coalesce(p_group_ids,'{}'::uuid[])) gid
    where not exists (select 1 from public.eco_groups g where g.id = gid)
  ) then
    raise exception 'One or more selected groups do not exist';
  end if;

  v_user_id := v_request.user_id;

  insert into public.eco_profiles(
    user_id, username, display_name, role, is_active, job_title, phone_number
  ) values (
    v_request.user_id, lower(v_request.email), v_request.display_name,
    p_role, true, v_request.requested_position, v_request.phone_number
  );

  if p_role not in ('WCS_STAFF','COORDINATOR') then
    insert into public.eco_user_group_access(
        user_id, group_id, can_view, can_register_members,
        can_record_deposits, can_record_loans, can_edit_transactions,
        can_manage_sms, can_confirm_group_loan
      )
      select v_request.user_id, gid, true,
        (p_role in ('GROUP_LEADER','GROUP_SECRETARY')),
        (p_role = 'GROUP_TREASURER'),
        (p_role = 'GROUP_TREASURER'),
        p_can_edit_transactions,
        (p_role in ('GROUP_SECRETARY','GROUP_TREASURER')),
        (p_role in ('GROUP_LEADER','GROUP_SECRETARY','GROUP_TREASURER'))
      from unnest(coalesce(p_group_ids,'{}'::uuid[])) gid;
  end if;

  update public.eco_signup_requests
  set status = 'APPROVED',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_notes = 'Approved by system administrator'
  where id = p_request_id;

  return v_user_id;
end;
$$;

revoke all on function public.eco_approve_signup_request(uuid,text,uuid[],boolean) from public, anon;
grant execute on function public.eco_approve_signup_request(uuid,text,uuid[],boolean) to authenticated;

create or replace function public.eco_reject_signup_request(
  p_request_id uuid,
  p_review_notes text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if not public.eco_is_admin() then
    raise exception 'Only SYSTEM_ADMIN can reject signup requests';
  end if;

  update public.eco_signup_requests
  set status = 'REJECTED',
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      review_notes = left(coalesce(p_review_notes,''),1000)
  where id = p_request_id and status = 'PENDING';

  if not found then raise exception 'Pending signup request not found'; end if;
end;
$$;

revoke all on function public.eco_reject_signup_request(uuid,text) from public, anon;
grant execute on function public.eco_reject_signup_request(uuid,text) to authenticated;
