/*
 * Chatmule - rendered page (DOM) to block model.
 *
 * Reads the elements that the chat page has already drawn. It makes no
 * requests. It works on a clone, so the page itself is never changed.
 *
 * ChatGPT draws cards, calculators and charts as a tree of elements marked
 * data-d-component (seen on the live site 2026-11-26): card, box, row, grid,
 * caption, slider, table, and charts as <img data-d-component="svg"> holding
 * an SVG in a data: address. Those are read here as follows:
 *   chart   -> figure block (the SVG itself, cleaned, plus the words in it)
 *   slider  -> a line with its current value and range
 *   bar     -> bar block with its length in per cent
 *   row     -> one line, "label: value"
 *   card / bordered box -> quote block, so the grouping stays visible
 *   caption -> its own line in italics
 */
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

  // A picture the page has already loaded is copied from the page into a data:
  // address through a canvas. Nothing is requested. If the browser refuses
  // (a picture from another site without permission), the picture stays a link.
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

  // Looks at the real pictures in an element before it is cloned.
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

  // One picture as a node. The link is kept for web pictures; blob: and data: pictures have none.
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

  // A chart drawn as an SVG inside a data: address. Returns the cleaned SVG as a new
  // data: address plus the words written in it, or null when it is not a usable SVG.
  // Nothing is fetched: the picture is already in the page.
  // bg: the colour the chart was drawn on. ChatGPT draws charts with see-through boxes and
  // text in the page's text colour, so a dark-mode chart needs its dark ground to stay readable.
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
    // Keep drawing elements only. As a picture an SVG cannot run code or load anything, this is a second lock.
    Array.prototype.forEach.call(svgDoc.querySelectorAll('script,style,foreignObject,iframe,image,animate,animateMotion,animateTransform,set,use'), function (n) { n.remove(); });
    Array.prototype.forEach.call(svgDoc.querySelectorAll('a'), function (el) { el.replaceWith.apply(el, Array.from(el.childNodes)); });
    Array.prototype.forEach.call(svgDoc.querySelectorAll('*'), function (el) {
      Array.prototype.slice.call(el.attributes).forEach(function (at) {
        var name = at.name.toLowerCase();
        var link = name === 'href' || name === 'xlink:href';
        // event handlers go; links and url() may only point inside the picture itself (#id)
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

  // A card, a bordered box or a box with its own background is copied as a small piece of HTML
  // with the colours and layout the page gave it, so the export looks like the chat. Only
  // listed style properties are copied, and every tag, attribute and value is checked again here.
  // The Markdown, text and JSON formats keep using the plain blocks.
  var MAX_WIDGET = 200000, MAX_NODES = 900;
  var SIDES = ['top', 'right', 'bottom', 'left'];
  var CORNERS = ['top-left', 'top-right', 'bottom-right', 'bottom-left'];
  var OWN = ['display', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'align-content', 'align-self',
    'flex-grow', 'flex-shrink', 'flex-basis', 'row-gap', 'column-gap', 'grid-template-columns', 'grid-template-rows',
    'grid-column-start', 'grid-column-end', 'grid-row-start', 'grid-row-end', 'grid-auto-flow', 'justify-items',
    'justify-self', 'box-sizing', 'background-color', 'background-clip', 'opacity', 'vertical-align', 'min-width', 'max-width',
    'overflow-x', 'overflow-y', 'text-overflow', 'overflow-wrap', 'word-break'];
  // The value each property has when the page set nothing; those are left out.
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

  // Columns the page measured in pixels become shares of the width, so the card can be narrower
  // or wider than it was in the chat and still keep its boxes side by side.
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
        // a bar or a line: its width as a share of the box it sits in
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

  // An icon drawn in the page as a small SVG is copied as the same drawing: only plain shapes,
  // only listed attributes, and every value checked. Anything else (links to other files,
  // scripts, text, pictures) makes the icon be left out.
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

  // Returns { html, bg, fg, font, w } for one live element, or null when it is too big or unusable.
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

  // The first opaque background behind el, else the page's, else white.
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

  // Marks charts, sliders and bars in the clone. Sizes and slider values are read from the
  // live elements, because a clone has no layout. Both trees have the same shape at this point.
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
    // Only the outermost card or box is copied; the ones inside it come along with it.
    var win = doc.defaultView;
    // Cards the page lays out side by side (a grid or a row of cards) are copied together
    // with that grid or row, so they stay side by side.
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

  // "10" and "h" drawn as two bold pieces side by side are one value: join them with a space.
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

  // A row of "label   value" becomes one line. Returns null when it is not that simple.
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

  // Handles one data-d-component element. Returns true when it was dealt with here.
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
    // no space next to a line break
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

  // A div that holds one code block plus a short language label (Claude, Gemini).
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

  // Icons that carry meaning (a tick, a cross, an arrow) become a character, so a table of
  // ticks or a row of boxes joined by arrows still reads right in Markdown, text and tables.
  // Known by the first numbers of the drawing, or by the page's own success and danger colours.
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

  // A source chip (a small site icon, the source's name and "+1" for more sources) opens a
  // list on the page and holds no link itself. It is kept as the name in brackets, in the
  // sentence it belongs to; the site icon is left out.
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

  // A text the assistant wrote as a separate document (a prompt to hand over, a draft) sits in
  // its own box with a label above it. The label and the box are kept as one "doc" block.
  function markDocs(clone) {
    Array.prototype.forEach.call(clone.querySelectorAll('[data-markdown-copy-content]'), function (body) {
      // the label sits in a header just before the text, or before one of the boxes around it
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

  // Converts one rendered message element into blocks.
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

  // A message the user typed: kept exactly as typed (line breaks included).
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
