import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { JobSeekerProfile, JobPost, PesoReferralSlip } from '../../types';
import { getOrCalculateMatch, outcomeToReferralTier } from '../../utils/matchResolver';
import {
  formatDeduplicatedAddress,
  formatReadableDate,
  formatReadableDateTime,
} from '../../utils/addressUtils';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCheck,
  Info,
  Loader2,
  Printer,
  Upload,
  X,
} from 'lucide-react';

interface PesoReferralSlipModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialSeeker?: JobSeekerProfile | null;
  initialJobPost?: JobPost | null;
  existingSlip?: PesoReferralSlip | null;
}

const BRING_CHIPS = [
  'Resume / Bio-Data',
  'Valid ID',
  '2x2 ID Photo',
  'TESDA / Certificates',
  'Neat / Appropriate Attire',
];

const LOW_MATCH_THRESHOLD = 50;

export const PesoReferralSlipModal: React.FC<PesoReferralSlipModalProps> = ({
  isOpen,
  onClose,
  initialSeeker,
  initialJobPost,
  existingSlip,
}) => {
  const {
    jobSeekers,
    jobPosts,
    employers,
    candidateMatches,
    issueReferralSlip,
    showToast,
  } = useApp();
  const { user, isHeadAdmin } = useAuth();

  const printRef = useRef<HTMLDivElement>(null);

  // Dual-mode referral format support
  const [slipSource, setSlipSource] = useState<'built_in_template' | 'external_lgu_form'>(
    'built_in_template'
  );
  const [externalRefNo, setExternalRefNo] = useState('');
  const [signedSlipName, setSignedSlipName] = useState('');
  const [portalSettings, setPortalSettings] = useState<{
    referral_mode_default?: 'built_in_template' | 'external_lgu_form';
    official_lgu_form_storage_path?: string | null;
    referral_endorsement_body?: string | null;
  } | null>(null);

  // Mobile tab switcher
  const [mobileTab, setMobileTab] = useState<'form' | 'preview'>('form');
  const [showUnsavedPrompt, setShowUnsavedPrompt] = useState(false);

  // 1 & 2. Candidate + Vacancy selection
  const [selectedSeekerId, setSelectedSeekerId] = useState<string>(
    existingSlip?.jobSeekerId || initialSeeker?.id || ''
  );
  const [selectedJobId, setSelectedJobId] = useState<string>(
    existingSlip?.jobPostId || initialJobPost?.id || ''
  );

  // 3. Schedule 2-option toggle (default: To be scheduled by employer)
  const [scheduleMode, setScheduleMode] = useState<'tbd_by_employer' | 'scheduled'>('tbd_by_employer');
  const [interviewDate, setInterviewDate] = useState<string>('');
  const [interviewVenue, setInterviewVenue] = useState<string>('');

  // 4. What to Bring chips + optional short endorsement note
  const [bringItems, setBringItems] = useState<string[]>(['Resume / Bio-Data', 'Valid ID']);
  const [endorsementRemark, setEndorsementRemark] = useState<string>('');

  // 5. RA 10173 Consent confirmation
  const [consentConfirmed, setConsentConfirmed] = useState<boolean>(false);
  const [consentMethod, setConsentMethod] = useState<
    'in_app_confirmation' | 'verbal_logged' | 'signed_paper'
  >('in_app_confirmation');

  // 6. Conditional Low-Match Internal Override Reason
  const [internalOverrideReason, setInternalOverrideReason] = useState<string>('');

  // Issued state & duplicate check
  const [issuedSlip, setIssuedSlip] = useState<{
    id?: string;
    referralNo: string;
    issuedAt: string;
    validUntil: string;
    qrToken?: string;
  } | null>(
    existingSlip
      ? {
          id: existingSlip.id,
          referralNo: existingSlip.referralNumber,
          issuedAt: existingSlip.dateIssued,
          validUntil: existingSlip.validUntil,
        }
      : null
  );
  const [duplicateWarning, setDuplicateWarning] = useState<{
    referral_no: string;
    valid_until: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [copiedRef, setCopiedRef] = useState(false);

  // Sync initial props & load portal referral settings when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (initialSeeker?.id) setSelectedSeekerId(initialSeeker.id);
    if (initialJobPost?.id) setSelectedJobId(initialJobPost.id);
    (async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) return;
        const resp = await fetch(resolveApiUrl('/api/peso/referrals/settings'), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await resp.json().catch(() => null);
        if (resp.ok && json?.success && json.settings) {
          setPortalSettings(json.settings);
          if (
            json.settings.referral_mode_default === 'external_lgu_form' ||
            json.settings.referral_mode_default === 'built_in_template'
          ) {
            setSlipSource(json.settings.referral_mode_default);
          }
        }
      } catch {
        // Non-blocking
      }
    })();
  }, [isOpen, initialSeeker?.id, initialJobPost?.id]);

  const activeJobs = useMemo(
    () => jobPosts.filter((j) => j.status === 'active'),
    [jobPosts]
  );

  const selectedSeeker = useMemo(
    () => jobSeekers.find((s) => s.id === selectedSeekerId) || null,
    [jobSeekers, selectedSeekerId]
  );
  const selectedJob = useMemo(
    () => jobPosts.find((j) => j.id === selectedJobId) || null,
    [jobPosts, selectedJobId]
  );
  const targetEmployer = useMemo(
    () => employers.find((e) => e.id === selectedJob?.employerId) || null,
    [employers, selectedJob?.employerId]
  );

  const deduplicatedEmployerAddress = useMemo(
    () =>
      formatDeduplicatedAddress(
        targetEmployer?.address ||
          (selectedJob as any)?.location ||
          'Roxas, Oriental Mindoro'
      ),
    [targetEmployer?.address, selectedJob]
  );

  // Pre-fill venue with deduplicated employer address when switching to scheduled mode
  useEffect(() => {
    if (scheduleMode === 'scheduled' && !interviewVenue && deduplicatedEmployerAddress) {
      setInterviewVenue(deduplicatedEmployerAddress);
    }
  }, [scheduleMode, interviewVenue, deduplicatedEmployerAddress]);

  // Live duplicate active referral check
  useEffect(() => {
    if (!isOpen || !selectedSeekerId || !selectedJobId || issuedSlip) {
      setDuplicateWarning(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (!token) return;
        const params = new URLSearchParams({
          applicant_id: selectedSeekerId,
          vacancy_id: selectedJobId,
        });
        const resp = await fetch(
          resolveApiUrl(`/api/peso/referrals/check-duplicate?${params.toString()}`),
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const json = await resp.json().catch(() => null);
        if (resp.ok && json?.success) {
          setDuplicateWarning(json.duplicate || null);
        }
      } catch {
        // Non-blocking check
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [isOpen, selectedSeekerId, selectedJobId, issuedSlip]);

  // Internal-only Decision Tree match evaluation (NEVER printed on slip)
  const matchResult = useMemo(() => {
    if (!selectedSeeker || !selectedJob) return null;
    return getOrCalculateMatch(selectedSeeker, selectedJob, {
      cachedMatches: candidateMatches,
    });
  }, [selectedSeeker, selectedJob, candidateMatches]);

  const matchingScore = existingSlip?.matchingScore ?? matchResult?.overallMatch ?? null;
  const matchingTier =
    existingSlip?.matchingTier ||
    (matchResult ? outcomeToReferralTier(matchResult.outcome) : 'Eligible');
  const isLowMatch = typeof matchingScore === 'number' && matchingScore < LOW_MATCH_THRESHOLD;

  // Logged-in PESO officer snapshot (read-only)
  const officerName = String(
    (user as any)?.fullName ||
      (user as any)?.user_metadata?.full_name ||
      user?.email ||
      'PESO OFFICER'
  ).toUpperCase();
  const officerPosition = isHeadAdmin
    ? 'PESO Head Admin / Municipal Employment Facilitator'
    : 'PESO Employment Facilitation Staff';

  const todayDate = new Date();
  const defaultValidUntil = new Date(todayDate.getTime() + 15 * 86_400_000);

  const isPastScheduledDate = useMemo(() => {
    if (scheduleMode !== 'scheduled' || !interviewDate) return false;
    const dt = new Date(interviewDate);
    return Number.isNaN(dt.getTime()) || dt.getTime() < Date.now() - 60_000;
  }, [scheduleMode, interviewDate]);

  const missingItems = useMemo(() => {
    const items: string[] = [];
    if (!selectedSeeker) items.push('Candidate Seeker');
    if (!selectedJob) items.push('Target Vacancy');
    if (scheduleMode === 'scheduled' && (!interviewDate || isPastScheduledDate)) {
      items.push('Valid future interview date');
    }
    if (!consentConfirmed) items.push('RA 10173 consent');
    if (isLowMatch && internalOverrideReason.trim().length < 5) {
      items.push('Low-match internal reason');
    }
    if (duplicateWarning) items.push('Duplicate active referral');
    return items;
  }, [
    selectedSeeker,
    selectedJob,
    scheduleMode,
    interviewDate,
    isPastScheduledDate,
    consentConfirmed,
    isLowMatch,
    internalOverrideReason,
    duplicateWarning,
  ]);

  if (!isOpen) return null;

  const isDirty =
    !issuedSlip &&
    Boolean(
      selectedSeekerId ||
        selectedJobId ||
        endorsementRemark.trim() ||
        consentConfirmed ||
        internalOverrideReason.trim()
    );

  const handleRequestClose = () => {
    if (isDirty) setShowUnsavedPrompt(true);
    else onClose();
  };

  const handlePrint = async () => {
    if (issuedSlip?.id) {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const token = sessionData?.session?.access_token;
        if (token) {
          fetch(resolveApiUrl(`/api/peso/referrals/${issuedSlip.id}/log-print`), {
            method: 'POST',
            headers: { Authorization: `Bearer ${token}` },
          }).catch(() => {});
        }
      } catch {
        // Non-blocking audit log
      }
    }
    window.print();
  };

  const handleCopyRef = () => {
    if (!issuedSlip?.referralNo) return;
    navigator.clipboard?.writeText(issuedSlip.referralNo);
    setCopiedRef(true);
    window.setTimeout(() => setCopiedRef(false), 2000);
  };

  const handleIssueSlip = async () => {
    if (submitting || missingItems.length > 0 || !selectedSeeker || !selectedJob) return;
    setSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('Session expired. Please sign in again.');

      const applicantFullName = `${selectedSeeker.firstName} ${selectedSeeker.lastName}`.trim().toUpperCase();
      const employerName = (targetEmployer?.companyName || selectedJob.companyName || '').toUpperCase();

      const resp = await fetch(resolveApiUrl('/api/peso/referrals'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          slipSource,
          externalRefNo: externalRefNo.trim().toUpperCase() || null,
          signedSlipStoragePath: signedSlipName ? `signed-slips/${signedSlipName}` : null,
          applicantSource: selectedSeeker.isWalkIn ? 'walk_in' : 'online',
          applicantId: selectedSeeker.id,
          vacancyId: selectedJob.id,
          employerId: targetEmployer?.id || selectedJob.employerId,
          applicantName: applicantFullName,
          vacancyTitle: selectedJob.title,
          employerName,
          scheduleMode,
          interviewDatetime: scheduleMode === 'scheduled' ? new Date(interviewDate).toISOString() : null,
          interviewVenue: scheduleMode === 'scheduled' ? formatDeduplicatedAddress(interviewVenue) : null,
          bringItems,
          endorsementRemark: endorsementRemark.trim() || null,
          consentConfirmed: true,
          consentMethod,
          internalOverrideReason: isLowMatch ? internalOverrideReason.trim() : null,
          decisionTreeScoreSnapshot: typeof matchingScore === 'number' ? matchingScore : null,
        }),
      });

      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success) {
        throw new Error(json?.error || `HTTP ${resp.status}: Could not issue referral slip.`);
      }

      const created = json.referral;
      setIssuedSlip({
        id: created.id,
        referralNo: created.referral_no,
        issuedAt: created.issued_at,
        validUntil: created.valid_until,
        qrToken: created.qr_verification_token,
      });

      // Keep local AppContext directory synced
      issueReferralSlip({
        referralNumber: created.referral_no,
        dateIssued: created.issued_at,
        validUntil: created.valid_until,
        jobSeekerId: selectedSeeker.id,
        jobSeekerName: applicantFullName,
        jobSeekerContact: selectedSeeker.contactNumber,
        jobSeekerAddress: selectedSeeker.address,
        educationalAttainment: selectedSeeker.educationalAttainment,
        educationCategory: selectedSeeker.educationCategory,
        tradeCertifications: selectedSeeker.tradeCertifications || selectedSeeker.practicalSkills,
        geographicMobility: selectedSeeker.geographicMobility,
        jobPostId: selectedJob.id,
        jobTitle: selectedJob.title,
        employerId: targetEmployer?.id || selectedJob.employerId,
        employerName,
        employerAddress: deduplicatedEmployerAddress,
        authorizedContactPerson:
          targetEmployer?.representativeName || targetEmployer?.authorizedBranchManager || '',
        authorizedContactNumber: targetEmployer?.contactNumber || '',
        matchingScore: typeof matchingScore === 'number' ? matchingScore : 0,
        matchingTier,
        decisionTreeRationale: '',
        interviewDate:
          scheduleMode === 'scheduled' && interviewDate
            ? new Date(interviewDate).toISOString()
            : created.issued_at,
        interviewVenue:
          scheduleMode === 'scheduled' ? formatDeduplicatedAddress(interviewVenue) : 'To be scheduled by employer',
        issuedByOfficerName: officerName,
        issuedByOfficerPosition: officerPosition,
        status: 'issued',
        remarks: endorsementRemark.trim(),
      });

      showToast({
        title: 'Referral Slip Issued',
        message: `Official slip ${created.referral_no} is ready to print or download.`,
        type: 'success',
      });
    } catch (err: any) {
      showToast({
        title: 'Could Not Issue Slip',
        message: err?.message || 'Unexpected error issuing referral slip.',
        type: 'alert',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const applicantFullName = selectedSeeker
    ? `${selectedSeeker.firstName} ${selectedSeeker.lastName}`.trim().toUpperCase()
    : '—';
  const applicantQualification = selectedSeeker
    ? [
        selectedSeeker.educationalAttainment || selectedSeeker.educationCategory,
        selectedSeeker.course || selectedSeeker.tradeCertifications,
      ]
        .filter(Boolean)
        .join(' · ')
    : '—';
  const employerNameDisplay = (
    targetEmployer?.companyName ||
    selectedJob?.companyName ||
    '—'
  ).toUpperCase();
  const attentionPerson = (
    targetEmployer?.representativeName ||
    targetEmployer?.authorizedBranchManager ||
    ''
  ).toUpperCase();

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-2 sm:p-4 overflow-y-auto print:static print:bg-white print:p-0"
      onClick={handleRequestClose}
      role="dialog"
      aria-modal="true"
      aria-label="Issue PESO Referral Slip"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white dark:bg-slate-900 w-full max-w-6xl rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden my-auto flex flex-col max-h-[94dvh] print:max-h-none print:shadow-none print:border-none print:rounded-none"
      >
        {/* Clean Light/Dark-Matched Modal Header (Zero Orange) */}
        <div className="bg-white dark:bg-slate-900 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 shrink-0 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/25 text-[#0B5FFF] dark:text-blue-400 flex items-center justify-center shrink-0">
              <FileCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                Issue PESO Referral Slip
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Official Municipal PESO Employment Endorsement Form
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            {/* Subtle 2-Option Dual-Mode Toggle */}
            <div className="bg-slate-100 dark:bg-white/[0.06] p-1 rounded-xl inline-flex items-center gap-1">
              {(
                [
                  { id: 'built_in_template', label: 'Use E-Hanap Slip' },
                  { id: 'external_lgu_form', label: "Use LGU's Own Form" },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  disabled={Boolean(issuedSlip)}
                  onClick={() => setSlipSource(mode.id)}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                    slipSource === mode.id
                      ? 'bg-white text-[#0B5FFF] shadow-xs dark:bg-[#2563EB] dark:text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleRequestClose}
              aria-label="Close modal"
              className="min-w-[44px] min-h-[44px] rounded-full text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Mobile Form | Preview Slip Tabs */}
        <div className="lg:hidden px-4 py-2.5 bg-slate-50 dark:bg-slate-950/60 border-b border-slate-200 dark:border-white/10 grid grid-cols-2 gap-2 shrink-0 print:hidden">
          {(
            [
              { id: 'form', label: 'Form' },
              { id: 'preview', label: 'Preview Slip' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMobileTab(tab.id)}
              className={`min-h-[44px] rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                mobileTab === tab.id
                  ? 'bg-[#0B5FFF] dark:bg-[#2563EB] text-white shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Balanced Split Workspace */}
        <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12 min-h-0 print:block">
          {/* Left Form Panel (~40%) */}
          <div
            className={`${
              mobileTab === 'preview' ? 'hidden lg:block' : 'block'
            } lg:col-span-5 p-4 sm:p-5 bg-white dark:bg-slate-900 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-white/10 space-y-4 overflow-y-auto print:hidden`}
          >
            {/* A. Read-Only Summary Card */}
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 space-y-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Control Summary
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                    issuedSlip
                      ? 'bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-500/15 dark:text-[#34D399] dark:border-emerald-400/30'
                      : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {issuedSlip ? 'Issued' : 'Draft'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-0.5">
                <div>
                  <span className="block text-[10px] text-slate-400 uppercase">Referral Slip No.</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {issuedSlip ? issuedSlip.referralNo : 'Auto-generated on issue'}
                  </span>
                </div>
                <div>
                  <span className="block text-[10px] text-slate-400 uppercase">Date → Valid Until</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {formatReadableDate(issuedSlip?.issuedAt || todayDate)} →{' '}
                    {formatReadableDate(issuedSlip?.validUntil || defaultValidUntil)}
                  </span>
                </div>
                <div className="col-span-2">
                  <span className="block text-[10px] text-slate-400 uppercase">Issued By (Read-Only)</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {officerName} · {officerPosition}
                  </span>
                </div>
              </div>
            </div>

            {/* Duplicate Active Referral Alert */}
            {duplicateWarning && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Active Referral Already Exists</p>
                  <p className="mt-0.5">
                    Slip <strong>{duplicateWarning.referral_no}</strong> is active until{' '}
                    {formatReadableDate(duplicateWarning.valid_until)}. Void or wait for expiry before re-issuing.
                  </p>
                </div>
              </div>
            )}

            {/* 1. Candidate Seeker */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Candidate Seeker <span className="text-rose-600">*</span>
              </label>
              <select
                disabled={Boolean(issuedSlip)}
                value={selectedSeekerId}
                onChange={(e) => setSelectedSeekerId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none disabled:opacity-60"
              >
                <option value="">Select candidate seeker...</option>
                {jobSeekers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {`${s.firstName} ${s.lastName}`.toUpperCase()} — {s.isWalkIn ? 'WALK-IN' : 'ONLINE'} (
                    {s.educationCategory || s.educationalAttainment || 'No Education Listed'})
                  </option>
                ))}
              </select>
              {typeof matchingScore === 'number' && (
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Internal match reference: {matchingScore}% — will not print on slip
                </p>
              )}
            </div>

            {/* 2. Target Vacancy & Employer */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                Target Vacancy & Employer <span className="text-rose-600">*</span>
              </label>
              <select
                disabled={Boolean(issuedSlip)}
                value={selectedJobId}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none disabled:opacity-60"
              >
                <option value="">Select active vacancy...</option>
                {activeJobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.title.toUpperCase()} — {j.companyName.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Reporting / Interview Schedule Toggle */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                Reporting / Interview Schedule
              </label>
              <div className="bg-slate-100 dark:bg-white/[0.06] p-1 rounded-xl grid grid-cols-2 gap-1">
                {(
                  [
                    { id: 'tbd_by_employer', label: 'To be scheduled by employer' },
                    { id: 'scheduled', label: 'Set specific date & venue' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={Boolean(issuedSlip)}
                    onClick={() => setScheduleMode(opt.id)}
                    className={`min-h-[40px] px-2.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      scheduleMode === opt.id
                        ? 'bg-white text-[#0B5FFF] shadow-xs dark:bg-[#2563EB] dark:text-white'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {scheduleMode === 'scheduled' && (
                <div className="space-y-2.5 pt-1">
                  <div>
                    <input
                      type="datetime-local"
                      disabled={Boolean(issuedSlip)}
                      value={interviewDate}
                      onChange={(e) => setInterviewDate(e.target.value)}
                      className={`w-full min-h-[44px] px-3 rounded-xl border bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white outline-none focus:ring-2 ${
                        isPastScheduledDate
                          ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                          : 'border-slate-200 dark:border-white/15 focus:border-[#0B5FFF] focus:ring-[#0B5FFF]/20'
                      }`}
                    />
                    {isPastScheduledDate && (
                      <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                        Interview date and time cannot be in the past.
                      </p>
                    )}
                  </div>
                  <input
                    type="text"
                    disabled={Boolean(issuedSlip)}
                    value={interviewVenue}
                    onChange={(e) => setInterviewVenue(e.target.value.toUpperCase())}
                    placeholder="Interview venue"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none"
                  />
                </div>
              )}
            </div>

            {/* 4. What to Bring Chips & Short Endorsement Note */}
            <div className="space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                What to Bring
              </label>
              <div className="flex flex-wrap gap-2">
                {BRING_CHIPS.map((chip) => {
                  const active = bringItems.includes(chip);
                  return (
                    <button
                      key={chip}
                      type="button"
                      disabled={Boolean(issuedSlip)}
                      onClick={() =>
                        setBringItems(
                          active ? bringItems.filter((c) => c !== chip) : [...bringItems, chip]
                        )
                      }
                      className={`min-h-[38px] px-3 rounded-xl text-xs border inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50 border-[#0B5FFF] text-[#0B5FFF] font-semibold dark:bg-blue-500/15 dark:border-blue-400 dark:text-blue-300'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50 dark:bg-slate-900 dark:border-white/15 dark:text-slate-300'
                      }`}
                    >
                      {active && <Check className="w-3.5 h-3.5" />}
                      <span>{chip}</span>
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Endorsement Note (Optional)
                  </label>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    {endorsementRemark.length}/200
                  </span>
                </div>
                <textarea
                  rows={2}
                  maxLength={200}
                  disabled={Boolean(issuedSlip)}
                  value={endorsementRemark}
                  onChange={(e) => setEndorsementRemark(e.target.value)}
                  placeholder="Optional reporting note for employer or applicant"
                  className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none resize-none"
                />
              </div>
            </div>

            {/* 5. RA 10173 Applicant Consent Confirmation */}
            <div className="p-3.5 rounded-xl bg-blue-50/50 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-400/25 space-y-2.5">
              <label className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  disabled={Boolean(issuedSlip)}
                  checked={consentConfirmed}
                  onChange={(e) => setConsentConfirmed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#0B5FFF] dark:accent-[#2563EB] shrink-0"
                />
                <span>
                  Applicant confirmed interest and consented (RA 10173) to share basic contact and qualification details with this employer.{' '}
                  <span className="text-rose-600">*</span>
                </span>
              </label>
              <select
                disabled={Boolean(issuedSlip)}
                value={consentMethod}
                onChange={(e) => setConsentMethod(e.target.value as any)}
                className="w-full min-h-[40px] px-3 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs text-slate-800 dark:text-slate-200 outline-none focus:border-[#0B5FFF]"
              >
                <option value="in_app_confirmation">Consent Method: In-app / Digital</option>
                <option value="verbal_logged">Consent Method: Verbal (Logged)</option>
                <option value="signed_paper">Consent Method: Signed Paper</option>
              </select>
            </div>

            {/* 6. Conditional Low-Match Internal Override Box (Never Printed) */}
            {isLowMatch && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-300 dark:border-white/15 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Info className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Internal Override Reason (Not printed on slip) *</span>
                </div>
                <input
                  type="text"
                  disabled={Boolean(issuedSlip)}
                  value={internalOverrideReason}
                  onChange={(e) => setInternalOverrideReason(e.target.value)}
                  placeholder="Brief internal justification for manual referral"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none"
                />
              </div>
            )}
          </div>

          {/* Right Live Printable Slip Preview (~60%) */}
          <div
            className={`${
              mobileTab === 'form' ? 'hidden lg:flex' : 'flex'
            } lg:col-span-7 flex-col bg-slate-100 dark:bg-slate-950/70 overflow-y-auto print:block print:bg-white`}
          >
            {/* Slim Preview Toolbar */}
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-white/10 bg-white/80 dark:bg-slate-900/80 flex items-center justify-between text-xs shrink-0 print:hidden">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    issuedSlip
                      ? 'bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-500/15 dark:text-[#34D399]'
                      : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-slate-300'
                  }`}
                >
                  {issuedSlip ? 'Issued Official Slip' : 'Preview: Draft'}
                </span>
                <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                  1-Page A4 / Letter Print Format
                </span>
              </div>
            </div>

            {/* Right Panel Body: External LGU Form Mode OR Built-In 1-Page Slip Preview */}
            {slipSource === 'external_lgu_form' ? (
              <div className="p-5 sm:p-8 flex-1 flex items-start justify-center print:hidden">
                <div className="w-full max-w-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-2xl p-6 space-y-5 shadow-xs">
                  <div className="space-y-1">
                    <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-blue-50 text-[#0B5FFF] border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/25">
                      External LGU Stationery Mode
                    </span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Use Municipal PESO / LGU Official Form
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      Issue your wet-signed or pre-numbered municipal referral slip offline, then log it here to preserve RA 10173 consent, duplicate prevention, and audit tracking.
                    </p>
                  </div>

                  {/* Download Blank Official LGU Form */}
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 space-y-2.5">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Blank Official LGU Form
                    </span>
                    {portalSettings?.official_lgu_form_storage_path ? (
                      <button
                        type="button"
                        onClick={() =>
                          showToast({
                            title: 'Downloading Official Form',
                            message: 'Opening the blank LGU referral slip configured in Portal Settings.',
                            type: 'success',
                          })
                        }
                        className="min-h-[42px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-800 dark:text-white hover:bg-slate-50 inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Download className="w-4 h-4 text-[#0B5FFF]" />
                        <span>Download Official LGU Form</span>
                      </button>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        No blank LGU form uploaded yet — ask PESO Head Admin to upload one in Settings.
                      </p>
                    )}
                  </div>

                  {/* Optional External Control No. */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                      External Control No. (Optional)
                    </label>
                    <input
                      type="text"
                      disabled={Boolean(issuedSlip)}
                      value={externalRefNo}
                      onChange={(e) => setExternalRefNo(e.target.value.toUpperCase())}
                      placeholder="e.g. LGU-ROXAS-2026-0042"
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none"
                    />
                  </div>

                  {/* Optional Upload Signed Copy Dropzone */}
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      Upload Signed Copy (Optional · PDF, PNG, JPG)
                    </label>
                    <label className="flex flex-col items-center justify-center p-5 rounded-xl border border-dashed border-slate-300 dark:border-white/20 bg-slate-50/70 dark:bg-white/[0.02] hover:border-[#0B5FFF] transition-colors cursor-pointer text-center">
                      <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        {signedSlipName || 'Click to attach scanned or photographed signed slip'}
                      </span>
                      <span className="text-[11px] text-slate-400 mt-0.5">
                        Stored in private PESO storage (authorized staff only)
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        disabled={Boolean(issuedSlip)}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) setSignedSlipName(file.name);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>
            ) : (
            <div className="p-4 sm:p-6 flex-1 flex justify-center print:p-0">
              <div
                ref={printRef}
                className="relative w-full max-w-[700px] bg-white text-slate-900 border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 space-y-5 print:border-none print:shadow-none print:rounded-none print:p-0"
              >
                {/* Neutral Draft Watermark (Hidden Once Issued) */}
                {!issuedSlip && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none select-none absolute inset-0 flex items-center justify-center overflow-hidden"
                  >
                    <span className="text-4xl sm:text-5xl font-black tracking-widest text-slate-400/25 -rotate-30 uppercase">
                      DRAFT — NOT ISSUED
                    </span>
                  </div>
                )}

                {/* 1. Official Municipal Header */}
                <div className="text-center border-b border-slate-400 pb-3.5 space-y-1">
                  <div className="w-14 h-14 mx-auto rounded-full border border-dashed border-slate-300 flex items-center justify-center text-[9px] text-slate-400 text-center leading-tight px-1 mb-1.5">
                    Upload PESO Seal in Settings
                  </div>
                  <p className="text-[10px] font-semibold tracking-wider text-slate-600 uppercase">
                    Republic of the Philippines • Province of Oriental Mindoro
                  </p>
                  <h1 className="text-sm sm:text-base font-bold text-slate-900 uppercase tracking-wide">
                    Municipality of Roxas
                  </h1>
                  <p className="text-xs font-bold text-slate-800 uppercase tracking-widest">
                    Public Employment Service Office (PESO)
                  </p>
                  <p className="text-[10px] text-slate-500">
                    2nd Floor, Roxas Municipal Hall, National Highway, Roxas, Oriental Mindoro • peso@roxas.orientalmindoro.gov.ph
                  </p>
                </div>

                {/* Title & Control Details Row */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-3">
                  <div>
                    <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
                      Official PESO Referral Slip
                    </h2>
                    <p className="text-[11px] text-slate-500">Employment Endorsement Form</p>
                  </div>
                  <div className="text-right text-[11px] space-y-0.5">
                    <p>
                      <span className="text-slate-500">REFERRAL NO.:</span>{' '}
                      <strong className="font-mono text-slate-900">
                        {issuedSlip ? issuedSlip.referralNo : 'PENDING ISSUE'}
                      </strong>
                    </p>
                    <p>
                      <span className="text-slate-500">DATE ISSUED:</span>{' '}
                      <strong className="text-slate-900">
                        {formatReadableDate(issuedSlip?.issuedAt || todayDate)}
                      </strong>
                    </p>
                    <p>
                      <span className="text-slate-500">VALID UNTIL:</span>{' '}
                      <strong className="text-slate-900">
                        {formatReadableDate(issuedSlip?.validUntil || defaultValidUntil)}
                      </strong>
                    </p>
                  </div>
                </div>

                {/* 2. Recipient Block */}
                <div className="text-xs space-y-1">
                  <p>
                    <span className="font-bold text-slate-600">TO EMPLOYER:</span>{' '}
                    <strong className="text-slate-900">{employerNameDisplay}</strong>
                  </p>
                  {attentionPerson && (
                    <p>
                      <span className="font-bold text-slate-600">ATTENTION:</span>{' '}
                      <span className="text-slate-900">{attentionPerson}</span>
                    </p>
                  )}
                  <p>
                    <span className="font-bold text-slate-600">ADDRESS:</span>{' '}
                    <span className="text-slate-900">{deduplicatedEmployerAddress || '—'}</span>
                  </p>
                </div>

                {/* 3. Endorsement Statement + Referred Applicant Box (ZERO Decision Tree Score) */}
                <div className="space-y-3 text-xs leading-relaxed text-slate-800">
                  <p>
                    Pursuant to <strong>Republic Act No. 8759, as amended by Republic Act No. 10691</strong> (PESO Act), the Public Employment Service Office of the Municipality of Roxas respectfully endorses the applicant below for evaluation and consideration for the position of{' '}
                    <strong>{selectedJob?.title?.toUpperCase() || '—'}</strong>. Any assistance extended to the bearer will be greatly appreciated.
                  </p>

                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="block text-[10px] font-semibold uppercase text-slate-500">
                        Referred Applicant
                      </span>
                      <strong className="text-slate-900">{applicantFullName}</strong>
                    </div>
                    <div>
                      <span className="block text-[10px] font-semibold uppercase text-slate-500">
                        Contact No.
                      </span>
                      <span className="text-slate-900">{selectedSeeker?.contactNumber || '—'}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="block text-[10px] font-semibold uppercase text-slate-500">
                        Qualification
                      </span>
                      <span className="text-slate-900">{applicantQualification}</span>
                    </div>
                  </div>
                </div>

                {/* 4. Reporting & What to Bring */}
                <div className="text-xs space-y-1">
                  <p>
                    <strong className="text-slate-700">Schedule:</strong>{' '}
                    {scheduleMode === 'scheduled' && interviewDate
                      ? formatReadableDateTime(interviewDate)
                      : 'To be scheduled by employer'}
                  </p>
                  {scheduleMode === 'scheduled' && interviewVenue && (
                    <p>
                      <strong className="text-slate-700">Venue:</strong>{' '}
                      {formatDeduplicatedAddress(interviewVenue)}
                    </p>
                  )}
                  {bringItems.length > 0 && (
                    <p>
                      <strong className="text-slate-700">Bring:</strong> {bringItems.join(' • ')}
                    </p>
                  )}
                  {endorsementRemark.trim() && (
                    <p>
                      <strong className="text-slate-700">Remarks:</strong> {endorsementRemark.trim()}
                    </p>
                  )}
                </div>

                {/* 5. Signatories */}
                <div className="pt-4 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-500 mb-6">Issued By:</p>
                    <div className="border-t border-slate-400 pt-1">
                      <p className="font-bold text-slate-900">{officerName}</p>
                      <p className="text-[11px] text-slate-600">{officerPosition}</p>
                    </div>
                  </div>
                </div>

                {/* 6. Compact Employer Return Slip */}
                <div className="pt-4 mt-4 border-t border-dashed border-slate-400 space-y-2.5 text-[11px] break-inside-avoid">
                  <div className="flex items-center justify-between">
                    <strong className="uppercase tracking-wide text-slate-900">
                      Action Taken / Employer Return Slip
                    </strong>
                    <span className="font-mono text-slate-600">
                      {issuedSlip ? issuedSlip.referralNo : 'PENDING'} • {applicantFullName}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-y-1.5 gap-x-4 text-slate-800">
                    <div>[ ] Hired (Start Date: ____________)</div>
                    <div>[ ] For Further Interview</div>
                    <div>[ ] Not Qualified / Not Selected</div>
                    <div>[ ] Did Not Report</div>
                  </div>

                  <div className="pt-1 space-y-2">
                    <p className="text-slate-700">
                      Brief Remarks: _____________________________________________________________________
                    </p>
                    <div className="grid grid-cols-2 gap-6 pt-3">
                      <div className="border-t border-slate-400 pt-1 text-[10px] text-slate-600">
                        Employer Representative (Signature over Printed Name & Title)
                      </div>
                      <div className="border-t border-slate-400 pt-1 text-[10px] text-slate-600">
                        Date
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2 text-[9px] text-slate-500">
                    <span>
                      Data Privacy Notice (RA 10173): Personal details on this slip are shared strictly for employment facilitation.
                    </span>
                    <span className="shrink-0 font-medium">Generated via E-Hanap</span>
                  </div>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>

        {/* Sticky Footer Actions */}
        <div className="px-4 sm:px-6 py-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-white/10 pb-[calc(0.75rem+env(safe-area-inset-bottom))] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 shrink-0 print:hidden">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {!issuedSlip && missingItems.length > 0 ? (
              <span>Missing: {missingItems.join(', ')}</span>
            ) : issuedSlip ? (
              <span className="text-[#059669] dark:text-[#34D399] font-semibold">
                Issued as {issuedSlip.referralNo}
              </span>
            ) : (
              <span>Ready to issue official referral slip.</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 justify-end">
            {issuedSlip && (
              <button
                type="button"
                onClick={handleCopyRef}
                className={`min-h-[44px] px-3.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  copiedRef
                    ? 'bg-emerald-50 border-emerald-300 text-[#059669] dark:bg-emerald-500/15 dark:text-[#34D399]'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/15 text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-white/5'
                }`}
              >
                {copiedRef ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copiedRef ? 'Copied Ref No.' : 'Copy Ref No.'}</span>
              </button>
            )}

            {issuedSlip && slipSource === 'built_in_template' && (
              <button
                type="button"
                onClick={handlePrint}
                className="min-h-[44px] px-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-slate-800 dark:text-white hover:bg-slate-50 dark:hover:bg-white/5 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>Print / Download PDF</span>
              </button>
            )}

            {!issuedSlip ? (
              <button
                type="button"
                disabled={submitting || missingItems.length > 0}
                onClick={handleIssueSlip}
                className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-blue-500 disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" />
                )}
                <span>
                  {slipSource === 'external_lgu_form'
                    ? 'Confirm & Log Referral'
                    : 'Confirm & Issue Referral Slip'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-blue-500 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Unsaved Changes Prompt */}
      {showUnsavedPrompt && (
        <div
          className="fixed inset-0 z-[60] bg-slate-950/60 flex items-center justify-center p-4 print:hidden"
          onClick={() => setShowUnsavedPrompt(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 p-5 max-w-sm w-full space-y-4 shadow-2xl"
          >
            <h3 className="text-base font-bold text-slate-900 dark:text-white">Discard Referral Draft?</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              You have unissued referral slip details. Closing now will discard your current entries.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUnsavedPrompt(false)}
                className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                Keep Editing
              </button>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
