import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Application } from '../../types';
import { ApplicationStatusTracker } from '../../components/ApplicationStatusTracker';
import { InterviewDetailsModal } from '../../components/InterviewDetailsModal';
import { EmployerProfileModal } from '../../components/EmployerProfileModal';
import {
  getApplicationRefId,
  isHistoryStatus,
} from '../../utils/applicationStatusUtils';
import { Briefcase, Search, X } from 'lucide-react';

interface SeekerApplicationsPageProps {
  onNavigate: (view: string, params?: any) => void;
  params?: {
    applicationId?: string;
    highlightAppId?: string;
    justSubmitted?: boolean;
    [key: string]: any;
  };
}

export const SeekerApplicationsPage: React.FC<SeekerApplicationsPageProps> = ({
  onNavigate,
  params,
}) => {
  const {
    currentSeekerProfile,
    applications,
    jobPosts,
    employers,
    interviews,
    updateApplicationStatus,
    showToast,
  } = useApp();

  const [subTab, setSubTab] = useState<'active' | 'history'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [interviewModalAppId, setInterviewModalAppId] = useState<string | null>(null);
  const [selectedEmployerProfile, setSelectedEmployerProfile] = useState<{
    companyName?: string;
    employerId?: string;
  } | null>(null);
  const [focusedAppId, setFocusedAppId] = useState<string | null>(
    params?.applicationId || params?.highlightAppId || null
  );

  const myApps = useMemo(() => {
    if (!currentSeekerProfile) return [];
    return applications
      .filter((a) => a.jobSeekerId === currentSeekerProfile.id)
      .sort(
        (a, b) =>
          new Date(b.appliedDate || 0).getTime() - new Date(a.appliedDate || 0).getTime()
      );
  }, [applications, currentSeekerProfile]);

  const activeApps = useMemo(
    () => myApps.filter((a) => !isHistoryStatus(a.currentStatus)),
    [myApps]
  );
  const historyApps = useMemo(
    () => myApps.filter((a) => isHistoryStatus(a.currentStatus)),
    [myApps]
  );

  // Handle deep-linking from job card status bar or notifications
  useEffect(() => {
    const targetId = params?.applicationId || params?.highlightAppId;
    if (!targetId) return;
    const targetApp = myApps.find((a) => a.id === targetId);
    if (!targetApp) return;

    setFocusedAppId(targetId);
    setSubTab(isHistoryStatus(targetApp.currentStatus) ? 'history' : 'active');

    const timer = window.setTimeout(() => {
      const el = document.getElementById(`seeker-app-${targetId}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);

    return () => window.clearTimeout(timer);
  }, [params?.applicationId, params?.highlightAppId, myApps]);

  if (!currentSeekerProfile) return null;

  const listForTab = subTab === 'active' ? activeApps : historyApps;

  const filteredApps = listForTab.filter((app) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    const job = jobPosts.find((j) => j.id === app.jobId);
    const title = (job?.title || app.jobTitle || '').toLowerCase();
    const company = (job?.companyName || '').toLowerCase();
    const refId = getApplicationRefId(app).toLowerCase();
    return title.includes(q) || company.includes(q) || refId.includes(q);
  });

  const interviewModalApp: Application | undefined = interviewModalAppId
    ? myApps.find((a) => a.id === interviewModalAppId)
    : undefined;
  const interviewModalJob = interviewModalApp
    ? jobPosts.find((j) => j.id === interviewModalApp.jobId)
    : undefined;
  const interviewModalEmployer = interviewModalApp
    ? employers.find((e) => e.id === interviewModalApp.employerId)
    : undefined;
  const interviewModalRecord = interviewModalApp
    ? interviews.find(
        (i) => i.applicationId === interviewModalApp.id && i.status !== 'cancelled'
      )
    : undefined;

  const applicantFullName = `${currentSeekerProfile.firstName} ${currentSeekerProfile.lastName}`.trim();

  const handleConfirmInterview = (appId: string) => {
    updateApplicationStatus(
      appId,
      'interview_confirmed',
      'Applicant confirmed attendance for the scheduled interview.'
    );
    showToast({
      title: 'Schedule Confirmed',
      message: 'Your employer has been notified of your confirmation.',
      type: 'success',
    });
  };

  const handleRequestReschedule = (appId: string, reason: string) => {
    updateApplicationStatus(appId, 'reschedule_requested', reason);
    showToast({
      title: 'Reschedule Requested',
      message: 'Your reschedule note has been sent to the employer.',
      type: 'info',
    });
  };

  const handleAcceptOffer = (appId: string) => {
    updateApplicationStatus(
      appId,
      'offer_accepted',
      'Applicant accepted the job offer.'
    );
    showToast({
      title: 'Offer Accepted',
      message: 'The employer has been notified of your acceptance.',
      type: 'success',
    });
  };

  const handleDeclineOffer = (appId: string) => {
    updateApplicationStatus(
      appId,
      'offer_declined',
      'Applicant declined the job offer.'
    );
    showToast({
      title: 'Offer Declined',
      message: 'The application has been moved to History.',
      type: 'info',
    });
  };

  return (
    <div className="min-h-screen bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Minimal Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-[#111111] tracking-tight">
              Application Status
            </h1>
            <p className="text-xs text-[#6B7280] mt-1">
              Track live updates from submission to final decision.
            </p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('jobs')}
            className="self-start sm:self-auto px-4 py-2.5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Browse Vacancies
          </button>
        </header>

        {/* Active / History Sub-Tabs + Search Bar */}
        <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-3.5 sm:p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Segmented Sub-Tabs */}
          <div
            role="tablist"
            aria-label="Application status tabs"
            className="inline-flex items-center p-1 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] self-start"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'active'}
              onClick={() => setSubTab('active')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                subTab === 'active'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#6B7280] hover:text-[#111111]'
              }`}
            >
              Active ({activeApps.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'history'}
              onClick={() => setSubTab('history')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                subTab === 'history'
                  ? 'bg-[#111111] text-white'
                  : 'text-[#6B7280] hover:text-[#111111]'
              }`}
            >
              History ({historyApps.length})
            </button>
          </div>

          {/* Minimal Search Input */}
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              aria-label="Search applications by job title, company, or reference number"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search role, company, or #APP ID..."
              className="w-full pl-9 pr-8 py-2 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-xs text-[#111111] placeholder:text-[#6B7280] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B7280] hover:text-[#111111] cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Applications List */}
        {filteredApps.length === 0 ? (
          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] px-6 py-14 text-center space-y-3">
            <div className="w-11 h-11 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] flex items-center justify-center mx-auto text-[#6B7280]">
              <Briefcase className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-[#111111]">
                {searchQuery
                  ? 'No matching applications'
                  : subTab === 'active'
                  ? 'No active applications yet'
                  : 'No completed applications yet'}
              </h2>
              <p className="text-xs text-[#6B7280] max-w-sm mx-auto leading-relaxed">
                {searchQuery
                  ? 'Try another job title, company name, or application ID.'
                  : subTab === 'active'
                  ? 'When you apply for a vacancy, its live stage-by-stage timeline will appear here.'
                  : 'Completed applications such as Hired or Not Selected will be archived here.'}
              </p>
            </div>
            {!searchQuery && subTab === 'active' && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('jobs')}
                  className="px-5 py-2.5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  Explore Open Roles
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredApps.map((app) => {
              const job = jobPosts.find((j) => j.id === app.jobId);
              const emp = employers.find((e) => e.id === app.employerId);
              const linkedInterview = interviews.find(
                (i) => i.applicationId === app.id && i.status !== 'cancelled'
              );
              const jobTitle = job?.title || app.jobTitle || 'Job Vacancy';
              const companyName = job?.companyName || emp?.companyName || 'Employer';
              const companyLogo = job?.companyLogo || emp?.logoUrl;
              const workSetup = job?.workSetup || 'On-site';
              const location = job?.workLocation || job?.municipality || 'Roxas, Oriental Mindoro';
              const isFocused = focusedAppId === app.id;

              return (
                <div
                  key={app.id}
                  id={`seeker-app-${app.id}`}
                  className={isFocused ? 'rounded-[20px] ring-2 ring-[#111111]/20' : undefined}
                >
                  <ApplicationStatusTracker
                    application={app}
                    jobTitle={jobTitle}
                    companyName={companyName}
                    companyLogo={companyLogo}
                    applicantName={applicantFullName || app.applicantName}
                    workSetupLocation={`${workSetup} · ${location}`}
                    employer={emp}
                    linkedInterview={linkedInterview}
                    isEmployer={false}
                    onOpenInterviewDetails={() => setInterviewModalAppId(app.id)}
                    onConfirmInterview={() => handleConfirmInterview(app.id)}
                    onRequestReschedule={(reason) => handleRequestReschedule(app.id, reason)}
                    onAcceptOffer={() => handleAcceptOffer(app.id)}
                    onDeclineOffer={() => handleDeclineOffer(app.id)}
                    onVisitEmployerProfile={() =>
                      onNavigate('public-profile', {
                        profileType: 'employer',
                        employerId: job?.employerId || app.employerId,
                        userId: emp?.userId,
                        companyName,
                      })
                    }
                    onViewVacancy={() => onNavigate('job-detail', { jobId: app.jobId })}
                  />
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Map-Free Interview Details Modal */}
      {interviewModalApp && (
        <InterviewDetailsModal
          isOpen={Boolean(interviewModalApp)}
          onClose={() => setInterviewModalAppId(null)}
          application={interviewModalApp}
          jobTitle={interviewModalJob?.title || interviewModalApp.jobTitle || 'Job Vacancy'}
          companyName={
            interviewModalJob?.companyName || interviewModalEmployer?.companyName || 'Employer'
          }
          employer={interviewModalEmployer}
          linkedInterview={interviewModalRecord}
          isEmployer={false}
          onConfirmSchedule={() => handleConfirmInterview(interviewModalApp.id)}
          onRequestReschedule={(reason) =>
            handleRequestReschedule(interviewModalApp.id, reason)
          }
          onVisitEmployerProfile={() =>
            onNavigate('public-profile', {
              profileType: 'employer',
              employerId: interviewModalJob?.employerId || interviewModalApp.employerId,
              userId: interviewModalEmployer?.userId,
              companyName:
                interviewModalJob?.companyName || interviewModalEmployer?.companyName || 'Employer',
            })
          }
        />
      )}

      {/* Employer Profile Modal */}
      {selectedEmployerProfile && (
        <EmployerProfileModal
          isOpen={Boolean(selectedEmployerProfile)}
          onClose={() => setSelectedEmployerProfile(null)}
          companyName={selectedEmployerProfile.companyName}
          employerId={selectedEmployerProfile.employerId}
          onNavigate={onNavigate}
        />
      )}
    </div>
  );
};
