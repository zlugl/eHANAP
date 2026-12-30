import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { ROXAS_BARANGAYS, ROXAS_MUNICIPALITY } from '../../constants';
import { parseResumeFile } from '../../utils/resumeParser';
import {
  computeAgeFromDob,
  normalizeBarangay,
  normalizeCivilStatus,
  normalizeSex,
} from '../../utils/resumeExtractorCore';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  Plus,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';

interface EncodeWalkInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (newSeekerId: string) => void;
}

type EducationTrack = 'shs_below_osy' | 'college';
type EducationClassification =
  | 'High School / Senior High Graduate'
  | 'Junior High / Elementary / Below'
  | 'Out-of-School Youth (OSY)'
  | 'College Graduate'
  | 'College Level / Undergraduate';

type ContactChannel =
  | 'personal_mobile'
  | 'household_contact'
  | 'barangay_focal'
  | 'return_visit';

type EhanapSetupChoice = 'send_claim_link' | 'assisted_self_signup' | 'walkin_only';

const INPUT_CLASS =
  'w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-[#0B5FFF] focus:ring-2 focus:ring-[#0B5FFF]/20 dark:focus:border-[#2563EB] transition-colors';

export const EncodeWalkInModal: React.FC<EncodeWalkInModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { encodeWalkInJobSeeker, showToast } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Level & Document (zero pre-filled demo data)
  const [educationTrack, setEducationTrack] = useState<EducationTrack | ''>('');
  const [educationClassification, setEducationClassification] = useState<EducationClassification | ''>('');
  const [withTesdaCert, setWithTesdaCert] = useState(false);
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [documentPendingScan, setDocumentPendingScan] = useState(false);
  const [isParsingFile, setIsParsingFile] = useState(false);
  const [autoFilledCount, setAutoFilledCount] = useState(0);

  // Step 2: Profile & Contact (all start genuinely blank)
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [contactChannel, setContactChannel] = useState<ContactChannel | ''>('');
  const [contactDetail, setContactDetail] = useState('');
  const [barangay, setBarangay] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [email, setEmail] = useState('');
  const [courseOrStrand, setCourseOrStrand] = useState('');
  const [schoolAttended, setSchoolAttended] = useState('');
  const [certInput, setCertInput] = useState('');
  const [certifications, setCertifications] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [skills, setSkills] = useState<string[]>([]);
  const [experiences, setExperiences] = useState<
    { id: string; title: string; employer: string; duration: string }[]
  >([]);

  // Optional PESO Statistics Accordion (Internal Only)
  const [showStatsAccordion, setShowStatsAccordion] = useState(false);
  const [sex, setSex] = useState('');
  const [civilStatus, setCivilStatus] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');

  // Step 3: Consent & Finish
  const [consentGiven, setConsentGiven] = useState(false);
  const [consentMethod, setConsentMethod] = useState<'signed_paper' | 'digital_checkbox' | 'verbal_logged'>('signed_paper');
  const [consentDocName, setConsentDocName] = useState('');
  const [showOutreachAccordion, setShowOutreachAccordion] = useState(false);
  const [needsAssistedOutreach, setNeedsAssistedOutreach] = useState(false);
  const [voluntarySectorNote, setVoluntarySectorNote] = useState('');
  const [ehanapSetupChoice, setEhanapSetupChoice] = useState<EhanapSetupChoice>('send_claim_link');

  const computedAge = useMemo(() => {
    if (!dateOfBirth) return null;
    const ageVal = computeAgeFromDob(dateOfBirth);
    return ageVal ? Number(ageVal) : null;
  }, [dateOfBirth]);

  const requiredDocLabel =
    educationTrack === 'college' ? 'Resume' : 'Bio-Data Form';

  const step1Missing = useMemo(() => {
    const m: string[] = [];
    if (!educationTrack || !educationClassification) m.push('Education Classification');
    if (!uploadedFileName && !documentPendingScan) m.push(`Required ${requiredDocLabel}`);
    return m;
  }, [educationTrack, educationClassification, uploadedFileName, documentPendingScan, requiredDocLabel]);

  const step2Missing = useMemo(() => {
    const m: string[] = [];
    if (!firstName.trim()) m.push('First Name');
    if (!lastName.trim()) m.push('Last Name');
    if (!contactChannel) m.push('Preferred Contact Channel');
    if (
      (contactChannel === 'personal_mobile' || contactChannel === 'household_contact') &&
      !contactDetail.trim()
    ) {
      m.push('Contact Mobile Number');
    }
    if (!barangay) m.push('Roxas Barangay');
    return m;
  }, [firstName, lastName, contactChannel, contactDetail, barangay]);

  const step3Missing = useMemo(() => {
    const m: string[] = [];
    if (!consentGiven) m.push('RA 10173 Consent Confirmation');
    return m;
  }, [consentGiven]);

  const currentMissing =
    step === 1 ? step1Missing : step === 2 ? step2Missing : [...step1Missing, ...step2Missing, ...step3Missing];

  if (!isOpen) return null;

  const handleSelectClassification = (track: EducationTrack, label: EducationClassification) => {
    setEducationTrack(track);
    setEducationClassification(label);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsingFile(true);
    setUploadedFileName(file.name);
    setDocumentPendingScan(false);
    try {
      const extracted = await parseResumeFile(file);
      let filled = 0;
      if (extracted.firstName && extracted.firstName !== 'Applicant') {
        setFirstName(extracted.firstName.trim().toUpperCase());
        filled++;
      }
      if (extracted.middleName) {
        setMiddleName(extracted.middleName.trim().toUpperCase());
        filled++;
      }
      if (extracted.lastName) {
        setLastName(extracted.lastName.trim().toUpperCase());
        filled++;
      }
      if (extracted.contactNumber) {
        setContactChannel('personal_mobile');
        setContactDetail(extracted.contactNumber.trim());
        filled++;
      }
      if (extracted.email) {
        setEmail(extracted.email.trim().toLowerCase());
        filled++;
      }
      const normBrgy = normalizeBarangay(extracted.barangay, extracted.address);
      if (normBrgy) {
        setBarangay(normBrgy);
        filled++;
      }
      if (extracted.address) {
        setStreetAddress(extracted.address.trim().toUpperCase());
        filled++;
      }
      const normSex = normalizeSex(extracted.sex);
      if (normSex) setSex(normSex);
      const normCivil = normalizeCivilStatus(extracted.civilStatus);
      if (normCivil) setCivilStatus(normCivil);
      if (extracted.dateOfBirth) setDateOfBirth(extracted.dateOfBirth);

      setAutoFilledCount(filled);
    } catch {
      setAutoFilledCount(0);
    } finally {
      setIsParsingFile(false);
    }
  };

  const addSkillChip = () => {
    const norm = skillInput.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!norm) return;
    if (!skills.includes(norm)) setSkills([...skills, norm]);
    setSkillInput('');
  };

  const addCertChip = () => {
    const norm = certInput.trim().replace(/\s+/g, ' ').toUpperCase();
    if (!norm) return;
    if (!certifications.includes(norm)) setCertifications([...certifications, norm]);
    setCertInput('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentMissing.length > 0) return;

    const legacyCategory: 'College Graduate' | 'High School Graduate' | 'Out-of-School Youth' =
      educationTrack === 'college'
        ? 'College Graduate'
        : educationClassification === 'Out-of-School Youth (OSY)'
          ? 'Out-of-School Youth'
          : 'High School Graduate';

    const created = encodeWalkInJobSeeker({
      firstName: firstName.trim().toUpperCase(),
      middleName: middleName.trim().toUpperCase(),
      lastName: lastName.trim().toUpperCase(),
      email: email.trim() ? email.trim().toLowerCase() : '',
      contactNumber:
        contactChannel === 'personal_mobile' || contactChannel === 'household_contact'
          ? contactDetail.trim()
          : '',
      barangay: barangay.trim().toUpperCase(),
      municipality: ROXAS_MUNICIPALITY,
      address: streetAddress.trim().toUpperCase() || `${barangay.trim().toUpperCase()}, ROXAS, ORIENTAL MINDORO`,
      educationalAttainment: educationClassification,
      educationCategory: legacyCategory,
      course: courseOrStrand.trim().toUpperCase(),
      schoolName: schoolAttended.trim().toUpperCase(),
      practicalSkills: skills,
      technicalSkills: skills,
      tradeCertifications: certifications,
      isWalkIn: true,
      registrationType: 'walk_in',
      sex: (sex as any) || undefined,
      civilStatus: civilStatus || undefined,
      dateOfBirth: dateOfBirth || undefined,
      age: computedAge || undefined,
      needsAssistedOutreach,
      preferredContactChannel: contactChannel || undefined,
      preferredContactNote: contactDetail.trim() || undefined,
      voluntarySectorNote: voluntarySectorNote.trim() || undefined,
    } as any);

    showToast({
      title: 'Walk-In Record Saved',
      message:
        educationTrack === 'college' && ehanapSetupChoice !== 'walkin_only'
          ? `${firstName.trim().toUpperCase()} ${lastName.trim().toUpperCase()} encoded with eHANAP self-setup ready.`
          : `${firstName.trim().toUpperCase()} ${lastName.trim().toUpperCase()} added to PESO Roxas Walk-In Registry.`,
      type: 'success',
    });

    if (onSuccess && (created as any)?.id) {
      onSuccess((created as any).id);
    }
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Encode Walk-In Job Seeker"
    >
      <form
        noValidate
        onSubmit={handleSave}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-white/10 overflow-hidden flex flex-col max-h-[92dvh]"
      >
        {/* Clean Portal Header (Zero Orange) */}
        <div className="bg-white dark:bg-slate-900 px-5 sm:px-6 py-4 flex items-center justify-between gap-3 border-b border-slate-200 dark:border-white/10 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/25 text-[#0B5FFF] dark:text-blue-400 flex items-center justify-center shrink-0">
              <UserPlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                Encode Walk-In Job Seeker
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                PESO Roxas Two-Track Intake & RA 10173 Consent
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Clean Horizontal Tracking Stepper */}
        <nav
          aria-label="Walk-in encoding progress"
          className="px-5 sm:px-6 py-3.5 border-b border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-slate-900/60 shrink-0"
        >
          <ol className="flex items-start w-full max-w-lg mx-auto">
            {(
              [
                { num: 1 as const, label: 'Level & Document' },
                { num: 2 as const, label: 'Profile & Contact' },
                { num: 3 as const, label: 'Consent & Finish' },
              ]
            ).map((s, idx, arr) => {
              const isCompleted = step > s.num;
              const isCurrent = step === s.num;
              const isUpcoming = step < s.num;
              return (
                <React.Fragment key={s.num}>
                  <li className="flex flex-col items-center shrink-0 min-w-[82px] sm:min-w-[112px]">
                    <button
                      type="button"
                      disabled={isUpcoming}
                      onClick={() => {
                        if (!isUpcoming) setStep(s.num);
                      }}
                      className={`flex flex-col items-center min-h-[44px] px-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B5FFF] ${
                        isUpcoming ? 'cursor-not-allowed' : 'cursor-pointer'
                      }`}
                    >
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all ${
                          isCompleted
                            ? 'bg-[#059669] dark:bg-emerald-500 text-white'
                            : isCurrent
                              ? 'bg-white dark:bg-slate-900 border-2 border-[#0B5FFF] dark:border-blue-400 ring-4 ring-[#0B5FFF]/15'
                              : 'bg-white dark:bg-slate-900 border-2 border-slate-300 dark:border-white/20'
                        }`}
                      >
                        {isCompleted ? (
                          <Check className="w-4 h-4 stroke-[2.75]" />
                        ) : isCurrent ? (
                          <span className="w-2.5 h-2.5 rounded-full bg-[#0B5FFF] dark:bg-blue-400" />
                        ) : null}
                      </span>
                      <span
                        className={`mt-1.5 text-[11px] sm:text-xs text-center leading-tight ${
                          isCompleted
                            ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                            : isCurrent
                              ? 'text-[#0B5FFF] dark:text-blue-400 font-semibold'
                              : 'text-slate-400 dark:text-slate-500 font-medium'
                        }`}
                      >
                        {s.label}
                      </span>
                    </button>
                  </li>
                  {idx < arr.length - 1 && (
                    <li aria-hidden="true" className="flex-1 flex items-center pt-[13px] px-1">
                      <div
                        className={`h-[3px] w-full rounded-full ${
                          step > s.num ? 'bg-[#059669] dark:bg-emerald-400' : 'bg-slate-200 dark:bg-white/15'
                        }`}
                      />
                    </li>
                  )}
                </React.Fragment>
              );
            })}
          </ol>
        </nav>

        {/* Scrollable Step Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {step === 1 && (
            <div className="space-y-5">
              {/* 2-Group Equal-Height Education Classification Cards */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  Education Classification <span className="text-rose-600">*</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  {/* Group A: SHS & Below / OSY */}
                  <div
                    className={`p-4 rounded-xl border space-y-2.5 transition-colors ${
                      educationTrack === 'shs_below_osy'
                        ? 'bg-blue-50/40 dark:bg-blue-500/10 border-[#0B5FFF]'
                        : 'bg-slate-50/70 dark:bg-white/[0.03] border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">
                        SHS & Below / OSY
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Requires Bio-Data Form
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      {(
                        [
                          'High School / Senior High Graduate',
                          'Junior High / Elementary / Below',
                          'Out-of-School Youth (OSY)',
                        ] as const
                      ).map((label) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => handleSelectClassification('shs_below_osy', label)}
                          className={`w-full min-h-[40px] px-3 rounded-lg text-left text-xs border transition-colors cursor-pointer ${
                            educationClassification === label
                              ? 'bg-white dark:bg-slate-900 border-[#0B5FFF] text-[#0B5FFF] dark:text-blue-300 font-bold shadow-2xs'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Group B: College */}
                  <div
                    className={`p-4 rounded-xl border space-y-2.5 transition-colors ${
                      educationTrack === 'college'
                        ? 'bg-blue-50/40 dark:bg-blue-500/10 border-[#0B5FFF]'
                        : 'bg-slate-50/70 dark:bg-white/[0.03] border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div>
                      <p className="text-xs font-bold text-slate-900 dark:text-white">College</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Requires Resume + eHANAP Setup
                      </p>
                    </div>
                    <div className="space-y-1.5">
                      {(
                        [
                          'College Graduate',
                          'College Level / Undergraduate',
                        ] as const
                      ).map((label) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => handleSelectClassification('college', label)}
                          className={`w-full min-h-[40px] px-3 rounded-lg text-left text-xs border transition-colors cursor-pointer ${
                            educationClassification === label
                              ? 'bg-white dark:bg-slate-900 border-[#0B5FFF] text-[#0B5FFF] dark:text-blue-300 font-bold shadow-2xs'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={withTesdaCert}
                    onChange={(e) => setWithTesdaCert(e.target.checked)}
                    className="w-4 h-4 accent-[#0B5FFF]"
                  />
                  <span>Also holds Vocational / TESDA Certificate (NC I–IV)</span>
                </label>
              </div>

              {/* Dynamic Required Upload Dropzone */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    {educationTrack
                      ? `Upload Required ${requiredDocLabel} *`
                      : 'Required Applicant Document *'}
                  </label>
                  {autoFilledCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-[#059669] border border-emerald-200">
                      Auto-Filled {autoFilledCount} field(s)
                    </span>
                  )}
                </div>

                {!educationTrack ? (
                  <div className="p-5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-white/[0.02] text-center text-xs text-slate-500">
                    Select an Education Classification above to unlock the required document upload.
                  </div>
                ) : (
                  <div
                    className={`p-5 rounded-xl border transition-colors ${
                      uploadedFileName
                        ? 'border-emerald-300 bg-emerald-50/40 dark:bg-emerald-500/10'
                        : 'border-dashed border-slate-300 dark:border-white/20 bg-slate-50/70 dark:bg-white/[0.02]'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.docx,.png,.jpg,.jpeg"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                    {isParsingFile ? (
                      <div className="flex items-center justify-center gap-2 text-xs text-[#0B5FFF] font-semibold py-2">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Scanning {requiredDocLabel} to auto-fill Step 2...</span>
                      </div>
                    ) : uploadedFileName ? (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="w-5 h-5 text-[#059669] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {uploadedFileName}
                            </p>
                            <p className="text-[11px] text-[#059669] font-medium">
                              File Verified · Private PESO Storage
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 cursor-pointer"
                          >
                            Replace
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedFileName('');
                              setAutoFilledCount(0);
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full flex flex-col items-center justify-center text-center cursor-pointer py-1"
                      >
                        <Upload className="w-5 h-5 text-slate-400 mb-1.5" />
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          Click to upload {requiredDocLabel}
                        </span>
                        <span className="text-[11px] text-slate-500 mt-0.5">
                          {educationTrack === 'college'
                            ? 'PDF, DOCX, JPG, or PNG — auto-fills Step 2. In Step 3, you can help set up their eHANAP account.'
                            : 'PDF, DOCX, JPG, or PNG — auto-fills Step 2 for your review.'}
                        </span>
                      </button>
                    )}
                  </div>
                )}

                {educationTrack && (
                  <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={documentPendingScan}
                      onChange={(e) => setDocumentPendingScan(e.target.checked)}
                      className="w-4 h-4 accent-[#0B5FFF]"
                    />
                    <span>Paper copy verified on file (scan pending)</span>
                  </label>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              {/* Even 3-Column Name Row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    First Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value.toUpperCase())}
                    placeholder="First name"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Middle Name
                  </label>
                  <input
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value.toUpperCase())}
                    placeholder="Optional"
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Last Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value.toUpperCase())}
                    placeholder="Last name"
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              {/* Consistent 2-Column Reachability & Location Rows */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Preferred Contact Channel <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={contactChannel}
                    onChange={(e) => setContactChannel(e.target.value as any)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select contact channel...</option>
                    <option value="personal_mobile">Personal Mobile</option>
                    <option value="household_contact">Relative / Household Contact</option>
                    <option value="barangay_focal">Via Barangay Hall / Community Focal Person</option>
                    <option value="return_visit">Scheduled Return Visit</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    {contactChannel === 'personal_mobile' || contactChannel === 'household_contact'
                      ? 'Mobile Number *'
                      : 'Contact Note / Focal Person'}
                  </label>
                  <input
                    type="text"
                    value={contactDetail}
                    onChange={(e) => setContactDetail(e.target.value)}
                    placeholder={
                      contactChannel === 'personal_mobile' || contactChannel === 'household_contact'
                        ? 'e.g. 0917 123 4567'
                        : 'e.g. Brgy. Secretary or return date'
                    }
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Roxas Barangay <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={barangay}
                    onChange={(e) => setBarangay(e.target.value)}
                    className={INPUT_CLASS}
                  >
                    <option value="">Select Roxas barangay...</option>
                    {ROXAS_BARANGAYS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Sitio / Street Address (Optional)
                  </label>
                  <input
                    type="text"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value.toUpperCase())}
                    placeholder="Sitio or street"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Email Address (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Only needed for eHANAP invite"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Course / Degree / Strand
                  </label>
                  <input
                    type="text"
                    value={courseOrStrand}
                    onChange={(e) => setCourseOrStrand(e.target.value.toUpperCase())}
                    placeholder="e.g. BS COMPUTER SCIENCE or TVL"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Last School Attended
                  </label>
                  <input
                    type="text"
                    value={schoolAttended}
                    onChange={(e) => setSchoolAttended(e.target.value.toUpperCase())}
                    placeholder="School name"
                    className={INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    TESDA / Certifications
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={certInput}
                      onChange={(e) => setCertInput(e.target.value.toUpperCase())}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCertChip();
                        }
                      }}
                      placeholder="Add certification..."
                      className={`flex-1 ${INPUT_CLASS}`}
                    />
                    <button
                      type="button"
                      onClick={addCertChip}
                      className="min-h-[44px] px-3 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {certifications.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {certifications.map((c) => (
                        <span
                          key={c}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-[#1D4ED8] text-[11px] font-semibold"
                        >
                          {c}
                          <button
                            type="button"
                            onClick={() => setCertifications(certifications.filter((x) => x !== c))}
                            className="cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Skills (Normalized ALL CAPS) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Skills
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addSkillChip();
                      }
                    }}
                    placeholder="Type a skill and press Enter..."
                    className={`flex-1 ${INPUT_CLASS}`}
                  />
                  <button
                    type="button"
                    onClick={addSkillChip}
                    className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    Add
                  </button>
                </div>
                {skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {skills.map((s) => (
                      <span
                        key={s}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-slate-200 text-xs font-semibold"
                      >
                        {s}
                        <button
                          type="button"
                          onClick={() => setSkills(skills.filter((x) => x !== s))}
                          className="cursor-pointer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Optional Work Experience */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    Work Experience (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setExperiences([
                        ...experiences,
                        { id: `exp-${Date.now()}`, title: '', employer: '', duration: '' },
                      ])
                    }
                    className="text-xs font-bold text-[#0B5FFF] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Experience
                  </button>
                </div>
                {experiences.length === 0 ? (
                  <p className="text-xs text-slate-400">No work experience entries added.</p>
                ) : (
                  <div className="space-y-2">
                    {experiences.map((exp) => (
                      <div key={exp.id} className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={exp.title}
                          onChange={(e) =>
                            setExperiences(
                              experiences.map((x) =>
                                x.id === exp.id ? { ...x, title: e.target.value.toUpperCase() } : x
                              )
                            )
                          }
                          placeholder="Job Title"
                          className={INPUT_CLASS}
                        />
                        <input
                          type="text"
                          value={exp.employer}
                          onChange={(e) =>
                            setExperiences(
                              experiences.map((x) =>
                                x.id === exp.id ? { ...x, employer: e.target.value.toUpperCase() } : x
                              )
                            )
                          }
                          placeholder="Employer"
                          className={INPUT_CLASS}
                        />
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={exp.duration}
                            onChange={(e) =>
                              setExperiences(
                                experiences.map((x) =>
                                  x.id === exp.id ? { ...x, duration: e.target.value } : x
                                )
                              )
                            }
                            placeholder="Duration"
                            className={`flex-1 ${INPUT_CLASS}`}
                          />
                          <button
                            type="button"
                            onClick={() => setExperiences(experiences.filter((x) => x.id !== exp.id))}
                            className="p-2 text-slate-400 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Collapsed Accordion: Optional PESO Statistics (Internal Only) */}
              <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowStatsAccordion(!showStatsAccordion)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-white/[0.03] flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <span>Optional PESO Statistics (Internal Only)</span>
                  {showStatsAccordion ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showStatsAccordion && (
                  <div className="p-4 space-y-3 bg-white dark:bg-slate-900">
                    <p className="text-[11px] text-slate-500">
                      For internal PESO registry stats only — excluded from employers, Referral Slips, and Decision Tree matching.
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <select
                        value={sex}
                        onChange={(e) => setSex(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Sex (Optional)</option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                      </select>
                      <select
                        value={civilStatus}
                        onChange={(e) => setCivilStatus(e.target.value)}
                        className={INPUT_CLASS}
                      >
                        <option value="">Civil Status (Optional)</option>
                        <option value="Single">Single</option>
                        <option value="Married">Married</option>
                        <option value="Widowed">Widowed</option>
                        <option value="Separated">Separated</option>
                      </select>
                      <div>
                        <input
                          type="date"
                          value={dateOfBirth}
                          onChange={(e) => setDateOfBirth(e.target.value)}
                          className={INPUT_CLASS}
                        />
                        {computedAge !== null && (
                          <span className="inline-block mt-1 text-[11px] text-slate-500">
                            Computed Age: <strong>{computedAge}</strong> (read-only)
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              {/* Compact Summary Card */}
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-xs space-y-1">
                <p className="font-bold text-slate-900 dark:text-white text-sm">
                  {firstName || '—'} {middleName} {lastName || '—'}
                </p>
                <p className="text-slate-600 dark:text-slate-300">
                  {educationClassification || '—'} • {uploadedFileName || (documentPendingScan ? 'Paper copy verified (scan pending)' : 'No document')} •{' '}
                  {barangay ? `BRGY. ${barangay.toUpperCase()}, ROXAS` : '—'} • {skills.length} skill(s)
                </p>
              </div>

              {/* Mandatory RA 10173 Consent Block */}
              <div className="p-4 rounded-xl border border-blue-200 dark:border-blue-400/25 bg-blue-50/40 dark:bg-blue-500/10 space-y-3">
                <label className="flex items-start gap-2.5 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentGiven}
                    onChange={(e) => setConsentGiven(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#0B5FFF] shrink-0"
                  />
                  <span>
                    Applicant was informed and consented (RA 10173) to PESO Roxas storing this document and matching their profile with verified local employers.{' '}
                    <span className="text-rose-600">*</span>
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Consent Method *
                    </label>
                    <select
                      value={consentMethod}
                      onChange={(e) => setConsentMethod(e.target.value as any)}
                      className={INPUT_CLASS}
                    >
                      <option value="signed_paper">Signed Paper Form</option>
                      <option value="digital_checkbox">Digital Checkbox</option>
                      <option value="verbal_logged">Verbal (Logged)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Signed Consent Attachment (Optional)
                    </label>
                    <label className="min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                      <span className="truncate">{consentDocName || 'Attach scan (optional)'}</span>
                      <Upload className="w-4 h-4 text-slate-400 shrink-0" />
                      <input
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) setConsentDocName(f.name);
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              </div>

              {/* Collapsed Accordion: Assisted Outreach Note */}
              <div className="rounded-xl border border-slate-200 dark:border-white/10 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowOutreachAccordion(!showOutreachAccordion)}
                  className="w-full px-4 py-3 bg-slate-50 dark:bg-white/[0.03] flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <span>Assisted Outreach Note (Optional, Internal Only)</span>
                  {showOutreachAccordion ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showOutreachAccordion && (
                  <div className="p-4 space-y-3 bg-white dark:bg-slate-900">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={needsAssistedOutreach}
                        onChange={(e) => setNeedsAssistedOutreach(e.target.checked)}
                        className="w-4 h-4 accent-[#0B5FFF]"
                      />
                      <span>Needs Assisted Outreach (no daily phone / prefers in-person follow-up)</span>
                    </label>
                    <input
                      type="text"
                      value={voluntarySectorNote}
                      onChange={(e) => setVoluntarySectorNote(e.target.value)}
                      placeholder="Optional consent-based internal sector note (never printed or scored)"
                      className={INPUT_CLASS}
                    />
                  </div>
                )}
              </div>

              {/* Conditional Card — Shown ONLY for College Track */}
              {educationTrack === 'college' && (
                <div className="p-4 rounded-xl border border-emerald-200 dark:border-emerald-400/30 bg-emerald-50/40 dark:bg-emerald-500/10 space-y-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#059669]" />
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white">
                      Recommend & Set Up eHANAP
                    </h3>
                  </div>
                  <div className="space-y-2">
                    {(
                      [
                        {
                          id: 'send_claim_link',
                          title: 'Send Setup QR / Claim Link (Recommended)',
                          desc: 'Single-use expiring link so the applicant sets their own password and claims their profile.',
                        },
                        {
                          id: 'assisted_self_signup',
                          title: 'Assisted Self-Signup Now',
                          desc: 'Guide the applicant on their own device without logging out of /peso-portal.',
                        },
                        {
                          id: 'walkin_only',
                          title: 'Keep as Walk-In Only',
                          desc: 'Applicant stays eligible for PESO-assisted matching and referrals.',
                        },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setEhanapSetupChoice(opt.id)}
                        className={`w-full p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                          ehanapSetupChoice === opt.id
                            ? 'bg-white dark:bg-slate-900 border-[#0B5FFF] ring-1 ring-[#0B5FFF]'
                            : 'bg-white/80 dark:bg-slate-900/60 border-slate-200 dark:border-white/10'
                        }`}
                      >
                        <p className="text-xs font-bold text-slate-900 dark:text-white">{opt.title}</p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</p>
                      </button>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    PESO staff should never create, type, or store an applicant's password.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Inline Missing-Items Hint */}
        {currentMissing.length > 0 && (
          <div className="px-5 py-2 bg-slate-50 dark:bg-white/[0.03] border-t border-slate-200 dark:border-white/10 text-xs text-slate-500 dark:text-slate-400">
            Required to continue: <strong>{currentMissing.join(', ')}</strong>
          </div>
        )}

        {/* Minimal Sticky Footer (Max 2 Buttons) */}
        <div className="px-5 sm:px-6 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-white/10 flex items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={() => (step === 1 ? onClose() : setStep((step - 1) as 1 | 2 | 3))}
            className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/5 cursor-pointer"
          >
            {step === 1 ? 'Cancel' : 'Back'}
          </button>

          {step < 3 ? (
            <button
              type="button"
              disabled={currentMissing.length > 0}
              onClick={() => setStep((step + 1) as 1 | 2 | 3)}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] disabled:opacity-45 text-white text-xs font-bold cursor-pointer"
            >
              Next →
            </button>
          ) : (
            <button
              type="submit"
              disabled={currentMissing.length > 0}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] disabled:opacity-45 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Save Walk-In Record</span>
            </button>
          )}
        </div>
      </form>
    </div>
  );
};
