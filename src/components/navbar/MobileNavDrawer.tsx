import React, { useEffect, useState } from 'react';
import {
  Home,
  Search,
  Building2,
  LogIn,
  Sparkles,
  ShieldCheck,
  Briefcase,
  Users,
  FileSpreadsheet,
  Clock,
  Calendar,
  BarChart3,
  PlusCircle,
  Lock,
  FileCheck2,
  CheckCircle2,
  User,
  LogOut,
  Compass,
  FileText,
  Shield
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { isEmployerVerifiedToPostJobs, isJobVisibleToSeekers } from '../../utils/routeGuards';

export interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  currentView: string;
  currentUser: any;
  userDisplayName?: string;
  unreadNotifs?: number;
  isSeekerIncomplete: boolean;
  isEmployerIncomplete?: boolean;
  onNavigate: (view: string) => void;
  onLogout: () => void;
  onOpenAuth: (mode: 'login' | 'register', initialRole?: 'job_seeker' | 'employer') => void;
  onOpenSubscriptions?: () => void;
  onOpenPostJobModal?: () => void;
}

export const MobileNavDrawer: React.FC<MobileNavDrawerProps> = ({
  isOpen,
  onClose,
  currentView,
  currentUser,
  userDisplayName,
  unreadNotifs = 0,
  isSeekerIncomplete,
  isEmployerIncomplete,
  onNavigate,
  onLogout,
  onOpenAuth,
  onOpenSubscriptions,
  onOpenPostJobModal
}) => {
  const {
    currentEmployerProfile,
    jobs,
    employerProfiles,
    applications,
    candidateInvitations,
  } = useApp();

  const [activeSeekerTab, setActiveSeekerTab] = useState<'vacancies' | 'scouted' | 'applications'>(() => {
    if (typeof window !== 'undefined') {
      const saved = (window as any).__ehanapSeekerDashboardTab;
      if (saved === 'vacancies' || saved === 'scouted' || saved === 'applications') return saved;
    }
    return 'vacancies';
  });

  useEffect(() => {
    const onTabChanged = (e: Event) => {
      const next = (e as CustomEvent<'vacancies' | 'scouted' | 'applications'>).detail;
      if (next === 'vacancies' || next === 'scouted' || next === 'applications') {
        setActiveSeekerTab(next);
      }
    };
    window.addEventListener('ehanap-seeker-dashboard-tab-changed', onTabChanged);
    return () => window.removeEventListener('ehanap-seeker-dashboard-tab-changed', onTabChanged);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    if (typeof window !== 'undefined') {
      const saved = (window as any).__ehanapSeekerDashboardTab;
      if (saved === 'vacancies' || saved === 'scouted' || saved === 'applications') {
        setActiveSeekerTab(saved);
      }
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const recommendedJobsCount = (jobs || []).filter((j) =>
    isJobVisibleToSeekers(j, employerProfiles || [])
  ).length;
  const myAppliedJobsCount = currentUser
    ? (applications || []).filter((a) => a.seekerId === currentUser.id).length
    : 0;
  const pendingScoutCount = currentUser
    ? (candidateInvitations || []).filter(
        (inv) => inv.seekerId === currentUser.id && inv.status === 'pending'
      ).length
    : 0;

  const handleSeekerFeedTab = (tab: 'vacancies' | 'scouted' | 'applications') => {
    if (typeof window !== 'undefined') {
      (window as any).__ehanapSeekerDashboardTab = tab;
      window.dispatchEvent(new CustomEvent('ehanap-seeker-dashboard-tab', { detail: tab }));
    }
    setActiveSeekerTab(tab);
    onClose();
    if (currentView !== 'seeker-dashboard') {
      onNavigate('seeker-dashboard');
    }
  };

  const canPostJobs = isEmployerVerifiedToPostJobs(currentEmployerProfile);

  const handleNav = (view: string) => {
    onClose();
    onNavigate(view);
  };

  const handleHowItWorks = () => {
    onClose();
    if (currentView !== 'landing') {
      onNavigate('landing');
      window.setTimeout(() => {
        document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    } else {
      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleLogout = () => {
    onClose();
    onLogout();
  };

  return (
    <nav
      id="mobile-nav-dropdown"
      aria-label="Mobile navigation menu"
      className="absolute top-full left-0 right-0 z-50 bg-[#FFFFFF] dark:bg-[#17191E] border-b border-[var(--color-rule)] shadow-2xl max-h-mobile-menu overflow-y-auto overscroll-contain safe-x"
    >
      <div className="px-4 py-3 space-y-2.5">
      {/* Detailed Navigation Item Rows with Icons */}
      <div className="space-y-1">
        {!currentUser ? (
          <>
            <button
              type="button"
              onClick={() => handleNav('landing')}
              className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm flex items-center gap-2.5 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                currentView === 'landing'
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                  : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
              }`}
            >
              <Home
                className={`w-4 h-4 shrink-0 ${currentView === 'landing' ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-muted)]'}`}
                aria-hidden="true"
              />
              <span>Home</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav('jobs')}
              className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm flex items-center gap-2.5 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                currentView === 'jobs'
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                  : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
              }`}
            >
              <Search
                className={`w-4 h-4 shrink-0 ${currentView === 'jobs' ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-muted)]'}`}
                aria-hidden="true"
              />
              <span>Vacancies</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav('employers')}
              className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm flex items-center gap-2.5 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                currentView === 'employers'
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                  : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
              }`}
            >
              <Building2
                className={`w-4 h-4 shrink-0 ${currentView === 'employers' ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-muted)]'}`}
                aria-hidden="true"
              />
              <span>Employers</span>
            </button>
            <button
              type="button"
              onClick={handleHowItWorks}
              className="w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm flex items-center gap-2.5 transition-colors cursor-pointer touch-manipulation text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85"
            >
              <Compass
                className="w-4 h-4 shrink-0 text-[var(--color-muted)]"
                aria-hidden="true"
              />
              <span>How It Works</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav('terms-of-use')}
              className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm flex items-center gap-2.5 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                currentView === 'terms-of-use'
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                  : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
              }`}
            >
              <FileText
                className={`w-4 h-4 shrink-0 ${currentView === 'terms-of-use' ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-muted)]'}`}
                aria-hidden="true"
              />
              <span>Terms of Use</span>
            </button>
            <button
              type="button"
              onClick={() => handleNav('privacy-policy')}
              className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-lg text-sm flex items-center gap-2.5 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                currentView === 'privacy-policy'
                  ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                  : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
              }`}
            >
              <Shield
                className={`w-4 h-4 shrink-0 ${currentView === 'privacy-policy' ? 'text-[var(--color-accent-text)]' : 'text-[var(--color-muted)]'}`}
                aria-hidden="true"
              />
              <span>Privacy Policy</span>
            </button>
            <div className="pt-2.5 mt-1 border-t border-[var(--color-rule)] grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('login');
                }}
                className="btn btn--quiet text-xs min-h-[44px] py-2 px-3 w-full"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>Log In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAuth('register');
                }}
                className="btn btn--primary text-xs min-h-[44px] py-2 px-3 w-full"
              >
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Create Account</span>
              </button>
            </div>
          </>
        ) : (
          <>
            {currentUser?.role === 'admin' && (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('admin-dashboard')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-dashboard'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Home className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Admin overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-verifications')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-verifications'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Verify employers</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-jobs')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-jobs'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Briefcase className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Monitor job postings</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-job-matching')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-job-matching'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Decision tree matching</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-lra')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-lra'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Building2 className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Visiting companies (LRA)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-users')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-users'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Users className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>User registry</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-reports')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-reports'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <FileSpreadsheet className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Labor reports</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('admin-audit-logs')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'admin-audit-logs'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Clock className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>System audit logs</span>
                </button>
              </>
            )}

            {currentUser?.role === 'employer' && (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('employer-dashboard')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'employer-dashboard'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Home className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Employer overview</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('employer-jobs')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'employer-jobs'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Briefcase className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Job vacancies</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('employer-applicants')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'employer-applicants'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Users className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Candidates & ranking</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('employer-interviews')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'employer-interviews'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Calendar className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Calendar &amp; interviews</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('employer-analytics')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'employer-analytics'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Recruitment analytics</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('employer-profile')}
                  className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                    currentView === 'employer-profile'
                      ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                      : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                  }`}
                >
                  <Building2 className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                  <span>Company profile</span>
                </button>
                {onOpenPostJobModal && (
                  <button
                    type="button"
                    disabled={!canPostJobs}
                    onClick={() => {
                      if (!canPostJobs) return;
                      onClose();
                      onOpenPostJobModal();
                    }}
                    className="btn btn--primary text-xs min-h-[44px] w-full mt-1 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {canPostJobs ? (
                      <PlusCircle className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Lock className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{canPostJobs ? 'Post vacancy' : 'Post vacancy (Verification Required)'}</span>
                  </button>
                )}
              </>
            )}

            {currentUser?.role === 'job_seeker' && (
              <>
                {isSeekerIncomplete ? (
                  <div className="p-3 bg-[var(--color-paper-3)] border border-[var(--color-rule)] rounded-md space-y-2 mb-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[var(--color-ink)]">
                      <Lock className="w-4 h-4 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
                      <span>Candidate profile setup required</span>
                    </div>
                    <p className="text-[11px] text-[var(--color-muted)] leading-normal">
                      Complete your profile and skills inventory first to access the dashboard and local job vacancies.
                    </p>
                    <button
                      type="button"
                      onClick={() => handleNav('seeker-profile-setup')}
                      className="btn btn--primary text-xs min-h-[38px] w-full"
                    >
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Start profile setup</span>
                    </button>
                  </div>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => handleSeekerFeedTab('vacancies')}
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                        currentView === 'seeker-dashboard' && activeSeekerTab === 'vacancies'
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                          : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                      }`}
                    >
                      <Home className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                      <span>Seeker dashboard</span>
                    </button>

                    {/* Job Feed Sub-navigation (moved from dashboard canvas) */}
                    <div className="pt-1 pb-1 pl-2 space-y-1 border-l-2 border-[var(--color-rule)] ml-3">
                      <p className="px-2 pt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--color-muted)]">
                        Job Feed
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSeekerFeedTab('vacancies')}
                        className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                          currentView === 'seeker-dashboard' && activeSeekerTab === 'vacancies'
                            ? 'bg-[#EBF3FF] dark:bg-[#0068FF]/20 text-[#0068FF] dark:text-[#60A5FA] font-semibold'
                            : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Briefcase className="w-4 h-4 shrink-0 text-[var(--color-primary)]" aria-hidden="true" />
                          <span className="truncate">Recommended Jobs ({recommendedJobsCount})</span>
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSeekerFeedTab('scouted')}
                        className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                          currentView === 'seeker-dashboard' && activeSeekerTab === 'scouted'
                            ? 'bg-[#EBF3FF] dark:bg-[#0068FF]/20 text-[#0068FF] dark:text-[#60A5FA] font-semibold'
                            : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Sparkles className="w-4 h-4 shrink-0 text-amber-500" aria-hidden="true" />
                          <span className="truncate">Scouted / Invitations</span>
                        </span>
                        {pendingScoutCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[10px] shrink-0">
                            {pendingScoutCount}
                          </span>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSeekerFeedTab('applications')}
                        className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                          currentView === 'seeker-dashboard' && activeSeekerTab === 'applications'
                            ? 'bg-[#EBF3FF] dark:bg-[#0068FF]/20 text-[#0068FF] dark:text-[#60A5FA] font-semibold'
                            : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--color-accent)]" aria-hidden="true" />
                          <span className="truncate">My Applied Jobs ({myAppliedJobsCount})</span>
                        </span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleNav('jobs')}
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                        currentView === 'jobs'
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                          : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                      }`}
                    >
                      <Search className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                      <span>Search vacancies</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('seeker-applications')}
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                        currentView === 'seeker-applications'
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                          : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                      }`}
                    >
                      <FileCheck2 className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                      <span>Application Status</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('seeker-interviews')}
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                        currentView === 'seeker-interviews'
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                          : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                      }`}
                    >
                      <Calendar className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                      <span>Calendar &amp; interviews</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleNav('seeker-profile')}
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] rounded-md text-sm flex items-center gap-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85 ${
                        currentView === 'seeker-profile'
                          ? 'bg-[var(--color-accent-soft)] text-[var(--color-ink)] font-semibold border border-[var(--color-rule)]'
                          : 'text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                      }`}
                    >
                      <User className="w-4 h-4 text-[var(--color-accent)]" aria-hidden="true" />
                      <span>Profile & resume</span>
                    </button>
                  </>
                )}
              </>
            )}

            <div className="pt-2 border-t border-[var(--color-rule)]">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full min-h-[44px] py-2.5 text-[var(--color-error)] hover:bg-[var(--color-paper-3)] text-sm font-semibold rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer touch-manipulation"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </>
        )}
      </div>
      </div>
    </nav>
  );
};
