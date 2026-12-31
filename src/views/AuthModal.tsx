import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { isProfileComplete } from '../utils/routeGuards';
import ehanapLogo from '../assets/ehanap-logo.png';
import ehanapIcon from '../assets/ehanap-icon.png';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useViewportMode } from '../hooks/useViewportMode';
import {
  checkSubmissionCooldown,
  recordSubmissionTimestamp,
  isHoneypotTriggered,
} from '../utils/spamProtection';
import {
  X,
  Eye,
  EyeOff,
  Check,
  AlertCircle,
  ArrowLeft,
  ShieldCheck,
  ArrowRight,
  Sparkles,
  Building2,
  Users,
  Shield,
  Briefcase,
  GraduationCap,
  Mail,
} from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'login' | 'register';
  initialRole?: 'job_seeker' | 'employer' | 'admin';
  initialShowSplash?: boolean;
  onClose: () => void;
  onNavigate?: (view: string, params?: any) => void;
  onSuccess?: () => void;
  onSuccessRole?: (role: string, user?: any, isProfileCompleted?: boolean) => void;
}

// Official Multi-Color Google "G" SVG Icon
const GoogleIcon = () => (
  <svg className="w-[18px] h-[18px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 000 10.76l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  initialRole = 'job_seeker',
  initialShowSplash = false,
  onClose,
  onNavigate,
  onSuccess,
  onSuccessRole,
}) => {
  const {
    loginAs,
    logout,
    registerUser,
    continueWithGoogle,
    verifyOtp,
    requestPasswordReset,
    recoverPassword,
    isPasswordRecovery,
    passwordRecoveryEmail,
    clearPasswordRecovery,
  } = useAuth();
  const { showToast } = useToast();
  const { isMobile } = useViewportMode();

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<'job_seeker' | 'employer' | 'admin'>(initialRole);
  const [isSplashScreen, setIsSplashScreen] = useState<boolean>(initialShowSplash ?? false);

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);

  // Sign In State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Create Account State
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [agreeTerms, setAgreeTerms] = useState(true);
  const [spamTrap, setSpamTrap] = useState('');

  // OTP Verification State
  const [isOtpStep, setIsOtpStep] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [generatedOtpCode, setGeneratedOtpCode] = useState('');

  // Forgot Password State
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotStep, setForgotStep] = useState<'request' | 'verify' | 'done'>('request');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const handleSelectRole = (newRole: 'job_seeker' | 'employer' | 'admin') => {
    setRole(newRole);
    setErrorMessage('');
  };


  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setRole(initialMode === 'register' && initialRole === 'admin' ? 'job_seeker' : initialRole);
      if (!isPasswordRecovery) {
        setIsSplashScreen(initialShowSplash ?? false);
        setShowForgotPassword(false);
      }
      setErrorMessage('');
      setShowPassword(false);
      setIsOtpStep(false);
      setIsLoading(false);
      setLoginEmail('');
      setLoginPassword('');
      setName('');
      setRegEmail('');
      setRegPassword('');
      setOtpCode('');
      setGeneratedOtpCode('');
    }
    // Intentionally exclude hasAdminAccount so background Supabase hydration never wipes typed credentials
  }, [isOpen, initialMode, initialRole, initialShowSplash]);

  useEffect(() => {
    if (isPasswordRecovery) {
      setIsSplashScreen(false);
      setShowForgotPassword(true);
      setForgotStep('verify');
      if (passwordRecoveryEmail) setForgotEmail(passwordRecoveryEmail);
      setErrorMessage('');
    }
  }, [isPasswordRecovery, passwordRecoveryEmail]);

  const handleCloseModal = () => {
    if (isPasswordRecovery) clearPasswordRecovery();
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;

    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  // 1. Submit Sign In
  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!loginEmail.trim() || !loginPassword.trim()) {
      setErrorMessage('Please enter both your registered email and password.');
      return;
    }

    setIsLoading(true);
    const res = await loginAs(loginEmail.trim().toLowerCase(), loginPassword);
    setIsLoading(false);

    if (!res.success || !res.user) {
      setErrorMessage(res.error || 'Invalid email or password. Please try again.');
      return;
    }

    // Strict portal separation: block PESO/LGU admin accounts from the public login form
    let isPesoAccount = res.user.role === 'admin';
    if (!isPesoAccount && isSupabaseConfigured) {
      const { data: authData } = await supabase.auth.getUser().catch(() => ({ data: { user: null } }));
      const appRole = String(authData?.user?.app_metadata?.role || '').trim().toLowerCase();
      if (appRole === 'peso_head' || appRole === 'peso_staff' || appRole === 'admin') {
        isPesoAccount = true;
      }
    }

    if (isPesoAccount) {
      await supabase.auth.signOut().catch(() => {});
      logout();
      setErrorMessage('Municipal PESO personnel must sign in through the dedicated personnel portal.');
      return;
    }

    onClose();
    if (onSuccessRole) onSuccessRole(res.user.role, res.user, res.isProfileCompleted);
    else if (onSuccess) onSuccess();
  };

  // 2. Submit Create Account (Sign Up)
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (isHoneypotTriggered(spamTrap)) {
      setErrorMessage('Unable to complete registration. Please refresh and try again.');
      return;
    }
    const cd = checkSubmissionCooldown('auth_register', 8000);
    if (!cd.allowed) {
      setErrorMessage(`Please wait ${cd.remainingSeconds}s before submitting again.`);
      return;
    }

    if (!name.trim()) {
      setErrorMessage(
        role === 'employer'
          ? 'Please enter your company or establishment name.'
          : role === 'admin'
          ? 'Please enter the LGU/PESO Administrator name.'
          : 'Please enter your full name.'
      );
      return;
    }
    if (!regEmail.trim() || !regEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address.');
      return;
    }
    if (regPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }
    if (!agreeTerms) {
      setErrorMessage('Please agree with the Terms & Conditions to proceed.');
      return;
    }
    if (role === 'admin') {
      setErrorMessage(
        'Public registration is restricted to Job Seekers and Employers. Please sign in with the official LGU/PESO Administrator account.'
      );
      return;
    }

    setIsLoading(true);

    const nameParts = name.trim().split(/\s+/);
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';

    const userData = {
      email: regEmail.trim().toLowerCase(),
      name: name.trim(),
      role: role,
      isAccountVerified: true,
    };

    const extraProfile =
      role === 'employer'
        ? {
            companyName: name.trim(),
            representativeName: '',
            contactNumber: '',
            municipality: '',
            barangay: '',
            industry: '',
            companyDescription: '',
            logoUrl: '',
            password: regPassword,
          }
        : role === 'admin'
        ? {
            department: 'PESO Roxas Employment Facilitation',
            designation: 'PESO Administrator / Municipal Staff',
            office: 'Municipal Hall, Roxas, Oriental Mindoro',
            password: regPassword,
          }
        : {
            firstName,
            lastName,
            dateOfBirth: '',
            contactNumber: '',
            municipality: '',
            barangay: '',
            educationalAttainment: '',
            primaryDegree: '',
            professionalSummary: '',
            profilePicture: '',
            password: regPassword,
          };

    recordSubmissionTimestamp('auth_register');
    let result: Awaited<ReturnType<typeof registerUser>>;
    try {
      result = await registerUser(userData, extraProfile);
    } catch (err: any) {
      setErrorMessage(err?.message || 'Registration failed. Please try again.');
      return;
    } finally {
      setIsLoading(false);
    }

    if (!result.success || !result.user) {
      setErrorMessage(result.error || 'Registration failed. Please check your information.');
      return;
    }

    if (result.needsEmailConfirmation) {
      setErrorMessage('');
      const cleanEmail = regEmail.trim().toLowerCase();
      setLoginEmail(cleanEmail);
      setPendingConfirmEmail(cleanEmail);
      return;
    }

    // If LGU/PESO Admin initial setup, log straight into the Admin Dashboard
    if (role === 'admin') {
      showToast({
        title: 'LGU/PESO Admin Account Initialized',
        message: `Welcome ${result.user.name}! You can now manage employer verifications, walk-in applicants, and job matching.`,
        type: 'success',
      });
      onClose();
      if (onSuccessRole) onSuccessRole('admin', result.user, true);
      else if (onSuccess) onSuccess();
      return;
    }

    // For Job Seeker & Employer, proceed to profile setup wizard directly
    showToast({
      title: 'Account Created Successfully',
      message:
        role === 'job_seeker'
          ? 'Please upload your resume or complete your job seeker profile to begin matching.'
          : 'Please complete your establishment profile and upload verification documents for LGU/PESO review.',
      type: 'success',
    });

    onClose();
    if (onSuccessRole) onSuccessRole(role, result.user, false);
    else if (onSuccess) onSuccess();
  };

  // 3. Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');

    if (!otpCode.trim() || otpCode.trim().length < 6) {
      setErrorMessage('Please enter the 6-digit verification code.');
      return;
    }

    setIsLoading(true);
    const res = verifyOtp(regEmail.trim().toLowerCase(), otpCode.trim());
    setIsLoading(false);

    if (!res.success) {
      setErrorMessage(res.error || 'Invalid verification code.');
      return;
    }

    const loginRes = await loginAs(regEmail.trim().toLowerCase(), regPassword);
    onClose();
    if (onSuccessRole) onSuccessRole(role, loginRes?.user, role === 'admin');
    else if (onSuccess) onSuccess();
  };

  // 4. Google Auth (Login or Sign Up)
  const handleGoogleAuth = async (source: 'login' | 'signup') => {
    if (isGoogleLoading || isLoading) return;
    setIsGoogleLoading(true);
    setErrorMessage('');
    try {
      const targetRole: 'job_seeker' | 'employer' =
        role === 'employer' ? 'employer' : 'job_seeker';
      const res = await continueWithGoogle(targetRole, source);
      if (!res.success) {
        setIsGoogleLoading(false);
        if (res.error && !res.error.includes('closed') && !res.error.includes('cancelled')) {
          setErrorMessage(res.error);
        }
        return;
      }

      if (res.needsRoleSelection) {
        setIsGoogleLoading(false);
        onClose();
        return;
      }

      if (res.user) {
        setIsGoogleLoading(false);
        onClose();
        const isCompleted = res.isNewUser
          ? false
          : Boolean(
              res.isProfileCompleted ??
                isProfileComplete(
                  res.user,
                  res.user.role === 'job_seeker' ? res.seekerProfile : res.employerProfile
                )
            );
        if (onSuccessRole) onSuccessRole(res.user.role, res.user, isCompleted);
        else if (onSuccess) onSuccess();
      }
      // When redirecting to Google OAuth, keep loading state active until browser navigates away
    } catch (err: any) {
      setIsGoogleLoading(false);
      setErrorMessage(err?.message || 'Google authentication failed.');
    }
  };

  // 5. Password Recovery
  const handleRequestPasswordOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (isHoneypotTriggered(spamTrap)) {
      setErrorMessage('Unable to process password reset request.');
      return;
    }
    const cd = checkSubmissionCooldown('auth_password_reset', 15000);
    if (!cd.allowed) {
      setErrorMessage(`Please wait ${cd.remainingSeconds}s before requesting another recovery email.`);
      return;
    }
    if (!forgotEmail.trim() || !forgotEmail.includes('@')) {
      setErrorMessage('Please enter a valid registered email.');
      return;
    }
    recordSubmissionTimestamp('auth_password_reset');
    setIsLoading(true);
    const res = await requestPasswordReset(forgotEmail.trim().toLowerCase());
    setIsLoading(false);
    if (!res.success) {
      setErrorMessage(res.error || 'Failed to dispatch recovery code.');
      return;
    }
    const supabaseActive = isSupabaseConfigured();
    if (!supabaseActive && res.code) setGeneratedOtpCode(res.code);
    setForgotStep('verify');
    showToast({
      title: supabaseActive ? 'Recovery Email Dispatched' : 'Recovery Code Dispatched',
      message: supabaseActive
        ? `Check ${forgotEmail.trim()} for your password reset link or 6-digit recovery code.`
        : `Verification code dispatched to ${forgotEmail.trim()}.`,
      type: 'status',
    });
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    if (newPassword.length < 6) {
      setErrorMessage('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    setIsLoading(true);
    const res = await recoverPassword(forgotEmail.trim().toLowerCase(), forgotOtp.trim(), newPassword);
    setIsLoading(false);
    if (!res.success) {
      setErrorMessage(res.error || 'Password reset failed. Please check your recovery details.');
      return;
    }
    setForgotOtp('');
    setNewPassword('');
    setConfirmPassword('');
    setForgotStep('done');
    showToast({
      title: 'Password Updated',
      message: 'Your password has been changed. You can now sign in.',
      type: 'match',
    });
  };

  return (
    <div
      className={
        isMobile
          ? 'fixed inset-0 z-50 h-app-modal bg-[var(--color-paper)] text-[var(--color-ink)] overflow-y-auto [scrollbar-color:var(--color-muted)_var(--color-paper)] motion-safe:animate-in motion-safe:fade-in duration-150'
          : 'fixed inset-0 z-50 bg-black/55 backdrop-blur-xs text-[var(--color-ink)] overflow-y-auto motion-safe:animate-in motion-safe:fade-in duration-150'
      }
      onClick={!isMobile ? handleCloseModal : undefined}
    >
      <div
        className={
          isMobile
            ? 'min-h-app-shell bg-[var(--color-paper)] flex flex-col justify-start pt-[max(0.625rem,env(safe-area-inset-top,0px))] pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] safe-x px-4'
            : 'min-h-full flex items-center justify-center'
        }
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={mode === 'login' ? 'Sign In' : 'Create Account'}
          onClick={(e) => e.stopPropagation()}
          className={
            isMobile
              ? 'max-w-md mx-auto w-full space-y-2.5'
              : 'bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-2xl shadow-2xl w-full max-w-[460px] my-6 mx-4 p-6 sm:p-8 pb-6 sm:pb-8 space-y-4'
          }
        >
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between">
            {isSplashScreen ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--color-paper-warm)] border border-[var(--color-rule)] text-[var(--color-ink)] text-[11px] font-medium">
                <ShieldCheck className="w-3.5 h-3.5 text-[var(--color-accent-text)]" aria-hidden="true" />
                <span>PESO Roxas, Oriental Mindoro</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setIsSplashScreen(true)}
                className="btn btn--quiet text-xs font-medium min-h-[44px] px-3 py-1.5 rounded-xl border border-[var(--color-rule)] transition-colors flex items-center gap-1 cursor-pointer focus-visible:outline-2 focus-visible:outline-[var(--color-focus)] active:opacity-85"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>About eHANAP</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseModal}
              className="w-11 h-11 rounded-full border border-[var(--color-rule)] bg-[var(--color-paper)] flex items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper-warm)] transition-colors cursor-pointer"
              title="Close"
              aria-label="Close"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Global Error Banner */}
          {errorMessage && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* ======================================================== */}
          {/* CASE 0: SPLASH SCREEN                                    */}
          {/* ======================================================== */}
          {isSplashScreen ? (
            <div className="space-y-6 text-center motion-safe:animate-in motion-safe:fade-in duration-200">
              <div className="pt-2 flex flex-col items-center">
                <img
                  src={ehanapIcon}
                  alt="eHANAP Logo"
                  width={80}
                  height={80}
                  className="w-20 h-20 rounded-2xl object-contain ring-4 ring-[var(--color-rule)] shadow-md mb-4"
                />

                <div className="space-y-1">
                  <div className="flex items-center justify-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] font-display">
                      eHANAP
                    </h1>
                    <span className="bg-[var(--color-accent)] text-[var(--color-paper-contrast)] text-[10px] font-medium px-2 py-0.5 rounded">
                      Cloud
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[var(--color-ink-muted)]">
                    Municipal Public Employment Service Office
                  </p>
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    Roxas, Oriental Mindoro • Region IV-B MIMAROPA
                  </p>
                </div>

                <p className="text-xs text-[var(--color-ink-muted)] max-w-xs mt-3 leading-relaxed">
                  Localized, Decision Tree-based cloud system for intelligent employment matching & facilitation.
                </p>
              </div>

              <div className="space-y-2.5 text-left pt-1">
                <p className="text-xs font-semibold text-[var(--color-ink-muted)] text-center">
                  Select your user role to enter:
                </p>

                <button
                  type="button"
                  onClick={() => {
                    handleSelectRole('job_seeker');
                    setIsSplashScreen(false);
                    setMode('login');
                  }}
                  className="w-full p-3.5 bg-[var(--color-paper)] hover:bg-[var(--color-paper-warm)] rounded-xl border border-[var(--color-rule)] hover:border-[var(--color-accent)] transition-colors flex items-center justify-between group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--color-paper-warm)] text-[var(--color-accent)] flex items-center justify-center font-bold shrink-0">
                      <Users className="w-5 h-5 text-[var(--color-accent)]" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[var(--color-ink)] group-hover:text-[var(--color-accent)] transition-colors">
                        Job Seeker
                      </h3>
                      <p className="text-[11px] text-[var(--color-ink-muted)] leading-tight">
                        Upload resume, auto-fill profile & apply to matched vacancies
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSelectRole('employer');
                    setIsSplashScreen(false);
                    setMode('login');
                  }}
                  className="w-full p-3.5 bg-[var(--color-paper)] hover:bg-[var(--color-paper-warm)] rounded-xl border border-[var(--color-rule)] hover:border-[var(--color-accent)] transition-colors flex items-center justify-between group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--color-paper-warm)] text-[var(--color-ink)] flex items-center justify-center font-bold shrink-0">
                      <Building2 className="w-5 h-5 text-[var(--color-ink)]" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[var(--color-ink)] group-hover:text-[var(--color-accent)] transition-colors">
                        Local Employer
                      </h3>
                      <p className="text-[11px] text-[var(--color-ink-muted)] leading-tight">
                        Submit PESO verification documents, post jobs & view ranked applicants
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)]" aria-hidden="true" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleSelectRole('admin');
                    setIsSplashScreen(false);
                    setMode('login');
                  }}
                  className="w-full p-3.5 bg-[var(--color-paper)] hover:bg-[var(--color-paper-warm)] rounded-xl border border-[var(--color-rule)] hover:border-[var(--color-accent)] transition-colors flex items-center justify-between group cursor-pointer"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--color-paper-warm)] text-blue-600 flex items-center justify-center font-bold shrink-0">
                      <ShieldCheck className="w-5 h-5 text-blue-600" aria-hidden="true" />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-[var(--color-ink)] group-hover:text-[var(--color-accent)] transition-colors">
                        LGU / PESO Administrator
                      </h3>
                      <p className="text-[11px] text-[var(--color-ink-muted)] leading-tight">
                        Sign in to verify employers &amp; manage walk-in bio-data
                      </p>
                    </div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[var(--color-ink-muted)]" aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : showForgotPassword ? (
            <div className="space-y-5 motion-safe:animate-in motion-safe:fade-in">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (isPasswordRecovery) clearPasswordRecovery();
                    setShowForgotPassword(false);
                    setForgotStep('request');
                    setErrorMessage('');
                  }}
                  className="w-9 h-9 rounded-full border border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-warm)] flex items-center justify-center text-[var(--color-ink)] cursor-pointer"
                  title="Back"
                  aria-label="Back"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <h2 className="text-xl font-bold text-[var(--color-ink)] font-display">Forgot Password</h2>
              </div>

              {forgotStep === 'request' && (
                <form onSubmit={handleRequestPasswordOtp} className="space-y-4">
                  <div className="sr-only" aria-hidden="true">
                    <label htmlFor="auth-reset-website">Leave this field empty</label>
                    <input
                      id="auth-reset-website"
                      type="text"
                      tabIndex={-1}
                      autoComplete="off"
                      value={spamTrap}
                      onChange={(e) => setSpamTrap(e.target.value)}
                    />
                  </div>
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    {isSupabaseConfigured()
                      ? 'Enter your registered email address to receive a password recovery link or code.'
                      : 'Enter your registered email address to receive a password recovery code.'}
                  </p>
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink)] block mb-1">Email</label>
                    <input
                      type="email"
                      required
                      placeholder="name@example.com"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-4 py-2.5 text-base font-medium text-[var(--color-ink)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="btn btn--primary w-full py-3.5 text-sm rounded-xl font-bold cursor-pointer"
                  >
                    {isLoading
                      ? 'Sending...'
                      : isSupabaseConfigured()
                      ? 'Send Recovery Email'
                      : 'Send Recovery Code'}
                  </button>
                </form>
              )}

              {forgotStep === 'verify' && (
                <form onSubmit={handleResetPassword} className="space-y-4">
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    {isPasswordRecovery ? (
                      <>
                        Enter your new password for{' '}
                        <strong className="text-[var(--color-ink)]">{forgotEmail || 'your account'}</strong>.
                      </>
                    ) : isSupabaseConfigured() ? (
                      <>
                        Open the recovery link sent to{' '}
                        <strong className="text-[var(--color-ink)]">{forgotEmail}</strong>, or enter the 6-digit recovery code from your email with your new password.
                      </>
                    ) : (
                      <>
                        Enter the 6-digit code sent to{' '}
                        <strong className="text-[var(--color-ink)]">{forgotEmail}</strong> and your new password.
                      </>
                    )}
                  </p>
                  {!isSupabaseConfigured() && generatedOtpCode && (
                    <div className="p-2.5 bg-[var(--color-paper-warm)] border border-[var(--color-rule)] rounded-xl text-[11px] text-[var(--color-ink)]">
                      Verification Code: <strong className="font-mono tabular-nums">{generatedOtpCode}</strong>
                    </div>
                  )}
                  {!isPasswordRecovery && (
                    <div>
                      <label className="text-xs font-semibold text-[var(--color-ink)] block mb-1">6-Digit Code</label>
                      <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="123456"
                        value={forgotOtp}
                        onChange={(e) => setForgotOtp(e.target.value)}
                        className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-xl px-4 py-3 text-center text-base font-mono tabular-nums font-bold text-[var(--color-ink)]"
                      />
                    </div>
                  )}
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink)] block mb-1">New Password</label>
                    <input
                      type="password"
                      required
                      placeholder="At least 6 characters"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-4 py-2.5 text-base font-medium text-[var(--color-ink)]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--color-ink)] block mb-1">Confirm Password</label>
                    <input
                      type="password"
                      required
                      placeholder="Re-enter new password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-4 py-2.5 text-base font-medium text-[var(--color-ink)]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="btn btn--primary w-full py-3.5 text-sm rounded-xl font-bold cursor-pointer"
                  >
                    {isLoading ? 'Updating Password...' : 'Update Password'}
                  </button>
                </form>
              )}

              {forgotStep === 'done' && (
                <div className="text-center space-y-4 py-4">
                  <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center mx-auto">
                    <Check className="w-6 h-6 stroke-[3]" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-[var(--color-ink)] font-display">Password Reset Successful</h3>
                  <p className="text-xs text-[var(--color-ink-muted)]">You can now sign in using your new credentials.</p>
                  <button
                    type="button"
                    onClick={() => {
                      clearPasswordRecovery();
                      setShowForgotPassword(false);
                      setMode('login');
                      setErrorMessage('');
                    }}
                    className="btn btn--primary w-full py-3.5 text-sm rounded-xl font-bold cursor-pointer"
                  >
                    Back to Sign In
                  </button>
                </div>
              )}
            </div>
          ) : isOtpStep ? (
            <div className="space-y-5 motion-safe:animate-in motion-safe:fade-in">
              <div className="text-center space-y-1">
                <h2 className="text-2xl font-bold text-[var(--color-ink)] font-display tracking-tight">Verify Email</h2>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  A verification code was sent to <strong className="text-[var(--color-ink)]">{regEmail}</strong>
                </p>
              </div>

              {generatedOtpCode && (
                <div className="p-3 bg-[var(--color-paper-warm)] border border-[var(--color-rule)] rounded-xl text-center text-xs text-[var(--color-ink)]">
                  <span>Verification Code: </span>
                  <strong className="font-mono tabular-nums font-bold">{generatedOtpCode}</strong>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-[var(--color-ink)] block mb-1.5 text-center">
                    Enter 6-Digit Code
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    placeholder="------"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/[^0-9]/g, ''))}
                    className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-xl py-3 text-center text-xl font-bold font-mono tabular-nums text-[var(--color-ink)]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="btn btn--primary w-full py-3.5 text-sm rounded-xl font-bold cursor-pointer"
                >
                  {isLoading ? 'Verifying...' : 'Verify & Continue'}
                </button>
              </form>
            </div>
          ) : mode === 'login' ? (
            /* ======================================================== */
            /* SIGN IN SCREEN WITH ROLE TOGGLE                          */
            /* ======================================================== */
            <div className="space-y-3 sm:space-y-3.5 motion-safe:animate-in motion-safe:fade-in">
              <div className="text-center space-y-1">
                <img
                  src={ehanapLogo}
                  alt="eHANAP Logo"
                  width={36}
                  height={36}
                  className="w-9 h-9 object-contain mx-auto"
                />
                <h1 className="text-2xl font-bold text-[var(--color-ink)] font-display tracking-tight leading-tight">
                  Sign In
                </h1>
                <p className="text-xs text-[var(--color-ink-muted)] font-normal">
                  Municipal PESO Roxas • Select your user role to proceed
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs px-0.5">
                  <span className="font-semibold text-[var(--color-ink)]">Choose User Role:</span>
                  <span className="text-[11px] font-semibold text-[var(--color-accent-text)]">
                    {role === 'job_seeker'
                      ? 'Candidate Access'
                      : role === 'employer'
                      ? 'Employer Access'
                      : 'LGU / PESO Admin Access'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 bg-[var(--color-paper-warm)] p-1 rounded-xl border border-[var(--color-rule)]">
                  <button
                    type="button"
                    onClick={() => handleSelectRole('job_seeker')}
                    className={`min-h-[44px] py-2 px-2 rounded-lg text-xs font-semibold transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer text-center ${
                      role !== 'employer'
                        ? 'bg-[var(--color-primary)] text-[#FFFFFF] font-bold shadow-xs'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper)]'
                    }`}
                  >
                    <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-bold leading-tight">Job Seeker</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSelectRole('employer')}
                    className={`min-h-[44px] py-2 px-2 rounded-lg text-xs font-semibold transition-colors flex flex-col items-center justify-center gap-0.5 cursor-pointer text-center ${
                      role === 'employer'
                        ? 'bg-[var(--color-primary)] text-[#FFFFFF] font-bold shadow-xs'
                        : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] hover:bg-[var(--color-paper)]'
                    }`}
                  >
                    <Building2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-xs font-bold leading-tight">Employer</span>
                  </button>
                </div>

                {/* Role Helper Notice */}
                <div className="px-3 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper-warm)] text-xs flex items-start gap-2 text-[var(--color-ink)]">
                  {role === 'job_seeker' && (
                    <GraduationCap className="w-4 h-4 text-[var(--color-accent-text)] shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  {role === 'employer' && (
                    <Building2 className="w-4 h-4 text-[var(--color-accent-text)] shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  {role === 'admin' && (
                    <Shield className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" aria-hidden="true" />
                  )}
                  <div className="leading-snug flex-1 min-w-0">
                    <p className="font-semibold text-xs">
                      {role === 'job_seeker'
                        ? 'Job Seeker Portal'
                        : role === 'employer'
                        ? 'Employer Portal'
                        : 'LGU / PESO Municipal Administrator Portal'}
                    </p>
                    <p className="text-[11px] text-[var(--color-ink-muted)] mt-0.5">
                      {role === 'job_seeker'
                        ? 'Sign in to view matched job vacancies and track your application status.'
                        : role === 'employer'
                        ? 'Sign in to upload verification documents, publish vacancies, and review ranked applicants.'
                        : 'Sign in with your registered LGU/PESO Administrator credentials.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Sign In Form */}
              <form onSubmit={handleLoginSubmit} className="space-y-3">
                <div className="space-y-1">
                  <label htmlFor="auth-login-email" className="text-xs font-semibold text-[var(--color-ink)] block">
                    Email Address
                  </label>
                  <input
                    id="auth-login-email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    placeholder="name@example.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    required
                    className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-3.5 py-2.5 text-base font-medium text-[var(--color-ink)] placeholder:text-[var(--color-muted)]"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label htmlFor="auth-login-password" className="text-xs font-semibold text-[var(--color-ink)]">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setShowForgotPassword(true);
                        setForgotStep('request');
                        setForgotEmail(loginEmail);
                      }}
                      className="text-xs font-semibold text-[var(--color-accent-text)] hover:underline cursor-pointer"
                    >
                      Forgot Password?
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      id="auth-login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="••••••••••••"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      required
                      className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-3.5 py-2.5 pr-12 text-base font-medium text-[var(--color-ink)] placeholder:text-[var(--color-muted)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer rounded-lg"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <Eye className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-5 h-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={isLoading}
                    className="btn btn--primary w-full min-h-[46px] py-2.5 text-sm rounded-xl font-bold transition-colors text-center cursor-pointer"
                  >
                    {isLoading
                      ? 'Authenticating...'
                      : `Sign In as ${
                          role === 'job_seeker'
                            ? 'Job Seeker'
                            : role === 'employer'
                            ? 'Employer'
                            : 'PESO Admin'
                        }`}
                  </button>
                </div>
              </form>

              <div className="relative flex items-center justify-center py-0.5">
                <div className="border-t border-[var(--color-rule)] w-full" />
                <span
                  className={`${
                    isMobile ? 'bg-[var(--color-paper)]' : 'bg-[var(--color-paper-2)]'
                  } px-3 text-xs text-[var(--color-muted)] font-normal absolute`}
                >
                  or
                </span>
              </div>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  disabled={isGoogleLoading || isLoading}
                  onClick={() => handleGoogleAuth('login')}
                  className="w-full min-h-[46px] py-2.5 px-4 rounded-xl border border-[var(--color-rule)] bg-[#FFFFFF] dark:bg-[#20232A] hover:bg-[#F7F7F8] dark:hover:bg-[#262A33] hover:border-[var(--color-ink)] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 text-sm font-semibold text-[#111111] dark:text-[#F3F4F6] transition-colors cursor-pointer"
                >
                  {isGoogleLoading ? (
                    <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
                  ) : (
                    <GoogleIcon />
                  )}
                  <span>{isGoogleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
                </button>
              </div>

              <p className="text-center text-xs sm:text-sm text-[var(--color-ink-muted)] font-normal pt-0.5">
                Don’t have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setErrorMessage('');
                  }}
                  className="text-[var(--color-accent-text)] font-semibold hover:underline cursor-pointer ml-0.5"
                >
                  Create Account
                </button>
              </p>
            </div>
          ) : (
            /* ======================================================== */
            /* CREATE ACCOUNT SCREEN (Job Seeker & Employer Only)       */
            /* ======================================================== */
            <div className="space-y-3 sm:space-y-3.5 motion-safe:animate-in motion-safe:fade-in">
              <div className="text-center space-y-1">
                <img
                  src={ehanapLogo}
                  alt="eHANAP Logo"
                  width={36}
                  height={36}
                  className="w-9 h-9 object-contain mx-auto"
                />
                <h1 className="text-2xl font-bold text-[var(--color-ink)] font-display tracking-tight leading-tight">
                  Create Account
                </h1>
                <p className="text-xs text-[var(--color-ink-muted)] font-normal max-w-xs mx-auto leading-normal">
                  Register your account below to get started.
                </p>
              </div>

              {/* Role selector (2-column: Job Seeker & Employer only) */}
              <div className="bg-[var(--color-paper-warm)] p-1 rounded-xl grid grid-cols-2 gap-1 border border-[var(--color-rule)]">
                <button
                  type="button"
                  onClick={() => setRole('job_seeker')}
                  className={`min-h-[40px] py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    role !== 'employer'
                      ? 'bg-[var(--color-primary)] text-[#FFFFFF] font-bold shadow-xs'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  Job Seeker
                </button>
                <button
                  type="button"
                  onClick={() => setRole('employer')}
                  className={`min-h-[40px] py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    role === 'employer'
                      ? 'bg-[var(--color-primary)] text-[#FFFFFF] font-bold shadow-xs'
                      : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                  }`}
                >
                  Employer
                </button>
              </div>

              {pendingConfirmEmail ? (
                <div className="p-5 rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.03] text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-[#059669] dark:text-[#34D399] flex items-center justify-center">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      Check your email to confirm your account
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      We sent a verification link to{' '}
                      <strong className="text-slate-900 dark:text-white">{pendingConfirmEmail}</strong>.
                      Click the link in your inbox (or spam folder) to activate your account.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 pt-1">
                    <button
                      type="button"
                      disabled={resendLoading || resendCooldown > 0}
                      onClick={async () => {
                        setResendLoading(true);
                        try {
                          const { supabase } = await import('../lib/supabase');
                          const { error } = await supabase.auth.resend({
                            type: 'signup',
                            email: pendingConfirmEmail,
                          });
                          if (error) {
                            setErrorMessage(error.message);
                          } else {
                            setErrorMessage('');
                            setResendCooldown(30);
                            const timer = window.setInterval(() => {
                              setResendCooldown((prev) => {
                                if (prev <= 1) {
                                  window.clearInterval(timer);
                                  return 0;
                                }
                                return prev - 1;
                              });
                            }, 1000);
                            showToast({
                              title: 'Verification Email Resent',
                              message: `A fresh confirmation link was sent to ${pendingConfirmEmail}.`,
                              type: 'success',
                            });
                          }
                        } finally {
                          setResendLoading(false);
                        }
                      }}
                      className="w-full min-h-[44px] rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      {resendLoading
                        ? 'Sending...'
                        : resendCooldown > 0
                          ? `Resend available in ${resendCooldown}s`
                          : 'Resend verification email'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPendingConfirmEmail('');
                        setMode('login');
                      }}
                      className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 cursor-pointer"
                    >
                      Back to Sign In
                    </button>
                  </div>
                </div>
              ) : (
              <form onSubmit={handleRegisterSubmit} className="space-y-2.5">
                <div className="sr-only" aria-hidden="true">
                  <label htmlFor="auth-register-company-url">Leave this field empty</label>
                  <input
                    id="auth-register-company-url"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                    value={spamTrap}
                    onChange={(e) => setSpamTrap(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="auth-register-name" className="text-xs font-semibold text-[var(--color-ink)] block">
                    {role === 'employer'
                      ? 'Company / Establishment Name'
                      : role === 'admin'
                      ? 'PESO Administrator Full Name'
                      : 'Full Name'}
                  </label>
                  <input
                    id="auth-register-name"
                    type="text"
                    placeholder={
                      role === 'employer'
                        ? 'e.g. Roxas Commercial Enterprise'
                        : role === 'admin'
                        ? 'e.g. PESO Municipal Administrator'
                        : 'e.g. Juan Dela Cruz'
                    }
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-3.5 py-2.5 text-base font-medium text-[var(--color-ink)] placeholder:text-[var(--color-muted)]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-register-email" className="text-xs font-semibold text-[var(--color-ink)] block">
                    Email Address
                  </label>
                  <input
                    id="auth-register-email"
                    type="email"
                    placeholder={
                      role === 'admin' ? 'peso.admin@roxas.gov.ph' : 'name@example.com'
                    }
                    value={regEmail}
                    onChange={(e) => setRegEmail(e.target.value)}
                    required
                    className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-3.5 py-2.5 text-base font-medium text-[var(--color-ink)] placeholder:text-[var(--color-muted)]"
                  />
                </div>

                <div className="space-y-1">
                  <label htmlFor="auth-register-password" className="text-xs font-semibold text-[var(--color-ink)] block">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="auth-register-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      placeholder="At least 6 characters"
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      required
                      className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] focus:border-[var(--color-focus)] focus:outline-none rounded-xl px-3.5 py-2.5 pr-12 text-base font-medium text-[var(--color-ink)] placeholder:text-[var(--color-muted)]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] cursor-pointer rounded-lg"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? (
                        <Eye className="w-5 h-5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-5 h-5" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-0.5">
                  <button
                    type="button"
                    onClick={() => setAgreeTerms(!agreeTerms)}
                    className={`w-5 h-5 rounded-md flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                      agreeTerms
                        ? 'bg-[var(--color-ink)] text-[var(--color-paper)]'
                        : 'border border-[var(--color-rule)] bg-[var(--color-paper)]'
                    }`}
                    aria-label="Agree with Terms & Conditions"
                    aria-pressed={agreeTerms}
                  >
                    {agreeTerms && <Check className="w-3.5 h-3.5 stroke-[3]" aria-hidden="true" />}
                  </button>
                  <span className="text-xs text-[var(--color-muted)] leading-snug">
                    Agree with{' '}
                    <button
                      type="button"
                      onClick={() => {
                        if (onNavigate) onNavigate('terms-of-use');
                        else onClose();
                      }}
                      className="text-[var(--color-ink)] font-semibold underline underline-offset-2 hover:opacity-75 cursor-pointer"
                    >
                      Terms &amp; Conditions
                    </button>
                    {' '}and{' '}
                    <button
                      type="button"
                      onClick={() => {
                        if (onNavigate) onNavigate('privacy-policy');
                        else onClose();
                      }}
                      className="text-[var(--color-ink)] font-semibold underline underline-offset-2 hover:opacity-75 cursor-pointer"
                    >
                      Privacy Policy
                    </button>
                  </span>
                </div>

                <div className="pt-1">
                  <button
                    type="submit"
                    disabled={isLoading || isGoogleLoading}
                    className="btn btn--primary w-full min-h-[46px] py-2.5 text-sm rounded-xl font-bold transition-colors text-center cursor-pointer"
                  >
                    {isLoading
                      ? 'Creating Account...'
                      : role === 'employer'
                      ? 'Register Employer Account'
                      : 'Register Job Seeker Account'}
                  </button>
                </div>
              </form>
              )}

              {role !== 'admin' && (
                <>
                  <div className="relative flex items-center justify-center py-0.5">
                    <div className="border-t border-[var(--color-rule)] w-full" />
                    <span
                      className={`${
                        isMobile ? 'bg-[var(--color-paper)]' : 'bg-[var(--color-paper-2)]'
                      } px-3 text-xs text-[var(--color-muted)] font-normal absolute`}
                    >
                      or
                    </span>
                  </div>

                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      disabled={isGoogleLoading || isLoading}
                      onClick={() => handleGoogleAuth('signup')}
                      className="w-full min-h-[46px] py-2.5 px-4 rounded-xl border border-[var(--color-rule)] bg-[#FFFFFF] dark:bg-[#20232A] hover:bg-[#F7F7F8] dark:hover:bg-[#262A33] hover:border-[var(--color-ink)] disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-center gap-2.5 text-sm font-semibold text-[#111111] dark:text-[#F3F4F6] transition-colors cursor-pointer"
                    >
                      {isGoogleLoading ? (
                        <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" aria-hidden="true" />
                      ) : (
                        <GoogleIcon />
                      )}
                      <span>{isGoogleLoading ? 'Redirecting to Google...' : 'Continue with Google'}</span>
                    </button>
                  </div>
                </>
              )}

              <p className="text-center text-xs sm:text-sm text-[var(--color-ink-muted)] font-normal pt-0.5">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMessage('');
                  }}
                  className="text-[var(--color-accent-text)] font-semibold hover:underline cursor-pointer ml-0.5"
                >
                  Sign In
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
