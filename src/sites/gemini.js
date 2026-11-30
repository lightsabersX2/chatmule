/*
 * Gemini (gemini.google.com). Reads the messages the page has already drawn.
 * Markup this relies on: the user-query and model-response elements.
 */
(function (root) {
  'use strict';
  var CE = (root.ChatExport = root.ChatExport || {});
  CE.registerSite({
    id: 'gemini',
    name: 'Gemini',
    hosts: ['gemini.google.com'],
    extract: function (doc) {
      var items = [];
      Array.prototype.forEach.call(doc.querySelectorAll('user-query, model-response'), function (el) {
        if (el.tagName.toLowerCase() === 'user-query') {
          items.push({ role: 'user', el: el.querySelector('.query-text') || el, plain: true });
        } else {
          var body = el.querySelector('message-content .markdown') || el.querySelector('.markdown') ||
            el.querySelector('message-content') || el;
          items.push({ role: 'assistant', el: body });
        }
      });
      var title = (doc.title || '').replace(/\s*[|\-–]\s*Gemini\s*$/i, '').replace(/^(Google )?Gemini$/i, '').trim();
      return { title: title, items: items };
    }
  });
})(globalThis);
