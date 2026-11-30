/*
 * Settings, kept in the browser's own storage for this extension
 * (chrome.storage.local). They never leave the computer. Used by the popup,
 * the settings page and the print page. The defaults live in render.js.
 */
(function (root) {
  'use strict';
  var CE = (root.ChatExport = root.ChatExport || {});
  var KEY = 'settings';

  // Settings that are not export options. wholeChat: read the whole chat as soon as the popup opens.
  // obsidianVault and obsidianFolder: where "Save to Obsidian" puts the note.
  var EXTRA = { wholeChat: false, obsidianVault: '', obsidianFolder: 'Chat exports' };

  function clean(raw) {
    var out = CE.format.options(raw || {});
    for (var k in EXTRA) out[k] = raw && typeof raw[k] === typeof EXTRA[k] ? raw[k] : EXTRA[k];
    return out;
  }

  CE.settings = {
    defaults: function () { return clean({}); },
    load: function () {
      return chrome.storage.local.get(KEY).then(function (r) { return clean(r[KEY]); }, function () { return clean({}); });
    },
    save: function (values) {
      var o = {};
      o[KEY] = clean(values);
      return chrome.storage.local.set(o).then(function () { return o[KEY]; });
    }
  };
})(globalThis);
