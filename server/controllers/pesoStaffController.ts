import type { Request, Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export type PesoRole = 'peso_head' | 'peso_staff';
export type PesoWorkRole =
  | 'verification_staff'
  | 'intake_lra_staff'
  | 'reports_viewer'
  | 'custom'
  | 'peso_head';

export type PesoModuleKey =
  | 'overview'
  | 'verify_employers'
  | 'all_vacancies'
  | 'walk_ins'
  | 'lra_events'
  | 'job_matching'
  | 'reports';

const ALL_SEVEN_MODULES: PesoModuleKey[] = [
  'overview',
  'verify_employers',
  'all_vacancies',
  'walk_ins',
  'lra_events',
  'job_matching',
  'reports',
];

const ALLOWED_MODULE_KEYS = new Set<PesoModuleKey>(ALL_SEVEN_MODULES);

const WORK_ROLE_PRESETS: Record<Exclude<PesoWorkRole, 'custom' | 'peso_head'>, PesoModuleKey[]> = {
  verification_staff: ['overview', 'verify_employers', 'all_vacancies'],
  intake_lra_staff: ['overview', 'walk_ins', 'lra_events', 'job_matching'],
  reports_viewer: ['overview', 'job_matching', 'reports'],
};

let cachedAdminClient: { url: string; key: string; client: SupabaseClient } | null = null;

function getSupabaseAdminClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) return null;
  if (cachedAdminClient && cachedAdminClient.url === url && cachedAdminClient.key === serviceKey) {
    return cachedAdminClient.client;
  }
  const client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  cachedAdminClient = { url, key: serviceKey, client };
  return client;
}

function createDisposableAnonClient(): SupabaseClient | null {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const anonKey = (process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY || '').trim();
  if (!url || !anonKey) return null;
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function extractBearerToken(req: Request): string {
  const authHeader = req.headers.authorization;
  const match = typeof authHeader === 'string' ? authHeader.match(/^Bearer\s+(.+)$/i) : null;
  return match?.[1]?.trim() || '';
}

function validateEmail(rawEmail: string): string | null {
  if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
    return 'Please provide a valid email address.';
  }
  const [localPart, domainPart] = rawEmail.split('@');
  if (domainPart === 'gmail.com' && localPart.includes('_')) {
    return 'Gmail addresses cannot contain underscores (_) in the username.';
  }
  return null;
}

function resolveWorkRoleAndModules(
  rawWorkRole: unknown,
  rawModules: unknown
): { ok: true; workRole: PesoWorkRole; assignedModules: PesoModuleKey[] } | { ok: false; error: string } {
  const wr = String(rawWorkRole || 'verification_staff').trim() as PesoWorkRole;
  if (wr === 'verification_staff' || wr === 'intake_lra_staff' || wr === 'reports_viewer') {
    return { ok: true, workRole: wr, assignedModules: WORK_ROLE_PRESETS[wr] };
  }
  if (wr === 'custom') {
    const arr = Array.isArray(rawModules) ? rawModules : [];
    const filtered = Array.from(
      new Set(
        arr
          .map((m) => String(m || '').trim() as PesoModuleKey)
          .filter((m) => ALLOWED_MODULE_KEYS.has(m))
      )
    );
    if (filtered.length === 0) {
      return { ok: false, error: 'Select at least one module for Custom assigned work.' };
    }
    return { ok: true, workRole: 'custom', assignedModules: filtered };
  }
  return {
    ok: false,
    error: 'Invalid work_role. Choose verification_staff, intake_lra_staff, reports_viewer, or custom.',
  };
}

interface AuthenticatedCaller {
  ok: true;
  userId: string;
  email: string;
  fullName: string;
  role: PesoRole;
  workRole: PesoWorkRole;
  assignedModules: PesoModuleKey[];
  mustChangePassword: boolean;
  activatedAt: string | null;
  createdAt: string | null;
  contactNumber: string | null;
  passwordChangedAt: string | null;
  alertPrefs: Record<string, boolean>;
  existingAppMetadata: Record<string, unknown>;
}

const DEFAULT_ALERT_PREFS: Record<string, boolean> = {
  employers: true,
  vacancies: true,
  walk_ins: true,
  lra: true,
  matching: true,
};

const ALLOWED_ALERT_PREF_KEYS = ['employers', 'vacancies', 'walk_ins', 'lra', 'matching'] as const;

function isPendingActivationAllowlistedRequest(req: Request): boolean {
  const method = (req.method || '').toUpperCase();
  const rawUrl = (req.originalUrl || req.path || '').split('?')[0];
  const normalizedPath = rawUrl.replace(/\/+$/, '') || '/';
  if (method === 'GET' && normalizedPath === '/api/peso/staff/me') return true;
  if (method === 'POST' && normalizedPath === '/api/peso/staff/me/activate') return true;
  if (method === 'POST' && normalizedPath === '/api/peso/staff/me/change-password') return true;
  return false;
}

