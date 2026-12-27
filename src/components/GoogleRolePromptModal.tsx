import React, { useState } from 'react';
import { Briefcase, Building2, ArrowRight, X } from 'lucide-react';
import { useApp } from '../context/AppContext';

import { User } from '../types';

interface GoogleRolePromptModalProps {
  onRoleSelected: (role: 'job_seeker' | 'employer', user?: User) => void;
}

export const GoogleRolePromptModal: React.FC<GoogleRolePromptModalProps> = ({
  onRoleSelected,
}) => {
  const { pendingGoogleUser, completeGoogleRoleSelection, cancelGoogleRoleSelection } =
    useApp();
  const [submittingRole, setSubmittingRole] = useState<'job_seeker' | 'employer' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  if (!pendingGoogleUser) return null;

  // Never render the public role-picker modal on /peso-portal* or for PESO personnel
  const isOnPesoPortal =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/peso-portal');
  const pendingAppRole = String(pendingGoogleUser.rawUser?.app_metadata?.role || '')
    .trim()
    .toLowerCase();
  if (
    isOnPesoPortal ||
    pendingAppRole === 'peso_head' ||
    pendingAppRole === 'peso_staff' ||
    pendingAppRole === 'admin'
  ) {
    return null;
  }

  const handleSelect = async (selectedRole: 'job_seeker' | 'employer') => {
    if (submittingRole) return;
    setSubmittingRole(selectedRole);
    setErrorMsg('');
    const res = await completeGoogleRoleSelection(selectedRole);
    setSubmittingRole(null);

    if (!res.success) {
      setErrorMsg(res.error || 'Could not complete account setup. Please try again.');
      return;
    }

    onRoleSelected(selectedRole, res.user);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="google-role-prompt-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs font-['Inter',sans-serif]"
    >
      <div className="w-full max-w-md bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] rounded-[20px] border border-[#EAEAEA] dark:border-[#2A2D36] p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2
              id="google-role-prompt-title"
              className="text-lg font-semibold tracking-tight text-[#111111] dark:text-[#F3F4F6]"
            >
              Finish setting up your account
            </h2>
            <p className="text-xs text-[#525866] dark:text-[#A1A7B5] leading-relaxed">
              Signed in as <strong className="text-[#111111] dark:text-[#F3F4F6]">{pendingGoogleUser.email}</strong>. Choose how you will use eHANAP:
            </p>
          </div>
          <button
            type="button"
            onClick={() => cancelGoogleRoleSelection()}
            disabled={Boolean(submittingRole)}
            aria-label="Cancel Google setup"
            className="w-8 h-8 rounded-full border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#20232A] hover:bg-[#F7F7F8] flex items-center justify-center text-[#525866] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
            {errorMsg}
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            disabled={Boolean(submittingRole)}
            onClick={() => handleSelect('job_seeker')}
            className="w-full p-4 rounded-[14px] border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#F7F7F8] dark:bg-[#20232A] hover:border-[#111111] dark:hover:border-[#E5E7EB] text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[12px] bg-[#FFFFFF] dark:bg-[#17191E] border border-[#EAEAEA] dark:border-[#2A2D36] text-[#111111] dark:text-[#F3F4F6] flex items-center justify-center shrink-0">
                <Briefcase className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111111] dark:text-[#F3F4F6]">
                  {submittingRole === 'job_seeker' ? 'Setting up Job Seeker...' : 'Continue as Job Seeker'}
                </p>
                <p className="text-xs text-[#525866] dark:text-[#A1A7B5]">
                  Upload your resume, match with Roxas vacancies, and track applications.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#525866] shrink-0" aria-hidden="true" />
          </button>

          <button
            type="button"
            disabled={Boolean(submittingRole)}
            onClick={() => handleSelect('employer')}
            className="w-full p-4 rounded-[14px] border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#F7F7F8] dark:bg-[#20232A] hover:border-[#111111] dark:hover:border-[#E5E7EB] text-left flex items-center justify-between gap-3 transition-colors cursor-pointer disabled:opacity-60"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-[12px] bg-[#FFFFFF] dark:bg-[#17191E] border border-[#EAEAEA] dark:border-[#2A2D36] text-[#111111] dark:text-[#F3F4F6] flex items-center justify-center shrink-0">
                <Building2 className="w-4 h-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-[#111111] dark:text-[#F3F4F6]">
                  {submittingRole === 'employer' ? 'Setting up Employer...' : 'Continue as Employer'}
                </p>
                <p className="text-xs text-[#525866] dark:text-[#A1A7B5]">
                  Register your business, complete PESO verification, and hire local talent.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#525866] shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
