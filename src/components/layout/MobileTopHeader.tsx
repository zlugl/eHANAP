import React, { useEffect, useRef, useState } from 'react';
import { Bell, Sun, Moon, Menu, X, LogIn } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewportMode } from '../../hooks/useViewportMode';
import { NotificationDrawer } from '../NotificationDrawer';
import { MobileNavDrawer } from '../navbar/MobileNavDrawer';
import { getFilteredUserNotifications } from '../../utils/notificationUtils';
import { isSeekerProfileComplete, isEmployerProfileComplete } from '../../utils/routeGuards';
import { applyTheme, AppTheme, getStoredTheme } from '../../utils/theme';
import ehanapLogo from '../../assets/ehanap-logo.png';

export interface MobileTopHeaderProps {
  currentView: string;
  onNavigate: (view: string, params?: any) => void;
  onOpenAuth: (mode: 'login' | 'register', initialRole?: 'job_seeker' | 'employer') => void;
  onOpenSubscriptions?: () => void;
  onOpenPostJobModal?: () => void;
}

const MOBILE_PAGE_TITLES: Record<string, string> = {
  landing: 'eHANAP Roxas',
  jobs: 'Job Vacancies',
  'job-detail': 'Vacancy Details',
  employers: 'Local Employers',
  'public-profile': 'Public Profile',
  'privacy-policy': 'Privacy Policy',
  'terms-of-use': 'Terms of Use',
  'seeker-dashboard': 'Dashboard',
  'seeker-applications': 'Applications',
  'seeker-interviews': 'Interviews',
  'seeker-profile': 'Profile',
  'seeker-profile-setup': 'Profile Setup',
  'employer-dashboard': 'Employer Portal',
  'employer-jobs': 'Job Postings',
  'employer-applicants': 'Applicants',
  'employer-interviews': 'Interviews',
  'employer-analytics': 'Analytics',
  'employer-profile': 'Company Profile',
  'employer-profile-setup': 'Company Setup',
  'admin-dashboard': 'PESO Admin',
  'admin-verifications': 'Verify Employers',
  'admin-users': 'Walk-Ins & Users',
  'admin-jobs': 'All Vacancies',
  'admin-job-matching': 'Job Matching',
  'admin-lra': 'LRA Events',
  'admin-reports': 'PESO Reports',
  'admin-audit-logs': 'Audit Logs',
};

