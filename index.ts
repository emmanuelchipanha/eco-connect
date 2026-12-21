import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

const titleRole: Record<string, string> = {
  'Group Chairperson': 'GROUP_LEADER',
  'Group Leader': 'GROUP_LEADER',
  'Group Secretary': 'GROUP_SECRETARY',
  'Group Treasurer': 'GROUP_TREASURER',
};

const permissions: Record<string, Record<string, boolean>> = {
  GROUP_LEADER: {
    can_view: true, can_register_members: true, can_record_deposits: false,
    can_record_loans: false, can_edit_transactions: false, can_manage_sms: false,
    can_confirm_group_loan: true,
  },
  GROUP_SECRETARY: {
    can_view: true, can_register_members: true, can_record_deposits: false,
    can_record_loans: false, can_edit_transactions: false, can_manage_sms: true,
    can_confirm_group_loan: true,
  },
  GROUP_TREASURER: {
    can_view: true, can_register_members: false, can_record_deposits: true,
    can_record_loans: true, can_edit_transactions: true, can_manage_sms: true,
    can_confirm_group_loan: true,
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!supabaseUrl || !anonKey || !serviceKey) return json({ error: 'Server configuration is incomplete.' }, 500);

    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) return json({ error: 'Authentication required.' }, 401);

    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser(token);
    if (authError || !authData.user) return json({ error: 'Your session is invalid or expired.' }, 401);

    const admin = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: actor, error: actorError } = await admin
      .from('eco_profiles').select('role,is_active').eq('user_id', authData.user.id).maybeSingle();
    if (actorError) return json({ error: actorError.message }, 500);
    if (!actor || actor.role !== 'SYSTEM_ADMIN' || actor.is_active !== true) {
      return json({ error: 'Only an active SYSTEM_ADMIN can register users.' }, 403);
    }

    const body = await req.json();
    const email = String(body?.email || '').trim().toLowerCase();
    const displayName = String(body?.display_name || '').trim();
    const jobTitle = String(body?.job_title || '').trim();
    const phoneNumber = String(body?.phone_number || '').trim() || null;
    const role = String(body?.role || '').trim();
    const memberId = String(body?.member_id || '').trim() || null;
    const groupIds = Array.isArray(body?.group_ids) ? [...new Set(body.group_ids.map((x: unknown) => String(x)))] : [];

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Enter a valid email address.' }, 400);
    if (!displayName || displayName.length > 160) return json({ error: 'Enter a valid full name (maximum 160 characters).' }, 400);
    if (!jobTitle || jobTitle.length > 120) return json({ error: 'Select a valid job title.' }, 400);

    const isWcs = role === 'WCS_STAFF';
    if (!isWcs && !['GROUP_LEADER', 'GROUP_SECRETARY', 'GROUP_TREASURER'].includes(role)) {
      return json({ error: 'Only Group Leader or WCS Staff accounts can be created here.' }, 400);
    }
    if (!isWcs && titleRole[jobTitle] !== role) return json({ error: 'The selected job title does not match the account role.' }, 400);
    if (!isWcs && (!memberId || groupIds.length !== 1)) return json({ error: 'Select one active group member for this group leadership account.' }, 400);
    if (isWcs && groupIds.length) return json({ error: 'WCS Staff accounts do not need group assignments.' }, 400);

    let assignedGroupId: string | null = null;
    if (!isWcs) {
      const { data: member, error: memberError } = await admin
        .from('eco_members').select('id,group_id,full_name,registration_status').eq('id', memberId).maybeSingle();
      if (memberError) return json({ error: memberError.message }, 500);
      if (!member || member.registration_status !== 'ACTIVE') return json({ error: 'Selected member is not active.' }, 400);
      assignedGroupId = member.group_id;
      if (groupIds[0] !== assignedGroupId) return json({ error: 'The selected group does not match the member group.' }, 400);
      const { data: group, error: groupError } = await admin.from('eco_groups').select('id,is_active').eq('id', assignedGroupId).maybeSingle();
      if (groupError) return json({ error: groupError.message }, 500);
      if (!group || group.is_active !== true) return json({ error: 'The member group is not active.' }, 400);
    }

    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { display_name: displayName, job_title: jobTitle },
    });
    if (inviteError || !invited.user) return json({ error: inviteError?.message || 'Could not send the invitation email.' }, 400);

    const userId = invited.user.id;
    const { error: profileError } = await admin.from('eco_profiles').insert({
      user_id: userId,
      username: email,
      display_name: displayName,
      role,
      job_title: jobTitle,
      phone_number: phoneNumber,
      member_id: memberId,
      is_active: true,
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(userId);
      return json({ error: `Profile could not be saved: ${profileError.message}` }, 500);
    }

    if (!isWcs && assignedGroupId) {
      const { error: accessError } = await admin.from('eco_user_group_access').insert({
        user_id: userId,
        group_id: assignedGroupId,
        ...permissions[role],
      });
      if (accessError) {
        await admin.from('eco_profiles').delete().eq('user_id', userId);
        await admin.auth.admin.deleteUser(userId);
        return json({ error: `Group permissions could not be saved: ${accessError.message}` }, 500);
      }
    }

    return json({ success: true, user_id: userId, role, job_title: jobTitle, assigned_group_id: assignedGroupId });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Unexpected user registration error.' }, 500);
  }
});
