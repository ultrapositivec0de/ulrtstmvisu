import React from 'react';

interface WysiwygDeletionContext {
  e: React.KeyboardEvent<HTMLDivElement>;
  wysiwyg: HTMLDivElement;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
}

/**
 * Protects structural containers (lists, phishy, headings, pull-*, tables, blockquotes)
 * during collapsed Backspace/Delete keystrokes in the WYSIWYG editor and cleanly
 * deletes empty paragraphs or list items. Returns `true` if handled.
 */
export function handleWysiwygBackspaceDelete({
  e,
  wysiwyg,
  savedVisualRangeRef,
  updateContentFromWysiwyg,
}: WysiwygDeletionContext): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return false;

  const range = sel.getRangeAt(0);
  const startNode = range.startContainer;
  const startOffset = range.startOffset;

  const isAtStartOf = (container: HTMLElement): boolean => {
    try {
      const preRange = document.createRange();
      preRange.setStart(container, 0);
      preRange.setEnd(startNode, startOffset);
      const textBefore = (preRange.cloneContents().textContent || '').replace(/[\u200B\s\n]/g, '');
      const hasMedia = !!preRange.cloneContents().querySelector?.('img, iframe, video, hr, table');
      return textBefore.length === 0 && !hasMedia;
    } catch {
      return false;
    }
  };

  const isAtEndOf = (container: HTMLElement): boolean => {
    try {
      const postRange = document.createRange();
      postRange.setStart(startNode, startOffset);
      postRange.setEnd(container, container.childNodes.length);
      const textAfter = (postRange.cloneContents().textContent || '').replace(/[\u200B\s\n]/g, '');
      const hasMedia = !!postRange.cloneContents().querySelector?.('img, iframe, video, hr, table');
      return textAfter.length === 0 && !hasMedia;
    } catch {
      return false;
    }
  };

  let blockElement: HTMLElement | null =
    startNode.nodeType === Node.TEXT_NODE ? startNode.parentElement : (startNode as HTMLElement);
  while (
    blockElement &&
    blockElement.parentElement &&
    blockElement.parentElement !== wysiwyg &&
    !['P', 'DIV', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'CENTER', 'PRE', 'TABLE', 'TR', 'TD', 'TH'].includes(blockElement.tagName)
  ) {
    blockElement = blockElement.parentElement;
  }

  const findSpecialContainer = (start: Node | null): HTMLElement | null => {
    let curr: Node | null = start;
    if (curr && curr.nodeType === Node.TEXT_NODE) curr = curr.parentElement;
    while (curr && curr !== wysiwyg) {
      if (curr.nodeType === Node.ELEMENT_NODE) {
        const el = curr as HTMLElement;
        const tag = el.tagName.toUpperCase();
        if (['LI', 'BLOCKQUOTE', 'PRE', 'CENTER', 'TABLE', 'TR', 'TD', 'TH'].includes(tag)) {
          return el;
        }
        if (['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(tag)) {
          return el;
        }
        if (el.classList.contains('phishy') || el.classList.contains('text-blue') || el.classList.contains('text-green')) {
          return el;
        }
        const classes = Array.from(el.classList);
        if (classes.some((c) => c.startsWith('pull-') || c.startsWith('text-'))) {
          return el;
        }
      }
      curr = curr.parentElement;
    }
    return null;
  };

  const specialContainer = findSpecialContainer(startNode);

  if (e.key === 'Backspace') {
    if (blockElement && blockElement !== wysiwyg) {
      const blockText = (blockElement.textContent || '').replace(/[\u200B\s\n]/g, '');
      const hasMedia = !!blockElement.querySelector?.('img, iframe, video, hr, table');
      const isBlockEmpty = blockText.length === 0 && !hasMedia;

      if (isBlockEmpty) {
        if (blockElement.tagName === 'LI') {
          e.preventDefault();
          const ulOrOl = blockElement.parentElement;
          const prevLi = blockElement.previousElementSibling;
          const nextLi = blockElement.nextElementSibling;
          blockElement.remove();

          if (prevLi) {
            const newRange = document.createRange();
            newRange.selectNodeContents(prevLi);
            newRange.collapse(false);
            sel.removeAllRanges();
            sel.addRange(newRange);
            savedVisualRangeRef.current = newRange.cloneRange();
          } else if (nextLi) {
            const newRange = document.createRange();
            newRange.selectNodeContents(nextLi);
            newRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(newRange);
            savedVisualRangeRef.current = newRange.cloneRange();
          } else if (ulOrOl) {
            const p = document.createElement('p');
            p.innerHTML = '<br>';
            ulOrOl.replaceWith(p);
            const newRange = document.createRange();
            newRange.selectNodeContents(p);
            newRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(newRange);
            savedVisualRangeRef.current = newRange.cloneRange();
          }
          updateContentFromWysiwyg();
          return true;
        }

        if (specialContainer && specialContainer === blockElement) {
          e.preventDefault();
          const p = document.createElement('p');
          p.innerHTML = '<br>';
          specialContainer.replaceWith(p);
          const newRange = document.createRange();
          newRange.selectNodeContents(p);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          savedVisualRangeRef.current = newRange.cloneRange();
          updateContentFromWysiwyg();
          return true;
        }

        const prevSibling = blockElement.previousElementSibling;
        if (prevSibling) {
          e.preventDefault();
          blockElement.remove();
          const newRange = document.createRange();
          newRange.selectNodeContents(prevSibling);
          newRange.collapse(false);
          sel.removeAllRanges();
          sel.addRange(newRange);
          savedVisualRangeRef.current = newRange.cloneRange();
          updateContentFromWysiwyg();
          return true;
        }
      }
    }

    if (specialContainer && isAtStartOf(specialContainer)) {
      const containerText = (specialContainer.textContent || '').replace(/[\u200B\s\n]/g, '');
      const hasMedia = !!specialContainer.querySelector?.('img, iframe, video, hr, table');
      const hasContent = containerText.length > 0 || hasMedia;

      if (hasContent) {
        if (specialContainer.tagName === 'LI') {
          if (!specialContainer.previousElementSibling) {
            e.preventDefault();
            return true;
          }
        } else {
          e.preventDefault();
          return true;
        }
      }
    }
  }

  if (e.key === 'Delete') {
    if (blockElement && isAtEndOf(blockElement)) {
      const nextSibling = blockElement.nextElementSibling as HTMLElement | null;
      if (nextSibling) {
        const nextText = (nextSibling.textContent || '').replace(/[\u200B\s\n]/g, '');
        const nextHasMedia = !!nextSibling.querySelector?.('img, iframe, video, hr, table');
        const nextIsEmpty = nextText.length === 0 && !nextHasMedia;

        if (nextIsEmpty) {
          e.preventDefault();
          nextSibling.remove();
          updateContentFromWysiwyg();
          return true;
        } else {
          const isNextSpecial =
            ['UL', 'OL', 'TABLE', 'BLOCKQUOTE', 'PRE', 'CENTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(nextSibling.tagName) ||
            nextSibling.classList.contains('phishy') ||
            nextSibling.classList.contains('text-blue') ||
            nextSibling.classList.contains('text-green') ||
            Array.from(nextSibling.classList).some((c) => c.startsWith('pull-') || c.startsWith('text-'));

          if (isNextSpecial) {
            e.preventDefault();
            return true;
          }
        }
      }
    }
  }

  return false;
}
