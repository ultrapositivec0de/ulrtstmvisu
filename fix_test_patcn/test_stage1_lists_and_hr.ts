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
import { prepareVisualHtmlFromMarkdown } from '../src/utils/editor/wysiwygDomSerializer';

// Mirror exact caret line resolution from useWysiwygListToggle.ts
function resolveCaretLineIndex(html: string, mode: 'block' | 'br' | 'text', startOffset: number): number {
  const wrap = document.createElement('div');
  wrap.innerHTML = html;
  const block = wrap.firstElementChild as HTMLElement;
  const lines: Node[][] = [[]];
  Array.from(block.childNodes).forEach((child) => {
    if (child.nodeType === Node.ELEMENT_NODE && (child as HTMLElement).tagName.toLowerCase() === 'br') {
      lines[lines.length - 1].push(child);
      lines.push([]);
    } else {
      lines[lines.length - 1].push(child);
    }
  });

  const startContainer =
    mode === 'block'
      ? block
      : mode === 'br'
      ? block.querySelector('br')!
      : block.childNodes[0];

  let caretLineIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    for (const node of lines[i]) {
      if (node === startContainer || node.contains(startContainer)) {
        const isBr = node.nodeType === Node.ELEMENT_NODE && (node as HTMLElement).tagName.toLowerCase() === 'br';
        if (isBr && node === startContainer) {
          const lineHasContent = lines[i].some((n) => {
            if (n.nodeType === Node.TEXT_NODE) {
              return (n.nodeValue || '').replace(/[\u200B-\u200D\uFEFF\r\n\t\s\u00A0]/g, '').length > 0;
            }
            if (n.nodeType === Node.ELEMENT_NODE) {
              const el = n as HTMLElement;
              if (el.tagName.toLowerCase() === 'br') return false;
              return (
                (el.textContent || '').replace(/[\u200B-\u200D\uFEFF\r\n\t\s\u00A0]/g, '').length > 0 ||
                el.matches('img, iframe, video, table, input') ||
                !!el.querySelector('img, iframe, video, table, input')
              );
            }
            return false;
          });
          caretLineIndex = lineHasContent && i + 1 < lines.length ? i + 1 : i;
        } else {
          caretLineIndex = i;
        }
        break;
      }
    }
    if (caretLineIndex !== -1) break;
  }

  if (caretLineIndex === -1 && startContainer === block) {
    let count = 0;
    for (let i = 0; i < lines.length; i++) {
      count += lines[i].length;
      if (startOffset < count) {
        caretLineIndex = i;
        break;
      }
    }
    if (caretLineIndex === -1) caretLineIndex = lines.length - 1;
  }

  return caretLineIndex;
}

