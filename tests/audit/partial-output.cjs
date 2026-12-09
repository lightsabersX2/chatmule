'use strict';

const path = require('node:path');
require(path.resolve(process.argv[2] || '.', 'src/core/render.js'));
const format = globalThis.ChatExport.format;
const model = {
  siteId: 'chatgpt', siteName: 'ChatGPT', title: 'Synthetic coverage check',
  url: 'https://chatgpt.com/c/synthetic-coverage', exportedAt: '2026-11-30T12:00:00Z',
  partial: true,
  turns: [{ role: 'user', blocks: [{ t: 'raw', s: 'A synthetic conversation excerpt.' }] }]
};

const notice = /\b(partial|incomplete)\b|\bmore messages\b/i;
const results = {
  markdown: notice.test(format.markdown(model)),
  text: notice.test(format.text(model)),
  html: notice.test(format.html(model)),
  'PDF viewer body': notice.test(format.htmlBody(model)),
  json: JSON.parse(format.json(model)).partial === true,
  obsidian: /^partial: true$/m.test(format.obsidian(model))
};
for (const [name, passed] of Object.entries(results)) {
  console.log((passed ? 'PASS' : 'FAIL') + ' incomplete export is identifiable: ' + name);
}
process.exitCode = Object.values(results).every(Boolean) ? 0 : 1;
