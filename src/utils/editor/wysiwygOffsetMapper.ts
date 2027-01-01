export function insertMarkerIntoNode(node: Node, offset: number, marker: string) {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.nodeValue || '';
    const safeOff = Math.min(Math.max(0, offset), text.length);
    node.nodeValue = text.slice(0, safeOff) + marker + text.slice(safeOff);
    return;
  }

  if (node.nodeType === Node.ELEMENT_NODE) {
    const el = node as HTMLElement;
    const tag = el.tagName ? el.tagName.toUpperCase() : '';

    if (tag === 'TABLE' || tag === 'TBODY' || tag === 'THEAD') {
      const rows = el.querySelectorAll('tr');
      const targetRow = rows[Math.min(Math.max(0, offset), rows.length - 1)] || rows[0];
      if (targetRow) {
        const cells = targetRow.querySelectorAll('th, td');
        const targetCell = cells[0];
        if (targetCell) {
          insertMarkerIntoNode(targetCell, 0, marker);
          return;
        }
      }
    } else if (tag === 'TR') {
      const cells = el.querySelectorAll('th, td');
      const targetCell = cells[Math.min(Math.max(0, offset), cells.length - 1)] || cells[0];
      if (targetCell) {
        insertMarkerIntoNode(targetCell, 0, marker);
        return;
      }
    } else if (tag === 'UL' || tag === 'OL') {
      const items = el.querySelectorAll('li');
      const targetLi = items[Math.min(Math.max(0, offset), items.length - 1)] || items[0];
      if (targetLi) {
        insertMarkerIntoNode(targetLi, 0, marker);
        return;
      }
    }

    const idx = Math.min(Math.max(0, offset), el.childNodes.length);
    el.insertBefore(document.createTextNode(marker), el.childNodes[idx] || null);
  }
}

const TABLE_SEPARATOR_RE = /^\|?(\s*:?-+:?\s*\|?)+\s*$/;

const hasPipeShape = (trimmed: string): boolean =>
  trimmed.includes('|') && (trimmed.startsWith('|') || trimmed.endsWith('|'));

const isTableSeparatorLine = (trimmed: string): boolean =>
  trimmed.includes('-') && TABLE_SEPARATOR_RE.test(trimmed);

const isRealMarkdownTableLine = (lines: string[], idx: number): boolean => {
  const cur = (lines[idx] || '').trim();
  if (!hasPipeShape(cur)) return false;
  if (isTableSeparatorLine(cur)) return true;
  // Walk contiguous pipe-shaped block to confirm at least one GFM separator row exists
  let s = idx;
  while (s > 0 && hasPipeShape(lines[s - 1].trim())) s--;
  let e = idx;
  while (e < lines.length - 1 && hasPipeShape(lines[e + 1].trim())) e++;
  for (let i = s; i <= e; i++) {
    if (isTableSeparatorLine(lines[i].trim())) return true;
  }
  return false;
};

