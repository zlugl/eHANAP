import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Check,
  ChevronDown,
  FileUp,
  Loader2,
  LogOut,
  Pencil,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { markProfileCompletedInStorage } from '../../utils/routeGuards';
import { getSeekerProfileCompleteness } from '../../utils/seekerProfileCompleteness';
import {
  ExtractedResumePayload,
  formatProperName,
  normalizeCivilStatus,
  normalizeSex,
  normalizeEducationalAttainment,
  normalizeBarangay,
  computeAgeFromDob,
} from '../../utils/resumeExtractorCore';
import { parseResumeFile } from '../../utils/resumeParser';
import { ROXAS_BARANGAYS } from '../../constants';
import { CourseAutocompleteInput } from '../../components/common/CourseAutocompleteInput';
import { JobSeekerProfile } from '../../types';
import { distributeExtractedSkills } from './wizard';

interface SeekerProfileSetupWizardProps {
  onComplete: (view: string, params?: any) => void;
  onNavigate: (view: string, params?: any) => void;
}

const EDUCATION_OPTIONS = [
  'College Graduate',
  'Undergraduate',
  'Senior High School',
  'High School Graduate',
  'Vocational / TESDA',
  'Out-of-School Youth',
];

const JOB_TYPE_OPTIONS = [
  'Full-time',
  'Part-time',
  'Contract',
  'Temporary',
  'Internship',
];

const EXPERIENCE_LEVEL_OPTIONS = [
  'Internship',
  'Entry level',
  'Associate',
  'Mid-Senior level',
  'Supervisory / Lead',
  'Managerial / Executive',
];

const WORK_MODEL_OPTIONS = ['On-site', 'Hybrid', 'Remote'];

const COMMON_ROXAS_ROLES = [
  'Service Crew',
  'Cashier',
  'Kitchen Staff',
  'Sales Associate',
  'Delivery Rider / Driver',
  'Admin Assistant',
  'Accountant / Bookkeeper',
  'Office Clerk',
  'Customer Service',
  'IT / Software Developer',
  'Graphic Designer',
  'HR Staff',
  'Barista',
  'Waitstaff',
  'Housekeeping',
];

type WizardScreen = 1 | 2 | 3 | 4 | 5 | 6;

const normalizePhoneDigits = (raw: string): string => {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('63') && digits.length >= 12) return digits.slice(2, 12);
  if (digits.startsWith('0') && digits.length >= 11) return digits.slice(1, 11);
  return digits.slice(0, 10);
};

