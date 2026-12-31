'use strict';

const path = require('path');
const fs = require('fs');
const {
  app,
  BrowserWindow,
  Tray,
  nativeImage,
  dialog,
  ipcMain,
  Menu,
  shell,
  net,
} = require('electron');
const { autoUpdater } = require('electron-updater');

const { Store } = require('./lib/store');
const { formatJalali } = require('./lib/jalali');
const excel = require('./lib/excel');
const updateManifest = require('./lib/update-manifest');
const { startLocalBridge } = require('./lib/local-bridge');
const service = require('./zk/device-service');
const { ServerClient } = require('./server-client');

app.setName('FloTereddod');
app.setAppUserModelId('ir.flotereddod.attendance');
const dataOverride = process.env.FLO_DATA_DIR;
const userDataDir = dataOverride ? path.resolve(dataOverride) : path.join(app.getPath('appData'), 'FloTereddod');
// داده نسخه پیشین (فلو پوشاک) یک‌بار منتقل می‌شود تا دستگاه‌ها و تنظیمات از دست نرود
const legacyUserDataDir = path.join(app.getPath('appData'), 'FloPoushak');
if (!dataOverride && !fs.existsSync(userDataDir) && fs.existsSync(legacyUserDataDir)) {
  try {
    fs.renameSync(legacyUserDataDir, userDataDir);
  } catch {
    // اگر پوشه قدیمی قفل بود، برنامه با پوشه تازه بالا می‌آید و داده قدیمی دست‌نخورده می‌ماند
  }
}
app.setPath('userData', userDataDir);

let mainWindow = null;
let tray = null;
let store = null;
let liveClient = null;
let syncTimer = null;
let syncing = false;
let updaterReady = false;
let manualUpdate = null;
let updateFallbackRunning = false;
let quitting = false;
let networkOnline = true;
let smartTimer = null;
let statusTimer = null;
let statusPromise = null;
let localBridge = null;
const deviceStatuses = new Map();
const smartWatchers = new Map();

function send(channel, payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send(channel, payload);
  }
}

function deviceLabel(device) {
  return device?.name || device?.ip || 'دستگاه';
}

function requireDevice(id) {
  const device = store.getDevice(id);
  if (!device) throw new Error('دستگاه پیدا نشد. فهرست را به‌روزرسانی کنید.');
  return device;
}

function log(entry) {
  store.addLog(entry);
}

// ---------- tray / background ----------
function showWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
  refreshDeviceStatus().catch(() => {});
}

function syncStateLabel() {
  const config = store?.getConfig();
  if (config?.sync.paused) return 'همگام‌سازی متوقف است';
  if (syncing) return 'در حال همگام‌سازی…';
  return 'همگام‌سازی خودکار فعال';
}

