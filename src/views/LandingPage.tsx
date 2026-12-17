import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  ShieldCheck,
  FileText,
  GitBranch,
  CheckCircle2,
  Building2,
  Users,
  ChevronDown,
  ArrowRight,
  Briefcase,
  Sparkles,
  Smartphone,
  Award,
  ClipboardCheck,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { ROXAS_BARANGAYS } from '../constants/municipal';
import { EmployerProfile, JobPost } from '../types';
import { isJobVisibleToSeekers } from '../utils/routeGuards';

interface LandingPageProps {
  onNavigate: (view: string, params?: any) => void;
  onOpenAuth: (mode: 'login' | 'register', initialRole?: 'job_seeker' | 'employer') => void;
}

interface VacancyCriteriaNode {
  label: string;
  weight: string;
  detail: string;
}

interface ShowcaseVacancy {
  job: JobPost;
  companyName: string;
  location: string;
  isVerified: boolean;
  salaryDisplay: string;
  qualificationType: string;
  nodes: VacancyCriteriaNode[];
}

type PreviewTabId = 'vacancies' | 'resume' | 'tracker' | 'peso';

function formatVacancySalary(job: JobPost): string {
  if (job.salaryRange && job.salaryRange.trim()) {
    return job.salaryRange.trim();
  }
  const hasMin = typeof job.minSalary === 'number' && job.minSalary > 0;
  const hasMax = typeof job.maxSalary === 'number' && job.maxSalary > 0;
  const unit = job.payFrequency && /day/i.test(job.payFrequency) ? '/day' : '/month';
  if (hasMin && hasMax) {
    return `₱${job.minSalary!.toLocaleString()} – ₱${job.maxSalary!.toLocaleString()}${unit}`;
  }
  if (hasMin) return `₱${job.minSalary!.toLocaleString()}+${unit}`;
  if (hasMax) return `Up to ₱${job.maxSalary!.toLocaleString()}${unit}`;
  return 'Competitive rate';
}

function deriveQualificationType(job: JobPost): string {
  const edu = (job.minEducationalAttainment || job.requiredEducationLevel || '').toLowerCase();
  const hasLicense = Boolean(
    (job.requiredLicenses && job.requiredLicenses.length > 0) ||
    (job.requiredCertifications &&
      job.requiredCertifications.some((c) => /prc|civil service|license/i.test(c)))
  );
  const hasTesda = Boolean(
    (job.preferredTesdaQualifications && job.preferredTesdaQualifications.length > 0) ||
    (job.requiredCertifications &&
      job.requiredCertifications.some((c) => /tesda|nc\s?i+/i.test(c)))
  );
  const isNonDegreeOrStudent =
    /high\s*school|\bshs\b|elementary|college\s*student|undergraduate|college\s*level|skill-based/i.test(edu) &&
    !/bachelor|college\s*graduate|degree\s*required|\bbs\b|\bab\b/i.test(edu);

  if (isNonDegreeOrStudent) {
    if (hasTesda || /vocational|tesda|associate|technical/i.test(edu)) {
      return 'Skill-Based / Vocational';
    }
    if (/college\s*student|undergraduate|college\s*level/i.test(edu)) {
      return 'SHS / Undergraduate';
    }
    return 'Skill-Based';
  }

  const needsDegree =
    /bachelor|college\s*graduate|degree|\bbs\b|\bab\b/i.test(edu) ||
    Boolean(job.preferredCourses && job.preferredCourses.length > 0);

  if (needsDegree && hasLicense) return 'Degree + License Required';
  if (needsDegree && hasTesda) return 'Degree / Technical';
  if (needsDegree) return 'Degree Required';
  if (hasTesda || /vocational|tesda|associate|technical/i.test(edu)) {
    return 'Skill-Based / Vocational';
  }
  return 'Skill-Based';
}

function buildShowcaseVacancy(job: JobPost, employers: EmployerProfile[]): ShowcaseVacancy {
  const matchedEmployer = employers.find((e) => e.id === job.employerId);
  const companyName = matchedEmployer?.companyName || job.companyName || 'Local Roxas Employer';
  const location =
    job.workLocation?.trim() ||
    job.municipality?.trim() ||
    matchedEmployer?.municipality?.trim() ||
    'Roxas, Oriental Mindoro';
  const isVerified = matchedEmployer
    ? matchedEmployer.status === 'verified'
    : Boolean(job.companyVerified);

  const rawWeights = job.matchWeights;
  let eduW = 25;
  let skillsW = 35;
  let expW = 20;
  let credW = 20;

  if (rawWeights) {
    const sum =
      (rawWeights.education || 0) +
      (rawWeights.skills || 0) +
      (rawWeights.experience || 0) +
      (rawWeights.eligibility || 0);
    if (sum > 0) {
      eduW = Math.round(((rawWeights.education || 0) / sum) * 100);
      skillsW = Math.round(((rawWeights.skills || 0) / sum) * 100);
      expW = Math.round(((rawWeights.experience || 0) / sum) * 100);
      credW = Math.max(0, 100 - eduW - skillsW - expW);
    }
  }

  const courses = (job.preferredCourses || []).filter(Boolean);
  const educationDetail =
    courses.length > 0
      ? courses.slice(0, 3).join(' / ')
      : job.preferredDegree && !/^(any|none|n\/a|any course \/ skill-based)$/i.test(job.preferredDegree.trim())
        ? job.preferredDegree.trim()
        : job.minEducationalAttainment || 'High School / SHS Graduate';

  const skillsList = Array.from(
    new Set(
      [
        ...(job.requiredSkills || []),
        ...(job.skillsRequired || []),
        ...(job.technicalSkills || []),
        ...(job.preferredSkills || []),
      ].filter(Boolean)
    )
  );
  const skillsDetail =
    skillsList.length > 0
      ? skillsList.slice(0, 3).join(', ')
      : job.category || 'Core role skills';

  const experienceDetail =
    job.minExperienceYears > 0
      ? `${job.minExperienceYears}+ ${job.minExperienceYears === 1 ? 'year' : 'years'} (${job.careerLevel || 'Experienced'})`
      : job.openToFreshGraduates
        ? `${job.careerLevel || 'Entry-Level'} · open to fresh grads`
        : job.careerLevel || 'Entry-Level / Skill-Based';

  const credentialsList = Array.from(
    new Set(
      [
        ...(job.requiredLicenses || []),
        ...(job.requiredCertifications || []),
        ...(job.preferredTesdaQualifications || []),
      ].filter(Boolean)
    )
  );
  const credentialsDetail =
    credentialsList.length > 0
      ? credentialsList.slice(0, 2).join(' / ')
      : 'PESO identity & qualification check';

  return {
    job,
    companyName,
    location,
    isVerified,
    salaryDisplay: formatVacancySalary(job),
    qualificationType: deriveQualificationType(job),
    nodes: [
      {
        label: 'Educational attainment / courses',
        weight: `${eduW}%`,
        detail: educationDetail,
      },
      {
        label: 'Skills competency',
        weight: `${skillsW}%`,
        detail: skillsDetail,
      },
      {
        label: 'Work experience / level',
        weight: `${expW}%`,
        detail: experienceDetail,
      },
      {
        label: 'Verified credentials / licenses',
        weight: `${credW}%`,
        detail: credentialsDetail,
      },
    ],
  };
}

