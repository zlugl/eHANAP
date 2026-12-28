import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Download,
  Edit2,
  FileText,
  Loader2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { AtsResumeData } from '../../utils/atsResumeTypes';

interface SeekerResumePreviewPageProps {
  onNavigate: (view: string, params?: any) => void;
  onBack: () => void;
}

interface SavedResumeRow {
  id: string;
  title: string;
  resume_data: AtsResumeData;
  file_path?: string | null;
  is_default: boolean;
  updated_at: string;
}

export const SeekerResumePreviewPage: React.FC<SeekerResumePreviewPageProps> = ({
  onNavigate,
  onBack,
}) => {
  const { currentUser, showToast } = useApp();
  const [resumes, setResumes] = useState<SavedResumeRow[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);

  const loadResumes = async () => {
    if (!currentUser?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const { data } = await supabase
        .from('resumes')
        .select('id, title, resume_data, file_path, is_default, updated_at')
        .eq('user_id', currentUser.id)
        .order('is_default', { ascending: false })
        .order('updated_at', { ascending: false });
      const rows = (data || []) as SavedResumeRow[];
      setResumes(rows);
      if (rows.length > 0 && !selectedId) {
        setSelectedId(rows[0].id);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResumes();
  }, [currentUser?.id]);

  const activeResume = resumes.find((r) => r.id === selectedId) || resumes[0] || null;

  const handleDelete = async (row: SavedResumeRow) => {
    if (!currentUser?.id) return;
    if (row.file_path) {
      await supabase.storage.from('resume-assets').remove([row.file_path]).catch(() => {});
    }
    await supabase.from('resumes').delete().eq('id', row.id).eq('user_id', currentUser.id);
    const remaining = resumes.filter((r) => r.id !== row.id);
    setResumes(remaining);
    setSelectedId(remaining[0]?.id || null);
    showToast({ type: 'info', title: 'Resume Deleted', message: `${row.title} was removed.` });
  };

  return (
    <div className="max-w-4xl mx-auto pb-24 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 hover:bg-slate-50 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Profile</span>
          </button>
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Preview Resume
          </h1>
        </div>

        {activeResume && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('seeker-resume-builder', { resumeId: activeResume.id })}
              className="min-h-[42px] px-3.5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              Edit in Resume Builder
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={async () => {
                setDownloading(true);
                try {
                  const { downloadAtsResumePdf } = await import('../../utils/atsResumePdf');
                  await downloadAtsResumePdf(activeResume.resume_data);
                } finally {
                  setDownloading(false);
                }
              }}
              className="min-h-[42px] px-3.5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 text-slate-800 dark:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {downloading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              Download PDF
            </button>
            <button
              type="button"
              onClick={() => onNavigate('seeker-ats-check')}
              className="min-h-[42px] px-3.5 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Run ATS Resume Check
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-[#0B5FFF]" />
          <p className="text-sm text-slate-500">Loading saved resumes...</p>
        </div>
      ) : !activeResume ? (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-10 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-[#0B5FFF] mx-auto flex items-center justify-center">
            <FileText className="w-7 h-7" />
          </div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            No Saved ATS Resume Yet
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Build a clean, single-column ATS-friendly PDF resume in minutes using your eHANAP profile.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('seeker-resume-builder')}
              className="min-h-[44px] px-5 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-sm font-semibold cursor-pointer"
            >
              Open Resume Builder
            </button>
            <button
              type="button"
              onClick={() => onNavigate('seeker-profile')}
              className="min-h-[44px] px-5 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-slate-800 dark:text-white text-sm font-semibold cursor-pointer"
            >
              Upload Existing Resume
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {resumes.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {resumes.map((r) => (
                <div key={r.id} className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setSelectedId(r.id)}
                    className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border cursor-pointer ${
                      r.id === activeResume.id
                        ? 'bg-[#0B5FFF] text-[#FFFFFF] border-[#0B5FFF]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15'
                    }`}
                  >
                    {r.title} {r.is_default ? '(Default)' : ''}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r)}
                    className="p-1.5 text-slate-400 hover:text-rose-600"
                    aria-label={`Delete ${r.title}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Clean A4 Document Render */}
          <div className="bg-white text-[#111111] rounded-2xl border border-slate-200 shadow-xs p-7 sm:p-10 space-y-4 font-sans text-sm leading-relaxed">
            <div>
              <h2 className="text-2xl font-bold uppercase tracking-wide text-black">
                {activeResume.resume_data?.fullName || 'UNNAMED'}
              </h2>
              <p className="text-xs text-slate-700 mt-1">
                {[
                  activeResume.resume_data?.location,
                  activeResume.resume_data?.phone,
                  activeResume.resume_data?.email,
                ]
                  .filter(Boolean)
                  .join(' | ')}
              </p>
            </div>

            {activeResume.resume_data?.summary && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider border-b border-slate-900 pb-1 mb-2">
                  PROFESSIONAL SUMMARY
                </h3>
                <p className="text-sm text-slate-800">{activeResume.resume_data.summary}</p>
              </div>
            )}

            {(activeResume.resume_data?.experience || []).length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider border-b border-slate-900 pb-1 mb-2">
                  WORK EXPERIENCE
                </h3>
                <div className="space-y-3">
                  {activeResume.resume_data.experience.map((exp) => (
                    <div key={exp.id}>
                      <p className="font-bold uppercase">
                        {[exp.jobTitle, exp.company].filter(Boolean).join(' - ')}
                      </p>
                      <p className="text-xs text-slate-600">
                        {[exp.location, [exp.startDate, exp.current ? 'Present' : exp.endDate].filter(Boolean).join(' - ')]
                          .filter(Boolean)
                          .join(' | ')}
                      </p>
                      <ul className="list-disc pl-5 mt-1 space-y-1 text-xs text-slate-800">
                        {(exp.bullets || []).filter(Boolean).map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(activeResume.resume_data?.education || []).length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider border-b border-slate-900 pb-1 mb-2">
                  EDUCATION
                </h3>
                <div className="space-y-2">
                  {activeResume.resume_data.education.map((edu) => (
                    <div key={edu.id}>
                      <p className="font-bold uppercase">{edu.degree}</p>
                      <p className="text-xs text-slate-600">
                        {[edu.school.toUpperCase(), edu.graduationDate].filter(Boolean).join(' | ')}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(activeResume.resume_data?.skills || []).length > 0 && (
              <div>
                <h3 className="text-xs font-bold uppercase tracking-wider border-b border-slate-900 pb-1 mb-2">
                  SKILLS
                </h3>
                <p className="text-xs text-slate-800">{activeResume.resume_data.skills.join(', ')}</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
