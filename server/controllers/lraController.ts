import type { Request, Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function getAdminClient(): SupabaseClient | null {
  const url = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim();
  const key = String(process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function normalizeTextKey(val?: string): string {
  return String(val || '').trim().toUpperCase().replace(/\s+/g, ' ');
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

  return {
    ok: true as const,
    userId: data.user.id,
    role,
    isHead,
    fullName: String(data.user.user_metadata?.full_name || data.user.email || 'PESO Officer'),
  };
}

function timesOverlap(s1: string, e1: string, s2: string, e2: string): boolean {
  if (!s1 || !e1 || !s2 || !e2) return true;
  return s1 < e2 && s2 < e1;
}

export async function handleCheckLraConflict(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const venueNorm = normalizeTextKey(String(req.query.venue || ''));
    const companyNorm = normalizeTextKey(String(req.query.company || ''));
    const startDate = String(req.query.startDate || '').trim();
    const endDate = String(req.query.endDate || startDate).trim();
    const startTime = String(req.query.startTime || '').trim();
    const endTime = String(req.query.endTime || '').trim();
    const excludeId = String(req.query.excludeId || '').trim();

    if (!startDate) {
      return res.json({ success: true, venueConflicts: [], duplicateCompanyWarnings: [] });
    }

    let query = admin
      .from('lra_events')
      .select('id, event_name, company_name, company_name_normalized, venue_name, venue_name_normalized, start_date, end_date, daily_start_time, daily_end_time, status')
      .in('status', ['draft', 'published', 'ongoing'])
      .lte('start_date', endDate)
      .gte('end_date', startDate);

    if (excludeId) {
      query = query.neq('id', excludeId);
    }

    const { data: overlapping, error } = await query;
    if (error) return res.status(500).json({ success: false, error: error.message });

    const rows = overlapping || [];
    const venueConflicts = venueNorm
      ? rows.filter(
          (r) =>
            r.venue_name_normalized === venueNorm &&
            timesOverlap(startTime, endTime, r.daily_start_time, r.daily_end_time)
        )
      : [];

    const duplicateCompanyWarnings = companyNorm
      ? rows.filter((r) => r.company_name_normalized === companyNorm)
      : [];

    return res.json({ success: true, venueConflicts, duplicateCompanyWarnings });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Conflict check failed.' });
  }
}

export async function handleCreateLraEvent(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const targetStatus = body.status === 'published' ? 'published' : 'draft';
    const positions = Array.isArray(body.positions) ? body.positions : [];
    const totalSlots = positions.reduce(
      (sum: number, p: any) => sum + Math.max(0, Math.floor(Number(p?.slots) || 0)),
      0
    );

    const venueName = normalizeTextKey(body.venueName);
    const companyName = normalizeTextKey(body.companyName);
    const startDate = String(body.startDate || '').trim();
    const endDate = String(body.endDate || startDate).trim();
    const startTime = String(body.dailyStartTime || '08:00').trim();
    const endTime = String(body.dailyEndTime || '16:00').trim();

    if (endDate < startDate) {
      return res.status(400).json({ success: false, error: 'End Date cannot be earlier than Start Date.' });
    }
    if (endTime <= startTime) {
      return res.status(400).json({ success: false, error: 'Daily End Time must be later than Daily Start Time.' });
    }

    // PEA 5-day Authority to Recruit check on publish
    if (targetStatus === 'published' && body.entityType === 'pea') {
      const authFrom = String(body.authorityValidFrom || '').trim();
      const authTo = String(body.authorityValidTo || '').trim();
      if (!authFrom || !authTo) {
        return res.status(400).json({
          success: false,
          error: 'Licensed Agency (PEA) requires DOLE Authority to Recruit Valid From and Valid To dates.',
        });
      }
      const spanDays = Math.round((new Date(authTo).getTime() - new Date(authFrom).getTime()) / 86_400_000) + 1;
      if (spanDays > 5) {
        return res.status(400).json({
          success: false,
          error: 'DOLE Authority to Recruit validity span cannot exceed 5 days.',
        });
      }
      if (authFrom > startDate || authTo < endDate) {
        return res.status(400).json({
          success: false,
          error: 'DOLE Authority to Recruit dates must cover the full scheduled LRA date range.',
        });
      }
    }

    // Venue conflict check on publish
    if (targetStatus === 'published' && venueName && startDate) {
      const { data: conflicts } = await admin
        .from('lra_events')
        .select('id, event_name, daily_start_time, daily_end_time')
        .in('status', ['published', 'ongoing'])
        .eq('venue_name_normalized', venueName)
        .lte('start_date', endDate)
        .gte('end_date', startDate);

      const activeConflict = (conflicts || []).find((c) =>
        timesOverlap(startTime, endTime, c.daily_start_time, c.daily_end_time)
      );
      if (activeConflict) {
        const overrideReason = String(body.conflictOverrideReason || '').trim();
        if (!caller.isHead || overrideReason.length < 5) {
          return res.status(409).json({
            success: false,
            error: `Schedule conflict: ${venueName} is already booked for ${activeConflict.event_name}.`,
          });
        }
      }
    }

    const nowIso = new Date().toISOString();
    const { data: inserted, error: insertErr } = await admin
      .from('lra_events')
      .insert({
        status: targetStatus,
        event_name: normalizeTextKey(body.eventName),
        entity_type: body.entityType || 'direct_employer',
        company_name: companyName,
        company_name_normalized: companyName,
        pea_license_no: body.entityType === 'pea' ? String(body.peaLicenseNo || '').trim() || null : null,
        company_origin: normalizeTextKey(body.companyOrigin) || null,
        work_location: normalizeTextKey(body.workLocation),
        venue_name: venueName,
        venue_name_normalized: venueName,
        is_same_day: Boolean(body.isSameDay),
        start_date: startDate,
        end_date: endDate,
        daily_start_time: startTime,
        daily_end_time: endTime,
        focal_name: normalizeTextKey(body.focalName) || null,
        focal_contact: String(body.focalContact || '').trim() || null,
        show_focal_public: Boolean(body.showFocalPublic),
        total_slots: totalSlots,
        what_to_bring: Array.isArray(body.whatToBring) ? body.whatToBring : [],
        hiring_tags: Array.isArray(body.hiringTags) ? body.hiringTags : ['No Placement Fee / Free Application'],
        applicant_notes: String(body.applicantNotes || '').trim() || null,
        authority_valid_from: body.authorityValidFrom || null,
        authority_valid_to: body.authorityValidTo || null,
        conflict_override_reason: String(body.conflictOverrideReason || '').trim() || null,
        verified_by: targetStatus === 'published' ? caller.userId : null,
        verified_at: targetStatus === 'published' ? nowIso : null,
        published_by: targetStatus === 'published' ? caller.userId : null,
        published_at: targetStatus === 'published' ? nowIso : null,
        created_by: caller.userId,
        updated_by: caller.userId,
        version: 1,
      })
      .select()
      .single();

    if (insertErr || !inserted) {
      return res.status(500).json({ success: false, error: insertErr?.message || 'Failed to create LRA.' });
    }

    if (positions.length > 0) {
      await admin.from('lra_positions').insert(
        positions.map((p: any, idx: number) => ({
          lra_event_id: inserted.id,
          position_title: normalizeTextKey(p.positionTitle),
          slots: Math.max(1, Math.floor(Number(p.slots) || 1)),
          education_groups: Array.isArray(p.educationGroups) ? p.educationGroups : [],
          job_category: p.jobCategory || null,
          salary_display: p.salaryDisplay || null,
          sort_order: idx,
        }))
      );
    }

    return res.status(201).json({ success: true, event: inserted });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Unexpected error creating LRA.' });
  }
}

export async function handleCancelLraEvent(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin, true);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const id = String(req.params?.id || '').trim();
    const reasonNote = String(req.body?.reasonNote || '').trim();
    if (!id || reasonNote.length < 5) {
      return res.status(400).json({ success: false, error: 'A cancellation reason (min 5 chars) is required.' });
    }

    const { data, error } = await admin
      .from('lra_events')
      .update({
        status: 'cancelled',
        cancel_reason: reasonNote,
        updated_by: caller.userId,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) return res.status(500).json({ success: false, error: error.message });
    return res.json({ success: true, event: data });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to cancel LRA.' });
  }
}

