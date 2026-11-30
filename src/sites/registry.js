/* Site registry. Each module in this folder registers one chat site. */
(function (root) {
  'use strict';
  var CE = (root.ChatExport = root.ChatExport || {});
  CE.sites = CE.sites || [];
  CE.registerSite = function (site) {
    CE.sites = CE.sites.filter(function (s) { return s.id !== site.id; });
    CE.sites.push(site);
  };
  // A site may also have match(loc) for hosts that serve more than a chat (Google).
  CE.findSite = function (hostname, loc) {
    for (var i = 0; i < CE.sites.length; i++) {
      var s = CE.sites[i];
      if (s.hosts.indexOf(hostname) !== -1 && (!s.match || (loc && s.match(loc)))) return s;
    }
    return null;
  };
})(globalThis);
