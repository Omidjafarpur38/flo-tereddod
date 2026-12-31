'use strict';

const http = require('http');
const net = require('net');
const { execFile } = require('child_process');

const BRIDGE_HOST = '127.0.0.1';
const BRIDGE_PORT = 18470;
const ALLOWED_ORIGIN_RE = /^(https:\/\/(www\.)?poshakerp\.top|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)$/i;

function isValidIpv4(ip) {
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || '').trim());
  if (!m) return false;
  return m.slice(1).every((n) => Number(n) >= 0 && Number(n) <= 255);
}

function pingIpv4(ip, timeoutMs = 1500) {
  return new Promise((resolve) => {
    const isWin = process.platform === 'win32';
    const args = isWin ? ['-n', '1', '-w', String(timeoutMs), ip] : ['-c', '1', '-W', String(Math.max(1, Math.ceil(timeoutMs / 1000))), ip];
    const started = Date.now();
    execFile('ping', args, { timeout: timeoutMs + 1000, windowsHide: true }, (err, stdout) => {
      const elapsed = Date.now() - started;
      const out = String(stdout || '');
      const ttlOk = /TTL=\d+/i.test(out);
      const timeMatch = /time[=<]\s*(\d+(?:\.\d+)?)\s*ms/i.exec(out);
      const ok = !err && (ttlOk || timeMatch !== null);
      resolve({ pingOk: ok, pingMs: timeMatch ? Math.round(Number(timeMatch[1])) : (ok ? elapsed : null) });
    });
  });
}

function probeTcp(ip, port, timeoutMs = 2500) {
  return new Promise((resolve) => {
    const started = Date.now();
    let settled = false;
    const done = (ok) => {
      if (settled) return;
      settled = true;
      try { sock.destroy(); } catch {}
      resolve({ tcpOk: ok, tcpMs: ok ? Date.now() - started : null });
    };
    const sock = net.createConnection({ host: ip, port });
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => done(true));
    sock.once('timeout', () => done(false));
    sock.once('error', () => done(false));
  });
}

function readJsonBody(req, maxBytes = 4096) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > maxBytes) { reject(new Error('بدنه درخواست بیش از حد بزرگ است')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8'))); }
      catch { reject(new Error('قالب درخواست نامعتبر است')); }
    });
    req.on('error', reject);
  });
}

function setCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGIN_RE.test(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Allow-Private-Network', 'true');
    return true;
  }
  return !origin;
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function startLocalBridge({ appVersion, getStore, testDevice }) {
  const server = http.createServer(async (req, res) => {
    const allowed = setCors(req, res);
    if (!allowed) return sendJson(res, 403, { ok: false, message: 'مبدأ درخواست مجاز نیست' });
    if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

    const url = String(req.url || '').split('?')[0];
    if (req.method === 'GET' && url === '/health') {
      const cfg = getStore?.()?.getConfig?.() || {};
      return sendJson(res, 200, {
        ok: true,
        app: 'FloTereddod',
        version: appVersion || '',
        serverConfigured: Boolean(cfg.server?.token),
        devicesCount: Array.isArray(cfg.devices) ? cfg.devices.length : 0,
      });
    }

    if (req.method === 'POST' && url === '/ping-device') {
      try {
        const body = await readJsonBody(req);
        const ip = String(body.ip || '').trim();
        const port = Number.isInteger(Number(body.port)) && Number(body.port) >= 1 && Number(body.port) <= 65535 ? Number(body.port) : 4370;
        const commKey = Number.isInteger(Number(body.commKey)) && Number(body.commKey) >= 0 ? Number(body.commKey) : 0;
        if (!isValidIpv4(ip)) {
          return sendJson(res, 400, { ok: false, message: 'آدرس IP معتبر نیست (مثال درست: 192.168.1.201)' });
        }

        const [pingRes, tcpRes] = await Promise.all([pingIpv4(ip), probeTcp(ip, port)]);
        let zkOk = false;
        let serialNumber = '';
        let firmware = '';
        let deviceTime = null;
        if (tcpRes.tcpOk && typeof testDevice === 'function') {
          try {
            const zk = await testDevice({ ip, port, commKey, useUdp: false });
            zkOk = true;
            serialNumber = zk?.info?.serialNumber || '';
            firmware = zk?.info?.firmware || '';
            deviceTime = zk?.info?.deviceTime || null;
          } catch {
            /* پورت باز است ولی ممکن است Comm Key اشتباه یا دستگاه غیر-ZK باشد */
          }
        }

        const ok = zkOk || tcpRes.tcpOk || pingRes.pingOk;
        let message = '';
        if (zkOk) {
          message = `دستگاه وصل است و آماده به کار!${serialNumber ? ` (سریال: ${serialNumber})` : ''}${pingRes.pingMs !== null ? ` · پینگ ${pingRes.pingMs} میلی‌ثانیه` : ''}`;
        } else if (tcpRes.tcpOk) {
          message = `دستگاه در شبکه پیدا شد و پورت ${port} باز است${pingRes.pingMs !== null ? ` (پینگ ${pingRes.pingMs} میلی‌ثانیه)` : ''} — اگر رمز ارتباطی (Comm Key) گذاشته‌اید آن را بررسی کنید.`;
        } else if (pingRes.pingOk) {
          message = `پینگ دستگاه برقرار است (${pingRes.pingMs} میلی‌ثانیه) ولی پورت ${port} پاسخ نداد؛ پورت روی دستگاه یا فایروال ویندوز را بررسی کنید.`;
        } else {
          message = 'دستگاه وصل نیست؛ کابل شبکه، روشن بودن دستگاه و یکسان بودن سه بخش اول IP دستگاه با رایانه را بررسی کنید.';
        }

        return sendJson(res, 200, {
          ok,
          ready: zkOk || tcpRes.tcpOk,
          pingOk: pingRes.pingOk,
          pingMs: pingRes.pingMs,
          tcpOk: tcpRes.tcpOk,
          tcpMs: tcpRes.tcpMs,
          zkOk,
          serialNumber,
          firmware,
          deviceTime,
          message,
        });
      } catch (err) {
        return sendJson(res, 400, { ok: false, message: err?.message || 'خطا در بررسی دستگاه' });
      }
    }

    return sendJson(res, 404, { ok: false, message: 'مسیر یافت نشد' });
  });

  server.on('error', () => {
    /* اگر پورت اشغال بود، اجرای عادی فلو تردد مختل نمی‌شود */
  });
  server.listen(BRIDGE_PORT, BRIDGE_HOST);
  return { close: () => { try { server.close(); } catch {} } };
}

module.exports = { startLocalBridge, BRIDGE_HOST, BRIDGE_PORT, isValidIpv4 };
