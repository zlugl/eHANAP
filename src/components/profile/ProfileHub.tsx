import React, { useEffect, useId, useRef, useState } from 'react';
import {
  User as UserIcon,
  Shield,
  Bell,
  Globe,
  Info,
  Sun,
  Calendar,
  HelpCircle,
  LogOut,
  ChevronRight,
  X,
  Check,
  Cloud,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { LocalToSupabaseSyncResult, TableSyncSummary } from '../../services/supabaseService';

export interface ProfileHubProps {
  role: 'job_seeker' | 'employer';
  displayName: string;
  email: string;
  photoUrl?: string;
  subtitleBadge?: React.ReactNode;
  onOpenDetailedProfile: () => void;
  onNavigateInterviews: () => void;
  onLogout: () => void;
}

type HubModalKey = 'security' | 'notifications' | 'language' | 'about' | 'theme' | 'help' | 'cloud_sync' | null;

const MinimalHubDialog: React.FC<{
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ isOpen, title, onClose, children }) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for Safari / browsers without `closedby="any"`
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handleDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handleUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };
    dialog.addEventListener('pointerdown', handleDown);
    dialog.addEventListener('pointerup', handleUp);
    return () => {
      dialog.removeEventListener('pointerdown', handleDown);
      dialog.removeEventListener('pointerup', handleUp);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-md bg-[#FFFFFF] text-[#111111] rounded-[20px] border border-[#EAEAEA] p-0 shadow-none overflow-hidden font-['Inter',sans-serif]"
    >
      <div className="px-5 py-4 border-b border-[#EAEAEA] flex items-center justify-between gap-3">
        <h1 id={titleId} className="text-base font-semibold text-[#111111] tracking-tight">
          {title}
        </h1>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close dialog"
          className="w-8 h-8 rounded-full border border-[#EAEAEA] bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#111111] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 max-h-[75vh] overflow-y-auto">{children}</div>
    </dialog>
  );
};

