import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  Calendar,
  CheckCheck,
  FileCheck2,
  Megaphone,
  Sparkles,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { getFilteredUserNotifications } from '../../utils/notificationUtils';
import { formatReadableDateTime } from '../../utils/addressUtils';

interface SeekerNotificationsPageProps {
  onNavigate: (view: string, params?: any) => void;
  onBack: () => void;
}

function getDateGroup(iso?: string): 'Today' | 'Yesterday' | 'Earlier' {
  if (!iso) return 'Earlier';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Earlier';
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;
  const ts = d.getTime();
  if (ts >= startOfToday) return 'Today';
  if (ts >= startOfYesterday) return 'Yesterday';
  return 'Earlier';
}

export const SeekerNotificationsPage: React.FC<SeekerNotificationsPageProps> = ({
  onNavigate,
  onBack,
}) => {
  const {
    currentUser,
    currentSeekerProfile,
    notifications,
    applications,
    interviews,
    referralSlips,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  const userNotifs = useMemo(() => {
    if (!currentUser) return [];
    return getFilteredUserNotifications(
      notifications,
      currentUser,
      currentSeekerProfile,
      applications,
      interviews,
      referralSlips
    );
  }, [notifications, currentUser, currentSeekerProfile, applications, interviews, referralSlips]);

  const unreadCount = userNotifs.filter((n) => !n.read).length;

  const grouped = useMemo(() => {
    const groups: Record<'Today' | 'Yesterday' | 'Earlier', typeof userNotifs> = {
      Today: [],
      Yesterday: [],
      Earlier: [],
    };
    userNotifs.forEach((n) => {
      groups[getDateGroup(n.createdAt)].push(n);
    });
    return groups;
  }, [userNotifs]);

  const handleOpenNotification = (notif: any) => {
    if (!notif.read && markNotificationRead) {
      markNotificationRead(notif.id);
    }
    const type = String(notif.type || '').toLowerCase();
    const title = String(notif.title || '').toLowerCase();
    if (notif.jobId) {
      onNavigate('job-detail', { jobId: notif.jobId });
    } else if (type.includes('interview') || title.includes('interview')) {
      onNavigate('seeker-interviews');
    } else if (type.includes('application') || type.includes('status') || title.includes('application')) {
      onNavigate('seeker-applications');
    } else {
      onNavigate('jobs');
    }
  };

  const renderIcon = (type?: string) => {
    const t = String(type || '').toLowerCase();
    if (t.includes('interview')) return <Calendar className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400" />;
    if (t.includes('application') || t.includes('status')) {
      return <FileCheck2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    }
    if (t.includes('bulletin') || t.includes('peso')) {
      return <Megaphone className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400" />;
    }
    if (t.includes('match') || t.includes('invite')) {
      return <Sparkles className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400" />;
    }
    return <Briefcase className="w-4 h-4 text-[#0B5FFF] dark:text-blue-400" />;
  };

  return (
    <div className="max-w-3xl mx-auto pb-24 space-y-6">
      {/* In-Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back"
            className="min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Notifications
            </h1>
            {unreadCount > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#0B5FFF] text-[#FFFFFF] text-xs font-bold tabular-nums">
                {unreadCount} NEW
              </span>
            )}
          </div>
        </div>

        {unreadCount > 0 && currentUser && (
          <button
            type="button"
            onClick={() =>
              markAllNotificationsRead(currentUser.id, {
                userEmail: currentUser.email,
                seekerId: currentSeekerProfile?.id,
                seekerUserId: currentSeekerProfile?.userId,
                currentUserRole: currentUser.role,
              })
            }
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-[#0B5FFF] dark:text-blue-400 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all as read
          </button>
        )}
      </div>

      {/* Empty State or Grouped List */}
      {userNotifs.length === 0 ? (
        <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 p-10 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#0B5FFF] dark:text-blue-400 mx-auto flex items-center justify-center">
            <Bell className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            You&apos;re all caught up
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            New job matches, employer invitations, interview schedules, and Roxas PESO updates will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {(['Today', 'Yesterday', 'Earlier'] as const).map((groupName) => {
            const items = grouped[groupName];
            if (items.length === 0) return null;
            return (
              <section key={groupName} className="space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 px-1">
                  {groupName}
                </h2>
                <div className="space-y-2">
                  {items.map((notif) => (
                    <button
                      key={notif.id}
                      type="button"
                      onClick={() => handleOpenNotification(notif)}
                      className={`w-full text-left p-4 rounded-2xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                        notif.read
                          ? 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20'
                          : 'bg-blue-50/50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 hover:bg-blue-50 dark:hover:bg-blue-500/15'
                      }`}
                    >
                      <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-white/10 flex items-center justify-center shrink-0">
                        {renderIcon(notif.type)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                            {notif.title}
                          </p>
                          {!notif.read && (
                            <span className="w-2.5 h-2.5 rounded-full bg-[#0B5FFF] shrink-0 mt-1" />
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                          {notif.message}
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5">
                          {notif.createdAt && (
                            <p className="text-[11px] text-slate-400 dark:text-slate-500">
                              {formatReadableDateTime(notif.createdAt)}
                            </p>
                          )}
                          {(notif as any).actionUrl && (
                            <span className="text-xs font-medium text-[#0B5FFF] dark:text-blue-400">
                              {(notif as any).actionUrl === 'seeker-profile'
                                ? 'Finish Profile →'
                                : 'Explore Vacancies →'}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
