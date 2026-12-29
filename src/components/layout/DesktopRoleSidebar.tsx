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
  LogOut,
  GitBranch,
  MapPin,
  Settings,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { NotificationDrawer } from '../NotificationDrawer';
import { getFilteredUserNotifications } from '../../utils/notificationUtils';
import { supabase } from '../../lib/supabase';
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

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [sidebarLogoError, setSidebarLogoError] = useState(false);
  const [pesoAppRole, setPesoAppRole] = useState<string>('peso_head');
  const [pesoAssignedModules, setPesoAssignedModules] = useState<string[] | null>(null);

  useEffect(() => {
    if (currentUser?.role !== 'admin') return;
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const meta = data?.session?.user?.app_metadata || {};
        const role = String(meta.role || '').trim().toLowerCase();
        if (role) setPesoAppRole(role);
        if (role === 'peso_staff' && Array.isArray(meta.assigned_modules)) {
          setPesoAssignedModules(meta.assigned_modules as string[]);
        } else {
          setPesoAssignedModules(null);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser?.id, currentUser?.role]);
  const employerThumbUrl =
    currentUser?.role === 'employer'
      ? currentEmployerProfile?.logoUrl || currentUser?.avatar || (currentUser as any)?.avatarUrl || ''
      : '';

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
      ? 'Employer Workspace'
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
            label: 'My Vacancies',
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
            label: 'Company & Permits',
            icon: <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
        ]
      : [
          {
            id: 'admin-dashboard',
            label: 'Dashboard',
            icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-verifications',
            label: 'Employers',
            icon: <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-users',
            label: 'Seekers & Walk-Ins',
            icon: <Users className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-jobs',
            label: 'Vacancies',
            icon: <Briefcase className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-job-matching',
            label: 'Matching & Referrals',
            icon: <GitBranch className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-lra',
            label: 'LRA & Bulletins',
            icon: <Calendar className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-reports',
            label: 'Reports & Analytics',
            icon: <FileSpreadsheet className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-audit-logs',
            label: 'Audit Logs',
            icon: <ClipboardList className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-manage-staff',
            label: 'Manage PESO Staff',
            icon: <User className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
          {
            id: 'admin-matching-diagnostics',
            label: 'Matching Diagnostics',
            icon: <GitBranch className="w-4 h-4 shrink-0" aria-hidden="true" />,
          },
        ].filter((item) => {
          if (pesoAppRole !== 'peso_staff' || !pesoAssignedModules) return true;
          const moduleMap: Record<string, string> = {
            'admin-dashboard': 'overview',
            'admin-verifications': 'verify_employers',
            'admin-users': 'walk_ins',
            'admin-jobs': 'all_vacancies',
            'admin-job-matching': 'job_matching',
            'admin-lra': 'lra_events',
            'admin-reports': 'reports',
          };
          const modKey = moduleMap[item.id];
          return Boolean(modKey && pesoAssignedModules.includes(modKey));
        });

  const displayName =
    currentUser.role === 'employer'
      ? currentEmployerProfile?.companyName || currentUser.name
      : currentUser.role === 'job_seeker' && currentSeekerProfile?.firstName
      ? `${currentSeekerProfile.firstName} ${currentSeekerProfile.lastName}`.trim()
      : currentUser.name;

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
                {currentUser.role === 'employer' ? 'EMPLOYER' : 'PESO'}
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
            <React.Fragment key={item.id}>
              {(item.id === 'admin-audit-logs' || item.id === 'employer-profile') && (
                <div className="my-2 border-t border-[var(--color-rule)]" role="separator" />
              )}
              <button
                type="button"
                onClick={() => onNavigate(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs sm:text-[13px] transition-colors cursor-pointer text-left ${
                  isActive
                    ? 'bg-[#EBF3FF] text-[#0055D4] border border-[#BFDBFE] dark:bg-[#0068FF]/20 dark:text-[#93C5FD] dark:border-[#3B82F6]/30 font-semibold shadow-2xs'
                    : 'text-[var(--color-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] font-medium'
                }`}
              >
                {item.icon}
                <span className="truncate">{item.label}</span>
              </button>
            </React.Fragment>
          );
        })}
      </nav>

      {/* Bottom Utilities: Profile & Settings (PESO & Employer), Notifications & User */}
      <div className="p-3 border-t border-[var(--color-rule)] space-y-2">
        {(currentUser.role === 'admin' || currentUser.role === 'employer') && (
          <button
            type="button"
            onClick={() =>
              onNavigate(currentUser.role === 'admin' ? 'admin-settings' : 'employer-profile')
            }
            aria-current={
              currentUser.role === 'admin' && currentView === 'admin-settings'
                ? 'page'
                : undefined
            }
            className={`w-full min-h-[44px] px-3 py-2 rounded-xl flex items-center gap-2.5 text-xs transition-colors cursor-pointer text-left ${
              currentUser.role === 'admin' && currentView === 'admin-settings'
                ? 'bg-[#EBF3FF] text-[#0055D4] border border-[#BFDBFE] dark:bg-[#0068FF]/20 dark:text-[#93C5FD] dark:border-[#3B82F6]/30 font-semibold shadow-2xs'
                : 'border border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] text-[var(--color-ink)] font-medium'
            }`}
          >
            <Settings className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="truncate">Profile &amp; Settings</span>
          </button>
        )}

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
          {currentUser.role === 'admin' || currentUser.role === 'employer' ? (
            <button
              type="button"
              onClick={() =>
                onNavigate(currentUser.role === 'admin' ? 'admin-settings' : 'employer-profile')
              }
              title="Open Profile & Settings"
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left rounded-lg hover:opacity-85 transition-opacity cursor-pointer"
            >
              {employerThumbUrl && !sidebarLogoError && (
                <img
                  src={employerThumbUrl}
                  alt={`${displayName} logo`}
                  className="w-9 h-9 rounded-lg object-cover border border-[var(--color-rule)] shrink-0"
                  onError={() => setSidebarLogoError(true)}
                  loading="lazy"
                  decoding="async"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--color-ink)] truncate">{displayName}</p>
                <p className="text-[11px] text-[var(--color-muted)] truncate">{currentUser.email}</p>
              </div>
            </button>
          ) : (
            <div className="flex items-center gap-2.5 min-w-0">
              {employerThumbUrl && !sidebarLogoError && (
                <img
                  src={employerThumbUrl}
                  alt={`${displayName} logo`}
                  className="w-9 h-9 rounded-lg object-cover border border-[var(--color-rule)] shrink-0"
                  onError={() => setSidebarLogoError(true)}
                  loading="lazy"
                  decoding="async"
                />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[var(--color-ink)] truncate">{displayName}</p>
                <p className="text-[11px] text-[var(--color-muted)] truncate">{currentUser.email}</p>
              </div>
            </div>
          )}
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
