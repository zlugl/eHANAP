import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { NotificationDrawer } from '../../components/NotificationDrawer';
import { getFilteredUserNotifications } from '../../utils/notificationUtils';
import { JobOfferView } from '../../components/JobOfferView';
import { ApplyForJobWindow } from '../../components/ApplyForJobWindow';
import { JobCardAppliedStatusBar } from '../../components/JobCardAppliedStatusBar';
import { formatTrackerDate, getApplicationRefId, getStatusDisplayMeta, getToneBadgeClasses } from '../../utils/applicationStatusUtils';
import { ResumeUploadModal } from './ResumeUploadModal';
import { JobFilterModal, FilterState } from '../../components/JobFilterModal';
import { 
  Search, 
  MapPin, 
  ChevronDown, 
  Bell, 
  SlidersHorizontal, 
  Bookmark, 
  Share2, 
  Check, 
  ArrowRight, 
  X, 
  Sparkles, 
  Briefcase, 
  Home, 
  Compass, 
  MessageSquare, 
  User, 
  Building2, 
  Clock, 
  CheckCircle2, 
  Send,
  PhoneCall
} from 'lucide-react';
import { getOrCalculateMatch, getMatchScoreCategory } from '../../utils/matchResolver';
import { isJobVisibleToSeekers } from '../../utils/routeGuards';

interface SeekerDashboardProps {
  onNavigate: (view: string, params?: any) => void;
  onOpenSubscriptions?: () => void;
  initialJobId?: string;
}

interface DisplayJob {
  id: string;
  employerId?: string;
  title: string;
  companyName: string;
  logoLetter: string;
  logoBg: string;
  logoUrl?: string;
  location: string;
  tags: string[];
  applicantCount: number;
  salary: string;
  period: string;
  category: string;
  subCategory?: string;
  description: string;
  type: string;
  workSetup: 'Remote' | 'On-site' | 'Hybrid' | 'Fieldwork';
  workSchedule?: string;
  isUrgent?: boolean;
  openToFreshGraduates?: boolean;
  experienceLevel: string;
}

const DEFAULT_REGISTERED_JOBS: DisplayJob[] = [];

const CATEGORY_TABS = [
  'All',
  'Customer Service & Retail',
  'IT & Software',
  'Agriculture & Farming',
  'Accounting & Finance',
  'Logistics & Engineering',
  'Healthcare & Medical'
];

const LOCATIONS = [
  'Roxas, Oriental Mindoro'
];