export const SeekerProfileSetupWizard: React.FC<SeekerProfileSetupWizardProps> = ({
  onComplete,
}) => {
  const {
    currentUser,
    currentSeekerProfile,
    jobPosts,
    updateJobSeekerProfile,
    addNotification,
    showToast,
    logout,
  } = useApp();

  // Active screen (1 = Profile, 2..5 = 1/4..4/4 Preferences, 6 = Notification Access)
  const [screen, setScreen] = useState<WizardScreen>(1);
  const [showResumeSubView, setShowResumeSubView] = useState(false);
  const [showOptionalDetails, setShowOptionalDetails] = useState(false);

  // Photo state (strictly blank unless user uploads)
  const [profilePicture, setProfilePicture] = useState<string>(
    currentSeekerProfile?.profilePicture || ''
  );
  const [photoError, setPhotoError] = useState(false);
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  // Resume auto-fill state
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [activeFileName, setActiveFileName] = useState('');
  const [uploadedResumeObj, setUploadedResumeObj] = useState<any>(null);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

  // Screen 1 — Personal & Education fields
  const [firstName, setFirstName] = useState(currentSeekerProfile?.firstName || '');
  const [middleName, setMiddleName] = useState(currentSeekerProfile?.middleName || '');
  const [lastName, setLastName] = useState(currentSeekerProfile?.lastName || '');
  const [phoneDigits, setPhoneDigits] = useState(
    normalizePhoneDigits(currentSeekerProfile?.contactNumber || '')
  );
  const [sex, setSex] = useState(currentSeekerProfile?.sex || '');
  const [barangay, setBarangay] = useState(currentSeekerProfile?.barangay || '');
  const [educationalAttainment, setEducationalAttainment] = useState(
    currentSeekerProfile?.educationalAttainment || ''
  );
  const [dateOfBirth, setDateOfBirth] = useState(currentSeekerProfile?.dateOfBirth || '');
  const [civilStatus, setCivilStatus] = useState(currentSeekerProfile?.civilStatus || '');
  const [primaryDegree, setPrimaryDegree] = useState(currentSeekerProfile?.primaryDegree || '');

  // Extracted resume extras (preserved silently when auto-filled)
  const [professionalSummary, setProfessionalSummary] = useState(
    currentSeekerProfile?.professionalSummary || ''
  );
  const [workExperience, setWorkExperience] = useState<any[]>(
    currentSeekerProfile?.workExperience || []
  );
  const [extractedCertifications, setExtractedCertifications] = useState<any[]>(
    currentSeekerProfile?.certifications || []
  );
  const [extractedSkills, setExtractedSkills] = useState<{
    trade: string[];
    admin: string[];
    service: string[];
    sales: string[];
    it: string[];
    soft: string[];
  }>({
    trade: currentSeekerProfile?.tradeSkills || [],
    admin: currentSeekerProfile?.administrativeSkills || [],
    service: currentSeekerProfile?.serviceHospitalitySkills || [],
    sales: currentSeekerProfile?.salesCustomerSkills || [],
    it: currentSeekerProfile?.itCreativeSkills || currentSeekerProfile?.technicalSkills || [],
    soft: currentSeekerProfile?.softSkills || [],
  });

  // Screens 2–5 — Preferences
  const existingPrefs: any = currentSeekerProfile?.jobPreferences || {};
  const [selectedJobTypes, setSelectedJobTypes] = useState<string[]>(
    Array.isArray(existingPrefs.employmentTypes) ? existingPrefs.employmentTypes : []
  );
  const [selectedExperienceLevels, setSelectedExperienceLevels] = useState<string[]>(
    Array.isArray(existingPrefs.experienceLevels) ? existingPrefs.experienceLevels : []
  );
  const [selectedWorkModels, setSelectedWorkModels] = useState<string[]>(
    Array.isArray(existingPrefs.workModels) ? existingPrefs.workModels : []
  );
  const [selectedJobTitles, setSelectedJobTitles] = useState<string[]>(
    Array.isArray(existingPrefs.categories) ? existingPrefs.categories : []
  );
  const [titleSearch, setTitleSearch] = useState('');

  // Submission state
  const [isSaving, setIsSaving] = useState(false);

  // Merge live Roxas job post titles with common local roles
  const availableJobTitles = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const addUnique = (val: string) => {
      const trimmed = val.trim();
      if (!trimmed) return;
      const key = trimmed.toLowerCase();
      if (seen.has(key)) return;
      seen.add(key);
      list.push(trimmed);
    };
    (jobPosts || []).forEach((jp) => {
      if (jp.status === 'active' || jp.status === 'open') {
        if (jp.title) addUnique(jp.title);
      }
    });
    COMMON_ROXAS_ROLES.forEach(addUnique);
    selectedJobTitles.forEach(addUnique);
    return list;
  }, [jobPosts, selectedJobTitles]);

  const filteredJobTitles = useMemo(() => {
    const q = titleSearch.trim().toLowerCase();
    if (!q) return availableJobTitles;
    return availableJobTitles.filter((t) => t.toLowerCase().includes(q));
  }, [availableJobTitles, titleSearch]);

  const canAddCustomTitle = useMemo(() => {
    const q = titleSearch.trim();
    if (!q) return false;
    return !availableJobTitles.some((t) => t.toLowerCase() === q.toLowerCase());
  }, [availableJobTitles, titleSearch]);

  const toggleItem = (
    value: string,
    list: string[],
    setter: React.Dispatch<React.SetStateAction<string[]>>
  ) => {
    setter(list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);
  };

  // Photo upload handler
  const handleAvatarFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast({
        type: 'alert',
        title: 'Image Too Large',
        message: 'Please choose an image file under 5MB.',
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setProfilePicture(reader.result as string);
      setPhotoError(false);
    };
    reader.readAsDataURL(file);
  };

  // Resume upload & AI extraction handler
  const handleResumeUpload = async (file: File) => {
    setIsProcessingFile(true);
    setActiveFileName(file.name);
    try {
      const extracted: ExtractedResumePayload = await parseResumeFile(file);

      const cleanFirst = formatProperName(extracted.firstName);
      const cleanMiddle = formatProperName(extracted.middleName);
      const cleanLast = formatProperName(extracted.lastName);
      const normSex = normalizeSex(extracted.sex);
      const normBrgy = normalizeBarangay(extracted.barangay, extracted.address);
      const normEdu = normalizeEducationalAttainment(
        extracted.educationalAttainment,
        extracted.primaryDegree
      );
      const normCivil = normalizeCivilStatus(extracted.civilStatus);

      if (cleanFirst) setFirstName(cleanFirst.toUpperCase());
      if (cleanMiddle) setMiddleName(cleanMiddle.toUpperCase());
      if (cleanLast) setLastName(cleanLast.toUpperCase());
      if (extracted.contactNumber) {
        setPhoneDigits(normalizePhoneDigits(extracted.contactNumber));
      }
      if (normSex) setSex(normSex);
      if (normBrgy) setBarangay(normBrgy);
      if (normEdu) setEducationalAttainment(normEdu);
      if (extracted.dateOfBirth) setDateOfBirth(extracted.dateOfBirth.trim());
      if (normCivil) setCivilStatus(normCivil);
      if (extracted.primaryDegree) setPrimaryDegree(extracted.primaryDegree.toUpperCase());
      if (extracted.professionalSummary) setProfessionalSummary(extracted.professionalSummary);
      if (Array.isArray(extracted.workExperience) && extracted.workExperience.length > 0) {
        setWorkExperience(extracted.workExperience);
      }
      if (Array.isArray(extracted.certifications) && extracted.certifications.length > 0) {
        setExtractedCertifications(extracted.certifications);
      }

      const rawSkills = [
        ...(extracted.tradeSkills || []),
        ...(extracted.administrativeSkills || []),
        ...(extracted.serviceHospitalitySkills || []),
        ...(extracted.salesCustomerSkills || []),
        ...(extracted.itCreativeSkills || []),
        ...(extracted.technicalSkills || []),
        ...(extracted.softSkills || []),
      ];
      if (rawSkills.length > 0) {
        const distributed = distributeExtractedSkills(extracted);
        setExtractedSkills({
          trade: distributed.tradeSkills || [],
          admin: distributed.adminSkills || [],
          service: distributed.serviceSkills || [],
          sales: distributed.salesSkills || [],
          it: distributed.itSkills || [],
          soft: distributed.softSkills || [],
        });
      }

      setUploadedResumeObj({
        id: `res_${Date.now()}`,
        fileName: file.name,
        fileSize: `${(file.size / 1024).toFixed(1)} KB`,
        uploadedAt: new Date().toISOString(),
        isActive: true,
      });

      showToast({
        type: 'success',
        title: 'Resume Extracted',
        message: 'We pre-filled your profile details. Please review and continue.',
      });
      setShowResumeSubView(false);
    } catch (err: any) {
      showToast({
        type: 'alert',
        title: 'Could Not Parse File',
        message: err?.message || 'Please fill in your details manually.',
      });
    } finally {
      setIsProcessingFile(false);
    }
  };

  // Validate Screen 1
  const canProceedScreen1 =
    firstName.trim().length > 0 &&
    lastName.trim().length > 0 &&
    phoneDigits.length >= 10 &&
    barangay.trim().length > 0 &&
    educationalAttainment.trim().length > 0;

  // Final persistence on Screen 6
  const handleFinishOnboarding = async (requestNotificationPermission: boolean) => {
    if (isSaving) return;
    setIsSaving(true);

    try {
      if (
        requestNotificationPermission &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'default'
      ) {
        try {
          await Notification.requestPermission();
        } catch {
          // Ignore browser permission errors
        }
      }

      const formattedPhone = phoneDigits ? `+63${phoneDigits}` : '';
      const computedAge = dateOfBirth ? Number(computeAgeFromDob(dateOfBirth)) || undefined : undefined;
      const fullNameCombined = [firstName.trim(), middleName.trim(), lastName.trim()]
        .filter(Boolean)
        .join(' ')
        .toUpperCase();

      const payload: Partial<JobSeekerProfile> & Record<string, any> = {
        firstName: firstName.trim().toUpperCase(),
        middleName: middleName.trim().toUpperCase(),
        lastName: lastName.trim().toUpperCase(),
        fullName: fullNameCombined,
        contactNumber: formattedPhone,
        email: currentSeekerProfile?.email || currentUser?.email || '',
        sex: sex || undefined,
        barangay: barangay.trim(),
        municipality: 'Roxas',
        address: barangay ? `Brgy. ${barangay}, Roxas, Oriental Mindoro` : 'Roxas, Oriental Mindoro',
        educationalAttainment: educationalAttainment.trim(),
        primaryDegree: primaryDegree.trim().toUpperCase(),
        dateOfBirth: dateOfBirth || undefined,
        age: computedAge,
        civilStatus: civilStatus || undefined,
        profilePicture: profilePicture || '',
        professionalSummary: professionalSummary || undefined,
        workExperience: workExperience.length > 0 ? workExperience : currentSeekerProfile?.workExperience || [],
        certifications:
          extractedCertifications.length > 0
            ? extractedCertifications
            : currentSeekerProfile?.certifications || [],
        tradeSkills: extractedSkills.trade,
        administrativeSkills: extractedSkills.admin,
        serviceHospitalitySkills: extractedSkills.service,
        salesCustomerSkills: extractedSkills.sales,
        itCreativeSkills: extractedSkills.it,
        technicalSkills: extractedSkills.it,
        softSkills: extractedSkills.soft,
        resumes: uploadedResumeObj
          ? [uploadedResumeObj, ...(currentSeekerProfile?.resumes || [])]
          : currentSeekerProfile?.resumes || [],
        jobSeekingStatus: 'actively_looking',
        jobPreferences: {
          ...(currentSeekerProfile?.jobPreferences || {}),
          employmentTypes: selectedJobTypes,
          experienceLevels: selectedExperienceLevels,
          workModels: selectedWorkModels,
          categories: selectedJobTitles,
          locations: barangay ? [barangay, 'Roxas, Oriental Mindoro'] : ['Roxas, Oriental Mindoro'],
        },
        isProfileCompleted: true,
      };

      const targetId = currentSeekerProfile?.id || currentUser?.id;
      if (targetId) {
        await updateJobSeekerProfile(targetId, payload);
        markProfileCompletedInStorage([targetId, currentUser?.id, currentUser?.email], 'job_seeker');
      }

      if (currentUser?.id) {
        const completeness = getSeekerProfileCompleteness(payload, Boolean(activeFileName));
        addNotification({
          userId: currentUser.id,
          type: 'system',
          title: "Welcome to eHANAP Roxas — glad you're here!",
          message: completeness.isComplete
            ? 'Thanks for joining and completing your profile! Explore matched vacancies across Roxas, Oriental Mindoro.'
            : `We're happy to have you on board! You can start exploring early matches now—finish setting up your profile (add your ${completeness.missingSummary}) to get sharper job matches in Roxas, Oriental Mindoro.`,
          actionUrl: completeness.isComplete ? 'jobs' : 'seeker-profile',
        });
      }

      showToast({
        type: 'success',
        title: "Welcome to eHANAP Roxas!",
        message: 'Showing your initial local vacancy matches.',
      });

      onComplete('seeker-dashboard');
    } catch (err: any) {
      showToast({
        type: 'alert',
        title: 'Save Failed',
        message: err?.message || 'Could not save your profile. Please try again.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Progress bar helper for screens 2–5
  const preferenceStepIndex = screen >= 2 && screen <= 5 ? screen - 1 : 0;
  const preferencePercent = preferenceStepIndex * 25;

  // Shared outer container: crisp white on mobile, cool slate-50 + centered card on desktop
  return (
    <div className="min-h-screen w-full bg-white dark:bg-slate-950 md:bg-slate-50 md:dark:bg-slate-950 flex flex-col md:items-center md:justify-center md:py-8 md:px-4">
      <div className="w-full flex-1 md:flex-none md:max-w-lg bg-white dark:bg-slate-900 md:rounded-3xl md:border md:border-slate-200/80 md:dark:border-white/10 md:shadow-sm flex flex-col min-h-screen md:min-h-[680px] overflow-hidden">
        {/* ==================== RESUME UPLOAD SUB-VIEW ==================== */}
        {showResumeSubView ? (
          <div className="flex flex-col flex-1">
            <header className="flex items-center justify-between px-5 pt-5 pb-3">
              <button
                type="button"
                onClick={() => setShowResumeSubView(false)}
                className="w-11 h-11 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15 transition-colors"
                aria-label="Back to profile form"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <span className="text-sm font-semibold text-slate-500 dark:text-slate-400">
                Auto-fill Profile
              </span>
              <div className="w-11" />
            </header>

            <div className="flex-1 px-6 py-4 flex flex-col justify-center">
              <div className="text-center mb-8">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Upload Resume / Bio-data
                </h1>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  Upload a PDF or DOCX resume to automatically extract your personal details, education, and skills.
                </p>
              </div>

              <input
                ref={resumeInputRef}
                type="file"
                accept=".pdf,.doc,.docx"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleResumeUpload(f);
                }}
              />

              <button
                type="button"
                disabled={isProcessingFile}
                onClick={() => resumeInputRef.current?.click()}
                className="w-full rounded-2xl border-2 border-dashed border-slate-200 dark:border-white/15 bg-slate-50/70 dark:bg-white/[0.03] hover:border-[#0B5FFF] hover:bg-blue-50/40 dark:hover:bg-blue-500/10 p-8 flex flex-col items-center justify-center gap-3 transition-colors"
              >
                <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#0B5FFF] dark:text-blue-400 flex items-center justify-center">
                  {isProcessingFile ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <FileUp className="w-7 h-7" />
                  )}
                </div>
                <div className="text-center">
                  <p className="text-base font-semibold text-slate-900 dark:text-white">
                    {isProcessingFile
                      ? `Extracting ${activeFileName || 'file'}...`
                      : 'Tap to choose PDF or DOCX'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Maximum file size 5MB · Processed securely
                  </p>
                </div>
              </button>
            </div>

            <div className="sticky bottom-0 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-white/10 px-6 py-4">
              <button
                type="button"
                onClick={() => setShowResumeSubView(false)}
                className="w-full min-h-[52px] rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-base hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
              >
                Skip & Fill Manually
              </button>
            </div>
          </div>
        ) : screen === 1 ? (
          /* ==================== SCREEN 1: COMPLETE YOUR PROFILE ==================== */
          <div className="flex flex-col flex-1">
            <header className="flex items-center justify-between px-5 pt-5 pb-2">
              <button
                type="button"
                onClick={() => logout()}
                className="w-11 h-11 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15 transition-colors"
                aria-label="Back and sign out"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => logout()}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white min-h-[44px] px-2 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-6 pb-8">
              <div className="text-center mt-2 mb-6">
                <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Complete Your Profile
                </h1>
                <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-sm mx-auto">
                  Your details are protected under RA 10173 and used only to match you with verified Roxas PESO employers.
                </p>
              </div>

              {/* Blank clean-slate circular photo uploader */}
              <div className="flex flex-col items-center mb-5">
                <div className="relative">
                  <div className="w-24 h-24 rounded-full bg-slate-100 border border-slate-200 dark:bg-white/10 dark:border-white/15 overflow-hidden">
                    {profilePicture && !photoError ? (
                      <img
                        src={profilePicture}
                        alt="Profile"
                        onError={() => setPhotoError(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </div>
                  <input
                    ref={photoInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleAvatarFileUpload}
                  />
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] flex items-center justify-center shadow-md border-2 border-white dark:border-slate-900 transition-colors"
                    aria-label="Upload profile photo"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                </div>
                {profilePicture && !photoError && (
                  <button
                    type="button"
                    onClick={() => {
                      setProfilePicture('');
                      setPhotoError(false);
                    }}
                    className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    Remove photo
                  </button>
                )}

                {/* Compact one-tap resume auto-fill pill */}
                <button
                  type="button"
                  onClick={() => setShowResumeSubView(true)}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 text-xs font-semibold hover:bg-blue-100 dark:hover:bg-blue-500/25 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Have a resume or bio-data? Auto-fill from file →
                </button>
              </div>

              {/* Single-column form */}
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    First Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value.toUpperCase())}
                    placeholder="JUAN"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Last Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value.toUpperCase())}
                    placeholder="DELA CRUZ"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Middle Name / Initial{' '}
                    <span className="text-xs font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value.toUpperCase())}
                    placeholder="SANTOS"
                    className="w-full min-h-[48px] px-4 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Phone Number <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center min-h-[48px] rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus-within:border-[#0B5FFF] focus-within:bg-white dark:focus-within:bg-slate-900 overflow-hidden transition-colors">
                    <span className="pl-4 pr-3 text-base font-semibold text-slate-600 dark:text-slate-300 border-r border-slate-200 dark:border-white/10 select-none">
                      +63
                    </span>
                    <input
                      type="tel"
                      inputMode="numeric"
                      value={phoneDigits}
                      onChange={(e) => setPhoneDigits(normalizePhoneDigits(e.target.value))}
                      placeholder="912 345 6789"
                      className="flex-1 min-h-[48px] px-3 bg-transparent text-base text-slate-900 dark:text-white placeholder:text-slate-400 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Sex / Gender
                  </label>
                  <div className="relative">
                    <select
                      value={sex}
                      onChange={(e) => setSex(e.target.value)}
                      className="w-full min-h-[48px] px-4 pr-10 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white outline-none appearance-none transition-colors"
                    >
                      <option value="">Select</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Barangay (Roxas, Oriental Mindoro) <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <select
                      value={barangay}
                      onChange={(e) => setBarangay(e.target.value)}
                      className="w-full min-h-[48px] px-4 pr-10 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white outline-none appearance-none transition-colors"
                    >
                      <option value="">Select Barangay</option>
                      {ROXAS_BARANGAYS.map((b) => (
                        <option key={b} value={b}>
                          Brgy. {b}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                    Educational Attainment <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <select
                      value={educationalAttainment}
                      onChange={(e) => setEducationalAttainment(e.target.value)}
                      className="w-full min-h-[48px] px-4 pr-10 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white outline-none appearance-none transition-colors"
                    >
                      <option value="">Select Educational Attainment</option>
                      {EDUCATION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                {/* Collapsible optional details */}
                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => setShowOptionalDetails((prev) => !prev)}
                    className="text-sm font-medium text-[#0B5FFF] dark:text-blue-400 hover:underline min-h-[44px] inline-flex items-center gap-1"
                  >
                    {showOptionalDetails
                      ? '− Hide optional details'
                      : '+ Add birthdate, civil status & course/strand (optional)'}
                  </button>

                  {showOptionalDetails && (
                    <div className="mt-3 space-y-4 pt-3 border-t border-slate-100 dark:border-white/10">
                      <div>
                        <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                          Date of Birth
                        </label>
                        <input
                          type="date"
                          value={dateOfBirth}
                          onChange={(e) => setDateOfBirth(e.target.value)}
                          className="w-full min-h-[48px] px-4 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white outline-none transition-colors"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-slate-800 dark:text-slate-200 mb-1.5">
                          Civil Status
                        </label>
                        <div className="relative">
                          <select
                            value={civilStatus}
                            onChange={(e) => setCivilStatus(e.target.value)}
                            className="w-full min-h-[48px] px-4 pr-10 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white outline-none appearance-none transition-colors"
                          >
                            <option value="">Select</option>
                            <option value="Single">Single</option>
                            <option value="Married">Married</option>
                            <option value="Widowed">Widowed</option>
                            <option value="Separated">Separated</option>
                          </select>
                          <ChevronDown className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>
                      </div>

                      <div>
                        <CourseAutocompleteInput
                          label="Course / Strand / Specialization"
                          value={primaryDegree}
                          onChange={setPrimaryDegree}
                          educationLevel={educationalAttainment}
                          placeholder="E.G. BS COMPUTER SCIENCE / ABM / COOKERY NC II"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Sticky full-width pill CTA */}
            <div className="sticky bottom-0 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-white/10 px-6 py-4">
              <button
                type="button"
                disabled={!canProceedScreen1}
                onClick={() => setScreen(2)}
                className="w-full min-h-[52px] rounded-full bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-45 disabled:cursor-not-allowed text-[#FFFFFF] font-semibold text-base transition-colors"
              >
                Complete Profile
              </button>
            </div>
          </div>
        ) : screen >= 2 && screen <= 5 ? (
          /* ==================== SCREENS 2–5: 4-STEP JOB PREFERENCES ==================== */
          <div className="flex flex-col flex-1">
            <header className="flex items-center gap-3 px-5 pt-5 pb-3">
              <button
                type="button"
                onClick={() => setScreen((screen - 1) as WizardScreen)}
                className="w-11 h-11 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15 transition-colors shrink-0"
                aria-label="Go back"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>

              <div className="flex-1 h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#0B5FFF] dark:bg-[#2563EB] transition-all duration-300"
                  style={{ width: `${preferencePercent}%` }}
                />
              </div>

              <span className="text-sm font-semibold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                {preferenceStepIndex}/4
              </span>
            </header>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {screen === 2 && (
                <>
                  <div className="text-center mb-6">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      What Type of Job Are You Interested In?
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      Select one or more employment types
                    </p>
                  </div>

                  <div className="space-y-3">
                    {JOB_TYPE_OPTIONS.map((opt) => {
                      const active = selectedJobTypes.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleItem(opt, selectedJobTypes, setSelectedJobTypes)}
                          className={`w-full min-h-[56px] px-4 rounded-2xl border flex items-center justify-between text-left transition-colors ${
                            active
                              ? 'border-[#0B5FFF] bg-blue-50/60 dark:bg-blue-500/15 dark:border-blue-500'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          <span className="text-base font-medium text-slate-900 dark:text-white">
                            {opt}
                          </span>
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors ${
                              active
                                ? 'bg-[#0B5FFF] border-[#0B5FFF] text-[#FFFFFF]'
                                : 'border-slate-300 dark:border-slate-600 bg-transparent'
                            }`}
                          >
                            {active && <Check className="w-4 h-4 stroke-[2.5]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {screen === 3 && (
                <>
                  <div className="text-center mb-6">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      What is Your Level of Experience?
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      Select all levels that apply to you
                    </p>
                  </div>

                  <div className="space-y-3">
                    {EXPERIENCE_LEVEL_OPTIONS.map((opt) => {
                      const active = selectedExperienceLevels.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            toggleItem(opt, selectedExperienceLevels, setSelectedExperienceLevels)
                          }
                          className={`w-full min-h-[56px] px-4 rounded-2xl border flex items-center justify-between text-left transition-colors ${
                            active
                              ? 'border-[#0B5FFF] bg-blue-50/60 dark:bg-blue-500/15 dark:border-blue-500'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          <span className="text-base font-medium text-slate-900 dark:text-white">
                            {opt}
                          </span>
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors ${
                              active
                                ? 'bg-[#0B5FFF] border-[#0B5FFF] text-[#FFFFFF]'
                                : 'border-slate-300 dark:border-slate-600 bg-transparent'
                            }`}
                          >
                            {active && <Check className="w-4 h-4 stroke-[2.5]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {screen === 4 && (
                <>
                  <div className="text-center mb-6">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Preferred Working Model
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      Your ideal work structure
                    </p>
                  </div>

                  <div className="space-y-3">
                    {WORK_MODEL_OPTIONS.map((opt) => {
                      const active = selectedWorkModels.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() =>
                            toggleItem(opt, selectedWorkModels, setSelectedWorkModels)
                          }
                          className={`w-full min-h-[56px] px-4 rounded-2xl border flex items-center justify-between text-left transition-colors ${
                            active
                              ? 'border-[#0B5FFF] bg-blue-50/60 dark:bg-blue-500/15 dark:border-blue-500'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          <span className="text-base font-medium text-slate-900 dark:text-white">
                            {opt}
                          </span>
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center border transition-colors ${
                              active
                                ? 'bg-[#0B5FFF] border-[#0B5FFF] text-[#FFFFFF]'
                                : 'border-slate-300 dark:border-slate-600 bg-transparent'
                            }`}
                          >
                            {active && <Check className="w-4 h-4 stroke-[2.5]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {screen === 5 && (
                <>
                  <div className="text-center mb-5">
                    <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                      What Job Title Are You Seeking?
                    </h1>
                    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
                      Choose roles in Roxas or add your own
                    </p>
                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                      Not sure yet? Skip this step—we&apos;ll start recommending roles based on your course and background.
                    </p>
                  </div>

                  {/* Soft-gray search input */}
                  <div className="relative mb-4">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={titleSearch}
                      onChange={(e) => setTitleSearch(e.target.value)}
                      placeholder="Search or add a job title..."
                      className="w-full min-h-[48px] pl-10 pr-10 rounded-xl bg-slate-100/80 dark:bg-slate-800/80 border border-transparent focus:border-[#0B5FFF] focus:bg-white dark:focus:bg-slate-900 text-base text-slate-900 dark:text-white placeholder:text-slate-400 outline-none transition-colors"
                    />
                    {titleSearch && (
                      <button
                        type="button"
                        onClick={() => setTitleSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                        aria-label="Clear search"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {canAddCustomTitle && (
                    <button
                      type="button"
                      onClick={() => {
                        const custom = titleSearch.trim();
                        if (custom && !selectedJobTitles.includes(custom)) {
                          setSelectedJobTitles([...selectedJobTitles, custom]);
                        }
                        setTitleSearch('');
                      }}
                      className="w-full mb-3 min-h-[48px] px-4 rounded-2xl border border-dashed border-[#0B5FFF] bg-blue-50/50 dark:bg-blue-500/10 text-[#1D4ED8] dark:text-blue-300 font-semibold text-sm flex items-center gap-2 hover:bg-blue-50 dark:hover:bg-blue-500/20 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Add &ldquo;{titleSearch.trim()}&rdquo;
                    </button>
                  )}

                  <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1 [scrollbar-width:thin] [scrollbar-color:#cbd5e1_transparent] dark:[scrollbar-color:#334155_transparent]">
                    {[...filteredJobTitles]
                      .sort((a, b) => {
                        const courseLower = (primaryDegree || '').toLowerCase();
                        if (!courseLower) return 0;
                        const tokens = courseLower
                          .split(/[\s,/()-]+/)
                          .filter((t) => t.length >= 3 && !['bachelor', 'science', 'arts', 'major', 'bsba', 'bs'].includes(t));
                        const scoreTitle = (title: string) => {
                          const tl = title.toLowerCase();
                          if (tokens.some((tok) => tl.includes(tok))) return 2;
                          if (
                            courseLower.includes('market') &&
                            /(sales|marketing|retail|supervisor|customer|admin|clerk|cashier|office|brand|social|account|promoter)/i.test(tl)
                          ) {
                            return 1;
                          }
                          if (
                            (courseLower.includes('computer') || courseLower.includes('information') || courseLower.includes('it')) &&
                            /(developer|software|it|tech|support|data|encoder|system|web)/i.test(tl)
                          ) {
                            return 1;
                          }
                          if (
                            (courseLower.includes('account') || courseLower.includes('finance') || courseLower.includes('business')) &&
                            /(account|finance|bookkeep|cashier|teller|clerk|admin|audit|office|sales)/i.test(tl)
                          ) {
                            return 1;
                          }
                          return 0;
                        };
                        return scoreTitle(b) - scoreTitle(a);
                      })
                      .map((title) => {
                      const active = selectedJobTitles.includes(title);
                      return (
                        <button
                          key={title}
                          type="button"
                          onClick={() =>
                            toggleItem(title, selectedJobTitles, setSelectedJobTitles)
                          }
                          className={`w-full min-h-[52px] px-4 rounded-2xl border flex items-center justify-between text-left transition-colors ${
                            active
                              ? 'border-[#0B5FFF] bg-blue-50/60 dark:bg-blue-500/15 dark:border-blue-500'
                              : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300 dark:hover:border-white/20'
                          }`}
                        >
                          <span className="text-base font-medium text-slate-900 dark:text-white pr-3">
                            {title}
                          </span>
                          <span
                            className={`w-6 h-6 rounded-md flex items-center justify-center border shrink-0 transition-colors ${
                              active
                                ? 'bg-[#0B5FFF] border-[#0B5FFF] text-[#FFFFFF]'
                                : 'border-slate-300 dark:border-slate-600 bg-transparent'
                            }`}
                          >
                            {active && <Check className="w-4 h-4 stroke-[2.5]" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>

            <div className="sticky bottom-0 bg-white dark:bg-slate-900 border-t border-slate-100 dark:border-white/10 px-6 py-4 space-y-2.5">
              {screen === 5 && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedJobTitles([]);
                    setScreen(6);
                  }}
                  className="w-full min-h-[44px] rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 font-semibold text-sm transition-colors cursor-pointer"
                >
                  Skip for now
                </button>
              )}
              <button
                type="button"
                disabled={
                  (screen === 2 && selectedJobTypes.length === 0) ||
                  (screen === 3 && selectedExperienceLevels.length === 0) ||
                  (screen === 4 && selectedWorkModels.length === 0) ||
                  (screen === 5 && selectedJobTitles.length === 0)
                }
                onClick={() => setScreen((screen + 1) as WizardScreen)}
                className="w-full min-h-[52px] rounded-full bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-45 disabled:cursor-not-allowed text-[#FFFFFF] font-semibold text-base transition-colors cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        ) : (
          /* ==================== SCREEN 6: ENABLE NOTIFICATION ACCESS ==================== */
          <div className="flex flex-col flex-1 justify-between px-6 py-10">
            <div className="flex-1 flex flex-col items-center justify-center text-center">
              <div className="w-24 h-24 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center mb-6">
                <Bell className="w-10 h-10 text-[#0B5FFF] dark:text-blue-400 fill-[#0B5FFF] dark:fill-blue-400" />
              </div>

              <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                Enable Notification Access
              </h1>
              <p className="mt-2.5 text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs">
                Get instant alerts when Roxas PESO employers review your application, invite you for an interview, or post matching vacancies.
              </p>
            </div>

            <div className="space-y-3 pt-6">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleFinishOnboarding(true)}
                className="w-full min-h-[52px] rounded-full bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-[#FFFFFF] font-semibold text-base flex items-center justify-center gap-2 transition-colors"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Saving Profile...
                  </>
                ) : (
                  'Allow Notification'
                )}
              </button>

              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleFinishOnboarding(false)}
                className="w-full min-h-[48px] rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white font-semibold text-sm transition-colors"
              >
                Maybe Later
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
