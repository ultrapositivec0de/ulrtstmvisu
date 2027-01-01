import { useCallback } from 'react';
import { useEditorStore } from '../../../store';
import { expandWordBounds, getAllFormatRangesInLine, isOffsetInTechnicalZone } from '../../../utils/formatUtils';

interface MarkdownFormatActionsConfig {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  saveCursorPosition: () => void;
  recordBeforeMutation?: (immediate?: boolean) => void;
  t: (key: any) => string;
}

export function useMarkdownFormatActions({
  editorRef,
  saveCursorPosition,
  recordBeforeMutation,
  t,
}: MarkdownFormatActionsConfig) {
  const setActiveFormats = useEditorStore((s) => s.setActiveFormats);

  const handleMarkdownFormat = useCallback((tag: string, closeTag: string = tag) => {
    if (!editorRef.current) return;
    const textarea = editorRef.current;
    const text = textarea.value;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    let formatKey: 'bold' | 'italic' | 'code' | 'strikethrough' | 'sub' | 'sup' | 'phishy' = 'bold';
    if (tag === '*') formatKey = 'italic';
    else if (tag === '`') formatKey = 'code';
    else if (tag === '~~') formatKey = 'strikethrough';
    else if (tag === '<sub>') formatKey = 'sub';
    else if (tag === '<sup>') formatKey = 'sup';
    else if (tag === '<div class="phishy">') formatKey = 'phishy';

    textarea.focus();
    recordBeforeMutation?.(true);

    if (formatKey === 'phishy') {
      const before = text.slice(0, start);
      const after = text.slice(end);

      const lastOpenDiv = Math.max(
        before.lastIndexOf('<div class="phishy">'),
        before.lastIndexOf("<div class='phishy'>")
      );
      const lastOpenSpan = Math.max(
        before.lastIndexOf('<span class="phishy">'),
        before.lastIndexOf("<span class='phishy'>")
      );
      const lastOpen = Math.max(lastOpenDiv, lastOpenSpan);
      const lastClose = Math.max(
        before.lastIndexOf('</div>'),
        before.lastIndexOf('</span>')
      );

      const nextCloseDiv = after.indexOf('</div>');
      const nextCloseSpan = after.indexOf('</span>');
      const nextClose = (nextCloseDiv !== -1 && nextCloseSpan !== -1)
        ? Math.min(nextCloseDiv, nextCloseSpan)
        : (nextCloseDiv !== -1 ? nextCloseDiv : nextCloseSpan);

      const nextOpenDiv = Math.min(
        after.indexOf('<div class="phishy">') === -1 ? Infinity : after.indexOf('<div class="phishy">'),
        after.indexOf("<div class='phishy'>") === -1 ? Infinity : after.indexOf("<div class='phishy'>")
      );
      const nextOpenSpan = Math.min(
        after.indexOf('<span class="phishy">') === -1 ? Infinity : after.indexOf('<span class="phishy">'),
        after.indexOf("<span class='phishy'>") === -1 ? Infinity : after.indexOf("<span class='phishy'>")
      );
      const nextOpen = Math.min(nextOpenDiv, nextOpenSpan);

      const isEnclosedInPhishy = lastOpen !== -1 && (lastClose === -1 || lastClose < lastOpen) && nextClose !== -1 && (nextOpen === Infinity || nextOpen > nextClose);

      if (start !== end) {
        const selectedText = text.slice(start, end);
        const trimmed = selectedText.trim();

        // 1. If the selected text itself contains or is wrapped in phishy tags
        const hasPhishyTags = /<div\s+class=["']phishy["']>|<\/div>|<span\s+class=["']phishy["']>|<\/span>/i.test(selectedText);

        if (hasPhishyTags) {
          const unwrapped = selectedText
            .replace(/<div\s+class=["']phishy["']\s*>\s*/gi, '')
            .replace(/\s*<\/div>/gi, '')
            .replace(/<span\s+class=["']phishy["']\s*>/gi, '')
            .replace(/<\/span>/gi, '');

          const newText = before + unwrapped + after;
          useEditorStore.getState().setContent(newText);
          setActiveFormats(prev => ({ ...prev, phishy: false }));
          setTimeout(() => {
            if (!editorRef.current) return;
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(start, start + unwrapped.length);
            saveCursorPosition();
          }, 0);
          return;
        }

        // 2. If the selection is inside an enclosing phishy tag
        if (isEnclosedInPhishy) {
          const openTagLength = before.indexOf('>', lastOpen) - lastOpen + 1;
          const closeTagLength = (nextClose === nextCloseDiv) ? '</div>'.length : '</span>'.length;
          const fullOpenIdx = lastOpen;
          const fullCloseIdx = end + nextClose + closeTagLength;

          const insideContent = text.slice(fullOpenIdx + openTagLength, end + nextClose).replace(/^\n+|\n+$/g, '');
          const newText = text.slice(0, fullOpenIdx) + insideContent + text.slice(fullCloseIdx);

          useEditorStore.getState().setContent(newText);
          setActiveFormats(prev => ({ ...prev, phishy: false }));
          setTimeout(() => {
            if (!editorRef.current) return;
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(fullOpenIdx, fullOpenIdx + insideContent.length);
            saveCursorPosition();
          }, 0);
          return;
        }

        // 3. Otherwise, wrap selection in phishy tag
        const prefixNl = (before === '' || before.endsWith('\n\n')) ? '' : before.endsWith('\n') ? '\n' : '\n\n';
        const suffixNl = (after === '' || after.startsWith('\n\n')) ? '' : after.startsWith('\n') ? '\n' : '\n\n';
        const placeholder = t('redTextPlaceholder');
        const block = `${prefixNl}<div class="phishy">\n\n${trimmed || placeholder}\n\n</div>${suffixNl}`;
        const newText = before + block + after;
        useEditorStore.getState().setContent(newText);
        setActiveFormats(prev => ({ ...prev, phishy: true }));
        const newStart = start + prefixNl.length + '<div class="phishy">\n\n'.length;
        const newEnd = newStart + (trimmed || placeholder).length;
        setTimeout(() => {
          if (!editorRef.current) return;
          editorRef.current.focus({ preventScroll: true });
          editorRef.current.setSelectionRange(newStart, newEnd);
          saveCursorPosition();
        }, 0);
        return;
      } else {
        // start === end (collapsed cursor)
        if (isEnclosedInPhishy) {
          const openTagLength = before.indexOf('>', lastOpen) - lastOpen + 1;
          const closeTagLength = (nextClose === nextCloseDiv) ? '</div>'.length : '</span>'.length;
          const fullOpenIdx = lastOpen;
          const fullCloseIdx = start + nextClose + closeTagLength;
          const insideContent = text.slice(fullOpenIdx + openTagLength, start + nextClose).replace(/^\n+|\n+$/g, '');
          const newText = text.slice(0, fullOpenIdx) + insideContent + text.slice(fullCloseIdx);

          useEditorStore.getState().setContent(newText);
          setActiveFormats(prev => ({ ...prev, phishy: false }));
          setTimeout(() => {
            if (!editorRef.current) return;
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(fullOpenIdx, fullOpenIdx + insideContent.length);
            saveCursorPosition();
          }, 0);
          return;
        } else {
          // Check if cursor is on a word on current line to format that word
          const lineStart = text.lastIndexOf('\n', start - 1) + 1;
          const lineEnd = text.indexOf('\n', start);
          const actualLineEnd = lineEnd === -1 ? text.length : lineEnd;
          const currentLine = text.substring(lineStart, actualLineEnd);
          const caretInLine = start - lineStart;

          const { start: wStart, end: wEnd } = expandWordBounds(currentLine, caretInLine);

          if (wStart < wEnd && caretInLine >= wStart && caretInLine <= wEnd) {
            const word = currentLine.substring(wStart, wEnd);
            const wordGlobalStart = lineStart + wStart;
            const wordGlobalEnd = lineStart + wEnd;
            const beforeWord = text.slice(0, wordGlobalStart);
            const afterWord = text.slice(wordGlobalEnd);
            const prefixNl = (beforeWord === '' || beforeWord.endsWith('\n\n')) ? '' : beforeWord.endsWith('\n') ? '\n' : '\n\n';
            const suffixNl = (afterWord === '' || afterWord.startsWith('\n\n')) ? '' : afterWord.startsWith('\n') ? '\n' : '\n\n';
            const block = `${prefixNl}<div class="phishy">\n\n${word}\n\n</div>${suffixNl}`;
            const newText = beforeWord + block + afterWord;
            const newStart = wordGlobalStart + prefixNl.length + '<div class="phishy">\n\n'.length;
            const newEnd = newStart + word.length;
            useEditorStore.getState().setContent(newText);
            setActiveFormats(prev => ({ ...prev, phishy: true }));
            setTimeout(() => {
              if (!editorRef.current) return;
              editorRef.current.focus({ preventScroll: true });
              editorRef.current.setSelectionRange(newStart, newEnd);
              saveCursorPosition();
            }, 0);
            return;
          }

          const prefixNl = (before === '' || before.endsWith('\n\n')) ? '' : before.endsWith('\n') ? '\n' : '\n\n';
          const suffixNl = (after === '' || after.startsWith('\n\n')) ? '' : after.startsWith('\n') ? '\n' : '\n\n';
          const placeholder = t('redTextPlaceholder');
          const block = `${prefixNl}<div class="phishy">\n\n${placeholder}\n\n</div>${suffixNl}`;
          const newText = before + block + after;
          const newStart = start + prefixNl.length + '<div class="phishy">\n\n'.length;
          const newEnd = newStart + placeholder.length;
          useEditorStore.getState().setContent(newText);
          setActiveFormats(prev => ({ ...prev, phishy: true }));
          setTimeout(() => {
            if (!editorRef.current) return;
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(newStart, newEnd);
            saveCursorPosition();
          }, 0);
          return;
        }
      }
    }

    if (start !== end) {
      const startTech = isOffsetInTechnicalZone(text, start);
      const endTech = isOffsetInTechnicalZone(text, end);
      if (
        (startTech.inTechnicalZone && (startTech.zoneType === 'html_tag' || startTech.zoneType === 'table_separator' || startTech.zoneType === 'code_fence' || startTech.zoneType === 'markdown_link_url')) ||
        (endTech.inTechnicalZone && (endTech.zoneType === 'html_tag' || endTech.zoneType === 'table_separator' || endTech.zoneType === 'code_fence' || endTech.zoneType === 'markdown_link_url'))
      ) {
        return;
      }

      const selectedText = text.slice(start, end);
      const before = text.slice(0, start);
      const after = text.slice(end);

      const leadingSpaces = selectedText.slice(0, selectedText.length - selectedText.trimStart().length);
      const trailingSpaces = selectedText.slice(selectedText.trimEnd().length);
      const trimmedSelection = selectedText.trim();

      if (trimmedSelection.length > 0) {
        const newText = before + leadingSpaces + tag + trimmedSelection + closeTag + trailingSpaces + after;
        useEditorStore.getState().setContent(newText);

        const newStart = start + leadingSpaces.length + tag.length;
        const newEnd = newStart + trimmedSelection.length;
        setTimeout(() => {
          if (!editorRef.current) return;
          editorRef.current.focus({ preventScroll: true });
          editorRef.current.setSelectionRange(newStart, newEnd);
          saveCursorPosition();
        }, 0);
        return;
      }
    }

    const caretPos = start;
    const techCheck = isOffsetInTechnicalZone(text, caretPos);
    if (techCheck.inTechnicalZone && (techCheck.zoneType === 'html_tag' || techCheck.zoneType === 'table_separator' || techCheck.zoneType === 'code_fence' || techCheck.zoneType === 'markdown_link_url')) {
      return;
    }

    const lineStart = text.lastIndexOf('\n', caretPos - 1) + 1;
    const lineEnd = text.indexOf('\n', caretPos);
    const actualLineEnd = lineEnd === -1 ? text.length : lineEnd;
    const currentLine = text.substring(lineStart, actualLineEnd);
    const caretInLine = caretPos - lineStart;

    const ranges = getAllFormatRangesInLine(currentLine);
    const matchingRanges = ranges.filter(r => r.formatKey === formatKey && caretInLine >= r.openIdx && caretInLine <= r.closeIdx + r.closeTag.length);
    matchingRanges.sort((a, b) => (a.closeIdx - a.openIdx) - (b.closeIdx - b.openIdx));
    const matchingRange = matchingRanges[0] || null;

    if (matchingRange) {
      const { openIdx, closeIdx, contentStart, contentEnd, openTag, closeTag: cTag } = matchingRange;
      const insideText = currentLine.slice(contentStart, contentEnd);
      const trimmedInside = insideText.trim();
      const leadingSpaces = insideText.slice(0, insideText.length - insideText.trimStart().length);
      const trailingSpaces = insideText.slice(insideText.trimEnd().length);

      // 1. If tag is empty or only whitespace (e.g. *|* or **   **), remove it completely
      if (trimmedInside.length === 0) {
        const beforeTag = currentLine.slice(0, openIdx);
        const afterTag = currentLine.slice(closeIdx + cTag.length);
        const newLine = beforeTag + insideText + afterTag;
        const newText = text.slice(0, lineStart) + newLine + text.slice(actualLineEnd);
        const newCaretPos = lineStart + openIdx + leadingSpaces.length;

        useEditorStore.getState().setContent(newText);
        setActiveFormats(prev => ({ ...prev, [formatKey]: false }));
        setTimeout(() => {
          if (!editorRef.current) return;
          editorRef.current.focus({ preventScroll: true });
          editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
          saveCursorPosition();
        }, 0);
        return;
      }

      // 2. If caret is at or after the end of formatted content, exit/finish format and jump out
      if (caretInLine >= contentEnd || caretInLine >= closeIdx) {
        const beforeTag = currentLine.slice(0, openIdx);
        const afterTag = currentLine.slice(closeIdx + cTag.length);
        const normalizedTag = leadingSpaces + openTag + trimmedInside + cTag + trailingSpaces;
        const newLine = beforeTag + normalizedTag + afterTag;
        const newText = text.slice(0, lineStart) + newLine + text.slice(actualLineEnd);
        const newCaretPos = lineStart + beforeTag.length + normalizedTag.length;

        useEditorStore.getState().setContent(newText);
        setActiveFormats(prev => ({ ...prev, [formatKey]: false }));
        setTimeout(() => {
          if (!editorRef.current) return;
          editorRef.current.focus({ preventScroll: true });
          editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
          saveCursorPosition();
        }, 0);
        return;
      }

      // 3. Otherwise, unwrap the format tags from the surrounding text
      const beforeTag = currentLine.slice(0, openIdx);
      const afterTag = currentLine.slice(closeIdx + cTag.length);

      const newLine = beforeTag + insideText + afterTag;
      const newText = text.slice(0, lineStart) + newLine + text.slice(actualLineEnd);
      const newCaretPos = lineStart + openIdx + (caretInLine - (openIdx + openTag.length));

      useEditorStore.getState().setContent(newText);
      setActiveFormats(prev => ({ ...prev, [formatKey]: false }));
      setTimeout(() => {
        if (!editorRef.current) return;
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
        saveCursorPosition();
      }, 0);
      return;
    }

    // 4. We are NOT inside this format tag. Check if caret is inside a word to wrap it.
    const { start: wordStart, end: wordEnd } = expandWordBounds(currentLine, caretInLine);
    const word = currentLine.slice(wordStart, wordEnd);

    if (word.length > 0 && caretInLine >= wordStart && caretInLine <= wordEnd) {
      const beforeWord = currentLine.slice(0, wordStart);
      const afterWord = currentLine.slice(wordEnd);
      const newLine = beforeWord + tag + word + closeTag + afterWord;
      const newText = text.slice(0, lineStart) + newLine + text.slice(actualLineEnd);
      const newCaretPos = lineStart + wordStart + tag.length + (caretInLine - wordStart);

      useEditorStore.getState().setContent(newText);
      setActiveFormats(prev => ({ ...prev, [formatKey]: true }));
      setTimeout(() => {
        if (!editorRef.current) return;
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
        saveCursorPosition();
      }, 0);
    } else {
      // Insert empty pair e.g. *|*
      const beforeCaret = currentLine.slice(0, caretInLine);
      const afterCaret = currentLine.slice(caretInLine);
      const newLine = beforeCaret + tag + closeTag + afterCaret;
      const newText = text.slice(0, lineStart) + newLine + text.slice(actualLineEnd);
      const newCaretPos = lineStart + caretInLine + tag.length;

      useEditorStore.getState().setContent(newText);
      setActiveFormats(prev => ({ ...prev, [formatKey]: true }));
      setTimeout(() => {
        if (!editorRef.current) return;
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(newCaretPos, newCaretPos);
        saveCursorPosition();
      }, 0);
    }
  }, [editorRef, recordBeforeMutation, saveCursorPosition, setActiveFormats, t]);

  return {
    handleMarkdownFormat,
  };
}
