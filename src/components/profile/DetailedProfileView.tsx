import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Edit2,
  FileText,
  Mail,
  MapPin,
  Phone,
  Globe,
  Briefcase,
  ChevronRight,
  Upload,
  Eye,
  GraduationCap,
} from 'lucide-react';
import { EmployerProfile, JobPost, JobSeekerProfile, ResumeFile } from '../../types';
import { SecureDocumentFile, SecureDocumentViewer } from '../SecureDocumentViewer';
import { ProfilePhotoSheet } from './ProfilePhotoSheet';
import { resumeToSecureDocument } from '../../utils/secureDocumentHelper';
import { getJobSeekingStatusDisplay } from '../../utils/jobSeekingStatus';

export interface DetailedProfileViewProps {
  profileType: 'job_seeker' | 'employer';
  seekerProfile?: JobSeekerProfile | null;
  employerProfile?: EmployerProfile | null;
  /** Strictly true ONLY when currentUser is the authenticated owner of this profile */
  isOwner: boolean;
  onBack: () => void;
  backLabel?: string;
  onEditInfo?: () => void;
  onUploadPhotoFile?: (file: File) => void;
  onSaveCroppedPhotoBlob?: (blob: Blob) => Promise<void>;
  onRemovePhoto?: () => Promise<void> | void;
  onUploadResume?: () => void;
  onViewResume?: (resume: ResumeFile) => void;
  jobSeekingStatus?: string | null;
  onOpenJobSeekingStatus?: () => void;
  employerJobs?: JobPost[];
  onSelectJob?: (jobId: string) => void;
  /** Owner-only supplemental sections (e.g., Employer PESO verification documents or Seeker resume tools) */
  extraOwnerSections?: React.ReactNode;
}

