import React from 'react';
import {
  Bold,
  Italic,
  Quote as QuoteIcon,
  Code,
  Link as LinkIcon,
  Image as ImageIcon,
  Eye,
  Undo2,
  AlignLeft,
  ChevronLeft,
  ChevronRight,
  Type,
  CheckSquare,
} from 'lucide-react';
import { cn } from '../../lib/utils';
import { type TranslationKey } from '../../locales';
import {
  expandTextareaWordBounds,
  extendTextareaSelectionByWord,
  getTextareaLineBounds,
} from '../../utils/reader/quoteFormatting';

export interface CommentComposerToolbarProps {
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  value: string;
  onApplyChange: (nextValue: string, selStart: number, selEnd: number) => void;
  onUndo?: () => void;
  canUndo?: boolean;
  onTriggerImageUpload?: () => void;
  showPreview?: boolean;
  onTogglePreview?: () => void;
  disabled?: boolean;
  t: (k: TranslationKey) => string;
}

export const CommentComposerToolbar: React.FC<CommentComposerToolbarProps> = ({
  textareaRef,
  value,
  onApplyChange,
  onUndo,
  canUndo = false,
  onTriggerImageUpload,
  showPreview,
  onTogglePreview,
  disabled = false,
  t,
}) => {
  const applyWrap = (before: string, after: string = '', fallbackText = '') => {
    const ta = textareaRef.current;
    const text = ta ? ta.value : value;
    const start = ta ? ta.selectionStart : text.length;
    const end = ta ? ta.selectionEnd : text.length;
    const selected = text.substring(start, end) || fallbackText;
    const replacement = `${before}${selected}${after}`;
    const next = `${text.substring(0, start)}${replacement}${text.substring(end)}`;
    const selStart = start + before.length;
    const selEnd = selStart + selected.length;
    onApplyChange(next, selStart, selEnd);
  };

  const applyQuote = () => {
    const ta = textareaRef.current;
    const text = ta ? ta.value : value;
    const start = ta ? ta.selectionStart : text.length;
    const end = ta ? ta.selectionEnd : text.length;

    if (start === end) {
      const { start: lStart, end: lEnd } = getTextareaLineBounds(text, start, end);
      const line = text.substring(lStart, lEnd);
      const replacement = line.startsWith('> ') ? line.slice(2) : `> ${line}`;
      const delta = replacement.length - line.length;
      const next = `${text.substring(0, lStart)}${replacement}${text.substring(lEnd)}`;
      onApplyChange(next, Math.max(lStart, start + delta), Math.max(lStart, end + delta));
      return;
    }

    const selected = text.substring(start, end);
    const lines = selected.split('\n');
    const allQuoted = lines.every((l) => l.startsWith('> '));
    const transformed = lines
      .map((l) => (allQuoted ? l.slice(2) : `> ${l}`))
      .join('\n');
    const next = `${text.substring(0, start)}${transformed}${text.substring(end)}`;
    onApplyChange(next, start, start + transformed.length);
  };

  const applySelection = (start: number, end: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.focus({ preventScroll: true });
    ta.setSelectionRange(start, end);
  };

  const handleSelectWord = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { start, end } = expandTextareaWordBounds(ta.value, ta.selectionStart);
    applySelection(start, end);
  };

  const handleSelectLine = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { start, end } = getTextareaLineBounds(ta.value, ta.selectionStart, ta.selectionEnd);
    applySelection(start, end);
  };

  const handleExtendWord = (direction: 'backward' | 'forward') => {
    const ta = textareaRef.current;
    if (!ta) return;
    const { start, end } = extendTextareaSelectionByWord(
      ta.value,
      ta.selectionStart,
      ta.selectionEnd,
      direction,
    );
    applySelection(start, end);
  };

  const handleSelectAll = () => {
    const ta = textareaRef.current;
    if (!ta) return;
    applySelection(0, ta.value.length);
  };

  const preventFocusLoss = (e: React.MouseEvent) => e.preventDefault();

  const btnCls =
    'inline-flex items-center justify-center shrink-0 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-main)] hover:bg-[var(--bg-card-hover)]/70 active:scale-95 transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed min-h-[40px] min-w-[40px] sm:min-h-[30px] sm:min-w-[30px] px-1.5';

  return (
    <div
      className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 bg-[var(--bg-main)] border border-[var(--border-color)] rounded-xl"
      role="toolbar"
      aria-label={t('commentToolbarAria')}
    >
      {/* Text formatting group */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => applyWrap('**', '**')}
        className={btnCls}
        title={t('bold')}
        aria-label={t('bold')}
      >
        <Bold size={16} />
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => applyWrap('_', '_')}
        className={btnCls}
        title={t('italic')}
        aria-label={t('italic')}
      >
        <Italic size={16} />
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={applyQuote}
        className={btnCls}
        title={t('quote')}
        aria-label={t('quote')}
      >
        <QuoteIcon size={16} />
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => applyWrap('`', '`')}
        className={btnCls}
        title={t('mobileToolsCodeGroup')}
        aria-label={t('mobileToolsCodeGroup')}
      >
        <Code size={16} />
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => applyWrap('[', '](https://)')}
        className={btnCls}
        title={t('link')}
        aria-label={t('link')}
      >
        <LinkIcon size={16} />
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => {
          if (onTriggerImageUpload) onTriggerImageUpload();
          else applyWrap('![', '](https://)');
        }}
        className={btnCls}
        title={t('image')}
        aria-label={t('image')}
      >
        <ImageIcon size={16} />
      </button>

      {onUndo && (
        <button
          type="button"
          disabled={disabled || !canUndo}
          onMouseDown={preventFocusLoss}
          onClick={onUndo}
          className={btnCls}
          title={t('editorUndo')}
          aria-label={t('editorUndo')}
        >
          <Undo2 size={16} />
        </button>
      )}

      {onTogglePreview && (
        <button
          type="button"
          disabled={disabled}
          onMouseDown={preventFocusLoss}
          onClick={onTogglePreview}
          className={cn(
            btnCls,
            showPreview && 'bg-[var(--accent-hex)]/15 text-[var(--accent-hex)] border border-[var(--accent-hex)]/30',
          )}
          title={t('preview')}
          aria-label={t('preview')}
        >
          <Eye size={16} />
        </button>
      )}

      <div className="w-px h-5 bg-[var(--border-color)] mx-0.5 shrink-0" />

      {/* Selection helpers inside composer (especially helpful on touch screens) */}
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={handleSelectWord}
        className={cn(btnCls, 'gap-1 text-[11px] font-medium whitespace-nowrap px-2')}
        title={t('selWord')}
        aria-label={t('selWord')}
      >
        <Type size={13} />
        <span>{t('selWord')}</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={handleSelectLine}
        className={cn(btnCls, 'gap-1 text-[11px] font-medium whitespace-nowrap px-2')}
        title={t('selLine')}
        aria-label={t('selLine')}
      >
        <AlignLeft size={13} />
        <span>{t('selLine')}</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => handleExtendWord('backward')}
        className={cn(btnCls, 'gap-0.5 text-[11px] font-medium whitespace-nowrap px-2')}
        title={t('extendWordBack')}
        aria-label={t('extendWordBack')}
      >
        <ChevronLeft size={14} />
        <span>+{t('selWord')}</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={() => handleExtendWord('forward')}
        className={cn(btnCls, 'gap-0.5 text-[11px] font-medium whitespace-nowrap px-2')}
        title={t('extendWordForward')}
        aria-label={t('extendWordForward')}
      >
        <span>+{t('selWord')}</span>
        <ChevronRight size={14} />
      </button>
      <button
        type="button"
        disabled={disabled}
        onMouseDown={preventFocusLoss}
        onClick={handleSelectAll}
        className={cn(btnCls, 'gap-1 text-[11px] font-medium whitespace-nowrap px-2')}
        title={t('selAll')}
        aria-label={t('selAll')}
      >
        <CheckSquare size={13} />
        <span>{t('selAll')}</span>
      </button>
    </div>
  );
};
