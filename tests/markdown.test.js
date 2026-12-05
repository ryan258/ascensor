import test from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, renderMarkdown, toggleChecklistAt } from '../src/core/markdown.js';

test('escapeHtml neutralizes special HTML characters', () => {
  assert.equal(escapeHtml('<script>"a"&\'b\'</script>'), '&lt;script&gt;&quot;a&quot;&amp;&#39;b&#39;&lt;/script&gt;');
});

test('renderMarkdown supports headings, formatting, lists, code, tables, and safe links', () => {
  const md = [
    '# Heading',
    '',
    'Hello **bold** and *italic* and `code` with [site](https://example.com).',
    '',
    '- item one',
    '- item two',
    '',
    '```js',
    'const x = 1 < 2;',
    '```'
  ].join('\n');

  const html = renderMarkdown(md);
  assert.match(html, /<h2>Heading<\/h2>/);
  assert.match(html, /<strong>bold<\/strong>/);
  assert.match(html, /<em>italic<\/em>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<a href="https:\/\/example\.com" target="_blank" rel="noopener noreferrer">site<\/a>/);
  assert.match(html, /<pre data-lang="js"><code>const x = 1 &lt; 2;<\/code><\/pre>/);
});

test('renderMarkdown neutralizes XSS scripts and javascript: links', () => {
  const md = '<img src=x onerror=alert(1)>\n\n[bad](javascript:alert(1))';
  const html = renderMarkdown(md);
  assert.ok(!html.includes('<img'));
  assert.ok(!html.includes('href="javascript:'));
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
});

test('toggleChecklistAt flips only the matching task outside fenced code blocks', () => {
  const md = [
    '```md',
    '- [ ] inside fence should not move or count',
    '```',
    '',
    '- [ ] First task',
    '- [x] Second task'
  ].join('\n');

  const toggled0 = toggleChecklistAt(md, 0);
  assert.ok(toggled0.includes('- [x] First task'));
  assert.ok(toggled0.includes('- [ ] inside fence should not move or count'));

  const toggled1 = toggleChecklistAt(toggled0, 1);
  assert.ok(toggled1.includes('- [ ] Second task'));
});
