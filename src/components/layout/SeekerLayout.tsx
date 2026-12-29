import React, { useState, useRef, useEffect } from 'react';
import {
  Home,
  Search,
  FileCheck2,
  Calendar,
  Building2,
  User,
  Bell,
  Sparkles,
  LogOut,
  ChevronDown,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useViewportMode } from '../../hooks/useViewportMode';
import { NotificationDrawer } from '../NotificationDrawer';
import { getFilteredUserNotifications } from '../../utils/notificationUtils';
import ehanapLogo from '../../assets/ehanap-logo.png';

export interface SeekerLayoutProps {
  currentView: string;
  onNavigate: (view: string, params?: any) => void;
  onOpenSubscriptions: () => void;
  children: React.ReactNode;
}

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'JS';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const SeekerLayout: React.FC<SeekerLayoutProps> = ({
  currentView,
  onNavigate,
  onOpenSubscriptions,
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
  } = useApp();
  const { isMobile } = useViewportMode();

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setIsUserMenuOpen(false);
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

  const displayName = currentSeekerProfile?.firstName
    ? `${currentSeekerProfile.firstName} ${currentSeekerProfile.lastName || ''}`.trim()
    : currentUser.name || 'Job Seeker';

  const desktopTabs = [
    { id: 'seeker-dashboard', label: 'Home', icon: Home, matches: ['seeker-dashboard'] },
    { id: 'jobs', label: 'Vacancies', icon: Search, matches: ['jobs', 'job-detail'] },
    { id: 'seeker-applications', label: 'Applications', icon: FileCheck2, matches: ['seeker-applications'] },
    { id: 'seeker-interviews', label: 'Interviews', icon: Calendar, matches: ['seeker-interviews'] },
    { id: 'employers', label: 'Employers', icon: Building2, matches: ['employers'] },
  ];

  const mobileTabs = [
    { id: 'seeker-dashboard', label: 'Home', icon: Home, matches: ['seeker-dashboard'] },
    { id: 'jobs', label: 'Jobs', icon: Search, matches: ['jobs', 'job-detail'] },
    { id: 'seeker-applications', label: 'Apps', icon: FileCheck2, matches: ['seeker-applications'] },
    { id: 'seeker-interviews', label: 'Interviews', icon: Calendar, matches: ['seeker-interviews'] },
    { id: 'seeker-profile', label: 'Profile', icon: User, matches: ['seeker-profile'] },
  ];

  const handleSignOut = () => {
    setIsUserMenuOpen(false);
    logout();
    onNavigate('landing');
  };

  return (
    <div className="min-h-app-shell flex flex-col bg-slate-50 dark:bg-[var(--color-paper)] text-[var(--color-ink)] font-body antialiased [overflow-x:clip]">
      <header className="sticky top-0 z-40 bg-[var(--color-paper-2)]/95 backdrop-blur-md border-b border-[var(--color-rule)] pt-[env(safe-area-inset-top,0px)]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onNavigate('seeker-dashboard')}
            className="flex items-center gap-2.5 text-left rounded-lg cursor-pointer shrink-0 focus-visible:outline-2 focus-visible:outline-[#0B5FFF]"
          >
            <img
              src={ehanapLogo}
              alt="eHANAP"
              width={34}
              height={34}
              className="w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
            />
            <div className="min-w-0">
              <span className="font-display text-base sm:text-lg font-bold tracking-tight text-[var(--color-ink)] block leading-none">
                eHANAP
              </span>
              <span className="text-[11px] font-medium text-[var(--color-muted)] block mt-0.5 truncate">
                Roxas Job Finder
              </span>
            </div>
          </button>

          {!isMobile && (
            <nav aria-label="Job Seeker Navigation" className="hidden md:flex items-center gap-1">
              {desktopTabs.map((tab) => {
                const Icon = tab.icon;
                const active = tab.matches.includes(currentView);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onNavigate(tab.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs sm:text-[13px] font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap border ${
                      active
                        ? 'bg-blue-50 text-[#1D4ED8] border-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-400/30 font-semibold'
                        : 'border-transparent text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-3)]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          )}

          <div className="flex items-center gap-2 shrink-0 relative">
            {!isMobile && (
              <button
                type="button"
                onClick={onOpenSubscriptions}
                className="hidden lg:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] text-xs font-medium text-[var(--color-ink)] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#059669] dark:text-[#34D399]" aria-hidden="true" />
                <span>Job Alerts</span>
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    currentView === 'seeker-notifications'
                      ? 'seeker-dashboard'
                      : 'seeker-notifications'
                  )
                }
                aria-label="Notifications"
                aria-current={currentView === 'seeker-notifications' ? 'page' : undefined}
                className={`relative w-10 h-10 rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                  currentView === 'seeker-notifications'
                    ? 'bg-blue-50 text-[#1D4ED8] border-blue-200 dark:bg-blue-500/20 dark:text-blue-200 dark:border-blue-400/30'
                    : 'border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] text-[var(--color-ink)]'
                }`}
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadNotifs > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0B5FFF] text-[#FFFFFF] text-[10px] font-bold inline-flex items-center justify-center">
                    {unreadNotifs > 9 ? '9+' : unreadNotifs}
                  </span>
                )}
              </button>
            </div>

            {isMobile ? (
              <button
                type="button"
                onClick={() => onNavigate('seeker-profile')}
                aria-label="Open Profile"
                className="w-10 h-10 rounded-xl bg-[#EBF3FF] dark:bg-[#0068FF]/20 border border-[#BFDBFE] dark:border-[#3B82F6]/30 text-[#0055D4] dark:text-[#93C5FD] text-xs font-bold flex items-center justify-center overflow-hidden cursor-pointer"
              >
                {currentSeekerProfile?.profilePicture ? (
                  <img
                    src={currentSeekerProfile.profilePicture}
                    alt={displayName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  getInitials(displayName)
                )}
              </button>
            ) : (
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setIsUserMenuOpen((prev) => !prev)}
                  className="min-h-[40px] pl-1.5 pr-2.5 py-1 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#EBF3FF] dark:bg-[#0068FF]/20 text-[#0055D4] dark:text-[#93C5FD] text-[11px] font-bold flex items-center justify-center overflow-hidden shrink-0">
                    {currentSeekerProfile?.profilePicture ? (
                      <img
                        src={currentSeekerProfile.profilePicture}
                        alt={displayName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      getInitials(displayName)
                    )}
                  </span>
                  <span className="text-xs font-semibold text-[var(--color-ink)] max-w-[120px] truncate hidden sm:inline">
                    {displayName}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--color-muted)]" aria-hidden="true" />
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] shadow-xl p-1.5 z-50">
                    <div className="px-3 py-2 border-b border-[var(--color-rule)] mb-1">
                      <p className="text-xs font-semibold text-[var(--color-ink)] truncate">{displayName}</p>
                      <p className="text-[11px] text-[var(--color-muted)] truncate">{currentUser.email}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        onNavigate('seeker-profile');
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <User className="w-4 h-4 text-[var(--color-muted)]" aria-hidden="true" />
                      <span>Profile &amp; Resume</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsUserMenuOpen(false);
                        onOpenSubscriptions();
                      }}
                      className="w-full min-h-[40px] px-3 py-2 rounded-xl text-xs font-medium text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] flex items-center gap-2.5 cursor-pointer text-left"
                    >
                      <Sparkles className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                      <span>Job Alert Subscriptions</span>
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
      </header>

      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 min-w-0 ${
          isMobile ? 'pb-[calc(5.5rem+env(safe-area-inset-bottom,0px))]' : ''
        }`}
      >
        {children}
      </main>

      {isMobile && (
        <nav
          aria-label="Mobile Job Seeker Navigation"
          className="fixed bottom-0 left-0 right-0 z-40 bg-[var(--color-paper-2)]/95 backdrop-blur-md border-t border-[var(--color-rule)] pb-[env(safe-area-inset-bottom,0px)]"
        >
          <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
            {mobileTabs.map((tab) => {
              const Icon = tab.icon;
              const active = tab.matches.includes(currentView);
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
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
};
