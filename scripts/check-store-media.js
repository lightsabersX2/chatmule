const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');

const promotion = /\b(?:free|recommended|premium|new|featured|top[- ]rated|number\s+one|editor[’']?s\s+choice|officially\s+endorsed)\b|#\s*1\b/giu;

function promotionalTerms(lines) {
  const text = lines.join(' ').normalize('NFKC').replace(/\p{Cf}/gu, '');
  return [...new Set(text.match(promotion) || [])];
}

function allowedSize(name, width, height) {
  if (/^screenshot-[1-5]\.(png|jpe?g)$/.test(name)) {
    return (width === 1280 && height === 800) || (width === 640 && height === 400);
  }
  if (/^promo-small\.(png|jpe?g)$/.test(name)) return width === 440 && height === 280;
  if (/^promo-marquee\.(png|jpe?g)$/.test(name)) return width === 1400 && height === 560;
  return false;
}

function checkStoreMedia(mediaDir = join(__dirname, '../store')) {
  const review = JSON.parse(readFileSync(join(mediaDir, 'reviewed-media.json'), 'utf8'));
  const names = readdirSync(mediaDir, { withFileTypes: true })
    .filter(entry => entry.name !== 'reviewed-media.json')
    .map(entry => {
      if (!entry.isFile()) throw new Error(`Unexpected store media entry: ${entry.name}`);
      return entry.name;
    });
  const errors = [];
  if (!names.some(name => name.startsWith('screenshot-'))) errors.push('At least one screenshot is required.');
  for (const name of Object.keys(review)) {
    if (!names.includes(name)) errors.push(`${name}: reviewed file is missing.`);
  }

  const paths = names.map(name => join(mediaDir, name));
  const images = JSON.parse(execFileSync('swift', [join(__dirname, 'read-store-media.swift'), ...paths], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }));

  for (const [index, name] of names.entries()) {
    const { width, height, hasAlpha, format, text } = images[index];
    const expectedFormat = name.endsWith('.png') ? 'public.png' : 'public.jpeg';
    if (!allowedSize(name, width, height) || hasAlpha || format !== expectedFormat) {
      errors.push(`${name}: unexpected file name, image format, transparency or size (${width}×${height}).`);
    }
    const matches = promotionalTerms(text);
    if (matches.length) errors.push(`${name}: possible promotional text (${matches.join(', ')}).`);
    const sha256 = createHash('sha256').update(readFileSync(paths[index])).digest('hex');
    if (review[name] !== sha256) {
      errors.push(`${name}: exact bytes need visual review. SHA-256 ${sha256}`);
    }
  }
  return errors;
}

if (require.main === module) {
  try {
    const errors = checkStoreMedia();
    if (errors.length) throw new Error(errors.join('\n'));
    console.log('Chrome Web Store media passed OCR, image format and reviewed SHA-256 checks.');
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { checkStoreMedia, promotionalTerms };
