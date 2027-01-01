import { useCallback } from 'react';
import { useEditorStore } from '../../../store';
import { getActiveFormatRangeInLine } from '../../../utils/formatUtils';
import { ActiveFormats } from '../../useWysiwygSync';

interface MarkdownKeyDownConfig {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  saveCursorPosition: () => void;
  setActiveFormats: React.Dispatch<React.SetStateAction<ActiveFormats>>;
  scrollCaretIntoView: (block?: ScrollLogicalPosition) => void;
  onUndo?: () => Promise<boolean> | boolean;
  onRedo?: () => Promise<boolean> | boolean;
  recordBeforeMutation?: (immediate?: boolean) => void;
}

export function useMarkdownKeyDown({
  editorRef,
  saveCursorPosition,
  setActiveFormats,
  scrollCaretIntoView,
  onUndo,
  onRedo,
  recordBeforeMutation,
}: MarkdownKeyDownConfig) {
  const setContent = useEditorStore((state) => state.setContent);

  const handleEditorKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      const isMod = e.ctrlKey || e.metaKey;
      const lowerKey = e.key.toLowerCase();

      if (isMod && !e.altKey) {
        if (lowerKey === 'z' && !e.shiftKey && onUndo) {
          e.preventDefault();
          void onUndo();
          return;
        }
        if (((lowerKey === 'z' && e.shiftKey) || (lowerKey === 'y' && !e.shiftKey)) && onRedo) {
          e.preventDefault();
          void onRedo();
          return;
        }
      }

      if (e.key === 'Enter') {
        if (!editorRef.current) return;
        const textarea = editorRef.current;
        const text = textarea.value;
        const caretPos = textarea.selectionStart;

        const lineStart = text.lastIndexOf('\n', caretPos - 1) + 1;
        const lineEnd = text.indexOf('\n', caretPos);
        const actualLineEnd = lineEnd === -1 ? text.length : lineEnd;
        const currentLine = text.slice(lineStart, actualLineEnd);
        const caretInLine = caretPos - lineStart;

        // 1. Identify quote or list prefix
        const quoteMatch = currentLine.match(/^(\s*>+\s*)/);
        const unorderedListMatch = currentLine.match(/^(\s*[-*+]\s+(?:\[[ xX]\]\s+)?)/);
        const orderedListMatch = currentLine.match(/^(\s*)(\d+)([.)]\s+)/);

        const cleanLineTrimmed = currentLine.replace(/[\u200B\uFEFF]/g, '').trim();

        // Check if this line is an empty list or quote item
        const isEmptyUnorderedList =
          unorderedListMatch && /^([-*+]|[-*+]\s*\[[ xX]\])$/.test(cleanLineTrimmed);
        const isEmptyOrderedList =
          orderedListMatch && new RegExp(`^${orderedListMatch[2]}[.)]?$`).test(cleanLineTrimmed);
        const isEmptyQuote = quoteMatch && /^>+$/.test(cleanLineTrimmed);

        if (isEmptyUnorderedList || isEmptyOrderedList || isEmptyQuote) {
          e.preventDefault();
          recordBeforeMutation?.(true);
          const before = text.slice(0, lineStart);
          const after = text.slice(actualLineEnd);
          const newText = before + after;
          const newCaretPos = lineStart;
          setContent(newText);
          setTimeout(() => {
            if (!editorRef.current) return;
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
            saveCursorPosition();
          }, 0);
          return;
        }

        let listPrefix = '';
        if (quoteMatch) {
          listPrefix = quoteMatch[0];
        } else if (unorderedListMatch) {
          listPrefix = unorderedListMatch[0];
          if (listPrefix.includes('[x]')) listPrefix = listPrefix.replace('[x]', '[ ]');
          else if (listPrefix.includes('[X]')) listPrefix = listPrefix.replace('[X]', '[ ]');
        } else if (orderedListMatch) {
          const indent = orderedListMatch[1];
          const num = parseInt(orderedListMatch[2], 10);
          const delimiter = orderedListMatch[3];
          listPrefix = indent + (num + 1) + delimiter;
        }

        // 2. Check if caret is inside an active inline formatting tag in the current line
        const activeRange = getActiveFormatRangeInLine(currentLine, caretInLine);

        if (activeRange) {
          e.preventDefault();
          recordBeforeMutation?.(true);
          const { openTag, closeTag, openIdx, closeIdx, contentStart, contentEnd, formatKey } = activeRange;
          const insideText = currentLine.slice(contentStart, contentEnd);

          const trimmedInside = insideText.trim();
          const leadingSpaces = insideText.slice(0, insideText.length - insideText.trimStart().length);
          const trailingSpaces = insideText.slice(insideText.trimEnd().length);

          // Case A: Empty formatting tag -> cancel formatting and start clean line
          if (trimmedInside.length === 0) {
            const beforeTag = currentLine.slice(0, openIdx);
            const afterTag = currentLine.slice(closeIdx + closeTag.length);
            const cleanedCurrentLine = beforeTag + insideText + afterTag;

            const beforeDoc = text.slice(0, lineStart);
            const afterDoc = text.slice(actualLineEnd);

            const newText = beforeDoc + cleanedCurrentLine + '\n' + listPrefix + afterDoc;
            const newCaretPos = lineStart + cleanedCurrentLine.length + 1 + listPrefix.length;

            setContent(newText);
            setActiveFormats((prev) => ({ ...prev, [formatKey]: false }));
            setTimeout(() => {
              if (!editorRef.current) return;
              editorRef.current.focus({ preventScroll: true });
              editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
              saveCursorPosition();
            }, 0);
            return;
          }

          // Case B: Caret is at the end of formatted content -> close tag tightly and continue onto new line
          if (caretInLine >= contentEnd) {
            const beforeTag = currentLine.slice(0, openIdx);
            const afterTag = currentLine.slice(closeIdx + closeTag.length);

            const beforeDoc = text.slice(0, lineStart);
            const afterDoc = text.slice(actualLineEnd);

            const line1 = beforeTag + leadingSpaces + openTag + trimmedInside + closeTag + trailingSpaces + afterTag;
            const line2 = listPrefix + openTag + closeTag;
            const newText = beforeDoc + line1 + '\n' + line2 + afterDoc;
            const newCaretPos = lineStart + line1.length + 1 + listPrefix.length + openTag.length;

            setContent(newText);
            setTimeout(() => {
              if (!editorRef.current) return;
              editorRef.current.focus({ preventScroll: true });
              editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
              saveCursorPosition();
            }, 0);
            return;
          }

          // Case C: Caret is in the middle of formatted text -> split tags cleanly and tightly
          if (caretInLine > contentStart && caretInLine < contentEnd) {
            const textBeforeCaretInTag = currentLine.slice(openIdx + openTag.length, caretInLine);
            const textAfterCaretInTag = currentLine.slice(caretInLine, closeIdx);
            const beforeTag = currentLine.slice(0, openIdx);
            const afterTag = currentLine.slice(closeIdx + closeTag.length);

            const lead1 = textBeforeCaretInTag.slice(0, textBeforeCaretInTag.length - textBeforeCaretInTag.trimStart().length);
            const trail1 = textBeforeCaretInTag.slice(textBeforeCaretInTag.trimEnd().length);
            const trim1 = textBeforeCaretInTag.trim();
            const line1 = trim1
              ? beforeTag + lead1 + openTag + trim1 + closeTag + trail1
              : beforeTag + textBeforeCaretInTag;

            const lead2 = textAfterCaretInTag.slice(0, textAfterCaretInTag.length - textAfterCaretInTag.trimStart().length);
            const trail2 = textAfterCaretInTag.slice(textAfterCaretInTag.trimEnd().length);
            const trim2 = textAfterCaretInTag.trim();
            const line2 = trim2
              ? listPrefix + lead2 + openTag + trim2 + closeTag + trail2 + afterTag
              : listPrefix + openTag + closeTag + textAfterCaretInTag + afterTag;

            const beforeDoc = text.slice(0, lineStart);
            const afterDoc = text.slice(actualLineEnd);

            const newText = beforeDoc + line1 + '\n' + line2 + afterDoc;
            const newCaretPos = lineStart + line1.length + 1 + listPrefix.length + (trim2 ? lead2.length + openTag.length : openTag.length);

            setContent(newText);
            setTimeout(() => {
              if (!editorRef.current) return;
              editorRef.current.focus({ preventScroll: true });
              editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
              saveCursorPosition();
            }, 0);
            return;
          }
        }

        // 3. Handle default list/quote continuation
        if (listPrefix) {
          e.preventDefault();
          recordBeforeMutation?.(true);
          const before = text.slice(0, caretPos);
          const after = text.slice(caretPos);
          const newText = before + '\n' + listPrefix + after;
          const newCaretPos = caretPos + 1 + listPrefix.length;
          setContent(newText);
          setTimeout(() => {
            if (!editorRef.current) return;
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
            saveCursorPosition();
          }, 0);
          return;
        }
      }

      requestAnimationFrame(() => {
        scrollCaretIntoView('nearest');
      });
    },
    [editorRef, onRedo, onUndo, recordBeforeMutation, saveCursorPosition, setContent, setActiveFormats, scrollCaretIntoView]
  );

  return {
    handleEditorKeyDown,
  };
}
