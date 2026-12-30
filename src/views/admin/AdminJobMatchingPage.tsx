import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import { JobSeekerProfile, JobPost, PesoReferralSlip } from '../../types';
import { PesoReferralSlipModal } from '../../components/admin/PesoReferralSlipModal';
import { EmployerLogoFrame } from '../../components/common/EmployerLogoFrame';
import { getOrCalculateMatch } from '../../utils/matchResolver';
import { isJobVisibleToSeekers } from '../../utils/routeGuards';
import { formatReadableDate } from '../../utils/addressUtils';
import { supabase } from '../../lib/supabase';
import {
  CheckCircle2,
  FileCheck,
  GitPullRequest,
  HandHelping,
  Info,
  Mail,
  MapPin,
  Phone,
  Printer,
  Search,
  Share2,
  SlidersHorizontal,
  X,
} from 'lucide-react';

interface AdminJobMatchingPageProps {
  onNavigate: (view: string, params?: any) => void;
}

type MatchTierKey = 'all' | 'highly' | 'qualified' | 'moderate' | 'low';

function getTierFromScore(score: number): {
  key: Exclude<MatchTierKey, 'all'>;
  label: string;
  badgeClass: string;
} {
  if (score >= 85) {
    return {
      key: 'highly',
      label: 'HIGHLY QUALIFIED',
      badgeClass:
        'bg-emerald-50 text-[#059669] border border-emerald-200 dark:bg-emerald-500/15 dark:text-[#34D399] dark:border-emerald-400/30',
    };
  }
  if (score >= 70) {
    return {
      key: 'qualified',
      label: 'QUALIFIED',
      badgeClass:
        'bg-blue-50 text-[#1D4ED8] border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/30',
    };
  }
  if (score >= 55) {
    return {
      key: 'moderate',
      label: 'MODERATE',
      badgeClass:
        'bg-slate-100 text-slate-700 border border-slate-200 dark:bg-white/10 dark:text-slate-200 dark:border-white/15',
    };
  }
  return {
    key: 'low',
    label: 'LOW MATCH',
    badgeClass:
      'bg-slate-100 text-slate-500 border border-slate-200 dark:bg-white/[0.06] dark:text-slate-400 dark:border-white/10',
  };
}

function formatBrgyUpper(seeker: JobSeekerProfile): string {
  const brgy = (seeker.barangay || '').trim().toUpperCase();
  const muni = (seeker.municipality || 'ROXAS').trim().toUpperCase();
  if (brgy) return `BRGY. ${brgy.replace(/^BRGY\.?\s*/i, '')}, ${muni}`;
  return `${muni}, ORIENTAL MINDORO`;
}

