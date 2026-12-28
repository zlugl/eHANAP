import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { getOrCalculateMatch } from '../utils/matchResolver';
import { isJobVisibleToSeekers } from '../utils/routeGuards';
import { ApplyForJobWindow } from './ApplyForJobWindow';
import { JobOfferBelowHero } from './JobOfferBelowHero';
import { WriteCompanyReviewModal } from './WriteCompanyReviewModal';
import { JobCardAppliedStatusBar } from './JobCardAppliedStatusBar';
import { formatTrackerDate, getStatusDisplayMeta } from '../utils/applicationStatusUtils';
import { 
  ArrowLeft, 
  Bookmark, 
  Building2, 
  MapPin, 
  Briefcase, 
  Clock, 
  DollarSign, 
  CheckCircle2, 
  Share2, 
  Send, 
  ShieldCheck, 
  Award, 
  FileText, 
  Users, 
  Calendar, 
  ChevronRight, 
  GraduationCap, 
  Sparkles, 
  ExternalLink, 
  Check,
  CheckCircle,
  HelpCircle,
  Star,
  UserCheck
} from 'lucide-react';

export interface JobOfferViewProps {
  job: {
    id: string;
    title: string;
    companyName: string;
    logoLetter: string;
    logoBg: string;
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
    logoUrl?: string;
  };
  onBack: () => void;
  onNavigate?: (view: string, params?: any) => void;
  isBookmarked: boolean;
  onToggleBookmark: (jobId: string, jobTitle: string, e?: React.MouseEvent) => void;
  onSelectOtherJob?: (jobId: string) => void;
}

