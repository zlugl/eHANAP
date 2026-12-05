import React from 'react';
import { Application } from '../types';
import {
  formatTrackerDate,
  getStatusDisplayMeta,
  getToneBadgeClasses,
} from '../utils/applicationStatusUtils';
import { ChevronRight } from 'lucide-react';

interface JobCardAppliedStatusBarProps {
  application: Application;
  onTrackApplication: (applicationId: string) => void;
  compact?: boolean;
}

export const JobCardAppliedStatusBar: React.FC<JobCardAppliedStatusBarProps> = ({
  application,
  onTrackApplication,
  compact = false,
}) => {
  const statusMeta = getStatusDisplayMeta(application.currentStatus);
  const tone = getToneBadgeClasses(statusMeta.tone);
  const appliedDateStr = formatTrackerDate(application.appliedDate);

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onTrackApplication(application.id);
      }}
      className={`w-full text-left rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] hover:border-[#111111] transition-colors cursor-pointer font-['Inter',sans-serif] flex items-center justify-between gap-3 ${
        compact ? 'px-3 py-2' : 'px-3.5 py-2.5'
      }`}
      title="Open full application timeline"
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className={`w-2 h-2 rounded-full shrink-0 ${tone.dot}`} />
        <span className="text-xs font-semibold text-[#111111] truncate">
          Status: {statusMeta.label}
        </span>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <span className="text-[11px] text-[#6B7280] tabular-nums hidden sm:inline">
          Applied {appliedDateStr}
        </span>
        <ChevronRight className="w-3.5 h-3.5 text-[#6B7280]" />
      </div>
    </button>
  );
};
