import React, { useState } from 'react';
import { AlertTriangle, Trash2, X, Loader2, AlertCircle } from 'lucide-react';
import { EmployerProfile } from '../../types';
import { supabase } from '../../lib/supabase';
import { resolveApiUrl } from '../../utils/apiBase';

interface DeleteEmployerModalProps {
  isOpen: boolean;
  employer: EmployerProfile | null;
  vacanciesCount: number;
  applicationsCount: number;
  onClose: () => void;
  onDeleted: (employerId: string) => void;
}

const DELETION_REASONS = [
  'Unauthorized / Fraudulent Employer',
  'Non-Responding Employer',
  'Duplicate / Erroneous Account',
  'Other',
] as const;

export const DeleteEmployerModal: React.FC<DeleteEmployerModalProps> = ({
  isOpen,
  employer,
  vacanciesCount,
  applicationsCount,
  onClose,
  onDeleted,
}) => {
  const [reason, setReason] = useState<string>(DELETION_REASONS[0]);
  const [notes, setNotes] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen || !employer) return null;

  const companyName = (employer.companyName || '').trim();
  const docsCount = Array.isArray(employer.documents) ? employer.documents.length : 0;
  const isVerified = employer.status === 'verified';
  const notesRequired = reason === 'Other';
  const isConfirmed =
    confirmText.trim().toUpperCase() === 'DELETE' ||
    (companyName.length > 0 && confirmText.trim().toLowerCase() === companyName.toLowerCase());
  const canSubmit = !isDeleting && isConfirmed && (!notesRequired || notes.trim().length >= 3);

  const handleDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setErrorMsg('');
    setIsDeleting(true);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const token = sessionData?.session?.access_token || '';
      if (!token) {
        setErrorMsg('Your session has expired. Please sign in again.');
        return;
      }

      const res = await fetch(
        resolveApiUrl(`/api/admin/employers/${encodeURIComponent(employer.id)}/delete`),
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            email: employer.email || '',
            reason,
            notes: notes.trim(),
            confirmation: confirmText.trim(),
          }),
        }
      );

      const data = res.headers.get('content-type')?.includes('application/json')
        ? await res.json()
        : null;

      if (!res.ok || !data?.success) {
        setErrorMsg(data?.error || `Failed to delete employer (HTTP ${res.status}).`);
        return;
      }

      setNotes('');
      setConfirmText('');
      onDeleted(employer.id);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to reach server. Please try again.');
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-2xl border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-[var(--color-ink)] shadow-2xl overflow-hidden my-auto"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-rule)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[var(--color-ink)]">Delete Employer Account</h3>
              <p className="text-[11px] text-[var(--color-muted)]">Head Admin permanent removal</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[44px] min-h-[44px] rounded-xl hover:bg-[var(--color-paper-3)] flex items-center justify-center text-[var(--color-muted)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleDelete} className="p-5 space-y-4">
          <div className="p-3.5 rounded-xl bg-[var(--color-paper)] border border-[var(--color-rule)] space-y-1 text-xs">
            <p className="font-bold text-[var(--color-ink)]">{companyName || employer.id}</p>
            <p className="text-[var(--color-muted)]">{employer.email}</p>
            <p className="text-[11px] text-[var(--color-muted)] pt-1">
              Will permanently remove <strong className="text-[var(--color-ink)]">{vacanciesCount}</strong> vacancies,{' '}
              <strong className="text-[var(--color-ink)]">{applicationsCount}</strong> applications, and{' '}
              <strong className="text-[var(--color-ink)]">{docsCount}</strong> documents.
            </p>
          </div>

          {isVerified && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Warning:</strong> This employer is currently <strong>PESO-Verified</strong>. Deleting it will revoke their login and remove all active postings immediately.
              </span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/50 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="delete-emp-reason" className="block text-xs font-semibold text-[var(--color-ink)]">
              Deletion Reason
            </label>
            <select
              id="delete-emp-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-rose-500/30"
            >
              {DELETION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="delete-emp-notes" className="block text-xs font-semibold text-[var(--color-ink)]">
              Audit Notes {notesRequired ? <span className="text-rose-500">*</span> : <span className="text-[var(--color-muted)] font-normal">(Optional)</span>}
            </label>
            <textarea
              id="delete-emp-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Recorded in PESO Audit Logs for accountability..."
              className="w-full px-3 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-rose-500/30"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="delete-emp-confirm" className="block text-xs font-semibold text-[var(--color-ink)]">
              Type <span className="font-mono text-rose-600 dark:text-rose-400">DELETE</span> or{' '}
              <span className="font-mono">{companyName}</span> to confirm
            </label>
            <input
              id="delete-emp-confirm"
              type="text"
              value={confirmText}
              onChange={(e) => setConfirmText(e.target.value)}
              placeholder="DELETE"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] text-base sm:text-sm text-[var(--color-ink)] focus:outline-none focus:ring-2 focus:ring-rose-500/30"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isDeleting}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] hover:bg-[var(--color-paper-3)] text-xs font-semibold text-[var(--color-ink)] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-[#FFFFFF] text-xs font-semibold inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer transition-colors"
            >
              {isDeleting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
              <span>{isDeleting ? 'Deleting...' : 'Permanently Delete Employer'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
