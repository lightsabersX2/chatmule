/*
 * Popup. Reads the chat from the active tab with chrome.scripting, then builds
 * every file here, in the browser. Files are saved with a normal download link
 * made from a Blob, so no "downloads" permission is needed.
 *
 * Opening the popup only reads what the page has already loaded: it never
 * scrolls. The whole chat is read when you press "Load the whole chat", and
 * that read stops when you press Stop, close the popup, scroll the page
 * yourself or press Escape on it.
 */
(function () {
  'use strict';
  var CE = globalThis.ChatExport;
  var FILES = [
    'src/core/render.js', 'src/core/dom.js', 'src/sites/registry.js',
    'src/sites/chatgpt.js', 'src/sites/claude.js', 'src/sites/gemini.js', 'src/sites/grok.js', 'src/sites/google-ai.js',
    'src/inject.js'
  ];
  var statusEl = document.getElementById('status');
  var titleEl = document.getElementById('title');
  var buttons = document.getElementById('buttons');
  var choose = document.getElementById('choose');
  var chooseToggle = document.getElementById('chooseToggle');
  var picker = document.getElementById('picker');
  var list = document.getElementById('list');
  var settings = CE.settings.defaults();
  var chosen = null; // null = every message; otherwise the indexes that are ticked
  var whole = document.getElementById('whole');
  var loadBtn = document.getElementById('load');
  var model = null;
  var tabId = null;
  var loading = false;
  var progressEl = document.getElementById('progress');
  var elapsedEl = document.getElementById('elapsed');
  var partialNote = document.getElementById('partialNote');
  var progress = null;
  var ticker = null;
  var STALL = 20000;

  // While the whole chat is read, the popup says what is happening every second,
  // so a pause in the page's loading never looks like a frozen popup.
  function tell() {
    if (!progress) return;
    var now = Date.now(), n = progress.turns, site = (model && model.siteName) || 'The chat site';
    var secs = Math.round((now - progress.started) / 1000);
    var quiet = now - progress.changed;
    var text;
    if (quiet >= STALL) text = 'Nothing new for ' + Math.round(quiet / 1000) + ' seconds. Press Stop to keep ' + count(n) + ', or reload the tab and try again.';
    else if (!n) text = 'Starting to read the whole chat…';
    else if (progress.phase === 'checking') text = 'Found ' + count(n) + '. Checking that nothing more is coming…';
    else if (progress.phase === 'scrolling') text = 'Scrolling through the chat: ' + count(n) + ' so far.';
    else text = site + ' is loading older messages: ' + count(n) + ' so far.';
    say(text);
    elapsedEl.textContent = secs + ' s. Stop keeps what has been read.';
  }
  function count(n) { return n + ' message' + (n === 1 ? '' : 's'); }
  function busy(on) {
    loading = on;
    loadBtn.textContent = on ? 'Stop' : 'Load the whole chat';
    progressEl.hidden = !on;
    partialNote.hidden = !on;
    whole.querySelector('.hint').hidden = on;
    buttons.classList.toggle('reading', on);
    if (ticker) { clearInterval(ticker); ticker = null; }
    if (on) {
      progress = { started: Date.now(), changed: Date.now(), turns: 0, phase: null };
      ticker = setInterval(tell, 1000);
      tell();
    } else progress = null;
  }

  // While the page reads the whole chat it pings this popup and waits for the
  // answer. When the popup closes the answers stop, and the page stops scrolling.
  // The port is named after this popup, so another open page of the extension stays silent.
  var me = Array.prototype.map.call(crypto.getRandomValues(new Uint8Array(8)), function (b) { return b.toString(16); }).join('');
  chrome.runtime.onConnect.addListener(function (port) {
    if (port.name !== 'chatmule:' + me) return;
    port.onMessage.addListener(function (msg) {
      try { port.postMessage({ here: true }); } catch (e) { /* page finished */ }
      if (msg && msg.capture) {
        // The page asks for a screenshot of its tab, to cut out pictures it cannot copy itself.
        shot().then(function (url) { try { port.postMessage({ captured: msg.capture, url: url }); } catch (e) { /* page finished */ } });
        return;
      }
      if (loading && msg && msg.turns) {
        if (msg.turns !== progress.turns) progress.changed = Date.now();
        progress.turns = msg.turns;
        progress.phase = msg.phase || progress.phase;
        tell();
      }
    });
  });

  function shot() {
    return chrome.tabs.get(tabId).then(function (tab) {
      return tab.active ? chrome.tabs.captureVisibleTab(tab.windowId, { format: 'jpeg', quality: 92 }) : null;
    }).then(function (url) { return url || null; }, function () { return null; });
  }

  function run(mode) {
    return chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: function (m, owner) { return globalThis.ChatExport.run(m, owner); },
      args: [mode, me]
    }).then(function (res) { return res && res[0] && res[0].result; });
  }

  function show(out, note) {
    model = out.model;
    chosen = null; // a new read replaces the list, so the ticks start over
    var n = model.turns.length;
    titleEl.textContent = model.title;
    say(n + ' message' + (n === 1 ? '' : 's') + ' found' + note);
    buttons.hidden = false;
    choose.hidden = false;
    countChosen();
    if (!picker.hidden) fillList();
  }

  function loadWhole() {
    if (loading) {
      // Stop: the page returns what it has read, and the pending run() below resolves.
      chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: function () { if (globalThis.ChatExport && globalThis.ChatExport.cancel) globalThis.ChatExport.cancel(); }
      });
      return;
    }
    busy(true);
    run('all').then(function (out) {
      busy(false);
      if (!out || !out.ok) { say((out && out.error) || 'The whole chat could not be read.', true); return; }
      if (out.model.partial) show(out, '. Stopped early, so older messages may be missing.');
      else { show(out, '. This is the whole chat.'); whole.hidden = true; keep(out.model); }
    }, function () {
      busy(false);
      say('The whole chat could not be read.', true);
    });
  }
  loadBtn.addEventListener('click', loadWhole);

  // A whole read is kept in the browser's session memory (on this computer, gone when the
  // browser closes), so closing and reopening the popup does not throw it away.
  function sameEnd(a, b) {
    var x = a.turns[a.turns.length - 1], y = b.turns[b.turns.length - 1];
    return !!x && !!y && x.role === y.role && JSON.stringify(x.blocks) === JSON.stringify(y.blocks);
  }
  function keep(m) {
    try { chrome.storage.session.set({ whole: { url: m.url, at: Date.now(), model: m } }).catch(function () {}); } catch (e) { /* too large: not kept */ }
  }
  function kept(visible) {
    return chrome.storage.session.get('whole').then(function (r) {
      var w = r && r.whole;
      if (!w || !w.model || w.url !== visible.url || Date.now() - w.at > 3600000) return null;
      if (w.model.turns.length <= visible.turns.length || !sameEnd(w.model, visible)) return null;
      return w;
    }, function () { return null; });
  }

  function say(text, isError) {
    statusEl.textContent = text;
    statusEl.className = 'status' + (isError ? ' error' : '');
  }

  function save(text, name, type) {
    var url = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
    say('Saved ' + name + ' to your Downloads folder.');
  }

  // The chat to export: every message, or only the ticked ones.
  function current() {
    return chosen ? CE.format.pick(model, chosen) : model;
  }

  // Puts the note on the clipboard and asks Obsidian to make a note from it.
  // The clipboard carries the text because a long chat does not fit in a link.
  function toObsidian(m, o) {
    var vault = (settings.obsidianVault || '').trim();
    var folder = (settings.obsidianFolder || '').trim().replace(/^\/+|\/+$/g, '');
    if (!vault) { say('Set the vault name in Settings first.', true); return; }
    var F = CE.format;
    var file = (folder ? folder + '/' : '') + F.obsidianName(m, o);
    var url = 'obsidian://new?vault=' + encodeURIComponent(vault) + '&file=' + encodeURIComponent(file) + '&clipboard';
    navigator.clipboard.writeText(F.obsidian(m, o)).then(function () {
      var a = document.createElement('a');
      a.href = url;
      document.body.appendChild(a);
      a.click();
      a.remove();
      say('Sent to Obsidian as "' + file + '". If nothing opened, Obsidian is not installed or the vault name is wrong.');
    }, function () { say('The browser did not allow copying, so Obsidian got nothing. Use Markdown instead.', true); });
  }

  function act(action) {
    var F = CE.format, m = current(), o = settings;
    if (!m.turns.length) { say('No messages are selected. Tick at least one.', true); return; }
    if (action === 'markdown') save(F.markdown(m, o), F.filename(m, 'md', o), 'text/markdown');
    else if (action === 'json') save(F.json(m, o), F.filename(m, 'json', o), 'application/json');
    else if (action === 'text') save(F.text(m, o), F.filename(m, 'txt', o), 'text/plain');
    else if (action === 'html') save(F.html(m, o), F.filename(m, 'html', o), 'text/html');
    else if (action === 'obsidian') toObsidian(m, o);
    else if (action === 'copy') {
      navigator.clipboard.writeText(F.markdown(m, o)).then(
        function () { say('Markdown copied to the clipboard.'); },
        function () { say('The browser did not allow copying. Use Markdown instead.', true); }
      );
    } else if (action === 'pdf') {
      chrome.storage.session.set({ export: m }).then(function () {
        return chrome.tabs.create({ url: chrome.runtime.getURL('viewer/viewer.html') });
      }).then(function () { window.close(); }, function () {
        say('The chat is too large to hand to the print page. Save it as a web page and print that file.', true);
      });
    }
  }

  /* Choosing messages */

  function countChosen() {
    var n = chosen ? chosen.length : model.turns.length;
    chooseToggle.textContent = chosen
      ? 'Choose messages: ' + n + ' of ' + model.turns.length + ' selected'
      : 'Choose messages';
  }

  function readTicks() {
    var boxes = list.querySelectorAll('input');
    var on = [];
    Array.prototype.forEach.call(boxes, function (b, i) { if (b.checked) on.push(i); });
    chosen = on.length === boxes.length ? null : on;
    countChosen();
  }

  function fillList() {
    list.textContent = '';
    model.turns.forEach(function (t, i) {
      var li = document.createElement('li');
      var label = document.createElement('label');
      var box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = !chosen || chosen.indexOf(i) !== -1;
      var who = document.createElement('span');
      who.className = 'who';
      who.textContent = t.role === 'user' ? (settings.yourName || 'You') : (model.partyName || model.siteName);
      var what = document.createElement('span');
      what.className = 'what';
      what.textContent = CE.format.preview(t) || '(no text)';
      label.appendChild(box); label.appendChild(who); label.appendChild(what);
      li.appendChild(label);
      list.appendChild(li);
    });
  }

  chooseToggle.addEventListener('click', function () {
    var open = picker.hidden;
    if (open) fillList();
    picker.hidden = !open;
    chooseToggle.setAttribute('aria-expanded', String(open));
  });
  list.addEventListener('change', readTicks);
  document.getElementById('all').addEventListener('click', function () {
    Array.prototype.forEach.call(list.querySelectorAll('input'), function (b) { b.checked = true; });
    readTicks();
  });
  document.getElementById('none').addEventListener('click', function () {
    Array.prototype.forEach.call(list.querySelectorAll('input'), function (b) { b.checked = false; });
    readTicks();
  });
  document.getElementById('settings').addEventListener('click', function () { chrome.runtime.openOptionsPage(); });

  buttons.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b && model) act(b.getAttribute('data-action'));
  });

  function fail(text) {
    titleEl.textContent = 'This tab cannot be exported';
    say(text, true);
  }

  async function start() {
    try {
      var param = new URLSearchParams(location.search).get('tab'); // used by the automated test only
      if (param) tabId = parseInt(param, 10);
      else tabId = (await chrome.tabs.query({ active: true, currentWindow: true }))[0].id;
      settings = await CE.settings.load();
      await chrome.scripting.executeScript({ target: { tabId: tabId }, files: FILES });
      var out = await run('visible');
      if (!out) { fail('The tab did not return a chat.'); return; }
      if (!out.ok) { fail(out.error); return; }
      show(out, out.canLoadMore ? ' on the page so far.' : '.');
      whole.hidden = !out.canLoadMore;
      var w = out.canLoadMore ? await kept(out.model) : null;
      if (w) {
        var min = Math.round((Date.now() - w.at) / 60000);
        show({ model: w.model }, '. This is the whole chat, read ' + (min < 1 ? 'just now' : min + ' min ago') + '.');
        return;
      }
      if (out.canLoadMore && settings.readWhole) loadWhole(); // your own choice in Settings
    } catch (err) {
      fail('Open a chat on chatgpt.com, claude.ai, gemini.google.com, grok.com or google.com (AI Mode) and try again.');
    }
  }
  start();
})();
