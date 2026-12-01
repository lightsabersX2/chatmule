'use strict';

const { execFileSync } = require('node:child_process');

if (process.platform !== 'darwin') {
  throw new Error('Native release acceptance requires a signed-in macOS desktop and the isolated Brave toolbar harness.');
}

for (const name of ['test', 'test:e2e', 'test:release']) {
  execFileSync('npm', ['run', name], {
    stdio: 'inherit',
    env: { ...process.env, CHATMULE_TOOLBAR_TEST: '1' }
  });
}
