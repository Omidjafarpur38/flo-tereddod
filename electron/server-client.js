'use strict';

class ServerClient {
  constructor(server) {
    const config = server || {};
    this.baseUrl = String(config.baseUrl || '').trim().replace(/\/+$/, '');
    this.token = String(config.token || '').trim();
    this.pushPath = String(config.pushPath || '/api/attendance/device-sync').trim();
  }

  get configured() {
    return Boolean(this.baseUrl && this.token);
  }

  async request(path, options = {}) {
    if (!this.configured) {
      throw new Error('آدرس سرور و توکن را در صفحهٔ «اتصال به سرور» وارد کنید.');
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
      if (error.name === 'AbortError') throw new Error('سرور در زمان مقرر پاسخ نداد.');
      throw error;
    } finally {
      clearTimeout(timer);
    }
  }

  async test() {
    const startedAt = Date.now();
    const payload = await this.request('/api/attendance/device-ping');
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
}

module.exports = { ServerClient };
