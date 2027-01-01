import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '../lib/editorSync';
import { DOM_PURIFY_CONFIG, sanitizeHtmlSafe } from '../utils/markdownParser';
import { findDomPositionForMarkdownOffset } from '../utils/editor/wysiwygOffsetMapper';

describe('cursor markers & Steem tag parity', () => {
  it('preserves cursor markers inside tables, code blocks, color blocks, blockquotes, lists, and alignment blocks', () => {
    const cases: Array<{ name: string; html: string }> = [
      {
        name: 'table cell',
        html: '<table><thead><tr><th>H1</th></tr></thead><tbody><tr><td>al\x01pha\x02</td></tr></tbody></table>',
      },
      {
        name: 'pre/code block',
        html: '<pre><code>const x = \x011\x02;</code></pre>',
      },
      {
        name: 'span.phishy',
        html: '<p><span class="phishy">war\x01ning\x02</span></p>',
      },
      {
        name: 'div.text-blue',
        html: '<div class="text-blue">in\x01fo\x02</div>',
      },
      {
        name: 'center block',
        html: '<center>cen\x01tered\x02</center>',
      },
      {
        name: 'blockquote',
        html: '<blockquote><p>qu\x01ote\x02</p></blockquote>',
      },
      {
        name: 'list item',
        html: '<ul><li>it\x01em\x02</li></ul>',
      },
      {
        name: 'pull-left block',
        html: '<div class="pull-left">le\x01ft\x02</div>',
      },
      {
        name: 'text-left block',
        html: '<div class="text-left">al\x01ign\x02</div>',
      },
      {
        name: 'empty table spacer holding marker',
        html: '<p class="table-spacer top-spacer" data-empty="true">\x01</p><table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>',
      },
    ];

    for (const tc of cases) {
      const md = htmlToMarkdown(tc.html);
      expect(md, `${tc.name}: start marker missing`).toContain('\x01');
      if (tc.html.includes('\x02')) {
        expect(md, `${tc.name}: end marker missing`).toContain('\x02');
      }
    }
  });

  it('serializes phishy, text-blue, and text-green as block-level divs with blank lines outside tables and compact inside tables', () => {
    const mdTop = htmlToMarkdown('<p>before <span class="phishy">Alert!</span> after</p>');
    expect(mdTop).toContain('<div class="phishy">\n\nAlert!\n\n</div>');
    expect(mdTop).not.toContain('<span class="phishy">');

    const mdBlue = htmlToMarkdown('<p><span class="text-blue">Note</span></p>');
    expect(mdBlue).toContain('<div class="text-blue">\n\nNote\n\n</div>');

    const mdGreen = htmlToMarkdown('<p><span class="text-green">Ok</span></p>');
    expect(mdGreen).toContain('<div class="text-green">\n\nOk\n\n</div>');

    const mdTable = htmlToMarkdown(
      '<table><thead><tr><th>Status</th></tr></thead><tbody><tr><td><span class="phishy">Warn</span></td></tr></tbody></table>'
    );
    expect(mdTable).toContain('| <div class="phishy">Warn</div> |');
    expect(mdTable).not.toContain('<br><br><div class="phishy">');
  });

  it('keeps alignment classes, div[align], del, and s consistent across DOMPurify and htmlToMarkdown', () => {
    expect(DOM_PURIFY_CONFIG.ALLOWED_TAGS).toContain('del');
    expect(DOM_PURIFY_CONFIG.ALLOWED_TAGS).toContain('s');
    expect(DOM_PURIFY_CONFIG.ALLOWED_ATTR).toContain('align');
    expect(DOM_PURIFY_CONFIG.ADD_CLASSES.div).toContain('text-left');

    const sanitizedDel = sanitizeHtmlSafe('<del>old</del> <s>gone</s> <div align="center"><sup>cap</sup></div>');
    expect(sanitizedDel).toContain('<del>old</del>');
    expect(sanitizedDel).toContain('<s>gone</s>');
    expect(sanitizedDel).toContain('align="center"');

    const mdLeft = htmlToMarkdown('<div class="text-left">Left block</div>');
    expect(mdLeft).toContain('<div class="text-left">\n\nLeft block\n\n</div>');

    const mdAlign = htmlToMarkdown('<div align="center"><sup>Caption</sup></div>');
    expect(mdAlign).toContain('<div align="center"><sup>Caption</sup></div>');

    const mdJustify = htmlToMarkdown('<div class="text-justify">**Bold** inside justify</div>');
    expect(mdJustify).toContain('<div class="text-justify">\n\n**Bold** inside justify\n\n</div>');

    const mdCenter = htmlToMarkdown('<center>**Bold** centered</center>');
    expect(mdCenter).toContain('<center>\n\n**Bold** centered\n\n</center>');
  });

  it('does not misclassify prose ending with pipe as a table row and keeps intraword underscores accurate inside table cells', () => {
    const proseContainer = document.createElement('div');
    proseContainer.innerHTML = '<p>value |</p>';
    const proseMd = 'value |';
    const prosePos = findDomPositionForMarkdownOffset(proseContainer, proseMd, 3);
    expect(prosePos?.node.nodeType).toBe(Node.TEXT_NODE);
    expect(prosePos?.offset).toBe(3);

    const tableContainer = document.createElement('div');
    tableContainer.innerHTML = '<table><thead><tr><th>Key</th></tr></thead><tbody><tr><td>my_var_name end</td></tr></tbody></table>';
    const tableMd = '| Key |\n| --- |\n| my_var_name end |';
    const endOffset = tableMd.indexOf('end');
    const cellPos = findDomPositionForMarkdownOffset(tableContainer, tableMd, endOffset);
    expect(cellPos?.node.nodeType).toBe(Node.TEXT_NODE);
    expect((cellPos?.node.nodeValue || '').slice(cellPos?.offset)).toBe('end');
  });
});
