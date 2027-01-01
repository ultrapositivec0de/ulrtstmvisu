import React, { useRef, useState, useEffect, useCallback } from 'react';
import { RefreshCw, Image as ImageIcon, Send, X, Quote as QuoteIcon } from 'lucide-react';
import { type TranslationKey } from '../../locales';
import { useTranslation } from '../../hooks/useTranslation';
import { CommentComposerToolbar } from './CommentComposerToolbar';
import {
  mergeDraftWithAutoQuote,
  stripQuoteFromDraft,
} from '../../utils/reader/quoteFormatting';

export const STORAGE_KEY_DRAFTS = "steem_reader_drafts_v1";

export interface ReplyBoxProps {
  id?: string;
  value: string;
  onChange: (val: string) => void;
  onSend: (val: string) => Promise<void>;
  onCancel: () => void;
  placeholder?: string;
  draftKey?: string;
  onUploadImage?: (file: File) => Promise<string>;
  t?: (k: TranslationKey) => string;
  /** Disable auto-focus on mobile passive selection so the keyboard doesn't steal focus */
  autoFocus?: boolean;
  /** Render the unified formatting & selection toolbar (defaults to true) */
  showToolbar?: boolean;
  /** Optional preview state controlled by parent or internal toggle */
  showPreview?: boolean;
  onTogglePreview?: () => void;
  /** Optional HTML renderer for built-in preview mode */
  renderPreview?: (body: string) => string;
  /** Optional auto-inserted quote text that can be dismissed in 1 click */
  autoQuoteText?: string;
  onClearAutoQuote?: () => void;
}

const MAX_UNDO_STEPS = 40;

