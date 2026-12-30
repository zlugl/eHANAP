import React, { createContext, useContext, useCallback, useState } from 'react';
import { ToastProvider, useToast, ToastInput } from './ToastContext';
import { NotificationProvider, useNotification, NotificationContextFilter } from './NotificationContext';
import { AuthProvider, useAuth } from './AuthContext';
import { DirectoryProvider, useDirectory } from './DirectoryContext';
import { ChatSocialProvider, useChatSocial } from './ChatSocialContext';
import { JobsProvider, useJobs, UpdateApplicationStatusOptions } from './JobsContext';
import { PesoLraProvider, usePesoLra } from './PesoLraContext';
import {
  User, UserRole, EmployerProfile, EmployerType, EmployerVerificationDocument, JobSeekerProfile, JobPost, Application,
  Interview, NotificationItem, AuditLog, SystemAnnouncement, ApplicationStatus,
  EmployerStatus, MatchResult, JobAlertSubscription, ToastNotification, AssessmentResult,
  JobStatus, PesoReferralSlip, LocalRecruitmentActivity, LraCandidate, ChatMessage,
  ChatConversation, CompanyReview, ProfileViewEvent, CandidateInvitation, CandidateMatch,
  MatchResolverOptions,
} from '../types';
import {
  classifyEmployerDocument,
  computeDefaultExpiryIso,
  evaluateEmployerVerification,
} from '../utils/verificationExpiry';
import { insertEmployerVerificationLog } from '../services/employerVerificationLogService';
import { getOrCalculateMatch, invalidateMatchCache } from '../utils/matchResolver';
import { COLLECTIONS, LocalToSupabaseSyncResult } from '../services/supabaseService';
import { markProfileCompletedInStorage, isJobVisibleToSeekers } from '../utils/routeGuards';
import { storageAdapter } from '../lib/storageAdapter';
import {
  saveDocument,
  saveDocuments,
  executeManualSupabaseSync,
  normalizeSeekerProfileToUpperCase,
  normalizeEmployerProfileToUpperCase,
} from './persistence';

export { normalizeSeekerProfileToUpperCase, normalizeEmployerProfileToUpperCase } from './persistence';

