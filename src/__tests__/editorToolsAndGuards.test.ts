import { describe, expect, it } from 'vitest';
import {
  expandWordBounds,
  getAllFormatRangesInLine,
  isOffsetInTechnicalZone,
} from '../utils/formatUtils';
import { findDomPositionForMarkdownOffset } from '../utils/editor/wysiwygOffsetMapper';
import {
  cleanClonedWysiwygDom,
  prepareVisualHtmlFromMarkdown,
} from '../utils/editor/wysiwygDomSerializer';
import { getMarked } from '../utils/markdownParser';
import { htmlToMarkdown } from '../lib/editorSync';
import { extractMentionsFromContent } from '../hooks/usePublishingManager';

describe('Stage 3: formatUtils guards and Ukrainian word bounds', () => {
  it('does not treat mathematical comparisons like `a <5` as HTML tags blocking following paragraphs', () => {
    const md = 'Value a <5 in first line.\n\nNext paragraph word.\nLine with <br> tag.';
    const afterLt = md.indexOf('in first line');
    const nextPara = md.indexOf('Next paragraph');
    const insideBr = md.indexOf('br>');

    expect(isOffsetInTechnicalZone(md, afterLt).inTechnicalZone).toBe(false);
    expect(isOffsetInTechnicalZone(md, nextPara).inTechnicalZone).toBe(false);
    expect(isOffsetInTechnicalZone(md, insideBr)).toMatchObject({
      inTechnicalZone: true,
      zoneType: 'html_tag',
    });
  });

  it('detects single-line and multiline valid HTML tags without crossing blank lines', () => {
    const md = '<a\nhref="https://example.com">link</a>\n\nPlain text';
    const inTag = md.indexOf('href=');
    const inLinkText = md.indexOf('link');
    const inPlain = md.indexOf('Plain');

    expect(isOffsetInTechnicalZone(md, inTag)).toMatchObject({
      inTechnicalZone: true,
      zoneType: 'html_tag',
    });
    expect(isOffsetInTechnicalZone(md, inLinkText).inTechnicalZone).toBe(false);
    expect(isOffsetInTechnicalZone(md, inPlain).inTechnicalZone).toBe(false);
  });

  it('ignores intraword underscores (snake_case and URLs) per CommonMark', () => {
    expect(getAllFormatRangesInLine('foo_bar_baz')).toEqual([]);
    expect(getAllFormatRangesInLine('https://example.com/a_b_c')).toEqual([]);

    const mixed = 'snake_case _real italic_ another_var';
    const ranges = getAllFormatRangesInLine(mixed);
    expect(ranges).toHaveLength(1);
    expect(ranges[0].formatKey).toBe('italic');
    expect(mixed.slice(ranges[0].contentStart, ranges[0].contentEnd)).toBe('real italic');

    const boldLine = 'value __strong__ and foo__bar__baz';
    const boldRanges = getAllFormatRangesInLine(boldLine);
    expect(boldRanges).toHaveLength(1);
    expect(boldRanges[0].formatKey).toBe('bold');
    expect(boldLine.slice(boldRanges[0].contentStart, boldRanges[0].contentEnd)).toBe('strong');
  });

  it('expands Ukrainian words including apostrophes and internal hyphens', () => {
    const samples: Array<[string, string]> = [
      ["Новий комп'ютер працює", "комп'ютер"],
      ['Добра пам’ять важлива', 'пам’ять'],
      ['М\u02BCясо свіже', 'М\u02BCясо'],
      ['Швидка інтернет-мережа онлайн', 'інтернет-мережа'],
    ];

    for (const [sentence, expectedWord] of samples) {
      const startIdx = sentence.indexOf(expectedWord);
      const midCaret = startIdx + Math.floor(expectedWord.length / 2);
      const bounds = expandWordBounds(sentence, midCaret);
      expect(sentence.slice(bounds.start, bounds.end)).toBe(expectedWord);
    }

    const quoted = "'word'";
    const qBounds = expandWordBounds(quoted, 3);
    expect(quoted.slice(qBounds.start, qBounds.end)).toBe('word');
  });

  it('extracts mentions from live content while ignoring links and URLs', () => {
    const content =
      'Hello @Alice and @bob.user! Ignore [link](https://example.com/@fake) and https://x.com/user/post @alice';
    expect(extractMentionsFromContent(content)).toEqual(['alice', 'bob.user']);
  });
});

