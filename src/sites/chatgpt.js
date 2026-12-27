/*
 * ChatGPT (chatgpt.com). Reads the messages the page has already drawn.
 * Markup this relies on (it changes now and then, so check here first when
 * an export comes out empty):
 *   - current layout (seen on the live site 2026-11-26): one element with
 *     data-content-search-turn-key per exchange, holding data-user-message-bubble
 *     (your text) and data-response-body (the reply, markdown in data-markdown-copy).
 *   - older layout: elements with data-message-author-role.
 *   - shared Codex session: transcript rows under data-transcript-key.
 */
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
      // Only take authored message bodies. Activity rows and expand controls
      // are outside these bodies, even when they sit next to a message.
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
    // The element that scrolls the chat. ChatGPT only keeps the turns near the viewport in
    // the page (seen 2026-11-30: 3 or 4 turns, each in a data-virtualized-turn box, with
    // heights that are re-estimated all the time, so scrolling it by script jumps around).
    // expand: the exporter makes this element very tall for a moment and the page draws every
    // turn at once. Scrolling and collecting is only the fallback.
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
