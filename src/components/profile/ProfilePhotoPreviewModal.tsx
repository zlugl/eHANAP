import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Loader2, RotateCw, SlidersHorizontal, RotateCcw } from 'lucide-react';

export interface ProfilePhotoPreviewModalProps {
  isOpen: boolean;
  file: File | null;
  onCancel: () => void;
  onSwapFile: (nextFile: File) => void;
  onSaveBlob: (blob: Blob) => Promise<void>;
}

const CROP_VIEW_SIZE = 280;
const EXPORT_SIZE = 512;

export const ProfilePhotoPreviewModal: React.FC<ProfilePhotoPreviewModalProps> = ({
  isOpen,
  file,
  onCancel,
  onSwapFile,
  onSaveBlob,
}) => {
  const [objectUrl, setObjectUrl] = useState<string>('');
  const [imgNatural, setImgNatural] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [showEditBar, setShowEditBar] = useState(false);

  const [hudState, setHudState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  const imgRef = useRef<HTMLImageElement | null>(null);
  const swapInputRef = useRef<HTMLInputElement | null>(null);
  const dragRef = useRef<{ active: boolean; startX: number; startY: number; origX: number; origY: number }>({
    active: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    if (!isOpen || !file) {
      setObjectUrl('');
      return;
    }
    const url = URL.createObjectURL(file);
    setObjectUrl(url);
    setZoom(1);
    setRotation(0);
    setOffset({ x: 0, y: 0 });
    setShowEditBar(false);
    setHudState('idle');
    setErrorMsg('');
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [isOpen, file]);

  if (!isOpen || !file || !objectUrl) return null;

  const isBusy = hudState === 'saving' || hudState === 'saved';

  const clampOffset = (nx: number, ny: number, currentZoom: number) => {
    const maxPan = Math.max(0, ((CROP_VIEW_SIZE * currentZoom) - CROP_VIEW_SIZE) / 2 + 40);
    return {
      x: Math.max(-maxPan, Math.min(maxPan, nx)),
      y: Math.max(-maxPan, Math.min(maxPan, ny)),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isBusy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.active || isBusy) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy, zoom));
  };

  const handlePointerUp = () => {
    dragRef.current.active = false;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (isBusy) return;
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.12 : -0.12;
    setZoom((prev) => {
      const next = Math.max(1, Math.min(3, Number((prev + delta).toFixed(2))));
      setOffset((o) => clampOffset(o.x, o.y, next));
      return next;
    });
  };

  const renderCroppedBlob = async (): Promise<Blob> => {
    const img = imgRef.current;
    if (!img || !imgNatural.w || !imgNatural.h) {
      throw new Error('Image is still loading. Please try again.');
    }
    const canvas = document.createElement('canvas');
    canvas.width = EXPORT_SIZE;
    canvas.height = EXPORT_SIZE;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas is not supported in this browser.');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, EXPORT_SIZE, EXPORT_SIZE);

    const scaleRatio = EXPORT_SIZE / CROP_VIEW_SIZE;
    const baseScale = Math.max(CROP_VIEW_SIZE / imgNatural.w, CROP_VIEW_SIZE / imgNatural.h);
    const drawW = imgNatural.w * baseScale * zoom * scaleRatio;
    const drawH = imgNatural.h * baseScale * zoom * scaleRatio;

    ctx.save();
    ctx.translate(EXPORT_SIZE / 2 + offset.x * scaleRatio, EXPORT_SIZE / 2 + offset.y * scaleRatio);
    ctx.rotate((rotation * Math.PI) / 180);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
    ctx.restore();

    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Could not encode cropped image.'))),
        'image/jpeg',
        0.88
      );
    });
  };

  const handleSaveClick = async () => {
    if (isBusy) return;
    setErrorMsg('');
    setHudState('saving');
    try {
      const blob = await renderCroppedBlob();
      await onSaveBlob(blob);
      setHudState('saved');
      setTimeout(() => {
        onCancel();
      }, 1000);
    } catch (err: any) {
      setHudState('idle');
      setErrorMsg(err?.message || 'Failed to save profile picture. Please try again.');
    }
  };

  const handleSwapChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(f.type)) {
      setErrorMsg('Please select a PNG, JPG, or WEBP image.');
      return;
    }
    if (f.size > 5 * 1024 * 1024) {
      setErrorMsg('Image must be 5 MB or smaller.');
      return;
    }
    onSwapFile(f);
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-slate-950 text-white flex flex-col justify-between select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Preview profile picture"
    >
      {/* Top Bar */}
      <header className="flex items-center justify-between px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3 border-b border-white/10">
        <button
          type="button"
          disabled={isBusy}
          onClick={onCancel}
          className="min-h-[44px] px-3 text-sm font-medium text-slate-300 hover:text-white disabled:opacity-40 cursor-pointer"
        >
          Cancel
        </button>
        <h2 className="text-base font-semibold tracking-tight text-white">Preview</h2>
        <button
          type="button"
          disabled={isBusy}
          onClick={handleSaveClick}
          className="min-h-[44px] px-3 text-sm font-bold text-[#60A5FA] hover:text-blue-300 disabled:opacity-40 cursor-pointer"
        >
          Save
        </button>
      </header>

      {errorMsg && (
        <div className="mx-4 mt-3 p-3 rounded-xl bg-red-500/20 border border-red-400/40 text-xs text-red-200 text-center">
          {errorMsg}
        </div>
      )}

      {/* Center Interactive 1:1 Crop Stage */}
      <div className="flex-1 flex items-center justify-center p-4 overflow-hidden relative">
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onWheel={handleWheel}
          className="relative touch-none cursor-grab active:cursor-grabbing flex items-center justify-center"
          style={{ width: CROP_VIEW_SIZE, height: CROP_VIEW_SIZE }}
        >
          {/* Crop Cutout Window */}
          <div
            className="w-full h-full rounded-2xl overflow-hidden border-2 border-white/90 shadow-[0_0_0_9999px_rgba(0,0,0,0.75)] relative bg-slate-900"
          >
            <img
              ref={imgRef}
              src={objectUrl}
              alt="Crop preview"
              draggable={false}
              onLoad={(e) => {
                const target = e.currentTarget;
                setImgNatural({ w: target.naturalWidth, h: target.naturalHeight });
              }}
              className="w-full h-full object-cover pointer-events-none"
              style={{
                transform: `translate(${offset.x}px, ${offset.y}px) scale(${zoom}) rotate(${rotation}deg)`,
                transformOrigin: 'center center',
              }}
            />
          </div>

          {/* Floating Camera Swap Button */}
          <input
            ref={swapInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={handleSwapChange}
          />
          <button
            type="button"
            disabled={isBusy}
            onClick={() => swapInputRef.current?.click()}
            aria-label="Choose another photo"
            className="absolute -bottom-3 -right-3 z-10 w-11 h-11 rounded-full bg-slate-800 hover:bg-slate-700 border-2 border-slate-950 text-white shadow-lg flex items-center justify-center cursor-pointer disabled:opacity-40"
          >
            <Camera className="w-5 h-5" />
          </button>
        </div>

        {/* Centered Translucent Status HUD */}
        {isBusy && (
          <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/40 px-6">
            <div className="bg-slate-900/95 border border-white/15 rounded-2xl px-6 py-5 shadow-2xl flex flex-col items-center gap-3 min-w-[220px]">
              {hudState === 'saving' ? (
                <>
                  <Loader2 className="w-7 h-7 animate-spin text-[#60A5FA]" />
                  <p className="text-sm font-semibold text-white">Saving profile picture...</p>
                </>
              ) : (
                <>
                  <div className="w-9 h-9 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
                    <Check className="w-5 h-5 stroke-[2.5]" />
                  </div>
                  <p className="text-sm font-semibold text-white">Profile picture saved</p>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Strip */}
      <footer className="px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] border-t border-white/10 space-y-3">
        {showEditBar && (
          <div className="max-w-sm mx-auto flex items-center gap-3 bg-white/10 rounded-2xl px-4 py-2.5">
            <span className="text-xs text-slate-300 shrink-0">Zoom</span>
            <input
              type="range"
              min={1}
              max={3}
              step={0.05}
              value={zoom}
              disabled={isBusy}
              onChange={(e) => {
                const next = Number(e.target.value);
                setZoom(next);
                setOffset((o) => clampOffset(o.x, o.y, next));
              }}
              className="flex-1 accent-[#0B5FFF]"
            />
            <button
              type="button"
              disabled={isBusy}
              onClick={() => setRotation((r) => (r + 90) % 360)}
              aria-label="Rotate 90 degrees"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => {
                setZoom(1);
                setRotation(0);
                setOffset({ x: 0, y: 0 });
              }}
              aria-label="Reset crop"
              className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="flex justify-center">
          <button
            type="button"
            disabled={isBusy}
            onClick={() => setShowEditBar((prev) => !prev)}
            className="min-h-[44px] px-5 rounded-full bg-white/10 hover:bg-white/15 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-40"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>{showEditBar ? 'Done' : 'Edit'}</span>
          </button>
        </div>
      </footer>
    </div>
  );
};
