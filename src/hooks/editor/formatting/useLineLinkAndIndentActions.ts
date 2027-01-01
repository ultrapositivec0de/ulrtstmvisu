import { useCallback } from 'react';
import { useEditorStore } from '../../../store';

interface LineLinkIndentConfig {
  editorRef: React.RefObject<HTMLTextAreaElement | null>;
  editorMode: 'visual' | 'markdown' | 'reading';
  saveCursorPosition: () => void;
  getSelectionOrWord: () => { text: string; s: number; e: number };
  getVisualSelectionHtml: () => string | null;
  restoreVisualSelection: (shouldExpandWord?: boolean) => void;
  insertHtmlAtCursor: (html: string) => void;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  toggleVisualList: (type: 'ul' | 'ol') => void;
  fmt: (prefix: string, suffix?: string) => void;
  promptDialog: (message: string, defaultValue?: string, title?: string, inputType?: 'text' | 'password') => Promise<string | null>;
  recordBeforeMutation?: (immediate?: boolean) => void;
  t: (key: any) => string;
}

export function useLineLinkAndIndentActions({
  editorRef,
  editorMode,
  saveCursorPosition,
  getSelectionOrWord,
  getVisualSelectionHtml,
  restoreVisualSelection,
  insertHtmlAtCursor,
  updateContentFromWysiwyg,
  toggleVisualList,
  fmt,
  promptDialog,
  recordBeforeMutation,
  t,
}: LineLinkIndentConfig) {
  const fmtLine = useCallback((prefix: string) => {
    const content = editorMode === 'markdown' ? (editorRef.current?.value ?? useEditorStore.getState().content) : useEditorStore.getState().content;
    if (editorMode === 'visual') {
      if (prefix === '- ') {
        toggleVisualList('ul');
        return;
      }
      if (prefix === '1. ') {
        toggleVisualList('ol');
        return;
      }
      restoreVisualSelection(false);
      recordBeforeMutation?.(true);
      if (prefix === '# ') {
        document.execCommand('formatBlock', false, '<h1>');
      } else if (prefix === '## ') {
        document.execCommand('formatBlock', false, '<h2>');
      } else if (prefix === '### ') {
        document.execCommand('formatBlock', false, '<h3>');
      } else if (prefix === '> ') {
        document.execCommand('formatBlock', false, '<blockquote>');
      } else if (prefix === '- [ ] ') {
        insertHtmlAtCursor('<ul class="task-list"><li><input type="checkbox" style="margin-right: 0.5rem;" /> Task</li></ul>');
      } else {
        const text = getVisualSelectionHtml() || '';
        insertHtmlAtCursor(`${prefix}${text}`);
      }
      updateContentFromWysiwyg();
      return;
    }

    if (!editorRef.current) return;
    recordBeforeMutation?.(true);
    const textarea = editorRef.current;
    let start = textarea.selectionStart;
    let end = textarea.selectionEnd;
    const storeStart = useEditorStore.getState().selectionStart;
    const storeEnd = useEditorStore.getState().selectionEnd;
    if (document.activeElement !== textarea && storeStart !== null && storeEnd !== null) {
      start = storeStart;
      end = storeEnd;
    }

    if (start === end) {
      const lineStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
      const lineEndIdx = content.indexOf('\n', start);
      const lineEnd = lineEndIdx === -1 ? content.length : lineEndIdx;
      const currentLine = content.slice(lineStart, lineEnd);
      const cleanLine = currentLine.replace(/[\u200B\uFEFF]/g, '');

      let effectivePrefix = prefix;
      if (prefix === '1. ') {
        const prevContent = content.slice(0, Math.max(0, lineStart - 1));
        const prevLineStart = prevContent.lastIndexOf('\n') + 1;
        const prevLine = prevContent.slice(prevLineStart).trim();
        const prevNumMatch = prevLine.match(/^(\d+)[.)]\s+/);
        if (prevNumMatch) {
          const nextNum = parseInt(prevNumMatch[1], 10) + 1;
          effectivePrefix = `${nextNum}. `;
        }
      }

      const listMatch = cleanLine.match(/^(\s*)([-*+]|\d+[.)]|- \[[ xX]\]|>+)\s+/);

      if (listMatch) {
        const existingPrefix = listMatch[0];
        const restOfLine = currentLine.slice(existingPrefix.length);
        const isSamePrefix = existingPrefix.trim() === effectivePrefix.trim();
        const replacement = isSamePrefix ? restOfLine : (effectivePrefix + restOfLine);
        const newContent = content.slice(0, lineStart) + replacement + content.slice(lineEnd);
        const newCaret = lineStart + (isSamePrefix ? Math.max(0, start - lineStart - existingPrefix.length) : effectivePrefix.length + Math.max(0, start - lineStart - existingPrefix.length));
        useEditorStore.getState().setContent(newContent);
        setTimeout(() => {
          if (!editorRef.current) return;
          editorRef.current.focus({ preventScroll: true });
          editorRef.current.setSelectionRange(newCaret, newCaret);
          saveCursorPosition();
        }, 0);
        return;
      }

      if (cleanLine.trim() === '') {
        const newContent = content.slice(0, lineStart) + effectivePrefix + content.slice(lineEnd);
        const newCaret = lineStart + effectivePrefix.length;
        useEditorStore.getState().setContent(newContent);
        setTimeout(() => {
          if (!editorRef.current) return;
          editorRef.current.focus({ preventScroll: true });
          editorRef.current.setSelectionRange(newCaret, newCaret);
          saveCursorPosition();
        }, 0);
        return;
      }

      const newContent = content.slice(0, lineStart) + effectivePrefix + content.slice(lineStart);
      const newCaret = start + effectivePrefix.length;
      useEditorStore.getState().setContent(newContent);
      setTimeout(() => {
        if (!editorRef.current) return;
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(newCaret, newCaret);
        saveCursorPosition();
      }, 0);
    } else {
      // Multi-line selection
      const selectedText = content.substring(start, end);
      const lines = selectedText.split('\n');
      let counter = 1;
      const newText = lines.map(line => {
        if (!line.trim()) return line;
        if (prefix === '1. ') {
          return `${counter++}. ${line}`;
        }
        return prefix + line;
      }).join('\n');
      const newContent = content.substring(0, start) + newText + content.substring(end);
      useEditorStore.getState().setContent(newContent);
      setTimeout(() => {
        if (!editorRef.current) return;
        editorRef.current.focus({ preventScroll: true });
        editorRef.current.setSelectionRange(start, start + newText.length);
        saveCursorPosition();
      }, 0);
    }
  }, [editorMode, editorRef, insertHtmlAtCursor, getVisualSelectionHtml, restoreVisualSelection, updateContentFromWysiwyg, saveCursorPosition, toggleVisualList, recordBeforeMutation]);

  const handleLink = useCallback(async () => {
    const content = editorMode === 'markdown' ? (editorRef.current?.value ?? useEditorStore.getState().content) : useEditorStore.getState().content;
    if (editorMode === 'visual') {
      restoreVisualSelection(true);
      const selectionHtml = getVisualSelectionHtml() || '';
      const isUrl = /^(https?:\/\/|www\.)\S+$/i.test(selectionHtml.trim());

      if (isUrl) {
        const label = await promptDialog(t('linkPrompt'), '');
        if (label !== null) {
          recordBeforeMutation?.(true);
          restoreVisualSelection(true);
          const cleanLabel = label.trim() || selectionHtml;
          insertHtmlAtCursor(`<a href="${selectionHtml.trim()}">${cleanLabel}</a>`);
          updateContentFromWysiwyg();
        }
      } else {
        const url = await promptDialog(t('urlPrompt'), 'https://');
        if (url && url.trim()) {
          recordBeforeMutation?.(true);
          restoreVisualSelection(true);
          const trimmedUrl = url.trim();
          const sel = window.getSelection();
          const selectedText = sel && !sel.isCollapsed ? sel.toString().trim() : '';

          if (selectedText) {
            if (!document.execCommand('createLink', false, trimmedUrl)) {
              insertHtmlAtCursor(`<a href="${trimmedUrl}">${selectedText}</a>`);
            }
          } else {
            insertHtmlAtCursor(`<a href="${trimmedUrl}">${trimmedUrl}</a>`);
          }
          updateContentFromWysiwyg();
        }
      }
      return;
    }

    const selection = getSelectionOrWord();
    const trimmed = selection.text.trim();
    const isUrl = /^(https?:\/\/|www\.)\S+$/i.test(trimmed);

    if (isUrl) {
      const label = await promptDialog(t('linkPrompt'), '');
      if (label !== null) {
        recordBeforeMutation?.(true);
        const newText = label ? `[${label}](${trimmed})` : `[${trimmed}](${trimmed})`;
        const newContent = content.substring(0, selection.s) + newText + content.substring(selection.e);
        useEditorStore.getState().setContent(newContent);
        setTimeout(() => {
          if (editorRef.current) {
            editorRef.current.focus({ preventScroll: true });
            editorRef.current.setSelectionRange(selection.s + newText.length, selection.s + newText.length);
          }
        }, 0);
      }
    } else {
      const url = await promptDialog(t('urlPrompt'), 'https://');
      if (url && url.trim()) {
        const trimmedUrl = url.trim();
        if (trimmed) {
          fmt('[', `](${trimmedUrl})`);
        } else {
          recordBeforeMutation?.(true);
          const insertText = `[${trimmedUrl}](${trimmedUrl})`;
          const newContent = content.substring(0, selection.s) + insertText + content.substring(selection.e);
          useEditorStore.getState().setContent(newContent);
          setTimeout(() => {
            if (editorRef.current) {
              editorRef.current.focus({ preventScroll: true });
              editorRef.current.setSelectionRange(selection.s + 1, selection.s + 1 + trimmedUrl.length);
            }
          }, 0);
        }
      }
    }
  }, [t, getSelectionOrWord, fmt, promptDialog, editorMode, restoreVisualSelection, getVisualSelectionHtml, insertHtmlAtCursor, updateContentFromWysiwyg, editorRef, recordBeforeMutation]);

  const handleIndent = useCallback((dir: 'in' | 'out' = 'in') => {
    const content = editorMode === 'markdown' ? (editorRef.current?.value ?? useEditorStore.getState().content) : useEditorStore.getState().content;
    if (editorMode === 'visual') {
      restoreVisualSelection(false);
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0) return;

      const range = sel.getRangeAt(0);
      const startNode: Node | null = range.startContainer;
      const elNode = startNode.nodeType === Node.TEXT_NODE ? startNode.parentElement : (startNode as HTMLElement);
      const insideList = Boolean(elNode?.closest?.('li, ul, ol'));

      if (insideList) {
        recordBeforeMutation?.(true);
        document.execCommand(dir === 'out' ? 'outdent' : 'indent', false);
        updateContentFromWysiwyg();
        return;
      }

      const block = elNode?.closest?.('p, div, h1, h2, h3, h4, h5, h6, blockquote, pre') as HTMLElement | null;
      if (dir === 'out') {
        if (block) {
          const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
          const firstText = walker.nextNode() as Text | null;
          if (firstText && firstText.nodeValue) {
            const match = firstText.nodeValue.match(/^(\t|[\u00A0 ]{1,4})/);
            if (match) {
              recordBeforeMutation?.(true);
              const removedLen = match[0].length;
              firstText.nodeValue = firstText.nodeValue.slice(removedLen);
              const newRange = range.cloneRange();
              if (newRange.startContainer === firstText) {
                newRange.setStart(firstText, Math.max(0, newRange.startOffset - removedLen));
              }
              if (newRange.endContainer === firstText) {
                newRange.setEnd(firstText, Math.max(0, newRange.endOffset - removedLen));
              }
              sel.removeAllRanges();
              sel.addRange(newRange);
              updateContentFromWysiwyg();
              return;
            }
          }
        }
        recordBeforeMutation?.(true);
        document.execCommand('outdent', false);
        updateContentFromWysiwyg();
        return;
      }

      // dir === 'in' outside list: insert 4 non-breaking spaces at start of current block
      recordBeforeMutation?.(true);
      const indentStr = '\u00A0\u00A0\u00A0\u00A0';
      if (block) {
        const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT);
        const firstText = walker.nextNode() as Text | null;
        if (firstText) {
          firstText.nodeValue = indentStr + (firstText.nodeValue || '');
          const newRange = range.cloneRange();
          if (newRange.startContainer === firstText) {
            newRange.setStart(firstText, newRange.startOffset + indentStr.length);
          }
          if (newRange.endContainer === firstText) {
            newRange.setEnd(firstText, newRange.endOffset + indentStr.length);
          }
          sel.removeAllRanges();
          sel.addRange(newRange);
          updateContentFromWysiwyg();
          return;
        }
        const newTextNode = document.createTextNode(indentStr);
        block.insertBefore(newTextNode, block.firstChild);
        const newRange = document.createRange();
        newRange.setStart(newTextNode, indentStr.length);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);
        updateContentFromWysiwyg();
        return;
      }

      insertHtmlAtCursor('&nbsp;&nbsp;&nbsp;&nbsp;');
      updateContentFromWysiwyg();
      return;
    }

    if (!editorRef.current) return;
    const textarea = editorRef.current;
    let start = textarea.selectionStart;
    let end = textarea.selectionEnd;
    const storeStart = useEditorStore.getState().selectionStart;
    const storeEnd = useEditorStore.getState().selectionEnd;
    if (document.activeElement !== textarea && storeStart !== null && storeEnd !== null) {
      start = storeStart;
      end = storeEnd;
    }

    const blockStart = content.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
    const effectiveEnd = end > start && content[end - 1] === '\n' ? end - 1 : end;
    const lineEndIdx = content.indexOf('\n', effectiveEnd);
    const blockEnd = lineEndIdx === -1 ? content.length : lineEndIdx;
    const blockText = content.slice(blockStart, blockEnd);
    const lines = blockText.split('\n');

    let newLines: string[];
    let newStart: number;
    let newEnd: number;

    if (dir === 'out') {
      let firstRemoved = 0;
      let totalRemoved = 0;
      newLines = lines.map((line, idx) => {
        const match = line.match(/^(\t| {1,4})/);
        const removed = match ? match[0].length : 0;
        if (idx === 0) firstRemoved = removed;
        totalRemoved += removed;
        return removed > 0 ? line.slice(removed) : line;
      });
      if (totalRemoved === 0) return;
      newStart = Math.max(blockStart, start - firstRemoved);
      newEnd = Math.max(newStart, end - totalRemoved);
    } else {
      newLines = lines.map((line) => '    ' + line);
      newStart = start + 4;
      newEnd = end + 4 * lines.length;
    }

    recordBeforeMutation?.(true);
    const newBlockText = newLines.join('\n');
    const newContent = content.slice(0, blockStart) + newBlockText + content.slice(blockEnd);
    useEditorStore.getState().setContent(newContent);
    setTimeout(() => {
      if (!editorRef.current) return;
      editorRef.current.focus({ preventScroll: true });
      editorRef.current.setSelectionRange(newStart, newEnd);
      saveCursorPosition();
    }, 0);
  }, [editorMode, editorRef, restoreVisualSelection, saveCursorPosition, updateContentFromWysiwyg, insertHtmlAtCursor, recordBeforeMutation]);

  return {
    fmtLine,
    handleLink,
    handleIndent,
  };
}