export const ReplyBox: React.FC<ReplyBoxProps> = React.memo(({
  id,
  value,
  onChange,
  onSend,
  onCancel,
  placeholder,
  draftKey,
  onUploadImage,
  t,
  autoFocus = true,
  showToolbar = true,
  showPreview: controlledShowPreview,
  onTogglePreview,
  renderPreview,
  autoQuoteText,
  onClearAutoQuote,
}) => {
  const { t: translate } = useTranslation();
  const loc = useCallback((k: TranslationKey) => (t ? t(k) : translate(k)), [t, translate]);
  const resolvedPlaceholder = placeholder || loc("yourReplyPlaceholder");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [internalPreview, setInternalPreview] = useState(false);
  const [undoStack, setUndoStack] = useState<string[]>([]);
  const lastUndoPushRef = useRef<number>(0);

  const isPreview = controlledShowPreview !== undefined ? controlledShowPreview : internalPreview;
  const handleTogglePreview = onTogglePreview ?? (renderPreview ? () => setInternalPreview((p) => !p) : undefined);

  const pushUndo = useCallback((prevValue: string, force = false) => {
    const now = Date.now();
    if (!force && now - lastUndoPushRef.current < 450) return;
    lastUndoPushRef.current = now;
    setUndoStack((prev) => {
      if (prev.length > 0 && prev[prev.length - 1] === prevValue) return prev;
      const next = [...prev, prevValue];
      return next.length > MAX_UNDO_STEPS ? next.slice(next.length - MAX_UNDO_STEPS) : next;
    });
  }, []);

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      onChange(previous);
      setTimeout(() => {
        const ta = textareaRef.current;
        if (ta) {
          ta.focus({ preventScroll: true });
          const pos = previous.length;
          ta.setSelectionRange(pos, pos);
        }
      }, 0);
      return prev.slice(0, -1);
    });
  }, [onChange]);

  const handleToolbarApply = useCallback((nextValue: string, selStart: number, selEnd: number) => {
    pushUndo(value, true);
    onChange(nextValue);
    setTimeout(() => {
      const ta = textareaRef.current;
      if (ta) {
        ta.focus({ preventScroll: true });
        ta.setSelectionRange(selStart, selEnd);
      }
    }, 0);
  }, [value, onChange, pushUndo]);

  const loadedDraftKey = useRef<string | null>(null);
  useEffect(() => {
    if (draftKey && loadedDraftKey.current !== draftKey) {
      loadedDraftKey.current = draftKey;
      try {
        const saved = localStorage.getItem(STORAGE_KEY_DRAFTS);
        if (saved) {
          const drafts = JSON.parse(saved);
          const savedDraft = typeof drafts[draftKey] === 'string' ? drafts[draftKey] : '';
          if (savedDraft) {
            if (!value) {
              onChange(savedDraft);
            } else if (autoQuoteText) {
              const merged = mergeDraftWithAutoQuote(savedDraft, value, autoQuoteText);
              if (merged !== value) {
                onChange(merged);
              }
            }
          }
        }
      } catch (e) {
        console.warn("Failed to read draft:", e);
      }
    }
  }, [draftKey, onChange, value, autoQuoteText]);

  useEffect(() => {
    if (draftKey) {
      try {
        const saved = localStorage.getItem(STORAGE_KEY_DRAFTS);
        const drafts = saved ? JSON.parse(saved) : {};
        if (value) {
          drafts[draftKey] = value;
        } else {
          delete drafts[draftKey];
        }
        localStorage.setItem(STORAGE_KEY_DRAFTS, JSON.stringify(drafts));
      } catch (e) {
        console.warn("Failed to save draft:", e);
      }
    }
  }, [value, draftKey]);

  const handleSend = async () => {
    if (!value.trim()) return;
    setSending(true);
    try {
      await onSend(value);
      onChange(""); // Clear after success
      setUndoStack([]);
      if (draftKey) {
        try {
          const saved = localStorage.getItem(STORAGE_KEY_DRAFTS);
          if (saved) {
            const drafts = JSON.parse(saved);
            delete drafts[draftKey];
            localStorage.setItem(STORAGE_KEY_DRAFTS, JSON.stringify(drafts));
          }
        } catch {
          /* ignore */
        }
      }
    } finally {
      setSending(false);
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUploadImage) {
      setUploading(true);
      try {
        const url = await onUploadImage(file);
        pushUndo(value, true);
        onChange(
          value +
            (value.endsWith("\n") || !value ? "" : "\n") +
            `![${file.name}](${url})\n`,
        );
      } catch (err) {
        console.error("Upload fail:", err);
      } finally {
        setUploading(false);
        e.target.value = "";
      }
    }
  };

  const handleClearQuote = () => {
    if (!autoQuoteText) return;
    pushUndo(value, true);
    const cleaned = stripQuoteFromDraft(value, autoQuoteText);
    onChange(cleaned);
    onClearAutoQuote?.();
    setTimeout(() => {
      textareaRef.current?.focus({ preventScroll: true });
    }, 0);
  };

  return (
    <div className="space-y-2 relative">
      {(sending || uploading) && (
        <div className="absolute inset-0 z-10 bg-[var(--modal-bg)]/80 flex items-center justify-center rounded-lg">
          <RefreshCw size={24} className="text-[var(--accent-hex)] animate-spin" />
        </div>
      )}

      {autoQuoteText && (
        <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--accent-hex)]/10 border border-[var(--accent-hex)]/30 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0 text-[var(--accent-hex)]">
            <QuoteIcon size={13} className="shrink-0" />
            <span className="font-semibold shrink-0">{loc('quoteInsertedLabel')}:</span>
            <span className="truncate text-[var(--text-muted)]">
              {autoQuoteText.replace(/\s+/g, ' ')}
            </span>
          </div>
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={handleClearQuote}
            className="shrink-0 inline-flex items-center gap-1 px-2 py-1 min-h-[32px] sm:min-h-0 rounded-md text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
            title={loc('removeQuote')}
            aria-label={loc('removeQuote')}
          >
            <X size={13} />
            <span className="text-[10px] font-medium">{loc('removeQuote')}</span>
          </button>
        </div>
      )}

      {showToolbar && (
        <CommentComposerToolbar
          textareaRef={textareaRef}
          value={value}
          onApplyChange={handleToolbarApply}
          onUndo={handleUndo}
          canUndo={undoStack.length > 0}
          onTriggerImageUpload={onUploadImage ? () => fileInputRef.current?.click() : undefined}
          showPreview={isPreview}
          onTogglePreview={handleTogglePreview}
          disabled={sending || uploading}
          t={loc}
        />
      )}

      {isPreview && renderPreview ? (
        <div
          className="p-3.5 bg-[var(--bg-main)] rounded-lg border border-[var(--border-color)] text-xs sm:text-[13px] markdown-body min-h-[96px] max-h-[38vh] overflow-y-auto custom-scrollbar"
          dangerouslySetInnerHTML={{ __html: renderPreview(value) }}
        />
      ) : (
        <textarea
          autoFocus={autoFocus}
          ref={textareaRef}
          id={id}
          value={value || ""}
          onChange={(e) => {
            pushUndo(value, false);
            onChange(e.target.value || "");
            const target = e.target as HTMLTextAreaElement;
            if (target.scrollHeight < 180) {
              target.style.height = "inherit";
              target.style.height = `${target.scrollHeight}px`;
            }
          }}
          rows={3}
          className="w-full bg-[var(--bg-main)] text-[var(--text-main)] border border-[var(--border-color)] rounded-lg p-2.5 sm:p-3 text-xs sm:text-[13px] min-h-[76px] sm:min-h-[110px] max-h-[32vh] sm:max-h-[45vh] outline-none focus:ring-1 focus:ring-[var(--accent-hex)] resize-none font-sans overflow-y-auto transition-all custom-scrollbar"
          placeholder={resolvedPlaceholder}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && !sending && value.trim()) {
              e.preventDefault();
              handleSend();
            } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey && undoStack.length > 0) {
              e.preventDefault();
              handleUndo();
            }
          }}
        />
      )}

      {onUploadImage && (
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleFileSelect}
          disabled={uploading || sending}
        />
      )}

      <div className="flex flex-wrap justify-between items-center gap-2">
        <div className="flex items-center gap-2 sm:gap-3 shrink-0 overflow-x-auto no-scrollbar">
          {onUploadImage && (
            <button
              type="button"
              disabled={uploading || sending}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => fileInputRef.current?.click()}
              className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--accent-hex)] flex items-center gap-1.5 transition-colors px-2.5 py-1.5 min-h-[40px] sm:min-h-0 rounded-md bg-[var(--bg-main)] border border-[var(--border-color)]"
            >
              <ImageIcon size={16} />
              <span className="text-[11px] font-medium">{loc("image")}</span>
            </button>
          )}
          <span className="text-[10px] text-[var(--text-muted)] leading-none hidden sm:inline">
            {loc("ctrlEnterToSend")}
          </span>
        </div>
        <div className="flex justify-end items-center gap-2 ml-auto">
          {!sending && !uploading && (
            <button
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={(e) => {
                e.stopPropagation();
                onCancel();
              }}
              className="px-3 py-1.5 min-h-[40px] sm:min-h-0 rounded-lg text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-main)] border border-transparent hover:border-[var(--border-color)] transition-colors cursor-pointer"
            >
              {loc("cancel")}
            </button>
          )}
          <button
            type="button"
            disabled={sending || uploading || !value.trim()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={(e) => {
              e.stopPropagation();
              handleSend();
            }}
            className="btn-primary px-4 py-1.5 min-h-[40px] sm:min-h-0 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            {sending ? (
              <RefreshCw size={15} className="animate-spin" />
            ) : (
              <Send size={15} />
            )}
            <span>{sending ? loc("sending") : loc("send")}</span>
          </button>
        </div>
      </div>
    </div>
  );
});

ReplyBox.displayName = 'ReplyBox';
export default ReplyBox;
