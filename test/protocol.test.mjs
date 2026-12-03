import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const proto = require('../electron/zk/protocol.js');
const { COMMANDS, MAX_CHUNK } = require('../electron/zk/constants.js');
const iconv = require('iconv-lite');

function buildUser({ uid = 7, privilege = 0, name = 'علی رضایی', userId = '1001', card = 555 } = {}) {
  const record = Buffer.alloc(72, 0);
  record.writeUInt16LE(uid, 0);
  record.writeUInt8(privilege, 2);
  Buffer.from('1234\0').copy(record, 3);
  const nameBytes = Buffer.from(name, 'utf8').subarray(0, 24);
  nameBytes.copy(record, 11);
  record.writeUInt32LE(card, 35);
  record.writeUInt8(1, 39);
  Buffer.from(`${userId}\0`).copy(record, 48);
  return record;
}

function buildAttendance({ userId = '1001', date = new Date(2026, 11, 2, 8, 15, 30) } = {}) {
  const record = Buffer.alloc(40, 0);
  record.writeUInt16LE(1, 0);
  Buffer.from(`${userId}\0`).copy(record, 2);
  record.writeUInt8(1, 11);
  proto.encodePackedTime(date).copy(record, 27);
  return record;
}

test('checksum complements the 16-bit word sum', () => {
  assert.equal(proto.checksum(Buffer.alloc(0)), 65534);
  const buf = Buffer.from([0x01, 0x00, 0x02, 0x00]);
  // 1 + 2 = 3 => 65535 - 3 - 1
  assert.equal(proto.checksum(buf), 65531);
});

test('TCP packet framing matches the ZK layout', () => {
  const data = Buffer.from([0xaa, 0xbb]);
  const packet = proto.buildPacket(COMMANDS.CMD_CONNECT, 0, 0, data);

  assert.equal(packet.subarray(0, 4).toString('hex'), '5050827d');
  assert.equal(packet.readUInt16LE(4), 8 + data.length);
  assert.equal(packet.readUInt16LE(8), COMMANDS.CMD_CONNECT);
  assert.equal(packet.readUInt16LE(14), 1, 'reply id is bumped after checksum');

  const frame = proto.readFrame(packet);
  assert.ok(frame);
  assert.equal(frame.packet.command, COMMANDS.CMD_CONNECT);
  assert.equal(frame.packet.sessionId, 0);
  assert.equal(frame.packet.data.toString('hex'), 'aabb');
  assert.equal(frame.consumed, packet.length);
});

test('readFrame waits for a complete packet', () => {
  const packet = proto.buildPacket(COMMANDS.CMD_ACK_OK, 5, 3, Buffer.alloc(0));
  assert.equal(proto.readFrame(packet.subarray(0, 10)), null);
  assert.ok(proto.readFrame(packet));
});

test('UDP packets have no TCP top header', () => {
  const packet = proto.buildPacket(COMMANDS.CMD_CONNECT, 0, 0, Buffer.alloc(0), true);
  assert.equal(packet.length, 8);
  assert.equal(packet.readUInt16LE(0), COMMANDS.CMD_CONNECT);
});

test('packed time round-trips through the device format', () => {
  const date = new Date(2026, 11, 2, 8, 15, 30);
  const decoded = proto.decodePackedTime(proto.encodePackedTime(date).readUInt32LE(0));
  assert.equal(decoded.getFullYear(), 2026);
  assert.equal(decoded.getMonth(), 11);
  assert.equal(decoded.getDate(), 2);
  assert.equal(decoded.getHours(), 8);
  assert.equal(decoded.getMinutes(), 15);
  assert.equal(decoded.getSeconds(), 30);
});

test('user records decode name, pin and card', () => {
  const user = proto.decodeUser(buildUser(), 'utf8');
  assert.equal(user.uid, 7);
  assert.equal(user.name, 'علی رضایی');
  assert.equal(user.userId, '1001');
  assert.equal(user.card, 555);
  assert.equal(user.password, '1234');
});

test('user names decode from cp1256 too', () => {
  const record = buildUser({ name: '---' });
  iconv.encode('مهدي', 'win1256').copy(record, 11);
  const user = proto.decodeUser(record, 'cp1256');
  assert.equal(user.name, 'مهدی');
});

test('attendance records decode to Jalali formatted punches', () => {
  const record = buildAttendance();
  const decoded = proto.decodeAttendance(record);
  assert.equal(decoded.userId, '1001');
  assert.equal(decoded.verifyType, 1);
  const punch = proto.formatPunch(decoded);
  assert.equal(punch.jalali, '1405/09/11');
  assert.equal(punch.time, '08:15:30');
});

test('splitRecords reads the leading count and ignores stray prefixes', () => {
  const records = [buildUser({ userId: '1' }), buildUser({ userId: '2' })];
  const withCount = Buffer.alloc(4);
  withCount.writeUInt32LE(2, 0);
  const clean = Buffer.concat([withCount, ...records]);
  const cleanResult = proto.splitRecords(clean, 72);
  assert.equal(cleanResult.count, 2);
  assert.equal(proto.readCString(cleanResult.records[1].subarray(48, 57), 'ascii'), '2');

  const stray = Buffer.concat([Buffer.alloc(8), clean]);
  const result = proto.splitRecords(stray, 72);
  assert.equal(result.count, 2);
  assert.equal(result.offset, 12);
});

test('splitRecords reads the device size header (not a count)', () => {
  const record = buildUser({ userId: '1001' });
  const header = Buffer.alloc(4);
  header.writeUInt32LE(record.length, 0);
  const result = proto.splitRecords(Buffer.concat([header, record]), 72);
  assert.equal(result.count, 1);
  assert.equal(result.offset, 4);
  assert.equal(proto.decodeUser(result.records[0], 'utf8').userId, '1001');
});

test('splitRecords never reads below offset zero', () => {
  for (const size of [0, 1, 4, 5, 7, 72, 76]) {
    assert.doesNotThrow(() => proto.splitRecords(Buffer.alloc(size), 72));
  }
  assert.deepEqual(proto.splitRecords(Buffer.alloc(0), 72).records, []);
  assert.equal(proto.splitRecords(Buffer.alloc(0), 72).count, 0);
});

test('encodeFixed truncates UTF-8 names on a character boundary', () => {
  const { encodeFixed } = require('../electron/zk/client.js');
  const out = encodeFixed('علی', 3, 'utf8');
  assert.equal(out.length, 3);
  assert.equal(out[2], 0, 'half a character must not be written');
  assert.deepEqual(out.subarray(0, 2), Buffer.from('ع', 'utf8'));
});

test('encodeFixed keeps win1256 ک and rewrites ی to its Arabic form', () => {
  const { encodeFixed } = require('../electron/zk/client.js');
  const out = encodeFixed('یک', 8, 'cp1256');
  assert.equal(out[0], iconv.encode('ي', 'win1256')[0]);
  assert.equal(out[1], iconv.encode('ک', 'win1256')[0]);
  assert.equal(proto.readCString(out, 'cp1256'), 'یک');
  assert.ok(!out.includes(0x3f), 'no character should fall back to "?"');
});

test('chunk size constant is the device maximum', () => {
  assert.equal(MAX_CHUNK, 65472);
});
