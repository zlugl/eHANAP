import React, { useState, useRef, useEffect } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  Users,
  Calendar,
  BarChart3,
  Building2,
  PlusCircle,
  Bell,
  LogOut,
  ChevronDown,
  ShieldCheck,
  Clock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewportMode } from '../../hooks/useViewportMode';
import { NotificationDrawer } from '../NotificationDrawer';
import { getFilteredUserNotifications } from '../../utils/notificationUtils';
import { evaluateEmployerVerification } from '../../utils/verificationExpiry';

export interface EmployerLayoutProps {
  currentView: string;
  onNavigate: (view: string, params?: any) => void;
  onOpenPostJobModal: () => void;
  children: React.ReactNode;
}

function getCompanyInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'EM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const EmployerLayout: React.FC<EmployerLayoutProps> = ({
  currentView,
  onNavigate,
  onOpenPostJobModal,
  children,
}) => {
  const {
    currentUser,
    logout,
    notifications,
    applications,
    interviews,
    referralSlips,
    currentSeekerProfile,
    currentEmployerProfile,
  } = useApp();
  const { isMobile } = useViewportMode();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isAccountOpen, setIsAccountOpen] = useState(false);
  const [logoError, setLogoError] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setIsAccountOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  if (!currentUser) return <>{children}</>;

  const userNotifs = getFilteredUserNotifications(
    notifications,
    currentUser,
    currentSeekerProfile,
    applications,
    interviews,
    referralSlips
  );
  const unreadNotifs = userNotifs.filter((n) => !n.read).length;

  const companyName = currentEmployerProfile?.companyName || currentUser.name || 'Employer Workspace';
  const logoUrl = currentEmployerProfile?.logoUrl || '';
  const verificationState = currentEmployerProfile
    ? evaluateEmployerVerification(currentEmployerProfile)
    : null;
  const isVerified = verificationState?.effectiveStatus === 'verified';

  const workspaceTabs = [
    { id: 'employer-dashboard', label: 'Overview', mobileLabel: 'Overview', icon: LayoutDashboard },
    { id: 'employer-jobs', label: 'My Vacancies', mobileLabel: 'Vacancies', icon: Briefcase },
    { id: 'employer-applicants', label: 'Applicants', mobileLabel: 'Applicants', icon: Users },
    { id: 'employer-interviews', label: 'Interviews', mobileLabel: 'Interviews', icon: Calendar },
    { id: 'employer-analytics', label: 'Analytics', mobileLabel: 'Analytics', icon: BarChart3 },
    { id: 'employer-profile', label: 'Company & Permits', mobileLabel: 'Company', icon: Building2 },
  ];

  const mobileBottomTabs = workspaceTabs.filter((t) => t.id !== 'employer-analytics');

  const handleSignOut = () => {
    setIsAccountOpen(false);
    logout();
    onNavigate('landing');
  };

  return (
    <div className="min-h-app-shell flex flex-col bg-[var(--color-paper)] text-[var(--color-ink)] font-body antialiased [overflow-x:clip]">
      {/* Two-Tier Recruitment Workspace Header */}
      <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top,0px)]">
        {/* Tier 1: Dark Navy ATS Brand & Action Bar */}
        <div className="bg-[#0F172A] text-[#FFFFFF] border-b border-slate-800">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
            {/* Left: Company Logo/Initials + Name + Verification Badge */}
            <button
              type="button"
              onClick={() => onNavigate('employer-dashboard')}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-blue-400"
            >
              {logoUrl && !logoError ? (
                <img
                  src={logoUrl}
                  alt={companyName}
                  onError={() => setLogoError(true)}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg object-cover border border-slate-700 shrink-0 bg-white"
                />
              ) : (
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#0B5FFF]/25 border border-blue-400/30 text-blue-200 text-xs font-bold flex items-center justify-center shrink-0">
                  {getCompanyInitials(companyName)}
                </span>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-[#FFFFFF] truncate max-w-[140px] sm:max-w-[260px]">
                    {companyName}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 border ${
                      isVerified
                        ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    {isVerified ? (
                      <ShieldCheck className="w-3 h-3 shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
                    )}
                    <span className="hidden sm:inline">
                      {isVerified ? 'PESO-Verified' : 'Pending Verification'}
                    </span>
                    <span className="sm:hidden">{isVerified ? 'Verified' : 'Pending'}</span>
                  </span>
                </div>
                <span className="text-[11px] text-slate-400 hidden sm:block truncate">
                  eHANAP Employer Recruitment Workspace
                </span>
              </div>
            </button>

            {/* Right: + Post Vacancy, Bell, Account Menu */}
            <div className="flex items-center gap-2 shrink-0 relative">
              <button
                type="button"
                onClick={onOpenPostJobModal}
                className="min-h-[38px] sm:min-h-[40px] px-3 sm:px-4 py-1.5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Post Vacancy</span>
                <span className="sm:hidden">Post</span>
              </button>

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setIsNotifOpen((prev) => !prev)}
                  aria-label="Notifications"
                  className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadNotifs > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-emerald-500 text-[#FFFFFF] text-[10px] font-bold inline-flex items-center justify-center">
                      {unreadNotifs > 9 ? '9+' : unreadNotifs}
                    </span>
                  )}
                </button>

                {isNotifOpen && (
                  <div className="fixed right-4 top-16 z-50 text-[var(--color-ink)]">
                    <NotificationDrawer
                      isOpen={isNotifOpen}
                      onClose={() => setIsNotifOpen(false)}
                      onNavigate={(path) => {
                        setIsNotifOpen(false);
                        onNavigate(path);
                      }}
                    />
                  </div>
                )}
              </div>

              {!isMobile && (
                <div className="relative" ref={accountRef}>
                  <button
                    type="button"
                    onClick={() => setIsAccountOpen((prev) => !prev)}
                    aria-label="Account menu"
                    className="min-h-[40px] px-2.5 py-1 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                  >
                    <span className="max-w-[110px] truncate hidden md:inline">{currentUser.email}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                  </button>

                  {isAccountOpen && (
                    <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-[var(--color-ink)] shadow-xl p-1.5 z-50">
                      <button
                        type="button"
                        onClick={() => {
                          setIsAccountOpen(false);
                          onNavigate('employer-profile');
                        }}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium hover:bg-[var(--color-paper-3)] flex items-center gap-2.5 cursor-pointer text-left"
                      >
                        <Building2 className="w-4 h-4 text-[var(--color-muted)]" aria-hidden="true" />
                        <span>Company &amp; Permits</span>
                      </button>
                      <div className="my-1 border-t border-[var(--color-rule)]" />
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 flex items-center gap-2.5 cursor-pointer text-left"
                      >
                        <LogOut className="w-4 h-4" aria-hidden="true" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Tier 2: Secondary Workspace Navigation Strip (Desktop) */}
        {!isMobile && (
          <nav
            aria-label="Employer Workspace Navigation"
            className="bg-[var(--color-paper-2)] border-b border-[var(--color-rule)]"
          >
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-1 overflow-x-auto">
              {workspaceTabs.map((tab) => {
                const Icon = tab.icon;
                const active = currentView === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onNavigate(tab.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative min-h-[44px] px-3.5 py-2.5 text-xs sm:text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                      active
                        ? 'border-[#0B5FFF] text-[#0055D4] dark:text-[#60A5FA] font-semibold'
                        : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </header>

      {/* Workspace Main Content */}
      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 min-w-0 ${
          isMobile ? 'pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]' : ''
        }`}
      >
        {children}
      </main>

      {/* Fixed Mobile Bottom Navigation Bar */}
      {isMobile && (
        <nav
          aria-label="Mobile Employer Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 bg-[var(--color-paper-2)]/95 backdrop-blur-md border-t border-[var(--color-rule)] pb-[env(safe-area-inset-bottom,0px)]"
        >
          <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
            {mobileBottomTabs.map((tab) => {
              const Icon = tab.icon;
              const active = currentView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onNavigate(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex flex-col items-center justify-center gap-1 min-h-[44px] text-[11px] font-medium transition-colors cursor-pointer ${
                    active
                      ? 'text-[#0055D4] dark:text-[#60A5FA] font-semibold'
                      : 'text-[var(--color-muted)]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{tab.mobileLabel}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
