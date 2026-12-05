import {
  Application,
  ApplicationInterviewDetails,
  ApplicationStatus,
  ApplicationStatusHistoryItem,
  Interview,
  UserRole,
} from '../types';

export const EMPLOYER_TRIGGERABLE_STATUSES: ApplicationStatus[] = [
  'received',
  'under_review',
  'reviewed',
  'qualified',
  'shortlisted',
  'for_interview',
  'interview_scheduled',
  'interview_completed',
  'for_final_review',
  'offer_sent',
  'hired',
  'rejected',
  'not_selected',
];

export const SEEKER_TRIGGERABLE_STATUSES: ApplicationStatus[] = [
  'submitted',
  'applied',
  'interview_confirmed',
  'reschedule_requested',
  'offer_accepted',
  'offer_declined',
  'withdrawn',
];

export function isRoleAllowedToSetStatus(
  role: UserRole | undefined | null,
  status: ApplicationStatus
): boolean {
  if (!role) return false;
  if (role === 'admin') return true;
  if (role === 'employer') {
    return EMPLOYER_TRIGGERABLE_STATUSES.includes(status);
  }
  if (role === 'job_seeker') {
    return SEEKER_TRIGGERABLE_STATUSES.includes(status);
  }
  return false;
}

export function generateApplicationReferenceId(existingRefIds: string[] = []): string {
  const existingSet = new Set(existingRefIds.map((r) => r.toUpperCase()));
  for (let i = 0; i < 30; i += 1) {
    const code = Math.floor(1000 + Math.random() * 9000);
    const candidate = `#APP-${code}`;
    if (!existingSet.has(candidate)) return candidate;
  }
  const fallback = String(Date.now()).slice(-4);
  return `#APP-${fallback}`;
}

export function getApplicationRefId(app: Pick<Application, 'id' | 'referenceId'>): string {
  if (app.referenceId && app.referenceId.trim()) {
    return app.referenceId.startsWith('#') ? app.referenceId : `#${app.referenceId}`;
  }
  let hash = 0;
  for (let i = 0; i < app.id.length; i += 1) {
    hash = (hash * 31 + app.id.charCodeAt(i)) % 9000;
  }
  const num = 1000 + Math.abs(hash);
  return `#APP-${num}`;
}

export function formatTrackerDateTime(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }) +
    ' · ' +
    d.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });
}

export function formatTrackerDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatInterviewScheduleDate(dateStr?: string): string {
  if (!dateStr) return 'TBD';
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && !parts.some(Number.isNaN)) {
    const d = new Date(parts[0], parts[1] - 1, parts[2]);
    return d.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return dateStr;
}

export type SemanticTone = 'neutral' | 'green' | 'amber' | 'red';

export interface StatusDisplayMeta {
  label: string;
  employerListLabel: string;
  shortNote: string;
  tone: SemanticTone;
  isHistory: boolean;
  isTerminalNegative: boolean;
}

export function isHistoryStatus(status: ApplicationStatus): boolean {
  return ['hired', 'rejected', 'not_selected', 'withdrawn', 'offer_declined'].includes(status);
}

export function isTerminalNegativeStatus(status: ApplicationStatus): boolean {
  return ['rejected', 'not_selected', 'withdrawn', 'offer_declined'].includes(status);
}

export function isInterviewStageStatus(status: ApplicationStatus): boolean {
  return [
    'for_interview',
    'interview_scheduled',
    'interview_confirmed',
    'reschedule_requested',
    'interview_completed',
  ].includes(status);
}

export function isReceivedOrReviewStatus(status: ApplicationStatus): boolean {
  return ['received', 'under_review', 'reviewed', 'qualified'].includes(status);
}

