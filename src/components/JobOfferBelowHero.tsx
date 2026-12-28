import React, { useState } from 'react';
import {
  Banknote,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle,
  CheckCircle2,
  Globe,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { EmployerProfile, JobPost, Application } from '../types';

function formatAppStatusLabel(status?: string): string {
  const s = String(status || 'submitted').replace(/_/g, ' ');
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatSalaryClean(raw?: string): string {
  const str = String(raw || 'Negotiable').trim();
  if (!str) return 'Negotiable';
  return str
    .replace(/(\/month)(\s*\/month)+/gi, '/month')
    .replace(/(\/mo)(\s*\/mo)+/gi, '/mo')
    .replace(/(\/day)(\s*\/day)+/gi, '/day');
}

export interface JobOfferBelowHeroProps {
  job: any;
  fullJobPost?: JobPost;
  employer?: EmployerProfile;
  employerLogo?: string;
  otherJobs: JobPost[];
  isApplicant: boolean;
  applicantMatch: any;
  existingApp?: Application | null;
  realApplicantCount: number;
  onApply: (e?: React.MouseEvent) => void;
  onNavigate?: (view: string, params?: any) => void;
  onSelectOtherJob?: (jobId: string) => void;
}

export const JobOfferBelowHero: React.FC<JobOfferBelowHeroProps> = ({
  job,
  fullJobPost,
  employer,
  employerLogo,
  otherJobs,
  isApplicant,
  applicantMatch,
  existingApp,
  realApplicantCount,
  onApply,
  onNavigate,
  onSelectOtherJob,
}) => {
  const [activeTab, setActiveTab] = useState<'about' | 'company'>('about');
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [companyLogoErr, setCompanyLogoErr] = useState(false);

  const primarySalary = formatSalaryClean(
    job.salaryRange || fullJobPost?.salaryRange || job.salary || 'Negotiable'
  );
  const monthlySubline =
    fullJobPost?.monthlyEquivalentSalary ||
    (job.salaryRange && job.salaryRange.includes('/day') && fullJobPost?.salaryMax
      ? `₱${Number(fullJobPost.salaryMax).toLocaleString()}/mo`
      : '');

  const jobType = job.employmentType || fullJobPost?.employmentType || 'Full-time';
  const workModel =
    job.workArrangement || fullJobPost?.workArrangement || 'On-site';
  const expLevel =
    job.experienceLevel || fullJobPost?.experienceLevel || 'Entry Level';

  const descriptionText = (
    job.description ||
    fullJobPost?.description ||
    ''
  ).trim();
  const isLongDesc = descriptionText.length > 240;

  const responsibilities: string[] = Array.isArray(job.responsibilities)
    ? job.responsibilities
    : Array.isArray(fullJobPost?.responsibilities)
    ? fullJobPost.responsibilities
    : [];

  const requiredSkills: string[] = Array.isArray(fullJobPost?.requiredSkills)
    ? fullJobPost.requiredSkills
    : Array.isArray(job.skills)
    ? job.skills
    : [];

  const eduLevels: string[] = Array.isArray(fullJobPost?.acceptedEducationLevels)
    ? fullJobPost.acceptedEducationLevels
    : fullJobPost?.educationRequirement
    ? [fullJobPost.educationRequirement]
    : [];

  const courses: string[] = Array.isArray(fullJobPost?.acceptedCourses)
    ? fullJobPost.acceptedCourses
    : [];

  const perks: string[] = Array.isArray(fullJobPost?.benefits)
    ? fullJobPost.benefits
    : Array.isArray(job.benefits)
    ? job.benefits
    : [];

  const formattedDeadline = (() => {
    const raw = fullJobPost?.applicationDeadline || job.deadline;
    if (!raw) return 'Open until filled';
    const d = new Date(raw);
    if (Number.isNaN(d.getTime())) return String(raw);
    return d.toLocaleDateString('en-US', {
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    });
  })();

  const matchScore = Math.round(applicantMatch?.overallScore ?? applicantMatch?.score ?? 0);
  const eduScore = Math.round(applicantMatch?.breakdown?.educationScore ?? applicantMatch?.educationScore ?? 0);
  const skillsScore = Math.round(applicantMatch?.breakdown?.skillsScore ?? applicantMatch?.skillsScore ?? 0);
  const expScore = Math.round(applicantMatch?.breakdown?.experienceScore ?? applicantMatch?.experienceScore ?? 0);
  const eligScore = Math.round(applicantMatch?.breakdown?.eligibilityScore ?? applicantMatch?.eligibilityScore ?? 0);

  return (
    <>
      <div className="space-y-5 pb-28 md:pb-12">
        {/* 1. Minimalist Underline Tab Switcher (About | Company ONLY) */}
        <div
          role="tablist"
          aria-label="Job offer sections"
          className="border-b border-slate-200 dark:border-white/10 grid grid-cols-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'about'}
            onClick={() => setActiveTab('about')}
            className={`relative min-h-[48px] py-3 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'about'
                ? 'text-[#0B5FFF] dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            About
            {activeTab === 'about' && (
              <span className="absolute bottom-0 left-4 right-4 h-[3px] rounded-full bg-[#0B5FFF] dark:bg-blue-400" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'company'}
            onClick={() => setActiveTab('company')}
            className={`relative min-h-[48px] py-3 text-sm font-bold transition-colors cursor-pointer ${
              activeTab === 'company'
                ? 'text-[#0B5FFF] dark:text-blue-400'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Company
            {activeTab === 'company' && (
              <span className="absolute bottom-0 left-4 right-4 h-[3px] rounded-full bg-[#0B5FFF] dark:bg-blue-400" />
            )}
          </button>
        </div>

        {/* 3. TAB 1: ABOUT */}
        {activeTab === 'about' ? (
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-7 dark:bg-slate-900 dark:border-white/10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
              {/* Main Editorial Reading Column */}
              <div className="lg:col-span-8 space-y-5 min-w-0">
                {/* About this Job */}
                <section>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    About this Job
                  </h2>
                  <p
                    className={`mt-2 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line ${
                      isLongDesc && !isDescriptionExpanded ? 'line-clamp-4' : ''
                    }`}
                  >
                    {descriptionText || 'No job overview provided yet.'}
                  </p>
                  {isLongDesc && (
                    <button
                      type="button"
                      onClick={() => setIsDescriptionExpanded((prev) => !prev)}
                      className="mt-1.5 text-sm font-semibold text-[#0B5FFF] dark:text-blue-400 hover:underline cursor-pointer"
                    >
                      {isDescriptionExpanded ? 'Show less' : 'Read more'}
                    </button>
                  )}
                </section>

                {/* Key Responsibilities */}
                {responsibilities.length > 0 && (
                  <>
                    <hr className="border-slate-100 dark:border-white/10" />
                    <section>
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                        Job Description &amp; Responsibilities
                      </h2>
                      <ul className="mt-2.5 space-y-2.5 list-disc pl-5 text-sm sm:text-[15px] leading-relaxed text-slate-600 dark:text-slate-300">
                        {responsibilities.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </section>
                  </>
                )}

                {/* Requirements & Qualifications */}
                <hr className="border-slate-100 dark:border-white/10" />
                <section className="space-y-4">
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    Requirements &amp; Qualifications
                  </h2>

                  {eduLevels.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Education Level(s)
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {eduLevels.map((lvl) => (
                          <span
                            key={lvl}
                            className="px-3 py-1 rounded-full border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs font-semibold text-slate-700 dark:text-slate-200"
                          >
                            {lvl}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {courses.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Course / Specialization
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {courses.map((c) => (
                          <span
                            key={c}
                            className="px-3 py-1 rounded-full border border-blue-200/80 dark:border-blue-500/30 bg-blue-50/70 dark:bg-blue-500/10 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {requiredSkills.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Skills, Tools &amp; Certifications
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {requiredSkills.map((sk) => (
                          <span
                            key={sk}
                            className="px-3 py-1 rounded-full border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 text-xs font-medium text-slate-700 dark:text-slate-200"
                          >
                            {sk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {perks.length > 0 && (
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                        Perks &amp; Benefits
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {perks.map((perk) => (
                          <span
                            key={perk}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-xs font-semibold text-emerald-700 dark:text-emerald-300"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {perk}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </section>
              </div>

              {/* Slim Right Summary Column */}
              <div className="lg:col-span-4 space-y-4">
                {/* Theme-Matched Light & Dark Match Breakdown Card */}
                {isApplicant && applicantMatch && (
                  <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-4 sm:p-5 dark:bg-white/[0.04] dark:border-white/10 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Sparkles className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" />
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                          Match Breakdown
                        </h3>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30 text-xs font-bold tabular-nums shrink-0">
                        {matchScore}% Match
                      </span>
                    </div>

                    <div className="space-y-3">
                      {[
                        { label: 'Education', weight: '35%', pct: eduScore, bar: 'bg-emerald-500 dark:bg-emerald-400' },
                        { label: 'Skills & Tools', weight: '35%', pct: skillsScore, bar: 'bg-[#0B5FFF] dark:bg-blue-400' },
                        { label: 'Experience', weight: '20%', pct: expScore, bar: 'bg-[#0B5FFF] dark:bg-blue-400' },
                        { label: 'Eligibility', weight: '10%', pct: eligScore, bar: 'bg-slate-500 dark:bg-slate-400' },
                      ].map((row) => (
                        <div key={row.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              {row.label}{' '}
                              <span className="font-normal text-slate-400">({row.weight})</span>
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                              {row.pct}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${row.bar}`}
                              style={{ width: `${Math.min(100, Math.max(0, row.pct))}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="pt-3 border-t border-slate-200/80 dark:border-white/10 space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Verified Qualification Factors
                      </p>
                      {[
                        'Local Residency Priority (Roxas)',
                        'PESO Accredited Employer · Zero Fees',
                        'DOLE Labor Standards Compliant',
                      ].map((factor) => (
                        <div key={factor} className="flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399] shrink-0" />
                          <span>{factor}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Compact Non-Duplicated Vacancy Details Card */}
                <div className="bg-slate-50/90 border border-slate-200 rounded-2xl p-4 sm:p-5 dark:bg-white/[0.04] dark:border-white/10 space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Vacancy Details
                  </h3>
                  <dl className="divide-y divide-slate-200/70 dark:divide-white/10 text-xs">
                    <div className="py-2 flex items-center justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Open Slots</dt>
                      <dd className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {fullJobPost?.slots || job.slots || 1} Slot(s)
                      </dd>
                    </div>
                    <div className="py-2 flex items-center justify-between gap-2">
                      <dt className="text-slate-500 dark:text-slate-400">Application Deadline</dt>
                      <dd className="font-semibold text-slate-900 dark:text-white">
                        {formattedDeadline}
                      </dd>
                    </div>
                    {monthlySubline && (
                      <div className="py-2 flex items-center justify-between gap-2">
                        <dt className="text-slate-500 dark:text-slate-400">Est. Monthly Equivalent</dt>
                        <dd className="font-semibold text-slate-900 dark:text-white tabular-nums">
                          {monthlySubline}
                        </dd>
                      </div>
                    )}
                  </dl>
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                    <ShieldCheck className="w-4 h-4 text-[#059669] dark:text-[#34D399] shrink-0 mt-0.5" />
                    <span>Protected under RA 8759 (PESO Act) with zero placement fees.</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* 4. TAB 2: COMPANY */
          <div className="rounded-2xl bg-white border border-slate-200/80 p-5 sm:p-7 dark:bg-slate-900 dark:border-white/10 space-y-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 overflow-hidden shrink-0">
                {employerLogo && !companyLogoErr ? (
                  <img
                    src={employerLogo}
                    alt={employer?.companyName || job.companyName}
                    onError={() => setCompanyLogoErr(true)}
                    className="w-full h-full object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white uppercase">
                    {employer?.companyName || job.companyName}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30 text-[11px] font-semibold">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    PESO-Verified
                  </span>
                </div>
                {employer?.industry && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                    {employer.industry}
                  </p>
                )}
              </div>
            </div>

            <hr className="border-slate-100 dark:border-white/10" />

            <section>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-1.5">
                About the Company
              </h3>
              <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line">
                {employer?.companyDescription ||
                  'This PESO-verified employer in Roxas, Oriental Mindoro has not added a company overview yet.'}
              </p>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Location &amp; Contact
              </h3>
              <div className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" />
                  <span>{employer?.address || job.location || 'Roxas, Oriental Mindoro'}</span>
                </p>
                {employer?.contactNumber && (
                  <p className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" />
                    <span className="font-mono">{employer.contactNumber}</span>
                  </p>
                )}
                {employer?.website && (
                  <p className="flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400 shrink-0" />
                    <a
                      href={employer.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#0B5FFF] dark:text-blue-400 hover:underline truncate"
                    >
                      {employer.website}
                    </a>
                  </p>
                )}
              </div>
            </section>

            {otherJobs.length > 0 && (
              <>
                <hr className="border-slate-100 dark:border-white/10" />
                <section className="space-y-2.5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    Other Open Vacancies ({otherJobs.length})
                  </h3>
                  <div className="space-y-2">
                    {otherJobs.slice(0, 5).map((oj) => (
                      <button
                        key={oj.id}
                        type="button"
                        onClick={() => onSelectOtherJob?.(oj.id)}
                        className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/10 hover:border-[#0B5FFF]/40 bg-slate-50/50 dark:bg-white/[0.02] text-left flex items-center justify-between gap-3 transition-colors cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {oj.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {oj.employmentType} · {oj.workArrangement || 'On-site'}
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#0B5FFF] dark:text-blue-400 shrink-0">
                          {formatSalaryClean(oj.salaryRange || 'Negotiable')}
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </div>

      {/* 5. Sticky Bottom Pill Apply for Job Bar on Mobile (< 768px) */}
      <div className="md:hidden fixed bottom-0 inset-x-0 z-50 bg-white/95 dark:bg-slate-900/95 backdrop-blur border-t border-slate-200 dark:border-white/10 px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
        {existingApp ? (
          <button
            type="button"
            onClick={() =>
              onNavigate && onNavigate('seeker-applications', { applicationId: existingApp.id })
            }
            className="w-full rounded-full min-h-[52px] bg-emerald-50 border border-emerald-200 text-emerald-700 dark:bg-emerald-500/15 dark:border-emerald-400/30 dark:text-emerald-300 font-semibold text-base flex items-center justify-center gap-2 cursor-pointer"
          >
            <CheckCircle className="w-5 h-5" />
            <span>Applied · {formatAppStatusLabel(existingApp.currentStatus)}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onApply}
            className="w-full rounded-full min-h-[52px] bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] text-[#FFFFFF] font-semibold text-base shadow-sm transition-colors cursor-pointer"
          >
            Apply for Job
          </button>
        )}
      </div>
    </>
  );
};
