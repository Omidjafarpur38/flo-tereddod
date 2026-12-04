'use strict';

const { SERVER } = require('./lib/app-config');

class ServerClient {
  constructor(server) {
    const config = server || {};
    // آدرس و مسیرها ثابت‌اند؛ فقط توکن از تنظیمات می‌آید.
    this.baseUrl = SERVER.baseUrl;
    this.token = String(config.token || '').trim();
    this.pushPath = SERVER.pushPath;
  }

  get configured() {
    return Boolean(this.token);
  }

  async request(path, options = {}) {
    if (!this.configured) {
      throw new Error('توکن دسترسی را در صفحهٔ «اتصال به سرور» وارد کنید.');
    }
    const url = `${this.baseUrl}${path.startsWith('/') ? path : `/${path}`}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeout || 15000);
    try {
      const response = await fetch(url, {
        method: options.method || 'GET',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.token}`,
        },
        body: options.body ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });
      const text = await response.text();
      let payload = null;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        payload = text ? { message: text.slice(0, 300) } : null;
      }
      if (!response.ok) {
        const detail = payload?.message || payload?.error || `HTTP ${response.status}`;
        throw new Error(`سرور پاسخ خطا داد (${response.status}): ${detail}`);
      }
      return payload;
    } catch (error) {
      if (error.name === 'AbortError') {
        throw new Error('سرور در زمان مقرر پاسخ نداد. اتصال اینترنت و سرور را بررسی کنید.');
      }
      const code = error?.cause?.code || error?.code || '';
      if (/^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ECONNRESET|ETIMEDOUT|ENETUNREACH|EHOSTUNREACH)$/.test(code)) {
        throw new Error('اتصال به اینترنت برقرار نیست یا سرور فلو پوشاک در دسترس نیست.');
      }
      if (error instanceof TypeError) {
        throw new Error('اتصال به اینترنت برقرار نیست یا سرور فلو پوشاک در دسترس نیست.');
      }
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async test() {
    const startedAt = Date.now();
    const payload = await this.request(SERVER.pingPath);
    return {
      elapsedMs: Date.now() - startedAt,
      deviceCount: Number(payload?.deviceCount ?? 0),
      tokenName: payload?.tokenName || '',
    };
  }

  async push({ device, info, users, punches }) {
    const payload = await this.request(this.pushPath, {
      method: 'POST',
      body: {
        deviceSerial: info?.serial || '',
        deviceName: device?.name || '',
        deviceIp: device?.ip || '',
        users: users || [],
        punches: punches || [],
        sentAt: new Date().toISOString(),
      },
    });
    return {
      accepted: payload?.accepted ?? payload?.data?.accepted ?? null,
      message: payload?.message || 'داده‌ها به سرور ارسال شد.',
    };
  }

  // فهرست پرسنل ثبت‌شده در سامانهٔ فلو پوشاک برای نوشتن روی دستگاه
  async listUsers() {
    const payload = await this.request(SERVER.usersPath);
    const users = payload?.users ?? payload?.data?.users;
    if (!Array.isArray(users)) {
      throw new Error('پاسخ سرور فهرست پرسنل معتبر نبود.');
    }
    return {
      users: users
        .map((user) => ({
          userId: String(user.userId ?? user.employeeNo ?? user.code ?? '').trim(),
          name: String(user.name ?? user.fullName ?? '').trim(),
          card: Number(user.card ?? 0) || 0,
          privilege: Number(user.privilege ?? 0) || 0,
          password: String(user.password ?? ''),
        }))
        .filter((user) => user.userId), 
    };
  }
}

module.exports = { ServerClient };
