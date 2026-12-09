import React from 'react';
import { ArrowLeft, Lock, User as UserIcon } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DetailedProfileView } from '../components/profile/DetailedProfileView';
import { canViewSeekerProfile, isJobVisibleToSeekers } from '../utils/routeGuards';

export interface PublicProfilePageProps {
  params?: {
    profileType?: 'job_seeker' | 'employer';
    userId?: string;
    seekerId?: string;
    employerId?: string;
    companyName?: string;
    [key: string]: any;
  };
  onNavigate: (view: string, params?: any) => void;
  onGoBack: () => void;
}

export const PublicProfilePage: React.FC<PublicProfilePageProps> = ({
  params,
  onNavigate,
  onGoBack,
}) => {
  const {
    currentUser,
    currentSeekerProfile,
    currentEmployerProfile,
    jobSeekers,
    employers,
    jobPosts,
  } = useApp();

  const targetUserId = params?.userId;
  const targetSeekerId = params?.seekerId;
  const targetEmployerId = params?.employerId;
  const targetCompanyName = (params?.companyName || '').trim().toLowerCase();

  const matchedSeeker =
    params?.profileType !== 'employer'
      ? jobSeekers.find(
          (s) =>
            (targetSeekerId && s.id === targetSeekerId) ||
            (targetUserId && (s.userId === targetUserId || s.id === targetUserId))
        )
      : undefined;

  const matchedEmployer =
    params?.profileType !== 'job_seeker'
      ? employers.find(
          (e) =>
            (targetEmployerId && (e.id === targetEmployerId || e.userId === targetEmployerId)) ||
            (targetUserId && (e.userId === targetUserId || e.id === targetUserId)) ||
            (targetCompanyName && e.companyName.toLowerCase() === targetCompanyName)
        )
      : undefined;

  const resolvedType: 'job_seeker' | 'employer' | null =
    params?.profileType === 'job_seeker' && matchedSeeker
      ? 'job_seeker'
      : params?.profileType === 'employer' && matchedEmployer
      ? 'employer'
      : matchedSeeker
      ? 'job_seeker'
      : matchedEmployer
      ? 'employer'
      : null;

  if (!resolvedType) {
    return (
      <div className="min-h-screen bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-10 px-4">
        <div className="max-w-lg mx-auto space-y-4">
          <button
            type="button"
            onClick={onGoBack}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-xs font-semibold text-[#111111] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-10 text-center space-y-2">
            <div className="w-11 h-11 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] flex items-center justify-center mx-auto text-[#6B7280]">
              <UserIcon className="w-5 h-5" />
            </div>
            <h1 className="text-base font-semibold text-[#111111]">Profile Not Found</h1>
            <p className="text-xs text-[#6B7280]">
              This user profile is unavailable or no longer exists.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // Strictly read-only visitor mode for cross-role views; owner check enforces authenticated ownership
  const isOwner =
    resolvedType === 'job_seeker' && matchedSeeker
      ? Boolean(
          currentUser &&
            currentUser.role === 'job_seeker' &&
            (currentUser.id === matchedSeeker.userId ||
              currentUser.id === matchedSeeker.id ||
              currentSeekerProfile?.id === matchedSeeker.id)
        )
      : resolvedType === 'employer' && matchedEmployer
      ? Boolean(
          currentUser &&
            currentUser.role === 'employer' &&
            (currentUser.id === matchedEmployer.userId ||
              currentUser.id === matchedEmployer.id ||
              currentEmployerProfile?.id === matchedEmployer.id)
        )
      : false;

  if (resolvedType === 'job_seeker' && matchedSeeker) {
    if (!canViewSeekerProfile(currentUser, matchedSeeker, currentEmployerProfile, currentSeekerProfile)) {
      return (
        <div className="min-h-screen bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-10 px-4">
          <div className="max-w-lg mx-auto space-y-4">
            <button
              type="button"
              onClick={onGoBack}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-xs font-semibold text-[#111111] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>

            <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-10 text-center space-y-2">
              <div className="w-11 h-11 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] flex items-center justify-center mx-auto text-[#6B7280]">
                <Lock className="w-5 h-5" />
              </div>
              <h1 className="text-base font-semibold text-[#111111]">Profile Restricted</h1>
              <p className="text-xs text-[#6B7280]">
                Job seeker profiles are private and viewable only by the profile owner, PESO-verified employers, or PESO administrators.
              </p>
            </div>
          </div>
        </div>
      );
    }

    return (
      <DetailedProfileView
        profileType="job_seeker"
        seekerProfile={matchedSeeker}
        isOwner={isOwner}
        onBack={onGoBack}
        onEditInfo={
          isOwner ? () => onNavigate('seeker-profile', { mode: 'detail', edit: true }) : undefined
        }
      />
    );
  }

  const employerJobs = matchedEmployer
    ? jobPosts.filter(
        (j) =>
          j.employerId === matchedEmployer.id &&
          (isOwner || currentUser?.role === 'admin'
            ? j.status === 'active'
            : isJobVisibleToSeekers(j, employers))
      )
    : [];

  return (
    <DetailedProfileView
      profileType="employer"
      employerProfile={matchedEmployer}
      isOwner={isOwner}
      onBack={onGoBack}
      employerJobs={employerJobs}
      onSelectJob={(jobId) => onNavigate('job-detail', { jobId })}
      onEditInfo={
        isOwner ? () => onNavigate('employer-profile', { mode: 'detail', edit: true }) : undefined
      }
    />
  );
};
