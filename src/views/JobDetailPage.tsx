import React from 'react';
import { useApp } from '../context/AppContext';
import { JobOfferView } from '../components/JobOfferView';
import { isJobVisibleToSeekers } from '../utils/routeGuards';

interface JobDetailPageProps {
  jobId: string;
  onNavigate: (view: string, params?: any) => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export const JobDetailPage: React.FC<JobDetailPageProps> = ({ jobId, onNavigate, onOpenAuth }) => {
  const { 
    jobPosts, 
    employers, 
    applications, 
    currentUser, 
    currentEmployerProfile,
    showToast,
    bookmarkedJobIds,
    toggleBookmarkJob,
    isJobBookmarked
  } = useApp();

  const toggleBookmark = (jId: string, jTitle: string) => {
    const wasBookmarked = isJobBookmarked(jId);
    toggleBookmarkJob(jId);
    showToast({
      title: wasBookmarked ? 'Removed from Bookmarks' : 'Saved to Bookmarks',
      message: wasBookmarked ? `"${jTitle}" was removed from your saved list.` : `"${jTitle}" has been saved to your bookmarks.`,
      type: wasBookmarked ? 'info' : 'success'
    });
  };

  const rawJob = jobPosts.find(j => j.id === jobId);
  const canViewUnverifiedJob = Boolean(
    rawJob &&
      (currentUser?.role === 'admin' ||
        (currentEmployerProfile && currentEmployerProfile.id === rawJob.employerId))
  );
  const job =
    rawJob && (canViewUnverifiedJob || isJobVisibleToSeekers(rawJob, employers))
      ? rawJob
      : undefined;

  if (!job) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-md shadow-sm">
          <h2 className="text-lg font-bold text-slate-800">Job Posting Not Found</h2>
          <p className="text-xs text-slate-500 mt-2">The requested vacancy may have been removed or closed.</p>
          <button
            onClick={() => onNavigate(currentUser?.role === 'job_seeker' ? 'seeker-dashboard' : 'jobs')}
            className="mt-4 px-4 py-2 bg-slate-900 text-white font-bold text-xs rounded-xl hover:bg-slate-800 transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-slate-900"
          >
            Back to Vacancies
          </button>
        </div>
      </div>
    );
  }

  const isRemote = job.workLocation?.toLowerCase().includes('remote');
  const isHybrid = job.workLocation?.toLowerCase().includes('hybrid');
  const workSetup: 'Remote' | 'On-site' | 'Hybrid' | 'Fieldwork' =
    job.workSetup || (isRemote ? 'Remote' : isHybrid ? 'Hybrid' : 'On-site');
  const initial = (job.companyName || 'J').charAt(0).toUpperCase();
  const employer = employers?.find(e => e.id === job.employerId || e.companyName.toLowerCase() === job.companyName.toLowerCase());

  const scheduleLabel = job.paySchedule || job.payFrequency || '';
  const hasScheduleInSalaryRange =
    Boolean(job.salaryRange) && job.salaryRange.includes('•');

  const payPeriod = hasScheduleInSalaryRange
    ? ''
    : scheduleLabel
    ? `• ${scheduleLabel}`
    : '/month';

  const rawSalary = (job.salaryRange || 'Negotiable')
    .replace(/\s*\/\s*(month|day|hour|project)\b/i, '')
    .trim();

  const eduTag =
    job.acceptedEducationLevels && job.acceptedEducationLevels.length > 0
      ? job.acceptedEducationLevels.length > 1
        ? `${job.acceptedEducationLevels[0]} +${job.acceptedEducationLevels.length - 1}`
        : job.acceptedEducationLevels[0]
      : job.preferredCourses && job.preferredCourses.length > 0
      ? job.preferredCourses[0]
      : job.preferredDegree?.split('/')[0]?.trim() || job.minEducationalAttainment || 'Open to All';

  const tags = [
    job.employmentType || 'Full-time',
    workSetup,
    ...(job.workSchedule ? [job.workSchedule] : []),
    eduTag
  ];

  const displayJob = {
    id: job.id,
    title: job.title,
    companyName: job.companyName,
    logoLetter: `${initial}.`,
    logoBg: 'bg-slate-800 text-white',
    logoUrl: job.companyLogo || employer?.logoUrl,
    location: job.workLocation || `${job.municipality || 'Roxas'}, Oriental Mindoro`,
    tags,
    applicantCount: applications.filter(a => a.jobId === job.id).length,
    salary: rawSalary,
    period:
      hasScheduleInSalaryRange ||
      ((job.salaryNegotiable ?? job.isSalaryNegotiable) && !job.minSalary && !job.maxSalary && !scheduleLabel)
        ? ''
        : payPeriod,
    category: job.category || 'General',
    description: job.description || '',
    type: job.employmentType || 'Full-time',
    workSetup,
    experienceLevel: job.careerLevel || (job.minExperienceYears >= 3 ? 'Mid-Senior Level' : 'Entry Level')
  };

  return (
    <JobOfferView
      job={displayJob}
      onBack={() => onNavigate(currentUser?.role === 'job_seeker' ? 'seeker-dashboard' : 'jobs')}
      onNavigate={onNavigate}
      isBookmarked={isJobBookmarked(job.id)}
      onToggleBookmark={toggleBookmark}
      onSelectOtherJob={(ojId) => onNavigate('job-detail', { jobId: ojId })}
    />
  );
};
