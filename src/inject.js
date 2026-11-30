/*
 * Entry point. Runs inside the chat tab after the core and site files.
 * Returns the conversation as plain data. It makes no requests.
 *
 * Nothing here scrolls the page unless the whole chat is asked for
 * (extractConversationAsync). That read can be stopped at any time: with
 * ChatExport.cancel(), by closing the popup, or by scrolling or pressing
 * Escape on the page. A stopped read returns what it has, marked partial.
 *
 * One more thing it can do: ask the popup (over the port to the popup, not the network) for a
 * screenshot of the visible tab, to cut out pictures from other sites that a canvas cannot read.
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

  // turns: [{role, blocks}] in order -> the finished result
  function finish(site, found, items, doc, loc, extra) {
    var turns = [];
    items.forEach(function (it) {
      var blocks = it.blocks || (it.plain ? CE.dom.userBlocks(it.el, doc) : CE.dom.domToBlocks(it.el, doc));
      if (!blocks.length) return;
      var last = turns[turns.length - 1];
      if (last && last.role === it.role && !it.separate) Array.prototype.push.apply(last.blocks, blocks);
      else {
        var turn = { role: it.role, blocks: blocks };
        if (it.time) turn.time = it.time;
        turns.push(turn);
      }
    });
    if (!turns.length) {
      return {
        ok: false,
        error: 'No messages were found on this page. Open a conversation and scroll through it once, then try again.'
      };
    }
    var title = found.title || firstWords(turns[0].blocks) || 'Chat';
    var model = {
      schema: 'chatmule/1',
      siteId: site.id,
      siteName: site.name,
      title: title,
      url: loc.href || '',
      exportedAt: new Date().toISOString(),
      turns: turns
    };
    if (found.partyName) model.partyName = found.partyName;
    if (extra && extra.partial) model.partial = true;
    return { ok: true, model: model };
  }

  // What is on the page right now (fine for sites that keep every message in the page).
  CE.extractConversation = function (doc, loc, keepPictures) {
    if (!keepPictures) CE.dom.resetPictures();
    var site = CE.findSite(loc.hostname, loc);
    if (!site) return noSite();
    var found = site.extract(doc);
    var res = finish(site, found, found.items, doc, loc);
    // true when the site keeps only part of the chat in the page, so a whole-chat read would scroll
    res.canLoadMore = !!(site.scroller && site.scroller(doc));
    return res;
  };

  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // A pause that varies from step to step, with an occasional longer one, so the scrolling
  // is not a perfectly even machine rhythm.
  function pause(base) { return sleep(Math.round(base * (0.7 + Math.random() * 0.9) + (Math.random() < 0.12 ? 300 + Math.random() * 600 : 0))); }
  // A step of 55 to 85 percent of the viewport, never less than 240 px.
  function stepSize(h) { return Math.max(240, Math.round(h * (0.55 + Math.random() * 0.3))); }

  // A picture from another site cannot be copied through a canvas (the site gave no permission).
  // When the popup can take a screenshot of the visible tab, such a picture is cut out of that
  // screenshot instead, as it is shown on screen. Nothing is requested. capture() resolves to a
  // JPEG data: address of the visible tab, or null.
  var lastShot = 0;
  function shotBlob(url) {
    var m = /^data:image\/jpeg;base64,([A-Za-z0-9+\/=]+)$/.exec(url || '');
    if (!m) return null;
    var bin = atob(m[1]), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: 'image/jpeg' });
  }
  function shown(doc, img) {
    var win = doc.defaultView, r = img.getBoundingClientRect();
    if (r.width < 64 || r.height < 64 || r.height > win.innerHeight - 40) return null;
    if (r.top < 0 || r.left < 0 || r.bottom > win.innerHeight || r.right > win.innerWidth) return null;
    var mid = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (mid && mid !== img && !img.contains(mid) && !mid.contains(img)) return null; // something covers it
    return { x: r.left, y: r.top, w: r.width, h: r.height };
  }
  CE.capturePictures = async function (doc, els, capture, sc, cancelled) {
    if (!capture || !els.length) return;
    var win = doc.defaultView;
    var list = CE.dom.pendingPictures(els);
    if (!list.length) return;
    // a picture that is only partly on screen but fits: scroll it fully into view first
    for (var i = 0; i < list.length && sc; i++) {
      var r0 = list[i].img.getBoundingClientRect();
      if (r0.bottom <= 0 || r0.top >= win.innerHeight || r0.height > win.innerHeight - 40) continue;
      if (r0.top < 8 || r0.bottom > win.innerHeight - 8) {
        sc.scrollBy(0, r0.top < 8 ? r0.top - 24 : r0.bottom - win.innerHeight + 24);
        await sleep(220);
        break;
      }
    }
    var before = list.map(function (p) { return { p: p, at: shown(doc, p.img) }; }).filter(function (x) { return x.at; });
    if (!before.length || (cancelled && cancelled())) return;
    var wait = 650 - (Date.now() - lastShot); // the browser allows two screenshots a second
    if (wait > 0) await sleep(wait);
    var url = await capture();
    lastShot = Date.now();
    var blob = shotBlob(url);
    if (!blob) return;
    var bmp;
    try { bmp = await createImageBitmap(blob); } catch (e) { return; }
    var k = bmp.width / win.innerWidth;
    before.forEach(function (x) {
      var now = shown(doc, x.p.img);
      if (!now || Math.abs(now.x - x.at.x) > 2 || Math.abs(now.y - x.at.y) > 2) return; // it moved while the shot was taken
      var scale = Math.min(1, 1600 / Math.max(now.w * k, now.h * k));
      var c = doc.createElement('canvas');
      c.width = Math.max(1, Math.round(now.w * k * scale));
      c.height = Math.max(1, Math.round(now.h * k * scale));
      var g = c.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(bmp, now.x * k, now.y * k, now.w * k, now.h * k, 0, 0, c.width, c.height);
      try { CE.dom.storePicture(x.p.src, c.toDataURL('image/jpeg', 0.9)); } catch (e) { /* refused */ }
    });
    if (bmp.close) bmp.close();
  };

  // Like extractConversation, but for sites that only keep the turns near the
  // viewport in the page (ChatGPT): scrolls the chat to the top in small steps,
  // reads every turn as it appears, then puts the scroll position back.
  // opts.onProgress(turnCount, phase) is optional; phase is 'loading', 'checking' or 'scrolling'. It makes no requests.
  CE.extractConversationAsync = function (doc, loc, opts) {
    opts = opts || {};
    CE.dom.resetPictures();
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

    // Stopping. byUser means the person took over the page, so the scroll position is left alone.
    var state = { cancelled: false, byUser: false };
    function cancelled() { return state.cancelled || !!(opts.isCancelled && opts.isCancelled()); }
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
      listen(false);
      CE.runs.delete(doc);
      CE.live = CE.live.filter(function (st) { return st !== state; });
      return res;
    }
    listen(true);
    var result;

    // Way 1 (site.expand): no scrolling. The chat window is made very tall for a moment, so the
    // page itself draws every message at once; they are read and the window is put back.
    // Resolves to null when the page did not draw more messages, and then way 2 (scrolling) runs.
    async function expandRead() {
      var sc = site.scroller && site.scroller(doc);
      if (!sc) return null;
      function count() { return site.extract(doc).items.length; }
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
        function place() { if (!state.byUser) sc.scrollTop = atBottom ? sc.scrollHeight : top; }
        place(); setTimeout(place, 400);
      }
      try {
        var px = 3000000, same = 0, last = -1, lastLoaded = -1, t0 = Date.now();
        size(px);
        while (!cancelled() && Date.now() - t0 < 120000) {
          await sleep(500);
          var n = count();
          // The page fetches older parts of a long chat in rounds with pauses between them
          // (seen: 2 to 4 s). Done only after 6 s with no new message and nothing newly loaded.
          var loaded = win && win.performance && win.performance.getEntriesByType ? win.performance.getEntriesByType('resource').length : 0;
          if (sc.scrollHeight > sc.clientHeight + 4 && px < 24000000) { px *= 2; size(px); same = 0; }
          else if (n === last && loaded === lastLoaded) { if (++same >= 12) break; }
          else same = 0;
          last = n; lastLoaded = loaded;
          if (opts.onProgress) opts.onProgress(n, same >= 2 ? 'checking' : 'loading');
        }
        var f = site.extract(doc);
        // Worked only if the page drew more messages and kept the ones that were there before.
        var now = keys(f);
        var kept = seen.every(function (k) { return k && now.indexOf(k) !== -1; });
        if ((!kept || now.length <= before) && !cancelled()) { back(); await sleep(500); return null; }
        var res = finish(site, f, f.items, doc, loc, { partial: cancelled() });
        back();
        return done(res);
      } catch (e) { back(); done(); throw e; }
    }

    function scrollRead() {
    var sc = site.scroller && site.scroller(doc);
    var first = site.extract(doc);
    var keyed = first.items.length && first.items.every(function (i) { return i.key; });
    if (!sc || !keyed) return Promise.resolve(done(finish(site, first, first.items, doc, loc)));

    var records = {};   // key -> { items: [...], size }
    var order = [];     // keys, oldest first
    var found = first;

    async function snapshot() {
      found = site.extract(doc);
      if (opts.capture) await CE.capturePictures(doc, found.items.map(function (i) { return i.el; }), opts.capture, sc, cancelled);
      var groups = {}, keys = [];
      found.items.forEach(function (it) {
        if (!it.key) return;
        var blocks = it.plain ? CE.dom.userBlocks(it.el, doc) : CE.dom.domToBlocks(it.el, doc);
        if (!blocks.length) return;
        if (!groups[it.key]) { groups[it.key] = []; keys.push(it.key); }
        groups[it.key].push({ role: it.role, blocks: blocks });
      });
      keys.forEach(function (k) {
        var size = JSON.stringify(groups[k]).length;
        if (!records[k] || size > records[k].size) records[k] = { items: groups[k], size: size };
      });
      // put unseen keys in place: before the next key already known, else at the end
      for (var i = 0; i < keys.length; i++) {
        if (order.indexOf(keys[i]) !== -1) continue;
        var anchor = -1;
        for (var j = i + 1; j < keys.length; j++) {
          var at = order.indexOf(keys[j]);
          if (at !== -1) { anchor = at; break; }
        }
        if (anchor === -1) order.push(keys[i]); else order.splice(anchor, 0, keys[i]);
      }
      if (opts.onProgress) opts.onProgress(order.length, 'scrolling');
    }

    var started = Date.now();
    return (async function () {
      var origTop = sc.scrollTop;
      var startedAtBottom = origTop + sc.clientHeight >= sc.scrollHeight - 5;
      await snapshot();
      var stuck = 0, settle = 0, rounds = 0, lastGrowth = 0, lastCount = order.length;
      // The page can throw the scroll position back (towards the newest messages) while it loads
      // older ones. Go back to the oldest message already read and carry on from there.
      function recover() {
        var oldest = order[0];
        var it = found.items.filter(function (i) { return i.key === oldest; })[0];
        if (it && it.el.scrollIntoView) { it.el.scrollIntoView({ block: 'start' }); return true; }
        return false;
      }
      var outOfTime = false;
      function timeLeft() {
        if (cancelled()) return false;
        if (rounds++ >= 100000 || Date.now() - started >= 3600000) { outOfTime = true; return false; }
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
        await pause(160);
        await snapshot();
        if (order.length > lastCount) { lastCount = order.length; lastGrowth = rounds; }
        else if (rounds - lastGrowth > 120 && sc.scrollTop > 0) break;
        if (sc.scrollTop > before + 60 && !state.byUser) { recover(); await pause(160); await snapshot(); continue; }
        if (sc.scrollTop <= 0) {
          // at the top: give the page a moment to load older turns, stop when nothing more arrives
          await sleep(500);
          await snapshot();
          if (sc.scrollTop <= 0 && sc.scrollHeight === size && order.length === count) { if (++settle >= 2) break; }
          else settle = 0;
        } else if (sc.scrollTop === before) {
          if (++stuck >= 8) break;
        } else stuck = 0;
      }
      // pass 2: only when the chat was opened somewhere above the bottom, read down to the end
      if (!startedAtBottom) {
        stuck = 0;
        while (timeLeft()) {
          var b2 = sc.scrollTop;
          if (b2 + sc.clientHeight >= sc.scrollHeight - 5) break;
          step(false);
          await pause(160);
          await snapshot();
          if (sc.scrollTop === b2) { if (++stuck >= 8) break; } else stuck = 0;
        }
      }
      // back to where the chat was, unless the person has taken over the scrolling
      if (!state.byUser) sc.scrollTop = startedAtBottom ? sc.scrollHeight : origTop;
      var items = [];
      order.forEach(function (k) { Array.prototype.push.apply(items, records[k].items); });
      return done(finish(site, found, items, doc, loc, { partial: cancelled() || outOfTime }));
    })().then(null, function (e) { done(); throw e; });
    }

    result = site.expand ? expandRead().then(function (r) { return r || scrollRead(); }) : scrollRead();
    CE.runs.set(doc, { state: state, promise: result });
    return result;
  };

  // Called by the popup. mode 'visible' reads what is in the page now and never
  // scrolls. mode 'all' reads the whole chat and stops when the popup closes:
  // the port below is to this extension's own popup, not to the network.
  // owner names the popup that asked. While the whole chat is read, this page
  // pings that popup twice a second over a port (to the extension's own popup,
  // not to the network) and the popup answers. When the answers stop, because
  // the popup was closed, the read stops too.
  CE.run = function (mode, owner) {
    var port = null, lastAnswer = Date.now(), timer = null, waiting = {}, nextId = 1;
    function post(msg) { try { if (port) port.postMessage(msg); } catch (e) { port = null; } }
    function connect(withPings) {
      try {
        port = chrome.runtime.connect({ name: 'chatmule:' + (owner || '') });
        port.onMessage.addListener(function (m) {
          lastAnswer = Date.now();
          var w = m && m.captured && waiting[m.captured];
          if (w) { delete waiting[m.captured]; w(m.url || null); }
        });
        port.onDisconnect.addListener(function () { port = null; });
        if (withPings) timer = setInterval(function () { post({ ping: true }); }, 500);
      } catch (e) { port = null; }
    }
    // Asks the popup for a screenshot of the visible tab (the popup holds the permission for it).
    function capture() {
      return new Promise(function (resolve) {
        if (!port) { resolve(null); return; }
        var id = nextId++;
        waiting[id] = resolve;
        post({ capture: id });
        setTimeout(function () { if (waiting[id]) { delete waiting[id]; resolve(null); } }, 5000);
      });
    }
    function finished(res) {
      if (timer) clearInterval(timer);
      try { if (port) port.disconnect(); } catch (e) { /* already closed */ }
      return res;
    }
    if (mode !== 'all') {
      // Never scrolls. Pictures that are fully on screen right now can still be cut from a screenshot.
      var res = CE.extractConversation(document, location);
      var site = res.ok && CE.findSite(location.hostname, location);
      if (!site) return res;
      var els = site.extract(document).items.map(function (i) { return i.el; });
      if (!CE.dom.pendingPictures(els).length) return res;
      connect(false);
      return CE.capturePictures(document, els, capture, null, null).then(function () {
        var again = CE.extractConversation(document, location, true);
        again.canLoadMore = res.canLoadMore;
        return finished(again.ok ? again : res);
      }, function () { return finished(res); });
    }
    connect(true);
    return CE.extractConversationAsync(document, location, {
      isCancelled: function () { return !port || Date.now() - lastAnswer > 2000; },
      onProgress: function (n, phase) { post({ turns: n, phase: phase }); },
      capture: capture
    }).then(finished, function (e) { finished(); throw e; });
  };
})(globalThis);
