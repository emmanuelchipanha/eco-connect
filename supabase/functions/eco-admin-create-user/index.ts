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
  'Bank Representative': 'BANK_REPRESENTATIVE',
};
const globalRoles = ['WCS_STAFF', 'COORDINATOR'];
const memberRoles = ['GROUP_LEADER', 'GROUP_SECRETARY', 'GROUP_TREASURER'];
const groupRoles = [...memberRoles, 'BANK_REPRESENTATIVE'];
const globalJobTitles: Record<string, string[]> = {
  WCS_STAFF: ['Marine Research Assistant', 'Project Officer', 'Finance Officer', 'M&E Officer', 'Field Officer', 'Other'],
  COORDINATOR: ['Project Coordinator', 'MCA Coordinator', 'Livelihood Coordinator'],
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
  BANK_REPRESENTATIVE: {
    can_view: true, can_register_members: false, can_record_deposits: false,
    can_record_loans: false, can_edit_transactions: false, can_manage_sms: false,
    can_confirm_group_loan: false,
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

    const isGlobal = globalRoles.includes(role);
    if (!isGlobal && !groupRoles.includes(role)) {
      return json({ error: 'Choose a supported account role.', code: 'INVALID_ROLE' }, 400);
    }
    if (isGlobal) {
      if (!globalJobTitles[role]?.includes(jobTitle)) {
        return json({ error: 'The selected job title does not match the account role.', code: 'INVALID_JOB_TITLE' }, 400);
      }
      if (groupIds.length || memberId) return json({ error: 'Global staff accounts must not be assigned to a member or group.', code: 'INVALID_ASSIGNMENT' }, 400);
    } else {
      if (titleRole[jobTitle] !== role) {
        return json({ error: 'The selected job title does not match the account role.', code: 'INVALID_JOB_TITLE' }, 400);
      }
      if (groupIds.length !== 1) return json({ error: 'Select exactly one active group for this account.', code: 'INVALID_GROUP_ASSIGNMENT' }, 400);
      if (memberRoles.includes(role) && !memberId) {
        return json({ error: 'Select an active group member for this leadership account.', code: 'MEMBER_REQUIRED' }, 400);
      }
      if (role === 'BANK_REPRESENTATIVE' && memberId) {
        return json({ error: 'A bank representative is assigned to a group, not a member record.', code: 'INVALID_MEMBER_ASSIGNMENT' }, 400);
      }
    }

    let assignedGroupId: string | null = null;
    if (!isGlobal) {
      assignedGroupId = groupIds[0];
      if (memberRoles.includes(role)) {
        const { data: member, error: memberError } = await admin
          .from('eco_members').select('id,group_id,full_name,registration_status').eq('id', memberId).maybeSingle();
        if (memberError) return json({ error: memberError.message }, 500);
        if (!member || member.registration_status !== 'ACTIVE') return json({ error: 'Selected member is not active.', code: 'MEMBER_NOT_ACTIVE' }, 400);
        if (member.group_id !== assignedGroupId) return json({ error: 'The selected group does not match the member group.', code: 'GROUP_MEMBER_MISMATCH' }, 400);
      }
      const { data: group, error: groupError } = await admin.from('eco_groups').select('id,is_active').eq('id', assignedGroupId).maybeSingle();
      if (groupError) return json({ error: groupError.message }, 500);
      if (!group || group.is_active !== true) return json({ error: 'The selected group is not active.', code: 'GROUP_NOT_ACTIVE' }, 400);
    }

    const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
      data: { display_name: displayName, job_title: jobTitle },
    });
    if (inviteError || !invited.user) {
      const inviteMessage = inviteError?.message || 'Could not send the invitation email.';
      const duplicateEmail = /already registered|already exists|user already|email.*(taken|exists)/i.test(inviteMessage);
      return json({
        error: duplicateEmail ? 'An account with this email already exists.' : inviteMessage,
        code: duplicateEmail ? 'EMAIL_ALREADY_EXISTS' : 'INVITATION_FAILED',
      }, duplicateEmail ? 409 : 400);
    }

    const userId = invited.user.id;
    const { error: profileError } = await admin.from('eco_profiles').insert({
      user_id: userId,
      username: email,
      display_name: displayName,
      role,
      job_title: jobTitle,
      phone_number: phoneNumber,
      member_id: memberRoles.includes(role) ? memberId : null,
      is_active: true,
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(userId);
      return json({ error: `Profile could not be saved: ${profileError.message}` }, 500);
    }

    if (!isGlobal && assignedGroupId) {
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
