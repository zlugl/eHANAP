import React, { createContext, useContext, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { User, UserRole, JobSeekerProfile, EmployerProfile } from '../types';
import { INITIAL_USERS, INITIAL_JOB_SEEKERS, INITIAL_EMPLOYERS } from '../data/mockData';
import { storageAdapter, STORAGE_KEYS } from '../lib/storageAdapter';
import { isSupabaseConfigured } from '../lib/supabase';
import {
  testSupabaseConnection,
  fetchUserByEmail,
  signUpWithSupabase,
  signInWithSupabase,
  signOutWithSupabase,
  signInWithSupabaseOAuth,
  getSupabaseSession,
  resetPasswordWithSupabase,
  updatePasswordWithSupabase,
  onSupabaseAuthStateChange,
  subscribeToSupabaseTable,
  saveRecord,
  SUPABASE_TABLES,
} from '../services/supabaseService';
import {
  isSeekerProfileComplete,
  isEmployerProfileComplete,
  clearProfileCompletedInStorage,
  markProfileCompletedInStorage,
} from '../utils/routeGuards';
import { useToast } from './ToastContext';

export interface AuthContextType {
  currentUser: User | null;
  user: User | null;
  currentRole: UserRole | null;
  isHeadAdmin: boolean;
  isAuthenticated: boolean;
  hasAdminAccount: boolean;
  users: User[];
  isSupabaseConnected: boolean;
  isSyncing: boolean;
  isPasswordRecovery: boolean;
  passwordRecoveryEmail: string;
  clearPasswordRecovery: () => void;
  pendingGoogleUser: { id: string; email: string; name: string; rawUser: any } | null;
  completeGoogleRoleSelection: (
    selectedRole: 'job_seeker' | 'employer'
  ) => Promise<{
    success: boolean;
    user?: User;
    seekerProfile?: JobSeekerProfile;
    employerProfile?: EmployerProfile;
    error?: string;
  }>;
  cancelGoogleRoleSelection: () => Promise<void>;
  setCurrentUser: React.Dispatch<React.SetStateAction<User | null>>;
  setUsers: React.Dispatch<React.SetStateAction<User[]>>;
  switchUserRole: (userId: string | null) => void;
  loginAs: (
    email: string,
    password?: string
  ) => Promise<{
    success: boolean;
    user?: User;
    isProfileCompleted?: boolean;
    seekerProfile?: JobSeekerProfile | null;
    employerProfile?: EmployerProfile | null;
    error?: string;
  }>;
  continueWithGoogle: (
    intendedRole?: UserRole,
    source?: 'login' | 'signup'
  ) => Promise<{
    success: boolean;
    isNewUser?: boolean;
    needsRoleSelection?: boolean;
    user?: User;
    seekerProfile?: JobSeekerProfile;
    employerProfile?: EmployerProfile;
    isProfileCompleted?: boolean;
    error?: string;
  }>;
  logout: () => void;
  registerUser: (
    userData: Omit<User, 'id' | 'createdAt'>,
    extraProfile: any
  ) => {
    success: boolean;
    user?: User;
    seekerProfile?: JobSeekerProfile;
    employerProfile?: EmployerProfile;
    needsEmailConfirmation?: boolean;
    error?: string;
  };
  sendOtp: (identifier: string, channel?: 'email' | 'mobile' | string) => { success: boolean; code?: string; error?: string };
  verifyOtp: (identifier: string, code: string) => { success: boolean; error?: string };
  requestPasswordReset: (email: string) => Promise<{ success: boolean; code?: string; error?: string }>;
  recoverPassword: (identifier: string, code: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);

const OAUTH_SIGNUP_ROLE_SESSION_KEY = 'ehanap_oauth_signup_role';

function getOAuthSignupRoleFromSession(): 'job_seeker' | 'employer' | null {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    const raw = (window.sessionStorage.getItem(OAUTH_SIGNUP_ROLE_SESSION_KEY) || '').trim().toLowerCase();
    if (raw === 'employer') return 'employer';
    if (raw === 'seeker' || raw === 'job_seeker') return 'job_seeker';
    return null;
  } catch {
    return null;
  }
}

function setOAuthSignupRoleInSession(role: 'seeker' | 'employer' | null): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (role) {
      window.sessionStorage.setItem(OAUTH_SIGNUP_ROLE_SESSION_KEY, role);
    } else {
      window.sessionStorage.removeItem(OAUTH_SIGNUP_ROLE_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

const OAUTH_LOGIN_PENDING_SESSION_KEY = 'ehanap_oauth_login_pending';

function setPendingOAuthLoginToast(pending: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return;
    if (pending) {
      window.sessionStorage.setItem(OAUTH_LOGIN_PENDING_SESSION_KEY, '1');
    } else {
      window.sessionStorage.removeItem(OAUTH_LOGIN_PENDING_SESSION_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

export function consumePendingOAuthLoginToast(): boolean {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return false;
    const raw = window.sessionStorage.getItem(OAUTH_LOGIN_PENDING_SESSION_KEY);
    if (raw === null) return false;
    window.sessionStorage.removeItem(OAUTH_LOGIN_PENDING_SESSION_KEY);
    return raw === '1';
  } catch {
    return false;
  }
}

function extractOAuthErrorFromUrl(): string | null {
  try {
    if (typeof window === 'undefined') return null;
    const url = new URL(window.location.href);
    const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
    const rawDesc =
      url.searchParams.get('error_description') ||
      hashParams.get('error_description') ||
      url.searchParams.get('error') ||
      hashParams.get('error');
    if (!rawDesc) return null;
    return decodeURIComponent(rawDesc.replace(/\+/g, ' '));
  } catch {
    return null;
  }
}

function cleanOAuthCallbackUrl(): void {
  try {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const hasAuthHash = /access_token=|refresh_token=|provider_token=|error_description=|error=/i.test(url.hash);
    const hasAuthQuery =
      url.searchParams.has('code') ||
      url.searchParams.has('state') ||
      url.searchParams.has('error') ||
      url.searchParams.has('error_code') ||
      url.searchParams.has('error_description');
    if (hasAuthHash || hasAuthQuery) {
      url.searchParams.delete('code');
      url.searchParams.delete('state');
      url.searchParams.delete('error');
      url.searchParams.delete('error_code');
      url.searchParams.delete('error_description');
      const cleanPath = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '');
      window.history.replaceState({}, '', cleanPath || '/');
    }
  } catch {
    // ignore URL errors
  }
}

function buildOAuthUserAndProfile(
  oauthUser: any,
  intendedRole: 'job_seeker' | 'employer'
): {
  newUser: User;
  employerProfile?: EmployerProfile;
  seekerProfile?: JobSeekerProfile;
  profileTable: typeof SUPABASE_TABLES.EMPLOYERS | typeof SUPABASE_TABLES.JOB_SEEKERS;
} {
  const email = (oauthUser.email || '').toLowerCase().trim();
  const metadata = oauthUser.user_metadata || {};
  const rawName = (metadata.full_name || metadata.name || oauthUser.displayName || email.split('@')[0] || '').trim();
  const formattedName = rawName.toUpperCase();
  const rawId = oauthUser.id ? String(oauthUser.id) : '';
  const newUserId = rawId && !rawId.startsWith('offline-') ? rawId : `user-${Date.now()}`;
  // Public Role Guard: never allow a new Google sign-in to self-assign admin
  const resolvedRole: 'employer' | 'job_seeker' = intendedRole === 'employer' ? 'employer' : 'job_seeker';

  clearProfileCompletedInStorage([newUserId, email], resolvedRole);

  const newUser: User = {
    id: newUserId,
    email,
    name: formattedName,
    role: resolvedRole,
    isAccountVerified: true,
    isProfileCompleted: false,
    createdAt: new Date().toISOString(),
    avatar: '',
  };

  if (resolvedRole === 'employer') {
    const employerProfile: EmployerProfile = {
      id: `emp-${newUserId}`,
      userId: newUserId,
      companyName: formattedName,
      representativeName: '',
      contactNumber: '',
      email,
      address: '',
      municipality: '',
      industry: '',
      companyDescription: '',
      status: 'pending',
      documents: [],
      requirementsSubmitted: false,
      isProfileCompleted: false,
      logoUrl: '',
      createdAt: new Date().toISOString(),
    };

    const existingEmployers = storageAdapter.getStoredEmployers([]);
    if (!existingEmployers.some((e) => e.userId === newUserId || e.email?.toLowerCase() === email)) {
      storageAdapter.setStoredEmployers([...existingEmployers, employerProfile]);
    }

    return { newUser, employerProfile, profileTable: SUPABASE_TABLES.EMPLOYERS };
  }

  const nameParts = formattedName.split(/\s+/).filter(Boolean);
  const firstName = nameParts[0] || '';
  const lastName = nameParts.slice(1).join(' ') || '';

  const seekerProfile: JobSeekerProfile = {
    id: `seeker-${newUserId}`,
    userId: newUserId,
    firstName,
    lastName,
    dateOfBirth: '',
    email,
    contactNumber: '',
    address: '',
    municipality: '',
    profilePicture: '',
    professionalSummary: '',
    educationalAttainment: '',
    primaryDegree: '',
    technicalSkills: [],
    softSkills: [],
    education: [],
    workExperience: [],
    certifications: [],
    resumes: [],
    isProfileCompleted: false,
    employmentStatus: 'unemployed',
    updatedAt: new Date().toISOString(),
  };

  const existingSeekers = storageAdapter.getStoredJobSeekers([]);
  if (!existingSeekers.some((s) => s.userId === newUserId || s.email?.toLowerCase() === email)) {
    storageAdapter.setStoredJobSeekers([...existingSeekers, seekerProfile]);
  }

  return { newUser, seekerProfile, profileTable: SUPABASE_TABLES.JOB_SEEKERS };
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  let toastContext: ReturnType<typeof useToast> | null = null;
  try {
    toastContext = useToast();
  } catch {
    // Graceful fallback if mounted standalone outside ToastProvider
  }

  const [users, setUsers] = useState<User[]>(() => {
    return storageAdapter.getStoredUsers(INITIAL_USERS);
  });

  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState<boolean>(false);
  const [passwordRecoveryEmail, setPasswordRecoveryEmail] = useState<string>('');
  const [pendingGoogleUser, setPendingGoogleUser] = useState<{
    id: string;
    email: string;
    name: string;
    rawUser: any;
  } | null>(null);
  const usersRef = useRef<User[]>(users);
  usersRef.current = users;

  const clearPasswordRecovery = useCallback(() => {
    setIsPasswordRecovery(false);
    setPasswordRecoveryEmail('');
  }, []);

  const clearPrivateCachesFromStorage = useCallback(() => {
    storageAdapter.removeItem(STORAGE_KEYS.JOB_SEEKERS);
    storageAdapter.removeItem(STORAGE_KEYS.APPLICATIONS);
    storageAdapter.removeItem(STORAGE_KEYS.INTERVIEWS);
    // Clear cached users in cloud mode; offline mode uses localStorage as its sole user store.
    if (isSupabaseConfigured()) {
      storageAdapter.removeItem(STORAGE_KEYS.USERS);
      setUsers([]);
    }
  }, []);

  const provisionOAuthAccount = useCallback(
    async (
      oauthUser: any,
      selectedRole: 'job_seeker' | 'employer'
    ): Promise<{ user: User; employerProfile?: EmployerProfile; seekerProfile?: JobSeekerProfile }> => {
      const safeRole: 'job_seeker' | 'employer' = selectedRole === 'employer' ? 'employer' : 'job_seeker';
      const sessionEmail = (oauthUser.email || '').toLowerCase().trim();
      const { newUser, employerProfile, seekerProfile, profileTable } = buildOAuthUserAndProfile(
        oauthUser,
        safeRole
      );

      // Insert users row before profile row so RLS current_app_user_id() resolves cleanly
      if (isSupabaseConfigured()) {
        await saveRecord(SUPABASE_TABLES.USERS, newUser);
        const profileRecord = employerProfile || seekerProfile;
        if (profileRecord) {
          await saveRecord(profileTable, profileRecord);
        }
      }

      setUsers((prev) => {
        if (prev.some((u) => u.email.toLowerCase() === sessionEmail)) return prev;
        return [...prev, newUser];
      });
      setPendingGoogleUser(null);
      setCurrentUser(newUser);

      return { user: newUser, employerProfile, seekerProfile };
    },
    []
  );

  const completeGoogleRoleSelection = useCallback(
    async (
      selectedRole: 'job_seeker' | 'employer'
    ): Promise<{
      success: boolean;
      user?: User;
      seekerProfile?: JobSeekerProfile;
      employerProfile?: EmployerProfile;
      error?: string;
    }> => {
      if (!pendingGoogleUser?.rawUser) {
        return { success: false, error: 'No pending Google sign-in session found.' };
      }
      const pendingAppRole = String(pendingGoogleUser.rawUser.app_metadata?.role || '')
        .trim()
        .toLowerCase();
      if (
        pendingAppRole === 'peso_head' ||
        pendingAppRole === 'peso_staff' ||
        pendingAppRole === 'admin'
      ) {
        setPendingGoogleUser(null);
        return {
          success: false,
          error: 'PESO personnel accounts cannot be reassigned to a public role.',
        };
      }
      try {
        setPendingOAuthLoginToast(false);
        const { user: createdUser, employerProfile, seekerProfile } = await provisionOAuthAccount(
          pendingGoogleUser.rawUser,
          selectedRole
        );
        setOAuthSignupRoleInSession(null);
        return { success: true, user: createdUser, employerProfile, seekerProfile };
      } catch (err: any) {
        return {
          success: false,
          error: err?.message || 'Unable to finish setting up your Google account.',
        };
      }
    },
    [pendingGoogleUser, provisionOAuthAccount]
  );

  const cancelGoogleRoleSelection = useCallback(async () => {
    setPendingOAuthLoginToast(false);
    setPendingGoogleUser(null);
    setOAuthSignupRoleInSession(null);
    if (isSupabaseConfigured()) {
      await signOutWithSupabase().catch(() => {});
    }
  }, []);

  // Sync users state to storageAdapter
  useEffect(() => {
    storageAdapter.setStoredUsers(users);
  }, [users]);

  // Realtime Supabase auth state listener, OAuth callback hydration & users table subscription
  useEffect(() => {
    if (!isSupabaseConfigured()) return;

    let isMounted = true;
    const unsubs: Array<() => void> = [];
    let inFlightSessionEmail: string | null = null;

    // Surface any OAuth redirect error parameters cleanly to the user
    const oauthUrlError = extractOAuthErrorFromUrl();
    if (oauthUrlError) {
      setPendingOAuthLoginToast(false);
      cleanOAuthCallbackUrl();
      toastContext?.showToast?.({
        title: 'Google Sign-In Failed',
        message: oauthUrlError,
        type: 'alert',
      });
    }

    async function handleSupabaseSession(event: string, session: any | null) {
      if (!isMounted) return;
      if (event === 'PASSWORD_RECOVERY') {
        setIsPasswordRecovery(true);
        setPasswordRecoveryEmail(session?.user?.email?.toLowerCase().trim() || '');
        return;
      }
      if (event === 'SIGNED_OUT' || !session?.user?.email) {
        if (event === 'SIGNED_OUT') {
          inFlightSessionEmail = null;
          clearPrivateCachesFromStorage();
          setCurrentUser(null);
          setPendingGoogleUser(null);
          setIsPasswordRecovery(false);
          setPasswordRecoveryEmail('');
        }
        return;
      }

      const sessionEmail = session.user.email.toLowerCase().trim();
      if (inFlightSessionEmail === sessionEmail) return;
      inFlightSessionEmail = sessionEmail;

      try {
        const storedUsers = storageAdapter.getStoredUsers([]);
        let match =
          usersRef.current.find((u) => u.email.toLowerCase() === sessionEmail) ||
          storedUsers.find((u) => u.email?.toLowerCase() === sessionEmail) ||
          null;

        if (!match) {
          match = await fetchUserByEmail(sessionEmail);
        }

        const signupRole = getOAuthSignupRoleFromSession();

        if (!isMounted) return;
        cleanOAuthCallbackUrl();

        if (match) {
          setOAuthSignupRoleInSession(null);
          setPendingGoogleUser(null);
          const completed = Boolean(
            match.role === 'admin' ||
              match.isProfileCompleted ||
              (match.role === 'employer'
                ? storageAdapter.isEmployerCompletedInStorage(match.id) ||
                  storageAdapter.isEmployerCompletedInStorage(sessionEmail)
                : storageAdapter.isProfileCompletedInStorage(match.id) ||
                  storageAdapter.isProfileCompletedInStorage(sessionEmail))
          );
          const hydratedUser: User = { ...match, isProfileCompleted: completed };
          setUsers((prev) => {
            const map = new Map<string, User>();
            prev.forEach((u) => map.set(u.id, u));
            map.set(hydratedUser.id, hydratedUser);
            return Array.from(map.values());
          });
          setCurrentUser(hydratedUser);
          return;
        }

        // Brand-new OAuth user after Google redirect
        if (signupRole) {
          // User selected Job Seeker or Employer on Sign Up before redirecting to Google
          setOAuthSignupRoleInSession(null);
          await provisionOAuthAccount(session.user, signupRole);
          return;
        }

        // Guard: Never trigger public Google role-picker for PESO personnel or on /peso-portal*
        const appMetaRole = String(session.user.app_metadata?.role || '').trim().toLowerCase();
        const isPesoPersonnel =
          appMetaRole === 'peso_head' || appMetaRole === 'peso_staff' || appMetaRole === 'admin';
        const isOnPesoPortal =
          typeof window !== 'undefined' && window.location.pathname.startsWith('/peso-portal');

        if (isPesoPersonnel) {
          const meta = session.user.user_metadata || {};
          const displayName = (
            meta.full_name ||
            meta.name ||
            sessionEmail.split('@')[0] ||
            'PESO Personnel'
          )
            .trim()
            .toUpperCase();
          setPendingGoogleUser(null);
          setCurrentUser({
            id: String(session.user.id),
            email: sessionEmail,
            name: displayName,
            role: 'admin',
            isAccountVerified: true,
            isProfileCompleted: true,
            createdAt: session.user.created_at || new Date().toISOString(),
          });
          return;
        }

        if (isOnPesoPortal) {
          setPendingGoogleUser(null);
          return;
        }

        // Brand-new Google user clicked "Continue with Google" from Login without an existing profile:
        // prompt them with a clean one-step Job Seeker vs Employer role selection modal.
        const meta = session.user.user_metadata || {};
        const displayName = (
          meta.full_name ||
          meta.name ||
          sessionEmail.split('@')[0] ||
          ''
        )
          .trim()
          .toUpperCase();
        setPendingGoogleUser({
          id: String(session.user.id || `user-${Date.now()}`),
          email: sessionEmail,
          name: displayName,
          rawUser: session.user,
        });
      } finally {
        if (inFlightSessionEmail === sessionEmail) {
          inFlightSessionEmail = null;
        }
      }
    }

    // Attach auth listener immediately before any network calls; defer async DB queries off the
    // onAuthStateChange callback via setTimeout(..., 0) to avoid Supabase v2 navigator.locks deadlocks.
    const authSub = onSupabaseAuthStateChange((event, session) => {
      window.setTimeout(() => {
        handleSupabaseSession(event, session).catch((err) => {
          console.warn('[AuthContext] Auth state handler notice:', err);
        });
      }, 0);
    });
    unsubs.push(authSub.unsubscribe);

    async function initSupabaseAuth() {
      try {
        // Hydrate any active OAuth callback session immediately on mount
        const activeSession = await getSupabaseSession();
        if (activeSession?.user && isMounted) {
          await handleSupabaseSession('INITIAL_SESSION', activeSession);
        }

        const conn = await testSupabaseConnection();
        if (conn.connected && isMounted) {
          setIsSupabaseConnected(true);

          const usersUnsub = subscribeToSupabaseTable<User>(SUPABASE_TABLES.USERS, (data) => {
            if (data && data.length > 0) {
              const filteredData = storageAdapter.filterOutLegacyDemoRecords(data);
              setUsers((prev) => {
                const map = new Map<string, User>();
                prev.forEach((u) => map.set(u.id, u));
                filteredData.forEach((u) => {
                  const existing = map.get(u.id);
                  const isCompleted =
                    u.role === 'admin' ||
                    u.isProfileCompleted ||
                    existing?.isProfileCompleted ||
                    storageAdapter.isProfileCompletedInStorage(u.id) ||
                    (u.email ? storageAdapter.isProfileCompletedInStorage(u.email) : false);
                  map.set(u.id, { ...existing, ...u, isProfileCompleted: Boolean(isCompleted) });
                });
                return Array.from(map.values());
              });

              setCurrentUser((prev) => {
                if (!prev) return null;
                const match = filteredData.find((u) => u.id === prev.id);
                if (!match) return prev;
                const completed =
                  prev.role === 'admin' ||
                  prev.isProfileCompleted ||
                  match.isProfileCompleted ||
                  storageAdapter.isProfileCompletedInStorage(prev.id) ||
                  (prev.email ? storageAdapter.isProfileCompletedInStorage(prev.email) : false);
                return { ...prev, ...match, isProfileCompleted: Boolean(completed) };
              });
            }
          });
          unsubs.push(usersUnsub);
        }
      } catch (err) {
        console.warn('[AuthContext] Supabase init warning:', err);
      }
    }

    initSupabaseAuth();

    return () => {
      isMounted = false;
      unsubs.forEach((unsub) => unsub());
    };
  }, [provisionOAuthAccount, clearPrivateCachesFromStorage]);

  const switchUserRole = useCallback(
    (userId: string | null) => {
      if (!userId) {
        setCurrentUser(null);
        return;
      }
      const targetUser = users.find((u) => u.id === userId);
      setCurrentUser(targetUser || null);
    },
    [users]
  );

  const loginAs = useCallback(
    async (email: string, password?: string) => {
      const cleanEmail = email.toLowerCase().trim();
      const supabaseConfigured = isSupabaseConfigured();

      if (!password) {
        return { success: false, error: 'Please enter your password.' };
      }

      let found: (User & { password?: string }) | undefined = users.find(
        (u) => u.email.toLowerCase() === cleanEmail
      );

      if (!found) {
        const savedUsers = storageAdapter.getStoredUsers([]);
        const locUser = savedUsers.find((u: any) => u.email && u.email.toLowerCase() === cleanEmail);
        if (locUser) {
          found = locUser;
          setUsers((prev) => {
            const map = new Map<string, User>();
            prev.forEach((u) => map.set(u.id, u));
            map.set(locUser.id, locUser);
            return Array.from(map.values());
          });
        }
      }

      if (supabaseConfigured) {
        const authRes = await signInWithSupabase(cleanEmail, password);
        if (!authRes.success) {
          const rawErr = authRes.error || 'Incorrect email or password. Please try again.';
          const friendlyErr = /email not confirmed/i.test(rawErr)
            ? 'Your email address has not been confirmed yet in Supabase. Check your inbox for the confirmation link, or disable "Confirm email" in Supabase Authentication → Providers → Email.'
            : rawErr;
          return { success: false, error: friendlyErr };
        }

        // Cross-portal guard: reject PESO personnel signing in on the public /login screen
        const appMetaRole = String(authRes.user?.app_metadata?.role || '').trim().toLowerCase();
        const isOnPesoPortal =
          typeof window !== 'undefined' && window.location.pathname.startsWith('/peso-portal');
        if (
          !isOnPesoPortal &&
          (appMetaRole === 'peso_head' || appMetaRole === 'peso_staff' || appMetaRole === 'admin')
        ) {
          await signOutWithSupabase();
          return {
            success: false,
            error: 'Authorized PESO personnel must sign in through the dedicated personnel portal.',
          };
        }

        if (!found) {
          const dbUser = await fetchUserByEmail(cleanEmail);
          if (dbUser) {
            found = dbUser;
          } else if (authRes.success && authRes.user) {
            const meta = authRes.user.user_metadata || {};
            const appMeta = authRes.user.app_metadata || {};
            const rawRole = String(appMeta.role || meta.role || '').trim().toLowerCase();
            const resolvedRole: UserRole =
              rawRole === 'admin' ||
              rawRole === 'peso_admin' ||
              rawRole === 'lgu_admin' ||
              rawRole === 'peso_head' ||
              rawRole === 'peso_staff'
                ? 'admin'
                : rawRole === 'employer'
                ? 'employer'
                : 'job_seeker';
            found = {
              id: authRes.user.id || `user-${Date.now()}`,
              email: cleanEmail,
              name: meta.full_name || meta.name || cleanEmail.split('@')[0],
              role: resolvedRole,
              avatar: meta.avatar_url,
              isAccountVerified: true,
              isProfileCompleted: resolvedRole === 'admin' ? true : undefined,
              createdAt: authRes.user.created_at || new Date().toISOString(),
            };
          }
          if (found) {
            const hydrated = found;
            setUsers((prev) => {
              const map = new Map<string, User>();
              prev.forEach((u) => map.set(u.id, u));
              map.set(hydrated.id, hydrated);
              return Array.from(map.values());
            });
          }
        }

        if (!found) {
          return {
            success: false,
            error: 'No account found with this email address. Please register for an account.',
          };
        }
      } else {

        if (!found) {
          return {
            success: false,
            error: 'No account found with this email address. Please register for an account.',
          };
        }

        if (!found.password || found.password !== password) {
          return { success: false, error: 'Incorrect password. Please try again.' };
        }
      }

      const storedSeekers = storageAdapter.getStoredJobSeekers(INITIAL_JOB_SEEKERS);
      const matchingSeeker = storedSeekers.find(
        (s) =>
          s.userId === found!.id ||
          s.id === found!.id ||
          (s.email && s.email.toLowerCase() === cleanEmail)
      );

      const isSeekerProfileCompleted = isSeekerProfileComplete(found, matchingSeeker);

      const storedEmployers = storageAdapter.getStoredEmployers(INITIAL_EMPLOYERS);
      const matchingEmployer = storedEmployers.find(
        (e) =>
          e.userId === found!.id ||
          e.id === found!.id ||
          (e.email && e.email.toLowerCase() === cleanEmail)
      );

      const isEmployerProfileCompleted = isEmployerProfileComplete(found, matchingEmployer);

      const authenticatedUser: User = {
        ...found,
        isProfileCompleted:
          found.role === 'job_seeker'
            ? isSeekerProfileCompleted
            : found.role === 'employer'
            ? isEmployerProfileCompleted
            : found.role === 'admin'
            ? true
            : found.isProfileCompleted,
      };

      if (authenticatedUser.role === 'job_seeker' && isSeekerProfileCompleted) {
        markProfileCompletedInStorage([authenticatedUser.id, cleanEmail], 'job_seeker');
      } else if (authenticatedUser.role === 'employer' && isEmployerProfileCompleted) {
        markProfileCompletedInStorage([authenticatedUser.id, cleanEmail], 'employer');
      }

      setCurrentUser(authenticatedUser);

      return {
        success: true,
        user: authenticatedUser,
        isProfileCompleted:
          authenticatedUser.role === 'job_seeker'
            ? isSeekerProfileCompleted
            : authenticatedUser.role === 'employer'
            ? isEmployerProfileCompleted
            : true,
        seekerProfile: matchingSeeker,
        employerProfile: matchingEmployer,
      };
    },
    [users]
  );

  const continueWithGoogle = useCallback(
    async (intendedRole?: UserRole, source: 'login' | 'signup' = 'login') => {
      try {
        // Store role in sessionStorage strictly when initiated from Sign Up (never allow admin)
        if (source === 'signup') {
          const safeSessionRole = intendedRole === 'employer' ? 'employer' : 'seeker';
          setOAuthSignupRoleInSession(safeSessionRole);
        } else {
          setOAuthSignupRoleInSession(null);
        }

        const redirectTo =
          typeof window !== 'undefined' ? window.location.origin : undefined;
        const res = await signInWithSupabaseOAuth('google', { redirectTo });
        if (!res.success) {
          setPendingOAuthLoginToast(false);
          setOAuthSignupRoleInSession(null);
          return { success: false, error: res.error || 'Failed to authenticate with Google.' };
        }

        if (res.data?.url && typeof window !== 'undefined') {
          setPendingOAuthLoginToast(true);
          window.location.href = res.data.url;
          return { success: true };
        }

        // Offline / non-Supabase fallback path
        const googleUser = res.data?.user;
        if (!googleUser || !googleUser.email) {
          return { success: false, error: 'Could not retrieve Google account information.' };
        }

        const email = googleUser.email.toLowerCase().trim();
        const existingUser = users.find((u) => u.email.toLowerCase() === email);

        if (existingUser) {
          setCurrentUser(existingUser);
          const storedSeekers = storageAdapter.getStoredJobSeekers(INITIAL_JOB_SEEKERS);
          const matchingSeeker = storedSeekers.find(
            (s) => s.userId === existingUser.id || (s.email && s.email.toLowerCase() === email)
          );
          const storedEmployers = storageAdapter.getStoredEmployers(INITIAL_EMPLOYERS);
          const matchingEmployer = storedEmployers.find(
            (e) => e.userId === existingUser.id || (e.email && e.email.toLowerCase() === email)
          );

          const isCompleted =
            existingUser.role === 'job_seeker'
              ? isSeekerProfileComplete(existingUser, matchingSeeker)
              : existingUser.role === 'employer'
              ? isEmployerProfileComplete(existingUser, matchingEmployer)
              : true;

          return {
            success: true,
            isNewUser: false,
            user: existingUser,
            seekerProfile: matchingSeeker,
            employerProfile: matchingEmployer,
            isProfileCompleted: isCompleted,
          };
        }

        if (source === 'login') {
          setPendingGoogleUser({
            id: String(googleUser.id || `user-${Date.now()}`),
            email,
            name: (googleUser.user_metadata?.full_name || email.split('@')[0] || '').toUpperCase(),
            rawUser: googleUser,
          });
          return { success: true, isNewUser: true, needsRoleSelection: true };
        }

        const safeRole: 'job_seeker' | 'employer' = intendedRole === 'employer' ? 'employer' : 'job_seeker';
        const { user: createdUser, employerProfile, seekerProfile } = await provisionOAuthAccount(
          googleUser,
          safeRole
        );
        return {
          success: true,
          isNewUser: true,
          isProfileCompleted: false,
          user: createdUser,
          employerProfile,
          seekerProfile,
        };
      } catch (err: any) {
        setPendingOAuthLoginToast(false);
        setOAuthSignupRoleInSession(null);
        console.warn('Google sign-in notice:', err?.message || err);
        return { success: false, error: err?.message || 'Failed to authenticate with Google.' };
      }
    },
    [users, provisionOAuthAccount]
  );

  const logout = useCallback(() => {
    setPendingOAuthLoginToast(false);
    if (isSupabaseConfigured()) {
      signOutWithSupabase().catch(() => {});
    }
    clearPrivateCachesFromStorage();
    setPendingGoogleUser(null);
    setIsPasswordRecovery(false);
    setPasswordRecoveryEmail('');
    setCurrentUser(null);
  }, [clearPrivateCachesFromStorage]);

  const otpStore = useRef<Map<string, { code: string; expiresAt: number }>>(new Map());

  const sendOtp = useCallback(
    (identifier: string, _channel?: 'email' | 'mobile' | string) => {
      const cleanId = (identifier || '').trim().toLowerCase();
      if (!cleanId) {
        return { success: false, error: 'Please enter a valid email or mobile number.' };
      }
      const code = Math.floor(100000 + Math.random() * 900000).toString();
      const expiresAt = Date.now() + 10 * 60 * 1000;
      otpStore.current.set(cleanId, { code, expiresAt });

      try {
        sessionStorage.setItem(`otp_${cleanId}`, JSON.stringify({ code, expiresAt }));
      } catch {
        // quiet fallback
      }

      if (toastContext) {
        toastContext.showToast({
          title: '🔐 Verification Code Dispatched',
          message: `Your 6-digit verification code is: ${code} (Valid for 10 minutes).`,
        });
      }

      return { success: true, code };
    },
    [toastContext]
  );

  const verifyOtp = useCallback(
    (identifier: string, code: string) => {
      const cleanId = identifier.trim().toLowerCase();
      let stored = otpStore.current.get(cleanId);

      if (!stored) {
        try {
          const raw = sessionStorage.getItem(`otp_${cleanId}`);
          if (raw) stored = JSON.parse(raw);
        } catch {
          // quiet fallback
        }
      }

      if (stored && stored.code === code.trim() && Date.now() <= stored.expiresAt) {
        otpStore.current.delete(cleanId);
        try {
          sessionStorage.removeItem(`otp_${cleanId}`);
        } catch {}

        const targetUser = users.find(
          (u) => u.email.toLowerCase() === cleanId || (u.phone && u.phone.includes(cleanId))
        );
        if (targetUser) {
          const updatedUser = { ...targetUser, isAccountVerified: true };
          setUsers((prev) => prev.map((u) => (u.id === targetUser.id ? updatedUser : u)));
          if (isSupabaseConfigured()) {
            const { password: _pw, ...userForDb } = updatedUser as User & { password?: string };
            saveRecord(SUPABASE_TABLES.USERS, userForDb).catch(() => {});
          }
        }

        return { success: true };
      }

      if (stored && Date.now() > stored.expiresAt) {
        return { success: false, error: 'Verification code has expired. Please request a new code.' };
      }

      return {
        success: false,
        error: 'Invalid verification code. Please check the code sent to your email/mobile.',
      };
    },
    [users]
  );

  const requestPasswordReset = useCallback(
    async (email: string): Promise<{ success: boolean; code?: string; error?: string }> => {
      const cleanEmail = (email || '').trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes('@')) {
        return { success: false, error: 'Please enter a valid registered email.' };
      }

      if (isSupabaseConfigured()) {
        return await resetPasswordWithSupabase(cleanEmail);
      }

      return sendOtp(cleanEmail, 'email');
    },
    [sendOtp]
  );

  const recoverPassword = useCallback(
    async (identifier: string, code: string, newPassword: string): Promise<{ success: boolean; error?: string }> => {
      if (!newPassword || newPassword.length < 6) {
        return { success: false, error: 'Password must be at least 6 characters.' };
      }

      const cleanId = identifier.trim().toLowerCase();

      if (isSupabaseConfigured()) {
        const res = await updatePasswordWithSupabase(newPassword, {
          email: cleanId || passwordRecoveryEmail || undefined,
          token: code.trim() || undefined,
        });
        if (!res.success) {
          return res;
        }

        setIsPasswordRecovery(false);
        setPasswordRecoveryEmail('');
        await signOutWithSupabase().catch(() => {});
        setCurrentUser(null);
        return { success: true };
      }

      const user = users.find(
        (u) => u.email.toLowerCase() === cleanId || (u.phone && u.phone.includes(cleanId))
      );
      if (!user) {
        return { success: false, error: 'No account found with this email or mobile number.' };
      }

      const verification = verifyOtp(identifier, code);
      if (!verification.success) {
        return verification;
      }

      const updatedUser = {
        ...user,
        password: newPassword,
        isAccountVerified: true,
      } as User & { password?: string };

      setUsers((prev) => prev.map((u) => (u.id === user.id ? updatedUser : u)));
      return { success: true };
    },
    [users, verifyOtp, passwordRecoveryEmail]
  );

  const hasAdminAccount = useMemo(() => {
    return users.some((u) => u.role === 'admin');
  }, [users]);

  const registerUser = useCallback(
    async (userData: Omit<User, 'id' | 'createdAt'>, extraProfile: any) => {
      const existingAdmin = users.find((u) => u.role === 'admin');
      if (userData.role === 'admin' && existingAdmin) {
        return {
          success: false,
          error:
            `An official LGU/PESO Administrator account (${existingAdmin.email}) has already been set up. Please sign in with your administrator credentials.`,
        };
      }

      if (!isSupabaseConfigured()) {
        const existing = users.find((u) => u.email.toLowerCase() === userData.email.toLowerCase());
        if (existing) {
          return { success: false, error: 'An account with this email address already exists.' };
        }
      }

      const newUserId = `user-${Date.now()}`;
      const cleanRegEmail = userData.email.toLowerCase().trim();

      clearProfileCompletedInStorage([newUserId, cleanRegEmail], 'job_seeker');
      clearProfileCompletedInStorage([newUserId, cleanRegEmail], 'employer');

      const newUser: User = {
        ...userData,
        id: newUserId,
        email: cleanRegEmail,
        isAccountVerified: userData.role === 'admin' ? true : Boolean(userData.isAccountVerified),
        isProfileCompleted: userData.role === 'admin' ? true : false,
        createdAt: new Date().toISOString(),
        ...(!isSupabaseConfigured() && extraProfile?.password ? { password: extraProfile.password } : {}),
      };

      const { password: _pw, ...userForDb } = newUser as User & { password?: string };
      setUsers((prev) => [...prev, newUser]);

      let profileToSave: JobSeekerProfile | EmployerProfile | null = null;
      let profileTable: typeof SUPABASE_TABLES.JOB_SEEKERS | typeof SUPABASE_TABLES.EMPLOYERS | null = null;

      let createdSeeker: JobSeekerProfile | undefined;
      let createdEmployer: EmployerProfile | undefined;

      if (userData.role === 'job_seeker') {
        const newSeeker: JobSeekerProfile = {
          id: `seeker-${Date.now()}`,
          userId: newUserId,
          firstName: extraProfile.firstName || '',
          lastName: extraProfile.lastName || '',
          dateOfBirth: extraProfile.dateOfBirth || '',
          email: cleanRegEmail,
          contactNumber: extraProfile.contactNumber || '',
          address: extraProfile.address || '',
          municipality: extraProfile.municipality || '',
          profilePicture: extraProfile.profilePicture || '',
          professionalSummary: extraProfile.professionalSummary || '',
          educationalAttainment: extraProfile.educationalAttainment || '',
          primaryDegree: extraProfile.primaryDegree || '',
          technicalSkills: extraProfile.technicalSkills || [],
          softSkills: extraProfile.softSkills || [],
          education: extraProfile.education || [],
          workExperience: extraProfile.workExperience || [],
          certifications: extraProfile.certifications || [],
          resumes: extraProfile.resumes || [],
          activeResumeId: extraProfile.activeResumeId || undefined,
          isProfileCompleted: false,
          updatedAt: new Date().toISOString(),
        };

        createdSeeker = newSeeker;
        const existingSeekers = storageAdapter.getStoredJobSeekers([]);
        storageAdapter.setStoredJobSeekers([...existingSeekers, newSeeker]);
        profileToSave = newSeeker;
        profileTable = SUPABASE_TABLES.JOB_SEEKERS;
      } else if (userData.role === 'employer') {
        const newEmp: EmployerProfile = {
          id: `emp-${Date.now()}`,
          userId: newUserId,
          companyName: extraProfile.companyName || userData.name || '',
          representativeName: extraProfile.representativeName || '',
          contactNumber: extraProfile.contactNumber || '',
          email: cleanRegEmail,
          address: extraProfile.address || '',
          municipality: extraProfile.municipality || '',
          industry: extraProfile.industry || '',
          companyDescription: extraProfile.companyDescription || '',
          logoUrl: extraProfile.logoUrl || '',
          status: 'incomplete',
          documents: [],
          isProfileCompleted: false,
          businessPermitNo: extraProfile.businessPermitNo || '',
          dtiSecRegistration: extraProfile.dtiSecRegistration || '',
          createdAt: new Date().toISOString(),
        };

        createdEmployer = newEmp;
        const existingEmployers = storageAdapter.getStoredEmployers([]);
        storageAdapter.setStoredEmployers([...existingEmployers, newEmp]);
        profileToSave = newEmp;
        profileTable = SUPABASE_TABLES.EMPLOYERS;
      }

      let needsEmailConfirmation = false;
      if (isSupabaseConfigured()) {
        const authRes = await signUpWithSupabase(cleanRegEmail, extraProfile?.password, {
          full_name: userData.name,
          name: userData.name,
          role: userData.role,
        });
        if (!authRes.success) {
          return {
            success: false,
            error: authRes.error || 'Account registration failed. Please try again.',
          };
        }
        needsEmailConfirmation = Boolean(authRes.needsEmailConfirmation);
        if (authRes.user?.id) {
          newUser.id = authRes.user.id;
          userForDb.id = authRes.user.id;
          if (profileToSave) {
            profileToSave.userId = authRes.user.id;
          }
        }
        // Only run client-side upsert when an authenticated session exists;
        // when Confirm Email is ON (session === null), the SECURITY DEFINER trigger on auth.users handles row creation atomically.
        if (!needsEmailConfirmation) {
          try {
            await saveRecord(SUPABASE_TABLES.USERS, userForDb);
            if (profileToSave && profileTable) {
              await saveRecord(profileTable, profileToSave);
            }
          } catch (err) {
            console.warn('[AuthContext] Supabase profile sync warning:', err);
          }
        }
      }

      if (!needsEmailConfirmation) {
        setCurrentUser(newUser);
      }

      return {
        success: true,
        user: newUser,
        needsEmailConfirmation,
        seekerProfile: createdSeeker,
        employerProfile: createdEmployer,
      };
    },
    [users]
  );

  const currentRole = useMemo(() => currentUser?.role || null, [currentUser]);
  const isAuthenticated = useMemo(() => Boolean(currentUser), [currentUser]);
  const isHeadAdmin = useMemo(() => {
    if (!currentUser || currentUser.role !== 'admin') return false;
    return (
      currentUser.pesoRole === 'peso_head_admin' ||
      Boolean((currentUser as any).isHeadAdmin) ||
      (currentUser.email || '').trim().toLowerCase() === 'peso.roxasormin@gmail.com'
    );
  }, [currentUser]);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        user: currentUser,
        currentRole,
        isHeadAdmin,
        isAuthenticated,
        hasAdminAccount,
        users,
        isSupabaseConnected,
        isSyncing,
        isPasswordRecovery,
        passwordRecoveryEmail,
        clearPasswordRecovery,
        pendingGoogleUser,
        completeGoogleRoleSelection,
        cancelGoogleRoleSelection,
        setCurrentUser,
        setUsers,
        switchUserRole,
        loginAs,
        continueWithGoogle,
        logout,
        registerUser,
        sendOtp,
        verifyOtp,
        requestPasswordReset,
        recoverPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
