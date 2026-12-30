import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Bell } from 'lucide-react';
import { SteemNotification } from '../../types';
import { useEditorStore } from '../../store';
import { getTranslation, TranslationKey } from '../../locales';

export interface NotificationToastProps {
  showNotificationPopup: SteemNotification | null;
  setShowNotificationPopup: (notif: SteemNotification | null) => void;
  setActiveView: (view: 'editor' | 'reader') => void;
  setNotifications: React.Dispatch<React.SetStateAction<SteemNotification[]>>;
  setTargetReaderPost: (post: { 
    author: string; 
    permlink: string; 
    commentAuthor?: string; 
    commentPermlink?: string;
  } | null) => void;
}

const MAX_PREVIEW_LENGTH = 120;

function toPlainNotificationPreview(raw: string, maxLen = MAX_PREVIEW_LENGTH): string {
  if (!raw) return '';
  let text = raw
    // Drop script/style blocks completely before stripping remaining tags
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    // Simplify common Markdown tokens for readable toast preview
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~>#]+/g, ' ')
    // Decode common HTML entities after tag stripping (React still escapes on render)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#(?:39|x27);|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length > maxLen) {
    text = text.slice(0, maxLen).trimEnd() + '…';
  }
  return text;
}

export const NotificationToast: React.FC<NotificationToastProps> = React.memo(({
  showNotificationPopup,
  setShowNotificationPopup,
  setActiveView,
  setNotifications,
  setTargetReaderPost,
}) => {
  const currentLang = useEditorStore(s => s.currentLang);
  const t = (key: TranslationKey) => getTranslation(currentLang, key);

  if (!showNotificationPopup) return null;

  const previewText = toPlainNotificationPreview(showNotificationPopup.body || '');

  return (
    <AnimatePresence>
      <motion.div 
        key={showNotificationPopup.id}
        role="status"
        aria-live="polite"
        initial={{ opacity: 0, scale: 0.9, y: 50, x: 50 }}
        animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 50, x: 50 }}
        className="fixed bottom-16 left-4 right-4 sm:bottom-20 sm:left-auto sm:right-6 z-[250] max-w-sm w-auto sm:w-full surface-sidebar border-2 border-lime-500 rounded-3xl p-5 overflow-hidden shadow-2xl"
        style={{
          bottom: 'calc(var(--has-bottom-bar, 0) * 4rem + env(safe-area-inset-bottom, 0px) + 1.25rem)',
        }}
      >
        <div className="absolute top-0 right-0 p-2">
          <button 
            type="button"
            onClick={() => setShowNotificationPopup(null)} 
            className="p-1.5 text-muted-token hover:text-primary transition-colors surface-card rounded-full"
            aria-label={t('closeNotificationAria')}
          >
            <X size={18} />
          </button>
        </div>
        <div className="flex items-start gap-4">
          <div className="p-3 bg-lime-500 text-black rounded-2xl shadow-[0_0_20px_rgba(163,230,53,0.6)] shrink-0">
            <Bell size={22} className="animate-swing" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-[10px] font-black text-lime-400 uppercase tracking-widest mb-1">{t('newReplyLabel')}</p>
            <p className="text-sm font-bold text-primary mb-1 truncate">@{showNotificationPopup.author}</p>
            <p className="text-xs text-muted-token line-clamp-2 break-words italic mb-4 bg-[var(--bg-main)]/50 p-2 rounded-xl border border-subtle-token">
              {previewText}
            </p>
            <div className="flex gap-2">
              <button 
                type="button"
                onClick={() => {
                  setActiveView('reader');
                  setShowNotificationPopup(null);
                  setNotifications(prev => prev.map(n => n.id === showNotificationPopup.id ? { ...n, isRead: true } : n));
                  setTargetReaderPost({ 
                    author: showNotificationPopup.parent_author || showNotificationPopup.author, 
                    permlink: showNotificationPopup.parent_permlink || showNotificationPopup.permlink,
                    commentAuthor: showNotificationPopup.author,
                    commentPermlink: showNotificationPopup.permlink
                  });
                }}
                className="flex-1 py-2.5 bg-lime-500 text-black text-xs font-black rounded-xl hover:bg-lime-400 transition-all active:scale-95 shadow-lg shadow-lime-900/20"
              >
                {t('viewBtn')}
              </button>
              <button 
                type="button"
                onClick={() => setShowNotificationPopup(null)}
                className="px-4 py-2.5 surface-card text-muted-token text-xs font-bold rounded-xl hover:surface-card-hover transition-colors"
              >
                {t('dismissBtn')}
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
});

NotificationToast.displayName = 'NotificationToast';
