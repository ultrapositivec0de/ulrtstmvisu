import React from 'react';
import { ActiveFormats } from '../../useWysiwygSync';

interface WysiwygEscapeContext {
  e: React.KeyboardEvent<HTMLDivElement>;
  wysiwyg: HTMLDivElement;
  activeFormats: ActiveFormats;
  setActiveFormats: React.Dispatch<React.SetStateAction<ActiveFormats>>;
  savedVisualRangeRef: React.MutableRefObject<Range | null>;
  updateContentFromWysiwyg: (forceImmediate?: boolean) => void;
}

/**
 * Handles breaking out of formatting/styled containers (quotes, headings, centered blocks,
 * pull-left/right, phishy, pre, lists) when pressing Enter on an empty line inside them.
 * Returns `true` if handled.
 */
export function handleWysiwygContainerEscapeEnter({
  e,
  wysiwyg,
  activeFormats,
  setActiveFormats,
  savedVisualRangeRef,
  updateContentFromWysiwyg,
}: WysiwygEscapeContext): boolean {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0) return false;

  const range = sel.getRangeAt(0);
  const node: Node | null = range.startContainer;
  if (!node) return false;

  // Find the block container we might want to escape
  let escapeTarget: HTMLElement | null =
    node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement);
  while (
    escapeTarget &&
    escapeTarget !== wysiwyg &&
    !['BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'PRE', 'CENTER'].includes(escapeTarget.tagName) &&
    !(
      (escapeTarget.tagName === 'DIV' || escapeTarget.tagName === 'SPAN') &&
      Array.from(escapeTarget.classList).some((c) => c.startsWith('text-') || c.startsWith('pull-') || c === 'phishy')
    )
  ) {
    escapeTarget = escapeTarget.parentElement;
  }

  if (escapeTarget && escapeTarget !== wysiwyg) {
    const marker = document.createElement('span');
    marker.id = 'temp-caret-marker';
    try {
      range.insertNode(marker);

      const hasText = (n: Node): boolean => {
        if (n.nodeType === Node.TEXT_NODE) {
          return (n.nodeValue?.replace(/[\u200B\s\n]/g, '') || '').length > 0;
        }
        if (n.nodeType === Node.ELEMENT_NODE) {
          const el = n as HTMLElement;
          if (el.tagName === 'BR' || el.id === 'temp-caret-marker') return false;
          return (el.textContent?.replace(/[\u200B\s\n]/g, '') || '').length > 0;
        }
        return false;
      };

      // Scan left for any text on the current line
      let isLeftEmpty = true;
      let currLeft: Node | null = marker;
      while (currLeft && currLeft !== escapeTarget) {
        let sib = currLeft.previousSibling;
        while (sib) {
          if (sib.nodeType === Node.ELEMENT_NODE && (sib as HTMLElement).tagName === 'BR') {
            break;
          }
          if (hasText(sib)) {
            isLeftEmpty = false;
            break;
          }
          sib = sib.previousSibling;
        }
        if (!isLeftEmpty || (currLeft.previousSibling && (currLeft.previousSibling as HTMLElement).tagName === 'BR')) {
          break;
        }
        currLeft = currLeft.parentNode;
      }

      // Scan right for any text on the current line
      let isRightEmpty = true;
      let currRight: Node | null = marker;
      while (currRight && currRight !== escapeTarget) {
        let sib = currRight.nextSibling;
        while (sib) {
          if (sib.nodeType === Node.ELEMENT_NODE && (sib as HTMLElement).tagName === 'BR') {
            break;
          }
          if (hasText(sib)) {
            isRightEmpty = false;
            break;
          }
          sib = sib.nextSibling;
        }
        if (!isRightEmpty || (currRight.nextSibling && (currRight.nextSibling as HTMLElement).tagName === 'BR')) {
          break;
        }
        currRight = currRight.parentNode;
      }

      if (isLeftEmpty && isRightEmpty) {
        e.preventDefault();

        let containingBlock: HTMLElement = escapeTarget;
        while (
          containingBlock.parentElement &&
          containingBlock.parentElement !== wysiwyg &&
          !['P', 'DIV', 'LI', 'BLOCKQUOTE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6'].includes(containingBlock.tagName)
        ) {
          containingBlock = containingBlock.parentElement;
        }

        const rLeft = document.createRange();
        rLeft.setStart(containingBlock, 0);
        rLeft.setEndBefore(marker);
        const leftFrag = rLeft.cloneContents();

        const rRight = document.createRange();
        rRight.setStartAfter(marker);
        rRight.setEnd(containingBlock, containingBlock.childNodes.length);
        const rightFrag = rRight.cloneContents();

        if (marker.parentNode) {
          marker.parentNode.removeChild(marker);
        }

        while (
          leftFrag.lastChild &&
          ((leftFrag.lastChild.nodeType === Node.ELEMENT_NODE && (leftFrag.lastChild as HTMLElement).tagName === 'BR') ||
            (leftFrag.lastChild.nodeType === Node.TEXT_NODE && !(leftFrag.lastChild.nodeValue?.replace(/[\u200B\s\n]/g, ''))))
        ) {
          leftFrag.removeChild(leftFrag.lastChild);
        }

        while (
          rightFrag.firstChild &&
          ((rightFrag.firstChild.nodeType === Node.ELEMENT_NODE && (rightFrag.firstChild as HTMLElement).tagName === 'BR') ||
            (rightFrag.firstChild.nodeType === Node.TEXT_NODE && !(rightFrag.firstChild.nodeValue?.replace(/[\u200B\s\n]/g, ''))))
        ) {
          rightFrag.removeChild(rightFrag.firstChild);
        }

        const checkFragHasContent = (frag: DocumentFragment) => {
          if ((frag.textContent || '').replace(/[\u200B\s\n]/g, '').length > 0) return true;
          if (frag.querySelector('img, iframe, video, td, th, hr')) return true;
          return false;
        };

        const leftHasContent = checkFragHasContent(leftFrag);
        const rightHasContent = checkFragHasContent(rightFrag);

        let targetP: HTMLElement;
        const parentNode = containingBlock.parentNode;

        if (parentNode) {
          if (leftHasContent && rightHasContent) {
            const rightBlock = document.createElement(containingBlock.tagName.toLowerCase());
            rightBlock.className = containingBlock.className;
            containingBlock.innerHTML = '';
            containingBlock.appendChild(leftFrag);
            rightBlock.appendChild(rightFrag);

            const p = document.createElement('p');
            p.innerHTML = '<br>';
            parentNode.insertBefore(rightBlock, containingBlock.nextSibling);
            parentNode.insertBefore(p, rightBlock);
            targetP = p;
          } else if (leftHasContent) {
            containingBlock.innerHTML = '';
            containingBlock.appendChild(leftFrag);

            const p = document.createElement('p');
            p.innerHTML = '<br>';
            parentNode.insertBefore(p, containingBlock.nextSibling);
            targetP = p;
          } else if (rightHasContent) {
            containingBlock.innerHTML = '';
            containingBlock.appendChild(rightFrag);

            const p = document.createElement('p');
            p.innerHTML = '<br>';
            parentNode.insertBefore(p, containingBlock);
            targetP = p;
          } else {
            containingBlock.className = '';
            containingBlock.removeAttribute('class');
            containingBlock.innerHTML = '<br>';
            targetP = containingBlock;
          }

          setActiveFormats((prev) => ({
            ...prev,
            phishy: false,
            bold: false,
            italic: false,
            code: false,
            strikethrough: false,
            sub: false,
            sup: false,
          }));

          const newRange = document.createRange();
          newRange.selectNodeContents(targetP);
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);
          savedVisualRangeRef.current = newRange.cloneRange();
          targetP.focus();

          updateContentFromWysiwyg();
          return true;
        }
      }
    } catch (err) {
      console.warn('Unified escape breakout error:', err);
    } finally {
      if (marker.parentNode) {
        marker.parentNode.removeChild(marker);
      }
    }
  }

  let blockNode = node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as HTMLElement);
  while (
    blockNode &&
    blockNode !== wysiwyg &&
    !['P', 'DIV', 'BLOCKQUOTE', 'LI', 'CENTER', 'PRE'].includes(blockNode.tagName)
  ) {
    blockNode = blockNode.parentElement;
  }

  if (blockNode && blockNode !== wysiwyg) {
    const textContent = blockNode.textContent?.replace(/\u200B/g, '').trim();
    if (textContent === '' || textContent === undefined) {
      const formattingTags = ['B', 'STRONG', 'I', 'EM', 'STRIKE', 'S', 'CODE', 'SUB', 'SUP', 'SPAN'];
      const hasFormattingElements = Array.from(blockNode.querySelectorAll('*')).some((el) =>
        formattingTags.includes(el.tagName)
      );
      const hasActiveFormats =
        activeFormats.bold ||
        activeFormats.italic ||
        activeFormats.strikethrough ||
        activeFormats.sub ||
        activeFormats.sup ||
        activeFormats.code ||
        activeFormats.phishy;

      if (hasFormattingElements || hasActiveFormats) {
        blockNode.innerHTML = '<br>';

        try {
          if (document.queryCommandState('bold')) document.execCommand('bold', false);
          if (document.queryCommandState('italic')) document.execCommand('italic', false);
          if (document.queryCommandState('strikeThrough')) document.execCommand('strikeThrough', false);
          if (document.queryCommandState('subscript')) document.execCommand('subscript', false);
          if (document.queryCommandState('superscript')) document.execCommand('superscript', false);
        } catch (err) {
          console.warn('Failed to clear commands:', err);
        }

        setActiveFormats({
          bold: false,
          italic: false,
          code: false,
          strikethrough: false,
          sub: false,
          sup: false,
          phishy: false,
        });
      }

      let curr: HTMLElement | null = blockNode as HTMLElement;
      let containerToEscape: HTMLElement | null = null;
      while (curr && curr !== wysiwyg) {
        if (
          ['BLOCKQUOTE', 'PRE', 'CENTER', 'UL', 'OL'].includes(curr.tagName) ||
          ((curr.tagName === 'DIV' || curr.tagName === 'SPAN') &&
            Array.from(curr.classList).some((c) => c.startsWith('text-') || c.startsWith('pull-') || c === 'phishy'))
        ) {
          containerToEscape = curr;
          break;
        }
        curr = curr.parentNode as HTMLElement;
      }

      if (containerToEscape) {
        e.preventDefault();

        const p = document.createElement('p');
        p.innerHTML = '<br>';

        const targetParent = containerToEscape.parentNode;
        const targetSibling = containerToEscape.nextSibling;

        if (targetSibling) {
          targetParent?.insertBefore(p, targetSibling);
        } else {
          targetParent?.appendChild(p);
        }

        const containerTextContent = containerToEscape.textContent?.replace(/\u200B/g, '').trim();
        if (!containerTextContent) {
          containerToEscape.parentNode?.removeChild(containerToEscape);
        } else if (blockNode !== containerToEscape && containerToEscape.contains(blockNode)) {
          blockNode.parentNode?.removeChild(blockNode);
        }

        const newRange = document.createRange();
        newRange.selectNodeContents(p);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);
        savedVisualRangeRef.current = newRange.cloneRange();
        p.focus();

        updateContentFromWysiwyg();
        return true;
      } else if (hasFormattingElements || hasActiveFormats) {
        e.preventDefault();
        const newRange = document.createRange();
        newRange.selectNodeContents(blockNode);
        newRange.collapse(true);
        sel.removeAllRanges();
        sel.addRange(newRange);
        savedVisualRangeRef.current = newRange.cloneRange();
        blockNode.focus();

        updateContentFromWysiwyg();
        return true;
      }
    }
  }

  return false;
}
