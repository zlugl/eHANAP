import React, { useEffect, useId, useMemo, useState } from 'react';
import {
  X,
  FileText,
  MapPin,
  Phone,
  Mail,
  Award,
  ShieldCheck,
  Upload,
  Edit3,
  Eye,
  Lock,
} from 'lucide-react';
import { JobSeekerProfile, ResumeFile } from '../types';
import { SecureDocumentViewer } from './SecureDocumentViewer';
import { getBuiltResume, getResumeIdPhotoUrl, getUploadedResumes } from '../utils/resumeSourceHelpers';

export interface ResumePDFExportModalProps {
  isOpen: boolean;
  seeker: JobSeekerProfile | null;
  onClose: () => void;
  onOpenResumeBuilder?: () => void;
  onOpenUploadResume?: () => void;
}

export const ResumePDFExportModal: React.FC<ResumePDFExportModalProps> = ({
  isOpen,
  seeker,
  onClose,
  onOpenResumeBuilder,
  onOpenUploadResume,
}) => {
  const titleId = useId();
  const [template, setTemplate] = useState<'modern' | 'executive' | 'classic'>('modern');
  const [previewMode, setPreviewMode] = useState<'uploaded' | 'builder'>('builder');
  const [selectedUploadedId, setSelectedUploadedId] = useState<string>('');
  const [isWatermarkedViewerOpen, setIsWatermarkedViewerOpen] = useState(false);

  const uploadedResumeFiles: ResumeFile[] = useMemo(() => getUploadedResumes(seeker), [seeker]);
  const builtResume: ResumeFile | null = useMemo(() => getBuiltResume(seeker), [seeker]);
  const hasBuiltResume = Boolean(builtResume);
  const resumeIdPhotoUrl = useMemo(() => getResumeIdPhotoUrl(seeker), [seeker]);

  // Select best default source when modal opens:
  // 1. Uploaded Resume File (protected watermarked viewer)
  // 2. Built Resume (formatted A4 sheet with 2x2 ID photo)
  // 3. Clean empty state when neither exists
  useEffect(() => {
    if (!isOpen) {
      setIsWatermarkedViewerOpen(false);
      return;
    }
    if (uploadedResumeFiles.length > 0) {
      const preferred =
        uploadedResumeFiles.find((r) => r.isDefault || r.id === seeker?.activeResumeId) ||
        uploadedResumeFiles[0];
      setSelectedUploadedId(preferred.id);
      setPreviewMode('uploaded');
      setIsWatermarkedViewerOpen(true);
    } else {
      setSelectedUploadedId('');
      setPreviewMode('builder');
      setIsWatermarkedViewerOpen(false);
    }
  }, [isOpen, uploadedResumeFiles, seeker?.activeResumeId]);

  useEffect(() => {
    if (!isOpen || isWatermarkedViewerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isWatermarkedViewerOpen, onClose]);

  if (!isOpen || !seeker) return null;

  const activeUploadedFile =
    uploadedResumeFiles.find((r) => r.id === selectedUploadedId) || uploadedResumeFiles[0] || null;

  const rawMiddle = (seeker.middleName || (seeker as any).middleInitial || '').trim();
  const middleInitial = rawMiddle ? `${rawMiddle[0].toUpperCase()}.` : '';
  const candidateFullName = [
    (seeker.firstName || '').trim(),
    middleInitial,
    (seeker.lastName || '').trim(),
  ]
    .filter(Boolean)
    .join(' ')
    .trim();

  const locationDisplay = [
    (seeker.address || '').trim(),
    (seeker.barangay || '').trim() ? `Brgy. ${(seeker.barangay || '').trim()}` : '',
    (seeker.municipality || '').trim(),
  ]
    .filter(Boolean)
    .join(', ');

  const phoneDisplay = (seeker.contactNumber || seeker.phone || '').trim();
  const summaryText = (seeker.professionalSummary || seeker.summary || '').trim();

  // Direct protected in-app watermarked viewer when previewing an uploaded file
  if (previewMode === 'uploaded' && activeUploadedFile && isWatermarkedViewerOpen) {
    return (
      <>
        <SecureDocumentViewer
          isOpen={true}
          onClose={() => {
            setIsWatermarkedViewerOpen(false);
            if (!hasBuiltResume) {
              onClose();
            } else {
              setPreviewMode('builder');
            }
          }}
          viewerName={candidateFullName || seeker.email}
          viewerEmail={seeker.email}
          file={{
            fileName: activeUploadedFile.fileName,
            fileUrl: activeUploadedFile.fileUrl,
            fileSize: activeUploadedFile.fileSize,
            documentType: 'UPLOADED RESUME',
          }}
        />
        {/* Clean switcher bar when seeker also has a Built Resume */}
        {hasBuiltResume && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-2 px-3 py-2 rounded-full bg-[#111111]/95 text-white border border-white/20 shadow-xl text-xs font-medium">
            <span className="text-white/75 hidden sm:inline">Viewing Uploaded File</span>
            <button
              type="button"
              onClick={() => {
                setIsWatermarkedViewerOpen(false);
                setPreviewMode('builder');
              }}
              className="px-3 py-1 rounded-full bg-white text-[#111111] font-semibold hover:bg-slate-100 cursor-pointer transition-colors"
            >
              Switch to Built Resume
            </button>
          </div>
        )}
      </>
    );
  }

  const hasNeither = uploadedResumeFiles.length === 0 && !hasBuiltResume;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 overflow-y-auto font-['Inter',sans-serif]"
    >
      <div className="bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] w-full max-w-4xl rounded-[22px] shadow-2xl border border-[#EAEAEA] dark:border-[#2A2D36] overflow-hidden my-auto flex flex-col max-h-[95dvh] sm:max-h-[92dvh]">
        {/* Top Control Bar */}
        <header className="p-4 sm:p-5 bg-[#111111] dark:bg-[#0D0F13] text-white border-b border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-emerald-300 shrink-0">
              <Eye className="w-4 h-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 id={titleId} className="font-semibold text-sm sm:text-base text-white truncate">
                  Preview Resume
                </h2>
                <span className="text-[10px] bg-emerald-900/90 text-emerald-200 border border-emerald-700/80 px-2 py-0.5 rounded-full font-semibold inline-flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" aria-hidden="true" />
                  <span>Protected In-App View</span>
                </span>
              </div>
              <p className="text-xs text-white/70 truncate">
                {candidateFullName || seeker.email || 'Job Seeker Resume Preview'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto justify-end">
            {uploadedResumeFiles.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setPreviewMode('uploaded');
                  setIsWatermarkedViewerOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>View Uploaded File</span>
              </button>
            )}

            {hasBuiltResume && (
              <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl border border-white/15 text-xs">
                {(['modern', 'executive', 'classic'] as const).map((styleId) => (
                  <button
                    key={styleId}
                    type="button"
                    onClick={() => setTemplate(styleId)}
                    className={`px-2.5 py-1 text-[11px] rounded-lg capitalize transition-colors cursor-pointer ${
                      template === styleId
                        ? 'bg-white text-[#111111] font-semibold'
                        : 'text-white/75 hover:text-white'
                    }`}
                  >
                    {styleId}
                  </button>
                ))}
              </div>
            )}

            {onOpenResumeBuilder && !hasNeither && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenResumeBuilder();
                }}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              aria-label="Close resume preview"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="p-4 sm:p-7 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto bg-[#F7F7F8] dark:bg-[#0D0F13] flex-1">
          {hasNeither ? (
            <div className="max-w-md mx-auto my-8 bg-[#FFFFFF] dark:bg-[#17191E] rounded-[20px] border border-[#EAEAEA] dark:border-[#2A2D36] p-8 text-center space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] flex items-center justify-center mx-auto text-[#525866] dark:text-[#A1A7B5]">
                <FileText className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-[#111111] dark:text-[#F3F4F6]">
                  No Resume Ready to Preview Yet
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                  Build your structured resume using the Resume Builder or upload an existing PDF, DOCX, PNG, or JPG file to preview it here.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                {onOpenResumeBuilder && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenResumeBuilder();
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Build Resume Now</span>
                  </button>
                )}
                {onOpenUploadResume && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenUploadResume();
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#20232A] text-[#111111] dark:text-[#F3F4F6] hover:bg-[#F7F7F8] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload Resume File</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div
              id="printable-resume"
              style={{
                backgroundColor: '#FFFFFF',
                color: '#111827',
                borderTop:
                  template === 'executive'
                    ? '6px solid #312E81'
                    : template === 'classic'
                    ? '6px solid #1E293B'
                    : '6px solid #059669',
              }}
              className={`mx-auto shadow-lg rounded-2xl border border-slate-200 max-w-3xl p-5 sm:p-9 space-y-6 select-none ${
                template === 'classic' ? 'font-serif' : 'font-sans'
              }`}
              onContextMenu={(e) => e.preventDefault()}
            >
              {/* Header with 2x2 ID Photo Frame */}
              <div className="border-b border-slate-200 pb-5">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0 flex-1">
                    <div>
                      <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight uppercase">
                        {candidateFullName || 'JOB SEEKER'}
                      </h1>
                      {(seeker.jobTitle || seeker.primaryDegree || seeker.educationalAttainment) && (
                        <p className="text-sm font-semibold text-indigo-700 mt-1">
                          {[seeker.jobTitle || seeker.primaryDegree, seeker.educationalAttainment]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      )}
                    </div>

                    {(seeker.email || phoneDisplay || locationDisplay) && (
                      <div className="flex flex-wrap items-center gap-y-1.5 gap-x-5 text-xs text-slate-600">
                        {seeker.email && (
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span>{seeker.email}</span>
                          </span>
                        )}
                        {phoneDisplay && (
                          <span className="inline-flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span>{phoneDisplay}</span>
                          </span>
                        )}
                        {locationDisplay && (
                          <span className="inline-flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                            <span>{locationDisplay}</span>
                          </span>
                        )}
                      </div>
                    )}

                    <div className="pt-1">
                      <span className="inline-flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-900 px-2.5 py-1 rounded-lg text-[11px] font-semibold">
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                        <span>eHANAP PESO Roxas</span>
                      </span>
                    </div>
                  </div>

                  {/* 1:1 Philippine 2x2 ID Photo Frame */}
                  <div className="w-24 h-24 sm:w-[104px] sm:h-[104px] aspect-square shrink-0 rounded-lg overflow-hidden bg-white border border-dashed border-slate-300 flex items-center justify-center self-start">
                    {resumeIdPhotoUrl ? (
                      <img
                        src={resumeIdPhotoUrl}
                        alt={candidateFullName ? `${candidateFullName} 2x2 ID Photo` : '2x2 ID Photo'}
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
                </div>
              </div>

              {/* Professional Summary */}
              {summaryText && (
                <section className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                    Professional Summary
                  </h3>
                  <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                    {summaryText}
                  </p>
                </section>
              )}

              {/* Education */}
              {((seeker.education && seeker.education.length > 0) ||
                seeker.primaryDegree ||
                seeker.educationalAttainment) && (
                <section className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                    Educational Background
                  </h3>
                  {seeker.education && seeker.education.length > 0 ? (
                    <div className="space-y-2.5">
                      {seeker.education.map((edu, idx) => (
                        <div
                          key={edu.id || idx}
                          className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">{edu.degreeCourse}</p>
                            <p className="text-slate-600">
                              {[edu.school, edu.educationalAttainment].filter(Boolean).join(' • ')}
                            </p>
                            {edu.honors && (
                              <p className="text-[11px] font-semibold text-amber-700 inline-flex items-center gap-1 mt-0.5">
                                <Award className="w-3 h-3" aria-hidden="true" />
                                <span>{edu.honors}</span>
                              </p>
                            )}
                          </div>
                          {edu.yearGraduated ? (
                            <span className="text-slate-500 font-mono text-[11px]">
                              {edu.yearGraduated}
                            </span>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs">
                      {seeker.primaryDegree && (
                        <p className="font-bold text-slate-900">{seeker.primaryDegree}</p>
                      )}
                      {seeker.educationalAttainment && (
                        <p className="text-slate-600">{seeker.educationalAttainment}</p>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Skills */}
              {((seeker.technicalSkills && seeker.technicalSkills.length > 0) ||
                (seeker.softSkills && seeker.softSkills.length > 0)) && (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                    Skills &amp; Competencies
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    {seeker.technicalSkills && seeker.technicalSkills.length > 0 && (
                      <div>
                        <span className="font-semibold text-slate-700 block mb-1.5">
                          Technical &amp; Job Skills
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {seeker.technicalSkills.map((sk, idx) => (
                            <span
                              key={idx}
                              className="bg-slate-100 text-slate-800 border border-slate-200 px-2.5 py-0.5 rounded-md text-[11px] font-medium"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {seeker.softSkills && seeker.softSkills.length > 0 && (
                      <div>
                        <span className="font-semibold text-slate-700 block mb-1.5">
                          Workplace &amp; Soft Skills
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {seeker.softSkills.map((sk, idx) => (
                            <span
                              key={idx}
                              className="bg-slate-50 text-slate-700 border border-slate-200 px-2.5 py-0.5 rounded-md text-[11px] font-medium"
                            >
                              {sk}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Work Experience */}
              {seeker.workExperience && seeker.workExperience.length > 0 && (
                <section className="space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
                    Work Experience
                  </h3>
                  <div className="space-y-3">
                    {seeker.workExperience.map((exp, idx) => (
                      <div key={exp.id || idx} className="space-y-0.5 text-xs">
                        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
                          <span className="font-bold text-slate-900">{exp.position}</span>
                          {(exp.startDate || exp.endDate || exp.isCurrent) && (
                            <span className="text-slate-500 font-mono text-[11px]">
                              {exp.startDate}
                              {exp.startDate && (exp.endDate || exp.isCurrent) ? ' — ' : ''}
                              {exp.isCurrent ? 'Present' : exp.endDate}
                            </span>
                          )}
                        </div>
                        {exp.company && (
                          <p className="font-semibold text-indigo-800">{exp.company}</p>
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
              {seeker.certifications && seeker.certifications.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 border-b border-slate-200 pb-1">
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
