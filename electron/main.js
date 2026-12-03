'use strict';

const path = require('path');
const fs = require('fs');
const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron');
const { autoUpdater } = require('electron-updater');

const { Store } = require('./lib/store');
const { formatJalali } = require('./lib/jalali');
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
let store = null;
let liveClient = null;
let syncTimer = null;
let syncing = false;
let updaterReady = false;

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
  mainWindow.once('ready-to-show', () => mainWindow.show());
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

function scheduleAutoSync() {
  if (syncTimer) clearInterval(syncTimer);
  syncTimer = null;
  const config = store.getConfig();
  if (!config.sync.autoEnabled) return;
  const interval = Math.max(1, Number(config.sync.intervalMinutes) || 10) * 60 * 1000;
  syncTimer = setInterval(() => {
    if (syncing) return;
    startSync('timer').catch(() => {});
  }, interval);
  syncTimer.unref?.();
}

function stopLiveLog() {
  if (liveClient) {
    liveClient.stopLiveLog();
    liveClient.close(true).catch(() => {});
    liveClient = null;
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
  autoUpdater.on('error', (error) =>
    send('update:status', { state: 'error', message: String(error?.message || error).slice(0, 200) }),
  );
  updaterReady = true;

  const check = () => autoUpdater.checkForUpdates().catch(() => {});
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
  }));

  handle('config:save', (patch) => {
    const config = store.saveConfig(patch || {});
    scheduleAutoSync();
    return config;
  });

  handle('device:save', (input) => {
    const device = store.upsertDevice(input);
    log({
      level: 'info',
      deviceId: device.id,
      deviceName: deviceLabel(device),
      action: input?.id ? 'ویرایش دستگاه' : 'افزودن دستگاه',
      message: `${device.ip}:${device.port}`,
    });
    return { device, config: store.getConfig(), summaries: summaries() };
  });

  handle('device:delete', (id) => {
    const device = store.getDevice(id);
    store.removeDevice(id);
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
      action: 'لاگ زنده',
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
    log({
      level: 'success',
      deviceId,
      deviceName: deviceLabel(device),
      action: 'ارسال به سرور',
      message: result.message,
    });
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
    const result = await autoUpdater.checkForUpdates();
    return { state: 'checking', version: result?.updateInfo?.version };
  });

  handle('update:install', () => {
    if (!app.isPackaged || !updaterReady) throw new Error('به‌روزرسانی در نسخهٔ توسعه در دسترس نیست.');
    autoUpdater.quitAndInstall();
    return { state: 'installing' };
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
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    store = new Store(app.getPath('userData'));
    registerIpc();
    createWindow();
    scheduleAutoSync();
    setupUpdater();
    if (store.getConfig().sync.autoEnabled && store.getConfig().devices.length) {
      setTimeout(() => startSync('startup').catch(() => {}), 5000);
    }
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });

  app.on('before-quit', () => {
    if (syncTimer) clearInterval(syncTimer);
    stopLiveLog();
  });
}
