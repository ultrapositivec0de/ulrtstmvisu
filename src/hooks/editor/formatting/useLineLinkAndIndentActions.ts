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
  }, [editorMode, editorRef, insertHtmlAtCursor, getVisualSelectionHtml, restoreVisualSelection, updateContentFromWysiwyg, saveCursorPosition, toggleVisualList]);

  const handleLink = useCallback(async () => {
    const content = editorMode === 'markdown' ? (editorRef.current?.value ?? useEditorStore.getState().content) : useEditorStore.getState().content;
    if (editorMode === 'visual') {
      restoreVisualSelection(true);
      const selectionHtml = getVisualSelectionHtml() || '';
      const isUrl = /^(https?:\/\/|www\.)\S+$/i.test(selectionHtml.trim());

      if (isUrl) {
        const label = await promptDialog(t('linkPrompt'), '');
        if (label !== null) {
          restoreVisualSelection(true);
          const cleanLabel = label.trim() || selectionHtml;
          insertHtmlAtCursor(`<a href="${selectionHtml.trim()}">${cleanLabel}</a>`);
          updateContentFromWysiwyg();
        }
      } else {
        const url = await promptDialog(t('urlPrompt'), 'https://');
        if (url && url.trim()) {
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
  }, [t, getSelectionOrWord, fmt, promptDialog, editorMode, restoreVisualSelection, getVisualSelectionHtml, insertHtmlAtCursor, updateContentFromWysiwyg, editorRef]);

  const handleIndent = useCallback(() => {
    const content = editorMode === 'markdown' ? (editorRef.current?.value ?? useEditorStore.getState().content) : useEditorStore.getState().content;
    if (editorMode === 'visual') {
      restoreVisualSelection(false);
      const sel = window.getSelection();
      let insideList = false;
      if (sel && sel.rangeCount > 0) {
        let node: Node | null = sel.getRangeAt(0).startContainer;
        if (node.nodeType === Node.TEXT_NODE) node = node.parentNode;
        insideList = !!(node as HTMLElement)?.closest?.('li, ul, ol');
      }

      if (insideList) {
        document.execCommand('indent', false);
      } else {
        insertHtmlAtCursor('&nbsp;&nbsp;&nbsp;&nbsp;');
      }
      updateContentFromWysiwyg();
      return;
    }
    if (!editorRef.current) return;
    const start = editorRef.current.selectionStart;
    const end = editorRef.current.selectionEnd;
    const selectedText = content.substring(start, end);
    const lines = selectedText.split('\n');
    const newText = lines.map(line => '    ' + line).join('\n');
    const newContent = content.substring(0, start) + newText + content.substring(end);
    useEditorStore.getState().setContent(newContent);
  }, [editorMode, editorRef, restoreVisualSelection, updateContentFromWysiwyg, insertHtmlAtCursor]);

  return {
    fmtLine,
    handleLink,
    handleIndent,
  };
}
