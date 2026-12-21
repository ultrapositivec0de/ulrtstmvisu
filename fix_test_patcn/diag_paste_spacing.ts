import { JSDOM } from 'jsdom';

const dom = new JSDOM('<!doctype html><html><body></body></html>');
(globalThis as any).window = dom.window;
(globalThis as any).document = dom.window.document;
(globalThis as any).DOMParser = dom.window.DOMParser;
(globalThis as any).Node = dom.window.Node;
(globalThis as any).Element = dom.window.Element;
(globalThis as any).HTMLElement = dom.window.HTMLElement;

import { htmlToMarkdown } from '../src/lib/editorSync';
import { getMarked } from '../src/utils/markdownParser';

async function run() {
  const m = getMarked();
  const cases: [string, string | null, string][] = [
    ['1. Plain tight MD list', null, '- item 1\n- item 2\n- item 3'],
    ['2. Plain loose MD list', null, '- item 1\n\n- item 2\n\n- item 3'],
    ['3. Plain nested MD list', null, '- item 1\n  - sub 1\n  - sub 2\n- item 2'],
    ['4. HTML <p> wrapped MD list (chat/docs)', '<p>- item 1</p><p>- item 2</p><p>- item 3</p>', '- item 1\n- item 2\n- item 3'],
    ['5. HTML <div class=line> wrapped MD list (VS Code)', '<div class="line">- item 1</div><div class="line">- item 2</div><div class="line">- item 3</div>', '- item 1\n- item 2\n- item 3'],
    ['6. HTML plain <div> wrapped MD list (no class)', '<div>- item 1</div><div>- item 2</div><div>- item 3</div>', '- item 1\n- item 2\n- item 3'],
    ['7. HTML <ul> from GitHub/Docs (with newlines)', '<ul>\n  <li>item 1</li>\n  <li>item 2</li>\n  <li>item 3</li>\n</ul>', 'item 1\nitem 2\nitem 3'],
    ['8. HTML <ul> with <p> inside <li>', '<ul><li><p>item 1</p></li><li><p>item 2</p></li></ul>', 'item 1\nitem 2'],
    ['9. HTML <div class=line> wrapped MD table', '<div class="line">| A | B |</div><div class="line">| --- | --- |</div><div class="line">| 1 | 2 |</div>', '| A | B |\n| --- | --- |\n| 1 | 2 |'],
    ['10. HTML plain <div> wrapped MD table', '<div>| A | B |</div><div>| --- | --- |</div><div>| 1 | 2 |</div>', '| A | B |\n| --- | --- |\n| 1 | 2 |'],
    ['11. HTML <p> wrapped MD quote', '<p>> line 1</p><p>> line 2</p>', '> line 1\n> line 2'],
    ['12. HTML <div class=line> wrapped code fence', '<div class="line">```js</div><div class="line">const a = 1;</div><div class="line">```</div>', '```js\nconst a = 1;\n```'],
    ['13. Plain loose numbered list', null, '1. first\n\n2. second\n\n3. third'],
    ['14. Plain MD task list tight', null, '- [ ] task 1\n- [x] task 2'],
    ['15. Plain MD task list loose', null, '- [ ] task 1\n\n- [x] task 2'],
    ['16. HTML <p> wrapped MD task list', '<p>- [ ] task 1</p><p>- [x] task 2</p>', '- [ ] task 1\n- [x] task 2'],
    ['17. HTML <div class=phishy>', '<div class="phishy">warn</div><p>next</p>', 'warn\nnext'],
    ['18. HTML <ul><li>item 1<br></li><li>item 2<br></li></ul>', '<ul><li>item 1<br></li><li>item 2<br></li></ul>', 'item 1\nitem 2'],
    ['19. Plain MD heading + list + paragraph', null, '# Title\n\n- a\n- b\n\nText'],
    ['20. Plain MD blockquote with blank', null, '> line 1\n\n> line 2'],
    ['21. HTML nested <ul> with pretty whitespace', '<ul>\n<li>a\n<ul>\n<li>b</li>\n</ul>\n</li>\n<li>c</li>\n</ul>', 'a\nb\nc'],
    ['22. HTML <p> with <br> lines', '<p>line 1<br>line 2</p><p>line 3</p>', 'line 1\nline 2\nline 3'],
    ['23. HTML <div><span>- a</span></div><div><span>- b</span></div>', '<div><span>- a</span></div><div><span>- b</span></div>', '- a\n- b'],
    ['24. HTML <pre><div>line1</div><div>line2</div></pre>', '<pre><div>line1</div><div>line2</div></pre>', 'line1\nline2'],
    ['25. HTML <table> from webpage with whitespace', '<table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table><p>after</p>', 'A B\n1 2\nafter'],
    ['26. HTML <p>- a</p><p><br></p><p>- b</p>', '<p>- a</p><p><br></p><p>- b</p>', '- a\n\n- b'],
    ['27. HTML nested <ul><li>a<ul><li>sub1</li><li>sub2</li></ul></li><li>b</li></ul>', '<ul><li>a<ul><li>sub1</li><li>sub2</li></ul></li><li>b</li></ul>', 'a\nsub1\nsub2\nb'],
    ['28. HTML copied markdown table with <p>', '<p>| A | B |</p><p>| --- | --- |</p><p>| 1 | 2 |</p>', '| A | B |\n| --- | --- |\n| 1 | 2 |'],
    ['29. Plain MD nested list with blank lines', null, '- item 1\n\n  - sub 1\n\n  - sub 2\n\n- item 2'],
    ['30. HTML <li>item 1</li> + <li><p>item 2</p></li>', '<ul><li><p>item 1</p><p>desc</p></li><li><p>item 2</p></li></ul>', 'item 1\ndesc\nitem 2'],
  ];

  for (const [name, html, text] of cases) {
    console.log('=== ' + name + ' ===');
    if (html) {
      const md = htmlToMarkdown(html);
      const out = await m.parse(md);
      console.log('  MD :', JSON.stringify(md));
      console.log('  OUT:', JSON.stringify(out));
    } else {
      const out = await m.parse(text);
      console.log('  OUT:', JSON.stringify(out));
    }
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
