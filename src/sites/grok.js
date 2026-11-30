/*
 * Grok (grok.com). Reads the messages the page has already drawn.
 * Markup this relies on (it changes now and then, so check here first when an
 * export comes out empty; last checked on the live site 2026-11-29):
 *   - one element with id="response-<id>" per message. Yours has
 *     data-user-message-row and your text in [data-bubble-text]. A reply holds
 *     data-testid="assistant-message" with its text in .response-content-markdown.
 *     The "thinking" trace sits outside that element and is left out.
 *   - the chat scrolls inside data-testid="chat-transcript-scroller".
 * The class names starting with "grok-" are generated and change often, so they are not used.
 */
(function (root) {
  'use strict';
  var CE = (root.ChatExport = root.ChatExport || {});
  CE.registerSite({
    id: 'grok',
    name: 'Grok',
    hosts: ['grok.com'],
    scroller: function (doc) {
      var sc = doc.querySelector('[data-testid="chat-transcript-scroller"]');
      return sc && sc.scrollHeight > sc.clientHeight + 4 ? sc : null;
    },
    extract: function (doc) {
      var items = [];
      Array.prototype.forEach.call(doc.querySelectorAll('[id^="response-"]'), function (row) {
        var key = row.id;
        if (row.hasAttribute('data-user-message-row')) {
          var text = row.querySelector('[data-bubble-text]');
          if (text) items.push({ role: 'user', el: text, plain: true, key: key });
          return;
        }
        var body = row.querySelector('.response-content-markdown');
        if (body) items.push({ role: 'assistant', el: body, key: key });
      });
      var title = (doc.title || '').replace(/\s*[|\-–]\s*Grok\s*$/i, '').replace(/^Grok$/i, '').trim();
      return { title: title, items: items };
    }
  });
})(globalThis);
