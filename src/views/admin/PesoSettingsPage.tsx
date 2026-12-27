import React, { useCallback, useEffect, useState } from 'react';
import {
  User,
  Lock,
  Sun,
  Moon,
  Bell,
  Shield,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  LogOut,
  Smartphone,
  Loader2,
  Phone,
  Check,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useApp } from '../../context/AppContext';
import { resolveApiUrl } from '../../utils/apiBase';
import { applyTheme, getStoredTheme, type AppTheme } from '../../utils/theme';

interface PesoSettingsPageProps {
  onNavigate?: (view: string) => void;
}

interface StaffProfileData {
  user_id: string;
  full_name: string;
  email: string;
  role: 'peso_head' | 'peso_staff';
  work_role: string;
  assigned_modules: string[];
  must_change_password: boolean;
  activated_at: string | null;
  created_at: string | null;
  contact_number: string | null;
  password_changed_at: string | null;
  alert_prefs: Record<string, boolean>;
}

const WORK_ROLE_LABELS: Record<string, string> = {
  peso_head: 'Head Admin (Full Access)',
  verification_staff: 'Employer & Vacancy Verification Staff',
  intake_lra_staff: 'Walk-In Intake & LRA Staff',
  reports_viewer: 'Monitoring & Reports Staff (Read-Only)',
  custom: 'Custom Module Access',
};

const MODULE_LABELS: Record<string, string> = {
  overview: 'Dashboard',
  verify_employers: 'Employers',
  all_vacancies: 'Vacancies',
  walk_ins: 'Seekers & Walk-Ins',
  lra_events: 'LRA & Bulletins',
  job_matching: 'Matching & Referrals',
  reports: 'Reports & Analytics',
};

const ALERT_CATEGORIES: Array<{
  key: 'employers' | 'vacancies' | 'walk_ins' | 'lra' | 'matching';
  moduleKey: string;
  label: string;
  description: string;
}> = [
  {
    key: 'employers',
    moduleKey: 'verify_employers',
    label: 'Employer Verification & Renewals',
    description: 'New employer registrations, permit uploads, and 1-year renewal alerts.',
  },
  {
    key: 'vacancies',
    moduleKey: 'all_vacancies',
    label: 'Job Vacancies',
    description: 'New local vacancy postings and vacancy status updates in Roxas.',
  },
  {
    key: 'walk_ins',
    moduleKey: 'walk_ins',
    label: 'Walk-In Intake & Seekers',
    description: 'Walk-in bio-data submissions and job seeker outreach updates.',
  },
  {
    key: 'lra',
    moduleKey: 'lra_events',
    label: 'LRA & Bulletins',
    description: 'Local Recruitment Activity schedules and municipal PESO announcements.',
  },
  {
    key: 'matching',
    moduleKey: 'job_matching',
    label: 'Matching & Referrals',
    description: 'Decision Tree match alerts and PESO referral slip updates.',
  },
];

function getInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PA';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatDate(iso: string | null | undefined, fallback = '—'): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatDateTime(iso: string | null | undefined, fallback = 'Not changed yet since activation'): string {
  if (!iso) return fallback;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return fallback;
  return d.toLocaleString('en-PH', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const PesoSettingsPage: React.FC<PesoSettingsPageProps> = ({ onNavigate }) => {
  const { logout } = useApp();

  const [profile, setProfile] = useState<StaffProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Contact number state
  const [contactNumber, setContactNumber] = useState('');
  const [savingContact, setSavingContact] = useState(false);
  const [contactFeedback, setContactFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Theme state
  const [theme, setTheme] = useState<AppTheme>(() => getStoredTheme());

  // Alert preferences state
  const [alertPrefs, setAlertPrefs] = useState<Record<string, boolean>>({
    employers: true,
    vacancies: true,
    walk_ins: true,
    lra: true,
    matching: true,
  });
  const [savingAlerts, setSavingAlerts] = useState(false);
  const [alertFeedback, setAlertFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Session actions
  const [signingOutOthers, setSigningOutOthers] = useState(false);
  const [sessionFeedback, setSessionFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    const onThemeChange = (e: Event) => {
      const custom = e as CustomEvent<AppTheme>;
      if (custom.detail === 'light' || custom.detail === 'dark') {
        setTheme(custom.detail);
      }
    };
    window.addEventListener('ehanap-theme-change', onThemeChange);
    return () => window.removeEventListener('ehanap-theme-change', onThemeChange);
  }, []);

  const fetchProfile = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setLoadError('Active session not found. Please sign in again.');
        return;
      }

      const res = await fetch(resolveApiUrl('/api/peso/staff/me'), {
        headers: { Authorization: `Bearer ${token}` },
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setLoadError(`HTTP ${res.status}: Unexpected non-JSON server response.`);
        return;
      }
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setLoadError(data?.error || `Failed to load profile (HTTP ${res.status}).`);
        return;
      }

      setProfile(data as StaffProfileData);
      setContactNumber(data.contact_number || '');
      if (data.alert_prefs && typeof data.alert_prefs === 'object') {
        setAlertPrefs(data.alert_prefs);
      }
    } catch (err: any) {
      setLoadError(err?.message || 'Unable to load your PESO profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactFeedback(null);
    setSavingContact(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setContactFeedback({ type: 'error', message: 'Session expired. Please sign in again.' });
        return;
      }

      const res = await fetch(resolveApiUrl('/api/peso/staff/me/preferences'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ contact_number: contactNumber.trim() || null }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setContactFeedback({
          type: 'error',
          message: data?.error || `Failed to update contact number (HTTP ${res.status}).`,
        });
        return;
      }

      setProfile((prev) => (prev ? { ...prev, contact_number: data.contact_number } : prev));
      setContactNumber(data.contact_number || '');
      setContactFeedback({ type: 'success', message: 'Contact number saved.' });
    } catch (err: any) {
      setContactFeedback({ type: 'error', message: err?.message || 'Unable to save contact number.' });
    } finally {
      setSavingContact(false);
    }
  };

  const hasMinLen = newPassword.length >= 8;
  const hasLetter = /[a-zA-Z]/.test(newPassword);
  const hasNumber = /[0-9]/.test(newPassword);
  const passwordsMatch = newPassword.length > 0 && newPassword === confirmPassword;
  const differsFromCurrent = !currentPassword || newPassword !== currentPassword;
  const canSubmitPassword =
    Boolean(currentPassword) && hasMinLen && hasLetter && hasNumber && passwordsMatch && differsFromCurrent;

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);
    if (!canSubmitPassword) {
      setPasswordFeedback({ type: 'error', message: 'Please satisfy all password requirements.' });
      return;
    }

    setChangingPassword(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setPasswordFeedback({ type: 'error', message: 'Session expired. Please sign in again.' });
        return;
      }

      const res = await fetch(resolveApiUrl('/api/peso/staff/me/change-password'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setPasswordFeedback({
          type: 'error',
          message: data?.error || `Failed to change password (HTTP ${res.status}).`,
        });
        return;
      }

      // Refresh Supabase session cleanly with the new password so the user stays signed in
      if (profile?.email) {
        await supabase.auth.signInWithPassword({
          email: profile.email,
          password: newPassword,
        });
      }

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      await fetchProfile();
      setPasswordFeedback({
        type: 'success',
        message: data.activated
          ? 'Password updated. Your account is now active.'
          : 'Password updated successfully.',
      });
    } catch (err: any) {
      setPasswordFeedback({ type: 'error', message: err?.message || 'Unable to update password.' });
    } finally {
      setChangingPassword(false);
    }
  };

  const handleThemeSelect = (next: AppTheme) => {
    const applied = applyTheme(next);
    setTheme(applied);
  };

  const handleToggleAlertPref = async (key: string) => {
    const nextPrefs = { ...alertPrefs, [key]: !alertPrefs[key] };
    setAlertPrefs(nextPrefs);
    setAlertFeedback(null);
    setSavingAlerts(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        setAlertFeedback({ type: 'error', message: 'Session expired. Please sign in again.' });
        return;
      }

      const res = await fetch(resolveApiUrl('/api/peso/staff/me/preferences'), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ alert_prefs: nextPrefs }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setAlertPrefs(alertPrefs);
        setAlertFeedback({
          type: 'error',
          message: data?.error || `Failed to save alert preference (HTTP ${res.status}).`,
        });
        return;
      }
      if (data.alert_prefs) {
        setAlertPrefs(data.alert_prefs);
      }
      setAlertFeedback({ type: 'success', message: 'Alert preferences updated.' });
    } catch (err: any) {
      setAlertPrefs(alertPrefs);
      setAlertFeedback({ type: 'error', message: err?.message || 'Unable to save alert preferences.' });
    } finally {
      setSavingAlerts(false);
    }
  };

  const handleSignOutOthers = async () => {
    setSessionFeedback(null);
    setSigningOutOthers(true);
    try {
      const { error } = await supabase.auth.signOut({ scope: 'others' });
      if (error) {
        setSessionFeedback({ type: 'error', message: error.message || 'Unable to sign out other devices.' });
      } else {
        setSessionFeedback({
          type: 'success',
          message: 'All other active sessions on other devices have been signed out.',
        });
      }
    } catch (err: any) {
      setSessionFeedback({ type: 'error', message: err?.message || 'Unable to sign out other devices.' });
    } finally {
      setSigningOutOthers(false);
    }
  };

  const handleSignOut = () => {
    logout();
    if (onNavigate) onNavigate('peso-portal');
  };

  const visibleAlertCategories = ALERT_CATEGORIES.filter((cat) => {
    if (!profile) return true;
    if (profile.role === 'peso_head') return true;
    return profile.assigned_modules.includes(cat.moduleKey);
  });

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 flex items-center justify-center">
        <div className="flex items-center gap-2.5 text-sm text-[var(--color-muted)]">
          <Loader2 className="w-4 h-4 animate-spin text-[#0055D4]" />
          <span>Loading your profile and settings...</span>
        </div>
      </div>
    );
  }

  if (loadError || !profile) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8">
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/50 text-sm text-rose-700 dark:text-rose-300 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{loadError || 'Unable to load PESO profile.'}</span>
        </div>
      </div>
    );
  }

  const isHead = profile.role === 'peso_head';
  const isPending = profile.must_change_password;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Page Header */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--color-ink)]">
          Profile &amp; Settings
        </h1>
        <p className="text-sm text-[var(--color-muted)] mt-1">
          Manage your Municipal PESO personnel profile, password, appearance, and alert preferences.
        </p>
      </div>

      {/* 1. My Profile Card */}
      <section className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 sm:p-6 space-y-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
          <User className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
          <h2>My Profile</h2>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-[var(--color-rule)]">
          <div className="w-14 h-14 rounded-2xl bg-[#EBF3FF] dark:bg-[#0068FF]/20 border border-[#BFDBFE] dark:border-[#3B82F6]/30 text-[#0055D4] dark:text-[#93C5FD] font-bold text-lg flex items-center justify-center shrink-0">
            {getInitials(profile.full_name)}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-base font-bold text-[var(--color-ink)] tracking-tight">
                {profile.full_name}
              </p>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#EBF3FF] text-[#0055D4] border border-[#BFDBFE] dark:bg-[#0068FF]/20 dark:text-[#93C5FD] dark:border-[#3B82F6]/30">
                {isHead ? 'Head Admin' : 'PESO Staff'}
              </span>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  isPending
                    ? 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                    : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                }`}
              >
                {isPending ? 'Pending Activation' : 'Active'}
              </span>
            </div>
            <p className="text-sm text-[var(--color-muted)] break-all">{profile.email}</p>
            <p className="text-xs text-[var(--color-muted)]">
              <span className="font-medium text-[var(--color-ink)]">Assigned Work:</span>{' '}
              {WORK_ROLE_LABELS[profile.work_role] || profile.work_role}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3 rounded-xl bg-[var(--color-paper-2)] border border-[var(--color-rule)]">
            <p className="text-[var(--color-muted)]">Date Created</p>
            <p className="font-semibold text-[var(--color-ink)] mt-0.5">{formatDate(profile.created_at)}</p>
          </div>
          <div className="p-3 rounded-xl bg-[var(--color-paper-2)] border border-[var(--color-rule)]">
            <p className="text-[var(--color-muted)]">Last Activated</p>
            <p className="font-semibold text-[var(--color-ink)] mt-0.5">
              {profile.activated_at ? formatDate(profile.activated_at) : isHead ? 'Provisioned Head Admin' : '—'}
            </p>
          </div>
        </div>

        {/* Read-only Assigned Modules */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--color-ink)]">Assigned Modules</p>
          <div className="flex flex-wrap gap-1.5">
            {(isHead ? Object.keys(MODULE_LABELS) : profile.assigned_modules).map((mod) => (
              <span
                key={mod}
                className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium bg-[var(--color-paper-2)] text-[var(--color-ink)] border border-[var(--color-rule)]"
              >
                {MODULE_LABELS[mod] || mod}
              </span>
            ))}
          </div>
          <p className="text-xs text-[var(--color-muted)]">
            To update your name, email address, or assigned modules, contact the PESO Head Admin.
          </p>
        </div>

        {/* Editable Contact Number */}
        <form onSubmit={handleSaveContact} className="pt-4 border-t border-[var(--color-rule)] space-y-3">
          <label htmlFor="peso-contact-number" className="block text-xs font-semibold text-[var(--color-ink)]">
            Contact Number (Optional)
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Phone className="w-4 h-4 text-[var(--color-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="peso-contact-number"
                type="tel"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="e.g., 0917 123 4567"
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[#0055D4]/30 focus:border-[#0055D4]"
              />
            </div>
            <button
              type="submit"
              disabled={savingContact}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0055D4] hover:bg-[#0044AA] text-[#FFFFFF] text-sm font-semibold transition-colors disabled:opacity-60 cursor-pointer shrink-0 inline-flex items-center justify-center gap-2"
            >
              {savingContact ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Save Contact</span>
            </button>
          </div>
          {contactFeedback && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                contactFeedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50'
              }`}
            >
              {contactFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{contactFeedback.message}</span>
            </div>
          )}
        </form>
      </section>

      {/* 2. Change Password Card */}
      <section className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
          <Lock className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
          <h2>Change Password</h2>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4">
          {passwordFeedback && (
            <div
              className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                passwordFeedback.type === 'success'
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50'
              }`}
            >
              {passwordFeedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{passwordFeedback.message}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="peso-current-password" className="block text-xs font-semibold text-[var(--color-ink)]">
              Current Password
            </label>
            <div className="relative">
              <input
                id="peso-current-password"
                type={showCurrentPw ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                className="w-full min-h-[44px] pl-3 pr-11 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[#0055D4]/30 focus:border-[#0055D4]"
              />
              <button
                type="button"
                onClick={() => setShowCurrentPw((v) => !v)}
                aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
              >
                {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="peso-new-password" className="block text-xs font-semibold text-[var(--color-ink)]">
                New Password
              </label>
              <div className="relative">
                <input
                  id="peso-new-password"
                  type={showNewPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                  className="w-full min-h-[44px] pl-3 pr-11 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[#0055D4]/30 focus:border-[#0055D4]"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPw((v) => !v)}
                  aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                >
                  {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="peso-confirm-password" className="block text-xs font-semibold text-[var(--color-ink)]">
                Confirm New Password
              </label>
              <div className="relative">
                <input
                  id="peso-confirm-password"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="w-full min-h-[44px] pl-3 pr-11 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-[#0055D4]/30 focus:border-[#0055D4]"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPw((v) => !v)}
                  aria-label={showConfirmPw ? 'Hide confirm password' : 'Show confirm password'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer"
                >
                  {showConfirmPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          </div>

          {/* Live requirement checks */}
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[var(--color-muted)]">
            <li className={`flex items-center gap-1.5 ${hasMinLen ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
              <Check className="w-3.5 h-3.5 shrink-0" /> At least 8 characters
            </li>
            <li className={`flex items-center gap-1.5 ${hasLetter && hasNumber ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
              <Check className="w-3.5 h-3.5 shrink-0" /> Includes a letter and a number
            </li>
            <li className={`flex items-center gap-1.5 ${passwordsMatch ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
              <Check className="w-3.5 h-3.5 shrink-0" /> Matches confirmation
            </li>
            <li className={`flex items-center gap-1.5 ${newPassword && differsFromCurrent ? 'text-emerald-600 dark:text-emerald-400 font-medium' : ''}`}>
              <Check className="w-3.5 h-3.5 shrink-0" /> Different from current password
            </li>
          </ul>

          <div className="pt-1">
            <button
              type="submit"
              disabled={changingPassword || !canSubmitPassword}
              className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0055D4] hover:bg-[#0044AA] text-[#FFFFFF] text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer inline-flex items-center gap-2"
            >
              {changingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              <span>Update Password</span>
            </button>
          </div>
        </form>
      </section>

      {/* 3. Appearance Card */}
      <section className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
          {theme === 'dark' ? (
            <Moon className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
          ) : (
            <Sun className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
          )}
          <h2>Appearance</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => handleThemeSelect('light')}
            className={`min-h-[56px] p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
              theme === 'light'
                ? 'border-[#0055D4] bg-[#EBF3FF] dark:bg-[#0068FF]/20'
                : 'border-[var(--color-rule)] bg-[var(--color-paper-2)] hover:bg-[var(--color-paper-3)]'
            }`}
          >
            <div className="flex items-center gap-3">
              <Sun className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
              <div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">Light</p>
                <p className="text-xs text-[var(--color-muted)]">Clean bright municipal surface</p>
              </div>
            </div>
            {theme === 'light' && <CheckCircle2 className="w-4 h-4 text-[#0055D4] shrink-0" />}
          </button>

          <button
            type="button"
            onClick={() => handleThemeSelect('dark')}
            className={`min-h-[56px] p-3.5 rounded-xl border text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
              theme === 'dark'
                ? 'border-[#3B82F6] bg-[#0068FF]/20'
                : 'border-[var(--color-rule)] bg-[var(--color-paper-2)] hover:bg-[var(--color-paper-3)]'
            }`}
          >
            <div className="flex items-center gap-3">
              <Moon className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
              <div>
                <p className="text-sm font-semibold text-[var(--color-ink)]">Dark</p>
                <p className="text-xs text-[var(--color-muted)]">Low-glare charcoal theme</p>
              </div>
            </div>
            {theme === 'dark' && <CheckCircle2 className="w-4 h-4 text-[#60A5FA] shrink-0" />}
          </button>
        </div>
      </section>

      {/* 4. Alert Preferences Card */}
      <section className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
            <Bell className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
            <h2>Alert Preferences</h2>
          </div>
          {savingAlerts && <Loader2 className="w-4 h-4 animate-spin text-[#0055D4]" />}
        </div>

        {visibleAlertCategories.length === 0 ? (
          <p className="text-xs text-[var(--color-muted)]">
            No module-specific alert categories are assigned to your account.
          </p>
        ) : (
          <div className="divide-y divide-[var(--color-rule)]">
            {visibleAlertCategories.map((cat) => {
              const enabled = alertPrefs[cat.key] !== false;
              return (
                <div key={cat.key} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[var(--color-ink)]">{cat.label}</p>
                    <p className="text-xs text-[var(--color-muted)]">{cat.description}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    aria-label={cat.label}
                    onClick={() => handleToggleAlertPref(cat.key)}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      enabled ? 'bg-[#0055D4]' : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {alertFeedback && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
              alertFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50'
            }`}
          >
            {alertFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{alertFeedback.message}</span>
          </div>
        )}
      </section>

      {/* 5. Session & Security Card */}
      <section className="rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper)] p-5 sm:p-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-semibold text-[var(--color-ink)]">
          <Shield className="w-4 h-4 text-[#0055D4] dark:text-[#60A5FA]" />
          <h2>Session &amp; Security</h2>
        </div>

        <div className="p-3.5 rounded-xl bg-[var(--color-paper-2)] border border-[var(--color-rule)] text-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <span className="text-[var(--color-muted)]">Last password change</span>
          <span className="font-semibold text-[var(--color-ink)]">
            {formatDateTime(profile.password_changed_at)}
          </span>
        </div>

        {sessionFeedback && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
              sessionFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800/50'
                : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50'
            }`}
          >
            {sessionFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{sessionFeedback.message}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleSignOutOthers}
            disabled={signingOutOthers}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] hover:bg-[var(--color-paper-3)] text-sm font-medium text-[var(--color-ink)] transition-colors disabled:opacity-60 cursor-pointer inline-flex items-center gap-2"
          >
            {signingOutOthers ? <Loader2 className="w-4 h-4 animate-spin" /> : <Smartphone className="w-4 h-4" />}
            <span>Sign Out Other Devices</span>
          </button>

          <button
            type="button"
            onClick={handleSignOut}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 hover:bg-rose-100 dark:hover:bg-rose-950/50 text-sm font-semibold text-rose-700 dark:text-rose-300 transition-colors cursor-pointer inline-flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </section>
    </div>
  );
};
