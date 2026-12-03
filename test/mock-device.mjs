import net from 'node:net';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { COMMANDS, MAX_CHUNK } = require('../electron/zk/constants.js');
const proto = require('../electron/zk/protocol.js');

// دستگاه ZKeco قلابی برای آزمون پروتکل بدون سخت‌افزار واقعی
export async function startMockDevice(options = {}) {
  const users = options.users || [];
  const punches = options.punches || [];
  const writtenUsers = [];
  const tables = {
    users: Buffer.concat([
      countBuffer(users.length),
      ...users.map((user) => buildUserRecord(user)),
    ]),
    punches: Buffer.concat([
      countBuffer(punches.length),
      ...punches.map((punch) => buildPunchRecord(punch)),
    ]),
  };

  const server = net.createServer((socket) => {
    let buffer = Buffer.alloc(0);
    let pending = null;

    const reply = (command, sessionId, replyId, data = Buffer.alloc(0)) => {
      socket.write(frame(command, sessionId, replyId, data));
    };

    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      for (;;) {
        if (buffer.length < 8) return;
        if (buffer.subarray(0, 4).toString('hex') !== '5050827d') {
          buffer = buffer.subarray(1);
          continue;
        }
        const length = buffer.readUInt16LE(4);
        if (length < 8 || buffer.length < 8 + length) return;
        const inner = buffer.subarray(8, 8 + length);
        buffer = buffer.subarray(8 + length);
        handle(inner);
      }
    });

    function handle(inner) {
      const command = inner.readUInt16LE(0);
      const sessionId = inner.readUInt16LE(4);
      const replyId = inner.readUInt16LE(6);
      const data = inner.subarray(8);

      switch (command) {
        case COMMANDS.CMD_CONNECT:
          reply(COMMANDS.CMD_ACK_OK, 4321, replyId);
          break;
        case COMMANDS.CMD_EXIT:
        case COMMANDS.CMD_FREE_DATA:
        case COMMANDS.CMD_TESTVOICE:
        case COMMANDS.CMD_REFRESHDATA:
        case COMMANDS.CMD_CLEAR_ATTLOG:
        case COMMANDS.CMD_SET_TIME:
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId);
          break;
        case COMMANDS.CMD_GET_FREE_SIZES: {
          const payload = Buffer.alloc(80);
          payload.writeUInt32LE(users.length, 16);
          payload.writeUInt32LE(punches.length, 32);
          payload.writeUInt32LE(100000, 64);
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId, payload);
          break;
        }
        case COMMANDS.CMD_GET_TIME:
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId, proto.encodePackedTime(new Date(2026, 11, 2, 9, 30, 0)));
          break;
        case COMMANDS.CMD_OPTIONS_RRQ: {
          const name = data.subarray(0, data.indexOf(0)).toString('ascii');
          const value = name === '~SerialNumber' ? 'ZS-991122' : name === '~DeviceName' ? 'Mock K40' : 'ZEM600_TFT';
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId, Buffer.from(`${name}=${value}\0`, 'ascii'));
          break;
        }
        case COMMANDS.CMD_GET_VERSION:
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId, Buffer.from('Ver 8.91 May 20 2024\0', 'ascii'));
          break;
        case COMMANDS.CMD_DATA_WRRQ: {
          const table = data[1] === 0x09 ? 'users' : 'punches';
          const payload = tables[table];
          pending = { table, size: payload.length };
          const header = Buffer.alloc(5);
          header[0] = 0;
          header.writeUInt32LE(payload.length, 1);
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId, header);
          break;
        }
        case COMMANDS.CMD_DATA_RDY: {
          const start = data.readUInt32LE(0);
          const size = Math.min(data.readUInt32LE(4), MAX_CHUNK);
          const payload = pending ? tables[pending.table].subarray(start, start + size) : Buffer.alloc(0);
          reply(COMMANDS.CMD_DATA, sessionId, replyId, payload);
          break;
        }
        case COMMANDS.CMD_USER_WRQ:
          writtenUsers.push(Buffer.from(data.subarray(0, 72)));
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId);
          break;
        default:
          reply(COMMANDS.CMD_ACK_OK, sessionId, replyId);
      }
    }
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    port: server.address().port,
    writtenUsers,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

function frame(command, sessionId, replyId, data) {
  const inner = Buffer.alloc(8 + data.length);
  inner.writeUInt16LE(command, 0);
  inner.writeUInt16LE(0, 2);
  inner.writeUInt16LE(sessionId, 4);
  inner.writeUInt16LE(replyId, 6);
  data.copy(inner, 8);
  const top = Buffer.alloc(8);
  Buffer.from([0x50, 0x50, 0x82, 0x7d]).copy(top);
  top.writeUInt16LE(inner.length, 4);
  return Buffer.concat([top, inner]);
}

function countBuffer(count) {
  const buffer = Buffer.alloc(4);
  buffer.writeUInt32LE(count, 0);
  return buffer;
}

function buildUserRecord({ uid = 1, userId = '1', name = 'User', privilege = 0, card = 0 } = {}) {
  const record = Buffer.alloc(72, 0);
  record.writeUInt16LE(uid, 0);
  record.writeUInt8(privilege, 2);
  Buffer.from(name, 'utf8').subarray(0, 24).copy(record, 11);
  record.writeUInt32LE(card, 35);
  Buffer.from(String(userId), 'ascii').subarray(0, 9).copy(record, 48);
  return record;
}

function buildPunchRecord({ userId = '1', date = new Date(2026, 11, 1, 8, 0, 0) } = {}) {
  const record = Buffer.alloc(40, 0);
  record.writeUInt16LE(1, 0);
  Buffer.from(String(userId), 'ascii').subarray(0, 9).copy(record, 2);
  record.writeUInt8(1, 11);
  proto.encodePackedTime(date).copy(record, 27);
  return record;
}
