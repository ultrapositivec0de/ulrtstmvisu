import React, { useEffect, useMemo, useState } from 'react';
import {
  FileWarning,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import { BaseModal } from '../modals/BaseModal';
import { useEditorStore } from '../../store';
import { getTranslation, type TranslationKey } from '../../locales';
import { useImageFormatGuardStore } from '../../store/imageFormatGuardStore';
import {
  batchConvertImages,
  formatBytes,
  type ConvertibleTargetFormat,
} from '../../services/media/imageFormatGuard';
import { cn } from '../../lib/utils';

const FORMAT_OPTIONS: Array<{ mime: ConvertibleTargetFormat; label: string; ext: string }> = [
  { mime: 'image/webp', label: 'WebP', ext: '.webp' },
  { mime: 'image/jpeg', label: 'JPEG', ext: '.jpg' },
  { mime: 'image/png', label: 'PNG', ext: '.png' },
];

export const ImageFormatGuardModal: React.FC = () => {
  const isOpen = useImageFormatGuardStore((s) => s.isOpen);
  const inspections = useImageFormatGuardStore((s) => s.inspections);
  const finishGuard = useImageFormatGuardStore((s) => s.finishGuard);

  const currentLang = useEditorStore((s) => s.currentLang);
  const t = (key: TranslationKey) => getTranslation(currentLang, key);

  const [targetMime, setTargetMime] = useState<ConvertibleTargetFormat>('image/webp');
  const [compressAllFiles, setCompressAllFiles] = useState(false);
  const [qualityPct, setQualityPct] = useState(90);
  const [isConverting, setIsConverting] = useState(false);
  const [progressText, setProgressText] = useState('');
  const [conversionErrors, setConversionErrors] = useState<Array<{ name: string; error: string }>>([]);

  useEffect(() => {
    if (!isOpen) return;
    setIsConverting(false);
    setProgressText('');
    setConversionErrors([]);
    const hasAlpha = inspections.some(
      (i) =>
        i.status !== 'ok' &&
        (i.detectedMime === 'image/png' || i.detectedMime === 'image/svg+xml' || i.filenameExt === 'svg')
    );
    setTargetMime(hasAlpha ? 'image/png' : 'image/webp');
    setCompressAllFiles(false);
    setQualityPct(90);
  }, [isOpen, inspections]);

  const issueItems = useMemo(
    () => inspections.filter((item) => item.status !== 'ok'),
    [inspections]
  );

  const targetCount = compressAllFiles ? inspections.length : issueItems.length;

  const handleCancel = () => {
    if (isConverting) return;
    finishGuard(null);
  };

  const handleUploadOriginals = () => {
    if (isConverting) return;
    finishGuard(inspections.map((item) => item.file));
  };

  const handleConvertAndUpload = async () => {
    if (isConverting) return;
    setIsConverting(true);
    setConversionErrors([]);
    try {
      const result = await batchConvertImages(inspections, {
        targetMime,
        quality: qualityPct / 100,
        compressAllFiles,
        onProgress: (current, total, fileName) => {
          setProgressText(`${current}/${total}: ${fileName}`);
        },
      });
      if (result.failed.length > 0 && result.convertedCount === 0) {
        setConversionErrors(result.failed);
        setIsConverting(false);
        return;
      }
      finishGuard(result.files);
    } catch (err: any) {
      setConversionErrors([{ name: 'Batch', error: err?.message || 'Conversion failed' }]);
      setIsConverting(false);
    }
  };

  const targetExtBadge =
    FORMAT_OPTIONS.find((opt) => opt.mime === targetMime)?.ext.replace('.', '').toUpperCase() || 'WEBP';

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleCancel}
      size="lg"
      priority="critical"
      closeOnBackdropClick={!isConverting}
      title={t('imgGuardTitle')}
      subtitle={t('imgGuardSubtitle')}
      icon={FileWarning}
      bodyClassName="p-4 sm:p-5 space-y-4"
      footer={
        <div className="px-4 sm:px-5 py-3.5 border-t border-[var(--modal-border)] bg-[var(--modal-bg)] flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={isConverting}
            onClick={handleCancel}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-muted)] hover:text-[var(--text-main)] transition-colors cursor-pointer disabled:opacity-50"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            disabled={isConverting}
            onClick={handleUploadOriginals}
            className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--text-main)] hover:bg-[var(--border-color)]/40 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
          >
            <Upload size={14} />
            <span>{t('imgGuardKeepOriginalsBtn')}</span>
          </button>
          <button
            type="button"
            disabled={isConverting}
            onClick={() => void handleConvertAndUpload()}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-[var(--accent)] text-[var(--accent-text)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
          >
            {isConverting ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
            <span>
              {t('imgGuardConvertUploadBtn')
                .replace('{count}', String(targetCount))
                .replace('{format}', targetExtBadge)}
            </span>
          </button>
        </div>
      }
    >
      <div className="p-3 rounded-xl border border-amber-500/30 bg-amber-500/10 text-xs text-amber-300 leading-relaxed">
        {t('imgGuardAcceptedInfo')}
      </div>

      {/* Affected files list */}
      <div className="space-y-2 max-h-48 overflow-y-auto custom-scrollbar pr-1">
        {inspections.map((item) => {
          const isOk = item.status === 'ok';
          const sourceExt = (item.filenameExt || item.detectedMime?.split('/')[1] || '?').toUpperCase();
          return (
            <div
              key={`${item.index}-${item.file.name}`}
              className={cn(
                'flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-xs',
                isOk
                  ? 'bg-[var(--bg-card)]/40 border-[var(--border-color)] text-[var(--text-muted)]'
                  : 'bg-rose-500/5 border-rose-500/30 text-[var(--text-main)]'
              )}
            >
              <div className="min-w-0 flex items-center gap-2">
                {isOk ? (
                  <CheckCircle2 size={15} className="text-emerald-400 shrink-0" />
                ) : (
                  <FileWarning size={15} className="text-amber-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="font-semibold truncate">{item.file.name}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">
                    {formatBytes(item.file.size)}
                    {!isOk && (
                      <>
                        {' · '}
                        {item.reason === 'missingExt'
                          ? t('imgGuardReasonMissingExt')
                          : item.reason === 'mismatchExt'
                            ? t('imgGuardReasonMismatchExt').replace(
                                '{detected}',
                                (item.detectedMime || item.declaredMime || '?').replace('image/', '').toUpperCase()
                              )
                            : t('imgGuardReasonUnsupportedExt')}
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 font-mono text-[10px] font-bold">
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded border',
                    isOk
                      ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                      : 'border-rose-500/30 text-rose-400 bg-rose-500/10'
                  )}
                >
                  {sourceExt}
                </span>
                {(!isOk || compressAllFiles) && (
                  <>
                    <ArrowRight size={12} className="text-[var(--text-muted)]" />
                    <span className="px-1.5 py-0.5 rounded border border-[var(--border-color)] bg-[var(--bg-card)] text-[var(--accent)]">
                      {targetExtBadge}
                    </span>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Format & batch compression controls */}
      <div className="p-3.5 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-card)]/60 space-y-3">
        <div className="space-y-1.5">
          <label className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
            {t('imgGuardTargetFormatLabel')}
          </label>
          <div className="grid grid-cols-3 gap-2">
            {FORMAT_OPTIONS.map((opt) => {
              const active = targetMime === opt.mime;
              return (
                <button
                  key={opt.mime}
                  type="button"
                  disabled={isConverting}
                  onClick={() => setTargetMime(opt.mime)}
                  className={cn(
                    'py-2 px-3 rounded-xl border text-xs font-bold transition-colors cursor-pointer',
                    active
                      ? 'bg-[rgb(var(--accent-color)/0.16)] border-[var(--accent)] text-[var(--text-main)]'
                      : 'bg-[var(--bg-main)]/50 border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-main)]'
                  )}
                >
                  {opt.label} <span className="opacity-70 font-mono text-[10px]">({opt.ext})</span>
                </button>
              );
            })}
          </div>
        </div>

        {targetMime !== 'image/png' && (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)] font-medium">{t('imgGuardQualityLabel')}</span>
              <span className="font-mono font-bold text-[var(--accent)] tabular-nums">{qualityPct}%</span>
            </div>
            <input
              type="range"
              min="60"
              max="96"
              step="2"
              disabled={isConverting}
              value={qualityPct}
              onChange={(e) => setQualityPct(Number(e.target.value))}
              className="w-full accent-[var(--accent)] cursor-pointer"
            />
          </div>
        )}

        {inspections.length > 1 && (
          <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none">
            <input
              type="checkbox"
              disabled={isConverting}
              checked={compressAllFiles}
              onChange={(e) => setCompressAllFiles(e.target.checked)}
              className="mt-0.5 rounded border-[var(--border-color)] accent-[var(--accent)]"
            />
            <span className="text-xs text-[var(--text-main)] leading-snug">
              {t('imgGuardBatchAllCheckbox').replace('{count}', String(inspections.length))}
            </span>
          </label>
        )}

        {isConverting && progressText && (
          <div className="text-xs text-[var(--accent)] font-mono flex items-center gap-2 pt-1">
            <Loader2 size={13} className="animate-spin shrink-0" />
            <span className="truncate">{progressText}</span>
          </div>
        )}

        {conversionErrors.length > 0 && (
          <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 space-y-1">
            <div className="font-bold">{t('imgGuardConvertErrorHint')}</div>
            {conversionErrors.map((err) => (
              <div key={err.name} className="text-[11px] font-mono truncate">
                {err.name}: {err.error}
              </div>
            ))}
          </div>
        )}
      </div>
    </BaseModal>
  );
};
