'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { SERVER } = require('./app-config');

const DEFAULTS = {
  devices: [],
  server: { baseUrl: SERVER.baseUrl, token: '', pushPath: SERVER.pushPath, autoPush: true },
  sync: {
    autoEnabled: true,
    intervalMinutes: 10,
    paused: false,
    smartSend: false,
    muteDevice: false,
  },
  updates: { autoCheck: true },
  ui: { lastDeviceId: null, autoLaunch: true, closeToTray: true },
};

const MAX_LOG = 3000;
const MAX_CACHED_PUNCHES = 20000;

function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function normalizeDevice(input, existing) {
  const device = { ...(existing || {}), ...(input || {}) };
  const now = new Date().toISOString();
  return {
    id: device.id || crypto.randomUUID(),
    name: String(device.name || '').trim() || 'دستگاه بدون نام',
    ip: String(device.ip || '').trim(),
    port: Number(device.port) > 0 ? Number(device.port) : 4370,
    commKey: String(device.commKey || '').trim(),
    udp: Boolean(device.udp),
    encoding: ['utf8', 'cp1256', 'ascii'].includes(device.encoding) ? device.encoding : 'cp1256',
    active: device.active !== false,
    note: String(device.note || ''),
    createdAt: device.createdAt || now,
    updatedAt: now,
  };
}

function normalizeConfig(raw) {
  const input = raw && typeof raw === 'object' ? raw : {};
  const devices = Array.isArray(input.devices)
    ? input.devices.filter((d) => d && d.ip).map((d) => normalizeDevice(d))
    : [];
  return {
    devices,
    // آدرس سرور و مسیر ارسال ثابت‌اند؛ مقدار ذخیره‌شده‌ی قدیمی (اگر بود) بازنویسی می‌شود.
    server: {
      ...DEFAULTS.server,
      ...(input.server || {}),
      baseUrl: SERVER.baseUrl,
      pushPath: SERVER.pushPath,
    },
    sync: {
      ...DEFAULTS.sync,
      ...(input.sync || {}),
      intervalMinutes: Math.min(720, Math.max(1, Number(input.sync?.intervalMinutes) || 10)),
      autoEnabled: input.sync?.autoEnabled !== false,
      paused: Boolean(input.sync?.paused),
      smartSend: Boolean(input.sync?.smartSend),
      muteDevice: Boolean(input.sync?.muteDevice),
    },
    updates: { ...DEFAULTS.updates, ...(input.updates || {}) },
    ui: {
      ...DEFAULTS.ui,
      ...(input.ui || {}),
      autoLaunch: input.ui?.autoLaunch !== false,
      closeToTray: input.ui?.closeToTray !== false,
    },
  };
}

class Store {
  constructor(baseDir) {
    this.baseDir = baseDir;
    this.configFile = path.join(baseDir, 'config.json');
    this.dataDir = path.join(baseDir, 'data', 'devices');
    this.logFile = path.join(baseDir, 'activity.jsonl');
    this.config = normalizeConfig(readJson(this.configFile, DEFAULTS));
    this.saveConfig(this.config);
  }

  getConfig() {
    return this.config;
  }

  saveConfig(patch) {
    const input = { ...this.config, ...(patch || {}) };
    // بخش‌های تنظیمات تکه‌تکه ذخیره می‌شوند؛ ادغام عمیق جلوی پاک‌شدن بقیهٔ گزینه‌ها را می‌گیرد.
    for (const key of ['server', 'sync', 'updates', 'ui']) {
      input[key] = { ...(this.config[key] || {}), ...(patch?.[key] || {}) };
    }
    this.config = normalizeConfig(input);
    writeJson(this.configFile, this.config);
    return this.config;
  }

  upsertDevice(input) {
    const devices = [...this.config.devices];
    const index = input.id ? devices.findIndex((d) => d.id === input.id) : -1;
    const device = normalizeDevice(input, index >= 0 ? devices[index] : null);
    if (index >= 0) devices[index] = device;
    else devices.push(device);
    this.config = normalizeConfig({ ...this.config, devices });
    writeJson(this.configFile, this.config);
    return device;
  }

  removeDevice(id) {
    this.config = normalizeConfig({
      ...this.config,
      devices: this.config.devices.filter((d) => d.id !== id),
      ui: { ...this.config.ui, lastDeviceId: this.config.ui.lastDeviceId === id ? null : this.config.ui.lastDeviceId },
    });
    writeJson(this.configFile, this.config);
    try {
      fs.rmSync(path.join(this.dataDir, `${id}.json`), { force: true });
    } catch {
      /* بی‌اهمیت */
    }
    return this.config;
  }