export const JobOfferView: React.FC<JobOfferViewProps> = ({
  job,
  onBack,
  onNavigate,
  isBookmarked,
  onToggleBookmark,
  onSelectOtherJob
}) => {
  const { 
    currentUser,
    currentSeekerProfile, 
    jobPosts, 
    employers, 
    applications, 
    applyForJob, 
    showToast,
    candidateMatches
  } = useApp();

  // 2 Tabs: About (Description) and Company
  const [activeTab, setActiveTab] = useState<'about' | 'company'>('about');
  const [isApplyWindowOpen, setIsApplyWindowOpen] = useState(false);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [companyLogoErr, setCompanyLogoErr] = useState(false);

  // Find linked database job post if available
  const fullJobPost = jobPosts.find(j => j.id === job.id);
  const employer = fullJobPost 
    ? employers.find(e => e.id === fullJobPost.employerId || e.companyName.toLowerCase() === fullJobPost.companyName.toLowerCase())
    : employers.find(e => e.companyName.toLowerCase() === job.companyName.toLowerCase());

  // Check if viewed by applicant vs guest
  const isApplicant = Boolean(currentUser && currentUser.role === 'job_seeker' && currentSeekerProfile);

  // Compute Decision Tree match score specifically for the applicant
  const applicantMatch = useMemo(() => {
    if (!isApplicant || !currentSeekerProfile) return null;
    const targetJob = fullJobPost || (job as any);
    return getOrCalculateMatch(currentSeekerProfile, targetJob, { cachedMatches: candidateMatches });
  }, [isApplicant, currentSeekerProfile, fullJobPost, job, candidateMatches]);

  // Check if currently applied
  const existingApp = currentSeekerProfile
    ? applications.find(a => a.jobId === job.id && a.jobSeekerId === currentSeekerProfile.id)
    : null;

  // Real-time applicant records count directly from the system
  const realApplicantCount = (applications || []).filter(a => a.jobId === job.id).length;

  // Real employer profile logo
  const employerLogo = job.logoUrl || employer?.logoUrl || fullJobPost?.companyLogo;

  // Other active vacancies from verified employers
  const otherJobs = jobPosts.filter(j => 
    (j.employerId === fullJobPost?.employerId || j.companyName.toLowerCase() === job.companyName.toLowerCase()) && 
    j.id !== job.id && 
    isJobVisibleToSeekers(j, employers)
  );

  const handleApply = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    if (!currentSeekerProfile) {
      showToast({
        title: 'Authentication Required',
        message: 'Please log in as a job seeker to submit your application.',
        type: 'alert'
      });
      return;
    }

    if (existingApp) {
      showToast({
        title: 'Already Applied',
        message: `You have already submitted an application for ${job.title}.`,
        type: 'info'
      });
      return;
    }

    // Open new Apply for Job window to prevent accidental misclick
    setIsApplyWindowOpen(true);
  };

  const handleShare = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    if (navigator.share) {
      navigator.share({
        title: `${job.title} at ${job.companyName}`,
        text: `Check out this job opening in Roxas, Oriental Mindoro: ${job.title} at ${job.companyName}`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(window.location.href);
      showToast({
        title: 'Link Copied',
        message: 'Job link copied to clipboard.',
        type: 'info'
      });
    }
  };

  const responsibilities = fullJobPost?.responsibilities && fullJobPost.responsibilities.length > 0
    ? fullJobPost.responsibilities
    : [
        `Execute daily duties aligned with ${job.title} standards and company standard operating procedures.`,
        'Coordinate closely with team leads and municipal department supervisors.',
        'Maintain high operational accuracy, data privacy, and workplace safety compliance.',
        'Submit weekly workflow reports and participate in cross-functional team initiatives.'
      ];

  const requirements = fullJobPost?.requirements && fullJobPost.requirements.length > 0
    ? fullJobPost.requirements
    : [
        { id: 'r-edu', category: 'education', title: fullJobPost?.minEducationalAttainment || 'College Degree / TVET Graduate', importance: 'required', value: 'College Graduate' },
        { id: 'r-exp', category: 'experience', title: `${fullJobPost?.minExperienceYears || 1}+ year(s) of relevant field experience`, importance: 'preferred', value: '1 year' },
        { id: 'r-loc', category: 'residency', title: 'Resident of Roxas or nearby Oriental Mindoro municipalities', importance: 'preferred', value: 'Roxas resident' }
      ];

  const skillsList = fullJobPost?.technicalSkills && fullJobPost.technicalSkills.length > 0
    ? fullJobPost.technicalSkills
    : (fullJobPost?.requiredSkills || ['Communication', 'Teamwork', 'Attention to Detail', 'Problem Solving']);

  // Dedicated Apply for Job window (prevents accidental misclick, auto-attaches resume from profile)
  if (isApplyWindowOpen) {
    return (
      <ApplyForJobWindow
        job={job}
        onClose={() => setIsApplyWindowOpen(false)}
        onSuccess={() => {
          setIsApplyWindowOpen(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f8f9fa] text-slate-900 font-sans pb-28 md:pb-16 select-none animate-in fade-in duration-200">
      
      {/* Container: Responsive for Website & Mobile */}
      <div className="max-w-md sm:max-w-xl md:max-w-4xl lg:max-w-5xl mx-auto px-3 sm:px-6 pt-3 sm:pt-6 space-y-6">

        {/* TOP BAR (Circular Back Button + Title + Actions) */}
        <div className="flex items-center justify-between py-1">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="w-11 h-11 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-700 hover:text-slate-900 hover:bg-slate-50 transition-all shadow-2xs cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-blue-500"
              title="Back to Vacancies"
              aria-label="Back"
            >
              <ArrowLeft className="w-5 h-5 text-slate-700" />
            </button>
            <span className="hidden sm:inline-block text-xs font-bold text-slate-500 uppercase tracking-wider">
              Back to Job Vacancies
            </span>
          </div>

          <h1 className="text-sm sm:text-base font-bold text-slate-900 tracking-tight text-center">
            Job Offer Details
          </h1>

          <div className="flex items-center gap-2">
            {/* Share Button */}
            <button
              type="button"
              onClick={handleShare}
              className="w-11 h-11 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-blue-500"
              title="Share job opening"
            >
              <Share2 className="w-4.5 h-4.5" />
            </button>

            {/* Bookmark Button */}
            <button
              type="button"
              onClick={(e) => onToggleBookmark(job.id, job.title, e)}
              className="w-11 h-11 rounded-full border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer active:scale-95 focus-visible:outline-2 focus-visible:outline-blue-500"
              title={isBookmarked ? 'Remove bookmark' : 'Bookmark job'}
            >
              <Bookmark className={`w-4.5 h-4.5 transition-all ${isBookmarked ? 'fill-slate-900 text-slate-900' : 'text-slate-500'}`} />
            </button>
          </div>
        </div>

        {/* HERO / HEADER CARD (Styled matching royal blue aesthetic) */}
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-blue-600 via-indigo-600 to-blue-700 text-white p-5 sm:p-7 shadow-xl border border-blue-500/30">
          {/* Subtle Organic Topographical Curves */}
          <svg 
            className="absolute inset-0 w-full h-full pointer-events-none opacity-20" 
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 500 240"
            preserveAspectRatio="none"
          >
            <path d="M-20,40 Q150,-10 280,60 T520,30" fill="none" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M-20,80 Q140,20 290,100 T520,60" fill="none" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M-20,120 Q160,50 310,140 T520,90" fill="none" stroke="#ffffff" strokeWidth="1.6" />
            <path d="M-20,160 Q180,80 330,180 T520,130" fill="none" stroke="#ffffff" strokeWidth="1.6" />
          </svg>

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
            <div className="flex items-start sm:items-center gap-4">
              {/* Employer Profile Avatar -> opens Employer Public Profile */}
              <button
                type="button"
                onClick={() => {
                  if (onNavigate) {
                    onNavigate('public-profile', {
                      profileType: 'employer',
                      employerId: employer?.id || fullJobPost?.employerId,
                      userId: employer?.userId,
                      companyName: job.companyName,
                    });
                  } else {
                    setActiveTab('company');
                  }
                }}
                title={`View ${job.companyName}'s profile`}
                className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-white/10 flex items-center justify-center shadow-md shrink-0 border border-white/25 overflow-hidden cursor-pointer hover:ring-4 hover:ring-white/30 transition-all active:scale-95 group"
              >
                {employerLogo ? (
                  <img
                    src={employerLogo}
                    alt={job.companyName}
                    className="w-full h-full object-cover rounded-2xl group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : null}

                {/* Verified Employer Shield Badge */}
                <div
                  className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 border-2 border-white flex items-center justify-center text-white shadow-xs"
                  title="PESO Verified Employer Profile"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                </div>
              </button>

              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                    {job.category}{fullJobPost?.subCategory ? ` â€¢ ${fullJobPost.subCategory}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 px-2 py-0.5 rounded-full">
                    <ShieldCheck className="w-3 h-3 text-emerald-300" />
                    PESO Verified Employer
                  </span>
                  {(fullJobPost?.isUrgent || job.isUrgent) && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-orange-500/30 text-orange-100 border border-orange-300/40 px-2 py-0.5 rounded-full">
                      URGENT HIRING
                    </span>
                  )}
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight leading-tight">
                  {job.title}
                </h2>

                <p className="text-xs sm:text-sm text-white/80 font-medium flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      if (onNavigate) {
                        onNavigate('public-profile', {
                          profileType: 'employer',
                          employerId: employer?.id || fullJobPost?.employerId,
                          userId: employer?.userId,
                          companyName: job.companyName,
                        });
                      } else {
                        setActiveTab('company');
                      }
                    }}
                    className="font-semibold text-white hover:underline cursor-pointer"
                  >
                    {job.companyName}
                  </button>
                  <span className="text-white/40" aria-hidden="true">{'\u2022'}</span>
                  <span className="flex items-center gap-1 text-white/80">
                    <MapPin className="w-3.5 h-3.5 text-white/60" />
                    {job.location}
                  </span>
                </p>
              </div>
            </div>

            {/* Desktop Action & Salary Highlight */}
            <div className="flex flex-row md:flex-col items-center md:items-end justify-between border-t md:border-t-0 pt-3 md:pt-0 border-white/15 gap-2">
              <div className="text-left md:text-right">
                <div className="text-lg sm:text-2xl font-black text-white">
                  {job.salary}
                  <span className="text-xs font-normal text-white/70 ml-1">{job.period}</span>
                </div>
                <p className="text-[11px] text-white/80 font-medium flex items-center gap-1.5 md:justify-end">
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>{realApplicantCount} {realApplicantCount === 1 ? 'Applicant recorded' : 'Total Applicants'}</span>
                </p>
              </div>

              {/* Desktop Quick Apply Button */}
              <div className="hidden md:flex items-center gap-2 mt-2">
                {existingApp ? (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigate && onNavigate('seeker-applications', { applicationId: existingApp.id })
                    }
                    className="px-5 py-2.5 bg-white text-[#111111] border border-white/60 font-semibold text-xs rounded-full flex items-center gap-1.5 cursor-pointer hover:bg-[#F7F7F8] transition-colors"
                  >
                    <CheckCircle className="w-4 h-4 text-[#111111]" />
                    <span>Already Applied {'\u00B7'} {getStatusDisplayMeta(existingApp.currentStatus).label}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleApply}
                    className="px-6 py-2.5 bg-white text-blue-700 hover:bg-blue-50 active:scale-95 font-bold text-xs rounded-xl shadow-lg transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Quick Apply Now</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Tags Row */}
          <div className="relative z-10 flex flex-wrap items-center gap-1.5 mt-4 pt-4 border-t border-white/10">
            {job.tags.map((tag) => (
              <span
                key={tag}
                className="bg-white/15 text-white text-[11px] font-semibold px-2.5 py-1 rounded-xl backdrop-blur-xs border border-white/10"
              >
                {tag}
              </span>
            ))}
            <span className="bg-white/15 text-white text-[11px] font-semibold px-2.5 py-1 rounded-xl backdrop-blur-xs border border-white/10">
              {job.experienceLevel}
            </span>
          </div>
        </div>

        {/* TAB NAVIGATION SWITCHER (About & Company) */}
        <JobOfferBelowHero
          job={job}
          fullJobPost={fullJobPost}
          employer={employer}
          employerLogo={employerLogo}
          otherJobs={otherJobs}
          isApplicant={isApplicant}
          applicantMatch={applicantMatch}
          existingApp={existingApp}
          realApplicantCount={realApplicantCount}
          onApply={handleApply}
          onNavigate={onNavigate}
          onSelectOtherJob={onSelectOtherJob}
        />
      </div>
    </div>
  );
};
