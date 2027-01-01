import React, { useState, useEffect, useRef, useCallback } from 'react';
import { m, AnimatePresence } from 'motion/react';
import { X, ZoomIn, ZoomOut, RotateCcw, Copy, Check, Download } from 'lucide-react';
import { useLightboxStore } from '../../store/lightboxStore';
import { useEditorStore } from '../../store';
import { getTranslation, TranslationKey } from '../../locales';
import { getCanonicalImageUrl, copyTextWithFallback } from '../../utils/postFormatting';
import { restoreCanonicalUrl } from '../../services/imageCacheDb';
import { useCachedImageUrl } from '../../hooks/useCachedImageUrl';
import { isSafeImageUrl } from '../../utils/urlSafety';

export const ImageLightboxModal: React.FC = () => {
  const { isOpen, imageSrc, imageAlt, closeLightbox } = useLightboxStore();
  const currentLang = useEditorStore((s) => s.currentLang) as any;
  const t = useCallback((key: TranslationKey) => getTranslation(currentLang || 'uk', key), [currentLang]);

  const [scale, setScale] = useState(1);
  const [position, setPosition] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });
  const [copied, setCopied] = useState(false);

  const containerRef = useRef<HTMLDivElement>(null);
  const touchDistanceRef = useRef<number | null>(null);
  const lastTapRef = useRef<number>(0);

  // Reset transforms whenever a new image opens
  useEffect(() => {
    if (isOpen) {
      setScale(1);
      setPosition({ x: 0, y: 0 });
      setIsDragging(false);
      setCopied(false);
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [isOpen, imageSrc]);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeLightbox();
      } else if (e.key === '+' || e.key === '=') {
        handleZoomIn();
      } else if (e.key === '-' || e.key === '_') {
        handleZoomOut();
      } else if (e.key === '0') {
        handleResetZoom();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeLightbox]);

  const handleZoomIn = () => {
    setScale((prev) => Math.min(prev + 0.35, 5));
  };

  const handleZoomOut = () => {
    setScale((prev) => {
      const next = Math.max(prev - 0.35, 0.5);
      if (next <= 1) setPosition({ x: 0, y: 0 });
      return next;
    });
  };

  const handleResetZoom = () => {
    setScale(1);
    setPosition({ x: 0, y: 0 });
  };

  const canonicalSrc = imageSrc ? getCanonicalImageUrl(restoreCanonicalUrl(imageSrc)) : '';
  const displaySrc = useCachedImageUrl(canonicalSrc, imageSrc || '');
  const decodedFilename = React.useMemo(() => {
    if (!canonicalSrc) return '';
    const raw = canonicalSrc.split('/').pop()?.split('?')[0] || '';
    try {
      return decodeURIComponent(raw);
    } catch {
      return raw;
    }
  }, [canonicalSrc]);

  const handleCopyLink = async () => {
    if (!canonicalSrc) return;
    const ok = await copyTextWithFallback(canonicalSrc);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // Mouse wheel zoom
  const handleWheel = (e: React.WheelEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const delta = e.deltaY * -0.0015;
    setScale((prev) => {
      const next = Math.min(Math.max(prev + delta, 0.5), 5);
      if (next <= 1) setPosition({ x: 0, y: 0 });
      return next;
    });
  };

  // Dragging / Panning handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    if (scale <= 1) return;
    setIsDragging(true);
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y });
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging || scale <= 1) return;
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (isDragging) {
      setIsDragging(false);
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    }
  };

  // Double tap / double click to toggle zoom
  const handleDoubleTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      if (scale > 1) {
        handleResetZoom();
      } else {
        setScale(2.5);
      }
    }
    lastTapRef.current = now;
  };

  // Touch pinch-to-zoom
  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      touchDistanceRef.current = dist;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length === 2 && touchDistanceRef.current !== null) {
      const dist = Math.hypot(
        e.touches[0].clientX - e.touches[1].clientX,
        e.touches[0].clientY - e.touches[1].clientY
      );
      const ratio = dist / touchDistanceRef.current;
      setScale((prev) => {
        const next = Math.min(Math.max(prev * ratio, 0.5), 5);
        if (next <= 1) setPosition({ x: 0, y: 0 });
        return next;
      });
      touchDistanceRef.current = dist;
    }
  };

  const handleTouchEnd = () => {
    touchDistanceRef.current = null;
  };

  if (!isOpen || !imageSrc) return null;

  return (
    <AnimatePresence>
      <m.div
        key="image-lightbox-overlay"
        role="dialog"
        aria-modal="true"
        aria-label={imageAlt || decodedFilename || 'Image preview'}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        className="fixed inset-0 z-[400] flex flex-col justify-between select-none bg-[var(--bg-main)]/95 backdrop-blur-md"
        style={{
          overscrollBehavior: 'contain',
          touchAction: scale > 1 ? 'none' : 'pan-y',
        }}
        onClick={(e) => {
          if (e.target === containerRef.current || (e.target as HTMLElement).id === 'lightbox-backdrop') {
            closeLightbox();
          }
        }}
      >
        {/* Top Control Bar */}
        <div
          className="w-full flex items-center justify-between px-3 sm:px-6 py-3 z-10 shrink-0 border-b border-token bg-[var(--bg-sidebar)]/85"
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top, 0px))' }}
        >
          {/* Left info */}
          <div className="flex items-center gap-2 max-w-[55%] min-w-0">
            <span
              className="text-xs font-semibold text-secondary truncate tracking-tight select-text"
              title={decodedFilename || imageAlt || canonicalSrc}
            >
              {imageAlt || decodedFilename || 'Image'}
            </span>
            <span className="text-[10px] font-mono text-cyan-400 bg-cyan-500/10 px-1.5 py-0.5 rounded border border-cyan-500/25 shrink-0">
              {Math.round(scale * 100)}%
            </span>
          </div>

          {/* Right actions */}
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label={t('lightboxZoomIn')}
              title={t('lightboxZoomIn')}
              className="p-2 rounded-xl surface-card hover:surface-card-hover text-primary transition-colors cursor-pointer border border-token active:scale-95"
            >
              <ZoomIn size={18} />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label={t('lightboxZoomOut')}
              title={t('lightboxZoomOut')}
              className="p-2 rounded-xl surface-card hover:surface-card-hover text-primary transition-colors cursor-pointer border border-token active:scale-95"
            >
              <ZoomOut size={18} />
            </button>
            <button
              type="button"
              onClick={handleResetZoom}
              aria-label={t('lightboxResetZoom')}
              title={t('lightboxResetZoom')}
              className="p-2 rounded-xl surface-card hover:surface-card-hover text-primary transition-colors cursor-pointer border border-token active:scale-95"
            >
              <RotateCcw size={18} />
            </button>
            <button
              type="button"
              onClick={handleCopyLink}
              aria-label={copied ? t('lightboxUrlCopied') : t('lightboxCopyUrl')}
              title={copied ? t('lightboxUrlCopied') : t('lightboxCopyUrl')}
              className="p-2 rounded-xl surface-card hover:surface-card-hover text-primary transition-colors cursor-pointer border border-token active:scale-95"
            >
              {copied ? <Check size={18} className="text-green-400" /> : <Copy size={18} />}
            </button>
            {isSafeImageUrl(canonicalSrc || imageSrc) && (
              <a
                href={canonicalSrc || imageSrc}
                download={decodedFilename || undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={t('lightboxDownloadImage')}
                title={t('lightboxDownloadImage')}
                className="p-2 rounded-xl surface-card hover:surface-card-hover text-primary transition-colors cursor-pointer border border-token active:scale-95"
              >
                <Download size={18} />
              </a>
            )}
            <button
              type="button"
              onClick={closeLightbox}
              aria-label={t('lightboxClose')}
              title={t('lightboxClose')}
              className="p-2 rounded-xl bg-red-600/85 hover:bg-red-500 text-on-accent transition-colors cursor-pointer border border-red-500/40 active:scale-95 ml-1"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Central Viewport */}
        <div
          id="lightbox-backdrop"
          ref={containerRef}
          onWheel={handleWheel}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          className="flex-1 w-full h-full flex items-center justify-center overflow-hidden relative"
          style={{ cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'zoom-out' }}
        >
          <m.img
            src={displaySrc || imageSrc}
            alt={imageAlt || 'Expanded Image'}
            draggable={false}
            onClick={handleDoubleTap}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
              transition: isDragging ? 'none' : 'transform 0.15s ease-out',
              maxWidth: '92vw',
              maxHeight: '82vh',
              objectFit: 'contain',
              userSelect: 'none',
              WebkitUserSelect: 'none',
            }}
            className="rounded-lg shadow-2xl pointer-events-auto"
          />
        </div>

        {/* Bottom Full Selectable URL & Caption Bar */}
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full py-2 px-3 sm:px-6 bg-[var(--bg-sidebar)]/90 border-t border-token shrink-0 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-secondary"
          style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
        >
          {imageAlt && (
            <div className="text-primary font-medium truncate max-w-full sm:max-w-[30%] select-text">
              {imageAlt}
            </div>
          )}
          <div className="flex items-center gap-2 w-full sm:flex-1 min-w-0 justify-center sm:justify-end">
            <code
              className="text-[11px] font-mono text-cyan-400 bg-[var(--bg-input)] border border-token rounded-lg px-2.5 py-1 break-all select-text max-h-24 overflow-y-auto flex-1 min-w-0"
              title={canonicalSrc}
            >
              {canonicalSrc}
            </code>
            <button
              type="button"
              onClick={handleCopyLink}
              className="px-2.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-400 border border-cyan-500/35 text-[11px] font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              title={copied ? t('lightboxUrlCopied') : t('lightboxCopyUrl')}
            >
              {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
              <span>{copied ? t('lightboxUrlCopied') : t('lightboxCopyUrl')}</span>
            </button>
          </div>
        </div>
      </m.div>
    </AnimatePresence>
  );
};
