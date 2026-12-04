'use strict';

// بررسی نسخه از فهرست دانلود سامانه (downloads/index.json).
// این مسیر مستقل از latest.yml است تا وقتی فایل بروزرسانی خودکار روی سرور نیست،
// برنامه به‌جای خطا بتواند نسخه تازه را نشان دهد و لینک دانلود بدهد.

const https = require('https');
const { URL } = require('url');

const MANIFEST_URL = 'https://poshakerp.top/downloads/index.json';
const DOWNLOAD_ORIGIN = 'https://poshakerp.top';
const PRODUCT_ID = 'flotereddod-win';
const MAX_BYTES = 2 * 1024 * 1024;

function normalizeVersion(value) {
  return String(value || '')
    .trim()
    .replace(/^v/i, '');
}

function parseVersion(value) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(normalizeVersion(value));
  if (!match) return null;
  return {
    parts: [Number(match[1]), Number(match[2]), Number(match[3])],
    pre: match[4] || '',
  };
}

// بزرگ‌تر بودن a از b؛ نسخه بدون پسوند (release) از پیش‌انتشار جدیدتر است.
function isNewer(a, b) {
  const left = parseVersion(a);
  const right = parseVersion(b);
  if (!left) return false;
  if (!right) return Boolean(left);
  for (let i = 0; i < 3; i += 1) {
    if (left.parts[i] !== right.parts[i]) return left.parts[i] > right.parts[i];
  }
  if (left.pre === right.pre) return false;
  if (!left.pre) return true;
  if (!right.pre) return false;
  return left.pre.localeCompare(right.pre, 'en') > 0;
}

function downloadUrl(item) {
  const file = String(item.url || item.file || '').trim();
  if (!file) return '';
  if (/^https:\/\//i.test(file)) {
    try {
      const parsed = new URL(file);
      if (parsed.host !== 'poshakerp.top') return '';
      return parsed.toString();
    } catch {
      return '';
    }
  }
  if (!/^[\w.+-]+\.exe$/i.test(file)) return '';
  return `${DOWNLOAD_ORIGIN}/downloads/${encodeURIComponent(file)}`;
}

function pickInstaller(payload) {
  const items = Array.isArray(payload?.items) ? payload.items : [];
  const candidates = items.filter(
    (item) => item && item.platform === 'windows' && /\.exe$/i.test(String(item.file || item.url || '')),
  );
  const item = candidates.find((entry) => entry.id === PRODUCT_ID) || candidates[0];
  if (!item) return null;
  const version = normalizeVersion(item.version);
  const url = downloadUrl(item);
  if (!version || !url) return null;
  return {
    version,
    url,
    sizeBytes: Number.isInteger(item.sizeBytes) ? item.sizeBytes : 0,
    sha256: /^[0-9a-f]{64}$/i.test(String(item.sha256 || '')) ? String(item.sha256).toLowerCase() : '',
  };
}

function fetchJson(target, redirects = 3) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(target);
    } catch {
      reject(new Error('نشانی فهرست بروزرسانی نامعتبر است.'));
      return;
    }
    if (parsed.protocol !== 'https:') {
      reject(new Error('فهرست بروزرسانی باید از HTTPS خوانده شود.'));
      return;
    }
    const request = https.get(
      parsed,
      { headers: { accept: 'application/json' }, timeout: 10000 },
      (response) => {
        const status = response.statusCode || 0;
        if (status >= 300 && status < 400 && response.headers.location) {
          response.resume();
          if (redirects <= 0) {
            reject(new Error('تعداد ریدایرکت فهرست بروزرسانی بیش از حد مجاز است.'));
            return;
          }
          const next = new URL(response.headers.location, parsed).toString();
          resolve(fetchJson(next, redirects - 1));
          return;
        }
        if (status !== 200) {
          response.resume();
          reject(new Error(`فهرست بروزرسانی در دسترس نیست (کد ${status}).`));
          return;
        }
        const chunks = [];
        let size = 0;
        response.on('data', (chunk) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            request.destroy(new Error('فهرست بروزرسانی بیش از حد بزرگ است.'));
            return;
          }
          chunks.push(chunk);
        });
        response.on('end', () => {
          try {
            resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
          } catch {
            reject(new Error('فهرست بروزرسانی قابل خواندن نیست.'));
          }
        });
      },
    );
    request.on('timeout', () => request.destroy(new Error('زمان خواندن فهرست بروزرسانی به پایان رسید.')));
    request.on('error', (error) => reject(error));
  });
}

// خروجی: {state:'current'} یا {state:'available', version, url, sha256, sizeBytes}
async function check(currentVersion, options = {}) {
  const manifestUrl = options.manifestUrl || MANIFEST_URL;
  const payload = await fetchJson(manifestUrl);
  const latest = pickInstaller(payload);
  if (!latest) return { state: 'current' };
  if (!isNewer(latest.version, currentVersion)) return { state: 'current' };
  return { state: 'available', ...latest };
}

module.exports = {
  MANIFEST_URL,
  PRODUCT_ID,
  normalizeVersion,
  parseVersion,
  isNewer,
  downloadUrl,
  pickInstaller,
  fetchJson,
  check,
};