export interface AppContextType {
  currentUser: User | null;
  currentEmployerProfile: EmployerProfile | null;
  currentSeekerProfile: JobSeekerProfile | null;
  users: User[];
  employers: EmployerProfile[];
  jobSeekers: JobSeekerProfile[];
  jobPosts: JobPost[];
  applications: Application[];
  interviews: Interview[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  announcements: SystemAnnouncement[];
  jobSubscriptions: JobAlertSubscription[];
  referralSlips: PesoReferralSlip[];
  localRecruitmentActivities: LocalRecruitmentActivity[];
  candidateMatches: CandidateMatch[];
  activeToast: ToastNotification | null;
  isSupabaseConnected: boolean;
  isSyncing: boolean;
  lastSupabaseSyncAt: string | null;
  syncLocalDataToSupabase: () => Promise<LocalToSupabaseSyncResult>;
  isPasswordRecovery: boolean;
  passwordRecoveryEmail: string;
  clearPasswordRecovery: () => void;
  pendingGoogleUser: { id: string; email: string; name: string; rawUser: any } | null;
  completeGoogleRoleSelection: (selectedRole: 'job_seeker' | 'employer') => Promise<{ success: boolean; user?: User; seekerProfile?: JobSeekerProfile; employerProfile?: EmployerProfile; error?: string }>;
  cancelGoogleRoleSelection: () => Promise<void>;

  // Actions
  getMatch: (seeker: JobSeekerProfile | null | undefined, job: JobPost | null | undefined, options?: MatchResolverOptions) => MatchResult;
  switchUserRole: (userId: string | null) => void;
  loginAs: (email: string, password?: string) => Promise<{ success: boolean; user?: User; isProfileCompleted?: boolean; seekerProfile?: JobSeekerProfile | null; employerProfile?: EmployerProfile | null; error?: string }>;
  continueWithGoogle: (intendedRole?: UserRole, source?: 'login' | 'signup') => Promise<{ success: boolean; isNewUser?: boolean; needsRoleSelection?: boolean; user?: User; seekerProfile?: JobSeekerProfile; employerProfile?: EmployerProfile; error?: string }>;
  logout: () => void;
  sendOtp: (identifier: string) => { success: boolean; code?: string; error?: string };
  verifyOtp: (identifier: string, code: string) => { success: boolean; error?: string };
  requestPasswordReset: (email: string) => Promise<{ success: boolean; code?: string; error?: string }>;
  recoverPassword: (identifier: string, code: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  verifyEmployer: (
    employerId: string,
    status: EmployerStatus,
    notes?: string,
    options?: {
      employerType?: EmployerType;
      isRenewalExempt?: boolean;
      expiresAt?: string;
    }
  ) => void;
  submitEmployerAnnualRenewal: (
    employerId: string,
    payload: {
      mayorsPermitDoc: EmployerVerificationDocument;
      sanitaryPermitDoc: EmployerVerificationDocument;
      optionalPermanentDocs?: EmployerVerificationDocument[];
      notes?: string;
    }
  ) => void;
  createJobPost: (jobData: Omit<JobPost, 'id' | 'postedDate' | 'status' | 'companyVerified'>) => JobPost | null;
  reviewJobVacancy: (jobId: string, status: 'active' | 'for_compliance' | 'rejected' | 'closed', remarks?: string) => void;
  updateJobVacancyStatus: (jobId: string, status: JobStatus) => void;
  updateJobPost: (jobId: string, updates: Partial<JobPost>) => void;
  deleteJobPost: (jobId: string) => void;
  applyForJob: (jobId: string, seekerId: string, resumeId: string, coverNote?: string) => { success: boolean; message: string; application?: Application };
  updateApplicationStatus: (applicationId: string, status: ApplicationStatus, notes?: string, options?: UpdateApplicationStatusOptions) => void;
  markApplicationReceived: (applicationId: string) => void;
  upsertCandidateApplicationStatus: (jobId: string, seekerId: string, status: ApplicationStatus, notes?: string) => Application | null;
  submitApplicationFeedback: (applicationId: string, feedback: { rating: number; comment: string; submittedBy: string }) => void;
  scheduleInterview: (interviewData: Omit<Interview, 'id' | 'createdAt' | 'status'>) => { success: boolean; message: string; interview?: Interview };
  rescheduleInterview: (interviewId: string, updates: { date: string; time: string; interviewType?: Interview['interviewType']; locationOrLink?: string; instructions?: string }) => { success: boolean; message: string };
  cancelInterview: (interviewId: string, reason?: string) => void;
  respondToInterview: (interviewId: string, status: 'accepted' | 'declined' | 'reschedule_requested' | 'accept' | 'decline' | 'reschedule', notes?: string) => void;
  updateJobSeekerProfile: (seekerId: string, profileData: Partial<JobSeekerProfile>) => void;
  saveAssessmentResult: (seekerId: string, result: AssessmentResult) => void;
  updateEmployerProfile: (employerIdOrData: string | Partial<EmployerProfile>, profileData?: Partial<EmployerProfile>) => void;

  // PESO-LGU Walk-in, Referrals & LRA
  issueReferralSlip: (slipData: Omit<PesoReferralSlip, 'id' | 'createdAt' | 'referralNumber'> & { referralNumber?: string }) => PesoReferralSlip;
  updateReferralSlipStatus: (slipId: string, status: PesoReferralSlip['status'], isHotsOrRemarks?: boolean | string) => void;
  encodeWalkInJobSeeker: (seekerData: Partial<JobSeekerProfile> & { firstName: string; lastName: string; contactNumber: string }) => JobSeekerProfile;
  assessJobSeekerWalkIn: (seekerId: string, assessmentData: { practicalSkills?: string[]; tradeCertifications?: string[]; geographicMobility?: 'local_only' | 'provincial' | 'willing_to_relocate'; willingToRelocateForVisitingCompanies?: boolean; walkInAssessmentNotes?: string; assessedByOfficer?: string }) => void;
  createLraEvent: (eventData: Partial<LocalRecruitmentActivity> & { companyName: string }) => LocalRecruitmentActivity;
  updateLraEvent: (eventId: string, updates: Partial<LocalRecruitmentActivity>) => void;
  logHotsApplicant: (lraId: string, applicantName: string, position: string, employerId?: string, notes?: string) => void;
  nominateCandidateToLra: (lraId: string, seekerId: string, targetPosition?: string, notes?: string) => void;
  removeCandidateFromLra: (lraId: string, seekerId: string) => void;
  updateLraCandidateStatus: (lraId: string, seekerId: string, status: LraCandidate['status'], notes?: string) => void;

  addNotification: (notifData: { recipientId: string; recipientRole?: UserRole; title: string; message: string; type?: 'info' | 'success' | 'warning' | 'action' | string; link?: string; actionUrl?: string }) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: (recipientId: string, contextFilter?: NotificationContextFilter) => void;
  deleteNotification: (notificationId: string) => void;
  clearAllNotifications: (recipientId: string, contextFilter?: NotificationContextFilter) => void;
  registerUser: (userData: Omit<User, 'id' | 'createdAt'>, extraProfile: any) => { success: boolean; user?: User; seekerProfile?: JobSeekerProfile; employerProfile?: EmployerProfile; error?: string };
  resetToDemoData: () => Promise<void>;

  // Subscription & Toast Actions
  addJobSubscription: (subData: Omit<JobAlertSubscription, 'id' | 'createdAt'>) => JobAlertSubscription;
  updateJobSubscription: (id: string, updates: Partial<JobAlertSubscription>) => void;
  deleteJobSubscription: (id: string) => void;
  showToast: (toast: ToastInput, typeOrTitle?: string) => void;
  dismissToast: () => void;
  simulateJobMatch: (subscriptionId?: string) => void;

  // Bookmarks, Chat, Reviews, Analytics
  bookmarkedJobIds: string[];
  toggleBookmarkJob: (jobId: string) => void;
  isJobBookmarked: (jobId: string) => boolean;
  conversations: ChatConversation[];
  chatMessages: ChatMessage[];
  sendChatMessage: (conversationId: string, text: string, audioUrl?: string, attachmentName?: string) => void;
  markConversationRead: (conversationId: string) => void;
  companyReviews: CompanyReview[];
  addCompanyReview: (review: Omit<CompanyReview, 'id' | 'createdAt'>) => void;
  profileViews: ProfileViewEvent[];
  withdrawApplication: (applicationId: string, notes?: string) => void;
  updateJobSeekingStatus: (seekerId: string, status: 'actively_looking' | 'passively_looking' | 'not_looking') => void;
  updateNotificationPreferences: (seekerId: string, prefs: any) => void;

  // Automated Candidate Ranking & Proactive Invitation Engine
  invitations: CandidateInvitation[];
  inviteCandidateToApply: (jobId: string, seekerId: string, customMessage?: string) => { success: boolean; message: string; invitation?: CandidateInvitation };
  respondToInvitation: (invitationId: string, status: 'accepted' | 'declined') => void;
  hasInvitedCandidate: (jobId: string, seekerId: string) => boolean;
}

const AppCoreContext = createContext<AppContextType | undefined>(undefined);

const AppCoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const auth = useAuth();
  const notif = useNotification();
  const toast = useToast();
  const directory = useDirectory();
  const jobs = useJobs();
  const pesoLra = usePesoLra();
  const chatSocial = useChatSocial();

  const {
    currentUser, setCurrentUser, users, setUsers,
    isPasswordRecovery, passwordRecoveryEmail, clearPasswordRecovery,
    pendingGoogleUser, completeGoogleRoleSelection, cancelGoogleRoleSelection,
    switchUserRole, loginAs, continueWithGoogle,
    logout, registerUser: authRegisterUser, sendOtp, verifyOtp, requestPasswordReset, recoverPassword,
  } = auth;

  const {
    notifications, setNotifications, addNotification,
    markNotificationRead, markAllNotificationsRead, deleteNotification, clearAllNotifications,
  } = notif;

  const { activeToast, showToast, dismissToast } = toast;

  const {
    employers, setEmployers, jobSeekers, setJobSeekers,
    auditLogs, announcements, isSupabaseConnected, isSyncing,
    currentEmployerProfile, currentSeekerProfile, logAudit, updateEmployerProfile, resetDirectoryState,
  } = directory;

  // Wrap registerUser so newly registered seeker/employer profiles sync immediately in ALL CAPS (preserving password verbatim)
  const registerUser = useCallback(
    async (userData: Omit<User, 'id' | 'createdAt'>, extraProfile: any) => {
      const normalizedUserData = {
        ...userData,
        name: (userData.name || '').toUpperCase(),
      };
      const normalizedExtra = userData.role === 'job_seeker'
        ? { ...normalizeSeekerProfileToUpperCase(extraProfile || {}), password: extraProfile?.password }
        : userData.role === 'employer'
        ? { ...normalizeEmployerProfileToUpperCase(extraProfile || {}), password: extraProfile?.password }
        : extraProfile;

      const res = await authRegisterUser(normalizedUserData, normalizedExtra);
      if (res.success) {
        if (res.seekerProfile) {
          const upperSeeker = { ...res.seekerProfile, ...normalizeSeekerProfileToUpperCase(res.seekerProfile) };
          setJobSeekers((prev) => {
            if (prev.some((s) => s.id === upperSeeker.id)) return prev;
            return [...prev, upperSeeker];
          });
        }
        if (res.employerProfile) {
          const upperEmployer = { ...res.employerProfile, ...normalizeEmployerProfileToUpperCase(res.employerProfile) };
          setEmployers((prev) => {
            if (prev.some((e) => e.id === upperEmployer.id)) return prev;
            return [...prev, upperEmployer];
          });
        }
      }
      return res;
    },
    [authRegisterUser, setEmployers, setJobSeekers]
  );

  // Verify Employer (Admin Action - Supports 1-Year Smart Renewal & Government Exemption)
  const verifyEmployer = (
    employerId: string,
    status: EmployerStatus,
    notes?: string,
    options?: {
      employerType?: EmployerType;
      isRenewalExempt?: boolean;
      expiresAt?: string;
    }
  ) => {
    const emp = employers.find(e => e.id === employerId);
    if (!emp) return;

    const nextEmployerType: EmployerType =
      options?.employerType || emp.employerType || 'private';
    const nextIsExempt =
      options?.isRenewalExempt !== undefined
        ? options.isRenewalExempt
        : nextEmployerType === 'government' || Boolean(emp.isRenewalExempt);

    const hasProfileDetails = Boolean(
      emp.isProfileCompleted &&
      emp.companyName?.trim() &&
      emp.representativeName?.trim() &&
      emp.contactNumber?.trim() &&
      emp.address?.trim()
    );
    const hasUploadedDocs = Boolean(
      (emp.documents && emp.documents.length > 0) ||
      emp.dtiSecFile?.trim() ||
      emp.mayorsPermitFile?.trim() ||
      emp.businessPermitFile?.trim() ||
      emp.barangayClearanceFile?.trim()
    );

    if (status === 'verified' && !nextIsExempt && (!hasProfileDetails || !hasUploadedDocs)) {
      showToast({
        title: 'Verification Blocked: Incomplete Requirements',
        message: 'Cannot verify a private employer whose profile is incomplete or who has zero uploaded verification documents.',
        type: 'alert',
      });
      return;
    }

    const nowIso = new Date().toISOString();
    const prevStatus = emp.status;
    const prevExpiresAt = emp.verificationExpiresAt;

    let nextDocuments = emp.documents || [];
    if (status === 'verified' && nextDocuments.length > 0) {
      const hasPendingAnnual = nextDocuments.some(
        (d) => classifyEmployerDocument(d) === 'annual' && d.reviewStatus === 'pending_review'
      );
      nextDocuments = nextDocuments.map((doc) => {
        const cat = classifyEmployerDocument(doc);
        if (hasPendingAnnual && cat === 'annual') {
          if (doc.reviewStatus === 'pending_review') {
            return { ...doc, docCategory: cat, reviewStatus: 'approved' as const };
          }
          if (doc.reviewStatus !== 'superseded') {
            return { ...doc, docCategory: cat, reviewStatus: 'superseded' as const, supersededAt: nowIso };
          }
        }
        return {
          ...doc,
          docCategory: cat,
          reviewStatus: doc.reviewStatus === 'superseded' ? 'superseded' as const : 'approved' as const,
        };
      });
    }

    const nextVerifiedAt = status === 'verified' ? nowIso : emp.verifiedAt;
    const nextExpiresAt =
      status === 'verified'
        ? nextIsExempt
          ? undefined
          : options?.expiresAt || computeDefaultExpiryIso(nowIso)
        : emp.verificationExpiresAt;

    const updated: EmployerProfile = {
      ...emp,
      status,
      employerType: nextEmployerType,
      isRenewalExempt: nextIsExempt,
      verifiedAt: nextVerifiedAt,
      verificationExpiresAt: nextExpiresAt,
      documents: nextDocuments,
      verificationNotes: notes || emp.verificationNotes,
      complianceRemarks: (status === 'for_compliance' || status === 'rejected')
        ? (notes || 'Additional requirements needed.')
        : emp.complianceRemarks,
    };

    const nextEmployers = employers.map(e => e.id === employerId ? updated : e);
    setEmployers(nextEmployers);
    saveDocument(COLLECTIONS.EMPLOYERS, updated);

    void insertEmployerVerificationLog({
      employerId,
      actorUserId: currentUser?.id,
      actorName: currentUser?.name || 'PESO Administrator',
      actorRole: currentUser?.role || 'admin',
      action:
        status === 'verified'
          ? prevStatus === 'renewal_pending'
            ? 'renewal_approved'
            : 'initial_approved'
          : status === 'rejected'
          ? 'rejected'
          : 'revision_requested',
      previousStatus: prevStatus,
      newStatus: status,
      previousExpiresAt: prevExpiresAt,
      newExpiresAt: nextExpiresAt,
      notes: notes || undefined,
    });

    const notifItem: NotificationItem = {
      id: `notif-${crypto.randomUUID()}`,
      recipientId: emp.userId,
      recipientRole: 'employer',
      title: status === 'verified'
        ? prevStatus === 'renewal_pending'
          ? 'Annual Verification Renewed (1-Year Validity)!'
          : 'Employer Verification Approved!'
        : status === 'for_compliance'
        ? 'Employer Verification: Revision Requested'
        : status === 'rejected'
        ? 'Employer Verification Not Approved — Action Required'
        : `Employer Status Updated to ${status.replace(/_/g, ' ').toUpperCase()}`,
      message: status === 'verified'
        ? nextIsExempt
          ? 'Your agency is verified by PESO Roxas as a Government Agency (exempt from annual private permit renewals).'
          : 'Your business verification has been approved by PESO Roxas with 1-year validity. You may create and publish job vacancies.'
        : status === 'for_compliance' || status === 'rejected'
        ? `PESO Oriental Mindoro reviewed your documents: ${notes || 'Please re-upload clear copies of your business verification documents.'}`
        : `Your employer account status was updated: ${notes || status}`,
      type: status === 'verified' ? 'success' : 'warning',
      read: false,
      createdAt: nowIso,
      link: status === 'verified' ? 'employer-dashboard' : 'employer-profile',
    };
    setNotifications(n => [notifItem, ...n]);
    saveDocument(COLLECTIONS.NOTIFICATIONS, notifItem);

    const effectivelyVerified = evaluateEmployerVerification(updated).isVisibleToSeekers;
    const updatedJobs = jobs.jobPosts
      .filter(j => j.employerId === employerId)
      .map(job => ({ ...job, companyVerified: effectivelyVerified }));
    if (updatedJobs.length > 0) {
      saveDocuments(COLLECTIONS.JOB_POSTS, updatedJobs);
      jobs.setJobPosts(prev => prev.map(job =>
        job.employerId === employerId ? { ...job, companyVerified: effectivelyVerified } : job
      ));

      if (effectivelyVerified) {
        updatedJobs
          .filter(j => j.status === 'active')
          .forEach(verifiedJob => {
            jobs.checkJobSubscriptionsAndNotify(verifiedJob, nextEmployers);
            jobs.notifyAndCacheCandidateMatches(verifiedJob, undefined, nextEmployers);
          });
      }
    }

    logAudit('EMPLOYER_STATUS_CHANGED', 'EmployerProfile', employerId, `Status updated to ${status}. Notes: ${notes || 'N/A'}`);
  };

  // Submit Fast-Track Annual Renewal (Employer Action)
  const submitEmployerAnnualRenewal = (
    employerId: string,
    payload: {
      mayorsPermitDoc: EmployerVerificationDocument;
      sanitaryPermitDoc: EmployerVerificationDocument;
      optionalPermanentDocs?: EmployerVerificationDocument[];
      notes?: string;
    }
  ) => {
    const emp = employers.find((e) => e.id === employerId);
    if (!emp) return;

    const nowIso = new Date().toISOString();
    const prevStatus = emp.status;
    const existingDocs = emp.documents || [];

    const newAnnualDocs: EmployerVerificationDocument[] = [
      {
        ...payload.mayorsPermitDoc,
        requirementId: 'mayors_permit',
        requirementTitle: "Mayor's Business Permit (Annual Renewal)",
        docCategory: 'annual',
        reviewStatus: 'pending_review',
        uploadedAt: payload.mayorsPermitDoc.uploadedAt || nowIso,
      },
      {
        ...payload.sanitaryPermitDoc,
        requirementId: 'sanitary_permit',
        requirementTitle: 'Sanitary Clearance (Annual Renewal)',
        docCategory: 'annual',
        reviewStatus: 'pending_review',
        uploadedAt: payload.sanitaryPermitDoc.uploadedAt || nowIso,
      },
    ];

    const optionalPermDocs = (payload.optionalPermanentDocs || []).map((d) => ({
      ...d,
      docCategory: 'permanent' as const,
      reviewStatus: 'pending_review' as const,
      uploadedAt: d.uploadedAt || nowIso,
    }));

    const mergedDocs = [...existingDocs, ...newAnnualDocs, ...optionalPermDocs];

    const updated: EmployerProfile = {
      ...emp,
      status: 'renewal_pending',
      renewalSubmittedAt: nowIso,
      annualPermitsUpdatedAt: nowIso,
      mayorsPermitFile: payload.mayorsPermitDoc.fileUrl,
      sanitaryPermitFile: payload.sanitaryPermitDoc.fileUrl,
      documents: mergedDocs,
      verificationNotes: payload.notes?.trim() || emp.verificationNotes,
    };

    setEmployers((prev) => prev.map((e) => (e.id === employerId ? updated : e)));
    saveDocument(COLLECTIONS.EMPLOYERS, updated);

    void insertEmployerVerificationLog({
      employerId,
      actorUserId: currentUser?.id,
      actorName: currentUser?.name || emp.companyName,
      actorRole: currentUser?.role || 'employer',
      action: 'renewal_submitted',
      previousStatus: prevStatus,
      newStatus: 'renewal_pending',
      previousExpiresAt: emp.verificationExpiresAt,
      newExpiresAt: emp.verificationExpiresAt,
      notes: payload.notes?.trim() || "Uploaded updated annual Mayor's Permit and Sanitary Clearance.",
    });

    showToast({
      title: 'Fast-Track Renewal Submitted',
      message: "Your updated Mayor's Permit and Sanitary Clearance have been sent to PESO Roxas for review.",
      type: 'success',
    });

    logAudit(
      'EMPLOYER_RENEWAL_SUBMITTED',
      'EmployerProfile',
      employerId,
      `Submitted annual renewal documents (previous status: ${prevStatus}).`
    );
  };

  // Cross-domain: updating a seeker profile enforces owner permission, normalizes to ALL CAPS, recalculates match scores, and syncs Auth user metadata
  const updateJobSeekerProfile = (seekerId: string, rawProfileData: Partial<JobSeekerProfile>) => {
    if (!currentUser) return;
    if (currentUser.role !== 'admin') {
      if (currentUser.role !== 'job_seeker') {
        showToast({
          title: 'Permission Denied',
          message: 'Only the profile owner can update this profile.',
          type: 'alert',
        });
        return;
      }
      if (
        seekerId &&
        currentSeekerProfile &&
        seekerId !== currentSeekerProfile.id &&
        seekerId !== currentSeekerProfile.userId &&
        seekerId !== currentUser.id
      ) {
        showToast({
          title: 'Permission Denied',
          message: 'You can only edit your own profile.',
          type: 'alert',
        });
        return;
      }
    }

    const profileData = normalizeSeekerProfileToUpperCase(rawProfileData);
    const emailToMatch = (profileData.email || currentUser?.email || '').toLowerCase().trim();
    const matchesSeeker = (s: JobSeekerProfile) =>
      s.id === seekerId ||
      s.userId === seekerId ||
      (currentUser && s.userId === currentUser.id) ||
      (emailToMatch && s.email && s.email.toLowerCase() === emailToMatch);

    const matchedSeekers = jobSeekers.filter(matchesSeeker);

    if (matchedSeekers.length === 0 && currentUser) {
      const newRecord: JobSeekerProfile = {
        id: seekerId || `seeker-${crypto.randomUUID()}`,
        userId: currentUser.id,
        firstName: (currentUser.name.split(' ')[0] || '').toUpperCase(),
        lastName: currentUser.name.split(' ').slice(1).join(' ').toUpperCase(),
        email: currentUser.email,
        contactNumber: currentUser.phone || '',
        address: '',
        municipality: '',
        educationalAttainment: '',
        primaryDegree: '',
        technicalSkills: [],
        softSkills: [],
        education: [],
        workExperience: [],
        certifications: [],
        resumes: [],
        isProfileCompleted: true,
        ...profileData,
        updatedAt: new Date().toISOString(),
      } as JobSeekerProfile;
      setJobSeekers(prev => [...prev, newRecord]);
      saveDocument(COLLECTIONS.JOB_SEEKERS, newRecord);
    } else if (matchedSeekers.length > 0) {
      const updatedById = new Map<string, JobSeekerProfile>();
      for (const s of matchedSeekers) {
        const updated = {
          ...s,
          ...profileData,
          isProfileCompleted: profileData.isProfileCompleted ?? true,
          updatedAt: new Date().toISOString(),
        };
        updatedById.set(s.id, updated);
        saveDocument(COLLECTIONS.JOB_SEEKERS, updated);
        invalidateMatchCache(s.id);
      }

      setJobSeekers(prev => prev.map(s => updatedById.get(s.id) || s));

      jobs.setApplications(apps => apps.map(app => {
        const updated = matchedSeekers.find(s => app.jobSeekerId === seekerId || app.jobSeekerId === s.id);
        const updatedProfile = updated ? updatedById.get(updated.id) : undefined;
        if (updatedProfile) {
          const job = jobs.jobPosts.find(j => j.id === app.jobId);
          if (job) {
            const recalculated = getOrCalculateMatch(updatedProfile, job, { forceRecalculate: true });
            const updatedApp = {
              ...app,
              matchResult: recalculated,
              matchScore: recalculated.overallMatch,
              decisionTreeOutcome: recalculated.outcome,
            };
            saveDocument(COLLECTIONS.APPLICATIONS, updatedApp);
            return updatedApp;
          }
        }
        return app;
      }));
    }

    if (currentUser) {
      const activeResumeCandidateName = profileData.resumes?.find(r => r.id === profileData.activeResumeId)?.candidateName
        || profileData.resumes?.[0]?.candidateName;

      const parts = [
        profileData.firstName ?? currentSeekerProfile?.firstName,
        profileData.middleName ?? currentSeekerProfile?.middleName,
        profileData.lastName ?? currentSeekerProfile?.lastName,
      ].filter(Boolean).map(s => (s || '').trim()).filter(Boolean);

      const candidateProfileName = parts.length > 0 ? parts.join(' ') : '';
      const resolvedName = activeResumeCandidateName || candidateProfileName;
      const shouldUpdateName = Boolean(
        resolvedName &&
        resolvedName !== 'User' &&
        resolvedName !== 'User Roxas' &&
        resolvedName !== 'Candidate Applicant' &&
        resolvedName !== 'New Seeker'
      );

      setCurrentUser(prev => prev ? ({
        ...prev,
        isProfileCompleted: true,
        ...(shouldUpdateName ? { name: resolvedName } : {}),
        ...(profileData.profilePicture !== undefined ? { avatar: profileData.profilePicture } : {}),
      } as any) : null);

      setUsers(prev => prev.map(u => {
        if (u.id === currentUser.id || (emailToMatch && u.email && u.email.toLowerCase() === emailToMatch)) {
          const updatedUser = {
            ...u,
            isProfileCompleted: true,
            ...(shouldUpdateName ? { name: resolvedName } : {}),
            ...(profileData.profilePicture !== undefined ? { avatar: profileData.profilePicture } : {}),
          };
          saveDocument(COLLECTIONS.USERS, updatedUser);
          return updatedUser;
        }
        return u;
      }));
    }

    markProfileCompletedInStorage([currentUser?.id, currentUser?.email, emailToMatch, seekerId], 'job_seeker');
    logAudit('PROFILE_UPDATED', 'JobSeekerProfile', seekerId, 'Updated job seeker profile credentials.');
  };

  // Cross-domain: encoding a walk-in seeker triggers automated matching against active vacancies from verified employers
  const encodeWalkInJobSeeker = (
    rawSeekerData: Partial<JobSeekerProfile> & { firstName: string; lastName: string; contactNumber: string }
  ): JobSeekerProfile => {
    const newSeeker = pesoLra.encodeWalkInJobSeeker(rawSeekerData);
    jobs.jobPosts
      .filter(j => isJobVisibleToSeekers(j, employers))
      .forEach(activeJob => {
        jobs.notifyAndCacheCandidateMatches(activeJob, [newSeeker]);
      });
    return newSeeker;
  };

  const saveAssessmentResult = (seekerId: string, result: AssessmentResult) => {
    const seeker = jobSeekers.find(s => s.id === seekerId);
    if (!seeker) return;

    const existingAssessments = seeker.assessments || [];
    const filtered = existingAssessments.filter(a => a.assessmentId !== result.assessmentId);
    const updatedAssessments = [result, ...filtered];

    const currentSkills = new Set([...seeker.technicalSkills, ...seeker.softSkills]);
    const newSkillsToAdd = result.verifiedSkills.filter(s => !currentSkills.has(s));

    updateJobSeekerProfile(seekerId, {
      assessments: updatedAssessments,
      technicalSkills: [...seeker.technicalSkills, ...newSkillsToAdd],
    });

    if (result.passed) {
      showToast({
        title: `🏆 Assessment Passed: ${result.score}%!`,
        message: `You earned the "${result.badge}" for ${result.assessmentTitle}. Your job matching probability has been boosted!`,
      });

      const seekerUser = users.find(u => u.id === seeker.userId);
      if (seekerUser) {
        const notifItem: NotificationItem = {
          id: `notif-${crypto.randomUUID()}`,
          recipientId: seekerUser.id,
          recipientRole: 'job_seeker',
          title: `Verified Skill Badge Earned: ${result.badge}`,
          message: `Congratulations! You scored ${result.score}% on ${result.assessmentTitle}. Your profile strength has increased!`,
          type: 'success',
          read: false,
          createdAt: new Date().toISOString(),
          link: '/seeker/profile',
        };
        setNotifications(n => [notifItem, ...n]);
        saveDocument(COLLECTIONS.NOTIFICATIONS, notifItem);
      }
    }

    logAudit('ASSESSMENT_COMPLETED', 'SkillAssessment', result.assessmentId, `Completed "${result.assessmentTitle}" with score ${result.score}% (${result.passed ? 'PASSED' : 'RETRY'})`);
  };

  const updateJobSeekingStatus = (seekerId: string, status: 'actively_looking' | 'passively_looking' | 'not_looking') => {
    updateJobSeekerProfile(seekerId, { jobSeekingStatus: status });
  };

  const updateNotificationPreferences = (seekerId: string, prefs: any) => {
    updateJobSeekerProfile(seekerId, { notificationPreferences: prefs });
  };

  const [lastSupabaseSyncAt, setLastSupabaseSyncAt] = useState<string | null>(() =>
    storageAdapter.getItem<string | null>('ehanap_last_supabase_sync_at', null)
  );

  const syncLocalDataToSupabase = useCallback(async (): Promise<LocalToSupabaseSyncResult> => {
    const result = await executeManualSupabaseSync(
      {
        users,
        employers,
        jobSeekers,
        jobPosts: jobs.jobPosts,
        applications: jobs.applications,
        candidateMatches: jobs.candidateMatches,
        invitations: jobs.invitations,
        interviews: jobs.interviews,
        lraEvents: pesoLra.localRecruitmentActivities,
        referralSlips: pesoLra.referralSlips,
        notifications,
        auditLogs,
        announcements,
        jobSubscriptions: jobs.jobSubscriptions,
        bookmarks: chatSocial.bookmarkedJobIds,
        activeSeekerId: currentSeekerProfile?.id || null,
      },
      showToast
    );

    if (result.totalSynced > 0 || result.success) {
      setLastSupabaseSyncAt(result.syncedAt);
    }

    return result;
  }, [
    users, employers, jobSeekers, jobs.jobPosts, jobs.applications,
    jobs.candidateMatches, jobs.invitations, jobs.interviews, jobs.jobSubscriptions,
    pesoLra.localRecruitmentActivities, pesoLra.referralSlips, notifications,
    auditLogs, announcements, chatSocial.bookmarkedJobIds, currentSeekerProfile?.id,
    showToast,
  ]);

  // Reset all domain stores to clean zero-data state
  const resetToDemoData = async () => {
    storageAdapter.clearAllStoredData();
    setUsers([]);
    setCurrentUser(null);
    setNotifications([]);
    resetDirectoryState();
    jobs.resetJobsState();
    pesoLra.resetPesoLraState();
    chatSocial.resetChatSocialState();
    showToast({
      title: 'Clean Slate Reset Complete',
      message: 'All data has been reset to a clean empty database state.',
      type: 'success',
    });
  };

  return (
    <AppCoreContext.Provider
      value={{
        currentUser, currentEmployerProfile, currentSeekerProfile,
        users, employers, jobSeekers,
        jobPosts: jobs.jobPosts, applications: jobs.applications, interviews: jobs.interviews,
        notifications, auditLogs, announcements,
        jobSubscriptions: jobs.jobSubscriptions,
        referralSlips: pesoLra.referralSlips,
        localRecruitmentActivities: pesoLra.localRecruitmentActivities,
        candidateMatches: jobs.candidateMatches,
        activeToast, showToast, dismissToast,
        isSupabaseConnected, isSyncing, lastSupabaseSyncAt, syncLocalDataToSupabase,
        isPasswordRecovery, passwordRecoveryEmail, clearPasswordRecovery,
        pendingGoogleUser, completeGoogleRoleSelection, cancelGoogleRoleSelection,
        getMatch: jobs.getMatch,
        switchUserRole, loginAs, continueWithGoogle, logout,
        sendOtp, verifyOtp, requestPasswordReset, recoverPassword,
        verifyEmployer,
        submitEmployerAnnualRenewal,
        createJobPost: jobs.createJobPost, reviewJobVacancy: jobs.reviewJobVacancy,
        updateJobVacancyStatus: jobs.updateJobVacancyStatus, updateJobPost: jobs.updateJobPost, deleteJobPost: jobs.deleteJobPost,
        applyForJob: jobs.applyForJob, updateApplicationStatus: jobs.updateApplicationStatus,
        markApplicationReceived: jobs.markApplicationReceived, upsertCandidateApplicationStatus: jobs.upsertCandidateApplicationStatus,
        submitApplicationFeedback: jobs.submitApplicationFeedback, withdrawApplication: jobs.withdrawApplication,
        scheduleInterview: jobs.scheduleInterview, rescheduleInterview: jobs.rescheduleInterview,
        cancelInterview: jobs.cancelInterview, respondToInterview: jobs.respondToInterview,
        updateJobSeekerProfile, saveAssessmentResult, updateEmployerProfile,
        updateJobSeekingStatus, updateNotificationPreferences,
        issueReferralSlip: pesoLra.issueReferralSlip, updateReferralSlipStatus: pesoLra.updateReferralSlipStatus,
        encodeWalkInJobSeeker, assessJobSeekerWalkIn: pesoLra.assessJobSeekerWalkIn,
        createLraEvent: pesoLra.createLraEvent, updateLraEvent: pesoLra.updateLraEvent,
        logHotsApplicant: pesoLra.logHotsApplicant, nominateCandidateToLra: pesoLra.nominateCandidateToLra,
        removeCandidateFromLra: pesoLra.removeCandidateFromLra, updateLraCandidateStatus: pesoLra.updateLraCandidateStatus,
        addNotification, markNotificationRead, markAllNotificationsRead, deleteNotification, clearAllNotifications,
        registerUser, resetToDemoData,
        addJobSubscription: jobs.addJobSubscription, updateJobSubscription: jobs.updateJobSubscription,
        deleteJobSubscription: jobs.deleteJobSubscription, simulateJobMatch: jobs.simulateJobMatch,
        bookmarkedJobIds: chatSocial.bookmarkedJobIds, toggleBookmarkJob: chatSocial.toggleBookmarkJob, isJobBookmarked: chatSocial.isJobBookmarked,
        conversations: chatSocial.conversations, chatMessages: chatSocial.chatMessages,
        sendChatMessage: chatSocial.sendChatMessage, markConversationRead: chatSocial.markConversationRead,
        companyReviews: chatSocial.companyReviews, addCompanyReview: chatSocial.addCompanyReview,
        profileViews: chatSocial.profileViews,
        invitations: jobs.invitations, inviteCandidateToApply: jobs.inviteCandidateToApply,
        respondToInvitation: jobs.respondToInvitation, hasInvitedCandidate: jobs.hasInvitedCandidate,
      }}
    >
      {children}
    </AppCoreContext.Provider>
  );
};

export const AppContext = AppCoreContext;

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  return (
    <ToastProvider>
      <NotificationProvider>
        <AuthProvider>
          <DirectoryProvider>
            <ChatSocialProvider>
              <JobsProvider>
                <PesoLraProvider>
                  <AppCoreProvider>
                    {children}
                  </AppCoreProvider>
                </PesoLraProvider>
              </JobsProvider>
            </ChatSocialProvider>
          </DirectoryProvider>
        </AuthProvider>
      </NotificationProvider>
    </ToastProvider>
  );
};

export const useApp = () => {
  const context = useContext(AppCoreContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
