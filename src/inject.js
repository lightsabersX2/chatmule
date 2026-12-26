/*
 * Entry point. Runs inside the chat tab after the core and site files.
 * Returns the conversation as plain data. It makes no requests.
 *
 * Nothing here scrolls the page unless the whole chat is asked for
 * (extractConversationAsync). That read can be stopped at any time: with
 * ChatExport.cancel(), by closing the popup, or by scrolling or pressing
 * Escape on the page. A stopped read returns what it has, marked partial.
 *
 */
(function (root) {
  'use strict';
  var CE = root.ChatExport;

  CE.sites = CE.sites || [];
  // (registerSite is defined in sites/registry.js and always loaded first)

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

  // Turns use site identifiers where the page exposes them. Adjacent fragments
  // belonging to one visible message keep the original rendering behavior.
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
      if (last && last.role === it.role && !it.separate) {
        Array.prototype.push.apply(last.blocks, blocks);
        if (last.keys && it.key) last.keys.push(it.key);
        else delete last.keys;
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
    // Inspect the tree before cloning, reading innerText, or walking it recursively.
    if (!it.el || !CE.dom.fitsMessage(it.el)) return null;
    return it.plain ? CE.dom.userBlocks(it.el, doc) : CE.dom.domToBlocks(it.el, doc);
  }

  CE.extractConversation = function (doc, loc, pictures) {
    CE.dom.resetPictures(pictures !== false);
    try {
      var site = CE.findSite(loc.hostname, loc);
      if (!site) return noSite();
      var found = site.extract(doc);
      var res = finish(site, found, found.items, doc, loc);
      res.canLoadMore = !!(site.scroller && site.scroller(doc));
      return res;
    } finally { CE.dom.resetPictures(); }
  };

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function resourceCount(win) {
    return win && win.performance && win.performance.getEntriesByType ? win.performance.getEntriesByType('resource').length : 0;
  }
  function stepSize(h) { return Math.max(240, Math.round(h * 0.7)); }

  // Like extractConversation, but for sites that only keep the turns near the
  // viewport in the page (ChatGPT): scrolls the chat to the top in small steps,
  // reads every turn as it appears, then puts the scroll position back.
  // opts.onProgress(turnCount, phase) is optional; phase is 'loading', 'checking' or 'scrolling'. It makes no requests.
  CE.extractConversationAsync = function (doc, loc, opts) {
    opts = opts || {};
    var site = CE.findSite(loc.hostname, loc);
    if (!site) return Promise.resolve(noSite());

    // One whole-chat read per page at a time: a new one first stops the old one and waits for it.
    CE.runs = CE.runs || new WeakMap();
    CE.live = CE.live || [];
    var running = CE.runs.get(doc);
    if (running) {
      var again = function () { return CE.extractConversationAsync(doc, loc, opts); };
      running.state.cancelled = true;
      return running.promise.then(again, again);
    }

    CE.dom.resetPictures(opts.pictures !== false);
    var href = loc.href;
    var view = doc.defaultView;
    var liveHref = view && view.location.href;
    function sameConversation() {
      return loc.href === href && (!view || view.location.href === liveHref);
    }
    // Stopping. byUser means the person took over the page, so the scroll position is left alone.
    var state = { cancelled: false, byUser: false };
    function cancelled() { return state.cancelled || !sameConversation() || !!(opts.isCancelled && opts.isCancelled()); }
    CE.live.push(state);
    CE.cancel = function () { CE.live.forEach(function (st) { st.cancelled = true; }); };
    var win = doc.defaultView;
    function onUser(e) {
      if (e.type === 'keydown' && e.key !== 'Escape') return;
      state.cancelled = true;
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
      if (!sameConversation()) return changed();
      if (res && res.ok && state.byUser) res.viewportMoved = true;
      return res;
    }
    listen(true);
    var result;

    function report(model, phase) {
      if (!opts.onProgress || !model) return;
      var combined = combineReads(opts.previous, model);
      opts.onProgress((combined || opts.previous || model).turns.length, phase);
    }

    // Way 1 (site.expand): no scrolling. The chat window is made very tall for a moment, so the
    // page itself draws every message at once; they are read and the window is put back.
    // Resolves to null when the page did not draw more messages, and then way 2 (scrolling) runs.
    async function expandRead() {
      var sc = site.scroller && site.scroller(doc);
      if (!sc) return null;
      function keys(f) { return f.items.map(function (i) { return i.key; }); }
      var seen = keys(site.extract(doc)), before = seen.length, old = sc.getAttribute('style'), top = sc.scrollTop;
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
      var best = null, settled = false;
      try {
        var px = 3000000, same = 0, last = -1, lastLoaded = -1, t0 = Date.now();
        size(px);
        while (!cancelled() && Date.now() - t0 < 25000) {
          await sleep(500);
          if (!sameConversation()) break;
          var current = site.extract(doc);
          var n = current.items.length;
          if (n !== last && opts.onProgress) {
            var snapshot = finish(site, current, current.items, doc, loc);
            if (snapshot.ok) best = combineReads(best, snapshot.model) || best;
          }
          if (n > MAX_ITEMS) break;
          // Give a virtual list that is still growing extra time to load another page.
          var loaded = resourceCount(win);
          var mounted = new Set(keys(current));
          var quietMs = n > before && seen.every(function (key) { return mounted.has(key); })
            ? 11000 : HISTORY_QUIET_MS;
          if (sc.scrollHeight > sc.clientHeight + 4 && px < 24000000) { px *= 2; size(px); same = 0; }
          else if (n === last && loaded === lastLoaded) {
            if (++same >= quietMs / 500) { settled = true; break; }
          } else same = 0;
          last = n; lastLoaded = loaded;
          report(best, same >= 2 ? 'checking' : 'loading');
        }
        if (!sameConversation()) { back(); return done(changed()); }
        var f = site.extract(doc);
        // Worked only if the page drew more messages and kept the ones that were there before.
        var now = keys(f);
        var kept = seen.every(function (k) { return k && now.indexOf(k) !== -1; });
        if ((!kept || now.length <= before) && !cancelled()) { back(); await sleep(500); return null; }
        var res = finish(site, f, f.items, doc, loc, { history: true, stopped: cancelled(), interrupted: !settled });
        if (res.ok) res.model = combineReads(best, res.model) || res.model;
        else if (best && cancelled()) res = { ok: true, model: Object.assign({}, best, { coverage: 'stopped' }) };
        back();
        return done(res);
      } catch (e) {
        back();
        if (best && sameConversation()) {
          best.coverage = 'interrupted';
          return done({ ok: true, model: best });
        }
        done();
        throw e;
      }
    }

    function scrollRead() {
    var sc = site.scroller && site.scroller(doc);
    var first = site.extract(doc);
    var keyed = first.items.length && first.items.every(function (i) { return i.key; });
    if (!sc || !keyed) return Promise.resolve(done(finish(site, first, first.items, doc, loc)));

    var records = Object.create(null);   // key -> { items: [...], size }
    var order = [];     // keys, oldest first
    var found = first;
    var limited = false, total = 0, messageCount = 0;

    function snapshot(older) {
      if (!sameConversation() || limited) return;
      found = site.extract(doc);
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
        if (size <= old) return;
        if (total - old + size > MAX_MODEL || (!old && Object.keys(records).length >= MAX_ITEMS)) {
          limited = true;
          return;
        }
        total += size - old;
        messageCount += groups[k].length - (old ? records[k].items.length : 0);
        records[k] = { items: groups[k], size: size };
      });
      // Keep new messages beside the matching messages in this viewport.
      // A delayed page can appear entirely above the oldest known message.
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
      if (opts.onProgress) opts.onProgress(Math.max(opts.previous ? opts.previous.turns.length : 0, messageCount), 'scrolling');
    }

    var outOfTime = false, interrupted = false;
    function collected() {
      var items = [];
      order.forEach(function (k) { Array.prototype.push.apply(items, records[k].items); });
      return finish(site, found, items, doc, loc, {
        history: true, stopped: cancelled(), limited: limited || outOfTime, interrupted: interrupted
      });
    }

    var started = Date.now();
    var origTop = sc.scrollTop;
    var startedAtBottom = origTop + sc.clientHeight >= sc.scrollHeight - 5;
    return (async function () {
      snapshot(false);
      var stuck = 0, quietSince = null, rounds = 0, lastGrowth = 0, lastCount = order.length;
      var lastLoaded = resourceCount(win);
      // The page can throw the scroll position back (towards the newest messages) while it loads
      // older ones. Go back to the oldest message already read and carry on from there.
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
      // Moves by the oldest (up) or newest (down) message already read, so the next step always
      // starts where the last one ended and cannot skip messages, however tall they are.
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
      // pass 1: up to the top, reading what appears
      while (timeLeft()) {
        var before = sc.scrollTop, size = sc.scrollHeight, count = order.length;
        if (before > 0) step(true);
        await sleep(200);
        snapshot(sc.scrollTop <= before);
        if (order.length > lastCount) { lastCount = order.length; lastGrowth = rounds; }
        else if (rounds - lastGrowth > 120 && sc.scrollTop > 0) { interrupted = true; break; }
        if (sc.scrollTop > before + 60 && !state.byUser) { recover(); await sleep(200); snapshot(true); continue; }
        if (sc.scrollTop <= 0) {
          // ChatGPT can take several seconds to prepend a page at the top.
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
      // pass 2: only when the chat was opened somewhere above the bottom, read down to the end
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

  // Keep the exact bounded snapshot for export and the ordered, keyed
  // anchors for a read that mounts older messages ahead of that snapshot.
  CE.conversationWitness = async function (doc, loc) {
    var site = CE.findSite(loc.hostname, loc);
    if (!site || !loc.href || loc.href.length > 4096) return null;
    var found = site.extract(doc);
    var context = [site.id, loc.href, String(found.title || '').slice(0, 240)];
    var fragments = [], keys = new Set(), keyable = true, length = 0;
    for (var i = 0; i < found.items.length && i < MAX_ITEMS; i++) {
      var item = found.items[i];
      if (!item.el || !CE.dom.fitsMessage(item.el)) {
        fragments.push([item.key, item.role, null]);
        keyable = false;
        break;
      }
      // Include authored links and picture sources, without hashing their
      // presentation, lazy-loading state or surrounding page controls.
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

  // Each read is ordered. Join only ranges with an identical, unambiguous overlap.
  // Disjoint windows, edits and alternate replies cannot establish continuity.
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
    var offset = alignment(readKeys(model), readKeys(view));
    return offset !== null && offset >= 0 && offset + view.turns.length <= model.turns.length;
  }

  function combineReads(previous, next) {
    if (!previous) return next;
    if (previous.url !== next.url || previous.siteId !== next.siteId) return null;
    var first = readKeys(previous), second = readKeys(next);
    var offset = alignment(first, second);
    if (offset === null) return null;
    var turns = next.turns.slice(0, Math.max(0, -offset)).concat(previous.turns,
      next.turns.slice(Math.max(0, previous.turns.length - offset)));
    var addresses = new Set();
    for (var i = 0; i < turns.length; i++) {
      for (var key of turns[i].keys) {
        var address = JSON.stringify([key, turns[i].role]);
        if (addresses.has(address)) return null;
        addresses.add(address);
      }
    }
    // Keep the existing excerpt if appending to it would exceed the local budget.
    if (turns.length > MAX_ITEMS || JSON.stringify(turns).length > MAX_MODEL) {
      return Object.assign({}, previous, { coverage: 'limited' });
    }
    return Object.assign({}, next, { turns: turns });
  }

  // The isolated script world survives the popup. Keep one bounded excerpt per
  // document in memory, and use it only for a matching view and picture setting.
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
      return changed();
    }

    var initial = currentView(pictures).model;
    var previous = contextMatches && includesView(saved.model, initial) ? saved.model : null;
    if (!sameWithOlderHistory(witness, before) &&
        !(previous && saved.witness && witness && saved.witness.exact === witness.exact)) return changed();
    if (location.href !== expectedUrl) return changed();

    var port = chrome.runtime.connect({ name: 'chatmule:' + owner });
    var connected = true, lastAnswer = Date.now(), stop = false;
    port.onMessage.addListener(function (message) {
      if (message && message.here === true) lastAnswer = Date.now();
      if (message && message.stop === true) stop = true;
    });
    port.onDisconnect.addListener(function () { connected = false; });
    function post(message) { if (connected) { try { port.postMessage(message); } catch (e) { connected = false; } } }
    post({ ping: true });
    var timer = setInterval(function () { post({ ping: true }); }, 300);
    var out, wasStopped = false;
    try {
      out = await CE.extractConversationAsync(document, location, {
        pictures: pictures,
        previous: previous,
        isCancelled: function () {
          wasStopped = wasStopped || stop || !connected || Date.now() - lastAnswer > 1500;
          return wasStopped;
        },
        onProgress: function (n, phase) { post({ turns: n, phase: phase }); }
      });
    } catch (error) {
      out = { ok: false };
    } finally {
      clearInterval(timer);
      if (connected) port.disconnect();
    }

    // Let the page remount its viewport after restoring its scroll position.
    await sleep(450);
    if (location.href !== expectedUrl) return changed();
    var restored = await CE.conversationWitness(document, location);
    if (location.href !== expectedUrl) return changed();
    var visibleAfter = currentView(pictures);
    if (!sameWithOlderHistory(before, restored) &&
        !(out.ok && out.viewportMoved && includesView(out.model, initial) && includesView(out.model, visibleAfter.model) &&
          restored && before && restored.context && restored.context === before.context)) {
      return changed();
    }
    var available = previous || initial;
    if (!out.ok) {
      if (!available) return changed();
      out = { ok: true, model: Object.assign({}, available, { coverage: wasStopped || stop ? 'stopped' : 'interrupted' }) };
    } else if (available && readKeys(available)) {
      var coverage = wasStopped || stop ? 'stopped' : out.model.coverage;
      out.model = combineReads(available, out.model) || Object.assign({}, available, {
        coverage: coverage === 'stopped' || coverage === 'limited' ? coverage : 'interrupted'
      });
    }
    out.witness = restored;
    out.canLoadMore = visibleAfter.canLoadMore || !!(saved && saved.canLoadMore);
    if (out.model.siteId === 'chatgpt' && readKeys(out.model)) {
      CE.chatRead = { model: out.model, witness: restored, pictures: pictures, canLoadMore: out.canLoadMore };
    }
    return out;
  }

  // Opening another popup waits for the prior read to retain its partial result.
  CE.hasPopupReader = true;
  CE.run = async function (mode, owner, pictures, expectedUrl, witness) {
    while (CE.popupRead) {
      try { await CE.popupRead; } catch (error) { /* A new popup can still read the page. */ }
    }
    if (mode !== 'all') return readForPopup(mode, owner, pictures, expectedUrl, witness);
    var job = readForPopup(mode, owner, pictures, expectedUrl, witness);
    CE.popupRead = job;
    try { return await job; }
    finally { if (CE.popupRead === job) CE.popupRead = null; }
  };
})(globalThis);
