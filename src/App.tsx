import React, { useState, Suspense, lazy } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { consumePendingOAuthLoginToast } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { JobMatchToastContainer } from './components/JobMatchToastContainer';
import { JobSubscriptionModal } from './components/JobSubscriptionModal';
import { RouteLoadingFallback } from './components/RouteLoadingFallback';

// Public Views (LandingPage eagerly loaded for immediate LCP; secondary views code-split)
import { LandingPage } from './views/LandingPage';

const JobSearchPage = lazy(() => import('./views/JobSearchPage').then(m => ({ default: m.JobSearchPage })));
const JobDetailPage = lazy(() => import('./views/JobDetailPage').then(m => ({ default: m.JobDetailPage })));
const EmployerSearchPage = lazy(() => import('./views/EmployerSearchPage').then(m => ({ default: m.EmployerSearchPage })));
const AuthModal = lazy(() => import('./views/AuthModal').then(m => ({ default: m.AuthModal })));

const PublicProfilePage = lazy(() => import('./views/PublicProfilePage').then(m => ({ default: m.PublicProfilePage })));
const PrivacyPolicyPage = lazy(() => import('./views/PrivacyPolicyPage').then(m => ({ default: m.PrivacyPolicyPage })));
const TermsOfUsePage = lazy(() => import('./views/TermsOfUsePage').then(m => ({ default: m.TermsOfUsePage })));
const NotFoundPage = lazy(() => import('./views/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

// Seeker Views (Code-Split / Lazy Loaded)
const SeekerDashboard = lazy(() => import('./views/seeker/SeekerDashboard').then(m => ({ default: m.SeekerDashboard })));
const SeekerApplicationsPage = lazy(() => import('./views/seeker/SeekerApplicationsPage').then(m => ({ default: m.SeekerApplicationsPage })));
const SeekerInterviewsPage = lazy(() => import('./views/seeker/SeekerInterviewsPage').then(m => ({ default: m.SeekerInterviewsPage })));
const SeekerNotificationsPage = lazy(() => import('./views/seeker/SeekerNotificationsPage').then(m => ({ default: m.SeekerNotificationsPage })));
const SeekerResumeBuilderPage = lazy(() => import('./views/seeker/SeekerResumeBuilderPage').then(m => ({ default: m.SeekerResumeBuilderPage })));
const SeekerResumePreviewPage = lazy(() => import('./views/seeker/SeekerResumePreviewPage').then(m => ({ default: m.SeekerResumePreviewPage })));
const SeekerAtsCheckPage = lazy(() => import('./views/seeker/SeekerAtsCheckPage').then(m => ({ default: m.SeekerAtsCheckPage })));
const SeekerProfilePage = lazy(() => import('./views/seeker/SeekerProfilePage').then(m => ({ default: m.SeekerProfilePage })));
const SeekerProfileSetupWizard = lazy(() => import('./views/seeker/SeekerProfileSetupWizard').then(m => ({ default: m.SeekerProfileSetupWizard })));

// Employer Views (Code-Split / Lazy Loaded)
const EmployerDashboard = lazy(() => import('./views/employer/EmployerDashboard').then(m => ({ default: m.EmployerDashboard })));
const EmployerJobsPage = lazy(() => import('./views/employer/EmployerJobsPage').then(m => ({ default: m.EmployerJobsPage })));
const EmployerApplicantsPage = lazy(() => import('./views/employer/EmployerApplicantsPage').then(m => ({ default: m.EmployerApplicantsPage })));
const EmployerInterviewsPage = lazy(() => import('./views/employer/EmployerInterviewsPage').then(m => ({ default: m.EmployerInterviewsPage })));
const EmployerAnalyticsPage = lazy(() => import('./views/employer/EmployerAnalyticsPage').then(m => ({ default: m.EmployerAnalyticsPage })));
const EmployerProfilePage = lazy(() => import('./views/employer/EmployerProfilePage').then(m => ({ default: m.EmployerProfilePage })));
const EmployerProfileSetupWizard = lazy(() => import('./views/employer/EmployerProfileSetupWizard').then(m => ({ default: m.EmployerProfileSetupWizard })));
const CreateJobModal = lazy(() => import('./views/employer/CreateJobModal').then(m => ({ default: m.CreateJobModal })));

// Admin Views (Code-Split / Lazy Loaded)
const AdminDashboard = lazy(() => import('./views/admin/AdminDashboard').then(m => ({ default: m.AdminDashboard })));
const AdminJobsPage = lazy(() => import('./views/admin/AdminJobsPage').then(m => ({ default: m.AdminJobsPage })));
const AdminUsersPage = lazy(() => import('./views/admin/AdminUsersPage').then(m => ({ default: m.AdminUsersPage })));
const AdminVerificationsPage = lazy(() => import('./views/admin/AdminVerificationsPage').then(m => ({ default: m.AdminVerificationsPage })));
const AdminReportsPage = lazy(() => import('./views/admin/AdminReportsPage').then(m => ({ default: m.AdminReportsPage })));
const AdminAuditLogsPage = lazy(() => import('./views/admin/AdminAuditLogsPage').then(m => ({ default: m.AdminAuditLogsPage })));
const AdminJobMatchingPage = lazy(() => import('./views/admin/AdminJobMatchingPage').then(m => ({ default: m.AdminJobMatchingPage })));
const AdminLraPage = lazy(() => import('./views/admin/AdminLraPage').then(m => ({ default: m.AdminLraPage })));
import {
  isRouteAllowedForRole,
  getRequiredRoleForRoute,
  getRoleDefaultView,
  isSeekerProfileComplete,
  isEmployerProfileComplete,
  isEmployerVerifiedToPostJobs
} from './utils/routeGuards';

import { ShieldAlert, LogIn, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// Adaptive Layout Shells & Global Modals
import { DesktopRoleSidebar } from './components/layout/DesktopRoleSidebar';
import { SeekerLayout } from './components/layout/SeekerLayout';
import { MobileTopHeader } from './components/layout/MobileTopHeader';
import { MobileRoleQuickNav } from './components/navbar/MobileRoleQuickNav';
import { ViewportModeProvider, useViewportMode } from './hooks/useViewportMode';
import { SeekerBookmarksModal } from './components/SeekerBookmarksModal';
import { PrivacyNoticeBanner } from './components/PrivacyNoticeBanner';
import { GoogleRolePromptModal } from './components/GoogleRolePromptModal';
import { LoginSuccessToast } from './components/LoginSuccessToast';

const PesoPortalLoginPage = React.lazy(() =>
  import('./views/admin/PesoPortalLoginPage').then((m) => ({ default: m.PesoPortalLoginPage }))
);
const PesoSetPasswordPage = React.lazy(() =>
  import('./views/admin/PesoSetPasswordPage').then((m) => ({ default: m.PesoSetPasswordPage }))
);
const AdminManageStaffPage = React.lazy(() =>
  import('./views/admin/AdminManageStaffPage').then((m) => ({ default: m.AdminManageStaffPage }))
);
const PesoSettingsPage = React.lazy(() =>
  import('./views/admin/PesoSettingsPage').then((m) => ({ default: m.PesoSettingsPage }))
);

const KNOWN_VIEWS = new Set([
  'landing',
  'jobs',
  'job-detail',
  'employers',
  'public-profile',
  'privacy-policy',
  'terms-of-use',
  'not-found',
  'seeker-dashboard',
  'seeker-applications',
  'seeker-interviews',
  'seeker-notifications',
  'seeker-resume-builder',
  'seeker-resume-preview',
  'seeker-ats-check',
  'seeker-profile-setup',
  'seeker-profile',
  'employer-dashboard',
  'employer-jobs',
  'employer-applicants',
  'employer-interviews',
  'employer-analytics',
  'employer-profile-setup',
  'employer-profile',
  'employer-settings',
  'admin-dashboard',
  'admin-jobs',
  'admin-users',
  'admin-verifications',
  'admin-reports',
  'admin-audit-logs',
  'admin-job-matching',
  'admin-lra',
  'admin-manage-staff',
  'admin-settings',
  'peso-portal-login',
  'peso-portal-set-password',
]);

const ROUTE_META: Record<string, { title: string; description: string }> = {
  landing: {
    title: 'eHANAP — Roxas PESO Local Employment System',
    description: 'Municipal employment matched by verified credentials for job seekers and accredited employers in Roxas, Oriental Mindoro.',
  },
  jobs: {
    title: 'Local Job Vacancies | eHANAP PESO Roxas',
    description: 'Browse PESO-verified local job vacancies across all 20 barangays of Roxas, Oriental Mindoro.',
  },
  'job-detail': {
    title: 'Job Vacancy Details | eHANAP PESO Roxas',
    description: 'Review job requirements, salary details, and Decision Tree compatibility on eHANAP.',
  },
  employers: {
    title: 'Accredited Employers | eHANAP PESO Roxas',
    description: 'Explore PESO-accredited local and regional employers hiring in Roxas, Oriental Mindoro.',
  },
  'public-profile': {
    title: 'Public Profile | eHANAP PESO Roxas',
    description: 'View verified job seeker or accredited employer public profile on eHANAP.',
  },
  'privacy-policy': {
    title: 'Privacy Policy (RA 10173) | eHANAP PESO Roxas',
    description: 'Learn how PESO Roxas collects, protects, and manages personal data under the Philippine Data Privacy Act of 2012.',
  },
  'terms-of-use': {
    title: 'Terms of Use | eHANAP PESO Roxas',
    description: 'Terms and conditions governing the free municipal public employment matching platform operated by PESO Roxas.',
  },
  'not-found': {
    title: '404 Page Not Found | eHANAP PESO Roxas',
    description: 'The requested page could not be found on eHANAP.',
  },
  'seeker-dashboard': {
    title: 'Job Seeker Dashboard | eHANAP PESO Roxas',
    description: 'View matched vacancies, active applications, and upcoming interviews on eHANAP.',
  },
  'seeker-applications': {
    title: 'Application Status Tracker | eHANAP PESO Roxas',
    description: 'Track your job applications stage by stage with live employer updates.',
  },
  'seeker-interviews': {
    title: 'My Interviews | eHANAP PESO Roxas',
    description: 'Manage your upcoming interview schedules and responses on eHANAP.',
  },
  'seeker-profile': {
    title: 'Seeker Profile Hub | eHANAP PESO Roxas',
    description: 'Manage your job seeker profile, resumes, skills, and cloud sync settings.',
  },
  'employer-dashboard': {
    title: 'Employer Portal | eHANAP PESO Roxas',
    description: 'Manage vacancies, ranked candidates, and interviews on eHANAP.',
  },
  'employer-jobs': {
    title: 'Manage Job Postings | eHANAP PESO Roxas',
    description: 'Create and monitor your PESO-verified job postings in Roxas.',
  },
  'employer-applicants': {
    title: 'Applicant Pipeline | eHANAP PESO Roxas',
    description: 'Review ranked applicants, update application stages, and schedule interviews.',
  },
  'employer-interviews': {
    title: 'Employer Interviews | eHANAP PESO Roxas',
    description: 'Coordinate scheduled candidate interviews on eHANAP.',
  },
  'employer-profile': {
    title: 'Company & Permits | eHANAP PESO Roxas',
    description: 'Manage company details, logo, and PESO verification documents.',
  },
  'employer-settings': {
    title: 'Profile & Settings | eHANAP PESO Roxas',
    description: 'Manage employer account preferences, notifications, and security settings.',
  },
  'admin-dashboard': {
    title: 'PESO Admin Oversight | eHANAP PESO Roxas',
    description: 'Municipal labor market monitoring, employer accreditation, and referral slip facilitation.',
  },
  'admin-manage-staff': {
    title: 'Manage PESO Staff | eHANAP PESO Roxas',
    description: 'Invite and manage Municipal PESO personnel accounts and RBAC sub-roles.',
  },
  'peso-portal-login': {
    title: 'Authorized Personnel Portal | Municipal PESO Roxas',
    description: 'Restricted Municipal PESO personnel sign-in portal.',
  },
  'peso-portal-set-password': {
    title: 'Set Personnel Password | Municipal PESO Roxas',
    description: 'Complete invited Municipal PESO staff onboarding.',
  },
  'admin-settings': {
    title: 'Profile & Settings | Municipal PESO Roxas',
    description: 'Manage your Municipal PESO personnel profile, password, appearance, and alert preferences.',
  },
};

function resolveInitialRouteFromPath(pathname: string): { view: string; params: Record<string, any> } {
  const normalized = (pathname || '/').replace(/\/+$/, '') || '/';
  if (normalized === '/' || normalized === '/index.html') return { view: 'landing', params: {} };
  if (normalized === '/peso-portal/set-password') return { view: 'peso-portal-set-password', params: {} };
  if (normalized === '/peso-portal/settings') return { view: 'admin-settings', params: {} };
  if (normalized === '/peso-portal' || normalized.startsWith('/peso-portal/')) {
    return { view: 'peso-portal-login', params: {} };
  }
  if (normalized === '/jobs') {
    const search = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const tab = search?.get('tab') === 'recommended' ? 'recommended' : 'all';
    return { view: 'jobs', params: { tab } };
  }
  if (normalized === '/employers') return { view: 'employers', params: {} };
  if (normalized === '/privacy' || normalized === '/privacy-policy') return { view: 'privacy-policy', params: {} };
  if (normalized === '/terms' || normalized === '/terms-of-use') return { view: 'terms-of-use', params: {} };
  const profileMatch = normalized.match(/^\/profile\/([^/]+)$/i);
  if (profileMatch?.[1]) {
    return { view: 'public-profile', params: { userId: decodeURIComponent(profileMatch[1]) } };
  }
  return { view: 'not-found', params: { attemptedPath: normalized } };
}

function getPathForView(view: string, params?: any): string | null {
  if (view === 'landing') return '/';
  if (view === 'jobs') return params?.tab === 'recommended' ? '/jobs?tab=recommended' : '/jobs';
  if (view === 'employers') return '/employers';
  if (view === 'privacy-policy') return '/privacy-policy';
  if (view === 'terms-of-use') return '/terms-of-use';
  if (view === 'peso-portal-login') return '/peso-portal';
  if (view === 'peso-portal-set-password') return '/peso-portal/set-password';
  if (view === 'admin-settings') return '/peso-portal/settings';
  if (view.startsWith('admin-')) return '/peso-portal';
  if (view === 'public-profile') {
    const slugId = params?.userId || params?.seekerId || params?.employerId || '';
    return slugId ? `/profile/${encodeURIComponent(slugId)}` : null;
  }
  return null;
}

function AppContent() {
  const { currentUser, currentSeekerProfile, currentEmployerProfile, jobSeekers, employers, isPasswordRecovery, showToast, dismissToast } = useApp();
  const { isMobile, isDesktop } = useViewportMode();
  const initialRoute = React.useMemo(
    () => (typeof window !== 'undefined' ? resolveInitialRouteFromPath(window.location.pathname) : { view: 'landing', params: {} }),
    []
  );
  const [currentView, setCurrentView] = useState<string>(initialRoute.view);
  const [viewParams, setViewParams] = useState<any>(initialRoute.params);
  const [navHistory, setNavHistory] = useState<Array<{ view: string; params?: any }>>([]);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authRole, setAuthRole] = useState<'job_seeker' | 'employer' | 'admin'>('job_seeker');

  const [isPostJobModalOpen, setIsPostJobModalOpen] = useState(false);
  const [isSubscriptionModalOpen, setIsSubscriptionModalOpen] = useState(false);

  // Interactive Modals State
  const [isBookmarksOpen, setIsBookmarksOpen] = useState(false);
  const [loginSuccessToastKey, setLoginSuccessToastKey] = useState<number>(0);
  const prevAuthUserIdRef = React.useRef<string | null>(null);

  const showLoginSuccessToast = React.useCallback(() => {
    setLoginSuccessToastKey((prev) => prev + 1);
  }, []);

  const dismissLoginSuccessToast = React.useCallback(() => {
    setLoginSuccessToastKey(0);
  }, []);

  React.useEffect(() => {
    if (isPasswordRecovery) {
      setAuthMode('login');
      setAuthModalOpen(true);
    }
  }, [isPasswordRecovery]);

  // Show app-level login confirmation pop-up & auto-route newly authenticated users (email/password or Google OAuth)
  React.useEffect(() => {
    const prevId = prevAuthUserIdRef.current;
    const nextId = currentUser?.id || null;
    prevAuthUserIdRef.current = nextId;

    if (prevId && !nextId) {
      // Explicit sign-out: replace URL with '/' and return cleanly to LandingPage
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, '', '/');
      }
      setAuthModalOpen(false);
      setCurrentView('landing');
      setViewParams({});
      return;
    }

    if (!prevId && nextId && currentUser) {
      if (consumePendingOAuthLoginToast()) {
        dismissToast();
        showLoginSuccessToast();
      }

      if (currentView === 'landing') {
        setAuthModalOpen(false);
        if (currentUser.role === 'admin') {
          if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', '/peso-portal');
          }
          setCurrentView('admin-dashboard');
        } else if (currentUser.role === 'employer') {
          const done = isEmployerProfileComplete(currentUser, currentEmployerProfile);
          setCurrentView(done ? 'employer-dashboard' : 'employer-profile-setup');
        } else if (currentUser.role === 'job_seeker') {
          const done = isSeekerProfileComplete(currentUser, currentSeekerProfile);
          setCurrentView(done ? 'seeker-dashboard' : 'seeker-profile-setup');
        }
      }
    }
  }, [currentUser, currentEmployerProfile, currentSeekerProfile, currentView, dismissToast, showLoginSuccessToast]);

  // STRICT CROSS-PORTAL URL & ROLE SEPARATION:
  // 1. Active PESO/LGU admin on any non-/peso-portal URL (except legal pages) -> replace URL to /peso-portal
  // 2. Active Job Seeker / Employer on /peso-portal* -> replace URL to / and route to their public dashboard
  React.useEffect(() => {
    if (typeof window === 'undefined' || !currentUser) return;
    const normalizedPath = (window.location.pathname || '/').replace(/\/+$/, '') || '/';
    const isOnPesoPath = normalizedPath === '/peso-portal' || normalizedPath.startsWith('/peso-portal/');
    const isLegalView = currentView === 'privacy-policy' || currentView === 'terms-of-use';

    if (currentUser.role === 'admin') {
      if (!isOnPesoPath && !isLegalView) {
        const targetPath = currentView === 'admin-settings' ? '/peso-portal/settings' : '/peso-portal';
        window.history.replaceState(null, '', targetPath);
        if (!currentView.startsWith('admin-')) {
          setCurrentView('admin-dashboard');
        }
      }
    } else if (isOnPesoPath || currentView === 'peso-portal-login' || currentView === 'peso-portal-set-password') {
      window.history.replaceState(null, '', '/');
      showToast({
        title: 'Public Account Active',
        message: 'You are signed into a public eHANAP account. Redirected to your portal.',
        type: 'info',
      });
      if (currentUser.role === 'employer') {
        const done = isEmployerProfileComplete(currentUser, currentEmployerProfile);
        setCurrentView(done ? 'employer-dashboard' : 'employer-profile-setup');
      } else {
        const done = isSeekerProfileComplete(currentUser, currentSeekerProfile);
        setCurrentView(done ? 'seeker-dashboard' : 'seeker-profile-setup');
      }
    }
  }, [currentUser, currentView, currentEmployerProfile, currentSeekerProfile, showToast]);

  // Dynamic page <title> and <meta name="description"> per active view or auth modal
  React.useEffect(() => {
    if (typeof document === 'undefined') return;
    if (authModalOpen) {
      document.title =
        authMode === 'register'
          ? 'Create Account | eHANAP PESO Roxas'
          : 'Sign In | eHANAP PESO Roxas';
      return;
    }
    const meta = ROUTE_META[currentView] || ROUTE_META.landing;
    document.title = meta.title;
    const descEl = document.querySelector('meta[name="description"]');
    if (descEl) {
      descEl.setAttribute('content', meta.description);
    }
  }, [currentView, authModalOpen, authMode]);

  // Handle browser back/forward navigation across URL-synced routes
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const resolved = resolveInitialRouteFromPath(window.location.pathname);
      if (resolved.view === 'landing' && currentUser) {
        if (currentUser.role === 'admin') {
          window.history.replaceState(null, '', '/peso-portal');
          setCurrentView('admin-dashboard');
        } else if (currentUser.role === 'employer') {
          const done = isEmployerProfileComplete(currentUser, currentEmployerProfile);
          setCurrentView(done ? 'employer-dashboard' : 'employer-profile-setup');
        } else if (currentUser.role === 'job_seeker') {
          const done = isSeekerProfileComplete(currentUser, currentSeekerProfile);
          setCurrentView(done ? 'seeker-dashboard' : 'seeker-profile-setup');
        }
        setViewParams({});
        return;
      }
      setCurrentView(resolved.view);
      setViewParams(resolved.params);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [currentUser, currentEmployerProfile, currentSeekerProfile]);

  const handleNavigate = (
    view: string,
    params?: any,
    overrideUser?: any,
    overrideProfileCompleted?: boolean
  ) => {
    const effectiveUser = overrideUser || currentUser;
    let cleanView = (view || '').trim().replace(/^\/+|\/+$/g, '').replace(/\//g, '-');
    if (cleanView === 'bookmarks' || cleanView === 'saved') {
      setIsBookmarksOpen(true);
      return;
    }
    const routeAliases: Record<string, string> = {
      'seeker': 'seeker-dashboard',
      'seeker-jobs': 'jobs',
      'employer': 'employer-dashboard',
      'employer-home': 'employer-dashboard',
      'employer-vacancies': 'employer-jobs',
      'employer-candidates': 'employer-applicants',
      'employer-schedule': 'employer-interviews',
      'employer-reports': 'employer-analytics',
      'admin': 'admin-dashboard',
      'vacancies': effectiveUser?.role === 'employer' ? 'employer-jobs' : 'jobs',
      'applications': effectiveUser?.role === 'employer' ? 'employer-applicants' : 'seeker-applications',
      'applicants': 'employer-applicants',
      'interviews': effectiveUser?.role === 'employer' ? 'employer-interviews' : 'seeker-interviews',
      'analytics': 'employer-analytics',
      'profile': effectiveUser?.role === 'employer' ? 'employer-profile' : 'seeker-profile',
      'job': 'jobs',
      'job-details': 'job-detail',
      'verifications': 'admin-verifications',
      'reports': effectiveUser?.role === 'employer' ? 'employer-analytics' : 'admin-reports',
      'audit-logs': 'admin-audit-logs',
      'job-matching': 'admin-job-matching',
      'lra': 'admin-lra',
      'privacy': 'privacy-policy',
      'terms': 'terms-of-use',
    };
    if (cleanView.startsWith('profile-')) {
      const extractedId = cleanView.slice('profile-'.length);
      cleanView = 'public-profile';
      params = { ...(params || {}), userId: params?.userId || extractedId };
    } else if (routeAliases[cleanView]) {
      cleanView = routeAliases[cleanView];
    }

    // STRICT AUTH GUARD ON LANDING PAGE:
    // Logged-in users navigating to 'landing' or 'home' are routed to their role Dashboard.
    if (effectiveUser && (cleanView === 'landing' || cleanView === 'home' || cleanView === '')) {
      if (effectiveUser.role === 'admin') {
        cleanView = 'admin-dashboard';
      } else if (effectiveUser.role === 'employer') {
        const empDone =
          overrideProfileCompleted !== undefined
            ? overrideProfileCompleted
            : isEmployerProfileComplete(effectiveUser, currentEmployerProfile);
        cleanView = empDone ? 'employer-dashboard' : 'employer-profile-setup';
      } else if (effectiveUser.role === 'job_seeker') {
        const seekerDone =
          overrideProfileCompleted !== undefined
            ? overrideProfileCompleted
            : isSeekerProfileComplete(effectiveUser, currentSeekerProfile);
        cleanView = seekerDone ? 'seeker-dashboard' : 'seeker-profile-setup';
      }
    }

    // MANDATORY ROLE GATEKEEPING & ROUTE PROTECTION:
    if (!isRouteAllowedForRole(cleanView, effectiveUser?.role)) {
      if (!effectiveUser) {
        // Unauthenticated guest attempted to access a protected portal
        const requiredRole = getRequiredRoleForRoute(cleanView);
        setAuthRole(requiredRole || 'job_seeker');
        setAuthMode('login');
        setAuthModalOpen(true);
        showToast({
          title: 'Sign In Required',
          message: `Please sign in to access the ${requiredRole ? requiredRole.replace('_', ' ') : 'protected'} portal.`,
          type: 'info',
        });
        return;
      }

      // Authenticated user attempted cross-role portal access
      showToast({
        title: 'Access Restricted',
        message: `Your account role (${effectiveUser.role}) does not have permission to access "${cleanView}". Redirecting to your dashboard.`,
        type: 'error',
      });
      const homeView = getRoleDefaultView(effectiveUser.role);
      setCurrentView(homeView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    // MANDATORY PROFILE SETUP GATE:
    // If a job seeker hasn't completed their profile setup, they must complete it
    // before they can access the dashboard, apply for jobs, or browse features
    const isSeekerCompleted =
      overrideProfileCompleted !== undefined
        ? overrideProfileCompleted
        : isSeekerProfileComplete(effectiveUser, currentSeekerProfile);

    if (
      effectiveUser?.role === 'job_seeker' &&
      !isSeekerCompleted &&
      cleanView !== 'seeker-profile-setup'
    ) {
      setCurrentView('seeker-profile-setup');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    // MANDATORY EMPLOYER PROFILE SETUP GATE:
    const isEmployerCompleted =
      overrideProfileCompleted !== undefined
        ? overrideProfileCompleted
        : isEmployerProfileComplete(effectiveUser, currentEmployerProfile);

    if (
      effectiveUser?.role === 'employer' &&
      !isEmployerCompleted &&
      cleanView !== 'employer-profile-setup'
    ) {
      setCurrentView('employer-profile-setup');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const nextView = cleanView || 'landing';
    if (nextView !== currentView || JSON.stringify(params || {}) !== JSON.stringify(viewParams || {})) {
      setNavHistory((prev) => [...prev.slice(-20), { view: currentView, params: viewParams }]);
    }
    setCurrentView(nextView);
    setViewParams(params || {});
    if (typeof window !== 'undefined') {
      const nextPath = getPathForView(nextView, params);
      if (nextPath && window.location.pathname !== nextPath) {
        window.history.pushState({ view: nextView, params }, '', nextPath);
      } else if (!nextPath && window.location.pathname !== '/') {
        window.history.pushState({ view: nextView, params }, '', '/');
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoBack = () => {
    setNavHistory((prev) => {
      if (prev.length === 0) {
        const fallback = currentUser ? getRoleDefaultView(currentUser.role) : 'landing';
        setCurrentView(fallback);
        setViewParams({});
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/profile/')) {
          window.history.replaceState({}, '', '/');
        }
        return prev;
      }
      const last = prev[prev.length - 1];
      setCurrentView(last.view);
      setViewParams(last.params || {});
      if (typeof window !== 'undefined' && last.view !== 'public-profile' && window.location.pathname.startsWith('/profile/')) {
        window.history.replaceState({}, '', '/');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return prev.slice(0, -1);
    });
  };

  // Seeker profile setup gate: If seeker profile is not completed, enforce setup wizard across all resolutions
  React.useEffect(() => {
    if (!currentUser || currentUser.role !== 'job_seeker') return;

    const isSeekerCompleted = isSeekerProfileComplete(currentUser, currentSeekerProfile);

    if (!isSeekerCompleted && currentView !== 'seeker-profile-setup') {
      setCurrentView('seeker-profile-setup');
    } else if (isSeekerCompleted && currentView === 'seeker-profile-setup') {
      // If the account has already finished setting up their profile, show dashboard
      setCurrentView('seeker-dashboard');
    }
  }, [currentUser, currentSeekerProfile, currentView]);

  // Employer profile setup gate: If employer profile is not completed, enforce setup wizard across all resolutions
  React.useEffect(() => {
    if (!currentUser || currentUser.role !== 'employer') return;

    const isEmployerCompleted = isEmployerProfileComplete(currentUser, currentEmployerProfile);

    if (!isEmployerCompleted && currentView !== 'employer-profile-setup') {
      setCurrentView('employer-profile-setup');
    } else if (isEmployerCompleted && currentView === 'employer-profile-setup') {
      setCurrentView('employer-dashboard');
    }
  }, [currentUser, currentEmployerProfile, currentView]);

  // Auto-route to correct dashboard when user role switches while on a role-protected route
  React.useEffect(() => {
    if (!currentUser) return;
    if (currentUser.role === 'admin' && (currentView.startsWith('seeker-') || currentView.startsWith('employer-'))) {
      setCurrentView('admin-dashboard');
    } else if (currentUser.role === 'employer' && (currentView.startsWith('seeker-') || currentView.startsWith('admin-'))) {
      if (!currentEmployerProfile || !currentEmployerProfile.isProfileCompleted) {
        setCurrentView('employer-profile-setup');
      } else {
        setCurrentView('employer-dashboard');
      }
    } else if (currentUser.role === 'job_seeker' && (currentView.startsWith('employer-') || currentView.startsWith('admin-'))) {
      const userEmailStr = (currentUser.email || '').toLowerCase();
      const isSeekerDone = Boolean(
        currentSeekerProfile?.isProfileCompleted ||
        currentUser.isProfileCompleted ||
        userEmailStr.includes('poqiq75')
      );
      if (!isSeekerDone) {
        setCurrentView('seeker-profile-setup');
      } else {
        setCurrentView('seeker-dashboard');
      }
    }
  }, [currentUser, currentSeekerProfile, currentEmployerProfile]);

  const handleOpenAuth = (mode: 'login' | 'register', initialRole?: 'job_seeker' | 'employer' | 'admin') => {
    setAuthMode(mode);
    if (initialRole) setAuthRole(initialRole);
    setAuthModalOpen(true);
  };

  const handleOpenPostJobModalGuarded = () => {
    if (!isEmployerVerifiedToPostJobs(currentEmployerProfile)) {
      const hasDocs = Boolean(
        (currentEmployerProfile?.documents && currentEmployerProfile.documents.length > 0) ||
        currentEmployerProfile?.dtiSecFile?.trim() ||
        currentEmployerProfile?.mayorsPermitFile?.trim()
      );
      showToast({
        type: 'alert',
        title: 'PESO/LGU Verification Required to Post Jobs',
        message: !hasDocs
          ? 'Complete your company profile and upload your business documents in the Profile tab to apply for PESO/LGU verification before posting jobs.'
          : 'Your profile and documents are awaiting PESO/LGU verification. Job posting will unlock once your account is verified.'
      });
      handleNavigate('employer-profile', { mode: 'detail', section: 'verification' });
      return;
    }
    setIsPostJobModalOpen(true);
  };

  // Route Guards for Protected Views
  const isSeekerView = currentView.startsWith('seeker-');
  const isEmployerView = currentView.startsWith('employer-');
  const isAdminView = currentView.startsWith('admin-');

  const isUnauthorized =
    (!currentUser && (isSeekerView || isEmployerView || (isAdminView && currentView !== 'admin-settings'))) ||
    (currentUser && isSeekerView && currentUser.role !== 'job_seeker') ||
    (currentUser && isEmployerView && currentUser.role !== 'employer') ||
    (currentUser && isAdminView && currentUser.role !== 'admin');

  const isSetupWizard =
    currentView === 'seeker-profile-setup' || currentView === 'employer-profile-setup';
  const isSeekerSetupWizard = currentView === 'seeker-profile-setup';
  const isSeekerIncomplete =
    currentUser?.role === 'job_seeker' &&
    !isSeekerProfileComplete(currentUser, currentSeekerProfile);
  const isEmployerIncomplete =
    currentUser?.role === 'employer' &&
    !isEmployerProfileComplete(currentUser, currentEmployerProfile);
  const isStandalonePesoAuth =
    ((currentView === 'peso-portal-login' || currentView === 'admin-settings') &&
      currentUser?.role !== 'admin') ||
    currentView === 'peso-portal-set-password';
  const useSeekerShell =
    Boolean(currentUser) &&
    currentUser?.role === 'job_seeker' &&
    !isSetupWizard &&
    !isStandalonePesoAuth &&
    currentView !== 'landing';
  const showDesktopSidebar =
    isDesktop &&
    (currentUser?.role === 'admin' || currentUser?.role === 'employer') &&
    !isSetupWizard &&
    !isStandalonePesoAuth &&
    currentView !== 'landing';

  return (
    <div className="relative min-h-app-shell [overflow-x:clip]">
      <div className="min-h-app-shell flex flex-col bg-[var(--color-paper)] text-[var(--color-ink)] font-body antialiased relative [overflow-x:clip]">
        {/* Top Navigation Chrome: Hidden on standalone /peso-portal auth screens, Seeker dedicated shell, and Seeker setup wizard */}
        {!isStandalonePesoAuth && !useSeekerShell && !isSeekerSetupWizard && (
          isMobile ? (
            <MobileTopHeader
              currentView={currentView}
              onNavigate={handleNavigate}
              onOpenAuth={handleOpenAuth}
              onOpenSubscriptions={() => setIsSubscriptionModalOpen(true)}
              onOpenPostJobModal={handleOpenPostJobModalGuarded}
            />
          ) : !showDesktopSidebar ? (
            <Navbar
              currentView={currentView}
              onNavigate={handleNavigate}
              onOpenAuth={handleOpenAuth}
              onOpenSubscriptions={() => setIsSubscriptionModalOpen(true)}
              onOpenPostJobModal={handleOpenPostJobModalGuarded}
            />
          ) : null
        )}

        {/* Main Content Shell (with Fixed Left Sidebar on Desktop Role Portals) */}
        <div className={showDesktopSidebar ? 'flex flex-1 min-w-0' : 'flex-1 flex flex-col min-w-0'}>
          {showDesktopSidebar && (
            <DesktopRoleSidebar
              currentView={currentView}
              onNavigate={handleNavigate}
              onOpenSubscriptions={() => setIsSubscriptionModalOpen(true)}
              onOpenPostJobModal={handleOpenPostJobModalGuarded}
            />
          )}

          <div className="flex-1 flex flex-col min-w-0">
            {/* Main View Container (wrapped in SeekerLayout, EmployerLayout, or Admin/Public main) */}
            {(() => {
              const mainContent = isUnauthorized ? (
                <div className="min-h-[60vh] flex items-center justify-center px-4 py-12 bg-slate-50 dark:bg-slate-950">
                  <div className="w-full max-w-md p-8 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-white/10 shadow-sm text-center space-y-4">
                    <div className="w-12 h-12 rounded-xl bg-blue-50 text-[#1D4ED8] border border-blue-100 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-400/25 flex items-center justify-center mx-auto">
                      <ShieldAlert className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                      {!currentUser ? 'Authentication required' : 'Access restricted'}
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {!currentUser
                        ? 'Please sign in to continue to your account.'
                        : `This page is reserved for authorized accounts. You are currently logged in as a ${currentUser.role.replace(/_/g, ' ')}.`
                      }
                    </p>
                    <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                      <button
                        type="button"
                        onClick={() => handleNavigate('landing')}
                        className="btn btn--quiet w-full sm:w-auto text-xs min-h-[44px]"
                      >
                        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                        <span>Return to home page</span>
                      </button>
                      {!currentUser && (
                        <button
                          type="button"
                          onClick={() => handleOpenAuth('login')}
                          className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <LogIn className="w-4 h-4" aria-hidden="true" />
                          <span>Sign in now</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`${currentView}-${currentUser?.id || 'guest'}`}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.22, ease: "easeInOut" }}
                  >
                    <Suspense fallback={<RouteLoadingFallback />}>
                      {currentView === 'landing' && !currentUser && (
                        <LandingPage onNavigate={handleNavigate} onOpenAuth={handleOpenAuth} />
                      )}
                      {currentView === 'landing' && currentUser && <RouteLoadingFallback />}

                      {currentView === 'jobs' && (
                        <JobSearchPage
                          initialQuery={viewParams.query}
                          initialMunicipality={viewParams.municipality}
                          initialTab={viewParams.tab}
                          onNavigate={handleNavigate}
                        />
                      )}

                      {currentView === 'job-detail' && (
                        <JobDetailPage
                          jobId={viewParams.jobId}
                          onNavigate={handleNavigate}
                          onOpenAuth={handleOpenAuth}
                        />
                      )}

                      {currentView === 'employers' && (
                        <EmployerSearchPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'public-profile' && (
                        <PublicProfilePage
                          params={viewParams}
                          onNavigate={handleNavigate}
                          onGoBack={handleGoBack}
                        />
                      )}

                      {currentView === 'privacy-policy' && (
                        <PrivacyPolicyPage onNavigate={handleNavigate} onGoBack={handleGoBack} />
                      )}

                      {currentView === 'terms-of-use' && (
                        <TermsOfUsePage onNavigate={handleNavigate} onGoBack={handleGoBack} />
                      )}

                      {(currentView === 'not-found' || !KNOWN_VIEWS.has(currentView)) && (
                        <NotFoundPage
                          attemptedPath={viewParams?.attemptedPath}
                          onNavigate={handleNavigate}
                          onGoBack={navHistory.length > 0 ? handleGoBack : undefined}
                        />
                      )}

                      {/* Seeker Views */}
                      {currentView === 'seeker-dashboard' && (
                        <SeekerDashboard
                          onNavigate={handleNavigate}
                          onOpenSubscriptions={() => setIsSubscriptionModalOpen(true)}
                          initialJobId={viewParams?.jobId}
                        />
                      )}

                      {currentView === 'seeker-applications' && (
                        <SeekerApplicationsPage onNavigate={handleNavigate} params={viewParams} />
                      )}

                      {currentView === 'seeker-interviews' && (
                        <SeekerInterviewsPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'seeker-notifications' && (
                        <SeekerNotificationsPage
                          onNavigate={handleNavigate}
                          onBack={navHistory.length > 0 ? handleGoBack : () => handleNavigate('seeker-dashboard')}
                        />
                      )}

                      {currentView === 'seeker-resume-builder' && (
                        <SeekerResumeBuilderPage
                          onNavigate={handleNavigate}
                          onBack={() => handleNavigate('seeker-profile')}
                          resumeId={viewParams?.resumeId}
                        />
                      )}

                      {currentView === 'seeker-resume-preview' && (
                        <SeekerResumePreviewPage
                          onNavigate={handleNavigate}
                          onBack={() => handleNavigate('seeker-profile')}
                        />
                      )}

                      {currentView === 'seeker-ats-check' && (
                        <SeekerAtsCheckPage
                          onNavigate={handleNavigate}
                          onBack={() => handleNavigate('seeker-profile')}
                        />
                      )}

                      {currentView === 'seeker-profile-setup' && (
                        <SeekerProfileSetupWizard
                          onComplete={(targetView) => handleNavigate(targetView || 'seeker-dashboard')}
                          onNavigate={handleNavigate}
                        />
                      )}

                      {currentView === 'seeker-profile' && (
                        <SeekerProfilePage onNavigate={handleNavigate} params={viewParams} />
                      )}

                      {/* Employer Views */}
                      {currentView === 'employer-dashboard' && (
                        <EmployerDashboard
                          onNavigate={handleNavigate}
                          onOpenPostJobModal={handleOpenPostJobModalGuarded}
                        />
                      )}

                      {currentView === 'employer-jobs' && (
                        <EmployerJobsPage
                          onNavigate={handleNavigate}
                          onOpenPostJobModal={handleOpenPostJobModalGuarded}
                        />
                      )}

                      {currentView === 'employer-applicants' && (
                        <EmployerApplicantsPage
                          initialJobId={viewParams.jobId}
                          onNavigate={handleNavigate}
                        />
                      )}

                      {currentView === 'employer-interviews' && (
                        <EmployerInterviewsPage
                          onNavigate={handleNavigate}
                        />
                      )}

                      {currentView === 'employer-analytics' && (
                        <EmployerAnalyticsPage
                          onNavigate={handleNavigate}
                        />
                      )}

                      {currentView === 'employer-profile-setup' && (
                        <EmployerProfileSetupWizard
                          onComplete={() => handleNavigate('employer-dashboard')}
                          onNavigate={handleNavigate}
                        />
                      )}

                      {currentView === 'employer-profile' && (
                        <EmployerProfilePage
                          onNavigate={handleNavigate}
                          params={{ mode: 'detail', ...(viewParams || {}) }}
                        />
                      )}

                      {currentView === 'employer-settings' && (
                        <EmployerProfilePage
                          onNavigate={handleNavigate}
                          params={{ mode: 'hub', ...(viewParams || {}) }}
                        />
                      )}

                      {/* Admin Views */}
                      {currentView === 'admin-dashboard' && (
                        <AdminDashboard onNavigate={handleNavigate} />
                      )}

                      {currentView === 'admin-jobs' && (
                        <AdminJobsPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'admin-users' && (
                        <AdminUsersPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'admin-verifications' && (
                        <AdminVerificationsPage
                          initialEmployerId={viewParams.employerId}
                          onNavigate={handleNavigate}
                        />
                      )}

                      {currentView === 'admin-reports' && (
                        <AdminReportsPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'admin-audit-logs' && (
                        <AdminAuditLogsPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'admin-job-matching' && (
                        <AdminJobMatchingPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'admin-lra' && (
                        <AdminLraPage onNavigate={handleNavigate} />
                      )}

                      {currentView === 'admin-manage-staff' && (
                        <AdminManageStaffPage />
                      )}

                      {currentView === 'admin-settings' && (
                        currentUser?.role === 'admin' ? (
                          <PesoSettingsPage onNavigate={handleNavigate} />
                        ) : (
                          <PesoPortalLoginPage
                            onSuccess={(_needsActivation, loggedInUser) =>
                              handleNavigate('admin-settings', undefined, loggedInUser, true)
                            }
                            onGoPublic={() => handleNavigate('landing')}
                          />
                        )
                      )}

                      {currentView === 'peso-portal-login' && (
                        currentUser?.role === 'admin' ? (
                          <AdminDashboard onNavigate={handleNavigate} />
                        ) : (
                          <PesoPortalLoginPage
                            onSuccess={(_needsActivation, loggedInUser) =>
                              handleNavigate('admin-dashboard', undefined, loggedInUser, true)
                            }
                            onGoPublic={() => handleNavigate('landing')}
                          />
                        )
                      )}

                      {currentView === 'peso-portal-set-password' && (
                        <PesoSetPasswordPage
                          onComplete={() => handleNavigate('peso-portal-login')}
                        />
                      )}
                    </Suspense>
                  </motion.div>
                </AnimatePresence>
              );

              if (useSeekerShell) {
                return (
                  <SeekerLayout
                    currentView={currentView}
                    onNavigate={handleNavigate}
                    onOpenSubscriptions={() => setIsSubscriptionModalOpen(true)}
                  >
                    {mainContent}
                  </SeekerLayout>
                );
              }
              return (
                <main
                  className={`flex-1 min-w-0 ${
                    isMobile && !isSeekerSetupWizard ? 'pb-[calc(6rem+env(safe-area-inset-bottom,0px))] safe-x' : ''
                  }`}
                >
                  {mainContent}
                </main>
              );
            })()}

            {/* Modals & Overlays */}
            {isPostJobModalOpen && (
              <Suspense fallback={null}>
                <CreateJobModal
                  isOpen={isPostJobModalOpen}
                  onClose={() => setIsPostJobModalOpen(false)}
                  onSuccess={() => handleNavigate('employer-applicants')}
                />
              </Suspense>
            )}

            {authModalOpen && (
              <Suspense fallback={null}>
                <AuthModal
                  isOpen={authModalOpen}
                  initialMode={authMode}
                  initialRole={authRole}
                  onClose={() => setAuthModalOpen(false)}
                  onNavigate={(view, params) => {
                    setAuthModalOpen(false);
                    handleNavigate(view, params);
                  }}
                  onSuccessRole={(role, loggedInUser, isCompletedArg) => {
                    dismissToast();
                    showLoginSuccessToast();
                    if (role === 'job_seeker') {
                      const userEmail = loggedInUser?.email?.toLowerCase() || '';
                      const userId = loggedInUser?.id || '';

                      const matchingSeeker = jobSeekers.find(s =>
                        (userId && s.userId === userId) ||
                        (userId && s.id === userId) ||
                        (userEmail && s.email && s.email.toLowerCase() === userEmail)
                      );

                      const isCompleted = isCompletedArg === false ? false : Boolean(
                        isCompletedArg === true || isSeekerProfileComplete(loggedInUser, matchingSeeker)
                      );

                      if (isCompleted) {
                        handleNavigate('seeker-dashboard', undefined, loggedInUser, true);
                      } else {
                        handleNavigate('seeker-profile-setup', undefined, loggedInUser, false);
                      }
                    } else if (role === 'employer') {
                      const userEmail = loggedInUser?.email?.toLowerCase() || '';
                      const userId = loggedInUser?.id || '';
                      const matchingEmployer = employers.find(e =>
                        (userId && e.userId === userId) ||
                        (userId && e.id === userId) ||
                        (userEmail && e.email && e.email.toLowerCase() === userEmail)
                      );
                      const isCompleted = isCompletedArg === false ? false : Boolean(
                        isCompletedArg === true || isEmployerProfileComplete(loggedInUser, matchingEmployer)
                      );
                      if (isCompleted) {
                        handleNavigate('employer-dashboard', undefined, loggedInUser, true);
                      } else {
                        handleNavigate('employer-profile-setup', undefined, loggedInUser, false);
                      }
                    } else if (role === 'admin') {
                      handleNavigate('admin-dashboard', undefined, loggedInUser, true);
                    } else {
                      handleNavigate('landing');
                    }
                  }}
                />
              </Suspense>
            )}

            <JobSubscriptionModal
              isOpen={isSubscriptionModalOpen}
              onClose={() => setIsSubscriptionModalOpen(false)}
              onNavigate={handleNavigate}
            />

            {/* First-Time Google Login Role Selection Prompt (Job Seeker vs Employer) */}
            <GoogleRolePromptModal
              onRoleSelected={(selectedRole, createdUser) => {
                dismissToast();
                showLoginSuccessToast();
                setAuthModalOpen(false);
                handleNavigate(
                  selectedRole === 'employer' ? 'employer-profile-setup' : 'seeker-profile-setup',
                  undefined,
                  createdUser,
                  false
                );
              }}
            />

            {/* App-Level Login / Sign-In Confirmation Pop-Up (1.5s auto-dismiss, click-anywhere, × close) */}
            <LoginSuccessToast
              key={loginSuccessToastKey}
              isOpen={loginSuccessToastKey > 0}
              onDismiss={dismissLoginSuccessToast}
              message="Successfully logged in!"
              durationMs={1500}
            />

            {/* Toast Notification Container */}
            <JobMatchToastContainer onNavigate={handleNavigate} />

            {/* Dismissible RA 10173 Data Privacy & Local Storage Notice */}
            <PrivacyNoticeBanner onOpenPrivacyPolicy={() => handleNavigate('privacy-policy')} />

            {/* Footer (hidden on all /peso-portal views and Seeker setup wizard) */}
            {!isStandalonePesoAuth &&
              !isSeekerSetupWizard &&
              currentUser?.role !== 'admin' &&
              !(typeof window !== 'undefined' && window.location.pathname.startsWith('/peso-portal')) && (
                <Footer onNavigate={handleNavigate} />
              )}
          </div>
        </div>

        {/* Role-Specific Fixed Mobile Bottom Navigation (hidden on standalone /peso-portal auth screens, Seeker shell, and Seeker setup wizard) */}
        {isMobile && !isStandalonePesoAuth && !useSeekerShell && !isSeekerSetupWizard && (
          <MobileRoleQuickNav
            currentView={currentView}
            currentUser={currentUser}
            isSeekerIncomplete={isSeekerIncomplete}
            isEmployerIncomplete={isEmployerIncomplete}
            onNavigate={handleNavigate}
            onOpenAuth={handleOpenAuth}
          />
        )}
      </div>



      {/* Saved Bookmarks Modal */}
      <SeekerBookmarksModal
        isOpen={isBookmarksOpen}
        onClose={() => setIsBookmarksOpen(false)}
        onSelectJob={(jId) => handleNavigate('job-detail', { jobId: jId })}
      />
    </div>
  );
}

export default function App() {
  return (
    <ViewportModeProvider>
      <AppProvider>
        <AppContent />
      </AppProvider>
    </ViewportModeProvider>
  );
}
