(function(globalThis){
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
var SAFE_LINK = /^(https?:|mailto:)/i;
var PIC_OK = true; // set from the 'pictures' option while an HTML body is built
function esc(s) {
return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
/* ------------------------------------------------------------------ */
/* Markdown                                                            */
/* ------------------------------------------------------------------ */
function mdEscape(s) {
return s
.replace(/\\/g, '\\\\')
.replace(/([!`*\[\]$~])/g, '\\$1')
.replace(/(^|[^A-Za-z0-9])_|_(?![A-Za-z0-9])/g, function (m) { return m.replace('_', '\\_'); })
.replace(/%{2,}/g, function (run) { return run.replace(/%/g, '\\%'); })
.replace(/</g, '\\<');
}
function escapeLineStart(line) {
return line
.replace(/^(\s*)(#{1,6})(\s|$)/, '$1\\$2$3')
.replace(/^(\s*)>/, '$1\\>')
.replace(/^(\s*)([-+])(\s)/, '$1\\$2$3')
.replace(/^(\s*)(\d+)([.)])(\s)/, '$1$2\\$3$4')
.replace(/^(\s*)(-{3,}|={3,})\s*$/, '$1\\$2');
}
function mdUrl(u) {
return String(u).replace(/[\s()<>\\]/g, function (ch) { return '%' + ch.charCodeAt(0).toString(16).padStart(2, '0'); });
}
function codeSpan(s) {
s = String(s).replace(/\r?\n/g, ' ');
var runs = s.match(/`+/g) || [];
var longest = 0;
runs.forEach(function (r) { if (r.length > longest) longest = r.length; });
var fence = new Array(longest + 2).join('`');
var pad = /^`|`$|^ | $/.test(s) && s.trim() !== '' ? ' ' : '';
return fence + pad + s + pad + fence;
}
function wrapMd(mark, children) {
var inner = mdInline(children);
var m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner);
if (!m[2]) return inner;
return m[1] + mark + m[2] + mark + m[3];
}
function mathIsPassive(tex) {
var safe = /^(?:frac|tfrac|dfrac|sqrt|log|ln|sin|cos|tan|sum|prod|int|lim|cdot|times|div|pm|mp|infty|le|ge|neq|approx|to|left|right|text|mathrm|mathbf|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|rho|sigma|phi|omega)$/;
var commands = tex.match(/\\[A-Za-z]+/g) || [];
return !/[$<>\r\n%]/.test(tex) && commands.every(function (command) { return safe.test(command.slice(1)); });
}
function mdInlineNode(n) {
switch (n.t) {
case 'text': return mdEscape(n.s);
case 'b': return wrapMd('**', n.c);
case 'i': return wrapMd('*', n.c);
case 's': return wrapMd('~~', n.c);
case 'code': return codeSpan(n.s);
case 'a': return SAFE_LINK.test(n.href || '') ? '[' + mdInline(n.c) + '](' + mdUrl(n.href) + ')' : mdInline(n.c);
case 'img': {
var alt = n.alt ? ': ' + mdEscape(n.alt.replace(/\s+/g, ' ')) : '';
return /^https?:/i.test(n.src || '') ? '[Image' + alt + '](' + mdUrl(n.src) + ')' : '\\[image' + alt + '\\]';
}
case 'br': return '  \n';
case 'math': return mathIsPassive(n.tex) ? '$' + n.tex + '$' : codeSpan(n.tex);
case 'sup': return '<sup>' + mdInline(n.c) + '</sup>';
case 'sub': return '<sub>' + mdInline(n.c) + '</sub>';
default: return '';
}
}
function mdInline(list) {
return (list || []).map(mdInlineNode).join('');
}
function fenceFor(text) {
var runs = String(text).match(/`{3,}|~{3,}/g) || [];
var longest = 2;
runs.forEach(function (r) { if (r.length > longest) longest = r.length; });
return new Array(longest + 2).join('`');
}
function indentLines(s, pad) {
return s.split('\n').map(function (l, i) { return i === 0 || l === '' ? l : pad + l; }).join('\n');
}
function mdListItem(blocks, o) {
var out = '';
blocks.forEach(function (b, i) {
var s = mdBlock(b, o);
if (i === 0) out = s;
else out += (b.t === 'ul' || b.t === 'ol') && blocks[i - 1].t === 'p' ? '\n' + s : '\n\n' + s;
});
return out;
}
function mdTable(b, o) {
var cols = b.head.length;
b.rows.forEach(function (r) { if (r.length > cols) cols = r.length; });
function cell(c) {
return mdInline(c || []).replace(/\s*\n/g, '<br>').replace(/\|/g, '\\|');
}
function row(cells) {
var out = [];
for (var i = 0; i < cols; i++) out.push(cell(cells[i]));
return '| ' + out.join(' | ') + ' |';
}
var sep = [];
for (var i = 0; i < cols; i++) {
var align = b.align && b.align[i];
sep.push(align === 'center' ? ':---:' : align === 'left' ? ':---' : align === 'right' ? '---:' : '---');
}
var lines = [row(b.head), '| ' + sep.join(' | ') + ' |'];
b.rows.forEach(function (r) { lines.push(row(r)); });
return lines.join('\n');
}
function figureText(b) {
var words = (b.labels || []).join(', ');
return '[Chart' + (b.alt ? ': ' + b.alt : '') + (words ? '. Text in the chart: ' + words : '') + ']';
}
function barText(b) {
var n = Math.round((b.pct || 0) / 5);
return new Array(n + 1).join('#') + new Array(20 - n + 1).join('.') + ' ' + (b.pct || 0) + '%';
}
function pastedMarkdown(text, depth) {
depth = depth || 0;
var lines = text.split('\n');
var heading = /^(#{1,6})[ \t]+(\S.*)$/;
var bullet = /^([-+*]|\d{1,9}\.)[ \t]+(\S.*)$/;
var fence = /^ {0,3}(`{3,}|~{3,})[ \t]*([\w+#.-]*)[ \t]*$/;
function closingFence(start, opening) {
for (var i = start + 1; i < lines.length; i++) {
var closer = /^ {0,3}(\S+)[ 	]*$/.exec(lines[i]);
if (closer && closer[1].length >= opening.length && closer[1].split(opening[0]).join('') === '') return i;
}
return -1;
}
function inline(text) {
var parts = [], start = 0;
var tokens = /\\([\\`*_\[\]{}()#+!>.\-])|`([^`\n]+)`|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|(!?)\[([^\]\n]+)\]\(((?:https?:|mailto:)[^()\s]+)\)/gi;
var match;
while ((match = tokens.exec(text))) {
if (match.index > start) parts.push({ t: 'text', s: text.slice(start, match.index) });
if (match[1]) parts.push({ t: 'text', s: match[1] });
else if (match[2]) parts.push({ t: 'code', s: match[2] });
else if (match[6]) {
if (match[5]) parts.push({ t: 'img', src: match[7], alt: match[6] });
else parts.push({ t: 'a', href: match[7], c: [{ t: 'text', s: match[6] }] });
} else parts.push({ t: match[3] ? 'b' : 'i', c: inline(match[3] || match[4]) });
start = tokens.lastIndex;
}
if (start < text.length) parts.push({ t: 'text', s: text.slice(start) });
return parts;
}
function cells(line) {
return line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(function (cell) {
return cell.trim().replace(/\\\|/g, '|');
});
}
function startsTable(i) {
if (i + 1 >= lines.length || !lines[i].includes('|') || !lines[i + 1].includes('|')) return false;
var divider = cells(lines[i + 1]);
return divider.length > 1 && divider.length === cells(lines[i]).length && divider.every(function (value) {
return /^:?-{3,}:?$/.test(value);
});
}
function readList(i, first) {
var ordered = first[1].endsWith('.');
var list = { t: ordered ? 'ol' : 'ul', items: [] };
if (ordered) list.start = parseInt(first[1], 10);
var item = first;
while (item && item[1].endsWith('.') === ordered) {
var body = [{ t: 'p', c: inline(item[2]) }], continuation = [];
var indent = item[0].length - item[2].length;
i++;
while (i < lines.length && /^ +\S/.test(lines[i]) &&
lines[i].length - lines[i].trimStart().length >= indent) {
continuation.push(lines[i++].slice(indent));
}
if (continuation.length) {
var nested = depth < 12 && pastedMarkdown(continuation.join('\n'), depth + 1);
if (nested) body = body.concat(nested);
else body.push({ t: 'p', c: inline(continuation.join('\n')) });
}
list.items.push(body);
item = i < lines.length && lines[i].match(bullet);
}
return { block: list, next: i };
}
var blocks = [], headings = 0, lists = 0, tables = 0, sectionHead = false, fenced = false;
for (var i = 0; i < lines.length;) {
var line = lines[i];
if (!line.trim()) { i++; continue; }
var open = line.match(fence);
if (open) {
var close = closingFence(i, open[1]);
if (close !== -1) {
blocks.push({ t: 'code', lang: open[2], text: lines.slice(i + 1, close).join('\n') });
i = close + 1;
fenced = true;
continue;
}
}
if (/^<html(?:\s[^>]*)?>\s*$/i.test(line)) {
var end = i + 1;
while (end < lines.length && !/^<\/html>\s*$/i.test(lines[end])) end++;
if (end < lines.length) {
blocks.push({ t: 'code', lang: 'html', text: lines.slice(i, end + 1).join('\n') });
i = end + 1;
continue;
}
}
var head = line.match(heading);
if (head) {
blocks.push({ t: 'h', l: head[1].length, c: inline(head[2]) });
headings++;
if (head[1].length > 1) sectionHead = true;
i++;
continue;
}
if (startsTable(i)) {
var align = cells(lines[i + 1]).map(function (divider) {
if (divider.startsWith(':')) return divider.endsWith(':') ? 'center' : 'left';
return divider.endsWith(':') ? 'right' : null;
});
var table = { t: 'table', head: cells(line).map(inline), rows: [], align: align };
i += 2;
while (i < lines.length && lines[i].includes('|')) {
var row = cells(lines[i]);
if (row.length !== table.head.length) break;
table.rows.push(row.map(inline));
i++;
}
blocks.push(table);
tables++;
continue;
}
if (depth < 12 && /^> ?/.test(line)) {
var quote = [];
while (i < lines.length && /^> ?/.test(lines[i])) quote.push(lines[i++].replace(/^> ?/, ''));
blocks.push({ t: 'quote', c: pastedMarkdown(quote.join('\n'), depth + 1) });
continue;
}
var item = line.match(bullet);
if (item) {
var list = readList(i, item);
blocks.push(list.block);
i = list.next;
lists++;
continue;
}
var paragraph = inline(line);
while (++i < lines.length && lines[i].trim() &&
!heading.test(lines[i]) && !bullet.test(lines[i]) && !fence.test(lines[i]) && !startsTable(i) && !/^(?:<html\b|>)/i.test(lines[i])) {
paragraph.push({ t: 'br' });
inline(lines[i]).forEach(function (part) { paragraph.push(part); });
}
blocks.push({ t: 'p', c: paragraph });
}
return depth || fenced || tables || headings > 1 ||
(headings && lists && (sectionHead || text.includes('\n\n'))) ? blocks : null;
}
function mdBlock(b, o) {
switch (b.t) {
case 'p':
return mdInline(b.c).split('\n').map(escapeLineStart).join('\n');
case 'h':
return new Array(Math.min(6, b.l + (o.headingOffset || 0)) + 1).join('#') + ' ' +
mdInline(b.c).replace(/\s*\n\s*/g, ' ').trim();
case 'code':
var f = fenceFor(b.text);
return f + (/^[\w+#.\-]+$/.test(b.lang || '') ? b.lang : '') + '\n' + b.text + '\n' + f;
case 'ul':
case 'ol':
var items = b.items.map(function (item, i) {
var marker = b.t === 'ul' ? '- ' : ((b.start || 1) + i) + '. ';
var pad = new Array(marker.length + 1).join(' ');
return marker + indentLines(mdListItem(item, o), pad);
});
var loose = items.some(function (s) { return s.indexOf('\n\n') !== -1; });
return items.join(loose ? '\n\n' : '\n');
case 'quote':
return mdBlocks(b.c, o).split('\n').map(function (l) { return l === '' ? '>' : '> ' + l; }).join('\n');
case 'table':
return mdTable(b, o);
case 'hr':
return '---';
case 'math':
return mathIsPassive(b.tex) ? '$$\n' + b.tex + '\n$$' : fenceFor(b.tex) + '\n' + b.tex + '\n' + fenceFor(b.tex);
case 'raw':
var markdown = pastedMarkdown(b.s);
if (markdown) return mdBlocks(markdown, o);
return b.s.split('\n').map(function (line) { return escapeLineStart(mdEscape(line)); }).join('\n');
case 'widget': return mdBlocks(b.c, o);
case 'doc': return (b.label ? '*' + mdEscape(b.label) + '*\n\n' : '') + mdBlocks(b.c, o);
case 'figure':
return '*' + mdEscape(figureText(b)) + '*';
case 'bar':
return '`' + barText(b) + '`';
default:
return '';
}
}
function mdBlocks(blocks, o) {
return (blocks || []).map(function (b) { return mdBlock(b, o || {}); })
.filter(function (s) { return s !== ''; }).join('\n\n');
}
/* ------------------------------------------------------------------ */
/* Plain text                                                          */
/* ------------------------------------------------------------------ */
function txtInline(list) {
return (list || []).map(function (n) {
switch (n.t) {
case 'text': return n.s;
case 'b': case 'i': case 's': case 'sup': case 'sub': return txtInline(n.c);
case 'code': return n.s;
case 'a':
var label = txtInline(n.c);
return label === n.href || !label ? n.href : label + ' (' + n.href + ')';
case 'img': return '[Image' + (n.alt ? ': ' + n.alt : '') + ']' + (n.src ? ' ' + n.src : '');
case 'br': return '\n';
case 'math': return n.tex;
default: return '';
}
}).join('');
}
function txtPad(s, pad) {
return s.split('\n').map(function (l) { return l === '' ? l : pad + l; }).join('\n');
}
function txtBlock(b) {
switch (b.t) {
case 'p': return txtInline(b.c);
case 'h': return txtInline(b.c).toUpperCase();
case 'code': return txtPad(b.text, '    ');
case 'ul':
case 'ol':
return b.items.map(function (item, i) {
var marker = b.t === 'ul' ? '- ' : ((b.start || 1) + i) + '. ';
var body = txtBlocks(item).split('\n').map(function (l, j) {
return j === 0 ? l : (l === '' ? l : new Array(marker.length + 1).join(' ') + l);
}).join('\n');
return marker + body;
}).join('\n');
case 'quote': return txtPad(txtBlocks(b.c), '> ');
case 'table':
return [b.head].concat(b.rows).map(function (r) {
return r.map(function (c) { return txtInline(c).replace(/\s*\n\s*/g, ' '); }).join(' | ');
}).join('\n');
case 'hr': return '----------';
case 'math': return b.tex;
case 'raw': return b.s;
case 'widget': return txtBlocks(b.c);
case 'doc': return (b.label ? b.label + '\n\n' : '') + txtBlocks(b.c);
case 'figure': return figureText(b);
case 'bar': return barText(b);
default: return '';
}
}
function txtBlocks(blocks) {
return (blocks || []).map(txtBlock).filter(function (s) { return s !== ''; }).join('\n\n');
}
/* ------------------------------------------------------------------ */
/* HTML (built from the model, so every text is escaped by design)     */
/* ------------------------------------------------------------------ */
function htmlInline(list) {
return (list || []).map(function (n) {
switch (n.t) {
case 'text': return esc(n.s);
case 'b': return '<strong>' + htmlInline(n.c) + '</strong>';
case 'i': return '<em>' + htmlInline(n.c) + '</em>';
case 's': return '<del>' + htmlInline(n.c) + '</del>';
case 'sup': return '<sup>' + htmlInline(n.c) + '</sup>';
case 'sub': return '<sub>' + htmlInline(n.c) + '</sub>';
case 'code': return '<code>' + esc(n.s) + '</code>';
case 'a':
return SAFE_LINK.test(n.href)
? '<a href="' + esc(n.href) + '" rel="noreferrer noopener">' + htmlInline(n.c) + '</a>'
: htmlInline(n.c);
case 'img':
if (PIC_OK && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(n.data || '')) {
return '<img class="pic" alt="' + esc(n.alt || '') + '" src="' + n.data + '">';
}
return SAFE_LINK.test(n.src || '')
? '<a href="' + esc(n.src) + '" rel="noreferrer noopener">[Image' + (n.alt ? ': ' + esc(n.alt) : '') + ']</a>'
: '[Image' + (n.alt ? ': ' + esc(n.alt) : '') + ']';
case 'br': return '<br>';
case 'math': return '<span class="math">$' + esc(n.tex) + '$</span>';
default: return '';
}
}).join('');
}
function htmlBlock(b, o) {
switch (b.t) {
case 'p': return '<p>' + htmlInline(b.c) + '</p>';
case 'h':
var l = Math.min(6, b.l + (o.headingOffset || 0));
return '<h' + l + '>' + htmlInline(b.c) + '</h' + l + '>';
case 'code':
var lang = /^[\w+#.\-]+$/.test(b.lang || '') ? b.lang : '';
return '<pre><code' + (lang ? ' class="language-' + esc(lang) + '" data-lang="' + esc(lang) + '"' : '') + '>' +
esc(b.text) + '</code></pre>';
case 'ul':
case 'ol':
var tag = b.t;
var startAttr = tag === 'ol' && b.start && b.start !== 1 ? ' start="' + (b.start | 0) + '"' : '';
return '<' + tag + startAttr + '>' + b.items.map(function (it) {
return '<li>' + htmlBlocks(it, o) + '</li>';
}).join('') + '</' + tag + '>';
case 'quote': return '<blockquote>' + htmlBlocks(b.c, o) + '</blockquote>';
case 'table':
function cell(tag, c, i) {
var align = b.align && b.align[i];
var style = ['left', 'right', 'center'].includes(align) ? ' style="text-align:' + align + '"' : '';
return '<' + tag + style + '>' + htmlInline(c) + '</' + tag + '>';
}
return '<table><thead><tr>' + b.head.map(function (c, i) { return cell('th', c, i); }).join('') +
'</tr></thead><tbody>' + b.rows.map(function (r) {
return '<tr>' + r.map(function (c, i) { return cell('td', c, i); }).join('') + '</tr>';
}).join('') + '</tbody></table>';
case 'hr': return '<hr>';
case 'math': return '<div class="math">$$\n' + esc(b.tex) + '\n$$</div>';
case 'raw':
var markdown = pastedMarkdown(b.s);
return markdown ? htmlBlocks(markdown, o) : '<p class="user-text">' + esc(b.s) + '</p>';
case 'figure':
return PIC_OK && /^data:image\/svg\+xml;base64,[A-Za-z0-9+\/=]+$/.test(b.src || '')
? '<figure class="chart"><img alt="' + esc(figureText(b)) + '" src="' + b.src + '"></figure>'
: '<p><em>' + esc(figureText(b)) + '</em></p>';
case 'widget':
return PIC_OK && b.html
? '<div class="widget" style="background:' + esc(b.bg || '#fff') + ';color:' + esc(b.fg || 'inherit') +
(b.font ? ';font-family:' + esc(b.font) : '') + (b.w ? ';max-width:' + (b.w | 0) + 'px' : '') + '">' + b.html + '</div>'
: htmlBlocks(b.c, o);
case 'doc':
return '<section class="doc"><div class="doc-h"><span>' + esc(b.label || '') + '</span><span>Click the text to select all of it, then copy</span></div>' +
'<div class="doc-b">' + htmlBlocks(b.c, o) + '</div></section>';
case 'bar':
return '<progress class="bar" max="100" value="' + (Math.max(0, Math.min(100, b.pct | 0))) + '">' + (b.pct | 0) + '%</progress>';
default: return '';
}
}
function htmlBlocks(blocks, o) {
return (blocks || []).map(function (b) { return htmlBlock(b, o || {}); }).join('\n');
}
var CSS = [
':root{color-scheme:light dark;--bg:#fff;--fg:#1d1d1f;--muted:#6e6e73;--line:#d2d2d7;--code:#f5f5f7;--accent:#0a5fd0}',
'@media (prefers-color-scheme:dark){:root{--bg:#1c1c1e;--fg:#f2f2f7;--muted:#a1a1a6;--line:#3a3a3c;--code:#2c2c2e;--accent:#6cb0ff}}',
'html{background:var(--bg)}',
'body{margin:0 auto;max-width:46rem;padding:2rem 1.25rem 4rem;background:var(--bg);color:var(--fg);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Helvetica,Arial,sans-serif}',
'h1.title{font-size:1.7rem;margin:0 0 .4rem}',
'.meta{color:var(--muted);font-size:.9rem;margin:0 0 2rem}',
'.turn{border-top:1px solid var(--line);padding:1rem 0}',
'.turn>h2{font-size:.8rem;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 .6rem}',
'.turn.user{background:transparent}',
'.user-text{white-space:pre-wrap}',
'a{color:var(--accent)}',
'pre{background:var(--code);border:1px solid var(--line);border-radius:6px;padding:.8rem 1rem;overflow:auto}',
'code{font:.88em/1.45 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}',
':not(pre)>code{background:var(--code);padding:.1em .3em;border-radius:4px}',
'table{border-collapse:collapse;margin:1rem 0;display:block;overflow:auto}',
'th,td{border:1px solid var(--line);padding:.35rem .6rem;text-align:left;vertical-align:top}',
'th{background:var(--code)}',
'blockquote{margin:1rem 0;padding:.1rem 1rem;border-left:3px solid var(--line);color:var(--muted)}',
'.math{font-family:ui-monospace,Menlo,monospace;white-space:pre-wrap}',
'div.math{background:var(--code);padding:.5rem .8rem;border-radius:6px;margin:1rem 0}',
'img.pic{display:block;max-width:100%;height:auto;margin:.8rem 0;border-radius:6px}',
'figure.chart{margin:1rem 0}',
'.widget{width:100%;box-sizing:border-box;overflow-x:auto;margin:1rem 0;border-radius:16px}',
'.widget svg{display:inline-block}',
'.widget :is(h1,h2,h3,h4,h5,h6,p,ul,ol,li,figure,blockquote,strong,b,em,i,small,a,code){margin:0;padding:0;font:inherit;color:inherit;background:none;border:0}',
'.widget table{display:table;margin:0}',
'.widget :is(th,td){border:0;padding:0;background:none}',
'.doc{background:var(--code);border:1px solid var(--line);border-radius:16px;padding:.2rem 1.2rem 1rem;margin:1rem 0}',
'.doc-h{display:flex;justify-content:space-between;gap:1rem;color:var(--muted);font-size:.82rem;padding:.6rem 0 .2rem}',
'.doc-b{-webkit-user-select:all;user-select:all}',
'.doc-b>:first-child{margin-top:.4rem}',
'figure.chart img{max-width:100%;height:auto;background:#fff;border:1px solid var(--line);border-radius:6px}',
'progress.bar{display:block;width:100%;height:.8rem;margin:.3rem 0 1rem;accent-color:var(--accent)}',
'.noprint{margin:0 0 1.5rem}',
'@media print{html,body{background:#fff;color:#000}.noprint{display:none}.turn{break-inside:auto}pre,table,figure{break-inside:avoid}pre{white-space:pre-wrap;word-break:break-word}a{color:#000}}'
].join('\n');
/* ------------------------------------------------------------------ */
/* Whole documents                                                     */
/* ------------------------------------------------------------------ */
/*
* Options (all optional; the defaults give the same output as with none):
*   sourceUrl    true   add the chat's address to the heading
*   exportDate   true   add the day of the export
*   messageCount false  add the number of messages
*   times        true   show message times where the site gives them
*   yourName     ''     label for your own messages (default "You")
*   fileName     'site-date-title' | 'title-date' | 'date-title'
*   fontSize     'small' | 'medium' | 'large'      (HTML and PDF)
*   theme        'auto' | 'light' | 'dark'         (HTML; print is always light)
*   contents     false  list of your prompts with links, at the top (HTML and PDF)
*   pageBreaks   false  start each of your prompts on a new page (PDF)
*   pictures     true   put pictures the page had already loaded into the HTML and PDF
*/
var DEFAULTS = {
sourceUrl: true, exportDate: true, messageCount: false, times: true, yourName: '',
fileName: 'site-date-title', fontSize: 'medium', theme: 'auto', contents: false, pageBreaks: false, pictures: true
};
function options(o) {
var out = {}, k;
for (k in DEFAULTS) out[k] = DEFAULTS[k];
if (o) for (k in DEFAULTS) {
if (typeof o[k] === typeof DEFAULTS[k]) out[k] = o[k];
}
out.yourName = String(out.yourName).replace(/\s+/g, ' ').trim().slice(0, 40);
return out;
}
function roleName(model, role, o) {
return role === 'user' ? (o.yourName || 'You') : model.partyName || model.siteName || 'Assistant';
}
function speaker(model, t, o) {
return roleName(model, t.role, o) + (o.times && t.time ? ' (' + t.time + ')' : '');
}
function day(model) {
return String(model.exportedAt || '').slice(0, 10);
}
function cleanUrl(u) {
try {
var x = new URL(u);
return x.origin + x.pathname;
} catch (e) {
return '';
}
}
function exportedLine(model, o) {
var n = model.turns.length;
var readHistory = ['stopped', 'interrupted', 'limited', 'uncertain'].includes(model.coverage);
return 'Exported from ' + (model.siteName || 'a chat site') + (o.exportDate ? ' on ' + day(model) : '') +
(o.messageCount || readHistory ? ', ' + n + ' message' + (n === 1 ? '' : 's') : '');
}
function coverage(model) {
var labels = {
visible: 'Page messages only, history may be incomplete',
uncertain: 'History checked, completeness is uncertain',
stopped: 'Reading stopped, history may be incomplete',
interrupted: 'Reading was interrupted, history may be incomplete',
limited: 'Local size or time limit reached, export is incomplete',
complete: 'Complete conversation'
};
var label = labels[model.coverage] || (model.partial ? 'Partial conversation' : 'Coverage is uncertain');
return model.selected ? 'Selected messages only. ' + label : label;
}
function toMarkdown(model, opts) {
var o = options(opts);
var head = '# ' + mdEscape(String(model.title || 'Chat').replace(/\s+/g, ' ')) + '\n\n' +
'*' + exportedLine(model, o) + (o.sourceUrl && model.url ? '. Source: ' + cleanUrl(model.url) : '') + '*';
var parts = [head];
if (model.coverage || model.partial) parts.push('Coverage: ' + coverage(model) + '.');
model.turns.forEach(function (t) {
parts.push('---');
parts.push('## ' + mdEscape(speaker(model, t, o).replace(/\s+/g, ' ')) + '\n\n' + mdBlocks(t.blocks, { headingOffset: 2 }));
});
return parts.join('\n\n') + '\n';
}
var LLM_SITES = { chatgpt: 1, claude: 1, gemini: 1, grok: 1, 'google-ai': 1 };
function yamlText(s) {
return JSON.stringify(String(s == null ? '' : s).replace(/\s+/g, ' ').trim());
}
function obsidianName(model, opts) {
var o = options(opts);
var title = String(model.title || 'Chat').replace(/[\\\/:*?"<>|#^\[\]]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Chat';
return (model.siteName || 'Chat') + ' - ' + title + (day(model) ? ' (' + day(model) + ')' : '');
}
function toObsidian(model, opts) {
var o = options(opts);
var n = model.turns.length;
var lines = ['---', 'type: chat-export'];
if (LLM_SITES[model.siteId]) lines.push('llm: ' + yamlText(model.siteName));
lines.push('source: ' + yamlText(model.siteName));
if (o.sourceUrl && model.url) lines.push('source-url: ' + yamlText(cleanUrl(model.url)));
lines.push('chat-title: ' + yamlText(model.title || 'Chat'));
if (o.messageCount) lines.push('messages: ' + n);
if (model.partial) lines.push('partial: true');
if (model.coverage) lines.push('coverage: ' + yamlText(model.coverage));
if (model.selected) lines.push('selection: selected');
var d = new Date(model.exportedAt), p2 = function (x) { return (x < 10 ? '0' : '') + x; };
if (o.exportDate && !isNaN(d)) {
var when = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()) + ' ' + p2(d.getHours()) + ':' + p2(d.getMinutes());
lines.push('created: ' + when, 'modified: ' + when);
}
lines.push('status: inbox');
if (o.yourName) lines.push('created-by: ' + yamlText(o.yourName.toLowerCase()));
lines.push('created-tool: chatmule', '---', '');
return lines.join('\n') + '\n' + toMarkdown(model, opts);
}
function toText(model, opts) {
var o = options(opts);
var parts = [String(model.title || 'Chat'), exportedLine(model, o)];
if (model.coverage || model.partial) parts.push('Coverage: ' + coverage(model) + '.');
model.turns.forEach(function (t) {
parts.push('==== ' + speaker(model, t, o) + ' ====\n\n' + txtBlocks(t.blocks));
});
return parts.join('\n\n') + '\n';
}
function toJson(model, opts) {
var o = options(opts);
return JSON.stringify({
schema: 'chatmule/1',
site: model.siteId,
siteName: model.siteName,
title: model.title,
url: o.sourceUrl ? cleanUrl(model.url) : undefined,
exportedAt: o.exportDate ? model.exportedAt : undefined,
partial: model.partial ? true : undefined,
coverage: model.coverage,
selection: model.selected ? 'selected' : undefined,
turns: model.turns.map(function (t) {
return {
role: t.role,
time: (o.times && t.time) || undefined,
markdown: mdBlocks(t.blocks, {}),
text: txtBlocks(t.blocks)
};
})
}, null, 2) + '\n';
}
function preview(t) {
var s = txtBlocks(t.blocks).replace(/\s+/g, ' ').trim();
return s.length > 90 ? s.slice(0, 87).trim() + '...' : s;
}
function htmlBody(model, opts) {
var o = options(opts);
PIC_OK = o.pictures;
var out = '<h1 class="title">' + esc(model.title || 'Chat') + '</h1>\n' +
'<p class="meta">' + esc(exportedLine(model, o)) +
(o.sourceUrl && model.url ? '. Source: ' + esc(cleanUrl(model.url)) : '') + '</p>\n';
if (model.coverage || model.partial) out += '<p class="meta">Coverage: ' + esc(coverage(model)) + '.</p>\n';
if (o.contents) {
var items = '';
model.turns.forEach(function (t, i) {
if (t.role === 'user') items += '<li><a href="#turn-' + (i + 1) + '">' + esc(preview(t)) + '</a></li>';
});
if (items) out += '<nav class="contents"><h2>Contents</h2><ol>' + items + '</ol></nav>\n';
}
model.turns.forEach(function (t, i) {
out += '<section class="turn ' + (t.role === 'user' ? 'user' : 'assistant') + '"' +
(o.contents ? ' id="turn-' + (i + 1) + '"' : '') + '><h2>' +
esc(speaker(model, t, o)) + '</h2>\n' + htmlBlocks(t.blocks, { headingOffset: 2 }) + '\n</section>\n';
});
return out;
}
var LIGHT = '--bg:#fff;--fg:#1d1d1f;--muted:#6e6e73;--line:#d2d2d7;--code:#f5f5f7;--accent:#0a5fd0';
var DARK = '--bg:#1c1c1e;--fg:#f2f2f7;--muted:#a1a1a6;--line:#3a3a3c;--code:#2c2c2e;--accent:#6cb0ff';
function cssFor(opts) {
var o = options(opts), extra = [];
if (o.theme === 'light') extra.push(':root{color-scheme:light;' + LIGHT + '}', '@media (prefers-color-scheme:dark){:root{' + LIGHT + '}}');
if (o.theme === 'dark') extra.push(':root{color-scheme:dark;' + DARK + '}');
if (o.fontSize === 'small') extra.push('body{font-size:14px}');
if (o.fontSize === 'large') extra.push('body{font-size:18px}');
if (o.contents) extra.push('.contents{margin:0 0 2rem}', '.contents h2{font-size:1rem;margin:0 0 .4rem}',
'.contents ol{margin:0;padding-left:1.4rem}', '.contents li{margin:.15rem 0}', '@media print{.contents{break-after:page}}');
if (o.pageBreaks) extra.push('@media print{.turn.user{break-before:page}.turn.user:first-of-type{break-before:auto}}');
return extra.length ? CSS + '\n' + extra.join('\n') : CSS;
}
function toHtml(model, opts) {
return '<!doctype html>\n<html lang="en"><head><meta charset="utf-8">\n' +
'<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
'<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:">\n' +
'<title>' + esc(model.title || 'Chat') + '</title>\n<style>\n' + cssFor(opts) + '\n</style></head>\n<body>\n' +
htmlBody(model, opts) + '</body></html>\n';
}
function filename(model, ext, opts) {
var o = options(opts);
var slug = String(model.title || '').normalize('NFKD').replace(/[̀-ͯ]/g, '')
.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'chat';
var site = model.siteId || 'chat';
var name = o.fileName === 'title-date' ? slug + '-' + day(model)
: o.fileName === 'date-title' ? day(model) + '-' + slug
: site + '-' + day(model) + '-' + slug;
return name + '.' + ext;
}
function pick(model, indexes) {
var out = {}, k;
for (k in model) out[k] = model[k];
out.turns = model.turns.filter(function (t, i) { return indexes.indexOf(i) !== -1; });
if (out.turns.length !== model.turns.length) { out.partial = true; out.selected = true; }
return out;
}
CE.turnIdentity = function (turn) {
if (!turn.keys || !turn.keys.length) return null;
var content = JSON.stringify(turn.blocks, function (key, value) {
return key === 'data' || key === 'html' || (key === 'src' && typeof value === 'string' && value.startsWith('data:'))
? undefined : value;
});
return JSON.stringify([turn.keys, turn.role, content]);
};
CE.render = {
mdBlocks: mdBlocks, txtBlocks: txtBlocks, htmlBlocks: htmlBlocks, mdInline: mdInline,
mdEscape: mdEscape, codeSpan: codeSpan
};
CE.format = { coverage: coverage,
markdown: toMarkdown, obsidian: toObsidian, obsidianName: obsidianName, text: toText, json: toJson, html: toHtml,
htmlBody: htmlBody, css: CSS, cssFor: cssFor, filename: filename,
defaults: DEFAULTS, options: options, pick: pick, preview: preview
};
})(globalThis);
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
var BLOCK_TAGS = {};
('p div section article main header footer aside nav figure figcaption h1 h2 h3 h4 h5 h6 ul ol li pre ' +
'blockquote table thead tbody tfoot tr hr details summary dl dt dd form fieldset address').split(' ')
.forEach(function (t) { BLOCK_TAGS[t] = true; });
var DROP = 'script,style,noscript,button,svg,select,textarea,input,template,[hidden],.sr-only';
function isBlockTag(tag) {
return BLOCK_TAGS[tag] === true || tag.indexOf('-') !== -1; // custom elements act as containers
}
function collapse(s) {
return s.replace(/[ \t\r\n\f]+/g, ' ');
}
/* ------------------------ pictures already on the page ---------------- */
var PIC_MIN = 64, PIC_SIDE = 1600, PIC_BUDGET = 3000000;
var pics = Object.create(null), picBytes = 0, copyPictures = true;
var widgets = [];
function resetPictures(copy) { pics = Object.create(null); picBytes = 0; widgets = []; copyPictures = copy !== false; }
function withFreshPictures(copy, read) {
var saved = { pics: pics, bytes: picBytes, widgets: widgets, copy: copyPictures };
resetPictures(copy);
try { return read(); }
finally {
pics = saved.pics;
picBytes = saved.bytes;
widgets = saved.widgets;
copyPictures = saved.copy;
}
}
function grabPicture(img) {
try {
var w = img.naturalWidth, h = img.naturalHeight;
if (w < PIC_MIN || h < PIC_MIN || picBytes >= PIC_BUDGET) return null;
var k = Math.min(1, PIC_SIDE / Math.max(w, h));
var c = img.ownerDocument.createElement('canvas');
c.width = Math.max(1, Math.round(w * k));
c.height = Math.max(1, Math.round(h * k));
var g = c.getContext('2d');
g.fillStyle = '#fff';
g.fillRect(0, 0, c.width, c.height);
g.drawImage(img, 0, 0, c.width, c.height);
var url = c.toDataURL('image/jpeg', 0.88);
if (!/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(url)) return null;
if (url.length > PIC_BUDGET - picBytes) return null;
picBytes += url.length;
return url;
} catch (e) {
return null;
}
}
var PIC_SCHEMES = ['http:', 'https:', 'blob:', 'data:'];
function collectPictures(el, base) {
if (!copyPictures) return;
Array.prototype.forEach.call(el.querySelectorAll('img'), function (img) {
var src = safeUrl(img.getAttribute('src'), base, PIC_SCHEMES);
if (src && /^data:(?!image\/(png|jpeg|webp|gif))/i.test(src)) return;
if (!src || src in pics || !img.complete) return; // not loaded yet: try again next time
pics[src] = grabPicture(img);
});
}
function pictureNode(raw, base, alt) {
var web = safeUrl(raw, base, ['http:', 'https:']);
var any = web || safeUrl(raw, base, PIC_SCHEMES);
var data = any && pics[any];
if (web) { var n = { t: 'img', src: web, alt: alt }; if (data) n.data = data; return n; }
if (data) return { t: 'img', src: '', alt: alt, data: data };
return { t: 'text', s: '[image' + (alt ? ': ' + alt : '') + ']' };
}
function safeUrl(href, base, schemes) {
if (!href) return null;
try {
var u = new URL(href, base || undefined);
return schemes.indexOf(u.protocol) !== -1 ? u.href : null;
} catch (e) {
return null;
}
}
/* --------------------------- maths ---------------------------------- */
function texOf(node) {
var a = node.querySelector('annotation[encoding="application/x-tex"]');
if (a) return a.textContent.trim();
var m = node.querySelector('.katex-mathml');
return (m || node).textContent.trim();
}
function replaceMath(rootEl, doc) {
function mk(tex, display) {
var s = doc.createElement('span');
s.setAttribute('data-tex', tex);
if (display) s.setAttribute('data-display', '1');
return s;
}
Array.prototype.forEach.call(rootEl.querySelectorAll('.katex-display'), function (n) {
n.replaceWith(mk(texOf(n), true));
});
Array.prototype.forEach.call(rootEl.querySelectorAll('.katex'), function (n) {
n.replaceWith(mk(texOf(n), false));
});
Array.prototype.forEach.call(rootEl.querySelectorAll('[data-math]'), function (n) {
var display = n.classList.contains('math-block') || n.tagName === 'DIV';
n.replaceWith(mk(n.getAttribute('data-math'), display));
});
}
/* --------------------------- components ----------------------------- */
var MAX_SVG = 400000;
function utf8ToBase64(text) {
var bytes = new TextEncoder().encode(text), bin = '';
for (var i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
return btoa(bin);
}
function base64ToUtf8(b64) {
var bin = atob(b64), bytes = new Uint8Array(bin.length);
for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
return new TextDecoder().decode(bytes);
}
function chartOf(src, doc, bg) {
var m = /^data:image\/svg\+xml((?:;[^,]*)?),([\s\S]*)$/i.exec(src || '');
if (!m || m[2].length > MAX_SVG * 2) return null;
var text;
try { text = /;base64/i.test(m[1]) ? base64ToUtf8(m[2]) : decodeURIComponent(m[2]); } catch (e) { return null; }
if (text.length > MAX_SVG) return null;
var Parser = (doc.defaultView && doc.defaultView.DOMParser) || DOMParser;
var svgDoc;
try { svgDoc = new Parser().parseFromString(text, 'image/svg+xml'); } catch (e) { return null; }
var svg = svgDoc && svgDoc.documentElement;
if (!svg || svg.nodeName.toLowerCase() !== 'svg' || svgDoc.getElementsByTagName('parsererror').length) return null;
Array.prototype.forEach.call(svgDoc.querySelectorAll('script,style,foreignObject,iframe,image,animate,animateMotion,animateTransform,set,use'), function (n) { n.remove(); });
Array.prototype.forEach.call(svgDoc.querySelectorAll('a'), function (el) { el.replaceWith.apply(el, Array.from(el.childNodes)); });
Array.prototype.forEach.call(svgDoc.querySelectorAll('*'), function (el) {
Array.prototype.slice.call(el.attributes).forEach(function (at) {
var name = at.name.toLowerCase();
var link = name === 'href' || name === 'xlink:href';
if (name.indexOf('on') === 0 || (link && at.value.trim().charAt(0) !== '#') ||
/url\s*\(\s*['"]?\s*(?!#)/i.test(at.value)) el.removeAttribute(at.name);
});
});
var labels = [], seen = {};
Array.prototype.forEach.call(svgDoc.querySelectorAll('title,desc,text'), function (t) {
var w = collapse(t.textContent || '').trim().slice(0, 80);
if (w && !seen[w] && labels.length < 60) { seen[w] = true; labels.push(w); }
});
if (!copyPictures) return { src: '', labels: labels };
if (bg && cssOk(bg)) {
var vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
var ground = svgDoc.createElementNS(svg.namespaceURI, 'rect');
if (vb.length === 4 && vb.every(isFinite)) {
ground.setAttribute('x', vb[0]); ground.setAttribute('y', vb[1]);
ground.setAttribute('width', vb[2]); ground.setAttribute('height', vb[3]);
} else { ground.setAttribute('width', '100%'); ground.setAttribute('height', '100%'); }
ground.setAttribute('fill', bg);
svg.insertBefore(ground, svg.firstChild);
}
var Serializer = (doc.defaultView && doc.defaultView.XMLSerializer) || XMLSerializer;
var out = new Serializer().serializeToString(svg);
return { src: 'data:image/svg+xml;base64,' + utf8ToBase64(out), labels: labels };
}
/* ------------------ cards kept with their real look ------------------- */
var MAX_WIDGET = 200000, MAX_NODES = 900;
var SIDES = ['top', 'right', 'bottom', 'left'];
var CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
var OWN = ['display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'align-self',
'flex-grow', 'flex-shrink', 'flex-basis', 'row-gap', 'column-gap', 'grid-template-columns', 'grid-template-rows',
'grid-column-start', 'grid-column-end', 'grid-row-start', 'grid-row-end', 'grid-auto-flow', 'justify-items',
'justify-self', 'box-sizing', 'background-color', 'background-clip', 'opacity', 'vertical-align', 'min-width', 'max-width',
'overflow-x', 'overflow-y', 'text-overflow', 'overflow-wrap', 'word-break'];
var UNSET = { 'flex-direction': 'row', 'flex-wrap': 'nowrap', 'justify-content': 'normal', 'align-items': 'normal',
'align-content': 'normal', 'align-self': 'auto', 'flex-grow': '0', 'flex-shrink': '1', 'flex-basis': 'auto',
'row-gap': 'normal', 'column-gap': 'normal', 'grid-template-columns': 'none', 'grid-template-rows': 'none',
'grid-column-start': 'auto', 'grid-column-end': 'auto', 'grid-row-start': 'auto', 'grid-row-end': 'auto',
'grid-auto-flow': 'row', 'justify-items': 'normal', 'justify-self': 'auto', 'background-color': 'rgba(0, 0, 0, 0)',
'background-clip': 'border-box', 'opacity': '1', 'vertical-align': 'baseline', 'min-width': 'auto', 'max-width': 'none', 'overflow-x': 'visible',
'overflow-y': 'visible', 'text-overflow': 'clip', 'overflow-wrap': 'normal', 'word-break': 'normal' };
var INHERITED = ['color', 'font-size', 'font-weight', 'font-style', 'line-height', 'letter-spacing', 'text-align',
'text-decoration-line', 'text-transform', 'white-space', 'list-style-type'];
var SNAP_TAGS = { div: 1, span: 1, p: 1, h1: 1, h2: 1, h3: 1, h4: 1, h5: 1, h6: 1, ul: 1, ol: 1, li: 1, strong: 1, b: 1, em: 1, i: 1,
del: 1, s: 1, sub: 1, sup: 1, table: 1, thead: 1, tbody: 1, tr: 1, td: 1, th: 1, a: 1, section: 1, article: 1, header: 1,
footer: 1, figure: 1, figcaption: 1, blockquote: 1, small: 1, label: 1, code: 1 };
var SNAP_SKIP = 'script,style,noscript,template,svg,canvas,video,audio,iframe,[hidden],.sr-only';
function opaque(c) { return !!c && c !== 'transparent' && !/^rgba\([^)]*,\s*0\)$/.test(c); }
function cssOk(v) { return typeof v === 'string' && v.length < 200 && !/[;{}<>"\\]|url\s*\(|expression/i.test(v); }
function escAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function escText(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function fluidTracks(v) {
if (!/^(?:[\d.]+px\s*)+$/.test(v)) return v;
return v.trim().split(/\s+/).map(function (px) { return 'minmax(0,' + (Math.round(parseFloat(px) * 100) / 100) + 'fr)'; }).join(' ');
}
function styleOf(cs, parentCs, leaf, noBorder, el, isRoot) {
var parts = [];
function add(name, value) { if (cssOk(value)) parts.push(name + ':' + value); }
OWN.forEach(function (p) {
var v = cs.getPropertyValue(p);
if (!v || v === UNSET[p]) return;
if (p === 'grid-template-rows') return; // row heights follow the content
if (p === 'grid-template-columns') v = fluidTracks(v);
if ((p === 'row-gap' || p === 'column-gap') && v === '0px') return;
add(p, v);
});
var bgi = cs.getPropertyValue('background-image');
if (/^(linear|radial)-gradient\(/.test(bgi)) add('background-image', bgi);
INHERITED.forEach(function (p) {
var v = cs.getPropertyValue(p);
if (v && (!parentCs || v !== parentCs.getPropertyValue(p))) add(p, v);
});
SIDES.forEach(function (s) {
var m = cs.getPropertyValue('margin-' + s), pd = cs.getPropertyValue('padding-' + s);
if (m && !isRoot && (m !== '0px' || el.tagName.toLowerCase() === 'p')) add('margin-' + s, m);
if (pd && pd !== '0px') add('padding-' + s, pd);
var w = cs.getPropertyValue('border-' + s + '-width'), st = cs.getPropertyValue('border-' + s + '-style');
if (!noBorder && st && st !== 'none' && w && w !== '0px') add('border-' + s, w + ' ' + st + ' ' + cs.getPropertyValue('border-' + s + '-color'));
});
CORNERS.forEach(function (c) {
var r = cs.getPropertyValue('border-' + c + '-radius');
if (r && r !== '0px') add('border-' + c + '-radius', r);
});
var width = parseFloat(cs.getPropertyValue('width')), height = parseFloat(cs.getPropertyValue('height'));
var fixedSize = el.hasAttribute('data-d-has-width') && el.hasAttribute('data-d-has-height');
var roundBadge = !isRoot && height >= 12 && height <= 40 && width >= 12 &&
(Math.abs(width - height) <= 2 || (fixedSize && width <= 72)) &&
parseFloat(cs.getPropertyValue('border-top-left-radius')) >= height / 2;
if (roundBadge) {
add('width', width + 'px');
add('height', height + 'px');
} else if (leaf) {
var w2 = cs.getPropertyValue('width'), h2 = cs.getPropertyValue('height');
if (/^[\d.]+px$/.test(w2)) {
var room = 0, pe = el && el.parentElement;
if (pe && parentCs) room = pe.clientWidth - (parseFloat(parentCs.getPropertyValue('padding-left')) || 0) - (parseFloat(parentCs.getPropertyValue('padding-right')) || 0);
var px = parseFloat(w2);
if (room > 0 && px > 24) add('width', Math.min(100, Math.round(10000 * px / room) / 100) + '%');
else add('width', w2);
}
if (/^[\d.]+px$/.test(h2)) add('height', h2);
}
return parts.join(';');
}
var SVG_SHAPES = { path: 1, circle: 1, rect: 1, line: 1, polyline: 1, polygon: 1, ellipse: 1, g: 1 };
var SVG_ATTRS = ['d', 'points', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'fill', 'stroke',
'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'fill-rule', 'clip-rule', 'transform', 'opacity'];
function svgValue(v) { return typeof v === 'string' && v.length < 6000 && /^[\w\s.,#%()+\-]*$/.test(v) && !/url|expression/i.test(v); }
function svgAttrs(el, names) {
var out = '';
names.forEach(function (a) {
var v = el.getAttribute(a);
if (v !== null && svgValue(v)) out += ' ' + a + '="' + escAttr(v) + '"';
});
return out;
}
function svgInner(el, ctx) {
var out = '';
for (var i = 0; i < el.children.length; i++) {
var c = el.children[i], name = c.tagName.toLowerCase();
if (++ctx.count > MAX_NODES) throw new Error('too big');
if (!SVG_SHAPES[name]) return null;
var inner = name === 'g' ? svgInner(c, ctx) : '';
if (inner === null) return null;
out += '<' + name + svgAttrs(c, SVG_ATTRS) + '>' + inner + '</' + name + '>';
}
return out;
}
function snapshotSvg(el, cs, parentCs, ctx) {
var inner = svgInner(el, ctx);
if (!inner) return '';
var box = el.getAttribute('viewBox'), r = el.getBoundingClientRect();
if (!box || !/^[\d\s.\-]+$/.test(box) || !r.width || !r.height) return '';
var style = 'width:' + (Math.round(r.width * 100) / 100) + 'px;height:' + (Math.round(r.height * 100) / 100) + 'px;flex-shrink:0';
if (cssOk(cs.color)) style += ';color:' + cs.color;
var va = cs.getPropertyValue('vertical-align');
if (va && va !== 'baseline' && cssOk(va)) style += ';vertical-align:' + va;
SIDES.forEach(function (s) {
var m = cs.getPropertyValue('margin-' + s);
if (m && m !== '0px' && cssOk(m)) style += ';margin-' + s + ':' + m;
});
return '<svg viewBox="' + escAttr(box) + '"' + svgAttrs(el, ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin']) +
' aria-hidden="true" style="' + escAttr(style) + '">' + inner + '</svg>';
}
function snapshotNode(el, parentCs, doc, ctx) {
if (++ctx.count > MAX_NODES) throw new Error('too big');
var win = doc.defaultView;
if (el.nodeType === 3) return escText(collapse(el.data));
if (el.nodeType !== 1) return '';
if (el.tagName.toLowerCase() === 'svg') {
var scs = win.getComputedStyle(el);
return scs.display === 'none' ? '' : snapshotSvg(el, scs, parentCs, ctx);
}
if (el.matches && el.matches(SNAP_SKIP)) return '';
var cs = win.getComputedStyle(el);
if (cs.display === 'none') return '';
var tag = el.tagName.toLowerCase();
var kids = el.children.length;
var leaf = kids === 0 && !(el.textContent || '').trim();
var style = styleOf(cs, parentCs, leaf || tag === 'img', tag === 'input' || tag === 'textarea' || tag === 'select', el, !parentCs);
function open(name, extra) { return '<' + name + (extra || '') + (style ? ' style="' + escAttr(style) + '"' : '') + '>'; }
if (tag === 'img') {
var raw = el.getAttribute('src') || '', alt = (el.getAttribute('alt') || '').trim();
var src = null;
if (/^data:image\/svg\+xml/i.test(raw)) { var chart = chartOf(raw, doc); src = chart && chart.src; }
else {
var web = safeUrl(raw, ctx.base, ['http:', 'https:']);
var any = web || safeUrl(raw, ctx.base, PIC_SCHEMES);
src = any && pics[any];
if (!src) {
var shown = '[Image' + (alt ? ': ' + alt : '') + ']';
var box = style ? ' style="' + escAttr(style) + ';display:flex;align-items:center;justify-content:center;background:#8883;font-size:12px"' : '';
return web ? '<a href="' + escAttr(web) + '" rel="noreferrer noopener"' + box + '>' + escText(shown) + '</a>' : '<span' + box + '>' + escText(shown) + '</span>';
}
}
return src ? '<img alt="' + escAttr(alt) + '" src="' + src + '"' + (style ? ' style="' + escAttr(style) + '"' : '') + '>' : '';
}
if (tag === 'input' || tag === 'textarea' || tag === 'select') {
var type = (el.getAttribute('type') || '').toLowerCase();
if (type === 'hidden' || type === 'password') return '';
var shownText = el.value || el.getAttribute('placeholder') || '';
return open('span') + escText(shownText) + '</span>';
}
var inner = '';
Array.prototype.forEach.call(el.childNodes, function (c) { inner += snapshotNode(c, cs, doc, ctx); });
if (tag === 'button') return open('span') + inner + '</span>';
if (tag === 'a') {
var href = safeUrl(el.getAttribute('href'), ctx.base, ['http:', 'https:', 'mailto:']);
return href ? open('a', ' href="' + escAttr(href) + '" rel="noreferrer noopener"') + inner + '</a>' : open('span') + inner + '</span>';
}
var out = SNAP_TAGS[tag] ? tag : (/^(inline)/.test(cs.display) ? 'span' : 'div');
if (out === 'li' && !/^(ul|ol)$/i.test(el.parentElement ? el.parentElement.tagName : '')) out = 'div';
return open(out) + inner + '</' + out + '>';
}
function snapshotWidget(el, doc) {
var win = doc.defaultView, ctx = { count: 0, base: doc.baseURI };
try {
var cs = win.getComputedStyle(el);
var html = snapshotNode(el, null, doc, ctx);
if (!html || html.length > MAX_WIDGET) return null;
var bg = '', node = el;
while (node && node.nodeType === 1 && !bg) {
var c = win.getComputedStyle(node).backgroundColor;
if (opaque(c) && node !== el) bg = c;
node = node.parentElement;
}
if (!bg) {
var bodyBg = win.getComputedStyle(doc.body).backgroundColor;
bg = opaque(bodyBg) ? bodyBg : '#ffffff';
}
var r = el.getBoundingClientRect();
var font = cs.getPropertyValue('font-family').replace(/"/g, "'");
return { html: html, bg: cssOk(bg) ? bg : '#ffffff', fg: cssOk(cs.color) ? cs.color : '#000000',
font: cssOk(font) ? font : '', w: Math.round(r.width) || 0 };
} catch (e) {
return null;
}
}
var CARD = '[data-d-component="card"],[data-d-component="box"]';
function isWidgetRoot(el, win) {
return el.getAttribute('data-d-component') === 'card' || el.hasAttribute('data-d-has-border') ||
opaque(win.getComputedStyle(el).backgroundColor);
}
function groundOf(el, doc) {
var win = doc.defaultView;
try {
for (var node = el.parentElement; node && node.nodeType === 1; node = node.parentElement) {
var c = win.getComputedStyle(node).backgroundColor;
if (opaque(c)) return c;
}
} catch (e) { return ''; }
return '';
}
function markComponents(live, clone, doc) {
function pairs(sel) {
var a = live.querySelectorAll(sel), b = clone.querySelectorAll(sel), out = [];
if (a.length !== b.length) return out;
for (var i = 0; i < a.length; i++) out.push([a[i], b[i]]);
return out;
}
var charts = pairs('img[src^="data:image/svg+xml"]');
var sliders = pairs('[data-d-component="slider"]');
var bars = pairs('[data-d-component="box"][data-d-has-width]');
var cards = pairs(CARD);
charts.forEach(function (p) {
var c = chartOf(p[0].getAttribute('src'), doc, groundOf(p[0], doc));
if (!c) return;
var d = doc.createElement('div');
d.setAttribute('data-lce-figure', c.src);
d.setAttribute('data-lce-labels', c.labels.join('\u001f'));
var alt = (p[0].getAttribute('alt') || '').trim();
if (alt) d.setAttribute('data-lce-alt', alt);
p[1].replaceWith(d);
});
sliders.forEach(function (p) {
var thumb = p[0].querySelector('[role="slider"][aria-valuenow]');
if (!thumb) return;
var now = thumb.getAttribute('aria-valuenow'), min = thumb.getAttribute('aria-valuemin'), max = thumb.getAttribute('aria-valuemax');
var para = doc.createElement('p'), em = doc.createElement('em');
em.textContent = 'Slider set to ' + now + (min !== null && max !== null ? ' (range ' + min + ' to ' + max + ')' : '');
para.appendChild(em);
p[1].replaceWith(para);
});
var win = doc.defaultView;
var taken = [];
function inside(el) { return taken.some(function (r) { return r !== el && r.contains(el); }); }
function take(p) {
if (!copyPictures) return;
var w = snapshotWidget(p[0], doc);
if (!w) return;
taken.push(p[0]);
widgets.push(w);
p[1].setAttribute('data-lce-widget', String(widgets.length - 1));
}
function isRootCard(el) {
if (!el.matches(CARD) || !isWidgetRoot(el, win)) return false;
for (var up = el.parentElement; up && up !== live; up = up.parentElement) {
if (up.matches(CARD) && isWidgetRoot(up, win)) return false;
}
return true;
}
pairs('[data-d-component="grid"],[data-d-component="row"]').forEach(function (p) {
if (inside(p[0])) return;
for (var up = p[0].parentElement; up && up !== live; up = up.parentElement) {
if (up.matches(CARD) && isWidgetRoot(up, win)) return;
}
var n = 0;
Array.prototype.forEach.call(p[0].querySelectorAll(CARD), function (c) { if (isRootCard(c)) n++; });
if (n >= 2) take(p);
});
cards.forEach(function (p) {
if (!isRootCard(p[0]) || inside(p[0])) return;
take(p);
});
bars.forEach(function (p) {
var el = p[0], track = el.parentElement;
if (!track || el.childElementCount || (el.textContent || '').trim() || !el.clientHeight) return;
var whole = track.clientWidth;
if (!whole || whole < 2 * track.clientHeight || Math.abs(track.clientHeight - el.clientHeight) > 1 ||
!track.matches('[data-d-clip],[role="progressbar"]')) return;
var radius = parseFloat(win.getComputedStyle(el).borderTopLeftRadius);
if (!track.matches('[role="progressbar"]') && Math.abs(el.clientWidth - el.clientHeight) <= 2 &&
radius >= el.clientHeight / 2) return;
var pct = Math.max(0, Math.min(100, Math.round(100 * el.clientWidth / whole)));
var d = doc.createElement('div');
d.setAttribute('data-lce-bar', String(pct));
p[1].replaceWith(d);
});
}
function joinBold(list) {
var out = [];
list.forEach(function (n) {
var last = out[out.length - 1];
if (n.t === 'b' && last && last.t === 'b') last.c = last.c.concat([{ t: 'text', s: ' ' }], n.c);
else out.push(n.t === 'b' ? { t: 'b', c: n.c.slice() } : n);
});
return out;
}
var ROW_SKIP = { spacer: true, icon: true, divider: true, button: true };
function rowLine(n, ctx) {
if (n.querySelector('[data-d-component="row"],[data-d-component="grid"],[data-d-component="card"],table,pre,ul,ol,[data-lce-figure],[data-lce-bar]')) return null;
var parts = [];
Array.prototype.forEach.call(n.children, function (c) {
if (ROW_SKIP[c.getAttribute('data-d-component')]) return;
var inl = inlineOf(c, ctx);
if (inl.length) parts.push(inl);
});
if (parts.length < 2) return null;
var line = parts[0].slice();
var first = line[line.length - 1];
var colon = first && first.t === 'text' && /[:?]$/.test(first.s);
parts.slice(1).forEach(function (p, i) {
line.push({ t: 'text', s: i === 0 ? (colon ? ' ' : ': ') : ', ' });
Array.prototype.push.apply(line, p);
});
return tidy(line);
}
function componentBlock(n, comp, out, ctx) {
if (comp === 'divider' || comp === 'spacer') return true;
if (comp === 'caption') {
var c = inlineOf(n, ctx);
if (c.length) out.push({ t: 'p', c: [{ t: 'i', c: c }] });
return true;
}
if (comp === 'row') {
var line = rowLine(n, ctx);
if (!line) return false;
out.push({ t: 'p', c: line });
return true;
}
if ((comp === 'card' || (comp === 'box' && n.hasAttribute('data-d-has-border'))) && !ctx.quoted) {
var inner = blocksOf(n, { base: ctx.base, quoted: true });
if (inner.length) out.push({ t: 'quote', c: inner });
return true;
}
return false;
}
/* --------------------------- inline --------------------------------- */
function tidy(list) {
var out = [];
list.forEach(function (n) {
var last = out[out.length - 1];
if (n.t === 'text') {
if (!n.s) return;
if (last && last.t === 'text') { last.s += n.s; return; }
if (last && last.t === 'br') n = { t: 'text', s: n.s.replace(/^ /, '') };
if (!n.s) return;
}
out.push(n.t === 'text' ? { t: 'text', s: n.s } : n);
});
out.forEach(function (n) { if (n.t === 'text') n.s = n.s.replace(/ {2,}/g, ' '); });
if (out.length && out[0].t === 'text') out[0].s = out[0].s.replace(/^ +/, '');
if (out.length && out[out.length - 1].t === 'text') out[out.length - 1].s = out[out.length - 1].s.replace(/ +$/, '');
out = out.filter(function (n) { return !(n.t === 'text' && n.s === ''); });
out.forEach(function (n, i) {
if (n.t === 'text' && out[i + 1] && out[i + 1].t === 'br') n.s = n.s.replace(/ +$/, '');
});
return out;
}
function inlineOf(parent, ctx) {
var out = [];
Array.prototype.forEach.call(parent.childNodes, function (n) { pushInline(n, out, ctx); });
if (parent.hasAttribute && parent.hasAttribute('data-d-component')) out = joinBold(out);
return tidy(out);
}
function pushInline(n, out, ctx) {
if (n.nodeType === 3) { out.push({ t: 'text', s: collapse(n.data) }); return; }
if (n.nodeType !== 1) return;
var tag = n.tagName.toLowerCase();
if (n.hasAttribute('data-tex')) { out.push({ t: 'math', tex: n.getAttribute('data-tex') }); return; }
switch (tag) {
case 'br': out.push({ t: 'br' }); return;
case 'b': case 'strong': out.push({ t: 'b', c: inlineOf(n, ctx) }); return;
case 'i': case 'em': out.push({ t: 'i', c: inlineOf(n, ctx) }); return;
case 'del': case 's': case 'strike': out.push({ t: 's', c: inlineOf(n, ctx) }); return;
case 'sup': out.push({ t: 'sup', c: inlineOf(n, ctx) }); return;
case 'sub': out.push({ t: 'sub', c: inlineOf(n, ctx) }); return;
case 'code': out.push({ t: 'code', s: n.textContent }); return;
case 'a':
var href = safeUrl(n.getAttribute('href'), ctx.base, ['http:', 'https:', 'mailto:']);
var kids = inlineOf(n, ctx);
if (href && kids.length) out.push({ t: 'a', href: href, c: kids });
else Array.prototype.push.apply(out, kids);
return;
case 'img':
var alt = (n.getAttribute('alt') || '').trim();
out.push(pictureNode(n.getAttribute('src'), ctx.base, alt));
return;
default:
if (isBlockTag(tag)) out.push({ t: 'text', s: ' ' });
Array.prototype.forEach.call(n.childNodes, function (c) { pushInline(c, out, ctx); });
if (isBlockTag(tag)) out.push({ t: 'text', s: ' ' });
}
}
/* --------------------------- code ----------------------------------- */
var LABEL = /^[A-Za-z][\w+#. -]{0,20}$/;
function labelOf(el, skip) {
if (!el || el === skip || (skip && el.contains(skip))) return null;
var t = (el.textContent || '').trim();
if (!t || /\n/.test(t) || /^copy/i.test(t) || !LABEL.test(t)) return null;
return t.toLowerCase().replace(/\s+/g, '-');
}
function guessLang(wrapper, pre, code) {
var cls = ((code && code.className) || '') + ' ' + (pre.className || '');
var m = /(?:^|\s)(?:language|lang)-([\w+#.\-]+)/.exec(cls);
if (m) return m[1].toLowerCase();
var attr = (code && code.getAttribute('data-language')) || pre.getAttribute('data-language');
if (attr) return attr.toLowerCase();
var holder = code || pre;
var l = labelOf(pre.firstElementChild, holder);
var up = wrapper;
var depth = 0;
while (!l && up && depth < 3) {
l = labelOf(up.firstElementChild, pre);
up = up.parentElement;
depth++;
}
return l || '';
}
function codeBlock(wrapper) {
var pre = wrapper.tagName === 'PRE' ? wrapper : wrapper.querySelector('pre');
var code = pre.querySelector('code');
var lines = pre.querySelectorAll('.cm-line');
var text = lines.length
? Array.prototype.map.call(lines, function (l) { return l.textContent; }).join('\n')
: (code || pre).textContent;
text = text.replace(/\r\n?/g, '\n').replace(/\n$/, '');
return { t: 'code', lang: guessLang(wrapper, pre, code), text: text };
}
function isCodeWrapper(n) {
var pres = n.querySelectorAll('pre');
if (pres.length !== 1) return false;
var rest = n.textContent.length - pres[0].textContent.length;
if (rest > 40) return false;
var ok = true;
Array.prototype.forEach.call(n.childNodes, function (c) {
if (c.nodeType === 3 && c.data.trim()) ok = false;
if (c.nodeType === 1 && !c.contains(pres[0]) && c.querySelector('p,li,table,blockquote,h1,h2,h3,h4,h5,h6')) ok = false;
});
return ok;
}
/* --------------------------- blocks --------------------------------- */
function listBlock(n, ctx) {
var items = [];
Array.prototype.forEach.call(n.children, function (li) {
if (li.tagName.toLowerCase() !== 'li') return;
var b = blocksOf(li, ctx);
if (b.length) items.push(b);
});
var start = parseInt(n.getAttribute('start'), 10);
return { t: n.tagName.toLowerCase(), start: isNaN(start) ? 1 : start, items: items };
}
function tableBlock(n, ctx) {
var rows = [];
Array.prototype.forEach.call(n.querySelectorAll('tr'), function (tr) {
if (tr.closest('table') !== n) return;
var cells = [];
Array.prototype.forEach.call(tr.children, function (c) {
var t = c.tagName.toLowerCase();
if (t === 'td' || t === 'th') cells.push(inlineOf(c, ctx));
});
if (cells.length) rows.push(cells);
});
if (!rows.length) return null;
return { t: 'table', head: rows[0], rows: rows.slice(1) };
}
function blockEl(n, tag, out, ctx) {
if (n.hasAttribute('data-tex')) { out.push({ t: 'math', tex: n.getAttribute('data-tex') }); return; }
if (n.hasAttribute('data-lce-figure')) {
var words = n.getAttribute('data-lce-labels');
out.push({ t: 'figure', src: n.getAttribute('data-lce-figure'), labels: words ? words.split('\u001f') : [], alt: n.getAttribute('data-lce-alt') || '' });
return;
}
if (n.hasAttribute('data-lce-widget')) {
var w = widgets[parseInt(n.getAttribute('data-lce-widget'), 10)];
n.removeAttribute('data-lce-widget');
var plain = [];
blockEl(n, tag, plain, ctx);
if (w) out.push({ t: 'widget', html: w.html, bg: w.bg, fg: w.fg, font: w.font, w: w.w, c: plain });
else Array.prototype.push.apply(out, plain);
return;
}
if (n.hasAttribute('data-lce-doc')) {
var docLabel = n.getAttribute('data-lce-doc');
n.removeAttribute('data-lce-doc');
var docBlocks = blocksOf(n, ctx);
if (docBlocks.length) out.push({ t: 'doc', label: docLabel, c: docBlocks });
return;
}
if (n.hasAttribute('data-lce-bar')) { out.push({ t: 'bar', pct: parseInt(n.getAttribute('data-lce-bar'), 10) || 0 }); return; }
var comp = n.getAttribute('data-d-component');
if (comp && componentBlock(n, comp, out, ctx)) return;
var m = /^h([1-6])$/.exec(tag);
if (m) {
var c = inlineOf(n, ctx);
if (c.length) out.push({ t: 'h', l: +m[1], c: c });
return;
}
switch (tag) {
case 'pre': out.push(codeBlock(n)); return;
case 'ul': case 'ol':
var l = listBlock(n, ctx);
if (l.items.length) out.push(l);
return;
case 'blockquote':
var q = blocksOf(n, ctx);
if (q.length) out.push({ t: 'quote', c: q });
return;
case 'table':
var t = tableBlock(n, ctx);
if (t) out.push(t);
return;
case 'hr': out.push({ t: 'hr' }); return;
default:
if (n.querySelector('pre') && isCodeWrapper(n)) { out.push(codeBlock(n)); return; }
Array.prototype.push.apply(out, blocksOf(n, ctx));
}
}
function blocksOf(parent, ctx) {
var out = [];
var run = [];
function flush() {
var inl = tidy(run);
if (inl.length) out.push({ t: 'p', c: inl });
run = [];
}
Array.prototype.forEach.call(parent.childNodes, function (n) {
if (n.nodeType === 3) { run.push({ t: 'text', s: collapse(n.data) }); return; }
if (n.nodeType !== 1) return;
var tag = n.tagName.toLowerCase();
var displayMath = n.hasAttribute('data-tex') && n.hasAttribute('data-display');
var hasBlockInside = !isBlockTag(tag) && !n.hasAttribute('data-tex') &&
n.querySelector('pre,ul,ol,table,blockquote,h1,h2,h3,h4,h5,h6,p,div,[data-display]');
var caption = n.getAttribute('data-d-component') === 'caption';
if (isBlockTag(tag) || displayMath || hasBlockInside || caption) {
flush();
blockEl(n, hasBlockInside ? 'div' : tag, out, ctx);
} else {
pushInline(n, run, ctx);
}
});
flush();
return out;
}
var ICON_SHAPES = [['M18.063 5.674', '\u2713'], ['M5.636 5.636', '\u2717'], ['M12.707 18.707', '\u2193'],
['M18.707 12.707', '\u2192'], ['M11.293 5.293', '\u2191'], ['M5.293 11.293', '\u2190']];
function iconChar(svg) {
var path = svg.querySelector('path'), d = path ? (path.getAttribute('d') || '') : '';
for (var i = 0; i < ICON_SHAPES.length; i++) if (d.indexOf(ICON_SHAPES[i][0]) === 0) return ICON_SHAPES[i][1];
var style = svg.getAttribute('style') || '';
if (/text-success/.test(style)) return '\u2713';
if (/text-danger/.test(style)) return '\u2717';
return '';
}
function iconsToText(clone, doc) {
Array.prototype.forEach.call(clone.querySelectorAll('svg[data-d-component="icon"]'), function (svg) {
var ch = iconChar(svg);
if (ch) svg.replaceWith(doc.createTextNode(ch));
});
}
function sourceChips(clone, doc) {
Array.prototype.forEach.call(clone.querySelectorAll('[data-d-component="popover-trigger"]'), function (chip) {
if (!chip.querySelector('[data-d-component="favicon"]')) return;
var parts = [];
Array.prototype.forEach.call(chip.querySelectorAll('span'), function (s) {
if (s.children.length) return;
var text = collapse(s.textContent || '').trim();
if (text) parts.push(text);
});
chip.replaceWith(doc.createTextNode(parts.length ? ' (' + parts.join(' ') + ')' : ''));
});
Array.prototype.forEach.call(clone.querySelectorAll('[data-d-component="favicon"]'), function (f) { f.remove(); });
}
function markDocs(clone) {
Array.prototype.forEach.call(clone.querySelectorAll('[data-markdown-copy-content]'), function (body) {
var head = null;
for (var up = body, i = 0; up && i < 5 && !head; up = up.parentElement, i++) {
var prev = up.previousElementSibling;
if (prev && prev.tagName.toLowerCase() === 'header') head = prev;
}
if (!head) return;
var label = head.cloneNode(true);
Array.prototype.forEach.call(label.querySelectorAll('button,svg,[role="button"]'), function (x) { x.remove(); });
body.setAttribute('data-lce-doc', collapse(label.textContent || '').trim());
head.remove();
});
}
/* --------------------------- public --------------------------------- */
function domToBlocks(el, doc) {
widgets = []; // numbers only mean something inside this one message
collectPictures(el, doc.baseURI);
var clone = el.cloneNode(true);
markComponents(el, clone, doc);
replaceMath(clone, doc);
iconsToText(clone, doc);
sourceChips(clone, doc);
markDocs(clone);
Array.prototype.forEach.call(clone.querySelectorAll(DROP), function (n) { n.remove(); });
return blocksOf(clone, { base: doc.baseURI });
}
function userBlocks(el, doc) {
var blocks = [];
var base = doc.baseURI;
collectPictures(el, base);
Array.prototype.forEach.call(el.querySelectorAll('img'), function (img) {
var alt = (img.getAttribute('alt') || '').trim();
blocks.push({ t: 'p', c: [pictureNode(img.getAttribute('src'), base, alt)] });
});
var text = String(el.innerText != null ? el.innerText : el.textContent).replace(/\r\n?/g, '\n').trim();
if (text) blocks.push({ t: 'raw', s: text });
return blocks;
}
function fitsMessage(el) {
var count = 0, text = 0, attributes = 0, depth = 0, node = el;
while (node) {
if (++count > 12000 || depth > 80) return false;
if (node.nodeType === 3 && (text += node.length) > 400000) return false;
if (node.attributes) {
for (var i = 0; i < node.attributes.length; i++) {
attributes += node.attributes[i].value.length;
if (attributes > 4000000) return false;
}
}
if (node.firstChild) { node = node.firstChild; depth++; continue; }
while (node !== el && !node.nextSibling) { node = node.parentNode; depth--; }
if (node === el) return true;
node = node.nextSibling;
}
return true;
}
CE.dom = { domToBlocks: domToBlocks, userBlocks: userBlocks, resetPictures: resetPictures, withFreshPictures: withFreshPictures, fitsMessage: fitsMessage };
})(globalThis);
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
CE.sites = CE.sites || [];
CE.registerSite = function (site) {
CE.sites = CE.sites.filter(function (s) { return s.id !== site.id; });
CE.sites.push(site);
};
CE.findSite = function (hostname, loc) {
for (var i = 0; i < CE.sites.length; i++) {
var s = CE.sites[i];
if (s.hosts.indexOf(hostname) !== -1 && (!s.match || (loc && s.match(loc)))) return s;
}
return null;
};
})(globalThis);
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
function isCodexShare(loc) {
return loc && /^\/s\/cx_[a-z0-9]+\/?$/i.test(loc.pathname);
}
function extractCodexShare(doc, title) {
var items = [];
var transcript = doc.querySelector('main[data-thread-user-message-navigation-content]');
if (transcript) Array.prototype.forEach.call(transcript.querySelectorAll('[data-transcript-key] > article'), function (article) {
var bubble = article.querySelector('[data-user-message-bubble]');
var body = bubble ? bubble.querySelector('[data-selected-text-overlay-target]') :
article.querySelector(':scope > div > [data-selected-text-overlay-target]');
if (body) items.push({ role: bubble ? 'user' : 'assistant', el: body, key: article.id, separate: true });
});
return { title: title === 'Shared chat' ? '' : title, partyName: 'Codex', items: items };
}
CE.registerSite({
id: 'chatgpt',
name: 'ChatGPT',
hosts: ['chatgpt.com', 'chat.openai.com'],
expand: true,
scroller: function (doc, loc) {
if (isCodexShare(loc)) return null;
var turn = doc.querySelector('[data-content-search-turn-key]');
var win = doc.defaultView;
for (var e = turn && turn.parentElement; e && e !== doc.documentElement; e = e.parentElement) {
var oy = win.getComputedStyle(e).overflowY;
if ((oy === 'auto' || oy === 'scroll') && e.scrollHeight > e.clientHeight + 4) return e;
}
return null;
},
extract: function (doc, loc) {
var title = (doc.title || '').replace(/\s*[|\-–]\s*ChatGPT\s*$/i, '').replace(/^ChatGPT$/i, '').trim();
if (isCodexShare(loc)) return extractCodexShare(doc, title);
var items = [];
Array.prototype.forEach.call(doc.querySelectorAll('[data-content-search-turn-key]'), function (turn) {
Array.prototype.forEach.call(turn.querySelectorAll('[data-user-message-bubble], [data-response-body]'), function (el) {
var key = turn.getAttribute('data-content-search-turn-key');
if (el.hasAttribute('data-user-message-bubble')) items.push({ role: 'user', el: el, plain: true, key: key });
else items.push({ role: 'assistant', el: el.querySelector('[data-markdown-copy]') || el, key: key });
});
});
if (!items.length) Array.prototype.forEach.call(doc.querySelectorAll('[data-message-author-role]'), function (el) {
var role = el.getAttribute('data-message-author-role');
if (role === 'user') items.push({ role: 'user', el: el, plain: true });
else if (role === 'assistant') {
var body = el.querySelector('.markdown') || el;
items.push({ role: 'assistant', el: body });
}
});
return { title: title, items: items };
}
});
})(globalThis);
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
function turnKey(el) {
var t = el.closest('[data-turn-key]');
return t ? t.getAttribute('data-turn-key') : undefined;
}
CE.registerSite({
id: 'claude',
name: 'Claude',
hosts: ['claude.ai'],
scroller: function (doc) {
var sc = doc.querySelector('[data-autoscroll-container]');
return sc && sc.scrollHeight > sc.clientHeight + 4 ? sc : null;
},
extract: function (doc) {
var items = [];
var current = doc.querySelectorAll('[data-testid="user-message"], [data-testid="assistant-message"]');
if (doc.querySelector('[data-testid="assistant-message"]')) {
Array.prototype.forEach.call(current, function (el) {
var key = turnKey(el);
if (el.matches('[data-testid="user-message"]')) items.push({ role: 'user', el: el, plain: true, key: key });
else items.push({ role: 'assistant', el: el.querySelector('.standard-markdown') || el, key: key });
});
} else {
var sel = '[data-testid="user-message"], .font-claude-response, .font-claude-message';
var all = Array.prototype.slice.call(doc.querySelectorAll(sel));
all.forEach(function (el) {
for (var p = el.parentElement; p; p = p.parentElement) {
if (all.indexOf(p) !== -1) return;
}
if (el.matches('[data-testid="user-message"]')) items.push({ role: 'user', el: el, plain: true });
else items.push({ role: 'assistant', el: el });
});
}
var title = (doc.title || '').replace(/\s*[|\-–]\s*Claude\s*$/i, '').replace(/^Claude$/i, '').trim();
return { title: title, items: items };
}
});
})(globalThis);
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
CE.registerSite({
id: 'gemini',
name: 'Gemini',
hosts: ['gemini.google.com'],
extract: function (doc) {
var items = [];
Array.prototype.forEach.call(doc.querySelectorAll('user-query, model-response'), function (el) {
if (el.tagName.toLowerCase() === 'user-query') {
items.push({ role: 'user', el: el.querySelector('.query-text') || el, plain: true });
} else {
var body = el.querySelector('message-content .markdown') || el.querySelector('.markdown') ||
el.querySelector('message-content') || el;
items.push({ role: 'assistant', el: body });
}
});
var title = (doc.title || '').replace(/\s*[|\-–]\s*Gemini\s*$/i, '').replace(/^(Google )?Gemini$/i, '').trim();
return { title: title, items: items };
}
});
})(globalThis);
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
CE.registerSite({
id: 'grok',
name: 'Grok',
hosts: ['grok.com'],
scroller: function (doc) {
var sc = doc.querySelector('[data-testid="chat-transcript-scroller"]');
return sc && sc.scrollHeight > sc.clientHeight + 4 ? sc : null;
},
extract: function (doc) {
var items = [];
Array.prototype.forEach.call(doc.querySelectorAll('[id^="response-"]'), function (row) {
var key = row.id;
if (row.hasAttribute('data-user-message-row')) {
var text = row.querySelector('[data-bubble-text]');
if (text) items.push({ role: 'user', el: text, plain: true, key: key });
return;
}
var body = row.querySelector('.response-content-markdown');
if (body) items.push({ role: 'assistant', el: body, key: key });
});
var title = (doc.title || '').replace(/\s*[|\-–]\s*Grok\s*$/i, '').replace(/^Grok$/i, '').trim();
return { title: title, items: items };
}
});
})(globalThis);
(function (root) {
'use strict';
var CE = (root.ChatExport = root.ChatExport || {});
CE.registerSite({
id: 'google-ai',
name: 'Google AI Mode',
hosts: ['www.google.com', 'google.com', 'www.google.se', 'google.se'],
match: function (loc) {
return /[?&]udm=50(&|$)/.test(String(loc.search != null ? loc.search : String(loc.href || '').replace(/^[^?]*/, '').replace(/#.*$/, '')));
},
extract: function (doc) {
var items = [];
Array.prototype.forEach.call(doc.querySelectorAll('span[role="heading"][aria-level="2"], [data-scope-id="turn"]'), function (el) {
if (el.hasAttribute('data-scope-id')) {
var body = el.querySelector('[data-container-id="main-col"]');
if (body) items.push({ role: 'assistant', el: body });
} else if (el.textContent.trim()) {
items.push({ role: 'user', el: el, plain: true });
}
});
var title = (doc.title || '').replace(/\s*[-–|]\s*Google Search\s*$/i, '').trim();
return { title: title, items: items };
}
});
})(globalThis);
(function (root) {
'use strict';
var CE = root.ChatExport;
CE.sites = CE.sites || [];
function firstWords(blocks) {
var b = blocks[0];
var s = '';
if (b && b.t === 'raw') s = b.s;
else if (b && b.t === 'p') s = CE.render.mdInline(b.c);
s = s.replace(/\s+/g, ' ').trim();
return s.length > 60 ? s.slice(0, 57).trim() + '...' : s;
}
function noSite() {
return { ok: false, error: 'Open either ChatGPT, Claude, Gemini, Grok or Google AI Mode.' };
}
var MAX_ITEMS = 2000, MAX_MODEL = 6000000, HISTORY_QUIET_MS = 6000;
function changed() {
return { ok: false, error: 'The conversation changed. Reopen Chatmule to read it again.' };
}
function finish(site, found, items, doc, loc, extra) {
var turns = [];
var bytes = 0, limited = !!(extra && extra.limited);
for (var i = 0; i < items.length && i < MAX_ITEMS; i++) {
var it = items[i];
var blocks = readBlocks(it, doc);
if (blocks === null) { limited = true; break; }
bytes += JSON.stringify(blocks).length;
if (bytes > MAX_MODEL) { limited = true; break; }
if (!blocks.length) continue;
var last = turns[turns.length - 1];
if (last && last.role === it.role && !it.separate &&
(site.id !== 'chatgpt' || !it.key || (last.keys && last.keys.includes(it.key)))) {
Array.prototype.push.apply(last.blocks, blocks);
if (last.keys && it.key) {
if (site.id !== 'chatgpt' || !last.keys.includes(it.key)) last.keys.push(it.key);
} else delete last.keys;
}
else {
var turn = { role: it.role, blocks: blocks };
if (it.time) turn.time = it.time;
if (it.key) turn.keys = [it.key];
turns.push(turn);
}
}
limited = limited || items.length > MAX_ITEMS;
if (!turns.length) {
return {
ok: false,
error: limited ? 'This conversation exceeds the local export size limit.' : 'No messages were found on this page. Open a conversation and scroll through it once, then try again.'
};
}
var title = String(found.title || firstWords(turns[0].blocks) || 'Chat').slice(0, 240);
var model = {
schema: 'chatmule/1',
siteId: site.id,
siteName: site.name,
title: title,
url: loc.href || '',
coverage: limited ? 'limited' : extra && extra.stopped ? 'stopped' : extra && extra.interrupted ? 'interrupted' : extra && extra.history ? 'uncertain' : 'visible',
exportedAt: new Date().toISOString(),
turns: turns
};
if (found.partyName) model.partyName = found.partyName;
model.partial = true;
return { ok: true, model: model };
}
function readBlocks(it, doc) {
if (it.blocks) return it.blocks;
if (!it.el || !CE.dom.fitsMessage(it.el)) return null;
return it.plain ? CE.dom.userBlocks(it.el, doc) : CE.dom.domToBlocks(it.el, doc);
}
CE.extractConversation = function (doc, loc, pictures) {
return CE.dom.withFreshPictures(pictures, function () {
var site = CE.findSite(loc.hostname, loc);
if (!site) return noSite();
var found = site.extract(doc, loc);
var res = finish(site, found, found.items, doc, loc);
res.canLoadMore = !!(site.scroller && site.scroller(doc, loc));
return res;
});
};
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function resourceCount(win) {
return win && win.performance && win.performance.getEntriesByType ? win.performance.getEntriesByType('resource').length : 0;
}
function stepSize(h) { return Math.max(240, Math.round(h * 0.7)); }
CE.extractConversationAsync = function (doc, loc, opts) {
opts = opts || {};
var site = CE.findSite(loc.hostname, loc);
if (!site) return Promise.resolve(noSite());
CE.runs = CE.runs || new WeakMap();
CE.live = CE.live || [];
var running = CE.runs.get(doc);
if (running) {
var again = function () { return CE.extractConversationAsync(doc, loc, opts); };
running.state.reason = 'replaced';
return running.promise.then(again, again);
}
CE.dom.resetPictures(opts.pictures !== false);
var href = loc.href;
var view = doc.defaultView;
var liveHref = view && view.location.href;
function sameConversation() {
return loc.href === href && (!view || view.location.href === liveHref);
}
var state = { reason: null, byUser: false };
function cancelled() {
if (!sameConversation()) state.reason = 'chat-changed';
else if (!state.reason && opts.isCancelled && opts.isCancelled()) {
state.reason = opts.stopReason ? opts.stopReason() : 'requested';
}
return !!state.reason;
}
CE.live.push(state);
CE.cancel = function () { CE.live.forEach(function (st) { st.reason = 'requested'; }); };
var win = doc.defaultView;
function onUser(e) {
if (e.type === 'keydown' && e.key !== 'Escape') return;
state.reason = e.type === 'keydown' ? 'escape' : e.type === 'wheel' ? 'wheel' : 'touch';
state.byUser = true;
}
function listen(on) {
if (!win) return;
['wheel', 'touchmove', 'keydown'].forEach(function (t) {
try { win[on ? 'addEventListener' : 'removeEventListener'](t, onUser, true); } catch (e) { /* page gone */ }
});
}
function done(res) {
CE.dom.resetPictures();
listen(false);
CE.runs.delete(doc);
CE.live = CE.live.filter(function (st) { return st !== state; });
var same = sameConversation();
if (opts.onStop) opts.onStop(same ? state.reason || (res && res.stopReason) || 'settled' : 'chat-changed');
return same ? res : changed();
}
listen(true);
var result;
function report(model, phase) {
if (!model) return;
if (opts.onSnapshot) opts.onSnapshot(model, phase);
else if (opts.onProgress) opts.onProgress(model.turns.length, phase);
}
async function expandRead() {
var sc = site.scroller && site.scroller(doc, loc);
if (!sc) return null;
function keys(f) { return f.items.map(function (i) { return i.key; }); }
var seen = keys(site.extract(doc, loc)), before = seen.length, old = sc.getAttribute('style'), top = sc.scrollTop;
var atBottom = top + sc.clientHeight >= sc.scrollHeight - 5;
function size(px) {
sc.style.setProperty('height', px + 'px', 'important');
sc.style.setProperty('min-height', px + 'px', 'important');
sc.style.setProperty('max-height', 'none', 'important');
sc.style.setProperty('flex', 'none', 'important');
}
function back() {
if (old === null) sc.removeAttribute('style'); else sc.setAttribute('style', old);
function place() { if (!state.byUser && sameConversation() && sc.isConnected) sc.scrollTop = atBottom ? sc.scrollHeight : top; }
place(); setTimeout(place, 400);
}
var best = null, settled = false, revision = 0, captured = -1, lastContent = '';
var observer = win && win.MutationObserver && new win.MutationObserver(function () { revision++; });
if (observer) observer.observe(sc, {
subtree: true, childList: true, characterData: true, attributes: true,
attributeFilter: ['data-content-search-turn-key', 'href', 'src']
});
try {
var px = 3000000, last = '', lastLoaded = -1, t0 = Date.now(), activeAt = t0;
size(px);
while (!cancelled() && Date.now() - t0 < 25000) {
await sleep(500);
if (!sameConversation()) break;
var current = site.extract(doc, loc);
var n = current.items.length;
var mountedSignature = JSON.stringify(keys(current));
var content = lastContent;
if (mountedSignature !== last || captured !== revision) {
captured = revision;
var budget = MAX_MODEL;
content = JSON.stringify(current.items.slice(0, MAX_ITEMS).map(function (item) {
var text = item.el.textContent || '';
var excerpt = text.slice(0, Math.max(0, budget));
budget -= excerpt.length;
return [item.role, text.length, excerpt, item.el.childElementCount];
}));
}
var changedWindow = mountedSignature !== last || content !== lastContent;
if (changedWindow) {
lastContent = content;
var snapshot = finish(site, current, current.items, doc, loc, { history: true, interrupted: true });
if (snapshot.ok) {
if (!best || snapshot.model.turns.length >= best.turns.length) best = snapshot.model;
report(snapshot.model, 'loading');
}
}
if (n > MAX_ITEMS) break;
var loaded = resourceCount(win);
var mounted = new Set(keys(current));
var quietMs = n > before && seen.every(function (key) { return mounted.has(key); })
? 11000 : HISTORY_QUIET_MS;
if (sc.scrollHeight > sc.clientHeight + 4 && px < 24000000) {
px *= 2;
size(px);
activeAt = Date.now();
} else if (changedWindow || loaded !== lastLoaded) activeAt = Date.now();
else if (Date.now() - activeAt >= quietMs) { settled = true; break; }
last = mountedSignature;
lastLoaded = loaded;
}
if (!sameConversation()) { back(); return done(changed()); }
var f = site.extract(doc, loc);
var now = keys(f);
var kept = seen.every(function (k) { return k && now.indexOf(k) !== -1; });
if ((!kept || now.length <= before) && !cancelled()) { back(); await sleep(500); return null; }
var res = finish(site, f, f.items, doc, loc, { history: true, stopped: cancelled(), interrupted: !settled });
if (res.ok) {
report(res.model, 'loading');
if (best && best.turns.length > res.model.turns.length) {
res.model = Object.assign({}, best, { coverage: res.model.coverage });
}
} else if (best && cancelled()) res = { ok: true, model: Object.assign({}, best, { coverage: 'stopped' }) };
if (res.model && res.model.coverage === 'limited') res.stopReason = 'size-limit';
else if (!settled && !state.reason) res.stopReason = 'time-limit';
back();
if (res.stopReason === 'time-limit') {
await sleep(500);
if (!cancelled()) return null;
}
return done(res);
} catch (e) {
back();
if (best && sameConversation()) {
best.coverage = 'interrupted';
return done({ ok: true, model: best, stopReason: 'read-error' });
}
done({ stopReason: 'read-error' });
throw e;
} finally {
if (observer) observer.disconnect();
}
}
function scrollRead() {
var sc = site.scroller && site.scroller(doc, loc);
var first = site.extract(doc, loc);
var keyed = first.items.length && first.items.every(function (i) { return i.key; });
if (!sc || !keyed) return Promise.resolve(done(finish(site, first, first.items, doc, loc)));
var records = Object.create(null);   // key -> { items: [...], size }
var order = [];     // keys, oldest first
var found = first;
var limited = false, total = 0, changedRecords = false, lastCheckpoint = 0;
function snapshot(older) {
if (!sameConversation() || limited) return;
found = site.extract(doc, loc);
var groups = Object.create(null), keys = [];
var snapshotBytes = 0;
for (var i = 0; i < found.items.length && i < MAX_ITEMS; i++) {
var it = found.items[i];
if (!it.key) continue;
var blocks = readBlocks(it, doc);
if (!blocks) { limited = true; break; }
snapshotBytes += JSON.stringify(blocks).length;
if (snapshotBytes > MAX_MODEL) { limited = true; break; }
if (!blocks.length) continue;
if (!groups[it.key]) { groups[it.key] = []; keys.push(it.key); }
groups[it.key].push({ role: it.role, key: it.key, blocks: blocks });
}
if (found.items.length > MAX_ITEMS) limited = true;
keys.forEach(function (k) {
var size = JSON.stringify(groups[k]).length;
var old = records[k] ? records[k].size : 0;
if (size < old || (old && JSON.stringify(records[k].items) === JSON.stringify(groups[k]))) return;
if (total - old + size > MAX_MODEL || (!old && Object.keys(records).length >= MAX_ITEMS)) {
limited = true;
return;
}
total += size - old;
changedRecords = true;
records[k] = { items: groups[k], size: size };
});
var insertAt = -1;
for (var i = 0; i < keys.length; i++) {
var known = order.indexOf(keys[i]);
if (known !== -1) { insertAt = known + 1; continue; }
if (!records[keys[i]]) continue;
if (insertAt === -1) {
for (var j = i + 1; j < keys.length && insertAt === -1; j++) insertAt = order.indexOf(keys[j]);
if (insertAt === -1) insertAt = older ? 0 : order.length;
}
order.splice(insertAt++, 0, keys[i]);
}
if (changedRecords && Date.now() - lastCheckpoint >= 750) {
var partial = collected(true);
if (partial.ok) report(partial.model, 'scrolling');
changedRecords = false;
lastCheckpoint = Date.now();
}
}
var outOfTime = false, interrupted = false, readError = false;
function collected(checkpoint) {
var items = [];
order.forEach(function (k) { Array.prototype.push.apply(items, records[k].items); });
var res = finish(site, found, items, doc, loc, {
history: true, stopped: !checkpoint && cancelled(), limited: limited || outOfTime, interrupted: checkpoint || interrupted
});
res.stopReason = limited ? 'size-limit' : outOfTime ? 'time-limit' : readError ? 'read-error' : interrupted ? 'no-progress' : 'settled';
return res;
}
var started = Date.now();
var origTop = sc.scrollTop;
var startedAtBottom = origTop + sc.clientHeight >= sc.scrollHeight - 5;
return (async function () {
snapshot(false);
var stuck = 0, quietSince = null, rounds = 0, lastGrowth = 0, lastCount = order.length;
var lastLoaded = resourceCount(win);
function recover() {
var oldest = order[0];
var it = found.items.filter(function (i) { return i.key === oldest; })[0];
if (it && it.el.scrollIntoView) { it.el.scrollIntoView({ block: 'start' }); return true; }
return false;
}
function timeLeft() {
if (cancelled() || limited) return false;
if (rounds++ >= 500 || Date.now() - started >= 60000) { outOfTime = true; return false; }
return true;
}
function step(up) {
var its = found.items.filter(function (i) { return i.el && i.el.isConnected && i.el.getBoundingClientRect; });
var s = sc.getBoundingClientRect(), h = sc.clientHeight;
if (its.length) {
var r = (up ? its[0] : its[its.length - 1]).el.getBoundingClientRect();
var delta = up ? r.top - (s.top + h * 0.85) : r.bottom - (s.top + h * 0.15);
if (up ? delta < -20 : delta > 20) { sc.scrollBy(0, delta); return; }
}
sc.scrollBy(0, up ? -stepSize(h) : stepSize(h));
}
while (timeLeft()) {
var before = sc.scrollTop, size = sc.scrollHeight, count = order.length;
if (before > 0) step(true);
await sleep(200);
snapshot(sc.scrollTop <= before);
if (order.length > lastCount) { lastCount = order.length; lastGrowth = rounds; }
else if (rounds - lastGrowth > 120 && sc.scrollTop > 0) { interrupted = true; break; }
if (sc.scrollTop > before + 60 && !state.byUser) { recover(); await sleep(200); snapshot(true); continue; }
if (sc.scrollTop <= 0) {
var loaded = resourceCount(win);
if (before > 0 || sc.scrollHeight !== size || order.length !== count || loaded !== lastLoaded || quietSince === null) {
quietSince = Date.now();
} else if (Date.now() - quietSince >= HISTORY_QUIET_MS) break;
lastLoaded = loaded;
} else {
quietSince = null;
stuck = sc.scrollTop === before ? stuck + 1 : 0;
if (stuck >= 8) { interrupted = true; break; }
}
}
if (!startedAtBottom) {
stuck = 0;
while (timeLeft()) {
var b2 = sc.scrollTop;
if (b2 + sc.clientHeight >= sc.scrollHeight - 5) break;
step(false);
await sleep(200);
snapshot(false);
if (sc.scrollTop === b2) { if (++stuck >= 8) { interrupted = true; break; } } else stuck = 0;
}
}
return collected();
})().catch(function (error) {
if (!order.length || !sameConversation()) throw error;
interrupted = true;
readError = true;
return collected();
}).finally(function () {
if (!state.byUser && sameConversation() && sc.isConnected) sc.scrollTop = startedAtBottom ? sc.scrollHeight : origTop;
}).then(done, function (e) { done(); throw e; });
}
result = site.expand ? expandRead().then(function (r) { return r || scrollRead(); }) : scrollRead();
CE.runs.set(doc, { state: state, promise: result });
return result;
};
async function witnessDigest(value) {
var bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
return Array.from(new Uint8Array(bytes), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
}
CE.conversationWitness = async function (doc, loc) {
var site = CE.findSite(loc.hostname, loc);
if (!site || !loc.href || loc.href.length > 4096) return null;
var found = site.extract(doc, loc);
var context = [site.id, loc.href, String(found.title || '').slice(0, 240)];
var fragments = [], keys = new Set(), keyable = true, length = 0;
for (var i = 0; i < found.items.length && i < MAX_ITEMS; i++) {
var item = found.items[i];
if (!item.el || !CE.dom.fitsMessage(item.el)) {
fragments.push([item.key, item.role, null]);
keyable = false;
break;
}
var links = Array.from(item.el.querySelectorAll('a[href],img[src]'), function (element) {
return [element.localName, element.getAttribute('href'), element.getAttribute('src'), element.getAttribute('alt')];
});
var fragment = [item.key, item.role, item.el.textContent || '', links];
var size = JSON.stringify(fragment).length;
if (size > MAX_MODEL - length) break;
length += size;
var key = JSON.stringify([item.key, item.role]);
if (!item.key || keys.has(key)) keyable = false;
keys.add(key);
fragments.push(fragment);
}
var exact = await witnessDigest([context, found.items.length, fragments]);
if (!keyable || !fragments.length || fragments.length !== found.items.length) return { exact: exact };
return {
exact: exact,
context: await witnessDigest(context),
slots: Array.from(keys),
anchors: await Promise.all(fragments.map(witnessDigest))
};
};
function sameWithOlderHistory(before, after) {
if (!before || !after) return false;
if (before.exact === after.exact) return true;
if (!before.anchors || !after.anchors || before.context !== after.context) return false;
var offset = after.anchors.length - before.anchors.length;
return offset > 0 && before.anchors.every(function (anchor, i) { return anchor === after.anchors[offset + i]; });
}
function readKeys(model) {
var keys = model.turns.map(CE.turnIdentity);
return keys.includes(null) || new Set(keys).size !== keys.length ? null : keys;
}
function alignment(first, second) {
if (!first || !second) return null;
var positions = new Map(first.map(function (key, index) { return [key, index]; }));
var offset = null;
for (var i = 0; i < second.length; i++) {
if (!positions.has(second[i])) continue;
var here = positions.get(second[i]) - i;
if (offset !== null && offset !== here) return null;
offset = here;
}
if (offset === null) return null;
for (var j = Math.max(0, offset); j < Math.min(first.length, offset + second.length); j++) {
if (first[j] !== second[j - offset]) return null;
}
return offset;
}
function includesView(model, view) {
if (!view || view.url !== model.url || view.siteId !== model.siteId) return false;
var collected = readKeys(model), visible = readKeys(view);
if (!collected || !visible || !visible.length) return false;
var index = 0;
for (var key of collected) {
if (key === visible[index] && ++index === visible.length) return true;
}
return false;
}
function uniqueAddresses(turns) {
var addresses = new Set();
for (var i = 0; i < turns.length; i++) {
for (var key of turns[i].keys) {
var address = JSON.stringify([key, turns[i].role]);
if (addresses.has(address)) return false;
addresses.add(address);
}
}
return true;
}
function combineReads(previous, next) {
if (!previous) return next;
if (previous.url !== next.url || previous.siteId !== next.siteId) return null;
var first = readKeys(previous), second = readKeys(next);
var offset = alignment(first, second);
if (offset === null) return null;
var turns = next.turns.slice(0, Math.max(0, -offset)).concat(previous.turns,
next.turns.slice(Math.max(0, previous.turns.length - offset)));
if (!uniqueAddresses(turns)) return null;
if (turns.length > MAX_ITEMS || JSON.stringify(turns).length > MAX_MODEL) {
return Object.assign({}, previous, { coverage: 'limited' });
}
return Object.assign({}, next, { turns: turns });
}
function joinSnapshots(previous, next) {
if (!previous) return next;
var direct = combineReads(previous, next);
if (direct) return direct;
if (previous.url !== next.url || previous.siteId !== next.siteId || !readKeys(previous) || !readKeys(next)) return null;
function slots(model) {
return model.turns.map(function (t) { return JSON.stringify([t.keys, t.role]); });
}
var first = slots(previous), second = slots(next);
var positions = new Map(first.map(function (key, i) { return [key, i]; }));
var turns = [], a = 0, b = 0, overlap = false;
for (var j = 0; j < second.length; j++) {
if (!positions.has(second[j])) continue;
var i = positions.get(second[j]);
if (i < a || (i > a && j > b) ||
CE.turnIdentity(previous.turns[i]) !== CE.turnIdentity(next.turns[j])) return null;
turns.push(...previous.turns.slice(a, i), ...next.turns.slice(b, j), previous.turns[i]);
a = i + 1;
b = j + 1;
overlap = true;
}
if (!overlap || (a < first.length && b < second.length)) return null;
turns.push(...previous.turns.slice(a), ...next.turns.slice(b));
if (!uniqueAddresses(turns)) return null;
if (turns.length > MAX_ITEMS || JSON.stringify(turns).length > MAX_MODEL) {
return Object.assign({}, previous, { coverage: 'limited' });
}
return Object.assign({}, next, { turns: turns });
}
function witnessConflict(before, after) {
if (!before || !after || !before.slots || !after.slots) return false;
var anchors = new Map(before.slots.map(function (slot, i) { return [slot, before.anchors[i]]; }));
return after.slots.some(function (slot, i) {
return anchors.has(slot) && anchors.get(slot) !== after.anchors[i];
});
}
function remembered(pictures) {
var saved = CE.chatRead;
if (saved && (saved.model.url !== location.href || saved.pictures !== pictures)) {
CE.chatRead = null;
return null;
}
return saved;
}
function currentView(pictures) {
return CE.extractConversation(document, location, pictures);
}
async function readForPopup(mode, owner, pictures, expectedUrl, witness) {
var saved = remembered(pictures), href = location.href;
if (href.length > 4096 || (expectedUrl && href !== expectedUrl)) return changed();
var before = await CE.conversationWitness(document, location);
if (location.href !== href) return changed();
var contextMatches = saved && saved.witness && before && before.context && before.context === saved.witness.context;
if (mode === 'visible') {
var visible = currentView(pictures);
if (!visible.ok) return visible;
var extended = contextMatches && combineReads(saved.model, visible.model);
if (extended) {
if (extended.coverage === 'visible') extended.coverage = saved.model.coverage;
visible.model = saved.model = extended;
visible.canLoadMore = visible.canLoadMore || saved.canLoadMore;
saved.witness = before;
}
visible.witness = before;
return visible;
}
if (mode === 'validate') {
if (before && witness && before.exact === witness.exact) return { ok: true };
if (contextMatches && witness && saved.witness.exact === witness.exact &&
includesView(saved.model, currentView(pictures).model)) return { ok: true };
if (witness && before && witness.context && witness.context === before.context && !witnessConflict(witness, before)) {
return { ok: false, pending: true };
}
return changed();
}
var initial = currentView(pictures).model;
var previous = contextMatches && includesView(saved.model, initial) ? saved.model : null;
if (!sameWithOlderHistory(witness, before) &&
!(previous && saved.witness && witness && saved.witness.exact === witness.exact)) return changed();
if (location.href !== expectedUrl) return changed();
var port = chrome.runtime.connect({ name: 'chatmule:' + owner });
var connected = true, missed = 0, stop = false;
port.onMessage.addListener(function (message) {
if (message && message.here === true) missed = 0;
if (message && message.stop === true) stop = true;
});
port.onDisconnect.addListener(function () { connected = false; });
function post(message) { if (connected) { try { port.postMessage(message); } catch (e) { connected = false; } } }
function cancellation() {
if (stop) return 'popup-stop';
if (!connected) return 'popup-disconnected';
if (missed >= 5) return 'popup-timeout';
return null;
}
post({ ping: true });
var timer = setInterval(function () { missed++; post({ ping: true }); }, 300);
var chatGPT = initial && initial.siteId === 'chatgpt';
var canLoadMore = !!(chatGPT && CE.findSite(location.hostname, location).scroller(document, location));
var virtualized = chatGPT && !!document.querySelector('[data-virtualized-turn] [data-content-search-turn-key], [data-virtualized-turn][data-content-search-turn-key]');
var checkpoint = previous || initial, stopReason = null, retained = 0, observed = 0, rejectedSnapshots = 0;
function keep(model, phase) {
if (!model || location.href !== expectedUrl) return;
observed = Math.max(observed, model.turns.length);
var merged = joinSnapshots(checkpoint, model);
if (merged) checkpoint = merged;
else if (checkpoint) rejectedSnapshots++;
if (!checkpoint) return;
retained = checkpoint.turns.length;
if (checkpoint.siteId === 'chatgpt' && readKeys(checkpoint)) {
CE.chatRead = { model: checkpoint, witness: before, pictures: pictures, canLoadMore: canLoadMore };
}
post({ turns: retained, phase: phase });
}
keep(checkpoint, 'loading');
var out;
try {
out = await CE.extractConversationAsync(document, location, {
pictures: pictures,
isCancelled: function () { return !!cancellation(); },
stopReason: cancellation,
onStop: function (reason) { stopReason = reason; },
onSnapshot: keep
});
} catch (error) {
out = { ok: false };
stopReason = stopReason || 'read-error';
} finally {
clearInterval(timer);
if (connected) port.disconnect();
}
function record(validation) {
CE.lastRead = { reason: stopReason || 'settled', validation: validation, collected: retained, observed: observed, rejectedSnapshots: rejectedSnapshots };
}
await sleep(450);
if (location.href !== expectedUrl) {
stopReason = 'chat-changed';
record('url-changed');
return changed();
}
var restored = await CE.conversationWitness(document, location);
if (location.href !== expectedUrl) {
stopReason = 'chat-changed';
record('url-changed');
return changed();
}
var visibleAfter = currentView(pictures);
var exact = sameWithOlderHistory(before, restored);
var sameContext = before && restored && before.context && before.context === restored.context;
if (!exact && (!virtualized || !sameContext || witnessConflict(before, restored))) {
CE.chatRead = null;
stopReason = 'chat-changed';
record('witness-conflict');
return changed();
}
var merged = out.ok && joinSnapshots(checkpoint, out.model);
var verified = exact || (checkpoint && includesView(checkpoint, visibleAfter.model)) ||
(merged && includesView(merged, visibleAfter.model));
if (merged && verified) checkpoint = merged;
if (!checkpoint) {
record('no-checkpoint');
return changed();
}
var interrupted = !out.ok || !merged || !verified;
var coverage = interrupted && checkpoint.coverage !== 'limited' ? 'interrupted' : checkpoint.coverage;
if (['popup-stop', 'popup-disconnected', 'popup-timeout', 'escape', 'wheel', 'touch', 'requested'].includes(stopReason) &&
coverage !== 'limited') coverage = 'stopped';
checkpoint = Object.assign({}, checkpoint, { coverage: coverage });
retained = checkpoint.turns.length;
record(exact ? 'exact-or-prepended' : verified ? 'matching-viewport' : 'checkpoint-only');
var result = { ok: true, model: checkpoint, witness: verified ? restored : before, pending: !verified,
canLoadMore: visibleAfter.canLoadMore || canLoadMore };
if (checkpoint.siteId === 'chatgpt' && readKeys(checkpoint)) {
CE.chatRead = { model: checkpoint, witness: result.witness, pictures: pictures, canLoadMore: result.canLoadMore };
}
return result;
}
CE.hasPopupReader = true;
CE.run = async function (mode, owner, pictures, expectedUrl, witness) {
if (mode === 'checkpoint' && CE.popupRead) {
var saved = remembered(pictures);
var active = CE.popupOwner;
if (!saved || location.href !== expectedUrl || !witness || !active ||
active.id !== owner || active.witness !== witness.exact) return null;
if (!includesView(saved.model, currentView(pictures).model)) return null;
return { ok: true, model: Object.assign({}, saved.model, { coverage: 'interrupted' }) };
}
if (mode === 'checkpoint') return null;
while (CE.popupRead) {
try { await CE.popupRead; } catch (error) { /* A new popup can still read the page. */ }
}
if (mode !== 'all') return readForPopup(mode, owner, pictures, expectedUrl, witness);
var job = readForPopup(mode, owner, pictures, expectedUrl, witness);
CE.popupRead = job;
CE.popupOwner = { id: owner, witness: witness && witness.exact };
try { return await job; }
finally {
if (CE.popupRead === job) {
CE.popupRead = null;
CE.popupOwner = null;
}
}
};
})(globalThis);
(function (root) {
'use strict';
var CE = root.ChatExport;
var ID = 'chatmule-panel';
var old = document.getElementById(ID);
if (old) { old.remove(); return; }
var model = null;
function el(tag, css, text) {
var e = document.createElement(tag);
if (css) e.style.cssText = css;
if (text) e.textContent = text;
return e;
}
var panel = el('div', 'position:fixed;top:12px;right:12px;z-index:2147483647;width:min(300px,calc(100vw - 24px));' +
'box-sizing:border-box;padding:12px;border-radius:10px;background:#fff;color:#1d1d1f;border:1px solid #888;' +
'box-shadow:0 6px 24px rgba(0,0,0,.35);font:14px/1.4 -apple-system,BlinkMacSystemFont,Roboto,sans-serif');
panel.id = ID;
panel.appendChild(el('div', 'font-weight:600;margin-bottom:6px', 'Chatmule · Experimental'));
var status = el('div', 'margin-bottom:8px;color:#444', 'Reading the chat on this page.');
panel.appendChild(status);
function say(t) { status.textContent = t; }
function save(text, name, type) {
var url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
var a = document.createElement('a');
a.href = url;
a.download = name;
panel.appendChild(a);
a.click();
a.remove();
setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
say('Download requested. Check your browser for ' + name + '.');
}
function copy(text) {
function fallback() {
var ta = el('textarea', 'position:fixed;left:-9999px');
ta.value = text;
panel.appendChild(ta);
ta.select();
var ok = false;
try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
ta.remove();
say(ok ? 'Markdown copied.' : 'Copying was blocked. Use Download Markdown instead.');
}
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text).then(function () { say('Markdown copied.'); }, fallback);
} else fallback();
}
function button(label, fn, parent) {
var b = el('button', 'display:block;width:100%;margin:0 0 6px;padding:9px 10px;text-align:left;font:inherit;' +
'color:#1d1d1f;background:#f2f2f7;border:1px solid #bbb;border-radius:6px;cursor:pointer', label);
b.type = 'button';
b.addEventListener('click', fn);
(parent || panel).appendChild(b);
}
var F = CE.format;
var top = el('div', '');
var holder = el('div', '');
panel.appendChild(top);
panel.appendChild(holder);
button('Close', function () { if (CE.cancel) CE.cancel(); panel.remove(); });
document.documentElement.appendChild(panel);
function formats() {
if (holder.firstChild) return;
button('Download Markdown', function () { save(F.markdown(model), F.filename(model, 'md'), 'text/markdown'); }, holder);
button('Copy Markdown', function () { copy(F.markdown(model)); }, holder);
button('Download HTML', function () { save(F.html(model), F.filename(model, 'html'), 'text/html'); }, holder);
button('Download JSON', function () { save(F.json(model), F.filename(model, 'json'), 'application/json'); }, holder);
button('Download plain text', function () { save(F.text(model), F.filename(model, 'txt'), 'text/plain'); }, holder);
}
function show(res, note) {
model = res.model;
var n = model.turns.length;
say(model.siteName + ': ' + n + ' message' + (n === 1 ? '' : 's') + ' · ' + F.coverage(model) + note);
formats();
}
var first;
try { first = CE.extractConversation(document, location); } catch (e) { first = { ok: false, error: 'This page could not be read.' }; }
if (!first.ok) { say(first.error); return; }
show(first, '.');
if (!first.canLoadMore) return;
var loading = false;
var loadBtn;
button('Load older messages (scrolls the page)', function () {
if (loading) { if (CE.cancel) CE.cancel(); return; }
loading = true;
loadBtn.textContent = 'Stop';
CE.extractConversationAsync(document, location, {
onProgress: function (n) { if (loading) say('Reading older messages: ' + n + ' exchanges so far. Press Stop to keep what has been read.'); }
}).then(function (res) {
loading = false;
loadBtn.textContent = 'Load older messages (scrolls the page)';
if (!res.ok) { say(res.error); return; }
show(res, '.');
}, function () {
loading = false;
loadBtn.textContent = 'Load older messages (scrolls the page)';
say('The whole chat could not be read.');
});
}, top);
loadBtn = top.lastChild;
})(globalThis);
})({});
