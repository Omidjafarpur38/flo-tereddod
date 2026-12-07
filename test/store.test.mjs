import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Store, DEFAULTS } = require('../electron/lib/store.js');

test('partial config patches keep the other sync and UI options', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flo-store-'));
  try {
    const store = new Store(dir);
    store.saveConfig({
      sync: { smartSend: true, muteDevice: true, intervalMinutes: 45 },
      ui: { closeToTray: false },
    });

    // تغییر یک گزینه نباید بقیهٔ تنظیمات همگام‌سازی را به پیش‌فرض برگرداند.
    store.saveConfig({ sync: { paused: true } });
    const paused = store.getConfig();
    assert.equal(paused.sync.smartSend, true);
    assert.equal(paused.sync.muteDevice, true);
    assert.equal(paused.sync.intervalMinutes, 45);
    assert.equal(paused.sync.paused, true);

    store.saveConfig({ sync: { muteDevice: false } });
    const muted = store.getConfig();
    assert.equal(muted.sync.smartSend, true);
    assert.equal(muted.sync.muteDevice, false);
    assert.equal(muted.sync.paused, true);

    // تنظیمات رابط هم همین‌طور تکه‌تکه ذخیره می‌شوند.
    store.saveConfig({ ui: { lastDeviceId: 'device-1' } });
    const ui = store.getConfig();
    assert.equal(ui.ui.lastDeviceId, 'device-1');
    assert.equal(ui.ui.closeToTray, false);
    assert.equal(ui.ui.autoLaunch, DEFAULTS.ui.autoLaunch);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
