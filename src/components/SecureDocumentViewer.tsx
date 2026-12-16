import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import {
  ChevronLeft,
  ChevronRight,
  EyeOff,
  FileText,
  Loader2,
  Minus,
  Plus,
  Shield,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import ehanapLogo from '../assets/ehanap-logo.png';

export interface SecureDocumentFile {
  fileName: string;
  fileUrl?: string;
  mimeType?: string;
  fileSize?: string;
  documentType?: string;
  /** Optional read-only structured text fallback when a legacy record has no stored file URL */
  fallbackText?: string;
}

export interface SecureDocumentViewerProps {
  file: SecureDocumentFile | null;
  isOpen: boolean;
  onClose: () => void;
  viewerName?: string;
  viewerEmail?: string;
}

type DetectedFormat = 'image' | 'pdf' | 'docx' | 'text_fallback' | 'unsupported';

function detectFormat(file: SecureDocumentFile): DetectedFormat {
  const mime = (file.mimeType || '').toLowerCase();
  const name = (file.fileName || '').toLowerCase();
  const url = (file.fileUrl || '').toLowerCase();

  if (!file.fileUrl || !file.fileUrl.trim()) {
    return file.fallbackText ? 'text_fallback' : 'unsupported';
  }

  if (
    mime.startsWith('image/') ||
    url.startsWith('data:image/') ||
    /\.(png|jpe?g|webp|gif|bmp)$/i.test(name)
  ) {
    return 'image';
  }

  if (
    mime === 'application/pdf' ||
    url.startsWith('data:application/pdf') ||
    name.endsWith('.pdf')
  ) {
    return 'pdf';
  }

  if (
    mime.includes('wordprocessingml') ||
    mime.includes('msword') ||
    name.endsWith('.docx') ||
    name.endsWith('.doc')
  ) {
    return 'docx';
  }

  return file.fallbackText ? 'text_fallback' : 'unsupported';
}

function getFormatBadgeLabel(format: DetectedFormat, file: SecureDocumentFile): string {
  if (file.documentType) return file.documentType;
  switch (format) {
    case 'pdf':
      return 'PDF';
    case 'image':
      return 'IMAGE';
    case 'docx':
      return 'DOCX';
    case 'text_fallback':
      return 'DOCUMENT';
    default:
      return 'FILE';
  }
}

function formatWatermarkTimestamp(date: Date): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}`;
}

async function fileUrlToArrayBuffer(fileUrl: string): Promise<ArrayBuffer> {
  if (fileUrl.startsWith('data:')) {
    const commaIdx = fileUrl.indexOf(',');
    if (commaIdx === -1) throw new Error('Invalid data URL');
    const meta = fileUrl.slice(0, commaIdx);
    const body = fileUrl.slice(commaIdx + 1);
    if (meta.includes(';base64')) {
      const binary = atob(body);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return bytes.buffer;
    }
    const decoded = decodeURIComponent(body);
    return new TextEncoder().encode(decoded).buffer;
  }

  const response = await fetch(fileUrl, { credentials: 'same-origin' });
  if (!response.ok) {
    throw new Error(`Unable to load file (${response.status})`);
  }
  return response.arrayBuffer();
}

/**
 * Draws a repeating diagonal anti-leak watermark directly onto a canvas 2D context
 * so it is permanently baked into rendered PDF pages and images.
 */
function drawCanvasWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  watermarkText: string
) {
  ctx.save();
  const fontSize = Math.max(12, Math.min(20, Math.round(width * 0.022)));
  ctx.font = `600 ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const diagonal = Math.sqrt(width * width + height * height);
  const stepX = Math.max(280, ctx.measureText(watermarkText).width + 90);
  const stepY = Math.max(115, fontSize * 6.5);

  ctx.translate(width / 2, height / 2);
  ctx.rotate((-32 * Math.PI) / 180);

  for (let y = -diagonal; y <= diagonal; y += stepY) {
    const rowShift = Math.round(y / stepY) % 2 === 0 ? 0 : stepX / 2;
    for (let x = -diagonal; x <= diagonal; x += stepX) {
      // Subtle light outline + dark fill ensures legibility on both light and dark regions
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillText(watermarkText, x + rowShift + 1, y + 1);
      ctx.fillStyle = 'rgba(17, 17, 17, 0.17)';
      ctx.fillText(watermarkText, x + rowShift, y);
    }
  }
  ctx.restore();
}

