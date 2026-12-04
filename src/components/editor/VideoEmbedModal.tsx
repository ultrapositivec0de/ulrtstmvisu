import React, { useMemo, useState, useEffect } from 'react';
import { Video, Link as LinkIcon, Eye, EyeOff, CheckCircle2, AlertCircle, ExternalLink } from 'lucide-react';
import { BaseModal } from '../modals/BaseModal';
import { cn } from '../../lib/utils';
import { buildVideoEmbedMarkup, parseVideoEmbedUrl } from '../../utils/videoEmbedParser';

const STORAGE_KEY_VIDEO_PREVIEW = 'steem_video_embed_preview';

export interface VideoEmbedModalProps {
  isOpen: boolean;
  onClose: () => void;
  insertAtCursor: (text: string, selectionMode?: 'end' | 'select') => void;
  notify: (msg: string, type?: 'success' | 'error' | 'loading') => void;
  t: (key: any) => string;
}

export const VideoEmbedModal: React.FC<VideoEmbedModalProps> = ({
  isOpen,
  onClose,
  insertAtCursor,
  notify,
  t,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [includePreview, setIncludePreview] = useState<boolean>(() => {
    if (typeof localStorage === 'undefined') return true;
    return localStorage.getItem(STORAGE_KEY_VIDEO_PREVIEW) !== 'false';
  });

  useEffect(() => {
    if (!isOpen) {
      setUrlInput('');
      setCustomTitle('');
    }
  }, [isOpen]);

  const handleTogglePreview = (next: boolean) => {
    setIncludePreview(next);
    try {
      localStorage.setItem(STORAGE_KEY_VIDEO_PREVIEW, String(next));
    } catch {
      // ignore storage failure
    }
  };

  const parsed = useMemo(() => parseVideoEmbedUrl(urlInput), [urlInput]);

  const bannerLabel = useMemo(() => {
    if (!parsed) return '';
    return parsed.provider === 'youtube'
      ? t('videoBannerYouTube')
      : t('videoBanner3Speak');
  }, [parsed, t]);

  const generatedMarkup = useMemo(() => {
    if (!parsed) return '';
    return buildVideoEmbedMarkup({
      parsed,
      customTitle,
      includePreview,
      bannerLabel,
      watchActionLabel: t('videoWatchOnlineBtn'),
    });
  }, [parsed, customTitle, includePreview, bannerLabel, t]);

  const handleInsert = () => {
    if (!parsed || !generatedMarkup) return;
    insertAtCursor(generatedMarkup);
    notify(t('videoInsertedNotify'), 'success');
    onClose();
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      size="md"
      icon={Video}
      title={t('videoEmbedTitle')}
      modalKey="modal-video-embed"
      bodyClassName="p-5 sm:p-6 space-y-4"
      footer={
        <div className="p-4 sm:p-5 bg-[var(--bg-main)]/40 border-t border-[var(--border-color)] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary px-4 py-2 text-xs"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            disabled={!parsed}
            onClick={handleInsert}
            className="btn-primary px-4 py-2 text-xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Video size={15} />
            {t('videoInsertBtn')}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            {t('videoUrlLabel')}
          </label>
          <div className="relative flex items-center">
            <LinkIcon size={15} className="absolute left-3 text-[var(--text-muted)] pointer-events-none" />
            <input
              type="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=... | https://3speak.tv/watch?v=user/permlink"
              className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--accent)] rounded-xl pl-9 pr-3 py-2.5 text-xs text-[var(--text-main)] outline-none transition-colors"
              autoFocus
            />
          </div>
          {urlInput.trim().length > 0 && (
            <div className="mt-1.5 flex items-center gap-1.5 text-[11px]">
              {parsed ? (
                <>
                  <CheckCircle2 size={13} className="text-emerald-400 shrink-0" />
                  <span className="text-emerald-400 font-medium">
                    {parsed.provider === 'youtube' ? 'YouTube' : '3Speak'} · {parsed.videoId}
                  </span>
                </>
              ) : (
                <>
                  <AlertCircle size={13} className="text-rose-400 shrink-0" />
                  <span className="text-rose-400">{t('videoUrlInvalidHint')}</span>
                </>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            {t('videoTitleOptionalLabel')}
          </label>
          <input
            type="text"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            placeholder={t('videoTitlePlaceholder')}
            className="w-full bg-[var(--bg-input)] border border-[var(--border-color)] focus:border-[var(--accent)] rounded-xl px-3 py-2 text-xs text-[var(--text-main)] outline-none transition-colors"
          />
        </div>

        <label className="flex items-start gap-3 p-3 rounded-xl bg-[var(--bg-main)]/50 border border-[var(--border-color)] cursor-pointer hover:border-[var(--accent)]/40 transition-colors">
          <input
            type="checkbox"
            checked={includePreview}
            onChange={(e) => handleTogglePreview(e.target.checked)}
            className="mt-0.5 accent-[var(--accent)] cursor-pointer"
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[var(--text-main)]">
              {includePreview ? <Eye size={14} className="text-[var(--accent)]" /> : <EyeOff size={14} className="text-[var(--text-muted)]" />}
              <span>{t('videoIncludePreviewToggle')}</span>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] leading-snug">
              {includePreview ? t('videoIncludePreviewOnDesc') : t('videoIncludePreviewOffDesc')}
            </p>
          </div>
        </label>

        {parsed && (
          <div className="p-3.5 rounded-xl bg-[var(--bg-card)] border border-[var(--border-color)] space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('preview')}
            </div>

            {includePreview ? (
              <div className="space-y-2">
                <div className="relative rounded-lg overflow-hidden border border-[var(--border-color)] bg-[var(--bg-main)] aspect-video flex items-center justify-center">
                  <img
                    src={parsed.previewImageUrl}
                    alt={customTitle.trim() || parsed.provider}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                {customTitle.trim() && (
                  <p className="text-xs font-semibold text-[var(--text-main)]">{customTitle.trim()}</p>
                )}
                <p className="text-[11px] text-[var(--accent)] truncate">{parsed.canonicalWatchUrl}</p>
              </div>
            ) : (
              <div className={cn(
                'p-3 rounded-lg border border-[var(--border-color)] bg-[var(--bg-main)]/70 space-y-1'
              )}>
                <div className="text-xs font-bold text-[var(--text-main)] flex items-center gap-1.5">
                  <Video size={14} className="text-[var(--accent)] shrink-0" />
                  <span>{bannerLabel}</span>
                </div>
                {customTitle.trim() && (
                  <div className="text-xs text-[var(--text-main)]/90 font-medium">
                    {customTitle.trim()}
                  </div>
                )}
                <div className="text-[11px] text-[var(--accent)] flex items-center gap-1 truncate">
                  <ExternalLink size={12} className="shrink-0" />
                  <span className="truncate">{parsed.canonicalWatchUrl}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </BaseModal>
  );
};
