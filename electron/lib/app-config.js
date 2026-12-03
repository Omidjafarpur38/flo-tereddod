'use strict';

// آدرس سرور و مسیرهای API ثابت‌اند و از داخل برنامه قابل تغییر نیستند.
// برای تغییر، این فایل را ویرایش و نسخه‌ی تازه بسازید.
const SERVER = Object.freeze({
  baseUrl: 'https://poshakerp.top',
  pingPath: '/api/attendance/device-ping',
  pushPath: '/api/attendance/device-sync',
});

// لینک پایدار دانلود نصب‌کننده (روی سرور خودمان؛ همیشه آخرین نسخه).
const DOWNLOAD_URL = 'https://poshakerp.top/downloads/FloTereddod-Setup.exe';

module.exports = { SERVER, DOWNLOAD_URL };
