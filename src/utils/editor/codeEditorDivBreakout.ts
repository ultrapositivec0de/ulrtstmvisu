import React from 'react';

/**
 * Handles Enter key inside an unclosed <div class="(phishy|text-blue|text-green)"> block
 * when the current line is empty, breaking cleanly out of the block.
 */
export function handleCodeEditorDivBreakout(
  e: React.KeyboardEvent<HTMLTextAreaElement>,
  flushChanges: (target: HTMLTextAreaElement) => void
): boolean {
  const target = e.target as HTMLTextAreaElement;
  const val = target.value;
  const start = target.selectionStart;
  const end = target.selectionEnd;

  if (start !== end) return false;

  const phishyOpen = val.lastIndexOf('<div class="phishy">', start);
  const blueOpen = val.lastIndexOf('<div class="text-blue">', start);
  const greenOpen = val.lastIndexOf('<div class="text-green">', start);
  const lastOpen = Math.max(phishyOpen, blueOpen, greenOpen);

  if (lastOpen === -1) return false;

  const lastClose = val.lastIndexOf('</div>', start);
  if (lastClose !== -1 && lastClose >= lastOpen) return false;

  const nextClose = val.indexOf('</div>', start);
  const nextOpenPhishy = val.indexOf('<div class="phishy">', start);
  const nextOpenBlue = val.indexOf('<div class="text-blue">', start);
  const nextOpenGreen = val.indexOf('<div class="text-green">', start);
  const validNextOpens = [nextOpenPhishy, nextOpenBlue, nextOpenGreen].filter((idx) => idx !== -1);
  const nextOpen = validNextOpens.length > 0 ? Math.min(...validNextOpens) : -1;

  if (nextClose === -1 || (nextOpen !== -1 && nextClose >= nextOpen)) return false;

  let lineStart = start - 1;
  while (lineStart >= 0 && val[lineStart] !== '\n') {
    lineStart--;
  }
  const charsBeforeCursorOnLine = val.slice(lineStart + 1, start);
  const isLineEmptyBeforeCursor = /^[ \t\r]*$/.test(charsBeforeCursorOnLine);

  let lineEnd = start;
  while (lineEnd < val.length && val[lineEnd] !== '\n') {
    lineEnd++;
  }
  const charsAfterCursorOnLine = val.slice(start, lineEnd);
  const isLineEmptyAfterCursor =
    /^[ \t\r]*$/.test(charsAfterCursorOnLine) || charsAfterCursorOnLine.trim().startsWith('</div>');

  if (!isLineEmptyBeforeCursor || !isLineEmptyAfterCursor) return false;

  const openMatch = val.slice(lastOpen).match(/^<div class="([^"]+)">/);
  const tagType = openMatch ? openMatch[0] : '<div class="phishy">';

  const contentBeforeLine = val
    .slice(lastOpen + tagType.length, lineStart >= 0 ? lineStart : start)
    .replace(/[\u200B\r\n\s]/g, '');

  const textAfterCursorBeforeClose = val.slice(lineEnd, nextClose).trim();

  if (contentBeforeLine.length > 0) {
    e.preventDefault();
    const cleanBefore = val.slice(0, lineStart >= 0 ? lineStart : start).replace(/[\r\n\s]+$/, '');
    let newVal = cleanBefore + '\n\n</div>\n\n';
    const newStart = newVal.length;

    if (textAfterCursorBeforeClose.length > 0) {
      newVal += `${tagType}\n\n${textAfterCursorBeforeClose}\n\n</div>\n\n` + val.slice(nextClose + '</div>'.length).replace(/^[\r\n]+/, '');
    } else {
      newVal += val.slice(nextClose + '</div>'.length).replace(/^[\r\n]+/, '');
    }

    target.value = newVal;
    target.setSelectionRange(newStart, newStart);
    flushChanges(target);
    return true;
  }

  if (textAfterCursorBeforeClose.length === 0) {
    e.preventDefault();
    const cleanBefore = val.slice(0, lastOpen).replace(/[\r\n\s]+$/, '');
    const cleanAfter = val.slice(nextClose + '</div>'.length).replace(/^[\r\n]+/, '');
    const prefix = cleanBefore ? cleanBefore + '\n\n' : '';
    const newVal = prefix + cleanAfter;
    const newStart = prefix.length;

    target.value = newVal;
    target.setSelectionRange(newStart, newStart);
    flushChanges(target);
    return true;
  }

  return false;
}
