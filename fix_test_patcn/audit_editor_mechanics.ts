import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';

// Setup JSDOM globals before importing DOM-dependent modules
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>');
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).HTMLElement = dom.window.HTMLElement;
(globalThis as any).Text = dom.window.Text;
(globalThis as any).DocumentFragment = dom.window.DocumentFragment;
(globalThis as any).Range = dom.window.Range;
(globalThis as any).Selection = dom.window.Selection;
(globalThis as any).DOMParser = dom.window.DOMParser;

import { htmlToMarkdown, markdownToHtml } from '../src/utils/editor/wysiwygDomSerializer';
import { getPlainTextOffset, setCaretAtPlainTextOffset } from '../src/utils/editor/wysiwygOffsetMapper';

const results: Record<string, any> = {};

// Test 1: Round-trip markdown -> html -> markdown across spacing & list scenarios
const mdCases = [
  { name: 'single_paragraph', md: 'Hello world' },
  { name: 'two_paragraphs_single_blank', md: 'Para 1\n\nPara 2' },
  { name: 'two_paragraphs_double_blank', md: 'Para 1\n\n\nPara 2' },
  { name: 'two_paragraphs_triple_blank', md: 'Para 1\n\n\n\nPara 2' },
  { name: 'para_then_single_newline_then_list', md: 'Intro\n- item 1\n- item 2' },
  { name: 'para_then_blank_then_list', md: 'Intro\n\n- item 1\n- item 2' },
  { name: 'para_then_trailing_newline', md: 'Intro\n' },
  { name: 'para_then_two_newlines', md: 'Intro\n\n' },
  { name: 'para_then_space_line', md: 'Intro\n \n' },
  { name: 'para_then_nbsp_line', md: 'Intro\n\u00A0\n' },
  { name: 'para_then_zwsp_line', md: 'Intro\n\u200B\n' },
  { name: 'para_with_br_tag', md: 'Line 1<br>Line 2' },
  { name: 'para_with_double_br', md: 'Line 1<br><br>Line 2' },
  { name: 'multiple_spaces_inline', md: 'Word1   Word2' },
  { name: 'nbsp_inline', md: 'Word1\u00A0\u00A0Word2' },
  { name: 'empty_list_item', md: 'Intro\n\n- ' },
  { name: 'list_followed_by_empty_line_and_para', md: '- item 1\n- item 2\n\nAfter list' },
  { name: 'nested_list_2sp', md: '- item 1\n  - nested 1\n- item 2' },
  { name: 'nested_list_4sp', md: '- item 1\n    - nested 1\n- item 2' },
  { name: 'ordered_list', md: '1. first\n2. second\n3. third' },
  { name: 'task_list', md: '- [ ] todo\n- [x] done' },
  { name: 'blockquote_multiline', md: '> line 1\n> line 2\n\nAfter' },
  { name: 'heading_then_blank_then_para', md: '# Heading\n\nBody text' },
  { name: 'center_div_with_md', md: '<div class="text-center">\n\n**bold** text\n\n</div>' },
  { name: 'inline_bold_italic', md: 'Text **bold** and *italic* and ~~strike~~' },
  { name: 'table_simple', md: '| A | B |\n|---|---|\n| 1 | 2 |\n\nAfter table' },
];

results.markdownRoundTrip = [];
for (const c of mdCases) {
  try {
    const html1 = markdownToHtml(c.md);
    const md2 = htmlToMarkdown(html1);
    const html2 = markdownToHtml(md2);
    const md3 = htmlToMarkdown(html2);
    results.markdownRoundTrip.push({
      name: c.name,
      input: JSON.stringify(c.md),
      html1: JSON.stringify(html1),
      md2: JSON.stringify(md2),
      md3: JSON.stringify(md3),
      changedOnFirst: c.md !== md2,
      unstableAfterSecond: md2 !== md3,
    });
  } catch (err: any) {
    results.markdownRoundTrip.push({ name: c.name, error: err?.message || String(err) });
  }
}

// Test 2: Simulate raw browser contenteditable HTML structures for htmlToMarkdown
const htmlCases = [
  { name: 'p_then_empty_p_br', html: '<p>Paragraph 1</p><p><br></p>' },
  { name: 'p_then_empty_p_space', html: '<p>Paragraph 1</p><p> </p>' },
  { name: 'p_then_empty_p_nbsp', html: '<p>Paragraph 1</p><p>&nbsp;</p>' },
  { name: 'p_then_empty_div_br', html: '<p>Paragraph 1</p><div><br></div>' },
  { name: 'p_with_br_at_end', html: '<p>Paragraph 1<br></p>' },
  { name: 'p_with_two_br_at_end', html: '<p>Paragraph 1<br><br></p>' },
  { name: 'div_wrapped_lines', html: '<div>Line 1</div><div>Line 2</div><div><br></div><div>Line 3</div>' },
  { name: 'ul_merged_after_p', html: '<p>Paragraph 1</p><ul><li><br></li></ul>' },
  { name: 'p_then_br_then_ul', html: '<p>Paragraph 1</p><br><ul><li>Item</li></ul>' },
  { name: 'p_with_zwsp_then_p', html: '<p>Paragraph 1</p><p>\u200B</p><p>Paragraph 2</p>' },
  { name: 'double_empty_p_br', html: '<p>A</p><p><br></p><p><br></p><p>B</p>' },
  { name: 'span_inline_spaces', html: '<p>Hello&nbsp;&nbsp;world</p>' },
  { name: 'p_font_bold_nested', html: '<p><b><i>bold italic</i></b></p>' },
  { name: 'empty_ul_empty_li', html: '<ul><li></li></ul>' },
  { name: 'li_with_p', html: '<ul><li><p>Item 1</p></li><li><p>Item 2</p></li></ul>' },
  { name: 'p_then_hr', html: '<p>Above</p><hr><p>Below</p>' },
];

