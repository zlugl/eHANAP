import type { Request, Response } from 'express';
import crypto from 'crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function getAdminClient(): SupabaseClient | null {
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function verifyPesoCaller(req: Request, admin: SupabaseClient, requireHead = false) {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) return { ok: false as const, status: 401, error: 'Missing bearer token.' };

  const { data, error } = await admin.auth.getUser(token);
  if (error || !data?.user) {
    return { ok: false as const, status: 401, error: 'Invalid or expired session.' };
  }

  const role = String(data.user.app_metadata?.role || '').trim().toLowerCase();
  const isHead = role === 'peso_head' || role === 'peso_head_admin';
  const isStaff = role === 'peso_staff';

  if (requireHead && !isHead) {
    return { ok: false as const, status: 403, error: 'Head Admin authorization required.' };
  }
  if (!isHead && !isStaff) {
    return { ok: false as const, status: 403, error: 'Municipal PESO authorization required.' };
  }

  const { data: staffRow } = await admin
    .from('peso_staff_profiles')
    .select('full_name, assigned_work, role')
    .eq('user_id', data.user.id)
    .maybeSingle();

  return {
    ok: true as const,
    userId: data.user.id,
    role,
    isHead,
    fullName: String(staffRow?.full_name || data.user.user_metadata?.full_name || data.user.email || 'PESO Officer').toUpperCase(),
    positionTitle: isHead
      ? 'PESO Head Admin / Municipal Employment Facilitator'
      : String(staffRow?.assigned_work || 'PESO Employment Facilitation Staff'),
  };
}

function maskInitials(fullName: string): string {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '—';
  return parts.map((p) => `${p[0].toUpperCase()}.`).join(' ');
}

export async function handleGetReferralSettings(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const { data, error } = await admin
      .from('portal_settings')
      .select(
        'referral_mode_default, referral_no_prefix, referral_endorsement_body, official_lgu_form_storage_path, referral_validity_days, peso_office_address, peso_official_email, show_noted_by_on_slip, referral_noted_by_name, referral_noted_by_position'
      )
      .eq('id', 1)
      .maybeSingle();

    if (error) return res.status(500).json({ success: false, error: error.message });
    return res.json({ success: true, settings: data || null });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to load referral settings.' });
  }
}

export async function handleCheckDuplicateReferral(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const applicantId = String(req.query.applicant_id || '').trim();
    const vacancyId = String(req.query.vacancy_id || '').trim();
    if (!applicantId || !vacancyId) {
      return res.json({ success: true, duplicate: null });
    }

    const todayIso = new Date().toISOString().slice(0, 10);
    const { data, error } = await admin
      .from('referral_slips')
      .select('id, referral_no, issued_at, valid_until, status')
      .eq('applicant_id', applicantId)
      .eq('vacancy_id', vacancyId)
      .eq('status', 'issued')
      .gte('valid_until', todayIso)
      .maybeSingle();

    if (error) return res.status(500).json({ success: false, error: error.message });
    return res.json({ success: true, duplicate: data || null });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Duplicate check failed.' });
  }
}

