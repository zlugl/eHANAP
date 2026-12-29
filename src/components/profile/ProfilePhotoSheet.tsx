import React, { useEffect, useRef, useState } from 'react';
import { Eye, ImagePlus, Trash2, X, Check } from 'lucide-react';
import { ProfilePhotoPreviewModal } from './ProfilePhotoPreviewModal';

export interface ProfilePhotoSheetProps {
  isOpen: boolean;
  photoUrl?: string;
  onClose: () => void;
  onSaveCroppedBlob: (blob: Blob) => Promise<void>;
  onRemovePhoto?: () => Promise<void> | void;
}

export const ProfilePhotoSheet: React.FC<ProfilePhotoSheetProps> = ({
  isOpen,
  photoUrl,
  onClose,
  onSaveCroppedBlob,
  onRemovePhoto,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [stagedFile, setStagedFile] = useState<File | null>(null);
  const [showLightbox, setShowLightbox] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removedHud, setRemovedHud] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setConfirmRemove(false);
      setValidationError('');
    }
  }, [isOpen]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showLightbox) setShowLightbox(false);
        else if (isOpen && !stagedFile) onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showLightbox, stagedFile, onClose]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) {
      setValidationError('Please select a PNG, JPG, or WEBP image.');
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setValidationError('Image must be 5 MB or smaller.');
      return;
    }
    setValidationError('');
    onClose();
    setStagedFile(f);
  };

  const handleConfirmRemove = async () => {
    if (!onRemovePhoto) return;
    await onRemovePhoto();
    setConfirmRemove(false);
    onClose();
    setRemovedHud(true);
    setTimeout(() => setRemovedHud(false), 1200);
  };

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Slide-Up Action Sheet (Mobile) / Centered Card (Desktop) */}
      {isOpen && (
        <div
          className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-[1px] flex items-end md:items-center justify-center p-0 md:p-4"
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Profile picture options"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full md:max-w-sm rounded-t-3xl md:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 shadow-2xl overflow-hidden pb-[calc(1rem+env(safe-area-inset-bottom,0px))] md:pb-3"
          >
            {/* Mobile Drag Handle */}
            <div className="pt-3 pb-1 flex justify-center md:hidden">
              <div className="w-10 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>

            {validationError && (
              <div className="mx-4 mt-2 p-2.5 rounded-xl bg-red-50 dark:bg-red-500/15 border border-red-200 dark:border-red-500/30 text-xs text-red-700 dark:text-red-300">
                {validationError}
              </div>
            )}

            {confirmRemove ? (
              <div className="p-5 space-y-4 text-center">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  Remove your profile picture?
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="min-h-[44px] rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmRemove}
                    className="min-h-[44px] rounded-xl bg-red-600 hover:bg-red-700 text-[#FFFFFF] text-xs font-semibold cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-2 space-y-1">
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      setShowLightbox(true);
                    }}
                    className="w-full min-h-[52px] px-4 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-3.5 text-left text-sm font-semibold text-slate-900 dark:text-white cursor-pointer transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center shrink-0">
                      <Eye className="w-4 h-4" />
                    </span>
                    <span>See profile picture</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[52px] px-4 rounded-xl hover:bg-slate-100 dark:hover:bg-white/5 flex items-center gap-3.5 text-left text-sm font-semibold text-slate-900 dark:text-white cursor-pointer transition-colors"
                >
                  <span className="w-9 h-9 rounded-full bg-slate-100 dark:bg-white/10 flex items-center justify-center shrink-0">
                    <ImagePlus className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <span className="block">Select profile picture</span>
                    {!photoUrl && (
                      <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                        Upload a clear PNG, JPG, or WEBP photo (max 5 MB)
                      </span>
                    )}
                  </div>
                </button>

                {photoUrl && onRemovePhoto && (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(true)}
                    className="w-full min-h-[52px] px-4 rounded-xl hover:bg-red-50 dark:hover:bg-red-500/10 flex items-center gap-3.5 text-left text-sm font-semibold text-red-600 dark:text-red-400 cursor-pointer transition-colors"
                  >
                    <span className="w-9 h-9 rounded-full bg-red-50 dark:bg-red-500/15 flex items-center justify-center shrink-0">
                      <Trash2 className="w-4 h-4" />
                    </span>
                    <span>Remove profile picture</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Full-Screen Lightbox Viewer */}
      {showLightbox && photoUrl && (
        <div
          className="fixed inset-0 z-[70] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setShowLightbox(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Profile picture viewer"
        >
          <button
            type="button"
            onClick={() => setShowLightbox(false)}
            aria-label="Close viewer"
            className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 w-11 h-11 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={photoUrl}
            alt="Profile"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Full-Screen Crop & Preview Editor */}
      <ProfilePhotoPreviewModal
        isOpen={Boolean(stagedFile)}
        file={stagedFile}
        onCancel={() => setStagedFile(null)}
        onSwapFile={(next) => setStagedFile(next)}
        onSaveBlob={onSaveCroppedBlob}
      />

      {/* Brief Removed HUD */}
      {removedHud && (
        <div className="fixed inset-0 z-[75] pointer-events-none flex items-center justify-center px-6">
          <div className="bg-slate-900/95 border border-white/15 rounded-2xl px-5 py-4 shadow-2xl flex items-center gap-2.5 text-white text-sm font-semibold">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Profile picture removed</span>
          </div>
        </div>
      )}
    </>
  );
};