function updateTrayMenu() {
  if (!tray) return;
  const config = store.getConfig();
  const paused = Boolean(config.sync.paused);
  tray.setToolTip(`فلو تردد — ${syncStateLabel()}`);
  tray.setContextMenu(
    Menu.buildFromTemplate([
      { label: 'باز کردن فلو تردد', click: showWindow },
      { type: 'separator' },
      { label: syncStateLabel(), enabled: false },
      {
        label: 'همگام‌سازی اکنون',
        click: () => {
          startSync('tray').catch(() => {});
        },
      },
      paused
        ? { label: 'ادامهٔ همگام‌سازی', click: () => setSyncPaused(false) }
        : { label: 'توقف همگام‌سازی', click: () => setSyncPaused(true) },
      {
        label: 'ارسال هوشمند (لحظه‌ای)',
        type: 'checkbox',
        checked: Boolean(config.sync.smartSend),
        click: (item) => setSyncOption('smartSend', item.checked),
      },
      {
        label: 'بی‌صدا کردن صدای دستگاه',
        type: 'checkbox',
        checked: Boolean(config.sync.muteDevice),
        click: (item) => setSyncOption('muteDevice', item.checked),
      },
      { type: 'separator' },
      {
        label: 'خروج از برنامه',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
}

function createTray() {
  if (tray) return;
  const icon = nativeImage
    .createFromPath(path.join(__dirname, '..', 'build', 'icon.png'))
    .resize({ width: 20, height: 20 });
  tray = new Tray(icon);
  tray.on('click', showWindow);
  updateTrayMenu();
}

function setSyncPaused(paused) {
  store.saveConfig({ sync: { paused: Boolean(paused) } });
  scheduleAutoSync();
  if (paused) stopSmartWatchers();
  else startSmartWatchers();
  updateTrayMenu();
  send('sync:paused', { paused: Boolean(paused) });
  return store.getConfig();
}

function setSyncOption(key, value) {
  store.saveConfig({ sync: { [key]: Boolean(value) } });
  service.setDeviceOptions({ muteDevice: Boolean(store.getConfig().sync.muteDevice) });
  if (key === 'smartSend') {
    if (value) startSmartWatchers();
    else stopSmartWatchers();
  }
  updateTrayMenu();
  return store.getConfig();
}

function applyAutoLaunch() {
  if (!app.isPackaged) return;
  try {
    app.setLoginItemSettings({
      openAtLogin: store.getConfig().ui.autoLaunch !== false,
      args: ['--hidden'],
    });
  } catch {
    /* تنظیم اجرای خودکار در بعضی نسخه‌های ویندوز در دسترس نیست */
  }
}

function updateNetworkStatus(force = false) {
  let online = true;
  try {
    online = net.isOnline();
  } catch {
    online = true;
  }
  if (!force && online === networkOnline) return online;
  networkOnline = online;
  send('net:status', { online });
  updateTrayMenu();
  return online;
}

// هر پاسخ IPC همیشه {ok, data|error} است تا خطاها در UI خوانا باشند
function handle(channel, handler) {
  ipcMain.handle(channel, async (_event, payload) => {
    try {
      const data = await handler(payload);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: error.message || String(error) };
    }
  });
}

function summaries() {
  return store.listDeviceSummaries();
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1340,
    height: 880,
    minWidth: 1080,
    minHeight: 720,
    title: 'فلو تردد',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    backgroundColor: '#f4f2fb',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
    },
  });

  Menu.setApplicationMenu(null);
  mainWindow.loadFile(path.join(__dirname, '..', 'renderer', 'index.html'));
  const startHidden = process.argv.includes('--hidden');
  mainWindow.once('ready-to-show', () => {
    if (!startHidden) mainWindow.show();
  });
  mainWindow.on('close', (event) => {
    // با بستن پنجره، برنامه در سینی می‌ماند و همگام‌سازی ادامه دارد.
    if (quitting || store?.getConfig().ui.closeToTray === false) return;
    event.preventDefault();
    mainWindow.hide();
  });
  mainWindow.on('closed', () => {
    mainWindow = null;
    stopLiveLog();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
}

function startSync(reason) {
  if (syncing) return { skipped: true, message: 'همگام‌سازی دیگری در جریان است.' };
  syncing = true;
  send('sync:finished', { state: 'started', reason });
  return service
    .syncAll(store, {
      onProgress: (progress) => send('sync:progress', { ...progress, reason }),
    })
    .then(async (results) => {
      const ok = results.filter((result) => result.ok).length;
      const failed = results.length - ok;
      log({
        level: failed ? 'warn' : 'success',
        action: 'همگام‌سازی خودکار',
        message: `${ok} دستگاه موفق${failed ? `، ${failed} دستگاه ناموفق` : ''}`,
      });
      const payload = { state: 'done', results, summaries: summaries(), ok, failed, reason };
      send('sync:finished', payload);
      if (store.getConfig().server?.autoPush) {
        await autoPushAll().catch(() => {});
      }
      return payload;
    })
    .catch((error) => {
      send('sync:finished', { state: 'done', results: [], ok: 0, failed: 1, error: error.message });
      throw error;
    })
    .finally(() => {
      syncing = false;
      updateTrayMenu();
    });
}

async function autoPushAll() {
  const server = new ServerClient(store.getConfig().server);
  if (!server.configured) return { skipped: true };
  const devices = store.getConfig().devices.filter((device) => device.active);
  const results = [];
  for (const device of devices) {
    try {
      const data = store.getDeviceData(device.id);
      if (!data.updatedAt) continue;
      const result = await server.push({
        device,
        info: data.info,
        users: data.users,
        punches: data.punches,
      });
      store.markPunchesSynced(
        device.id,
        (data.punches || []).map((punch) => `${punch.userId}|${punch.iso}`),
      );
      results.push({ deviceId: device.id, ok: true, ...result });
    } catch (error) {
      log({
        level: 'error',
        deviceId: device.id,
        deviceName: deviceLabel(device),
        action: 'ارسال به سرور',
        message: error.message,
      });
      results.push({ deviceId: device.id, ok: false, error: error.message });
    }
  }
  return { results };
}

// ---------- ارسال هوشمند: هر تردد همان لحظه به سرور می‌رود ----------
function stopSmartWatchers() {
  if (smartTimer) clearInterval(smartTimer);
  smartTimer = null;
  for (const client of smartWatchers.values()) {
    client.stopLiveLog();
    client.close(true).catch(() => {});
  }
  smartWatchers.clear();
}

async function pushSinglePunch(device, punch) {
  const server = new ServerClient(store.getConfig().server);
  if (!server.configured) return;
  const data = store.getDeviceData(device.id);
  const user = (data.users || []).find((item) => item.userId === punch.userId);
  try {
    await server.push({
      device,
      info: data.info,
      users: user ? [user] : [],
      punches: [punch],
    });
    store.markPunchesSynced(device.id, [`${punch.userId}|${punch.iso}`]);
    send('sync:smart', {
      deviceId: device.id,
      userId: punch.userId,
      ok: true,
      at: new Date().toISOString(),
    });
  } catch (error) {
    log({
      level: 'error',
      deviceId: device.id,
      deviceName: deviceLabel(device),
      action: 'ارسال هوشمند',
      message: error.message,
    });
    send('sync:smart', { deviceId: device.id, userId: punch.userId, ok: false, error: error.message });
  }
}

async function openSmartWatcher(device) {
  if (smartWatchers.has(device.id)) return;
  try {
    const client = await service.startLiveLog(device, (punch) => {
      const cached = store.getDeviceData(device.id);
      const exists = (cached.punches || []).some(
        (item) => item.userId === punch.userId && item.iso === punch.iso,
      );
      if (!exists) {
        store.addPunch(device.id, punch);
      }
      const user = (cached.users || []).find((item) => item.userId === punch.userId);
      send('live:punch', {
        deviceId: device.id,
        userId: punch.userId,
        name: user?.name || '',
        time: `${punch.jalali} ${punch.time}`,
        at: new Date().toISOString(),
        smart: true,
      });
      pushSinglePunch(device, punch).catch(() => {});
    });
    smartWatchers.set(device.id, client);
    send('sync:smart', { deviceId: device.id, state: 'watching' });
  } catch (error) {
    send('sync:smart', { deviceId: device.id, state: 'error', error: error.message });
  }
}

function startSmartWatchers() {
  stopSmartWatchers();
  const config = store.getConfig();
  if (!config.sync.smartSend || config.sync.paused) return;
  const server = new ServerClient(config.server);
  if (!server.configured) return;
  for (const device of config.devices.filter((item) => item.active)) {
    openSmartWatcher(device).catch(() => {});
  }
  // اگر ارتباط زنده قطع شد، هر دقیقه دوباره وصل می‌شود.
  smartTimer = setInterval(() => {
    const current = store.getConfig();
    if (!current.sync.smartSend || current.sync.paused) return;
    for (const device of current.devices.filter((item) => item.active && !smartWatchers.has(item.id))) {
      openSmartWatcher(device).catch(() => {});
    }
  }, 60000);
  smartTimer.unref?.();
}

function scheduleAutoSync() {
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = null;
  const config = store.getConfig();
  if (!config.sync.autoEnabled || config.sync.paused) return;
  const interval = Math.max(1, Number(config.sync.intervalMinutes) || 10) * 60 * 1000;
  syncTimer = setInterval(() => {
    if (syncing) return;
    startSync('timer').catch(() => {});
  }, interval);
  syncTimer.unref?.();
}

// ---------- وضعیت آنلاین/آفلاین دستگاه‌ها ----------
async function pollDeviceStatus() {
  const devices = store.getConfig().devices;
  for (const device of devices) {
    const at = new Date().toISOString();
    if (!device.active) {
      const status = { deviceId: device.id, state: 'disabled', at };
      deviceStatuses.set(device.id, status);
      send('device:status', status);
      continue;
    }
    try {
      const result = await service.checkDevice(device);
      const status = {
        deviceId: device.id,
        state: 'ok',
        deviceTime: result.deviceTime || null,
        elapsedMs: result.elapsedMs,
        at,
      };
      deviceStatuses.set(device.id, status);
      send('device:status', status);
    } catch (error) {
      const status = { deviceId: device.id, state: 'error', error: error.message, at };
      deviceStatuses.set(device.id, status);
      send('device:status', status);
    }
  }
  return [...deviceStatuses.values()];
}

// یک چرخهٔ هم‌زمان برای درخواست‌های تکراری (باز شدن پنجره، بالا آمدن برنامه)
function refreshDeviceStatus() {
  if (!statusPromise) {
    statusPromise = pollDeviceStatus().finally(() => {
      statusPromise = null;
    });
  }
  return statusPromise;
}

function scheduleStatusPoll() {
  if (statusTimer) clearInterval(statusTimer);
  statusTimer = setInterval(() => {
    refreshDeviceStatus().catch(() => {});
  }, 60000);
  statusTimer.unref?.();
}

function stopLiveLog() {
  if (liveClient) {
    liveClient.stopLiveLog();
    liveClient.close(true).catch(() => {});
    liveClient = null;
  }
}

function updateErrorMessage(error) {
  const text = String(error?.message || error || '');
  if (/ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|network|net::|getaddrinfo/i.test(text)) {
    return 'اتصال به سرور بروزرسانی برقرار نشد. اینترنت را بررسی کنید.';
  }
  if (/404|not found|latest\.yml|Cannot parse|Unexpected token|invalid|ENOENT/i.test(text)) {
    return 'فایل بروزرسانی روی سرور آماده نیست.';
  }
  return 'بررسی بروزرسانی انجام نشد.';
}

// اگر کانال بروزرسانی خودکار (latest.yml) آماده نبود، نسخه را از فهرست دانلود سامانه می‌خوانیم
// تا کاربر به‌جای پیغام خطا، نسخه تازه و دکمه دانلود را ببیند.
async function checkManifestFallback() {
  if (!networkOnline) {
    send('update:status', { state: 'offline' });
    return { state: 'offline' };
  }
  if (updateFallbackRunning) return { state: 'checking' };
  updateFallbackRunning = true;
  try {
    const result = await updateManifest.check(app.getVersion());
    if (result.state === 'available') {
      manualUpdate = result;
      send('update:status', { state: 'available-manual', version: result.version, url: result.url });
    } else {
      manualUpdate = null;
      send('update:status', { state: 'current' });
    }
    return result;
  } catch (error) {
    send('update:status', { state: 'error', message: updateErrorMessage(error) });
    return { state: 'error', message: updateErrorMessage(error) };
  } finally {
    updateFallbackRunning = false;
  }
}

function setupUpdater() {
  if (!app.isPackaged) return;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('checking-for-update', () => send('update:status', { state: 'checking' }));
  autoUpdater.on('update-available', (info) =>
    send('update:status', { state: 'available', version: info?.version }),
  );
  autoUpdater.on('update-not-available', () => send('update:status', { state: 'current' }));
  autoUpdater.on('download-progress', (progress) =>
    send('update:status', { state: 'downloading', percent: Math.round(progress.percent || 0) }),
  );
  autoUpdater.on('update-downloaded', (info) =>
    send('update:status', { state: 'downloaded', version: info?.version }),
  );
  autoUpdater.on('error', () => {
    checkManifestFallback().catch(() => {});
  });
  updaterReady = true;

  const check = () =>
    autoUpdater.checkForUpdates().catch(() => {
      // رویداد error خودش fallback را اجرا می‌کند؛ اگر رویداد نرسید اینجا هم تلاش می‌کنیم
      if (!manualUpdate) checkManifestFallback().catch(() => {});
    });
  if (store.getConfig().updates.autoCheck) {
    setTimeout(check, 8000);
    setInterval(check, 6 * 60 * 60 * 1000).unref?.();
  }
}

function registerIpc() {
  handle('app:bootstrap', () => ({
    version: app.getVersion(),
    packaged: app.isPackaged,
    config: store.getConfig(),
    summaries: summaries(),
    log: store.listLog({ limit: 60 }),
    deviceTime: formatJalali(new Date()),
    network: { online: updateNetworkStatus(true) },
  }));

  handle('config:save', (patch) => {
    const config = store.saveConfig(patch || {});
    scheduleAutoSync();
    applyAutoLaunch();
    service.setDeviceOptions({ muteDevice: Boolean(config.sync.muteDevice) });
    if (patch?.sync && ('smartSend' in patch.sync || 'paused' in patch.sync)) startSmartWatchers();
    updateTrayMenu();
    return config;
  });

  handle('sync:pause', (paused) => setSyncPaused(paused));
  handle('sync:option', ({ key, value }) => setSyncOption(key, value));

  handle('device:save', (input) => {
    const device = store.upsertDevice(input);
    log({
      level: 'info',
      deviceId: device.id,
      deviceName: deviceLabel(device),
      action: input?.id ? 'ویرایش دستگاه' : 'افزودن دستگاه',
      message: `${device.ip}:${device.port}`,
    });
    refreshDeviceStatus().catch(() => {});
    return { device, config: store.getConfig(), summaries: summaries() };
  });

  handle('device:delete', (id) => {
    const device = store.getDevice(id);
    store.removeDevice(id);
    deviceStatuses.delete(id);
    if (device) {
      log({
        level: 'warn',
        deviceId: id,
        deviceName: deviceLabel(device),
        action: 'حذف دستگاه',
        message: 'دستگاه از فهرست حذف شد.',
      });
    }
    return { config: store.getConfig(), summaries: summaries() };
  });

  handle('device:test', async (device) => {
    const result = await service.testDevice(device);
    log({
      level: 'success',
      deviceId: device?.id,
      deviceName: deviceLabel(device),
      action: 'تست اتصال',
      message: `اتصال برقرار شد${result.info.serial ? ` — سریال ${result.info.serial}` : ''}`,
    });
    return result;
  });

  handle('device:status:refresh', () => refreshDeviceStatus());

  handle('device:info', async (deviceId) => {
    const device = requireDevice(deviceId);
    const result = await service.testDevice(device);
    const current = store.getDeviceData(deviceId);
    store.saveDeviceData(deviceId, { info: { ...result.info, syncedAt: new Date().toISOString() } });
    log({
      level: 'success',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'اطلاعات دستگاه',
      message: `سریال ${result.info.serial || '—'}، فریمور ${result.info.firmware || '—'}`,
    });
    return { info: result.info, elapsedMs: result.elapsedMs, cachedCounts: { users: current.users.length, punches: current.punches.length }, summaries: summaries() };
  });

  handle('device:sync', async (deviceId) => {
    const device = requireDevice(deviceId);
    const data = await service.syncDevice(store, device);
    return { ...data, summaries: summaries() };
  });

  handle('device:sync-all', async () => {
    const result = await startSync('manual');
    return result;
  });

  handle('device:users', async ({ deviceId, refresh }) => {
    const device = requireDevice(deviceId);
    if (refresh) {
      const result = await service.pullDevice(device, { users: true, punches: false });
      store.saveDeviceData(deviceId, { users: result.users, info: { ...result.info, syncedAt: new Date().toISOString() } });
      return { users: result.users, fromCache: false, elapsedMs: result.elapsedMs, summaries: summaries() };
    }
    const data = store.getDeviceData(deviceId);
    return { users: data.users || [], fromCache: true, updatedAt: data.updatedAt };
  });

  handle('device:punches', ({ deviceId, userId }) => {
    const data = store.getDeviceData(deviceId);
    const punches = userId
      ? (data.punches || []).filter((punch) => punch.userId === userId)
      : data.punches || [];
    return { punches, updatedAt: data.updatedAt };
  });

  handle('device:command', async ({ deviceId, command }) => {
    const device = requireDevice(deviceId);
    const allowed = ['reboot', 'clear-log', 'test-voice', 'refresh'];
    if (!allowed.includes(command)) throw new Error('فرمان مجاز نیست.');
    const result = await service.deviceCommand(device, command);
    log({
      level: command === 'clear-log' ? 'warn' : 'success',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'ابزار دستگاه',
      message: result.message,
    });
    return result;
  });

  handle('device:set-time', async (deviceId) => {
    const device = requireDevice(deviceId);
    const result = await service.setDeviceTime(device);
    log({
      level: 'success',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'تنظیم ساعت',
      message: `ساعت دستگاه با سیستم هم‌زمان شد (${result.elapsedMs} میلی‌ثانیه)`,
    });
    return result;
  });

  handle('device:backup', async (deviceId) => {
    const device = requireDevice(deviceId);
    const data = await service.pullDevice(device, { users: true, punches: true });
    const backup = service.buildBackup(store, device, data);
    const stamp = new Date().toISOString().slice(0, 10);
    const target = await dialog.showSaveDialog(mainWindow, {
      title: 'ذخیرهٔ پشتیبان دستگاه',
      defaultPath: `flo-backup-${device.name.replace(/[\\/:*?"<>|]/g, '-')}-${stamp}.json`,
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (target.canceled || !target.filePath) return { canceled: true };
    fs.writeFileSync(target.filePath, JSON.stringify(backup, null, 2), 'utf8');
    log({
      level: 'success',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'پشتیبان‌گیری',
      message: `${backup.counts.users} پرسنل و ${backup.counts.punches} رکورد ذخیره شد`,
    });
    return { canceled: false, filePath: target.filePath, counts: backup.counts };
  });

  handle('backup:pick', async () => {
    const target = await dialog.showOpenDialog(mainWindow, {
      title: 'انتخاب فایل پشتیبان',
      properties: ['openFile'],
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (target.canceled || !target.filePaths[0]) return { canceled: true };
    const backup = JSON.parse(fs.readFileSync(target.filePaths[0], 'utf8'));
    if (!backup || !['flo-tereddod', 'flo-poushak'].includes(backup.app) || !Array.isArray(backup.users)) {
      throw new Error('این فایل پشتیبان فلو تردد نیست.');
    }
    return { canceled: false, backup, filePath: target.filePaths[0] };
  });

  handle('device:restore', async ({ deviceId, backup }) => {
    const device = requireDevice(deviceId);
    const result = await service.restoreUsers(store, device, backup);
    return { ...result, summaries: summaries() };
  });

  handle('device:transfer', async ({ sourceId, targetId, userIds }) => {
    if (sourceId === targetId) throw new Error('دستگاه مبدأ و مقصد یکسان است.');
    const source = requireDevice(sourceId);
    const target = requireDevice(targetId);
    const result = await service.transferUsers(store, source, target, userIds);
    return { ...result, summaries: summaries() };
  });

  handle('device:write-users', async ({ deviceId, users }) => {
    const device = requireDevice(deviceId);
    if (!Array.isArray(users) || !users.length) throw new Error('پرسنلی برای نوشتن انتخاب نشده است.');
    const result = await service.writeUsers(device, users);
    log({
      level: result.failed.length ? 'warn' : 'success',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'ثبت پرسنل روی دستگاه',
      message: `${result.written.length} نفر نوشته شد${result.failed.length ? `، ${result.failed.length} خطا` : ''}`,
    });
    return { ...result, summaries: summaries() };
  });

  handle('people:pick-excel', async () => {
    const picked = await dialog.showOpenDialog(mainWindow, {
      title: 'انتخاب فایل اکسل پرسنل',
      properties: ['openFile'],
      filters: [
        { name: 'اکسل', extensions: ['xlsx', 'xlsm', 'csv'] },
        { name: 'همهٔ فایل‌ها', extensions: ['*'] },
      ],
    });
    if (picked.canceled || !picked.filePaths[0]) return { canceled: true };
    const parsed = await excel.readPeople(picked.filePaths[0]);
    return { canceled: false, filePath: picked.filePaths[0], ...parsed };
  });

  handle('people:template', async () => {
    const target = await dialog.showSaveDialog(mainWindow, {
      title: 'ذخیرهٔ فایل نمونهٔ اکسل پرسنل',
      defaultPath: 'flo-people-template.xlsx',
      filters: [{ name: 'اکسل', extensions: ['xlsx'] }],
    });
    if (target.canceled || !target.filePath) return { canceled: true };
    await excel.writeTemplate(target.filePath);
    log({ level: 'success', action: 'فایل نمونهٔ اکسل', message: target.filePath });
    return { canceled: false, filePath: target.filePath };
  });

  handle('server:users', async () => {
    const client = new ServerClient(store.getConfig().server);
    const result = await client.listUsers();
    log({
      level: 'success',
      action: 'دریافت پرسنل از سرور',
      message: `${result.users.length} نفر دریافت شد`,
    });
    return result;
  });

  handle('device:live:start', async (deviceId) => {
    const device = requireDevice(deviceId);
    stopLiveLog();
    const client = await service.startLiveLog(device, (event) => {
      const data = store.getDeviceData(deviceId);
      const user = (data.users || []).find((item) => item.userId === event.userId);
      send('live:punch', {
        deviceId,
        userId: event.userId,
        name: user?.name || '',
        time: `${event.jalali} ${String(event.date.getHours()).padStart(2, '0')}:${String(event.date.getMinutes()).padStart(2, '0')}:${String(event.date.getSeconds()).padStart(2, '0')}`,
        at: new Date().toISOString(),
      });
    });
    liveClient = client;
    log({
      level: 'info',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'ورود و خروج لحظه‌ای تردد',
      message: 'دریافت رکوردهای زنده آغاز شد.',
    });
    send('live:status', { state: 'started', deviceId });
    return { started: true };
  });

  handle('device:live:stop', () => {
    stopLiveLog();
    send('live:status', { state: 'stopped' });
    return { stopped: true };
  });

  handle('server:test', async (server) => {
    const client = new ServerClient(server || store.getConfig().server);
    const result = await client.test();
    log({
      level: 'success',
      action: 'اتصال به سرور',
      message: `اتصال برقرار شد (${result.deviceCount} دستگاه روی سرور)`,
    });
    return result;
  });

  handle('server:push', async (deviceId) => {
    const device = requireDevice(deviceId);
    const data = store.getDeviceData(deviceId);
    const client = new ServerClient(store.getConfig().server);
    const result = await client.push({
      device,
      info: data.info,
      users: data.users,
      punches: data.punches,
    });
    store.markPunchesSynced(
      deviceId,
      (data.punches || []).map((punch) => `${punch.userId}|${punch.iso}`),
    );
    log({
      level: 'success',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'ارسال به سرور',
      message: result.message,
    });
    send('sync:status', { summaries: summaries() });
    return result;
  });

  handle('log:list', (filter) => store.listLog(filter || {}));
  handle('log:clear', () => {
    store.clearLog();
    log({ level: 'info', action: 'گزارش فعالیت', message: 'گزارش پاک شد.' });
    return store.listLog({ limit: 60 });
  });

  handle('update:check', async () => {
    if (!app.isPackaged || !updaterReady) {
      return { state: 'dev', message: 'بررسی به‌روزرسانی فقط در نسخهٔ نصب‌شده فعال است.' };
    }
    try {
      const result = await autoUpdater.checkForUpdates();
      return { state: 'checking', version: result?.updateInfo?.version };
    } catch {
      return checkManifestFallback();
    }
  });

  handle('update:install', () => {
    if (!app.isPackaged || !updaterReady) throw new Error('به‌روزرسانی در نسخهٔ توسعه در دسترس نیست.');
    autoUpdater.quitAndInstall();
    return { state: 'installing' };
  });

  handle('update:manual', async () => {
    if (!manualUpdate?.url) throw new Error('لینک دانلود نسخهٔ جدید در دسترس نیست.');
    await shell.openExternal(manualUpdate.url);
    return { state: 'opened', version: manualUpdate.version };
  });

  handle('app:data-folder', async () => {
    await shell.openPath(app.getPath('userData'));
    return { path: app.getPath('userData') };
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showWindow();
  });

  app.whenReady().then(() => {
    store = new Store(app.getPath('userData'));
    service.setDeviceOptions({ muteDevice: Boolean(store.getConfig().sync.muteDevice) });
    registerIpc();
    createTray();
    createWindow();
    localBridge = startLocalBridge({
      appVersion: app.getVersion(),
      getStore: () => store,
      testDevice: (device) => service.testDevice(device),
    });
    scheduleAutoSync();
    scheduleStatusPoll();
    setupUpdater();
    applyAutoLaunch();
    updateNetworkStatus(true);
    setInterval(() => updateNetworkStatus(), 5000).unref?.();
    startSmartWatchers();
    if (
      store.getConfig().sync.autoEnabled &&
      !store.getConfig().sync.paused &&
      store.getConfig().devices.length
    ) {
      setTimeout(() => startSync('startup').catch(() => {}), 5000);
    }
  });

  app.on('window-all-closed', () => {
    // برنامه با تری در پس‌زمینه زنده می‌ماند؛ خروج فقط از منوی تری.
  });

  app.on('before-quit', () => {
    quitting = true;
    if (syncTimer) clearInterval(syncTimer);
    if (statusTimer) clearInterval(statusTimer);
    stopSmartWatchers();
    stopLiveLog();
    if (localBridge) { localBridge.close(); localBridge = null; }
  });
}