results.htmlToMarkdownCases = [];
for (const c of htmlCases) {
  try {
    const md = htmlToMarkdown(c.html);
    results.htmlToMarkdownCases.push({
      name: c.name,
      html: c.html,
      md: JSON.stringify(md),
    });
  } catch (err: any) {
    results.htmlToMarkdownCases.push({ name: c.name, error: err?.message || String(err) });
  }
}

// Test 3: Static audit of useEditorFormat.ts, useWysiwygSync.ts, useEditorEvents.ts, formatUtils.ts
const editorFiles = [
  'src/hooks/useEditorFormat.ts',
  'src/hooks/useWysiwygSync.ts',
  'src/hooks/useEditorEvents.ts',
  'src/utils/editor/wysiwygDomSerializer.ts',
  'src/utils/editor/wysiwygOffsetMapper.ts',
  'src/utils/formatUtils.ts',
  'src/utils/markdownParser.ts',
  'src/lib/editorSync.ts',
  'src/lib/cursorSync.ts',
];

results.editorFileStats = editorFiles.map((f) => {
  const full = path.join(process.cwd(), f);
  if (!fs.existsSync(full)) return { file: f, missing: true };
  const txt = fs.readFileSync(full, 'utf8');
  return {
    file: f,
    lines: txt.split(/\r?\n/).length,
    usesExecCommand: /execCommand/.test(txt),
    execCommandTypes: [...new Set([...txt.matchAll(/execCommand\(\s*['"]([^'"]+)['"]/g)].map((m) => m[1]))],
    handlesInsertUnorderedList: /insertUnorderedList|insertOrderedList/.test(txt),
    handlesNbspOrZwsp: /\\u00A0|\\u200B|&nbsp;|nbsp/i.test(txt),
    hasEmptyLineCheck: /br|empty|isEmpty|blank/i.test(txt),
  };
});

// Test 4: Caret offset mapper check on empty lines / lists
const offsetTests: any[] = [];
const container = document.createElement('div');
document.body.appendChild(container);
for (const sampleHtml of [
  '<p>Hello</p><p><br></p><p>World</p>',
  '<p>Hello</p><p> <br></p>',
  '<p>Hello</p><ul><li>One</li><li><br></li></ul>',
  '<p>A</p><p>\u200B</p><p>B</p>',
]) {
  container.innerHTML = sampleHtml;
  const maxCheck: any[] = [];
  for (let i = 0; i <= 14; i++) {
    setCaretAtPlainTextOffset(container, i);
    const sel = dom.window.getSelection();
    const got = getPlainTextOffset(container, sel?.anchorNode || null, sel?.anchorOffset || 0);
    if (got !== i && i <= (container.textContent?.length || 0) + 2) {
      maxCheck.push({ expected: i, got, anchorTag: sel?.anchorNode?.nodeName, anchorOffset: sel?.anchorOffset });
    }
  }
  offsetTests.push({ html: sampleHtml, textContentLen: container.textContent?.length, mismatches: maxCheck });
}
results.offsetTests = offsetTests;

fs.writeFileSync('fix_test_patcn/out_editor.json', JSON.stringify(results, null, 2));
console.log('=== EDITOR MECHANICS AUDIT SUMMARY ===');
console.log('MD round-trip changed on 1st pass:', results.markdownRoundTrip.filter((x: any) => x.changedOnFirst).length, '/', mdCases.length);
results.markdownRoundTrip.filter((x: any) => x.changedOnFirst || x.unstableAfterSecond || x.error).forEach((x: any) => {
  console.log(`  [${x.name}] in=${x.input} -> md2=${x.md2} -> md3=${x.md3} (unstable=${x.unstableAfterSecond}) ${x.error || ''}`);
});
console.log('HTML->MD special cases:');
results.htmlToMarkdownCases.forEach((x: any) => console.log(`  [${x.name}] ${x.html} -> ${x.md}`));
console.log('Editor files stats:');
results.editorFileStats.forEach((s: any) => console.log(`  ${s.file}: ${s.lines} LOC, execCmd=${s.execCommandTypes?.join(',')}`));
console.log('Offset mapper mismatches:');
offsetTests.forEach((t: any) => console.log(`  ${t.html} (len=${t.textContentLen}): ${t.mismatches.length} mismatches`, t.mismatches.slice(0, 4)));
