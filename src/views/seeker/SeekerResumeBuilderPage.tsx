import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FileCheck2,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';
import { ROXAS_BARANGAYS } from '../../constants';
import { CourseAutocompleteInput } from '../../components/common/CourseAutocompleteInput';
import { AtsResumePaperPreview } from '../../components/profile/AtsResumePaperPreview';
import {
  AtsResumeData,
  dedupeLocationParts,
  normalizeResumeDraft,
  sanitizeResumeFileName,
} from '../../utils/atsResumeTypes';

interface SeekerResumeBuilderPageProps {
  onNavigate: (view: string, params?: any) => void;
  onBack: () => void;
  resumeId?: string;
}

const EMPTY_RESUME: AtsResumeData = {
  fullName: '',
  email: '',
  phone: '',
  location: '',
  linkedinUrl: '',
  portfolioUrl: '',
  summary: '',
  experience: [],
  education: [],
  projects: [],
  certifications: [],
  skills: [],
  volunteer: [],
  awards: [],
};

export const SeekerResumeBuilderPage: React.FC<SeekerResumeBuilderPageProps> = ({
  onNavigate,
  onBack,
  resumeId: initialResumeId,
}) => {
  const { currentUser, currentSeekerProfile, updateJobSeekerProfile, showToast } = useApp();

  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [mobileShowPreview, setMobileShowPreview] = useState(false);
  const [data, setData] = useState<AtsResumeData>(EMPTY_RESUME);
  const [activeResumeId, setActiveResumeId] = useState<string | null>(initialResumeId || null);
  const [barangay, setBarangay] = useState(currentSeekerProfile?.barangay || '');
  const [skillInput, setSkillInput] = useState('');
  const [languageInput, setLanguageInput] = useState('');
  const [syncBackToProfile, setSyncBackToProfile] = useState(false);

  const [isLoadingDraft, setIsLoadingDraft] = useState(true);
  const [autoSaveStatus, setAutoSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [isSavingFinal, setIsSavingFinal] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [aiLoadingKey, setAiLoadingKey] = useState<string | null>(null);
  const [aiError, setAiError] = useState('');
  const [undoSnapshot, setUndoSnapshot] = useState<{ key: string; prev: any } | null>(null);

  const hasHydratedRef = useRef(false);

  // Step 1: Instant Auto-Fill from Manage Profile + latest saved draft in public.resumes
  useEffect(() => {
    let active = true;
    const hydrate = async () => {
      setIsLoadingDraft(true);
      try {
        const sp = currentSeekerProfile;
        const fullNameFromProfile = sp
          ? [sp.firstName, sp.middleName, sp.lastName].filter(Boolean).join(' ').toUpperCase()
          : (currentUser?.name || '').toUpperCase();

        const fromProfile: AtsResumeData = {
          fullName: fullNameFromProfile,
          email: sp?.email || currentUser?.email || '',
          phone: sp?.contactNumber || '',
          location: dedupeLocationParts([
            sp?.barangay ? `Brgy. ${sp.barangay}` : sp?.address,
            'Roxas',
            'Oriental Mindoro',
          ]),
          linkedinUrl: '',
          portfolioUrl: '',
          summary: sp?.professionalSummary || '',
          experience: (sp?.workExperience || []).map((w: any, i: number) => ({
            id: w.id || `exp-${i}`,
            jobTitle: w.role || w.jobTitle || '',
            company: w.company || '',
            location: w.location || '',
            startDate: w.startDate || w.duration || '',
            endDate: w.endDate || '',
            current: Boolean(w.current),
            bullets: Array.isArray(w.bullets)
              ? w.bullets
              : w.description
              ? String(w.description).split(/\n+/).filter(Boolean)
              : [],
          })),
          education: (sp?.education || []).length > 0
            ? (sp?.education || []).map((e: any, i: number) => ({
                id: e.id || `edu-${i}`,
                degree: e.degreeCourse || e.degree || sp?.primaryDegree || '',
                school: e.school || '',
                graduationDate: e.yearGraduated ? String(e.yearGraduated) : '',
                honors: e.honors || '',
                coursework: '',
              }))
            : sp?.primaryDegree
            ? [
                {
                  id: 'edu-0',
                  degree: sp.primaryDegree,
                  school: '',
                  graduationDate: '',
                  honors: '',
                  coursework: '',
                },
              ]
            : [],
          projects: [],
          certifications: (sp?.certifications || []).map((c: any, i: number) => ({
            id: c.id || `cert-${i}`,
            name: c.name || '',
            issuer: c.issuer || '',
            date: c.dateIssued || c.date || '',
          })),
          skills: Array.from(
            new Set([
              ...(sp?.technicalSkills || []),
              ...(sp?.practicalSkills || []),
              ...(sp?.tradeSkills || []),
              ...(sp?.softSkills || []),
            ].filter(Boolean))
          ),
          languages: [],
          includePhoto: Boolean(sp?.profilePicture),
          photoUrl: sp?.profilePicture || '',
          volunteer: [],
          awards: [],
        };

        // Also pull extended JSONB sections from seeker_profiles & latest draft from public.resumes
        if (currentUser?.id) {
          const [spExtra, resumeRes] = await Promise.all([
            sp?.id
              ? supabase
                  .from('seeker_profiles')
                  .select('projects, volunteer_experience, awards')
                  .eq('id', sp.id)
                  .maybeSingle()
              : Promise.resolve({ data: null }),
            initialResumeId
              ? supabase
                  .from('resumes')
                  .select('id, resume_data')
                  .eq('id', initialResumeId)
                  .eq('user_id', currentUser.id)
                  .maybeSingle()
              : supabase
                  .from('resumes')
                  .select('id, resume_data')
                  .eq('user_id', currentUser.id)
                  .order('is_default', { ascending: false })
                  .order('updated_at', { ascending: false })
                  .limit(1)
                  .maybeSingle(),
          ]);

          if (spExtra.data) {
            if (Array.isArray(spExtra.data.projects)) {
              fromProfile.projects = spExtra.data.projects.map((p: any, i: number) => ({
                id: p.id || `proj-${i}`,
                name: p.name || '',
                role: p.role || '',
                dates: p.from || '',
                url: p.url || '',
                bullets: p.description ? [p.description] : [],
              }));
            }
            if (Array.isArray(spExtra.data.volunteer_experience)) {
              fromProfile.volunteer = spExtra.data.volunteer_experience.map((v: any, i: number) => ({
                id: v.id || `vol-${i}`,
                title: v.title || '',
                organization: v.organization || '',
                date: v.from || '',
                description: v.description || '',
              }));
            }
            if (Array.isArray(spExtra.data.awards)) {
              fromProfile.awards = spExtra.data.awards.map((a: any, i: number) => ({
                id: a.id || `award-${i}`,
                title: a.title || '',
                organization: a.organization || '',
                date: a.dateAwarded || '',
                description: a.description || '',
              }));
            }
          }

          if (active && resumeRes.data?.resume_data && typeof resumeRes.data.resume_data === 'object') {
            setActiveResumeId(resumeRes.data.id);
            setData(normalizeResumeDraft(fromProfile, resumeRes.data.resume_data as Partial<AtsResumeData>));
          } else if (active) {
            // Check per-user localStorage fallback
            try {
              const cached = localStorage.getItem(`ehanap_resume_draft_${currentUser.id}`);
              if (cached) {
                setData(normalizeResumeDraft(fromProfile, JSON.parse(cached)));
              } else {
                setData(normalizeResumeDraft(fromProfile));
              }
            } catch {
              setData(normalizeResumeDraft(fromProfile));
            }
          }
        } else if (active) {
          setData(normalizeResumeDraft(fromProfile));
        }
      } finally {
        if (active) {
          hasHydratedRef.current = true;
          setIsLoadingDraft(false);
        }
      }
    };
    hydrate();
    return () => {
      active = false;
    };
  }, [currentUser?.id, currentSeekerProfile?.id, initialResumeId]);

  // Debounced auto-save (~800ms) to localStorage + public.resumes
  useEffect(() => {
    if (!hasHydratedRef.current || !currentUser?.id) return;
    setAutoSaveStatus('saving');
    const timer = setTimeout(async () => {
      try {
        localStorage.setItem(`ehanap_resume_draft_${currentUser.id}`, JSON.stringify(data));
      } catch {
        // ignore storage quota
      }
      if (activeResumeId) {
        await supabase
          .from('resumes')
          .update({
            resume_data: data,
            updated_at: new Date().toISOString(),
          })
          .eq('id', activeResumeId)
          .eq('user_id', currentUser.id);
      }
      setAutoSaveStatus('saved');
    }, 800);
    return () => clearTimeout(timer);
  }, [data, activeResumeId, currentUser?.id]);

  // Core 6 sections readiness count
  const readySections = useMemo(() => {
    return [
      Boolean(data.fullName.trim() && data.phone.trim() && data.email.trim()),
      Boolean(data.summary.trim()),
      data.education.length > 0,
      data.experience.length > 0,
      data.projects.length > 0 || data.certifications.length > 0,
      data.skills.length > 0,
    ].filter(Boolean).length;
  }, [data]);

  // Optional AI Polish handler
  const handlePolishWithAi = async (
    key: string,
    sectionType: 'summary' | 'experience' | 'project',
    title: string,
    organization: string,
    notes: string,
    onApply: (bullets: string[]) => void,
    prevValue: any
  ) => {
    setAiLoadingKey(key);
    setAiError('');
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;
      if (!token) throw new Error('Please sign in again to use Polish with AI.');

      const resp = await fetch(resolveApiUrl('/api/resume/enhance'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ sectionType, title, organization, notes }),
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json?.success || !Array.isArray(json.bullets)) {
        throw new Error(json?.error || 'Could not polish text right now.');
      }
      setUndoSnapshot({ key, prev: prevValue });
      onApply(json.bullets);
    } catch (err: any) {
      setAiError(err?.message || 'AI polishing unavailable. You can edit manually.');
    } finally {
      setAiLoadingKey(null);
    }
  };

  // Save PDF to private Storage + public.resumes + optionally sync back to Manage Profile
  const handleSaveToMyResumes = async (setAsDefaultForApps: boolean) => {
    if (!currentUser?.id || isSavingFinal) return;
    setIsSavingFinal(true);
    try {
      const { generateAtsResumePdfBlob } = await import('../../utils/atsResumePdf');
      const blob = await generateAtsResumePdfBlob(data);
      const targetId = activeResumeId || crypto.randomUUID();
      const filePath = `${currentUser.id}/${targetId}.pdf`;

      await supabase.storage
        .from('resume-assets')
        .upload(filePath, blob, { contentType: 'application/pdf', upsert: true });

      // Clear previous default atomically if setting default
      await supabase
        .from('resumes')
        .update({ is_default: false })
        .eq('user_id', currentUser.id);

      const { data: savedRow, error: upsertErr } = await supabase
        .from('resumes')
        .upsert({
          id: targetId,
          user_id: currentUser.id,
          title: sanitizeResumeFileName(data.fullName).replace(/\.pdf$/i, ''),
          resume_data: data,
          file_path: filePath,
          is_default: true,
          updated_at: new Date().toISOString(),
        })
        .select('id')
        .single();

      if (upsertErr) throw upsertErr;
      if (savedRow?.id) setActiveResumeId(savedRow.id);

      // Attach to seeker_profiles.resumes so normal applications & scouted-invite acceptance see it immediately
      if (currentSeekerProfile?.id) {
        const newResumeEntry = {
          id: targetId,
          fileName: sanitizeResumeFileName(data.fullName),
          fileSize: `${Math.max(1, Math.round(blob.size / 1024))} KB`,
          uploadedAt: new Date().toISOString(),
          filePath,
          isActive: true,
          isAtsGenerated: true,
        };
        const existingResumes = (currentSeekerProfile.resumes || []).filter(
          (r: any) => r.id !== targetId
        );
        const profileUpdate: Record<string, any> = {
          resumes: [newResumeEntry, ...existingResumes],
          activeResumeId: targetId,
        };

        if (syncBackToProfile) {
          profileUpdate.professionalSummary = data.summary;
          profileUpdate.technicalSkills = data.skills;
          if (data.education[0]?.degree) {
            profileUpdate.primaryDegree = data.education[0].degree.toUpperCase();
          }
        }
        await updateJobSeekerProfile(currentSeekerProfile.id, profileUpdate);
      }

      showToast({
        type: 'success',
        title: setAsDefaultForApps ? 'Ready for Job Applications' : 'Saved to My Resumes',
        message: setAsDefaultForApps
          ? 'Your ATS resume is now your default resume for job applications and scouted invitations.'
          : 'Your ATS resume PDF and draft have been saved securely.',
      });

      if (setAsDefaultForApps) {
        onNavigate('jobs');
      }
    } catch (err: any) {
      showToast({
        type: 'alert',
        title: 'Save Failed',
        message: err?.message || 'Could not save your resume. You can still download the PDF.',
      });
    } finally {
      setIsSavingFinal(false);
    }
  };

  const handleDownload = async () => {
    if (isDownloading) return;
    setIsDownloading(true);
    try {
      const { downloadAtsResumePdf } = await import('../../utils/atsResumePdf');
      await downloadAtsResumePdf(data);
      showToast({
        type: 'success',
        title: 'PDF Downloaded',
        message: `Saved as ${sanitizeResumeFileName(data.fullName)}.`,
      });
    } catch (err: any) {
      showToast({
        type: 'alert',
        title: 'Download Failed',
        message: err?.message || 'Could not generate PDF.',
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const renderLivePreview = () => (
    <div className="bg-white text-[#111111] rounded-2xl border border-slate-200 shadow-xs p-6 sm:p-8 font-sans text-[12px] leading-relaxed space-y-3.5">
      <div>
        <h2 className="text-lg font-bold tracking-wide uppercase text-black">
          {data.fullName || 'YOUR FULL NAME'}
        </h2>
        <p className="text-[11px] text-slate-700">
          {[data.location, data.phone, data.email].filter(Boolean).join(' | ')}
        </p>
        {(data.linkedinUrl || data.portfolioUrl) && (
          <p className="text-[11px] text-slate-700 break-all">
            {[data.linkedinUrl, data.portfolioUrl].filter(Boolean).join(' | ')}
          </p>
        )}
      </div>

      {data.summary.trim() && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1.5">
            PROFESSIONAL SUMMARY
          </h3>
          <p className="text-[11.5px] text-slate-800">{data.summary}</p>
        </div>
      )}

      {data.experience.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1.5">
            WORK EXPERIENCE
          </h3>
          <div className="space-y-2">
            {data.experience.map((exp) => (
              <div key={exp.id}>
                <p className="font-bold text-[11.5px] uppercase">
                  {[exp.jobTitle, exp.company].filter(Boolean).join(' - ')}
                </p>
                <p className="text-[10.5px] text-slate-600">
                  {[exp.location, [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' - ')]
                    .filter(Boolean)
                    .join(' | ')}
                </p>
                {exp.bullets.filter(Boolean).length > 0 && (
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 text-[11px] text-slate-800">
                    {exp.bullets.filter(Boolean).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {data.education.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1.5">
            EDUCATION
          </h3>
          <div className="space-y-1.5">
            {data.education.map((edu) => (
              <div key={edu.id}>
                <p className="font-bold text-[11.5px] uppercase">{edu.degree}</p>
                <p className="text-[10.5px] text-slate-600">
                  {[edu.school.toUpperCase(), edu.graduationDate].filter(Boolean).join(' | ')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {data.projects.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1.5">
            PROJECTS
          </h3>
          <div className="space-y-1.5">
            {data.projects.map((p) => (
              <div key={p.id}>
                <p className="font-bold text-[11.5px] uppercase">
                  {[p.name, p.role].filter(Boolean).join(' - ')}
                </p>
                {p.bullets.filter(Boolean).length > 0 && (
                  <ul className="list-disc pl-4 mt-0.5 space-y-0.5 text-[11px] text-slate-800">
                    {p.bullets.filter(Boolean).map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {data.certifications.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1.5">
            CERTIFICATIONS
          </h3>
          <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-slate-800">
            {data.certifications.map((c) => (
              <li key={c.id}>{[c.name.toUpperCase(), c.issuer, c.date].filter(Boolean).join(' | ')}</li>
            ))}
          </ul>
        </div>
      )}

      {data.skills.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider border-b border-slate-800 pb-0.5 mb-1.5">
            SKILLS
          </h3>
          <p className="text-[11px] text-slate-800">{data.skills.join(', ')}</p>
        </div>
      )}
    </div>
  );

  if (isLoadingDraft) {
    return (
      <div className="max-w-5xl mx-auto py-16 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-7 h-7 animate-spin text-[#0B5FFF]" />
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Loading your eHANAP profile into ATS Resume Builder...
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto pb-28 space-y-5">
      {/* Top Header */}
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Profile</span>
            </button>
            <div>
              <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                ATS-Friendly Resume Builder
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Single-column, selectable-text A4 PDF · Auto-filled from your profile
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {autoSaveStatus === 'saved' && (
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                Draft saved
              </span>
            )}
            <span className="px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-[#1D4ED8] dark:text-blue-300 text-xs font-bold tabular-nums">
              {readySections} of 6 sections ready
            </span>
            <button
              type="button"
              onClick={() => setMobileShowPreview((p) => !p)}
              className="lg:hidden min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
            >
              <Eye className="w-4 h-4" />
              {mobileShowPreview ? 'Edit' : 'Preview'}
            </button>
          </div>
        </div>

        {/* 4-Step Indicator */}
        <div className="grid grid-cols-4 gap-2">
          {[
            { num: 1, label: '1. Contact & Summary' },
            { num: 2, label: '2. Experience & Edu' },
            { num: 3, label: '3. Skills & Polish' },
            { num: 4, label: '4. Export & Save' },
          ].map((s) => (
            <button
              key={s.num}
              type="button"
              onClick={() => setStep(s.num as 1 | 2 | 3 | 4)}
              className={`min-h-[40px] px-2 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer truncate ${
                step === s.num
                  ? 'bg-[#0B5FFF] dark:bg-[#2563EB] text-[#FFFFFF] border-[#0B5FFF]'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10 hover:bg-slate-50'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {aiError && (
        <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
          {aiError}
        </div>
      )}

      {/* Desktop Split Layout: Form Left, Live A4 Preview Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className={`lg:col-span-7 space-y-5 ${mobileShowPreview ? 'hidden lg:block' : 'block'}`}>
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-white/10 p-5 sm:p-6 space-y-5">
            {step === 1 && (
              <>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Header, Contact &amp; Professional Summary
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Full Name (ALL CAPS)
                    </label>
                    <input
                      type="text"
                      value={data.fullName}
                      onChange={(e) => setData({ ...data, fullName: e.target.value.toUpperCase() })}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Email (normal case)
                    </label>
                    <input
                      type="email"
                      value={data.email}
                      onChange={(e) => setData({ ...data, email: e.target.value })}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Phone (+63)
                    </label>
                    <input
                      type="tel"
                      value={data.phone}
                      onChange={(e) => setData({ ...data, phone: e.target.value })}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Barangay (Roxas, Oriental Mindoro)
                    </label>
                    <select
                      value={barangay}
                      onChange={(e) => {
                        setBarangay(e.target.value);
                        setData({
                          ...data,
                          location: e.target.value
                            ? `Brgy. ${e.target.value}, Roxas, Oriental Mindoro`
                            : 'Roxas, Oriental Mindoro',
                        });
                      }}
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                    >
                      <option value="">Select Barangay</option>
                      {ROXAS_BARANGAYS.map((b) => (
                        <option key={b} value={b}>
                          Brgy. {b}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      LinkedIn / Portfolio URL (optional)
                    </label>
                    <input
                      type="url"
                      value={data.linkedinUrl || ''}
                      onChange={(e) => setData({ ...data, linkedinUrl: e.target.value })}
                      placeholder="https://linkedin.com/in/..."
                      className="w-full min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Professional Summary
                    </label>
                    <div className="flex items-center gap-2">
                      {undoSnapshot?.key === 'summary' && (
                        <button
                          type="button"
                          onClick={() => {
                            setData({ ...data, summary: undoSnapshot.prev });
                            setUndoSnapshot(null);
                          }}
                          className="text-xs text-slate-500 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Undo
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={aiLoadingKey === 'summary' || !data.summary.trim()}
                        onClick={() =>
                          handlePolishWithAi(
                            'summary',
                            'summary',
                            data.education[0]?.degree || '',
                            '',
                            data.summary,
                            (bullets) => setData({ ...data, summary: bullets[0] || data.summary }),
                            data.summary
                          )
                        }
                        className="min-h-[34px] px-2.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                      >
                        {aiLoadingKey === 'summary' ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        Polish with AI
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={4}
                    value={data.summary}
                    onChange={(e) => setData({ ...data, summary: e.target.value })}
                    placeholder="Write 2–3 sentences about your career goal, strengths, and key skills..."
                    className="w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                  />
                </div>
              </>
            )}

            {step === 2 && (
              <>
                {/* Education */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">Education</h2>
                    <button
                      type="button"
                      onClick={() =>
                        setData({
                          ...data,
                          education: [
                            ...data.education,
                            { id: `edu-${Date.now()}`, degree: '', school: '', graduationDate: '' },
                          ],
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#0B5FFF] dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Education
                    </button>
                  </div>

                  {data.education.length === 0 ? (
                    <p className="text-xs text-slate-400">No education added yet.</p>
                  ) : (
                    data.education.map((edu, idx) => (
                      <div key={edu.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold text-slate-500">Education #{idx + 1}</span>
                          <button
                            type="button"
                            onClick={() =>
                              setData({ ...data, education: data.education.filter((x) => x.id !== edu.id) })
                            }
                            className="text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <CourseAutocompleteInput
                          value={edu.degree}
                          onChange={(val) =>
                            setData({
                              ...data,
                              education: data.education.map((x) => (x.id === edu.id ? { ...x, degree: val } : x)),
                            })
                          }
                          placeholder="DEGREE / COURSE / STRAND"
                          showHelperCaption={false}
                        />
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={edu.school}
                            onChange={(e) =>
                              setData({
                                ...data,
                                education: data.education.map((x) =>
                                  x.id === edu.id ? { ...x, school: e.target.value.toUpperCase() } : x
                                ),
                              })
                            }
                            placeholder="SCHOOL / UNIVERSITY"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={edu.startDate || ''}
                            onChange={(e) =>
                              setData({
                                ...data,
                                education: data.education.map((x) =>
                                  x.id === edu.id ? { ...x, startDate: e.target.value } : x
                                ),
                              })
                            }
                            placeholder="Start (e.g. Aug 2023)"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={edu.graduationDate}
                            onChange={(e) =>
                              setData({
                                ...data,
                                education: data.education.map((x) =>
                                  x.id === edu.id ? { ...x, graduationDate: e.target.value } : x
                                ),
                              })
                            }
                            placeholder="End / Expected (e.g. Jun 2027)"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={edu.major || ''}
                            onChange={(e) =>
                              setData({
                                ...data,
                                education: data.education.map((x) =>
                                  x.id === edu.id ? { ...x, major: e.target.value } : x
                                ),
                              })
                            }
                            placeholder="Major / Specialization (optional)"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={edu.thesis || ''}
                            onChange={(e) =>
                              setData({
                                ...data,
                                education: data.education.map((x) =>
                                  x.id === edu.id ? { ...x, thesis: e.target.value } : x
                                ),
                              })
                            }
                            placeholder="Thesis / Capstone Title (optional)"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={edu.coursework || ''}
                            onChange={(e) =>
                              setData({
                                ...data,
                                education: data.education.map((x) =>
                                  x.id === edu.id ? { ...x, coursework: e.target.value } : x
                                ),
                              })
                            }
                            placeholder="Relevant Coursework (optional)"
                            className="sm:col-span-2 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Work Experience / OJT */}
                <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-white/10">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Work Experience / OJT
                    </h2>
                    <button
                      type="button"
                      onClick={() =>
                        setData({
                          ...data,
                          experience: [
                            ...data.experience,
                            {
                              id: `exp-${Date.now()}`,
                              jobTitle: '',
                              company: '',
                              startDate: '',
                              endDate: '',
                              bullets: [],
                            },
                          ],
                        })
                      }
                      className="min-h-[38px] px-3 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#0B5FFF] dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Experience
                    </button>
                  </div>

                  {data.experience.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Not added yet — add your OJT or work experience, or skip for now to highlight projects.
                    </p>
                  ) : (
                    data.experience.map((exp, idx) => (
                      <div key={exp.id} className="p-4 rounded-xl border border-slate-200 dark:border-white/10 space-y-3">
                        <div className="flex justify-between items-center">
                          <span className="text-xs font-bold text-slate-500">Experience #{idx + 1}</span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={aiLoadingKey === exp.id || exp.bullets.join('\n').trim().length < 5}
                              onClick={() =>
                                handlePolishWithAi(
                                  exp.id,
                                  'experience',
                                  exp.jobTitle,
                                  exp.company,
                                  exp.bullets.join('\n'),
                                  (bullets) =>
                                    setData({
                                      ...data,
                                      experience: data.experience.map((x) =>
                                        x.id === exp.id ? { ...x, bullets } : x
                                      ),
                                    }),
                                  exp.bullets
                                )
                              }
                              className="min-h-[32px] px-2.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-45 cursor-pointer"
                            >
                              {aiLoadingKey === exp.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Sparkles className="w-3.5 h-3.5" />
                              )}
                              Polish with AI
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setData({ ...data, experience: data.experience.filter((x) => x.id !== exp.id) })
                              }
                              className="text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={exp.jobTitle}
                            onChange={(e) =>
                              setData({
                                ...data,
                                experience: data.experience.map((x) =>
                                  x.id === exp.id ? { ...x, jobTitle: e.target.value.toUpperCase() } : x
                                ),
                              })
                            }
                            placeholder="JOB TITLE / OJT ROLE"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={exp.company}
                            onChange={(e) =>
                              setData({
                                ...data,
                                experience: data.experience.map((x) =>
                                  x.id === exp.id ? { ...x, company: e.target.value.toUpperCase() } : x
                                ),
                              })
                            }
                            placeholder="COMPANY / ORGANIZATION"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <input
                            type="text"
                            value={exp.startDate}
                            onChange={(e) =>
                              setData({
                                ...data,
                                experience: data.experience.map((x) =>
                                  x.id === exp.id ? { ...x, startDate: e.target.value } : x
                                ),
                              })
                            }
                            placeholder="Start Date (e.g. Jan 2024)"
                            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                          />
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              disabled={Boolean(exp.current)}
                              value={exp.current ? 'Present' : exp.endDate}
                              onChange={(e) =>
                                setData({
                                  ...data,
                                  experience: data.experience.map((x) =>
                                    x.id === exp.id ? { ...x, endDate: e.target.value } : x
                                  ),
                                })
                              }
                              placeholder="End Date (e.g. Dec 2025)"
                              className="flex-1 min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white disabled:opacity-50"
                            />
                            <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={Boolean(exp.current)}
                                onChange={(e) =>
                                  setData({
                                    ...data,
                                    experience: data.experience.map((x) =>
                                      x.id === exp.id ? { ...x, current: e.target.checked } : x
                                    ),
                                  })
                                }
                                className="w-4 h-4 accent-[#0B5FFF]"
                              />
                              Present
                            </label>
                          </div>
                        </div>
                        <textarea
                          rows={3}
                          value={exp.bullets.join('\n')}
                          onChange={(e) =>
                            setData({
                              ...data,
                              experience: data.experience.map((x) =>
                                x.id === exp.id ? { ...x, bullets: e.target.value.split('\n') } : x
                              ),
                            })
                          }
                          placeholder="One bullet per line (e.g., Assisted customers at the counter and processed daily POS transactions)"
                          className="w-full p-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                        />
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900 dark:text-white">
                      Skills &amp; Keywords
                    </h2>
                    <div className="inline-flex rounded-lg border border-slate-200 dark:border-white/15 p-0.5 text-[11px] font-semibold">
                      {(['Technical Skills', 'Skills'] as const).map((lbl) => (
                        <button
                          key={lbl}
                          type="button"
                          onClick={() => setData({ ...data, skillsLabel: lbl })}
                          className={`px-2.5 py-1 rounded-md cursor-pointer ${
                            (data.skillsLabel || 'Technical Skills') === lbl
                              ? 'bg-[#0B5FFF] text-[#FFFFFF]'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && skillInput.trim()) {
                          e.preventDefault();
                          if (!data.skills.includes(skillInput.trim())) {
                            setData({ ...data, skills: [...data.skills, skillInput.trim()] });
                          }
                          setSkillInput('');
                        }
                      }}
                      placeholder="Add a skill (e.g., Microsoft Excel, Customer Service, POS)..."
                      className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (skillInput.trim() && !data.skills.includes(skillInput.trim())) {
                          setData({ ...data, skills: [...data.skills, skillInput.trim()] });
                          setSkillInput('');
                        }
                      }}
                      className="min-h-[46px] px-4 rounded-xl bg-[#0B5FFF] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.skills.map((sk) => (
                      <span
                        key={sk}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 dark:bg-blue-500/15 text-[#1D4ED8] dark:text-blue-300 text-xs font-semibold"
                      >
                        {sk}
                        <button
                          type="button"
                          onClick={() => setData({ ...data, skills: data.skills.filter((x) => x !== sk) })}
                          aria-label={`Remove ${sk}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Languages (Additional Information) */}
                <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-white/10">
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Languages (Optional)
                  </h2>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={languageInput}
                      onChange={(e) => setLanguageInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && languageInput.trim()) {
                          e.preventDefault();
                          const langs = data.languages || [];
                          if (!langs.includes(languageInput.trim())) {
                            setData({ ...data, languages: [...langs, languageInput.trim()] });
                          }
                          setLanguageInput('');
                        }
                      }}
                      placeholder="Add a language (e.g., English, Filipino)..."
                      className="flex-1 min-h-[46px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-base text-slate-900 dark:text-white"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const langs = data.languages || [];
                        if (languageInput.trim() && !langs.includes(languageInput.trim())) {
                          setData({ ...data, languages: [...langs, languageInput.trim()] });
                          setLanguageInput('');
                        }
                      }}
                      className="min-h-[46px] px-4 rounded-xl bg-[#0B5FFF] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                  {(data.languages || []).length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {(data.languages || []).map((lang) => (
                        <span
                          key={lang}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200 text-xs font-semibold"
                        >
                          {lang}
                          <button
                            type="button"
                            onClick={() =>
                              setData({
                                ...data,
                                languages: (data.languages || []).filter((x) => x !== lang),
                              })
                            }
                            aria-label={`Remove ${lang}`}
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Include 2x2 Photo Toggle (default OFF) */}
                <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(data.includePhoto)}
                    disabled={!data.photoUrl}
                    onChange={(e) => setData({ ...data, includePhoto: e.target.checked })}
                    className="mt-1 w-4 h-4 accent-[#0B5FFF] disabled:opacity-40"
                  />
                  <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <strong className="block text-slate-900 dark:text-white">
                      Include 2×2 Photo
                    </strong>
                    {data.photoUrl
                      ? 'Turn off for strict ATS submission; turn on for local employers requesting a 2×2 photo.'
                      : 'Upload a profile photo in My Profile first if you want to include a 2×2 photo.'}
                  </span>
                </label>

                {/* Profile Sync Toggle */}
                <label className="flex items-start gap-3 p-4 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={syncBackToProfile}
                    onChange={(e) => setSyncBackToProfile(e.target.checked)}
                    className="mt-1 w-4 h-4 accent-[#0B5FFF]"
                  />
                  <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-200">
                    <strong className="block text-slate-900 dark:text-white">
                      Save new skills/details back to my eHANAP profile
                    </strong>
                    Syncs your updated summary, primary degree, and skills to Manage Profile for Decision Tree matching.
                  </span>
                </label>
              </>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Export, Save &amp; Use for Applications
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Your resume is formatted as a clean single-column A4 PDF with real selectable text, zero photos, and ATS-recognized section headings.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                  <button
                    type="button"
                    disabled={isDownloading}
                    onClick={handleDownload}
                    className="min-h-[48px] px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-900 dark:text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isDownloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                    Download PDF
                  </button>

                  <button
                    type="button"
                    disabled={isSavingFinal}
                    onClick={() => handleSaveToMyResumes(false)}
                    className="min-h-[48px] px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isSavingFinal ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    Save to My Resumes
                  </button>

                  <button
                    type="button"
                    disabled={isSavingFinal}
                    onClick={() => handleSaveToMyResumes(true)}
                    className="min-h-[48px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FileCheck2 className="w-4 h-4" />
                    Use for Applications
                  </button>
                </div>
              </div>
            )}

            {/* Step Footer Navigation */}
            <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between">
              <button
                type="button"
                disabled={step === 1}
                onClick={() => setStep((step - 1) as 1 | 2 | 3 | 4)}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-40 cursor-pointer"
              >
                Back
              </button>
              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => setStep((step + 1) as 1 | 2 | 3 | 4)}
                  className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                >
                  Next Step →
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="w-4 h-4" /> Ready to Export
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Live A4 Preview Column */}
        <div className={`lg:col-span-5 ${mobileShowPreview ? 'block' : 'hidden lg:block'}`}>
          <div className="sticky top-20 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 px-1">
              Live ATS A4 Preview
            </p>
            <AtsResumePaperPreview
              data={data}
              onTogglePhoto={(next) => setData((prev) => ({ ...prev, includePhoto: next }))}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
