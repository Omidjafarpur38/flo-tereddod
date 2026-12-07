'use strict';

const { ZKClient } = require('./client');
const { PRIVILEGES } = require('./constants');
const { formatJalali } = require('../lib/jalali');
const proto = require('./protocol');

let deviceOptions = { muteDevice: false };

function setDeviceOptions(options = {}) {
  deviceOptions = { ...deviceOptions, ...options };
}

function privilegeLabel(value) {
  return PRIVILEGES[value] || `سطح ${value}`;
}

function mapUser(user) {
  return {
    uid: user.uid,
    userId: user.userId,
    name: user.name || `کاربر ${user.userId}`,
    card: user.card || 0,
    password: user.password || '',
    privilege: user.privilege || 0,
    privilegeLabel: privilegeLabel(user.privilege || 0),
  };
}

function deviceLabel(device) {
  return device?.name || device?.ip || 'دستگاه';
}

async function withDevice(device, fn, options = {}) {
  const client = new ZKClient(device, options);
  await client.connect();
  try {
    if (options.mute ?? deviceOptions.muteDevice) {
      await client.setVoice(false).catch(() => {});
    }
    return await fn(client);
  } finally {
    await client.close().catch(() => {});
  }
}

async function readInfo(client) {
  const info = { serial: '', name: '', firmware: '', platform: '', deviceTime: null, users: 0, punches: 0, capacity: 0 };
  try {
    const sizes = await client.getFreeSizes();
    info.users = sizes.users;
    info.punches = sizes.punches;
    info.capacity = sizes.capacity;
  } catch {
    /* بعضی دستگاه‌ها این فرمان را محدود می‌کنند */
  }
  try {
    const time = await client.getTime();
    if (time) info.deviceTime = time.toISOString();
  } catch {
    /* بی‌اهمیت */
  }
  for (const [key, option] of [
    ['serial', '~SerialNumber'],
    ['name', '~DeviceName'],
    ['platform', '~Platform'],
  ]) {
    try {
      const value = await client.getOption(option);
      if (value) info[key] = value;
    } catch {
      /* بی‌اهمیت */
    }
  }
  try {
    const version = await client.getVersion();
    if (version) info.firmware = version;
  } catch {
    /* بی‌اهمیت */
  }
  return info;
}

async function testDevice(device) {
  const startedAt = Date.now();
  const info = await withDevice(device, (client) => readInfo(client));
  return { info, elapsedMs: Date.now() - startedAt };
}

// بررسی سبک وضعیت اتصال: فقط اتصال و خواندن ساعت دستگاه (بدون تغییر صدا یا داده)
async function checkDevice(device) {
  const startedAt = Date.now();
  const client = new ZKClient(device, { timeout: 4000 });
  await client.connect();
  try {
    let deviceTime = null;
    try {
      const time = await client.getTime();
      if (time) deviceTime = time.toISOString();
    } catch {
      /* بعضی دستگاه‌ها خواندن ساعت را محدود می‌کنند؛ اتصال برقرار است */
    }
    return { online: true, deviceTime, elapsedMs: Date.now() - startedAt };
  } finally {
    await client.close(true).catch(() => {});
  }
}

async function pullDevice(device, { users = true, punches = true, onProgress } = {}) {
  const startedAt = Date.now();
  const result = await withDevice(device, async (client) => {
    const info = await readInfo(client);
    const userList = users
      ? (await client.getUsers((done, total) => onProgress?.({ stage: 'users', done, total }))).map(mapUser)
      : null;
    const punchList = punches
      ? await client.getAttendances((done, total) => onProgress?.({ stage: 'punches', done, total }))
      : null;
    return { info, users: userList, punches: punchList, encoding: client.encoding };
  });
  return { ...result, elapsedMs: Date.now() - startedAt };
}

async function syncDevice(store, device, options = {}) {
  const result = await pullDevice(device, options);
  if (result.encoding && result.encoding !== device.encoding) {
    store.upsertDevice({ ...device, encoding: result.encoding });
    store.addLog({
      level: 'info',
      deviceId: device.id,
      deviceName: deviceLabel(device),
      action: 'کدگذاری نام',
      message: `کدگذاری نام دستگاه به‌صورت خودکار «${result.encoding === 'cp1256' ? 'Windows-1256' : 'UTF-8'}» تشخیص داده شد.`,
    });
    device = { ...device, encoding: result.encoding };
  }
  const current = store.getDeviceData(device.id);
  const patch = {
    info: {
      ...result.info,
      syncedAt: new Date().toISOString(),
      elapsedMs: result.elapsedMs,
    },
    updatedAt: new Date().toISOString(),
  };
  if (result.users) patch.users = result.users;
  if (result.punches) {
    const byKey = new Map();
    for (const punch of [...result.punches, ...(current.punches || [])]) {
      byKey.set(`${punch.userId}|${punch.iso}`, punch);
    }
    patch.punches = [...byKey.values()].sort((a, b) => (a.iso < b.iso ? 1 : -1));
  }
  store.saveDeviceData(device.id, patch);
  store.addLog({
    level: 'success',
    deviceId: device.id,
    deviceName: deviceLabel(device),
    action: 'همگام‌سازی',
    message: `دریافت ${patch.users?.length ?? current.users?.length ?? 0} پرسنل و ${result.punches?.length ?? 0} رکورد حضور در ${result.elapsedMs} میلی‌ثانیه`,
  });
  return { ...result, cached: store.getDeviceData(device.id) };
}

