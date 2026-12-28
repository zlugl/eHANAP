import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  FileUp,
  Loader2,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';

interface SeekerAtsCheckPageProps {
  onNavigate: (view: string, params?: any) => void;
  onBack: () => void;
}

export const SeekerAtsCheckPage: React.FC<SeekerAtsCheckPageProps> = ({
  onNavigate,
  onBack,
}) => {
  const { currentSeekerProfile } = useApp();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isChecking, setIsChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [result, setResult] = useState<any>(null);

  const runCheck = async (file?: File) => {
    setIsChecking(true);
    setErrorMsg('');
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token;

      let payload: Record<string, any> = {
        profile: currentSeekerProfile || undefined,
      };

      if (file) {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
          reader.onerror = () => reject(new Error('Could not read file.'));
          reader.readAsDataURL(file);
        });
        payload = {
          fileName: file.name,
          fileBase64: base64,
          profile: currentSeekerProfile || undefined,
        };
      }

      const resp = await fetch(resolveApiUrl('/api/ats-check'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(payload),
      });
      const json = await resp.json().catch(() => null);
      if (!resp.ok || !json) {
        throw new Error(json?.error || 'Could not complete ATS resume check.');
      }
      setResult(json);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to run ATS check right now.');
    } finally {
      setIsChecking(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto pb-24 space-y-5">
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
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
              ATS Resume Check
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Scan your saved profile resume or upload a PDF/DOCX for formatting &amp; keyword feedback
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('seeker-resume-builder')}
          className="min-h-[42px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Wrench className="w-3.5 h-3.5" />
          Fix in Resume Builder
        </button>
      </div>

      {/* Action Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            disabled={isChecking}
            onClick={() => runCheck()}
            className="min-h-[52px] px-4 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] disabled:opacity-50 text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            {isChecking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
            Check My Saved Resume
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.doc,.docx"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) runCheck(f);
            }}
          />
          <button
            type="button"
            disabled={isChecking}
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[52px] px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 hover:bg-slate-50 text-slate-800 dark:text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <FileUp className="w-4 h-4 text-[#0B5FFF]" />
            Upload PDF / DOCX to Scan
          </button>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Results */}
      {result && (
        <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              ATS Readiness Score
            </h2>
            <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-sm font-bold tabular-nums">
              {result.overallScore ?? result.score ?? 0}/100
            </span>
          </div>

          {Array.isArray(result.strengths) && result.strengths.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Strengths</p>
              {result.strengths.map((s: string, i: number) => (
                <p key={i} className="text-sm text-slate-700 dark:text-slate-200 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{s}</span>
                </p>
              ))}
            </div>
          )}

          {Array.isArray(result.recommendations) && result.recommendations.length > 0 && (
            <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-white/10">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Actionable Improvements
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                {result.recommendations.map((rec: string, i: number) => (
                  <li key={i}>{rec}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
