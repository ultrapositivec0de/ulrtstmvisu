import { describe, it, expect } from 'vitest';
import {
  appendQuoteToDraft,
  expandTextareaWordBounds,
  extendTextareaSelectionByWord,
  formatMarkdownBlockquote,
  getTextareaLineBounds,
  mergeDraftWithAutoQuote,
  stripQuoteFromDraft,
} from '../utils/reader/quoteFormatting';

describe('Stage 4: Reader Quote Formatting & Selection Helpers', () => {
  it('prefixes every line including blank paragraph separators with "> "', () => {
    const raw = 'First paragraph\n\nSecond paragraph\nLine two';
    expect(formatMarkdownBlockquote(raw)).toBe(
      '> First paragraph\n> \n> Second paragraph\n> Line two',
    );
  });

  it('appends quotes to existing drafts without discarding prior text or duplicating verbatim', () => {
    const first = appendQuoteToDraft('', 'Hello world');
    expect(first).toBe('> Hello world\n\n');

    const deduped = appendQuoteToDraft(first, 'Hello world');
    expect(deduped).toBe('> Hello world\n\n');

    const appended = appendQuoteToDraft('My draft reply', 'Quoted text\nline 2');
    expect(appended).toBe('My draft reply\n\n> Quoted text\n> line 2\n\n');
  });

  it('merges a saved draft with an auto-inserted quote without losing either', () => {
    const merged = mergeDraftWithAutoQuote(
      'Earlier unsent draft',
      '> Newly quoted\n\n',
      'Newly quoted',
    );
    expect(merged).toContain('Earlier unsent draft');
    expect(merged).toContain('> Newly quoted');

    const noDup = mergeDraftWithAutoQuote(
      'Draft\n\n> Newly quoted\n\n',
      '> Newly quoted\n\n',
      'Newly quoted',
    );
    expect(noDup.match(/> Newly quoted/g)?.length).toBe(1);
  });

  it('strips an auto-inserted quote in one click while preserving user commentary', () => {
    const body = '> Line one\n> \n> Line two\n\nMy own thoughts here';
    expect(stripQuoteFromDraft(body, 'Line one\n\nLine two')).toBe(
      'My own thoughts here',
    );

    expect(stripQuoteFromDraft('> Solo quote\n\n', 'Solo quote')).toBe('');
  });

  it('selects Ukrainian words, lines, and extends word selections cleanly', () => {
    const text = "Новий комп'ютер і інтернет-мережа\nДругий рядок";
    const apostropheCaret = text.indexOf('ю');
    const wordBounds = expandTextareaWordBounds(text, apostropheCaret);
    expect(text.slice(wordBounds.start, wordBounds.end)).toBe("комп'ютер");

    const lineBounds = getTextareaLineBounds(text, apostropheCaret, apostropheCaret);
    expect(text.slice(lineBounds.start, lineBounds.end)).toBe(
      "Новий комп'ютер і інтернет-мережа",
    );

    const extendedRight = extendTextareaSelectionByWord(
      text,
      wordBounds.start,
      wordBounds.end,
      'forward',
    );
    expect(text.slice(extendedRight.start, extendedRight.end)).toBe("комп'ютер і");

    const extendedLeft = extendTextareaSelectionByWord(
      text,
      wordBounds.start,
      wordBounds.end,
      'backward',
    );
    expect(text.slice(extendedLeft.start, extendedLeft.end)).toBe("Новий комп'ютер");
  });
});
