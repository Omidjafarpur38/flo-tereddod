import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { startMockDevice } from './mock-device.mjs';

const require = createRequire(import.meta.url);
const { ZKClient } = require('../electron/zk/client.js');
const proto = require('../electron/zk/protocol.js');

function generateUsers(count) {
  return Array.from({ length: count }, (_, index) => ({
    uid: index + 1,
    userId: String(1000 + index),
    name: `پرسنل ${index + 1}`,
    privilege: index === 0 ? 2 : 0,
    card: 5000 + index,
  }));
}

function generatePunches(count) {
  return Array.from({ length: count }, (_, index) => ({
    userId: String(1000 + (index % 10)),
    date: new Date(2026, 10, 1 + (Math.floor(index / 10) % 28), 6 + (Math.floor(index / 280) % 12), index % 60, 0),
  }));
}

test('a device without a saved encoding defaults to Windows-1256 for Persian names', () => {
  const client = new ZKClient({ ip: '127.0.0.1' });
  assert.equal(client.encoding, 'cp1256');
});

test('client talks to a ZK device over TCP and reads a large user table', async () => {
  const mock = await startMockDevice({ users: generateUsers(1000), punches: generatePunches(500) });
  const client = new ZKClient({ ip: '127.0.0.1', port: mock.port, encoding: 'utf8' }, { timeout: 4000 });
  try {
    await client.connect();

    const sizes = await client.getFreeSizes();
    assert.equal(sizes.users, 1000);
    assert.equal(sizes.punches, 500);
    assert.equal(sizes.capacity, 100000);

    const serial = await client.getOption('~SerialNumber');
    assert.equal(serial, 'ZS-991122');

    const deviceTime = await client.getTime();
    assert.equal(deviceTime.getFullYear(), 2026);
    assert.equal(deviceTime.getMonth(), 11);

    const users = await client.getUsers();
    assert.equal(users.length, 1000);
    assert.equal(users[0].name, 'پرسنل 1');
    assert.equal(users[0].userId, '1000');
    assert.equal(users[0].privilege, 2);
    assert.equal(users[999].card, 5999);

    const punches = await client.getAttendances();
    assert.equal(punches.length, 500);
    assert.ok(punches[0].jalali.startsWith('1405/'));
    assert.ok(punches[0].time.includes(':'));
  } finally {
    await client.close();
    await mock.close();
  }
});

test('client writes users back to the device', async () => {
  const mock = await startMockDevice();
  const client = new ZKClient({ ip: '127.0.0.1', port: mock.port, encoding: 'utf8' }, { timeout: 4000 });
  try {
    await client.connect();
    await client.setUser({ uid: 9, userId: '2045', name: 'سارا محمدی', card: 7788, privilege: 0 });
    assert.equal(mock.writtenUsers.length, 1);
    const record = mock.writtenUsers[0];
    assert.equal(record.length, 72);
    assert.equal(record.readUInt16LE(0), 9);
    assert.equal(record.readUInt32LE(35), 7788);
    assert.equal(proto.readCString(record.subarray(48, 57), 'ascii'), '2045');
    assert.equal(proto.readCString(record.subarray(11, 35), 'utf8'), 'سارا محمدی');
  } finally {
    await client.close();
    await mock.close();
  }
});

test('client reports a clear error when the device is unreachable', async () => {
  const client = new ZKClient({ ip: '127.0.0.1', port: 1 }, { timeout: 1500 });
  await assert.rejects(() => client.connect(), /رد کرد|در شبکه|پاسخ/);
});