async function run() {
  let passed = 0;
  const check = (name: string, fn: () => void | Promise<void>) =>
    Promise.resolve(fn()).then(() => {
      passed++;
      console.log(`PASS: ${name}`);
    });

  // 1. List caret line resolution tests
  await check('caret on empty line below <p>Text<br></p> (offset 2)', () => {
    assert.equal(resolveCaretLineIndex('<p>Text<br></p>', 'block', 2), 1);
  });
  await check('caret inside Text of <p>Text<br></p>', () => {
    assert.equal(resolveCaretLineIndex('<p>Text<br></p>', 'text', 2), 0);
  });
  await check('caret on empty line of <p>Text<br><br></p> (offset 2)', () => {
    assert.equal(resolveCaretLineIndex('<p>Text<br><br></p>', 'block', 2), 1);
  });
  await check('caret on empty line with space <p>Text<br> <br></p> (offset 2)', () => {
    assert.equal(resolveCaretLineIndex('<p>Text<br> <br></p>', 'block', 2), 1);
  });
  await check('caret at start of Line 2 <p>Text<br>Line 2</p> (offset 2)', () => {
    assert.equal(resolveCaretLineIndex('<p>Text<br>Line 2</p>', 'block', 2), 1);
  });
  await check('caret directly on <br> after Text in <p>Text<br></p>', () => {
    assert.equal(resolveCaretLineIndex('<p>Text<br></p>', 'br', 0), 1);
  });
  await check('caret on empty line after Line 2 <p>L1<br>L2<br></p> (offset 4)', () => {
    assert.equal(resolveCaretLineIndex('<p>L1<br>L2<br></p>', 'block', 4), 2);
  });

  const m = getMarked();

  // 2. Task list round-trip & security filter
  await check('task-list preserves unchecked & checked checkboxes in HTML and MD', async () => {
    const mdIn = '- [ ] todo\n- [x] done';
    const prep = await prepareVisualHtmlFromMarkdown(mdIn, null, 'New');
    assert.ok(prep?.rawHtml.includes('type="checkbox"'), `expected checkbox in ${prep?.rawHtml}`);
    assert.equal(htmlToMarkdown(prep!.rawHtml), mdIn);
  });
  await check('DOMPurify strips non-checkbox inputs and out-of-list checkboxes', async () => {
    const html = await m.parse('<input type="text" value="x"><input type="checkbox"><ul><li><input type="checkbox" checked> ok</li><li><input type="password"> bad</li></ul>');
    assert.ok(!html.includes('type="text"'), html);
    assert.ok(!html.includes('type="password"'), html);
    const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
    const inputs = doc.querySelectorAll('input');
    assert.equal(inputs.length, 1, html);
    assert.ok(inputs[0].closest('li'), html);
  });

  // 3. Nested lists & empty list items
  await check('nested ul round-trip preserves indentation', async () => {
    const mdIn = '- item 1\n  - nested 1\n- item 2';
    const prep = await prepareVisualHtmlFromMarkdown(mdIn, null, 'New');
    assert.equal(htmlToMarkdown(prep!.rawHtml), mdIn);
  });
  await check('nested ol preserves numbering & indentation', () => {
    const mdOut = htmlToMarkdown('<ol><li>One<ol><li>Sub</li></ol></li><li>Two</li></ol>');
    assert.equal(mdOut, '1. One\n  1. Sub\n2. Two');
  });
  await check('mixed nested ul -> ol preserves indentation', () => {
    const mdOut = htmlToMarkdown('<ul><li>Parent<ol><li>Sub A</li><li>Sub B</li></ol></li></ul>');
    assert.equal(mdOut, '- Parent\n  1. Sub A\n  2. Sub B');
  });
  await check('empty list item preserves trailing space marker "- "', () => {
    const mdOut = htmlToMarkdown('<ul><li>Item 1</li><li><br></li></ul>');
    assert.equal(mdOut, '- Item 1\n- ');
  });
  await check('standalone nested task-list checkboxes stay independent', () => {
    const mdOut = htmlToMarkdown('<ul><li><input type="checkbox"> Parent<ul><li><input type="checkbox" checked> Child</li></ul></li></ul>');
    assert.equal(mdOut, '- [ ] Parent\n  - [x] Child');
  });

  // 4. Horizontal rule --- vs Setext H2
  await check('Some text\\n--- parses as <p> + <hr>, NOT <h2>', async () => {
    const html = await m.parse('Some text\n---');
    assert.ok(!html.includes('<h2'), html);
    assert.ok(html.includes('<p>Some text</p>') && html.includes('<hr>'), html);
  });
  await check('<hr> serializes with blank lines around ---', () => {
    const mdOut = htmlToMarkdown('<p>Above</p><hr><p>Below</p>');
    assert.equal(mdOut, 'Above\n\n---\n\nBelow');
  });
  await check('table separator and code block --- stay intact', async () => {
    const tableHtml = await m.parse('| A | B |\n|---|---|\n| 1 | 2 |');
    assert.ok(tableHtml.includes('<table'), tableHtml);
    assert.ok(!tableHtml.includes('<hr'), tableHtml);

    const codeHtml = await m.parse('```\ntext\n---\n```');
    assert.ok(codeHtml.includes('<pre><code>text\n---\n</code></pre>'), codeHtml);
  });
  await check('blockquote text followed by > --- parses as <p> + <hr>', async () => {
    const qHtml = await m.parse('> Quoted\n> ---');
    assert.ok(!qHtml.includes('<h2'), qHtml);
    assert.ok(qHtml.includes('<blockquote>') && qHtml.includes('<hr>'), qHtml);
  });
  await check('explicit Setext Title\\n=== stays H1', async () => {
    const h1Html = await m.parse('Title\n===');
    assert.ok(h1Html.includes('<h1>Title</h1>'), h1Html);
  });
  await check('YAML frontmatter --- at top is untouched by preventAccidentalSetextHr', async () => {
    const fm = '---\ntitle: Hello\n---\n\nBody text';
    const html = await m.parse(fm);
    // preventAccidentalSetextHr intentionally skips frontmatter so YAML delimiters stay unmodified (no extra blank line inserted)
    assert.ok(html.includes('<hr>') && html.includes('<h2>title: Hello</h2>') && html.includes('<p>Body text</p>'), html);
  });

  console.log(`\nALL ${passed} STAGE 1 TESTS PASSED`);
}

run().catch((err) => {
  console.error('TEST FAILED:', err);
  process.exit(1);
});