export function getStatusDisplayMeta(status: ApplicationStatus): StatusDisplayMeta {
  switch (status) {
    case 'applied':
    case 'submitted':
    case 'ats_screened':
      return {
        label: 'Application Submitted',
        employerListLabel: 'New Applicant',
        shortNote: 'Sent to employer and awaiting review.',
        tone: 'neutral',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'received':
    case 'under_review':
    case 'reviewed':
    case 'qualified':
      return {
        label: 'Application Received',
        employerListLabel: 'In Review',
        shortNote: 'Employer has opened and is reviewing your application.',
        tone: 'neutral',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'shortlisted':
    case 'for_final_review':
      return {
        label: 'Shortlisted',
        employerListLabel: 'Shortlisted',
        shortNote: 'Selected for further consideration by the hiring team.',
        tone: 'neutral',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'for_interview':
    case 'interview_scheduled':
      return {
        label: 'For Interview',
        employerListLabel: 'Interview Scheduled',
        shortNote: 'Interview scheduled — please review details and confirm.',
        tone: 'amber',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'interview_confirmed':
      return {
        label: 'For Interview',
        employerListLabel: 'Interview Confirmed',
        shortNote: 'Schedule confirmed by applicant.',
        tone: 'amber',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'reschedule_requested':
      return {
        label: 'For Interview',
        employerListLabel: 'Reschedule Requested',
        shortNote: 'Applicant requested an updated interview schedule.',
        tone: 'amber',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'interview_completed':
      return {
        label: 'Interview Completed',
        employerListLabel: 'Interview Completed',
        shortNote: 'Interview completed — awaiting final decision.',
        tone: 'neutral',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'offer_sent':
      return {
        label: 'Offer Sent',
        employerListLabel: 'Offer Sent',
        shortNote: 'Job offer received — review and respond.',
        tone: 'amber',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'offer_accepted':
      return {
        label: 'Offer Accepted',
        employerListLabel: 'Offer Accepted',
        shortNote: 'Offer accepted by applicant — finalizing hire.',
        tone: 'green',
        isHistory: false,
        isTerminalNegative: false,
      };
    case 'hired':
      return {
        label: 'Hired',
        employerListLabel: 'Hired',
        shortNote: 'Congratulations — hiring finalized.',
        tone: 'green',
        isHistory: true,
        isTerminalNegative: false,
      };
    case 'offer_declined':
      return {
        label: 'Offer Declined',
        employerListLabel: 'Offer Declined',
        shortNote: 'Applicant declined the job offer.',
        tone: 'red',
        isHistory: true,
        isTerminalNegative: true,
      };
    case 'withdrawn':
      return {
        label: 'Withdrawn',
        employerListLabel: 'Withdrawn',
        shortNote: 'Application withdrawn by applicant.',
        tone: 'red',
        isHistory: true,
        isTerminalNegative: true,
      };
    case 'rejected':
    case 'not_selected':
    default:
      return {
        label: 'Not Selected',
        employerListLabel: 'Not Selected',
        shortNote: 'Application closed — not selected for this role.',
        tone: 'red',
        isHistory: true,
        isTerminalNegative: true,
      };
  }
}

export function getToneBadgeClasses(tone: SemanticTone): {
  pill: string;
  dot: string;
} {
  switch (tone) {
    case 'green':
      return {
        pill: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        dot: 'bg-emerald-500',
      };
    case 'amber':
      return {
        pill: 'bg-amber-50 text-amber-800 border-amber-200',
        dot: 'bg-amber-500',
      };
    case 'red':
      return {
        pill: 'bg-rose-50 text-rose-700 border-rose-200',
        dot: 'bg-rose-500',
      };
    case 'neutral':
    default:
      return {
        pill: 'bg-[#F7F7F8] text-[#111111] border-[#EAEAEA]',
        dot: 'bg-[#111111]',
      };
  }
}

export function resolveInterviewDetails(
  application: Application,
  linkedInterview?: Interview | null
): ApplicationInterviewDetails | null {
  if (application.interviewDetails && (application.interviewDetails.date || application.interviewDetails.locationOrLink)) {
    return application.interviewDetails;
  }
  if (!linkedInterview) return null;
  const rawType = linkedInterview.interviewType || linkedInterview.format || 'video';
  const mode: 'On-site' | 'Online' =
    rawType === 'face_to_face' || rawType === 'in_person' ? 'On-site' : 'Online';
  return {
    mode,
    date: linkedInterview.date || linkedInterview.scheduledDate || '',
    time: linkedInterview.time || linkedInterview.scheduledTime || '',
    locationOrLink: linkedInterview.locationOrLink || '',
    notes: linkedInterview.instructions || linkedInterview.notes || '',
    contactName: linkedInterview.contactPerson,
    contactPhone: linkedInterview.contactPhone,
    confirmedBySeeker:
      linkedInterview.status === 'accepted' ||
      application.currentStatus === 'interview_confirmed',
    rescheduleRequested:
      linkedInterview.status === 'reschedule_requested' ||
      application.currentStatus === 'reschedule_requested',
    rescheduleNote: linkedInterview.rescheduleNotes,
    interviewId: linkedInterview.id,
  };
}

export type StepperNodeState = 'completed' | 'active' | 'upcoming' | 'terminal_red' | 'terminal_green';

export interface VerticalStepperStage {
  id: 'submitted' | 'received' | 'shortlisted' | 'interview' | 'decision' | 'terminal';
  label: string;
  state: StepperNodeState;
  timestamp?: string;
  subtitle?: string;
  note?: string;
  metaPill?: string;
  tone?: SemanticTone;
}

function findHistoryEntry(
  history: ApplicationStatusHistoryItem[],
  statuses: ApplicationStatus[],
  pick: 'first' | 'last' = 'last'
): ApplicationStatusHistoryItem | undefined {
  const matches = history.filter((h) => statuses.includes(h.status));
  if (matches.length === 0) return undefined;
  return pick === 'first' ? matches[0] : matches[matches.length - 1];
}

function getEntryTimestamp(entry?: ApplicationStatusHistoryItem): string | undefined {
  return entry?.updatedAt || entry?.timestamp;
}

/**
 * Builds the unified 5-stage vertical stepper directly from `application.statusHistory`,
 * `application.currentStatus`, `application.interviewDetails`, and `application.offerDetails`.
 * Used identically on both Job Seeker and Employer trackers so timestamps and notes remain 100% synced.
 */
export function buildVerticalStepperStages(
  application: Application,
  linkedInterview?: Interview | null
): VerticalStepperStage[] {
  const history = application.statusHistory || [];
  const current = application.currentStatus;
  const isNegativeTerminal = isTerminalNegativeStatus(current);
  const interviewInfo = resolveInterviewDetails(application, linkedInterview);

  const submittedEntry = findHistoryEntry(history, ['submitted', 'applied'], 'first');
  const receivedEntry = findHistoryEntry(history, ['received', 'under_review', 'reviewed', 'qualified'], 'first');
  const shortlistedEntry = findHistoryEntry(history, ['shortlisted', 'for_final_review'], 'last');
  const interviewEntry = findHistoryEntry(
    history,
    ['for_interview', 'interview_scheduled', 'interview_confirmed', 'reschedule_requested', 'interview_completed'],
    'last'
  );
  const offerEntry = findHistoryEntry(history, ['offer_sent', 'offer_accepted'], 'last');
  const hiredEntry = findHistoryEntry(history, ['hired'], 'last');
  const terminalEntry = findHistoryEntry(history, ['rejected', 'not_selected', 'withdrawn', 'offer_declined'], 'last');

  const submittedTime = getEntryTimestamp(submittedEntry) || application.appliedDate;
  const receivedTime = getEntryTimestamp(receivedEntry);
  const shortlistedTime = getEntryTimestamp(shortlistedEntry);
  const interviewTime = getEntryTimestamp(interviewEntry);
  const offerTime = getEntryTimestamp(offerEntry);
  const hiredTime = getEntryTimestamp(hiredEntry);
  const terminalTime = getEntryTimestamp(terminalEntry);

  // Determine highest non-negative progression reached
  const hasReachedDecision =
    ['offer_sent', 'offer_accepted', 'hired'].includes(current) || Boolean(offerEntry || hiredEntry);
  const hasReachedInterview =
    isInterviewStageStatus(current) || Boolean(interviewEntry) || Boolean(interviewInfo?.date);
  const hasReachedShortlisted =
    current === 'shortlisted' || current === 'for_final_review' || Boolean(shortlistedEntry);
  const hasReachedReceived =
    isReceivedOrReviewStatus(current) ||
    Boolean(receivedEntry) ||
    hasReachedShortlisted ||
    hasReachedInterview ||
    hasReachedDecision;

  const interviewSubtitle = interviewInfo?.date
    ? `${formatInterviewScheduleDate(interviewInfo.date)}${interviewInfo.time ? ` · ${interviewInfo.time}` : ''} · ${interviewInfo.mode}`
    : undefined;

  const interviewStatusPill =
    current === 'interview_confirmed' || interviewInfo?.confirmedBySeeker
      ? 'Confirmed'
      : current === 'reschedule_requested' || interviewInfo?.rescheduleRequested
      ? 'Reschedule Requested'
      : current === 'interview_completed'
      ? 'Completed'
      : isInterviewStageStatus(current)
      ? 'Awaiting Confirmation'
      : undefined;

  // TERMINAL NEGATIVE BRANCH: Stop cleanly at the rejection/withdrawal step without greyed-out future steps
  if (isNegativeTerminal) {
    const stages: VerticalStepperStage[] = [
      {
        id: 'submitted',
        label: 'Application Submitted',
        state: 'completed',
        timestamp: formatTrackerDateTime(submittedTime),
      },
    ];

    if (hasReachedReceived) {
      stages.push({
        id: 'received',
        label: 'Application Received',
        state: 'completed',
        timestamp: formatTrackerDateTime(receivedTime),
      });
    }

    if (hasReachedShortlisted) {
      stages.push({
        id: 'shortlisted',
        label: 'Shortlisted',
        state: 'completed',
        timestamp: formatTrackerDateTime(shortlistedTime),
      });
    }

    if (hasReachedInterview) {
      stages.push({
        id: 'interview',
        label: 'For Interview',
        state: 'completed',
        timestamp: formatTrackerDateTime(interviewTime),
        subtitle: interviewSubtitle,
      });
    }

    if (current === 'offer_declined' && offerEntry) {
      stages.push({
        id: 'decision',
        label: 'Offer Sent',
        state: 'completed',
        timestamp: formatTrackerDateTime(offerTime),
      });
    }

    const closingLabel =
      current === 'withdrawn'
        ? 'Application Withdrawn'
        : current === 'offer_declined'
        ? 'Offer Declined'
        : 'Not Selected';

    stages.push({
      id: 'terminal',
      label: closingLabel,
      state: 'terminal_red',
      timestamp: formatTrackerDateTime(terminalTime),
      subtitle:
        terminalEntry?.notes ||
        application.notes ||
        (current === 'withdrawn'
          ? 'Withdrawn by applicant.'
          : current === 'offer_declined'
          ? 'Job offer was declined.'
          : 'Application closed by employer.'),
      tone: 'red',
    });

    return stages;
  }

  // ACTIVE / POSITIVE PROGRESSION BRANCH (Up to 5 core stages)
  const stages: VerticalStepperStage[] = [];

  // 1. Application Submitted
  const isAtSubmitted = ['applied', 'submitted', 'ats_screened'].includes(current);
  stages.push({
    id: 'submitted',
    label: 'Application Submitted',
    state: isAtSubmitted ? 'active' : 'completed',
    timestamp: formatTrackerDateTime(submittedTime),
    subtitle: isAtSubmitted ? 'Delivered to employer — awaiting review.' : undefined,
  });

  // 2. Application Received
  const isAtReceived = isReceivedOrReviewStatus(current);
  stages.push({
    id: 'received',
    label: 'Application Received',
    state: isAtReceived ? 'active' : hasReachedReceived ? 'completed' : 'upcoming',
    timestamp: hasReachedReceived ? formatTrackerDateTime(receivedTime) : undefined,
    subtitle: isAtReceived
      ? receivedEntry?.notes || 'Employer has received and is reviewing your profile.'
      : undefined,
  });

  // 3. Shortlisted (optional step: show if reached OR if still before interview/decision)
  const isAtShortlisted = current === 'shortlisted' || current === 'for_final_review';
  const showShortlistedStage = hasReachedShortlisted || (!hasReachedInterview && !hasReachedDecision);
  if (showShortlistedStage) {
    stages.push({
      id: 'shortlisted',
      label: 'Shortlisted',
      state: isAtShortlisted ? 'active' : hasReachedShortlisted ? 'completed' : 'upcoming',
      timestamp: hasReachedShortlisted ? formatTrackerDateTime(shortlistedTime) : undefined,
      subtitle: isAtShortlisted
        ? shortlistedEntry?.notes || 'Selected for the employer shortlist.'
        : undefined,
    });
  }

  // 4. For Interview
  const isAtInterview = isInterviewStageStatus(current);
  const interviewCompleted = hasReachedDecision || current === 'interview_completed';
  stages.push({
    id: 'interview',
    label: 'For Interview',
    state: isAtInterview
      ? 'active'
      : interviewCompleted && hasReachedInterview
      ? 'completed'
      : hasReachedDecision
      ? 'completed'
      : 'upcoming',
    timestamp: hasReachedInterview ? formatTrackerDateTime(interviewTime) : undefined,
    subtitle: hasReachedInterview
      ? interviewSubtitle || interviewEntry?.notes || 'Interview scheduled with employer.'
      : undefined,
    note:
      current === 'reschedule_requested' && (interviewInfo?.rescheduleNote || interviewEntry?.notes)
        ? `Reschedule note: ${interviewInfo?.rescheduleNote || interviewEntry?.notes}`
        : undefined,
    metaPill: hasReachedInterview ? interviewStatusPill : undefined,
    tone: isAtInterview ? 'amber' : undefined,
  });

  // 5. Decision / Offer
  if (current === 'hired') {
    stages.push({
      id: 'decision',
      label: 'Hired',
      state: 'terminal_green',
      timestamp: formatTrackerDateTime(hiredTime),
      subtitle: hiredEntry?.notes || 'Offer finalized — officially hired for this role.',
      tone: 'green',
    });
  } else if (current === 'offer_accepted') {
    stages.push({
      id: 'decision',
      label: 'Offer Accepted',
      state: 'active',
      timestamp: formatTrackerDateTime(offerTime),
      subtitle: 'Offer accepted — awaiting employer final hire confirmation.',
      tone: 'green',
    });
  } else if (current === 'offer_sent') {
    stages.push({
      id: 'decision',
      label: 'Offer Sent',
      state: 'active',
      timestamp: formatTrackerDateTime(offerTime),
      subtitle: application.offerDetails?.notes || offerEntry?.notes || 'Job offer sent — review and respond below.',
      tone: 'amber',
    });
  } else {
    stages.push({
      id: 'decision',
      label: 'Decision / Offer',
      state: 'upcoming',
    });
  }

  return stages;
}
