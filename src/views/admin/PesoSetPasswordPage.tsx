import React, { useState } from 'react';
import { ShieldCheck, Lock, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';
import ehanapLogo from '../../assets/ehanap-logo.png';

interface PesoSetPasswordPageProps {
  onComplete: () => void;
}

export const PesoSetPasswordPage: React.FC<PesoSetPasswordPageProps> = ({ onComplete }) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (password.length < 10) {
      setErrorMessage('Password must be at least 10 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }

    setIsSaving(true);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      if (!sessionData?.session) {
        setErrorMessage(
          'Your invitation link has expired or is invalid. Ask the Municipal PESO Head to send a new invitation.'
        );
        return;
      }

      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setErrorMessage(updateErr.message || 'Failed to set password.');
        return;
      }

      const token = sessionData.session.access_token;
      await fetch(resolveApiUrl('/api/peso/staff/complete-onboarding'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }).catch(() => {
        // Non-blocking audit log fallback
      });

      setDone(true);
      window.setTimeout(() => onComplete(), 1200);
    } catch {
      setErrorMessage('Unexpected error while saving your password. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-app-shell bg-[var(--color-paper)] text-[var(--color-ink)] flex flex-col items-center justify-center p-4 sm:p-6 font-body">
      <div className="w-full max-w-md bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-2xl shadow-xl p-6 sm:p-8 space-y-6">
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
            PESO Staff Onboarding
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--color-ink)]">
            Set Your Personnel Password
          </h1>
          <p className="text-xs text-[var(--color-muted)]">
            Create a strong password (minimum 10 characters) to activate your Municipal PESO account.
          </p>
        </div>

        {done ? (
          <div className="p-4 rounded-xl bg-[#ECFDF5] dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
            <CheckCircle2 className="w-7 h-7 text-[#059669] mx-auto" aria-hidden="true" />
            <p className="text-sm font-bold text-[#047857] dark:text-emerald-300">
              Password saved successfully
            </p>
            <p className="text-xs text-[var(--color-muted)]">
              Redirecting to the Municipal PESO Personnel Portal...
            </p>
          </div>
        ) : (
          <>
            {errorMessage && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="peso-new-password" className="block text-xs font-semibold text-[var(--color-ink)]">
                  New Password
                </label>
                <input
                  id="peso-new-password"
                  type="password"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  minLength={10}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 10 characters"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2.5 text-base text-[var(--color-ink)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="peso-confirm-password" className="block text-xs font-semibold text-[var(--color-ink)]">
                  Confirm Password
                </label>
                <input
                  id="peso-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  minLength={10}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2.5 text-base text-[var(--color-ink)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isSaving ? 'Activating Account...' : 'Save Password & Continue'}</span>
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
