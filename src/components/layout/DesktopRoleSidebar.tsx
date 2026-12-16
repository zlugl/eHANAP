import React, { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Search,
  FileCheck2,
  Calendar,
  Building2,
  User,
  Briefcase,
  Users,
  BarChart3,
  ShieldCheck,
  FileSpreadsheet,
  ClipboardList,
  Sparkles,
  PlusCircle,
  Bell,
  Sun,
  Moon,
  LogOut,
  GitBranch,
  MapPin,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NotificationDrawer } from '../NotificationDrawer';
import { getFilteredUserNotifications } from '../../utils/notificationUtils';
import { applyTheme, AppTheme, getStoredTheme } from '../../utils/theme';
import ehanapLogo from '../../assets/ehanap-logo.png';

export interface DesktopRoleSidebarProps {
  currentView: string;
  onNavigate: (view: string, params?: any) => void;
  onOpenSubscriptions?: () => void;
  onOpenPostJobModal?: () => void;
}

interface SidebarNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  activeMatches?: string[];
}

export const DesktopRoleSidebar: React.FC<DesktopRoleSidebarProps> = ({
  currentView,
  onNavigate,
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

  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());
  const [isNotifOpen, setIsNotifOpen] = useState(false);

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const next = (e as CustomEvent<AppTheme>).detail;
      if (next === 'light' || next === 'dark') setTheme(next);
    };
    window.addEventListener('ehanap-theme-change', onThemeChange);
    return () => window.removeEventListener('ehanap-theme-change', onThemeChange);
  }, []);

  if (!currentUser) return null;

  const userNotifs = getFilteredUserNotifications(
    notifications,
    currentUser,
    currentSeekerProfile,
    applications,
    interviews,
    referralSlips
  );
  const unreadNotifs = userNotifs.filter((n) => !n.read).length;

  const roleLabel =
    currentUser.role === 'admin'
      ? 'LGU / PESO Admin'
      : currentUser.role === 'employer'
      ? 'Employer Portal'
      : 'Job Seeker Portal';

  const navItems: SidebarNavItem[] =
    currentUser.role === 'job_seeker'
      ? [
          {
            id: 'seeker-dashboard',
            label: 'Dashboard',
            icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'jobs',
            label: 'Vacancies',
            icon: <Search className="w-4 h-4 shrink-0" aria-hidden="true" />,
            activeMatches: ['jobs', 'job-detail'],
          },
          {
            id: 'seeker-applications',
            label: 'Applications',
            icon: <FileCheck2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'seeker-interviews',
            label: 'Interviews',
            icon: <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'employers',
            label: 'Employers',
            icon: <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'seeker-profile',
            label: 'Profile',
            icon: <User className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
        ]
      : currentUser.role === 'employer'
      ? [
          {
            id: 'employer-dashboard',
            label: 'Dashboard',
            icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'employer-jobs',
            label: 'Postings',
            icon: <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'employer-applicants',
            label: 'Applicants',
            icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'employer-interviews',
            label: 'Interviews',
            icon: <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'employer-analytics',
            label: 'Analytics',
            icon: <BarChart3 className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'employer-profile',
            label: 'Company Profile',
            icon: <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
        ]
      : [
          {
            id: 'admin-dashboard',
            label: 'PESO Overview',
            icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-verifications',
            label: 'Verify Employers',
            icon: <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-users',
            label: 'Walk-Ins & Users',
            icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-jobs',
            label: 'All Vacancies',
            icon: <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-job-matching',
            label: 'Job Matching',
            icon: <GitBranch className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-lra',
            label: 'LRA Events',
            icon: <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-reports',
            label: 'Reports',
            icon: <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-audit-logs',
            label: 'Audit Logs',
            icon: <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
        ];

  const displayName =
    currentUser.role === 'employer'
      ? currentEmployerProfile?.companyName || currentUser.name
      : currentUser.role === 'job_seeker' && currentSeekerProfile?.firstName
      ? `${currentSeekerProfile.firstName} ${currentSeekerProfile.lastName}`.trim()
      : currentUser.name;

  const toggleTheme = () => {
    const next: AppTheme = theme === 'dark' ? 'light' : 'dark';
    setTheme(applyTheme(next));
  };

  const handleLogout = () => {
    logout();
    onNavigate('landing');
  };

  return (
    <aside
      aria-label="Desktop Portal Sidebar"
      className="w-64 shrink-0 bg-[var(--color-paper-2)] border-r border-[var(--color-rule)] sticky top-0 h-screen max-h-dvh flex flex-col z-30 select-none"
    >
      {/* Brand Header */}
      <div className="px-4 py-4 border-b border-[var(--color-rule)]">
        <button
          type="button"
          onClick={() =>
            onNavigate(
              currentUser.role === 'admin'
                ? 'admin-dashboard'
                : currentUser.role === 'employer'
                ? 'employer-dashboard'
                : 'seeker-dashboard'
            )
          }
          className="w-full flex items-center gap-2.5 text-left rounded-lg cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
        >
          <img
            src={ehanapLogo}
            alt="eHANAP Logo"
            width={36}
            height={36}
            className="w-9 h-9 object-contain shrink-0"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display text-lg font-bold tracking-tight text-[var(--color-ink)]">
                eHANAP
              </span>
              <span className="text-[10px] font-semibold bg-[var(--color-paper-3)] text-[var(--color-ink)] px-1.5 py-0.5 rounded-full border border-[var(--color-rule)]">
                PESO
              </span>
            </div>
            <p className="text-[11px] text-[var(--color-muted)] flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{roleLabel}</span>
            </p>
          </div>
        </button>
      </div>

      {/* Primary Role Action */}
      {currentUser.role === 'employer' && onOpenPostJobModal && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={onOpenPostJobModal}
            className="btn btn--primary w-full min-h-[44px] py-2 px-3 text-xs font-semibold justify-center"
          >
            <PlusCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Post New Vacancy</span>
          </button>
        </div>
      )}

      {currentUser.role === 'job_seeker' && onOpenSubscriptions && (
        <div className="px-3 pt-3">
          <button
            type="button"
            onClick={onOpenSubscriptions}
            className="btn btn--quiet w-full min-h-[44px] py-2 px-3 text-xs font-semibold justify-center"
          >
            <Sparkles className="w-4 h-4 text-[var(--color-accent)] shrink-0" aria-hidden="true" />
            <span>Job Alert Subscriptions</span>
          </button>
        </div>
      )}

      {/* Navigation Links */}
      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-1" aria-label="Portal Navigation">
        {navItems.map((item) => {
          const isActive = item.activeMatches
            ? item.activeMatches.includes(currentView)
            : currentView === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs sm:text-[13px] transition-colors cursor-pointer text-left ${
                isActive
                  ? 'bg-[var(--color-ink)] text-[var(--color-paper)] font-semibold shadow-xs'
                  : 'text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] font-medium'
              }`}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Utilities: Notifications, Theme Toggle & User */}
      <div className="p-3 border-t border-[var(--color-rule)] space-y-2">
        <div className="flex items-center gap-1.5 relative">
          <button
            type="button"
            onClick={() => setIsNotifOpen((prev) => !prev)}
            className="flex-1 min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] text-xs font-medium text-[var(--color-ink)] flex items-center justify-between gap-2 cursor-pointer transition-colors"
            aria-label="Notifications"
          >
            <span className="inline-flex items-center gap-2 truncate">
              <Bell className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Alerts</span>
            </span>
            {unreadNotifs > 0 && (
              <span className="num min-w-[20px] h-5 px-1.5 rounded-full bg-[var(--color-accent)] text-[var(--color-accent-ink)] text-[10px] font-bold inline-flex items-center justify-center">
                {unreadNotifs}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="w-11 h-11 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] text-[var(--color-ink)] flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {isNotifOpen && (
            <div className="fixed left-64 bottom-16 z-50">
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

        <div className="p-2.5 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--color-ink)] truncate">{displayName}</p>
            <p className="text-[11px] text-[var(--color-muted)] truncate">{currentUser.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            aria-label="Sign out"
            title="Sign out"
            className="w-9 h-9 rounded-lg text-[var(--color-muted)] hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer transition-colors shrink-0"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </aside>
  );
};
