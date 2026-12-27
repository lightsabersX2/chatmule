/*
 * Settings page. Every change is written to chrome.storage.local at once.
 * The preview is built here from a made-up chat; no chat is read or stored.
 */
(function () {
  'use strict';
  var CE = globalThis.ChatExport;
  var form = document.getElementById('form');
  var saved = document.getElementById('saved');
  var preview = document.getElementById('preview');

  var SAMPLE = {
    siteId: 'chatgpt', siteName: 'ChatGPT', title: 'Packing list for two days',
    url: 'https://chatgpt.com/c/example', exportedAt: new Date().toISOString(),
    turns: [
      { role: 'user', blocks: [{ t: 'raw', s: 'Make a packing list for two days.' }] },
      { role: 'assistant', blocks: [{ t: 'p', c: [{ t: 'text', s: 'Here is a short list: socks, a jumper and a toothbrush.' }] }] }
    ]
  };

  function fields() { return form.querySelectorAll('[name]'); }

  function read() {
    var o = {};
    Array.prototype.forEach.call(fields(), function (f) { o[f.name] = f.type === 'checkbox' ? f.checked : f.value; });
    return o;
  }

  function fill(o) {
    Array.prototype.forEach.call(fields(), function (f) {
      if (f.type === 'checkbox') f.checked = !!o[f.name]; else f.value = o[f.name];
    });
  }

  function draw(o) {
    preview.textContent = CE.format.filename(SAMPLE, 'md', o) + '\n\n' + CE.format.markdown(SAMPLE, o).trim();
  }

  var timer = null;
  function change() {
    CE.settings.save(read()).then(function (o) {
      draw(o);
      saved.textContent = 'Settings saved.';
      clearTimeout(timer);
      timer = setTimeout(function () { saved.textContent = ''; }, 2000);
    }, function () { saved.textContent = 'Chatmule couldn’t save the settings. Try changing the setting again.'; });
  }

  form.addEventListener('change', change);
  form.addEventListener('input', function (e) { if (e.target.type === 'text') change(); });
  form.addEventListener('click', function (e) {
    var q = e.target.closest('.q');
    if (!q) return;
    var tip = document.getElementById(q.getAttribute('aria-controls')), open = q.getAttribute('aria-expanded') === 'true';
    q.setAttribute('aria-expanded', String(!open));
    tip.hidden = open;
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  CE.settings.load().then(function (o) { fill(o); draw(o); });
})();
