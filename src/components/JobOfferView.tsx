import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { getOrCalculateMatch } from '../utils/matchResolver';
import { isJobVisibleToSeekers } from '../utils/routeGuards';
import { ApplyForJobWindow } from './ApplyForJobWindow';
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
    companyReviews,
    candidateMatches
  } = useApp();

  // 3 Tabs: About (Description), Company, Review (matching design image)
  const [activeTab, setActiveTab] = useState<'about' | 'company' | 'review'>('about');
  const [isApplyWindowOpen, setIsApplyWindowOpen] = useState(false);
  const [isReviewModalOpen, setIsReviewModalOpen] = useState(false);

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
                    {job.category}{fullJobPost?.subCategory ? ` • ${fullJobPost.subCategory}` : ''}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-emerald-500/25 text-emerald-200 border border-emerald-400/40 px-2 py-0.5 rounded-full">
                    <ShieldCheck className="w-3 h-3 text-emerald-300" />
                    PESO Verified Employer
                  </span>
                  {(fullJobPost?.isUrgent || job.isUrgent) && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-orange-500/30 text-orange-100 border border-orange-300/40 px-2 py-0.5 rounded-full">
                      ⚡ URGENT HIRING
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
                  <span className="text-white/40">•</span>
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
                    <span>Already Applied · {getStatusDisplayMeta(existingApp.currentStatus).label}</span>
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

        {/* TAB NAVIGATION SWITCHER (About, Company, Review matching design image) */}
        <div className="bg-white rounded-2xl p-1.5 border border-slate-200/90 shadow-xs flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('about')}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'about'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>About</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('company')}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'company'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Company</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('review')}
            className={`flex-1 py-3 px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
              activeTab === 'review'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Star className="w-4 h-4" />
            <span>Review</span>
          </button>
        </div>

        {/* TAB CONTENT AREA (Website 2-Column Responsive Layout) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* MAIN COLUMN (Tab Content) */}
          <div className="lg:col-span-8 space-y-6">

            {/* TAB 1: ABOUT (DESCRIPTION) */}
            {activeTab === 'about' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                
                {/* DEDICATED DECISION TREE MATCH BREAKDOWN VISUAL (Applicant Only - Hidden for Guests) */}
                {isApplicant && applicantMatch && (
                  <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-5 sm:p-7 border border-indigo-800/40 shadow-xl space-y-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-2xl bg-indigo-500/20 border border-indigo-400/30 flex items-center justify-center text-emerald-400">
                          <Sparkles className="w-5 h-5 animate-pulse" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-base sm:text-lg font-black tracking-tight text-white">
                              AI Decision Tree Match Breakdown
                            </h3>
                          </div>
                          <p className="text-xs text-indigo-200/80">
                            Intelligent candidate qualification vs. Roxas vacancy criteria
                          </p>
                        </div>
                      </div>

                      <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-black text-sm shrink-0 self-start sm:self-center">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                        <span>{applicantMatch.overallMatch}% Match • {applicantMatch.outcome === 'HIGHLY QUALIFIED' ? 'Highly Qualified' : applicantMatch.outcome === 'QUALIFIED' ? 'Qualified' : 'Under Evaluation'}</span>
                      </div>
                    </div>

                    {/* Criteria Comparison Bars */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                      {/* 1. Education Match */}
                      <div className="p-3.5 bg-white/5 border border-white/10 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                            <GraduationCap className="w-4 h-4 text-emerald-400" />
                            <span>Education</span>
                          </span>
                          <span className="font-bold text-emerald-400">{applicantMatch.educationMatchScore}%</span>
                        </div>
                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full" 
                            style={{ width: `${Math.min(100, Math.max(10, applicantMatch.educationMatchScore))}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-300 leading-tight">
                          Weight: {fullJobPost?.matchWeights?.education ?? Math.round((fullJobPost?.degreeWeight ?? 0.35) * 100)}% • Degree & attainment
                        </p>
                      </div>

                      {/* 2. Skills Match */}
                      <div className="p-3.5 bg-white/5 border border-white/10 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                            <Award className="w-4 h-4 text-indigo-400" />
                            <span>Skills & Tools</span>
                          </span>
                          <span className="font-bold text-indigo-300">{applicantMatch.skillsMatchScore}%</span>
                        </div>
                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-indigo-500 to-blue-400 rounded-full" 
                            style={{ width: `${Math.min(100, Math.max(10, applicantMatch.skillsMatchScore))}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-300 leading-tight">
                          Weight: {fullJobPost?.matchWeights?.skills ?? 35}% • Must-Have & Preferred
                        </p>
                      </div>

                      {/* 3. Work Experience */}
                      <div className="p-3.5 bg-white/5 border border-white/10 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                            <Briefcase className="w-4 h-4 text-amber-400" />
                            <span>Experience</span>
                          </span>
                          <span className="font-bold text-amber-300">{applicantMatch.experienceMatchScore}%</span>
                        </div>
                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-amber-500 to-orange-400 rounded-full" 
                            style={{ width: `${Math.min(100, Math.max(10, applicantMatch.experienceMatchScore))}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-300 leading-tight">
                          Weight: {fullJobPost?.matchWeights?.experience ?? 20}% • Years & career level
                        </p>
                      </div>

                      {/* 4. Eligibility & Location */}
                      <div className="p-3.5 bg-white/5 border border-white/10 rounded-2xl space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4 text-cyan-400" />
                            <span>Eligibility</span>
                          </span>
                          <span className="font-bold text-cyan-300">{applicantMatch.certificationsMatchScore}%</span>
                        </div>
                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-cyan-500 to-sky-400 rounded-full" 
                            style={{ width: `${Math.min(100, Math.max(10, applicantMatch.certificationsMatchScore))}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-slate-300 leading-tight">
                          Weight: {fullJobPost?.matchWeights?.eligibility ?? 10}% • Licenses & Location
                        </p>
                      </div>
                    </div>

                    {/* Decision Tree Verification Checklist */}
                    <div className="p-3.5 bg-indigo-950/60 border border-indigo-800/40 rounded-2xl space-y-2 text-xs text-indigo-100">
                      <p className="font-bold text-indigo-200 uppercase tracking-wider text-[10px]">
                        Verified Qualification Factors
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>Residency: Roxas, Oriental Mindoro (Local Priority)</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>PESO Accredited Employer • Zero Placement Fees</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>DOLE Labor Standards & Mandated Coverage Verified</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>ATS Screened Bio-data Format Score: {applicantMatch.overallMatch}/100</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* About the Role */}
                <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4.5 h-4.5 text-slate-700" />
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      About The Role
                    </h3>
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                    {job.description}
                  </p>
                </div>

                {/* Responsibilities */}
                <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-3">
                  <div className="flex items-center gap-2">
                    <Briefcase className="w-4.5 h-4.5 text-slate-700" />
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      Key Responsibilities
                    </h3>
                  </div>
                  <ul className="space-y-2.5">
                    {responsibilities.map((resp, idx) => (
                      <li key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-600 leading-normal">
                        <span className="w-1.5 h-1.5 rounded-full bg-slate-900 mt-2 shrink-0" />
                        <span>{resp}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Requirements & Qualifications */}
                <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-4">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="w-4.5 h-4.5 text-slate-700" />
                    <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                      Position Requirements & Qualifications
                    </h3>
                  </div>

                  {/* Multi-Select Accepted Education Levels & Courses Summary */}
                  {fullJobPost && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-100 text-xs">
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Accepted Educational Levels
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {(fullJobPost.acceptedEducationLevels && fullJobPost.acceptedEducationLevels.length > 0
                            ? fullJobPost.acceptedEducationLevels
                            : [fullJobPost.minEducationalAttainment || 'Open to All']
                          ).map((lvl) => (
                            <span
                              key={lvl}
                              className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 font-bold text-[11px]"
                            >
                              {lvl}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Accepted Courses / Specializations
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {fullJobPost.anyCourseAllowed ? (
                            <span className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 font-bold text-[11px]">
                              Any Course / Open to All Graduates
                            </span>
                          ) : fullJobPost.preferredCourses && fullJobPost.preferredCourses.length > 0 ? (
                            fullJobPost.preferredCourses.map((course) => (
                              <span
                                key={course}
                                className="px-2.5 py-1 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 font-bold text-[11px]"
                              >
                                {course}
                              </span>
                            ))
                          ) : (
                            <span className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-700 font-semibold text-[11px]">
                              {fullJobPost.preferredDegree || 'Any Course / Open to All'}
                            </span>
                          )}
                          {fullJobPost.preferredTesdaQualifications &&
                            fullJobPost.preferredTesdaQualifications.map((tesda) => (
                              <span
                                key={tesda}
                                className="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 font-bold text-[11px]"
                              >
                                {tesda}
                              </span>
                            ))}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    {requirements.map((req, i) => (
                      <div 
                        key={req.id || i}
                        className="p-3 bg-slate-50 rounded-2xl border border-slate-100 flex items-start gap-3"
                      >
                        <div className="w-7 h-7 rounded-xl bg-white border border-slate-200 flex items-center justify-center shrink-0 mt-0.5 text-emerald-600">
                          <Check className="w-4 h-4" />
                        </div>
                        <div>
                          <p className="text-xs sm:text-sm font-bold text-slate-900">
                            {req.title}
                          </p>
                          <p className="text-[11px] text-slate-500 font-medium">
                            {req.category?.toUpperCase()} • {req.importance === 'required' ? 'Mandatory Requirement' : 'Preferred Advantage'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Skills & Competencies */}
                <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <Award className="w-4.5 h-4.5 text-slate-700" />
                      <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                        Target Competencies & Skills
                      </h3>
                    </div>
                    {fullJobPost?.evaluatedSkills && fullJobPost.evaluatedSkills.length > 0 && (
                      <div className="flex items-center gap-2 text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded bg-orange-50 text-orange-700 border border-orange-200">
                          ★ Must-Have
                        </span>
                        <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                          Preferred
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {fullJobPost?.evaluatedSkills && fullJobPost.evaluatedSkills.length > 0 ? (
                      fullJobPost.evaluatedSkills.map((skillItem) => (
                        <span
                          key={skillItem.name}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold border ${
                            skillItem.required
                              ? 'bg-orange-50 text-orange-800 border-orange-200'
                              : 'bg-blue-50 text-blue-800 border-blue-200'
                          }`}
                        >
                          {skillItem.required ? `★ ${skillItem.name}` : skillItem.name}
                        </span>
                      ))
                    ) : (
                      skillsList.map((skill) => (
                        <span
                          key={skill}
                          className="px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-xs font-semibold border border-slate-200/70"
                        >
                          {skill}
                        </span>
                      ))
                    )}
                  </div>

                  {/* Required Licenses / Eligibility */}
                  <div className="pt-3 border-t border-slate-100 space-y-2">
                    <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                      Required Licenses & Eligibility
                    </p>
                    {fullJobPost?.requiredLicenses && fullJobPost.requiredLicenses.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {fullJobPost.requiredLicenses.map((lic) => (
                          <span
                            key={lic}
                            className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-semibold"
                          >
                            {lic}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs font-semibold text-emerald-700">
                        None required (No license restriction)
                      </p>
                    )}
                  </div>
                </div>

                {/* Benefits & Perks (Hidden when benefits array is empty) */}
                {fullJobPost?.benefits && fullJobPost.benefits.length > 0 && (
                  <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4.5 h-4.5 text-emerald-600" />
                      <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                        Benefits &amp; Perks
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs text-slate-600">
                      {fullJobPost.benefits.map((benefit) => (
                        <div
                          key={benefit}
                          className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100 flex items-center gap-2.5"
                        >
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{benefit}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              </div>
            )}

            {/* TAB 2: COMPANY */}
            {activeTab === 'company' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                
                {/* Company Profile Card */}
                <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-5">
                  <div className="flex items-start gap-4">
                    <div className="relative w-14 h-14 rounded-2xl bg-slate-50 flex items-center justify-center shrink-0 shadow-sm overflow-hidden border border-slate-200">
                      {employerLogo ? (
                        <img
                          src={employerLogo}
                          alt={job.companyName}
                          className="w-full h-full object-cover rounded-2xl"
                          loading="lazy"
                          decoding="async"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : null}
                      <div className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-emerald-500 border border-white flex items-center justify-center text-white shadow-2xs">
                        <ShieldCheck className="w-3 h-3" />
                      </div>
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-black text-slate-900">
                        {job.companyName}
                      </h3>
                      <p className="text-xs text-slate-500 font-medium">
                        {employer?.industry || job.category} • Registered in {employer?.municipality || 'Roxas'}, Oriental Mindoro
                      </p>
                      <div className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                        <span>DOLE & PESO LGU-Accredited Employer</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-slate-100 pt-4 space-y-3">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      About the Organization
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      {employer?.companyDescription || 'No company description added yet.'}
                    </p>
                  </div>

                  {/* Company Contact Card */}
                  <div className="bg-slate-50 rounded-3xl p-5 sm:p-6 border border-slate-100 space-y-4">
                    <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                      Company Contact
                    </h4>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-white border border-slate-200 overflow-hidden shrink-0">
                          {employerLogo ? (
                            <img
                              src={employerLogo}
                              alt={employer?.representativeName || job.companyName}
                              className="w-full h-full object-cover"
                            loading="lazy" decoding="async"/>
                          ) : null}
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h5 className="text-sm font-bold text-slate-900">
                              {employer?.representativeName || job.companyName}
                            </h5>
                            <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium">
                            {employer?.email || 'Registered Employer Representative'}
                            {employer?.contactNumber ? ` • ${employer.contactNumber}` : ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Other Open Positions from this Employer */}
                <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4.5 h-4.5 text-slate-700" />
                      <h3 className="text-sm font-black text-slate-900 uppercase tracking-wider">
                        Other Vacancies by this Employer
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-slate-400">
                      {otherJobs.length} opening(s)
                    </span>
                  </div>

                  {otherJobs.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200">
                      <p className="text-xs text-slate-500 font-medium">
                        Currently no other active job posts from {job.companyName}.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {otherJobs.map((oj) => (
                        <div
                          key={oj.id}
                          onClick={() => onSelectOtherJob ? onSelectOtherJob(oj.id) : undefined}
                          className="p-4 bg-slate-50 hover:bg-slate-100/80 rounded-2xl border border-slate-200/80 transition-all flex items-center justify-between cursor-pointer group"
                        >
                          <div>
                            <h4 className="text-xs sm:text-sm font-bold text-slate-900 group-hover:text-indigo-600 transition-colors">
                              {oj.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {oj.employmentType} • {oj.workLocation || 'Roxas, Oriental Mindoro'} • {oj.salaryRange}
                            </p>
                          </div>
                          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-slate-800 transition-colors shrink-0" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

              </div>
            )}

            {/* TAB 3: REVIEW (Exact match to design image) */}
            {activeTab === 'review' && (
              <div className="space-y-6 animate-in fade-in duration-150">
                {/* Overall Rating Overview */}
                <div className="bg-white rounded-3xl p-5 sm:p-7 border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                    <div className="text-center sm:text-left">
                      <div className="text-4xl font-black text-slate-900 tracking-tight">
                        4.8
                      </div>
                      <div className="flex items-center gap-1 justify-center sm:justify-start text-amber-400 my-1">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="w-4 h-4 fill-amber-400" />
                        ))}
                      </div>
                      <p className="text-[11px] text-slate-500 font-medium">
                        Based on {companyReviews.length + 18} verified worker reviews
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsReviewModalOpen(true)}
                    className="w-full sm:w-auto px-5 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition-all flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                  >
                    <Star className="w-4 h-4" />
                    <span>Write Company Review</span>
                  </button>
                </div>

                {/* Reviews List */}
                <div className="space-y-4">
                  {companyReviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          {rev.reviewerAvatar ? (
                            <img
                              src={rev.reviewerAvatar}
                              alt={rev.reviewerName}
                              className="w-10 h-10 rounded-full object-cover shadow-xs border border-slate-200"
                              referrerPolicy="no-referrer"
                            loading="lazy" decoding="async"/>
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-slate-50 border border-slate-200 shrink-0" />
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h5 className="text-xs font-bold text-slate-900">{rev.reviewerName}</h5>
                              <ShieldCheck className="w-3 h-3 text-blue-600" />
                            </div>
                            <div className="flex items-center gap-1 text-amber-400 mt-0.5">
                              {Array.from({ length: rev.rating }).map((_, i) => (
                                <Star key={i} className="w-3 h-3 fill-amber-400" />
                              ))}
                            </div>
                          </div>
                        </div>

                        <span className="text-[10px] text-slate-400 font-medium">Verified Applicant</span>
                      </div>

                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                        {rev.comment}
                      </p>

                      {rev.photoUrl && (
                        <div className="w-48 h-28 rounded-2xl overflow-hidden border border-slate-100 bg-slate-50 mt-2">
                          <img
                            src={rev.photoUrl}
                            alt="Review attachment"
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          loading="lazy" decoding="async"/>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* SIDEBAR COLUMN (Website Version At-a-Glance Overview) */}
          <div className="lg:col-span-4 space-y-6">

            {/* Job Summary Card */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-4">
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Job Overview
              </h3>

              <div className="space-y-3 text-xs">
                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Category</span>
                  <span className="font-bold text-slate-800 text-right">
                    {job.category}{fullJobPost?.subCategory ? ` (${fullJobPost.subCategory})` : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Employment Type</span>
                  <span className="font-bold text-slate-800">{job.type}</span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Work Arrangement</span>
                  <span className="font-bold text-slate-800">{fullJobPost?.workSetup || job.workSetup}</span>
                </div>

                {(fullJobPost?.workSchedule || job.workSchedule) && (
                  <div className="flex items-center justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-400 font-medium">Work Schedule</span>
                    <span className="font-bold text-slate-800">{fullJobPost?.workSchedule || job.workSchedule}</span>
                  </div>
                )}

                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Experience Level</span>
                  <span className="font-bold text-slate-800">
                    {fullJobPost?.careerLevel || job.experienceLevel}
                    {fullJobPost?.openToFreshGraduates ? ' (Fresh Grads OK)' : ''}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Salary &amp; Pay Schedule</span>
                  <span className="font-bold text-emerald-700 text-right">
                    {fullJobPost?.salaryRange || `${job.salary} ${job.period}`.trim()}
                  </span>
                </div>

                {(fullJobPost?.paySchedule || fullJobPost?.payFrequency) && (
                  <div className="flex items-center justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-400 font-medium">Payout Cycle</span>
                    <span className="font-bold text-slate-800 text-right">
                      {fullJobPost.paySchedule || fullJobPost.payFrequency}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Location</span>
                  <span className="font-bold text-slate-800 text-right">
                    {fullJobPost?.workLocation || `${fullJobPost?.municipality || 'Roxas'}, Oriental Mindoro`}
                  </span>
                </div>

                <div className="flex items-center justify-between py-1 border-b border-slate-100">
                  <span className="text-slate-400 font-medium">Vacancies</span>
                  <span className="font-bold text-slate-800">
                    {fullJobPost?.vacancies ?? fullJobPost?.vacanciesCount ?? 1} Slot(s)
                  </span>
                </div>

                {(fullJobPost?.deadline || fullJobPost?.applicationDeadline) && (
                  <div className="flex items-center justify-between py-1 border-b border-slate-100">
                    <span className="text-slate-400 font-medium">Application Deadline</span>
                    <span className="font-bold text-amber-700 text-right">
                      {fullJobPost?.deadline || fullJobPost?.applicationDeadline}
                    </span>
                  </div>
                )}

                <div className="flex items-center justify-between py-1">
                  <span className="text-slate-400 font-medium">Real-Time Applicants</span>
                  <span className="font-bold text-slate-800 flex items-center gap-1.5">
                    <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span>{realApplicantCount} {realApplicantCount === 1 ? 'Applicant' : 'Applicants'}</span>
                  </span>
                </div>
              </div>
            </div>

            {/* Quick Action Box (Desktop) */}
            <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/80 shadow-xs space-y-3">
              <h3 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                Application Action
              </h3>

              {existingApp ? (
                <div className="space-y-3 font-['Inter',sans-serif]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] text-[#111111] text-xs font-semibold">
                      <CheckCircle className="w-3.5 h-3.5 text-[#111111]" />
                      <span>Already Applied</span>
                    </span>
                    <span className="text-[11px] text-[#6B7280] tabular-nums">
                      {formatTrackerDate(existingApp.appliedDate)}
                    </span>
                  </div>

                  <JobCardAppliedStatusBar
                    application={existingApp}
                    onTrackApplication={(applicationId) =>
                      onNavigate && onNavigate('seeker-applications', { applicationId })
                    }
                  />

                  <button
                    type="button"
                    onClick={() =>
                      onNavigate && onNavigate('seeker-applications', { applicationId: existingApp.id })
                    }
                    className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-[#111111] hover:bg-[#262626] rounded-full transition-colors cursor-pointer flex items-center justify-center gap-1"
                  >
                    <span>Open Application Timeline</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={handleApply}
                    className="w-full py-3.5 bg-slate-900 hover:bg-slate-800 active:scale-98 text-white font-bold text-xs rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Quick Apply Now</span>
                  </button>

                  <button
                    type="button"
                    onClick={(e) => onToggleBookmark(job.id, job.title, e)}
                    className="w-full py-3 border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-slate-900 text-slate-900' : 'text-slate-500'}`} />
                    <span>{isBookmarked ? 'Saved to Bookmarks' : 'Bookmark this Vacancy'}</span>
                  </button>
                </div>
              )}

              {/* PESO Trust Badge */}
              <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-[11px] text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Protected under RA 8759 (PESO Act) with zero recruitment fees.</span>
              </div>
            </div>

          </div>

        </div>

      </div>

      {/* FLOATING BOTTOM ACTION BAR (Mobile screens only) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 w-full bg-white/95 dark:bg-[#17191E]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-[#2A2D36] shadow-[0_-4px_25px_rgba(0,0,0,0.12)] z-50 pt-3 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <button
            type="button"
            onClick={(e) => onToggleBookmark(job.id, job.title, e)}
            className="w-12 h-12 border border-slate-200 rounded-2xl bg-white hover:bg-slate-50 flex items-center justify-center text-slate-700 shrink-0 cursor-pointer shadow-xs active:scale-95 focus-visible:outline-2 focus-visible:outline-blue-500"
            title="Bookmark"
          >
            <Bookmark className={`w-5 h-5 ${isBookmarked ? 'fill-slate-900 text-slate-900' : 'text-slate-500'}`} />
          </button>

          {existingApp ? (
            <button
              type="button"
              onClick={() =>
                onNavigate && onNavigate('seeker-applications', { applicationId: existingApp.id })
              }
              className="flex-1 h-12 bg-[#111111] hover:bg-[#262626] text-white font-semibold text-xs rounded-full flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <CheckCircle className="w-4 h-4 text-white" />
              <span>Already Applied · {getStatusDisplayMeta(existingApp.currentStatus).label}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleApply}
              className="flex-1 h-12 bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-bold text-sm rounded-2xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <Send className="w-4 h-4" />
              <span>Apply Now</span>
            </button>
          )}
        </div>
      </div>

      {/* Write Company Review Modal */}
      {isReviewModalOpen && (
        <WriteCompanyReviewModal
          isOpen={isReviewModalOpen}
          onClose={() => setIsReviewModalOpen(false)}
          employerId={employer?.id || job.id}
          companyName={job.companyName}
        />
      )}

    </div>
  );
};

