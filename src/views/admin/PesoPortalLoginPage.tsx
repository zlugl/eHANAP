import React, { useState } from 'react';
import { ShieldCheck, Lock, Eye, EyeOff, ArrowLeft, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';
import { useApp } from '../../context/AppContext';
import ehanapLogo from '../../assets/ehanap-logo.png';

interface PesoPortalLoginPageProps {
  onSuccess: (mustChangePassword?: boolean) => void;
  onGoPublic: () => void;
}

export const PesoPortalLoginPage: React.FC<PesoPortalLoginPageProps> = ({
  onSuccess,
  onGoPublic,
}) => {
  const { login, showToast } = useApp();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('Enter your authorized personnel email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const { data: authData, error: authErr } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (authErr || !authData?.user) {
        setErrorMessage('Invalid credentials or unauthorized personnel account.');
        return;
      }

      const appRole = String(authData.user.app_metadata?.role || '').trim().toLowerCase();
      if (appRole !== 'peso_head' && appRole !== 'peso_staff' && appRole !== 'admin') {
        await supabase.auth.signOut();
        setErrorMessage(
          'Access denied. This portal is restricted to active Municipal PESO personnel.'
        );
        return;
      }

      const accessToken = authData.session?.access_token || '';
      let meJson: any = null;
      let meOk = false;
      try {
        const meRes = await fetch(resolveApiUrl('/api/peso/staff/me'), {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        meJson = meRes.headers.get('content-type')?.includes('application/json')
          ? await meRes.json()
          : null;
        meOk = meRes.ok && Boolean(meJson?.success);
        // If backend explicitly rejected with 401/403, deny access
        if (meRes.status === 401 || meRes.status === 403) {
          await supabase.auth.signOut();
          setErrorMessage(
            meJson?.error || 'This account is not authorized for the Municipal PESO Portal.'
          );
          return;
        }
      } catch {
        // Network/503 fallback handled below using verified Supabase app_metadata
      }

      if (!meOk) {
        // Fallback when backend service-role key is not yet configured on Vercel:
        // rely strictly on server-signed Supabase app_metadata (never user_metadata)
        meJson = {
          success: true,
          role: appRole === 'peso_staff' ? 'peso_staff' : 'peso_head',
          full_name:
            String(authData.user.user_metadata?.full_name || authData.user.user_metadata?.name || '').trim() ||
            cleanEmail,
          must_change_password: Boolean(authData.user.app_metadata?.must_change_password),
        };
      }

      const res = await login(cleanEmail, password, 'admin');
      if (!res.success) {
        await supabase.auth.signOut();
        setErrorMessage(res.error || 'Unable to initialize PESO session.');
        return;
      }

      const needsActivation =
        meJson.role === 'peso_staff' && Boolean(meJson.must_change_password);
      showToast({
        title: needsActivation ? 'Activation Required' : 'Authorized Session Started',
        message: needsActivation
          ? 'Please replace your temporary password to activate your account.'
          : `Signed in as ${meJson.full_name}.`,
        type: 'status',
      });
      onSuccess(needsActivation);
    } catch {
      setErrorMessage('Unable to reach authentication service. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-paper)] text-[var(--color-ink)] flex flex-col items-center justify-center p-4 sm:p-6 font-body">
      <div className="w-full max-w-md bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-2xl shadow-xl p-6 sm:p-8 space-y-5">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2.5">
            <img
              src={ehanapLogo}
              alt="eHANAP"
              width={40}
              height={40}
              className="w-10 h-10 object-contain"
            />
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-950/50 text-[#0B5FFF] dark:text-blue-300 border border-blue-200 dark:border-blue-800 text-[11px] font-semibold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            Authorized Personnel Only
          </span>
          <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--color-ink)] tracking-tight">
            Municipal PESO Personnel Portal
          </h1>
          <p className="text-xs text-[var(--color-muted)]">
            Public Employment Service Office · Roxas, Oriental Mindoro
          </p>
        </div>

        {errorMessage && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="peso-portal-email" className="block text-xs font-semibold text-[var(--color-ink)]">
              Personnel Email Address
            </label>
            <input
              id="peso-portal-email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="officer@roxas.gov.ph"
              className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2.5 text-base text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="peso-portal-password" className="block text-xs font-semibold text-[var(--color-ink)]">
              Password
            </label>
            <div className="relative">
              <input
                id="peso-portal-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                className="w-full min-h-[44px] rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] px-3.5 py-2.5 pr-12 text-base text-[var(--color-ink)] placeholder:text-[var(--color-muted)] focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer rounded-lg"
              >
                {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isLoading ? 'Verifying Credentials...' : 'Sign In to PESO Portal'}</span>
          </button>
        </form>

        <div className="p-3 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] text-[11px] text-[var(--color-muted)] leading-relaxed">
          <strong className="text-[var(--color-ink)]">Data Privacy Notice (Republic Act No. 10173):</strong>{' '}
          All access and actions within this portal are logged in an append-only municipal audit trail. Unauthorized access or disclosure of applicant and employer records is strictly prohibited.
        </div>

        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onGoPublic}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-muted)] hover:text-[#0B5FFF] transition-colors cursor-pointer min-h-[44px] px-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Go to public eHANAP site</span>
          </button>
        </div>
      </div>
    </div>
  );
};
