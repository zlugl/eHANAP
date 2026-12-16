import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Check,
  CheckCircle2,
  Loader2,
  User as UserIcon,
  GraduationCap,
  Briefcase,
  Sparkles,
  Palette,
  FileText,
  MapPin,
  Phone,
  Mail,
  Award,
  ShieldCheck,
  AlertCircle,
  Eye,
  Edit3,
  Upload,
} from 'lucide-react';
import {
  EducationRecord,
  JobSeekerProfile,
  ResumeFile,
  WorkExperienceRecord,
} from '../types';
import { useApp } from '../context/AppContext';
import { useViewportMode } from '../hooks/useViewportMode';
import { evaluateResumeForAts } from '../utils/atsEngine';
import { uploadResumeIdPhotoToSupabase } from '../services/supabaseService';
import { getResumeIdPhotoUrl } from '../utils/resumeSourceHelpers';

export interface ResumeBuilderModalProps {
  isOpen: boolean;
  seeker: JobSeekerProfile | null;
  onClose: () => void;
  onSaved?: (resume: ResumeFile) => void;
}

type BuilderTab = 'personal' | 'education' | 'skills' | 'experience' | 'style';
type TemplateType = 'modern' | 'executive' | 'classic';
type ColorScheme = 'emerald' | 'indigo' | 'slate' | 'crimson' | 'teal';

const EDUCATION_ATTAINMENT_OPTIONS = [
  '',
  'High School / Junior High',
  'Senior High School',
  'Vocational / TESDA Certificate',
  'College Undergraduate',
  'Associate Degree',
  "Bachelor's Degree",
  "Master's Degree",
  'Doctorate Degree',
];

const COLOR_MAP: Record<
  ColorScheme,
  {
    primary: string;
    bg: string;
    border: string;
    badgeBg: string;
    swatch: string;
    label: string;
  }
> = {
  emerald: {
    primary: '#047857',
    bg: '#059669',
    border: '#059669',
    badgeBg: '#ECFDF5',
    swatch: 'bg-emerald-600',
    label: 'Emerald',
  },
  indigo: {
    primary: '#4338CA',
    bg: '#4F46E5',
    border: '#4F46E5',
    badgeBg: '#EEF2FF',
    swatch: 'bg-indigo-600',
    label: 'Indigo',
  },
  slate: {
    primary: '#0F172A',
    bg: '#0F172A',
    border: '#1E293B',
    badgeBg: '#F1F5F9',
    swatch: 'bg-slate-900',
    label: 'Slate',
  },
  crimson: {
    primary: '#BE123C',
    bg: '#E11D48',
    border: '#E11D48',
    badgeBg: '#FFF1F2',
    swatch: 'bg-rose-600',
    label: 'Crimson',
  },
  teal: {
    primary: '#0F766E',
    bg: '#0D9488',
    border: '#0D9488',
    badgeBg: '#F0FDFA',
    swatch: 'bg-teal-600',
    label: 'Teal',
  },
};