export async function handleCreateReferralSlip(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (body.consentConfirmed !== true) {
      return res.status(400).json({
        success: false,
        error: 'RA 10173 applicant consent confirmation is required before issuing a referral slip.',
      });
    }

    const applicantId = String(body.applicantId || '').trim();
    const vacancyId = String(body.vacancyId || '').trim();
    const employerId = String(body.employerId || '').trim();
    if (!applicantId || !vacancyId || !employerId) {
      return res.status(400).json({ success: false, error: 'Applicant, vacancy, and employer are required.' });
    }

    const scheduleMode = body.scheduleMode === 'scheduled' ? 'scheduled' : 'tbd_by_employer';
    if (scheduleMode === 'scheduled') {
      const dt = new Date(String(body.interviewDatetime || ''));
      if (Number.isNaN(dt.getTime()) || dt.getTime() < Date.now() - 60_000) {
        return res.status(400).json({
          success: false,
          error: 'Scheduled interview date/time cannot be in the past.',
        });
      }
    }

    const remark = String(body.endorsementRemark || '').trim();
    if (remark.length > 200) {
      return res.status(400).json({ success: false, error: 'Endorsement note must be 200 characters or fewer.' });
    }

    // Check active duplicate
    const todayIso = new Date().toISOString().slice(0, 10);
    const { data: existingDup } = await admin
      .from('referral_slips')
      .select('id, referral_no, valid_until')
      .eq('applicant_id', applicantId)
      .eq('vacancy_id', vacancyId)
      .eq('status', 'issued')
      .gte('valid_until', todayIso)
      .maybeSingle();

    if (existingDup) {
      return res.status(409).json({
        success: false,
        code: 'DUPLICATE_ACTIVE_REFERRAL',
        error: `An active referral slip (${existingDup.referral_no}) already exists for this applicant and vacancy until ${existingDup.valid_until}.`,
        existingReferralNo: existingDup.referral_no,
      });
    }

    const { data: settings } = await admin
      .from('portal_settings')
      .select('referral_validity_days, referral_no_prefix, referral_noted_by_name, referral_noted_by_position, show_noted_by_on_slip')
      .eq('id', 1)
      .maybeSingle();

    const validityDays = Math.max(1, Number(settings?.referral_validity_days || 15));
    const prefix = String(settings?.referral_no_prefix || 'PESO-RXS-REF').trim().toUpperCase() || 'PESO-RXS-REF';
    const now = new Date();
    const validUntilDate = new Date(now.getTime() + validityDays * 86_400_000).toISOString().slice(0, 10);
    const year = now.getFullYear();
    const randSuffix = String(Math.floor(1000 + Math.random() * 9000));
    const referralNo = `${prefix}-${year}-${randSuffix}`;
    const qrToken = crypto.randomBytes(12).toString('hex');
    const slipSource = body.slipSource === 'external_lgu_form' ? 'external_lgu_form' : 'built_in_template';

    const { data: inserted, error: insertErr } = await admin
      .from('referral_slips')
      .insert({
        referral_no: referralNo,
        qr_verification_token: qrToken,
        slip_source: slipSource,
        external_ref_no: String(body.externalRefNo || '').trim().toUpperCase() || null,
        signed_slip_storage_path: String(body.signedSlipStoragePath || '').trim() || null,
        applicant_source: body.applicantSource === 'walk_in' ? 'walk_in' : 'online',
        applicant_id: applicantId,
        vacancy_id: vacancyId,
        employer_id: employerId,
        applicant_name_snapshot: String(body.applicantName || '').trim().toUpperCase(),
        vacancy_title_snapshot: String(body.vacancyTitle || '').trim().toUpperCase(),
        employer_name_snapshot: String(body.employerName || '').trim().toUpperCase(),
        status: 'issued',
        issued_at: now.toISOString(),
        valid_until: validUntilDate,
        schedule_mode: scheduleMode,
        interview_datetime: scheduleMode === 'scheduled' ? body.interviewDatetime : null,
        interview_venue: String(body.interviewVenue || '').trim().toUpperCase() || null,
        bring_items: Array.isArray(body.bringItems) ? body.bringItems : [],
        endorsement_remark: remark || null,
        consent_confirmed: true,
        consent_method: body.consentMethod || 'in_app_confirmation',
        consent_confirmed_at: now.toISOString(),
        issued_by_user_id: caller.userId,
        issued_by_name: caller.fullName,
        issued_by_position: caller.positionTitle,
        noted_by_name: settings?.show_noted_by_on_slip ? settings.referral_noted_by_name : null,
        noted_by_position: settings?.show_noted_by_on_slip ? settings.referral_noted_by_position : null,
        internal_override_reason: String(body.internalOverrideReason || '').trim() || null,
        decision_tree_score_snapshot:
          typeof body.decisionTreeScoreSnapshot === 'number' ? body.decisionTreeScoreSnapshot : null,
      })
      .select()
      .single();

    if (insertErr || !inserted) {
      return res.status(500).json({ success: false, error: insertErr?.message || 'Failed to issue referral slip.' });
    }

    return res.status(201).json({ success: true, referral: inserted });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected error issuing referral.' });
  }
}

export async function handleLogReferralPrint(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const id = String(req.params?.id || '').trim();
    return res.json({ success: true, logged: true, referralId: id, printedBy: caller.userId });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to log print.' });
  }
}

export async function handleVoidReferralSlip(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin, true);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const id = String(req.params?.id || '').trim();
    const voidReason = String(req.body?.voidReason || '').trim();
    if (!id || voidReason.length < 5) {
      return res.status(400).json({ success: false, error: 'A void reason (min 5 characters) is required.' });
    }

    const { data, error } = await admin
      .from('referral_slips')
      .update({
        status: 'voided',
        void_reason: voidReason,
        voided_by: caller.userId,
        voided_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return res.status(500).json({ success: false, error: error.message });
    return res.json({ success: true, referral: data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to void referral slip.' });
  }
}

export async function handleUpdateReturnSlip(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const id = String(req.params?.id || '').trim();
    const allowedStatuses = ['hired', 'for_interview', 'not_qualified', 'did_not_report'];
    const status = String(req.body?.status || '').trim();
    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid return slip outcome status.' });
    }

    const { data, error } = await admin
      .from('referral_slips')
      .update({
        status,
        employer_outcome_remark: String(req.body?.employerOutcomeRemark || '').trim() || null,
        employer_outcome_date: req.body?.employerOutcomeDate || new Date().toISOString().slice(0, 10),
        hired_start_date: status === 'hired' ? req.body?.hiredStartDate || null : null,
        outcome_recorded_by: caller.userId,
        outcome_recorded_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return res.status(500).json({ success: false, error: error.message });
    return res.json({ success: true, referral: data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to update return slip.' });
  }
}

export async function handleVerifyPublicReferral(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const token = String(req.params?.token || '').trim();
    if (!token) return res.status(400).json({ success: false, error: 'Missing verification token.' });

    const { data, error } = await admin
      .from('referral_slips')
      .select('referral_no, status, applicant_name_snapshot, vacancy_title_snapshot, employer_name_snapshot, issued_at, valid_until')
      .eq('qr_verification_token', token)
      .maybeSingle();

    if (error) return res.status(500).json({ success: false, error: error.message });
    if (!data) return res.status(404).json({ success: false, error: 'Referral slip not found.' });

    // Non-PII public verification payload only
    return res.json({
      success: true,
      verification: {
        referralNo: data.referral_no,
        status: data.status,
        applicantInitials: maskInitials(data.applicant_name_snapshot),
        position: data.vacancy_title_snapshot,
        employerName: data.employer_name_snapshot,
        issuedAt: data.issued_at,
        validUntil: data.valid_until,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Verification failed.' });
  }
}
