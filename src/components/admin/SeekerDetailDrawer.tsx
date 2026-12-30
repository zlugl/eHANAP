import React, { useEffect, useState } from 'react';
import {
  Award,
  Briefcase,
  Calendar,
  Compass,
  ExternalLink,
  FileCheck,
  FileText,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Save,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { JobSeekerProfile } from '../../types';
import { ROXAS_BARANGAYS } from '../../constants';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';
import { computeAgeFromDob } from '../../utils/resumeExtractorCore';
import { CourseAutocompleteInput } from '../common/CourseAutocompleteInput';

interface SeekerDetailDrawerProps {
  seeker: JobSeekerProfile | null;
  isHeadAdmin: boolean;
  activityCounts: {
    applications: number;
    interviews: number;
    invitations: number;
    referrals: number;
  };
  onClose: () => void;
  onViewMatches: (seeker: JobSeekerProfile) => void;
  onIssueReferral: (seeker: JobSeekerProfile) => void;
  onRequestDelete: (seeker: JobSeekerProfile) => void;
  onUpdated: (updatedFields: Partial<JobSeekerProfile>) => void;
}

const EDUCATION_OPTIONS = [
  'College Graduate',
  'Undergraduate',
  'Senior High School',
  'High School Graduate',
  'Vocational / TESDA',
  'Out-of-School Youth',
];

const MOBILITY_OPTIONS = [
  { value: 'local_only', label: 'Local Only (Roxas)' },
  { value: 'provincial', label: 'Provincial (Oriental Mindoro)' },
  { value: 'willing_to_relocate', label: 'Willing to Relocate' },
];

const SEEKING_STATUS_OPTIONS = [
  { value: 'actively_looking', label: 'Actively Looking' },
  { value: 'open_to_offers', label: 'Open to Offers' },
  { value: 'not_looking', label: 'Not Looking' },
];

export const SeekerDetailDrawer: React.FC<SeekerDetailDrawerProps> = ({
  seeker,
  isHeadAdmin,
  activityCounts,
  onClose,
  onViewMatches,
  onIssueReferral,
  onRequestDelete,
  onUpdated,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [photoError, setPhotoError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  // Editable form state
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [sex, setSex] = useState('');
  const [civilStatus, setCivilStatus] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [barangay, setBarangay] = useState('');
  const [address, setAddress] = useState('');
  const [educationalAttainment, setEducationalAttainment] = useState('');
  const [primaryDegree, setPrimaryDegree] = useState('');
  const [practicalSkills, setPracticalSkills] = useState<string[]>([]);
  const [newSkill, setNewSkill] = useState('');
  const [tradeCertifications, setTradeCertifications] = useState<string[]>([]);
  const [newCert, setNewCert] = useState('');
  const [geographicMobility, setGeographicMobility] = useState('local_only');
  const [jobSeekingStatus, setJobSeekingStatus] = useState('actively_looking');

  useEffect(() => {
    if (!seeker) return;
    setIsEditing(false);
    setPhotoError(false);
    setSaveError('');
    setFirstName(seeker.firstName || '');
    setMiddleName(seeker.middleName || '');
    setLastName(seeker.lastName || '');
    setDateOfBirth(seeker.dateOfBirth || '');
    setSex(seeker.sex || '');
    setCivilStatus(seeker.civilStatus || '');
    setContactNumber(seeker.contactNumber || '');
    setBarangay(seeker.barangay || '');
    setAddress(seeker.address || '');
    setEducationalAttainment(seeker.educationalAttainment || '');
    setPrimaryDegree(seeker.primaryDegree || '');
    setPracticalSkills(seeker.practicalSkills || seeker.tradeSkills || []);
    setTradeCertifications(seeker.tradeCertifications || []);
    setGeographicMobility(seeker.geographicMobility || 'local_only');
    setJobSeekingStatus((seeker as any).jobSeekingStatus || 'actively_looking');
  }, [seeker]);

  if (!seeker) return null;

  const fullName = [seeker.firstName, seeker.middleName, seeker.lastName]
    .filter(Boolean)
    .join(' ')
    .toUpperCase();

  const isDirty =
    firstName !== (seeker.firstName || '') ||
    middleName !== (seeker.middleName || '') ||
    lastName !== (seeker.lastName || '') ||
    dateOfBirth !== (seeker.dateOfBirth || '') ||
    sex !== (seeker.sex || '') ||
    civilStatus !== (seeker.civilStatus || '') ||
    contactNumber !== (seeker.contactNumber || '') ||
    barangay !== (seeker.barangay || '') ||
    address !== (seeker.address || '') ||
    educationalAttainment !== (seeker.educationalAttainment || '') ||
    primaryDegree !== (seeker.primaryDegree || '') ||
    geographicMobility !== (seeker.geographicMobility || 'local_only') ||
    jobSeekingStatus !== ((seeker as any).jobSeekingStatus || 'actively_looking') ||
    JSON.stringify(practicalSkills) !== JSON.stringify(seeker.practicalSkills || seeker.tradeSkills || []) ||
    JSON.stringify(tradeCertifications) !== JSON.stringify(seeker.tradeCertifications || []);

  const handleSave = async () => {
    if (!isHeadAdmin || isSaving || !isDirty) return;
    setIsSaving(true);
    setSaveError('');

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) {
        throw new Error('Your session has expired. Please sign in again.');
      }

      const computedAge = dateOfBirth ? Number(computeAgeFromDob(dateOfBirth)) || seeker.age : seeker.age;
      const bodyPayload = {
        firstName: firstName.trim().toUpperCase(),
        middleName: middleName.trim().toUpperCase(),
        lastName: lastName.trim().toUpperCase(),
        dateOfBirth: dateOfBirth.trim(),
        age: computedAge,
        sex: sex.trim(),
        civilStatus: civilStatus.trim(),
        contactNumber: contactNumber.trim(),
        barangay: barangay.trim(),
        address: address.trim().toUpperCase(),
        educationalAttainment: educationalAttainment.trim(),
        primaryDegree: primaryDegree.trim().toUpperCase(),
        practicalSkills,
        tradeCertifications,
        geographicMobility,
        jobSeekingStatus,
      };

      const resp = await fetch(resolveApiUrl(`/api/admin/seekers/${encodeURIComponent(seeker.id)}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(bodyPayload),
      });

      const contentType = resp.headers.get('content-type') || '';
      const json = contentType.includes('application/json') ? await resp.json() : null;

      if (!resp.ok || !json?.success) {
        throw new Error(json?.error || `HTTP ${resp.status}: Could not update seeker profile.`);
      }

      onUpdated({
        firstName: bodyPayload.firstName,
        middleName: bodyPayload.middleName,
        lastName: bodyPayload.lastName,
        dateOfBirth: bodyPayload.dateOfBirth,
        age: computedAge,
        sex: bodyPayload.sex,
        civilStatus: bodyPayload.civilStatus,
        contactNumber: bodyPayload.contactNumber,
        barangay: bodyPayload.barangay,
        address: bodyPayload.address,
        educationalAttainment: bodyPayload.educationalAttainment,
        primaryDegree: bodyPayload.primaryDegree,
        practicalSkills: bodyPayload.practicalSkills,
        tradeSkills: bodyPayload.practicalSkills,
        tradeCertifications: bodyPayload.tradeCertifications,
        geographicMobility: bodyPayload.geographicMobility as any,
      });
      setIsEditing(false);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save changes.');
    } finally {
      setIsSaving(false);
    }
  };

  const resumeUrl =
    seeker.resumeUrl ||
    (Array.isArray(seeker.resumes) && seeker.resumes.length > 0
      ? (seeker.resumes[0] as any)?.fileUrl || (seeker.resumes[0] as any)?.url
      : '');
  const resumeName =
    (Array.isArray(seeker.resumes) && seeker.resumes.length > 0
      ? (seeker.resumes[0] as any)?.fileName
      : '') || 'Uploaded Resume / Bio-Data';

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/50 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label={`Manage ${fullName}`}
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div className="relative z-10 w-full md:max-w-2xl bg-white dark:bg-slate-900 h-full flex flex-col shadow-2xl border-l border-slate-200 dark:border-white/10">
        {/* Top Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-white/10 flex items-start justify-between gap-3 bg-white dark:bg-slate-900">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 dark:bg-white/10 border border-slate-200 dark:border-white/15 overflow-hidden shrink-0">
              {seeker.profilePicture && !photoError ? (
                <img
                  src={seeker.profilePicture}
                  alt={fullName}
                  onError={() => setPhotoError(true)}
                  className="w-full h-full object-cover"
                />
              ) : null}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 mb-1">
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    seeker.isWalkIn
                      ? 'bg-blue-50 text-[#0B5FFF] border border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30'
                      : 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30'
                  }`}
                >
                  {seeker.isWalkIn ? 'WALK-IN' : 'ONLINE'}
                </span>
                {seeker.educationalAttainment && (
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300">
                    {seeker.educationalAttainment}
                  </span>
                )}
              </div>

              <h2 className="text-lg font-bold text-slate-900 dark:text-white truncate">
                {fullName || 'UNNAMED SEEKER'}
              </h2>

              {/* Identity disambiguation row */}
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5" />
                  {seeker.email || 'No login email (Walk-In)'}
                </span>
                {seeker.contactNumber && (
                  <span className="inline-flex items-center gap-1 font-mono">
                    <Phone className="w-3.5 h-3.5" />
                    {seeker.contactNumber}
                  </span>
                )}
                <span className="font-mono text-[11px] text-slate-400">
                  ID: {seeker.id.slice(0, 12)}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/15 flex items-center justify-center shrink-0"
            aria-label="Close drawer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Strip */}
        <div className="px-5 py-3 border-b border-slate-100 dark:border-white/10 bg-slate-50/70 dark:bg-slate-950/40 flex flex-wrap items-center gap-2">
          {isHeadAdmin && seeker.isWalkIn && (
            <button
              type="button"
              onClick={() => {
                setIsEditing((prev) => !prev);
                setSaveError('');
              }}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                isEditing
                  ? 'bg-slate-200 dark:bg-white/15 text-slate-900 dark:text-white'
                  : 'bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF]'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              {isEditing ? 'Cancel Editing' : 'Edit Walk-In Details'}
            </button>
          )}
          {!seeker.isWalkIn && (
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 px-2">
              Online seeker profile (read-only per RA 10173 ownership)
            </span>
          )}
          <button
            type="button"
            onClick={() => onViewMatches(seeker)}
            className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Compass className="w-3.5 h-3.5 text-[#0B5FFF] dark:text-blue-400" />
            View Job Matches
          </button>
          <button
            type="button"
            onClick={() => onIssueReferral(seeker)}
            className="min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <FileCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            Issue Referral Slip
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {saveError && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-sm text-red-700 dark:text-red-300">
              {saveError}
            </div>
          )}

          {isEditing && isHeadAdmin ? (
            /* ==================== EDIT MODE (HEAD ADMIN ONLY) ==================== */
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Middle Name
                  </label>
                  <input
                    type="text"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Birthdate
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Sex / Gender
                  </label>
                  <select
                    value={sex}
                    onChange={(e) => setSex(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  >
                    <option value="">Select</option>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Civil Status
                  </label>
                  <select
                    value={civilStatus}
                    onChange={(e) => setCivilStatus(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  >
                    <option value="">Select</option>
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Widowed">Widowed</option>
                    <option value="Separated">Separated</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={contactNumber}
                    onChange={(e) => setContactNumber(e.target.value)}
                    placeholder="+639123456789"
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Barangay (Roxas)
                  </label>
                  <select
                    value={barangay}
                    onChange={(e) => setBarangay(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  >
                    <option value="">Select Barangay</option>
                    {ROXAS_BARANGAYS.map((b) => (
                      <option key={b} value={b}>
                        Brgy. {b}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Street / Full Address
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value.toUpperCase())}
                  className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Educational Attainment
                  </label>
                  <select
                    value={educationalAttainment}
                    onChange={(e) => setEducationalAttainment(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  >
                    <option value="">Select</option>
                    {EDUCATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Course / Strand
                  </label>
                  <CourseAutocompleteInput
                    value={primaryDegree}
                    onChange={setPrimaryDegree}
                    educationLevel={educationalAttainment}
                    placeholder="E.G. BS COMPUTER SCIENCE"
                    showHelperCaption={false}
                    className="min-h-[44px] bg-white dark:bg-slate-800"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Geographic Mobility
                  </label>
                  <select
                    value={geographicMobility}
                    onChange={(e) => setGeographicMobility(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  >
                    {MOBILITY_OPTIONS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Job-Seeking Status
                  </label>
                  <select
                    value={jobSeekingStatus}
                    onChange={(e) => setJobSeekingStatus(e.target.value)}
                    className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  >
                    {SEEKING_STATUS_OPTIONS.map((st) => (
                      <option key={st.value} value={st.value}>
                        {st.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Practical / Trade Skills chips */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Practical / Trade Skills
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={newSkill}
                    onChange={(e) => setNewSkill(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newSkill.trim()) {
                        e.preventDefault();
                        if (!practicalSkills.includes(newSkill.trim())) {
                          setPracticalSkills([...practicalSkills, newSkill.trim()]);
                        }
                        setNewSkill('');
                      }
                    }}
                    placeholder="Add skill..."
                    className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newSkill.trim() && !practicalSkills.includes(newSkill.trim())) {
                        setPracticalSkills([...practicalSkills, newSkill.trim()]);
                        setNewSkill('');
                      }
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold text-xs inline-flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {practicalSkills.map((sk) => (
                    <span
                      key={sk}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 text-xs font-medium"
                    >
                      {sk}
                      <button
                        type="button"
                        onClick={() => setPracticalSkills(practicalSkills.filter((x) => x !== sk))}
                        aria-label={`Remove ${sk}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {/* TESDA Certifications chips */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  TESDA Certifications
                </label>
                <div className="flex gap-2 mb-2">
                  <input
                    type="text"
                    value={newCert}
                    onChange={(e) => setNewCert(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newCert.trim()) {
                        e.preventDefault();
                        if (!tradeCertifications.includes(newCert.trim())) {
                          setTradeCertifications([...tradeCertifications, newCert.trim()]);
                        }
                        setNewCert('');
                      }
                    }}
                    placeholder="Add TESDA NC II / certification..."
                    className="flex-1 min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newCert.trim() && !tradeCertifications.includes(newCert.trim())) {
                        setTradeCertifications([...tradeCertifications, newCert.trim()]);
                        setNewCert('');
                      }
                    }}
                    className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 font-semibold text-xs inline-flex items-center gap-1"
                  >
                    <Plus className="w-4 h-4" /> Add
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {tradeCertifications.map((cert) => (
                    <span
                      key={cert}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
                    >
                      {cert}
                      <button
                        type="button"
                        onClick={() =>
                          setTradeCertifications(tradeCertifications.filter((x) => x !== cert))
                        }
                        aria-label={`Remove ${cert}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* ==================== READ MODE ==================== */
            <>
              {/* Activity Summary */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Applications</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {activityCounts.applications}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Interviews</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {activityCounts.interviews}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Invitations</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {activityCounts.invitations}
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Referrals</span>
                  <span className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                    {activityCounts.referrals}
                  </span>
                </div>
              </div>

              {/* Personal & Contact Info */}
              <section className="rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5" /> Personal & Contact Information
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-slate-400">Full Name</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">{fullName || '—'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Birthdate / Age</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {seeker.dateOfBirth || '—'} {seeker.age ? `(Age ${seeker.age})` : ''}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Sex / Civil Status</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {[seeker.sex, seeker.civilStatus].filter(Boolean).join(' · ') || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Phone</dt>
                    <dd className="font-mono text-slate-800 dark:text-slate-200">
                      {seeker.contactNumber || '—'}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-slate-400">Barangay & Address</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {seeker.address || (seeker.barangay ? `Brgy. ${seeker.barangay}, Roxas, Oriental Mindoro` : 'Roxas, Oriental Mindoro')}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Education & Qualifications */}
              <section className="rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <GraduationCap className="w-3.5 h-3.5" /> Education & Qualifications
                </h3>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2 text-sm">
                  <div>
                    <dt className="text-xs text-slate-400">Educational Attainment</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">
                      {seeker.educationalAttainment || '—'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-400">Course / Strand</dt>
                    <dd className="font-medium text-slate-800 dark:text-slate-200">
                      {seeker.primaryDegree || '—'}
                    </dd>
                  </div>
                </dl>
              </section>

              {/* Skills, TESDA & Work Preferences */}
              <section className="rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Award className="w-3.5 h-3.5" /> Skills, TESDA & Work Preferences
                </h3>
                <div>
                  <span className="text-xs text-slate-400 block mb-1">Practical / Trade Skills</span>
                  {(seeker.practicalSkills || seeker.tradeSkills || []).length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {(seeker.practicalSkills || seeker.tradeSkills || []).map((sk) => (
                        <span
                          key={sk}
                          className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-medium"
                        >
                          {sk}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No skills listed yet.</p>
                  )}
                </div>

                <div>
                  <span className="text-xs text-slate-400 block mb-1">TESDA Certifications</span>
                  {(seeker.tradeCertifications || []).length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {(seeker.tradeCertifications || []).map((cert) => (
                        <span
                          key={cert}
                          className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-medium"
                        >
                          {cert}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-400">No TESDA certifications listed.</p>
                  )}
                </div>

                <div className="flex flex-wrap gap-4 text-xs text-slate-600 dark:text-slate-300 pt-1">
                  <span className="inline-flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5 text-slate-400" />
                    Mobility: <strong className="capitalize">{(seeker.geographicMobility || 'local_only').replace(/_/g, ' ')}</strong>
                  </span>
                  {seeker.jobPreferences?.employmentTypes?.length ? (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      Types: <strong>{seeker.jobPreferences.employmentTypes.join(', ')}</strong>
                    </span>
                  ) : null}
                </div>
              </section>

              {/* Uploaded Documents & Media */}
              <section className="rounded-2xl border border-slate-200 dark:border-white/10 p-4 space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" /> Uploaded Documents & Media
                </h3>
                {resumeUrl ? (
                  <a
                    href={resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between p-3 rounded-xl bg-blue-50/60 dark:bg-blue-500/10 border border-blue-200/80 dark:border-blue-500/30 text-sm font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/20 transition-colors"
                  >
                    <span className="truncate">{resumeName}</span>
                    <ExternalLink className="w-4 h-4 shrink-0 ml-2" />
                  </a>
                ) : (
                  <p className="text-xs text-slate-400">No resume uploaded yet.</p>
                )}
              </section>

              {/* Head Admin–Only Danger Zone */}
              {isHeadAdmin && (
                <section className="rounded-2xl border border-red-200 dark:border-red-500/30 bg-red-50/40 dark:bg-red-500/5 p-4 space-y-3">
                  <div>
                    <h3 className="text-xs font-bold uppercase tracking-wider text-red-700 dark:text-red-300">
                      Danger Zone (Head Admin Only)
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                      Permanently remove this {seeker.isWalkIn ? 'walk-in record' : 'job seeker account'} across Supabase Auth, Database, Storage, and local caches. This action is logged in Audit Logs.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRequestDelete(seeker)}
                    className="min-h-[44px] px-4 rounded-xl border border-red-300 dark:border-red-500/40 text-red-700 dark:text-red-300 hover:bg-red-50 dark:hover:bg-red-500/15 text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                    {seeker.isWalkIn ? 'Delete Walk-In Record' : 'Delete Account'}
                  </button>
                </section>
              )}
            </>
          )}
        </div>

        {/* Sticky Bottom Bar in Edit Mode */}
        {isEditing && isHeadAdmin && (
          <div className="px-5 py-4 border-t border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => setIsEditing(false)}
              className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold"
            >
              Discard
            </button>
            <button
              type="button"
              disabled={!isDirty || isSaving}
              onClick={handleSave}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-45 text-[#FFFFFF] text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Changes
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