const FEATURES = [
  {
    title: 'Resume & Bio-Data Intake',
    icon: FileText,
    tag: 'Digital Profile + ATS',
    description:
      'Build a formatted resume with 2×2 ID photo support, submit standardized municipal bio-data, and run an AI ATS Resume Check before applying.',
  },
  {
    title: 'Decision Tree Matching',
    icon: GitBranch,
    tag: 'Transparent Scoring',
    description:
      'Deterministic evaluation across educational attainment, degree alignment, six-domain skills overlap, experience, and PRC/TESDA/LTO licenses.',
  },
  {
    title: 'Mirrored Progress Tracker',
    icon: CheckCircle2,
    tag: 'Synchronized Status',
    description:
      'Real-time vertical stepper keeping Application, Interview, and Hired/Rejected milestones synchronized between Job Seekers and Employers.',
  },
  {
    title: 'LGU & PESO Verification',
    icon: ShieldCheck,
    tag: 'Municipal Oversight',
    description:
      'Accredited local employer document review (Mayor’s Permit, DTI/SEC, clearances), walk-in encoding, and barangay-level labor analytics.',
  },
];

const PREVIEW_TABS: Array<{ id: PreviewTabId; label: string }> = [
  { id: 'vacancies', label: 'Live Vacancies Board' },
  { id: 'resume', label: 'Resume Builder & ATS Check' },
  { id: 'tracker', label: 'Mirrored Application Tracker' },
  { id: 'peso', label: 'Employer / PESO Portal' },
];

const HOW_IT_WORKS_STEPS = [
  {
    step: '01',
    title: 'Create an Account',
    description:
      'Sign up free as a Roxas Job Seeker or Local Employer using email and password or Google Sign-In.',
  },
  {
    step: '02',
    title: 'Set Up Your Profile',
    description:
      'Upload your resume or build one with a 2×2 ID photo, or submit business documents for PESO accreditation.',
  },
  {
    step: '03',
    title: 'Explore & Match',
    description:
      'Browse PESO-verified vacancies scored transparently by the Decision Tree engine across skills and credentials.',
  },
  {
    step: '04',
    title: 'Track & Connect',
    description:
      'Apply directly, follow mirrored interview schedules, and connect with verified Roxas employers and PESO staff.',
  },
];

const KEY_BENEFITS = [
  {
    title: 'Free for Roxas Residents',
    icon: Award,
    description:
      'Zero placement fees for local job seekers and streamlined municipal facilitation backed by PESO Roxas.',
  },
  {
    title: 'Inclusive for Graduates, SHS/TVET & Skilled Workers',
    icon: Users,
    description:
      'Supports college degrees, Senior High School, TESDA NC certifications, LTO licenses, and skill-based roles alike.',
  },
  {
    title: 'Mobile-First Access',
    icon: Smartphone,
    description:
      'Designed for smartphones and desktops so residents in all 20 barangays can build resumes and track applications anywhere.',
  },
  {
    title: 'Official PESO Oversight',
    icon: ClipboardCheck,
    description:
      'Employers pass municipal permit verification before vacancies go live, protecting applicants from unverified listings.',
  },
];

