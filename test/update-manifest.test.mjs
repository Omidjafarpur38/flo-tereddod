import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const manifest = require('../electron/lib/update-manifest.js');

const sample = {
  items: [
    { id: 'flodesk-win', platform: 'windows', file: 'FloDesk.exe', version: '1.0.0' },
    {
      id: 'flotereddod-win',
      platform: 'windows',
      file: 'FloTereddod-Setup-1.0.2.exe',
      version: '1.0.2',
      sizeBytes: 123,
      sha256: 'a'.repeat(64),
    },
  ],
};

test('isNewer compares semantic versions', () => {
  assert.equal(manifest.isNewer('1.0.2', '1.0.1'), true);
  assert.equal(manifest.isNewer('1.0.1', '1.0.1'), false);
  assert.equal(manifest.isNewer('1.0.0', '1.0.1'), false);
  assert.equal(manifest.isNewer('1.10.0', '1.9.9'), true);
  assert.equal(manifest.isNewer('v1.2.0', '1.1.9'), true);
  assert.equal(manifest.isNewer('2.0.0-beta.1', '2.0.0'), false);
  assert.equal(manifest.isNewer('2.0.0', '2.0.0-beta.1'), true);
  assert.equal(manifest.isNewer('bad', '1.0.0'), false);
});

test('pickInstaller selects the Flo Tereddod Windows build', () => {
  const picked = manifest.pickInstaller(sample);
  assert.equal(picked.version, '1.0.2');
  assert.equal(picked.url, 'https://poshakerp.top/downloads/FloTereddod-Setup-1.0.2.exe');
  assert.equal(picked.sizeBytes, 123);
  assert.equal(picked.sha256, 'a'.repeat(64));
});

test('pickInstaller rejects traversal and foreign hosts', () => {
  assert.equal(
    manifest.downloadUrl({ url: 'https://evil.example/FloTereddod-Setup-1.0.2.exe' }),
    '',
  );
  assert.equal(manifest.downloadUrl({ file: '../secret.exe' }), '');
  assert.equal(
    manifest.downloadUrl({ file: 'FloTereddod-Setup-1.0.2.exe' }),
    'https://poshakerp.top/downloads/FloTereddod-Setup-1.0.2.exe',
  );
});

test('pickInstaller ignores non-installer entries and missing versions', () => {
  assert.equal(
    manifest.pickInstaller({ items: [{ id: 'x', platform: 'android', file: 'a.apk', version: '1.0.0' }] }),
    null,
  );
  assert.equal(
    manifest.pickInstaller({ items: [{ id: 'x', platform: 'windows', file: 'a.exe' }] }),
    null,
  );
});
