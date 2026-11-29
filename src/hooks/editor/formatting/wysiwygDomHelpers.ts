/**
 * Unwraps any `.phishy` wrapper element enclosing or contained within `range`
 * inside the WYSIWYG container, restoring selection around the unwrapped nodes.
 * Returns `true` if any `.phishy` wrapper was unwrapped.
 */
export function unwrapPhishyFromRange(range: Range, wysiwyg: HTMLElement): boolean {
  // 1. Check if range is inside an existing .phishy ancestor
  let phishyAncestor: HTMLElement | null = null;
  let temp: Node | null = range.commonAncestorContainer;
  while (temp && temp !== wysiwyg) {
    if (temp.nodeType === Node.ELEMENT_NODE && (temp as HTMLElement).classList.contains('phishy')) {
      phishyAncestor = temp as HTMLElement;
      break;
    }
    temp = temp.parentNode;
  }

  if (!phishyAncestor) {
    let startTemp: Node | null = range.startContainer;
    while (startTemp && startTemp !== wysiwyg) {
      if (startTemp.nodeType === Node.ELEMENT_NODE && (startTemp as HTMLElement).classList.contains('phishy')) {
        phishyAncestor = startTemp as HTMLElement;
        break;
      }
      startTemp = startTemp.parentNode;
    }
  }

  if (!phishyAncestor) {
    let endTemp: Node | null = range.endContainer;
    while (endTemp && endTemp !== wysiwyg) {
      if (endTemp.nodeType === Node.ELEMENT_NODE && (endTemp as HTMLElement).classList.contains('phishy')) {
        phishyAncestor = endTemp as HTMLElement;
        break;
      }
      endTemp = endTemp.parentNode;
    }
  }

  if (phishyAncestor) {
    const parent = phishyAncestor.parentNode;
    if (!parent) return false;

    const phishyRange = document.createRange();
    phishyRange.selectNodeContents(phishyAncestor);

    const isWhole =
      (range.compareBoundaryPoints(Range.START_TO_START, phishyRange) <= 0 &&
        range.compareBoundaryPoints(Range.END_TO_END, phishyRange) >= 0) ||
      range.toString().trim() === (phishyAncestor.textContent || '').trim();

    if (isWhole) {
      const frag = document.createDocumentFragment();
      while (phishyAncestor.firstChild) {
        frag.appendChild(phishyAncestor.firstChild);
      }
      const firstNode = frag.firstChild;
      const lastNode = frag.lastChild;
      parent.replaceChild(frag, phishyAncestor);

      if (firstNode && lastNode) {
        const newRange = document.createRange();
        newRange.setStartBefore(firstNode);
        newRange.setEndAfter(lastNode);
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(newRange);
        }
      }
      return true;
    } else {
      // Partial selection inside phishyAncestor
      const extracted = range.extractContents();

      extracted.querySelectorAll?.('.phishy').forEach((el) => {
        const p = el.parentNode;
        if (p) {
          while (el.firstChild) p.insertBefore(el.firstChild, el);
          p.removeChild(el);
        }
      });

      const firstNode = extracted.firstChild;
      const lastNode = extracted.lastChild;
      range.insertNode(extracted);

      // Clean up empty .phishy elements in wysiwyg
      wysiwyg.querySelectorAll('.phishy').forEach((el) => {
        const txt = el.textContent?.replace(/\u200B/g, '').trim();
        if (!txt && el.parentNode) {
          el.parentNode.removeChild(el);
        }
      });

      if (firstNode && lastNode) {
        const newRange = document.createRange();
        newRange.setStartBefore(firstNode);
        newRange.setEndAfter(lastNode);
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(newRange);
        }
      }
      return true;
    }
  }

  // 2. Check if the range contains .phishy elements inside
  const clone = range.cloneContents();
  const insidePhishy = clone.querySelectorAll?.('.phishy');
  if (insidePhishy && insidePhishy.length > 0) {
    const extracted = range.extractContents();
    extracted.querySelectorAll?.('.phishy').forEach((el) => {
      const p = el.parentNode;
      if (p) {
        while (el.firstChild) p.insertBefore(el.firstChild, el);
        p.removeChild(el);
      }
    });
    const firstNode = extracted.firstChild;
    const lastNode = extracted.lastChild;
    range.insertNode(extracted);

    if (firstNode && lastNode) {
      const newRange = document.createRange();
      newRange.setStartBefore(firstNode);
      newRange.setEndAfter(lastNode);
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(newRange);
      }
    }
    return true;
  }

  return false;
}