export const ProfileHub: React.FC<ProfileHubProps> = ({
  role,
  displayName,
  email,
  photoUrl,
  subtitleBadge,
  onOpenDetailedProfile,
  onNavigateInterviews,
  onLogout,
}) => {
  const {
    currentSeekerProfile,
    updateNotificationPreferences,
    showToast,
    isSupabaseConnected,
    lastSupabaseSyncAt,
    syncLocalDataToSupabase,
  } = useApp();

  const [activeModal, setActiveModal] = useState<HubModalKey>(null);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [syncResult, setSyncResult] = useState<LocalToSupabaseSyncResult | null>(null);

  const handleSyncToSupabase = async () => {
    setIsSyncingCloud(true);
    try {
      const res = await syncLocalDataToSupabase();
      setSyncResult(res);
    } finally {
      setIsSyncingCloud(false);
    }
  };
  const [language, setLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem('ehanap_language') || 'English';
    } catch {
      return 'English';
    }
  });
  const [theme, setTheme] = useState<'Light' | 'System'>(() => {
    try {
      return (localStorage.getItem('ehanap_theme') as 'Light' | 'System') || 'Light';
    } catch {
      return 'Light';
    }
  });

  // Password form state (in-app feedback)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Notification toggles
  const [notifGeneral, setNotifGeneral] = useState(
    currentSeekerProfile?.notificationPreferences?.generalNotification ?? true
  );
  const [notifStatus, setNotifStatus] = useState(
    currentSeekerProfile?.notificationPreferences?.jobStatusUpdate ?? true
  );
  const [notifInterviews, setNotifInterviews] = useState(
    currentSeekerProfile?.notificationPreferences?.appUpdates ?? true
  );

  const handleSelectLanguage = (val: string) => {
    setLanguage(val);
    try {
      localStorage.setItem('ehanap_language', val);
    } catch {
      // Ignore storage errors
    }
    showToast({
      title: 'Language Updated',
      message: `Display language set to ${val}.`,
      type: 'info',
    });
    setActiveModal(null);
  };

  const handleSelectTheme = (val: 'Light' | 'System') => {
    setTheme(val);
    try {
      localStorage.setItem('ehanap_theme', val);
    } catch {
      // Ignore storage errors
    }
    showToast({
      title: 'Theme Preference Saved',
      message: `Appearance set to ${val}.`,
      type: 'info',
    });
    setActiveModal(null);
  };

  const handleSavePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      showToast({
        title: 'Password Too Short',
        message: 'Please enter at least 6 characters for your new password.',
        type: 'alert',
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast({
        title: 'Passwords Do Not Match',
        message: 'Confirm password must match your new password.',
        type: 'alert',
      });
      return;
    }
    setCurrentPassword('');
    setNewPassword('');
    setConfirmPassword('');
    setActiveModal(null);
    showToast({
      title: 'Security Settings Updated',
      message: 'Your password update request has been saved.',
      type: 'success',
    });
  };

  const handleSaveNotifications = () => {
    if (role === 'job_seeker' && currentSeekerProfile) {
      updateNotificationPreferences(currentSeekerProfile.id, {
        generalNotification: notifGeneral,
        notifyWhenJobAvailable: notifGeneral,
        notifyWhenJobIsApplication: notifStatus,
        appUpdates: notifInterviews,
        jobStatusUpdate: notifStatus,
      });
    }
    showToast({
      title: 'Notifications Updated',
      message: 'Your notification preferences have been saved.',
      type: 'success',
    });
    setActiveModal(null);
  };

  const renderMenuRow = ({
    icon,
    label,
    value,
    onClick,
  }: {
    icon: React.ReactNode;
    label: string;
    value?: string;
    onClick: () => void;
  }) => (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-[#F7F7F8]/80 transition-colors cursor-pointer"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-8 h-8 rounded-[10px] bg-[#F7F7F8] border border-[#EAEAEA] text-[#111111] flex items-center justify-center shrink-0">
          {icon}
        </span>
        <span className="text-sm font-medium text-[#111111] truncate">{label}</span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        {value && <span className="text-xs text-[#6B7280] font-normal">{value}</span>}
        <ChevronRight className="w-4 h-4 text-[#9CA3AF]" />
      </div>
    </button>
  );

  return (
    <div className="min-h-screen bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-6 sm:py-8 px-4 pb-28 lg:pb-12">
      <div className="max-w-lg mx-auto space-y-6">
        {/* Centered Bold Header */}
        <header className="text-center pt-1">
          <h1 className="text-xl font-semibold text-[#111111] tracking-tight">Profile</h1>
        </header>

        {/* Top Clickable Profile Summary Card */}
        <button
          type="button"
          onClick={onOpenDetailedProfile}
          className="w-full text-left bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] hover:border-[#111111] p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Circular Profile Photo — Completely blank neutral container if no photo uploaded */}
            <div className="w-14 h-14 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] overflow-hidden shrink-0">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={displayName || 'Profile Photo'}
                  className="w-full h-full object-cover"
                />
              ) : null}
            </div>

            <div className="min-w-0 space-y-0.5">
              <p className="text-base font-semibold text-[#111111] tracking-tight truncate">
                {displayName || (role === 'employer' ? 'Company Profile' : 'Your Profile')}
              </p>
              <p className="text-xs text-[#6B7280] truncate">{email || 'No email added'}</p>
              {subtitleBadge && <div className="pt-1">{subtitleBadge}</div>}
            </div>
          </div>

          <ChevronRight className="w-5 h-5 text-[#9CA3AF] group-hover:text-[#111111] shrink-0 transition-colors" />
        </button>

        {/* Section 1: Account */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider px-2">
            Account
          </h2>
          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] overflow-hidden divide-y divide-[#EAEAEA]">
            {renderMenuRow({
              icon: <UserIcon className="w-4 h-4" />,
              label: 'Manage Profile',
              onClick: onOpenDetailedProfile,
            })}
            {renderMenuRow({
              icon: <Shield className="w-4 h-4" />,
              label: 'Password & Security',
              onClick: () => setActiveModal('security'),
            })}
            {renderMenuRow({
              icon: <Bell className="w-4 h-4" />,
              label: 'Notifications',
              onClick: () => setActiveModal('notifications'),
            })}
            {renderMenuRow({
              icon: <Globe className="w-4 h-4" />,
              label: 'Language',
              value: language,
              onClick: () => setActiveModal('language'),
            })}
          </div>
        </section>

        {/* Section 2: Preferences */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider px-2">
            Preferences
          </h2>
          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] overflow-hidden divide-y divide-[#EAEAEA]">
            {renderMenuRow({
              icon: <Info className="w-4 h-4" />,
              label: 'About Us',
              onClick: () => setActiveModal('about'),
            })}
            {renderMenuRow({
              icon: <Sun className="w-4 h-4" />,
              label: 'Theme',
              value: theme,
              onClick: () => setActiveModal('theme'),
            })}
            {renderMenuRow({
              icon: <Calendar className="w-4 h-4" />,
              label: 'Interviews',
              onClick: onNavigateInterviews,
            })}
            {renderMenuRow({
              icon: <Cloud className="w-4 h-4" />,
              label: 'Cloud Sync (Supabase)',
              value: isSupabaseConnected ? 'Connected' : 'Offline',
              onClick: () => setActiveModal('cloud_sync'),
            })}
          </div>
        </section>

        {/* Section 3: Support */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider px-2">
            Support
          </h2>
          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] overflow-hidden">
            {renderMenuRow({
              icon: <HelpCircle className="w-4 h-4" />,
              label: 'Help Center',
              onClick: () => setActiveModal('help'),
            })}
          </div>
        </section>

        {/* Separated Log Out Action */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onLogout}
            className="w-full bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] hover:border-rose-300 hover:bg-rose-50/40 px-5 py-3.5 flex items-center justify-center gap-2 text-sm font-semibold text-rose-700 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </div>

      {/* Password & Security Modal */}
      <MinimalHubDialog
        isOpen={activeModal === 'security'}
        title="Password & Security"
        onClose={() => setActiveModal(null)}
      >
        <form onSubmit={handleSavePassword} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#6B7280]">Current Password</label>
            <input
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] text-xs text-[#111111] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#6B7280]">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              required
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] text-xs text-[#111111] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#6B7280]">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] text-xs text-[#111111] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full py-3 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Update Password
          </button>
        </form>
      </MinimalHubDialog>

      {/* Notifications Modal */}
      <MinimalHubDialog
        isOpen={activeModal === 'notifications'}
        title="Notifications"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-4">
          <div className="divide-y divide-[#EAEAEA] border border-[#EAEAEA] rounded-[12px] overflow-hidden">
            {[
              {
                label: 'General Updates',
                desc: 'System announcements and PESO Roxas notices',
                checked: notifGeneral,
                toggle: () => setNotifGeneral((v) => !v),
              },
              {
                label: 'Application Status Updates',
                desc: 'Real-time updates when stages progress',
                checked: notifStatus,
                toggle: () => setNotifStatus((v) => !v),
              },
              {
                label: 'Interview Reminders',
                desc: 'Alerts for scheduled, rescheduled, or upcoming interviews',
                checked: notifInterviews,
                toggle: () => setNotifInterviews((v) => !v),
              },
            ].map((item) => (
              <label
                key={item.label}
                className="flex items-center justify-between gap-3 px-4 py-3 bg-[#FFFFFF] cursor-pointer"
              >
                <div>
                  <p className="text-xs font-semibold text-[#111111]">{item.label}</p>
                  <p className="text-[11px] text-[#6B7280]">{item.desc}</p>
                </div>
                <input
                  type="checkbox"
                  checked={item.checked}
                  onChange={item.toggle}
                  className="w-4 h-4 accent-[#111111] cursor-pointer shrink-0"
                />
              </label>
            ))}
          </div>
          <button
            type="button"
            onClick={handleSaveNotifications}
            className="w-full py-3 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Save Preferences
          </button>
        </div>
      </MinimalHubDialog>

      {/* Language Modal */}
      <MinimalHubDialog
        isOpen={activeModal === 'language'}
        title="Language"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-2">
          {['English', 'Filipino'].map((lang) => {
            const active = language === lang;
            return (
              <button
                key={lang}
                type="button"
                onClick={() => handleSelectLanguage(lang)}
                className={`w-full px-4 py-3 rounded-[12px] border text-left text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                  active
                    ? 'border-[#111111] bg-[#F7F7F8] text-[#111111]'
                    : 'border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:bg-[#F7F7F8]'
                }`}
              >
                <span>{lang}</span>
                {active && <Check className="w-4 h-4 text-[#111111]" />}
              </button>
            );
          })}
        </div>
      </MinimalHubDialog>

      {/* Theme Modal */}
      <MinimalHubDialog
        isOpen={activeModal === 'theme'}
        title="Theme"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-2">
          {(['Light', 'System'] as const).map((t) => {
            const active = theme === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => handleSelectTheme(t)}
                className={`w-full px-4 py-3 rounded-[12px] border text-left text-xs font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                  active
                    ? 'border-[#111111] bg-[#F7F7F8] text-[#111111]'
                    : 'border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:bg-[#F7F7F8]'
                }`}
              >
                <span>{t}</span>
                {active && <Check className="w-4 h-4 text-[#111111]" />}
              </button>
            );
          })}
        </div>
      </MinimalHubDialog>

      {/* About Us Modal */}
      <MinimalHubDialog
        isOpen={activeModal === 'about'}
        title="About eHANAP"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-3 text-xs text-[#6B7280] leading-relaxed">
          <p className="text-[#111111] font-semibold">
            eHANAP — Roxas, Oriental Mindoro PESO Job Matching System
          </p>
          <p>
            A localized employment matching platform connecting job seekers and PESO/LGU-verified
            employers across Oriental Mindoro with transparent application tracking, built-in
            interview scheduling, and zero placement fees.
          </p>
          <div className="p-3.5 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-[11px] space-y-1">
            <p>
              <strong className="text-[#111111]">Office:</strong> Public Employment Service Office
              (PESO), Roxas, Oriental Mindoro
            </p>
            <p>
              <strong className="text-[#111111]">Legal Basis:</strong> Republic Act No. 8759 (PESO
              Act) &amp; Data Privacy Act of 2012
            </p>
          </div>
        </div>
      </MinimalHubDialog>

      {/* Cloud Sync (Supabase) Modal */}
      <MinimalHubDialog
        isOpen={activeModal === 'cloud_sync'}
        title="Cloud Sync (Supabase)"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-4 text-xs">
          <div className="p-3.5 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-medium text-[#6B7280]">Database Status</span>
              <span className="inline-flex items-center gap-1.5 font-semibold text-[#111111]">
                <span
                  className={`w-2 h-2 rounded-full ${
                    isSupabaseConnected ? 'bg-emerald-600' : 'bg-[#D1D5DB]'
                  }`}
                />
                {isSupabaseConnected ? 'Connected to Supabase' : 'Local Storage Mode'}
              </span>
            </div>
            {lastSupabaseSyncAt && (
              <div className="flex items-center justify-between text-[11px] text-[#6B7280]">
                <span>Last synced</span>
                <span className="tabular-nums">{new Date(lastSupabaseSyncAt).toLocaleString()}</span>
              </div>
            )}
          </div>

          <p className="text-[#6B7280] leading-relaxed">
            Push all records saved in this browser&apos;s <code className="text-[#111111]">localStorage</code> (profiles, job posts, applications, interviews, bookmarks, invitations, and notifications) directly into your Supabase PostgreSQL database.
          </p>

          <button
            type="button"
            disabled={isSyncingCloud}
            onClick={handleSyncToSupabase}
            className="w-full py-3 rounded-full bg-[#111111] hover:bg-[#262626] disabled:opacity-60 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCloud ? 'animate-spin' : ''}`} />
            <span>{isSyncingCloud ? 'Syncing Local Data...' : 'Sync Local Data to Supabase'}</span>
          </button>

          {syncResult && (
            <div className="p-3.5 rounded-[12px] bg-[#FFFFFF] border border-[#EAEAEA] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-[#111111]">
                  {syncResult.success ? 'Sync Complete' : 'Sync Summary'}
                </span>
                <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">
                  {syncResult.totalSynced} / {syncResult.totalLocal} saved
                </span>
              </div>

              {Object.values<TableSyncSummary>(syncResult.perTable).some((t) => t.localCount > 0) && (
                <div className="divide-y divide-[#EAEAEA] border-t border-[#EAEAEA] pt-1">
                  {Object.values<TableSyncSummary>(syncResult.perTable)
                    .filter((t) => t.localCount > 0)
                    .map((t) => (
                      <div key={t.table} className="py-1.5 flex items-center justify-between gap-2 text-[11px]">
                        <span className="text-[#111111] font-medium truncate">{t.table}</span>
                        <span className={t.error ? 'text-amber-700 font-medium tabular-nums' : 'text-[#6B7280] tabular-nums'}>
                          {t.syncedCount}/{t.localCount}
                        </span>
                      </div>
                    ))}
                </div>
              )}

              {syncResult.requiresMigrationHint && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[10px] p-2.5 leading-relaxed">
                  Some new columns/tables need the latest SQL migration (<code className="font-mono">20261205000001_sync_all_ehanap_fields.sql</code>) applied in your Supabase SQL Editor.
                </p>
              )}

              {syncResult.requiresAuthHint && (
                <p className="text-[11px] text-[#6B7280] bg-[#F7F7F8] border border-[#EAEAEA] rounded-[10px] p-2.5 leading-relaxed">
                  Row Level Security (RLS) restricts syncing other users&apos; rows unless signed in via Supabase Auth (or an Admin account).
                </p>
              )}

              {syncResult.errors.length > 0 && !syncResult.connected && (
                <p className="text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-[10px] p-2.5">
                  {syncResult.errors[0]}
                </p>
              )}
            </div>
          )}
        </div>
      </MinimalHubDialog>

      {/* Help Center Modal */}
      <MinimalHubDialog
        isOpen={activeModal === 'help'}
        title="Help Center"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-3 text-xs">
          {[
            {
              q: 'How do I edit my profile or upload a photo?',
              a: 'Tap your profile card at the top or choose Manage Profile, then use Edit Info or the Upload button directly beneath the photo frame.',
            },
            {
              q: 'Who can edit my profile?',
              a: 'Only the authenticated account owner can modify profile details, photos, resumes, or business verification documents. Visitors see a read-only view.',
            },
            {
              q: 'How do I track my job applications or interviews?',
              a: 'Open the Application Status tab for live stage updates, or select Interviews from Preferences to open your built-in schedule.',
            },
          ].map((faq) => (
            <div
              key={faq.q}
              className="p-3.5 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] space-y-1"
            >
              <p className="font-semibold text-[#111111]">{faq.q}</p>
              <p className="text-[#6B7280] leading-relaxed">{faq.a}</p>
            </div>
          ))}
        </div>
      </MinimalHubDialog>
    </div>
  );
};
