import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Text = dom.window.Text;
(globalThis as any).Range = dom.window.Range;
(globalThis as any).Selection = dom.window.Selection;
(globalThis as any).DOMParser = dom.window.DOMParser;

import { htmlToMarkdown } from '../src/lib/editorSync';
import { getMarked } from '../src/utils/markdownParser';
import {
  cleanClonedWysiwygDom,
  prepareVisualHtmlFromMarkdown,
} from '../src/utils/editor/wysiwygDomSerializer';
import { findDomPositionForMarkdownOffset } from '../src/utils/editor/wysiwygOffsetMapper';

async function roundTrip(md: string): Promise<{ html1: string; md1: string; html2: string; md2: string }> {
  const p1 = await prepareVisualHtmlFromMarkdown(md, null, 'New');
  const html1 = p1?.rawHtml ?? '';
  const md1 = htmlToMarkdown(html1);
  const p2 = await prepareVisualHtmlFromMarkdown(md1, null, 'New');
  const html2 = p2?.rawHtml ?? '';
  const md2 = htmlToMarkdown(html2);
  return { html1, md1, html2, md2 };
}

async function run() {
  let passed = 0;
  const failures: Array<{ name: string; error: unknown }> = [];

  const check = async (name: string, fn: () => void | Promise<void>) => {
    try {
      await fn();
      passed++;
      console.log(`PASS: ${name}`);
    } catch (error) {
      failures.push({ name, error });
      console.log(`FAIL: ${name}\n  -> ${error instanceof Error ? error.message : String(error)}`);
    }
  };

  const m = getMarked();

  // 1. DOMPurify preservation of editor-blank-line and data-block-sep
  await check('DOMPurify keeps class="editor-blank-line" on <p> for 3+ newlines', async () => {
    const html = await m.parse('Para 1\n\n\nPara 2');
    assert.ok(html.includes('editor-blank-line'), `expected editor-blank-line in: ${html}`);
  });

  await check('DOMPurify keeps data-block-sep="true" on adjacent lists', async () => {
    const html = await m.parse('- a\n\n- b');
    assert.ok(html.includes('data-block-sep="true"'), `expected data-block-sep in: ${html}`);
  });

  // 2. Round-trip idempotency for paragraphs and blank lines
  const rtCases: Array<[string, string]> = [
    ['Para 1 + 1 blank + Para 2', 'Para 1\n\nPara 2'],
    ['Para 1 + 2 blanks + Para 2', 'Para 1\n\n\nPara 2'],
    ['Para 1 + 3 blanks + Para 2', 'Para 1\n\n\n\nPara 2'],
    ['List + 1 blank + List', '- a\n\n- b'],
    ['List + 2 blanks + List', '- a\n\n\n- b'],
    ['List + 3 blanks + List', '- a\n\n\n\n- b'],
    ['Table + 1 blank + Table', '| A | B |\n| --- | --- |\n| 1 | 2 |\n\n| C | D |\n| --- | --- |\n| 3 | 4 |'],
    ['Table + 2 blanks + Table', '| A | B |\n| --- | --- |\n| 1 | 2 |\n\n\n| C | D |\n| --- | --- |\n| 3 | 4 |'],
    ['Code block with triple newlines', '```\nline 1\n\n\nline 2\n```'],
    ['Intro + blank + table + blank + Outro', 'Intro\n\n| A | B |\n| --- | --- |\n| 1 | 2 |\n\nOutro'],
  ];

  for (const [label, mdIn] of rtCases) {
    await check(`Round-trip idempotent: ${label}`, async () => {
      const { html1, md1, md2 } = await roundTrip(mdIn);
      assert.equal(md1, mdIn, `md1 mismatch.\n  IN : ${JSON.stringify(mdIn)}\n  MD1: ${JSON.stringify(md1)}\n  HTML1: ${JSON.stringify(html1)}`);
      assert.equal(md2, md1, `md2 != md1 (not idempotent).\n  MD1: ${JSON.stringify(md1)}\n  MD2: ${JSON.stringify(md2)}`);
    });
  }

  // 3. Direct HTML normalization cases
  await check('Adjacent plain <div> lines produce single newline (no phantom blank line)', () => {
    assert.equal(htmlToMarkdown('<div>Line 1</div><div>Line 2</div>'), 'Line 1\nLine 2');
  });

  await check('<div>Line 1</div><div><br></div><div>Line 2</div> preserves blank line', () => {
    assert.equal(htmlToMarkdown('<div>Line 1</div><div><br></div><div>Line 2</div>'), 'Line 1\n\nLine 2');
  });

  await check('Intro<br>- item 1<br>- item 2 round-trips idempotently', async () => {
    const md1 = htmlToMarkdown('<p>Intro<br>- item 1<br>- item 2</p>');
    const p2 = await prepareVisualHtmlFromMarkdown(md1, null, 'New');
    const md2 = htmlToMarkdown(p2!.rawHtml);
    const p3 = await prepareVisualHtmlFromMarkdown(md2, null, 'New');
    const md3 = htmlToMarkdown(p3!.rawHtml);
    assert.equal(md2, md3, `md2=${JSON.stringify(md2)}, md3=${JSON.stringify(md3)}`);
  });

  await check('<p>A</p><p class="editor-blank-line"><br></p><p>B</p> -> A\\n\\n\\nB', () => {
    assert.equal(htmlToMarkdown('<p>A</p><p class="editor-blank-line"><br></p><p>B</p>'), 'A\n\n\nB');
  });

  await check('Trailing <p><br></p> and <p>&nbsp;</p> stay idempotent', async () => {
    const md1 = htmlToMarkdown('<p>Hello</p><p><br></p>');
    const p2 = await prepareVisualHtmlFromMarkdown(md1, null, 'New');
    const md2 = htmlToMarkdown(p2!.rawHtml);
    assert.equal(md1, md2, `md1=${JSON.stringify(md1)}, md2=${JSON.stringify(md2)}`);

    const mdNbsp1 = htmlToMarkdown('<p>Hello</p><p>&nbsp;</p>');
    const pNbsp2 = await prepareVisualHtmlFromMarkdown(mdNbsp1, null, 'New');
    const mdNbsp2 = htmlToMarkdown(pNbsp2!.rawHtml);
    assert.equal(mdNbsp1, mdNbsp2, `mdNbsp1=${JSON.stringify(mdNbsp1)}, mdNbsp2=${JSON.stringify(mdNbsp2)}`);
  });

  // 4. Table spacers: preserved in live DOM, stripped when empty in cloned DOM, kept when non-empty
  await check('Table spacers exist in live prepared HTML and empty ones are removed by cleanClonedWysiwygDom', async () => {
    const mdIn = '| A | B |\n| --- | --- |\n| 1 | 2 |';
    const prep = await prepareVisualHtmlFromMarkdown(mdIn, null, 'New');
    assert.ok(prep?.rawHtml.includes('top-spacer'), `missing top-spacer in: ${prep?.rawHtml}`);
    assert.ok(prep?.rawHtml.includes('bottom-spacer'), `missing bottom-spacer in: ${prep?.rawHtml}`);

    const container = document.createElement('div');
    container.innerHTML = prep!.rawHtml;
    const cloned = container.cloneNode(true) as HTMLElement;
    cleanClonedWysiwygDom(cloned);
    // Live container must remain intact
    assert.ok(container.querySelector('.top-spacer'), 'live top-spacer must stay intact');
    assert.ok(container.querySelector('.bottom-spacer'), 'live bottom-spacer must stay intact');
    // Cloned empty spacers must be removed so no phantom blank lines serialize
    assert.equal(cloned.querySelectorAll('.table-spacer').length, 0, 'empty spacers should be removed from clone');
    assert.equal(htmlToMarkdown(cloned.innerHTML), mdIn);
  });

  await check('Non-empty table spacer (with arbitrary language placeholder attr) serializes as normal paragraph', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div class="table-spacer top-spacer" data-placeholder="Custom lang text">User typed here</div>' +
      '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>' +
      '<div class="table-spacer bottom-spacer" data-placeholder="Custom lang text" data-empty="true"><br></div>';
    const cloned = container.cloneNode(true) as HTMLElement;
    cleanClonedWysiwygDom(cloned);
    const mdOut = htmlToMarkdown(cloned.innerHTML);
    assert.equal(mdOut, 'User typed here\n\n| A |\n| --- |\n| 1 |');
  });

  await check('Empty table spacer with arbitrary placeholder attr (no hardcoded regex) produces no phantom blank lines', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<p>Before</p>' +
      '<div class="table-spacer top-spacer" data-placeholder="Arbitrary text" data-empty="true"><br></div>' +
      '<table><thead><tr><th>A</th></tr></thead><tbody><tr><td>1</td></tr></tbody></table>' +
      '<div class="table-spacer bottom-spacer" data-placeholder="Arbitrary text" data-empty="true"><br></div>' +
      '<p>After</p>';
    const mdOut = htmlToMarkdown(container.innerHTML);
    assert.equal(mdOut, 'Before\n\n| A |\n| --- |\n| 1 |\n\nAfter');
  });

  // 5. Intentional multi-blank lines (6+ newlines) not unexpectedly truncated by \n{7,}
  await check('5 blank lines (6 newlines) between paragraphs stay intact', async () => {
    const mdIn = 'Start\n\n\n\n\n\nEnd';
    const { md1, md2 } = await roundTrip(mdIn);
    assert.equal(md1, mdIn, `md1=${JSON.stringify(md1)}`);
    assert.equal(md2, mdIn, `md2=${JSON.stringify(md2)}`);
  });

  // 6. Offset mapper maps distinct blank lines to distinct empty DOM blocks
  await check('findDomPositionForMarkdownOffset maps distinct blank lines in A\\n\\n\\n\\nB to distinct empty <p> nodes', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '<p>A</p><p class="editor-blank-line"><br></p><p class="editor-blank-line"><br></p><p>B</p>';
    const md = 'A\n\n\n\nB';
    // Lines: 0='A', 1=''(offset 2, paragraph break), 2=''(offset 3, blank block 1), 3=''(offset 4, blank block 2), 4='B'(offset 5)
    const posBlank1 = findDomPositionForMarkdownOffset(editor, md, 3);
    const posBlank2 = findDomPositionForMarkdownOffset(editor, md, 4);
    assert.ok(posBlank1 && posBlank2, 'expected both positions to resolve');
    assert.notEqual(
      posBlank1!.node,
      posBlank2!.node,
      `distinct blank lines collapsed to same node: ${posBlank1!.node.nodeName} vs ${posBlank2!.node.nodeName}`
    );
    assert.equal(posBlank1!.node, editor.children[1]);
    assert.equal(posBlank2!.node, editor.children[2]);
  });

  await check('findDomPositionForMarkdownOffset maps blank line in Hello world\\n\\n\\nSecond line to empty <p>', () => {
    const editor = document.createElement('div');
    editor.innerHTML = '<p>Hello world</p><p class="editor-blank-line"><br></p><p>Second line</p>';
    const md = 'Hello world\n\n\nSecond line';
    // 0..10 = 'Hello world', 11='\n', 12='\n'(first empty line), 13='\n'(second empty line/after), 14='Second line'
    const posBlank = findDomPositionForMarkdownOffset(editor, md, 12);
    assert.ok(posBlank, 'expected blank line position to resolve');
    assert.equal(posBlank!.node, editor.children[1], `expected children[1], got ${posBlank!.node.textContent}`);
  });

  console.log(`\nStage 2 summary: ${passed} passed, ${failures.length} failed.`);
  if (failures.length > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error('TEST RUNNER FAILED:', err);
  process.exit(1);
});