const FAQS = [
  {
    question: 'Is eHANAP free to use for Roxas job seekers and local employers?',
    answer:
      'Yes. eHANAP is an official digital facilitation platform for the Public Employment Service Office (PESO) of Roxas, Oriental Mindoro. Creating an account, building a resume, checking ATS readiness, and applying to verified local vacancies are completely free.',
  },
  {
    question: 'Can high school graduates, SHS/TVET learners, and skilled workers without a degree apply?',
    answer:
      'Yes. Dual credential intake supports both college-degree resumes and standardized municipal bio-data records. Skill-based, vocational, TESDA NC II, and LTO-licensed roles are matched fairly without requiring a college degree where none is needed.',
  },
  {
    question: 'How does the Decision Tree ranking engine match applicants to vacancies?',
    answer:
      'Every job post evaluates candidates deterministically across five weighted criteria: skills overlap (35%), degree/course alignment (25%), work experience (20%), educational attainment (12%), and verified government/TESDA certifications (8%).',
  },
  {
    question: 'How does PESO verify local employers before their job postings go live?',
    answer:
      'Local employers submit business accreditation documents—including a valid Mayor’s Permit (BPLO), DTI or SEC registration, and clearances—for review inside the LGU/PESO Admin portal. Only vacancies from PESO-verified employers surface to job seekers.',
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({ onNavigate, onOpenAuth }) => {
  const { jobPosts, employers } = useApp();
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedBarangay, setSelectedBarangay] = useState<string>('');
  const [activePreviewTab, setActivePreviewTab] = useState<PreviewTabId>('vacancies');
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [publicStats, setPublicStats] = useState<{
    jobVacanciesCount: number;
    verifiedEmployersCount: number;
  } | null>(null);

  const fetchPublicStats = useCallback(async () => {
    if (!isSupabaseConfigured() || !supabase) return;
    try {
      const { data, error } = await supabase.rpc('get_public_landing_stats');
      if (error || !data) return;
      const row = Array.isArray(data) ? data[0] : data;
      if (row && typeof row.job_vacancies_count !== 'undefined') {
        setPublicStats({
          jobVacanciesCount: Number(row.job_vacancies_count) || 0,
          verifiedEmployersCount: Number(row.verified_employers_count) || 0,
        });
      }
    } catch {
      // Fall back gracefully to live context arrays
    }
  }, []);

  useEffect(() => {
    void fetchPublicStats();

    const handleFocus = () => {
      void fetchPublicStats();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void fetchPublicStats();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);

    let channel: ReturnType<NonNullable<typeof supabase>['channel']> | null = null;
    if (isSupabaseConfigured() && supabase) {
      channel = supabase
        .channel('public-landing-stats')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'job_posts' }, () => {
          void fetchPublicStats();
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'employer_profiles' }, () => {
          void fetchPublicStats();
        })
        .subscribe();
    }

    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      if (channel && supabase) {
        void supabase.removeChannel(channel);
      }
    };
  }, [fetchPublicStats]);

  // Live active job vacancies from verified employers stored in Supabase
  const visibleJobs = useMemo(
    () => jobPosts.filter((job) => isJobVisibleToSeekers(job, employers)),
    [jobPosts, employers]
  );

  const verifiedEmployersCount = useMemo(
    () => employers.filter((emp) => emp.status === 'verified').length,
    [employers]
  );

  const liveVacanciesCount = publicStats ? publicStats.jobVacanciesCount : visibleJobs.length;
  const liveVerifiedEmployersCount = publicStats
    ? publicStats.verifiedEmployersCount
    : verifiedEmployersCount;

  const showcaseVacancies = useMemo<ShowcaseVacancy[]>(() => {
    if (visibleJobs.length === 0) return [];

    const picked: JobPost[] = [];
    const seenEmployers = new Set<string>();
    const seenIds = new Set<string>();

    // First pass: one vacancy per distinct employer for broad showcase diversity
    for (const job of visibleJobs) {
      if (picked.length >= 6) break;
      const empKey = job.employerId || job.companyName;
      if (!seenEmployers.has(empKey)) {
        picked.push(job);
        seenEmployers.add(empKey);
        seenIds.add(job.id);
      }
    }

    // Second pass: fill remaining slots if fewer than 6 distinct employers
    for (const job of visibleJobs) {
      if (picked.length >= 6) break;
      if (!seenIds.has(job.id)) {
        picked.push(job);
        seenIds.add(job.id);
      }
    }

    return picked.map((job) => buildShowcaseVacancy(job, employers));
  }, [visibleJobs, employers]);

  const activeVacancy = useMemo(
    () =>
      showcaseVacancies.find((item) => item.job.id === selectedJobId) ||
      showcaseVacancies[0] ||
      null,
    [showcaseVacancies, selectedJobId]
  );

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    const combinedQuery = q || selectedBarangay;
    onNavigate('jobs', {
      query: combinedQuery,
      municipality: selectedBarangay ? 'Roxas' : '',
    });
  };

  return (
    <div className="min-h-dvh bg-[linear-gradient(135deg,#2A3249_0%,#344E99_52%,#335ED1_100%)] text-[var(--color-ink)] font-sans antialiased">
      {/* ================================================================== */}
      {/* 1. HERO SECTION (Main Focal Point)                                 */}
      {/* ================================================================== */}
      <section
        id="home"
        className="pt-8 pb-12 sm:pt-12 sm:pb-20 border-b border-white/10 bg-[linear-gradient(135deg,#2A3249_0%,#344E99_52%,#335ED1_100%)]"
      >
        <div className="max-w-[var(--container)] mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Left Column: Municipal Badge, Headline, Description, CTAs, Search Bar */}
            <div className="lg:col-span-5 space-y-5 text-left">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--color-paper-2)] border border-[var(--color-rule)] text-xs font-medium text-[var(--color-ink)]">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-green)] shrink-0" aria-hidden="true" />
                <span>PESO Roxas · Oriental Mindoro</span>
              </div>

              <h1 className="font-display text-3xl sm:text-5xl font-semibold tracking-tight leading-[1.08] text-[#FFFFFF]">
                Municipal employment matched by verified credentials.
              </h1>

              <p className="text-base sm:text-lg text-[#CBD5E1] leading-relaxed max-w-[50ch]">
                Public employment service matching engine connecting Roxas job seekers with PESO-accredited local employers across all 20 barangays.
              </p>

              <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('jobs')}
                  className="btn btn--primary w-full sm:w-auto"
                >
                  Find Jobs
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register', 'employer')}
                  className="btn btn--quiet !text-[#FFFFFF] !border-[#FFFFFF]/25 hover:!bg-[#FFFFFF]/10 w-full sm:w-auto"
                >
                  I'm Hiring
                </button>
              </div>

              {/* Quick Auth Links */}
              <div className="flex flex-wrap items-center gap-x-2.5 text-xs sm:text-sm text-[#CBD5E1]">
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="min-h-[44px] inline-flex items-center underline underline-offset-4 hover:text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  Log In
                </button>
                <span className="text-[#FFFFFF]/40" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="min-h-[44px] inline-flex items-center underline underline-offset-4 hover:text-[#FFFFFF] transition-colors cursor-pointer"
                >
                  Create Account
                </button>
              </div>

              {/* Keyword + Roxas Barangay Search Bar */}
              <form
                onSubmit={handleHeroSearch}
                className="p-2 bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-[var(--radius-card)] shadow-[var(--shadow-card)] space-y-2 sm:space-y-0 sm:flex sm:items-center sm:gap-2"
                aria-label="Search local job vacancies"
              >
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search"
                    aria-label="Search job title, skill, or company"
                    className="w-full min-h-[44px] pl-9 pr-2.5 py-2 bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-[var(--radius-pill)] text-base text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/60 focus:outline-none focus:border-[var(--color-focus)]"
                  />
                </div>

                <div className="relative sm:w-44 shrink-0">
                  <MapPin
                    className="w-4 h-4 text-[var(--color-muted)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <select
                    value={selectedBarangay}
                    onChange={(e) => setSelectedBarangay(e.target.value)}
                    aria-label="Filter by location or Roxas barangay"
                    className={`w-full min-h-[44px] pl-8 pr-2 py-2 bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-[var(--radius-pill)] text-base focus:outline-none focus:border-[var(--color-focus)] ${
                      selectedBarangay ? 'text-[var(--color-ink)]' : 'text-[var(--color-muted)]/60'
                    }`}
                  >
                    <option value="" className="text-[var(--color-ink)] bg-[var(--color-paper)]">
                      Location
                    </option>
                    {ROXAS_BARANGAYS.map((brgy) => (
                      <option
                        key={brgy}
                        value={brgy}
                        className="text-[var(--color-ink)] bg-[var(--color-paper)]"
                      >
                        Brgy. {brgy}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="btn btn--primary w-full sm:w-auto min-h-[44px] px-3.5 py-2 text-xs sm:text-sm shrink-0"
                >
                  <span>Search Jobs</span>
                </button>
              </form>

              {/* Live Metrics Row */}
              <div className="pt-2 border-t border-[#FFFFFF]/15 grid grid-cols-2 gap-6 max-w-sm">
                <div>
                  <span className="num font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF] block leading-tight">
                    {liveVacanciesCount}
                  </span>
                  <span className="text-xs sm:text-sm text-[#CBD5E1] block mt-0.5">
                    Job Vacancies
                  </span>
                </div>
                <div>
                  <span className="num font-display text-2xl sm:text-3xl font-bold text-[#FFFFFF] block leading-tight">
                    {liveVerifiedEmployersCount}
                  </span>
                  <span className="text-xs sm:text-sm text-[#CBD5E1] block mt-0.5">
                    Employers (PESO Verified)
                  </span>
                </div>
              </div>
            </div>

            {/* Right Column: Live Job Vacancies Showcase Card */}
            <div className="lg:col-span-7 min-w-0 self-start">
              <div
                data-slot="hero"
                data-kind="product"
                className="entry notebook p-5 sm:p-6 min-w-0 border border-[var(--color-ink)] shadow-[var(--shadow-lift)]"
              >
                {activeVacancy ? (
                  <>
                    {/* Header Row: Row 1 Eyebrow + Salary caption, Row 2 Job Title & full-width Salary */}
                    <div className="pb-3.5 sm:pb-4 border-b border-[var(--color-ink)] space-y-1.5 min-w-0">
                      <div className="flex items-center justify-between gap-3 min-w-0">
                        <span className="text-xs text-[var(--color-muted)] whitespace-nowrap truncate min-w-0">
                          Decision tree matching engine
                        </span>
                        <span className="text-xs text-[var(--color-muted)] shrink-0 text-right">
                          Salary
                        </span>
                      </div>
                      <div className="font-display text-lg font-semibold text-[var(--color-ink)] leading-snug break-words">
                        {activeVacancy.job.title}
                      </div>
                      <div className="num font-display text-sm sm:text-base font-semibold text-[var(--color-accent-text)] w-full break-words leading-snug">
                        {activeVacancy.salaryDisplay}
                      </div>
                    </div>

                    {/* Live Job Vacancy Selector Switcher */}
                    <div
                      className="py-3 flex flex-nowrap items-center justify-start gap-2 border-b border-[var(--color-rule)] overflow-x-auto no-scrollbar max-w-full"
                      role="tablist"
                      aria-label="Live posted job vacancies"
                    >
                      {showcaseVacancies.map((item) => {
                        const isSelected = item.job.id === activeVacancy.job.id;
                        return (
                          <button
                            key={item.job.id}
                            type="button"
                            role="tab"
                            aria-selected={isSelected}
                            onClick={() => setSelectedJobId(item.job.id)}
                            title={`${item.job.title} (${item.companyName})`}
                            className={`btn btn--quiet text-xs py-1.5 px-3 min-h-[40px] max-w-[220px] whitespace-nowrap shrink-0 ${isSelected
                              ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] border-[var(--color-accent)] font-semibold'
                              : ''
                              }`}
                          >
                            <span className="truncate block">
                              {item.job.title} ({item.companyName})
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Vacancy & Employer Overview */}
                    <div className="py-3 text-xs text-[var(--color-muted)] flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 border-b border-[var(--color-rule)] min-w-0">
                      <span className="min-w-0 break-words">
                        <strong className="text-[var(--color-ink)] font-medium">
                          {activeVacancy.companyName}
                        </strong>{' '}
                        · {activeVacancy.location}
                      </span>
                      <span className="flex items-center gap-2 flex-wrap shrink-0">
                        <span className="font-medium text-[var(--color-ink)]">
                          {activeVacancy.qualificationType}
                        </span>
                        <span className="text-[var(--color-rule)]">·</span>
                        <span className="text-[var(--color-green)] font-medium">
                          {activeVacancy.isVerified ? 'PESO verified employer' : 'Pending verification'}
                        </span>
                      </span>
                    </div>

                    {/* Role Requirements & Decision Tree Criteria Rows */}
                    <div className="divide-y divide-[var(--color-rule)] text-sm">
                      {activeVacancy.nodes.map((node) => (
                        <div
                          key={node.label}
                          className="py-2.5 grid grid-cols-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)_auto] gap-1 sm:gap-3 items-start"
                        >
                          <div className="flex items-baseline gap-1.5 flex-wrap min-w-0">
                            <span className="font-medium text-[var(--color-ink)] break-words">
                              {node.label}
                            </span>
                            <span className="num text-xs text-[var(--color-muted)] shrink-0">
                              (weight {node.weight})
                            </span>
                          </div>
                          <div className="text-xs sm:text-sm text-[var(--color-muted)] sm:text-right break-words min-w-0">
                            {node.detail}
                          </div>
                          <span className="num font-semibold text-xs sm:text-sm text-[var(--color-accent-text)] sm:w-10 sm:text-right shrink-0">
                            {node.weight}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Card Footnote */}
                    <div className="mt-4 pt-3 border-t border-[var(--color-ink)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-muted)]">
                      <span>Roxas, Oriental Mindoro</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('job-detail', { jobId: activeVacancy.job.id })}
                        className="font-semibold text-[var(--color-accent-text)] decoration-[var(--color-accent)] hover:text-[var(--color-accent)] hover:underline cursor-pointer min-h-[44px] inline-flex items-center"
                      >
                        View Vacancy &amp; Apply →
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    {/* Empty State Header */}
                    <div className="flex items-center justify-between pb-3.5 sm:pb-4 border-b border-[var(--color-ink)]">
                      <div>
                        <span className="text-xs text-[var(--color-muted)] block">
                          Decision tree matching engine
                        </span>
                        <span className="font-display text-lg font-semibold text-[var(--color-ink)]">
                          No active job vacancies posted yet
                        </span>
                      </div>
                    </div>

                    {/* Empty State Body */}
                    <div className="py-8 text-sm text-[var(--color-muted)]">
                      <p className="leading-relaxed">
                        Active vacancies from PESO-verified Roxas employers will appear here automatically once verified and published.
                      </p>
                    </div>

                    {/* Card Footnote */}
                    <div className="mt-4 pt-3 border-t border-[var(--color-ink)] flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-muted)]">
                      <span>Roxas, Oriental Mindoro</span>
                      <button
                        type="button"
                        onClick={() => onNavigate('jobs')}
                        className="font-semibold text-[var(--color-accent-text)] decoration-[var(--color-accent)] hover:text-[var(--color-accent)] hover:underline cursor-pointer min-h-[44px] inline-flex items-center"
                      >
                        View Vacancies →
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 2. ABOUT THE APP                                                   */}
      {/* ================================================================== */}
      <section
        id="about"
        className="scroll-mt-16 py-12 sm:py-16 lg:py-24 border-b border-[var(--color-rule)] bg-[var(--color-paper-2)]"
      >
        <div className="max-w-[var(--container)] mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
            <div className="lg:col-span-5 space-y-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-text)] block">
                About eHANAP
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--color-ink)]">
                Built for the Public Employment Service Office of Roxas, Oriental Mindoro
              </h2>
              <p className="text-sm sm:text-base text-[var(--color-muted)] leading-relaxed">
                eHANAP replaces manual paper bio-data sorting and scattered job referrals with a structured, transparent Decision Tree matching system tailored to the local workforce of Roxas.
              </p>

              <figure className="mt-4 border border-[var(--color-rule)] rounded-[var(--radius-card)] overflow-hidden bg-[var(--color-paper)]">
                <div
                  data-slot="municipal-hall"
                  data-alt="Municipality of Roxas Municipal Hall"
                  className="w-full aspect-[3/2] bg-[var(--color-paper-3)]"
                >
                  <img
                    src="/assets/images/Municipal.jpeg"
                    alt="Municipality of Roxas Municipal Hall, Oriental Mindoro"
                    width={546}
                    height={366}
                    className="w-full h-full object-cover"
                    loading="lazy"
                    decoding="async"
                  />
                </div>
                <figcaption className="p-3 text-xs text-[var(--color-muted)] border-t border-[var(--color-rule)] flex flex-wrap items-center justify-between gap-2">
                  <span>Roxas Municipal Hall</span>
                  <span>PESO Operations Desk</span>
                </figcaption>
              </figure>
            </div>

            <div className="lg:col-span-7 space-y-4">
              <div className="p-5 sm:p-6 border border-[var(--color-rule)] bg-[var(--color-paper)] rounded-[var(--radius-card)] space-y-2">
                <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--color-ink)]">
                  Why Municipal Credential Matching Matters
                </h3>
                <p className="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                  Local applicants often struggle to find accredited openings across barangays while employers spend days sorting unstandardized paper records. eHANAP digitizes intake, verifies every local employer through PESO, and ranks compatibility objectively by education, skills, experience, and licenses.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 sm:p-5 border border-[var(--color-rule)] bg-[var(--color-paper)] rounded-[var(--radius-card)] space-y-2">
                  <div className="w-9 h-9 rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] border border-[var(--color-rule)] flex items-center justify-center text-[var(--color-accent-text)]">
                    <Users className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-sm text-[var(--color-ink)]">
                    Job Seekers (20 Barangays)
                  </h3>
                  <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                    Graduates, SHS/TVET learners, and skilled residents matched transparently to verified Roxas roles.
                  </p>
                </div>

                <div className="p-4 sm:p-5 border border-[var(--color-rule)] bg-[var(--color-paper)] rounded-[var(--radius-card)] space-y-2">
                  <div className="w-9 h-9 rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] border border-[var(--color-rule)] flex items-center justify-center text-[var(--color-accent-text)]">
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-sm text-[var(--color-ink)]">
                    Local Employers
                  </h3>
                  <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                    PESO-accredited Roxas businesses publishing vacancies and reviewing ranked applicant rosters.
                  </p>
                </div>

                <div className="p-4 sm:p-5 border border-[var(--color-rule)] bg-[var(--color-paper)] rounded-[var(--radius-card)] space-y-2">
                  <div className="w-9 h-9 rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] border border-[var(--color-rule)] flex items-center justify-center text-[var(--color-green)]">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <h3 className="font-semibold text-sm text-[var(--color-ink)]">
                    PESO Administrators
                  </h3>
                  <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                    Municipal officers auditing business permits, encoding walk-ins, and tracking placement reports.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 3. FEATURES SECTION                                                */}
      {/* ================================================================== */}
      <section
        id="features"
        className="scroll-mt-16 py-12 sm:py-16 lg:py-24 border-b border-white/10 bg-[linear-gradient(135deg,#2A3249_0%,#344E99_52%,#335ED1_100%)]"
      >
        <div className="max-w-[var(--container)] mx-auto px-4 sm:px-8">
          <div className="max-w-2xl mb-8 sm:mb-12 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#34D399] block">
              Core Platform Capabilities
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#FFFFFF]">
              Everything needed for transparent local hiring
            </h2>
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
              Four integrated modules connecting credential intake, deterministic scoring, synchronized tracking, and municipal compliance.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
            {FEATURES.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="p-5 sm:p-6 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-card)] shadow-[var(--shadow-card)] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-3">
                      <div className="w-10 h-10 rounded-[var(--radius-pill)] bg-[var(--color-paper)] border border-[var(--color-rule)] flex items-center justify-center text-[var(--color-accent-text)] shrink-0">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-[var(--color-paper)] border border-[var(--color-rule)] text-[var(--color-muted)]">
                        {feature.tag}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-semibold text-[var(--color-ink)]">
                      {feature.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 4. APP PREVIEW / INTERACTIVE SYSTEM WALKTHROUGH                    */}
      {/* ================================================================== */}
      <section
        id="preview"
        className="scroll-mt-16 py-12 sm:py-16 lg:py-24 border-b border-[var(--color-rule)] bg-[var(--color-paper-2)]"
      >
        <div className="max-w-[var(--container)] mx-auto px-4 sm:px-8">
          <div className="max-w-2xl mb-6 sm:mb-8 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-text)] block">
              Interactive System Walkthrough
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--color-ink)]">
              Preview the eHANAP workflow
            </h2>
            <p className="text-sm sm:text-base text-[var(--color-muted)] leading-relaxed">
              Explore how job seekers, local employers, and PESO administrators interact inside the platform.
            </p>
          </div>

          {/* Preview Tab Controls */}
          <div
            role="tablist"
            aria-label="eHANAP system workflow preview"
            className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-3 mb-4"
          >
            {PREVIEW_TABS.map((tab) => {
              const isSelected = activePreviewTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActivePreviewTab(tab.id)}
                  className={`btn btn--quiet text-xs sm:text-sm py-2 px-3.5 min-h-[44px] whitespace-nowrap shrink-0 ${isSelected
                    ? 'bg-[var(--color-accent-soft)] text-[var(--color-accent-text)] border-[var(--color-accent)] font-semibold'
                    : ''
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Preview Panel Container */}
          <div className="border border-[var(--color-ink)] bg-[var(--color-paper)] rounded-[var(--radius-card)] p-4 sm:p-6 shadow-[var(--shadow-card)]">
            {activePreviewTab === 'vacancies' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-rule)]">
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--color-ink)]">
                      Live Vacancies Board
                    </h3>
                    <p className="text-xs text-[var(--color-muted)]">
                      Showing PESO-verified active openings stored in Supabase
                    </p>
                  </div>
                  <span className="num text-xs font-semibold px-2.5 py-1 rounded-full bg-[var(--color-green-soft)] text-[var(--color-green)] border border-[var(--color-green)]">
                    {visibleJobs.length} Active {visibleJobs.length === 1 ? 'Vacancy' : 'Vacancies'}
                  </span>
                </div>

                {showcaseVacancies.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                    {showcaseVacancies.slice(0, 3).map((item) => (
                      <div
                        key={item.job.id}
                        className="p-4 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-pill)] flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <span className="font-semibold text-sm text-[var(--color-ink)] leading-snug">
                              {item.job.title}
                            </span>
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[var(--color-green-soft)] text-[var(--color-green)] shrink-0">
                              Verified
                            </span>
                          </div>
                          <p className="text-xs text-[var(--color-muted)]">
                            {item.companyName} · {item.location}
                          </p>
                          <p className="num text-xs font-semibold text-[var(--color-accent-text)]">
                            {item.salaryDisplay}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onNavigate('job-detail', { jobId: item.job.id })}
                          className="text-xs font-semibold text-[var(--color-ink)] hover:text-[var(--color-accent-text)] inline-flex items-center gap-1 cursor-pointer min-h-[44px]"
                        >
                          <span>Inspect Match Criteria</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-6 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-pill)] text-xs sm:text-sm text-[var(--color-muted)]">
                    No PESO-verified vacancies are live yet. As soon as an employer is approved in the PESO Admin portal, their active job posts surface here automatically.
                  </div>
                )}

                <div className="pt-2 flex justify-end">
                  <button
                    type="button"
                    onClick={() => onNavigate('jobs')}
                    className="btn btn--quiet text-xs min-h-[44px]"
                  >
                    <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open Full Vacancies Board</span>
                  </button>
                </div>
              </div>
            )}

            {activePreviewTab === 'resume' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-rule)]">
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--color-ink)]">
                      Resume Builder &amp; AI ATS Resume Check
                    </h3>
                    <p className="text-xs text-[var(--color-muted)]">
                      Standardized intake for college graduates, SHS/TVET learners, and skilled workers
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--color-green)]">
                    BPLO &amp; PESO Compliant
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-sm">
                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] space-y-1.5">
                    <span className="font-semibold text-sm text-[var(--color-ink)] block">
                      1. 2×2 ID Photo &amp; Live Sheet
                    </span>
                    <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                      Upload a square 2×2 ID picture and visualize your formatted A4 resume live as you fill in personal details, education, and work history.
                    </p>
                  </div>
                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] space-y-1.5">
                    <span className="font-semibold text-sm text-[var(--color-ink)] block">
                      2. Bio-Data &amp; Credential Sync
                    </span>
                    <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                      Saving your resume immediately updates your Decision Tree skills, courses, TESDA NC II certificates, and LTO licenses.
                    </p>
                  </div>
                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] space-y-1.5">
                    <span className="font-semibold text-sm text-[var(--color-ink)] block">
                      3. Strict Active-Resume ATS Scan
                    </span>
                    <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                      Analyze your uploaded PDF/DOCX/image resume or built resume to inspect compatibility score, matched strengths, and missing keywords.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activePreviewTab === 'tracker' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-rule)]">
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--color-ink)]">
                      Mirrored Application Tracker
                    </h3>
                    <p className="text-xs text-[var(--color-muted)]">
                      Every status update by an employer reflects immediately on the job seeker’s vertical stepper
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--color-accent-text)]">
                    Real-Time Supabase Sync
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] space-y-1.5">
                    <span className="num text-xs font-bold text-[var(--color-accent-text)]">STAGE 1</span>
                    <h4 className="font-semibold text-sm text-[var(--color-ink)]">Application Submitted</h4>
                    <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                      Credentials and Decision Tree match breakdown are logged cleanly with timestamped confirmation.
                    </p>
                  </div>
                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] space-y-1.5">
                    <span className="num text-xs font-bold text-[var(--color-accent-text)]">STAGE 2</span>
                    <h4 className="font-semibold text-sm text-[var(--color-ink)]">Interview Scheduled</h4>
                    <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                      Date, time, venue/link, and PESO referral slip details appear simultaneously in both portals.
                    </p>
                  </div>
                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] space-y-1.5">
                    <span className="num text-xs font-bold text-[var(--color-green)]">STAGE 3</span>
                    <h4 className="font-semibold text-sm text-[var(--color-ink)]">Hired / Final Decision</h4>
                    <p className="text-xs text-[var(--color-muted)] leading-relaxed">
                      Clear hiring outcome recorded for seeker notification and Roxas PESO placement analytics.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {activePreviewTab === 'peso' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--color-rule)]">
                  <div>
                    <h3 className="font-display text-base sm:text-lg font-semibold text-[var(--color-ink)]">
                      Employer &amp; PESO Municipal Portal
                    </h3>
                    <p className="text-xs text-[var(--color-muted)]">
                      Five-node candidate ranking and statutory business accreditation audit
                    </p>
                  </div>
                  <span className="text-xs font-medium text-[var(--color-accent-text)]">
                    Official PESO Authorization
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)]">
                    <span className="font-semibold text-xs text-[var(--color-ink)] block pb-2 mb-2 border-b border-[var(--color-rule)]">
                      Deterministic Five-Node Scoring Weights
                    </span>
                    <div className="divide-y divide-[var(--color-rule)] text-xs sm:text-sm">
                      <div className="py-2 flex items-center justify-between gap-3">
                        <span>Educational attainment level</span>
                        <span className="num font-semibold text-[var(--color-ink)] shrink-0">12%</span>
                      </div>
                      <div className="py-2 flex items-center justify-between gap-3">
                        <span>Degree and course alignment</span>
                        <span className="num font-semibold text-[var(--color-ink)] shrink-0">25%</span>
                      </div>
                      <div className="py-2 flex items-center justify-between gap-3">
                        <span>Six-domain technical skills overlap</span>
                        <span className="num font-semibold text-[var(--color-ink)] shrink-0">35%</span>
                      </div>
                      <div className="py-2 flex items-center justify-between gap-3">
                        <span>Verifiable experience delta</span>
                        <span className="num font-semibold text-[var(--color-ink)] shrink-0">20%</span>
                      </div>
                      <div className="py-2 flex items-center justify-between gap-3">
                        <span>Government &amp; TESDA certifications</span>
                        <span className="num font-semibold text-[var(--color-ink)] shrink-0">8%</span>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 border border-[var(--color-rule)] rounded-[var(--radius-pill)] bg-[var(--color-paper-2)] space-y-2.5 text-xs sm:text-sm">
                    <span className="font-semibold text-xs text-[var(--color-ink)] block pb-2 border-b border-[var(--color-rule)]">
                      PESO Municipal Facilitation Controls
                    </span>
                    <div className="flex items-start gap-2.5">
                      <span className="num font-semibold text-[var(--color-ink)]">A.</span>
                      <div>
                        <span className="font-medium block text-[var(--color-ink)]">Employer compliance audit</span>
                        <span className="text-xs text-[var(--color-muted)]">
                          In-app document inspection of Mayor’s Permit, DTI/SEC, and fire/sanitary clearances.
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="num font-semibold text-[var(--color-ink)]">B.</span>
                      <div>
                        <span className="font-medium block text-[var(--color-ink)]">Walk-in applicant encoding</span>
                        <span className="text-xs text-[var(--color-muted)]">
                          Register walk-in Roxas residents directly at the Municipal Hall PESO Operations Desk.
                        </span>
                      </div>
                    </div>
                    <div className="flex items-start gap-2.5">
                      <span className="num font-semibold text-[var(--color-ink)]">C.</span>
                      <div>
                        <span className="font-medium block text-[var(--color-ink)]">Local Recruitment Activities (LRA)</span>
                        <span className="text-xs text-[var(--color-muted)]">
                          Coordinate municipal job fairs and issue prescreened referral slips across barangays.
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 5. HOW IT WORKS & KEY BENEFITS + LIVE DATABASE METRICS             */}
      {/* ================================================================== */}
      <section
        id="how-it-works"
        className="scroll-mt-16 py-12 sm:py-16 lg:py-24 border-b border-white/10 bg-[linear-gradient(135deg,#2A3249_0%,#344E99_52%,#335ED1_100%)]"
      >
        <div className="max-w-[var(--container)] mx-auto px-4 sm:px-8 space-y-10 sm:space-y-12">
          {/* 4-Step User Flow */}
          <div>
            <div className="max-w-2xl mb-8 space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#34D399] block">
                How It Works
              </span>
              <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[#FFFFFF]">
                Four clear steps from registration to placement
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="p-5 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-card)] space-y-2.5"
                >
                  <span className="num inline-flex items-center justify-center px-2.5 py-0.5 text-xs font-bold rounded-full bg-[var(--color-accent-soft)] text-[var(--color-ink)] border border-[var(--color-rule)]">
                    Step {item.step}
                  </span>
                  <h3 className="font-display text-base font-semibold text-[var(--color-ink)]">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Key Municipal Benefits */}
          <div className="space-y-5">
            <h3 className="font-display text-xl sm:text-2xl font-semibold tracking-tight text-[#FFFFFF]">
              Key Municipal Benefits
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {KEY_BENEFITS.map((benefit) => {
                const Icon = benefit.icon;
                return (
                  <div
                    key={benefit.title}
                    className="p-4 sm:p-5 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-card)] flex items-start gap-3.5"
                  >
                    <div className="w-9 h-9 rounded-[var(--radius-pill)] bg-[var(--color-paper)] border border-[var(--color-rule)] flex items-center justify-center text-[var(--color-green)] shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="space-y-1 min-w-0">
                      <h4 className="font-semibold text-sm text-[var(--color-ink)]">
                        {benefit.title}
                      </h4>
                      <p className="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                        {benefit.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Live Database Metrics */}
          <div className="pt-6 border-t border-[#FFFFFF]/15 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 sm:p-5 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-card)]">
              <span className="num font-display text-2xl sm:text-3xl font-bold text-[var(--color-ink)] block">
                {liveVacanciesCount}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[var(--color-ink)] block mt-1">
                Active Vacancies
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                PESO-verified openings ready for matching
              </span>
            </div>

            <div className="p-4 sm:p-5 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-card)]">
              <span className="num font-display text-2xl sm:text-3xl font-bold text-[var(--color-ink)] block">
                {liveVerifiedEmployersCount}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[var(--color-ink)] block mt-1">
                Local Employers
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                {liveVerifiedEmployersCount} PESO verified · Roxas establishments
              </span>
            </div>

            <div className="p-4 sm:p-5 border border-[var(--color-rule)] bg-[var(--color-paper-2)] rounded-[var(--radius-card)]">
              <span className="num font-display text-2xl sm:text-3xl font-bold text-[var(--color-ink)] block">
                {ROXAS_BARANGAYS.length}
              </span>
              <span className="text-xs sm:text-sm font-semibold text-[var(--color-ink)] block mt-1">
                Roxas Barangays
              </span>
              <span className="text-xs text-[var(--color-muted)]">
                Full municipal coverage in Oriental Mindoro
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 6. FREQUENTLY ASKED QUESTIONS (Collapsible Accordion)              */}
      {/* ================================================================== */}
      <section
        id="faq"
        className="scroll-mt-16 py-12 sm:py-16 lg:py-24 border-b border-[var(--color-rule)] bg-[var(--color-paper-2)]"
      >
        <div className="max-w-[var(--container)] mx-auto px-4 sm:px-8">
          <div className="max-w-2xl mb-8 sm:mb-10 space-y-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-[var(--color-accent-text)] block">
              Frequently Asked Questions
            </span>
            <h2 className="font-display text-2xl sm:text-4xl font-semibold tracking-tight text-[var(--color-ink)]">
              Municipal employment inquiries
            </h2>
            <p className="text-sm sm:text-base text-[var(--color-muted)]">
              Answers on free registration, eligibility, Decision Tree ranking, and PESO verification in Roxas.
            </p>
          </div>

          <div className="border-t border-[var(--color-ink)] divide-y divide-[var(--color-rule)]">
            {FAQS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              const panelId = `landing-faq-panel-${idx}`;
              return (
                <div key={faq.question}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    className="w-full min-h-[52px] py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
                  >
                    <span className="font-medium text-sm sm:text-base text-[var(--color-ink)] leading-snug">
                      {faq.question}
                    </span>
                    <ChevronDown
                      className={`w-5 h-5 text-[var(--color-muted)] shrink-0 transition-transform duration-150 ${isOpen ? 'rotate-180 text-[var(--color-ink)]' : ''
                        }`}
                      aria-hidden="true"
                    />
                  </button>
                  {isOpen && (
                    <div id={panelId} className="pb-5 pr-8">
                      <p className="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed max-w-3xl">
                        {faq.answer}
                      </p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================== */}
      {/* 7. BOTTOM CALL-TO-ACTION (CTA)                                     */}
      {/* ================================================================== */}
      <section
        id="get-started"
        className="py-12 sm:py-16 lg:py-20 bg-[linear-gradient(135deg,#2A3249_0%,#344E99_52%,#335ED1_100%)]"
      >
        <div className="max-w-[var(--container)] mx-auto px-4 sm:px-8">
          <div className="border border-[var(--color-ink)] bg-[var(--color-paper-2)] rounded-[var(--radius-card)] p-6 sm:p-10 shadow-[var(--shadow-lift)] flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--color-accent-text)]">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Public Employment Service Office · Roxas, Oriental Mindoro</span>
              </span>
              <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--color-ink)]">
                Ready to Start Your Career Journey in Roxas?
              </h2>
              <p className="text-xs sm:text-sm text-[var(--color-muted)] leading-relaxed">
                Create your free account to build your digital resume, run an ATS check, and match with PESO-verified employers across all 20 barangays.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="btn btn--primary w-full sm:w-auto"
              >
                Create Free Account
              </button>
              <button
                type="button"
                onClick={() => onNavigate('jobs')}
                className="btn btn--quiet w-full sm:w-auto"
              >
                Browse All Vacancies
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
