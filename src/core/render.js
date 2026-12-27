/*
 * Chatmule - renderers.
 *
 * Pure functions that turn a conversation model into Markdown, plain text,
 * JSON and HTML strings. No DOM, no network, no storage. The model is built
 * by src/core/dom.js and the site modules in src/sites/.
 *
 * Block types:  p, h, code, ul, ol, quote, table, hr, math, raw, figure, bar
 *   figure = a chart: { src: data:image/svg+xml;base64,..., labels: [words in it], alt }
 *   bar    = one bar of a bar chart: { pct: 0..100 }
 * Inline types: text, b, i, s, code, a, img, br, math, sup, sub
 */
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

  // Text and markup are emitted separately. A literal ! must stay text
  // even when a following inline node emits the opening bracket of a link.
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

  // What a chart says, for formats that cannot show the picture.
  function figureText(b) {
    var words = (b.labels || []).join(', ');
    return '[Chart' + (b.alt ? ': ' + b.alt : '') + (words ? '. Text in the chart: ' + words : '') + ']';
  }

  function barText(b) {
    var n = Math.round((b.pct || 0) / 5);
    return new Array(n + 1).join('#') + new Array(20 - n + 1).join('.') + ' ' + (b.pct || 0) + '%';
  }

  // User bubbles contain literal text. Recognise an explicit Markdown document
  // while keeping ordinary messages and unsupported syntax literal.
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
          // A picture the page had already loaded is part of the file (a data: address, no request).
          // Anything else stays a link on purpose: opening the export never loads a picture.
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
        // The picture travels inside the file as a data: address, so opening the export loads nothing.
        return PIC_OK && /^data:image\/svg\+xml;base64,[A-Za-z0-9+\/=]+$/.test(b.src || '')
          ? '<figure class="chart"><img alt="' + esc(figureText(b)) + '" src="' + b.src + '"></figure>'
          : '<p><em>' + esc(figureText(b)) + '</em></p>';
      case 'widget':
        return PIC_OK && b.html
          ? '<div class="widget" style="background:' + esc(b.bg || '#fff') + ';color:' + esc(b.fg || 'inherit') +
            (b.font ? ';font-family:' + esc(b.font) : '') + (b.w ? ';max-width:' + (b.w | 0) + 'px' : '') + '">' + b.html + '</div>'
          : htmlBlocks(b.c, o);
      case 'doc':
        // No script in the file, so no copy button: one click on the text selects all of it.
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
    // inside a copied card only the copied styles count, not this file's own text styles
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

  // Name of the speaker, plus the time when the site gives one (chat apps do).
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

  // "Exported from ChatGPT on 2026-01-01, 12 messages" (the source address is added by the caller)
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

  // A note for Obsidian: the Markdown export under properties that say which LLM
  // the chat came from. Only the text is used here; nothing is sent anywhere.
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
    // who made the note: the name from Settings, when one is set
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

  // First words of a turn, for the contents list.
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

  // The stylesheet for the chosen options. With none it is exactly CSS.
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

  // The same chat with only the chosen turns (indexes into model.turns).
  function pick(model, indexes) {
    var out = {}, k;
    for (k in model) out[k] = model[k];
    out.turns = model.turns.filter(function (t, i) { return indexes.indexOf(i) !== -1; });
    if (out.turns.length !== model.turns.length) { out.partial = true; out.selected = true; }
    return out;
  }

  // Presentation and embedded image bytes can change as the page remounts a message.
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
