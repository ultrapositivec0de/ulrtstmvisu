import { useCallback } from 'react';
import { useEditorStore } from '../../../store';
import { unwrapPhishyFromRange } from './wysiwygDomHelpers';

interface WysiwygFormatActionsConfig {
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  restoreVisualSelection: (shouldExpandWord?: boolean) => void;
  focusVisualEditorEnd: () => void;
  getVisualSelectionHtml: () => string | null;
  insertHtmlAtCursor: (html: string) => void;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  recordBeforeMutation?: (immediate?: boolean) => void;
}

export function useWysiwygFormatActions({
  wysiwygRef,
  savedVisualRangeRef,
  restoreVisualSelection,
  focusVisualEditorEnd,
  getVisualSelectionHtml,
  insertHtmlAtCursor,
  updateContentFromWysiwyg,
  recordBeforeMutation,
}: WysiwygFormatActionsConfig) {
  const activeFormats = useEditorStore((s) => s.activeFormats);
  const setActiveFormats = useEditorStore((s) => s.setActiveFormats);

  const fmtVisual = useCallback((prefix: string, suffix: string = prefix) => {
    if (!wysiwygRef.current) return;
    recordBeforeMutation?.(true);

    let formatKey: 'bold' | 'italic' | 'strikethrough' | 'sub' | 'sup' | 'code' | 'phishy' | null = null;
    if (prefix === '**') formatKey = 'bold';
    else if (prefix === '*') formatKey = 'italic';
    else if (prefix === '~~') formatKey = 'strikethrough';
    else if (prefix === '<sub>') formatKey = 'sub';
    else if (prefix === '<sup>') formatKey = 'sup';
    else if (prefix === '`') formatKey = 'code';
    else if (prefix === '<div class="phishy">') formatKey = 'phishy';

    const isFormatActive = formatKey ? activeFormats[formatKey] : false;

    let isCollapsed = false;
    let range: Range | null = null;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && wysiwygRef.current.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      range = sel.getRangeAt(0);
      isCollapsed = sel.isCollapsed || range.collapsed;
    } else if (savedVisualRangeRef.current && wysiwygRef.current.contains(savedVisualRangeRef.current.commonAncestorContainer)) {
      range = savedVisualRangeRef.current;
      isCollapsed = range.collapsed;
      restoreVisualSelection(false);
    } else {
      focusVisualEditorEnd();
      const curSel = window.getSelection();
      if (curSel && curSel.rangeCount > 0) {
        range = curSel.getRangeAt(0);
        isCollapsed = true;
      }
    }

    // 1. If format is active AND cursor is collapsed, handle exiting/deactivating the format
    if (isCollapsed && isFormatActive && formatKey && range) {
      let activeElement: HTMLElement | null = null;
      let temp = range.startContainer as Node | null;
      while (temp && temp !== wysiwygRef.current) {
        if (temp.nodeType === Node.ELEMENT_NODE) {
          const tagName = (temp as HTMLElement).tagName.toUpperCase();
          if (formatKey === 'bold' && (tagName === 'STRONG' || tagName === 'B')) {
            activeElement = temp as HTMLElement;
            break;
          }
          if (formatKey === 'italic' && (tagName === 'EM' || tagName === 'I')) {
            activeElement = temp as HTMLElement;
            break;
          }
          if (formatKey === 'strikethrough' && (tagName === 'STRIKE' || tagName === 'DEL' || tagName === 'S')) {
            activeElement = temp as HTMLElement;
            break;
          }
          if (formatKey === 'sub' && tagName === 'SUB') {
            activeElement = temp as HTMLElement;
            break;
          }
          if (formatKey === 'sup' && tagName === 'SUP') {
            activeElement = temp as HTMLElement;
            break;
          }
          if (formatKey === 'code' && tagName === 'CODE') {
            activeElement = temp as HTMLElement;
            break;
          }
          if (formatKey === 'phishy' && (tagName === 'SPAN' || tagName === 'DIV') && (temp as HTMLElement).classList.contains('phishy')) {
            activeElement = temp as HTMLElement;
            break;
          }
        }
        temp = temp.parentNode;
      }

      if (activeElement) {
        const cleanText = (activeElement.textContent || '').replace(/[\u200B\s\n]/g, '');
        const parent = activeElement.parentNode;

        if (cleanText === '' && parent) {
          const zwsp = document.createTextNode('\u200B');
          parent.insertBefore(zwsp, activeElement);
          parent.removeChild(activeElement);

          const newRange = document.createRange();
          newRange.setStart(zwsp, 1);
          newRange.setEnd(zwsp, 1);

          const currentSel = window.getSelection();
          if (currentSel) {
            currentSel.removeAllRanges();
            currentSel.addRange(newRange);
          }
          if (wysiwygRef.current) {
            wysiwygRef.current.focus({ preventScroll: true });
          }
          savedVisualRangeRef.current = newRange.cloneRange();
          setActiveFormats(prev => ({ ...prev, [formatKey!]: false }));
          updateContentFromWysiwyg();
          return;
        }

        if (parent) {
          const zwsp = document.createTextNode('\u200B');
          parent.insertBefore(zwsp, activeElement.nextSibling);

          const newRange = document.createRange();
          newRange.setStart(zwsp, 1);
          newRange.setEnd(zwsp, 1);

          const currentSel = window.getSelection();
          if (currentSel) {
            currentSel.removeAllRanges();
            currentSel.addRange(newRange);
          }

          if (wysiwygRef.current) {
            wysiwygRef.current.focus({ preventScroll: true });
          }

          savedVisualRangeRef.current = newRange.cloneRange();
          setActiveFormats(prev => ({ ...prev, [formatKey!]: false }));
          updateContentFromWysiwyg();
          return;
        }
      }
    }

    // 2. Determine if we should expand the word when restoring selection
    let shouldExpandWord = false;
    if (isCollapsed && range && !isFormatActive) {
      const node = range.startContainer;
      const offset = range.startOffset;
      if (node && node.nodeType === Node.TEXT_NODE) {
        const textValue = node.nodeValue || '';
        const wordBoundaryRegex = /[\s\n.,!?;:"'()[\]{}*~`<>#_]/;
        let wStart = offset;
        let wEnd = offset;
        while (wStart > 0 && !wordBoundaryRegex.test(textValue[wStart - 1])) {
          wStart--;
        }
        while (wEnd < textValue.length && !wordBoundaryRegex.test(textValue[wEnd])) {
          wEnd++;
        }

        if (wStart < wEnd && offset > wStart && offset < wEnd) {
          shouldExpandWord = true;
        }
      }
    }

    // 3. If cursor is collapsed and not inside a word to expand, activate continuous formatted typing
    if (isCollapsed && !shouldExpandWord && formatKey && range) {
      let tagToCreate = '';
      if (formatKey === 'bold') tagToCreate = 'strong';
      else if (formatKey === 'italic') tagToCreate = 'em';
      else if (formatKey === 'strikethrough') tagToCreate = 'del';
      else if (formatKey === 'sub') tagToCreate = 'sub';
      else if (formatKey === 'sup') tagToCreate = 'sup';
      else if (formatKey === 'code') tagToCreate = 'code';
      else if (formatKey === 'phishy') tagToCreate = 'span';

      if (tagToCreate) {
        const el = document.createElement(tagToCreate);
        if (formatKey === 'phishy') {
          el.className = 'phishy';
        }
        const zwsp = document.createTextNode('\u200B');
        el.appendChild(zwsp);

        range.deleteContents();
        range.insertNode(el);

        const newRange = document.createRange();
        newRange.setStart(zwsp, 1);
        newRange.setEnd(zwsp, 1);

        const currentSel = window.getSelection();
        if (currentSel) {
          currentSel.removeAllRanges();
          currentSel.addRange(newRange);
        }

        if (wysiwygRef.current) {
          wysiwygRef.current.focus({ preventScroll: true });
        }

        savedVisualRangeRef.current = newRange.cloneRange();
        setActiveFormats(prev => ({ ...prev, [formatKey!]: true }));
        updateContentFromWysiwyg();
        return;
      }
    }

    restoreVisualSelection(shouldExpandWord);

    let command = '';
    if (prefix === '**') command = 'bold';
    else if (prefix === '*') command = 'italic';
    else if (prefix === '~~') command = 'strikeThrough';
    else if (prefix === '<sub>') command = 'subscript';
    else if (prefix === '<sup>') command = 'superscript';

    if (command) {
      document.execCommand(command, false);
      const selAfter = window.getSelection();
      if (selAfter && selAfter.rangeCount > 0 && shouldExpandWord) {
        selAfter.collapseToEnd();
        savedVisualRangeRef.current = selAfter.getRangeAt(0).cloneRange();
        updateContentFromWysiwyg();
        return;
      }
    } else {
      if (prefix === '`') {
        const text = getVisualSelectionHtml() || '';
        insertHtmlAtCursor(`<code>${text}</code>`);
        if (!text) {
          setActiveFormats(prev => ({ ...prev, code: true }));
        }
      } else if (prefix === '```\n') {
        const text = getVisualSelectionHtml() || 'code block';
        insertHtmlAtCursor(`<pre><code>${text}</code></pre>`);
      } else if (prefix === '<div class="phishy">') {
        const curSel = window.getSelection();
        const currentRange = (curSel && curSel.rangeCount > 0) ? curSel.getRangeAt(0) : savedVisualRangeRef.current;

        let unwrapped = false;
        if (currentRange && wysiwygRef.current) {
          unwrapped = unwrapPhishyFromRange(currentRange, wysiwygRef.current);
        }

        if (unwrapped) {
          setActiveFormats(prev => ({ ...prev, phishy: false }));
        } else {
          const text = getVisualSelectionHtml() || '';
          insertHtmlAtCursor(`<span class="phishy">${text || '&#8203;'}</span>`);
          setActiveFormats(prev => ({ ...prev, phishy: true }));
        }
      } else if (prefix.includes('text-left') || prefix === '<div class="text-left">\n') {
        const text = getVisualSelectionHtml() || '';
        insertHtmlAtCursor(`<div class="text-left">${text}</div>`);
      } else if (prefix.includes('text-right') || prefix === '<div class="text-right">\n') {
        const text = getVisualSelectionHtml() || '';
        insertHtmlAtCursor(`<div class="text-right">${text}</div>`);
      } else if (prefix.includes('text-justify') || prefix === '<div class="text-justify">\n') {
        const text = getVisualSelectionHtml() || '';
        insertHtmlAtCursor(`<div class="text-justify">${text}</div>`);
      } else if (prefix.includes('<center>') || prefix === '<center>\n') {
        const text = getVisualSelectionHtml() || '';
        insertHtmlAtCursor(`<center>${text}</center>`);
      } else {
        const text = getVisualSelectionHtml() || '';
        insertHtmlAtCursor(`${prefix}${text}${suffix}`);
      }
    }
    updateContentFromWysiwyg();
  }, [
    activeFormats,
    focusVisualEditorEnd,
    getVisualSelectionHtml,
    insertHtmlAtCursor,
    restoreVisualSelection,
    savedVisualRangeRef,
    setActiveFormats,
    updateContentFromWysiwyg,
    recordBeforeMutation,
    wysiwygRef,
  ]);

  return {
    fmtVisual,
  };
}