export const ResumeBuilderModal: React.FC<ResumeBuilderModalProps> = ({
  isOpen,
  seeker,
  onClose,
  onSaved,
}) => {
  const { updateJobSeekerProfile, showToast } = useApp();
  const { isMobile } = useViewportMode();
  const titleId = useId();

  // Editor navigation & mobile view toggle
  const [activeTab, setActiveTab] = useState<BuilderTab>('personal');
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');

  // Personal & summary state (strictly hydrated from live Supabase profile; blank if unfilled)
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [address, setAddress] = useState('');
  const [barangay, setBarangay] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [headline, setHeadline] = useState('');
  const [professionalSummary, setProfessionalSummary] = useState('');

  // Education state
  const [educationalAttainment, setEducationalAttainment] = useState('');
  const [primaryDegree, setPrimaryDegree] = useState('');
  const [educationList, setEducationList] = useState<EducationRecord[]>([]);

  // Skills state
  const [technicalSkills, setTechnicalSkills] = useState<string[]>([]);
  const [softSkills, setSoftSkills] = useState<string[]>([]);
  const [techSkillInput, setTechSkillInput] = useState('');
  const [softSkillInput, setSoftSkillInput] = useState('');

  // Experience state
  const [experienceList, setExperienceList] = useState<WorkExperienceRecord[]>([]);

  // Style & display options
  const [template, setTemplate] = useState<TemplateType>('modern');
  const [colorScheme, setColorScheme] = useState<ColorScheme>('slate');
  const [showPhoto, setShowPhoto] = useState(true);
  const [showSummary, setShowSummary] = useState(true);
  const [showCertifications, setShowCertifications] = useState(true);

  // 2x2 ID Photo state (PNG/JPG/WEBP uploaded to Supabase Storage)
  const [idPhotoUrl, setIdPhotoUrl] = useState('');
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');
  const photoInputRef = useRef<HTMLInputElement>(null);

  // Submission & validation
  const [validationError, setValidationError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Hydrate strictly from live seeker profile whenever modal opens
  useEffect(() => {
    if (!isOpen || !seeker) return;
    setValidationError('');
    setPhotoError('');
    setActiveTab('personal');
    setMobilePane('edit');

    setIdPhotoUrl(getResumeIdPhotoUrl(seeker));
    setFirstName((seeker.firstName || '').trim());
    setMiddleName((seeker.middleName || '').trim());
    setLastName((seeker.lastName || '').trim());
    setEmail((seeker.email || '').trim());
    setContactNumber((seeker.contactNumber || seeker.phone || '').trim());
    setAddress((seeker.address || '').trim());
    setBarangay((seeker.barangay || '').trim());
    setMunicipality((seeker.municipality || '').trim());
    setHeadline((seeker.jobTitle || seeker.preferredJobTitle || seeker.primaryDegree || '').trim());
    setProfessionalSummary((seeker.professionalSummary || seeker.summary || '').trim());

    setEducationalAttainment((seeker.educationalAttainment || '').trim());
    setPrimaryDegree((seeker.primaryDegree || '').trim());
    setEducationList(Array.isArray(seeker.education) ? seeker.education.map((e) => ({ ...e })) : []);

    setTechnicalSkills(Array.isArray(seeker.technicalSkills) ? [...seeker.technicalSkills] : []);
    setSoftSkills(Array.isArray(seeker.softSkills) ? [...seeker.softSkills] : []);
    setTechSkillInput('');
    setSoftSkillInput('');

    setExperienceList(
      Array.isArray(seeker.workExperience) ? seeker.workExperience.map((x) => ({ ...x })) : []
    );
  }, [isOpen, seeker]);

  // Escape key closes modal cleanly
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  const fullName = useMemo(() => {
    const mid = middleName.trim() ? `${middleName.trim()[0].toUpperCase()}.` : '';
    return [firstName.trim(), mid, lastName.trim()].filter(Boolean).join(' ').trim();
  }, [firstName, middleName, lastName]);

  const locationDisplay = useMemo(() => {
    return [address.trim(), barangay.trim() ? `Brgy. ${barangay.trim()}` : '', municipality.trim()]
      .filter(Boolean)
      .join(', ');
  }, [address, barangay, municipality]);

  if (!isOpen || !seeker) return null;

  const themePalette = COLOR_MAP[colorScheme];

  // 2x2 ID Photo upload handler (PNG, JPG, WEBP -> Supabase Storage)
  const handleIdPhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError('');
    setIsUploadingPhoto(true);
    try {
      const res = await uploadResumeIdPhotoToSupabase(seeker.userId || seeker.id, file);
      if (!res.success || !res.url) {
        setPhotoError(res.error || 'Could not upload 2x2 ID photo.');
        return;
      }
      setIdPhotoUrl(res.url);
      setShowPhoto(true);
      showToast({
        title: '2x2 ID Photo Uploaded',
        message:
          res.storageMode === 'supabase'
            ? 'Uploaded to Supabase Storage. Click "Save Resume" to save with your resume.'
            : '2x2 ID photo attached. Click "Save Resume" to persist with your resume.',
        type: 'success',
      });
    } catch (err: any) {
      setPhotoError(err?.message || 'Failed to upload 2x2 ID photo.');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleRemoveIdPhoto = () => {
    setIdPhotoUrl('');
    setPhotoError('');
  };

  // Skills handlers
  const handleAddTechSkill = () => {
    const clean = techSkillInput.trim();
    if (!clean) return;
    if (!technicalSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setTechnicalSkills((prev) => [...prev, clean]);
    }
    setTechSkillInput('');
  };

  const handleAddSoftSkill = () => {
    const clean = softSkillInput.trim();
    if (!clean) return;
    if (!softSkills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSoftSkills((prev) => [...prev, clean]);
    }
    setSoftSkillInput('');
  };

  // Education CRUD
  const handleAddEducation = () => {
    setEducationList((prev) => [
      ...prev,
      {
        id: `edu-${Date.now()}`,
        degreeCourse: '',
        school: '',
        yearGraduated: new Date().getFullYear(),
        educationalAttainment: educationalAttainment || '',
        honors: '',
      },
    ]);
  };

  const handleUpdateEducation = (idx: number, field: keyof EducationRecord, value: any) => {
    setEducationList((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveEducation = (idx: number) => {
    setEducationList((prev) => prev.filter((_, i) => i !== idx));
  };

  // Experience CRUD
  const handleAddExperience = () => {
    setExperienceList((prev) => [
      ...prev,
      {
        id: `exp-${Date.now()}`,
        position: '',
        company: '',
        startDate: '',
        endDate: '',
        isCurrent: false,
        yearsOfExperience: 1,
        responsibilities: '',
      },
    ]);
  };

  const handleUpdateExperience = (idx: number, field: keyof WorkExperienceRecord, value: any) => {
    setExperienceList((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    );
  };

  const handleRemoveExperience = (idx: number) => {
    setExperienceList((prev) => prev.filter((_, i) => i !== idx));
  };

  // Save & Sync to Supabase
  const handleSaveResume = () => {
    setValidationError('');
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const cleanEmail = email.trim();

    if (!cleanFirst || !cleanLast) {
      setValidationError('Please enter both your First Name and Last Name before saving your resume.');
      setActiveTab('personal');
      setMobilePane('edit');
      return;
    }

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setValidationError('Please enter a valid email address.');
      setActiveTab('personal');
      setMobilePane('edit');
      return;
    }

    setIsSaving(true);
    try {
      const cleanedEducation = educationList
        .filter((e) => e.degreeCourse.trim() || e.school.trim())
        .map((e) => ({
          ...e,
          degreeCourse: e.degreeCourse.trim(),
          school: e.school.trim(),
          educationalAttainment: e.educationalAttainment || educationalAttainment || '',
          honors: (e.honors || '').trim(),
          yearGraduated: Number(e.yearGraduated) || new Date().getFullYear(),
        }));

      const cleanedExperience = experienceList
        .filter((x) => x.position.trim() || x.company.trim())
        .map((x) => ({
          ...x,
          position: x.position.trim(),
          company: x.company.trim(),
          startDate: (x.startDate || '').trim(),
          endDate: x.isCurrent ? 'Present' : (x.endDate || '').trim(),
          yearsOfExperience: Math.max(0, Number(x.yearsOfExperience) || 0),
          responsibilities: (x.responsibilities || '').trim(),
        }));

      const resolvedPrimaryDegree =
        primaryDegree.trim() || cleanedEducation[0]?.degreeCourse || '';
      const resolvedAttainment =
        educationalAttainment.trim() || cleanedEducation[0]?.educationalAttainment || '';
      const totalExpYears = cleanedExperience.reduce(
        (sum, exp) => sum + (Number(exp.yearsOfExperience) || 1),
        0
      );

      const builderResumeId = `res-builder-${seeker.id}`;
      const safeFilePrefix = `${cleanFirst}_${cleanLast}`.replace(/[^a-zA-Z0-9_-]+/g, '_');
      const generatedFileName = `${safeFilePrefix}_eHANAP_Resume.pdf`;

      const atsResult = evaluateResumeForAts({
        fileName: generatedFileName,
        fileType: 'pdf',
        firstName: cleanFirst,
        lastName: cleanLast,
        email: cleanEmail,
        contactNumber: contactNumber.trim(),
        address: address.trim(),
        municipality: municipality.trim(),
        professionalSummary: professionalSummary.trim(),
        extractedEducation: resolvedAttainment,
        extractedDegree: resolvedPrimaryDegree,
        extractedSkills: Array.from(new Set([...technicalSkills, ...softSkills])),
        extractedExperienceYears: totalExpYears,
        education: cleanedEducation,
        workExperience: cleanedExperience,
        certifications: seeker.certifications || [],
      });

      const builderResume: ResumeFile = {
        id: builderResumeId,
        fileName: generatedFileName,
        fileSize: 'Generated Profile Resume',
        fileType: 'pdf',
        uploadedAt: new Date().toISOString(),
        validationStatus: 'validated',
        candidateName: fullName,
        firstName: cleanFirst,
        middleName: middleName.trim(),
        lastName: cleanLast,
        extractedSkills: Array.from(new Set([...technicalSkills, ...softSkills])),
        extractedEducation: resolvedAttainment,
        extractedDegree: resolvedPrimaryDegree,
        extractedExperienceYears: totalExpYears,
        atsScore: atsResult.score,
        atsResult,
        idPhotoUrl: idPhotoUrl.trim(),
        source: 'builder',
        isPrimary: true,
        isDefault: true,
      };

      // Preserve uploaded resume files while upserting the builder resume entry
      const existingOthers = (seeker.resumes || [])
        .filter((r) => r.id !== builderResumeId)
        .map((r) => ({ ...r, isPrimary: false, isDefault: false }));

      const updatedResumes = [builderResume, ...existingOthers];

      updateJobSeekerProfile(seeker.id, {
        firstName: cleanFirst,
        middleName: middleName.trim(),
        lastName: cleanLast,
        email: cleanEmail || seeker.email,
        contactNumber: contactNumber.trim(),
        phone: contactNumber.trim(),
        address: address.trim(),
        barangay: barangay.trim(),
        municipality: municipality.trim(),
        ...(idPhotoUrl.trim() ? { profilePicture: idPhotoUrl.trim() } : {}),
        jobTitle: headline.trim(),
        preferredJobTitle: headline.trim(),
        professionalSummary: professionalSummary.trim(),
        summary: professionalSummary.trim(),
        educationalAttainment: resolvedAttainment,
        primaryDegree: resolvedPrimaryDegree,
        education: cleanedEducation,
        workExperience: cleanedExperience,
        technicalSkills,
        softSkills,
        yearsOfExperience: totalExpYears,
        resumes: updatedResumes,
        activeResumeId: builderResumeId,
        isProfileCompleted: true,
      });

      showToast({
        title: 'Resume Saved & Synced',
        message: `Your resume was saved to Supabase (ATS readiness: ${atsResult.score}%) and synced with the Decision Tree job matcher.`,
        type: 'success',
      });

      onSaved?.(builderResume);
      onClose();
    } catch (err: any) {
      setValidationError(err?.message || 'Unable to save resume changes. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const inputClass =
    'w-full px-3 py-2 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#111318] text-[#111111] dark:text-[#F3F4F6] placeholder-[#9CA3AF] text-xs focus:outline-none focus:ring-2 focus:ring-[#111111] dark:focus:ring-[#F3F4F6]';
  const labelClass = 'block text-[11px] font-semibold text-[#525866] dark:text-[#A1A7B5] mb-1';

  const hasAnyPreviewContent = Boolean(
    idPhotoUrl.trim() ||
      fullName ||
      email.trim() ||
      contactNumber.trim() ||
      professionalSummary.trim() ||
      primaryDegree.trim() ||
      educationList.length > 0 ||
      technicalSkills.length > 0 ||
      softSkills.length > 0 ||
      experienceList.length > 0
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className={`fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center font-['Inter',sans-serif] ${
        isMobile ? 'p-0' : 'p-0 sm:p-4'
      }`}
    >
      <div
        className={`bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] w-full shadow-2xl overflow-hidden flex flex-col ${
          isMobile
            ? 'h-app-modal rounded-none border-0 safe-bottom'
            : 'max-w-6xl h-app-modal sm:h-auto sm:max-h-[94dvh] rounded-none sm:rounded-[22px] border-0 sm:border border-[#EAEAEA] dark:border-[#2A2D36]'
        }`}
      >
        {/* Modal Header */}
        <header className="px-3.5 sm:px-6 py-3 sm:py-4 pt-[max(0.75rem,env(safe-area-inset-top))] bg-[#111111] dark:bg-[#0D0F13] text-white border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2 id={titleId} className="text-sm sm:text-base font-semibold tracking-tight truncate">
                Resume Builder
              </h2>
              <p className="hidden sm:block text-[11px] text-white/70 truncate">
                Edits sync directly to your Supabase profile and Decision Tree job matching engine
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {/* Mobile Edit / Preview Switcher */}
            <div className={`${isMobile ? 'flex' : 'flex lg:hidden'} items-center bg-white/10 p-0.5 rounded-xl border border-white/15 text-[11px]`}>
              <button
                type="button"
                onClick={() => setMobilePane('edit')}
                className={`min-h-[38px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 cursor-pointer touch-manipulation ${
                  mobilePane === 'edit' ? 'bg-white text-[#111111]' : 'text-white/80'
                }`}
              >
                <Edit3 className="w-3 h-3" aria-hidden="true" />
                <span>Edit</span>
              </button>
              <button
                type="button"
                onClick={() => setMobilePane('preview')}
                className={`min-h-[38px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 cursor-pointer touch-manipulation ${
                  mobilePane === 'preview' ? 'bg-white text-[#111111]' : 'text-white/80'
                }`}
              >
                <Eye className="w-3 h-3" aria-hidden="true" />
                <span>Preview</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleSaveResume}
              disabled={isSaving}
              className="min-h-[44px] px-3 sm:px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 touch-manipulation"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="hidden min-[380px]:inline">Save Resume</span>
                  <span className="min-[380px]:hidden">Save</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              aria-label="Close Resume Builder"
              className="w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0 touch-manipulation"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Validation Banner */}
        {validationError && (
          <div className="px-4 sm:px-6 py-2.5 bg-rose-50 dark:bg-rose-950/50 border-b border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-center gap-2 shrink-0">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        {/* Main Split Body */}
        <div className={`flex-1 min-h-0 grid overflow-hidden ${isMobile ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12'}`}>
          {/* Left Editor Panel */}
          <div
            className={`${isMobile ? 'col-span-1' : 'lg:col-span-5'} flex flex-col min-h-0 bg-[#FFFFFF] dark:bg-[#17191E] border-b lg:border-b-0 lg:border-r border-[#EAEAEA] dark:border-[#2A2D36] ${
              mobilePane === 'preview' ? (isMobile ? 'hidden' : 'hidden lg:flex') : 'flex'
            }`}
          >
            {/* Editor Section Tabs */}
            <div className="px-3 pt-3 pb-2 border-b border-[#EAEAEA] dark:border-[#2A2D36] flex items-center gap-1 overflow-x-auto shrink-0">
              {(
                [
                  { id: 'personal', label: 'Personal', icon: UserIcon },
                  { id: 'education', label: 'Education', icon: GraduationCap },
                  { id: 'skills', label: 'Skills', icon: Sparkles },
                  { id: 'experience', label: 'Experience', icon: Briefcase },
                  { id: 'style', label: 'Style', icon: Palette },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111]'
                        : 'text-[#525866] dark:text-[#A1A7B5] hover:bg-[#F7F7F8] dark:hover:bg-[#20232A]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Editor Form Scroll Area */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {activeTab === 'personal' && (
                <div className="space-y-3.5">
                  {/* Dedicated 2x2 ID Picture Upload Control (1:1 square Philippine Resume ID format) */}
                  <div className="p-3.5 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] space-y-2.5">
                    <div className="flex items-start gap-3.5">
                      <div className="w-20 h-20 aspect-square rounded-xl overflow-hidden shrink-0 bg-[#FFFFFF] dark:bg-[#17191E] border border-dashed border-[#D1D5DB] dark:border-[#3B404E] flex items-center justify-center">
                        {idPhotoUrl ? (
                          <img
                            src={idPhotoUrl}
                            alt="2x2 Resume ID Photo"
                            className="w-full h-full object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <span className="text-[10px] font-medium text-[#6B7280] dark:text-[#9CA3AF] text-center px-1.5 leading-tight">
                            2x2 ID Photo
                          </span>
                        )}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1.5">
                        <p className="text-xs font-semibold text-[#111111] dark:text-[#F3F4F6]">
                          2x2 ID Picture
                        </p>
                        <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] leading-snug">
                          Square 1:1 Philippine resume ID photo (PNG, JPG, or WEBP, max 5 MB).
                        </p>
                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <input
                            ref={photoInputRef}
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={handleIdPhotoFileChange}
                            className="hidden"
                          />
                          <button
                            type="button"
                            disabled={isUploadingPhoto}
                            onClick={() => photoInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                          >
                            {isUploadingPhoto ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <Upload className="w-3 h-3" aria-hidden="true" />
                                <span>{idPhotoUrl ? 'Replace Photo' : 'Upload 2x2 Photo'}</span>
                              </>
                            )}
                          </button>

                          {idPhotoUrl && (
                            <button
                              type="button"
                              disabled={isUploadingPhoto}
                              onClick={handleRemoveIdPhoto}
                              className="px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" aria-hidden="true" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {photoError && (
                      <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        {photoError}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>First Name *</label>
                      <input
                        type="text"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        placeholder="Enter first name"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Middle Name</label>
                      <input
                        type="text"
                        value={middleName}
                        onChange={(e) => setMiddleName(e.target.value)}
                        placeholder="Optional"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>Last Name *</label>
                    <input
                      type="text"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      placeholder="Enter last name"
                      className={inputClass}
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Email Address</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="name@example.com"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Phone Number</label>
                      <input
                        type="tel"
                        value={contactNumber}
                        onChange={(e) => setContactNumber(e.target.value)}
                        placeholder="09XX XXX XXXX"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelClass}>Street / House Address</label>
                      <input
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Street / Sitio"
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label className={labelClass}>Barangay</label>
                      <input
                        type="text"
                        value={barangay}
                        onChange={(e) => setBarangay(e.target.value)}
                        placeholder="Barangay"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelClass}>Municipality / City</label>
                    <input
                      type="text"
                      value={municipality}
                      onChange={(e) => setMunicipality(e.target.value)}
                      placeholder="e.g., Roxas, Oriental Mindoro"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Headline / Target Role</label>
                    <input
                      type="text"
                      value={headline}
                      onChange={(e) => setHeadline(e.target.value)}
                      placeholder="e.g., Store Cashier, IT Support Staff, Civil Engineer"
                      className={inputClass}
                    />
                  </div>

                  <div>
                    <label className={labelClass}>Professional Summary</label>
                    <textarea
                      rows={4}
                      value={professionalSummary}
                      onChange={(e) => setProfessionalSummary(e.target.value)}
                      placeholder="Write a concise summary of your skills, training, and career goals..."
                      className={inputClass}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'education' && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 p-3.5 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36]">
                    <div>
                      <label className={labelClass}>Highest Educational Attainment</label>
                      <select
                        value={educationalAttainment}
                        onChange={(e) => setEducationalAttainment(e.target.value)}
                        className={inputClass}
                      >
                        {EDUCATION_ATTAINMENT_OPTIONS.map((opt) => (
                          <option key={opt || 'blank'} value={opt}>
                            {opt || 'Select attainment level...'}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelClass}>Primary Degree / Course / Strand / TESDA Track</label>
                      <input
                        type="text"
                        value={primaryDegree}
                        onChange={(e) => setPrimaryDegree(e.target.value)}
                        placeholder="e.g., BS Information Technology, Senior High School GAS, Cookery NC II"
                        className={inputClass}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#111111] dark:text-[#F3F4F6]">
                      Education Entries ({educationList.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddEducation}
                      className="px-2.5 py-1.5 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add Education</span>
                    </button>
                  </div>

                  {educationList.length === 0 ? (
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] p-4 rounded-xl border border-dashed border-[#EAEAEA] dark:border-[#2A2D36] text-center">
                      No school entries added yet. Click &ldquo;Add Education&rdquo; to include your school and graduation year.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {educationList.map((edu, idx) => (
                        <div
                          key={edu.id || idx}
                          className="p-3.5 rounded-2xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#F7F7F8] dark:bg-[#20232A] space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#525866] dark:text-[#A1A7B5]">
                              Education #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveEducation(idx)}
                              aria-label={`Remove education ${idx + 1}`}
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <div>
                            <label className={labelClass}>Degree / Course / Program</label>
                            <input
                              type="text"
                              value={edu.degreeCourse}
                              onChange={(e) => handleUpdateEducation(idx, 'degreeCourse', e.target.value)}
                              placeholder="e.g., BS Accountancy"
                              className={inputClass}
                            />
                          </div>
                          <div>
                            <label className={labelClass}>School / Institution</label>
                            <input
                              type="text"
                              value={edu.school}
                              onChange={(e) => handleUpdateEducation(idx, 'school', e.target.value)}
                              placeholder="School name"
                              className={inputClass}
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-2.5">
                            <div>
                              <label className={labelClass}>Year Graduated</label>
                              <input
                                type="number"
                                value={edu.yearGraduated || ''}
                                onChange={(e) =>
                                  handleUpdateEducation(idx, 'yearGraduated', Number(e.target.value))
                                }
                                placeholder="2025"
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>Honors / Awards</label>
                              <input
                                type="text"
                                value={edu.honors || ''}
                                onChange={(e) => handleUpdateEducation(idx, 'honors', e.target.value)}
                                placeholder="Optional"
                                className={inputClass}
                              />
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'skills' && (
                <div className="space-y-5">
                  {/* Technical / Core Skills */}
                  <div className="space-y-2.5">
                    <label className={labelClass}>Technical &amp; Job Skills ({technicalSkills.length})</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={techSkillInput}
                        onChange={(e) => setTechSkillInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddTechSkill();
                          }
                        }}
                        placeholder="e.g., POS Operation, Excel, AutoCAD, Cookery"
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={handleAddTechSkill}
                        className="px-3.5 py-2 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    {technicalSkills.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {technicalSkills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] text-xs font-medium text-[#111111] dark:text-[#F3F4F6]"
                          >
                            <span>{skill}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setTechnicalSkills((prev) => prev.filter((s) => s !== skill))
                              }
                              aria-label={`Remove ${skill}`}
                              className="text-[#6B7280] hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                        Add your skills to improve your Decision Tree match score.
                      </p>
                    )}
                  </div>

                  {/* Soft Skills */}
                  <div className="space-y-2.5 pt-3 border-t border-[#EAEAEA] dark:border-[#2A2D36]">
                    <label className={labelClass}>Soft &amp; Workplace Skills ({softSkills.length})</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={softSkillInput}
                        onChange={(e) => setSoftSkillInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSoftSkill();
                          }
                        }}
                        placeholder="e.g., Customer Service, Teamwork, Communication"
                        className={inputClass}
                      />
                      <button
                        type="button"
                        onClick={handleAddSoftSkill}
                        className="px-3.5 py-2 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                    {softSkills.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {softSkills.map((skill) => (
                          <span
                            key={skill}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] text-xs font-medium text-[#111111] dark:text-[#F3F4F6]"
                          >
                            <span>{skill}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setSoftSkills((prev) => prev.filter((s) => s !== skill))
                              }
                              aria-label={`Remove ${skill}`}
                              className="text-[#6B7280] hover:text-rose-600 cursor-pointer"
                            >
                              <X className="w-3 h-3" aria-hidden="true" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'experience' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-[#111111] dark:text-[#F3F4F6]">
                      Work Experience ({experienceList.length})
                    </h3>
                    <button
                      type="button"
                      onClick={handleAddExperience}
                      className="px-2.5 py-1.5 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Add Experience</span>
                    </button>
                  </div>

                  {experienceList.length === 0 ? (
                    <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] p-4 rounded-xl border border-dashed border-[#EAEAEA] dark:border-[#2A2D36] text-center">
                      No work experience added yet. Fresh graduates can leave this blank or add internships/OJT.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {experienceList.map((exp, idx) => (
                        <div
                          key={exp.id || idx}
                          className="p-3.5 rounded-2xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#F7F7F8] dark:bg-[#20232A] space-y-2.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold text-[#525866] dark:text-[#A1A7B5]">
                              Experience #{idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveExperience(idx)}
                              aria-label={`Remove experience ${idx + 1}`}
                              className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            <div>
                              <label className={labelClass}>Job Title / Role</label>
                              <input
                                type="text"
                                value={exp.position}
                                onChange={(e) => handleUpdateExperience(idx, 'position', e.target.value)}
                                placeholder="e.g., Sales Clerk"
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>Company / Employer</label>
                              <input
                                type="text"
                                value={exp.company}
                                onChange={(e) => handleUpdateExperience(idx, 'company', e.target.value)}
                                placeholder="Employer name"
                                className={inputClass}
                              />
                            </div>
                          </div>
                          <div className="grid grid-cols-3 gap-2">
                            <div>
                              <label className={labelClass}>Start Date</label>
                              <input
                                type="text"
                                value={exp.startDate}
                                onChange={(e) => handleUpdateExperience(idx, 'startDate', e.target.value)}
                                placeholder="2023-01"
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>End Date</label>
                              <input
                                type="text"
                                disabled={Boolean(exp.isCurrent)}
                                value={exp.isCurrent ? 'Present' : exp.endDate || ''}
                                onChange={(e) => handleUpdateExperience(idx, 'endDate', e.target.value)}
                                placeholder="2024-12"
                                className={inputClass}
                              />
                            </div>
                            <div>
                              <label className={labelClass}>Years</label>
                              <input
                                type="number"
                                min={0}
                                step={0.5}
                                value={exp.yearsOfExperience ?? 1}
                                onChange={(e) =>
                                  handleUpdateExperience(
                                    idx,
                                    'yearsOfExperience',
                                    Number(e.target.value)
                                  )
                                }
                                className={inputClass}
                              />
                            </div>
                          </div>
                          <label className="inline-flex items-center gap-2 text-[11px] font-medium text-[#525866] dark:text-[#A1A7B5] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(exp.isCurrent)}
                              onChange={(e) => handleUpdateExperience(idx, 'isCurrent', e.target.checked)}
                            />
                            <span>Currently working here</span>
                          </label>
                          <div>
                            <label className={labelClass}>Key Responsibilities &amp; Achievements</label>
                            <textarea
                              rows={3}
                              value={exp.responsibilities}
                              onChange={(e) =>
                                handleUpdateExperience(idx, 'responsibilities', e.target.value)
                              }
                              placeholder="Describe your main tasks and accomplishments..."
                              className={inputClass}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'style' && (
                <div className="space-y-5">
                  <div className="space-y-2">
                    <label className={labelClass}>Layout Template</label>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'modern', label: 'Modern' },
                          { id: 'executive', label: 'Executive' },
                          { id: 'classic', label: 'Classic' },
                        ] as const
                      ).map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setTemplate(t.id)}
                          className={`py-2.5 px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                            template === t.id
                              ? 'bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] border-[#111111] dark:border-[#F3F4F6]'
                              : 'bg-[#F7F7F8] dark:bg-[#20232A] text-[#525866] dark:text-[#A1A7B5] border-[#EAEAEA] dark:border-[#2A2D36]'
                          }`}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className={labelClass}>Accent Color</label>
                    <div className="flex items-center gap-2.5">
                      {(Object.keys(COLOR_MAP) as ColorScheme[]).map((scheme) => (
                        <button
                          key={scheme}
                          type="button"
                          onClick={() => setColorScheme(scheme)}
                          title={COLOR_MAP[scheme].label}
                          aria-label={COLOR_MAP[scheme].label}
                          className={`w-7 h-7 rounded-full ${COLOR_MAP[scheme].swatch} flex items-center justify-center cursor-pointer transition-transform ${
                            colorScheme === scheme ? 'ring-2 ring-offset-2 ring-[#111111] dark:ring-[#F3F4F6] scale-110' : 'opacity-80 hover:opacity-100'
                          }`}
                        >
                          {colorScheme === scheme && <Check className="w-3.5 h-3.5 text-white" />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-[#EAEAEA] dark:border-[#2A2D36]">
                    <label className={labelClass}>Visible Sections</label>
                    {[
                      { label: '2x2 ID Photo Frame', checked: showPhoto, set: setShowPhoto },
                      { label: 'Professional Summary', checked: showSummary, set: setShowSummary },
                      {
                        label: 'Certifications & Licenses',
                        checked: showCertifications,
                        set: setShowCertifications,
                      },
                    ].map((opt) => (
                      <label
                        key={opt.label}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] text-xs cursor-pointer"
                      >
                        <span className="font-medium text-[#111111] dark:text-[#F3F4F6]">
                          {opt.label}
                        </span>
                        <input
                          type="checkbox"
                          checked={opt.checked}
                          onChange={(e) => opt.set(e.target.checked)}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Live A4 Preview Canvas (always clean white A4 paper with dark ink) */}
          <div
            className={`${isMobile ? 'col-span-1' : 'lg:col-span-7'} overflow-y-auto p-4 sm:p-6 bg-[#F3F4F6] dark:bg-[#0D0F13] justify-center ${
              mobilePane === 'edit' ? (isMobile ? 'hidden' : 'hidden lg:flex') : 'flex'
            }`}
          >
            <div
              id="builder-printable-resume"
              style={{
                backgroundColor: '#FFFFFF',
                color: '#111827',
                borderTop: `6px solid ${themePalette.bg}`,
              }}
              className={`w-full max-w-[720px] sm:min-h-[820px] rounded-2xl border border-slate-200 shadow-lg p-4 sm:p-9 space-y-5 sm:space-y-6 self-start ${
                template === 'classic' ? 'font-serif' : 'font-sans'
              }`}
            >
              {!hasAnyPreviewContent ? (
                <div className="py-24 text-center space-y-2">
                  <FileText className="w-10 h-10 mx-auto text-slate-300" aria-hidden="true" />
                  <p className="text-sm font-semibold text-slate-700">Your live resume preview will appear here</p>
                  <p className="text-xs text-slate-500">
                    Start filling in your name, contact details, education, and skills on the left.
                  </p>
                </div>
              ) : (
                <>
                  {/* Header */}
                  <div
                    className="pb-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                    style={{ borderBottom: `2px solid ${themePalette.border}` }}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 uppercase">
                        {fullName || 'YOUR NAME'}
                      </h1>
                      {(headline.trim() || primaryDegree.trim()) && (
                        <p className="text-sm font-semibold" style={{ color: themePalette.primary }}>
                          {headline.trim() || primaryDegree.trim()}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600 pt-1">
                        {email.trim() && (
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span>{email.trim()}</span>
                          </span>
                        )}
                        {contactNumber.trim() && (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span>{contactNumber.trim()}</span>
                          </span>
                        )}
                        {locationDisplay && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span>{locationDisplay}</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {showPhoto && (
                      <div className="w-24 h-24 sm:w-[104px] sm:h-[104px] aspect-square shrink-0 rounded-lg overflow-hidden bg-white border border-dashed border-slate-300 flex items-center justify-center">
                        {idPhotoUrl ? (
                          <img
                            src={idPhotoUrl}
                            alt={fullName ? `${fullName} 2x2 ID Photo` : '2x2 ID Photo'}
                            className="w-full h-full object-cover"
                            loading="lazy"
                            decoding="async"
                          />
                        ) : (
                          <span className="text-[10px] font-medium text-slate-400 text-center px-2 leading-tight">
                            2x2 ID Photo
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Professional Summary */}
                  {showSummary && professionalSummary.trim() && (
                    <section className="space-y-1.5">
                      <h3
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: themePalette.primary }}
                      >
                        Professional Summary
                      </h3>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {professionalSummary.trim()}
                      </p>
                    </section>
                  )}

                  {/* Education */}
                  {(educationList.length > 0 || primaryDegree.trim() || educationalAttainment.trim()) && (
                    <section className="space-y-2.5">
                      <h3
                        className="text-xs font-bold uppercase tracking-wider pb-1 border-b border-slate-200"
                        style={{ color: themePalette.primary }}
                      >
                        Education
                      </h3>
                      {educationList.length > 0 ? (
                        <div className="space-y-2.5">
                          {educationList.map((edu, idx) => (
                            <div
                              key={edu.id || idx}
                              className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs"
                            >
                              <div>
                                <p className="font-bold text-slate-900">
                                  {edu.degreeCourse || primaryDegree}
                                </p>
                                <p className="text-slate-600">
                                  {[edu.school, edu.educationalAttainment].filter(Boolean).join(' • ')}
                                </p>
                                {edu.honors && (
                                  <p className="text-[11px] font-medium text-amber-700 inline-flex items-center gap-1 mt-0.5">
                                    <Award className="w-3 h-3" aria-hidden="true" />
                                    <span>{edu.honors}</span>
                                  </p>
                                )}
                              </div>
                              {edu.yearGraduated ? (
                                <span className="text-[11px] text-slate-500 font-mono">
                                  {edu.yearGraduated}
                                </span>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-xs">
                          {primaryDegree.trim() && (
                            <p className="font-bold text-slate-900">{primaryDegree.trim()}</p>
                          )}
                          {educationalAttainment.trim() && (
                            <p className="text-slate-600">{educationalAttainment.trim()}</p>
                          )}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Skills & Competencies */}
                  {(technicalSkills.length > 0 || softSkills.length > 0) && (
                    <section className="space-y-2.5">
                      <h3
                        className="text-xs font-bold uppercase tracking-wider pb-1 border-b border-slate-200"
                        style={{ color: themePalette.primary }}
                      >
                        Skills &amp; Competencies
                      </h3>
                      {technicalSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {technicalSkills.map((sk) => (
                            <span
                              key={sk}
                              style={{ backgroundColor: themePalette.badgeBg, color: themePalette.primary }}
                              className="px-2.5 py-0.5 rounded-md text-[11px] font-semibold border border-slate-200"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                      {softSkills.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {softSkills.map((sk) => (
                            <span
                              key={sk}
                              className="px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      )}
                    </section>
                  )}

                  {/* Work Experience */}
                  {experienceList.length > 0 && (
                    <section className="space-y-3">
                      <h3
                        className="text-xs font-bold uppercase tracking-wider pb-1 border-b border-slate-200"
                        style={{ color: themePalette.primary }}
                      >
                        Work Experience
                      </h3>
                      <div className="space-y-3">
                        {experienceList.map((exp, idx) => (
                          <div key={exp.id || idx} className="space-y-0.5 text-xs">
                            <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                              <p className="font-bold text-slate-900">{exp.position}</p>
                              {(exp.startDate || exp.endDate || exp.isCurrent) && (
                                <span className="text-[11px] text-slate-500 font-mono">
                                  {exp.startDate}
                                  {(exp.startDate && (exp.endDate || exp.isCurrent)) ? ' — ' : ''}
                                  {exp.isCurrent ? 'Present' : exp.endDate}
                                </span>
                              )}
                            </div>
                            {exp.company && (
                              <p className="font-semibold text-slate-700">{exp.company}</p>
                            )}
                            {exp.responsibilities && (
                              <p className="text-slate-600 leading-relaxed whitespace-pre-line pt-0.5">
                                {exp.responsibilities}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* Certifications */}
                  {showCertifications && seeker.certifications && seeker.certifications.length > 0 && (
                    <section className="space-y-2">
                      <h3
                        className="text-xs font-bold uppercase tracking-wider pb-1 border-b border-slate-200"
                        style={{ color: themePalette.primary }}
                      >
                        Certifications &amp; Licenses
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        {seeker.certifications.map((cert, idx) => (
                          <div
                            key={cert.id || idx}
                            className="p-2.5 rounded-lg bg-slate-50 border border-slate-200"
                          >
                            <p className="font-semibold text-slate-900">{cert.name}</p>
                            <p className="text-[11px] text-slate-600">
                              {[cert.issuingOrganization, cert.dateObtained].filter(Boolean).join(' • ')}
                            </p>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  <footer className="pt-4 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                      <span>eHANAP PESO Roxas, Oriental Mindoro</span>
                    </span>
                    <span>Live Profile Resume</span>
                  </footer>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
