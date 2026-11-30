/*
 * Print page. Shows the chat handed off by the popup and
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

  var id = location.hash.slice(1);
  function unavailable() {
    page.textContent = 'There is no chat to print. Open Chatmule on a chat tab and choose PDF.';
    document.getElementById('print').disabled = true;
  }
  if (!/^[\da-f-]{36}$/.test(id)) { unavailable(); return; }
  chrome.runtime.sendMessage({ pdf: id }).then(function (job) {
    if (!job || !job.model) { unavailable(); return; }
    show(job.model, job.settings);
    return chrome.tabs.getCurrent().then(function (tab) {
      if (tab) return chrome.tabs.update(tab.id, { active: true });
    });
  }).catch(unavailable);
})();
