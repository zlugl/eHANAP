import fs from 'fs';
import path from 'path';
import React from 'react';
import { fileURLToPath } from 'url';
import { AppProvider, useApp, useAuth, useDirectory, useJobs } from '../src/context';
import { storageAdapter } from '../src/lib/storageAdapter';
import { canViewSeekerProfile } from '../src/utils/routeGuards';
import { Application, EmployerProfile, JobSeekerProfile, User } from '../src/types';
import { mountWithProvider } from './testContextHarness';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

let passed = 0;
let total = 0;

function assert(condition: boolean, label: string, detail?: string) {
  total++;
  if (condition) {
    passed++;
    console.log(`[PASS] ${label}`);
  } else {
    console.error(`[FAIL] ${label}${detail ? `: ${detail}` : ''}`);
    process.exitCode = 1;
  }
}

function useCombined() {
  return {
    app: useApp(),
    auth: useAuth(),
    dir: useDirectory(),
    jobs: useJobs(),
  };
}

const StrictAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  React.createElement(React.StrictMode, null, React.createElement(AppProvider, null, children));

async function run() {
  console.log('--- eHANAP WP-13: Auth Hardening, Password Security & Shared-Device Privacy ---');

  // 1. Static checks on AuthContext.tsx, ProfileHub.tsx, PublicProfilePage.tsx
  const authSrc = fs.readFileSync(path.join(rootDir, 'src/context/AuthContext.tsx'), 'utf-8');
  const profileHubSrc = fs.readFileSync(path.join(rootDir, 'src/components/profile/ProfileHub.tsx'), 'utf-8');
  const publicProfileSrc = fs.readFileSync(path.join(rootDir, 'src/views/PublicProfilePage.tsx'), 'utf-8');

  assert(
    !authSrc.includes('hasMatchingLocalPassword'),
    'AuthContext removes hasMatchingLocalPassword local fallback when Supabase is configured'
  );
  assert(
    authSrc.includes('!isSupabaseConfigured() && extraProfile?.password'),
    'AuthContext.registerUser avoids persisting plaintext password when Supabase is configured'
  );
  assert(
    authSrc.includes('clearPrivateCachesFromStorage') &&
      authSrc.includes('STORAGE_KEYS.JOB_SEEKERS') &&
      authSrc.includes('STORAGE_KEYS.APPLICATIONS') &&
      authSrc.includes('STORAGE_KEYS.INTERVIEWS') &&
      authSrc.includes('STORAGE_KEYS.USERS'),
    'AuthContext.logout clears jobSeekers, applications, interviews, and cloud users caches'
  );

  assert(
    !profileHubSrc.includes('setStoredUsers') && !profileHubSrc.includes('storageAdapter'),
    'ProfileHub no longer writes plaintext password into storageAdapter.setStoredUsers'
  );
  assert(
    profileHubSrc.includes("app_metadata?.provider === 'google'") &&
      profileHubSrc.includes('signInWithPassword') &&
      profileHubSrc.includes('required'),
    'ProfileHub enforces currentPassword verification via signInWithPassword for non-Google accounts'
  );

  assert(
    publicProfileSrc.includes('canViewSeekerProfile('),
    'PublicProfilePage gates job_seeker profile rendering with canViewSeekerProfile'
  );

  // 2. Unit checks on canViewSeekerProfile
  const seekerOwnerUser: User = {
    id: 'user-seeker-1',
    email: 'juan@roxas.ph',
    name: 'JUAN DELA CRUZ',
    role: 'job_seeker',
    isAccountVerified: true,
    isProfileCompleted: true,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
  const otherSeekerUser: User = {
    id: 'user-seeker-2',
    email: 'other@roxas.ph',
    name: 'MARIA CLARA',
    role: 'job_seeker',
    isAccountVerified: true,
    isProfileCompleted: true,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
  const employerUser: User = {
    id: 'user-emp-1',
    email: 'hr@roxas.ph',
    name: 'ROXAS CO',
    role: 'employer',
    isAccountVerified: true,
    isProfileCompleted: true,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
  const adminUser: User = {
    id: 'user-admin-1',
    email: 'peso@roxas.gov.ph',
    name: 'PESO ADMIN',
    role: 'admin',
    isAccountVerified: true,
    isProfileCompleted: true,
    createdAt: '2026-12-01T00:00:00.000Z',
  };
  const targetSeeker: JobSeekerProfile = {
    id: 'seeker-1',
    userId: 'user-seeker-1',
    firstName: 'JUAN',
    lastName: 'DELA CRUZ',
    dateOfBirth: '1999-01-01',
    email: 'juan@roxas.ph',
    contactNumber: '09170000001',
    address: 'BAGUMBAYAN',
    municipality: 'ROXAS',
    professionalSummary: 'Summary',
    educationalAttainment: 'College',
    primaryDegree: 'BSCS',
    technicalSkills: ['React'],
    softSkills: ['Teamwork'],
    education: [],
    workExperience: [],
    certifications: [],
    resumes: [],
    isProfileCompleted: true,
    updatedAt: '2026-12-01T00:00:00.000Z',
  };
  const verifiedEmployer: EmployerProfile = {
    id: 'emp-1',
    userId: 'user-emp-1',
    companyName: 'ROXAS CO',
    representativeName: 'HR',
    contactNumber: '09170000002',
    email: 'hr@roxas.ph',
    address: 'POBLACION',
    municipality: 'ROXAS',
    industry: 'Retail',
    companyDescription: 'Local',
    status: 'verified',
    documents: [],
    isProfileCompleted: true,
    createdAt: '2026-12-01T00:00:00.000Z',
  };

  assert(!canViewSeekerProfile(null, targetSeeker), 'canViewSeekerProfile denies guest visitors');
  assert(!canViewSeekerProfile(otherSeekerUser, targetSeeker), 'canViewSeekerProfile denies other job seekers');
  for (const status of ['pending', 'incomplete', 'rejected', 'for_compliance'] as const) {
    assert(
      !canViewSeekerProfile(employerUser, targetSeeker, { ...verifiedEmployer, status }),
      `canViewSeekerProfile denies ${status} employer`
    );
  }
  assert(
    canViewSeekerProfile(seekerOwnerUser, targetSeeker),
    'canViewSeekerProfile allows owner job_seeker by userId'
  );
  assert(
    canViewSeekerProfile({ ...seekerOwnerUser, id: 'different-id' }, targetSeeker, null, targetSeeker),
    'canViewSeekerProfile allows owner job_seeker by viewerSeekerProfile.id'
  );
  assert(
    canViewSeekerProfile(employerUser, targetSeeker, verifiedEmployer),
    'canViewSeekerProfile allows verified employer'
  );
  assert(canViewSeekerProfile(adminUser, targetSeeker), 'canViewSeekerProfile allows PESO admin');

  // 3. Runtime React StrictMode check for logout cache purge
  const mounted = await mountWithProvider(StrictAppProvider, useCombined);
  try {
    const sampleApp: Application = {
      id: 'app-wp13-1',
      jobId: 'job-wp13-1',
      jobSeekerId: targetSeeker.id,
      employerId: verifiedEmployer.id,
      applicantName: 'JUAN DELA CRUZ',
      jobTitle: 'Cashier',
      resumeId: 'resume-1',
      currentStatus: 'submitted',
      appliedDate: '2026-12-01T00:00:00.000Z',
      matchResult: {
        jobId: 'job-wp13-1',
        jobSeekerId: targetSeeker.id,
        overallMatch: 80,
        outcome: 'QUALIFIED',
        educationMatchScore: 80,
        degreeAlignmentScore: 80,
        skillsMatchScore: 80,
        experienceMatchScore: 80,
        certificationsMatchScore: 80,
        matchedReasons: [],
        missingQualifications: [],
        decisionReason: 'Qualified',
      },
      statusHistory: [],
    };

    await mounted.act(async () => {
      mounted.getApi().auth.setUsers([seekerOwnerUser]);
      mounted.getApi().dir.setJobSeekers([targetSeeker]);
      mounted.getApi().jobs.setApplications([sampleApp]);
      mounted.getApi().jobs.scheduleInterview({
        applicationId: sampleApp.id,
        jobId: sampleApp.jobId,
        jobSeekerId: targetSeeker.id,
        employerId: verifiedEmployer.id,
        applicantName: 'JUAN DELA CRUZ',
        jobTitle: 'Cashier',
        companyName: 'ROXAS CO',
        date: '2026-12-15',
        time: '10:00 AM',
        interviewType: 'in_person',
        locationOrLink: 'ROXAS OFFICE',
        contactPerson: 'HR MANAGER',
      });
      mounted.getApi().auth.setCurrentUser(seekerOwnerUser);
    });

    assert(
      mounted.getApi().dir.jobSeekers.length === 1 &&
        mounted.getApi().jobs.applications.length === 1 &&
        mounted.getApi().jobs.interviews.length === 1,
      'Pre-logout private collections are populated in state'
    );

    await mounted.act(async () => {
      mounted.getApi().auth.logout();
    });

    assert(
      mounted.getApi().auth.currentUser === null &&
        mounted.getApi().dir.jobSeekers.length === 0 &&
        mounted.getApi().jobs.applications.length === 0 &&
        mounted.getApi().jobs.interviews.length === 0,
      'logout() clears currentUser, jobSeekers, applications, and interviews from React state'
    );
    assert(
      storageAdapter.getStoredJobSeekers([]).length === 0 &&
        storageAdapter.getStoredApplications([]).length === 0 &&
        storageAdapter.getStoredInterviews([]).length === 0,
      'logout() clears jobSeekers, applications, and interviews from localStorage'
    );
  } finally {
    await mounted.unmount();
  }

  console.log(`\n--- WP-13 Verification Summary: ${passed}/${total} tests passed ---`);
  if (passed !== total) {
    process.exit(1);
  }
}

run();