export const SeekerDashboard: React.FC<SeekerDashboardProps> = ({ onNavigate, onOpenSubscriptions, initialJobId }) => {
  const { 
    currentUser,
    currentSeekerProfile, 
    applyForJob, 
    showToast, 
    notifications,
    jobPosts,
    employers,
    applications,
    interviews,
    referralSlips,
    bookmarkedJobIds,
    toggleBookmarkJob,
    isJobBookmarked,
    candidateMatches,
    invitations,
    respondToInvitation,
  } = useApp();

  // State
  const [currentLocation] = useState('Roxas, Oriental Mindoro');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isNotifDrawerOpen, setIsNotifDrawerOpen] = useState(false);
  const [filterState, setFilterState] = useState<FilterState>({
    location: '',
    minSalary: 10000,
    maxSalary: 100000,
    workModel: 'All',
    experienceLevel: 'All',
    jobTitle: 'All',
    category: 'All'
  });
  const [viewingJob, setViewingJob] = useState<DisplayJob | null>(null);

  // Filter criteria
  const [filterWorkSetup, setFilterWorkSetup] = useState<'all' | 'Remote' | 'On-site' | 'Hybrid'>('all');
  const [filterJobType, setFilterJobType] = useState<'all' | 'Full-Time' | 'Part-Time' | 'Contract'>('all');
  const [activeDashboardTab, setActiveDashboardTab] = useState<'vacancies' | 'scouted' | 'applications'>(() => {
    if (typeof window !== 'undefined') {
      const saved = (window as any).__ehanapSeekerDashboardTab;
      if (saved === 'vacancies' || saved === 'scouted' || saved === 'applications') return saved;
    }
    return 'vacancies';
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    (window as any).__ehanapSeekerDashboardTab = activeDashboardTab;
    window.dispatchEvent(new CustomEvent('ehanap-seeker-dashboard-tab-changed', { detail: activeDashboardTab }));
  }, [activeDashboardTab]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onSelectTab = (e: Event) => {
      const next = (e as CustomEvent<'vacancies' | 'scouted' | 'applications'>).detail;
      if (next === 'vacancies' || next === 'scouted' || next === 'applications') {
        setActiveDashboardTab(next);
      }
    };
    window.addEventListener('ehanap-seeker-dashboard-tab', onSelectTab);
    return () => window.removeEventListener('ehanap-seeker-dashboard-tab', onSelectTab);
  }, []);
  const [applyingForJob, setApplyingForJob] = useState<DisplayJob | null>(null);

  // Scout Invitations for Current Job Seeker
  const myScoutInvitations = useMemo(() => {
    if (!currentSeekerProfile) return [];
    return (invitations || []).filter(
      inv => inv.jobSeekerId === currentSeekerProfile.id || inv.seekerId === currentSeekerProfile.id
    );
  }, [invitations, currentSeekerProfile]);

  const pendingScoutCount = myScoutInvitations.filter(inv => inv.status === 'pending').length;

  // Upcoming interviews within 24 hours for reminder banner
  const upcomingInterviewsWithin24h = useMemo(() => {
    if (!currentSeekerProfile) return [];
    const todayIso = new Date().toISOString().split('T')[0];
    const tomorrowIso = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    return (interviews || []).filter(inv => {
      const isMine = inv.jobSeekerId === currentSeekerProfile.id || inv.seekerId === currentSeekerProfile.id;
      const isActive = inv.status === 'scheduled' || inv.status === 'rescheduled' || inv.status === 'accepted';
      const dStr = inv.date || (inv as any).scheduledDate;
      return isMine && isActive && (dStr === todayIso || dStr === tomorrowIso);
    });
  }, [interviews, currentSeekerProfile]);

  // Memoized Decision Tree match score evaluator for Seeker Job Feed
  const jobMatchScoreMap = useMemo(() => {
    const map = new Map<
      string,
      {
        score: number;
        label: string;
        skillsScore: number;
        educationScore: number;
        degreeScore: number;
        experienceScore: number;
        certsScore: number;
      }
    >();
    if (!currentSeekerProfile || !jobPosts || jobPosts.length === 0) return map;

    jobPosts
      .filter(targetJob => isJobVisibleToSeekers(targetJob, employers))
      .forEach(targetJob => {
      const matchRes = getOrCalculateMatch(currentSeekerProfile, targetJob, { cachedMatches: candidateMatches });
      const cat = getMatchScoreCategory(matchRes.overallMatch);
      map.set(targetJob.id, {
        score: cat.score,
        label: cat.label,
        skillsScore: Math.round(matchRes.skillsMatchScore ?? 0),
        educationScore: Math.round(matchRes.educationMatchScore ?? 0),
        degreeScore: Math.round(matchRes.degreeAlignmentScore ?? 0),
        experienceScore: Math.round(matchRes.experienceMatchScore ?? 0),
        certsScore: Math.round(matchRes.certificationsMatchScore ?? 0),
      });
    });
    return map;
  }, [currentSeekerProfile, jobPosts, employers, candidateMatches]);

  const getJobMatchScore = (jobId: string) => {
    return (
      jobMatchScoreMap.get(jobId) || {
        score: 75,
        label: 'Qualified',
        skillsScore: 75,
        educationScore: 80,
        degreeScore: 75,
        experienceScore: 70,
        certsScore: 70,
      }
    );
  };

  const myApplicationsMap = useMemo(() => {
    const map = new Map<string, any>();
    if (!currentSeekerProfile || !applications) return map;
    applications
      .filter(a => a.jobSeekerId === currentSeekerProfile.id)
      .forEach(app => {
        map.set(app.jobId, app);
      });
    return map;
  }, [applications, currentSeekerProfile]);

  const formatStageLabel = (status: string) => {
    if (['applied', 'submitted'].includes(status)) return 'Pending';
    if (['ats_screened', 'under_review', 'reviewed', 'qualified'].includes(status)) return 'Under Review';
    if (['shortlisted', 'for_final_review'].includes(status)) return 'Shortlisted';
    if (['for_interview', 'interview_scheduled', 'interview_completed'].includes(status)) return 'Interview Scheduled';
    if (status === 'hired') return 'Hired';
    if (['rejected', 'not_selected'].includes(status)) return 'Rejected';
    if (status === 'withdrawn') return 'Withdrawn';
    return status.replace(/_/g, ' ');
  };

  const getStageIndex = (status: string) => {
    if (['rejected', 'not_selected', 'withdrawn'].includes(status)) return -1;
    if (['applied', 'submitted'].includes(status)) return 0;
    if (['ats_screened', 'under_review', 'reviewed', 'qualified'].includes(status)) return 1;
    if (['shortlisted', 'for_final_review', 'for_interview', 'interview_scheduled', 'interview_completed'].includes(status)) return 2;
    if (status === 'hired') return 3;
    return 0;
  };

  // Transform real registered employer jobs from AppContext into DisplayJob
  const registeredDisplayJobs: DisplayJob[] = useMemo(() => {
    if (!jobPosts || jobPosts.length === 0) {
      return [];
    }

    const colorPalettes = [
      'bg-[#43464b] text-white',
      'bg-[#525252] text-white',
      'bg-[#3f3f46] text-white',
      'bg-[#27272a] text-white',
      'bg-[#404040] text-white'
    ];

    return jobPosts
      .filter(j => isJobVisibleToSeekers(j, employers))
      .map((job, idx) => {
        const emp = employers?.find(e => e.id === job.employerId);
        const appCount = (applications || []).filter(a => a.jobId === job.id).length;
        const compName = job.companyName || emp?.companyName || 'Registered Employer';
        const initial = compName.charAt(0).toUpperCase();

        const isRemote = job.workLocation?.toLowerCase().includes('remote');
        const isHybrid = job.workLocation?.toLowerCase().includes('hybrid');
        const workSetup: 'Remote' | 'On-site' | 'Hybrid' | 'Fieldwork' =
          job.workSetup || (isRemote ? 'Remote' : isHybrid ? 'Hybrid' : 'On-site');

        const eduTag =
          job.acceptedEducationLevels && job.acceptedEducationLevels.length > 0
            ? job.acceptedEducationLevels.length > 1
              ? `${job.acceptedEducationLevels[0]} +${job.acceptedEducationLevels.length - 1}`
              : job.acceptedEducationLevels[0]
            : job.preferredCourses && job.preferredCourses.length > 0
            ? job.preferredCourses[0]
            : job.preferredDegree?.split('/')[0]?.trim() || job.minEducationalAttainment || 'Open to All';

        const tags: string[] = [
          job.employmentType || 'Full-Time',
          workSetup,
          ...(job.workSchedule ? [job.workSchedule] : []),
          eduTag
        ];

        const scheduleLabel = job.paySchedule || job.payFrequency || '';
        const rawSalary = (job.salaryRange || 'Negotiable').trim();
        const hasPeriodUnit =
          /\/\s*(mo(nth)?|day|d|hr|hour|wk|week|yr|year|project)\b|\b(per\s+(month|day|hour|week)|monthly|daily|hourly)\b/i.test(
            rawSalary
          );
        let sal = rawSalary
          .replace(/\s*\([^)]*\)/g, '')
          .replace(/\s*•\s*.+$/, '')
          .replace(/\s*;.*$/, '')
          .trim();

        const numMatches = sal.match(/₱?(\d{1,3}),?(\d{3})/g);
        if (numMatches && numMatches.length >= 2) {
          const first = parseInt(numMatches[0].replace(/[^0-9]/g, ''), 10);
          const second = parseInt(numMatches[1].replace(/[^0-9]/g, ''), 10);
          if (!isNaN(first) && !isNaN(second) && first >= 1000 && second >= 1000) {
            sal = `₱${Math.round(first / 1000)}k – ₱${Math.round(second / 1000)}k`;
          }
        }
        const salHasUnit =
          /\/\s*(mo(nth)?|day|d|hr|hour|wk|week|yr|year|project)\b|\b(monthly|daily|hourly)\b/i.test(sal);
        const payPeriod =
          salHasUnit || hasPeriodUnit
            ? ''
            : scheduleLabel
            ? `• ${scheduleLabel}`
            : /^negotiable$/i.test(sal)
            ? ''
            : '/month';

        let expLevel: string = job.careerLevel || 'Entry Level';
        if (!job.careerLevel) {
          if (job.minExperienceYears >= 5) expLevel = 'Senior Level';
          else if (job.minExperienceYears >= 3) expLevel = 'Mid-Senior Level';
          else if (job.minExperienceYears >= 1) expLevel = 'Mid Level';
        }

        return {
          id: job.id,
          employerId: job.employerId,
          title: job.title,
          companyName: compName,
          logoLetter: `${initial}.`,
          logoBg: colorPalettes[idx % colorPalettes.length],
          logoUrl: job.companyLogo || emp?.logoUrl,
          location: job.workLocation || 'Roxas, Oriental Mindoro',
          tags,
          applicantCount: appCount,
          salary: sal,
          period:
            (job.salaryNegotiable ?? job.isSalaryNegotiable) && !job.minSalary && !job.maxSalary && !scheduleLabel
              ? ''
              : payPeriod,
          category: job.category,
          subCategory: job.subCategory,
          description: job.description,
          type: job.employmentType || 'Full-Time',
          workSetup,
          workSchedule: job.workSchedule,
          isUrgent: job.isUrgent,
          openToFreshGraduates: job.openToFreshGraduates,
          experienceLevel: expLevel
        };
      });
  }, [jobPosts, employers, applications]);

  // Suggested Jobs: prioritized vacancies matching seeker preferences / qualifications
  const suggestedJobs = useMemo(() => {
    if (currentSeekerProfile && jobPosts && jobPosts.length > 0) {
      return [...registeredDisplayJobs].sort((a, b) => {
        const scoreA = jobMatchScoreMap.get(a.id)?.score ?? 88;
        const scoreB = jobMatchScoreMap.get(b.id)?.score ?? 88;
        return scoreB - scoreA;
      });
    }

    return registeredDisplayJobs;
  }, [registeredDisplayJobs, currentSeekerProfile, jobPosts, jobMatchScoreMap]);

  const toggleBookmark = (jobId: string, jobTitle: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const wasBookmarked = isJobBookmarked(jobId);
    toggleBookmarkJob(jobId);
    showToast({
      title: wasBookmarked ? 'Removed from Bookmarks' : 'Saved to Bookmarks',
      message: wasBookmarked ? `"${jobTitle}" was removed from your saved list.` : `"${jobTitle}" has been saved to your bookmarks.`,
      type: wasBookmarked ? 'info' : 'success'
    });
  };

  // Open Application Confirmation Modal (Attaches Resume & Submits Application)
  const handleQuickApply = (job: DisplayJob, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (!currentSeekerProfile) {
      showToast({
        title: 'Authentication Required',
        message: 'Please log in to submit your job application.',
        type: 'alert'
      });
      return;
    }
    setApplyingForJob(job);
  };

  // Sync initialJobId with viewingJob
  useEffect(() => {
    if (initialJobId && registeredDisplayJobs.length > 0) {
      const match = registeredDisplayJobs.find(j => j.id === initialJobId);
      if (match) setViewingJob(match);
    }
  }, [initialJobId, registeredDisplayJobs]);

  // Filtered lists — keep Recommended For You strictly to genuine aligned matches (>= 55%)
  const filteredSuggested = suggestedJobs.filter(job => {
    const score = getJobMatchScore(job.id).score;
    if (score < 55) return false;
    const matchesSearch = !searchQuery || 
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      job.companyName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSetup = filterWorkSetup === 'all' || job.workSetup === filterWorkSetup;
    const matchesType = filterJobType === 'all' || job.type === filterJobType;
    return matchesSearch && matchesSetup && matchesType;
  });

  const hasSavedResume = Boolean(
    currentSeekerProfile?.resumeUrl ||
      (currentSeekerProfile as any)?.resumeFileName ||
      ((currentSeekerProfile as any)?.resumes && (currentSeekerProfile as any).resumes.length > 0)
  );

  // Cap Dashboard preview to top 3 matched vacancies
  const topRecommendedPreview = filteredSuggested.slice(0, 3);

  const filteredRecent = registeredDisplayJobs.filter(job => {
    let matchesCategory = selectedCategory === 'All';
    if (!matchesCategory) {
      if (selectedCategory === 'IT & Software' && job.category.includes('Information Technology')) matchesCategory = true;
      else if (selectedCategory === 'Agriculture & Farming' && job.category.includes('Agriculture')) matchesCategory = true;
      else if (selectedCategory === 'Accounting & Finance' && job.category.includes('Accounting')) matchesCategory = true;
      else if (selectedCategory === 'Logistics & Engineering' && job.category.includes('Engineering')) matchesCategory = true;
      else if (selectedCategory === 'Healthcare & Medical' && job.category.includes('Healthcare')) matchesCategory = true;
      else if (selectedCategory === 'Customer Service & Retail' && job.category.includes('Customer Service')) matchesCategory = true;
      else if (job.category.toLowerCase().includes(selectedCategory.toLowerCase())) matchesCategory = true;
    }

    const matchesSearch = !searchQuery || 
      job.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
      job.companyName.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesSetup = filterWorkSetup === 'all' || job.workSetup === filterWorkSetup;
    const matchesType = filterJobType === 'all' || job.type === filterJobType;
    return matchesCategory && matchesSearch && matchesSetup && matchesType;
  });

  const userNotifs = getFilteredUserNotifications(
    notifications,
    currentUser,
    currentSeekerProfile,
    applications,
    interviews,
    referralSlips
  );
  const unreadNotifCount = userNotifs.filter(n => !n.read).length;

  // If the application submission confirmation modal is open (for Recommended Jobs or accepting a Scout Invitation)
  if (applyingForJob) {
    return (
      <ApplyForJobWindow
        job={{
          id: applyingForJob.id,
          title: applyingForJob.title,
          companyName: applyingForJob.companyName,
          location: applyingForJob.location,
          salary: `${applyingForJob.salary} ${applyingForJob.period}`.trim(),
          type: applyingForJob.type,
        }}
        onClose={() => setApplyingForJob(null)}
        onSuccess={() => {
          setApplyingForJob(null);
          setActiveDashboardTab('applications');
        }}
      />
    );
  }

  // If a job offer is selected to view, show it as a tabbed view instead of a floating div
  if (viewingJob) {
    return (
      <JobOfferView
        job={viewingJob}
        onBack={() => setViewingJob(null)}
        onNavigate={onNavigate}
        isBookmarked={isJobBookmarked(viewingJob.id)}
        onToggleBookmark={toggleBookmark}
        onSelectOtherJob={(ojId) => {
          const nextJob = registeredDisplayJobs.find(j => j.id === ojId);
          if (nextJob) setViewingJob(nextJob);
        }}
      />
    );
  }

  return (
    <div className="w-full text-[var(--color-ink)] font-body pb-8 select-none">
      
      {/* Full Balanced Desktop Container (aligned with SeekerLayout max-w-7xl) */}
      <div className="w-full space-y-7">

        {/* TOP CONTOURED HEADER BANNER */}
        <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-gradient-to-br from-[#0B5FFF] via-[#0066FF] to-[#1D4ED8] text-[#FFFFFF] p-5 sm:p-7 lg:p-8 border border-[#2563EB]/30 shadow-md">
          
          {/* Subtle Organic Topographical Contour Curves */}
          <svg 
            className="absolute inset-0 w-full h-full pointer-events-none opacity-20" 
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 500 240"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M-20,40 Q150,-10 280,60 T520,30" fill="none" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M-20,80 Q140,20 290,100 T520,60" fill="none" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M-20,120 Q160,50 310,140 T520,90" fill="none" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M-20,160 Q180,80 330,180 T520,130" fill="none" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M-20,200 Q200,120 350,220 T520,170" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          </svg>

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_auto] gap-6 items-center">
            <div className="space-y-4 min-w-0">
              {/* Top Row: Frosted Location Pill & Greeting */}
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5 min-w-0">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur-xs text-xs font-semibold text-[#FFFFFF]">
                    <MapPin className="w-3.5 h-3.5 text-[#34D399] shrink-0" aria-hidden="true" />
                    <span>{currentLocation}</span>
                  </div>
                  <h1 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-[#FFFFFF] leading-tight">
                    {currentSeekerProfile?.firstName
                      ? `Welcome back, ${currentSeekerProfile.firstName}`
                      : 'Find your next role in Roxas'}
                  </h1>
                  <p className="text-xs sm:text-sm text-[#DBEAFE] max-w-2xl">
                    Roles matched to your verified profile across all 20 barangays of Roxas, Oriental Mindoro.
                  </p>
                </div>

                {/* Notification Bell Button (mobile-only fallback; desktop uses SeekerLayout top bar) */}
                <button
                  onClick={() => setIsNotifDrawerOpen(true)}
                  className="md:hidden relative p-2.5 bg-white/15 hover:bg-white/25 active:opacity-85 text-[#FFFFFF] rounded-xl border border-white/25 backdrop-blur-xs transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#34D399] disabled:opacity-50 shrink-0"
                  title="Notifications"
                  aria-label="View notifications"
                >
                  <Bell className="w-5 h-5 text-[#FFFFFF]" aria-hidden="true" />
                  {unreadNotifCount > 0 && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#34D399] ring-2 ring-[#0B5FFF]" />
                  )}
                </button>
              </div>

            {/* Bottom Row: Search Bar & Filter Button */}
            <div className="flex items-center gap-2.5 pt-1">
              {/* Search Input Card */}
              <div className="flex-1 bg-[#FFFFFF] rounded-xl px-3.5 py-2.5 flex items-center gap-2.5 border border-white/25 text-[#0F172A] shadow-xs">
                <Search className="w-4.5 h-4.5 text-[#475569] shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  placeholder="Search jobs or skills"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-base sm:text-sm font-medium text-[#0F172A] placeholder:text-[#64748B] focus:outline-none bg-transparent"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="p-1 text-[#64748B] hover:text-[#0F172A] rounded-lg cursor-pointer"
                    aria-label="Clear search"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              {/* Filter Button */}
              <button
                onClick={() => setIsFilterModalOpen(true)}
                className="p-3 bg-[#FFFFFF] hover:bg-[#F8FAFC] active:opacity-85 text-[#0F172A] rounded-xl border border-white/25 shadow-xs transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#34D399] disabled:opacity-50"
                title="Filter preferences"
                aria-label="Filter preferences"
              >
                <SlidersHorizontal className="w-5 h-5 text-[#0F172A]" aria-hidden="true" />
              </button>
            </div>
            </div>

            {/* Desktop Live Activity Snapshot (lg+ only; mobile keeps these in drawer) */}
            <div className="hidden lg:grid grid-cols-3 gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onNavigate('jobs')}
                className="min-w-[104px] px-4 py-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-xs text-left transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-medium text-[#DBEAFE]">Recommended</p>
                <p className="text-2xl font-bold text-[#FFFFFF] tabular-nums mt-0.5">
                  {filteredSuggested.length}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setActiveDashboardTab('scouted')}
                className="min-w-[104px] px-4 py-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-xs text-left transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-medium text-[#DBEAFE]">Scouted</p>
                <p className="text-2xl font-bold text-[#FFFFFF] tabular-nums mt-0.5">
                  {myScoutInvitations.length}
                </p>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('seeker-applications')}
                className="min-w-[104px] px-4 py-3 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 backdrop-blur-xs text-left transition-colors cursor-pointer"
              >
                <p className="text-[11px] font-medium text-[#DBEAFE]">Applied</p>
                <p className="text-2xl font-bold text-[#FFFFFF] tabular-nums mt-0.5">
                  {myApplicationsMap.size}
                </p>
              </button>
            </div>

          </div>
        </div>

        {/* UPCOMING INTERVIEW REMINDER BANNER (Within 24 Hours) */}
        {upcomingInterviewsWithin24h.length > 0 && (
          <div className="p-4 bg-indigo-50 border border-indigo-200 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-indigo-950 shadow-2xs">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-indigo-600 text-white rounded-xl shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="font-black text-indigo-950 text-sm">
                  Upcoming Interview Reminder ({upcomingInterviewsWithin24h.length} Within 24 Hours)
                </p>
                <p className="text-indigo-800 mt-0.5 font-medium">
                  Next: <strong className="uppercase">{upcomingInterviewsWithin24h[0].companyName}</strong> for{' '}
                  <strong>{upcomingInterviewsWithin24h[0].jobTitle}</strong> on{' '}
                  <strong>{upcomingInterviewsWithin24h[0].date || (upcomingInterviewsWithin24h[0] as any).scheduledDate}</strong> at{' '}
                  <strong>{upcomingInterviewsWithin24h[0].time || (upcomingInterviewsWithin24h[0] as any).scheduledTime}</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('seeker-interviews')}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shrink-0 transition-colors shadow-xs cursor-pointer"
            >
              Open Calendar Tab
            </button>
          </div>
        )}

        {activeDashboardTab === 'scouted' ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[var(--color-ink)] font-display tracking-tight">
                  Scouted / Employer Invitations
                </h2>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Employers who reviewed your AI match profile and invited you to apply. Accept an invitation to attach your resume and officially submit your application.
                </p>
              </div>
            </div>

            {myScoutInvitations.length === 0 ? (
              <div className="bg-[var(--color-paper)] rounded-2xl p-8 text-center border border-[var(--color-rule)] space-y-3">
                <Sparkles className="w-8 h-8 text-amber-500 mx-auto" />
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink)]">No Employer Scout Invitations Yet</p>
                  <p className="text-[11px] text-[var(--color-ink-muted)] mt-1">
                    When an employer scouts your profile from their Recommended Talent list, their invitation will appear here so you can accept and submit your resume.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('vacancies')}
                  className="btn btn--primary text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Browse Recommended Jobs
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {myScoutInvitations.map(inv => {
                  const jobId = inv.jobId || inv.vacancyId || '';
                  const displayJob = registeredDisplayJobs.find(j => j.id === jobId);
                  const rawJob = jobPosts.find(j => j.id === jobId);
                  const alreadyApplied = myApplicationsMap.has(jobId);

                  return (
                    <div
                      key={inv.id}
                      className="bg-[var(--color-paper)] rounded-2xl p-4 sm:p-5 border border-[var(--color-rule)] space-y-3.5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-[10px] font-bold">
                              <Sparkles className="w-3 h-3 text-amber-600" />
                              <span>Scouted by Employer • {Math.round(inv.matchScore || 85)}% Match</span>
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                                inv.status === 'accepted' || alreadyApplied
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : inv.status === 'declined'
                                  ? 'bg-rose-50 text-rose-800 border-rose-200'
                                  : 'bg-indigo-50 text-indigo-800 border-indigo-200'
                              }`}
                            >
                              {alreadyApplied ? 'Accepted & Applied' : inv.status}
                            </span>
                          </div>
                          <h3 className="font-bold text-[var(--color-ink)] text-sm sm:text-base mt-1.5">
                            {inv.jobTitle || rawJob?.title || 'Job Vacancy'}
                          </h3>
                          <p className="text-xs font-semibold text-[var(--color-ink-muted)] uppercase mt-0.5">
                            <button
                              type="button"
                              onClick={() =>
                                onNavigate('public-profile', {
                                  profileType: 'employer',
                                  employerId: inv.employerId || rawJob?.employerId,
                                  companyName: inv.companyName || rawJob?.companyName,
                                })
                              }
                              className="hover:text-[var(--color-ink)] hover:underline cursor-pointer uppercase"
                            >
                              {inv.companyName || rawJob?.companyName}
                            </button>{' '}
                            • {rawJob?.municipality || 'Oriental Mindoro'}
                          </p>
                        </div>

                        {displayJob && (
                          <button
                            type="button"
                            onClick={() => setViewingJob(displayJob)}
                            className="text-xs font-bold text-[var(--color-accent)] hover:underline shrink-0 cursor-pointer"
                          >
                            View Vacancy
                          </button>
                        )}
                      </div>

                      {(inv.note || inv.message) && (
                        <div className="p-3 bg-[var(--color-paper-warm)] rounded-xl border border-[var(--color-rule)] text-xs text-[var(--color-ink)]">
                          <span className="text-[10px] font-bold uppercase text-[var(--color-ink-muted)] block mb-0.5">
                            Message from {inv.companyName}:
                          </span>
                          <p className="italic">&ldquo;{inv.note || inv.message}&rdquo;</p>
                        </div>
                      )}

                      {inv.status === 'pending' && !alreadyApplied && (
                        <div className="pt-2 border-t border-[var(--color-rule)] flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => respondToInvitation(inv.id, 'declined')}
                            className="px-4 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition-colors cursor-pointer"
                          >
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (displayJob) {
                                setApplyingForJob(displayJob);
                              } else if (rawJob) {
                                setApplyingForJob({
                                  id: rawJob.id,
                                  title: rawJob.title,
                                  companyName: rawJob.companyName,
                                  logoLetter: rawJob.companyName.charAt(0).toUpperCase(),
                                  logoBg: 'bg-slate-800 text-white',
                                  location: rawJob.workLocation || rawJob.municipality,
                                  tags: [rawJob.employmentType],
                                  applicantCount: 0,
                                  salary: rawJob.salaryRange || 'Negotiable',
                                  period: '',
                                  category: rawJob.category,
                                  description: rawJob.description,
                                  type: rawJob.employmentType,
                                  workSetup: rawJob.workSetup || 'On-site',
                                  experienceLevel: rawJob.careerLevel || 'Entry Level',
                                });
                              }
                            }}
                            className="btn btn--primary px-4 py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>Accept &amp; Submit Application</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : activeDashboardTab === 'applications' ? (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <div>
                <h2 className="text-lg sm:text-xl font-bold text-[var(--color-ink)] font-display tracking-tight">
                  Application Status Tracking
                </h2>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Real-time stage progression for every vacancy you have applied to
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('seeker-applications')}
                className="text-xs font-semibold text-[var(--color-accent)] hover:underline cursor-pointer"
              >
                Full Applications View →
              </button>
            </div>

            {myApplicationsMap.size === 0 ? (
              <div className="bg-[var(--color-paper)] rounded-2xl p-8 text-center border border-[var(--color-rule)] space-y-3">
                <Briefcase className="w-8 h-8 text-[var(--color-ink-muted)] mx-auto" />
                <div>
                  <p className="text-xs font-bold text-[var(--color-ink)]">No Applications Submitted Yet</p>
                  <p className="text-[11px] text-[var(--color-ink-muted)] mt-1">
                    Switch to the Matched Job Vacancies tab and click "Apply Now" on any vacancy matching your profile.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveDashboardTab('vacancies')}
                  className="btn btn--primary text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                >
                  Browse Matched Job Vacancies
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {Array.from(myApplicationsMap.values()).map((app: any) => {
                  const job = jobPosts.find(j => j.id === app.jobId);
                  const meta = getStatusDisplayMeta(app.currentStatus);
                  const tone = getToneBadgeClasses(meta.tone);
                  const refId = getApplicationRefId(app);

                  return (
                    <div
                      key={app.id}
                      onClick={() => onNavigate('seeker-applications', { applicationId: app.id })}
                      className="bg-[#FFFFFF] rounded-[20px] p-5 border border-[#EAEAEA] hover:border-[#111111] transition-colors cursor-pointer space-y-3.5 font-['Inter',sans-serif]"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                            {refId} · Applied {formatTrackerDate(app.appliedDate)}
                          </span>
                          <h3 className="font-semibold text-[#111111] text-sm sm:text-base mt-0.5 truncate">
                            {job?.title || app.jobTitle || 'Job Vacancy'}
                          </h3>
                          <p className="text-xs text-[#6B7280] mt-0.5 truncate">
                            {job?.companyName || 'Employer'} · {job?.municipality || 'Roxas'}
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border shrink-0 ${tone.pill}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${tone.dot}`} />
                          <span>{meta.label}</span>
                        </span>
                      </div>

                      <JobCardAppliedStatusBar
                        application={app}
                        onTrackApplication={(applicationId) =>
                          onNavigate('seeker-applications', { applicationId })
                        }
                        compact
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <>
        {/* SECTION 1: SUGGESTED JOBS */}
        <div className="space-y-3">
          
          {/* Header Row */}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg sm:text-xl font-bold text-[var(--color-ink)] font-display tracking-tight">
                Recommended For You
              </h2>
              {currentSeekerProfile && (
                <span className="text-[10px] font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full inline-flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                  <span>Aligned with your Profile</span>
                </span>
              )}
            </div>
            <button
              onClick={() => onNavigate('jobs', { tab: 'recommended' })}
              className="text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:underline transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#0B5FFF]"
            >
              See all{filteredSuggested.length > 0 ? ` (${filteredSuggested.length})` : ''} →
            </button>
          </div>

          {/* Subtle Resume Boost Strip (shown only when seeker has no saved/uploaded resume yet) */}
          {currentSeekerProfile && !hasSavedResume && (
            <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200 dark:border-blue-400/25 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                Showing initial matches based on your profile and course. Upload or build your resume to sharpen your recommendations.
              </p>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onNavigate('seeker-profile', { tab: 'resume' })}
                  className="min-h-[44px] px-4 rounded-xl border border-blue-200 dark:border-blue-400/30 bg-white dark:bg-slate-900 text-xs font-bold text-[#0B5FFF] dark:text-blue-300 hover:bg-blue-50 cursor-pointer"
                >
                  Upload Resume
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('seeker-resume-builder')}
                  className="min-h-[44px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] text-white text-xs font-bold cursor-pointer"
                >
                  Build Resume
                </button>
              </div>
            </div>
          )}

          {/* Top 3 Preview Grid (Zero Clipping) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 items-stretch">
            {topRecommendedPreview.length === 0 ? (
              <div className="col-span-full w-full bg-white dark:bg-[var(--color-paper-2)] rounded-2xl p-8 text-center border border-slate-200/80 dark:border-[var(--color-rule)] shadow-xs">
                <Briefcase className="w-8 h-8 text-[var(--color-ink-muted)] mx-auto mb-2" aria-hidden="true" />
                <p className="text-xs font-bold text-[var(--color-ink)]">No Job Offers Available Yet</p>
                <p className="text-[11px] text-[var(--color-ink-muted)] mt-1">There are no job vacancies posted yet in Roxas. Newly registered employers will publish openings here.</p>
              </div>
            ) : (
              topRecommendedPreview.map((job) => {
                const isBookmarked = isJobBookmarked(job.id);
                const match = getJobMatchScore(job.id);
                const existingSuggestedApp = myApplicationsMap.get(job.id);
                return (
                  <div
                    key={job.id}
                    onClick={() => setViewingJob(job)}
                    className="overflow-hidden min-w-0 w-full h-full bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-white/10 hover:border-blue-300 dark:hover:border-blue-500/50 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between space-y-3.5 relative group focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                  >
                    <div>
                      {/* Decision Tree Match Score Badge & Tag */}
                      <div className="flex items-center justify-between gap-2 mb-3">
                        <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-600 motion-safe:animate-pulse" aria-hidden="true" />
                          <span className="tabular-nums font-bold">{match.score}% Match</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {existingSuggestedApp && (
                            <span className="text-[10px] font-semibold text-[#111111] bg-[#F7F7F8] px-2.5 py-0.5 rounded-full border border-[#EAEAEA]">
                              Already Applied
                            </span>
                          )}
                          {job.isUrgent && !existingSuggestedApp && (
                            <span className="text-[10px] font-bold text-orange-800 bg-orange-100 px-2 py-0.5 rounded-md border border-orange-200">
                              ⚡ Urgent
                            </span>
                          )}
                          {!existingSuggestedApp && (
                            <span className="text-[10px] font-medium text-[var(--color-ink)] bg-[var(--color-paper-warm)] px-2 py-0.5 rounded-md border border-[var(--color-rule)]">
                              {match.label}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Top Row: Logo, Title & Bookmark */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {/* Clickable Company Logo -> opens Employer Public Profile */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onNavigate('public-profile', {
                                profileType: 'employer',
                                employerId: job.employerId,
                                companyName: job.companyName,
                              });
                            }}
                            title={`View ${job.companyName}'s profile`}
                            className="relative w-12 h-12 rounded-xl bg-[var(--color-paper-warm)] border border-[var(--color-rule)] hover:border-[#111111] flex items-center justify-center shadow-xs shrink-0 overflow-hidden cursor-pointer transition-colors"
                          >
                            {job.logoUrl ? (
                              <img
                                src={job.logoUrl}
                                alt={job.companyName}
                                className="w-full h-full object-cover"
                                loading="lazy"
                                decoding="async"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                                }}
                              />
                            ) : null}
                          </button>
                          <div>
                            <h3 className="font-bold text-[var(--color-ink)] text-sm sm:text-base leading-tight group-hover:text-[#1D4ED8] dark:group-hover:text-blue-300 transition-colors line-clamp-1">
                              {job.title}
                            </h3>
                            <div className="flex items-center gap-1.5 flex-wrap mt-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onNavigate('public-profile', {
                                    profileType: 'employer',
                                    employerId: job.employerId,
                                    companyName: job.companyName,
                                  });
                                }}
                                className="text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline font-medium cursor-pointer text-left"
                              >
                                {job.companyName}
                              </button>
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--color-paper-warm)] border border-[var(--color-rule)] text-[var(--color-ink)] text-[10px] font-medium">
                                <CheckCircle2 className="w-3 h-3 text-[var(--color-accent)] stroke-[2.5]" aria-hidden="true" />
                                <span>PESO-Verified</span>
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Bookmark Ribbon */}
                        <button
                          type="button"
                          onClick={(e) => toggleBookmark(job.id, job.title, e)}
                          className="p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] rounded"
                          title={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                          aria-label="Bookmark job"
                        >
                          <Bookmark 
                            className={`w-5 h-5 transition-colors ${
                              isBookmarked 
                                ? 'fill-[var(--color-ink)] text-[var(--color-ink)]' 
                                : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                            }`} 
                            aria-hidden="true"
                          />
                        </button>
                      </div>

                      {/* Location Row */}
                      <div className="flex items-center gap-1.5 text-xs text-[var(--color-ink-muted)] mt-3 font-medium">
                        <MapPin className="w-3.5 h-3.5 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
                        <span className="truncate">{job.location}</span>
                      </div>

                      {/* Tags Row */}
                      <div className="flex flex-wrap items-center gap-1.5 mt-3">
                        {job.tags.map((tag) => (
                          <span
                            key={tag}
                            className="bg-[var(--color-paper-warm)] text-[var(--color-ink)] text-[11px] font-medium px-2.5 py-1 rounded-lg border border-[var(--color-rule)]"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Pinned Bottom Footer: Clean Single-Line Truncated Salary & Royal Blue CTA */}
                    <div className="mt-auto pt-3.5 border-t border-slate-100 dark:border-white/10 flex items-end justify-between gap-3 min-w-0">
                      <div className="min-w-0 flex-1 overflow-hidden">
                        <p className="truncate text-sm font-bold text-slate-900 dark:text-white font-mono tabular-nums">
                          {job.salary}{job.period ? ` ${job.period}` : ''}
                        </p>
                        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                          {job.experienceLevel}
                        </p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold bg-blue-50 text-[#1D4ED8] group-hover:bg-[#0B5FFF] group-hover:text-[#FFFFFF] transition-colors dark:bg-blue-500/15 dark:text-blue-200 dark:group-hover:bg-[#2563EB] dark:group-hover:text-[#FFFFFF]">
                        Details →
                      </span>
                    </div>

                    {existingSuggestedApp && (
                      <JobCardAppliedStatusBar
                        application={existingSuggestedApp}
                        onTrackApplication={(applicationId) =>
                          onNavigate('seeker-applications', { applicationId })
                        }
                        compact
                      />
                    )}

                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* SECTION 2: RECENT JOBS */}
        <div className="space-y-3.5">
          
          {/* Header Row */}
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg sm:text-xl font-bold text-[var(--color-ink)] font-display tracking-tight">
              Recent Jobs
            </h2>
            <button
              onClick={() => onNavigate('jobs')}
              className="text-xs font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
            >
              See all
            </button>
          </div>

          {/* Category Filter Pills (Wraps cleanly on desktop, horizontal scroll on mobile) */}
          <div className="flex items-center gap-2 overflow-x-auto lg:flex-wrap pb-1 scrollbar-none">
            {CATEGORY_TABS.map((cat) => {
              const isActive = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B5FFF] ${
                    isActive
                      ? 'bg-[#0B5FFF] text-[#FFFFFF] border-[#0B5FFF] dark:bg-[#2563EB] dark:border-[#2563EB] shadow-xs'
                      : 'bg-white dark:bg-[var(--color-paper-2)] border-slate-200 dark:border-[var(--color-rule)] text-slate-600 dark:text-[var(--color-ink-muted)] hover:text-slate-900 dark:hover:text-[var(--color-ink)] hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {/* Recent Jobs Vertical List */}
          <div className="space-y-3">
            {filteredRecent.length === 0 ? (
              <div className="bg-[var(--color-paper)] rounded-2xl p-8 text-center border border-[var(--color-rule)]">
                <Briefcase className="w-8 h-8 text-[var(--color-ink-muted)] mx-auto mb-2" aria-hidden="true" />
                <p className="text-xs font-bold text-[var(--color-ink)]">No Recent Job Vacancies</p>
                <p className="text-[11px] text-[var(--color-ink-muted)] mt-1">No employers have posted job openings yet. Check back once local businesses in Roxas register.</p>
              </div>
            ) : (
              filteredRecent.map((job) => {
                const isBookmarked = isJobBookmarked(job.id);
                const match = getJobMatchScore(job.id);
                const existingApp = myApplicationsMap.get(job.id);
                const stageLabel = existingApp ? formatStageLabel(existingApp.currentStatus) : null;
                const stageIdx = existingApp ? getStageIndex(existingApp.currentStatus) : -1;
                const isRejected = existingApp && ['rejected', 'not_selected'].includes(existingApp.currentStatus);
                const isHired = existingApp && existingApp.currentStatus === 'hired';
                return (
                  <div
                    key={job.id}
                    onClick={() => setViewingJob(job)}
                    className="bg-[var(--color-paper)] rounded-2xl p-4 sm:p-5 border border-[var(--color-rule)] hover:border-[var(--color-accent)] transition-colors cursor-pointer relative group space-y-3 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                  >
                    {/* Decision Tree Match Badge Header */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                        <Sparkles className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span className="tabular-nums font-bold">{match.score}% Match</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {existingApp && (
                          <span className="text-[10px] font-semibold px-2.5 py-0.5 rounded-full border border-[#EAEAEA] bg-[#F7F7F8] text-[#111111]">
                            Already Applied
                          </span>
                        )}
                        <span className="text-[10px] font-medium text-[var(--color-ink)] bg-[var(--color-paper-warm)] px-2 py-0.5 rounded-md border border-[var(--color-rule)]">
                          {match.label}
                        </span>
                      </div>
                    </div>

                    {/* Top Row: Logo, Title & Bookmark */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3">
                        {/* Clickable Company Logo -> opens Employer Public Profile */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigate('public-profile', {
                              profileType: 'employer',
                              employerId: job.employerId,
                              companyName: job.companyName,
                            });
                          }}
                          title={`View ${job.companyName}'s profile`}
                          className="relative w-12 h-12 rounded-xl bg-[var(--color-paper-warm)] border border-[var(--color-rule)] hover:border-[#111111] flex items-center justify-center shadow-xs shrink-0 overflow-hidden cursor-pointer transition-colors"
                        >
                          {job.logoUrl ? (
                            <img src={job.logoUrl} alt={job.companyName} className="w-full h-full object-cover" loading="lazy" decoding="async"/>
                          ) : null}
                        </button>
                        <div>
                          <h3 className="font-bold text-[var(--color-ink)] text-sm sm:text-base leading-tight group-hover:text-[var(--color-accent)] transition-colors line-clamp-1">
                            {job.title}
                          </h3>
                          <div className="flex items-center gap-1.5 flex-wrap mt-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onNavigate('public-profile', {
                                  profileType: 'employer',
                                  employerId: job.employerId,
                                  companyName: job.companyName,
                                });
                              }}
                              className="text-xs text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:underline font-medium cursor-pointer text-left"
                            >
                              {job.companyName}
                            </button>
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[var(--color-paper-warm)] border border-[var(--color-rule)] text-[var(--color-ink)] text-[10px] font-medium">
                              <CheckCircle2 className="w-3 h-3 text-[var(--color-accent)] stroke-[2.5]" aria-hidden="true" />
                              <span>PESO-Verified</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Bookmark Ribbon */}
                      <button
                        type="button"
                        onClick={(e) => toggleBookmark(job.id, job.title, e)}
                        className="p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] transition-colors cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] rounded"
                        title={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
                        aria-label="Bookmark job"
                      >
                        <Bookmark 
                          className={`w-5 h-5 transition-colors ${
                            isBookmarked 
                              ? 'fill-[var(--color-ink)] text-[var(--color-ink)]' 
                              : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                          }`} 
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {/* Category Match Breakdown Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        Skills: {match.skillsScore}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        Education: {match.educationScore}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        Experience: {match.experienceScore}%
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                        Eligibility: {match.certsScore}%
                      </span>
                      {job.isUrgent && (
                        <span className="px-2 py-0.5 rounded bg-orange-100 text-orange-800 font-bold border border-orange-200">
                          ⚡ Urgent Hiring
                        </span>
                      )}
                      {job.openToFreshGraduates && (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 font-semibold border border-emerald-200">
                          Fresh Grad Friendly
                        </span>
                      )}
                    </div>

                    {/* Bottom Row: Experience Level, Salary & Direct Apply / Already Applied Lock */}
                    <div className="pt-2.5 flex items-center justify-between gap-2 border-t border-[var(--color-rule)]">
                      <div>
                        <span className="font-bold text-[var(--color-ink)] text-xs sm:text-sm font-mono tabular-nums">
                          {job.salary}
                        </span>
                        <span className="text-[10px] text-[var(--color-ink-muted)] ml-1">
                          {job.period}
                        </span>
                      </div>

                      {existingApp ? (
                        <span className="px-3.5 py-1.5 rounded-full bg-[#F7F7F8] text-[#111111] border border-[#EAEAEA] text-xs font-semibold inline-flex items-center gap-1.5">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#111111]" />
                          <span>Already Applied</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => handleQuickApply(job, e)}
                          className="btn btn--primary px-4 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>Apply Now</span>
                        </button>
                      )}
                    </div>

                    {/* Minimalist Live Status Bar at bottom of job card */}
                    {existingApp && (
                      <JobCardAppliedStatusBar
                        application={existingApp}
                        onTrackApplication={(applicationId) =>
                          onNavigate('seeker-applications', { applicationId })
                        }
                      />
                    )}

                  </div>
                );
              })
            )}
          </div>
        </div>
          </>
        )}

      </div>

      {/* FILTER DRAWER / MODAL */}
      {isFilterModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 motion-safe:animate-in motion-safe:fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFilterModalOpen(false);
          }}
        >
          <div className="bg-[var(--color-paper)] rounded-2xl p-6 max-w-sm w-full space-y-5 shadow-xl border border-[var(--color-rule)]">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-[var(--color-ink)]" aria-hidden="true" />
                <h3 className="font-bold text-[var(--color-ink)] text-base font-display">Filter Vacancies</h3>
              </div>
              <button
                onClick={() => setIsFilterModalOpen(false)}
                className="p-1.5 text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] rounded-xl transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                aria-label="Close filters"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Work Setup Filter */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--color-ink)] block">
                Work Setup
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['all', 'Remote', 'On-site', 'Hybrid'] as const).map((setup) => (
                  <button
                    key={setup}
                    onClick={() => setFilterWorkSetup(setup)}
                    className={`py-2 text-xs font-semibold rounded-xl border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] ${
                      filterWorkSetup === setup
                        ? 'bg-[var(--color-ink)] text-[var(--color-paper)] border-[var(--color-ink)]'
                        : 'bg-[var(--color-paper-warm)] text-[var(--color-ink)] border-[var(--color-rule)] hover:border-[var(--color-ink-muted)]'
                    }`}
                  >
                    {setup === 'all' ? 'All' : setup}
                  </button>
                ))}
              </div>
            </div>

            {/* Job Type Filter */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-[var(--color-ink)] block">
                Employment Type
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['all', 'Full-Time', 'Part-Time', 'Contract'] as const).map((type) => (
                  <button
                    key={type}
                    onClick={() => setFilterJobType(type)}
                    className={`py-2 text-[11px] font-semibold rounded-xl border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] ${
                      filterJobType === type
                        ? 'bg-[var(--color-ink)] text-[var(--color-paper)] border-[var(--color-ink)]'
                        : 'bg-[var(--color-paper-warm)] text-[var(--color-ink)] border-[var(--color-rule)] hover:border-[var(--color-ink-muted)]'
                    }`}
                  >
                    {type === 'all' ? 'All' : type}
                  </button>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex items-center gap-2">
              <button
                onClick={() => {
                  setFilterWorkSetup('all');
                  setFilterJobType('all');
                  setIsFilterModalOpen(false);
                }}
                className="btn btn--quiet flex-1 py-2.5 text-xs font-medium rounded-xl border border-[var(--color-rule)] cursor-pointer active:opacity-85 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              >
                Reset All
              </button>
              <button
                onClick={() => setIsFilterModalOpen(false)}
                className="btn btn--primary flex-1 py-2.5 text-xs font-bold rounded-xl cursor-pointer active:opacity-85 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* NOTIFICATION DRAWER / MODAL */}
      <NotificationDrawer
        isOpen={isNotifDrawerOpen}
        onClose={() => setIsNotifDrawerOpen(false)}
        onNavigate={onNavigate}
      />

      {/* ADVANCED JOB FILTER MODAL */}
      <JobFilterModal
        isOpen={isFilterModalOpen}
        onClose={() => setIsFilterModalOpen(false)}
        filters={filterState}
        onApplyFilters={(newFilters) => {
          setFilterState(newFilters);
          if (newFilters.workModel !== 'All') {
            setFilterWorkSetup(newFilters.workModel as any);
          }
        }}
        onResetFilters={() => {
          setFilterWorkSetup('all');
          setFilterJobType('all');
        }}
      />

    </div>
  );
};
