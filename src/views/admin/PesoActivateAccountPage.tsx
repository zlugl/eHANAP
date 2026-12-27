import React, { useState } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, CheckCircle2, AlertCircle, LogOut } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';
import { useApp } from '../../context/AppContext';
import ehanapLogo from '../../assets/ehanap-logo.png';

interface PesoActivateAccountPageProps {
  onActivated: () => void;
  onSignedOut: () => void;
}

export const PesoActivateAccountPage: React.FC<PesoActivateAccountPageProps> = ({
  onActivated,
  onSignedOut,
}) => {
  const { logout, showToast } = useApp();
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showTemp, setShowTemp] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const hasMinLen = newPassword.length >= 8;
  const hasLetterAndNumber = /[a-zA-Z]/.test(newPassword) && /[0-9]/.test(newPassword);
  const differsFromTemp = Boolean(newPassword) && newPassword !== temporaryPassword;
  const matchesConfirm = Boolean(confirmPassword) && newPassword === confirmPassword;
  const isFormValid =
    Boolean(temporaryPassword) && hasMinLen && hasLetterAndNumber && differsFromTemp && matchesConfirm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (!isFormValid) {
      setErrorMessage('Please satisfy all password requirements before continuing.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token || '';
      if (!token) {
        setErrorMessage('Your session expired. Please sign in again on /peso-portal.');
        return;
      }

      const res = await fetch(resolveApiUrl('/api/peso/staff/me/activate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          temporary_password: temporaryPassword,
          new_password: newPassword,
          confirm_password: confirmPassword,
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setErrorMessage(`HTTP ${res.status}: Unexpected non-JSON response from activation endpoint.`);
        return;
      }

      const json = await res.json();
      if (!res.ok || !json?.success) {
        setErrorMessage(json?.error || `HTTP ${res.status}: Unable to activate account.`);
        return;
      }

      await supabase.auth.refreshSession().catch(() => {});
      showToast({
        title: 'Account Activated',
        message: 'Your personal password has been saved. Welcome to the Municipal PESO Portal.',
        type: 'status',
      });
      onActivated();
    } catch (err: any) {
      setErrorMessage(err?.message || 'Network error while activating your account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut().catch(() => {});
    logout();
    onSignedOut();
  };

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] flex flex-col items-center justify-center p-4 sm:p-6 font-body">
      <div className="w-full max-w-md bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-2xl shadow-xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <img
            src={ehanapLogo}
            alt="eHANAP"
            width={40}
            height={40}
            className="w-10 h-10 object-contain mx-auto"
          />
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0B5FFF] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Mandatory First-Login Activation
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--color-ink)] tracking-tight">
            Activate Your Staff Account
          </h1>
          <p className="text-xs text-[var(--color-muted)] leading-relaxed">
            Replace your temporary password with a private personal password before accessing the Municipal PESO Portal.
          </p>
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label htmlFor="activate-temp-password" className="block text-xs font-semibold text-[var(--color-ink)]">
              Temporary Password
            </label>
            <div className="relative">
              <input
                id="activate-temp-password"
                type={showTemp ? 'text' : 'password'}
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={temporaryPassword}
                onChange={(e) => setTemporaryPassword(e.target.value)}
                placeholder="Enter temporary password"
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 pr-12 text-base text-[var(--color-ink)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowTemp((p) => !p)}
                aria-label={showTemp ? 'Hide temporary password' : 'Show temporary password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer rounded-lg"
              >
                {showTemp ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="activate-new-password" className="block text-xs font-semibold text-[var(--color-ink)]">
              New Password
            </label>
            <div className="relative">
              <input
                id="activate-new-password"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 pr-12 text-base text-[var(--color-ink)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((p) => !p)}
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer rounded-lg"
              >
                {showNew ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="activate-confirm-password" className="block text-xs font-semibold text-[var(--color-ink)]">
              Confirm New Password
            </label>
            <div className="relative">
              <input
                id="activate-confirm-password"
                type={showConfirm ? 'text' : 'password'}
                autoComplete="new-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2 pr-12 text-base text-[var(--color-ink)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowConfirm((p) => !p)}
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer rounded-lg"
              >
                {showConfirm ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <ul className="p-3 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] space-y-1 text-[11px]">
            <li className={`flex items-center gap-1.5 ${hasMinLen ? 'text-[#047857] dark:text-[#34D399] font-medium' : 'text-[var(--color-muted)]'}`}>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>At least 8 characters</span>
            </li>
            <li className={`flex items-center gap-1.5 ${hasLetterAndNumber ? 'text-[#047857] dark:text-[#34D399] font-medium' : 'text-[var(--color-muted)]'}`}>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Contains at least one letter and one number</span>
            </li>
            <li className={`flex items-center gap-1.5 ${differsFromTemp ? 'text-[#047857] dark:text-[#34D399] font-medium' : 'text-[var(--color-muted)]'}`}>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Different from your temporary password</span>
            </li>
            <li className={`flex items-center gap-1.5 ${matchesConfirm ? 'text-[#047857] dark:text-[#34D399] font-medium' : 'text-[var(--color-muted)]'}`}>
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>Matches confirmation password</span>
            </li>
          </ul>

          <button
            type="submit"
            disabled={isSubmitting || !isFormValid}
            className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isSubmitting ? 'Activating Account...' : 'Change Password & Activate Account'}</span>
          </button>
        </form>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-rose-600 transition-colors cursor-pointer min-h-[44px] px-2"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