export const MobileTopHeader: React.FC<MobileTopHeaderProps> = ({
  currentView,
  onNavigate,
  onOpenAuth,
  onOpenSubscriptions,
  onOpenPostJobModal,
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

  const { mode } = useViewportMode();
  const headerRef = useRef<HTMLElement>(null);
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const next = (e as CustomEvent<AppTheme>).detail;
      if (next === 'light' || next === 'dark') setTheme(next);
    };
    window.addEventListener('ehanap-theme-change', onThemeChange);
    return () => window.removeEventListener('ehanap-theme-change', onThemeChange);
  }, []);

  // Auto-close mobile menu when switching between Mobile and Desktop viewports or changing routes
  useEffect(() => {
    setIsDrawerOpen(false);
  }, [mode, currentView]);

  // Auto-close mobile menu when tapping outside the header/menu
  useEffect(() => {
    if (!isDrawerOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setIsDrawerOpen(false);
      }
    };
    document.addEventListener('pointerdown', handlePointerDown, { capture: true });
    return () => document.removeEventListener('pointerdown', handlePointerDown, { capture: true });
  }, [isDrawerOpen]);

  const isSeekerIncomplete =
    currentUser?.role === 'job_seeker' &&
    !isSeekerProfileComplete(currentUser, currentSeekerProfile);
  const isEmployerIncomplete =
    currentUser?.role === 'employer' &&
    !isEmployerProfileComplete(currentUser, currentEmployerProfile);

  const userNotifs = currentUser
    ? getFilteredUserNotifications(
        notifications,
        currentUser,
        currentSeekerProfile,
        applications,
        interviews,
        referralSlips
      )
    : [];
  const unreadNotifs = userNotifs.filter((n) => !n.read).length;

  const pageTitle = MOBILE_PAGE_TITLES[currentView] || 'eHANAP Roxas';

  const userDisplayName =
    currentUser?.role === 'employer'
      ? currentEmployerProfile?.companyName || currentUser.name
      : currentUser?.role === 'job_seeker' && currentSeekerProfile?.firstName
      ? `${currentSeekerProfile.firstName} ${currentSeekerProfile.lastName}`.trim()
      : currentUser?.name || 'User';

  const handleHomeClick = () => {
    if (currentUser?.role === 'job_seeker') {
      onNavigate(isSeekerIncomplete ? 'seeker-profile-setup' : 'seeker-dashboard');
    } else if (currentUser?.role === 'employer') {
      onNavigate(isEmployerIncomplete ? 'employer-profile-setup' : 'employer-dashboard');
    } else if (currentUser?.role === 'admin') {
      onNavigate('admin-dashboard');
    } else {
      onNavigate('landing');
    }
  };

  const handleToggleTheme = () => {
    const next: AppTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(applyTheme(next));
  };

  const handleLogout = () => {
    logout();
    setIsDrawerOpen(false);
    onNavigate('landing');
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 overflow-visible bg-[#FFFFFF] dark:bg-[#17191E] border-b border-[var(--color-rule)] safe-top safe-x"
    >
      <div className="flex items-center justify-between h-14 px-2.5 sm:px-4 gap-1.5">
        {/* Left: eHANAP Brand Mark + Active Page Title */}
        <button
          type="button"
          onClick={() => {
            setIsDrawerOpen(false);
            handleHomeClick();
          }}
          className="min-h-[44px] flex-1 flex items-center gap-2 min-w-0 text-left rounded-xl px-1 cursor-pointer touch-manipulation focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
        >
          <img
            src={ehanapLogo}
            alt="eHANAP"
            width={32}
            height={32}
            className="w-8 h-8 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold tracking-tight text-[var(--color-ink)] truncate leading-tight">
              {pageTitle}
            </p>
            <p className="text-[10px] text-[var(--color-muted)] truncate leading-tight">
              Roxas, Oriental Mindoro
            </p>
          </div>
        </button>

        {/* Right: Theme Toggle, Notifications / Log In, and 44x44 Menu Toggle */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
            className="w-11 h-11 rounded-xl text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] flex items-center justify-center transition-colors cursor-pointer touch-manipulation shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4.5 h-4.5" aria-hidden="true" />
            ) : (
              <Moon className="w-4.5 h-4.5" aria-hidden="true" />
            )}
          </button>

          {currentUser ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setIsDrawerOpen(false);
                  setIsNotifOpen((prev) => !prev);
                }}
                aria-label="Notifications"
                className="relative w-11 h-11 rounded-xl text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] flex items-center justify-center transition-colors cursor-pointer touch-manipulation shrink-0"
              >
                <Bell className="w-4.5 h-4.5" aria-hidden="true" />
                {unreadNotifs > 0 && (
                  <span className="num absolute top-1.5 right-1.5 min-w-[16px] h-4 px-1 bg-[var(--color-accent)] text-[var(--color-accent-ink)] font-bold text-[10px] rounded-full flex items-center justify-center">
                    {unreadNotifs}
                  </span>
                )}
              </button>

              <NotificationDrawer
                isOpen={isNotifOpen}
                onClose={() => setIsNotifOpen(false)}
                onNavigate={(path) => {
                  setIsNotifOpen(false);
                  onNavigate(path);
                }}
              />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIsDrawerOpen(false);
                onOpenAuth('login');
              }}
              className="min-h-[44px] px-2.5 rounded-xl bg-[var(--color-ink)] text-[var(--color-paper)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer touch-manipulation"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Log In</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setIsNotifOpen(false);
              setIsDrawerOpen((prev) => !prev);
            }}
            aria-label={isDrawerOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={isDrawerOpen}
            aria-controls="mobile-nav-dropdown"
            className="w-11 h-11 rounded-xl text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] flex items-center justify-center transition-colors cursor-pointer touch-manipulation shrink-0"
          >
            {isDrawerOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <MobileNavDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        currentView={currentView}
        currentUser={currentUser}
        userDisplayName={userDisplayName}
        unreadNotifs={unreadNotifs}
        isSeekerIncomplete={isSeekerIncomplete}
        isEmployerIncomplete={isEmployerIncomplete}
        onNavigate={(view) => {
          setIsDrawerOpen(false);
          onNavigate(view);
        }}
        onLogout={handleLogout}
        onOpenAuth={onOpenAuth}
        onOpenSubscriptions={onOpenSubscriptions}
        onOpenPostJobModal={onOpenPostJobModal}
      />
    </header>
  );
};
