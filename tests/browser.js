'use strict';
/*
 * Runs the page-reading code (src/core/dom.js and src/sites/*) inside a real,
 * throwaway headless Chrome profile against the saved fixture pages, then
 * renders the result in Node and compares it with tests/golden/*.expected.md.
 *
 *   node tests/browser.js            compare
 *   node tests/browser.js --update   rewrite the golden files
 *
 * Set CHROME to use another Chromium-based binary.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const update = process.argv.includes('--update');

const CASES = [
  { file: 'chatgpt.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0001' },
  { file: 'chatgpt-new.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0002' },
  { file: 'claude.html', host: 'claude.ai', url: 'https://claude.ai/chat/test-0001' },
  { file: 'gemini.html', host: 'gemini.google.com', url: 'https://gemini.google.com/app/test0001' },
  { file: 'chatgpt-virtual.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0003', async: true },
  { file: 'chatgpt-virtual.html?mid', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0003', async: true, noGolden: true },
  // stopping: by the popup (isCancelled), by the person scrolling (wheel), and the read that never scrolls
  { file: 'chatgpt-virtual.html?stop', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0003', async: true, noGolden: true, cancelAfter: 500 },
  { file: 'chatgpt-virtual.html?wheel', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0003', async: true, noGolden: true, wheelAfter: 500 },
  { file: 'chatgpt-virtual.html?visible', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0003', noGolden: true },
  { file: 'chatgpt-components.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0004' },
  { file: 'chatgpt-picture.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0005', noGolden: true },
  { file: 'chatgpt-cards.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0006', noGolden: true },
  { file: 'claude-new.html', host: 'claude.ai', url: 'https://claude.ai/chat/test-0002', noGolden: true },
  { file: 'grok.html', host: 'grok.com', url: 'https://grok.com/c/test-0001', noGolden: true },
  { file: 'google-ai.html', host: 'www.google.com', url: 'https://www.google.com/search?q=abc&udm=50', noGolden: true },
  { file: 'google-ai.html?plain', host: 'www.google.com', url: 'https://www.google.com/search?q=abc', noGolden: true, notChat: true },
  { file: 'chatgpt-virtual.html?throw', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0003', async: true, noGolden: true },
  // the page draws every turn when its window is made tall: read without scrolling
  { file: 'chatgpt-virtual.html?grow', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0003', async: true, noGolden: true },
  { file: 'chatgpt-icons.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/test-0007', noGolden: true },
  { file: 'chatgpt-oversized.html', host: 'chatgpt.com', url: 'https://chatgpt.com/c/synthetic-oversize', noGolden: true },
  { file: 'chatgpt-virtual.html?late', host: 'chatgpt.com', url: 'https://chatgpt.com/c/delayed-history', async: true, noGolden: true },
  { file: 'chatgpt-virtual.html?grow&busy', host: 'chatgpt.com', url: 'https://chatgpt.com/c/expansion-timeout', async: true, noGolden: true },
  { file: 'chatgpt-codex-share.html', host: 'chatgpt.com', url: 'https://chatgpt.com/s/cx_fixture', noGolden: true },
  { file: 'chatgpt-codex-share.html', host: 'chatgpt.com', url: 'https://chatgpt.com/share/fixture', notChat: true }
];
const SCRIPTS = ['src/core/render.js', 'src/core/dom.js', 'src/sites/registry.js', 'src/sites/chatgpt.js',
  'src/sites/claude.js', 'src/sites/gemini.js', 'src/sites/grok.js', 'src/sites/google-ai.js', 'src/inject.js'];

if (!fs.existsSync(CHROME)) { console.error('Chrome not found at ' + CHROME + '. Set CHROME=...'); process.exit(1); }

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lce-test-'));
const fx = (f) => 'file://' + path.join(__dirname, 'fixtures', f);
const page = `<!doctype html><html><body>
${SCRIPTS.map((s) => `<script src="file://${path.join(root, s)}"></script>`).join('\n')}
${CASES.map((c, i) => `<iframe id="f${i}" src="${fx(c.file)}"></iframe>`).join('\n')}
<pre id="out">pending</pre>
<script>
window.addEventListener('load', function () {
  var cases = ${JSON.stringify(CASES)};
  Promise.all(cases.map(function (c, i) {
    var doc = document.getElementById('f' + i).contentDocument;
    try {
      var loc = new URL(c.url);
      var opts = {}, t0 = Date.now(), phases = [];
      if (c.file.includes('busy')) opts.onProgress = function (count, phase) { if (!phases.includes(phase)) phases.push(phase); };
      if (c.cancelAfter) opts.isCancelled = function () { return Date.now() - t0 > c.cancelAfter; };
      if (c.wheelAfter) setTimeout(function () { doc.defaultView.dispatchEvent(new doc.defaultView.Event('wheel')); }, c.wheelAfter);
      var sc = function () { var t = doc.querySelector('[data-content-search-turn-key]'); for (var e = t && t.parentElement; e; e = e.parentElement) { if (e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(doc.defaultView.getComputedStyle(e).overflowY)) return e; } return null; };
      var before = sc() ? sc().scrollTop : null;
      return Promise.resolve(c.async ? ChatExport.extractConversationAsync(doc, loc, opts) : ChatExport.extractConversation(doc, loc))
        .then(function (r) { r.phases = phases; r.scrollBefore = before; r.scrollAfter = sc() ? sc().scrollTop : null; return r; });
    } catch (e) { return { ok: false, error: String(e && e.stack || e) }; }
  })).then(function (res) {
    document.getElementById('out').textContent = JSON.stringify(res);
  });
});
</script></body></html>`;
const pagePath = path.join(tmp, 'run.html');
fs.writeFileSync(pagePath, page);

const r = spawnSync(CHROME, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check',
  '--disable-background-networking', '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND',
  '--allow-file-access-from-files', '--user-data-dir=' + path.join(tmp, 'profile'),
  '--virtual-time-budget=180000', '--dump-dom', 'file://' + pagePath], { encoding: 'utf8', timeout: 120000, maxBuffer: 1 << 26 });
const m = /<pre id="out">([\s\S]*?)<\/pre>/.exec(r.stdout || '');
if (!m) { console.error('Chrome did not return a result.\n' + (r.stderr || '').slice(0, 2000)); process.exit(1); }
const unescape = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const results = JSON.parse(unescape(m[1]));

require('../src/core/render.js');
const F = globalThis.ChatExport.format;
let failed = 0;
function check(name, cond) { if (!cond) { failed++; console.error('FAIL ' + name); } else console.log('ok   ' + name); }

CASES.forEach((c, i) => {
  const res = results[i];
  if (c.notChat) { check(c.file + ': not read as a chat', res.ok === false); return; }
  check(c.file + ': extraction ok', res.ok === true);
  if (!res.ok) { console.error(res.error); return; }
  res.model.exportedAt = '2026-01-01T00:00:00.000Z'; // fixed for stable golden files
  const md = F.markdown(res.model);
  if (!c.noGolden) {
    const g = path.join(__dirname, 'golden', c.file.replace('.html', '.expected.md'));
    if (update) fs.writeFileSync(g, md);
    check(c.file + ': markdown matches golden', fs.existsSync(g) && fs.readFileSync(g, 'utf8') === md);
  }
  // every format must build, and the HTML must hold no script or event handler
  const html = F.html(res.model);
  if (process.env.DUMP) fs.writeFileSync(path.join(process.env.DUMP, c.file.replace(/\W+/g, '_') + '.html'), html);
  check(c.file + ': html has no script or handler', !/<script|\son\w+=|javascript:/i.test(html));
  check(c.file + ': json parses', JSON.parse(F.json(res.model)).turns.length === res.model.turns.length);
  check(c.file + ': text builds', F.text(res.model).length > 20);
});

const codex = results[CASES.findIndex((c) => c.url.endsWith('/cx_fixture'))];
if (codex.ok) {
  const markdown = F.markdown(codex.model), html = F.html(codex.model);
  check('shared Codex: ordered messages stay separate', codex.model.turns.map((t) => t.role).join() === 'user,assistant,assistant');
  check('shared Codex: names and keys', codex.model.partyName === 'Codex' &&
    codex.model.turns.map((t) => t.keys?.[0]).join() === 'prompt,progress,reply');
  check('shared Codex: rich text preserved in both exports', markdown.includes('Review the **example**.') &&
    markdown.includes('Keep the second paragraph.') && html.includes('<strong>ready</strong>') &&
    html.includes('echo ready'));
  check('shared Codex: activity and unrelated controls excluded',
    !/Show more|Activity log only|Unrelated panel/.test(markdown + html));
  check('shared Codex: no older-chat control', codex.canLoadMore === false);
}

const gpt = results[0].model, cl = results[2].model, ge = results[3].model, gn = results[1].model;
const gmd = F.markdown(gpt);
check('chatgpt: 4 turns merged by role', gpt.turns.length === 4 && gpt.turns.map((t) => t.role).join() === 'user,assistant,user,assistant');
check('chatgpt: title strips site name', gpt.title === 'Sorting a list in Python');
check('chatgpt: code language python', /```python\npeople = /.test(gmd));
check('chatgpt: header button text not in code', !/Copy code/.test(gmd));
check('chatgpt: inline math kept', /\$n \\log n\$/.test(gmd));
check('chatgpt: display math kept', /\$\$\nE = mc\^2\n\$\$/.test(gmd));
check('chatgpt: table with escaped pipe', /\| No \\\| never \|/.test(gmd));
check('chatgpt: ordered list starts at 3', /\n3\. Third step/.test(gmd));
check('chatgpt: javascript: link dropped', !/javascript:/.test(gmd) && /click/.test(gmd));
check('chatgpt: blob image replaced by placeholder', /\\\[image: chart\\\]/.test(gmd));
check('chatgpt: remote image kept as a passive link', !/!\[/.test(gmd) && /\[Image: diagram\]\(https:\/\/chatgpt\.com\/img\/1\.png\)/.test(gmd));
check('chatgpt: user text content and line breaks preserved', gmd.includes('How do I sort a list of dicts by "age" in Python?\nI want #1 speed and \\$5'));
check('chatgpt: sr-only labels dropped', !/said:/.test(gmd));
check('chatgpt (new layout): 4 turns, table, heading, user text', gn.turns.length === 4 && /## Packing list|#### Packing list/.test(F.markdown(gn)) && /\| Socks \| 2 \|/.test(F.markdown(gn)) && /Make a packing list\nfor two days\./.test(F.markdown(gn)) && !/Copy/.test(F.markdown(gn)));
const vi = results[4].model;
const vmd = F.markdown(vi);
check('chatgpt (long, virtualised): all 40 exchanges collected in order', vi.turns.length === 80 && Array.from({ length: 40 }, (_, i) => 'Question ' + i).every((q, i) => vmd.indexOf(q + '\n') !== -1 && (i === 0 || vmd.indexOf(q + '\n') > vmd.indexOf('Question ' + (i - 1) + '\n'))) && /Answer 39/.test(vmd));
check('delayed history: all 80 messages arrive in order after the wait at the top',
  F.markdown(results[CASES.findIndex((c) => c.file === 'chatgpt-virtual.html?late')].model, { sourceUrl: false }) === F.markdown(vi, { sourceUrl: false }));
const busy = results[CASES.findIndex((c) => c.file === 'chatgpt-virtual.html?grow&busy')];
check('expansion timeout: the scrolling reader takes over and collects all 80 messages',
  busy.phases.includes('scrolling') && busy.model.turns.length === 80 &&
  F.markdown(busy.model, { sourceUrl: false }) === F.markdown(vi, { sourceUrl: false }));
check('chatgpt (long, opened mid-chat): same result as from the bottom', F.markdown(results[5].model) === vmd);
const st = results[6], wh = results[7], vis = results[8];
check('stop: popup stop returns a partial chat, fewer than 80 turns', st.model.partial === true && st.model.turns.length > 0 && st.model.turns.length < 80);
check('stop: scroll position put back after a popup stop', st.scrollAfter === st.scrollBefore);
check('stop: scrolling the page yourself stops the read', wh.model.partial === true && wh.model.turns.length < 80);
check('stop: after you scroll, the page is left where it is', wh.scrollAfter !== wh.scrollBefore);
check('visible read: never scrolls, and says more can be loaded', vis.scrollAfter === vis.scrollBefore && vis.canLoadMore === true && vis.model.turns.length < 80 && vis.model.coverage === 'visible' && vis.model.partial);
check('whole read: completeness stays uncertain without platform evidence', vi.coverage === 'uncertain' && vi.partial === true);
const co = results[9].model, cmd = F.markdown(co), chtml = F.html(co);
const fig = co.turns[1].blocks.map(function find(b) { return b.t === 'figure' ? b : b.c && b.c.map ? b.c.map(find).find(Boolean) : null; }).find(Boolean);
const svgOut = fig ? Buffer.from(fig.src.split(',')[1], 'base64').toString('utf8') : '';
check('components: chart kept as a cleaned SVG picture', !!fig && /^data:image\/svg\+xml;base64,/.test(fig.src) && /<rect/.test(svgOut) && /Planning/.test(svgOut));
check('components: chart keeps the dark ground it was drawn on, sized to its viewBox', /^<svg[^>]*><rect x="0" y="0" width="200" height="100" fill="rgb\(33, 33, 33\)"\/>/.test(svgOut));
check('components: chart cleaned (no script, handler or outside link)', !/<script|onload|chatgpt\.com/.test(svgOut));
check('components: words in the chart listed in Markdown', /\\\[Chart\. Text in the chart: Planning, Building, Åäö & more\\\]/.test(cmd));
check('components: chart shown in the web page from inside the file', /<img alt="[^"]*" src="data:image\/svg\+xml;base64,[A-Za-z0-9+\/=]+"/.test(chtml) && /img-src data:/.test(chtml) && !/src="https?:/.test(chtml));
check('components: turning off pictures removes chart images but keeps their text',
  !/<img/i.test(F.html(co, { pictures: false })) && /Planning/.test(F.html(co, { pictures: false })));
check('components: row becomes label and value on one line', /Hours saved per week: \*\*10 h\*\*/.test(cmd));
check('components: slider value and range kept', /\*Slider set to 10 \(range 0 to 40\)\*/.test(cmd));
check('components: two bold pieces joined with a space', /\*\*270 000 kr\*\*/.test(cmd));
check('components: bars keep their length', /`#{20} 100%`/.test(cmd) && /`#\.{19} 5%`/.test(cmd));
check('components: card and bordered boxes are quoted, nested box is not quoted twice', /\n> #### \*\*Savings calculator\*\*/.test(cmd) && /\n> \*\*First card\*\*/.test(cmd) && /\n> Nested box text/.test(cmd) && !/> >/.test(cmd));
check('components: caption in italics on its own line', /\n> \*Net value per year\*\n/.test(cmd) && /\*A map built from this chat\.\*/.test(cmd));
check('components: table inside the table component kept', /\| Area \| Share \|\n\| --- \| --- \|\n\| Code \| 40 % \|/.test(cmd));
check('components: buttons and icons left out', !/Reset/.test(cmd) && /06:50/.test(cmd));
const pic = results[10].model;
const phtml = F.html(pic), pmd = F.markdown(pic), poff = F.html(pic, { pictures: false });
check('picture: loaded picture goes into the HTML as a jpeg data: address', /<img class="pic" alt="gradient" src="data:image\/jpeg;base64,[A-Za-z0-9+\/=]{200,}">/.test(phtml));
check('picture: tiny icon is not embedded', (phtml.match(/<img class="pic"/g) || []).length === 1 && /\[image: tiny icon\]/.test(phtml));
check('picture: Markdown and JSON stay small (placeholder, no picture bytes)', /\\\[image: gradient\\\]/.test(pmd) && !/base64/.test(pmd) && !/base64/.test(F.json(pic)));
check('picture: option pictures=false keeps the HTML free of pictures', !/<img/.test(poff));
const cd = results[11].model, cdh = F.html(cd), cdm = F.markdown(cd), cdoff = F.html(cd, { pictures: false });
const wid = cd.turns[1].blocks.filter((b) => b.t === 'widget');
check('cards: two coloured boxes kept as widgets', wid.length === 2);
check('cards: HTML keeps colours, radius, grid and button look', /background-color:rgb\(20, 36, 82\)/.test(cdh) && /border-top-left-radius:12px/.test(cdh) && /grid-template-columns:minmax\(0,100fr\) minmax\(0,100fr\) minmax\(0,100fr\)/.test(cdh) && /background-color:rgb\(37, 84, 217\)/.test(cdh));
check('cards: input shows its placeholder text', /yourcompany\.com/.test(cdh));
check('cards: script and javascript link left out', !/bad\(\)|javascript:/.test(cdh) && /trap/.test(cdh));
check('cards: Markdown and text stay plain text', /Let's see your website/.test(cdm) && /Get started/.test(cdm) && !/<div|style=/.test(cdm));
check('cards: pictures=false falls back to plain blocks', !/class="widget"/.test(cdoff) && /Let's see your website/.test(cdoff));
check('claude: 4 turns', cl.turns.length === 4);
check('claude: label div becomes language', /```javascript\nconst re/.test(F.markdown(cl)) && /```text\nplain block/.test(F.markdown(cl)));
check('claude: title strips site name', cl.title === 'Fix a regex');
const cn = results[12].model, gk = results[13].model, ga = results[14].model, th = results[16].model, gr = results[17];
check('whole read: page throws the scroll back, still all 40 exchanges in order', th.turns.length === 80 && Array.from({ length: 40 }, (_, i) => 'Question ' + i).every((q, i) => F.markdown(th).indexOf(q + '\n') !== -1 && (i === 0 || F.markdown(th).indexOf(q + '\n') > F.markdown(th).indexOf('Question ' + (i - 1) + '\n'))));
check('claude (current layout): 4 turns in order, you and Claude', cn.turns.length === 4 && cn.turns.map((t) => t.role).join() === 'user,assistant,user,assistant');
check('claude (current layout): text and list read, buttons and heading left out', /three million/.test(F.markdown(cn)) && /1\. Count events\./.test(F.markdown(cn)) && !/Retry|Claude responded|Edit/.test(F.markdown(cn)));
check('claude (current layout): title strips site name', cn.title === 'Plan a medal run');
check('grok: 4 turns in order', gk.turns.length === 4 && gk.turns.map((t) => t.role).join() === 'user,assistant,user,assistant');
check('grok: your text and reply read, thinking trace and heading left out', /price list/.test(F.markdown(gk)) && /Basic: 100/.test(F.markdown(gk)) && !/Thinking about/.test(F.markdown(gk)) && /## You\n\nMake a price list/.test(F.markdown(gk)) && /## Grok\n\nHere is a/.test(F.markdown(gk)));
check('grok: source icons not exported as pictures', !/data:image\/gif/.test(F.html(gk)));
check('grok: title strips site name', gk.title === 'Price list for a site');
check('google ai: 4 turns in order', ga.turns.length === 4 && ga.turns.map((t) => t.role).join() === 'user,assistant,user,assistant');
check('google ai: answer read, sources and headings left out', /The Alphabet\./.test(F.markdown(ga)) && /\*\*A\*\*irway/.test(F.markdown(ga)) && !/Sources that must|AI Mode reply/.test(F.markdown(ga)) && /## You\n\nabc/.test(F.markdown(ga)));
check('google ai: title strips site name', ga.title === 'abc' && ga.siteId === 'google-ai');
check('gemini: code language from label', /```go\npackage main/.test(F.markdown(ge)));
check('gemini: maths from data-math', /\$\\pi r\^2\$/.test(F.markdown(ge)) && /\$\$\n\\int_0\^1/.test(F.markdown(ge)));
check('gemini: title from first message', ge.title === 'Write hello world in Go');

fs.rmSync(tmp, { recursive: true, force: true });
check('no-scroll read: all 40 exchanges in order, uncertain coverage, scroll position unchanged', gr.model.turns.length === 80 && gr.model.coverage === 'uncertain' && gr.scrollAfter === gr.scrollBefore && Array.from({ length: 40 }, (_, i) => 'Question ' + i).every((q, i) => F.markdown(gr.model).indexOf(q + '\n') !== -1 && (i === 0 || F.markdown(gr.model).indexOf(q + '\n') > F.markdown(gr.model).indexOf('Question ' + (i - 1) + '\n'))));
const ic = results[18].model, icm = F.markdown(ic), ich = F.html(ic);
check('icons: ticks and crosses in a table become characters', /\| Plan \| \u2713 \|  \|/.test(icm) && /\| Build \| \u2717 \| \u2713 \|/.test(icm) && /<td>\u2713<\/td>/.test(ich));
check('icons: a card keeps its icon as a drawing, and only plain shapes', /<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" style="width:16px;height:16px[^"]*"><path d="M3 3h18v18H3z"><\/path><\/svg>/.test(ich) && !/<use|href="other/.test(ich));
check('cards: a growing label keeps its room and a bar keeps its share of the width', /flex-grow:1/.test(ich) && /width:26\.6\d?%|width:2[5-7](\.\d+)?%/.test(ich));
check('cards: a numbered badge keeps a square footprint and its label has no default margin',
  /width:24px;height:24px"><p style="[^"]*margin-top:0px[^"]*">3<\/p>/.test(ich));
check('cards: wrapped status icons are kept as ticks in Markdown rather than percentages',
  /\u2713: Done/.test(icm) && !/`[#.]{20} \d+%`/.test(icm));
check('sources: a source chip stays in its sentence as a name, without a picture', /The feature is in beta\. \(Example Help \+1\)/.test(icm) && !/\[image|favicons/i.test(icm) && !/favicons|\[Image/.test(ich));
check('document: a separate text keeps its label and box', /<section class="doc"><div class="doc-h"><span>Writing<\/span>/.test(ich) && /\*Writing\*\n\n### Handover/.test(icm) && !/Copy/.test(icm));
const oversized = results[CASES.findIndex(c => c.file === 'chatgpt-oversized.html')];
check('oversized message stops before copying and marks the retained excerpt', oversized.ok && oversized.model.coverage === 'limited' &&
  oversized.model.turns.length === 1 && F.markdown(oversized.model).includes('Keep this short message.'));
if (failed) { console.error(failed + ' browser check(s) failed'); process.exit(1); }
console.log('Browser tests passed (' + CASES.length + ' fixtures, real Chrome ' + (spawnSync(CHROME, ['--version'], { encoding: 'utf8' }).stdout || '').trim() + ')');
