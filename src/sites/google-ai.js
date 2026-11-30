/*
 * Google AI Mode (the "AI Mode" tab of Google Search, address has udm=50). Reads what the page has drawn.
 * Markup this relies on (last checked on the live site 2026-11-29; class names are generated and not used):
 *   - your question is a span with role="heading" aria-level="2", in document order before its reply
 *   - each reply is an element with data-scope-id="turn"; its text is in [data-container-id="main-col"]
 *     (the source cards sit in rhs-col and are left out)
 * The plain AI Overview box above ordinary search results is not a chat and is not read.
 */
(function (root) {
  'use strict';
  var CE = (root.ChatExport = root.ChatExport || {});
  CE.registerSite({
    id: 'google-ai',
    name: 'Google AI Mode',
    hosts: ['www.google.com', 'google.com', 'www.google.se', 'google.se'],
    match: function (loc) {
      return /[?&]udm=50(&|$)/.test(String(loc.search != null ? loc.search : String(loc.href || '').replace(/^[^?]*/, '').replace(/#.*$/, '')));
    },
    extract: function (doc) {
      var items = [];
      Array.prototype.forEach.call(doc.querySelectorAll('span[role="heading"][aria-level="2"], [data-scope-id="turn"]'), function (el) {
        if (el.hasAttribute('data-scope-id')) {
          var body = el.querySelector('[data-container-id="main-col"]');
          if (body) items.push({ role: 'assistant', el: body });
        } else if (el.textContent.trim()) {
          items.push({ role: 'user', el: el, plain: true });
        }
      });
      var title = (doc.title || '').replace(/\s*[-–|]\s*Google Search\s*$/i, '').trim();
      return { title: title, items: items };
    }
  });
})(globalThis);