  getDevice(id) {
    return this.config.devices.find((device) => device.id === id) || null;
  }

  cacheFile(id) {
    return path.join(this.dataDir, `${id}.json`);
  }

  getDeviceData(id) {
    const data = readJson(this.cacheFile(id), null);
    if (!data) return { id, updatedAt: null, info: null, users: [], punches: [] };
    return data;
  }

  saveDeviceData(id, patch) {
    const current = this.getDeviceData(id);
    const next = {
      ...current,
      ...patch,
      id,
      updatedAt: patch.updatedAt || new Date().toISOString(),
    };
    if (Array.isArray(next.punches) && next.punches.length > MAX_CACHED_PUNCHES) {
      next.punches = next.punches
        .slice()
        .sort((a, b) => (a.iso < b.iso ? 1 : -1))
        .slice(0, MAX_CACHED_PUNCHES);
    }
    writeJson(this.cacheFile(id), next);
    return next;
  }

  // ثبت یک تردد تازه (حالت هوشمند) بدون نیاز به همگام‌سازی کامل
  addPunch(id, punch) {
    const current = this.getDeviceData(id);
    const punches = [punch, ...(current.punches || [])];
    return this.saveDeviceData(id, { punches });
  }

  // علامت‌گذاری رکوردهایی که به سرور رسیده‌اند
  markPunchesSynced(id, keys) {
    const wanted = new Set(keys || []);
    if (!wanted.size) return this.getDeviceData(id);
    const current = this.getDeviceData(id);
    const at = new Date().toISOString();
    const punches = (current.punches || []).map((punch) =>
      wanted.has(`${punch.userId}|${punch.iso}`)
        ? { ...punch, synced: true, syncedAt: at }
        : punch,
    );
    return this.saveDeviceData(id, { punches, updatedAt: current.updatedAt });
  }

  listDeviceSummaries() {
    return this.config.devices.map((device) => {
      const data = this.getDeviceData(device.id);
      return {
        deviceId: device.id,
        updatedAt: data.updatedAt,
        info: data.info || null,
        serial: data.info?.serial || '',
        userCount: data.users?.length || 0,
        punchCount: data.punches?.length || 0,
        lastPunch: data.punches?.[0]?.iso || null,
      };
    });
  }

  addLog(entry) {
    const line = JSON.stringify({
      id: crypto.randomUUID(),
      ts: new Date().toISOString(),
      level: entry.level || 'info',
      deviceId: entry.deviceId || null,
      deviceName: entry.deviceName || '',
      action: entry.action || '',
      message: String(entry.message || ''),
    });
    try {
      fs.mkdirSync(this.baseDir, { recursive: true });
      fs.appendFileSync(this.logFile, `${line}\n`, 'utf8');
      this._trimLog();
    } catch {
      /* لاگ نباید کار اصلی را متوقف کند */
    }
  }

  _trimLog() {
    try {
      const stat = fs.statSync(this.logFile);
      if (stat.size < 1024 * 1024) return;
      const lines = fs.readFileSync(this.logFile, 'utf8').trim().split('\n');
      fs.writeFileSync(this.logFile, `${lines.slice(-MAX_LOG).join('\n')}\n`, 'utf8');
    } catch {
      /* بی‌اهمیت */
    }
  }

  listLog({ level, search, limit = 300 } = {}) {
    let lines = [];
    try {
      lines = fs.readFileSync(this.logFile, 'utf8').trim().split('\n').filter(Boolean);
    } catch {
      return [];
    }
    const needle = String(search || '').trim().toLowerCase();
    return lines
      .slice(-MAX_LOG)
      .reverse()
      .map((line) => {
        try {
          return JSON.parse(line);
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .filter((entry) => (!level || entry.level === level))
      .filter(
        (entry) =>
          !needle ||
          `${entry.message} ${entry.action} ${entry.deviceName}`.toLowerCase().includes(needle),
      )
      .slice(0, limit);
  }

  clearLog() {
    try {
      fs.writeFileSync(this.logFile, '', 'utf8');
    } catch {
      /* بی‌اهمیت */
    }
  }
}

module.exports = { Store, DEFAULTS };