export async function handleUpdateLraEvent(req: Request, res: Response) {
  try {
    const admin = getAdminClient();
    if (!admin) return res.status(500).json({ success: false, error: 'Server credentials not configured.' });

    const caller = await verifyPesoCaller(req, admin);
    if (!caller.ok) return res.status(caller.status).json({ success: false, error: caller.error });

    const id = String(req.params?.id || '').trim();
    if (!id) return res.status(400).json({ success: false, error: 'Missing LRA event ID.' });

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const expectedVersion = Number(body.version);
    if (!Number.isFinite(expectedVersion) || expectedVersion < 1) {
      return res.status(400).json({ success: false, error: 'Missing or invalid optimistic lock version.' });
    }

    const { data: existing, error: fetchErr } = await admin
      .from('lra_events')
      .select('id, version, status, updated_by, updated_at')
      .eq('id', id)
      .maybeSingle();

    if (fetchErr) return res.status(500).json({ success: false, error: fetchErr.message });
    if (!existing) return res.status(404).json({ success: false, error: 'LRA event not found.' });

    const currentVersion = Number(existing.version || 1);
    if (currentVersion !== expectedVersion) {
      return res.status(409).json({
        success: false,
        code: 'VERSION_CONFLICT',
        error: 'This LRA was updated by another PESO officer while you were editing. Please reload before saving.',
        currentVersion,
      });
    }

    const positions = Array.isArray(body.positions) ? body.positions : null;
    const totalSlots = positions
      ? positions.reduce((sum: number, p: any) => sum + Math.max(0, Math.floor(Number(p?.slots) || 0)), 0)
      : undefined;

    const patchPayload: Record<string, any> = {
      updated_by: caller.userId,
      updated_at: new Date().toISOString(),
      version: currentVersion + 1,
    };

    if (body.eventName !== undefined) patchPayload.event_name = normalizeTextKey(body.eventName);
    if (body.entityType !== undefined) patchPayload.entity_type = body.entityType;
    if (body.companyName !== undefined) {
      const cn = normalizeTextKey(body.companyName);
      patchPayload.company_name = cn;
      patchPayload.company_name_normalized = cn;
    }
    if (body.peaLicenseNo !== undefined) patchPayload.pea_license_no = String(body.peaLicenseNo || '').trim() || null;
    if (body.companyOrigin !== undefined) patchPayload.company_origin = normalizeTextKey(body.companyOrigin) || null;
    if (body.workLocation !== undefined) patchPayload.work_location = normalizeTextKey(body.workLocation);
    if (body.venueName !== undefined) {
      const vn = normalizeTextKey(body.venueName);
      patchPayload.venue_name = vn;
      patchPayload.venue_name_normalized = vn;
    }
    if (body.isSameDay !== undefined) patchPayload.is_same_day = Boolean(body.isSameDay);
    if (body.startDate !== undefined) patchPayload.start_date = String(body.startDate).trim();
    if (body.endDate !== undefined) patchPayload.end_date = String(body.endDate).trim();
    if (body.dailyStartTime !== undefined) patchPayload.daily_start_time = String(body.dailyStartTime).trim();
    if (body.dailyEndTime !== undefined) patchPayload.daily_end_time = String(body.dailyEndTime).trim();
    if (body.focalName !== undefined) patchPayload.focal_name = normalizeTextKey(body.focalName) || null;
    if (body.focalContact !== undefined) patchPayload.focal_contact = String(body.focalContact || '').trim() || null;
    if (body.showFocalPublic !== undefined) patchPayload.show_focal_public = Boolean(body.showFocalPublic);
    if (body.whatToBring !== undefined) patchPayload.what_to_bring = Array.isArray(body.whatToBring) ? body.whatToBring : [];
    if (body.hiringTags !== undefined) patchPayload.hiring_tags = Array.isArray(body.hiringTags) ? body.hiringTags : [];
    if (body.applicantNotes !== undefined) patchPayload.applicant_notes = String(body.applicantNotes || '').trim() || null;
    if (totalSlots !== undefined) patchPayload.total_slots = totalSlots;

    const { data: updated, error: updateErr } = await admin
      .from('lra_events')
      .update(patchPayload)
      .eq('id', id)
      .eq('version', currentVersion)
      .select()
      .maybeSingle();

    if (updateErr) return res.status(500).json({ success: false, error: updateErr.message });
    if (!updated) {
      return res.status(409).json({
        success: false,
        code: 'VERSION_CONFLICT',
        error: 'This LRA was updated concurrently by another PESO officer. Please reload before saving.',
      });
    }

    if (positions) {
      await admin.from('lra_positions').delete().eq('lra_event_id', id);
      if (positions.length > 0) {
        await admin.from('lra_positions').insert(
          positions.map((p: any, idx: number) => ({
            lra_event_id: id,
            position_title: normalizeTextKey(p.positionTitle),
            slots: Math.max(1, Math.floor(Number(p.slots) || 1)),
            education_groups: Array.isArray(p.educationGroups) ? p.educationGroups : [],
            job_category: p.jobCategory || null,
            salary_display: p.salaryDisplay || null,
            sort_order: idx,
          }))
        );
      }
    }

    return res.json({ success: true, event: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to update LRA.' });
  }
}
