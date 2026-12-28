import React, { useState, useEffect } from 'react';
import { ArrowLeft, Briefcase, CheckCircle2, Loader2 } from 'lucide-react';
import { supabase } from '../../../lib/supabase';

export type JobSeekingStatusValue = 'actively_looking' | 'passively_looking' | 'not_looking';

interface SeekerJobSeekingStatusViewProps {
  seekerId: string;
  onBack: () => void;
  onSaved?: (status: JobSeekingStatusValue) => void;
}

const STATUS_OPTIONS: Array<{
  value: JobSeekingStatusValue;
  title: string;
  description: string;
}> = [
  {
    value: 'actively_looking',
    title: 'Actively Looking for Jobs',
    description: 'Eligible for PESO Decision Tree matches and employer scouted job invitations.',
  },
  {
    value: 'passively_looking',
    title: 'Passively Looking for Jobs',
    description: 'Open to receiving scouted job invitations for strong local matches.',
  },
  {
    value: 'not_looking',
    title: 'Not Looking for Jobs',
    description: 'Suppress employer scouted invitations while keeping your profile saved.',
  },
];

export const SeekerJobSeekingStatusView: React.FC<SeekerJobSeekingStatusViewProps> = ({
  seekerId,
  onBack,
  onSaved,
}) => {
  const [status, setStatus] = useState<JobSeekingStatusValue>('actively_looking');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    supabase
      .from('seeker_profiles')
      .select('job_seeking_status')
      .eq('id', seekerId)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data?.job_seeking_status) return;
        const val = data.job_seeking_status as JobSeekingStatusValue;
        if (val === 'actively_looking' || val === 'passively_looking' || val === 'not_looking') {
          setStatus(val);
        }
      });
    return () => {
      active = false;
    };
  }, [seekerId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await supabase
        .from('seeker_profiles')
        .update({ job_seeking_status: status, updated_at: new Date().toISOString() })
        .eq('id', seekerId);
      onSaved?.(status);
      onBack();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back"
          className="min-w-[44px] min-h-[44px] rounded-full border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <h1 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
          Job Seeking Status
        </h1>
        <div className="w-11" />
      </div>

      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-[#0B5FFF] dark:text-blue-300 flex items-center justify-center mx-auto">
          <Briefcase className="w-6 h-6" aria-hidden="true" />
        </div>
        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-sm mx-auto">
          Control how PESO-verified employers in Roxas see your availability for scouted invitations.
        </p>
      </div>

      <div className="space-y-3">
        {STATUS_OPTIONS.map((opt) => {
          const selected = status === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setStatus(opt.value)}
              className={`w-full p-4 rounded-2xl border text-left flex items-start justify-between gap-3 transition-colors cursor-pointer ${
                selected
                  ? 'border-[#0B5FFF] bg-blue-50/70 dark:bg-blue-500/15 dark:border-blue-400'
                  : 'border-slate-200/80 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-blue-300'
              }`}
            >
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white">{opt.title}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300">{opt.description}</p>
              </div>
              {selected && <CheckCircle2 className="w-5 h-5 text-[#0B5FFF] shrink-0 mt-0.5" />}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => void handleSave()}
        disabled={saving}
        className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0B5FFF] hover:bg-[#1D4ED8] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        <span>Save Status</span>
      </button>
    </div>
  );
};
