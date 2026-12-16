import React, { useState } from 'react';
import {
  Application,
  ApplicationStatus,
  EmployerProfile,
  Interview,
} from '../types';
import {
  buildVerticalStepperStages,
  formatTrackerDate,
  formatTrackerDateTime,
  getApplicationRefId,
  getStatusDisplayMeta,
  getToneBadgeClasses,
  isInterviewStageStatus,
  resolveInterviewDetails,
} from '../utils/applicationStatusUtils';
import { ChevronDown, ChevronUp, FileText, ArrowUpRight } from 'lucide-react';
import { useViewportMode } from '../hooks/useViewportMode';

export interface ApplicationStatusTrackerProps {
  application: Application;
  jobTitle?: string;
  companyName?: string;
  companyLogo?: string;
  applicantName?: string;
  applicantAvatar?: string;
  workSetupLocation?: string;
  employer?: EmployerProfile | null;
  linkedInterview?: Interview | null;
  resumeFileName?: string;
  onViewResume?: () => void;
  isEmployer?: boolean;
  onOpenUpdateStatus?: () => void;
  onOpenInterviewDetails?: () => void;
  onConfirmInterview?: () => void;
  onRequestReschedule?: (reason: string) => void;
  onAcceptOffer?: () => void;
  onDeclineOffer?: () => void;
  onVisitEmployerProfile?: () => void;
  onVisitApplicantProfile?: () => void;
  onViewVacancy?: () => void;
  // Backward-compatible optional props
  employerId?: string;
  appliedDate?: string;
  matchScore?: number;
  candidateName?: string;
  onUpdateStatus?: (newStatus: ApplicationStatus) => void;
  onScheduleInterview?: () => void;
  onViewDetails?: () => void;
  className?: string;
}

