const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { copyFileSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { checkStoreMedia, promotionalTerms } = require('../../scripts/check-store-media');

test('flags promotional claims and preserves ordinary export text', () => {
  assert.deepEqual(promotionalTerms(['100% FREE', '＃１', 'Editor’s', 'Choice']), ['FREE', '#1', 'Editor’s Choice']);
  assert.deepEqual(promotionalTerms(['Save to Obsidian', '4 messages found', 'Export to Markdown', 'Renewed']), []);
});

test('rejects promotional words in raster pixels even with a reviewed hash', t => {
  const directory = mkdtempSync(join(tmpdir(), 'chatmule-store-media-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const name = 'screenshot-1.png';
  const review = join(directory, 'reviewed-media.json');
  const screenshot = join(directory, name);
  copyFileSync(join(__dirname, '../fixtures/store-media/promotional-text.png'), screenshot);
  const sha256 = createHash('sha256').update(readFileSync(screenshot)).digest('hex');
  writeFileSync(review, JSON.stringify({ [name]: sha256 }));
  assert.deepEqual(checkStoreMedia(directory), [`${name}: possible promotional text (free).`]);

  copyFileSync(join(__dirname, '../../store/screenshot-1.png'), screenshot);
  assert.match(checkStoreMedia(directory).join('\n'), /exact bytes need visual review/);
});
