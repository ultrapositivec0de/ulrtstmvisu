import { useCallback } from 'react';

interface WysiwygHeadingBreakoutConfig {
  wysiwygRef: React.RefObject<HTMLDivElement | null>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
  scrollCaretIntoView: (block?: ScrollLogicalPosition) => void;
}

export function useWysiwygHeadingBreakout({
  wysiwygRef,
  savedVisualRangeRef,
  updateContentFromWysiwyg,
  scrollCaretIntoView,
}: WysiwygHeadingBreakoutConfig) {
  const tryHeadingEnterBreakout = useCallback(
    (shiftKey: boolean = false): boolean => {
      if (shiftKey) return false;
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !wysiwygRef.current) return false;
      const range = sel.getRangeAt(0);
      const node = range.startContainer;
      if (!node) return false;

      let headingEl: HTMLElement | null = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement);
      while (headingEl && headingEl !== wysiwygRef.current && !['H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(headingEl.tagName)) {
        headingEl = headingEl.parentElement;
      }

      if (!headingEl || headingEl === wysiwygRef.current) return false;
      const parent = headingEl.parentNode;
      if (!parent) return false;

      const headingText = (headingEl.textContent || '').replace(/[\u200B\s\n]/g, '');

      // Case 1: Heading is completely empty -> turn into standard paragraph
      if (headingText === '') {
        const p = document.createElement('p');
        p.innerHTML = '<br>';
        parent.replaceChild(p, headingEl);

        const newRange = document.createRange();
        newRange.selectNodeContents(p);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);
        savedVisualRangeRef.current = newRange.cloneRange();
        if (wysiwygRef.current) wysiwygRef.current.focus({ preventScroll: true });
        updateContentFromWysiwyg();
        return true;
      }

      // Case 2: Check if cursor is at the end, beginning, or middle
      const marker = document.createElement('span');
      marker.id = 'temp-heading-marker';
      try {
        range.insertNode(marker);

        const hasText = (n: Node): boolean => {
          if (n.nodeType === Node.TEXT_NODE) {
            return (n.nodeValue?.replace(/[\u200B\s\n]/g, '') || '').length > 0;
          }
          if (n.nodeType === Node.ELEMENT_NODE) {
            const el = n as HTMLElement;
            if (el.tagName === 'BR' || el.id === 'temp-heading-marker') return false;
            return (el.textContent?.replace(/[\u200B\s\n]/g, '') || '').length > 0;
          }
          return false;
        };

        // Scan left from marker
        let isLeftEmpty = true;
        let currLeft: Node | null = marker;
        while (currLeft && currLeft !== headingEl) {
          let sib = currLeft.previousSibling;
          while (sib) {
            if (sib.nodeType === Node.ELEMENT_NODE && (sib as HTMLElement).tagName === 'BR') break;
            if (hasText(sib)) {
              isLeftEmpty = false;
              break;
            }
            sib = sib.previousSibling;
          }
          if (!isLeftEmpty || (currLeft.previousSibling && (currLeft.previousSibling as HTMLElement).tagName === 'BR')) break;
          currLeft = currLeft.parentNode;
        }

        // Scan right from marker
        let isRightEmpty = true;
        let currRight: Node | null = marker;
        while (currRight && currRight !== headingEl) {
          let sib = currRight.nextSibling;
          while (sib) {
            if (sib.nodeType === Node.ELEMENT_NODE && (sib as HTMLElement).tagName === 'BR') break;
            if (hasText(sib)) {
              isRightEmpty = false;
              break;
            }
            sib = sib.nextSibling;
          }
          if (!isRightEmpty || (currRight.nextSibling && (currRight.nextSibling as HTMLElement).tagName === 'BR')) break;
          currRight = currRight.parentNode;
        }

        let directChild: Node | null = marker;
        while (directChild && directChild.parentNode !== headingEl) {
          directChild = directChild.parentNode;
        }

        if (directChild) {
          // If at the end of the heading: preserve heading content and create <p><br></p> AFTER heading
          if (isRightEmpty) {
            if (marker.parentNode) marker.parentNode.removeChild(marker);

            const lastChild = headingEl.lastChild;
            if (lastChild && lastChild.nodeType === Node.ELEMENT_NODE && (lastChild as HTMLElement).tagName === 'BR') {
              headingEl.removeChild(lastChild);
            }
            if (headingEl.childNodes.length === 0) {
              headingEl.innerHTML = '<br>';
            }

            const p = document.createElement('p');
            p.innerHTML = '<br>';
            parent.insertBefore(p, headingEl.nextSibling);

            const newRange = document.createRange();
            newRange.selectNodeContents(p);
            newRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(newRange);
            savedVisualRangeRef.current = newRange.cloneRange();
            if (wysiwygRef.current) wysiwygRef.current.focus({ preventScroll: true });
            updateContentFromWysiwyg();
            return true;
          }

          // If at the beginning of the heading: preserve heading content and create <p><br></p> BEFORE heading
          if (isLeftEmpty) {
            if (marker.parentNode) marker.parentNode.removeChild(marker);

            const p = document.createElement('p');
            p.innerHTML = '<br>';
            parent.insertBefore(p, headingEl);

            const newRange = document.createRange();
            newRange.selectNodeContents(headingEl);
            newRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(newRange);
            savedVisualRangeRef.current = newRange.cloneRange();
            if (wysiwygRef.current) wysiwygRef.current.focus({ preventScroll: true });
            updateContentFromWysiwyg();
            return true;
          }

          // If in the middle of the heading: split at the marker
          const childs: Node[] = Array.from(headingEl.childNodes);
          const directIndex = childs.indexOf(directChild);
          const leftChildren = directIndex > 0 ? childs.slice(0, directIndex) : [];
          const rightChildren = directIndex + 1 < childs.length ? childs.slice(directIndex + 1) : [];

          while (
            leftChildren.length > 0 &&
            leftChildren[leftChildren.length - 1].nodeType === Node.ELEMENT_NODE &&
            (leftChildren[leftChildren.length - 1] as HTMLElement).tagName === 'BR'
          ) {
            leftChildren.pop();
          }
          while (
            rightChildren.length > 0 &&
            rightChildren[0].nodeType === Node.ELEMENT_NODE &&
            (rightChildren[0] as HTMLElement).tagName === 'BR'
          ) {
            rightChildren.shift();
          }

          const leftHeading = headingEl;
          const rightHeading = document.createElement(leftHeading.tagName.toLowerCase());
          rightHeading.className = leftHeading.className;

          leftHeading.innerHTML = '';
          leftChildren.forEach((c) => leftHeading.appendChild(c));

          rightHeading.innerHTML = '';
          if (rightChildren.length > 0) {
            rightChildren.forEach((c) => rightHeading.appendChild(c));
          } else {
            rightHeading.innerHTML = '<br>';
          }

          parent.insertBefore(rightHeading, leftHeading.nextSibling);

          const newRange = document.createRange();
          newRange.selectNodeContents(rightHeading);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          savedVisualRangeRef.current = newRange.cloneRange();
          if (wysiwygRef.current) wysiwygRef.current.focus({ preventScroll: true });
          updateContentFromWysiwyg();
          return true;
        }
      } catch (err) {
        console.warn('Heading breakout error:', err);
      } finally {
        if (marker.parentNode) {
          marker.parentNode.removeChild(marker);
        }
      }
      return false;
    },
    [wysiwygRef, savedVisualRangeRef, updateContentFromWysiwyg]
  );

  const handleWysiwygBeforeInput = useCallback(
    (e: any) => {
      if (e.inputType === 'insertParagraph' || e.inputType === 'insertLineBreak') {
        if (tryHeadingEnterBreakout(false)) {
          e.preventDefault();
        }
      }
      requestAnimationFrame(() => {
        scrollCaretIntoView('nearest');
      });
    },
    [tryHeadingEnterBreakout, scrollCaretIntoView]
  );

  return {
    tryHeadingEnterBreakout,
    handleWysiwygBeforeInput,
  };
}
