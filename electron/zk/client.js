'use strict';

const net = require('net');
const dgram = require('dgram');
const iconv = require('iconv-lite');
const { COMMANDS, MAX_CHUNK, REQUEST_DATA } = require('./constants');
const proto = require('./protocol');

const ERRORS = {
  timeout: 'پاسخی از دستگاه دریافت نشد. IP، پورت و فعال بودن دستگاه را بررسی کنید.',
  refused: 'دستگاه اتصال را رد کرد. پورت 4370 و شبکه را بررسی کنید.',
  auth: 'کلید ارتباط (Comm Key) دستگاه نامعتبر است.',
};

function friendlyError(err) {
  if (!err) return new Error('خطای نامشخص');
  const code = err.code;
  if (code === 'ECONNREFUSED') return new Error(ERRORS.refused);
  if (code === 'EHOSTUNREACH' || code === 'ENETUNREACH') return new Error('دستگاه در شبکه پیدا نشد.');
  if (code === 'ETIMEDOUT') return new Error(ERRORS.timeout);
  if (err.message === 'TIMEOUT') return new Error(ERRORS.timeout);
  return err;
}

// امتیاز خوانایی نام فارسی؛ کاراکتر جایگزین و «؟» امتیاز منفی دارند.
function persianScore(text) {
  let score = 0;
  for (const character of String(text || '')) {
    const code = character.codePointAt(0);
    if (code === 0xfffd || character === '?') score -= 3;
    else if (code >= 0x0600 && code <= 0x06ff) score += 1;
    else if (code < 0x80) score += 0;
    else score -= 0.2;
  }
  return score;
}

function encodeFixed(text, length, encoding) {  // win1256 حرف «ی» فارسی را ندارد؛ به معادل عربی نگاشت می‌شود.
  const normalized =
    encoding === 'cp1256' ? String(text || '').replace(/ی/g, 'ي') : String(text || '');
  const encodeChar =
    encoding === 'cp1256'
      ? (character) => iconv.encode(character, 'win1256')
      : (character) => Buffer.from(character, encoding === 'ascii' ? 'latin1' : 'utf8');
  const out = Buffer.alloc(length, 0);
  let used = 0;
  // مثل Finto مرز کاراکتر حفظ می‌شود تا بایت ناقص UTF-8 روی دستگاه ننشیند
  for (const character of normalized) {
    const bytes = encodeChar(character);
    if (used + bytes.length > length) break;
    bytes.copy(out, used);
    used += bytes.length;
  }
  return out;
}

class ZKClient {
  constructor(device, options = {}) {
    this.device = device || {};
    this.host = this.device.ip;
    this.port = Number(this.device.port) || 4370;
    this.udp = Boolean(this.device.udp);
    // دستگاه‌های فارسی‌ساز نام را با Windows-1256 می‌خوانند؛ پیش‌فرض «utf8» نام فارسی را خراب نشان می‌داد.
    this.encoding = this.device.encoding || 'cp1256';
    this.timeout = Number(options.timeout || this.device.timeout) || 8000;
    this.commKey = String(this.device.commKey || '').trim();

    this.sessionId = 0;
    this.replyId = 0;
    this.socket = null;
    this.rx = Buffer.alloc(0);
    this.queue = [];
    this.waiters = [];
    this.connected = false;
    this.onEvent = null;
    this.chain = Promise.resolve();
  }

