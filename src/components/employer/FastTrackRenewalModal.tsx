import React, { useState } from 'react';
import {
  X,
  Lock,
  Eye,
  Upload,
  CheckCircle2,
  FileText,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
} from 'lucide-react';
import { EmployerProfile, EmployerVerificationDocument } from '../../types';
import { useViewportMode } from '../../hooks/useViewportMode';
import { useEmployerVerification } from '../../hooks/useEmployerVerification';
import { SecureDocumentViewer } from '../SecureDocumentViewer';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

interface FastTrackRenewalModalProps {
  isOpen: boolean;
  employer: EmployerProfile;
  onClose: () => void;
  onSubmitRenewal: (payload: {
    mayorsPermitDoc: EmployerVerificationDocument;
    sanitaryPermitDoc: EmployerVerificationDocument;
    optionalPermanentDocs?: EmployerVerificationDocument[];
    notes?: string;
  }) => void;
}

const ACCEPTED_TYPES = '.png,.jpg,.jpeg,.pdf,.doc,.docx';

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

async function uploadPermitFile(
  file: File,
  employerId: string,
  requirementId: string,
  requirementTitle: string,
  docCategory: 'permanent' | 'annual'
): Promise<EmployerVerificationDocument> {
  const nowIso = new Date().toISOString();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  let fileUrl = '';

  // Try Supabase Storage first; fall back cleanly to Data URL if bucket unavailable
  if (isSupabaseConfigured() && supabase) {
    try {
      const storagePath = `employer-docs/${employerId}/renewal-${Date.now()}-${safeName}`;
      const { error } = await supabase.storage
        .from('documents')
        .upload(storagePath, file, { upsert: true, contentType: file.type });
      if (!error) {
        const { data } = supabase.storage.from('documents').getPublicUrl(storagePath);
        if (data?.publicUrl) fileUrl = data.publicUrl;
      }
    } catch {
      // Fallback below
    }
  }

  if (!fileUrl) {
    fileUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read selected file.'));
      reader.readAsDataURL(file);
    });
  }

  return {
    id: `doc-${crypto.randomUUID()}`,
    requirementId,
    requirementTitle,
    docCategory,
    reviewStatus: 'pending_review',
    fileName: file.name,
    fileSize: formatBytes(file.size),
    mimeType: file.type || 'application/octet-stream',
    fileUrl,
    uploadedAt: nowIso,
  };
}

