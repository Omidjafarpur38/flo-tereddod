'use strict';

const iconv = require('iconv-lite');
const { COMMANDS, USHRT_MAX } = require('./constants');
const { toJalali } = require('../lib/jalali');

const MAGIC = Buffer.from([0x50, 0x50, 0x82, 0x7d]);

// جمع ۱۶ بیتی کلمات + متمم — همان الگوریتم پذیرفته‌شده توسط دستگاه‌های ZK
function checksum(buf) {
  let sum = 0;
  for (let i = 0; i < buf.length; i += 2) {
    sum += i === buf.length - 1 ? buf[i] : buf.readUInt16LE(i);
    sum %= USHRT_MAX;
  }
  return USHRT_MAX - sum - 1;
}

function buildPacket(command, sessionId, replyId, data, udp = false) {
  const payload = Buffer.isBuffer(data) ? data : Buffer.from(data || '');
  const header = Buffer.alloc(8 + payload.length);
  header.writeUInt16LE(command, 0);
  header.writeUInt16LE(0, 2);
  header.writeUInt16LE(sessionId & 0xffff, 4);
  header.writeUInt16LE(replyId & 0xffff, 6);
  payload.copy(header, 8);
  header.writeUInt16LE(checksum(header), 2);
  // دستگاه replyId بعدی را انتظار دارد
  header.writeUInt16LE((replyId + 1) % USHRT_MAX, 6);

  if (udp) return header;

  const top = Buffer.alloc(8);
  MAGIC.copy(top, 0);
  top.writeUInt16LE(header.length, 4);
  return Buffer.concat([top, header]);
}

// یک بستهٔ کامل TCP را از ابتدای بافر جدا می‌کند؛ اگر بسته کامل نبود null
function readFrame(buf) {
  if (buf.length < 16) return null;
  if (!buf.subarray(0, 4).equals(MAGIC)) return null;
  const length = buf.readUInt16LE(4);
  if (length < 8 || buf.length < 8 + length) return null;
  const inner = buf.subarray(8, 8 + length);
  return {
    consumed: 8 + length,
    packet: {
      command: inner.readUInt16LE(0),
      sessionId: inner.readUInt16LE(4),
      replyId: inner.readUInt16LE(6),
      data: inner.subarray(8),
    },
  };
}

function decodeUdpPacket(buf) {
  if (buf.length < 8) return null;
  return {
    command: buf.readUInt16LE(0),
    sessionId: buf.readUInt16LE(4),
    replyId: buf.readUInt16LE(6),
    data: buf.subarray(8),
  };
}

// زمان فشردهٔ دستگاه
function decodePackedTime(value) {
  let time = value >>> 0;
  const second = time % 60;
  time = (time - second) / 60;
  const minute = time % 60;
  time = (time - minute) / 60;
  const hour = time % 24;
  time = (time - hour) / 24;
  const day = (time % 31) + 1;
  time = (time - (day - 1)) / 31;
  const month = time % 12;
  time = (time - month) / 12;
  const year = time + 2000;
  return new Date(year, month, day, hour, minute, second);
}

function encodePackedTime(date) {
  const year = date.getFullYear() - 2000;
  const month = date.getMonth();
  const day = date.getDate() - 1;
  const hour = date.getHours();
  const minute = date.getMinutes();
  const second = date.getSeconds();
  const value =
    (((((year * 12 + month) * 31 + day) * 24 + hour) * 60 + minute) * 60 + second) >>> 0;
  const buf = Buffer.alloc(4);
  buf.writeUInt32LE(value, 0);
  return buf;
}

function readCString(buf, encoding = 'cp1256') {
  let end = buf.indexOf(0);
  if (end === -1) end = buf.length;
  const slice = buf.subarray(0, end);
  if (!slice.length) return '';
  if (encoding === 'cp1256') {
    return iconv
      .decode(slice, 'win1256')
      .replace(/ي/g, 'ی')
      .replace(/ك/g, 'ک');
  }
  if (encoding === 'ascii') return slice.toString('latin1');
  const text = slice.toString('utf8');
  // اگر UTF-8 معتبر نبود، به‌عنوان cp1256 بخوان تا نام خراب نشود
  if (text.includes('\uFFFD')) return iconv.decode(slice, 'win1256');
  return text;
}

