import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useViewportMode } from '../../hooks/useViewportMode';
import {
  EmployerProfile,
  EmployerStatus,
  EmployerType,
  EmployerVerificationDocument,
  EmployerVerificationLog,
} from '../../types';
import { SecureDocumentViewer } from '../../components/SecureDocumentViewer';
import {
  classifyEmployerDocument,
  computeDefaultExpiryIso,
  evaluateEmployerVerification,
  formatShortDate,
  normalizeDateInputToIso,
} from '../../utils/verificationExpiry';
import { fetchEmployerVerificationLogs } from '../../services/employerVerificationLogService';
import { supabase } from '../../lib/supabase';
import { DeleteEmployerModal } from '../../components/admin/DeleteEmployerModal';
import { EmployerLogoFrame } from '../../components/common/EmployerLogoFrame';
import {
  Building2,
  ShieldCheck,
  ShieldAlert,
  FileText,
  Check,
  X,
  Eye,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  RefreshCw,
  Lock,
  History,
  Calendar,
  Trash2,
} from 'lucide-react';

interface AdminVerificationsPageProps {
  initialEmployerId?: string;
  onNavigate: (view: string, params?: any) => void;
}

type QueueFilter =
  | 'pending_initial'
  | 'renewal_pending'
  | 'expiring_soon'
  | 'expired'
  | 'verified'
  | 'government_exempt'
  | 'all';

function toDateInputValue(iso?: string | null): string {
  const d = iso ? new Date(iso) : new Date(computeDefaultExpiryIso());
  if (Number.isNaN(d.getTime())) return computeDefaultExpiryIso().slice(0, 10);
  return d.toISOString().slice(0, 10);
}