export const AdminJobMatchingPage: React.FC<AdminJobMatchingPageProps> = ({ onNavigate }) => {
  const {
    jobPosts,
    jobSeekers,
    employers,
    applications,
    candidateMatches,
    referralSlips,
    updateReferralSlipStatus,
    showToast,
  } = useApp();
  const { isHeadAdmin, user } = useAuth();

  const [activeTab, setActiveTab] = useState<'matching' | 'referrals'>('matching');
  const activeJobs = useMemo(
    () => jobPosts.filter((j) => isJobVisibleToSeekers(j, employers)),
    [jobPosts, employers]
  );

  const [selectedJobId, setSelectedJobId] = useState<string>(activeJobs[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'online' | 'walk_in'>('all');
  const [walkInFirst, setWalkInFirst] = useState(true);
  const [assistedOutreachOnly, setAssistedOutreachOnly] = useState(false);
  const [notYetReferredOnly, setNotYetReferredOnly] = useState(false);
  const [tierFilter, setTierFilter] = useState<MatchTierKey>('all');

  // Tab 2 filters
  const [refSearch, setRefSearch] = useState('');
  const [refSourceFilter, setRefSourceFilter] = useState<'all' | 'built_in_template' | 'external_lgu_form'>('all');
  const [refApplicantSourceFilter, setRefApplicantSourceFilter] = useState<'all' | 'walk_in' | 'online'>('all');
  const [refStatusFilter, setRefStatusFilter] = useState<string>('all');

  // Walk-in drawer outreach log state (internal PESO only)
  const [outreachChannel, setOutreachChannel] = useState<
    'in_person' | 'call' | 'sms' | 'barangay_focal' | 'household_contact'
  >('in_person');
  const [outreachOutcome, setOutreachOutcome] = useState<
    'confirmed_interest' | 'no_answer' | 'scheduled_return' | 'declined'
  >('confirmed_interest');
  const [outreachNote, setOutreachNote] = useState('');
  const [outreachLogsByApplicant, setOutreachLogsByApplicant] = useState<
    Record<string, { id: string; channel: string; outcome: string; note: string; createdAt: string }[]>
  >({});

  // Drawer & Modal states
  const [drawerCandidate, setDrawerCandidate] = useState<{
    seeker: JobSeekerProfile;
    score: number;
    skillsScore: number;
    eduScore: number;
    expScore: number;
    existingSlip?: PesoReferralSlip;
  } | null>(null);
  const [isReferralModalOpen, setIsReferralModalOpen] = useState(false);
  const [modalSeeker, setModalSeeker] = useState<JobSeekerProfile | null>(null);
  const [modalJob, setModalJob] = useState<JobPost | null>(null);
  const [viewSlip, setViewSlip] = useState<PesoReferralSlip | null>(null);

  const selectedJob = useMemo(
    () => activeJobs.find((j) => j.id === selectedJobId) || activeJobs[0] || null,
    [activeJobs, selectedJobId]
  );
  const selectedEmployer = useMemo(
    () => employers.find((e) => e.id === selectedJob?.employerId) || null,
    [employers, selectedJob?.employerId]
  );

  const hasRequiredSkills = useMemo(() => {
    if (!selectedJob) return true;
    const reqSkills = [
      ...((selectedJob as any).requiredSkills || []),
      ...((selectedJob as any).skills || []),
      ...((selectedJob as any).tags || []),
    ].filter(Boolean);
    return reqSkills.length > 0;
  }, [selectedJob]);

  // Scored Candidates (strictly read-only Decision Tree scores)
  const scoredCandidates = useMemo(() => {
    if (!selectedJob) return [];
    return jobSeekers
      .map((seeker) => {
        const existingApp = applications.find(
          (a) => a.jobId === selectedJob.id && a.jobSeekerId === seeker.id
        );
        const matchResult = getOrCalculateMatch(seeker, selectedJob, {
          cachedMatches: candidateMatches,
          application: existingApp,
        });
        const score = Math.round(matchResult.overallMatch);
        const tierInfo = getTierFromScore(score);
        const existingSlip = referralSlips.find(
          (r) =>
            r.jobSeekerId === seeker.id &&
            r.jobPostId === selectedJob.id &&
            r.status !== 'not_hired' &&
            (r.status as string) !== 'voided'
        );

        return {
          seeker,
          score,
          tierInfo,
          skillsScore: Math.round(matchResult.skillsMatchScore),
          eduScore: Math.round(matchResult.educationMatchScore),
          expScore: Math.round(matchResult.experienceMatchScore),
          existingApp,
          existingSlip,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [selectedJob, jobSeekers, applications, candidateMatches, referralSlips]);

  // Live tier counts
  const tierCounts = useMemo(() => {
    let highly = 0;
    let qualified = 0;
    let moderate = 0;
    let low = 0;
    scoredCandidates.forEach((c) => {
      if (c.score >= 85) highly++;
      if (c.score >= 70) qualified++;
      else if (c.score >= 55) moderate++;
      else low++;
    });
    return { all: scoredCandidates.length, highly, qualified, moderate, low };
  }, [scoredCandidates]);

  const filteredCandidates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = scoredCandidates.filter((item) => {
      if (sourceFilter === 'online' && item.seeker.isWalkIn) return false;
      if (sourceFilter === 'walk_in' && !item.seeker.isWalkIn) return false;
      if (assistedOutreachOnly) {
        const needsAssist =
          Boolean((item.seeker as any).needsAssistedOutreach) ||
          (Boolean(item.seeker.isWalkIn) && !item.seeker.contactNumber);
        if (!needsAssist) return false;
      }
      if (notYetReferredOnly && item.existingSlip) return false;

      if (tierFilter === 'highly' && item.score < 85) return false;
      if (tierFilter === 'qualified' && item.score < 70) return false;
      if (tierFilter === 'moderate' && (item.score < 55 || item.score >= 70)) return false;
      if (tierFilter === 'low' && item.score >= 55) return false;

      if (!q) return true;
      const fullName = `${item.seeker.firstName} ${item.seeker.lastName}`.toLowerCase();
      const skillsText = [
        ...(item.seeker.practicalSkills || []),
        ...(item.seeker.technicalSkills || []),
        ...(item.seeker.tradeSkills || []),
        ...(item.seeker.tradeCertifications || []),
      ]
        .join(' ')
        .toLowerCase();
      return fullName.includes(q) || skillsText.includes(q);
    });

    // Fairness rule: Walk-In First sorts WALK-IN ahead of ONLINE, highest Decision Tree match score first within each group (scores NEVER altered)
    if (walkInFirst) {
      return [...list].sort((a, b) => {
        const aWalk = a.seeker.isWalkIn ? 1 : 0;
        const bWalk = b.seeker.isWalkIn ? 1 : 0;
        if (aWalk !== bWalk) return bWalk - aWalk;
        return b.score - a.score;
      });
    }
    return list;
  }, [scoredCandidates, searchQuery, sourceFilter, assistedOutreachOnly, notYetReferredOnly, tierFilter, walkInFirst]);

  const openSlots = selectedJob?.vacanciesCount || 1;
  const isShortage = Boolean(selectedJob && tierCounts.qualified < openSlots);

  // Filtered Issued Referral Slips (Tab 2)
  const filteredReferrals = useMemo(() => {
    const q = refSearch.trim().toLowerCase();
    return referralSlips.filter((slip) => {
      const slipSource = (slip as any).slipSource || 'built_in_template';
      if (refSourceFilter !== 'all' && slipSource !== refSourceFilter) return false;
      const seekerObj = jobSeekers.find((s) => s.id === slip.jobSeekerId);
      const isWalkInSlip = Boolean(seekerObj?.isWalkIn);
      if (refApplicantSourceFilter === 'walk_in' && !isWalkInSlip) return false;
      if (refApplicantSourceFilter === 'online' && isWalkInSlip) return false;
      if (refStatusFilter !== 'all' && slip.status !== refStatusFilter) return false;
      if (!q) return true;
      return (
        (slip.referralNumber || '').toLowerCase().includes(q) ||
        (slip.jobSeekerName || '').toLowerCase().includes(q) ||
        (slip.employerName || '').toLowerCase().includes(q) ||
        (slip.jobTitle || '').toLowerCase().includes(q)
      );
    });
  }, [referralSlips, jobSeekers, refSearch, refSourceFilter, refApplicantSourceFilter, refStatusFilter]);

  const handleLogOutreach = async () => {
    if (!drawerCandidate) return;
    const applicantId = drawerCandidate.seeker.id;
    const entry = {
      id: `outreach-${Date.now()}`,
      channel: outreachChannel,
      outcome: outreachOutcome,
      note: outreachNote.trim(),
      createdAt: new Date().toISOString(),
    };
    setOutreachLogsByApplicant((prev) => ({
      ...prev,
      [applicantId]: [entry, ...(prev[applicantId] || [])],
    }));
    setOutreachNote('');
    if (user?.id) {
      await supabase
        .from('walkin_outreach_logs')
        .insert({
          applicant_id: applicantId,
          vacancy_id: selectedJob?.id || null,
          channel: outreachChannel,
          outcome: outreachOutcome,
          note: entry.note || null,
          logged_by: user.id,
        })
        .then(() => {}, () => {});
    }
    showToast({
      title: 'Outreach Logged',
      message: 'Walk-in outreach attempt recorded in PESO internal log.',
      type: 'success',
    });
  };

  const handleShareVacancyBulletin = () => {
    if (!selectedJob) return;
    const text = [
      `PESO ROXAS VACANCY BULLETIN`,
      `Position: ${selectedJob.title.toUpperCase()}`,
      `Employer: ${(selectedEmployer?.companyName || selectedJob.companyName).toUpperCase()}`,
      `Open Slots: ${openSlots}`,
      `Education: ${selectedJob.requiredEducation || 'Open to qualified applicants'}`,
      `Apply free via E-Hanap or visit Municipal PESO Roxas (RA 8759 — Zero Placement Fee).`,
    ].join('\n');
    navigator.clipboard?.writeText(text);
    showToast({
      title: 'Vacancy Bulletin Copied',
      message: 'Clean bulletin text copied to clipboard for Facebook or PESO board posting.',
      type: 'success',
    });
  };

  const handleFlagTesdaTraining = () => {
    if (!selectedJob) return;
    showToast({
      title: 'Flagged for TESDA Training',
      message: `Skill-gap demand noted for ${selectedJob.title.toUpperCase()} (${openSlots} open slots).`,
      type: 'success',
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-5">
      {/* 1. Compact Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
              Job Matching & Referral Slips
            </h1>
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 px-2.5 py-0.5 rounded-full">
              Automated scores • Read-only
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
            Review automated Decision Tree matches, prioritize walk-in outreach, and track PESO referrals.
          </p>
        </div>

        {/* Right-Aligned 2-Tab Switcher */}
        <div className="bg-slate-200/70 dark:bg-white/[0.06] p-1 rounded-xl inline-flex items-center gap-1 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('matching')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'matching'
                ? 'bg-white dark:bg-[#2563EB] text-[#0B5FFF] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <GitPullRequest className="w-3.5 h-3.5" />
            <span>Decision Tree Matches</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('referrals')}
            className={`min-h-[40px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'referrals'
                ? 'bg-white dark:bg-[#2563EB] text-[#0B5FFF] dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileCheck className="w-3.5 h-3.5" />
            <span>Issued Referral Slips ({referralSlips.length})</span>
          </button>
        </div>
      </div>

      {/* 2. Unified Single-Workspace Container */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-xs divide-y divide-slate-200 dark:divide-white/10 overflow-hidden">
        {activeTab === 'matching' ? (
          <>
            {/* Vacancy Selector Bar + 2-Line Summary Strip */}
            <div className="p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <select
                  value={selectedJob?.id || ''}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  aria-label="Select active vacancy"
                  className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm font-semibold text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none"
                >
                  {activeJobs.length === 0 && <option value="">No active vacancies available</option>}
                  {activeJobs.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.title.toUpperCase()} — {j.companyName.toUpperCase()} ({j.vacanciesCount || 1} slots)
                    </option>
                  ))}
                </select>

                {selectedJob && (
                  <button
                    type="button"
                    onClick={() => onNavigate('admin_jobs', { jobId: selectedJob.id })}
                    className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 shrink-0 cursor-pointer"
                  >
                    View Vacancy
                  </button>
                )}
              </div>

              {selectedJob && (
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <EmployerLogoFrame
                      logoUrl={selectedEmployer?.pfp || (selectedEmployer as any)?.logoUrl}
                      companyName={selectedEmployer?.companyName || selectedJob.companyName}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white uppercase truncate">
                        {selectedEmployer?.companyName || selectedJob.companyName}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400">
                        Required Education: {selectedJob.requiredEducation || 'Any / Open'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs">
                    <div>
                      <span className="text-slate-400 uppercase text-[10px] font-bold block">Open Slots</span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">{openSlots}</span>
                    </div>
                    <div title="Candidates scoring 70% or higher on the Decision Tree">
                      <span className="text-slate-400 uppercase text-[10px] font-bold flex items-center gap-1">
                        Qualified (≥70%) <Info className="w-3 h-3" />
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          tierCounts.qualified >= openSlots
                            ? 'text-[#059669] dark:text-[#34D399]'
                            : 'text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        {tierCounts.qualified}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Slim Shortage Notice (No LRA button for local shortages) */}
            {isShortage && (
              <div className="px-4 sm:px-5 py-3 bg-slate-50 dark:bg-white/[0.03] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
                <p className="text-slate-700 dark:text-slate-200 font-medium">
                  <strong>{tierCounts.qualified}</strong> candidates currently score ≥70% for{' '}
                  <strong>{openSlots}</strong> open slots.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleShareVacancyBulletin}
                    className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Vacancy Bulletin</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFlagTesdaTraining}
                    className="min-h-[36px] px-3 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/15 text-[#0B5FFF] dark:text-blue-400 hover:bg-blue-50/50 font-semibold cursor-pointer"
                  >
                    Flag for TESDA Training
                  </button>
                </div>
              </div>
            )}

            {/* Organized Filter Toolbar */}
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search name, skill, or certificate..."
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 outline-none"
                  />
                </div>

                <select
                  value={sourceFilter}
                  onChange={(e) => setSourceFilter(e.target.value as any)}
                  aria-label="Filter by source"
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-800 dark:text-slate-200 focus:border-[#0B5FFF] outline-none"
                >
                  <option value="all">All Sources</option>
                  <option value="online">Online</option>
                  <option value="walk_in">Walk-In</option>
                </select>

                <label className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={walkInFirst}
                    onChange={(e) => setWalkInFirst(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5FFF]"
                  />
                  <span>Walk-In First</span>
                </label>

                <label className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={assistedOutreachOnly}
                    onChange={(e) => setAssistedOutreachOnly(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5FFF]"
                  />
                  <span>Needs Assisted Outreach</span>
                </label>

                <label className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 inline-flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={notYetReferredOnly}
                    onChange={(e) => setNotYetReferredOnly(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5FFF]"
                  />
                  <span>Not Yet Referred</span>
                </label>
              </div>

              {walkInFirst && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Walk-in candidates shown first for assisted outreach • Match scores unchanged
                </p>
              )}

              {/* Match Tier Pills with Live Counts */}
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    { id: 'all', label: `All (${tierCounts.all})` },
                    { id: 'highly', label: `Highly Qualified ≥85% (${tierCounts.highly})` },
                    { id: 'qualified', label: `Qualified ≥70% (${tierCounts.qualified})` },
                    { id: 'moderate', label: `Moderate 55–69% (${tierCounts.moderate})` },
                    { id: 'low', label: `Low <55% (${tierCounts.low})` },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setTierFilter(pill.id)}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      tierFilter === pill.id
                        ? 'bg-blue-50 border-[#0B5FFF] text-[#0B5FFF] dark:bg-blue-500/15 dark:border-blue-400 dark:text-blue-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-white/5'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {!hasRequiredSkills && (
                <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    This vacancy has 0 required skills encoded, so Skills Overlap currently scores 0%.
                  </span>
                </p>
              )}
            </div>

            {/* Compact Ranked Candidate Table (Desktop) / Stacked Rows (Mobile) */}
            <div className="overflow-x-auto">
              {filteredCandidates.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No candidates match the current filters.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="hidden md:table-header-group bg-slate-50 dark:bg-white/[0.03] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10">
                    <tr>
                      <th className="py-3 px-4">Candidate</th>
                      <th className="py-3 px-3">Source</th>
                      <th className="py-3 px-3">Match</th>
                      <th className="py-3 px-3">Breakdown</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {filteredCandidates.map((item) => {
                      const fullNameUpper = `${item.seeker.firstName} ${item.seeker.lastName}`
                        .trim()
                        .toUpperCase();
                      const statusLabel = item.existingSlip
                        ? 'Referred'
                        : item.existingApp
                          ? 'Applied'
                          : 'Available';

                      return (
                        <tr
                          key={item.seeker.id}
                          onClick={() =>
                            setDrawerCandidate({
                              seeker: item.seeker,
                              score: item.score,
                              skillsScore: item.skillsScore,
                              eduScore: item.eduScore,
                              expScore: item.expScore,
                              existingSlip: item.existingSlip,
                            })
                          }
                          className="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors cursor-pointer flex flex-col md:table-row p-4 md:p-0 gap-2 md:gap-0"
                        >
                          <td className="md:py-3.5 md:px-4">
                            <p className="font-bold text-slate-900 dark:text-white text-sm md:text-xs">
                              {fullNameUpper}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                              {item.seeker.educationCategory || item.seeker.educationalAttainment || 'No Education'} •{' '}
                              {formatBrgyUpper(item.seeker)}
                            </p>
                          </td>

                          <td className="md:py-3.5 md:px-3">
                            <div className="inline-flex items-center gap-1.5">
                              <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200">
                                {item.seeker.isWalkIn ? 'WALK-IN' : 'ONLINE'}
                              </span>
                              {(Boolean((item.seeker as any).needsAssistedOutreach) ||
                                (Boolean(item.seeker.isWalkIn) && !item.seeker.contactNumber)) && (
                                <span
                                  title="Assisted outreach needed (no daily mobile access)"
                                  className="inline-flex items-center text-slate-400 dark:text-slate-400"
                                >
                                  <HandHelping className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="md:py-3.5 md:px-3">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                                {item.score}%
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.tierInfo.badgeClass}`}
                              >
                                {item.tierInfo.label}
                              </span>
                            </div>
                          </td>

                          <td className="md:py-3.5 md:px-3 text-[11px] text-slate-600 dark:text-slate-300 tabular-nums">
                            Skills: {item.skillsScore}% · Educ: {item.eduScore}% · Exp: {item.expScore}%
                          </td>

                          <td className="md:py-3.5 md:px-3">
                            <span
                              className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                statusLabel === 'Referred'
                                  ? 'text-[#059669] dark:text-[#34D399]'
                                  : statusLabel === 'Applied'
                                    ? 'text-[#0B5FFF] dark:text-blue-400'
                                    : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {statusLabel === 'Referred' && <CheckCircle2 className="w-3.5 h-3.5" />}
                              <span>{statusLabel}</span>
                            </span>
                          </td>

                          <td
                            className="md:py-3.5 md:px-4 md:text-right"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {item.existingSlip ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setViewSlip(item.existingSlip || null);
                                  setModalSeeker(item.seeker);
                                  setModalJob(selectedJob);
                                  setIsReferralModalOpen(true);
                                }}
                                className="min-h-[38px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white hover:bg-slate-50 cursor-pointer"
                              >
                                View Slip
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setViewSlip(null);
                                  setModalSeeker(item.seeker);
                                  setModalJob(selectedJob);
                                  setIsReferralModalOpen(true);
                                }}
                                className="min-h-[38px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                              >
                                Refer
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        ) : (
          /* Tab 2 — Issued Referral Slips */
          <>
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={refSearch}
                    onChange={(e) => setRefSearch(e.target.value)}
                    placeholder="Search ref no., applicant, or employer..."
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white focus:border-[#0B5FFF] outline-none"
                  />
                </div>
                <select
                  value={refSourceFilter}
                  onChange={(e) => setRefSourceFilter(e.target.value as any)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-800 dark:text-slate-200 outline-none"
                >
                  <option value="all">All Slip Formats</option>
                  <option value="built_in_template">E-Hanap Slip</option>
                  <option value="external_lgu_form">LGU Form</option>
                </select>
                <select
                  value={refApplicantSourceFilter}
                  onChange={(e) => setRefApplicantSourceFilter(e.target.value as any)}
                  className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-800 dark:text-slate-200 outline-none"
                >
                  <option value="all">All Applicants</option>
                  <option value="walk_in">Walk-In</option>
                  <option value="online">Online</option>
                </select>
              </div>

              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'issued', label: 'Issued' },
                  { id: 'for_interview', label: 'For Interview' },
                  { id: 'hired', label: 'Hired' },
                  { id: 'not_hired', label: 'Not Selected' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setRefStatusFilter(s.id)}
                    className={`min-h-[34px] px-3 rounded-full text-xs font-semibold border cursor-pointer ${
                      refStatusFilter === s.id
                        ? 'bg-blue-50 border-[#0B5FFF] text-[#0B5FFF] dark:bg-blue-500/15 dark:border-blue-400 dark:text-blue-300'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/15 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              {filteredReferrals.length === 0 ? (
                <div className="p-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  No referral slips match your filters.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="hidden md:table-header-group bg-slate-50 dark:bg-white/[0.03] text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-white/10">
                    <tr>
                      <th className="py-3 px-4">Referral No.</th>
                      <th className="py-3 px-3">Applicant</th>
                      <th className="py-3 px-3">Position & Employer</th>
                      <th className="py-3 px-3">Issued / Valid Until</th>
                      <th className="py-3 px-3">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-white/10">
                    {filteredReferrals.map((slip) => {
                      const emp = employers.find((e) => e.id === slip.employerId);
                      return (
                        <tr
                          key={slip.id}
                          className="flex flex-col md:table-row p-4 md:p-0 gap-2 md:gap-0 hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                        >
                          <td className="md:py-3.5 md:px-4 font-mono font-bold text-slate-900 dark:text-white">
                            {slip.referralNumber}
                          </td>
                          <td className="md:py-3.5 md:px-3 font-bold text-slate-900 dark:text-white uppercase">
                            {slip.jobSeekerName}
                          </td>
                          <td className="md:py-3.5 md:px-3">
                            <div className="flex items-center gap-2">
                              <EmployerLogoFrame
                                logoUrl={emp?.pfp || (emp as any)?.logoUrl}
                                companyName={slip.employerName}
                                size="sm"
                              />
                              <div>
                                <p className="font-semibold text-slate-900 dark:text-white uppercase">
                                  {slip.jobTitle}
                                </p>
                                <p className="text-[11px] text-slate-500 uppercase">{slip.employerName}</p>
                              </div>
                            </div>
                          </td>
                          <td className="md:py-3.5 md:px-3 text-slate-600 dark:text-slate-300">
                            {formatReadableDate(slip.dateIssued)} → {formatReadableDate(slip.validUntil)}
                          </td>
                          <td className="md:py-3.5 md:px-3">
                            <select
                              value={slip.status}
                              onChange={(e) => updateReferralSlipStatus(slip.id, e.target.value as any)}
                              className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-200"
                            >
                              <option value="issued">Issued</option>
                              <option value="for_interview">For Interview</option>
                              <option value="hired">Hired</option>
                              <option value="not_hired">Not Selected</option>
                            </select>
                          </td>
                          <td className="md:py-3.5 md:px-4 md:text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setViewSlip(slip);
                                  setIsReferralModalOpen(true);
                                }}
                                className="min-h-[36px] px-3 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-bold text-slate-800 dark:text-white inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Printer className="w-3.5 h-3.5" />
                                <span>View / Print</span>
                              </button>
                              {isHeadAdmin && (
                                <button
                                  type="button"
                                  onClick={() => updateReferralSlipStatus(slip.id, 'not_hired' as any)}
                                  className="min-h-[36px] px-2.5 rounded-lg text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                                >
                                  Void
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </>
        )}
      </div>

      {/* Click-to-Open Candidate Profile Drawer (Contains Private Contact Info) */}
      {drawerCandidate && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex justify-end"
          onClick={() => setDrawerCandidate(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-slate-900 h-full shadow-2xl border-l border-slate-200 dark:border-white/10 flex flex-col"
          >
            <div className="p-5 border-b border-slate-200 dark:border-white/10 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white uppercase">
                  {drawerCandidate.seeker.firstName} {drawerCandidate.seeker.lastName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {drawerCandidate.seeker.isWalkIn ? 'Walk-In Applicant' : 'Online Job Seeker'} • Read-Only
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerCandidate(null)}
                className="min-w-[40px] min-h-[40px] rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  Decision Tree Score: {drawerCandidate.score}%
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  Skills: {drawerCandidate.skillsScore}% · Education: {drawerCandidate.eduScore}% · Experience:{' '}
                  {drawerCandidate.expScore}%
                </p>
              </div>

              <div className="space-y-2">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Contact Details (PESO Internal)
                </h4>
                <p className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>{drawerCandidate.seeker.contactNumber || 'No phone provided'}</span>
                </p>
                <p className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                  <Mail className="w-3.5 h-3.5 text-slate-400" />
                  <span>{drawerCandidate.seeker.email || 'No email provided'}</span>
                </p>
                <p className="flex items-center gap-2 text-slate-800 dark:text-slate-200">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{formatBrgyUpper(drawerCandidate.seeker)}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Education & Skills
                </h4>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {drawerCandidate.seeker.educationalAttainment || drawerCandidate.seeker.educationCategory || '—'}
                </p>
                {((drawerCandidate.seeker.practicalSkills || []).length > 0 ||
                  (drawerCandidate.seeker.technicalSkills || []).length > 0) && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {[
                      ...(drawerCandidate.seeker.practicalSkills || []),
                      ...(drawerCandidate.seeker.technicalSkills || []),
                    ].map((sk) => (
                      <span
                        key={sk}
                        className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-[11px]"
                      >
                        {sk}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Walk-In Quick Outreach Log (Internal PESO Only — Never Printed) */}
              {drawerCandidate.seeker.isWalkIn && (
                <div className="pt-3 border-t border-slate-200 dark:border-white/10 space-y-2.5">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Walk-In Outreach Log (Internal PESO Only)
                  </h4>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={outreachChannel}
                      onChange={(e) => setOutreachChannel(e.target.value as any)}
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                    >
                      <option value="in_person">In-Person</option>
                      <option value="call">Call</option>
                      <option value="sms">SMS</option>
                      <option value="barangay_focal">Barangay / Focal Person</option>
                      <option value="household_contact">Household Contact</option>
                    </select>
                    <select
                      value={outreachOutcome}
                      onChange={(e) => setOutreachOutcome(e.target.value as any)}
                      className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-200"
                    >
                      <option value="confirmed_interest">Confirmed Interest</option>
                      <option value="no_answer">No Answer</option>
                      <option value="scheduled_return">Scheduled Return</option>
                      <option value="declined">Declined</option>
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={outreachNote}
                      onChange={(e) => setOutreachNote(e.target.value)}
                      placeholder="Short outreach note (internal only)"
                      className="flex-1 min-h-[38px] px-3 rounded-lg border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white outline-none focus:border-[#0B5FFF]"
                    />
                    <button
                      type="button"
                      onClick={handleLogOutreach}
                      className="min-h-[38px] px-3 rounded-lg bg-[#0B5FFF] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer shrink-0"
                    >
                      Log
                    </button>
                  </div>
                  {(outreachLogsByApplicant[drawerCandidate.seeker.id] || []).length > 0 && (
                    <div className="space-y-1.5 pt-1">
                      {(outreachLogsByApplicant[drawerCandidate.seeker.id] || []).map((log) => (
                        <div
                          key={log.id}
                          className="p-2 rounded-lg bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/10 text-[11px]"
                        >
                          <span className="font-semibold text-slate-800 dark:text-slate-200 uppercase">
                            {log.channel.replace('_', ' ')} · {log.outcome.replace('_', ' ')}
                          </span>
                          {log.note && <p className="text-slate-600 dark:text-slate-400 mt-0.5">{log.note}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-200 dark:border-white/10 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  const target = drawerCandidate;
                  setDrawerCandidate(null);
                  setModalSeeker(target.seeker);
                  setModalJob(selectedJob);
                  setViewSlip(target.existingSlip || null);
                  setIsReferralModalOpen(true);
                }}
                className="min-h-[42px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-white text-xs font-bold cursor-pointer"
              >
                {drawerCandidate.existingSlip ? 'View Referral Slip' : 'Issue Referral Slip'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Official PESO Referral Slip Modal */}
      <PesoReferralSlipModal
        isOpen={isReferralModalOpen}
        onClose={() => setIsReferralModalOpen(false)}
        initialSeeker={modalSeeker}
        initialJobPost={modalJob}
        existingSlip={viewSlip}
      />
    </div>
  );
};
