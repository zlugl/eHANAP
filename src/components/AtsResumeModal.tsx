import React, { useCallback, useEffect, useId, useMemo, useState } from 'react';
import {
  X,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Target,
  Check,
  AlertCircle,
  ShieldCheck,
  Cpu,
  Loader2,
  Edit3,
  Upload,
  RefreshCw,
} from 'lucide-react';
import { AtsScanResult, JobPost, JobSeekerProfile, ResumeFile } from '../types';
import { useApp } from '../context/AppContext';
import { supabase } from '../lib/supabase';
import { evaluateResumeForAts } from '../utils/atsEngine';
import { isJobVisibleToSeekers } from '../utils/routeGuards';
import { getBuiltResume, getUploadedResumes } from '../utils/resumeSourceHelpers';
import { resolveApiUrl } from '../utils/apiBase';

type ExtendedAtsResult = AtsScanResult & {
  strengths?: string[];
  statusLabel?: string;
};

export interface AtsResumeModalProps {
  isOpen: boolean;
  onClose: () => void;
  candidateName?: string;
  jobTitle?: string;
  companyName?: string;
  resumeFileName?: string;
  atsResult?: ExtendedAtsResult | null;
  onAdvanceStage?: (newStage: any) => void;
  onAdvanceStatus?: () => void;
  isEmployer?: boolean;
  /** Job Seeker interactive mode props */
  seeker?: JobSeekerProfile | null;
  initialResume?: ResumeFile | null;
  onOpenResumeBuilder?: () => void;
  onOpenUploadResume?: () => void;
}

function getScoreBadgeClasses(score: number): string {
  if (score >= 85) {
    return 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800';
  }
  if (score >= 70) {
    return 'text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/60 border-blue-200 dark:border-blue-800';
  }
  if (score >= 55) {
    return 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800';
  }
  return 'text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800';
}

function getStatusLabelForScore(score: number, explicit?: string): string {
  if (explicit && explicit.trim()) return explicit.trim();
  if (score >= 85) return 'Excellent ATS Readiness';
  if (score >= 70) return 'Strong Match';
  if (score >= 55) return 'Needs Optimization';
  return 'Major Improvements Needed';
}

function getGradeBadgeClasses(grade: string): string {
  switch (grade) {
    case 'A+':
    case 'A':
      return 'bg-emerald-600 text-white';
    case 'B':
      return 'bg-blue-600 text-white';
    case 'C':
      return 'bg-amber-600 text-white';
    default:
      return 'bg-rose-600 text-white';
  }
}

