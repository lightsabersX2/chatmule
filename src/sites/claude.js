/*
 * Claude (claude.ai). Reads the messages the page has already drawn.
 * Markup this relies on (it changes now and then, so check here first when an
 * export comes out empty; last checked on the live site 2026-11-29):
 *   - current layout: data-testid="user-message" for your messages and
 *     data-testid="assistant-message" for replies, whose text sits in
 *     .standard-markdown. The long chat is drawn in pieces inside the element
 *     with data-autoscroll-container, so the exporter scrolls it.
 *   - older layout: the font-claude-response / font-claude-message classes.
 */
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
          // skip an element that sits inside another match (nested wrappers)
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