export const FastTrackRenewalModal: React.FC<FastTrackRenewalModalProps> = ({
  isOpen,
  employer,
  onClose,
  onSubmitRenewal,
}) => {
  const { isMobile } = useViewportMode();
  const verification = useEmployerVerification(employer);

  const [mayorsDoc, setMayorsDoc] = useState<EmployerVerificationDocument | null>(null);
  const [sanitaryDoc, setSanitaryDoc] = useState<EmployerVerificationDocument | null>(null);
  const [optionalPermDocs, setOptionalPermDocs] = useState<EmployerVerificationDocument[]>([]);
  const [showReplacePermanent, setShowReplacePermanent] = useState(false);
  const [notes, setNotes] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [previewDoc, setPreviewDoc] = useState<EmployerVerificationDocument | null>(null);

  if (!isOpen) return null;

  const handleFileSelect = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'mayors' | 'sanitary' | 'dti_sec' | 'letter_of_intent'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsUploading(true);
    try {
      if (target === 'mayors') {
        const doc = await uploadPermitFile(
          file,
          employer.id,
          'mayors_permit',
          "Mayor's Business Permit (Annual Renewal)",
          'annual'
        );
        setMayorsDoc(doc);
      } else if (target === 'sanitary') {
        const doc = await uploadPermitFile(
          file,
          employer.id,
          'sanitary_permit',
          'Sanitary Clearance (Annual Renewal)',
          'annual'
        );
        setSanitaryDoc(doc);
      } else if (target === 'dti_sec') {
        const doc = await uploadPermitFile(
          file,
          employer.id,
          'dti_sec',
          'DTI / SEC Registration (Updated)',
          'permanent'
        );
        setOptionalPermDocs((prev) => [
          ...prev.filter((d) => d.requirementId !== 'dti_sec'),
          doc,
        ]);
      } else {
        const doc = await uploadPermitFile(
          file,
          employer.id,
          'letter_of_intent',
          'Letter of Intent (Updated)',
          'permanent'
        );
        setOptionalPermDocs((prev) => [
          ...prev.filter((d) => d.requirementId !== 'letter_of_intent'),
          doc,
        ]);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to process file. Please try again.');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!mayorsDoc || !sanitaryDoc) {
      setErrorMsg("Please upload both your updated Mayor's Permit and Sanitary Clearance.");
      return;
    }
    onSubmitRenewal({
      mayorsPermitDoc: mayorsDoc,
      sanitaryPermitDoc: sanitaryDoc,
      optionalPermanentDocs: optionalPermDocs.length > 0 ? optionalPermDocs : undefined,
      notes: notes.trim() || undefined,
    });
    onClose();
  };

  return (
    <div
      className={
        isMobile
          ? 'fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center'
          : 'fixed inset-0 z-50 bg-black/55 backdrop-blur-xs overflow-y-auto'
      }
      onClick={onClose}
    >
      <div
        className={
          isMobile
            ? 'w-full max-h-[92dvh] bg-[var(--color-paper-2)] rounded-t-3xl border-t border-[var(--color-rule)] shadow-2xl flex flex-col overflow-hidden mobile-sheet-enter'
            : 'min-h-full flex items-center justify-center p-4 sm:p-6'
        }
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fast-Track Annual Verification Renewal"
          onClick={(e) => e.stopPropagation()}
          className={
            isMobile
              ? 'flex flex-col max-h-[92dvh] overflow-hidden'
              : 'w-full max-w-2xl bg-[var(--color-paper-2)] border border-[var(--color-rule)] rounded-2xl shadow-2xl overflow-hidden'
          }
        >
          {/* Sticky Header */}
          <div className="px-5 py-4 border-b border-[var(--color-rule)] flex items-center justify-between gap-3 bg-[var(--color-paper-2)]">
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold text-[var(--color-ink)] flex items-center gap-2">
                <RefreshCw className="w-4 h-4 text-[var(--color-accent-text)] shrink-0" aria-hidden="true" />
                <span className="truncate">Fast-Track Annual Renewal</span>
              </h2>
              <p className="text-xs text-[var(--color-muted)] mt-0.5">
                Update only your annual expiring permits — permanent documents stay on file.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close renewal dialog"
              className="w-11 h-11 rounded-full border border-[var(--color-rule)] bg-[var(--color-paper)] flex items-center justify-center text-[var(--color-muted)] hover:text-[var(--color-ink)] cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Body */}
          <form
            onSubmit={handleSubmit}
            className="flex-1 overflow-y-auto px-5 py-4 space-y-5 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))]"
          >
            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{errorMsg}</span>
              </div>
            )}

            {/* SECTION 1: Permanent / On-File Documents */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink)] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[var(--color-green)]" aria-hidden="true" />
                  <span>Permanent Documents (On File)</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowReplacePermanent((prev) => !prev)}
                  className="text-xs font-semibold text-[var(--color-accent-text)] hover:underline cursor-pointer min-h-[36px] px-1"
                >
                  {showReplacePermanent ? 'Hide optional replace' : 'Replace if changed'}
                </button>
              </div>

              {verification.permanentDocs.length > 0 ? (
                <div className="space-y-2">
                  {verification.permanentDocs.map((doc) => (
                    <div
                      key={doc.id}
                      className="p-3 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-[var(--color-green)] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[var(--color-ink)] truncate">
                            {doc.requirementTitle || doc.fileName}
                          </p>
                          <p className="text-[11px] text-[var(--color-muted)] truncate">
                            {doc.fileName} · {doc.fileSize}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[var(--color-green-soft)] text-[var(--color-green)] border border-[var(--color-green)]/30">
                          <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                          On File
                        </span>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc(doc)}
                          className="min-h-[36px] min-w-[36px] px-2.5 rounded-lg border border-[var(--color-rule)] bg-[var(--color-paper-2)] text-xs font-semibold text-[var(--color-ink)] hover:bg-[var(--color-paper-3)] inline-flex items-center gap-1 cursor-pointer"
                          aria-label={`View ${doc.requirementTitle || doc.fileName}`}
                        >
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>View</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--color-muted)] p-3 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)]">
                  DTI / SEC Registration and Letter of Intent on file do not require re-uploading unless your registration details changed.
                </p>
              )}

              {showReplacePermanent && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <label className="p-3 rounded-xl border border-dashed border-[var(--color-rule)] bg-[var(--color-paper)] hover:border-[var(--color-accent)] cursor-pointer flex items-center gap-2 text-xs font-medium text-[var(--color-ink)] min-h-[44px]">
                    <Upload className="w-4 h-4 text-[var(--color-muted)] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {optionalPermDocs.find((d) => d.requirementId === 'dti_sec')?.fileName ||
                        'Optional: Replace DTI / SEC'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPTED_TYPES}
                      onChange={(e) => handleFileSelect(e, 'dti_sec')}
                      className="sr-only"
                    />
                  </label>
                  <label className="p-3 rounded-xl border border-dashed border-[var(--color-rule)] bg-[var(--color-paper)] hover:border-[var(--color-accent)] cursor-pointer flex items-center gap-2 text-xs font-medium text-[var(--color-ink)] min-h-[44px]">
                    <Upload className="w-4 h-4 text-[var(--color-muted)] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {optionalPermDocs.find((d) => d.requirementId === 'letter_of_intent')?.fileName ||
                        'Optional: Replace Letter of Intent'}
                    </span>
                    <input
                      type="file"
                      accept={ACCEPTED_TYPES}
                      onChange={(e) => handleFileSelect(e, 'letter_of_intent')}
                      className="sr-only"
                    />
                  </label>
                </div>
              )}
            </div>

            {/* SECTION 2: Required Annual Expiring Permits */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-ink)]">
                Required Annual Permits (PNG, JPG, PDF, DOCX)
              </h3>

              {/* Mayor's Permit */}
              <div className="p-3.5 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    1. Updated Mayor&apos;s Business Permit (BPLO Roxas) *
                  </span>
                  {mayorsDoc && (
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(mayorsDoc)}
                      className="text-xs font-semibold text-[var(--color-accent-text)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                  )}
                </div>
                <label className="min-h-[44px] px-3 py-2.5 rounded-xl border border-dashed border-[var(--color-rule)] bg-[var(--color-paper-2)] hover:border-[var(--color-accent)] cursor-pointer flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 min-w-0 text-[var(--color-ink)] font-medium">
                    {mayorsDoc ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--color-green)] shrink-0" aria-hidden="true" />
                    ) : (
                      <Upload className="w-4 h-4 text-[var(--color-muted)] shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {mayorsDoc ? `${mayorsDoc.fileName} (${mayorsDoc.fileSize})` : "Choose Mayor's Permit file..."}
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--color-accent-text)] shrink-0">
                    {mayorsDoc ? 'Change' : 'Upload'}
                  </span>
                  <input
                    type="file"
                    accept={ACCEPTED_TYPES}
                    onChange={(e) => handleFileSelect(e, 'mayors')}
                    className="sr-only"
                  />
                </label>
              </div>

              {/* Sanitary Clearance */}
              <div className="p-3.5 rounded-xl border border-[var(--color-rule)] bg-[var(--color-paper)] space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--color-ink)]">
                    2. Updated Sanitary Clearance (RHU / MHO) *
                  </span>
                  {sanitaryDoc && (
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(sanitaryDoc)}
                      className="text-xs font-semibold text-[var(--color-accent-text)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Preview</span>
                    </button>
                  )}
                </div>
                <label className="min-h-[44px] px-3 py-2.5 rounded-xl border border-dashed border-[var(--color-rule)] bg-[var(--color-paper-2)] hover:border-[var(--color-accent)] cursor-pointer flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-2 min-w-0 text-[var(--color-ink)] font-medium">
                    {sanitaryDoc ? (
                      <CheckCircle2 className="w-4 h-4 text-[var(--color-green)] shrink-0" aria-hidden="true" />
                    ) : (
                      <Upload className="w-4 h-4 text-[var(--color-muted)] shrink-0" aria-hidden="true" />
                    )}
                    <span className="truncate">
                      {sanitaryDoc ? `${sanitaryDoc.fileName} (${sanitaryDoc.fileSize})` : 'Choose Sanitary Clearance file...'}
                    </span>
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--color-accent-text)] shrink-0">
                    {sanitaryDoc ? 'Change' : 'Upload'}
                  </span>
                  <input
                    type="file"
                    accept={ACCEPTED_TYPES}
                    onChange={(e) => handleFileSelect(e, 'sanitary')}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>

            {/* Optional Notes (auto ALL CAPS) */}
            <div className="space-y-1">
              <label htmlFor="renewal-notes" className="text-xs font-semibold text-[var(--color-ink)] block">
                Notes for PESO Reviewer (Optional)
              </label>
              <textarea
                id="renewal-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value.toUpperCase())}
                placeholder="E.G. RENEWED 2026 MAYOR'S PERMIT AND RHU SANITARY CLEARANCE"
                className="w-full bg-[var(--color-paper)] border border-[var(--color-rule)] rounded-xl px-3.5 py-2.5 text-base text-[var(--color-ink)] placeholder:text-[var(--color-muted)]/60 focus:outline-none focus:border-[var(--color-focus)]"
              />
            </div>

            {/* Actions */}
            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 pt-2 border-t border-[var(--color-rule)]">
              <button
                type="button"
                onClick={onClose}
                className="btn btn--quiet min-h-[44px] px-4 py-2 text-xs sm:text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUploading || !mayorsDoc || !sanitaryDoc}
                className="btn btn--primary min-h-[44px] px-5 py-2 text-xs sm:text-sm font-bold disabled:opacity-50"
              >
                {isUploading ? 'Processing file...' : 'Submit Fast-Track Renewal'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {previewDoc && (
        <SecureDocumentViewer
          isOpen={true}
          fileUrl={previewDoc.fileUrl}
          fileName={previewDoc.fileName}
          mimeType={previewDoc.mimeType}
          documentTitle={previewDoc.requirementTitle || previewDoc.fileName}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};
