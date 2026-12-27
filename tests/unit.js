'use strict';
const assert = require('assert');
require('../src/core/render.js');
const CE = globalThis.ChatExport;
const R = CE.render, F = CE.format;
const { scan, manifestProblems } = require('../scripts/check-no-network.js');

let n = 0;
function t(name, fn) { fn(); n++; console.log('ok   ' + name); }
const T = (s) => ({ t: 'text', s });
const P = (...c) => ({ t: 'p', c });

t('markdown escapes emphasis, brackets, dollars and keeps snake_case', () => {
  assert.strictEqual(R.mdEscape('a*b [c] $5 snake_case _x_'), 'a\\*b \\[c\\] \\$5 snake_case \\_x\\_');
});
t('paragraph line starts that look like markdown are escaped', () => {
  assert.strictEqual(R.mdBlocks([P(T('# not a heading'))]), '\\# not a heading');
  assert.strictEqual(R.mdBlocks([P(T('1. not a list'))]), '1\\. not a list');
  assert.strictEqual(R.mdBlocks([P(T('> not a quote'))]), '\\> not a quote');
});
t('code span and block fences grow around backticks', () => {
  assert.strictEqual(R.codeSpan('a`b'), '``a`b``');
  const md = R.mdBlocks([{ t: 'code', lang: 'md', text: 'x\n```js\ny\n```' }]);
  assert.ok(md.startsWith('````md\n') && md.endsWith('\n````'));
});
t('nested and loose lists', () => {
  const md = R.mdBlocks([{ t: 'ul', items: [[P(T('a')), { t: 'ol', start: 2, items: [[P(T('b'))]] }], [P(T('c'))]] }]);
  assert.strictEqual(md, '- a\n  2. b\n- c');
});
t('table escapes pipes and pads short rows', () => {
  const md = R.mdBlocks([{ t: 'table', head: [[T('A')], [T('B')]], rows: [[[T('x|y')]]] }]);
  assert.strictEqual(md, '| A | B |\n| --- | --- |\n| x\\|y |  |');
});
t('heading offset keeps turn headings above chat headings', () => {
  assert.strictEqual(R.mdBlocks([{ t: 'h', l: 1, c: [T('Hi')] }], { headingOffset: 2 }), '### Hi');
  assert.strictEqual(R.mdBlocks([{ t: 'h', l: 5, c: [T('Hi')] }], { headingOffset: 2 }), '###### Hi');
});
t('obsidian note carries the LLM, source and who made it, and a safe file name', () => {
  const m = { siteId: 'claude', siteName: 'Claude', title: 'A: "quoted" #idea / plan', url: 'https://claude.ai/chat/abc?x=1', exportedAt: '2026-11-29T18:05:09.000Z', turns: [{ role: 'user', blocks: [P(T('Hi'))] }, { role: 'assistant', blocks: [P(T('Hello'))] }] };
  const md = F.obsidian(m, { messageCount: true });
  assert.ok(md.startsWith('---\ntype: chat-export\nllm: "Claude"\nsource: "Claude"\nsource-url: "https://claude.ai/chat/abc"\n'));
  assert.ok(/messages: 2\ncreated: 2026-11-\d\d \d\d:05\nmodified: 2026-11-\d\d \d\d:05\nstatus: inbox/.test(md));
  assert.ok(md.includes('status: inbox\ncreated-tool: chatmule\n---\n\n# A') && F.obsidian(m, { yourName: 'Robin' }).includes('status: inbox\ncreated-by: "robin"\ncreated-tool: chatmule\n'));
  assert.ok(md.includes('## Claude\n\nHello'));
  assert.strictEqual(F.obsidianName(m, {}), 'Claude - A quoted idea plan (2026-11-29)');
  const t2 = F.obsidian(Object.assign({}, m, { siteId: 'example', siteName: 'Example' }), {});
  assert.ok(!t2.includes('llm:'));
});
t('math, quote and hr', () => {
  assert.strictEqual(R.mdBlocks([{ t: 'math', tex: 'x^2' }]), '$$\nx^2\n$$');
  assert.strictEqual(R.mdBlocks([{ t: 'quote', c: [P(T('a')), P(T('b'))] }]), '> a\n>\n> b');
  assert.strictEqual(R.mdBlocks([{ t: 'hr' }]), '---');
});
t('bold keeps outer spaces outside the markers', () => {
  assert.strictEqual(R.mdInline([{ t: 'b', c: [T(' hi ')] }]), ' **hi** ');
});
t('plain text output', () => {
  const txt = R.txtBlocks([P({ t: 'a', href: 'https://claude.ai/x', c: [T('link')] }), { t: 'code', text: 'a\nb' },
    { t: 'ul', items: [[P(T('one'))], [P(T('two'))]] }]);
  assert.strictEqual(txt, 'link (https://claude.ai/x)\n\n    a\n    b\n\n- one\n- two');
});
t('html output escapes everything and drops unsafe links', () => {
  const html = R.htmlBlocks([P(T('<script>alert(1)</script>'), { t: 'a', href: 'javascript:alert(1)', c: [T('x')] },
    { t: 'img', src: 'https://claude.ai/i.png', alt: '"><b>' })]);
  assert.ok(!/<script|<b>|javascript:/.test(html), html);
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!/<img/i.test(html), 'images stay links, no <img> tag');
});
const model = {
  siteId: 'claude', siteName: 'Claude', title: 'Café: Ünïcode & <tags>?', url: 'https://claude.ai/chat/abc?x=1#h',
  exportedAt: '2026-03-04T10:00:00.000Z',
  turns: [{ role: 'user', blocks: [{ t: 'raw', s: 'Hello\nthere' }] }, { role: 'assistant', blocks: [P(T('Hi'))] }]
};
t('filename slug is safe', () => { assert.strictEqual(F.filename(model, 'md'), 'claude-2026-03-04-cafe-unicode-tags.md'); });
t('markdown document', () => {
  const md = F.markdown(model);
  assert.ok(md.startsWith('# Café: Ünïcode & \\<tags>?\n\n*Exported from Claude on 2026-03-04. Source: https://claude.ai/chat/abc*'));
  assert.ok(md.includes('## You\n\nHello\nthere') && md.includes('## Claude\n\nHi'));
});
t('json document has the expected shape and no query string', () => {
  const j = JSON.parse(F.json(model));
  assert.strictEqual(j.schema, 'chatmule/1');
  assert.strictEqual(j.url, 'https://claude.ai/chat/abc');
  assert.deepStrictEqual(j.turns.map((x) => x.role), ['user', 'assistant']);
});
t('html document is self-contained: strict CSP, no script, no remote resource', () => {
  const h = F.html(model);
  assert.ok(h.includes("default-src 'none'"));
  assert.ok(!/<script|<link|<img|src=|@import|url\(/i.test(h));
  assert.ok(h.includes('<title>Café: Ünïcode &amp; &lt;tags&gt;?</title>'));
});
t('no-network scanner flags what it must', () => {
  for (const bad of ['fetch(x)', 'new XMLHttpRequest()', 'navigator.sendBeacon(u)', 'new WebSocket(u)', 'new EventSource(u)',
    'eval("1")', 'new Function("a")', 'importScripts(u)', 'https://example.com/x', 'http://evil.test', 'import("x")',
    "document.createElement('script')", '<script src="//cdn.test/a.js">']) {
    assert.ok(scan(bad, 'x.js').length > 0, 'should flag: ' + bad);
  }
  assert.strictEqual(scan('see https://chatgpt.com/c/1 and https://claude.ai/ and https://gemini.google.com/app', 'x.js').length, 0);
});
t('manifest checker flags extra permissions and weak CSP', () => {
  const good = JSON.parse(require('fs').readFileSync(__dirname + '/../manifest.json', 'utf8'));
  assert.deepStrictEqual(manifestProblems(good), []);
  assert.ok(manifestProblems(Object.assign({}, good, { permissions: ['cookies'] })).length);
  assert.ok(manifestProblems(Object.assign({}, good, { host_permissions: ['<all_urls>'] })).length);
  assert.ok(manifestProblems({ ...good, optional_permissions: ['tabs'] }).length);
  assert.ok(manifestProblems(Object.assign({}, good, { content_security_policy: { extension_pages: "script-src 'self'" } })).length);
});
const chat = {
  siteId: 'example', siteName: 'Example', partyName: 'Alex', title: 'Example chat with Alex', url: 'https://example.com/app/messages/x?y=1',
  exportedAt: '2026-01-31T10:00:00.000Z',
  turns: [
    { role: 'user', time: '10:01', blocks: [{ t: 'raw', s: 'First prompt' }] },
    { role: 'assistant', blocks: [P(T('First answer'))] },
    { role: 'user', blocks: [{ t: 'raw', s: 'Second prompt' }] }
  ]
};
t('settings: defaults give the same files as no settings', () => {
  const d = F.options({});
  assert.strictEqual(F.markdown(chat, d), F.markdown(chat));
  assert.strictEqual(F.text(chat, d), F.text(chat));
  assert.strictEqual(F.json(chat, d), F.json(chat));
  assert.strictEqual(F.html(chat, d), F.html(chat));
  assert.strictEqual(F.filename(chat, 'md', d), F.filename(chat, 'md'));
  assert.strictEqual(F.cssFor(d), F.css);
});
t('settings: wrong types and unknown keys are ignored', () => {
  const o = F.options({ sourceUrl: 'no', fontSize: 3, extra: 1, yourName: '  Robin   L  ' });
  assert.strictEqual(o.sourceUrl, true);
  assert.strictEqual(o.fontSize, 'medium');
  assert.strictEqual(o.extra, undefined);
  assert.strictEqual(o.yourName, 'Robin L');
});
t('settings: address, date, count, times and your name', () => {
  const md = F.markdown(chat, { sourceUrl: false, exportDate: false, messageCount: true, times: false, yourName: 'Robin' });
  assert.ok(md.includes('*Exported from Example, 3 messages*'));
  assert.ok(!md.includes('example.com') && !md.includes('2026-01-31') && !md.includes('10:01'));
  assert.ok(md.includes('## Robin\n') && md.includes('## Alex\n'));
  assert.ok(F.markdown(chat).includes('## You (10:01)') && F.markdown(chat).includes('Source: https://example.com/app/messages/x*'));
  const j = JSON.parse(F.json(chat, { sourceUrl: false, times: false }));
  assert.strictEqual(j.url, undefined);
  assert.strictEqual(j.turns[0].time, undefined);
});
t('settings: file name patterns', () => {
  assert.strictEqual(F.filename(chat, 'md'), 'example-2026-01-31-example-chat-with-alex.md');
  assert.strictEqual(F.filename(chat, 'md', { fileName: 'title-date' }), 'example-chat-with-alex-2026-01-31.md');
  assert.strictEqual(F.filename(chat, 'md', { fileName: 'date-title' }), '2026-01-31-example-chat-with-alex.md');
});
t('settings: contents list, page breaks, text size and colours in the web page', () => {
  const h = F.html(chat, { contents: true, pageBreaks: true, fontSize: 'large', theme: 'dark' });
  assert.ok(h.includes('<nav class="contents">') && h.includes('<a href="#turn-1">First prompt</a>') && h.includes('<a href="#turn-3">Second prompt</a>'));
  assert.ok(h.includes('id="turn-3"') && !h.includes('#turn-2"'));
  assert.ok(h.includes('break-before:page') && h.includes('body{font-size:18px}') && h.includes('color-scheme:dark'));
  assert.ok(!/<script|<link|<img|src=|@import|url\(/i.test(h));
  assert.ok(!F.html(chat).includes('contents') && !F.html(chat).includes('id="turn-'));
});
t('choosing messages keeps only the ticked ones and marks the file partial', () => {
  const part = F.pick(chat, [0, 2]);
  assert.strictEqual(part.turns.length, 2);
  assert.strictEqual(chat.turns.length, 3);
  assert.strictEqual(JSON.parse(F.json(part)).partial, true);
  assert.ok(!F.markdown(part).includes('First answer'));
  assert.strictEqual(F.pick(chat, [0, 1, 2]).partial, undefined);
});
t('Obsidian source URL preference applies to body and properties', () => {
  const exportText = F.obsidian(model, { sourceUrl: false });
  assert.ok(!exportText.includes('source-url:'));
  assert.ok(!exportText.includes('claude.ai/chat/abc'));
  const sparse = F.obsidian(model, { exportDate: false, messageCount: false });
  assert.doesNotMatch(sparse, /^(?:created|modified|messages):/m);
  assert.equal(JSON.parse(F.json(model, { exportDate: false })).exportedAt, undefined);
});
t('ordinary Markdown syntax pasted into a message stays literal', () => {
  const m = { ...model, turns: [{ role: 'user', blocks: [{ t: 'raw', s: '# A heading\n* A list item\n[[A note]]' }] }] };
  for (const result of [F.markdown(m), F.obsidian(m)]) {
    assert.ok(result.includes(String.raw`\# A heading`));
    assert.ok(result.includes(String.raw`\* A list item`));
    assert.ok(result.includes(String.raw`\[\[A note\]\]`));
  }
});
t('a pasted Markdown document renders headings, lists and fenced code without active HTML', () => {
  const fence = String.fromCharCode(96).repeat(3);
  const input = ['Audit notes', '', fence + 'mermaid', 'flowchart LR', '  A --> B', fence, '',
    '<html>', '<cursor-content kind="visualization" src="example.html"></cursor-content>',
    '<img src="https://example.test/bad.png" onerror="bad()">', '</html>', '', '## Follow-up',
    '', '- **First task** Details.', '  - Nested step', '- Second task.', '',
    '| Task | State |', '| --- | --- |', '| Check | Done |', '',
    '> See [the guide](https://example.test/guide).'].join('\n');
  const m = { ...model, turns: [{ role: 'user', blocks: [{ t: 'raw', s: input }] }] };
  const html = F.html(m);
  assert.match(html, /<h4>Follow-up<\/h4>/);
  assert.match(html, /<ul><li><p><strong>First task<\/strong> Details\.<\/p>\n<ul><li><p>Nested step<\/p><\/li><\/ul><\/li>/);
  assert.match(html, /<table><thead><tr><th>Task<\/th><th>State<\/th>/);
  assert.match(html, /<blockquote><p>See <a href="https:\/\/example\.test\/guide"/);
  assert.match(html, /data-lang="mermaid">flowchart LR\n  A --&gt; B/);
  assert.match(html, /&lt;cursor-content/);
  assert.doesNotMatch(html, /<cursor-content|<img[^>]*bad\.png/);
  const markdown = F.markdown(m);
  assert.ok(markdown.includes(fence + 'mermaid\nflowchart LR\n  A --> B'));
  assert.ok(markdown.includes('- **First task** Details.\n  - Nested step'));
  assert.ok(markdown.includes('| Check | Done |'));
  assert.ok(markdown.includes('> See [the guide](https://example.test/guide).'));
  assert.ok(markdown.includes(fence + 'html\n<html>'));
});
t('pasted Markdown preserves escaped marks, indented fences and table alignment', () => {
  const fence = String.fromCharCode(96).repeat(3);
  const input = ['## Report', String.raw`- \*literal\* and \[text](https://example.test/literal)`,
    '- **[Guide](https://example.test/guide)**', '', 'Task | Score', '--- | ---:', 'Check | 9',
    'Ragged | row | stays literal', '', fence + 'txt', 'first', '    ' + fence, 'second', fence].join('\n');
  const m = { ...model, turns: [{ role: 'user', blocks: [{ t: 'raw', s: input }] }] };
  const html = F.html(m);
  assert.match(html, /<li><p>\*literal\* and \[text\]\(https:\/\/example\.test\/literal\)<\/p>/);
  assert.match(html, /<strong><a href="https:\/\/example\.test\/guide"/);
  assert.match(html, /<td style="text-align:right">9<\/td>/);
  assert.match(html, /<\/table>\n<p>Ragged \| row \| stays literal<\/p>/);
  assert.ok(html.includes('first\n    ' + fence + '\nsecond</code>'));
  assert.ok(F.markdown(m).includes('| --- | ---: |'));
});
t('adjacent punctuation, empty inline nodes and passive links compose as text and links', () => {
  const link = { t: 'a', href: 'https://example.test/illustration', c: [T('Illustration')] };
  const lines = [
    P(T('!'), link),
    P(T('A literal '), T('!'), { t: 'i', c: [] }, link),
    P(T('!'), { t: 'img', src: link.href, alt: 'Illustration' })
  ];
  const sample = { ...model, turns: [{ role: 'assistant', blocks: lines }] };
  for (const result of [F.markdown(sample), F.obsidian(sample)]) {
    assert.ok(result.includes(String.raw`\![Illustration](https://example.test/illustration)`));
    assert.ok(result.includes(String.raw`A literal \![Illustration](https://example.test/illustration)`));
    assert.ok(result.includes(String.raw`\![Image: Illustration](https://example.test/illustration)`));
  }
});
console.log('Unit tests passed (' + n + ')');