function parseDataUrl(dataUrl: string): { mimeType: string; base64: string } | null {
  if (!dataUrl || !dataUrl.startsWith('data:')) return null;
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return null;
  const meta = dataUrl.slice(5, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  if (!meta.includes(';base64') || !base64) return null;
  const mimeType = meta.split(';')[0] || 'application/octet-stream';
  return { mimeType, base64 };
}

export const AtsResumeModal: React.FC<AtsResumeModalProps> = ({
  isOpen,
  onClose,
  candidateName,
  jobTitle,
  companyName,
  resumeFileName,
  atsResult: initialAtsResult = null,
  onAdvanceStage,
  onAdvanceStatus,
  isEmployer = false,
  seeker = null,
  initialResume = null,
  onOpenResumeBuilder,
  onOpenUploadResume,
}) => {
  const { jobPosts, employers } = useApp();
  const titleId = useId();

  const [sourceMode, setSourceMode] = useState<'builder' | 'file'>('file');
  const [selectedFileId, setSelectedFileId] = useState<string>('');
  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [customTargetRole, setCustomTargetRole] = useState<string>('');

  const [liveResult, setLiveResult] = useState<ExtendedAtsResult | null>(initialAtsResult);
  const [analysisSource, setAnalysisSource] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [errorNotice, setErrorNotice] = useState<string>('');
  const [infoNotice, setInfoNotice] = useState<string>('');

  // Strict Active-Resume sources: ONLY actual Uploaded Resumes or a saved Built Resume
  const uploadedFiles: ResumeFile[] = useMemo(() => getUploadedResumes(seeker), [seeker]);
  const builtResume: ResumeFile | null = useMemo(() => getBuiltResume(seeker), [seeker]);
  const hasUploadedResume = uploadedFiles.length > 0;
  const hasBuiltResume = Boolean(builtResume);
  const hasBothResumes = hasUploadedResume && hasBuiltResume;
  const hasAnyActiveResume = hasUploadedResume || hasBuiltResume;

  const activeVerifiedJobs: JobPost[] = useMemo(() => {
    return (jobPosts || []).filter((j) => isJobVisibleToSeekers(j, employers));
  }, [jobPosts, employers]);

  const selectedTargetJob = useMemo(() => {
    if (!selectedJobId || selectedJobId === '__custom__') return null;
    return activeVerifiedJobs.find((j) => j.id === selectedJobId) || null;
  }, [activeVerifiedJobs, selectedJobId]);

  const resolvedCandidateName = useMemo(() => {
    if (candidateName && candidateName.trim()) return candidateName.trim();
    if (!seeker) return 'Job Seeker';
    const full = [seeker.firstName, seeker.lastName].filter(Boolean).join(' ').trim();
    return full || seeker.email || 'Job Seeker';
  }, [candidateName, seeker]);

  // Run backend AI ATS check strictly on an actual Uploaded Resume or Built Resume
  const runAtsCheck = useCallback(
    async (opts?: {
      mode?: 'builder' | 'file';
      fileId?: string;
      jobId?: string;
      customRole?: string;
    }) => {
      if (!seeker) return;
      const mode = opts?.mode ?? sourceMode;
      const fileId = opts?.fileId ?? selectedFileId;
      const jobId = opts?.jobId ?? selectedJobId;
      const customRole = (opts?.customRole ?? customTargetRole).trim();

      const chosenFile =
        mode === 'file'
          ? uploadedFiles.find((f) => f.id === fileId) || uploadedFiles[0] || null
          : null;

      if (mode === 'file' && !chosenFile) {
        setErrorNotice('No uploaded resume file found. Please upload a resume or build one in Resume Builder first.');
        return;
      }
      if (mode === 'builder' && !builtResume) {
        setErrorNotice('No Built Resume found yet. Please save a resume in Resume Builder or upload a resume file first.');
        return;
      }

      const targetJobObj =
        jobId && jobId !== '__custom__'
          ? activeVerifiedJobs.find((j) => j.id === jobId) || null
          : null;
      const targetRoleLabel =
        jobId === '__custom__' ? customRole : targetJobObj?.title || '';

      setIsAnalyzing(true);
      setErrorNotice('');
      setInfoNotice('');

      // Prepare request body strictly for the chosen active resume source
      const requestBody: Record<string, any> = {
        sourceType: mode === 'file' ? 'file' : 'profile',
        targetRole: targetRoleLabel,
        targetJob: targetJobObj
          ? {
              id: targetJobObj.id,
              title: targetJobObj.title,
              companyName: targetJobObj.companyName,
              description: targetJobObj.description,
              requiredSkills: targetJobObj.requiredSkills,
              preferredSkills: targetJobObj.preferredSkills,
              minEducationalAttainment: targetJobObj.minEducationalAttainment,
              preferredDegree: targetJobObj.preferredDegree,
              minExperienceYears: targetJobObj.minExperienceYears,
              requiredCertifications: targetJobObj.requiredCertifications,
            }
          : null,
      };

      if (mode === 'file' && chosenFile) {
        requestBody.fileName = chosenFile.fileName;
        requestBody.fileType = chosenFile.fileType;
        const parsedDataUrl = chosenFile.fileUrl ? parseDataUrl(chosenFile.fileUrl) : null;
        if (parsedDataUrl) {
          requestBody.fileBase64 = parsedDataUrl.base64;
          requestBody.mimeType = parsedDataUrl.mimeType;
        } else if (chosenFile.fileUrl && chosenFile.fileUrl.startsWith('https://')) {
          requestBody.fileUrl = chosenFile.fileUrl;
        }
        // Provide extracted metadata from the uploaded resume file as structured context
        requestBody.profile = {
          firstName: chosenFile.firstName || seeker.firstName || '',
          middleName: chosenFile.middleName || seeker.middleName || '',
          lastName: chosenFile.lastName || seeker.lastName || '',
          email: seeker.email || '',
          contactNumber: seeker.contactNumber || seeker.phone || '',
          address: seeker.address || '',
          municipality: seeker.municipality || '',
          educationalAttainment: chosenFile.extractedEducation || chosenFile.parsedAttainment || '',
          primaryDegree: chosenFile.extractedDegree || chosenFile.parsedDegree || '',
          technicalSkills: chosenFile.extractedSkills || chosenFile.parsedSkills || [],
          softSkills: [],
          education: seeker.education || [],
          workExperience: seeker.workExperience || [],
          certifications: seeker.certifications || [],
        };
      } else {
        requestBody.fileName = builtResume?.fileName || 'Built_Resume.pdf';
        requestBody.fileType = 'pdf';
        requestBody.profile = {
          firstName: seeker.firstName || '',
          middleName: seeker.middleName || '',
          lastName: seeker.lastName || '',
          email: seeker.email || '',
          contactNumber: seeker.contactNumber || seeker.phone || '',
          address: seeker.address || '',
          barangay: seeker.barangay || '',
          municipality: seeker.municipality || '',
          professionalSummary: seeker.professionalSummary || seeker.summary || '',
          educationalAttainment: seeker.educationalAttainment || '',
          primaryDegree: seeker.primaryDegree || '',
          technicalSkills: seeker.technicalSkills || [],
          softSkills: seeker.softSkills || [],
          education: seeker.education || [],
          workExperience: seeker.workExperience || [],
          certifications: seeker.certifications || [],
        };
      }

      try {
        const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
        const token = sessionData?.session?.access_token || '';

        const headers: Record<string, string> = {
          'Content-Type': 'application/json',
        };
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }

        const response = await fetch(resolveApiUrl('/api/ats-check'), {
          method: 'POST',
          headers,
          body: JSON.stringify(requestBody),
        });

        if (response.status === 429) {
          const errJson = await response.json().catch(() => ({}));
          setInfoNotice(
            errJson.error || 'AI service is temporarily rate-limited. Showing instant local ATS analysis.'
          );
          throw new Error('RATE_LIMITED');
        }

        if (!response.ok) {
          throw new Error(`HTTP_${response.status}`);
        }

        const data = await response.json();
        if (data?.success && data?.atsResult) {
          setLiveResult(data.atsResult);
          setAnalysisSource(
            data.usedAi ? `AI Analysis (${data.source})` : 'PESO ATS Engine'
          );
          if (data.rateLimited) {
            setInfoNotice(
              'AI analysis quota is temporarily cooling down. Showing structured PESO ATS engine results.'
            );
          }
          setIsAnalyzing(false);
          return;
        }
        throw new Error('INVALID_RESPONSE');
      } catch (err: any) {
        // Seamless deterministic fallback when backend API is unavailable (e.g. offline/static mode) or rate-limited
        const localFallback = evaluateResumeForAts(
          {
            ...seeker,
            fileName: chosenFile?.fileName || 'Profile_Resume.pdf',
            extractedSkills: Array.from(
              new Set([
                ...(chosenFile?.extractedSkills || []),
                ...(seeker.technicalSkills || []),
                ...(seeker.softSkills || []),
              ])
            ),
            extractedEducation: chosenFile?.extractedEducation || seeker.educationalAttainment,
            extractedDegree: chosenFile?.extractedDegree || seeker.primaryDegree,
            extractedExperienceYears:
              chosenFile?.extractedExperienceYears ??
              (seeker.workExperience || []).reduce((acc, e) => acc + (e.yearsOfExperience || 1), 0),
          },
          targetJobObj ||
            (targetRoleLabel
              ? ({
                  id: 'custom-role',
                  title: targetRoleLabel,
                  companyName: '',
                  description: targetRoleLabel,
                  requiredSkills: targetRoleLabel
                    .split(/[\s,/()-]+/)
                    .map((t) => t.trim())
                    .filter((t) => t.length >= 3),
                  preferredSkills: [],
                  minEducationalAttainment: '',
                  preferredDegree: '',
                  minExperienceYears: 0,
                  requiredCertifications: [],
                  technicalSkills: [],
                  softSkills: [],
                  responsibilities: [],
                  employmentType: 'Full-time',
                  municipality: 'Roxas',
                  companyMunicipality: 'Roxas',
                  companyVerified: true,
                  employerId: '',
                  category: '',
                  vacanciesCount: 1,
                  applicationDeadline: '',
                  postedDate: '',
                  status: 'active',
                } as JobPost)
              : null)
        );

        const strengths: string[] = [];
        if (localFallback.contactCompleteness >= 75) {
          strengths.push('Complete contact details detected for recruiter outreach.');
        }
        if (localFallback.sectionsDetected.length >= 4) {
          strengths.push(
            `Clean ATS structure with ${localFallback.sectionsDetected.length}/5 standard sections present.`
          );
        }
        if (localFallback.matchedKeywords.length > 0) {
          strengths.push(`Matched ${localFallback.matchedKeywords.length} recognized skill/role keywords.`);
        }
        if ((seeker.education && seeker.education.length > 0) || seeker.primaryDegree) {
          strengths.push('Educational attainment and course credentials are clearly indexed.');
        }

        setLiveResult({
          ...localFallback,
          statusLabel: getStatusLabelForScore(localFallback.score),
          strengths,
        });
        setAnalysisSource('PESO ATS Engine');
        if (err?.message !== 'RATE_LIMITED') {
          setInfoNotice(
            'Evaluated using the built-in PESO ATS Engine (live AI backend unavailable in this environment).'
          );
        }
      } finally {
        setIsAnalyzing(false);
      }
    },
    [
      seeker,
      sourceMode,
      selectedFileId,
      selectedJobId,
      customTargetRole,
      uploadedFiles,
      builtResume,
      activeVerifiedJobs,
    ]
  );

  // Strict Active-Resume initialization priority:
  // 1. Uploaded Resume (if exists — always default even when Built Resume also exists)
  // 2. Built Resume (if no Uploaded Resume exists)
  // 3. Empty state (if neither exists — NEVER run analysis on empty records)
  useEffect(() => {
    if (!isOpen) return;
    setErrorNotice('');
    setInfoNotice('');

    if (isEmployer || (!seeker && initialAtsResult)) {
      setLiveResult(initialAtsResult);
      setAnalysisSource('PESO ATS Audit');
      return;
    }

    if (seeker) {
      if (hasUploadedResume) {
        const preferredUpload =
          (initialResume && uploadedFiles.find((f) => f.id === initialResume.id)) ||
          uploadedFiles.find((f) => f.isDefault || f.id === seeker.activeResumeId) ||
          uploadedFiles[0];
        setSourceMode('file');
        setSelectedFileId(preferredUpload.id);
        setSelectedJobId('');
        setCustomTargetRole('');
        runAtsCheck({ mode: 'file', fileId: preferredUpload.id, jobId: '', customRole: '' });
      } else if (hasBuiltResume) {
        setSourceMode('builder');
        setSelectedFileId('');
        setSelectedJobId('');
        setCustomTargetRole('');
        runAtsCheck({ mode: 'builder', fileId: '', jobId: '', customRole: '' });
      } else {
        setSelectedFileId('');
        setLiveResult(null);
        setAnalysisSource('');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, isEmployer, seeker?.id, initialResume?.id, hasUploadedResume, hasBuiltResume]);

  // Escape key dismisses modal
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isAnalyzing) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isAnalyzing, onClose]);

  if (!isOpen) return null;

  const activeResult = liveResult || initialAtsResult;

  const derivedStrengths =
    activeResult?.strengths && activeResult.strengths.length > 0
      ? activeResult.strengths
      : activeResult
      ? [
          ...(activeResult.contactCompleteness >= 75
            ? ['Complete contact details ready for employer outreach.']
            : []),
          ...(activeResult.sectionsDetected.length > 0
            ? [`Detected ${activeResult.sectionsDetected.length}/5 standard ATS resume sections.`]
            : []),
          ...(activeResult.matchedKeywords.length > 0
            ? [`Recognized ${activeResult.matchedKeywords.length} relevant keywords in your resume.`]
            : []),
        ]
      : [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/65 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 font-['Inter',sans-serif]"
    >
      <div className="bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] w-full max-w-3xl rounded-[22px] shadow-2xl border border-[#EAEAEA] dark:border-[#2A2D36] overflow-hidden flex flex-col max-h-[94dvh] sm:max-h-[92dvh]">
        {/* Header */}
        <header className="bg-[#111111] dark:bg-[#0D0F13] text-white p-4 sm:p-5 border-b border-white/10 flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center border border-emerald-500/30 shrink-0">
                <Cpu className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-widest text-emerald-300">
                ATS Resume Check
              </span>
              {analysisSource && (
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-medium">
                  {analysisSource}
                </span>
              )}
            </div>
            <h2 id={titleId} className="text-base sm:text-lg font-semibold tracking-tight text-white">
              ATS Compatibility Analysis
            </h2>
            <p className="text-xs text-white/70 truncate">
              Candidate: <strong className="text-white">{resolvedCandidateName}</strong>
              {(jobTitle || selectedTargetJob?.title) && (
                <>
                  {' '}• Target:{' '}
                  <span className="text-emerald-300 font-medium">
                    {jobTitle || selectedTargetJob?.title}
                  </span>
                  {(companyName || selectedTargetJob?.companyName) && (
                    <span className="text-white/60">
                      {' '}({companyName || selectedTargetJob?.companyName})
                    </span>
                  )}
                </>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close ATS Resume Check"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Seeker Interactive Input Bar (Strict Active-Resume Source & Target Role Selector) */}
        {!isEmployer && seeker && hasAnyActiveResume && (
          <div className="px-4 sm:px-5 py-3.5 bg-[#F7F7F8] dark:bg-[#20232A] border-b border-[#EAEAEA] dark:border-[#2A2D36] space-y-3 shrink-0">
            {/* Pill Toggle when BOTH Uploaded Resume and Built Resume exist */}
            {hasBothResumes && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-[#525866] dark:text-[#A1A7B5]">
                  Checking Resume Source:
                </span>
                <div
                  role="tablist"
                  aria-label="Resume source toggle"
                  className="inline-flex items-center p-0.5 rounded-xl bg-[#FFFFFF] dark:bg-[#17191E] border border-[#EAEAEA] dark:border-[#2A2D36]"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sourceMode === 'file'}
                    disabled={isAnalyzing}
                    onClick={() => {
                      const nextFileId = selectedFileId || uploadedFiles[0]?.id || '';
                      setSourceMode('file');
                      setSelectedFileId(nextFileId);
                      runAtsCheck({ mode: 'file', fileId: nextFileId });
                    }}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      sourceMode === 'file'
                        ? 'bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111]'
                        : 'text-[#525866] dark:text-[#A1A7B5] hover:text-[#111111] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    Uploaded Resume
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={sourceMode === 'builder'}
                    disabled={isAnalyzing}
                    onClick={() => {
                      setSourceMode('builder');
                      runAtsCheck({ mode: 'builder', fileId: '' });
                    }}
                    className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      sourceMode === 'builder'
                        ? 'bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111]'
                        : 'text-[#525866] dark:text-[#A1A7B5] hover:text-[#111111] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    Built Resume
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
              {/* Active Resume Selector / Label */}
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-[#525866] dark:text-[#A1A7B5] mb-1">
                  {sourceMode === 'file' ? 'Uploaded Resume File' : 'Active Built Resume'}
                </label>
                {sourceMode === 'file' && uploadedFiles.length > 1 ? (
                  <select
                    value={selectedFileId}
                    onChange={(e) => setSelectedFileId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] text-xs focus:outline-none focus:ring-2 focus:ring-[#111111] dark:focus:ring-[#F3F4F6]"
                  >
                    {uploadedFiles.map((file) => (
                      <option key={file.id} value={file.id}>
                        {file.fileName}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="w-full px-3 py-2 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] text-xs font-medium truncate">
                    {sourceMode === 'file'
                      ? uploadedFiles.find((f) => f.id === selectedFileId)?.fileName ||
                        uploadedFiles[0]?.fileName ||
                        'Uploaded Resume'
                      : builtResume?.fileName || 'Built Resume (Resume Builder)'}
                  </div>
                )}
              </div>

              {/* Target Role / Vacancy Selector */}
              <div className="sm:col-span-5">
                <label className="block text-[11px] font-semibold text-[#525866] dark:text-[#A1A7B5] mb-1">
                  Target Job / Role (Optional)
                </label>
                <select
                  value={selectedJobId}
                  onChange={(e) => setSelectedJobId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] text-xs focus:outline-none focus:ring-2 focus:ring-[#111111] dark:focus:ring-[#F3F4F6]"
                >
                  <option value="">General PESO Roxas ATS Benchmark</option>
                  {activeVerifiedJobs.map((job) => (
                    <option key={job.id} value={job.id}>
                      {job.title} — {job.companyName}
                    </option>
                  ))}
                  <option value="__custom__">Custom Target Role...</option>
                </select>
              </div>

              {/* Run Button */}
              <div className="sm:col-span-2">
                <button
                  type="button"
                  disabled={isAnalyzing || !hasAnyActiveResume}
                  onClick={() => runAtsCheck()}
                  className="w-full px-3 py-2 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] hover:opacity-90 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
                >
                  {isAnalyzing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{isAnalyzing ? 'Checking' : 'Analyze'}</span>
                </button>
              </div>
            </div>

            {selectedJobId === '__custom__' && (
              <input
                type="text"
                value={customTargetRole}
                onChange={(e) => setCustomTargetRole(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runAtsCheck();
                  }
                }}
                placeholder="Enter target job title (e.g., Cashier, IT Support Staff, Accounting Assistant)..."
                className="w-full px-3 py-2 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#17191E] text-[#111111] dark:text-[#F3F4F6] text-xs focus:outline-none focus:ring-2 focus:ring-[#111111] dark:focus:ring-[#F3F4F6]"
              />
            )}
          </div>
        )}

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {errorNotice && (
            <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorNotice}</span>
            </div>
          )}

          {infoNotice && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{infoNotice}</span>
            </div>
          )}

          {/* Strict Empty State when Seeker has NEITHER an Uploaded Resume NOR a Built Resume */}
          {!isEmployer && seeker && !hasAnyActiveResume ? (
            <div className="max-w-md mx-auto my-6 text-center space-y-4 py-6">
              <div className="w-12 h-12 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] flex items-center justify-center mx-auto text-[#525866] dark:text-[#A1A7B5]">
                <FileText className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-semibold text-[#111111] dark:text-[#F3F4F6]">
                  No Resume Available to Scan Yet
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                  ATS Resume Check only scans an actual uploaded resume file or a saved Built Resume. Upload a resume or create one in the Resume Builder first.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-1">
                {onOpenUploadResume && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenUploadResume();
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload a Resume</span>
                  </button>
                )}
                {onOpenResumeBuilder && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenResumeBuilder();
                    }}
                    className="w-full sm:w-auto px-4 py-2.5 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#20232A] text-[#111111] dark:text-[#F3F4F6] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Open Resume Builder</span>
                  </button>
                )}
              </div>
              <div className="pt-2">
                <button
                  type="button"
                  disabled={true}
                  className="px-4 py-2 rounded-xl bg-[#EAEAEA] dark:bg-[#2A2D36] text-[#9CA3AF] text-xs font-semibold cursor-not-allowed"
                >
                  Run ATS Scan (Resume Required)
                </button>
              </div>
            </div>
          ) : isAnalyzing ? (
            <div className="py-16 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-emerald-600" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#111111] dark:text-[#F3F4F6]">
                Analyzing Resume for ATS Compatibility...
              </p>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                Scanning sections, keyword coverage, readability, and role alignment.
              </p>
            </div>
          ) : activeResult ? (
            <>
              {/* 1. ATS Compatibility Score Overview */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5 p-4 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] flex items-center gap-4">
                  <div
                    className={`w-16 h-16 rounded-2xl border-2 font-black text-xl flex items-center justify-center shrink-0 tabular-nums ${getScoreBadgeClasses(
                      activeResult.score
                    )}`}
                  >
                    {activeResult.score}%
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-[11px] uppercase font-semibold tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                      ATS Score
                    </p>
                    <p className="text-sm font-semibold text-[#111111] dark:text-[#F3F4F6] leading-snug">
                      {getStatusLabelForScore(activeResult.score, activeResult.statusLabel)}
                    </p>
                    <span
                      className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${getGradeBadgeClasses(
                        activeResult.grade
                      )}`}
                    >
                      Grade {activeResult.grade}
                    </span>
                  </div>
                </div>

                <div className="sm:col-span-7 grid grid-cols-3 gap-2.5">
                  <div className="p-3.5 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36]">
                    <p className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                      Keywords
                    </p>
                    <p className="text-lg font-bold text-[#111111] dark:text-[#F3F4F6] tabular-nums mt-0.5">
                      {activeResult.keywordDensityPercent}%
                    </p>
                    <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                      {activeResult.matchedKeywords.length} matched
                    </p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36]">
                    <p className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                      Readability
                    </p>
                    <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                      {activeResult.readabilityScore}%
                    </p>
                    <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">ATS structure</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36]">
                    <p className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                      Sections
                    </p>
                    <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400 tabular-nums mt-0.5">
                      {activeResult.sectionsDetected.length}/5
                    </p>
                    <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">Standard headers</p>
                  </div>
                </div>
              </div>

              {/* 2. Matched Strengths & Keywords */}
              <section className="p-4 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111] dark:text-[#F3F4F6] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Matched Strengths &amp; Keywords</span>
                </h3>

                {derivedStrengths.length > 0 && (
                  <ul className="space-y-1.5 text-xs text-[#374151] dark:text-[#D1D5DB]">
                    {derivedStrengths.map((str, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{str}</span>
                      </li>
                    ))}
                  </ul>
                )}

                {activeResult.matchedKeywords.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {activeResult.matchedKeywords.map((kw, idx) => (
                      <span
                        key={idx}
                        className="px-2.5 py-1 rounded-full bg-emerald-100/90 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-200 border border-emerald-300/80 dark:border-emerald-800 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>{kw}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic">
                    No role-specific keywords detected yet. Add technical and job skills in Resume Builder.
                  </p>
                )}
              </section>

              {/* 3. Missing Keywords & Actionable Fixes */}
              <section className="p-4 rounded-2xl bg-[#F7F7F8] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] space-y-3">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111111] dark:text-[#F3F4F6] flex items-center gap-1.5">
                  <Target className="w-4 h-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                  <span>Missing Keywords &amp; Actionable Fixes</span>
                </h3>

                {activeResult.missingKeywords.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-semibold text-[#525866] dark:text-[#A1A7B5]">
                      Recommended Keywords to Add ({activeResult.missingKeywords.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {activeResult.missingKeywords.map((kw, idx) => (
                        <span
                          key={idx}
                          className="px-2.5 py-1 rounded-full bg-amber-100/80 dark:bg-amber-950/60 text-amber-900 dark:text-amber-200 border border-amber-300/80 dark:border-amber-800 text-[11px] font-semibold"
                        >
                          + {kw}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {activeResult.recommendations.length > 0 ? (
                  <div className="space-y-2 pt-1">
                    {activeResult.recommendations.map((rec, idx) => (
                      <div
                        key={idx}
                        className="p-3 rounded-xl bg-[#FFFFFF] dark:bg-[#17191E] border border-[#EAEAEA] dark:border-[#2A2D36] flex items-start gap-2.5 text-xs text-[#374151] dark:text-[#D1D5DB]"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{rec}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                    No critical formatting or section gaps detected. Your resume is ATS-ready!
                  </p>
                )}
              </section>

              {/* Section-by-Section Breakdown */}
              {activeResult.sectionScores && activeResult.sectionScores.length > 0 && (
                <section className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#525866] dark:text-[#A1A7B5] flex items-center gap-1.5 px-1">
                    <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                    <span>Section Audit Breakdown</span>
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {activeResult.sectionScores.map((sec, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-2xl bg-[#FFFFFF] dark:bg-[#20232A] border border-[#EAEAEA] dark:border-[#2A2D36] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#111111] dark:text-[#F3F4F6] truncate">
                            {sec.name}
                          </span>
                          <span className="font-bold tabular-nums text-[#111111] dark:text-[#F3F4F6]">
                            {sec.score}%
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#EAEAEA] dark:bg-[#2A2D36] overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              sec.score >= 80
                                ? 'bg-emerald-500'
                                : sec.score >= 60
                                ? 'bg-amber-500'
                                : 'bg-rose-500'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(0, sec.score))}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] leading-snug">
                          {sec.details}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : null}
        </div>

        {/* Footer Actions */}
        <footer className="px-4 sm:px-6 py-3.5 bg-[#F7F7F8] dark:bg-[#111318] border-t border-[#EAEAEA] dark:border-[#2A2D36] flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-[#EAEAEA] dark:border-[#2A2D36] bg-[#FFFFFF] dark:bg-[#20232A] text-[#111111] dark:text-[#F3F4F6] text-xs font-semibold hover:bg-[#F7F7F8] cursor-pointer transition-colors"
          >
            Close
          </button>

          <div className="flex items-center gap-2 ml-auto">
            {!isEmployer && onOpenResumeBuilder && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenResumeBuilder();
                }}
                className="px-4 py-2 rounded-xl bg-[#111111] dark:bg-[#F3F4F6] text-[#FFFFFF] dark:text-[#111111] hover:opacity-90 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-opacity"
              >
                <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Edit in Resume Builder</span>
              </button>
            )}

            {isEmployer && (onAdvanceStatus || onAdvanceStage) && (
              <button
                type="button"
                onClick={() => {
                  if (onAdvanceStatus) onAdvanceStatus();
                  else if (onAdvanceStage) onAdvanceStage('shortlisted');
                }}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Shortlist Candidate</span>
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
};
