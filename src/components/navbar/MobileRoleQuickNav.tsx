import React from 'react';
import {
  Home,
  Search,
  FileCheck2,
  Calendar,
  User,
  Briefcase,
  Users,
  Building2,
  ShieldCheck,
  FileSpreadsheet,
  LogIn,
} from 'lucide-react';
import { useViewportMode } from '../../hooks/useViewportMode';

export interface MobileRoleQuickNavProps {
  currentView: string;
  currentUser: any;
  isSeekerIncomplete: boolean;
  isEmployerIncomplete: boolean;
  onNavigate: (view: string) => void;
  onOpenAuth?: (mode: 'login' | 'register') => void;
}

export const MobileRoleQuickNav: React.FC<MobileRoleQuickNavProps> = ({
  currentView,
  currentUser,
  isSeekerIncomplete,
  isEmployerIncomplete,
  onNavigate,
  onOpenAuth,
}) => {
  const { isMobile } = useViewportMode();

  // Only render in Mobile Mode (and never on setup wizards or views with their own sticky action bars)
  if (
    !isMobile ||
    isSeekerIncomplete ||
    isEmployerIncomplete ||
    currentView === 'seeker-profile-setup' ||
    currentView === 'employer-profile-setup' ||
    currentView === 'job-detail'
  ) {
    return null;
  }

  const renderTabButton = (
    label: string,
    icon: React.ReactNode,
    isActive: boolean,
    onClick: () => void
  ) => (
    <button
      type="button"
      onClick={onClick}
      aria-current={isActive ? 'page' : undefined}
      className={`min-h-[48px] min-w-[44px] py-1.5 px-1 rounded-xl transition-all flex flex-col items-center justify-center cursor-pointer touch-manipulation active:scale-95 focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] ${
        isActive
          ? 'bg-[var(--color-accent-soft)]/70 text-[var(--color-ink)] font-bold'
          : 'text-[var(--color-muted)] hover:text-[var(--color-ink)] font-medium'
      }`}
    >
      <div className={`transition-transform ${isActive ? 'scale-105 text-[var(--color-accent)]' : ''}`}>
        {icon}
      </div>
      <span className="text-[10px] sm:text-[11px] leading-tight tracking-tight mt-0.5 whitespace-nowrap truncate max-w-full">
        {label}
      </span>
      {isActive && (
        <span className="w-4 h-0.5 rounded-full bg-[var(--color-accent)] mt-0.5" aria-hidden="true" />
      )}
    </button>
  );

  return (
    <nav
      aria-label="Mobile Bottom Navigation"
      className="fixed bottom-0 inset-x-0 z-40 bg-[var(--color-paper-2)]/95 backdrop-blur-md border-t border-[var(--color-rule)] shadow-[0_-4px_24px_rgba(0,0,0,0.06)] pl-[max(0.5rem,env(safe-area-inset-left,0px))] pr-[max(0.5rem,env(safe-area-inset-right,0px))] pb-[max(0.4rem,env(safe-area-inset-bottom,0px))]"
    >
      <div className="max-w-lg mx-auto px-1 pt-1">
        {/* 1. GUEST NAVIGATION (4 Tabs) */}
        {!currentUser && (
          <div className="grid grid-cols-4 gap-0.5 items-center">
            {renderTabButton(
              'Home',
              <Home className="w-5 h-5" aria-hidden="true" />,
              currentView === 'landing',
              () => onNavigate('landing')
            )}
            {renderTabButton(
              'Vacancies',
              <Search className="w-5 h-5" aria-hidden="true" />,
              currentView === 'jobs',
              () => onNavigate('jobs')
            )}
            {renderTabButton(
              'Employers',
              <Building2 className="w-5 h-5" aria-hidden="true" />,
              currentView === 'employers',
              () => onNavigate('employers')
            )}
            {renderTabButton(
              'Sign In',
              <LogIn className="w-5 h-5" aria-hidden="true" />,
              false,
              () => (onOpenAuth ? onOpenAuth('login') : onNavigate('landing'))
            )}
          </div>
        )}

        {/* 2. JOB SEEKER NAVIGATION (5 Tabs: Home, Vacancies, Applications, Interviews, Profile) */}
        {currentUser?.role === 'job_seeker' && (
          <div className="grid grid-cols-5 gap-0.5 items-center">
            {renderTabButton(
              'Home',
              <Home className="w-5 h-5" aria-hidden="true" />,
              currentView === 'landing' || currentView === 'seeker-dashboard',
              () => onNavigate('landing')
            )}
            {renderTabButton(
              'Vacancies',
              <Search className="w-5 h-5" aria-hidden="true" />,
              currentView === 'jobs',
              () => onNavigate('jobs')
            )}
            {renderTabButton(
              'Applications',
              <FileCheck2 className="w-5 h-5" aria-hidden="true" />,
              currentView === 'seeker-applications',
              () => onNavigate('seeker-applications')
            )}
            {renderTabButton(
              'Interviews',
              <Calendar className="w-5 h-5" aria-hidden="true" />,
              currentView === 'seeker-interviews',
              () => onNavigate('seeker-interviews')
            )}
            {renderTabButton(
              'Profile',
              <User className="w-5 h-5" aria-hidden="true" />,
              currentView === 'seeker-profile',
              () => onNavigate('seeker-profile')
            )}
          </div>
        )}

        {/* 3. EMPLOYER NAVIGATION (4 Tabs: Postings, Applicants, Interviews, Profile) */}
        {currentUser?.role === 'employer' && (
          <div className="grid grid-cols-4 gap-0.5 items-center">
            {renderTabButton(
              'Postings',
              <Briefcase className="w-5 h-5" aria-hidden="true" />,
              currentView === 'employer-jobs' || currentView === 'employer-dashboard',
              () => onNavigate('employer-jobs')
            )}
            {renderTabButton(
              'Applicants',
              <Users className="w-5 h-5" aria-hidden="true" />,
              currentView === 'employer-applicants',
              () => onNavigate('employer-applicants')
            )}
            {renderTabButton(
              'Interviews',
              <Calendar className="w-5 h-5" aria-hidden="true" />,
              currentView === 'employer-interviews',
              () => onNavigate('employer-interviews')
            )}
            {renderTabButton(
              'Profile',
              <Building2 className="w-5 h-5" aria-hidden="true" />,
              currentView === 'employer-profile',
              () => onNavigate('employer-profile')
            )}
          </div>
        )}

        {/* 4. LGU / PESO ADMIN NAVIGATION (4 Tabs: Verify, Walk-Ins, Reports, Profile) */}
        {currentUser?.role === 'admin' && (
          <div className="grid grid-cols-4 gap-0.5 items-center">
            {renderTabButton(
              'Verify',
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />,
              currentView === 'admin-verifications',
              () => onNavigate('admin-verifications')
            )}
            {renderTabButton(
              'Walk-Ins',
              <Users className="w-5 h-5" aria-hidden="true" />,
              currentView === 'admin-users',
              () => onNavigate('admin-users')
            )}
            {renderTabButton(
              'Reports',
              <FileSpreadsheet className="w-5 h-5" aria-hidden="true" />,
              currentView === 'admin-reports',
              () => onNavigate('admin-reports')
            )}
            {renderTabButton(
              'Profile',
              <User className="w-5 h-5" aria-hidden="true" />,
              currentView === 'admin-dashboard' ||
                currentView === 'admin-jobs' ||
                currentView === 'admin-audit-logs',
              () => onNavigate('admin-dashboard')
            )}
          </div>
        )}
      </div>
    </nav>
  );
};