  run(fn) {
    const next = this.chain.then(() => fn());
    this.chain = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  async connect() {
    if (this.connected) return this;
    try {
      if (this.udp) await this._udpConnect();
      else await this._tcpConnect();
      this.connected = true;
      const reply = await this._cmd(COMMANDS.CMD_CONNECT, '');
      this.sessionId = reply.sessionId || 0;
      if (this.commKey) {
        const key = Buffer.alloc(4);
        key.writeUInt32LE(Number(this.commKey) >>> 0, 0);
        try {
          await this._cmd(COMMANDS.CMD_AUTH, key);
        } catch (err) {
          throw new Error(ERRORS.auth);
        }
      }
      return this;
    } catch (err) {
      await this.close(true);
      throw friendlyError(err);
    }
  }

  _tcpConnect() {
    return new Promise((resolve, reject) => {
      const socket = net.createConnection({ host: this.host, port: this.port });
      socket.setNoDelay(true);
      let settled = false;
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true;
        socket.destroy();
        reject(new Error('TIMEOUT'));
      }, this.timeout);

      socket.once('connect', () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        this.socket = socket;
        socket.on('data', (chunk) => this._onTcpData(chunk));
        socket.on('error', (err) => this._failWaiters(friendlyError(err)));
        socket.on('close', () => {
          this.connected = false;
          this._failWaiters(new Error('ارتباط با دستگاه قطع شد.'));
        });
        resolve();
      });

      socket.once('error', (err) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        reject(friendlyError(err));
      });
    });
  }

  async _udpConnect() {
    const socket = dgram.createSocket('udp4');
    socket.on('message', (msg) => {
      const packet = proto.decodeUdpPacket(msg);
      if (packet) this._pushPacket(packet);
    });
    socket.on('error', (err) => this._failWaiters(friendlyError(err)));
    await new Promise((resolve, reject) => {
      socket.bind(0, () => resolve());
      socket.once('error', reject);
    });
    this.socket = socket;
  }

  _onTcpData(chunk) {
    this.rx = Buffer.concat([this.rx, chunk]);
    // اگر بافر با دادهٔ نامعتبر شروع شده بود، تا شروع بستهٔ بعدی جلو برو
    while (this.rx.length >= 8 && !this.rx.subarray(0, 4).equals(proto.MAGIC)) {
      const idx = this.rx.indexOf(proto.MAGIC, 1);
      this.rx = idx === -1 ? Buffer.alloc(0) : this.rx.subarray(idx);
      if (idx === -1) break;
    }
    for (;;) {
      const frame = proto.readFrame(this.rx);
      if (!frame) break;
      this.rx = this.rx.subarray(frame.consumed);
      this._pushPacket(frame.packet);
    }
  }

  _pushPacket(packet) {
    if (packet.command === COMMANDS.CMD_REG_EVENT) {
      if (this.onEvent) {
        const event = proto.decodeRealtimeLog(packet.data, this.encoding);
        if (event) this.onEvent(event);
      }
      return;
    }
    if (this.waiters.length) {
      const waiter = this.waiters.shift();
      clearTimeout(waiter.timer);
      waiter.resolve(packet);
      return;
    }
    this.queue.push(packet);
  }

  _failWaiters(err) {
    const waiters = this.waiters.splice(0);
    for (const waiter of waiters) {
      clearTimeout(waiter.timer);
      waiter.reject(err);
    }
  }

  _nextPacket(ms) {
    if (this.queue.length) return Promise.resolve(this.queue.shift());
    return new Promise((resolve, reject) => {
      const waiter = {
        resolve: (packet) => {
          clearTimeout(waiter.timer);
          resolve(packet);
        },
        reject: (err) => {
          clearTimeout(waiter.timer);
          reject(err);
        },
        timer: null,
      };
      waiter.timer = setTimeout(() => {
        const index = this.waiters.indexOf(waiter);
        if (index >= 0) this.waiters.splice(index, 1);
        reject(new Error('TIMEOUT'));
      }, ms);
      this.waiters.push(waiter);
    });
  }

  _write(buf) {
    if (!this.socket) return Promise.reject(new Error('ارتباط با دستگاه برقرار نیست.'));
    if (this.udp) {
      return new Promise((resolve, reject) => {
        this.socket.send(buf, 0, buf.length, this.port, this.host, (err) =>
          err ? reject(friendlyError(err)) : resolve(),
        );
      });
    }
    return new Promise((resolve, reject) => {
      this.socket.write(buf, (err) => (err ? reject(friendlyError(err)) : resolve()));
    });
  }

  async _cmd(command, data, options = {}) {
    const replyId =
      command === COMMANDS.CMD_CONNECT ? 0 : (this.replyId = (this.replyId + 1) % 65535);
    const packet = proto.buildPacket(command, this.sessionId, replyId, data, this.udp);
    const ms = options.timeout || this.timeout;
    const attempts = this.udp ? 3 : 1;
    this.queue.length = 0;

    let lastError = null;
    for (let attempt = 0; attempt < attempts; attempt += 1) {
      await this._write(packet);
      try {
        const reply = await this._nextPacket(ms);
        if (reply.command === COMMANDS.CMD_ACK_UNAUTH) throw new Error(ERRORS.auth);
        return reply;
      } catch (err) {
        lastError = err;
        if (!this.connected && command !== COMMANDS.CMD_CONNECT) break;
        if (err.message === ERRORS.auth) break;
      }
    }
    throw friendlyError(lastError);
  }

  async getFreeSizes() {
    const reply = await this._cmd(COMMANDS.CMD_GET_FREE_SIZES, '');
    const data = reply.data;
    const at = (offset) => (data.length >= offset + 4 ? data.readUInt32LE(offset) : 0);
    return { users: at(16), punches: at(32), capacity: at(64) };
  }

  async getTime() {
    const reply = await this._cmd(COMMANDS.CMD_GET_TIME, '');
    if (reply.data.length < 4) return null;
    return proto.decodePackedTime(reply.data.readUInt32LE(0));
  }

  async setTime(date = new Date()) {
    await this._cmd(COMMANDS.CMD_SET_TIME, proto.encodePackedTime(date));
    return true;
  }

  async getOption(name) {
    const reply = await this._cmd(COMMANDS.CMD_OPTIONS_RRQ, Buffer.from(`${name}\0`, 'ascii'));
    if (!reply.data || !reply.data.length) return '';
    const text = proto.readCString(reply.data, 'ascii');
    const index = text.indexOf('=');
    return (index >= 0 ? text.slice(index + 1) : text).trim();
  }

  // قطع/وصل صدای راهنمای دستگاه (بعضی دستگاه‌ها نام گزینه را با ~ می‌شناسند)
  async setVoice(enabled) {
    for (const key of ['Voice', '~Voice']) {
      try {
        await this._cmd(
          COMMANDS.CMD_OPTIONS_WRQ,
          Buffer.from(`${key}=${enabled ? 1 : 0}\0`, 'ascii'),
        );
        return true;
      } catch {
        /* گزینهٔ بعدی امتحان می‌شود */
      }
    }
    return false;
  }

  async getVersion() {
    const reply = await this._cmd(COMMANDS.CMD_GET_VERSION, '');
    return proto.readCString(reply.data || Buffer.alloc(0), 'ascii');
  }

  async getUsers(onProgress) {
    const buffer = await this.run(async () => {
      try {
        await this._cmd(COMMANDS.CMD_FREE_DATA, '');
      } catch {
        /* دستگاه‌های قدیمی این فرمان را نمی‌شناسند */
      }
      const data = await this._readLarge(REQUEST_DATA.GET_USERS, onProgress);
      try {
        await this._cmd(COMMANDS.CMD_FREE_DATA, '');
      } catch {
        /* بی‌اهمیت */
      }
      return data;
    });
    const { records } = proto.splitRecords(buffer, 72);
    // کدگذاری نام را از خود دستگاه تشخیص بده تا نام فارسی هنگام نوشتن هم درست بماند.
    const sample = records
      .slice(0, 80)
      .map((record) => record.subarray(11, 35))
      .filter((field) => field.some((byte) => byte !== 0));
    if (sample.length) {
      const score = (encoding) =>
        sample.reduce((sum, field) => sum + persianScore(proto.readCString(field, encoding)), 0);
      const utf8Score = score('utf8');
      const cp1256Score = score('cp1256');
      if (utf8Score > cp1256Score + 3) this.encoding = 'utf8';
      else if (cp1256Score > utf8Score + 3) this.encoding = 'cp1256';
    }
    return records.map((record) => {
      const user = proto.decodeUser(record, this.encoding);
      return { ...user, name: user.name.trim(), userId: user.userId.trim() };
    });
  }

  async getAttendances(onProgress) {
    const buffer = await this.run(async () => {
      try {
        await this._cmd(COMMANDS.CMD_FREE_DATA, '');
      } catch {
        /* بی‌اهمیت */
      }
      const data = await this._readLarge(REQUEST_DATA.GET_ATTENDANCE_LOGS, onProgress);
      try {
        await this._cmd(COMMANDS.CMD_FREE_DATA, '');
      } catch {
        /* بی‌اهمیت */
      }
      return data;
    });

    let { records } = proto.splitRecords(buffer, 40);
    let punches = records.map((record) => proto.formatPunch(proto.decodeAttendance(record)));
    if (!punches.length && buffer.length > 8) {
      // برخی دستگاه‌ها رکورد ۱۶ بایتی برمی‌گردانند
      const alt = proto.splitRecords(buffer, 16);
      punches = alt.records
        .map((record) => {
          const userId = record.readUInt16LE(0);
          if (!userId) return null;
          return proto.formatPunch({
            userId,
            date: proto.decodePackedTime(record.readUInt32LE(4)),
          });
        })
        .filter(Boolean);
    }
    const seen = new Set();
    return punches.filter((punch) => {
      const key = `${punch.userId}|${punch.iso}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }

  async _readLarge(request, onProgress) {
    const first = await this._cmd(COMMANDS.CMD_DATA_WRRQ, request);
    if (first.command === COMMANDS.CMD_DATA) return first.data;

    if (
      first.command !== COMMANDS.CMD_ACK_OK &&
      first.command !== COMMANDS.CMD_PREPARE_DATA
    ) {
      throw new Error('دستگاه داده را در اختیار نگذاشت.');
    }

    const size = first.data.length >= 5 ? first.data.readUInt32LE(1) : 0;
    if (!size) return Buffer.alloc(0);

    const totalChunks = Math.ceil(size / MAX_CHUNK);
    for (let index = 0; index < totalChunks; index += 1) {
      const start = index * MAX_CHUNK;
      const chunkSize = Math.min(MAX_CHUNK, size - start);
      this.replyId = (this.replyId + 1) % 65535;
      const requestData = Buffer.alloc(8);
      requestData.writeUInt32LE(start, 0);
      requestData.writeUInt32LE(chunkSize, 4);
      await this._write(
        proto.buildPacket(COMMANDS.CMD_DATA_RDY, this.sessionId, this.replyId, requestData, this.udp),
      );
    }

    const parts = [];
    let received = 0;
    let idleDeadline = Date.now() + Math.max(this.timeout * 2, 12000);

    while (Date.now() < idleDeadline) {
      let packet;
      try {
        packet = await this._nextPacket(received >= size ? 250 : this.timeout);
      } catch {
        break;
      }
      if (packet.command === COMMANDS.CMD_DATA) {
        parts.push(packet.data);
        received += packet.data.length;
        if (onProgress) onProgress(received, size);
        idleDeadline = Date.now() + Math.max(this.timeout * 2, 12000);
      }
    }

    return Buffer.concat(parts);
  }

  async clearAttendanceLog() {
    await this.run(() => this._cmd(COMMANDS.CMD_CLEAR_ATTLOG, ''));
    return true;
  }

  async refreshData() {
    await this.run(() => this._cmd(COMMANDS.CMD_REFRESHDATA, ''));
    return true;
  }

  async testVoice() {
    await this.run(() => this._cmd(COMMANDS.CMD_TESTVOICE, ''));
    return true;
  }

  async reboot() {
    await this.run(async () => {
      try {
        await this._cmd(COMMANDS.CMD_RESTART, '');
      } catch {
        /* دستگاه قبل از پاسخ ریست می‌شود */
      }
    });
    return true;
  }

  async setUser(user) {
    const record = Buffer.alloc(72, 0);
    record.writeUInt16LE(Number(user.uid ?? 0xffff) & 0xffff, 0);
    record.writeUInt8(Number(user.privilege ?? 0), 2);
    encodeFixed(user.password || '', 8, 'ascii').copy(record, 3);
    encodeFixed(user.name || '', 24, this.encoding).copy(record, 11);
    record.writeUInt32LE(Number(user.card ?? 0) >>> 0, 35);
    record.writeUInt8(1, 39);
    encodeFixed(String(user.userId ?? ''), 9, 'ascii').copy(record, 48);
    await this.run(() => this._cmd(COMMANDS.CMD_USER_WRQ, record));
    return true;
  }

  async deleteUser(uid) {
    const data = Buffer.alloc(2);
    data.writeUInt16LE(Number(uid) & 0xffff, 0);
    await this.run(() => this._cmd(COMMANDS.CMD_DELETE_USER, data));
    return true;
  }

  async startLiveLog(onEvent) {
    this.onEvent = onEvent;
    this.replyId = (this.replyId + 1) % 65535;
    await this._write(
      proto.buildPacket(
        COMMANDS.CMD_REG_EVENT,
        this.sessionId,
        this.replyId,
        Buffer.from([0x01, 0x00, 0x00, 0x00]),
        this.udp,
      ),
    );
    return true;
  }

  stopLiveLog() {
    this.onEvent = null;
  }

  async close(silent = false) {
    const socket = this.socket;
    if (!socket) {
      this.connected = false;
      return;
    }
    try {
      if (!silent && this.connected) await this._cmd(COMMANDS.CMD_EXIT, '');
    } catch {
      /* بی‌اهمیت */
    }
    this.socket = null;
    this.connected = false;
    try {
      if (this.udp) socket.close();
      else socket.destroy();
    } catch {
      /* بی‌اهمیت */
    }
  }
}

module.exports = { ZKClient, friendlyError, encodeFixed };
