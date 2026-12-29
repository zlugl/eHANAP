import React, { useState } from 'react';
import { ChevronDown, ChevronUp, SlidersHorizontal } from 'lucide-react';
import {
  DEFAULT_MATCH_WEIGHTS,
  MATCH_WEIGHT_PRESETS,
  MatchWeights,
  detectPresetKey,
  getPresetLabel,
} from '../../lib/matchingEngine';

interface HiringPrioritiesSectionProps {
  weights: MatchWeights;
  onChange: (next: MatchWeights) => void;
}

export const HiringPrioritiesSection: React.FC<HiringPrioritiesSectionProps> = ({
  weights,
  onChange,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [showSliders, setShowSliders] = useState(false);

  const safeWeights = weights || DEFAULT_MATCH_WEIGHTS;
  const total =
    safeWeights.skills +
    safeWeights.education +
    safeWeights.experience +
    safeWeights.eligibility;
  const activePreset = detectPresetKey(safeWeights);
  const summaryLabel = getPresetLabel(safeWeights);

  const updateField = (field: keyof MatchWeights, value: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(value)));
    onChange({ ...safeWeights, [field]: clamped });
  };

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-white/10 bg-slate-50/70 dark:bg-white/[0.03] overflow-hidden">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        className="w-full min-h-[48px] px-4 py-3 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-slate-100/70 dark:hover:bg-white/5 transition-colors"
      >
        <div className="min-w-0">
          <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
            Hiring Priorities <span className="font-normal text-slate-400">(Optional)</span>
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            Priority Profile: <strong className="text-[#0B5FFF] dark:text-blue-400">{summaryLabel}</strong>{' '}
            {expanded ? '(Hide)' : '(Change)'}
          </p>
        </div>
        {expanded ? (
          <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {expanded && (
        <div className="px-4 pb-4 pt-2 border-t border-slate-200/80 dark:border-white/10 space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose what matters most when ranking applicants for this vacancy.
          </p>

          {/* 4 One-Tap Presets */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {MATCH_WEIGHT_PRESETS.map((preset) => {
              const isSelected = activePreset === preset.key;
              return (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => onChange({ ...preset.weights })}
                  className={`min-h-[44px] p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-[#0B5FFF] bg-blue-50/70 dark:bg-blue-500/15 dark:border-blue-500'
                      : 'border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 hover:border-slate-300'
                  }`}
                >
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    {preset.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {preset.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Optional Fine-Tune Sliders Toggle */}
          <button
            type="button"
            onClick={() => setShowSliders((prev) => !prev)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B5FFF] dark:text-blue-400 hover:underline cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            {showSliders ? 'Hide fine-tune sliders' : 'Fine-tune sliders'}
          </button>

          {showSliders && (
            <div className="space-y-3 pt-1">
              {(
                [
                  { key: 'skills', label: 'Skills & Tools' },
                  { key: 'education', label: 'Education' },
                  { key: 'experience', label: 'Experience' },
                  { key: 'eligibility', label: 'Eligibility & Local Residency' },
                ] as const
              ).map((item) => (
                <div key={item.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {item.label}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {safeWeights[item.key]}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={safeWeights[item.key]}
                    onChange={(e) => updateField(item.key, Number(e.target.value))}
                    className="w-full accent-[#0B5FFF]"
                  />
                </div>
              ))}

              <div
                className={`text-xs font-bold flex items-center justify-between px-3 py-2 rounded-xl border ${
                  total === 100
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-red-50 dark:bg-red-500/15 border-red-200 dark:border-red-500/30 text-red-700 dark:text-red-300'
                }`}
              >
                <span>Total Priority Weight</span>
                <span className="tabular-nums">
                  {total}% {total !== 100 ? '(Must equal 100%)' : '✓'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