async function resolveCaller(
  req: Request,
  admin: SupabaseClient,
  options: { requireHead?: boolean; allowPendingActivation?: boolean } = {}
): Promise<AuthenticatedCaller | { ok: false; status: number; error: string; code?: string }> {
  const token = extractBearerToken(req);
  if (!token) {
    return { ok: false, status: 401, error: 'Authentication required.' };
  }

  const { data: userData, error: userErr } = await admin.auth.getUser(token);
  if (userErr || !userData?.user) {
    return { ok: false, status: 401, error: 'Invalid or expired session.' };
  }

  const authUser = userData.user;
  const appRole = String(authUser.app_metadata?.role || '').trim().toLowerCase();
  if (options.requireHead && appRole !== 'peso_head') {
    return { ok: false, status: 403, error: 'Restricted to Head Admin (peso_head).' };
  }
  if (appRole !== 'peso_head' && appRole !== 'peso_staff') {
    return { ok: false, status: 403, error: 'Authorized PESO personnel only.' };
  }

  const { data: profile, error: profileErr } = await admin
    .from('peso_staff_profiles')
    .select(
      'user_id, full_name, email, role, work_role, assigned_modules, is_active, must_change_password, activated_at, created_at, contact_number, password_changed_at, alert_prefs'
    )
    .eq('user_id', authUser.id)
    .maybeSingle();

  if (profileErr || !profile || !profile.is_active) {
    return { ok: false, status: 403, error: 'PESO staff account is inactive or not provisioned.' };
  }

  if (options.requireHead && profile.role !== 'peso_head') {
    return { ok: false, status: 403, error: 'Restricted to active Head Admin accounts.' };
  }

  const allowPending = Boolean(options.allowPendingActivation) || isPendingActivationAllowlistedRequest(req);
  if (!allowPending && profile.role === 'peso_staff' && profile.must_change_password) {
    return {
      ok: false,
      status: 403,
      error: 'Password change required to activate account.',
      code: 'PASSWORD_CHANGE_REQUIRED',
    };
  }

  const rawPrefs =
    profile.alert_prefs && typeof profile.alert_prefs === 'object' && !Array.isArray(profile.alert_prefs)
      ? (profile.alert_prefs as Record<string, unknown>)
      : {};
  const normalizedPrefs: Record<string, boolean> = { ...DEFAULT_ALERT_PREFS };
  for (const key of ALLOWED_ALERT_PREF_KEYS) {
    if (typeof rawPrefs[key] === 'boolean') {
      normalizedPrefs[key] = rawPrefs[key] as boolean;
    }
  }

  return {
    ok: true,
    userId: profile.user_id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role as PesoRole,
    workRole: (profile.work_role || 'custom') as PesoWorkRole,
    assignedModules: (profile.assigned_modules || []) as PesoModuleKey[],
    mustChangePassword: Boolean(profile.must_change_password),
    activatedAt: profile.activated_at || null,
    createdAt: profile.created_at || null,
    contactNumber: profile.contact_number || null,
    passwordChangedAt: profile.password_changed_at || null,
    alertPrefs: normalizedPrefs,
    existingAppMetadata: (authUser.app_metadata || {}) as Record<string, unknown>,
  };
}