export const AdminVerificationsPage: React.FC<AdminVerificationsPageProps> = ({
  initialEmployerId,
}) => {
  const { employers, jobPosts, applications, verifyEmployer, showToast } = useApp();
  const { isMobile } = useViewportMode();
  const [isHeadAdmin, setIsHeadAdmin] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const appRole = String(data?.session?.user?.app_metadata?.role || '').trim().toLowerCase();
        setIsHeadAdmin(appRole === 'peso_head');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const [filter, setFilter] = useState<QueueFilter>('all');
  const [classificationFilter, setClassificationFilter] = useState<'all' | 'local_established' | 'external_new'>('all');
  const [barangayFilter, setBarangayFilter] = useState<string>('');
  const [selectedEmployerId, setSelectedEmployerId] = useState<string | null>(
    initialEmployerId || null
  );
  const rightPanelRef = useRef<HTMLDivElement>(null);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [employerTypeInput, setEmployerTypeInput] = useState<EmployerType>('private');
  const [expiryDateInput, setExpiryDateInput] = useState<string>(() =>
    computeDefaultExpiryIso().slice(0, 10)
  );
  const [previewDoc, setPreviewDoc] = useState<EmployerVerificationDocument | null>(null);
  const [auditLogs, setAuditLogs] = useState<EmployerVerificationLog[]>([]);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState(false);

  const evaluatedEmployers = useMemo(
    () =>
      employers.map((emp) => ({
        emp,
        state: evaluateEmployerVerification(emp),
      })),
    [employers]
  );

  const counts = useMemo(() => {
    let pendingInitial = 0;
    let renewalPending = 0;
    let expiringSoon = 0;
    let expired = 0;
    let verified = 0;
    let governmentExempt = 0;

    for (const { emp, state } of evaluatedEmployers) {
      if (state.isGovernmentExempt) governmentExempt++;
      if (emp.status === 'renewal_pending') renewalPending++;
      else if (state.effectiveStatus === 'pending' || state.effectiveStatus === 'unverified') {
        pendingInitial++;
      }
      if (state.effectiveStatus === 'expired') expired++;
      if (state.effectiveStatus === 'verified') verified++;
      if (
        !state.isGovernmentExempt &&
        (state.urgency === 'expiring_soon' || state.urgency === 'urgent')
      ) {
        expiringSoon++;
      }
    }

    return {
      all: employers.length,
      pendingInitial,
      renewalPending,
      expiringSoon,
      expired,
      verified,
      governmentExempt,
    };
  }, [evaluatedEmployers, employers.length]);

  const filteredList = useMemo(() => {
    return evaluatedEmployers.filter(({ emp, state }) => {
      if (classificationFilter === 'local_established' && emp.establishmentType !== 'local_established') {
        return false;
      }
      if (classificationFilter === 'external_new' && emp.establishmentType === 'local_established') {
        return false;
      }
      if (barangayFilter) {
        const addr = `${emp.address || ''} ${emp.municipality || ''}`.toLowerCase();
        if (!addr.includes(barangayFilter.toLowerCase())) return false;
      }
      if (filter === 'all') return true;
      if (filter === 'pending_initial') {
        return (
          emp.status !== 'renewal_pending' &&
          (state.effectiveStatus === 'pending' || state.effectiveStatus === 'unverified')
        );
      }
      if (filter === 'renewal_pending') return emp.status === 'renewal_pending';
      if (filter === 'expiring_soon') {
        return (
          !state.isGovernmentExempt &&
          (state.urgency === 'expiring_soon' || state.urgency === 'urgent')
        );
      }
      if (filter === 'expired') return state.effectiveStatus === 'expired';
      if (filter === 'verified') return state.effectiveStatus === 'verified';
      if (filter === 'government_exempt') return state.isGovernmentExempt;
      return true;
    });
  }, [evaluatedEmployers, filter, classificationFilter, barangayFilter]);

  const selectedItem =
    evaluatedEmployers.find((item) => item.emp.id === selectedEmployerId) ||
    filteredList[0] ||
    null;

  const selectedEmployer: EmployerProfile | null = selectedItem?.emp || null;
  const selectedState = selectedItem?.state || null;

  // Sync admin review controls whenever selected employer changes
  useEffect(() => {
    if (!selectedEmployer) return;
    rightPanelRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    setEmployerTypeInput(selectedEmployer.employerType === 'government' ? 'government' : 'private');
    setExpiryDateInput(
      selectedEmployer.verificationExpiresAt
        ? toDateInputValue(selectedEmployer.verificationExpiresAt)
        : toDateInputValue(computeDefaultExpiryIso())
    );
    setVerificationNotes('');
  }, [selectedEmployer?.id, selectedEmployer?.verificationExpiresAt]);

  // Load verification & renewal audit log for selected employer
  useEffect(() => {
    if (!selectedEmployer) {
      setAuditLogs([]);
      return;
    }
    let active = true;
    setIsLoadingLogs(true);
    fetchEmployerVerificationLogs(selectedEmployer.id)
      .then((logs) => {
        if (active) setAuditLogs(logs);
      })
      .finally(() => {
        if (active) setIsLoadingLogs(false);
      });
    return () => {
      active = false;
    };
  }, [selectedEmployer?.id, selectedEmployer?.status, selectedEmployer?.verifiedAt]);

  const allDocs = selectedEmployer?.documents || [];
  const permanentDocs = allDocs.filter(
    (d) => d.reviewStatus !== 'superseded' && classifyEmployerDocument(d) === 'permanent'
  );
  const annualDocs = allDocs.filter((d) => classifyEmployerDocument(d) === 'annual');

  const isGovernmentSelection = employerTypeInput === 'government';

  const handleApprove = () => {
    if (!selectedEmployer) return;
    const isExempt = isGovernmentSelection;
    const expiresAtIso = isExempt ? undefined : normalizeDateInputToIso(expiryDateInput);

    verifyEmployer(selectedEmployer.id, 'verified', verificationNotes.trim() || undefined, {
      employerType: employerTypeInput,
      isRenewalExempt: isExempt,
      expiresAt: expiresAtIso,
    });
    setVerificationNotes('');
  };

  const handleRejectOrRevision = (status: EmployerStatus) => {
    if (!selectedEmployer) return;
    if (!verificationNotes.trim()) {
      showToast({
        type: 'alert',
        title: 'Reviewer Notes Required',
        message: 'Please enter clear notes explaining what needs revision or why the submission was rejected.',
      });
      return;
    }
    verifyEmployer(selectedEmployer.id, status, verificationNotes.trim(), {
      employerType: employerTypeInput,
      isRenewalExempt: isGovernmentSelection,
    });
    setVerificationNotes('');
  };

  const filterTabs: Array<{ id: QueueFilter; label: string; count: number }> = [
    { id: 'pending_initial', label: 'Pending Initial', count: counts.pendingInitial },
    { id: 'renewal_pending', label: 'Renewal Pending', count: counts.renewalPending },
    { id: 'expiring_soon', label: 'Expiring Soon (≤30d)', count: counts.expiringSoon },
    { id: 'expired', label: 'Expired', count: counts.expired },
    { id: 'verified', label: 'Verified', count: counts.verified },
    { id: 'government_exempt', label: 'Government Exempt', count: counts.governmentExempt },
    { id: 'all', label: 'All', count: counts.all },
  ];

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] py-5 sm:py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-4 font-body">
      {/* Header */}
      <div className="bg-[var(--color-paper-2)] p-4 sm:p-5 rounded-2xl border border-[var(--color-rule)] shadow-xs space-y-3">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--color-ink)]">
            PESO Employer Verification &amp; <span className="whitespace-nowrap">1&#8209;Year</span> Smart Renewal Console
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-muted)] mt-1">
            Review initial accreditations, fast-track annual permit renewals, government exemptions, and verification audit logs.
          </p>
        </div>

        {/* Filter Tabs */}
        <div
          role="tablist"
          aria-label="Employer verification queue filters"
          className="flex flex-wrap items-center gap-1.5"
        >
          {filterTabs.map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(tab.id)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                  active
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-ink)] border-[var(--color-primary)]'
                    : 'bg-[var(--color-paper)] text-[var(--color-ink)] border-[var(--color-rule)] hover:bg-[var(--color-paper-3)]'
                }`}
              >
                <span>{tab.label}</span>{' '}
                <span className="num opacity-85">({tab.count})</span>
              </button>
            );
          })}
        </div>

        {/* Compact Classification & Barangay Filter Row */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-[var(--color-rule)] text-xs">
          <select
            value={classificationFilter}
            onChange={(e) => setClassificationFilter(e.target.value as any)}
            aria-label="Filter by employer classification"
            className="min-h-[40px] px-3 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-[var(--color-ink)] font-semibold outline-none focus:border-[#0B5FFF]"
          >
            <option value="all">All Classifications</option>
            <option value="local_established">Established Local</option>
            <option value="external_new">External / New</option>
          </select>

          <select
            value={barangayFilter}
            onChange={(e) => setBarangayFilter(e.target.value)}
            aria-label="Filter by Roxas barangay"
            className="min-h-[40px] px-3 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-[var(--color-ink)] font-semibold outline-none focus:border-[#0B5FFF]"
          >
            <option value="">All Roxas Barangays</option>
            {[
              'Bagumbayan', 'Cantil', 'Dangay', 'Happy Valley', 'Libertad', 'Libtong',
              'Mabuhay', 'Maraska', 'Odiong', 'Paclasan', 'San Aquilino', 'San Isidro',
              'San Jose', 'San Mariano', 'San Miguel', 'San Rafael', 'San Vicente',
              'Sta. Cruz', 'Victoria', 'Little Tanauan',
            ].map((b) => (
              <option key={b} value={b}>{b}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Right-Driven Equal-Height Split Layout (Desktop) / Stacked (Mobile) */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(360px,400px)_1fr] xl:grid-cols-[410px_1fr] gap-5 lg:items-stretch">
        {/* Left Queue List (Matches Right Column Height Exactly via lg:absolute lg:inset-0) */}
        <div className="relative min-w-0 lg:min-h-0">
          <div className="lg:absolute lg:inset-0 flex flex-col rounded-2xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900 overflow-hidden shadow-xs">
            {/* Compact Panel Header */}
            <div className="shrink-0 px-4 py-3 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 bg-slate-50/70 dark:bg-white/[0.02]">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900 dark:text-white">Employers</span>
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {filteredList.length} shown
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300">
                A–Z
              </span>
            </div>

            {/* Scrollable List Area */}
            <div className="flex-1 min-h-0 max-h-[420px] lg:max-h-none overflow-y-auto overscroll-contain p-3 space-y-3 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] dark:[scrollbar-color:#334155_transparent]">
          {filteredList.length === 0 ? (
            <div className="p-6 bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] text-center text-xs text-[var(--color-muted)]">
              No employers match this filter.
            </div>
          ) : (
            (() => {
              const sorted = [...filteredList].sort((a, b) =>
                (a.emp.companyName ?? '').trim().localeCompare((b.emp.companyName ?? '').trim(), 'en', {
                  sensitivity: 'base',
                })
              );
              const grouped = new Map<string, typeof sorted>();
              sorted.forEach((item) => {
                const firstChar = (item.emp.companyName ?? '').trim().charAt(0).toUpperCase();
                const letter = /^[A-Z]$/.test(firstChar) ? firstChar : '#';
                const bucket = grouped.get(letter) || [];
                bucket.push(item);
                grouped.set(letter, bucket);
              });

              return Array.from(grouped.entries()).map(([letter, groupItems]) => (
                <div key={letter} className="flex items-start gap-2.5">
                  <div
                    aria-hidden="true"
                    className="w-7 h-7 rounded-full bg-[var(--color-paper-3)] border border-[var(--color-rule)] text-[11px] font-bold text-[var(--color-ink)] flex items-center justify-center shrink-0 mt-1 select-none"
                  >
                    {letter}
                  </div>
                  <div className="flex-1 min-w-0 space-y-2.5">
                    {groupItems.map(({ emp, state }) => {
                      const isSelected = selectedEmployer?.id === emp.id;
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => setSelectedEmployerId(emp.id)}
                          className={`w-full text-left p-4 rounded-2xl border transition-colors cursor-pointer space-y-2 ${
                            isSelected
                              ? 'bg-[var(--color-paper-2)] border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]'
                              : 'bg-[var(--color-paper-2)] border-[var(--color-rule)] hover:border-[var(--color-ink)]/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <EmployerLogoFrame
                                key={`${emp.id}-${emp.logoUrl || ''}`}
                                logoUrl={emp.logoUrl}
                                companyName={emp.companyName}
                                size="sm"
                              />
                              <div className="min-w-0 flex-1">
                                <p className="font-bold text-sm text-[var(--color-ink)] line-clamp-2 leading-snug">
                                  {emp.companyName}
                                </p>
                                <p className="text-[11px] text-[var(--color-muted)] truncate">
                                  {emp.email}
                                </p>
                              </div>
                            </div>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                                state.effectiveStatus === 'verified'
                                  ? 'bg-[var(--color-green-soft)] text-[var(--color-green)]'
                                  : state.effectiveStatus === 'renewal_pending'
                                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                  : state.effectiveStatus === 'expired'
                                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                  : state.effectiveStatus === 'rejected'
                                  ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300'
                                  : 'bg-blue-50 dark:bg-blue-950/50 text-[#1D4ED8] dark:text-blue-300'
                              }`}
                            >
                              {state.effectiveStatus.replace(/_/g, ' ').toUpperCase()}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--color-muted)]">
                            {state.isGovernmentExempt ? (
                              <span className="inline-flex items-center gap-1 text-[var(--color-green)] font-semibold">
                                <Building2 className="w-3 h-3" aria-hidden="true" />
                                Government Exempt
                              </span>
                            ) : state.daysRemaining !== null ? (
                              <span
                                className={`inline-flex items-center gap-1 font-semibold ${
                                  state.daysRemaining <= 0
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : state.daysRemaining <= 7
                                    ? 'text-rose-600 dark:text-rose-400'
                                    : state.daysRemaining <= 30
                                    ? 'text-[#1D4ED8] dark:text-blue-400'
                                    : 'text-[var(--color-muted)]'
                                }`}
                              >
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                {state.daysRemaining <= 0
                                  ? 'Expired'
                                  : `${state.daysRemaining}d remaining`}
                              </span>
                            ) : (
                              <span>No expiry set yet</span>
                            )}
                            <span>·</span>
                            <span>{(emp.documents || []).length} doc(s)</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ));
            })()
          )}
            </div>
          </div>
        </div>

        {/* Right Review Panel (Natural Full Height — No Inner Scrollbar) */}
        <div
          ref={rightPanelRef}
          className="flex flex-col gap-4 min-w-0"
        >
          {!selectedEmployer || !selectedState ? (
            <div className="p-8 bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] text-center text-sm text-[var(--color-muted)]">
              Select an employer from the queue to inspect documents and manage verification validity.
            </div>
          ) : (
            <>
              {/* Employer Overview Card */}
              <div className="bg-[var(--color-paper-2)] p-5 sm:p-6 rounded-2xl border border-[var(--color-rule)] space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-[var(--color-rule)]">
                  <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                    <EmployerLogoFrame
                      key={`${selectedEmployer.id}-${selectedEmployer.logoUrl || ''}`}
                      logoUrl={selectedEmployer.logoUrl}
                      companyName={selectedEmployer.companyName}
                      size="lg"
                      enableLightbox
                    />
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-lg sm:text-xl font-bold text-[var(--color-ink)] truncate">
                        {selectedEmployer.companyName}
                      </h2>
                      <p className="text-xs text-[var(--color-muted)] mt-0.5 break-words">
                        {selectedEmployer.representativeName || 'Representative not set'} ·{' '}
                        {selectedEmployer.email} · {selectedEmployer.municipality || 'Roxas'}
                      </p>
                    </div>
                  </div>
                  <div className="text-xs sm:text-right space-y-0.5 shrink-0">
                    <p className="font-semibold text-[var(--color-ink)]">
                      Verified: {formatShortDate(selectedState.verifiedAt)}
                    </p>
                    <p className="text-[var(--color-muted)]">
                      {selectedState.isGovernmentExempt
                        ? 'Annual Renewal: Exempt (Government)'
                        : `Expires: ${formatShortDate(selectedState.expiresAt)}`}
                    </p>
                  </div>
                </div>

                {/* Migrated Employer Metadata Strip (Classification, Branch In-Charge, Permit No., Active Vacancies) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3.5 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] text-xs">
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-[var(--color-muted)]">Classification</span>
                    <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-[#1D4ED8] dark:bg-blue-500/15 dark:text-blue-300">
                      {selectedEmployer.establishmentType === 'local_established' ? 'Established Local' : 'External / New'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-[var(--color-muted)]">Branch In-Charge</span>
                    <span className="font-semibold text-[var(--color-ink)]">
                      {selectedEmployer.authorizedBranchManager || selectedEmployer.representativeName || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-[var(--color-muted)]">Permit No.</span>
                    <span className="font-mono font-semibold text-[var(--color-ink)]">
                      {selectedEmployer.businessPermitNo || '—'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-[var(--color-muted)]">Active Vacancies</span>
                    <span className="font-bold text-[#0B5FFF] dark:text-blue-400 tabular-nums">
                      {jobPosts.filter((j) => j.employerId === selectedEmployer.id && j.status === 'active').length}
                    </span>
                  </div>
                </div>

                {/* Side-by-Side (Desktop) / Stacked (Mobile) Document Comparison */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Permanent On-File Documents */}
                  <div className="p-4 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink)] flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-[var(--color-green)]" aria-hidden="true" />
                        <span>Permanent On-File Docs</span>
                      </h3>
                      <span className="text-[10px] font-semibold text-[var(--color-muted)]">
                        DTI/SEC · Letter of Intent
                      </span>
                    </div>

                    {permanentDocs.length === 0 ? (
                      <p className="text-xs text-[var(--color-muted)] py-2">
                        No permanent documents uploaded yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {permanentDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className="p-2.5 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper-2)] flex items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-[var(--color-ink)] truncate">
                                {doc.requirementTitle || doc.fileName}
                              </p>
                              <p className="text-[11px] text-[var(--color-muted)] truncate">
                                {doc.fileName}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="min-h-[36px] px-2.5 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>View</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Annual Expiring / Newly Uploaded Renewal Documents */}
                  <div className="p-4 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink)] flex items-center gap-1.5">
                        <RefreshCw className="w-3.5 h-3.5 text-[var(--color-accent-text)]" aria-hidden="true" />
                        <span>Annual Renewal Docs</span>
                      </h3>
                      <span className="text-[10px] font-semibold text-[var(--color-muted)]">
                        Mayor&apos;s Permit · Sanitary
                      </span>
                    </div>

                    {annualDocs.length === 0 ? (
                      <p className="text-xs text-[var(--color-muted)] py-2">
                        No annual permits uploaded yet.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {annualDocs.map((doc) => (
                          <div
                            key={doc.id}
                            className={`p-2.5 rounded-lg border bg-[var(--color-paper-2)] flex items-center justify-between gap-2 ${
                              doc.reviewStatus === 'pending_review'
                                ? 'border-blue-400 dark:border-blue-600'
                                : 'border-[var(--color-rule)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-semibold text-[var(--color-ink)] truncate">
                                  {doc.requirementTitle || doc.fileName}
                                </p>
                                {doc.reviewStatus === 'pending_review' && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-200 shrink-0">
                                    NEW
                                  </span>
                                )}
                                {doc.reviewStatus === 'superseded' && (
                                  <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[var(--color-paper-3)] text-[var(--color-muted)] shrink-0">
                                    SUPERSEDED
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[var(--color-muted)] truncate">
                                {doc.fileName} · {formatShortDate(doc.uploadedAt)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setPreviewDoc(doc)}
                              className="min-h-[36px] px-2.5 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper)] text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] inline-flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>View</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Employer Type & 1-Year Validity Override Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--color-rule)]">
                  <div className="space-y-1">
                    <label
                      htmlFor="peso-employer-type"
                      className="text-xs font-semibold text-[var(--color-ink)] block"
                    >
                      Employer Type
                    </label>
                    <select
                      id="peso-employer-type"
                      value={employerTypeInput}
                      onChange={(e) => setEmployerTypeInput(e.target.value as EmployerType)}
                      className="w-full min-h-[44px] bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-xl px-3 py-2 text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:border-[var(--color-focus)]"
                    >
                      <option value="private">Private Business (1-Year Rolling Validity)</option>
                      <option value="government">
                        Government Agency — Exempt from Annual Renewal
                      </option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="peso-expiry-date"
                      className="text-xs font-semibold text-[var(--color-ink)] flex items-center gap-1.5"
                    >
                      <Calendar className="w-3.5 h-3.5 text-[var(--color-muted)]" aria-hidden="true" />
                      <span>Verification Expiry Date (Defaults to +1 Year)</span>
                    </label>
                    <input
                      id="peso-expiry-date"
                      type="date"
                      disabled={isGovernmentSelection}
                      value={isGovernmentSelection ? '' : expiryDateInput}
                      onChange={(e) => setExpiryDateInput(e.target.value)}
                      className="w-full min-h-[44px] bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-xl px-3 py-2 text-base sm:text-sm text-[var(--color-ink)] disabled:opacity-50 focus:outline-none focus:border-[var(--color-focus)]"
                    />
                  </div>
                </div>

                {/* Reviewer Notes */}
                <div className="space-y-1">
                  <label
                    htmlFor="peso-verification-notes"
                    className="text-xs font-semibold text-[var(--color-ink)] block"
                  >
                    PESO Reviewer Notes (Required for Revision / Rejection)
                  </label>
                  <textarea
                    id="peso-verification-notes"
                    rows={2}
                    value={verificationNotes}
                    onChange={(e) => setVerificationNotes(e.target.value.toUpperCase())}
                    placeholder="ENTER COMPLIANCE REMARKS OR PERMIT VERIFICATION NOTES..."
                    className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-xl px-3.5 py-2.5 text-base sm:text-sm text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/60 focus:outline-none focus:border-[var(--color-focus)]"
                  />
                </div>

                {/* Decision Buttons */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleApprove}
                    className="btn btn--primary min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-bold flex-1"
                  >
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>
                      {isGovernmentSelection
                        ? 'Approve Government Agency (Exempt)'
                        : 'Approve & Set 1-Year Validity'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectOrRevision('for_compliance')}
                    className="btn btn--quiet min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold"
                  >
                    <AlertCircle className="w-4 h-4" aria-hidden="true" />
                    <span>Request Revision</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRejectOrRevision('rejected')}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                    <span>Reject</span>
                  </button>
                </div>

                {/* Head Admin–Only Danger Zone: Permanent Employer Deletion */}
                {isHeadAdmin && (
                  <div className="pt-4 mt-4 border-t border-[var(--color-rule)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-bold text-rose-700 dark:text-rose-300">
                        Head Admin Danger Action
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        Permanently remove unauthorized or non-responding employer accounts and their postings.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsDeleteModalOpen(true)}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-500/40 dark:text-red-300 dark:hover:bg-red-500/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Delete Employer</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Collapsible Verification & Renewal Audit Log */}
              <div className="bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] overflow-hidden">
                <button
                  type="button"
                  aria-expanded={isAuditOpen}
                  onClick={() => setIsAuditOpen((prev) => !prev)}
                  className="w-full min-h-[52px] px-5 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-[var(--color-paper-3)]/50 transition-colors"
                >
                  <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-[var(--color-ink)]">
                    <History className="w-4 h-4 text-[var(--color-accent-text)]" aria-hidden="true" />
                    <span>
                      Verification &amp; Renewal Audit Log ({auditLogs.length})
                    </span>
                  </span>
                  {isAuditOpen ? (
                    <ChevronUp className="w-4 h-4 text-[var(--color-muted)]" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-[var(--color-muted)]" aria-hidden="true" />
                  )}
                </button>

                {isAuditOpen && (
                  <div className="px-5 pb-4 pt-2 border-t border-[var(--color-rule)] space-y-2.5">
                    {isLoadingLogs ? (
                      <p className="text-xs text-[var(--color-muted)] py-2">Loading audit history...</p>
                    ) : auditLogs.length === 0 ? (
                      <p className="text-xs text-[var(--color-muted)] py-2">
                        No verification or renewal actions logged yet for this employer.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--color-rule)]">
                        {auditLogs.map((log) => (
                          <div key={log.id} className="py-2.5 text-xs space-y-1">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-[var(--color-ink)]">
                                {log.action.replace(/_/g, ' ').toUpperCase()}
                              </span>
                              <span className="num text-[11px] text-[var(--color-muted)]">
                                {new Date(log.createdAt).toLocaleString('en-PH')}
                              </span>
                            </div>
                            <p className="text-[var(--color-muted)]">
                              Actor: <strong className="text-[var(--color-ink)]">{log.actorName || 'System'}</strong>{' '}
                              ({log.actorRole || 'admin'}) · {log.previousStatus || '—'} →{' '}
                              <strong className="text-[var(--color-ink)]">{log.newStatus || '—'}</strong>
                              {log.newExpiresAt ? ` · Expires ${formatShortDate(log.newExpiresAt)}` : ''}
                            </p>
                            {log.notes && (
                              <p className="text-[11px] text-[var(--color-ink)] bg-[var(--color-paper)] px-2.5 py-1.5 rounded-lg border border-[var(--color-rule)]">
                                {log.notes}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* In-App Watermarked Document Previewer */}
      {previewDoc && (
        <SecureDocumentViewer
          isOpen={true}
          fileUrl={previewDoc.fileUrl}
          fileName={previewDoc.fileName}
          mimeType={previewDoc.mimeType}
          documentTitle={previewDoc.requirementTitle || previewDoc.fileName}
          onClose={() => setPreviewDoc(null)}
        />
      )}
      {isHeadAdmin && selectedEmployer && (
        <DeleteEmployerModal
          isOpen={isDeleteModalOpen}
          employer={selectedEmployer}
          vacanciesCount={
            (jobPosts || []).filter(
              (j) => j.employerId === selectedEmployer.id || j.employerId === selectedEmployer.userId
            ).length
          }
          applicationsCount={
            (applications || []).filter((a) => {
              const job = (jobPosts || []).find((j) => j.id === a.jobId);
              return (
                job &&
                (job.employerId === selectedEmployer.id || job.employerId === selectedEmployer.userId)
              );
            }).length
          }
          onClose={() => setIsDeleteModalOpen(false)}
          onDeleted={() => {
            try {
              localStorage.removeItem('ehanap_employers');
              localStorage.removeItem('ehanap_jobs');
              localStorage.removeItem('ehanap_applications');
              localStorage.removeItem('ehanap_audit_logs');
            } catch {
              // ignore storage errors
            }
            showToast({
              type: 'status',
              title: 'Employer Permanently Deleted',
              message: `${selectedEmployer.companyName} has been removed and logged in Audit Logs.`,
            });
            window.location.reload();
          }}
        />
      )}
    </div>
  );
};
