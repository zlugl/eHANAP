import React, { useEffect, useId, useRef, useState } from 'react';
import {
  Calendar,
  Clock,
  Building2,
  Video,
  Copy,
  Check,
  ExternalLink,
  Phone,
  Mail,
  X,
  FileText,
} from 'lucide-react';
import { Application, EmployerProfile, Interview } from '../types';
import {
  formatInterviewScheduleDate,
  getApplicationRefId,
  resolveInterviewDetails,
} from '../utils/applicationStatusUtils';

export interface InterviewDetailsModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: Application;
  jobTitle: string;
  companyName: string;
  employer?: EmployerProfile | null;
  linkedInterview?: Interview | null;
  isEmployer?: boolean;
  onConfirmSchedule?: () => void;
  onRequestReschedule?: (reason: string) => void;
  onVisitEmployerProfile?: () => void;
}

export const InterviewDetailsModal: React.FC<InterviewDetailsModalProps> = ({
  isOpen,
  onClose,
  application,
  jobTitle,
  companyName,
  employer,
  linkedInterview,
  isEmployer = false,
  onConfirmSchedule,
  onRequestReschedule,
  onVisitEmployerProfile,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [copiedLink, setCopiedLink] = useState(false);
  const [showRescheduleForm, setShowRescheduleForm] = useState(false);
  const [rescheduleReason, setRescheduleReason] = useState('');

  const details = resolveInterviewDetails(application, linkedInterview);
  const refId = getApplicationRefId(application);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for browsers without native `closedby="any"` support (Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handlePointerDown);
    dialog.addEventListener('pointerup', handlePointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', handlePointerDown);
      dialog.removeEventListener('pointerup', handlePointerUp);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const mode = details?.mode || 'On-site';
  const isOnline = mode === 'Online';
  const dateLabel = formatInterviewScheduleDate(details?.date);
  const timeLabel = details?.time || 'To be confirmed';
  const locationOrLink =
    details?.locationOrLink ||
    (isOnline ? '' : employer?.address || 'Employer office address pending confirmation');
  const notes = details?.notes || '';

  const contactName =
    details?.contactName ||
    employer?.hrContactPerson ||
    employer?.representativeName ||
    companyName ||
    'Hiring Team';
  const contactRole =
    details?.contactRole ||
    (employer?.hrContactPerson ? 'HR Contact' : 'Employer Representative');
  const contactPhone =
    details?.contactPhone || employer?.hrContactNumber || employer?.contactNumber || '';
  const contactEmail = details?.contactEmail || employer?.email || '';

  const isConfirmed =
    Boolean(details?.confirmedBySeeker) || application.currentStatus === 'interview_confirmed';
  const isRescheduleRequested =
    Boolean(details?.rescheduleRequested) || application.currentStatus === 'reschedule_requested';

  const normalizedMeetingUrl =
    isOnline && locationOrLink
      ? /^https?:\/\//i.test(locationOrLink)
        ? locationOrLink
        : `https://${locationOrLink}`
      : '';

  const handleCopyLink = () => {
    if (!locationOrLink) return;
    navigator.clipboard?.writeText(locationOrLink).then(() => {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    }).catch(() => {});
  };

  const handleSubmitReschedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRequestReschedule) return;
    onRequestReschedule(rescheduleReason.trim() || 'Requested an alternative interview schedule.');
    setShowRescheduleForm(false);
    setRescheduleReason('');
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={() => {
        setShowRescheduleForm(false);
        onClose();
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-lg bg-[#F7F7F8] text-[#111111] rounded-[20px] border border-[#EAEAEA] p-0 shadow-none overflow-hidden font-['Inter',sans-serif]"
    >
      {/* Header */}
      <div className="bg-[#FFFFFF] px-6 py-4 border-b border-[#EAEAEA] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#6B7280] tabular-nums">{refId}</p>
          <h1 id={titleId} className="text-base font-semibold text-[#111111] tracking-tight truncate">
            Interview Details
          </h1>
          <p className="text-xs text-[#6B7280] truncate">
            {jobTitle} ·{' '}
            {!isEmployer && onVisitEmployerProfile ? (
              <button
                type="button"
                onClick={() => {
                  dialogRef.current?.close();
                  onVisitEmployerProfile();
                }}
                className="font-medium text-[#111111] hover:underline cursor-pointer"
              >
                {companyName}
              </button>
            ) : (
              <span>{companyName}</span>
            )}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close interview details"
          className="w-9 h-9 rounded-full border border-[#EAEAEA] bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#111111] flex items-center justify-center shrink-0 transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Stacked Minimalist Cards (Strictly NO map or GPS widget) */}
      <div className="p-4 sm:p-5 space-y-3 max-h-[75vh] overflow-y-auto">
        {/* Card 1: Interview Schedule Card */}
        <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Interview Schedule
            </span>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border ${
                isConfirmed
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : isRescheduleRequested
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-[#F7F7F8] text-[#111111] border-[#EAEAEA]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isConfirmed ? 'bg-emerald-500' : isRescheduleRequested ? 'bg-amber-500' : 'bg-[#111111]'
                }`}
              />
              <span>
                {isConfirmed
                  ? 'Confirmed'
                  : isRescheduleRequested
                  ? 'Reschedule Requested'
                  : mode}
              </span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 border-t border-[#EAEAEA]">
            <div className="pt-3">
              <p className="text-[11px] text-[#6B7280] mb-1">Interview Type</p>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#111111]">
                {isOnline ? (
                  <Video className="w-4 h-4 text-[#6B7280] shrink-0" />
                ) : (
                  <Building2 className="w-4 h-4 text-[#6B7280] shrink-0" />
                )}
                <span>{mode}</span>
              </div>
            </div>

            <div className="pt-3">
              <p className="text-[11px] text-[#6B7280] mb-1">Date</p>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#111111]">
                <Calendar className="w-4 h-4 text-[#6B7280] shrink-0" />
                <span>{dateLabel}</span>
              </div>
            </div>

            <div className="pt-3">
              <p className="text-[11px] text-[#6B7280] mb-1">Time</p>
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#111111] tabular-nums">
                <Clock className="w-4 h-4 text-[#6B7280] shrink-0" />
                <span>{timeLabel}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Card 2: Location / Meeting Details Card (Plain structured text or meeting link — NO map) */}
        <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              {isOnline ? 'Online Meeting Details' : 'On-site Venue & Address'}
            </span>
            <span className="text-[11px] text-[#6B7280]">
              {isOnline ? 'Virtual Session' : 'In-Person Office'}
            </span>
          </div>

          {isOnline ? (
            <div className="space-y-2.5">
              <div className="bg-[#F7F7F8] rounded-[12px] border border-[#EAEAEA] px-3.5 py-3 flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#111111] break-all">
                  {locationOrLink || 'Meeting link will be provided by the employer.'}
                </p>
                {locationOrLink && (
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#FFFFFF] border border-[#EAEAEA] hover:border-[#111111] text-[11px] font-medium text-[#111111] shrink-0 transition-colors cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>

              {normalizedMeetingUrl && (
                <a
                  href={normalizedMeetingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111111] hover:underline"
                >
                  <span>Open Meeting Link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ) : (
            <div className="bg-[#F7F7F8] rounded-[12px] border border-[#EAEAEA] p-3.5 space-y-1">
              <p className="text-xs font-semibold text-[#111111]">{companyName}</p>
              <p className="text-xs text-[#6B7280] leading-relaxed">{locationOrLink}</p>
            </div>
          )}
        </div>

        {/* Card 3: Important Notes Card */}
        <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-5 space-y-2.5">
          <div className="flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-[#6B7280]" />
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Important Notes
            </span>
          </div>
          <p className="text-xs text-[#111111] leading-relaxed">
            {notes || 'Please arrive or join 10 minutes before the scheduled time and keep a copy of your resume ready.'}
          </p>
          {isRescheduleRequested && details?.rescheduleNote && (
            <div className="mt-2 p-3 rounded-[12px] bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <span className="font-semibold">Reschedule Note:</span> {details.rescheduleNote}
            </div>
          )}
        </div>

        {/* Seeker Schedule Confirmation Controls */}
        {!isEmployer && (onConfirmSchedule || onRequestReschedule) && !isConfirmed && (
          <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-4 space-y-3">
            {!showRescheduleForm ? (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {onConfirmSchedule && (
                  <button
                    type="button"
                    onClick={() => {
                      onConfirmSchedule();
                    }}
                    className="flex-1 py-3 px-5 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Confirm Schedule
                  </button>
                )}
                {onRequestReschedule && !isRescheduleRequested && (
                  <button
                    type="button"
                    onClick={() => setShowRescheduleForm(true)}
                    className="flex-1 py-3 px-5 rounded-full bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#111111] border border-[#EAEAEA] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Request Reschedule
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmitReschedule} className="space-y-2.5">
                <label className="block text-xs font-semibold text-[#111111]">
                  Preferred Time / Reschedule Reason
                </label>
                <textarea
                  rows={2}
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder="Share your availability or brief reason for rescheduling..."
                  className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] px-3.5 py-2.5 text-xs text-[#111111] placeholder:text-[#6B7280] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none resize-none"
                />
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRescheduleForm(false)}
                    className="flex-1 py-2.5 px-4 rounded-full border border-[#EAEAEA] bg-[#FFFFFF] text-xs font-medium text-[#6B7280] hover:text-[#111111] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="flex-1 py-2.5 px-4 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold cursor-pointer"
                  >
                    Send Request
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Bottom Contact Pill */}
        <div className="bg-[#111111] text-white rounded-full px-5 py-3.5 flex items-center justify-between gap-3">
          <div className="min-w-0 pl-1">
            <p className="text-xs font-semibold text-white truncate">{contactName}</p>
            <p className="text-[11px] text-[#D1D5DB] truncate">{contactRole}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {contactPhone && (
              <a
                href={`tel:${contactPhone.replace(/[^+\d]/g, '')}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-colors"
                title={`Call ${contactPhone}`}
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call</span>
              </a>
            )}
            {contactEmail && (
              <a
                href={`mailto:${contactEmail}?subject=${encodeURIComponent(`Interview Inquiry: ${jobTitle} (${refId})`)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white text-[#111111] hover:bg-[#F7F7F8] text-xs font-semibold transition-colors"
                title={`Email ${contactEmail}`}
              >
                <Mail className="w-3.5 h-3.5" />
                <span>Email</span>
              </a>
            )}
            {!contactPhone && !contactEmail && (
              <span className="text-[11px] text-[#D1D5DB] pr-1">HR Contact</span>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
};