export const DetailedProfileView: React.FC<DetailedProfileViewProps> = ({
  profileType,
  seekerProfile,
  employerProfile,
  isOwner,
  onBack,
  backLabel = 'Back',
  onEditInfo,
  onUploadPhotoFile,
  onSaveCroppedPhotoBlob,
  onRemovePhoto,
  onUploadResume,
  onViewResume,
  jobSeekingStatus,
  onOpenJobSeekingStatus,
  employerJobs = [],
  onSelectJob,
  extraOwnerSections,
}) => {
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const [viewerFile, setViewerFile] = useState<SecureDocumentFile | null>(null);
  const [isPhotoSheetOpen, setIsPhotoSheetOpen] = useState(false);
  const [photoLoadErr, setPhotoLoadErr] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !isOwner || !onUploadPhotoFile) return;
    onUploadPhotoFile(file);
    e.target.value = '';
  };

  if (profileType === 'job_seeker') {
    if (!seekerProfile) return null;

    const firstName = (seekerProfile.firstName || '').trim();
    const middleName = (seekerProfile.middleName || '').trim();
    const lastName = (seekerProfile.lastName || '').trim();
    const fullName = [
      firstName,
      middleName ? `${middleName[0].toUpperCase()}.` : '',
      lastName,
    ]
      .filter(Boolean)
      .join(' ')
      .trim();

    const headline = (
      seekerProfile.primaryDegree ||
      seekerProfile.jobTitle ||
      seekerProfile.preferredJobTitle ||
      seekerProfile.educationalAttainment ||
      ''
    ).trim();

    const summary = (
      seekerProfile.bio ||
      seekerProfile.professionalSummary ||
      seekerProfile.summary ||
      ''
    ).trim();

    const skills = Array.from(
      new Set([
        ...(seekerProfile.technicalSkills || []),
        ...(seekerProfile.softSkills || []),
        ...(seekerProfile.tradeSkills || []),
        ...(seekerProfile.administrativeSkills || []),
        ...(seekerProfile.serviceHospitalitySkills || []),
        ...(seekerProfile.salesCustomerSkills || []),
        ...(seekerProfile.itCreativeSkills || []),
      ].filter((s) => Boolean(s && s.trim())))
    );

    const phone = (seekerProfile.contactNumber || seekerProfile.phone || '').trim();
    const email = (seekerProfile.email || '').trim();
    const location = [
      seekerProfile.barangay ? `Brgy. ${seekerProfile.barangay}` : '',
      seekerProfile.cityMunicipality || seekerProfile.municipality || '',
      seekerProfile.province || (seekerProfile.municipality ? 'Oriental Mindoro' : ''),
    ]
      .filter(Boolean)
      .join(', ');

    const photoUrl = seekerProfile.profilePicture || seekerProfile.avatarUrl || '';
    const resumes = seekerProfile.resumes || [];
    const education = seekerProfile.education || [];
    const workExperience = seekerProfile.workExperience || [];

    return (
      <div className="min-h-dvh bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-5 sm:py-8 px-4 pb-28 lg:pb-12">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Top Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-xs font-semibold text-[#111111] transition-colors cursor-pointer"
              aria-label={backLabel}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{backLabel}</span>
            </button>

            <span className="text-xs font-semibold text-[#6B7280] truncate">
              {isOwner ? 'My Profile' : 'Job Seeker Profile'}
            </span>

            {isOwner && onEditInfo ? (
              <button
                type="button"
                onClick={onEditInfo}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-full bg-[#0B5FFF] hover:bg-[#1D4ED8] dark:bg-[#2563EB] text-[#FFFFFF] text-xs font-semibold transition-colors cursor-pointer"
              >
                <Edit2 className="w-3.5 h-3.5" />
                <span>Edit Info</span>
              </button>
            ) : (
              <div className="w-16 sm:w-20" />
            )}
          </div>

          {/* Main Detailed Profile Card */}
          <section className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-4 sm:p-8">
            {isOwner && (
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
                aria-label="Upload Profile Picture"
              />
            )}

            <div className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-9">
              {/* Compact 1:1 Interactive Photo Badge */}
              <div className="shrink-0 flex flex-col items-center">
                <div className="relative">
                  <button
                    type="button"
                    disabled={!isOwner}
                    onClick={() => isOwner && setIsPhotoSheetOpen(true)}
                    aria-label="Profile picture options"
                    className={`w-28 h-28 sm:w-32 sm:h-32 md:w-36 md:h-36 rounded-2xl overflow-hidden bg-slate-100 dark:bg-white/10 block ${
                      photoUrl && !photoLoadErr
                        ? 'border border-slate-200 dark:border-white/15'
                        : 'border-2 border-dashed border-slate-300 dark:border-white/20'
                    } ${isOwner ? 'cursor-pointer hover:border-[#0B5FFF] transition-colors focus-visible:outline-2 focus-visible:outline-[#0B5FFF]' : ''}`}
                  >
                    {photoUrl && !photoLoadErr ? (
                      <img
                        src={photoUrl}
                        alt={fullName || 'Profile Photo'}
                        onError={() => setPhotoLoadErr(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                  </button>

                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setIsPhotoSheetOpen(true)}
                      aria-label="Change profile picture"
                      className="absolute -bottom-2 -right-2 w-10 h-10 rounded-full border-2 border-white dark:border-slate-900 bg-slate-100 hover:bg-slate-200 text-slate-900 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-white shadow-sm flex items-center justify-center cursor-pointer transition-colors"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {isOwner && onSaveCroppedPhotoBlob && (
                  <ProfilePhotoSheet
                    isOpen={isPhotoSheetOpen}
                    photoUrl={photoUrl && !photoLoadErr ? photoUrl : undefined}
                    onClose={() => setIsPhotoSheetOpen(false)}
                    onSaveCroppedBlob={async (blob) => {
                      await onSaveCroppedPhotoBlob(blob);
                      setPhotoLoadErr(false);
                    }}
                    onRemovePhoto={onRemovePhoto}
                  />
                )}
              </div>

              {/* Details Column */}
              <div className="flex-1 min-w-0 w-full space-y-5">
                {/* Identity */}
                <div>
                  <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111] tracking-tight leading-tight">
                    {fullName || 'Unnamed Applicant'}
                  </h1>
                  {headline && (
                    <p className="text-sm text-[#6B7280] font-medium mt-1">{headline}</p>
                  )}

                  {/* Live Job Seeking Status Pill */}
                  {(() => {
                    const statusInfo = getJobSeekingStatusDisplay(
                      jobSeekingStatus !== undefined
                        ? jobSeekingStatus
                        : (seekerProfile as any)?.jobSeekingStatus
                    );
                    if (isOwner && onOpenJobSeekingStatus) {
                      return (
                        <button
                          type="button"
                          onClick={onOpenJobSeekingStatus}
                          title={statusInfo.subtitle}
                          aria-label={`Job seeking status: ${statusInfo.label}. Click to change.`}
                          className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] max-w-full rounded-full border text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer ${statusInfo.badgeClass}`}
                        >
                          <span className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dotClass}`} aria-hidden="true" />
                          <span className="truncate">{statusInfo.label}</span>
                          <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-75" aria-hidden="true" />
                        </button>
                      );
                    }
                    return (
                      <span
                        title={statusInfo.subtitle}
                        className={`mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] max-w-full rounded-full border text-xs font-semibold ${statusInfo.badgeClass}`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${statusInfo.dotClass}`} aria-hidden="true" />
                        <span className="truncate">{statusInfo.label}</span>
                      </span>
                    );
                  })()}
                </div>

                <hr className="border-[#EAEAEA]" />

                {/* Professional Summary */}
                <div className="space-y-1.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Professional Summary
                  </h2>
                  {summary ? (
                    <p className="text-sm text-[#111111] leading-relaxed whitespace-pre-line">
                      {summary}
                    </p>
                  ) : (
                    <p className="text-xs text-[#525866]">
                      {isOwner
                        ? 'No professional summary added yet. Tap Edit Info to add one.'
                        : 'No professional summary provided.'}
                    </p>
                  )}
                </div>

                {/* Skills & Competencies */}
                <div className="space-y-2">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Skills &amp; Competencies
                  </h2>
                  {skills.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {skills.map((skill) => (
                        <span
                          key={skill}
                          className="px-3 py-1 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] text-xs font-medium text-[#111111]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[#525866]">
                      {isOwner
                        ? 'No skills added yet. Tap Edit Info to list your skills.'
                        : 'No skills listed.'}
                    </p>
                  )}
                </div>

                {/* Contact Information */}
                <div className="pt-4 border-t border-[#EAEAEA] space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                    Contact Information
                  </h2>
                  <div className="space-y-2 text-xs text-[#111111]">
                    <div className="flex items-center gap-2.5">
                      <Phone className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                      <span className="text-[#6B7280] w-16 shrink-0">Phone</span>
                      <span className="font-medium break-all">{phone || 'Not provided'}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <Mail className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                      <span className="text-[#6B7280] w-16 shrink-0">Email</span>
                      <span className="font-medium break-all">{email || 'Not provided'}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                      <span className="text-[#6B7280] w-16 shrink-0">Location</span>
                      <span className="font-medium">{location || 'Not provided'}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Resume / Credentials Card */}
          <section className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-[#111111]">Resume &amp; Credentials</h2>
                <p className="text-xs text-[#6B7280]">
                  Uploaded curriculum vitae and supporting qualification records
                </p>
              </div>
              {isOwner && onUploadResume && (
                <button
                  type="button"
                  onClick={onUploadResume}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F7F7F8] hover:border-[#111111] border border-[#EAEAEA] text-xs font-semibold text-[#111111] transition-colors cursor-pointer shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{resumes.length > 0 ? 'Update Resume' : 'Upload Resume'}</span>
                </button>
              )}
            </div>

            {resumes.length === 0 ? (
              <div className="p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-xs text-[#6B7280]">
                {isOwner
                  ? 'No resume uploaded yet. Upload your resume to attach it automatically when applying.'
                  : 'No resume attachment uploaded yet.'}
              </div>
            ) : (
              <div className="space-y-2">
                {resumes.map((res) => (
                  <div
                    key={res.id}
                    className="p-3.5 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-[10px] bg-[#FFFFFF] border border-[#EAEAEA] flex items-center justify-center text-[#111111] shrink-0">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111] truncate">
                          {res.fileName}
                        </p>
                        <p className="text-[11px] text-[#6B7280]">
                          {res.fileSize || 'Document'}
                          {res.uploadedAt
                            ? ` · Uploaded ${new Date(res.uploadedAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })}`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setViewerFile(resumeToSecureDocument(res, seekerProfile))}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-[11px] font-semibold shrink-0 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>View</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Education & Work History if available */}
            {(education.length > 0 || workExperience.length > 0) && (
              <div className="pt-4 border-t border-[#EAEAEA] grid grid-cols-1 sm:grid-cols-2 gap-4">
                {education.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5" />
                      <span>Education</span>
                    </h3>
                    <div className="space-y-2">
                      {education.map((edu) => (
                        <div
                          key={edu.id}
                          className="p-3 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-xs"
                        >
                          <p className="font-semibold text-[#111111]">{edu.degreeCourse}</p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5">
                            {edu.school}
                            {edu.yearGraduated ? ` · ${edu.yearGraduated}` : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {workExperience.length > 0 && (
                  <div className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280] flex items-center gap-1.5">
                      <Briefcase className="w-3.5 h-3.5" />
                      <span>Work Experience</span>
                    </h3>
                    <div className="space-y-2">
                      {workExperience.map((exp) => (
                        <div
                          key={exp.id}
                          className="p-3 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-xs"
                        >
                          <p className="font-semibold text-[#111111]">{exp.position}</p>
                          <p className="text-[11px] text-[#6B7280] mt-0.5">
                            {exp.company}
                            {exp.startDate
                              ? ` · ${exp.startDate} – ${exp.isCurrent ? 'Present' : exp.endDate}`
                              : ''}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Owner-only supplemental sections */}
          {isOwner && extraOwnerSections}
        </div>

        {/* Protected In-App Document Viewer for Resumes & Credentials */}
        <SecureDocumentViewer
          isOpen={Boolean(viewerFile)}
          onClose={() => setViewerFile(null)}
          file={viewerFile}
        />
      </div>
    );
  }

  // ==================== EMPLOYER PROFILE VIEW ====================
  if (!employerProfile) return null;

  const companyName = (employerProfile.companyName || '').trim();
  const industry = (employerProfile.industry || '').trim();
  const isVerified = employerProfile.status === 'verified';
  const overview = (
    employerProfile.companyDescription ||
    employerProfile.description ||
    ''
  ).trim();
  const address = [
    employerProfile.address || '',
    employerProfile.municipality &&
    !(employerProfile.address || '').toLowerCase().includes(employerProfile.municipality.toLowerCase())
      ? `${employerProfile.municipality}, Oriental Mindoro`
      : '',
  ]
    .filter(Boolean)
    .join(', ');
  const email = (employerProfile.email || '').trim();
  const phone = (employerProfile.contactNumber || employerProfile.hrContactNumber || '').trim();
  const website = (employerProfile.website || '').trim();
  const logoUrl = employerProfile.logoUrl || '';
  const activeJobs = employerJobs.filter((j) => j.status === 'active');

  return (
    <div className="min-h-dvh bg-[#F7F7F8] text-[#111111] font-['Inter',sans-serif] py-5 sm:py-8 px-4 pb-28 lg:pb-12">
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Top Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-xs font-semibold text-[#111111] transition-colors cursor-pointer"
            aria-label={backLabel}
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{backLabel}</span>
          </button>

          <span className="text-xs font-semibold text-[#6B7280] truncate">
            {isOwner ? 'Company Profile' : 'Employer Profile'}
          </span>

          {isOwner && onEditInfo ? (
            <button
              type="button"
              onClick={onEditInfo}
              className="inline-flex items-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-white/15 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              <span>Edit Info</span>
            </button>
          ) : (
            <div className="w-16 sm:w-20" />
          )}
        </div>

        {/* Main Detailed Employer Profile Card */}
        <section className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-4 sm:p-8">
          {isOwner && (
            <input
              ref={photoInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
              aria-label="Upload Company Logo"
            />
          )}

          <div className="flex flex-col md:flex-row items-center md:items-start gap-6 md:gap-9">
            {/* Logo Frame */}
            <div className="w-36 sm:w-44 shrink-0 flex flex-col items-center">
              <div
                onClick={
                  isOwner && onUploadPhotoFile
                    ? () => photoInputRef.current?.click()
                    : undefined
                }
                className={`w-full aspect-square rounded-[16px] overflow-hidden bg-[#F7F7F8] ${
                  logoUrl
                    ? 'border border-[#EAEAEA]'
                    : 'border-2 border-dashed border-[#D1D5DB]'
                } ${isOwner && onUploadPhotoFile ? 'cursor-pointer hover:border-[#111111] transition-colors' : ''}`}
              >
                {logoUrl ? (
                  <img
                    src={logoUrl}
                    alt={companyName || 'Company Logo'}
                    className="w-full h-full object-cover"
                  loading="lazy" decoding="async"/>
                ) : null}
              </div>

              {/* Owner-only Logo Upload Controls */}
              {isOwner && onUploadPhotoFile && (
                <div className="w-full mt-3 space-y-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => photoInputRef.current?.click()}
                    className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white border border-slate-200 dark:border-white/15 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>{logoUrl ? 'Change Company Logo' : 'Upload Company Logo'}</span>
                  </button>
                  {logoUrl && onRemovePhoto && (
                    <button
                      type="button"
                      onClick={onRemovePhoto}
                      className="text-[11px] font-medium text-[#6B7280] hover:text-rose-600 transition-colors cursor-pointer"
                    >
                      Remove Logo
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Company Info */}
            <div className="flex-1 min-w-0 w-full space-y-5">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h1 className="text-2xl sm:text-3xl font-semibold text-[#111111] tracking-tight leading-tight">
                    {companyName || 'Employer Profile'}
                  </h1>
                  {isVerified && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-medium">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Verified</span>
                    </span>
                  )}
                </div>
                {industry && <p className="text-sm text-[#6B7280] font-medium mt-1">{industry}</p>}
              </div>

              <hr className="border-[#EAEAEA]" />

              {/* Company Overview / About */}
              <div className="space-y-1.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  Company Overview
                </h2>
                {overview ? (
                  <p className="text-sm text-[#111111] leading-relaxed whitespace-pre-line">
                    {overview}
                  </p>
                ) : (
                  <p className="text-xs text-[#525866]">
                    {isOwner
                      ? 'No company overview added yet. Tap Edit Info to describe your organization.'
                      : 'No company overview provided.'}
                  </p>
                )}
              </div>

              {/* Contact & Business Information */}
              <div className="pt-4 border-t border-[#EAEAEA] space-y-2.5">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-[#6B7280]">
                  Contact &amp; Business Information
                </h2>
                <div className="space-y-2 text-xs text-[#111111]">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="w-3.5 h-3.5 text-[#6B7280] shrink-0 mt-0.5" />
                    <span className="text-[#6B7280] w-16 shrink-0">Address</span>
                    <span className="font-medium">{address || 'Not provided'}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Mail className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                    <span className="text-[#6B7280] w-16 shrink-0">Email</span>
                    <span className="font-medium break-all">{email || 'Not provided'}</span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Phone className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                    <span className="text-[#6B7280] w-16 shrink-0">Phone</span>
                    <span className="font-medium break-all">{phone || 'Not provided'}</span>
                  </div>
                  {website && (
                    <div className="flex items-center gap-2.5">
                      <Globe className="w-3.5 h-3.5 text-[#6B7280] shrink-0" />
                      <span className="text-[#6B7280] w-16 shrink-0">Website</span>
                      <a
                        href={/^https?:\/\//i.test(website) ? website : `https://${website}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-[#111111] hover:underline break-all"
                      >
                        {website}
                      </a>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Posted Job Vacancies Card */}
        <section className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#111111]">Posted Job Vacancies</h2>
              <p className="text-xs text-[#6B7280]">
                Active roles currently open at {companyName || 'this company'}
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] text-[11px] font-semibold text-[#111111] tabular-nums">
              {activeJobs.length} Active
            </span>
          </div>

          {activeJobs.length === 0 ? (
            <div className="p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] text-xs text-[#6B7280]">
              No active job vacancies posted yet.
            </div>
          ) : (
            <div className="space-y-2.5">
              {activeJobs.map((job) => (
                <button
                  key={job.id}
                  type="button"
                  onClick={() => onSelectJob && onSelectJob(job.id)}
                  className="w-full text-left p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] hover:border-[#111111] transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold text-[#111111] truncate">{job.title}</p>
                    <p className="text-xs text-[#6B7280] truncate">
                      {job.employmentType} · {job.workSetup || 'On-site'} ·{' '}
                      {job.workLocation || job.municipality || 'Roxas, Oriental Mindoro'}
                    </p>
                    {job.salaryRange && (
                      <p className="text-xs font-medium text-[#111111] tabular-nums">
                        {job.salaryRange}
                      </p>
                    )}
                  </div>
                  <ChevronRight className="w-4 h-4 text-[#525866] group-hover:text-[#111111] shrink-0 transition-colors" />
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Owner-only supplemental sections (e.g., Business Verification & Documents) */}
        {isOwner && extraOwnerSections}
      </div>
    </div>
  );
};
