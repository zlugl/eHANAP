import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import {
  EmployerProfile,
  EmployerStatus,
  JobSeekerProfile,
  AuditLog,
  SystemAnnouncement,
} from '../types';
import {
  INITIAL_EMPLOYERS,
  INITIAL_JOB_SEEKERS,
  INITIAL_AUDIT_LOGS,
  INITIAL_ANNOUNCEMENTS,
} from '../data/mockData';
import {
  SUPABASE_TABLES,
  COLLECTIONS,
  fetchAll,
  subscribeToSupabaseTable,
  ensureDemoAccountsExistInSupabase,
  testSupabaseConnection,
  syncAllLocalStorageToSupabase,
} from '../services/supabaseService';
import { isSupabaseConfigured } from '../lib/supabase';
import { storageAdapter } from '../lib/storageAdapter';
import {
  isSeekerProfileComplete,
  isEmployerProfileComplete,
  markProfileCompletedInStorage,
} from '../utils/routeGuards';
import { useAuth } from './AuthContext';
import { saveDocument, normalizeEmployerProfileToUpperCase } from './persistence';

export interface DirectoryContextType {
  employers: EmployerProfile[];
  setEmployers: React.Dispatch<React.SetStateAction<EmployerProfile[]>>;
  jobSeekers: JobSeekerProfile[];
  setJobSeekers: React.Dispatch<React.SetStateAction<JobSeekerProfile[]>>;
  auditLogs: AuditLog[];
  setAuditLogs: React.Dispatch<React.SetStateAction<AuditLog[]>>;
  announcements: SystemAnnouncement[];
  setAnnouncements: React.Dispatch<React.SetStateAction<SystemAnnouncement[]>>;
  isSupabaseConnected: boolean;
  isSyncing: boolean;
  currentEmployerProfile: EmployerProfile | null;
  currentSeekerProfile: JobSeekerProfile | null;
  logAudit: (action: string, entity: string, entityId: string | undefined, details: string) => void;
  updateEmployerProfile: (employerIdOrData: string | Partial<EmployerProfile>, profileData?: Partial<EmployerProfile>) => void;
  resetDirectoryState: () => void;
}

export const DirectoryContext = createContext<DirectoryContextType | undefined>(undefined);