/**
 * Builds an inline SVG data-URI pattern for the tamper-observed CSS watermark overlay.
 */
function buildWatermarkSvgDataUri(watermarkText: string): string {
  const escaped = watermarkText
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="460" height="220" viewBox="0 0 460 220">
    <g transform="rotate(-30 230 110)">
      <text x="230" y="95" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="rgba(17,17,17,0.16)" letter-spacing="0.4">${escaped}</text>
      <text x="230" y="180" text-anchor="middle" font-family="Inter, sans-serif" font-size="11" font-weight="600" fill="rgba(17,17,17,0.13)" letter-spacing="0.4">${escaped}</text>
    </g>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * Toggle native mobile screen-capture flags (Android FLAG_SECURE / iOS PrivacyScreen)
 * when running inside Capacitor, Cordova, or custom native WebView wrappers.
 */
function toggleNativeScreenSecurity(enable: boolean) {
  if (typeof window === 'undefined') return;
  const win = window as any;
  try {
    if (win.Capacitor?.Plugins?.PrivacyScreen) {
      if (enable) win.Capacitor.Plugins.PrivacyScreen.enable?.();
      else win.Capacitor.Plugins.PrivacyScreen.disable?.();
    }
    if (win.AndroidSecureFlag) {
      if (enable) win.AndroidSecureFlag.enableSecure?.();
      else win.AndroidSecureFlag.disableSecure?.();
    }
    if (win.webkit?.messageHandlers?.secureScreen) {
      win.webkit.messageHandlers.secureScreen.postMessage({ enabled: enable });
    }
  } catch {
    // Ignore when running in standard desktop/mobile browsers
  }
}

export const SecureDocumentViewer: React.FC<SecureDocumentViewerProps> = ({
  file,
  isOpen,
  onClose,
  viewerName,
  viewerEmail,
}) => {
  const { currentUser, showToast } = useApp();
  const titleId = useId();

  const [zoom, setZoom] = useState<number>(1);
  const [pageNumber, setPageNumber] = useState<number>(1);
  const [numPages, setNumPages] = useState<number>(1);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [docxHtml, setDocxHtml] = useState<string>('');
  const [isPrivacyShieldActive, setIsPrivacyShieldActive] = useState<boolean>(false);
  const [shieldReason, setShieldReason] = useState<string>('Protected View — Return to window to continue');
  const [watermarkNonce, setWatermarkNonce] = useState<number>(0);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const watermarkOverlayRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pdfDocRef = useRef<any>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const pinchStartDistanceRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const openedTimestamp = useMemo(() => formatWatermarkTimestamp(new Date()), [isOpen, file?.fileName]);

  const resolvedViewerIdentity = useMemo(() => {
    const name = (viewerName || currentUser?.name || '').trim();
    const email = (viewerEmail || currentUser?.email || '').trim();
    if (name && email) return `${name} (${email})`;
    return name || email || 'Authorized Viewer';
  }, [viewerName, viewerEmail, currentUser?.name, currentUser?.email]);

  const watermarkText = useMemo(
    () => `CONFIDENTIAL • eHANAP • VIEWED BY ${resolvedViewerIdentity} • ${openedTimestamp}`,
    [resolvedViewerIdentity, openedTimestamp]
  );

  const watermarkBgImage = useMemo(
    () => buildWatermarkSvgDataUri(watermarkText),
    [watermarkText]
  );

  const format: DetectedFormat = useMemo(
    () => (file ? detectFormat(file) : 'unsupported'),
    [file]
  );

  const triggerPrivacyShield = useCallback((reason?: string, clearClipboard = false) => {
    setShieldReason(reason || 'Protected View — Return to window to continue');
    setIsPrivacyShieldActive(true);
    if (clearClipboard) {
      try {
        navigator.clipboard?.writeText('').catch(() => {});
      } catch {
        // Ignore clipboard permission errors
      }
    }
  }, []);

  // Reset state whenever a new file is opened
  useEffect(() => {
    if (!isOpen) return;
    setZoom(1);
    setPageNumber(1);
    setNumPages(1);
    setErrorMsg('');
    setDocxHtml('');
    setIsPrivacyShieldActive(false);
    loadedImageRef.current = null;
    if (pdfDocRef.current) {
      pdfDocRef.current.destroy?.().catch?.(() => {});
      pdfDocRef.current = null;
    }
  }, [isOpen, file?.fileUrl, file?.fileName]);

  // Global anti-print class, native mobile FLAG_SECURE, keyboard capture blocking & focus/visibility privacy shield
  useEffect(() => {
    if (!isOpen) return;

    document.documentElement.classList.add('ehanap-protected-viewer-active');
    toggleNativeScreenSecurity(true);

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key || '';
      const lowerKey = key.toLowerCase();
      const ctrlOrMeta = e.ctrlKey || e.metaKey;

      if (key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      // Block PrintScreen
      if (key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        e.stopPropagation();
        triggerPrivacyShield('Protected View — Screen capture is restricted', true);
        return;
      }

      // Block macOS screenshot shortcuts: Cmd + Shift + 3 / 4 / 5
      if (
        e.metaKey &&
        e.shiftKey &&
        ['3', '4', '5', 'digit3', 'digit4', 'digit5'].includes(lowerKey) ||
        (e.metaKey && e.shiftKey && ['Digit3', 'Digit4', 'Digit5'].includes(e.code))
      ) {
        e.preventDefault();
        e.stopPropagation();
        triggerPrivacyShield('Protected View — Screen capture is restricted', true);
        return;
      }

      // Block Save (Ctrl/Cmd+S), Print (Ctrl/Cmd+P), Copy (Ctrl/Cmd+C), View Source (Ctrl/Cmd+U)
      if (ctrlOrMeta && ['s', 'p', 'c', 'u', 'x'].includes(lowerKey)) {
        e.preventDefault();
        e.stopPropagation();
        if (lowerKey === 'p' || lowerKey === 's') {
          showToast({
            title: 'Protected Document',
            message: 'Saving and printing are disabled for confidential files.',
            type: 'alert',
          });
        }
        return;
      }

      // Block DevTools (Ctrl/Cmd+Shift+I/J/C and F12)
      if (
        key === 'F12' ||
        (ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(lowerKey))
      ) {
        e.preventDefault();
        e.stopPropagation();
        triggerPrivacyShield('Protected View — Return to window to continue');
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen' || e.keyCode === 44) {
        e.preventDefault();
        triggerPrivacyShield('Protected View — Screen capture is restricted', true);
      }
    };

    const handleBlur = () => {
      triggerPrivacyShield('Protected View — Return to window to continue');
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerPrivacyShield('Protected View — Return to window to continue');
      }
    };

    const handleFocus = () => {
      if (!document.hidden) {
        setIsPrivacyShieldActive(false);
      }
    };

    const handleBeforePrint = (e: Event) => {
      e.preventDefault();
      triggerPrivacyShield('Protected View — Printing is disabled');
    };

    const blockEvent = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };

    window.addEventListener('keydown', handleKeyDown, true);
    window.addEventListener('keyup', handleKeyUp, true);
    window.addEventListener('blur', handleBlur);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('beforeprint', handleBeforePrint);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('copy', blockEvent, true);
    document.addEventListener('cut', blockEvent, true);

    return () => {
      document.documentElement.classList.remove('ehanap-protected-viewer-active');
      toggleNativeScreenSecurity(false);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('keyup', handleKeyUp, true);
      window.removeEventListener('blur', handleBlur);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('beforeprint', handleBeforePrint);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('copy', blockEvent, true);
      document.removeEventListener('cut', blockEvent, true);
    };
  }, [isOpen, onClose, showToast, triggerPrivacyShield]);

  // MutationObserver tamper resistance on the CSS watermark overlay
  useEffect(() => {
    if (!isOpen) return;
    const stageEl = stageContainerRef.current;
    const overlayEl = watermarkOverlayRef.current;
    if (!stageEl || !overlayEl) return;

    const enforceWatermarkIntegrity = () => {
      const currentOverlay = watermarkOverlayRef.current;
      if (!currentOverlay || !stageEl.contains(currentOverlay)) {
        setWatermarkNonce((n) => n + 1);
        triggerPrivacyShield('Protected View — Watermark integrity protection triggered');
        return;
      }
      const computed = window.getComputedStyle(currentOverlay);
      if (
        computed.display === 'none' ||
        computed.visibility === 'hidden' ||
        parseFloat(computed.opacity || '1') < 0.5
      ) {
        currentOverlay.style.display = 'block';
        currentOverlay.style.visibility = 'visible';
        currentOverlay.style.opacity = '1';
        setWatermarkNonce((n) => n + 1);
        triggerPrivacyShield('Protected View — Watermark integrity protection triggered');
      }
    };

    const observer = new MutationObserver(() => {
      enforceWatermarkIntegrity();
    });

    observer.observe(stageEl, { childList: true, subtree: true, attributes: true });
    return () => observer.disconnect();
  }, [isOpen, watermarkNonce, triggerPrivacyShield]);

  // Draw Image onto protected <canvas> with baked watermark
  const renderImageToCanvas = useCallback(
    (img: HTMLImageElement, scale: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const maxBaseWidth = Math.min(860, window.innerWidth - 48);
      const baseScale = img.naturalWidth > maxBaseWidth ? maxBaseWidth / img.naturalWidth : 1;
      const cssWidth = Math.max(120, Math.round(img.naturalWidth * baseScale * scale));
      const cssHeight = Math.max(120, Math.round(img.naturalHeight * baseScale * scale));

      canvas.width = Math.round(cssWidth * dpr);
      canvas.height = Math.round(cssHeight * dpr);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssWidth, cssHeight);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, cssWidth, cssHeight);
      ctx.drawImage(img, 0, 0, cssWidth, cssHeight);
      drawCanvasWatermark(ctx, cssWidth, cssHeight, watermarkText);
    },
    [watermarkText]
  );

  // Render PDF page onto protected <canvas> with baked watermark
  const renderPdfPageToCanvas = useCallback(
    async (pdfDoc: any, pageNum: number, scale: number) => {
      const canvas = canvasRef.current;
      if (!canvas || !pdfDoc) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const page = await pdfDoc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const maxBaseWidth = Math.min(860, window.innerWidth - 48);
      const fitScale = baseViewport.width > maxBaseWidth ? maxBaseWidth / baseViewport.width : 1.25;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssScale = fitScale * scale;
      const renderViewport = page.getViewport({ scale: cssScale * dpr });

      canvas.width = Math.round(renderViewport.width);
      canvas.height = Math.round(renderViewport.height);
      const cssWidth = Math.round(renderViewport.width / dpr);
      const cssHeight = Math.round(renderViewport.height / dpr);
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;

      // Bake watermark onto the PDF canvas layer
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCanvasWatermark(ctx, cssWidth, cssHeight, watermarkText);
    },
    [watermarkText]
  );

  // Load document content according to format
  useEffect(() => {
    if (!isOpen || !file) return;
    let cancelled = false;

    const loadDocument = async () => {
      setIsLoading(true);
      setErrorMsg('');

      try {
        if (format === 'image' && file.fileUrl) {
          const img = new Image();
          if (!file.fileUrl.startsWith('data:') && !file.fileUrl.startsWith('blob:')) {
            img.crossOrigin = 'anonymous';
          }
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('Could not decode image file.'));
            img.src = file.fileUrl!;
          });
          if (cancelled) return;
          loadedImageRef.current = img;
          renderImageToCanvas(img, 1);
          setIsLoading(false);
          return;
        }

        if (format === 'pdf' && file.fileUrl) {
          const [pdfjsLib, workerModule] = await Promise.all([
            import('pdfjs-dist'),
            import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
          ]);
          if (cancelled) return;

          pdfjsLib.GlobalWorkerOptions.workerSrc = workerModule.default;
          const arrayBuffer = await fileUrlToArrayBuffer(file.fileUrl);
          if (cancelled) return;

          const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(arrayBuffer) });
          const pdfDoc = await loadingTask.promise;
          if (cancelled) {
            pdfDoc.destroy?.().catch?.(() => {});
            return;
          }

          pdfDocRef.current = pdfDoc;
          setNumPages(pdfDoc.numPages || 1);
          setPageNumber(1);
          await renderPdfPageToCanvas(pdfDoc, 1, 1);
          setIsLoading(false);
          return;
        }

        if (format === 'docx' && file.fileUrl) {
          const arrayBuffer = await fileUrlToArrayBuffer(file.fileUrl);
          if (cancelled) return;

          const mammoth = await import('mammoth');
          const result = await mammoth.convertToHtml({ arrayBuffer });
          if (cancelled) return;

          const cleanHtml = DOMPurify.sanitize(result.value || '', {
            USE_PROFILES: { html: true },
          });
          setDocxHtml(
            cleanHtml.trim() ||
              '<p>This Word document contains no readable inline text content.</p>'
          );
          setIsLoading(false);
          return;
        }

        setIsLoading(false);
      } catch (err: any) {
        if (cancelled) return;
        setErrorMsg(
          err?.message || 'Unable to render this document inline. Please verify the uploaded file.'
        );
        setIsLoading(false);
      }
    };

    loadDocument();

    return () => {
      cancelled = true;
    };
  }, [isOpen, file, format, renderImageToCanvas, renderPdfPageToCanvas]);

  // Re-render canvas on zoom / page change
  useEffect(() => {
    if (!isOpen || isLoading || errorMsg) return;
    if (format === 'image' && loadedImageRef.current) {
      renderImageToCanvas(loadedImageRef.current, zoom);
    } else if (format === 'pdf' && pdfDocRef.current) {
      renderPdfPageToCanvas(pdfDocRef.current, pageNumber, zoom).catch(() => {});
    }
  }, [isOpen, isLoading, errorMsg, format, zoom, pageNumber, renderImageToCanvas, renderPdfPageToCanvas]);

  if (!isOpen || !file) return null;

  const badgeLabel = getFormatBadgeLabel(format, file);
  const canZoom = format === 'image' || format === 'pdf' || format === 'docx';

  const handleZoomOut = () => setZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))));
  const handleZoomIn = () => setZoom((z) => Math.min(2.25, Number((z + 0.15).toFixed(2))));

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      pinchStartDistanceRef.current = Math.hypot(dx, dy);
      pinchStartZoomRef.current = zoom;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && pinchStartDistanceRef.current) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const dist = Math.hypot(dx, dy);
      const ratio = dist / pinchStartDistanceRef.current;
      const next = Math.min(2.25, Math.max(0.5, Number((pinchStartZoomRef.current * ratio).toFixed(2))));
      setZoom(next);
    }
  };

  const handleTouchEnd = () => {
    pinchStartDistanceRef.current = null;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
      onCut={(e) => e.preventDefault()}
      className="secure-doc-protected fixed inset-0 h-app-modal z-[120] bg-[#1C1C1E]/95 flex flex-col font-['Inter',sans-serif] safe-bottom"
    >
      {/* Pure White Minimalist Top Bar */}
      <header className="bg-[#FFFFFF] border-b border-[#EAEAEA] px-3.5 sm:px-6 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
        {/* Left: File Name + Type Badge */}
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-[10px] bg-[#F7F7F8] border border-[#EAEAEA] flex items-center justify-center shrink-0 p-1">
            <img
              src={ehanapLogo}
              alt="eHANAP Logo"
              width={24}
              height={24}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2
                id={titleId}
                className="text-xs sm:text-sm font-semibold text-[#111111] truncate"
              >
                {file.fileName}
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-[#F7F7F8] border border-[#EAEAEA] text-[10px] font-semibold text-[#6B7280] uppercase shrink-0">
                {badgeLabel}
              </span>
            </div>
            <p className="text-[11px] text-[#6B7280] truncate">
              Protected In-App View{file.fileSize ? ` · ${file.fileSize}` : ''} · Download &amp; Print Disabled
            </p>
          </div>
        </div>

        {/* Center/Right: Minimal Page Navigation + Zoom + Matte Black Close Button */}
        <div className="flex items-center gap-2 shrink-0">
          {/* PDF Page Controls */}
          {format === 'pdf' && numPages > 1 && (
            <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-[#F7F7F8] border border-[#EAEAEA]">
              <button
                type="button"
                disabled={pageNumber <= 1}
                onClick={() => setPageNumber((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-full hover:bg-[#FFFFFF] disabled:opacity-35 text-[#111111] flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-semibold text-[#111111] tabular-nums px-1.5">
                {pageNumber} / {numPages}
              </span>
              <button
                type="button"
                disabled={pageNumber >= numPages}
                onClick={() => setPageNumber((p) => Math.min(numPages, p + 1))}
                aria-label="Next page"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-full hover:bg-[#FFFFFF] disabled:opacity-35 text-[#111111] flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Zoom Controls */}
          {canZoom && (
            <div className="inline-flex items-center gap-1 px-1.5 py-1 rounded-full bg-[#F7F7F8] border border-[#EAEAEA]">
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={zoom <= 0.5}
                aria-label="Zoom out"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-full hover:bg-[#FFFFFF] disabled:opacity-35 text-[#111111] flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-semibold text-[#111111] tabular-nums min-w-[40px] text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={zoom >= 2.25}
                aria-label="Zoom in"
                className="w-9 h-9 sm:w-7 sm:h-7 rounded-full hover:bg-[#FFFFFF] disabled:opacity-35 text-[#111111] flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Matte Black Close Button */}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document viewer"
            className="w-10 h-10 sm:w-9 sm:h-9 rounded-full bg-[#111111] hover:bg-[#262626] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Protected Document Viewport */}
      <div
        ref={stageContainerRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        className="relative flex-1 overflow-auto bg-[#262629] flex items-start justify-center p-3 sm:p-8 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        {/* Document Content Container */}
        <div
          className={`relative my-auto transition-all duration-150 ${
            isPrivacyShieldActive ? 'blur-[24px] opacity-10' : ''
          }`}
        >
          {isLoading && (
            <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] px-10 py-12 flex flex-col items-center gap-3 text-center">
              <Loader2 className="w-6 h-6 text-[#111111] animate-spin" />
              <p className="text-xs font-medium text-[#6B7280]">
                Rendering protected document preview...
              </p>
            </div>
          )}

          {!isLoading && errorMsg && (
            <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-8 max-w-md text-center space-y-2.5">
              <FileText className="w-9 h-9 text-[#6B7280] mx-auto" />
              <h2 className="text-sm font-semibold text-[#111111]">Unable to Render Preview</h2>
              <p className="text-xs text-[#6B7280] leading-relaxed">{errorMsg}</p>
            </div>
          )}

          {/* Canvas Rendering for Images and PDFs (Always mounted when image/pdf so ref is ready) */}
          {(format === 'image' || format === 'pdf') && !errorMsg && (
            <div
              className={`relative rounded-[12px] overflow-hidden bg-[#FFFFFF] border border-[#EAEAEA] ${
                isLoading ? 'hidden' : 'inline-block'
              }`}
            >
              <canvas
                ref={canvasRef}
                onContextMenu={(e) => e.preventDefault()}
                onDragStart={(e) => e.preventDefault()}
                className="block max-w-none"
              />
              {/* Transparent protective shield preventing touch-hold / drag save */}
              <div
                aria-hidden="true"
                onContextMenu={(e) => e.preventDefault()}
                className="absolute inset-0 z-10 pointer-events-auto bg-transparent"
              />
            </div>
          )}

          {/* Inline Sanitized Read-Only DOCX Rendering */}
          {!isLoading && !errorMsg && format === 'docx' && (
            <div
              className="bg-[#FFFFFF] rounded-[16px] border border-[#EAEAEA] p-6 sm:p-10 w-[min(820px,calc(100vw-2rem))] text-[#111111] relative overflow-hidden origin-top"
              style={{ transform: `scale(${zoom})` }}
            >
              <div
                className="prose prose-sm max-w-none text-xs sm:text-sm leading-relaxed text-[#111111] pointer-events-none select-none space-y-3 [&_h1]:text-lg [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:text-sm [&_h3]:font-semibold [&_p]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-[#EAEAEA] [&_td]:p-2 [&_th]:border [&_th]:border-[#EAEAEA] [&_th]:p-2"
                dangerouslySetInnerHTML={{ __html: docxHtml }}
              />
            </div>
          )}

          {/* Structured Read-Only Fallback (for legacy resume entries without binary fileUrl) */}
          {!isLoading && !errorMsg && format === 'text_fallback' && (
            <div className="bg-[#FFFFFF] rounded-[16px] border border-[#EAEAEA] p-6 sm:p-10 w-[min(760px,calc(100vw-2rem))] text-[#111111] space-y-4">
              <div className="border-b border-[#EAEAEA] pb-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  Protected Document Summary
                </p>
                <h2 className="text-base font-semibold text-[#111111] mt-0.5">{file.fileName}</h2>
              </div>
              <pre className="whitespace-pre-wrap font-['Inter',sans-serif] text-xs sm:text-sm text-[#111111] leading-relaxed">
                {file.fallbackText}
              </pre>
            </div>
          )}

          {/* Unsupported Format Inline Notice (Zero Download Button) */}
          {!isLoading && !errorMsg && format === 'unsupported' && (
            <div className="bg-[#FFFFFF] rounded-[20px] border border-[#EAEAEA] p-8 max-w-md text-center space-y-2.5">
              <FileText className="w-9 h-9 text-[#6B7280] mx-auto" />
              <h2 className="text-sm font-semibold text-[#111111]">{file.fileName}</h2>
              <p className="text-xs text-[#6B7280] leading-relaxed">
                This file format cannot be previewed directly. Re-upload the document as PDF, PNG, JPG, or DOCX to inspect it inside the secure in-app viewer.
              </p>
            </div>
          )}
        </div>

        {/* Tamper-Observed Diagonal Anti-Leak CSS Watermark Overlay */}
        <div
          key={watermarkNonce}
          ref={watermarkOverlayRef}
          aria-hidden="true"
          data-watermark-guard="active"
          style={{
            backgroundImage: watermarkBgImage,
            backgroundRepeat: 'repeat',
            pointerEvents: 'none',
            userSelect: 'none',
          }}
          className="fixed inset-x-0 top-[61px] bottom-0 z-20 pointer-events-none select-none"
        />

        {/* Instant Privacy Shield Overlay (Focus Loss / Visibility Change / PrintScreen) */}
        {isPrivacyShieldActive && (
          <div className="fixed inset-x-0 top-[61px] bottom-0 z-30 bg-[#111111]/95 backdrop-blur-[24px] flex items-center justify-center p-6 text-center">
            <div className="max-w-sm space-y-4">
              <div className="w-12 h-12 rounded-full bg-white/10 border border-white/15 text-white flex items-center justify-center mx-auto">
                <EyeOff className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h2 className="text-sm font-semibold text-white">{shieldReason}</h2>
                <p className="text-xs text-[#9CA3AF] leading-relaxed">
                  Document content is hidden whenever this window loses focus or a screen-capture action is detected.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsPrivacyShieldActive(false)}
                className="px-5 py-2.5 rounded-full bg-[#FFFFFF] hover:bg-[#F7F7F8] text-[#111111] text-xs font-semibold transition-colors cursor-pointer"
              >
                Resume Protected View
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
