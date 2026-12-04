import React, { useEffect, useState, useCallback } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  BatteryCharging,
  CalendarClock,
  Image as ImageIcon,
  Link2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
} from 'lucide-react';
import { cn } from '../../../lib/utils';
import {
  estimateAccountRcPreflight,
  formatRecoveryDuration,
  type RcPreflightEstimate,
} from '../../../services/steem/rcService';
import {
  probeImageUrl,
  type ImageProbeItem,
  type PostPreflightSummary,
} from '../../../services/steem/postInspectorService';

export interface PublishChecklistCardProps {
  activeUser: string;
  pubTitle: string;
  pubTags: string;
  contentForPublish: string;
  preflight: PostPreflightSummary;
  onScheduleAtRecovery: (dateTimeLocal: string) => void;
  t: (key: any) => string;
}

export const PublishChecklistCard: React.FC<PublishChecklistCardProps> = ({
  activeUser,
  pubTitle,
  pubTags,
  contentForPublish,
  preflight,
  onScheduleAtRecovery,
  t,
}) => {
  const [rcEstimate, setRcEstimate] = useState<RcPreflightEstimate | null>(null);
  const [loadingRc, setLoadingRc] = useState(false);
  const [imageProbes, setImageProbes] = useState<Record<string, ImageProbeItem>>({});
  const [isProbingImages, setIsProbingImages] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);

  const loadRcEstimate = useCallback(async (force = false) => {
    const cleanUser = (activeUser || '').trim().replace(/^@/, '');
    if (!cleanUser) {
      setRcEstimate(null);
      return;
    }
    setLoadingRc(true);
    try {
      const est = await estimateAccountRcPreflight({
        account: cleanUser,
        body: contentForPublish,
        title: pubTitle,
        tags: pubTags,
        kind: 'post',
        forceRefresh: force,
      });
      setRcEstimate(est);
    } finally {
      setLoadingRc(false);
    }
  }, [activeUser, contentForPublish, pubTitle, pubTags]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadRcEstimate(false);
    }, 220);
    return () => clearTimeout(timer);
  }, [loadRcEstimate]);

  const runImageProbes = useCallback(async () => {
    if (preflight.images.length === 0) {
      setImageProbes({});
      return;
    }
    setIsProbingImages(true);
    const pendingMap: Record<string, ImageProbeItem> = {};
    preflight.images.forEach((url) => {
      pendingMap[url] = { url, status: 'pending' };
    });
    setImageProbes(pendingMap);

    const results = await Promise.all(preflight.images.map((url) => probeImageUrl(url)));
    const finalMap: Record<string, ImageProbeItem> = {};
    results.forEach((item) => {
      finalMap[item.url] = item;
    });
    setImageProbes(finalMap);
    setIsProbingImages(false);
  }, [preflight.images]);

  useEffect(() => {
    if (preflight.images.length > 0 && preflight.images.length <= 8) {
      void runImageProbes();
    } else {
      setImageProbes({});
    }
  }, [runImageProbes, preflight.images.length]);

  const brokenImages = Object.values(imageProbes).filter((p) => p.status === 'broken');
  const lowRc = Boolean(rcEstimate && !rcEstimate.hasEnoughRc);
  const hasAnyAlert =
    preflight.hasBlockingErrors ||
    preflight.hasWarnings ||
    brokenImages.length > 0 ||
    lowRc;

  useEffect(() => {
    if (preflight.hasBlockingErrors || lowRc || brokenImages.length > 0) {
      setIsExpanded(true);
    }
  }, [preflight.hasBlockingErrors, lowRc, brokenImages.length]);

  const durationText = rcEstimate
    ? formatRecoveryDuration(rcEstimate.secondsToRecover, {
        d: t('scheduleDaysShort'),
        h: t('scheduleHoursShort'),
        m: t('scheduleMinsShort'),
      })
    : '';

  return (
    <div
      className={cn(
        'rounded-xl border p-3.5 space-y-2.5 transition-colors',
        preflight.hasBlockingErrors || lowRc
          ? 'bg-rose-500/5 border-rose-500/30'
          : preflight.hasWarnings || brokenImages.length > 0
            ? 'bg-amber-500/5 border-amber-500/30'
            : 'bg-[var(--bg-main)]/40 border-[var(--border-color)]'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer"
        >
          <ShieldCheck
            size={16}
            className={cn(
              'shrink-0',
              preflight.hasBlockingErrors || lowRc
                ? 'text-rose-400'
                : hasAnyAlert
                  ? 'text-amber-400'
                  : 'text-emerald-400'
            )}
          />
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-main)] truncate">
            {t('preflightTitle')}
          </span>
          {rcEstimate && (
            <span
              className={cn(
                'text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-full border shrink-0',
                lowRc
                  ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
                  : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
              )}
            >
              RC {rcEstimate.currentRcPct.toFixed(1)}%
            </span>
          )}
          {isExpanded ? (
            <ChevronUp size={14} className="text-[var(--text-muted)] shrink-0 ml-auto" />
          ) : (
            <ChevronDown size={14} className="text-[var(--text-muted)] shrink-0 ml-auto" />
          )}
        </button>
      </div>

      {/* Low RC blocking/scheduling banner */}
      {rcEstimate && lowRc && (
        <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2">
          <div className="flex items-start gap-2 text-xs text-rose-300 font-semibold leading-snug">
            <BatteryCharging size={16} className="text-rose-400 shrink-0 mt-0.5" />
            <div>
              <div>{t('rcInsufficientTitle')}</div>
              <div className="text-[11px] font-normal opacity-90 mt-0.5">
                {rcEstimate.exceedsMaxRc
                  ? t('rcExceedsMaxCap')
                  : t('rcRecoveryHint')
                      .replace('{current}', rcEstimate.currentRcPct.toFixed(1))
                      .replace('{cost}', rcEstimate.estimatedCostPct.toFixed(1))
                      .replace('{time}', durationText)}
              </div>
            </div>
          </div>
          {!rcEstimate.exceedsMaxRc && rcEstimate.secondsToRecover > 0 && (
            <button
              type="button"
              onClick={() => onScheduleAtRecovery(rcEstimate.recoveryDateTimeLocal)}
              className="w-full py-2 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-[11px] font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <CalendarClock size={14} />
              <span>{t('scheduleAtRcRecoveryBtn').replace('{time}', durationText)}</span>
            </button>
          )}
        </div>
      )}

      {isExpanded && (
        <div className="space-y-2 pt-1 border-t border-[var(--border-color)]/60 text-[11px]">
          {/* RC status row */}
          {activeUser ? (
            <div className="flex items-center justify-between gap-2 text-[var(--text-muted)]">
              <div className="flex items-center gap-1.5 min-w-0">
                <BatteryCharging
                  size={14}
                  className={cn(
                    'shrink-0',
                    lowRc ? 'text-rose-400' : 'text-emerald-400'
                  )}
                />
                <span className="truncate">
                  {t('rcStatusLine')
                    .replace('{pct}', rcEstimate ? rcEstimate.currentRcPct.toFixed(1) : '--')
                    .replace('{cost}', rcEstimate ? rcEstimate.estimatedCostPct.toFixed(2) : '--')}
                </span>
              </div>
              <button
                type="button"
                onClick={() => void loadRcEstimate(true)}
                className="p-1 hover:bg-[var(--bg-card)] rounded-md text-[var(--text-muted)] hover:text-[var(--accent)] cursor-pointer"
                title={t('refresh')}
              >
                <RefreshCw size={12} className={cn(loadingRc && 'animate-spin')} />
              </button>
            </div>
          ) : null}

          {/* Title & Body Guard */}
          <div className="flex items-center gap-1.5">
            {preflight.hasTitle && preflight.hasBody ? (
              <CheckCircle2 size={14} className="text-emerald-400 shrink-0" />
            ) : (
              <XCircle size={14} className="text-rose-400 shrink-0" />
            )}
            <span
              className={cn(
                preflight.hasTitle && preflight.hasBody
                  ? 'text-[var(--text-muted)]'
                  : 'text-rose-400 font-semibold'
              )}
            >
              {!preflight.hasTitle
                ? t('preflightMissingTitle')
                : !preflight.hasBody
                  ? t('preflightMissingBody')
                  : t('preflightContentOk')}
            </span>
          </div>

          {/* Tags Check */}
          <div className="flex items-start gap-1.5">
            {preflight.tagValidation.valid && preflight.tagValidation.duplicateTags.length === 0 ? (
              <CheckCircle2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
            ) : !preflight.tagValidation.valid ? (
              <XCircle size={14} className="text-rose-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
            )}
            <div className="min-w-0 space-y-0.5">
              {preflight.tagValidation.valid ? (
                <span className="text-[var(--text-muted)]">
                  {t('preflightTagsOk').replace('{count}', String(preflight.tagValidation.tags.length))}
                </span>
              ) : (
                <span className="text-rose-400 font-semibold block">
                  {preflight.tagValidation.missingTags
                    ? t('preflightTagsMissing')
                    : preflight.tagValidation.tooManyTags
                      ? t('preflightTagsTooMany').replace('{count}', String(preflight.tagValidation.tags.length))
                      : t('preflightTagsInvalid').replace(
                          '{tags}',
                          Array.from(
                            new Set([
                              ...preflight.tagValidation.invalidTags,
                              ...preflight.tagValidation.uppercaseTags,
                            ])
                          ).join(', ')
                        )}
                </span>
              )}
              {preflight.tagValidation.duplicateTags.length > 0 && (
                <span className="text-amber-400 block">
                  {t('preflightTagsDuplicates').replace(
                    '{tags}',
                    preflight.tagValidation.duplicateTags.join(', ')
                  )}
                </span>
              )}
            </div>
          </div>

          {/* Cover / Images Check */}
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-1.5 min-w-0">
              {!preflight.hasCoverImage || brokenImages.length > 0 ? (
                <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <ImageIcon size={14} className="text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                {!preflight.hasCoverImage ? (
                  <span className="text-amber-400">{t('preflightNoCoverWarn')}</span>
                ) : brokenImages.length > 0 ? (
                  <div className="text-rose-400 space-y-0.5">
                    <div className="font-semibold">
                      {t('preflightBrokenImages').replace('{count}', String(brokenImages.length))}
                    </div>
                    {brokenImages.slice(0, 2).map((item) => (
                      <div key={item.url} className="text-[10px] font-mono truncate opacity-85">
                        {item.url}
                      </div>
                    ))}
                  </div>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    {t('preflightImagesOk').replace('{count}', String(preflight.images.length))}
                  </span>
                )}
              </div>
            </div>
            {preflight.images.length > 0 && (
              <button
                type="button"
                disabled={isProbingImages}
                onClick={() => void runImageProbes()}
                className="text-[10px] font-bold text-[var(--accent)] hover:underline shrink-0 cursor-pointer disabled:opacity-50"
              >
                {isProbingImages ? '...' : t('preflightProbeImagesBtn')}
              </button>
            )}
          </div>

          {/* External Links Check */}
          {preflight.links.length > 0 && (
            <div className="flex items-start gap-1.5">
              {preflight.invalidLinks.length > 0 ? (
                <XCircle size={14} className="text-rose-400 shrink-0 mt-0.5" />
              ) : preflight.httpLinks.length > 0 ? (
                <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <Link2 size={14} className="text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                {preflight.invalidLinks.length > 0 ? (
                  <span className="text-rose-400 font-semibold">
                    {t('preflightInvalidLinks').replace('{count}', String(preflight.invalidLinks.length))}
                  </span>
                ) : preflight.httpLinks.length > 0 ? (
                  <span className="text-amber-400">
                    {t('preflightHttpLinksWarn').replace('{count}', String(preflight.httpLinks.length))}
                  </span>
                ) : (
                  <span className="text-[var(--text-muted)]">
                    {t('preflightLinksOk').replace('{count}', String(preflight.links.length))}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