describe('Stage 3: Table empty-block invariants and offset mapping', () => {
  it('adds top-spacer and bottom-spacer around tables and removes empty spacers only on clones', async () => {
    const md = '| A | B |\n| --- | --- |\n| 1 | 2 |';
    const prepared = await prepareVisualHtmlFromMarkdown(md, null, 'New paragraph');
    expect(prepared).not.toBeNull();

    const live = document.createElement('div');
    live.innerHTML = prepared!.rawHtml;

    expect(live.querySelector('.table-spacer.top-spacer[data-empty="true"]')).not.toBeNull();
    expect(live.querySelector('.table-spacer.bottom-spacer[data-empty="true"]')).not.toBeNull();

    const clone = live.cloneNode(true) as HTMLElement;
    cleanClonedWysiwygDom(clone);

    // Clone drops empty spacers so Markdown has no phantom blank lines
    expect(clone.querySelector('.table-spacer')).toBeNull();
    // Live DOM preserves both anchors
    expect(live.querySelector('.table-spacer.top-spacer')).not.toBeNull();
    expect(live.querySelector('.table-spacer.bottom-spacer')).not.toBeNull();
  });

  it('strips table-spacer attributes when a spacer contains user text', () => {
    const clone = document.createElement('div');
    clone.innerHTML =
      '<p class="table-spacer top-spacer" data-empty="true" data-placeholder="New">Typed text</p>' +
      '<table><tr><td>A</td></tr></table>' +
      '<p class="table-spacer bottom-spacer" data-empty="true"><br></p>';

    cleanClonedWysiwygDom(clone);
    const firstP = clone.querySelector('p');
    expect(firstP).not.toBeNull();
    expect(firstP!.textContent).toBe('Typed text');
    expect(firstP!.classList.contains('table-spacer')).toBe(false);
    expect(firstP!.hasAttribute('data-empty')).toBe(false);
    expect(clone.querySelector('.bottom-spacer')).toBeNull();
  });

  it('keeps distinct adjacent tables separated via data-block-sep and preserves intentional blank lines', async () => {
    const singleGap = [
      '| H1 | H2 |',
      '| --- | --- |',
      '| A1 | A2 |',
      '',
      '| K1 | K2 |',
      '| --- | --- |',
      '| B1 | B2 |',
    ].join('\n');

    const singleGapHtml = await getMarked().parse(singleGap);
    expect(singleGapHtml.match(/<table/gi)?.length).toBe(2);
    expect(singleGapHtml).toContain('data-block-sep="true"');

    const tripleGap = [
      '| H1 | H2 |',
      '| --- | --- |',
      '| A1 | A2 |',
      '',
      '',
      '',
      '| K1 | K2 |',
      '| --- | --- |',
      '| B1 | B2 |',
    ].join('\n');

    const tripleGapHtml = await getMarked().parse(tripleGap);
    expect(tripleGapHtml.match(/<table/gi)?.length).toBe(2);
    expect(tripleGapHtml).toContain('editor-blank-line');

    const roundTripped = htmlToMarkdown(tripleGapHtml);
    expect(roundTripped).toContain('| H1 | H2 |');
    expect(roundTripped).toContain('| K1 | K2 |');
    // Must stay two separate tables (two header separator lines)
    expect(roundTripped.match(/\| --- \| --- \|/g)?.length).toBe(2);
  });

  it('places caret into top-spacer, middle empty paragraph between tables, and bottom-spacer', async () => {
    const md = [
      '',
      '| A | B |',
      '| --- | --- |',
      '| 1 | 2 |',
      '',
      '',
      '',
      '| C | D |',
      '| --- | --- |',
      '| 3 | 4 |',
      '',
    ].join('\n');

    const prepared = await prepareVisualHtmlFromMarkdown(md, null, 'New paragraph');
    expect(prepared).not.toBeNull();
    const container = document.createElement('div');
    container.innerHTML = prepared!.rawHtml;

    const topPos = findDomPositionForMarkdownOffset(container, prepared!.textContent, 0);
    expect((topPos?.node as Element)?.classList?.contains('top-spacer')).toBe(true);

    const midBlankOffset = prepared!.textContent.indexOf('| 1 | 2 |\n\n') + '| 1 | 2 |\n'.length;
    const midPos = findDomPositionForMarkdownOffset(container, prepared!.textContent, midBlankOffset);
    const midEl = midPos?.node.nodeType === Node.ELEMENT_NODE ? (midPos.node as Element) : midPos?.node.parentElement;
    expect(midEl?.closest('table')).toBeNull();
    expect(midEl?.classList.contains('editor-blank-line')).toBe(true);

    const bottomOffset = prepared!.textContent.length;
    const bottomPos = findDomPositionForMarkdownOffset(container, prepared!.textContent, bottomOffset);
    expect((bottomPos?.node as Element)?.classList?.contains('bottom-spacer')).toBe(true);
  });

  it('maps cursor accurately after snake_case identifiers without shifting offset', () => {
    const container = document.createElement('div');
    container.innerHTML = '<p>prefix foo_bar_baz suffix</p>';
    const md = 'prefix foo_bar_baz suffix';
    const target = 'suffix';
    const offset = md.indexOf(target);

    const pos = findDomPositionForMarkdownOffset(container, md, offset);
    expect(pos?.node.nodeType).toBe(Node.TEXT_NODE);
    expect(pos?.offset).toBe(offset);
    expect((pos?.node.nodeValue || '').slice(pos?.offset)).toBe('suffix');
  });
});