const stripPairedMarkdown = (str: string): string => {
  return str
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')
    .replace(/(?<![A-Za-z0-9\u0400-\u04FF])___((?:(?!___).)+?)___(?![A-Za-z0-9\u0400-\u04FF])/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/(?<![A-Za-z0-9\u0400-\u04FF])__((?:(?!__).)+?)__(?![A-Za-z0-9\u0400-\u04FF])/g, '$1')
    .replace(/\*([^*\n]+?)\*/g, '$1')
    .replace(/(?<![A-Za-z0-9\u0400-\u04FF_])_([^_\n]+?)_(?![A-Za-z0-9\u0400-\u04FF_])/g, '$1')
    .replace(/(~~)(.*?)\1/g, '$2')
    .replace(/(`)(.*?)\1/g, '$2')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\(.*$/g, '$1')
    .replace(/[[\]]/g, '')
    .replace(/<(?:[a-zA-Z][a-zA-Z0-9_-]*|\/[a-zA-Z][a-zA-Z0-9_-]*|!--)(?:\s[^<>]*)?>/g, '');
};

export const findDomPositionForMarkdownOffset = (
  container: HTMLElement,
  markdown: string,
  offset: number
): { node: Node; offset: number } | null => {
  if (!container) return null;
  const lines = markdown.split('\n');
  let lineIdx = 0;
  let colIdx = 0;
  let acc = 0;
  for (let i = 0; i < lines.length; i++) {
    const lineLen = lines[i].length;
    if (acc + lineLen >= offset || i === lines.length - 1) {
      lineIdx = i;
      colIdx = Math.max(0, offset - acc);
      break;
    }
    acc += lineLen + 1;
  }

  const rawLine = lines[lineIdx] || '';

  // Check if current line is part of a real markdown table (block contains a separator row)
  const isTableRow = isRealMarkdownTableLine(lines, lineIdx);
  if (isTableRow) {
    let tableIndex = 0;
    let rowInTable = 0;
    let inTable = false;
    let isHeaderDivider = false;

    for (let i = 0; i <= lineIdx; i++) {
      const curLine = lines[i].trim();
      const curIsTable = isRealMarkdownTableLine(lines, i);
      if (curIsTable) {
        if (!inTable) {
          inTable = true;
          rowInTable = 0;
          tableIndex++;
        } else {
          rowInTable++;
        }
        if (i === lineIdx) {
          isHeaderDivider = /^\|?(\s*:?-+:?\s*\|?)+\s*$/.test(curLine);
        }
      } else {
        inTable = false;
      }
    }

    const allDomTables = Array.from(container.querySelectorAll('table'));
    const targetTable = allDomTables[tableIndex - 1] || allDomTables[0];
    if (targetTable) {
      const allTrs = Array.from(targetTable.querySelectorAll('tr'));
      let targetTrIdx: number;
      if (isHeaderDivider) {
        targetTrIdx = 0;
      } else if (rowInTable >= 2) {
        targetTrIdx = rowInTable - 1;
      } else {
        targetTrIdx = rowInTable;
      }
      const targetTr = allTrs[Math.min(targetTrIdx, allTrs.length - 1)] || allTrs[0];

      if (targetTr) {
        const pipeParts = rawLine.split('|');
        const cellSegments: { cellIdx: number; startCol: number; endCol: number; raw: string }[] = [];
        let curRunningCol = 0;
        for (let p = 0; p < pipeParts.length; p++) {
          const part = pipeParts[p];
          const segStart = curRunningCol;
          const segEnd = curRunningCol + part.length;
          curRunningCol = segEnd + 1;

          if (p === 0 && rawLine.startsWith('|')) continue;
          if (p === pipeParts.length - 1 && rawLine.endsWith('|') && part === '') continue;

          cellSegments.push({
            cellIdx: cellSegments.length,
            startCol: segStart,
            endCol: segEnd,
            raw: part
          });
        }

        let matchedCellIdx = 0;
        let offsetInCell = 0;

        for (const seg of cellSegments) {
          if (colIdx >= seg.startCol && colIdx <= seg.endCol) {
            matchedCellIdx = seg.cellIdx;
            const leadingSpaces = (seg.raw.match(/^\s*/)?.[0] || '').length;
            const rawOffset = Math.max(0, colIdx - seg.startCol - leadingSpaces);
            const textBeforeCol = seg.raw.substring(leadingSpaces, leadingSpaces + rawOffset);
            offsetInCell = stripPairedMarkdown(textBeforeCol).length;
            break;
          }
        }

        const domCells = Array.from(targetTr.querySelectorAll('th, td'));
        const targetCell = domCells[Math.min(matchedCellIdx, domCells.length - 1)] || domCells[0];

        if (targetCell) {
          let charAcc = 0;
          let foundNode: Node | null = null;
          let foundOffset = 0;
          let lastTextNode: Node | null = null;
          let lastTextLen = 0;

          const walkCell = (node: Node) => {
            if (foundNode) return;
            if (node.nodeType === Node.TEXT_NODE) {
              lastTextNode = node;
              const text = node.nodeValue || '';
              const len = text.length;
              lastTextLen = len;
              if (charAcc + len >= offsetInCell) {
                foundNode = node;
                foundOffset = Math.max(0, Math.min(offsetInCell - charAcc, len));
              } else {
                charAcc += len;
              }
            } else {
              for (const child of Array.from(node.childNodes)) {
                walkCell(child);
                if (foundNode) break;
              }
            }
          };

          walkCell(targetCell);

          if (foundNode) {
            return { node: foundNode, offset: foundOffset };
          } else if (lastTextNode) {
            return { node: lastTextNode, offset: lastTextLen };
          }
          return { node: targetCell, offset: 0 };
        }
      }
    }
  }

  // Determine the paragraph block in Markdown (continuous non-blank lines around lineIdx)
  let blockStartLine = lineIdx;
  while (blockStartLine > 0 && lines[blockStartLine - 1].trim() !== '') {
    blockStartLine--;
  }
  let blockEndLine = lineIdx;
  while (blockEndLine < lines.length - 1 && lines[blockEndLine + 1].trim() !== '') {
    blockEndLine++;
  }

  const prefixMatch = rawLine.match(/^(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|\d+\.\s+|>\s*)/);
  const prefixLen = prefixMatch ? prefixMatch[0].length : 0;

  let targetOffsetInBlock = 0;
  for (let l = blockStartLine; l < lineIdx; l++) {
    const curL = lines[l];
    const pMatch = curL.match(/^(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|\d+\.\s+|>\s*)/);
    const pLen = pMatch ? pMatch[0].length : 0;
    const strippedL = stripPairedMarkdown(curL.substring(pLen));
    targetOffsetInBlock += strippedL.length + 1;
  }

  const rawBeforeCursor = rawLine.substring(prefixLen, colIdx);
  const inLineOffset = stripPairedMarkdown(rawBeforeCursor).length;

  targetOffsetInBlock += inLineOffset;

  const cleanLineText = stripPairedMarkdown(rawLine.substring(prefixLen)).trim();

  const blocks = Array.from(container.querySelectorAll('h1, h2, h3, h4, h5, h6, li, p, blockquote, td, th, pre'));
  if (blocks.length === 0) {
    if (container.firstChild) {
      return { node: container.firstChild, offset: 0 };
    }
    return { node: container, offset: 0 };
  }

  let targetBlock: Element;

  if (cleanLineText === '') {
    // Count how many consecutive blank lines precede this line so distinct blanks map to distinct empty blocks
    let prevNonBlankIdx = lineIdx - 1;
    while (prevNonBlankIdx >= 0 && lines[prevNonBlankIdx].trim() === '') {
      prevNonBlankIdx--;
    }
    const blankOrdinalAfterPrev = lineIdx - prevNonBlankIdx - 1;

    // Leading blank line(s) before first content block (e.g. before a leading table with .top-spacer)
    if (prevNonBlankIdx < 0) {
      const topSpacer = container.querySelector(':scope > .top-spacer');
      if (topSpacer) {
        return { node: topSpacer, offset: 0 };
      }
      const firstChild = container.firstElementChild;
      if (firstChild && firstChild.tagName !== 'TABLE' && (firstChild.textContent || '').trim() === '') {
        return { node: firstChild, offset: 0 };
      }
    }

    if (prevNonBlankIdx >= 0) {
      const prevIsTableRow = isRealMarkdownTableLine(lines, prevNonBlankIdx);

      if (prevIsTableRow) {
        // Locate the table corresponding to prevNonBlankIdx so blank lines between/after tables
        // map to the empty paragraph/spacer AFTER that table rather than a table cell.
        let prevTableCount = 0;
        let inTbl = false;
        for (let i = 0; i <= prevNonBlankIdx; i++) {
          const curIsTbl = isRealMarkdownTableLine(lines, i);
          if (curIsTbl) {
            if (!inTbl) {
              inTbl = true;
              prevTableCount++;
            }
          } else {
            inTbl = false;
          }
        }
        const domTables = Array.from(container.querySelectorAll('table'));
        const prevTableEl = domTables[prevTableCount - 1];
        if (prevTableEl) {
          const emptyAfterTable: Element[] = [];
          let sib: Element | null = prevTableEl.nextElementSibling;
          while (sib) {
            if (sib.hasAttribute('data-block-sep')) {
              sib = sib.nextElementSibling;
              continue;
            }
            if ((sib.textContent || '').trim() === '' && !sib.querySelector('table, img, iframe, hr, video')) {
              emptyAfterTable.push(sib);
              sib = sib.nextElementSibling;
            } else {
              break;
            }
          }
          if (emptyAfterTable.length > 0) {
            const targetIdx = Math.min(Math.max(0, blankOrdinalAfterPrev - 1), emptyAfterTable.length - 1);
            return { node: emptyAfterTable[targetIdx], offset: 0 };
          }
          const bottomSpacer = container.querySelector(':scope > .bottom-spacer');
          if (prevTableEl === domTables[domTables.length - 1] && bottomSpacer) {
            return { node: bottomSpacer, offset: 0 };
          }
          if (sib) {
            return { node: sib, offset: 0 };
          }
        }
      }

      const prevClean = stripPairedMarkdown(
        lines[prevNonBlankIdx].replace(/^(#{1,6}\s+|[-*+]\s+(\[[ xX]\]\s+)?|\d+\.\s+|>\s*)/, '')
      ).trim();
      const prevBlockIdx = blocks.findIndex((b) => {
        const bt = (b.textContent || '').trim();
        return Boolean(bt && prevClean && (bt.includes(prevClean) || prevClean.includes(bt)));
      });
      if (prevBlockIdx !== -1) {
        const emptyRun: Element[] = [];
        for (let bIdx = prevBlockIdx + 1; bIdx < blocks.length; bIdx++) {
          if ((blocks[bIdx].textContent || '').trim() === '') {
            emptyRun.push(blocks[bIdx]);
          } else {
            break;
          }
        }
        if (emptyRun.length > 0) {
          const targetIdx = Math.min(Math.max(0, blankOrdinalAfterPrev - 1), emptyRun.length - 1);
          return { node: emptyRun[targetIdx], offset: 0 };
        }
        if (prevBlockIdx + 1 < blocks.length) {
          return { node: blocks[prevBlockIdx + 1], offset: 0 };
        }
      }
    }

    const emptyBlocks = blocks.filter((b) => (b.textContent || '').trim() === '');
    if (emptyBlocks.length > 0) {
      const emptyLinesBefore = lines.slice(0, lineIdx).filter((l) => l.trim() === '').length;
      const picked = emptyBlocks[Math.min(emptyLinesBefore, emptyBlocks.length - 1)];
      targetBlock = picked;
    } else {
      const idealIdx = Math.min(blocks.length - 1, Math.floor((lineIdx / Math.max(1, lines.length)) * blocks.length));
      targetBlock = blocks[idealIdx];
    }
  } else {
    const candidates: { block: Element; index: number; score: number }[] = [];
    const idealIdx = Math.min(blocks.length - 1, Math.floor((lineIdx / Math.max(1, lines.length)) * blocks.length));

    blocks.forEach((b, idx) => {
      const bText = (b.textContent || '').trim();
      if (bText && (bText.includes(cleanLineText) || cleanLineText.includes(bText))) {
        const posDiff = Math.abs(idx - idealIdx);
        const lenDiff = Math.abs(bText.length - cleanLineText.length);
        const score = posDiff * 10 + lenDiff;
        candidates.push({ block: b, index: idx, score });
      }
    });

    if (candidates.length > 0) {
      candidates.sort((a, b) => a.score - b.score);
      targetBlock = candidates[0].block;
    } else {
      targetBlock = blocks[idealIdx];
    }
  }

  if (!targetBlock) return { node: container, offset: 0 };

  let charAcc = 0;
  let foundNode: Node | null = null;
  let foundOffset = 0;
  let lastTextNode: Node | null = null;
  let lastTextLen = 0;

  const walk = (node: Node) => {
    if (foundNode) return;
    if (node.nodeType === Node.TEXT_NODE) {
      lastTextNode = node;
      const text = node.nodeValue || '';
      const len = text.length;
      lastTextLen = len;
      if (charAcc + len >= targetOffsetInBlock) {
        foundNode = node;
        foundOffset = Math.max(0, Math.min(targetOffsetInBlock - charAcc, len));
      } else {
        charAcc += len;
      }
    } else if (node.nodeName.toLowerCase() === 'br') {
      charAcc += 1;
    } else {
      for (const child of Array.from(node.childNodes)) {
        walk(child);
        if (foundNode) break;
      }
    }
  };

  walk(targetBlock);

  if (!foundNode) {
    if (lastTextNode) {
      return { node: lastTextNode, offset: lastTextLen };
    }
    return { node: targetBlock, offset: 0 };
  }

  return { node: foundNode, offset: foundOffset };
};