async function appendAuditLog(
  admin: SupabaseClient,
  entry: {
    actorId: string;
    actorName: string;
    actorRole: string;
    action: string;
    targetType: string;
    targetId: string;
    details: string;
    metadata?: Record<string, unknown>;
  }
) {
  await admin.from('audit_logs').insert({
    id: `audit-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    created_at: new Date().toISOString(),
    actor_id: entry.actorId,
    actor_name: entry.actorName,
    actor_role: entry.actorRole,
    user_name: entry.actorName,
    user_role: 'admin',
    action: entry.action,
    target_type: entry.targetType,
    target_id: entry.targetId,
    entity: entry.targetType,
    entity_id: entry.targetId,
    details: entry.details,
    metadata: entry.metadata || {},
  });
}

export async function handleGetCurrentPesoStaff(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    const caller = await resolveCaller(req, admin, { allowPendingActivation: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    return res.json({
      success: true,
      user_id: caller.userId,
      full_name: caller.fullName,
      email: caller.email,
      role: caller.role,
      work_role: caller.workRole,
      assigned_modules: caller.assignedModules,
      must_change_password: caller.mustChangePassword,
      activated_at: caller.activatedAt,
      created_at: caller.createdAt,
      contact_number: caller.contactNumber,
      password_changed_at: caller.passwordChangedAt,
      alert_prefs: caller.alertPrefs,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to load current staff profile.' });
  }
}

export async function handleListPesoStaff(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const { data, error } = await admin
      .from('peso_staff_profiles')
      .select('user_id, full_name, email, role, work_role, assigned_modules, must_change_password, activated_at, created_at')
      .order('created_at', { ascending: true });

    if (error) {
      return res.status(500).json({ success: false, error: 'Failed to load PESO staff directory.' });
    }

    return res.json({ success: true, staff: data || [] });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected server error.' });
  }
}

export async function handleCreatePesoStaff(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const fullName = String(req.body?.full_name || '').trim().toUpperCase();
    const rawEmail = String(req.body?.email || '').trim().toLowerCase();
    const temporaryPassword = String(req.body?.temporary_password || '');

    if (!fullName || fullName.length < 3) {
      return res.status(400).json({ success: false, error: 'Please provide the officer full name.' });
    }
    const emailErr = validateEmail(rawEmail);
    if (emailErr) {
      return res.status(400).json({ success: false, error: emailErr });
    }
    if (!temporaryPassword || temporaryPassword.trim().length < 8) {
      return res.status(400).json({
        success: false,
        error: 'Temporary password must be at least 8 non-space characters.',
      });
    }

    const roleCheck = resolveWorkRoleAndModules(req.body?.work_role, req.body?.assigned_modules);
    if (roleCheck.ok === false) {
      return res.status(400).json({ success: false, error: roleCheck.error });
    }

    const { data: existingEmail } = await admin
      .from('peso_staff_profiles')
      .select('user_id')
      .eq('email', rawEmail)
      .maybeSingle();

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        error: 'A PESO staff account with this email address already exists.',
      });
    }

    const { data: createdData, error: createErr } = await admin.auth.admin.createUser({
      email: rawEmail,
      password: temporaryPassword,
      email_confirm: true,
    });

    if (createErr || !createdData?.user?.id) {
      return res.status(400).json({
        success: false,
        error: createErr?.message || 'Failed to create Auth account.',
      });
    }

    const newUserId = createdData.user.id;

    const { error: metaErr } = await admin.auth.admin.updateUserById(newUserId, {
      app_metadata: {
        role: 'peso_staff',
        work_role: roleCheck.workRole,
        assigned_modules: roleCheck.assignedModules,
        must_change_password: true,
      },
      user_metadata: { full_name: fullName, name: fullName },
    });

    if (metaErr) {
      await admin.auth.admin.deleteUser(newUserId).catch(() => {});
      return res.status(500).json({
        success: false,
        error: `Failed to assign app_metadata permissions: ${metaErr.message}`,
      });
    }

    const { data: profileRow, error: insertErr } = await admin
      .from('peso_staff_profiles')
      .insert({
        user_id: newUserId,
        full_name: fullName,
        email: rawEmail,
        role: 'peso_staff',
        sub_role: 'intake_staff',
        work_role: roleCheck.workRole,
        assigned_modules: roleCheck.assignedModules,
        is_active: true,
        must_change_password: true,
        activated_at: null,
        invited_by: caller.userId,
        created_by: caller.userId,
      })
      .select('user_id, full_name, email, role, work_role, assigned_modules, must_change_password, activated_at, created_at')
      .single();

    if (insertErr) {
      await admin.auth.admin.deleteUser(newUserId).catch(() => {});
      return res.status(500).json({
        success: false,
        error: `Failed to save staff profile (rolled back): ${insertErr.message}`,
      });
    }

    await appendAuditLog(admin, {
      actorId: caller.userId,
      actorName: caller.fullName,
      actorRole: caller.role,
      action: 'staff_account_created',
      targetType: 'peso_staff_profile',
      targetId: newUserId,
      details: `Created PESO staff account for ${fullName} (${rawEmail}) with ${roleCheck.workRole}.`,
      metadata: {
        work_role: roleCheck.workRole,
        assigned_modules: roleCheck.assignedModules,
        must_change_password: true,
      },
    });

    return res.status(201).json({ success: true, staff: profileRow });
  } catch (err: any) {
    return res.status(500).json({
      success: false,
      error: err?.message || 'Unexpected server error while creating PESO staff account.',
    });
  }
}

export async function handleUpdatePesoStaff(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const targetUserId = String(req.params?.userId || '').trim();
    if (!targetUserId) {
      return res.status(400).json({ success: false, error: 'Target userId is required.' });
    }

    const { data: existing, error: fetchErr } = await admin
      .from('peso_staff_profiles')
      .select('user_id, full_name, email, role, work_role, assigned_modules, must_change_password, activated_at')
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (fetchErr || !existing) {
      return res.status(404).json({ success: false, error: 'PESO staff account not found.' });
    }

    const nextFullName =
      req.body?.full_name !== undefined
        ? String(req.body.full_name).trim().toUpperCase()
        : existing.full_name;
    const nextEmail =
      req.body?.email !== undefined
        ? String(req.body.email).trim().toLowerCase()
        : existing.email;

    if (!nextFullName || nextFullName.length < 3) {
      return res.status(400).json({ success: false, error: 'Full name must be at least 3 characters.' });
    }
    const emailErr = validateEmail(nextEmail);
    if (emailErr) {
      return res.status(400).json({ success: false, error: emailErr });
    }

    const isHeadTarget = existing.role === 'peso_head';
    let nextWorkRole: PesoWorkRole = isHeadTarget ? 'peso_head' : (existing.work_role as PesoWorkRole);
    let nextModules: PesoModuleKey[] = isHeadTarget
      ? ALL_SEVEN_MODULES
      : ((existing.assigned_modules || []) as PesoModuleKey[]);

    if (!isHeadTarget && (req.body?.work_role !== undefined || req.body?.assigned_modules !== undefined)) {
      const roleCheck = resolveWorkRoleAndModules(
        req.body?.work_role ?? existing.work_role,
        req.body?.assigned_modules ?? existing.assigned_modules
      );
      if (roleCheck.ok === false) {
        return res.status(400).json({ success: false, error: roleCheck.error });
      }
      nextWorkRole = roleCheck.workRole;
      nextModules = roleCheck.assignedModules;
    }

    const newTempPassword =
      !isHeadTarget && req.body?.new_temporary_password
        ? String(req.body.new_temporary_password)
        : '';

    if (newTempPassword && newTempPassword.trim().length < 8) {
      return res.status(400).json({
        success: false,
        error: 'New temporary password must be at least 8 non-space characters.',
      });
    }

    const { data: targetAuthUser } = await admin.auth.admin.getUserById(targetUserId);
    const existingAppMeta = (targetAuthUser?.user?.app_metadata || {}) as Record<string, unknown>;

    const nextMustChange = newTempPassword ? true : Boolean(existing.must_change_password);
    const authPayload: Record<string, unknown> = {
      email: nextEmail,
      user_metadata: { full_name: nextFullName, name: nextFullName },
      app_metadata: {
        ...existingAppMeta,
        role: existing.role,
        work_role: nextWorkRole,
        assigned_modules: nextModules,
        must_change_password: nextMustChange,
      },
    };
    if (newTempPassword) {
      authPayload.password = newTempPassword;
      authPayload.email_confirm = true;
    }

    const { error: authErr } = await admin.auth.admin.updateUserById(targetUserId, authPayload as any);
    if (authErr) {
      return res.status(500).json({
        success: false,
        error: `Failed to update Auth account: ${authErr.message}`,
      });
    }

    const { data: updated, error: updateErr } = await admin
      .from('peso_staff_profiles')
      .update({
        full_name: nextFullName,
        email: nextEmail,
        work_role: nextWorkRole,
        assigned_modules: nextModules,
        must_change_password: nextMustChange,
        activated_at: newTempPassword ? null : existing.activated_at,
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', targetUserId)
      .select('user_id, full_name, email, role, work_role, assigned_modules, must_change_password, activated_at, created_at')
      .single();

    if (updateErr) {
      return res.status(500).json({ success: false, error: updateErr.message });
    }

    await appendAuditLog(admin, {
      actorId: caller.userId,
      actorName: caller.fullName,
      actorRole: caller.role,
      action: newTempPassword ? 'staff_temp_password_reissued' : 'staff_account_updated',
      targetType: 'peso_staff_profile',
      targetId: targetUserId,
      details: newTempPassword
        ? `Updated ${nextFullName} (${nextEmail}) and issued a new temporary password.`
        : `Updated ${nextFullName} (${nextEmail}) assigned work (${nextWorkRole}).`,
      metadata: {
        work_role: nextWorkRole,
        assigned_modules: nextModules,
        ...(newTempPassword ? { temp_password_reissued: true } : {}),
      },
    });

    return res.json({ success: true, staff: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected server error.' });
  }
}

export async function handleActivatePesoStaff(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    const anonClient = createDisposableAnonClient();
    if (!admin || !anonClient) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    const caller = await resolveCaller(req, admin, { allowPendingActivation: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const temporaryPassword = String(req.body?.temporary_password || '');
    const newPassword = String(req.body?.new_password || '');
    const confirmPassword = String(req.body?.confirm_password || '');

    if (!temporaryPassword) {
      return res.status(400).json({ success: false, error: 'Please enter your temporary password.' });
    }
    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        error: 'New password must be at least 8 characters and include at least one letter and one number.',
      });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, error: 'New password and confirmation do not match.' });
    }
    if (newPassword === temporaryPassword) {
      return res.status(400).json({
        success: false,
        error: 'New password must be different from your temporary password.',
      });
    }

    // Verify temporary password using disposable non-persisted anon client
    const { error: verifyErr } = await anonClient.auth.signInWithPassword({
      email: caller.email,
      password: temporaryPassword,
    });
    if (verifyErr) {
      return res.status(400).json({
        success: false,
        error: 'The temporary password you entered is incorrect.',
      });
    }

    const { error: authUpdateErr } = await admin.auth.admin.updateUserById(caller.userId, {
      password: newPassword,
      app_metadata: {
        ...caller.existingAppMetadata,
        role: caller.role,
        work_role: caller.workRole,
        assigned_modules: caller.assignedModules,
        must_change_password: false,
      },
    });

    if (authUpdateErr) {
      return res.status(500).json({
        success: false,
        error: `Failed to update password: ${authUpdateErr.message}`,
      });
    }

    const nowIso = new Date().toISOString();
    const { error: dbErr } = await admin
      .from('peso_staff_profiles')
      .update({
        must_change_password: false,
        activated_at: nowIso,
        updated_at: nowIso,
      })
      .eq('user_id', caller.userId);

    if (dbErr) {
      return res.status(500).json({ success: false, error: `Failed to activate profile: ${dbErr.message}` });
    }

    await appendAuditLog(admin, {
      actorId: caller.userId,
      actorName: caller.fullName,
      actorRole: caller.role,
      action: 'staff_account_activated',
      targetType: 'peso_staff_profile',
      targetId: caller.userId,
      details: `${caller.fullName} changed temporary password and activated their PESO staff account.`,
    });

    return res.json({
      success: true,
      activated: true,
      email: caller.email,
      work_role: caller.workRole,
      assigned_modules: caller.assignedModules,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected activation error.' });
  }
}

function validatePhilippinePhone(raw: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: true, value: null };
  // Allow PH mobile (09XXXXXXXXX, +639XXXXXXXXX, 639XXXXXXXXX) or local landline with spaces/dashes/parens
  const compact = trimmed.replace(/[\s\-()]/g, '');
  const isPhMobile = /^(09\d{9}|\+?639\d{9})$/.test(compact);
  const isPhLandline = /^(\+?63|0)?\d{7,10}$/.test(compact);
  if (!isPhMobile && !isPhLandline) {
    return {
      ok: false,
      error: 'Please enter a valid Philippine mobile or landline number (e.g., 0917 123 4567 or +63 917 123 4567).',
    };
  }
  return { ok: true, value: trimmed };
}

export async function handleUpdatePesoPreferences(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    const caller = await resolveCaller(req, admin, { allowPendingActivation: false });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };

    let nextContactNumber = caller.contactNumber;
    if (req.body?.contact_number !== undefined) {
      if (req.body.contact_number === null) {
        nextContactNumber = null;
      } else if (typeof req.body.contact_number === 'string') {
        const phoneCheck = validatePhilippinePhone(req.body.contact_number);
        if (phoneCheck.ok === false) {
          return res.status(400).json({ success: false, error: phoneCheck.error });
        }
        nextContactNumber = phoneCheck.value;
      } else {
        return res.status(400).json({ success: false, error: 'Invalid contact_number format.' });
      }
      updates.contact_number = nextContactNumber;
    }

    let nextAlertPrefs = { ...caller.alertPrefs };
    if (req.body?.alert_prefs !== undefined) {
      const rawPrefs = req.body.alert_prefs;
      if (!rawPrefs || typeof rawPrefs !== 'object' || Array.isArray(rawPrefs)) {
        return res.status(400).json({ success: false, error: 'Invalid alert_prefs payload.' });
      }
      for (const key of ALLOWED_ALERT_PREF_KEYS) {
        if (key in rawPrefs) {
          if (typeof rawPrefs[key] !== 'boolean') {
            return res.status(400).json({
              success: false,
              error: `Alert preference "${key}" must be a boolean.`,
            });
          }
          nextAlertPrefs[key] = rawPrefs[key];
        }
      }
      updates.alert_prefs = nextAlertPrefs;
    }

    const { error: updateErr } = await admin
      .from('peso_staff_profiles')
      .update(updates)
      .eq('user_id', caller.userId);

    if (updateErr) {
      return res.status(500).json({ success: false, error: `Failed to save preferences: ${updateErr.message}` });
    }

    return res.json({
      success: true,
      contact_number: nextContactNumber,
      alert_prefs: nextAlertPrefs,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected server error.' });
  }
}

export async function handleChangePesoPassword(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    const anonClient = createDisposableAnonClient();
    if (!admin || !anonClient) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    const caller = await resolveCaller(req, admin, { allowPendingActivation: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const currentPassword = String(req.body?.current_password || '');
    const newPassword = String(req.body?.new_password || '');
    const confirmPassword = String(req.body?.confirm_password || '');

    if (!currentPassword) {
      return res.status(400).json({ success: false, error: 'Please enter your current password.' });
    }
    if (newPassword.length < 8 || !/[a-zA-Z]/.test(newPassword) || !/[0-9]/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        error: 'New password must be at least 8 characters and include at least one letter and one number.',
      });
    }
    if (newPassword !== confirmPassword) {
      return res.status(400).json({ success: false, error: 'New password and confirmation do not match.' });
    }
    if (newPassword === currentPassword) {
      return res.status(400).json({
        success: false,
        error: 'New password must be different from your current password.',
      });
    }

    // Verify current password using a disposable non-persisted anon client
    const { error: verifyErr } = await anonClient.auth.signInWithPassword({
      email: caller.email,
      password: currentPassword,
    });
    if (verifyErr) {
      return res.status(400).json({
        success: false,
        error: 'Current password is incorrect.',
      });
    }

    const wasPendingActivation = caller.mustChangePassword === true;
    const authUpdatePayload: { password: string; app_metadata?: Record<string, unknown> } = {
      password: newPassword,
    };
    if (wasPendingActivation) {
      authUpdatePayload.app_metadata = {
        ...caller.existingAppMetadata,
        role: caller.role,
        work_role: caller.workRole,
        assigned_modules: caller.assignedModules,
        must_change_password: false,
      };
    }

    const { error: authUpdateErr } = await admin.auth.admin.updateUserById(caller.userId, authUpdatePayload);
    if (authUpdateErr) {
      return res.status(500).json({
        success: false,
        error: `Failed to update password: ${authUpdateErr.message}`,
      });
    }

    const nowIso = new Date().toISOString();
    const effectiveActivatedAt = wasPendingActivation ? caller.activatedAt || nowIso : caller.activatedAt;
    const profileUpdate: Record<string, unknown> = {
      password_changed_at: nowIso,
      updated_at: nowIso,
    };
    if (wasPendingActivation) {
      profileUpdate.must_change_password = false;
      profileUpdate.activated_at = effectiveActivatedAt;
    }

    const { error: dbErr } = await admin
      .from('peso_staff_profiles')
      .update(profileUpdate)
      .eq('user_id', caller.userId);

    if (dbErr) {
      return res.status(500).json({ success: false, error: `Password updated, but failed to record timestamp: ${dbErr.message}` });
    }

    await appendAuditLog(admin, {
      actorId: caller.userId,
      actorName: caller.fullName,
      actorRole: caller.role,
      action: wasPendingActivation ? 'staff_account_activated' : 'staff_password_changed',
      targetType: 'peso_staff_profile',
      targetId: caller.userId,
      details: wasPendingActivation
        ? `${caller.fullName} changed temporary password via Profile & Settings and activated their PESO staff account.`
        : `${caller.fullName} changed their PESO portal password.`,
    });

    return res.json({
      success: true,
      updated: true,
      activated: wasPendingActivation,
      password_changed_at: nowIso,
      activated_at: effectiveActivatedAt,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected password update error.' });
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleDeleteEmployerByHeadAdmin(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(503).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    // Strict Head Admin RBAC check (blocks regular peso_staff, employers, seekers, guests)
    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const employerId = String(req.params?.employerId || '').trim();
    const fallbackEmail = String(req.body?.email || '').trim().toLowerCase();
    const reason = String(req.body?.reason || '').trim();
    const notes = String(req.body?.notes || '').trim();
    const confirmation = String(req.body?.confirmation || '').trim();

    if (!employerId) {
      return res.status(400).json({ success: false, error: 'Missing employer ID.' });
    }
    if (!reason) {
      return res.status(400).json({ success: false, error: 'Please select a deletion reason.' });
    }
    if (reason === 'Other' && notes.length < 3) {
      return res.status(400).json({ success: false, error: 'Please provide details when selecting "Other".' });
    }

    // Fetch target employer profile by id, user_id, or fallback email
    let { data: employer } = await admin
      .from('employer_profiles')
      .select('id, user_id, company_name, email, status, documents')
      .or(`id.eq.${employerId},user_id.eq.${employerId}`)
      .maybeSingle();

    if (!employer && fallbackEmail) {
      const byEmail = await admin
        .from('employer_profiles')
        .select('id, user_id, company_name, email, status, documents')
        .ilike('email', fallbackEmail)
        .maybeSingle();
      employer = byEmail.data || null;
    }

    // If employer no longer exists in Supabase (e.g. ghost localStorage cache entry),
    // clean up any orphaned public.users employer row and return alreadyDeleted: true
    if (!employer) {
      if (fallbackEmail) {
        const { data: orphanUser } = await admin
          .from('users')
          .select('id, role')
          .ilike('email', fallbackEmail)
          .maybeSingle();
        if (orphanUser && orphanUser.role === 'employer') {
          await admin.from('users').delete().eq('id', orphanUser.id);
          if (UUID_REGEX.test(orphanUser.id)) {
            await admin.auth.admin.deleteUser(orphanUser.id).catch(() => {});
          }
        }
      }
      return res.json({
        success: true,
        alreadyDeleted: true,
        deletedEmployerId: employerId,
        deletedUserId: null,
        counts: { vacancies: 0, applications: 0, documents: 0 },
      });
    }

    const expectedCompany = String(employer.company_name || '').trim();
    const isConfirmed =
      confirmation.toUpperCase() === 'DELETE' ||
      (expectedCompany.length > 0 && confirmation.toLowerCase() === expectedCompany.toLowerCase());
    if (!isConfirmed) {
      return res.status(400).json({
        success: false,
        error: `Confirmation failed. Type "${expectedCompany}" or "DELETE" to confirm.`,
      });
    }

    const targetUserId = String(employer.user_id || '').trim();

    // Safety guard: never allow deleting a PESO admin/staff or job_seeker account
    if (targetUserId) {
      const { data: staffCheck } = await admin
        .from('peso_staff_profiles')
        .select('user_id')
        .eq('user_id', targetUserId)
        .maybeSingle();
      if (staffCheck) {
        return res.status(403).json({ success: false, error: 'Cannot delete a Municipal PESO personnel account.' });
      }
      const { data: userRow } = await admin
        .from('users')
        .select('role')
        .eq('id', targetUserId)
        .maybeSingle();
      if (userRow && userRow.role && userRow.role !== 'employer') {
        return res.status(403).json({
          success: false,
          error: `Target account has role "${userRow.role}" and cannot be deleted via employer deletion.`,
        });
      }
    }

    // Gather dependent counts for audit log
    const { data: empJobs } = await admin
      .from('job_posts')
      .select('id')
      .or(`employer_id.eq.${employer.id},employer_id.eq.${targetUserId}`);
    const jobIds = (empJobs || []).map((j: any) => j.id).filter(Boolean);

    let appsCount = 0;
    if (jobIds.length > 0) {
      const { count } = await admin
        .from('applications')
        .select('id', { count: 'exact', head: true })
        .in('job_id', jobIds);
      appsCount = count || 0;
    }
    const docsCount = Array.isArray(employer.documents) ? employer.documents.length : 0;

    // 1. Write Audit Log FIRST (so deletion is permanently recorded)
    await appendAuditLog(admin, {
      actorId: caller.userId,
      actorName: caller.fullName,
      actorRole: caller.role,
      action: 'EMPLOYER_DELETED',
      targetType: 'employer_profile',
      targetId: employer.id,
      details: `Head Admin ${caller.fullName} permanently deleted employer "${expectedCompany || employer.id}". Reason: ${reason}${notes ? ` — ${notes}` : ''}. Removed ${jobIds.length} vacancies, ${appsCount} applications, ${docsCount} documents.`,
      metadata: {
        company_name: expectedCompany,
        reason,
        notes: notes || null,
        vacancies_removed: jobIds.length,
        applications_removed: appsCount,
        documents_removed: docsCount,
      },
    });

    // 2. Clean up Storage files (best-effort across employer folders)
    const bucketsToClean = ['employer-documents', 'employer-logos', 'documents', 'avatars'];
    for (const bucket of bucketsToClean) {
      for (const folder of Array.from(new Set([employer.id, targetUserId].filter(Boolean)))) {
        try {
          const { data: files } = await admin.storage.from(bucket).list(folder);
          if (files && files.length > 0) {
            const paths = files.map((f) => `${folder}/${f.name}`);
            await admin.storage.from(bucket).remove(paths);
          }
        } catch {
          // Bucket or folder may not exist
        }
      }
    }

    // 3. Delete dependent DB rows in FK-safe order
    if (jobIds.length > 0) {
      await admin.from('interviews').delete().in('job_id', jobIds);
      await admin.from('applications').delete().in('job_id', jobIds);
      await admin.from('job_posts').delete().in('id', jobIds);
    }

    const { error: delEmpErr } = await admin.from('employer_profiles').delete().eq('id', employer.id);
    if (delEmpErr) {
      return res.status(500).json({ success: false, error: `Failed to delete employer profile: ${delEmpErr.message}` });
    }

    if (targetUserId) {
      await admin.from('users').delete().eq('id', targetUserId);
      if (UUID_REGEX.test(targetUserId)) {
        await admin.auth.admin.deleteUser(targetUserId).catch(() => {});
      }
    }

    return res.json({
      success: true,
      deletedEmployerId: employer.id,
      deletedUserId: targetUserId || null,
      counts: {
        vacancies: jobIds.length,
        applications: appsCount,
        documents: docsCount,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected error deleting employer.' });
  }
}

export async function handleDeleteSeekerByHeadAdmin(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(500).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    // Strict Head Admin RBAC check (blocks regular peso_staff, employers, seekers, guests)
    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const seekerId = String(req.params?.seekerId || '').trim();
    const fallbackEmail = String(req.body?.email || '').trim().toLowerCase();
    const reason = String(req.body?.reason || '').trim();
    const notes = String(req.body?.notes || '').trim();
    const confirmation = String(req.body?.confirmation || '').trim();

    if (!seekerId) {
      return res.status(400).json({ success: false, error: 'Missing seeker ID.' });
    }
    if (!reason) {
      return res.status(400).json({ success: false, error: 'Please select a deletion reason.' });
    }
    if (reason === 'Other' && notes.length < 3) {
      return res.status(400).json({ success: false, error: 'Please provide details when selecting "Other".' });
    }

    // Resolve target across seeker_profiles (id, user_id, or fallback email)
    let { data: seeker } = await admin
      .from('seeker_profiles')
      .select('id, user_id, first_name, last_name, email, is_walk_in, profile_picture, resume_url')
      .or(`id.eq.${seekerId},user_id.eq.${seekerId}`)
      .maybeSingle();

    if (!seeker && fallbackEmail) {
      const byEmail = await admin
        .from('seeker_profiles')
        .select('id, user_id, first_name, last_name, email, is_walk_in, profile_picture, resume_url')
        .ilike('email', fallbackEmail)
        .maybeSingle();
      seeker = byEmail.data || null;
    }

    if (!seeker) {
      if (fallbackEmail) {
        const { data: orphanUser } = await admin
          .from('users')
          .select('id, role')
          .ilike('email', fallbackEmail)
          .maybeSingle();
        if (orphanUser && orphanUser.role === 'job_seeker') {
          await admin.from('users').delete().eq('id', orphanUser.id);
          if (UUID_REGEX.test(orphanUser.id)) {
            await admin.auth.admin.deleteUser(orphanUser.id).catch(() => {});
          }
        }
      }
      return res.json({
        success: true,
        alreadyRemoved: true,
        deletedSeekerId: seekerId,
        deletedUserId: null,
        counts: { applications: 0, interviews: 0, invitations: 0, referrals: 0 },
      });
    }

    const fullName = `${seeker.first_name || ''} ${seeker.last_name || ''}`.trim();
    const isConfirmed =
      confirmation.toUpperCase() === 'DELETE' ||
      (fullName.length > 0 && confirmation.toLowerCase() === fullName.toLowerCase());
    if (!isConfirmed) {
      return res.status(400).json({
        success: false,
        error: `Confirmation failed. Type "${fullName}" or "DELETE" to confirm.`,
      });
    }

    const targetUserId = String(seeker.user_id || '').trim();
    const isWalkIn = Boolean(seeker.is_walk_in);

    // Safety guard: never allow deleting PESO personnel or Employer accounts
    if (targetUserId) {
      const { data: staffCheck } = await admin
        .from('peso_staff_profiles')
        .select('user_id')
        .eq('user_id', targetUserId)
        .maybeSingle();
      if (staffCheck) {
        return res.status(403).json({ success: false, error: 'Cannot delete a Municipal PESO personnel account.' });
      }
      const { data: userRow } = await admin
        .from('users')
        .select('role')
        .eq('id', targetUserId)
        .maybeSingle();
      if (userRow && userRow.role && userRow.role !== 'job_seeker') {
        return res.status(403).json({
          success: false,
          error: `Target account has role "${userRow.role}" and cannot be deleted via seeker deletion.`,
        });
      }
    }

    const idFilter = targetUserId
      ? `job_seeker_id.eq.${seeker.id},job_seeker_id.eq.${targetUserId}`
      : `job_seeker_id.eq.${seeker.id}`;

    const [appsRes, invsRes, refsRes] = await Promise.all([
      admin.from('applications').select('id', { count: 'exact', head: true }).or(idFilter),
      admin.from('candidate_invitations').select('id', { count: 'exact', head: true }).or(idFilter),
      admin.from('peso_referral_slips').select('id', { count: 'exact', head: true }).or(idFilter),
    ]);
    const appsCount = appsRes.count || 0;
    const invsCount = invsRes.count || 0;
    const refsCount = refsRes.count || 0;

    // 1. Write immutable Audit Log FIRST
    await appendAuditLog(admin, {
      actorId: caller.userId,
      actorName: caller.fullName,
      actorRole: caller.role,
      action: 'SEEKER_DELETED',
      targetType: isWalkIn ? 'walk_in_record' : 'seeker_profile',
      targetId: seeker.id,
      details: `Head Admin ${caller.fullName} permanently deleted ${isWalkIn ? 'walk-in record' : 'registered seeker'} "${fullName || seeker.id}". Reason: ${reason}${notes ? ` — ${notes}` : ''}. Removed ${appsCount} applications, ${invsCount} invitations, ${refsCount} referral slips.`,
      metadata: {
        full_name: fullName,
        account_type: isWalkIn ? 'walk_in' : 'registered',
        reason,
        notes: notes || null,
        applications_removed: appsCount,
        invitations_removed: invsCount,
        referrals_removed: refsCount,
      },
    });

    // 2. Clean up Storage files (best-effort across seeker folders)
    const bucketsToClean = ['resume-assets', 'avatars', 'documents'];
    for (const bucket of bucketsToClean) {
      for (const folder of Array.from(new Set([seeker.id, targetUserId].filter(Boolean)))) {
        try {
          const { data: files } = await admin.storage.from(bucket).list(folder);
          if (files && files.length > 0) {
            const paths = files.map((f) => `${folder}/${f.name}`);
            await admin.storage.from(bucket).remove(paths);
          }
        } catch {
          // Bucket or folder may not exist
        }
      }
    }

    // 3. Delete dependent DB rows in FK-safe order
    await admin.from('interviews').delete().or(idFilter);
    await admin.from('applications').delete().or(idFilter);
    await admin.from('candidate_invitations').delete().or(idFilter);
    await admin.from('peso_referral_slips').delete().or(idFilter);

    const { error: delSeekerErr } = await admin.from('seeker_profiles').delete().eq('id', seeker.id);
    if (delSeekerErr) {
      return res.status(500).json({ success: false, error: `Failed to delete seeker profile: ${delSeekerErr.message}` });
    }

    if (targetUserId && !isWalkIn) {
      await admin.from('users').delete().eq('id', targetUserId);
      if (UUID_REGEX.test(targetUserId)) {
        await admin.auth.admin.deleteUser(targetUserId).catch(() => {});
      }
    }

    return res.json({
      success: true,
      deletedSeekerId: seeker.id,
      deletedUserId: !isWalkIn ? targetUserId || null : null,
      counts: {
        applications: appsCount,
        invitations: invsCount,
        referrals: refsCount,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected error deleting seeker.' });
  }
}

export async function handleUpdateSeekerByHeadAdmin(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(500).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }

    // Strict Head Admin RBAC check
    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const seekerId = String(req.params?.seekerId || '').trim();
    if (!seekerId) {
      return res.status(400).json({ success: false, error: 'Missing seeker ID.' });
    }

    const { data: existing, error: fetchErr } = await admin
      .from('seeker_profiles')
      .select('id, user_id, first_name, last_name, is_walk_in')
      .or(`id.eq.${seekerId},user_id.eq.${seekerId}`)
      .maybeSingle();

    if (fetchErr) {
      return res.status(500).json({ success: false, error: `Failed to look up seeker: ${fetchErr.message}` });
    }
    if (!existing) {
      return res.status(404).json({ success: false, error: 'Seeker record not found.' });
    }

    const targetUserId = String(existing.user_id || '').trim();
    if (targetUserId) {
      const { data: staffCheck } = await admin
        .from('peso_staff_profiles')
        .select('user_id')
        .eq('user_id', targetUserId)
        .maybeSingle();
      if (staffCheck) {
        return res.status(403).json({ success: false, error: 'Cannot edit a Municipal PESO personnel account here.' });
      }
      const { data: userRow } = await admin
        .from('users')
        .select('role')
        .eq('id', targetUserId)
        .maybeSingle();
      if (userRow && userRow.role && userRow.role !== 'job_seeker') {
        return res.status(403).json({
          success: false,
          error: `Target account has role "${userRow.role}" and cannot be edited via seeker update.`,
        });
      }
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const updatePayload: Record<string, any> = {};
    const changedFields: string[] = [];

    const setUpper = (bodyKey: string, dbCol: string) => {
      if (typeof body[bodyKey] === 'string') {
        updatePayload[dbCol] = body[bodyKey].trim().toUpperCase();
        changedFields.push(dbCol);
      }
    };
    const setPlain = (bodyKey: string, dbCol: string) => {
      if (typeof body[bodyKey] === 'string') {
        updatePayload[dbCol] = body[bodyKey].trim();
        changedFields.push(dbCol);
      }
    };

    setUpper('firstName', 'first_name');
    setUpper('middleName', 'middle_name');
    setUpper('lastName', 'last_name');
    setPlain('dateOfBirth', 'date_of_birth');
    if (typeof body.age === 'number' && Number.isFinite(body.age) && body.age > 0) {
      updatePayload.age = Math.floor(body.age);
      changedFields.push('age');
    }
    setPlain('sex', 'sex');
    setPlain('civilStatus', 'civil_status');
    setPlain('contactNumber', 'contact_number');
    setPlain('barangay', 'barangay');
    setUpper('address', 'address');
    setPlain('educationalAttainment', 'educational_attainment');
    setUpper('primaryDegree', 'primary_degree');
    setPlain('geographicMobility', 'geographic_mobility');
    setPlain('jobSeekingStatus', 'job_seeking_status');

    if (Array.isArray(body.practicalSkills)) {
      const cleaned = body.practicalSkills.map((s: any) => String(s || '').trim()).filter(Boolean);
      updatePayload.practical_skills = cleaned;
      updatePayload.trade_skills = cleaned;
      changedFields.push('practical_skills');
    }
    if (Array.isArray(body.tradeCertifications)) {
      const cleaned = body.tradeCertifications.map((s: any) => String(s || '').trim()).filter(Boolean);
      updatePayload.trade_certifications = cleaned;
      changedFields.push('trade_certifications');
    }

    if (Object.keys(updatePayload).length === 0) {
      return res.status(400).json({ success: false, error: 'No valid editable fields provided.' });
    }

    const { data: updatedRow, error: updateErr } = await admin
      .from('seeker_profiles')
      .update(updatePayload)
      .eq('id', existing.id)
      .select()
      .single();

    if (updateErr) {
      return res.status(500).json({ success: false, error: `Failed to update seeker profile: ${updateErr.message}` });
    }

    if (targetUserId && (updatePayload.first_name || updatePayload.last_name)) {
      const combinedName = [
        updatePayload.first_name ?? existing.first_name ?? '',
        updatePayload.middle_name ?? '',
        updatePayload.last_name ?? existing.last_name ?? '',
      ]
        .filter(Boolean)
        .join(' ')
        .trim()
        .toUpperCase();
      if (combinedName) {
        await admin.from('users').update({ full_name: combinedName }).eq('id', targetUserId);
      }
    }

    const targetLabel = `${updatedRow?.first_name || existing.first_name || ''} ${updatedRow?.last_name || existing.last_name || ''}`.trim();
    await writeAuditLog(admin, {
      actor_id: caller.userId,
      actor_name: caller.fullName,
      actor_role: caller.role,
      action: 'SEEKER_UPDATED',
      target_type: existing.is_walk_in ? 'walk_in_seeker' : 'job_seeker',
      target_id: existing.id,
      details: `Updated ${targetLabel} (${existing.id}). Changed fields: ${changedFields.join(', ')}.`,
    });

    return res.json({
      success: true,
      seeker: updatedRow,
      changedFields,
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected error updating seeker.' });
  }
}

export async function handleCreateManualReferralNote(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(500).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }
    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const vacancyId = String(req.body?.vacancyId || '').trim();
    const applicantId = String(req.body?.applicantId || '').trim();
    const reasonNote = String(req.body?.reasonNote || '').trim();

    if (!vacancyId || !applicantId || reasonNote.length < 5) {
      return res.status(400).json({
        success: false,
        error: 'vacancyId, applicantId, and a reasonNote (min 5 characters) are required.',
      });
    }

    const { data, error } = await admin
      .from('manual_referral_notes')
      .insert({
        vacancy_id: vacancyId,
        applicant_id: applicantId,
        created_by: caller.userId,
        reason_note: reasonNote,
      })
      .select()
      .single();

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }

    await writeAuditLog(admin, {
      actor_id: caller.userId,
      actor_name: caller.fullName,
      actor_role: caller.role,
      action: 'MANUAL_REFERRAL_NOTE',
      target_type: 'manual_referral',
      target_id: data.id,
      details: `Added manual referral note for applicant ${applicantId} on vacancy ${vacancyId}. Reason: ${reasonNote}`,
    });

    return res.status(201).json({ success: true, note: data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to save manual referral note.' });
  }
}

export async function handleLogPesoExport(req: Request, res: Response) {
  try {
    const admin = getSupabaseAdminClient();
    if (!admin) {
      return res.status(500).json({ success: false, error: 'Server Supabase credentials not configured.' });
    }
    const caller = await resolveCaller(req, admin, { requireHead: true });
    if (caller.ok === false) {
      return res.status(caller.status).json({ success: false, error: caller.error, code: caller.code });
    }

    const reportType = String(req.body?.reportType || 'peso_summary').trim();
    const format = req.body?.format === 'pdf' ? 'pdf' : 'utf8_csv';
    const includesPii = Boolean(req.body?.includesPii);
    const purposeNote = String(req.body?.purposeNote || '').trim();

    if (includesPii && purposeNote.length < 5) {
      return res.status(400).json({
        success: false,
        error: 'A purposeNote (min 5 characters) is required when exporting personally identifiable data (RA 10173).',
      });
    }

    const { data, error } = await admin
      .from('export_logs')
      .insert({
        actor_user_id: caller.userId,
        report_type: reportType,
        format,
        includes_pii: includesPii,
        purpose_note: purposeNote || null,
      })
      .select()
      .single();

    if (error) {
      return res.status(500).json({ success: false, error: error.message });
    }

    await writeAuditLog(admin, {
      actor_id: caller.userId,
      actor_name: caller.fullName,
      actor_role: caller.role,
      action: 'REPORT_EXPORTED',
      target_type: 'export',
      target_id: data.id,
      details: `Exported ${reportType} (${format}, includes_pii=${includesPii})${purposeNote ? ` — Purpose: ${purposeNote}` : ''}.`,
    });

    return res.status(201).json({ success: true, exportLog: data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to log report export.' });
  }
}