async function syncAll(store, { concurrency = 3, onProgress } = {}) {
  const devices = store.getConfig().devices.filter((device) => device.active);
  const results = [];
  let index = 0;

  async function worker() {
    for (;;) {
      const current = index;
      index += 1;
      if (current >= devices.length) return;
      const device = devices[current];
      try {
        const data = await syncDevice(store, device);
        results.push({ deviceId: device.id, ok: true, ...data });
      } catch (error) {
        store.addLog({
          level: 'error',
          deviceId: device.id,
          deviceName: deviceLabel(device),
          action: 'همگام‌سازی',
          message: error.message,
        });
        results.push({ deviceId: device.id, ok: false, error: error.message });
      }
      onProgress?.({ done: results.length, total: devices.length, deviceId: device.id });
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, devices.length) }, worker));
  return results;
}

async function setDeviceTime(device) {
  const startedAt = Date.now();
  await withDevice(device, async (client) => {
    await client.setTime(new Date());
  });
  return { elapsedMs: Date.now() - startedAt };
}

async function deviceCommand(device, command) {
  switch (command) {
    case 'reboot':
      await withDevice(device, (client) => client.reboot());
      return { message: 'فرمان راه‌اندازی مجدد ارسال شد.' };
    case 'clear-log':
      await withDevice(device, (client) => client.clearAttendanceLog());
      return { message: 'لاگ حضور دستگاه پاک شد.' };
    case 'test-voice':
      await withDevice(device, (client) => client.testVoice());
      return { message: 'فرمان تست صدا ارسال شد.' };
    case 'refresh':
      await withDevice(device, (client) => client.refreshData());
      return { message: 'دستگاه بازخوانی شد.' };
    default:
      throw new Error(`فرمان ناشناخته: ${command}`);
  }
}

function buildBackup(store, device, { users, punches, info }) {
  return {
    app: 'flo-tereddod',
    version: 1,
    createdAt: new Date().toISOString(),
    device: {
      name: device.name,
      ip: device.ip,
      port: device.port,
      encoding: device.encoding,
      serial: info?.serial || '',
      firmware: info?.firmware || '',
    },
    counts: { users: users?.length || 0, punches: punches?.length || 0 },
    users: users || [],
    punches: punches || [],
  };
}

// نوشتن پرسنل روی دستگاه؛ کاربران موجود بر اساس شمارهٔ پرسنلی به‌روزرسانی می‌شوند
async function writeUsers(device, users) {
  return withDevice(device, async (client) => {
    const existing = await client.getUsers().catch(() => []);
    const byUserId = new Map(existing.map((user) => [String(user.userId).trim(), user]));
    let nextUid = existing.reduce((max, user) => Math.max(max, user.uid), 0) + 1;

    const written = [];
    const failed = [];
    for (const user of users) {
      const current = byUserId.get(String(user.userId).trim());
      const payload = {
        uid: current?.uid ?? nextUid++,
        userId: String(user.userId).trim(),
        name: user.name || '',
        card: user.card || 0,
        password: user.password || '',
        privilege: user.privilege || 0,
      };
      try {
        await client.setUser(payload);
        written.push(payload.userId);
      } catch (error) {
        failed.push({ userId: payload.userId, error: error.message });
      }
    }
    return { written, failed };
  });
}

async function transferUsers(store, source, target, userIds) {
  const sourceData = store.getDeviceData(source.id);
  const cachedUsers = (sourceData.users || []).filter((user) => userIds.includes(user.userId));
  const users = cachedUsers.length
    ? cachedUsers
    : (await pullDevice(source, { users: true, punches: false })).users.filter((user) =>
        userIds.includes(user.userId),
      );
  if (!users.length) throw new Error('کاربری برای انتقال انتخاب نشد.');
  const result = await writeUsers(target, users);
  store.addLog({
    level: result.failed.length ? 'warn' : 'success',
    deviceId: target.id,
    deviceName: deviceLabel(target),
    action: 'انتقال پرسنل',
    message: `${result.written.length} کاربر منتقل شد${result.failed.length ? `، ${result.failed.length} خطا` : ''}`,
  });
  return result;
}

async function restoreUsers(store, device, backup) {
  if (!backup || !Array.isArray(backup.users)) throw new Error('فایل پشتیبان معتبر نیست.');
  const result = await writeUsers(device, backup.users);
  store.addLog({
    level: result.failed.length ? 'warn' : 'success',
    deviceId: device.id,
    deviceName: deviceLabel(device),
    action: 'بازیابی پرسنل',
    message: `${result.written.length} کاربر بازنویسی شد${result.failed.length ? `، ${result.failed.length} خطا` : ''}`,
  });
  return result;
}

async function startLiveLog(device, onEvent) {
  const client = new ZKClient(device, { timeout: 60000 });
  try {
    await client.connect();
    if (deviceOptions.muteDevice) await client.setVoice(false).catch(() => {});
    await client.startLiveLog((event) => {
      onEvent({ ...event, ...proto.formatPunch(event), jalali: formatJalali(event.date, false) });
    });
    return client;
  } catch (error) {
    await client.close(true).catch(() => {});
    throw error;
  }
}

module.exports = {
  testDevice,
  checkDevice,
  pullDevice,
  syncDevice,
  syncAll,
  setDeviceTime,
  deviceCommand,
  buildBackup,
  restoreUsers,
  transferUsers,
  writeUsers,
  startLiveLog,
  mapUser,
  setDeviceOptions,
};
