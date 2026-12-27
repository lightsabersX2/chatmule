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
    // Inspect the tree before cloning, reading innerText, or walking it recursively.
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
    // Stopping. byUser means the person took over the page, so the scroll position is left alone.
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

    // Way 1 (site.expand): no scrolling. The chat window is made very tall for a moment, so the
    // page itself draws every message at once; they are read and the window is put back.
    // Resolves to null when the page did not draw more messages, and then way 2 (scrolling) runs.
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
            // React can replace equivalent nodes while the mounted keys stay fixed.
            // Compare logical content so those remounts do not reset the quiet period.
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
          // Give a virtual list that is still growing extra time to load another page.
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
        // Worked only if the page drew more messages and kept the ones that were there before.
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
        // Expansion can spend its entire budget remounting the same exchanges.
        // Keep the reported checkpoint and try the bounded scrolling reader.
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

  // Keep the exact bounded snapshot for export and the ordered, keyed
  // anchors for a read that mounts older messages ahead of that snapshot.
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
    // Keep the existing excerpt if appending to it would exceed the local budget.
    if (turns.length > MAX_ITEMS || JSON.stringify(turns).length > MAX_MODEL) {
      return Object.assign({}, previous, { coverage: 'limited' });
    }
    return Object.assign({}, next, { turns: turns });
  }

  // Two snapshots from one read can have unrendered holes. Keep the ordering
  // agreed by both, and refuse edits, reused slots or contradictory ordering.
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
    // Count missed round trips, not elapsed wall-clock time. A busy tab may
    // pause both the collector and its heartbeat while ChatGPT renders.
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

    // The same authorized read can restore a smaller or shifted viewport.
    // Never replace the checkpoint with a result that cannot join it safely.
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

  // Opening another popup waits for the prior read to retain its partial result.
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