function decodeUser(buf, encoding) {
  return {
    uid: buf.readUInt16LE(0),
    privilege: buf.readUInt8(2),
    password: readCString(buf.subarray(3, 11), 'ascii'),
    name: readCString(buf.subarray(11, 35), encoding),
    card: buf.readUInt32LE(35),
    userId: readCString(buf.subarray(48, 57), encoding),
  };
}

function decodeAttendance(buf) {
  const date = decodePackedTime(buf.readUInt32LE(27));
  return {
    userId: readCString(buf.subarray(2, 11), 'ascii'),
    verifyType: buf.readUInt8(11),
    inOut: buf.readUInt8(12),
    date,
  };
}

// بستهٔ لاگ زنده (EF_ATTLOG) — دو چیدمان رایج
function decodeRealtimeLog(data, encoding) {
  if (data.length >= 32) {
    return {
      userId: readCString(data.subarray(0, 9), 'ascii'),
      date: new Date(
        data[26] + 2000,
        data[27] - 1,
        data[28],
        data[29],
        data[30],
        data[31],
      ),
    };
  }
  if (data.length >= 18) {
    return {
      userId: String(data.readUInt8(8)),
      date: new Date(
        data[12] + 2000,
        data[13] - 1,
        data[14],
        data[15],
        data[16],
        data[17],
      ),
    };
  }
  return null;
}

// بافر دادهٔ دستگاه: «[حجم کل (۴ بایت)][رکوردها]»؛ بعضی نسخه‌ها «[تعداد (۴ بایت)][رکوردها]»
// و بعضی فریم‌ها ۸ بایت پیشوند اضافه دارند. آفست هرگز منفی نمی‌شود.
function splitRecords(buf, recordSize) {
  if (!buf || buf.length < 4) return { count: 0, offset: 4, records: [] };
  const take = (offset, count) => ({ count, offset, records: splitAt(buf, offset, count, recordSize) });
  const head = buf.readUInt32LE(0);
  const bySize = head > 0 && head % recordSize === 0 && 4 + head <= buf.length ? head / recordSize : 0;
  const byCount = head > 0 && 4 + head * recordSize <= buf.length ? head : 0;
  // دستگاه واقعی حجم بایت‌های رکوردها را می‌فرستد؛ هدر «تعداد» فقط برای سازگاری است
  if (bySize && (!byCount || 4 + head === buf.length)) return take(4, bySize);
  if (byCount) return take(4, byCount);
  if (bySize) return take(4, bySize);
  // فریم‌های ۸ بایت‌پیشوندی که تعداد در آفست ۸ نشسته است
  if (buf.length >= 12) {
    const count = buf.readUInt32LE(8);
    if (count > 0 && 12 + count * recordSize <= buf.length) return take(12, count);
  }
  // بدون هدر معتبر: همهٔ رکوردهای کامل بعد از هدر ۴ بایتی
  const count = Math.max(0, Math.floor((buf.length - 4) / recordSize));
  return take(4, count);
}

function splitAt(buf, offset, count, recordSize) {
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.push(buf.subarray(offset + i * recordSize, offset + (i + 1) * recordSize));
  }
  return out;
}

function formatPunch(record) {
  const { jy, jm, jd } = toJalali(
    record.date.getFullYear(),
    record.date.getMonth() + 1,
    record.date.getDate(),
  );
  const pad = (n) => String(n).padStart(2, '0');
  return {
    userId: String(record.userId || '').trim(),
    jalali: `${jy}/${pad(jm)}/${pad(jd)}`,
    time: `${pad(record.date.getHours())}:${pad(record.date.getMinutes())}:${pad(record.date.getSeconds())}`,
    iso: record.date.toISOString(),
    verifyType: record.verifyType ?? 0,
    inOut: record.inOut ?? 0,
  };
}

module.exports = {
  COMMANDS,
  MAGIC,
  checksum,
  buildPacket,
  readFrame,
  decodeUdpPacket,
  decodePackedTime,
  encodePackedTime,
  readCString,
  decodeUser,
  decodeAttendance,
  decodeRealtimeLog,
  splitRecords,
  formatPunch,
};
