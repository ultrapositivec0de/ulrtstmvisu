import { describe, expect, it } from 'vitest';
import {
  convertBareImageUrlsToMarkdown,
  htmlToMarkdown,
} from '../lib/editorSync';
import { getMarked } from '../utils/markdownParser';

describe('editorSync', () => {
  it('converts bare image URLs to Markdown while leaving links and HTML attributes untouched', () => {
    const input =
      'Check https://example.com/photo.jpg. And https://cdn.steemitimages.com/DQm123/img.png\n' +
      'Already [img](https://example.com/existing.png)\n' +
      '<img src="https://example.com/attr.jpg" alt="x">';

    const out = convertBareImageUrlsToMarkdown(input);
    expect(out).toContain('![image](https://example.com/photo.jpg).');
    expect(out).toContain('![image](https://cdn.steemitimages.com/DQm123/img.png)');
    expect(out).toContain('[img](https://example.com/existing.png)');
    expect(out).toContain('<img src="https://example.com/attr.jpg" alt="x">');
  });

  it('converts headings, lists, blockquotes, code blocks, and tables via htmlToMarkdown', () => {
    const html = `
      <h1>Main Title</h1>
      <h2>Sub Title</h2>
      <p>Paragraph with <strong>bold</strong> and <em>italic</em>.</p>
      <ul><li>First item</li><li>Second item</li></ul>
      <ol><li>Step one</li><li>Step two</li></ol>
      <blockquote><p>Quoted text</p></blockquote>
      <pre><code>const answer = 42;</code></pre>
      <table>
        <thead><tr><th>Name</th><th>Score</th></tr></thead>
        <tbody><tr><td>Alice</td><td>10</td></tr></tbody>
      </table>
    `;

    const md = htmlToMarkdown(html);
    expect(md).toContain('# Main Title');
    expect(md).toContain('## Sub Title');
    expect(md).toContain('**bold**');
    expect(md).toContain('*italic*');
    expect(md).toContain('- First item');
    expect(md).toContain('- Second item');
    expect(md).toContain('1. Step one');
    expect(md).toContain('2. Step two');
    expect(md).toContain('> Quoted text');
    expect(md).toContain('```\nconst answer = 42;\n```');
    expect(md).toContain('| Name | Score |');
    expect(md).toContain('| --- | --- |');
    expect(md).toContain('| Alice | 10 |');
  });

  it('preserves text across a Markdown -> HTML -> Markdown round-trip', async () => {
    const source = [
      '# Round Trip Title',
      '',
      'Some **important** text with *emphasis*.',
      '',
      '- Alpha',
      '- Beta',
      '',
      '> Wisdom line',
      '',
      '| ColA | ColB |',
      '| --- | --- |',
      '| Val1 | Val2 |',
    ].join('\n');

    const html = await getMarked().parse(source);
    const roundTripped = htmlToMarkdown(html);

    for (const token of [
      'Round Trip Title',
      'important',
      'emphasis',
      'Alpha',
      'Beta',
      'Wisdom line',
      'ColA',
      'ColB',
      'Val1',
      'Val2',
    ]) {
      expect(roundTripped).toContain(token);
    }
  });
});
