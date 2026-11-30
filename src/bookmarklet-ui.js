/*
 * Bookmarklet front end (Brave on Android, or any browser without extensions).
 * Draws a small panel on the chat page. It builds only with createElement and
 * textContent, so it also works where the site enforces Trusted Types.
 */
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
  panel.appendChild(el('div', 'font-weight:600;margin-bottom:6px', 'Chatmule'));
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
    say('Saved ' + name + '.');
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

  // The format buttons always use the newest read (the page so far, or the whole chat).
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
    say(model.siteName + ': ' + n + ' message' + (n === 1 ? '' : 's') + ' found' + note);
    formats();
  }

  // Opening the panel never scrolls. It reads what the page has loaded.
  var first;
  try { first = CE.extractConversation(document, location); } catch (e) { first = { ok: false, error: 'This page could not be read.' }; }
  if (!first.ok) { say(first.error); return; }
  show(first, first.canLoadMore ? ' on the page so far.' : '.');
  if (!first.canLoadMore) return;

  var loading = false;
  var loadBtn;
  button('Load the whole chat (scrolls the page)', function () {
    if (loading) { if (CE.cancel) CE.cancel(); return; }
    loading = true;
    loadBtn.textContent = 'Stop';
    CE.extractConversationAsync(document, location, {
      onProgress: function (n) { if (loading) say('Reading the whole chat: ' + n + ' exchanges so far. Press Stop to keep what has been read.'); }
    }).then(function (res) {
      loading = false;
      loadBtn.textContent = 'Load the whole chat (scrolls the page)';
      if (!res.ok) { say(res.error); return; }
      if (res.model.partial) show(res, '. Stopped early, so older messages may be missing.');
      else { show(res, '. This is the whole chat.'); loadBtn.remove(); }
    }, function () {
      loading = false;
      loadBtn.textContent = 'Load the whole chat (scrolls the page)';
      say('The whole chat could not be read.');
    });
  }, top);
  loadBtn = top.lastChild;
})(globalThis);
