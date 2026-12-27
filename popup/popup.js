(function () {
  'use strict';
  var CE = globalThis.ChatExport;
  var FILES = [
    'src/core/render.js', 'src/core/dom.js', 'src/sites/registry.js',
    'src/sites/chatgpt.js', 'src/sites/claude.js', 'src/sites/gemini.js', 'src/sites/grok.js', 'src/sites/google-ai.js',
    'src/inject.js'
  ];
  var $ = function (id) { return document.getElementById(id); };
  var statusEl = $('status'), notice = $('notice'), buttons = $('buttons'), picker = $('picker'), list = $('list');
  var settings, tabId, documentId, url, witness, model, stateKey, anchor = [], ids = [], savedIds = null;
  var restoreMismatch = false;
  var chosen = null, stopped = false, loading = false, canLoadMore = false, read, checking = false;
  var pdf = new Map();

  function count(n) { return n + ' message' + (n === 1 ? '' : 's'); }
  function say(text) { notice.textContent = text; }
  function update() {
    var n = chosen ? chosen.size : model.turns.length;
    $('chooseToggle').textContent = chosen ? n + ' of ' + model.turns.length + ' selected' : 'Choose messages';
    statusEl.textContent = count(model.turns.length) + ' found. ' + CE.format.coverage(model) + '.';
    $('whole').hidden = !canLoadMore;
    $('total').hidden = model.siteId !== 'chatgpt' || !canLoadMore;
    $('load').textContent = loading ? 'Stop' : needsRetry() ? 'Retry reading' : 'Load older messages';
    $('load').disabled = !!(read && read.stop);
    buttons.querySelectorAll('button').forEach(function (b) { b.disabled = !n || checking; });
    var unavailable = savedIds ? savedIds.filter(function (id) { return !ids.includes(id); }).length : 0;
    var stateMessage = '';
    if (unavailable) {
      stateMessage = unavailable + ' of ' + savedIds.length + ' saved selections could not be restored in this view. Only checked messages will be exported.';
    } else if (restoreMismatch) {
      stateMessage = 'The previous selection could not be matched. Choose messages again.';
    } else if (anchor.includes(null)) {
      stateMessage = 'Message choices are available while this popup is open.';
    }
    $('selectionStatus').textContent = stateMessage;
    if (!n && !unavailable) say('Select a message to export.');
  }

  function needsRetry() {
    return model.coverage === 'stopped' || model.coverage === 'interrupted' || model.coverage === 'limited' || stopped;
  }

  function showReadStatus() {
    var available = chosen ? chosen.size : model.turns.length;
    say(needsRetry() && available ? 'You can export ' + count(available) + '.' : '');
  }

  async function digest(text) {
    var bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(bytes), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }

  async function identities(m) {
    var result = await Promise.all(m.turns.map(function (turn) {
      var identity = CE.turnIdentity(turn);
      return identity && digest(identity);
    }));
    var counts = new Map();
    result.forEach(function (id) { counts.set(id, (counts.get(id) || 0) + 1); });
    return result.map(function (id) { return id && counts.get(id) === 1 ? id : null; });
  }

  function matchesSavedView(saved, current) {
    var offset = current.indexOf(saved[0]);
    return offset !== -1 && saved.length > 0 && !current.includes(null) &&
      saved.every(function (id, i) { return id === current[offset + i]; });
  }

  function writeState() {
    if (!stateKey || !anchor.length || anchor.includes(null)) return;
    var state = { anchor: anchor, selected: savedIds, stopped: stopped, expanded: !picker.hidden, at: Date.now() };
    var value = {};
    value[stateKey] = state;
    chrome.storage.session.set(value).catch(function () {});
  }

  function restoreSelection() {
    var selected = new Set(savedIds);
    chosen = savedIds === null ? null : new Set(ids.flatMap(function (id, i) { return id && selected.has(id) ? [i] : []; }));
  }

  function fillList() {
    if (picker.hidden) return;
    list.replaceChildren();
    model.turns.forEach(function (turn, i) {
      var row = document.createElement('li'), label = document.createElement('label');
      var box = document.createElement('input'), speaker = document.createElement('span'), text = document.createElement('span');
      box.type = 'checkbox';
      box.checked = chosen === null || chosen.has(i);
      speaker.className = 'who';
      speaker.textContent = turn.role === 'user' ? settings.yourName || 'You' : model.partyName || model.siteName;
      text.className = 'what';
      text.textContent = CE.format.preview(turn) || '(no text)';
      label.append(box, speaker, text);
      row.append(label);
      list.append(row);
    });
    $('moreMessages').hidden = list.scrollHeight <= list.clientHeight;
  }

  function setExpanded(expanded) {
    picker.hidden = !expanded;
    $('chooseToggle').setAttribute('aria-expanded', String(expanded));
    fillList();
  }

  function selectionChanged() {
    restoreMismatch = false;
    var boxes = Array.from(list.querySelectorAll('input'));
    chosen = new Set(boxes.flatMap(function (box, i) { return box.checked ? [i] : []; }));
    var visible = new Set(ids);
    savedIds = (savedIds || []).filter(function (id) { return !visible.has(id); })
      .concat(Array.from(chosen, function (i) { return ids[i]; }).filter(Boolean));
    say('');
    writeState();
    update();
  }

  function fail(text) {
    model = null;
    $('title').textContent = 'This chat could not be read';
    statusEl.textContent = text;
    $('total').hidden = true;
    say('');
    $('whole').hidden = true;
    $('choose').hidden = true;
    buttons.hidden = true;
  }

  async function execute(func, args) {
    var result = await chrome.scripting.executeScript({ target: { tabId: tabId, documentIds: [documentId] }, func: func, args: args });
    return result[0] && result[0].result;
  }

  function run(mode, owner) {
    return execute(function (m, id, pictures, expected, stamp) {
      return globalThis.ChatExport.run(m, id, pictures, expected, stamp);
    }, [mode, owner, settings.pictures, url || null, witness || null]);
  }

  function senderIsChat(sender) {
    return sender && sender.id === chrome.runtime.id && sender.tab && sender.tab.id === tabId &&
      sender.frameId === 0 && sender.documentId === documentId && sender.url === url;
  }

  chrome.runtime.onConnect.addListener(function (port) {
    var job = read;
    if (!job || job.port || port.name !== 'chatmule:' + job.id || !senderIsChat(port.sender)) return;
    job.port = port;
    port.onMessage.addListener(function (message) {
      if (read !== job || !message) return;
      var progress = Number.isInteger(message.turns) && message.turns >= 0 && message.turns <= 2000 &&
        ['checking', 'loading', 'scrolling'].includes(message.phase);
      if (message.ping !== true && !progress) return;
      try { port.postMessage({ here: true, stop: job.stop }); } catch (e) { return; }
      if (progress && !job.stop) say('Reading older messages. ' + count(message.turns) + ' found');
    });
  });

  async function loadOlder() {
    if (loading) {
      stopped = true;
      read.stop = true;
      writeState();
      update();
      say('Stopping the read…');
      return;
    }
    var job = { id: crypto.randomUUID(), port: null, stop: false };
    read = job;
    loading = true;
    stopped = true;
    writeState();
    update();
    say('Reading older messages…');
    try {
      var out = await run('all', job.id);
      if (!out || !out.ok) { fail(out && out.error || 'Reopen Chatmule to read this conversation again.'); return; }
      var nextIds = await identities(out.model);
      witness = out.witness;
      if (anchor.length && !anchor.includes(null) && !anchor.every(function (id) { return nextIds.includes(id); })) {
        if (['stopped', 'limited', 'interrupted'].includes(out.model.coverage)) {
          model.coverage = out.model.coverage;
          stopped = job.stop || model.coverage === 'stopped';
          showReadStatus();
          writeState();
          return;
        }
        fail('The conversation changed. Reopen Chatmule to read it again.');
        return;
      }
      if (chosen && Array.from(chosen).some(function (i) { return !ids[i] || !nextIds.includes(ids[i]); })) {
        say('Message identities could not be matched. The previous selection is still shown.');
        return;
      }
      model = out.model;
      ids = nextIds;
      restoreSelection();
      fillList();
      canLoadMore = out.canLoadMore;
      stopped = job.stop || model.coverage === 'stopped';
      if (out.pending) say('The messages on screen don’t match the export. Try reading the chat again.');
      else showReadStatus();
      writeState();
    } catch (e) {
      model.coverage = 'interrupted';
      showReadStatus();
    } finally {
      read = null;
      loading = false;
      if (model) update();
    }
  }

  function download(text, name, type) {
    var address = URL.createObjectURL(new Blob([text], { type: type + ';charset=utf-8' }));
    var link = document.createElement('a');
    link.href = address;
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(address); }, 10000);
    say('Download requested. Check your browser for ' + name + '.');
  }

  async function toObsidian(m) {
    var vault = settings.obsidianVault.trim();
    var folder = settings.obsidianFolder.trim().replace(/^\/+|\/+$/g, '');
    if (!vault) { say('Set the vault name in Settings first.'); return; }
    var file = (folder ? folder + '/' : '') + CE.format.obsidianName(m, settings);
    await navigator.clipboard.writeText(CE.format.obsidian(m, settings));
    var link = document.createElement('a');
    link.href = 'obsidian://new?vault=' + encodeURIComponent(vault) + '&file=' + encodeURIComponent(file) + '&clipboard';
    document.body.append(link);
    link.click();
    link.remove();
    say('Obsidian was asked to create a note. Check your vault. The note text is on your clipboard.');
  }

  function printView(m) {
    var id = crypto.randomUUID();
    var address = chrome.runtime.getURL('viewer/viewer.html#' + id);
    var job = { model: m, address: address };
    pdf.set(id, job);
    job.tab = chrome.tabs.create({ url: address, active: false });
    job.timeout = setTimeout(function () {
      pdf.delete(id);
      job.tab.then(function (tab) { return chrome.tabs.remove(tab.id); }).catch(function () {});
      say('The print preview did not open. Try again.');
    }, 10000);
    job.tab.catch(function () {
      clearTimeout(job.timeout);
      pdf.delete(id);
      say('The browser could not open the print preview.');
    });
    say('Opening the print preview…');
  }

  chrome.runtime.onMessage.addListener(function (message, sender, respond) {
    var job = message && typeof message.pdf === 'string' && pdf.get(message.pdf);
    if (!job || sender.id !== chrome.runtime.id || sender.frameId !== 0 || !sender.tab || sender.url !== job.address) return;
    job.tab.then(function (tab) {
      if (pdf.get(message.pdf) !== job || sender.tab.id !== tab.id) { respond(null); return; }
      pdf.delete(message.pdf);
      clearTimeout(job.timeout);
      respond({ model: job.model, settings: settings });
    }, function () { respond(null); });
    return true;
  });

  async function act(action) {
    var f = CE.format;
    if (!model || (chosen && !chosen.size) || checking) return;
    checking = true;
    update();
    try {
      var capture = loading && await run('checkpoint', read.id);
      if (!capture && loading) {
        say('Chatmule could not match the messages on screen yet. Try again when the read stops.');
        return;
      }
      var source = capture && capture.model || model;
      if (!capture) {
        var valid = await run('validate', null);
        if (valid && valid.pending) {
          say('The messages on screen don’t match the export. Try reading the chat again.');
          return;
        }
        if (!valid || !valid.ok) { fail('The conversation changed. Reopen Chatmule to read it again.'); return; }
      }
      var selection = chosen && Array.from(chosen);
      if (selection && capture) {
        var selectedIds = new Set(selection.map(function (i) { return ids[i]; }).filter(Boolean));
        var currentIds = await identities(source);
        selection = currentIds.flatMap(function (id, i) { return id && selectedIds.has(id) ? [i] : []; });
        if (selection.length !== chosen.size) { say('Chatmule could not match the selected messages.'); return; }
      }
      var m = selection ? f.pick(source, selection) : source;
      if (action === 'markdown') download(f.markdown(m, settings), f.filename(m, 'md', settings), 'text/markdown');
      else if (action === 'json') download(f.json(m, settings), f.filename(m, 'json', settings), 'application/json');
      else if (action === 'text') download(f.text(m, settings), f.filename(m, 'txt', settings), 'text/plain');
      else if (action === 'html') download(f.html(m, settings), f.filename(m, 'html', settings), 'text/html');
      else if (action === 'obsidian') await toObsidian(m);
      else if (action === 'copy') {
        await navigator.clipboard.writeText(f.markdown(m, settings));
        say('Markdown copied to the clipboard.');
      } else if (action === 'pdf') printView(m);
    } catch (e) {
      say('The export could not be started. Check the conversation and try again.');
    } finally {
      checking = false;
      if (model) update();
    }
  }

  $('load').addEventListener('click', loadOlder);
  $('chooseToggle').addEventListener('click', function () { setExpanded(picker.hidden); writeState(); });
  $('all').addEventListener('click', function () {
    restoreMismatch = false;
    chosen = savedIds = null;
    say('');
    fillList();
    update();
    writeState();
  });
  $('none').addEventListener('click', function () {
    list.querySelectorAll('input').forEach(function (box) { box.checked = false; });
    savedIds = [];
    selectionChanged();
  });
  $('reset').addEventListener('click', function () {
    restoreMismatch = false;
    savedIds = chosen = null;
    stopped = false;
    setExpanded(false);
    if (stateKey) chrome.storage.session.remove(stateKey).catch(function () {});
    say('Saved choices cleared.');
    update();
  });
  list.addEventListener('change', selectionChanged);
  $('settings').addEventListener('click', function () { chrome.runtime.openOptionsPage(); });
  buttons.addEventListener('click', function (e) {
    var button = e.target.closest('button');
    if (button && !button.disabled) act(button.dataset.action);
  });

  async function start() {
    $('version').textContent = 'v' + chrome.runtime.getManifest().version;
    chrome.storage.session.remove(['whole', 'export']).catch(function () {});
    try {
      var tab = (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
      tabId = tab.id;
      settings = await CE.settings.load();
      var installed = await chrome.scripting.executeScript({
        target: { tabId: tabId },
        func: function () { return !!globalThis.ChatExport?.hasPopupReader; }
      });
      documentId = installed[0].documentId;
      if (!installed[0].result) {
        await chrome.scripting.executeScript({ target: { tabId: tabId, documentIds: [documentId] }, files: FILES });
      }
      var out = await run('visible', null);
      if (!out || !out.ok) { fail(out && out.error || 'Open a supported chat and try again.'); return; }
      model = out.model;
      url = model.url;
      witness = out.witness;
      ids = await identities(model);
      anchor = ids;
      stateKey = 'interaction:' + tabId + ':' + documentId + ':' + await digest(url);
      var entries = await chrome.storage.session.get(null);
      var stored = entries[stateKey];
      var now = Date.now();
      var older = Object.keys(entries).filter(function (key) { return key.startsWith('interaction:') && key !== stateKey; })
        .sort(function (a, b) { return (entries[b].at || 0) - (entries[a].at || 0); });
      var expired = older.filter(function (key, i) { return i >= 31 || now - entries[key].at > 86400000; });
      if (stored && now - stored.at > 86400000) { expired.push(stateKey); stored = null; }
      if (expired.length) chrome.storage.session.remove(expired).catch(function () {});
      if (stored && Array.isArray(stored.anchor) && matchesSavedView(stored.anchor, anchor) &&
          (stored.selected === null || Array.isArray(stored.selected))) {
        savedIds = stored.selected;
        stopped = stored.stopped === true;
        restoreSelection();
        setExpanded(stored.expanded === true);
      } else if (stored && Array.isArray(stored.selected)) {
        restoreMismatch = true;
        chosen = new Set();
        setExpanded(true);
      }
      canLoadMore = out.canLoadMore;
      $('title').textContent = model.title;
      $('choose').hidden = false;
      buttons.hidden = false;
      showReadStatus();
      update();
    } catch (e) {
      fail('Open a chat on ChatGPT, Claude, Gemini, Grok or Google AI Mode and try again.');
    }
  }
  start();
})();
