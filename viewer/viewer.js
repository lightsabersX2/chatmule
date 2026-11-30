/*
 * Print page. Shows the chat the popup stored for this browser session and
 * opens the browser's own print dialog. No PDF is made anywhere else.
 */
(function () {
  'use strict';
  var CE = globalThis.ChatExport;
  var page = document.getElementById('page');

  function show(model, o) {
    var sheet = new CSSStyleSheet();
    sheet.replaceSync(CE.format.cssFor(o));
    document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]);
    var parsed = new DOMParser().parseFromString('<body>' + CE.format.htmlBody(model, o) + '</body>', 'text/html');
    page.replaceChildren.apply(page, Array.prototype.slice.call(parsed.body.childNodes));
    // This page's policy blocks style="..." attributes, but not styles set through the CSSOM.
    // Copied cards carry their look in such attributes, so each one is applied this way.
    Array.prototype.forEach.call(page.querySelectorAll('[style]'), function (el) {
      var css = el.getAttribute('style');
      el.removeAttribute('style');
      el.style.cssText = css;
    });
    document.title = model.title || 'Chat export';
  }

  document.getElementById('print').addEventListener('click', function () { window.print(); });

  chrome.storage.session.get('export').then(function (r) {
    if (!r.export) { page.textContent = 'There is no chat to print. Open the extension on a chat tab and choose Save as PDF.'; return; }
    chrome.storage.session.remove('export');
    CE.settings.load().then(function (o) { show(r.export, o); });
  });
})();
