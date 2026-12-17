import React, { useEffect, useId, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Application, ApplicationInterviewDetails, ApplicationStatus } from '../types';
import { X, Check, Calendar } from 'lucide-react';
import { getApplicationRefId, resolveInterviewDetails } from '../utils/applicationStatusUtils';
import { useViewportMode } from '../hooks/useViewportMode';

interface EmployerStatusUpdateModalProps {
  isOpen: boolean;
  onClose: () => void;
  application: Application;
  candidateName?: string;
  jobTitle?: string;
  onOpenScheduleInterview?: () => void;
}

interface StageOption {
  status: ApplicationStatus;
  label: string;
  description: string;
  accent?: 'neutral' | 'amber' | 'green' | 'red';
}

const STAGE_OPTIONS: StageOption[] = [
  {
    status: 'received',
    label: 'Mark as Received',
    description: 'Confirm receipt and begin reviewing candidate credentials.',
    accent: 'neutral',
  },
  {
    status: 'shortlisted',
    label: 'Shortlist',
    description: 'Move candidate to your shortlist for priority evaluation.',
    accent: 'neutral',
  },
  {
    status: 'for_interview',
    label: 'Schedule Interview',
    description: 'Set an on-site or online interview slot and notify the applicant.',
    accent: 'amber',
  },
  {
    status: 'offer_sent',
    label: 'Send Offer',
    description: 'Extend a formal job offer for the applicant to accept or decline.',
    accent: 'amber',
  },
  {
    status: 'hired',
    label: 'Mark as Hired',
    description: 'Finalize hiring and update placement status to Hired.',
    accent: 'green',
  },
  {
    status: 'not_selected',
    label: 'Not Selected',
    description: 'Close this application politely with an optional note.',
    accent: 'red',
  },
];

function getDefaultNextStage(currentStatus: ApplicationStatus): ApplicationStatus {
  if (['applied', 'submitted', 'ats_screened'].includes(currentStatus)) return 'received';
  if (['received', 'under_review', 'reviewed', 'qualified'].includes(currentStatus)) return 'shortlisted';
  if (currentStatus === 'shortlisted' || currentStatus === 'for_final_review') return 'for_interview';
  if (
    ['for_interview', 'interview_scheduled', 'interview_confirmed', 'reschedule_requested', 'interview_completed'].includes(
      currentStatus
    )
  ) {
    return 'offer_sent';
  }
  if (currentStatus === 'offer_sent' || currentStatus === 'offer_accepted') return 'hired';
  return 'received';
}