export const ApplicationStatusTracker: React.FC<ApplicationStatusTrackerProps> = ({
  application,
  jobTitle,
  companyName,
  companyLogo,
  applicantName,
  applicantAvatar,
  workSetupLocation,
  linkedInterview,
  resumeFileName,
  onViewResume,
  isEmployer = false,
  onOpenUpdateStatus,
  onOpenInterviewDetails,
  onConfirmInterview,
  onRequestReschedule,
  onAcceptOffer,
  onDeclineOffer,
  onVisitEmployerProfile,
  onVisitApplicantProfile,
  onViewVacancy,
  appliedDate,
  candidateName,
  onScheduleInterview,
  className = '',
}) => {
  const { isMobile } = useViewportMode();
  const [mobileExpanded, setMobileExpanded] = useState(false);
  const [showOfferCard, setShowOfferCard] = useState(false);
  const [showRescheduleInput, setShowRescheduleInput] = useState(false);
  const [rescheduleNote, setRescheduleNote] = useState('');
  const [showFullHistory, setShowFullHistory] = useState(false);

  const showDetails = !isMobile || mobileExpanded;

  const refId = getApplicationRefId(application);
  const statusMeta = getStatusDisplayMeta(application.currentStatus);
  const toneClasses = getToneBadgeClasses(statusMeta.tone);
  const stages = buildVerticalStepperStages(application, linkedInterview);
  const interviewInfo = resolveInterviewDetails(application, linkedInterview);

  const displayApplicant = applicantName || candidateName || application.applicantName || 'Applicant';
  const displayJobTitle = jobTitle || application.jobTitle || 'Job Vacancy';
  const displayCompany = companyName || 'Employer';
  const displayAppliedDate = formatTrackerDate(appliedDate || application.appliedDate);
  const displayLocation = workSetupLocation || 'On-site · Roxas, Oriental Mindoro';

  const isInInterviewStage =
    isInterviewStageStatus(application.currentStatus) || Boolean(interviewInfo?.date);
  const needsSeekerConfirmation =
    !isEmployer &&
    isInInterviewStage &&
    !interviewInfo?.confirmedBySeeker &&
    application.currentStatus !== 'interview_confirmed' &&
    application.currentStatus !== 'reschedule_requested' &&
    application.currentStatus !== 'interview_completed' &&
    application.currentStatus !== 'hired';
  const isOfferSent = application.currentStatus === 'offer_sent';

  const avatarSrc = isEmployer ? applicantAvatar : companyLogo;

  const handleRescheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRequestReschedule) return;
    onRequestReschedule(rescheduleNote.trim() || 'Requested an alternative interview time.');
    setRescheduleNote('');
    setShowRescheduleInput(false);
  };

  return (
    <article
      className={`bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] text-[#111111] font-['Inter',sans-serif] overflow-hidden ${className}`}
    >
      {/* Card Header */}
      <div className="p-5 sm:p-6 pb-4 flex items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 min-w-0">
          {/* Clean Neutral Placeholder Container (Blank when no image uploaded) */}
          {((isEmployer && onVisitApplicantProfile) || (!isEmployer && onVisitEmployerProfile)) ? (
            <button
              type="button"
              onClick={isEmployer ? onVisitApplicantProfile : onVisitEmployerProfile}
              title={isEmployer ? `View ${displayApplicant}'s profile` : `View ${displayCompany}'s profile`}
              className="w-11 h-11 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] hover:border-[#111111] overflow-hidden shrink-0 transition-colors cursor-pointer"
            >
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={isEmployer ? displayApplicant : displayCompany}
                  className="w-full h-full object-cover"
                loading="lazy" decoding="async"/>
              ) : null}
            </button>
          ) : (
            <div className="w-11 h-11 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] overflow-hidden shrink-0">
              {avatarSrc ? (
                <img
                  src={avatarSrc}
                  alt={isEmployer ? displayApplicant : displayCompany}
                  className="w-full h-full object-cover"
                loading="lazy" decoding="async"/>
              ) : null}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] font-medium text-[#6B7280] tabular-nums">{refId}</span>
            </div>
            <h2 className="text-[15px] sm:text-base font-semibold text-[#111111] leading-snug tracking-tight truncate">
              {isEmployer ? (
                onVisitApplicantProfile ? (
                  <button
                    type="button"
                    onClick={onVisitApplicantProfile}
                    className="hover:underline cursor-pointer text-left truncate max-w-full"
                  >
                    {displayApplicant}
                  </button>
                ) : (
                  displayApplicant
                )
              ) : (
                displayJobTitle
              )}
            </h2>
            <p className="text-xs text-[#6B7280] mt-0.5 truncate">
              {isEmployer ? (
                <span>{displayJobTitle}</span>
              ) : onVisitEmployerProfile ? (
                <button
                  type="button"
                  onClick={onVisitEmployerProfile}
                  className="hover:text-[#111111] hover:underline transition-colors cursor-pointer text-left"
                >
                  {displayCompany}
                </button>
              ) : (
                <span>{displayCompany}</span>
              )}
            </p>
          </div>
        </div>

        {/* Status Pill & Mobile Expand Toggle */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-medium border shrink-0 whitespace-nowrap ${toneClasses.pill}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${toneClasses.dot}`} />
            <span>{isEmployer ? statusMeta.employerListLabel : statusMeta.label}</span>
          </span>

          {isMobile && (
            <button
              type="button"
              onClick={() => setMobileExpanded((prev) => !prev)}
              aria-expanded={mobileExpanded}
              aria-label={mobileExpanded ? 'Collapse application timeline' : 'Expand application timeline'}
              className="w-11 h-11 rounded-xl border border-[#EAEAEA] bg-[#F7F7F8] text-[#111111] flex items-center justify-center cursor-pointer touch-manipulation shrink-0"
            >
              {mobileExpanded ? (
                <ChevronUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Compact Mobile Tap Bar when collapsed */}
      {isMobile && !mobileExpanded && (
        <button
          type="button"
          onClick={() => setMobileExpanded(true)}
          className="w-full min-h-[44px] px-5 py-2.5 border-t border-[#EAEAEA] bg-[#F7F7F8]/70 flex items-center justify-between text-xs font-medium text-[#525866] hover:text-[#111111] cursor-pointer touch-manipulation"
        >
          <span>Applied {displayAppliedDate} · Tap to view status stepper</span>
          <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>
      )}

      {showDetails && (
        <>
      {/* Metadata Grid separated by thin divider */}
      <div className="mx-5 sm:mx-6 py-4 border-y border-[#EAEAEA] grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3">
        <div className="min-w-0">
          <p className="text-[11px] text-[#6B7280]">Applicant</p>
          <p className="text-xs font-semibold text-[#111111] mt-0.5 truncate">{displayApplicant}</p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] text-[#6B7280]">Applied On</p>
          <p className="text-xs font-semibold text-[#111111] mt-0.5 tabular-nums truncate">
            {displayAppliedDate}
          </p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] text-[#6B7280]">Work Setup / Location</p>
          <p className="text-xs font-semibold text-[#111111] mt-0.5 truncate">{displayLocation}</p>
        </div>

        <div className="min-w-0">
          <p className="text-[11px] text-[#6B7280]">Current Status</p>
          <p className="text-xs font-semibold text-[#111111] mt-0.5 truncate">{statusMeta.label}</p>
        </div>
      </div>

      {/* Optional Clickable Resume / Attachment Row (primarily for Employer detail view) */}
      {resumeFileName && (
        <div className="mx-5 sm:mx-6 pt-3.5">
          <div className="px-3.5 py-2.5 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileText className="w-4 h-4 text-[#6B7280] shrink-0" />
              <div className="min-w-0">
                <p className="text-[11px] text-[#6B7280]">Attached Resume</p>
                <p className="text-xs font-semibold text-[#111111] truncate">{resumeFileName}</p>
              </div>
            </div>
            {onViewResume && (
              <button
                type="button"
                onClick={onViewResume}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-[11px] font-semibold text-[#111111] shrink-0 transition-colors cursor-pointer"
              >
                <span>Open</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Minimalist Vertical Status Stepper */}
      <div className="px-5 sm:px-6 py-5">
        <ol className="relative space-y-0">
          {stages.map((stage, idx) => {
            const isLast = idx === stages.length - 1;
            const nextStage = stages[idx + 1];
            const isConnectorDark =
              stage.state === 'completed' &&
              nextStage &&
              nextStage.state !== 'upcoming';

            return (
              <li key={`${stage.id}-${idx}`} className="relative pl-7 pb-5 last:pb-0">
                {/* Vertical Hairline Connector */}
                {!isLast && (
                  <span
                    aria-hidden="true"
                    className={`absolute left-[7px] top-[18px] bottom-0 w-px ${
                      isConnectorDark ? 'bg-[#111111]' : 'bg-[#EAEAEA]'
                    }`}
                  />
                )}

                {/* Stepper Dot */}
                <span
                  aria-hidden="true"
                  className="absolute left-0 top-[3px] w-[15px] h-[15px] flex items-center justify-center"
                >
                  {stage.state === 'completed' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#111111]" />
                  )}

                  {stage.state === 'active' && (
                    <span
                      className={`w-3.5 h-3.5 rounded-full border-2 bg-[#FFFFFF] flex items-center justify-center ${
                        stage.tone === 'amber'
                          ? 'border-amber-500'
                          : stage.tone === 'green'
                          ? 'border-emerald-600'
                          : 'border-[#111111]'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          stage.tone === 'amber'
                            ? 'bg-amber-500'
                            : stage.tone === 'green'
                            ? 'bg-emerald-600'
                            : 'bg-[#111111]'
                        }`}
                      />
                    </span>
                  )}

                  {stage.state === 'terminal_green' && (
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-emerald-600 bg-emerald-50 flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                    </span>
                  )}

                  {stage.state === 'terminal_red' && (
                    <span className="w-3.5 h-3.5 rounded-full border-2 border-rose-500 bg-rose-50 flex items-center justify-center">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                    </span>
                  )}

                  {stage.state === 'upcoming' && (
                    <span className="w-2.5 h-2.5 rounded-full bg-[#D1D5DB]" />
                  )}
                </span>

                {/* Stage Content */}
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[13px] leading-snug ${
                        stage.state === 'upcoming'
                          ? 'font-normal text-[#525866]'
                          : stage.state === 'terminal_red'
                          ? 'font-semibold text-rose-700'
                          : stage.state === 'terminal_green'
                          ? 'font-semibold text-emerald-800'
                          : 'font-semibold text-[#111111]'
                      }`}
                    >
                      {stage.label}
                    </span>

                    {stage.metaPill && (
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          stage.metaPill === 'Confirmed'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : stage.metaPill === 'Reschedule Requested' ||
                              stage.metaPill === 'Awaiting Confirmation'
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-[#F7F7F8] text-[#6B7280] border-[#EAEAEA]'
                        }`}
                      >
                        {stage.metaPill}
                      </span>
                    )}
                  </div>

                  {stage.timestamp && stage.state !== 'upcoming' && (
                    <p className="text-[11px] text-[#6B7280] mt-0.5 tabular-nums">
                      {stage.timestamp}
                    </p>
                  )}

                  {stage.subtitle && stage.state !== 'upcoming' && (
                    <p className="text-xs text-[#6B7280] mt-1 leading-relaxed">{stage.subtitle}</p>
                  )}

                  {stage.note && stage.state !== 'upcoming' && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[12px] px-3 py-2 mt-2">
                      {stage.note}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Expandable Offer Details Box (Seeker side when "View Offer" is clicked) */}
      {!isEmployer && isOfferSent && showOfferCard && (
        <div className="mx-5 sm:mx-6 mb-4 p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Job Offer Details
            </span>
            {application.offerDetails?.sentAt && (
              <span className="text-[11px] text-[#6B7280] tabular-nums">
                {formatTrackerDate(application.offerDetails.sentAt)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {application.offerDetails?.salaryOffered && (
              <div>
                <p className="text-[11px] text-[#6B7280]">Compensation</p>
                <p className="font-semibold text-[#111111] mt-0.5">
                  {application.offerDetails.salaryOffered}
                </p>
              </div>
            )}
            {application.offerDetails?.startDate && (
              <div>
                <p className="text-[11px] text-[#6B7280]">Target Start Date</p>
                <p className="font-semibold text-[#111111] mt-0.5">
                  {formatTrackerDate(application.offerDetails.startDate)}
                </p>
              </div>
            )}
          </div>

          {application.offerDetails?.notes && (
            <p className="text-xs text-[#111111] leading-relaxed bg-[#FFFFFF] border border-[#EAEAEA] rounded-[12px] p-3">
              {application.offerDetails.notes}
            </p>
          )}

          <div className="flex items-center gap-2 pt-1">
            {onAcceptOffer && (
              <button
                type="button"
                onClick={onAcceptOffer}
                className="flex-1 py-2.5 px-4 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Accept Offer
              </button>
            )}
            {onDeclineOffer && (
              <button
                type="button"
                onClick={onDeclineOffer}
                className="flex-1 py-2.5 px-4 rounded-full bg-[#FFFFFF] hover:bg-rose-50 text-rose-700 border border-rose-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                Decline Offer
              </button>
            )}
          </div>
        </div>
      )}

      {/* Inline Reschedule Input (Seeker side if requesting reschedule directly from card) */}
      {!isEmployer && showRescheduleInput && (
        <form
          onSubmit={handleRescheduleSubmit}
          className="mx-5 sm:mx-6 mb-4 p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] space-y-2.5"
        >
          <label className="block text-xs font-semibold text-[#111111]">
            Request Schedule Change
          </label>
          <textarea
            rows={2}
            value={rescheduleNote}
            onChange={(e) => setRescheduleNote(e.target.value)}
            placeholder="Share your preferred date/time or short reason..."
            className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] placeholder:text-[#6B7280] focus:border-[#111111] focus:outline-none resize-none"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowRescheduleInput(false)}
              className="px-4 py-2 rounded-full border border-[#EAEAEA] bg-[#FFFFFF] text-xs font-medium text-[#6B7280] hover:text-[#111111] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex-1 py-2 px-4 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold cursor-pointer"
            >
              Submit Request
            </button>
          </div>
        </form>
      )}

      {/* Primary Bottom Pill CTA Section */}
      <div className="px-5 sm:px-6 pb-5 space-y-2.5">
        {isEmployer ? (
          <div className="space-y-2">
            {(onOpenUpdateStatus || onScheduleInterview) && (
              <button
                type="button"
                onClick={onOpenUpdateStatus || onScheduleInterview}
                className="w-full py-3 px-5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Update Status
              </button>
            )}
            {isInInterviewStage && onOpenInterviewDetails && (
              <button
                type="button"
                onClick={onOpenInterviewDetails}
                className="w-full py-2.5 px-5 rounded-full bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#111111] border border-[#EAEAEA] text-xs font-medium transition-colors cursor-pointer"
              >
                View Interview Details
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {/* Stage-adaptive matte black pill CTA for Job Seeker */}
            {isOfferSent ? (
              <button
                type="button"
                onClick={() => setShowOfferCard((prev) => !prev)}
                className="w-full py-3 px-5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                {showOfferCard ? 'Hide Offer Details' : 'View Offer'}
              </button>
            ) : isInInterviewStage && (onOpenInterviewDetails || onScheduleInterview) ? (
              <>
                <button
                  type="button"
                  onClick={onOpenInterviewDetails || onScheduleInterview}
                  className="w-full py-3 px-5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  View Interview Details
                </button>
                {needsSeekerConfirmation && (onConfirmInterview || onRequestReschedule) && (
                  <div className="flex items-center gap-2">
                    {onConfirmInterview && (
                      <button
                        type="button"
                        onClick={onConfirmInterview}
                        className="flex-1 py-2.5 px-4 rounded-full bg-[#F7F7F8] hover:bg-[#EAEAEA] text-[#111111] border border-[#EAEAEA] text-xs font-semibold transition-colors cursor-pointer"
                      >
                        Confirm Schedule
                      </button>
                    )}
                    {onRequestReschedule && (
                      <button
                        type="button"
                        onClick={() => setShowRescheduleInput((prev) => !prev)}
                        className="flex-1 py-2.5 px-4 rounded-full bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#6B7280] hover:text-[#111111] border border-[#EAEAEA] text-xs font-medium transition-colors cursor-pointer"
                      >
                        Request Reschedule
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : null}
          </div>
        )}

        {/* Minimal Footer Strip: Activity Log Toggle + Optional Vacancy Link */}
        <div className="pt-2 border-t border-[#EAEAEA] flex items-center justify-between gap-2 text-[11px] text-[#6B7280]">
          <button
            type="button"
            onClick={() => setShowFullHistory((prev) => !prev)}
            className="inline-flex items-center gap-1 hover:text-[#111111] font-medium transition-colors cursor-pointer"
          >
            <span>Timeline Log ({(application.statusHistory || []).length})</span>
            {showFullHistory ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {!isEmployer && onViewVacancy && (
            <button
              type="button"
              onClick={onViewVacancy}
              className="inline-flex items-center gap-1 hover:text-[#111111] font-medium transition-colors cursor-pointer"
            >
              <span>View Posting</span>
              <ArrowUpRight className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Chronological Audit Log */}
        {showFullHistory && (application.statusHistory || []).length > 0 && (
          <div className="pt-2 space-y-2">
            <div className="rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] p-3.5 space-y-2.5 max-h-48 overflow-y-auto">
              {[...(application.statusHistory || [])].reverse().map((item, idx) => {
                const meta = getStatusDisplayMeta(item.status);
                return (
                  <div
                    key={`${item.status}-${idx}`}
                    className="pb-2 border-b border-[#EAEAEA] last:border-0 last:pb-0 text-[11px]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#111111]">{meta.label}</span>
                      <span className="text-[#6B7280] tabular-nums shrink-0">
                        {formatTrackerDateTime(item.updatedAt || item.timestamp)}
                      </span>
                    </div>
                    {item.notes && <p className="text-[#6B7280] mt-0.5">{item.notes}</p>}
                    {(item.updatedBy || item.changedBy) && (
                      <p className="text-[10px] text-[#525866] mt-0.5">
                        By {item.updatedBy || item.changedBy}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </article>
  );
};