export const DirectoryProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser, setCurrentUser, users, setUsers } = useAuth();

  const [employers, setEmployers] = useState<EmployerProfile[]>(() =>
    storageAdapter.getStoredEmployers(INITIAL_EMPLOYERS)
  );
  const employersRef = useRef<EmployerProfile[]>(employers);
  employersRef.current = employers;
  const usersRef = useRef(users);
  usersRef.current = users;
  const [jobSeekers, setJobSeekers] = useState<JobSeekerProfile[]>(() =>
    storageAdapter.getStoredJobSeekers(INITIAL_JOB_SEEKERS)
  );
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() =>
    storageAdapter.getStoredAuditLogs(INITIAL_AUDIT_LOGS)
  );
  const [announcements, setAnnouncements] = useState<SystemAnnouncement[]>(() =>
    storageAdapter.getStoredAnnouncements(INITIAL_ANNOUNCEMENTS)
  );
  const [isSupabaseConnected, setIsSupabaseConnected] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(true);

  useEffect(() => {
    storageAdapter.setStoredEmployers(employers);
  }, [employers]);

  useEffect(() => {
    storageAdapter.setStoredJobSeekers(jobSeekers);
  }, [jobSeekers]);

  useEffect(() => {
    storageAdapter.setStoredAuditLogs(auditLogs);
  }, [auditLogs]);

  useEffect(() => {
    storageAdapter.setStoredAnnouncements(announcements);
  }, [announcements]);

  const prevAuthUserIdRef = useRef<string | null>(currentUser?.id ?? null);
  useEffect(() => {
    if (prevAuthUserIdRef.current && !currentUser) {
      setJobSeekers([]);
    }
    prevAuthUserIdRef.current = currentUser?.id ?? null;
  }, [currentUser]);

  // Initialize Supabase connection and directory/system table subscriptions
  useEffect(() => {
    const unsubs: Array<() => void> = [];

    async function initDatabases() {
      setIsSyncing(true);

      if (isSupabaseConfigured()) {
        try {
          const conn = await testSupabaseConnection();
          if (conn.connected) {
            console.log(`[Supabase] Connected to Roxas PostgreSQL database (${conn.latencyMs}ms). Syncing localStorage and initializing real-time listeners...`);
            setIsSupabaseConnected(true);
            await ensureDemoAccountsExistInSupabase();

            // Push any existing localStorage records to Supabase first before subscribing
            const syncRes = await syncAllLocalStorageToSupabase();
            if (syncRes.totalSynced > 0) {
              console.log(`[Supabase] Auto-synced ${syncRes.totalSynced} localStorage record(s) to Supabase.`);
            } else if (syncRes.errors.length > 0) {
              console.warn('[Supabase] Startup localStorage sync notices:', syncRes.errors);
            }

            unsubs.push(
              subscribeToSupabaseTable<EmployerProfile>(SUPABASE_TABLES.EMPLOYERS, (data) => {
                if (data && data.length > 0) {
                  const filteredData = storageAdapter.filterOutLegacyDemoRecords(data);
                  if (filteredData.length > 0) {
                    setEmployers(prev => {
                      const map = new Map<string, EmployerProfile>();
                      prev.forEach(e => map.set(e.id, e));
                      filteredData.forEach(e => map.set(e.id, e));
                      return Array.from(map.values());
                    });
                  }
                }
              }),
              subscribeToSupabaseTable<JobSeekerProfile>(SUPABASE_TABLES.JOB_SEEKERS, (data) => {
                if (data && data.length > 0) {
                  const filteredData = storageAdapter.filterOutLegacyDemoRecords(data);
                  if (filteredData.length > 0) {
                    setJobSeekers(prev => {
                      const map = new Map<string, JobSeekerProfile>();
                      prev.forEach(s => map.set(s.id, s));
                      filteredData.forEach(s => {
                        const existing = map.get(s.id);
                        const isCompleted = Boolean(
                          s.isProfileCompleted ||
                          existing?.isProfileCompleted ||
                          storageAdapter.isProfileCompletedInStorage(s.id) ||
                          (s.userId && storageAdapter.isProfileCompletedInStorage(s.userId)) ||
                          (s.email && storageAdapter.isProfileCompletedInStorage(s.email))
                        );
                        map.set(s.id, { ...s, isProfileCompleted: isCompleted });
                      });
                      return Array.from(map.values());
                    });
                  }
                }
              }),
              subscribeToSupabaseTable<AuditLog>(SUPABASE_TABLES.AUDIT_LOGS, (data) => {
                if (data && data.length > 0) {
                  setAuditLogs(prev => {
                    const map = new Map<string, AuditLog>();
                    prev.forEach(a => map.set(a.id, a));
                    data.forEach(a => map.set(a.id, a));
                    return Array.from(map.values()).sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
                  });
                }
              }),
              subscribeToSupabaseTable<SystemAnnouncement>(SUPABASE_TABLES.ANNOUNCEMENTS, (data) => {
                if (data && data.length > 0) {
                  setAnnouncements(prev => {
                    const map = new Map<string, SystemAnnouncement>();
                    prev.forEach(a => map.set(a.id, a));
                    data.forEach(a => map.set(a.id, a));
                    return Array.from(map.values());
                  });
                }
              })
            );
          }
        } catch (sbErr) {
          console.warn('[Supabase] Initialization warning, continuing with local store:', sbErr);
        }
      } else {
        console.log('[Supabase] Running in local offline state mode with seed fixtures.');
      }

      setIsSyncing(false);
    }

    initDatabases();

    return () => {
      unsubs.forEach(unsub => unsub());
    };
  }, []);

  // Re-hydrate RLS-protected Supabase tables and sync localStorage after a user authenticates
  useEffect(() => {
    if (!isSupabaseConnected || !currentUser?.id) return;
    let cancelled = false;

    async function hydrateAfterLogin() {
      try {
        await syncAllLocalStorageToSupabase();
      } catch (err) {
        console.warn('[Supabase] Post-login localStorage sync notice:', err);
      }

      try {
        const [remoteUsers, remoteEmployers, remoteSeekers, remoteLogs, remoteAnnouncements] =
          await Promise.all([
            fetchAll<any>(SUPABASE_TABLES.USERS),
            fetchAll<EmployerProfile>(SUPABASE_TABLES.EMPLOYERS),
            fetchAll<JobSeekerProfile>(SUPABASE_TABLES.JOB_SEEKERS),
            fetchAll<AuditLog>(SUPABASE_TABLES.AUDIT_LOGS),
            fetchAll<SystemAnnouncement>(SUPABASE_TABLES.ANNOUNCEMENTS),
          ]);

        if (cancelled) return;

        if (remoteUsers.length > 0) {
          setUsers((prev) => {
            const map = new Map<string, any>();
            prev.forEach((u) => map.set(u.id, u));
            remoteUsers.forEach((u) => map.set(u.id, { ...map.get(u.id), ...u }));
            return Array.from(map.values());
          });
        }

        if (remoteEmployers.length > 0) {
          setEmployers((prev) => {
            const map = new Map<string, EmployerProfile>();
            prev.forEach((e) => map.set(e.id, e));
            remoteEmployers.forEach((e) => map.set(e.id, e));
            return Array.from(map.values());
          });
        }

        if (remoteSeekers.length > 0) {
          setJobSeekers((prev) => {
            const map = new Map<string, JobSeekerProfile>();
            prev.forEach((s) => map.set(s.id, s));
            remoteSeekers.forEach((s) => {
              const existing = map.get(s.id);
              const isCompleted = Boolean(
                s.isProfileCompleted ||
                  existing?.isProfileCompleted ||
                  storageAdapter.isProfileCompletedInStorage(s.id) ||
                  (s.userId && storageAdapter.isProfileCompletedInStorage(s.userId)) ||
                  (s.email && storageAdapter.isProfileCompletedInStorage(s.email))
              );
              map.set(s.id, { ...s, isProfileCompleted: isCompleted });
            });
            return Array.from(map.values());
          });
        }

        if (remoteLogs.length > 0) {
          setAuditLogs((prev) => {
            const map = new Map<string, AuditLog>();
            prev.forEach((a) => map.set(a.id, a));
            remoteLogs.forEach((a) => map.set(a.id, a));
            return Array.from(map.values()).sort(
              (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
          });
        }

        if (remoteAnnouncements.length > 0) {
          setAnnouncements((prev) => {
            const map = new Map<string, SystemAnnouncement>();
            prev.forEach((a) => map.set(a.id, a));
            remoteAnnouncements.forEach((a) => map.set(a.id, a));
            return Array.from(map.values());
          });
        }
      } catch (err) {
        console.warn('[Supabase] Post-login hydration notice:', err);
      }
    }

    hydrateAfterLogin();

    return () => {
      cancelled = true;
    };
  }, [isSupabaseConnected, currentUser?.id, setUsers]);

  // Derived current profiles for logged-in user
  const currentEmployerProfile = currentUser?.role === 'employer'
    ? (() => {
        const cleanEmail = (currentUser.email || '').toLowerCase();
        const matchFn = (e: EmployerProfile) =>
          e.userId === currentUser.id ||
          e.id === currentUser.id ||
          (Boolean(cleanEmail) && Boolean(e.email) && e.email.toLowerCase() === cleanEmail);

        const found = employers.find(matchFn) || storageAdapter.getStoredEmployers([]).find(matchFn);
        const isLocallyCompleted = isEmployerProfileComplete(currentUser, found);

        if (!found) {
          const fallback: EmployerProfile = {
            id: `emp-${currentUser.id}`,
            userId: currentUser.id,
            companyName: (currentUser.name || '').toUpperCase(),
            representativeName: '',
            contactNumber: currentUser.phone || '',
            email: currentUser.email || '',
            address: '',
            municipality: '',
            industry: '',
            companyDescription: '',
            status: 'incomplete',
            documents: [],
            isProfileCompleted: isLocallyCompleted,
            logoUrl: currentUser.avatar || '',
            createdAt: currentUser.createdAt || new Date().toISOString(),
          };
          return fallback;
        }

        if (isLocallyCompleted && !found.isProfileCompleted) {
          return { ...found, isProfileCompleted: true };
        }
        return found;
      })()
    : null;

  const currentSeekerProfile = currentUser?.role === 'job_seeker'
    ? (() => {
        const found = jobSeekers.find(s =>
          s.userId === currentUser.id ||
          s.id === currentUser.id ||
          (s.email && currentUser.email && s.email.toLowerCase() === currentUser.email.toLowerCase())
        );
        const isLocallyCompleted = isSeekerProfileComplete(currentUser, found);

        if (!found) {
          if (isLocallyCompleted) {
            const synthesized: JobSeekerProfile = {
              id: `seeker-${currentUser.id}`,
              userId: currentUser.id,
              firstName: currentUser.name.split(' ')[0] || '',
              lastName: currentUser.name.split(' ').slice(1).join(' ') || '',
              email: currentUser.email,
              contactNumber: currentUser.phone || '',
              dateOfBirth: '',
              address: '',
              municipality: '',
              professionalSummary: '',
              educationalAttainment: '',
              primaryDegree: '',
              technicalSkills: [],
              softSkills: [],
              education: [],
              workExperience: [],
              certifications: [],
              resumes: [],
              isProfileCompleted: true,
              updatedAt: new Date().toISOString()
            };
            return synthesized;
          }
          const uncompletedBase: JobSeekerProfile = {
            id: `seeker-${currentUser.id}`,
            userId: currentUser.id,
            firstName: currentUser.name.split(' ')[0] || '',
            lastName: currentUser.name.split(' ').slice(1).join(' ') || '',
            dateOfBirth: '',
            email: currentUser.email,
            contactNumber: currentUser.phone || '',
            address: '',
            municipality: '',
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
            updatedAt: new Date().toISOString()
          };
          return uncompletedBase;
        }

        if (isLocallyCompleted && !found.isProfileCompleted) {
          return { ...found, isProfileCompleted: true };
        }
        return found;
      })()
    : null;

  const logAudit = (action: string, entity: string, entityId: string | undefined, details: string) => {
    if (!currentUser) return;
    const newLog: AuditLog = {
      id: `audit-${crypto.randomUUID()}`,
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      action,
      entity,
      entityId,
      details,
      timestamp: new Date().toISOString(),
    };
    setAuditLogs(prev => [newLog, ...prev]);
    saveDocument(COLLECTIONS.AUDIT_LOGS, newLog);
  };

  const updateEmployerProfile = (employerIdOrData: string | Partial<EmployerProfile>, maybeData?: Partial<EmployerProfile>) => {
    const targetId = typeof employerIdOrData === 'string' ? employerIdOrData : (currentEmployerProfile?.id || '');
    const rawProfileData = typeof employerIdOrData === 'string' ? (maybeData || {}) : employerIdOrData;

    // Strict owner permission enforcement: only the profile owner (or admin) may update an employer profile
    if (!currentUser) return;
    if (currentUser.role !== 'admin') {
      if (currentUser.role !== 'employer') return;
      if (
        typeof employerIdOrData === 'string' &&
        targetId &&
        currentEmployerProfile &&
        targetId !== currentEmployerProfile.id &&
        targetId !== currentEmployerProfile.userId &&
        targetId !== currentUser.id
      ) {
        return;
      }
    }

    const profileData = normalizeEmployerProfileToUpperCase(rawProfileData);
    const emailToMatch = (profileData.email || currentUser?.email || '').toLowerCase().trim();
    const nowIso = new Date().toISOString();

    const matchesEmployer = (e: EmployerProfile) =>
      (Boolean(targetId) && e.id === targetId) ||
      (Boolean(currentUser?.id) && e.userId === currentUser!.id) ||
      (Boolean(emailToMatch) && Boolean(e.email) && e.email.toLowerCase() === emailToMatch);

    const buildNextEmployers = (list: EmployerProfile[]): { nextList: EmployerProfile[]; recordsToSave: EmployerProfile[] } => {
      const exists = list.some(matchesEmployer);
      if (!exists && (currentEmployerProfile || currentUser)) {
        const base: EmployerProfile = currentEmployerProfile || {
          id: targetId || `emp-${currentUser?.id || crypto.randomUUID()}`,
          userId: currentUser?.id || '',
          companyName: (currentUser?.name || '').toUpperCase(),
          representativeName: '',
          contactNumber: currentUser?.phone || '',
          email: currentUser?.email || '',
          address: '',
          municipality: '',
          industry: '',
          companyDescription: '',
          status: 'incomplete' as EmployerStatus,
          documents: [],
          createdAt: nowIso,
        };
        const newRecord: EmployerProfile = {
          ...base,
          ...profileData,
          isProfileCompleted: profileData.isProfileCompleted ?? base.isProfileCompleted ?? true,
        };
        return { nextList: [...list, newRecord], recordsToSave: [newRecord] };
      }

      const recordsToSave: EmployerProfile[] = [];
      const nextList = list.map(e => {
        if (matchesEmployer(e)) {
          const isCompletedNow = profileData.isProfileCompleted ?? e.isProfileCompleted ?? true;
          const updated = {
            ...e,
            ...profileData,
            isProfileCompleted: isCompletedNow,
            updatedAt: nowIso,
          };
          recordsToSave.push(updated);
          return updated;
        }
        return e;
      });
      return { nextList, recordsToSave };
    };

    const { nextList: nextEmployers, recordsToSave } = buildNextEmployers(employersRef.current);
    employersRef.current = nextEmployers;
    setEmployers(prev => buildNextEmployers(prev).nextList);
    recordsToSave.forEach(record => saveDocument(COLLECTIONS.EMPLOYERS, record));

    if (currentUser) {
      const isCompletedFlag = profileData.isProfileCompleted ?? true;
      const repName = (profileData.representativeName || profileData.companyName || '').trim();
      const shouldUpdateName = repName.length > 0;

      if (isCompletedFlag) {
        const userPatch = {
          isProfileCompleted: true,
          ...(shouldUpdateName ? { name: repName } : {}),
          ...(profileData.logoUrl !== undefined ? { avatar: profileData.logoUrl } : {}),
        };
        const matchesCurrentUser = (u: { id: string; email: string }) =>
          u.id === currentUser.id ||
          (Boolean(currentUser.email) && u.email.toLowerCase() === currentUser.email.toLowerCase());

        const usersToSave = usersRef.current
          .filter(matchesCurrentUser)
          .map(u => ({ ...u, ...userPatch }));

        setCurrentUser(prev => (prev ? ({ ...prev, ...userPatch } as any) : null));
        setUsers(prev => prev.map(u => (matchesCurrentUser(u) ? { ...u, ...userPatch } : u)));
        usersToSave.forEach(updatedUser => saveDocument(COLLECTIONS.USERS, updatedUser));

        markProfileCompletedInStorage([currentUser.id, currentUser.email, typeof employerIdOrData === 'string' ? employerIdOrData : undefined], 'employer');
      }
    }

    logAudit('PROFILE_UPDATED', 'EmployerProfile', targetId || 'current', 'Updated employer company details.');
  };

  const resetDirectoryState = () => {
    setEmployers([]);
    setJobSeekers([]);
    setAuditLogs([]);
    setAnnouncements([]);
  };

  return (
    <DirectoryContext.Provider
      value={{
        employers,
        setEmployers,
        jobSeekers,
        setJobSeekers,
        auditLogs,
        setAuditLogs,
        announcements,
        setAnnouncements,
        isSupabaseConnected,
        isSyncing,
        currentEmployerProfile,
        currentSeekerProfile,
        logAudit,
        updateEmployerProfile,
        resetDirectoryState,
      }}
    >
      {children}
    </DirectoryContext.Provider>
  );
};

export const useDirectory = (): DirectoryContextType => {
  const context = useContext(DirectoryContext);
  if (!context) {
    throw new Error('useDirectory must be used within a DirectoryProvider');
  }
  return context;
};
