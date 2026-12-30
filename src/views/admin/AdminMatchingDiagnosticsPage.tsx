import React, { useEffect, useMemo, useState } from 'react';
import { GitBranch, ShieldAlert, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { supabase } from '../../lib/supabase';
import {
  MATCH_WEIGHT_PRESETS,
  MatchPresetKey,
  evaluateEmployerWeightedMatch,
  normalizeMatchWeights,
} from '../../lib/matchingEngine';

export const AdminMatchingDiagnosticsPage: React.FC = () => {
  const { jobPosts, jobSeekers } = useApp();
  const [isHeadAdmin, setIsHeadAdmin] = useState<boolean | null>(null);

  const [selectedJobId, setSelectedJobId] = useState<string>('');
  const [selectedSeekerId, setSelectedSeekerId] = useState<string>('');
  const [previewPresetKey, setPreviewPresetKey] = useState<MatchPresetKey | 'saved'>('saved');

  useEffect(() => {
    let active = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const role = String(data?.session?.user?.app_metadata?.role || '').trim().toLowerCase();
        setIsHeadAdmin(role === 'peso_head');
      })
      .catch(() => {
        if (active) setIsHeadAdmin(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!selectedJobId && jobPosts.length > 0) setSelectedJobId(jobPosts[0].id);
  }, [jobPosts, selectedJobId]);

  useEffect(() => {
    if (!selectedSeekerId && jobSeekers.length > 0) setSelectedSeekerId(jobSeekers[0].id);
  }, [jobSeekers, selectedSeekerId]);

  const selectedJob = useMemo(
    () => jobPosts.find((j) => j.id === selectedJobId) || null,
    [jobPosts, selectedJobId]
  );
  const selectedSeeker = useMemo(
    () => jobSeekers.find((s) => s.id === selectedSeekerId) || null,
    [jobSeekers, selectedSeekerId]
  );

  const overrideWeights = useMemo(() => {
    if (previewPresetKey === 'saved') return null;
    const preset = MATCH_WEIGHT_PRESETS.find((p) => p.key === previewPresetKey);
    return preset ? preset.weights : null;
  }, [previewPresetKey]);

  const diagnosticResult = useMemo(() => {
    if (!selectedJob || !selectedSeeker) return null;
    return evaluateEmployerWeightedMatch(selectedSeeker, selectedJob, overrideWeights);
  }, [selectedJob, selectedSeeker, overrideWeights]);

  const rankedCandidates = useMemo(() => {
    if (!selectedJob) return [];
    return jobSeekers
      .map((s) => ({
        seeker: s,
        result: evaluateEmployerWeightedMatch(s, selectedJob, overrideWeights),
      }))
      .sort((a, b) => {
        if (a.result.meetsMinimum !== b.result.meetsMinimum) {
          return a.result.meetsMinimum ? -1 : 1;
        }
        return b.result.matchScore - a.result.matchScore;
      })
      .slice(0, 10);
  }, [jobSeekers, selectedJob, overrideWeights]);

  if (isHeadAdmin === null) {
    return (
      <div className="max-w-5xl mx-auto py-16 text-center text-sm text-slate-500">
        Verifying Head Admin access...
      </div>
    );
  }

  if (!isHeadAdmin) {
    return (
      <div className="max-w-xl mx-auto py-16 px-4 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-red-50 dark:bg-red-500/15 text-red-600 dark:text-red-400 mx-auto flex items-center justify-center">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">
          Head Admin Access Required
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Matching Diagnostics is restricted strictly to the Municipal PESO Head Administrator.
        </p>
      </div>
    );
  }

  const activeWeights = selectedJob
    ? normalizeMatchWeights(overrideWeights || (selectedJob as any).matchWeights || (selectedJob as any).match_weights)
    : null;

  return (
    <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 space-y-6">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-white/10 space-y-1.5">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-bold bg-blue-50 dark:bg-blue-500/15 text-[#0B5FFF] dark:text-blue-300 border border-blue-200 dark:border-blue-500/30 px-2.5 py-0.5 rounded-full uppercase">
            Head Admin Only
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
            Technical Audit &amp; Thesis Defense View
          </span>
        </div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <GitBranch className="w-5 h-5 text-[#0B5FFF] dark:text-blue-400" />
          Rule-Based, Employer-Weighted Decision Tree (Diagnostic Trace)
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
          Inspect live Stage A eligibility gates, Stage B branch sub-scores, and real-time preset re-ranking without modifying saved vacancy weights.
        </p>
      </div>

      {/* Selectors */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Select Live Job Vacancy
          </label>
          <select
            value={selectedJobId}
            onChange={(e) => setSelectedJobId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
          >
            {jobPosts.map((j) => (
              <option key={j.id} value={j.id}>
                {j.title} — {j.companyName}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 space-y-1.5">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Select Live Job Seeker / Walk-In
          </label>
          <select
            value={selectedSeekerId}
            onChange={(e) => setSelectedSeekerId(e.target.value)}
            className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-slate-800 text-sm text-slate-900 dark:text-white"
          >
            {jobSeekers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.firstName} {s.lastName} ({s.educationalAttainment || 'Unspecified'})
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Read-Only Preset Re-Ranking Switcher */}
      <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-white/10 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Read-Only Preset Simulation (Does Not Overwrite Vacancy)
          </span>
          {activeWeights && (
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
              Skills {activeWeights.skills}% · Education {activeWeights.education}% · Experience{' '}
              {activeWeights.experience}% · Eligibility {activeWeights.eligibility}%
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPreviewPresetKey('saved')}
            className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
              previewPresetKey === 'saved'
                ? 'bg-[#0B5FFF] text-[#FFFFFF] border-[#0B5FFF]'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15'
            }`}
          >
            Vacancy Saved Weights
          </button>
          {MATCH_WEIGHT_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => setPreviewPresetKey(p.key)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                previewPresetKey === p.key
                  ? 'bg-[#0B5FFF] text-[#FFFFFF] border-[#0B5FFF]'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-white/15'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Node-by-Node Trace */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-white/10 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              Node-by-Node Evaluation Trace
            </h2>
            {diagnosticResult && (
              <span className="px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold tabular-nums">
                Final Score: {diagnosticResult.matchScore}% ({diagnosticResult.tierLabel})
              </span>
            )}
          </div>

          {diagnosticResult ? (
            <div className="space-y-3">
              {diagnosticResult.trace.map((node, idx) => (
                <div
                  key={`${node.branch}-${idx}`}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      Stage {node.stage} · {node.branch}
                    </span>
                    <span className="text-xs font-mono font-bold text-[#0B5FFF] dark:text-blue-400">
                      {node.stage === 'A'
                        ? node.rawSubScore === 100
                          ? 'PASS'
                          : 'FLAGGED'
                        : `${node.rawSubScore}/100 × ${node.weightApplied}% = +${node.weightedContribution} pts`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300">{node.ruleEvaluated}</p>
                  <p className="text-[11px] text-slate-400">{node.inputSummary}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">Select a vacancy and seeker to inspect trace.</p>
          )}
        </div>

        {/* Live Ranked Preview */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-white/10 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Top Ranked Candidates (Live Simulation)
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-white/10">
            {rankedCandidates.map(({ seeker, result }, idx) => (
              <button
                key={seeker.id}
                type="button"
                onClick={() => setSelectedSeekerId(seeker.id)}
                className={`w-full py-2.5 px-2 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-white/5 rounded-lg cursor-pointer ${
                  seeker.id === selectedSeekerId ? 'bg-blue-50/60 dark:bg-blue-500/10' : ''
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    #{idx + 1} {seeker.firstName} {seeker.lastName}
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {seeker.educationalAttainment || 'Unspecified'} · {result.tierLabel}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0B5FFF] dark:text-blue-400 tabular-nums shrink-0">
                  {result.meetsMinimum ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5 text-[#0B5FFF]" />
                  )}
                  {result.matchScore}%
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