export const EmployerStatusUpdateModal: React.FC<EmployerStatusUpdateModalProps> = ({
  isOpen,
  onClose,
  application,
  candidateName,
  jobTitle,
}) => {
  const { updateApplicationStatus, showToast, currentEmployerProfile, interviews } = useApp();
  const { isMobile } = useViewportMode();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  const linkedInterview = interviews.find(
    (i) => i.applicationId === application.id && i.status !== 'cancelled'
  );
  const existingInterview = resolveInterviewDetails(application, linkedInterview);

  const [selectedStatus, setSelectedStatus] = useState<ApplicationStatus>(() =>
    getDefaultNextStage(application.currentStatus)
  );
  const [note, setNote] = useState('');

  // Schedule Interview fields (hidden by default; revealed only when "Schedule Interview" is selected)
  const [interviewMode, setInterviewMode] = useState<'On-site' | 'Online'>(
    existingInterview?.mode || 'On-site'
  );
  const [interviewDate, setInterviewDate] = useState(existingInterview?.date || '');
  const [interviewTime, setInterviewTime] = useState(existingInterview?.time || '');
  const [locationOrLink, setLocationOrLink] = useState(
    existingInterview?.locationOrLink || currentEmployerProfile?.address || ''
  );
  const [prepNotes, setPrepNotes] = useState(existingInterview?.notes || '');

  // Offer details fields (revealed only when "Send Offer" is selected)
  const [offerSalary, setOfferSalary] = useState(application.offerDetails?.salaryOffered || '');
  const [offerStartDate, setOfferStartDate] = useState(application.offerDetails?.startDate || '');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedStatus(getDefaultNextStage(application.currentStatus));
      setNote('');
      setErrorMsg('');
      setInterviewMode(existingInterview?.mode || 'On-site');
      setInterviewDate(existingInterview?.date || '');
      setInterviewTime(existingInterview?.time || '');
      setLocationOrLink(
        existingInterview?.locationOrLink ||
          (existingInterview?.mode === 'Online' ? '' : currentEmployerProfile?.address || '')
      );
      setPrepNotes(existingInterview?.notes || '');
      setOfferSalary(application.offerDetails?.salaryOffered || '');
      setOfferStartDate(application.offerDetails?.startDate || '');
    }
  }, [isOpen, application.id]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Fallback light-dismiss for Safari / browsers without `closedby="any"`
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;
    if ('closedBy' in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    const handleDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handleUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', handleDown);
    dialog.addEventListener('pointerup', handleUp);
    return () => {
      dialog.removeEventListener('pointerdown', handleDown);
      dialog.removeEventListener('pointerup', handleUp);
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const refId = getApplicationRefId(application);
  const todayIso = new Date().toISOString().split('T')[0];

  const handleModeSwitch = (nextMode: 'On-site' | 'Online') => {
    setInterviewMode(nextMode);
    if (nextMode === 'On-site' && (!locationOrLink || /^https?:\/\//i.test(locationOrLink))) {
      setLocationOrLink(currentEmployerProfile?.address || '');
    } else if (nextMode === 'Online' && locationOrLink === currentEmployerProfile?.address) {
      setLocationOrLink('');
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (selectedStatus === 'for_interview') {
      if (!interviewDate) {
        setErrorMsg('Please select an interview date.');
        return;
      }
      if (!interviewTime) {
        setErrorMsg('Please select an interview time.');
        return;
      }
      if (!locationOrLink.trim()) {
        setErrorMsg(
          interviewMode === 'Online'
            ? 'Please enter the online meeting link.'
            : 'Please enter the on-site office address or venue.'
        );
        return;
      }

      const interviewPayload: ApplicationInterviewDetails = {
        mode: interviewMode,
        date: interviewDate,
        time: interviewTime,
        locationOrLink: locationOrLink.trim(),
        notes: prepNotes.trim() || undefined,
        contactName:
          currentEmployerProfile?.hrContactPerson ||
          currentEmployerProfile?.representativeName ||
          currentEmployerProfile?.companyName,
        contactRole: currentEmployerProfile?.hrContactPerson ? 'HR Contact' : 'Hiring Representative',
        contactPhone:
          currentEmployerProfile?.hrContactNumber || currentEmployerProfile?.contactNumber,
        contactEmail: currentEmployerProfile?.email,
        confirmedBySeeker: false,
        rescheduleRequested: false,
      };

      const summaryNote =
        prepNotes.trim() ||
        `${interviewMode} interview scheduled for ${interviewDate} at ${interviewTime}.`;

      updateApplicationStatus(application.id, 'for_interview', summaryNote, {
        interviewDetails: interviewPayload,
      });

      showToast({
        title: 'Interview Scheduled',
        message: `${candidateName || application.applicantName || 'Applicant'} moved to For Interview and synced to calendar.`,
        type: 'success',
      });
      onClose();
      return;
    }

    if (selectedStatus === 'offer_sent') {
      updateApplicationStatus(
        application.id,
        'offer_sent',
        note.trim() || 'Job offer sent to applicant.',
        {
          offerDetails: {
            sentAt: new Date().toISOString(),
            status: 'pending',
            salaryOffered: offerSalary.trim() || undefined,
            startDate: offerStartDate || undefined,
            notes: note.trim() || undefined,
          },
        }
      );

      showToast({
        title: 'Job Offer Sent',
        message: `Offer sent to ${candidateName || application.applicantName || 'Applicant'}.`,
        type: 'success',
      });
      onClose();
      return;
    }

    updateApplicationStatus(application.id, selectedStatus, note.trim() || undefined);

    const chosenLabel =
      STAGE_OPTIONS.find((o) => o.status === selectedStatus)?.label || 'Updated';

    showToast({
      title: 'Status Updated',
      message: `${candidateName || application.applicantName || 'Applicant'}: ${chosenLabel}.`,
      type: selectedStatus === 'hired' ? 'success' : 'status',
    });
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby={titleId}
      onClose={onClose}
      className={
        isMobile
          ? "mt-auto mb-0 mx-0 w-full max-w-none bg-[#FFFFFF] text-[#111111] rounded-t-[24px] rounded-b-none border-t border-[#EAEAEA] p-0 shadow-2xl overflow-hidden font-['Inter',sans-serif] safe-bottom mobile-sheet-enter"
          : "m-auto w-[calc(100%-2rem)] max-w-lg bg-[#FFFFFF] text-[#111111] rounded-[20px] border border-[#EAEAEA] p-0 shadow-none overflow-hidden font-['Inter',sans-serif]"
      }
    >
      {/* Header */}
      <div className="px-5 sm:px-6 py-4 border-b border-[#EAEAEA] flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-[#6B7280] tabular-nums">{refId}</p>
          <h1 id={titleId} className="text-base font-semibold text-[#111111] tracking-tight">
            Update Application Status
          </h1>
          <p className="text-xs text-[#6B7280] truncate">
            {candidateName || application.applicantName || 'Applicant'} · {jobTitle || 'Role'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close modal"
          className="w-11 h-11 rounded-full border border-[#EAEAEA] bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#111111] flex items-center justify-center shrink-0 transition-colors cursor-pointer touch-manipulation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Form Body */}
      <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5 max-h-[76vh] overflow-y-auto">
        {errorMsg && (
          <div className="px-4 py-3 rounded-[12px] bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Stage Selection List */}
        <div className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
            Select Next Stage
          </p>
          <div className="space-y-2">
            {STAGE_OPTIONS.map((option) => {
              const isSelected = selectedStatus === option.status;
              return (
                <button
                  key={option.status}
                  type="button"
                  onClick={() => {
                    setSelectedStatus(option.status);
                    setErrorMsg('');
                  }}
                  className={`w-full text-left px-4 py-3 rounded-[12px] border transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                    isSelected
                      ? 'border-[#111111] bg-[#F7F7F8]'
                      : 'border-[#EAEAEA] bg-[#FFFFFF] hover:bg-[#F7F7F8]/60'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          option.accent === 'green'
                            ? 'bg-emerald-500'
                            : option.accent === 'amber'
                            ? 'bg-amber-500'
                            : option.accent === 'red'
                            ? 'bg-rose-500'
                            : 'bg-[#111111]'
                        }`}
                      />
                      <span className="text-xs font-semibold text-[#111111]">{option.label}</span>
                    </div>
                    <p className="text-[11px] text-[#6B7280] mt-0.5 pl-4">{option.description}</p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      isSelected
                        ? 'bg-[#111111] border-[#111111] text-white'
                        : 'border-[#D1D5DB] bg-[#FFFFFF]'
                    }`}
                  >
                    {isSelected && <Check className="w-3 h-3 stroke-[2.5]" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Progressive Disclosure: Interview Details ONLY when "Schedule Interview" is selected */}
        {selectedStatus === 'for_interview' && (
          <div className="p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] space-y-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#111111]">
              <Calendar className="w-4 h-4 text-[#6B7280]" />
              <span>Interview Schedule Details</span>
            </div>

            {/* Interview Mode Toggle */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-medium text-[#6B7280]">Interview Mode</label>
              <div className="grid grid-cols-2 gap-2">
                {(['On-site', 'Online'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleModeSwitch(m)}
                    className={`py-2 px-3 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      interviewMode === m
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-[#FFFFFF] text-[#111111] border-[#EAEAEA] hover:border-[#111111]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Date & Time */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#6B7280]">Date</label>
                <input
                  type="date"
                  min={todayIso}
                  value={interviewDate}
                  onChange={(e) => setInterviewDate(e.target.value)}
                  required
                  className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#6B7280]">Time</label>
                <input
                  type="time"
                  value={interviewTime}
                  onChange={(e) => setInterviewTime(e.target.value)}
                  required
                  className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>

            {/* Venue Address or Meeting Link */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#6B7280]">
                {interviewMode === 'Online' ? 'Meeting Link' : 'Venue Address'}
              </label>
              <input
                type="text"
                value={locationOrLink}
                onChange={(e) => setLocationOrLink(e.target.value)}
                placeholder={
                  interviewMode === 'Online'
                    ? 'https://meet.google.com/...'
                    : 'Office address, floor, or room details'
                }
                required
                className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] placeholder:text-[#6B7280] focus:border-[#111111] focus:outline-none"
              />
            </div>

            {/* Preparation Notes */}
            <div className="space-y-1">
              <label className="block text-[11px] font-medium text-[#6B7280]">
                Preparation Notes (Optional)
              </label>
              <textarea
                rows={2}
                value={prepNotes}
                onChange={(e) => setPrepNotes(e.target.value)}
                placeholder="Documents to bring, dress code, or call instructions..."
                className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] placeholder:text-[#6B7280] focus:border-[#111111] focus:outline-none resize-none"
              />
            </div>
          </div>
        )}

        {/* Progressive Disclosure: Offer fields ONLY when "Send Offer" is selected */}
        {selectedStatus === 'offer_sent' && (
          <div className="p-4 rounded-[12px] bg-[#F7F7F8] border border-[#EAEAEA] space-y-3">
            <p className="text-xs font-semibold text-[#111111]">Offer Summary (Optional)</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#6B7280]">Offered Compensation</label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={offerSalary}
                    onChange={(e) => setOfferSalary(e.target.value)}
                    placeholder="e.g. ₱18,000 / Monthly"
                    className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] pl-3 pr-9 py-2 text-xs text-[#111111] placeholder:text-[#6B7280] focus:border-[#111111] focus:outline-none"
                  />
                  <button
                    type="button"
                    title="Insert Philippine Peso sign (₱)"
                    aria-label="Insert Philippine Peso sign (₱)"
                    onClick={() => {
                      const trimmed = offerSalary.trimStart();
                      setOfferSalary(trimmed.startsWith('₱') ? offerSalary : `₱${trimmed}`);
                    }}
                    className="absolute right-1.5 px-1.5 py-0.5 rounded-md text-xs font-semibold text-[#6B7280] hover:text-[#111111] hover:bg-[#F3F4F6] transition-colors"
                  >
                    ₱
                  </button>
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-[#6B7280]">Target Start Date</label>
                <input
                  type="date"
                  min={todayIso}
                  value={offerStartDate}
                  onChange={(e) => setOfferStartDate(e.target.value)}
                  className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#FFFFFF] px-3 py-2 text-xs text-[#111111] focus:border-[#111111] focus:outline-none"
                />
              </div>
            </div>
          </div>
        )}

        {/* Optional Note (for non-interview stages) */}
        {selectedStatus !== 'for_interview' && (
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
              Note for Applicant (Optional)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                selectedStatus === 'not_selected'
                  ? 'Optional closing message for the applicant...'
                  : 'Add a short note visible on the application timeline...'
              }
              className="w-full rounded-[12px] border border-[#EAEAEA] bg-[#F7F7F8] px-3.5 py-2.5 text-xs text-[#111111] placeholder:text-[#6B7280] focus:bg-[#FFFFFF] focus:border-[#111111] focus:outline-none resize-none"
            />
          </div>
        )}

        {/* Footer Actions */}
        <div className="pt-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className="px-5 py-3 rounded-full border border-[#EAEAEA] bg-[#FFFFFF] hover:bg-[#F7F7F8] text-xs font-semibold text-[#111111] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 py-3 px-6 rounded-full bg-[#111111] hover:bg-[#262626] text-white text-xs font-semibold transition-colors cursor-pointer"
          >
            Save Status Update
          </button>
        </div>
      </form>
    </dialog>
  );
};
