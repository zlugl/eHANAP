import React, { useEffect, useId, useRef, useState } from 'react';
import {
  User as UserIcon,
  Shield,
  Bell,
  Globe,
  Info,
  Sun,
  Moon,
  Calendar,
  HelpCircle,
  LogOut,
  ChevronRight,
  X,
  Check,
  FileText,
  Eye,
  Sparkles,
  Scale,
  Lock,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { AppTheme, getStoredTheme, applyTheme } from '../../utils/theme';
import ehanapIcon from '../../assets/ehanap-icon.png';

export interface ProfileHubProps {
  role: 'job_seeker' | 'employer';
  displayName: string;
  email: string;
  photoUrl?: string;
  subtitleBadge?: React.ReactNode;
  onOpenDetailedProfile: () => void;
  onOpenManageProfile?: () => void;
  manageProfileProgress?: string;
  onOpenJobSeekingStatus?: () => void;
  jobSeekingStatusLabel?: string;
  jobSeekingStatusDotClass?: string;
  onOpenNotificationsPage?: () => void;
  onOpenHelpCenterPage?: () => void;
  onNavigateInterviews: () => void;
  onOpenResumeBuilder?: () => void;
  onOpenPreviewResume?: () => void;
  onOpenAtsCheck?: () => void;
  onNavigateTerms?: () => void;
  onNavigatePrivacy?: () => void;
  onLogout: () => void;
}

type HubModalKey = 'security' | 'notifications' | 'language' | 'about' | 'theme' | 'help' | null;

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
        <h2 id={titleId} className="text-base font-semibold text-[#111111] tracking-tight">
          {title}
        </h2>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close dialog"
          className="w-11 h-11 rounded-full border border-[#EAEAEA] bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#111111] flex items-center justify-center cursor-pointer transition-colors shrink-0 touch-manipulation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-5 max-h-[78dvh] overflow-y-auto">{children}</div>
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
  onOpenManageProfile,
  manageProfileProgress,
  onOpenJobSeekingStatus,
  jobSeekingStatusLabel,
  jobSeekingStatusDotClass,
  onOpenNotificationsPage,
  onOpenHelpCenterPage,
  onNavigateInterviews,
  onOpenResumeBuilder,
  onOpenPreviewResume,
  onOpenAtsCheck,
  onNavigateTerms,
  onNavigatePrivacy,
  onLogout,
}) => {
  const {
    currentSeekerProfile,
    updateNotificationPreferences,
    showToast,
  } = useApp();

  const [activeModal, setActiveModal] = useState<HubModalKey>(null);
  const [language, setLanguage] = useState<string>(() => {
    try {
      return localStorage.getItem('ehanap_language') || 'English';
    } catch {
      return 'English';
    }
  });
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());

  useEffect(() => {
    const syncTheme = () => setTheme(getStoredTheme());
    const onThemeChange = (e: Event) => {
      const next = (e as CustomEvent<AppTheme>).detail;
      if (next === 'light' || next === 'dark') setTheme(next);
    };
    window.addEventListener('ehanap-theme-change', onThemeChange);
    window.addEventListener('storage', syncTheme);
    return () => {
      window.removeEventListener('ehanap-theme-change', onThemeChange);
      window.removeEventListener('storage', syncTheme);
    };
  }, []);

  useEffect(() => {
    if (activeModal === 'theme') {
      setTheme(getStoredTheme());
    }
  }, [activeModal]);

  // Password form state (persisted via Supabase Auth)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [isGoogleOAuthUser, setIsGoogleOAuthUser] = useState(false);

  useEffect(() => {
    if (activeModal !== 'security' || !isSupabaseConfigured()) {
      setIsGoogleOAuthUser(false);
      return;
    }
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        setIsGoogleOAuthUser(data?.session?.user?.app_metadata?.provider === 'google');
      })
      .catch(() => {
        if (active) setIsGoogleOAuthUser(false);
      });
    return () => {
      active = false;
    };
  }, [activeModal]);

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

  const handleSelectTheme = (val: AppTheme) => {
    const applied = applyTheme(val);
    setTheme(applied);
    showToast({
      title: 'Theme Updated',
      message: `Switched appearance to ${applied === 'dark' ? 'Dark' : 'Light'} mode.`,
      type: 'info',
    });
    setActiveModal(null);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');

    if (!newPassword || newPassword.length < 6) {
      setPasswordError('Please enter at least 6 characters for your new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Confirm password must match your new password.');
      return;
    }
    if (currentPassword && currentPassword === newPassword) {
      setPasswordError('Your new password must be different from your current password.');
      return;
    }

    if (!isSupabaseConfigured()) {
      setPasswordError('Password changes require an active Supabase authentication connection.');
      return;
    }

    setIsUpdatingPassword(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const activeSession = sessionData?.session;
      if (!activeSession) {
        setPasswordError(
          'Your Supabase session is not active. Please sign out and sign in again (or use Forgot Password) to update your cloud password.'
        );
        return;
      }

      const isGoogleProvider = activeSession.user?.app_metadata?.provider === 'google';
      const sessionEmail = (activeSession.user?.email || email || '').trim().toLowerCase();

      if (!isGoogleProvider) {
        if (!currentPassword.trim()) {
          setPasswordError('Please enter your current password to verify your identity.');
          return;
        }
        if (!sessionEmail) {
          setPasswordError('Unable to verify your account email. Please sign in again.');
          return;
        }
        const { error: reauthErr } = await supabase.auth.signInWithPassword({
          email: sessionEmail,
          password: currentPassword,
        });
        if (reauthErr) {
          setPasswordError('Current password is incorrect. Please check and try again.');
          return;
        }
      }

      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });
      if (updateErr) {
        setPasswordError(updateErr.message || 'Failed to update password in Supabase Auth.');
        return;
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordError('');
      setActiveModal(null);
      showToast({
        title: 'Password Updated',
        message: 'Your account password has been updated securely.',
        type: 'success',
      });
    } catch (err: any) {
      setPasswordError(err?.message || 'An unexpected error occurred while updating your password.');
    } finally {
      setIsUpdatingPassword(false);
    }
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
    valueDotClass,
    onClick,
  }: {
    icon: React.ReactNode;
    label: string;
    value?: string;
    valueDotClass?: string;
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
        {value && (
          <span className="inline-flex items-center gap-1.5 text-xs text-[#6B7280] font-medium">
            {valueDotClass && (
              <span className={`w-2 h-2 rounded-full shrink-0 ${valueDotClass}`} aria-hidden="true" />
            )}
            <span>{value}</span>
          </span>
        )}
        <ChevronRight className="w-4 h-4 text-[#525866]" />
      </div>
    </button>
  );

  return (
    <div className="min-h-dvh bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-6 sm:py-8 px-4 pb-28 lg:pb-12">
      <div className="max-w-lg mx-auto space-y-6">
        {/* Centered Bold Header */}
        <header className="text-center pt-1">
          <h1 className="text-xl font-semibold text-[#111111] tracking-tight">Profile</h1>
        </header>

        {/* Top Clickable Profile Summary Card */}
        <button
          type="button"
          onClick={onOpenDetailedProfile}
          className="w-full min-h-[76px] text-left bg-[#FFFFFF] rounded-[20px] border border-slate-200 dark:border-white/10 hover:border-[#0B5FFF]/40 focus-visible:outline-2 focus-visible:outline-[#0B5FFF] p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors cursor-pointer group"
        >
          <div className="flex items-center gap-3.5 min-w-0">
            {/* Circular Profile Photo — Completely blank neutral container if no photo uploaded */}
            <div className="w-14 h-14 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] overflow-hidden shrink-0">
              {photoUrl ? (
                <img
                  src={photoUrl}
                  alt={displayName || 'Profile Photo'}
                  className="w-full h-full object-cover"
                loading="lazy" decoding="async"/>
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

          <ChevronRight className="w-5 h-5 text-[#525866] group-hover:text-[#111111] shrink-0 transition-colors" />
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
              value: role === 'job_seeker' ? manageProfileProgress : undefined,
              onClick: onOpenManageProfile || onOpenDetailedProfile,
            })}
            {role === 'job_seeker' && onOpenJobSeekingStatus &&
              renderMenuRow({
                icon: <Eye className="w-4 h-4" />,
                label: 'Job Seeking Status',
                value: jobSeekingStatusLabel,
                valueDotClass: jobSeekingStatusDotClass,
                onClick: onOpenJobSeekingStatus,
              })}
            {renderMenuRow({
              icon: <Shield className="w-4 h-4" />,
              label: 'Password & Security',
              onClick: () => setActiveModal('security'),
            })}
            {renderMenuRow({
              icon: <Bell className="w-4 h-4" />,
              label: 'Notifications',
              onClick: onOpenNotificationsPage || (() => setActiveModal('notifications')),
            })}
            {role !== 'job_seeker' &&
              renderMenuRow({
                icon: <Globe className="w-4 h-4" />,
                label: 'Language',
                value: language,
                onClick: () => setActiveModal('language'),
              })}
          </div>
        </section>

        {/* Section 2: Resume Tools (Job Seekers Only) */}
        {role === 'job_seeker' && (onOpenResumeBuilder || onOpenPreviewResume || onOpenAtsCheck) && (
          <section className="space-y-2">
            <h2 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider px-2">
              Resume Tools
            </h2>
            <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] overflow-hidden divide-y divide-[#EAEAEA]">
              {onOpenResumeBuilder &&
                renderMenuRow({
                  icon: <FileText className="w-4 h-4" />,
                  label: 'Resume Builder',
                  onClick: onOpenResumeBuilder,
                })}
              {onOpenPreviewResume &&
                renderMenuRow({
                  icon: <Eye className="w-4 h-4" />,
                  label: 'Preview Resume',
                  onClick: onOpenPreviewResume,
                })}
              {onOpenAtsCheck &&
                renderMenuRow({
                  icon: <Sparkles className="w-4 h-4" />,
                  label: 'ATS Resume Check',
                  onClick: onOpenAtsCheck,
                })}
            </div>
          </section>
        )}

        {/* Section 3: Preferences */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider px-2">
            Preferences
          </h2>
          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] overflow-hidden divide-y divide-[#EAEAEA]">
            {renderMenuRow({
              icon: theme === 'dark' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />,
              label: 'Theme',
              value: theme === 'dark' ? 'Dark' : 'Light',
              onClick: () => setActiveModal('theme'),
            })}
            {renderMenuRow({
              icon: <Calendar className="w-4 h-4" />,
              label: 'Interviews',
              onClick: onNavigateInterviews,
            })}
          </div>
        </section>

        {/* Section 4: Support & Legal */}
        <section className="space-y-2">
          <h2 className="text-xs font-semibold text-[#6B7280] uppercase tracking-wider px-2">
            Support &amp; Legal
          </h2>
          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] overflow-hidden divide-y divide-[#EAEAEA]">
            {renderMenuRow({
              icon: <HelpCircle className="w-4 h-4" />,
              label: 'Help Center',
              onClick: onOpenHelpCenterPage || (() => setActiveModal('help')),
            })}
            {renderMenuRow({
              icon: <Info className="w-4 h-4" />,
              label: 'About Us',
              onClick: () => setActiveModal('about'),
            })}
            {renderMenuRow({
              icon: <Scale className="w-4 h-4" />,
              label: 'Terms of Use',
              onClick: () => onNavigateTerms?.(),
            })}
            {renderMenuRow({
              icon: <Lock className="w-4 h-4" />,
              label: 'Privacy Policy',
              onClick: () => onNavigatePrivacy?.(),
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
        onClose={() => {
          setPasswordError('');
          setCurrentPassword('');
          setNewPassword('');
          setConfirmPassword('');
          setActiveModal(null);
        }}
      >
        <form onSubmit={handleSavePassword} className="space-y-4">
          {passwordError && (
            <div className="p-3 rounded-[12px] bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium leading-relaxed">
              {passwordError}
            </div>
          )}
          {isGoogleOAuthUser ? (
            <div className="p-3 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-[#525866] text-xs leading-relaxed">
              Signed in with Google. Set a password to also sign in with your email.
            </div>
          ) : (
            <div className="space-y-1">
              <label className="block text-xs font-medium text-[#525866]">Current Password</label>
              <input
                type="password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                autoComplete="current-password"
                required
                className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] text-xs text-[#111111] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none"
              />
            </div>
          )}
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#525866]">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              autoComplete="new-password"
              minLength={6}
              required
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] text-xs text-[#111111] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none"
            />
          </div>
          <div className="space-y-1">
            <label className="block text-xs font-medium text-[#525866]">Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              autoComplete="new-password"
              minLength={6}
              required
              className="w-full px-3.5 py-2.5 rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] text-xs text-[#111111] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isUpdatingPassword}
            className="w-full py-3 rounded-full bg-[#111111] hover:bg-[#262626] disabled:opacity-60 text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            {isUpdatingPassword ? 'Updating Password...' : 'Update Password'}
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

      {/* Theme Modal (Light & Dark Only) */}
      <MinimalHubDialog
        isOpen={activeModal === 'theme'}
        title="Theme"
        onClose={() => setActiveModal(null)}
      >
        <div className="space-y-2">
          {(
            [
              { value: 'light' as AppTheme, label: 'Light', desc: 'Clean bright surfaces', icon: <Sun className="w-4 h-4" /> },
              { value: 'dark' as AppTheme, label: 'Dark', desc: 'Low-glare charcoal theme', icon: <Moon className="w-4 h-4" /> },
            ]
          ).map((option) => {
            const active = theme === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => handleSelectTheme(option.value)}
                className={`w-full px-4 py-3 rounded-[12px] border text-left text-xs font-semibold flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                  active
                    ? 'border-[#111111] bg-[#F7F7F8] text-[#111111]'
                    : 'border-[#EAEAEA] bg-[#FFFFFF] text-[#111111] hover:bg-[#F7F7F8]'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-[10px] bg-[#F7F7F8] border border-[#EAEAEA] text-[#111111] flex items-center justify-center shrink-0">
                    {option.icon}
                  </span>
                  <div>
                    <p className="text-xs font-semibold text-[#111111]">{option.label}</p>
                    <p className="text-[11px] font-normal text-[#6B7280]">{option.desc}</p>
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-[#111111] shrink-0" />}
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
          <div className="flex items-center gap-3">
            <img
              src={ehanapIcon}
              alt="eHANAP Logo"
              width={40}
              height={40}
              className="w-10 h-10 rounded-xl object-contain shrink-0"
            />
            <p className="text-[#111111] font-semibold">
              eHANAP — Roxas, Oriental Mindoro PESO Job Matching System
            </p>
          </div>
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
