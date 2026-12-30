import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';

export type LraEntityType = 'direct_employer' | 'contractor' | 'pea';

export interface LraPositionDraft {
  id: string;
  positionTitle: string;
  slots: number;
  educationGroups: string[];
  salaryDisplay?: string;
}

export interface LraWizardModalProps {
  isOpen: boolean;
  isHeadAdmin: boolean;
  onClose: () => void;
  onSaved: (event: any) => void;
}

const EDUCATION_GROUPS = [
  'College Graduate',
  'High School Graduate',
  'Vocational / TESDA',
  'Out-of-School Youth',
];

const FREQUENT_ROXAS_VENUES = [
  'ROXAS MUNICIPAL GYMNASIUM',
  'ROXAS MUNICIPAL HALL COMPOUND',
  'PESO ROXAS OFFICE',
  'BARANGAY BAGUMBAYAN COVERED COURT',
  'BARANGAY DANGAY COVERED COURT',
];

const WHAT_TO_BRING_CHIPS = [
  'Resume / Bio-Data',
  'Valid Government ID',
  'NSRP Form (at PESO)',
  '2x2 ID Photo',
  'Black Ballpen',
  'Certificates (if any)',
];

const HIRING_SETUP_CHIPS = [
  'Initial Interview On-Site',
  'Possible Hiring on the Spot',
  'No Placement Fee / Free Application',
];

function formatReadableDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime12h(time24?: string): string {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  const h = Number(hStr);
  if (!Number.isFinite(h)) return time24;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr || '00'} ${suffix}`;
}

const INPUT_CLASS =
  'w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 dark:focus:border-[#2563EB] transition-colors';

const ACTIVE_CHIP_CLASS =
  'bg-blue-50 border-[#0B5FFF] text-[#1D4ED8] dark:bg-blue-500/15 dark:border-blue-400/50 dark:text-blue-200 font-bold';

const INACTIVE_CHIP_CLASS =
  'bg-white dark:bg-slate-800 border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5 font-semibold';

export const LraWizardModal: React.FC<LraWizardModalProps> = ({
  isOpen,
  isHeadAdmin,
  onClose,
  onSaved,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [showUnsavedPrompt, setShowUnsavedPrompt] = useState(false);

  // Step 1: Event & Jobs (zero pre-filled demo data)
  const [eventName, setEventName] = useState('');
  const [entityType, setEntityType] = useState<LraEntityType>('direct_employer');
  const [companyName, setCompanyName] = useState('');
  const [peaLicenseNo, setPeaLicenseNo] = useState('');
  const [companyOrigin, setCompanyOrigin] = useState('');
  const [sameAsOrigin, setSameAsOrigin] = useState(false);
  const [workLocation, setWorkLocation] = useState('');
  const [venuePreset, setVenuePreset] = useState('');
  const [customVenue, setCustomVenue] = useState('');
  const [isSameDay, setIsSameDay] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [dailyStartTime, setDailyStartTime] = useState('08:00');
  const [dailyEndTime, setDailyEndTime] = useState('16:00');
  const [focalName, setFocalName] = useState('');
  const [positions, setPositions] = useState<LraPositionDraft[]>([
    { id: `pos-${Date.now()}`, positionTitle: '', slots: 1, educationGroups: [] },
  ]);

  // Step 2: Applicant Guide
  const [whatToBring, setWhatToBring] = useState<string[]>([
    'Resume / Bio-Data',
    'Valid Government ID',
  ]);
  const [hiringTags, setHiringTags] = useState<string[]>([
    'No Placement Fee / Free Application',
  ]);
  const [applicantNotes, setApplicantNotes] = useState('');

  // Step 3: Verify & Publish (Dynamic Checklist)
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});
  const [authorityValidFrom, setAuthorityValidFrom] = useState('');
  const [authorityValidTo, setAuthorityValidTo] = useState('');
  const [conflictOverrideReason, setConflictOverrideReason] = useState('');

  // Real-time conflict check state
  const [venueConflicts, setVenueConflicts] = useState<any[]>([]);
  const [duplicateCompanyWarnings, setDuplicateCompanyWarnings] = useState<any[]>([]);

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resolvedVenue = venuePreset === '__other__' ? customVenue.trim() : venuePreset;
  const resolvedEndDate = isSameDay ? startDate : endDate;
  const resolvedWorkLoc = sameAsOrigin ? companyOrigin : workLocation;

  // Debounced real-time conflict check
  useEffect(() => {
    if (!isOpen || !startDate || (!resolvedVenue && !companyName.trim())) {
      setVenueConflicts([]);
      setDuplicateCompanyWarnings([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) return;

        const params = new URLSearchParams({
          venue: resolvedVenue,
          company: companyName.trim(),
          startDate,
          endDate: resolvedEndDate || startDate,
          startTime: dailyStartTime,
          endTime: dailyEndTime,
        });
        const resp = await fetch(resolveApiUrl(`/api/peso/lra/check-conflict?${params.toString()}`), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await resp.json().catch(() => null);
        if (resp.ok && json?.success) {
          setVenueConflicts(Array.isArray(json.venueConflicts) ? json.venueConflicts : []);
          setDuplicateCompanyWarnings(
            Array.isArray(json.duplicateCompanyWarnings) ? json.duplicateCompanyWarnings : []
          );
        }
      } catch {
        // Non-blocking live check
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [isOpen, resolvedVenue, companyName, startDate, resolvedEndDate, dailyStartTime, dailyEndTime]);

  const totalSlots = useMemo(
    () => positions.reduce((sum, p) => sum + Math.max(0, Math.floor(Number(p.slots) || 0)), 0),
    [positions]
  );

  const requiredDocs = useMemo(() => {
    const base = [
      { key: 'loi', label: 'Official Letter of Intent submitted to Municipal Mayor thru PESO Manager' },
      { key: 'mayors_permit', label: "Mayor's Approval / Special Permit for Local Recruitment Activity issued" },
      { key: 'business_permit', label: 'Business Permit / BIR Form 2303 verified' },
      { key: 'dole_standing', label: 'DOLE Certificate of No Pending Case / Legal Standing verified' },
      { key: 'company_profile', label: 'Company Profile & List of Vacancies with Qualifications on file' },
    ];
    if (entityType === 'contractor') {
      base.push({ key: 'do_174', label: 'DOLE D.O. 174-17 Certificate of Registration verified' });
    }
    if (entityType === 'pea') {
      base.push(
        { key: 'pea_license', label: 'Certified True Copy of valid PEA License verified' },
        { key: 'authority_recruit', label: 'DOLE Authority to Recruit verified (max 5 days)' },
        { key: 'nbi_clearance', label: 'Authorized representative name(s) & NBI Clearance verified' }
      );
    }
    return base;
  }, [entityType]);

  const missingForPublish = useMemo(() => {
    const missing: string[] = [];
    if (!eventName.trim()) missing.push('Event Name');
    if (!companyName.trim()) missing.push('Company / Agency Name');
    if (entityType === 'pea' && !peaLicenseNo.trim()) missing.push('Agency License No.');
    if (!resolvedWorkLoc.trim()) missing.push('Work Assignment Location');
    if (!resolvedVenue.trim()) missing.push('Event Venue');
    if (!startDate) missing.push('Start Date');
    if (!isSameDay && (!endDate || endDate < startDate)) missing.push('Valid End Date');
    if (dailyEndTime <= dailyStartTime) missing.push('Valid Daily Hours');
    if (positions.length === 0 || positions.some((p) => !p.positionTitle.trim() || p.slots < 1)) {
      missing.push('At least 1 valid Position');
    }
    if (venueConflicts.length > 0 && (!isHeadAdmin || conflictOverrideReason.trim().length < 5)) {
      missing.push('Resolve venue conflict');
    }
    requiredDocs.forEach((d) => {
      if (!checkedDocs[d.key]) missing.push(d.label.split(' ')[0] + ' check');
    });
    return missing;
  }, [
    eventName,
    companyName,
    entityType,
    peaLicenseNo,
    resolvedWorkLoc,
    resolvedVenue,
    startDate,
    isSameDay,
    endDate,
    dailyEndTime,
    dailyStartTime,
    positions,
    venueConflicts,
    isHeadAdmin,
    conflictOverrideReason,
    requiredDocs,
    checkedDocs,
  ]);

  if (!isOpen) return null;

  const isDirty = Boolean(eventName.trim() || companyName.trim() || startDate);

  const handleRequestClose = () => {
    if (isDirty) setShowUnsavedPrompt(true);
    else onClose();
  };

  const handleSubmit = async (targetStatus: 'draft' | 'published') => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg('');
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('Session expired. Please sign in again.');

      const resp = await fetch(resolveApiUrl('/api/peso/lra'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: targetStatus,
          eventName: eventName.trim().toUpperCase(),
          entityType,
          companyName: companyName.trim().toUpperCase(),
          peaLicenseNo: peaLicenseNo.trim(),
          companyOrigin: companyOrigin.trim().toUpperCase(),
          workLocation: resolvedWorkLoc.trim().toUpperCase(),
          venueName: resolvedVenue.trim().toUpperCase(),
          isSameDay,
          startDate: startDate || new Date().toISOString().slice(0, 10),
          endDate: resolvedEndDate || startDate || new Date().toISOString().slice(0, 10),
          dailyStartTime,
          dailyEndTime,
          focalName: focalName.trim().toUpperCase(),
          positions,
          whatToBring,
          hiringTags,
          applicantNotes: applicantNotes.trim(),
          authorityValidFrom: authorityValidFrom || null,
          authorityValidTo: authorityValidTo || null,
          conflictOverrideReason: conflictOverrideReason.trim() || null,
        }),
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error || `HTTP ${resp.status}: Could not save LRA.`);
      }
      onSaved(json.event);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save LRA.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={handleRequestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Schedule Local Recruitment Activity (LRA)"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[92dvh]"
      >
        {/* Clean E-Hanap Portal Modal Header (Blue + Slate, Zero Orange) */}
        <div className="bg-white dark:bg-slate-900 px-5 py-4 flex items-center justify-between gap-3 shrink-0 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/25 text-[#0B5FFF] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                Schedule Local Recruitment Activity (LRA)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                External Visiting Employer Drive Coordination
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleRequestClose}
            aria-label="Close modal"
            className="w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Number-Free Horizontal Tracking Stepper */}
        <nav
          aria-label="LRA scheduling progress"
          className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/60 shrink-0"
        >
          <ol className="flex items-start w-full max-w-xl mx-auto">
            {(
              [
                { num: 1 as const, label: 'Event & Jobs' },
                { num: 2 as const, label: 'Applicant Guide' },
                { num: 3 as const, label: 'Verify & Publish' },
              ]
            ).map((s, idx, arr) => {
              const isCompleted = step > s.num;
              const isCurrent = step === s.num;
              const isUpcoming = step < s.num;
              const statusLabel = isCompleted ? 'completed' : isCurrent ? 'current step' : 'upcoming';

              return (
                <React.Fragment key={s.num}>
                  <li className="flex flex-col items-center shrink-0 min-w-[76px] sm:min-w-[104px]">
                    <button
                      type="button"
                      disabled={isUpcoming}
                      onClick={() => {
                        if (!isUpcoming) setStep(s.num);
                      }}
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-label={`${s.label} — ${statusLabel}`}
                      className={`group flex flex-col items-center min-h-[44px] px-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FFF] transition-opacity ${
                        isUpcoming ? 'cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all duration-200 ${
                          isCompleted
                            ? 'bg-[#059669] dark:bg-emerald-500 text-white'
                            : isCurrent
                              ? 'bg-white dark:bg-slate-900 border-2 border-[#0B5FFF] dark:border-blue-400 ring-4 ring-[#0B5FFF]/15 dark:ring-blue-400/20'
                              : 'bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-white/20'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-4 h-4 stroke-[2.75]" />
                        ) : isCurrent ? (
                          <span className="w-2.5 h-2.5 rounded-full bg-[#0B5FFF] dark:bg-blue-400" />
                        ) : null}
                      </span>
                      <span
                        className={`mt-2 text-[11px] sm:text-xs text-center leading-tight transition-colors ${
                          isCompleted
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : isCurrent
                              ? 'text-[#0B5FFF] dark:text-blue-400 font-semibold'
                              : 'text-slate-400 dark:text-slate-500 font-medium'
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                  </li>
                  {idx < arr.length - 1 && (
                    <li aria-hidden="true" className="flex-1 flex items-center pt-[13px] px-1 sm:px-2">
                      <div
                        className={`h-[3px] w-full rounded-full transition-colors duration-200 ${
                          step > s.num
                            ? 'bg-[#059669] dark:bg-emerald-400'
                            : 'bg-slate-200 dark:bg-white/15'
                        }`}
                      />
                    </li>
                  )}
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        {/* Scrollable Step Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-500/15 dark:text-[#34D399] dark:border-emerald-400/30 uppercase tracking-wide">
                  PUBLIC · Visible to job seekers
                </span>
              </div>

              {/* Live Venue / Duplicate Company Conflict Alerts */}
              {venueConflicts.length > 0 && (
                <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs text-red-800 dark:text-red-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
                  <div>
                    <p className="font-bold">Venue Double-Booking Detected</p>
                    <p className="mt-0.5">
                      {resolvedVenue} is already scheduled for{' '}
                      <strong>{venueConflicts[0].event_name}</strong> ({venueConflicts[0].daily_start_time} –{' '}
                      {venueConflicts[0].daily_end_time}). Change the venue/time, or provide a Head Admin override reason in Step 3.
                    </p>
                  </div>
                </div>
              )}

              {duplicateCompanyWarnings.length > 0 && (
                <div className="p-3.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-xs text-[#1D4ED8] dark:text-blue-200 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Duplicate Company Schedule Notice</p>
                    <p className="mt-0.5">
                      {companyName} already has an overlapping LRA ({duplicateCompanyWarnings[0].event_name}). Confirm this is not a duplicate entry.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Event Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={eventName}
                    onChange={(e) => setEventName(e.target.value.toUpperCase())}
                    placeholder="e.g. Logistics Hiring Drive"
                    className={INPUT_CLASS}
                  />
                </div>

                {/* 3-Way Hiring Entity Type */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1.5">
                    Hiring Entity Type <span className="text-red-600">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'direct_employer', label: 'Direct Employer' },
                        { id: 'contractor', label: 'Contractor / Subcontractor' },
                        { id: 'pea', label: 'Licensed Agency (PEA)' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEntityType(opt.id)}
                        className={`min-h-[42px] px-3.5 rounded-xl text-xs border transition-colors cursor-pointer ${
                          entityType === opt.id ? ACTIVE_CHIP_CLASS : INACTIVE_CHIP_CLASS
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Company / Agency Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value.toUpperCase())}
                    placeholder="e.g. Southern Logistics Corp"
                    className={INPUT_CLASS}
                  />
                </div>

                {entityType === 'pea' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Agency License No. <span className="text-red-600">*</span>
                    </label>
                    <input
                      type="text"
                      value={peaLicenseNo}
                      onChange={(e) => setPeaLicenseNo(e.target.value)}
                      placeholder="DOLE PEA License No."
                      className={INPUT_CLASS}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Company Origin / Home Office
                    </label>
                    <input
                      type="text"
                      value={companyOrigin}
                      onChange={(e) => setCompanyOrigin(e.target.value.toUpperCase())}
                      placeholder="e.g. Calapan City"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Work Assignment Location <span className="text-red-600">*</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sameAsOrigin}
                        onChange={(e) => setSameAsOrigin(e.target.checked)}
                        className="accent-[#0B5FFF] w-3.5 h-3.5"
                      />
                      Same as origin
                    </label>
                  </div>
                  <input
                    type="text"
                    disabled={sameAsOrigin}
                    value={resolvedWorkLoc}
                    onChange={(e) => setWorkLocation(e.target.value.toUpperCase())}
                    placeholder="e.g. Roxas, Oriental Mindoro"
                    className={`${INPUT_CLASS} disabled:opacity-60`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Event Venue in Roxas <span className="text-red-600">*</span>
                  </label>
                  <select
                    value={venuePreset}
                    onChange={(e) => setVenuePreset(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select local venue...</option>
                    {FREQUENT_ROXAS_VENUES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                    <option value="__other__">Other / Custom Venue</option>
                  </select>
                  {venuePreset === '__other__' && (
                    <input
                      type="text"
                      value={customVenue}
                      onChange={(e) => setCustomVenue(e.target.value.toUpperCase())}
                      placeholder="Enter custom venue name"
                      className={`mt-2 ${INPUT_CLASS}`}
                    />
                  )}
                </div>

                {/* Schedule */}
                <div className="sm:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Start Date *
                    </label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-xs font-bold text-slate-700 dark:text-slate-200">End Date *</label>
                      <label className="text-[10px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isSameDay}
                          onChange={(e) => setIsSameDay(e.target.checked)}
                          className="accent-[#0B5FFF] w-3.5 h-3.5"
                        />
                        1-day
                      </label>
                    </div>
                    <input
                      type="date"
                      disabled={isSameDay}
                      value={resolvedEndDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      className={`${INPUT_CLASS} disabled:opacity-50`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Start Time *
                    </label>
                    <input
                      type="time"
                      value={dailyStartTime}
                      onChange={(e) => setDailyStartTime(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      End Time *
                    </label>
                    <input
                      type="time"
                      value={dailyEndTime}
                      onChange={(e) => setDailyEndTime(e.target.value)}
                      className={INPUT_CLASS}
                    />
                  </div>
                </div>
              </div>

              {/* Dynamic Open Positions + Read-Only Auto-Summed Total Slots */}
              <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Open Positions <span className="text-red-600">*</span>
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Total Slots Available:{' '}
                      <strong className="text-[#0B5FFF] dark:text-blue-400 tabular-nums">
                        {totalSlots}
                      </strong>{' '}
                      (auto-summed)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPositions([
                        ...positions,
                        { id: `pos-${Date.now()}`, positionTitle: '', slots: 1, educationGroups: [] },
                      ])
                    }
                    className={`min-h-[38px] px-3.5 rounded-xl text-xs border inline-flex items-center gap-1 cursor-pointer ${ACTIVE_CHIP_CLASS}`}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Position
                  </button>
                </div>

                {positions.map((pos) => (
                  <div
                    key={pos.id}
                    className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] space-y-2.5"
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={pos.positionTitle}
                        onChange={(e) =>
                          setPositions(
                            positions.map((x) =>
                              x.id === pos.id ? { ...x, positionTitle: e.target.value.toUpperCase() } : x
                            )
                          )
                        }
                        placeholder="Position Title (e.g. Warehouse Clerk)"
                        className={`flex-1 ${INPUT_CLASS}`}
                      />
                      <input
                        type="number"
                        min={1}
                        value={pos.slots}
                        onChange={(e) =>
                          setPositions(
                            positions.map((x) =>
                              x.id === pos.id ? { ...x, slots: Math.max(1, Number(e.target.value) || 1) } : x
                            )
                          )
                        }
                        aria-label="Slots"
                        className="w-20 min-h-[44px] px-2.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-sm text-slate-900 dark:text-white text-center focus:outline-none focus:border-[#0B5FFF]"
                      />
                      {positions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setPositions(positions.filter((x) => x.id !== pos.id))}
                          className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                          aria-label="Remove position"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {EDUCATION_GROUPS.map((grp) => {
                        const active = pos.educationGroups.includes(grp);
                        return (
                          <button
                            key={grp}
                            type="button"
                            onClick={() =>
                              setPositions(
                                positions.map((x) =>
                                  x.id === pos.id
                                    ? {
                                        ...x,
                                        educationGroups: active
                                          ? x.educationGroups.filter((g) => g !== grp)
                                          : [...x.educationGroups, grp],
                                      }
                                    : x
                                )
                              )
                            }
                            className={`px-3 py-1 rounded-full text-[11px] border transition-colors cursor-pointer ${
                              active ? ACTIVE_CHIP_CLASS : INACTIVE_CHIP_CLASS
                            }`}
                          >
                            {grp}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-500/15 dark:text-[#34D399] dark:border-emerald-400/30 uppercase tracking-wide">
                PUBLIC · Applicant Guide
              </span>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  What to Bring (Tap to toggle)
                </label>
                <div className="flex flex-wrap gap-2">
                  {WHAT_TO_BRING_CHIPS.map((chip) => {
                    const active = whatToBring.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() =>
                          setWhatToBring(
                            active ? whatToBring.filter((c) => c !== chip) : [...whatToBring, chip]
                          )
                        }
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs border cursor-pointer transition-colors ${
                          active ? ACTIVE_CHIP_CLASS : INACTIVE_CHIP_CLASS
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 space-y-2.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Hiring Setup Chips
                </label>
                <div className="flex flex-wrap gap-2">
                  {HIRING_SETUP_CHIPS.map((chip) => {
                    const active = hiringTags.includes(chip);
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() =>
                          setHiringTags(
                            active ? hiringTags.filter((c) => c !== chip) : [...hiringTags, chip]
                          )
                        }
                        className={`min-h-[38px] px-3.5 rounded-xl text-xs border cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-50 border-emerald-400 text-[#059669] dark:bg-emerald-500/15 dark:border-emerald-400/40 dark:text-[#34D399] font-bold'
                            : INACTIVE_CHIP_CLASS
                        }`}
                      >
                        {chip}
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Reminder: Under DOLE D.O. 216-20, local private employment agencies may not charge placement fees to workers.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Short Applicant Notes (Optional, max 300 chars)
                </label>
                <textarea
                  rows={3}
                  maxLength={300}
                  value={applicantNotes}
                  onChange={(e) => setApplicantNotes(e.target.value)}
                  placeholder="e.g. Dress code, morning cutoff, registration desk location"
                  className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left: Smart Legality Checklist */}
              <div className="lg:col-span-7 space-y-3 bg-slate-50 dark:bg-white/[0.03] p-4 rounded-xl border border-slate-200 dark:border-white/10">
                <span className="inline-block text-[10px] font-bold px-2.5 py-1 rounded-full bg-slate-200/80 dark:bg-white/10 text-slate-700 dark:text-slate-300 uppercase tracking-wide">
                  INTERNAL PESO ONLY · Never shown publicly
                </span>

                <div className="space-y-2 pt-1">
                  {requiredDocs.map((doc) => {
                    const checked = Boolean(checkedDocs[doc.key]);
                    return (
                      <button
                        key={doc.key}
                        type="button"
                        onClick={() => setCheckedDocs({ ...checkedDocs, [doc.key]: !checked })}
                        className="w-full p-2.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 flex items-start gap-2.5 text-left cursor-pointer hover:border-[#0B5FFF]/50 transition-colors"
                      >
                        <span
                          className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            checked
                              ? 'bg-[#0B5FFF] border-[#0B5FFF] text-white'
                              : 'border-slate-300 dark:border-slate-600 bg-white dark:bg-transparent'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </span>
                        <span className="text-xs text-slate-800 dark:text-slate-200">
                          {doc.label} <span className="text-red-600">*</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {entityType === 'pea' && (
                  <div className="grid grid-cols-2 gap-2.5 pt-2">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Authority Valid From *
                      </label>
                      <input
                        type="date"
                        value={authorityValidFrom}
                        onChange={(e) => setAuthorityValidFrom(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                        Authority Valid To * (max 5 days)
                      </label>
                      <input
                        type="date"
                        value={authorityValidTo}
                        onChange={(e) => setAuthorityValidTo(e.target.value)}
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                )}

                {isHeadAdmin && (
                  <div className="pt-2">
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Head Admin Venue Conflict Override Reason (only if overriding overlap)
                    </label>
                    <input
                      type="text"
                      value={conflictOverrideReason}
                      onChange={(e) => setConflictOverrideReason(e.target.value)}
                      placeholder="e.g. Gymnasium divided into Hall A & Hall B"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}
              </div>

              {/* Right: Live Public Announcement Card Preview */}
              <div className="lg:col-span-5 space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  Public Announcement Preview
                </span>
                <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-4 space-y-3 shadow-xs">
                  <div className="flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-500/15 dark:text-[#34D399] dark:border-emerald-400/30 text-[10px] font-bold">
                      <ShieldCheck className="w-3 h-3" /> VERIFIED BY PESO ROXAS
                    </span>
                    {hiringTags.includes('No Placement Fee / Free Application') && (
                      <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] border border-blue-200 dark:bg-blue-500/15 dark:text-blue-200 dark:border-blue-400/30 text-[10px] font-bold">
                        NO PLACEMENT FEE
                      </span>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white uppercase">
                      {eventName || 'EVENT NAME'}
                    </h3>
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {companyName || 'COMPANY NAME'}
                      {entityType === 'pea' && peaLicenseNo ? ` · License ${peaLicenseNo}` : ''}
                    </p>
                  </div>

                  <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                    <p>
                      <strong>Date:</strong> {formatReadableDate(startDate)}
                      {!isSameDay && resolvedEndDate ? ` – ${formatReadableDate(resolvedEndDate)}` : ''}
                    </p>
                    <p>
                      <strong>Time:</strong> {formatTime12h(dailyStartTime)} – {formatTime12h(dailyEndTime)}
                    </p>
                    <p>
                      <strong>Venue:</strong> {resolvedVenue || '—'}
                    </p>
                    <p>
                      <strong>Work Site:</strong> {resolvedWorkLoc || '—'}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 dark:border-white/10">
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Open Roles ({totalSlots} total slots)
                    </p>
                    <ul className="space-y-0.5 text-xs text-slate-600 dark:text-slate-300">
                      {positions.map((p) => (
                        <li key={p.id}>
                          • {p.positionTitle || 'Position'} ({p.slots})
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Inline Publish Readiness Hint */}
        {step === 3 && missingForPublish.length > 0 && (
          <div className="px-5 py-2 bg-blue-50 dark:bg-blue-500/10 border-t border-blue-200 dark:border-blue-400/20 text-xs text-[#1D4ED8] dark:text-blue-200">
            <strong>{missingForPublish.length} item(s) left to publish:</strong>{' '}
            {missingForPublish.slice(0, 3).join(', ')}
            {missingForPublish.length > 3 ? ` (+${missingForPublish.length - 3} more)` : ''} — or click Save Draft.
          </div>
        )}

        {/* Footer Actions — System Primary Blue + Neutral Secondary */}
        <div className="px-5 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleRequestClose}
              className="min-h-[42px] px-3 text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((step - 1) as 1 | 2 | 3)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleSubmit('draft')}
              className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
            >
              Save Draft
            </button>
          </div>

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((step + 1) as 1 | 2 | 3)}
                className="min-h-[42px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-blue-500 text-white text-xs font-bold shadow-xs cursor-pointer transition-colors"
              >
                Next Step →
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || missingForPublish.length > 0}
                onClick={() => handleSubmit('published')}
                className="min-h-[42px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-bold shadow-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                Publish LRA
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 3-Button Unsaved Changes Prompt */}
      {showUnsavedPrompt && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowUnsavedPrompt(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 p-5 max-w-sm w-full space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Unsaved LRA Changes</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Would you like to save this LRA as a private draft before closing?
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowUnsavedPrompt(false);
                  handleSubmit('draft');
                }}
                className="min-h-[42px] rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => setShowUnsavedPrompt(false)}
                className="min-h-[42px] rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl text-xs font-semibold text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10 cursor-pointer"
              >
                Discard Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
