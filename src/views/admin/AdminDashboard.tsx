import React, { useState, useMemo, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { useViewportMode } from '../../hooks/useViewportMode';
import { PesoReferralSlipModal } from '../../components/admin/PesoReferralSlipModal';
import { EncodeWalkInModal } from '../../components/admin/EncodeWalkInModal';
import { getOrCalculateMatch } from '../../utils/matchResolver';
import { evaluateEmployerVerification } from '../../utils/verificationExpiry';
import { PesoReferralSlip } from '../../types';
import {
  ShieldAlert,
  Building2,
  Briefcase,
  CheckCircle2,
  Calendar,
  ArrowRight,
  Activity,
  Megaphone,
  UserPlus,
  Users,
  X,
  FileText,
  Clock,
} from 'lucide-react';

interface AdminDashboardProps {
  onNavigate: (view: string, params?: any) => void;
}

function formatReadableDateTime(raw?: string): string {
  if (!raw) return 'Date unavailable';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw;
  const datePart = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
  const timePart = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
  return `${datePart} • ${timePart}`;
}

function shortenSkillAxisLabel(label: string): string {
  const clean = label.trim();
  if (/^food safety/i.test(clean)) return 'Food Safety';
  if (/^customer service/i.test(clean)) return 'Customer Svc';
  if (/^cash handling/i.test(clean)) return 'Cash Handling';
  if (/^inventory/i.test(clean)) return 'Inventory';
  if (clean.length <= 15) return clean;
  const words = clean.split(/\s+/);
  if (words.length >= 2 && `${words[0]} ${words[1]}`.length <= 15) {
    return `${words[0]} ${words[1]}`;
  }
  return clean.slice(0, 14).trim();
}

function formatEmployerLocation(barangay?: string, municipality?: string): string {
  const parts: string[] = [];
  const cleanBrgy = (barangay || '').trim().replace(/,?\s*roxas$/i, '');
  const cleanMuni = (municipality || 'Roxas').trim();
  if (cleanBrgy && cleanBrgy.toLowerCase() !== cleanMuni.toLowerCase()) {
    parts.push(cleanBrgy);
  }
  parts.push(`${cleanMuni}, Oriental Mindoro`);
  return parts.join(', ');
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ onNavigate }) => {
  const {
    employers,
    jobSeekers,
    jobPosts,
    applications,
    referralSlips,
    localRecruitmentActivities,
    candidateMatches,
    auditLogs,
    showToast,
  } = useApp();
  const { isMobile } = useViewportMode();

  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [isEncodeWalkInOpen, setIsEncodeWalkInOpen] = useState(false);
  const [isBulletinModalOpen, setIsBulletinModalOpen] = useState(false);
  const [selectedSlipForModal, setSelectedSlipForModal] = useState<PesoReferralSlip | null>(null);

  const [announcementText, setAnnouncementText] = useState('');
  const [announcementAudience, setAnnouncementAudience] = useState<'all' | 'job_seeker' | 'employer'>('all');

  const [pesoAppRole, setPesoAppRole] = useState<string>('peso_head');
  const [pesoAssignedModules, setPesoAssignedModules] = useState<string[] | null>(null);

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const meta = data?.session?.user?.app_metadata || {};
        const role = String(meta.role || '').trim().toLowerCase();
        if (role) setPesoAppRole(role);
        if (role === 'peso_staff' && Array.isArray(meta.assigned_modules)) {
          setPesoAssignedModules(meta.assigned_modules as string[]);
        } else {
          setPesoAssignedModules(null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const hasModule = (moduleKey: string): boolean => {
    if (pesoAppRole !== 'peso_staff' || !pesoAssignedModules) return true;
    return pesoAssignedModules.includes(moduleKey);
  };

  // 1. Employer Verification Queue (single source of truth via evaluateEmployerVerification)
  const employerVerificationStats = useMemo(() => {
    const queue: Array<{
      emp: (typeof employers)[number];
      state: ReturnType<typeof evaluateEmployerVerification>;
    }> = [];
    let expiringSoonCount = 0;
    let awaitingReviewCount = 0;
    let notYetSubmittedCount = 0;

    employers.forEach((emp) => {
      const state = evaluateEmployerVerification(emp);
      if (
        state.effectiveStatus === 'unverified' ||
        state.effectiveStatus === 'pending' ||
        state.effectiveStatus === 'renewal_pending'
      ) {
        queue.push({ emp, state });
        if (state.effectiveStatus === 'unverified') {
          notYetSubmittedCount += 1;
        } else {
          awaitingReviewCount += 1;
        }
      } else if (
        state.effectiveStatus === 'verified' &&
        !state.isGovernmentExempt &&
        state.daysRemaining !== null &&
        state.daysRemaining > 0 &&
        state.daysRemaining <= 30
      ) {
        expiringSoonCount += 1;
      }
    });

    queue.sort((a, b) =>
      (a.emp.companyName || '').trim().localeCompare((b.emp.companyName || '').trim(), 'en', {
        sensitivity: 'base',
      })
    );

    return {
      queue,
      pendingCount: queue.length,
      awaitingReviewCount,
      notYetSubmittedCount,
      expiringSoonCount,
    };
  }, [employers]);

  // 2. Active Open Vacancies & Total Slots (live Supabase counts only)
  const activeJobVacancies = useMemo(
    () => jobPosts.filter((j) => j.status === 'active'),
    [jobPosts]
  );

  const totalOpenSlots = useMemo(
    () => activeJobVacancies.reduce((sum, post) => sum + Math.max(1, post.vacanciesCount || 1), 0),
    [activeJobVacancies]
  );

  // 3. Walk-In Applicants Matching Active Vacancies (Pending Outreach Queue)
  const walkInPendingMatches = useMemo(() => {
    const walkIns = jobSeekers.filter((s) => s.isWalkIn || s.registrationType === 'walk_in');
    const items: Array<{
      seeker: (typeof jobSeekers)[number];
      job: (typeof jobPosts)[number];
      matchResult: ReturnType<typeof getOrCalculateMatch>;
    }> = [];

    walkIns.forEach((seeker) => {
      activeJobVacancies.forEach((job) => {
        const alreadyApplied = applications.some(
          (a) => a.jobId === job.id && a.jobSeekerId === seeker.id
        );
        if (alreadyApplied) return;
        const matchResult = getOrCalculateMatch(seeker, job, { cachedMatches: candidateMatches });
        if (matchResult.overallMatch >= 50) {
          items.push({ seeker, job, matchResult });
        }
      });
    });

    return items.sort((a, b) => b.matchResult.overallMatch - a.matchResult.overallMatch);
  }, [jobSeekers, activeJobVacancies, candidateMatches, applications]);

  // 4. Confirmed Placements (Hired)
  const confirmedPlacementsCount = useMemo(() => {
    const hiredApps = applications.filter((a) => a.currentStatus === 'hired').length;
    const hotsFromLra = localRecruitmentActivities.reduce(
      (acc, curr) => acc + (curr.hotsApplicantsCount || 0),
      0
    );
    const hotsFromSlips = referralSlips.filter((r) => r.status === 'hired_on_the_spot').length;
    return hiredApps + hotsFromLra + hotsFromSlips;
  }, [applications, localRecruitmentActivities, referralSlips]);

  // 5. Top Skill Gaps (STRICTLY real Supabase activeJobVacancies + jobSeekers rows — zero dummy values)
  const skillGapData = useMemo(() => {
    const demandMap = new Map<string, { label: string; count: number }>();
    activeJobVacancies.forEach((post) => {
      const uniquePostSkills = new Set<string>();
      const rawSkills = [
        ...(post.requiredSkills || []),
        ...(post.technicalSkills || []),
        ...(post.preferredSkills || []),
      ];
      rawSkills.forEach((s) => {
        const clean = (s || '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (uniquePostSkills.has(key)) return;
        uniquePostSkills.add(key);
        const existing = demandMap.get(key);
        if (existing) {
          existing.count += 1;
        } else {
          demandMap.set(key, { label: clean, count: 1 });
        }
      });
    });

    const supplyMap = new Map<string, number>();
    jobSeekers.forEach((seeker) => {
      const uniqueSeekerSkills = new Set<string>();
      const rawSkills = [...(seeker.technicalSkills || []), ...(seeker.tradeSkills || [])];
      rawSkills.forEach((s) => {
        const clean = (s || '').trim();
        if (!clean) return;
        const key = clean.toLowerCase();
        if (uniqueSeekerSkills.has(key)) return;
        uniqueSeekerSkills.add(key);
        supplyMap.set(key, (supplyMap.get(key) || 0) + 1);
      });
    });

    return Array.from(demandMap.entries())
      .map(([key, { label, count }]) => {
        const supply = supplyMap.get(key) || 0;
        return {
          skill: shortenSkillAxisLabel(label),
          fullSkill: label,
          Demand: count,
          Supply: supply,
          gap: count - supply,
        };
      })
      .sort((a, b) => b.gap - a.gap || b.Demand - a.Demand)
      .slice(0, 5);
  }, [activeJobVacancies, jobSeekers]);

  // 6. Upcoming LRA Events
  const upcomingLras = useMemo(
    () =>
      localRecruitmentActivities
        .filter((l) => l.status === 'scheduled' || l.status === 'approved' || l.status === 'ongoing')
        .slice(0, 3),
    [localRecruitmentActivities]
  );

  // 7. Recent Admin Activity (real auditLogs in admin perspective)
  const recentAdminActivity = useMemo(() => {
    return [...(auditLogs || [])]
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 5);
  }, [auditLogs]);

  const handlePublishAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!announcementText.trim()) return;

    showToast({
      title: 'Municipal Bulletin Published',
      message: `Advisory posted for ${announcementAudience.replace(/_/g, ' ')} participants by Municipal PESO of Roxas.`,
      type: 'status',
    });

    setAnnouncementText('');
    setIsBulletinModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-6 font-body">
      {/* HEADER BAR */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[var(--color-rule)]">
        <div className="min-w-0">
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--color-ink)]">
            Dashboard
          </h1>
          <p className="text-xs sm:text-sm text-[var(--color-muted)] mt-0.5">
            Municipal PESO of Roxas, Oriental Mindoro
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {hasModule('walk_ins') && (
            <button
              type="button"
              onClick={() => setIsEncodeWalkInOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0B5FFF]"
            >
              <UserPlus className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>+ Encode Walk-In Bio-Data</span>
            </button>
          )}

          {hasModule('lra_events') && (
            <button
              type="button"
              onClick={() => setIsBulletinModalOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[var(--color-paper-2)] hover:bg-[var(--color-paper-3)] text-[var(--color-ink)] border border-[var(--color-rule)] text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-[#0B5FFF]"
            >
              <Megaphone className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>Post Bulletin</span>
            </button>
          )}
        </div>
      </header>

      {/* BAND 1 — 4 COMPACT KPI CARDS */}
      <section aria-label="Key Municipal Metrics" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* 1. Pending Verification */}
        <button
          type="button"
          onClick={() => onNavigate('admin-verifications')}
          className="min-w-0 text-left bg-[var(--color-paper-2)] p-4 sm:p-5 rounded-2xl border border-[var(--color-rule)] hover:border-[#0B5FFF] transition-colors flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B5FFF]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)] truncate">
              Pending Verification
            </span>
            <ShieldAlert
              className={`w-4 h-4 shrink-0 ${
                employerVerificationStats.pendingCount > 0
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#059669] dark:text-[#34D399]'
              }`}
              aria-hidden="true"
            />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] tabular-nums">
            {employerVerificationStats.pendingCount}
          </p>
          <p className="text-[11px] text-[var(--color-muted)] truncate">
            {employerVerificationStats.expiringSoonCount > 0 ? (
              <span className="text-amber-700 dark:text-amber-400 font-medium">
                {employerVerificationStats.expiringSoonCount} expiring within 30d
              </span>
            ) : employerVerificationStats.pendingCount > 0 ? (
              `${employerVerificationStats.awaitingReviewCount} awaiting review · ${employerVerificationStats.notYetSubmittedCount} not submitted`
            ) : (
              'All employers verified'
            )}
          </p>
        </button>

        {/* 2. Walk-In Matches Pending */}
        <button
          type="button"
          onClick={() => onNavigate('admin-job-matching')}
          className="min-w-0 text-left bg-[var(--color-paper-2)] p-4 sm:p-5 rounded-2xl border border-[var(--color-rule)] hover:border-[#0B5FFF] transition-colors flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B5FFF]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)] truncate">
              Walk-In Matches Pending
            </span>
            <Users className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] tabular-nums">
            {walkInPendingMatches.length}
          </p>
          <p className="text-[11px] text-[var(--color-muted)] truncate">
            Awaiting PESO outreach
          </p>
        </button>

        {/* 3. Active Open Vacancies */}
        <button
          type="button"
          onClick={() => onNavigate('admin-jobs')}
          className="min-w-0 text-left bg-[var(--color-paper-2)] p-4 sm:p-5 rounded-2xl border border-[var(--color-rule)] hover:border-[#0B5FFF] transition-colors flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B5FFF]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)] truncate">
              Active Open Vacancies
            </span>
            <Briefcase className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[var(--color-ink)] tabular-nums">
            {activeJobVacancies.length}
          </p>
          <p className="text-[11px] text-[var(--color-muted)] truncate">
            {activeJobVacancies.length} vacancies · {totalOpenSlots} open slots
          </p>
        </button>

        {/* 4. Confirmed Placements (Hired) */}
        <button
          type="button"
          onClick={() => onNavigate('admin-reports')}
          className="min-w-0 text-left bg-[var(--color-paper-2)] p-4 sm:p-5 rounded-2xl border border-[var(--color-rule)] hover:border-[#059669] transition-colors flex flex-col justify-between gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#059669]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--color-muted)] truncate">
              Confirmed Placements
            </span>
            <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
          </div>
          <p className="text-2xl sm:text-3xl font-bold text-[#059669] dark:text-[#34D399] tabular-nums">
            {confirmedPlacementsCount}
          </p>
          <p className="text-[11px] text-[var(--color-muted)] truncate">
            Hired applicants &amp; HOTS
          </p>
        </button>
      </section>

      {/* BAND 2 — ACTION QUEUE (2 EQUAL COLUMNS) */}
      <section aria-label="Operational Queues" className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: Employer Verification Queue */}
        <div className="bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Building2 className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)] truncate">
                  Employer Verification Queue
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('admin-verifications')}
                className="text-xs font-semibold text-[#0B5FFF] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                View All ({employerVerificationStats.pendingCount})
              </button>
            </div>

            {employerVerificationStats.queue.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] text-center space-y-1">
                <CheckCircle2 className="w-6 h-6 text-[#059669] dark:text-[#34D399] mx-auto" aria-hidden="true" />
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  All employer accounts are verified
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  No pending initial or annual renewal submissions require review.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {employerVerificationStats.queue.slice(0, 3).map(({ emp, state }) => {
                  const docCount = (emp.documents || []).length;
                  return (
                    <div
                      key={emp.id}
                      onClick={() => onNavigate('admin-verifications')}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onNavigate('admin-verifications');
                        }
                      }}
                      className="p-3.5 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] hover:border-[#0B5FFF] transition-colors cursor-pointer space-y-1.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[var(--color-ink)] truncate">
                            {emp.companyName}
                          </p>
                          <p className="text-[11px] text-[var(--color-muted)] truncate">
                            {formatEmployerLocation(emp.barangay, emp.municipality)}
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 shrink-0">
                          {state.effectiveStatus === 'renewal_pending' ? 'RENEWAL PENDING' : 'PENDING'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--color-muted)]">
                        {state.isGovernmentExempt ||
                        emp.employerType === 'government' ||
                        /dpwh/i.test(emp.companyName || '')
                          ? 'Government agency — exempt from private business permits (attach Agency Endorsement if applicable).'
                          : docCount === 0
                          ? "No documents uploaded yet (DTI/SEC, Letter of Intent, Mayor's Permit, Sanitary Clearance)"
                          : `${docCount} compliance document${docCount === 1 ? '' : 's'} submitted for review`}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Walk-In Match Outreach Queue */}
        <div className="bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] p-5 flex flex-col justify-between gap-4 min-w-0">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Users className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)] truncate">
                  Walk-In Match Outreach Queue
                </h2>
              </div>
              {(hasModule('walk_ins') || hasModule('job_matching')) && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin-job-matching')}
                  className="text-xs font-semibold text-[#0B5FFF] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                >
                  View All ({walkInPendingMatches.length})
                </button>
              )}
            </div>

            {walkInPendingMatches.length === 0 ? (
              <div className="p-6 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] text-center space-y-1">
                <FileText className="w-6 h-6 text-[var(--color-muted)] mx-auto" aria-hidden="true" />
                <p className="text-xs font-semibold text-[var(--color-ink)]">
                  No pending walk-in matches
                </p>
                <p className="text-[11px] text-[var(--color-muted)]">
                  Upload walk-in applicant bio-data to generate Decision Tree vacancy matches.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {walkInPendingMatches.slice(0, 3).map(({ seeker, job, matchResult }) => (
                  <div
                    key={`${seeker.id}-${job.id}`}
                    className="p-3.5 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[var(--color-ink)] truncate">
                        {seeker.firstName} {seeker.lastName}
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)] truncate">
                        Matched to {job.title} · {job.companyName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#ECFDF5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300 tabular-nums">
                        {matchResult.overallMatch}%
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedSlipForModal(null);
                          setIsReferralModalOpen(true);
                        }}
                        className="min-h-[36px] px-2.5 py-1 rounded-lg bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-[11px] font-semibold cursor-pointer whitespace-nowrap"
                      >
                        Refer
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* BAND 3 — LIVE SUMMARY & ACTIVITY (2 EQUAL COLUMNS) */}
      <section aria-label="Analytics and Activity" className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        {/* Left: Top Skill Gaps Compact Bar Chart */}
        <div className="h-full flex flex-col bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] p-5 space-y-4 min-w-0">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)] truncate">
              Top Skill Gaps
            </h2>
            {hasModule('reports') && (
              <button
                type="button"
                onClick={() => onNavigate('admin-reports')}
                className="text-xs font-semibold text-[#0B5FFF] dark:text-blue-400 hover:underline inline-flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>View Full Analytics</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {skillGapData.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] text-center space-y-1">
              <p className="text-xs font-semibold text-[var(--color-ink)]">
                No skill demand data available yet
              </p>
              <p className="text-[11px] text-[var(--color-muted)]">
                Active vacancies with required skills will populate this chart automatically.
              </p>
            </div>
          ) : (
            <div className="w-full flex-1 min-h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillGapData} margin={{ top: 8, right: 8, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-rule)" vertical={false} />
                  <XAxis
                    dataKey="skill"
                    tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
                    axisLine={{ stroke: 'var(--color-rule)' }}
                    tickLine={false}
                    interval={0}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: 'var(--color-muted)' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;
                      const row = payload[0]?.payload as {
                        fullSkill: string;
                        Demand: number;
                        Supply: number;
                      };
                      if (!row) return null;
                      return (
                        <div className="rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] px-3 py-2 shadow-lg text-xs space-y-1">
                          <p className="font-bold text-[var(--color-ink)]">{row.fullSkill}</p>
                          <p className="text-[#0B5FFF] dark:text-blue-400 font-semibold tabular-nums">
                            Vacancy Demand: {row.Demand}
                          </p>
                          <p className="text-[#059669] dark:text-[#34D399] font-semibold tabular-nums">
                            Seeker Supply: {row.Supply}
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Legend
                    verticalAlign="top"
                    align="right"
                    iconType="circle"
                    wrapperStyle={{ fontSize: '11px', paddingBottom: '8px' }}
                  />
                  <Bar dataKey="Demand" name="Vacancy Demand" fill="#0B5FFF" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Supply" name="Seeker Supply" fill="#059669" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Upcoming LRA Events + Recent Admin Activity (2 clearly separated cards) */}
        <div className="space-y-6 min-w-0">
          {/* Card A: Upcoming LRA Events */}
          <div className="bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)] truncate">
                  Upcoming LRA Events
                </h2>
              </div>
              {hasModule('lra_events') && (
                <button
                  type="button"
                  onClick={() => onNavigate('admin-lra')}
                  className="text-xs font-semibold text-[#0B5FFF] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                >
                  Manage LRA
                </button>
              )}
            </div>

            {upcomingLras.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] text-center">
                <p className="text-xs font-medium text-[var(--color-muted)]">
                  No upcoming Local Recruitment Activities scheduled.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {upcomingLras.map((lra) => (
                  <div
                    key={lra.id}
                    className="p-3 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[var(--color-ink)] truncate">
                        {lra.companyName}
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)] truncate">
                        {lra.venue || 'Municipal PESO of Roxas'} · {lra.scheduledDate}
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#ECFDF5] text-[#047857] dark:bg-emerald-950/60 dark:text-emerald-300 shrink-0 uppercase">
                      {lra.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Card B: Recent Admin Activity */}
          <div className="bg-[var(--color-paper-2)] rounded-2xl border border-[var(--color-rule)] p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Activity className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0" aria-hidden="true" />
                <h2 className="text-sm sm:text-base font-bold text-[var(--color-ink)] truncate">
                  Recent Admin Activity
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('admin-audit-logs')}
                className="text-xs font-semibold text-[#0B5FFF] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
              >
                View Logs
              </button>
            </div>

            {recentAdminActivity.length === 0 ? (
              <div className="p-4 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] text-center">
                <p className="text-xs font-medium text-[var(--color-muted)]">
                  No administrative activity logged yet.
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[var(--color-rule)]">
                {recentAdminActivity.map((log) => {
                  const actor =
                    (log.actorName || '').trim() &&
                    (log.actorName || '').trim().toLowerCase() !== 'peso admin'
                      ? log.actorName.trim()
                      : (log as any).targetName || log.actorName || 'System User';
                  const detailText = (log.details || log.action || 'Updated municipal record')
                    .replace(/PESO Oriental Mindoro/gi, 'Municipal PESO of Roxas')
                    .trim();
                  return (
                    <li key={log.id} className="py-2.5 first:pt-0 last:pb-0 space-y-0.5">
                      <p className="text-xs text-[var(--color-ink)] leading-snug">
                        <span className="font-semibold">{actor}</span>{' '}
                        <span className="text-[var(--color-muted)]">{detailText}</span>
                      </p>
                      <p className="text-[11px] text-[var(--color-muted)] inline-flex items-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>{formatReadableDateTime(log.timestamp)}</span>
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* POST MUNICIPAL BULLETIN MODAL (Desktop) / BOTTOM SHEET (Mobile) */}
      {isBulletinModalOpen && (
        <div
          className={`fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex ${
            isMobile ? 'items-end justify-center' : 'items-center justify-center p-4'
          }`}
          onClick={() => setIsBulletinModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="peso-bulletin-modal-title"
            onClick={(e) => e.stopPropagation()}
            className={`bg-[var(--color-paper-2)] border border-[var(--color-rule)] shadow-2xl w-full ${
              isMobile
                ? 'rounded-t-2xl p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))] max-h-[85dvh] overflow-y-auto'
                : 'max-w-md rounded-2xl p-6'
            } space-y-4`}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400" aria-hidden="true" />
                <h2
                  id="peso-bulletin-modal-title"
                  className="text-base font-bold text-[var(--color-ink)]"
                >
                  Post Municipal Bulletin
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsBulletinModalOpen(false)}
                aria-label="Close bulletin modal"
                className="w-11 h-11 rounded-xl flex items-center justify-center text-[var(--color-muted)] hover:bg-[var(--color-paper-3)] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handlePublishAnnouncement} className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="peso-bulletin-audience"
                  className="block text-xs font-semibold text-[var(--color-ink)]"
                >
                  Target Audience
                </label>
                <select
                  id="peso-bulletin-audience"
                  value={announcementAudience}
                  onChange={(e) => setAnnouncementAudience(e.target.value as any)}
                  className="w-full min-h-[44px] px-3 py-2 text-base rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-[var(--color-ink)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none cursor-pointer"
                >
                  <option value="all">All Roxas Participants (Seekers &amp; Employers)</option>
                  <option value="job_seeker">Job Seekers Only</option>
                  <option value="employer">Employers Only</option>
                </select>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="peso-bulletin-message"
                  className="block text-xs font-semibold text-[var(--color-ink)]"
                >
                  Announcement Message
                </label>
                <textarea
                  id="peso-bulletin-message"
                  rows={4}
                  required
                  placeholder="Enter a municipal employment advisory, training schedule, or recruitment notice..."
                  value={announcementText}
                  onChange={(e) => setAnnouncementText(e.target.value)}
                  className="w-full px-3 py-2.5 text-base rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsBulletinModalOpen(false)}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-rule)] text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                >
                  Publish Bulletin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Referral Slip Modal */}
      {isReferralModalOpen && (
        <PesoReferralSlipModal
          isOpen={isReferralModalOpen}
          onClose={() => {
            setIsReferralModalOpen(false);
            setSelectedSlipForModal(null);
          }}
          existingSlip={selectedSlipForModal || undefined}
        />
      )}

      {/* Walk-In Bio-Data Modal */}
      {isEncodeWalkInOpen && (
        <EncodeWalkInModal
          isOpen={isEncodeWalkInOpen}
          onClose={() => setIsEncodeWalkInOpen(false)}
        />
      )}
    </div>
  );
};
