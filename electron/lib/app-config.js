'use strict';

// آدرس سرور و مسیرهای API ثابت‌اند و از داخل برنامه قابل تغییر نیستند.
// برای تغییر، این فایل را ویرایش و نسخه‌ی تازه بسازید.
const SERVER = Object.freeze({
  baseUrl: 'https://poshakerp.top',
  pingPath: '/api/attendance/device-ping',
  pushPath: '/api/attendance/device-sync',
  usersPath: '/api/attendance/device-users',
});

// نام فایل دانلود شامل نسخه است تا کاربر نسخهٔ درست را تشخیص دهد.
const APP_VERSION = (() => {
  try {
    return require('../../package.json').version;
  } catch {
    return '';
  }
})();
const DOWNLOAD_URL = APP_VERSION
  ? `https://poshakerp.top/downloads/FloTereddod-Setup-${APP_VERSION}.exe`
  : 'https://poshakerp.top/downloads/FloTereddod-Setup.exe';

module.exports = { SERVER, DOWNLOAD_URL, APP_VERSION };
