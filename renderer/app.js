'use strict';

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

  const ICONS = {
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 0 0-14-4.5L4 9"/><path d="M4 5v4h4"/><path d="M4 13a8 8 0 0 0 14 4.5L20 15"/><path d="M20 19v-4h-4"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4l10-10a2.5 2.5 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9 7V5h6v2M6.5 7l.8 13h9.4l.8-13"/><path d="M10 11v5M14 11v5"/></svg>',
    plug: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3v5M15 3v5"/><path d="M6.5 8h11v3.5a5.5 5.5 0 0 1-11 0z"/><path d="M12 17v4"/></svg>',
    users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 20c0-3.2 2.5-5.3 5.5-5.3s5.5 2.1 5.5 5.3"/><circle cx="17.5" cy="9" r="2.4"/><path d="M16.5 14.9c2.4.3 4 2.2 4 4.6"/></svg>',
    wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14.7 6.3a4 4 0 0 0 5 5l-9.4 9.4a2.2 2.2 0 0 1-3.1 0l-2-2a2.2 2.2 0 0 1 0-3.1Z"/><path d="M14.7 6.3 17 4a4 4 0 0 1 3 3l-2.3 2.3"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 7.6v.01"/></svg>',
    clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    power: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v8"/><path d="M7 5.6a8 8 0 1 0 10 0"/></svg>',
    eraser: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6.5-6.5a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L15 18H9z"/><path d="M10 20h9"/></svg>',
    volume: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3l4 3.5v-12l-4 3.5z"/><path d="M15 9a4 4 0 0 1 0 6"/><path d="M17.5 6.5a7.5 7.5 0 0 1 0 11"/></svg>',
    database: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="6" rx="7.5" ry="3"/><path d="M4.5 6v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6"/><path d="M4.5 12v6c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3v-6"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v11"/><path d="m7.5 10 4.5 4.5 4.5-4.5"/><path d="M4.5 20h15"/></svg>',
    upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V4"/><path d="m7.5 8 4.5-4.5L16.5 8"/><path d="M4.5 20h15"/></svg>',
    radio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2.2"/><path d="M7.8 7.8a6 6 0 0 0 0 8.4M16.2 7.8a6 6 0 0 1 0 8.4"/><path d="M4.9 4.9a10 10 0 0 0 0 14.2M19.1 4.9a10 10 0 0 1 0 14.2"/></svg>',
    server: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="4" width="17" height="6" rx="2"/><rect x="3.5" y="14" width="17" height="6" rx="2"/><path d="M7 7h.01M7 17h.01"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17.2v.01"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    send: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4 3.5 10.5l6.5 2.5 2.5 6.5z"/><path d="M20 4 10 13"/></svg>',
    folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6.5h5l2 2h9v9.5H4z"/></svg>',
    device: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="3" width="16" height="7" rx="2"/><rect x="4" y="14" width="16" height="7" rx="2"/><path d="M8 6.5h.01M8 17.5h.01"/></svg>',
    card: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5.5" width="17" height="13" rx="2.5"/><path d="M3.5 10h17M7 14.5h4"/></svg>',
  };

  const icon = (name) => ICONS[name] || '';

  const PRIVILEGE_LABELS = {
    0: 'کاربر عادی',
    1: 'مدیر ثبت‌نام',
    2: 'مدیر',
    3: 'مدیر ارشد',
    4: 'کاربر مهمان',
  };

  const PAGES = {    devices: { title: 'دستگاه‌ها', subtitle: 'مدیریت دستگاه‌های حضور و غیاب' },
    people: { title: 'پرسنل', subtitle: 'پرسنل ثبت‌شده روی دستگاه و رکوردهای حضور' },
    tools: { title: 'ابزارهای دستگاه', subtitle: 'عملیات مستقیم روی دستگاه انتخاب‌شده' },
    server: { title: 'اتصال به سرور', subtitle: 'ارسال داده‌ها به سرور فلو تردد' },
    sync: { title: 'همگام‌سازی', subtitle: 'دریافت خودکار داده‌ها از دستگاه‌ها' },
    activity: { title: 'گزارش فعالیت‌ها', subtitle: 'سابقهٔ عملیات انجام‌شده در برنامه' },
  };

  const state = {
    ready: false,
    version: '—',
    packaged: false,
    config: { devices: [], server: {}, sync: {}, updates: {}, ui: {} },
    summaries: [],
    log: [],
    page: 'devices',
    deviceQuery: '',
    status: {},
    peopleDeviceId: null,
    peopleUsers: null,
    peopleLoading: false,
    peopleError: '',
    peopleQuery: '',
    selectedUser: null,
    punches: [],
    punchesLoading: false,
    punchFilter: 'all',
    importPreview: null,
    toolsDeviceId: null,
    toolInfo: null,
    toolBusy: '',
    live: { running: false, deviceId: null, rows: [] },
    logFilter: { level: '', search: '' },
    sync: { running: false, done: 0, total: 0 },
    update: { state: 'idle' },
    busy: '',
    net: { online: true },
  };

  // ---------- utilities ----------
  const esc = (value) =>
    String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));

  const fa = (value) => new Intl.NumberFormat('fa-IR').format(Number(value) || 0);
  const jalali = (input, withTime = true) => {
    try {
      return window.flo.formatJalali(input, withTime);
    } catch {
      return '—';
    }
  };

  function since(iso) {
    if (!iso) return '—';
    const diff = Date.now() - new Date(iso).getTime();
    if (!Number.isFinite(diff)) return '—';
    const minutes = Math.round(diff / 60000);
    if (minutes < 1) return 'همین حالا';
    if (minutes < 60) return `${fa(minutes)} دقیقه پیش`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${fa(hours)} ساعت پیش`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${fa(days)} روز پیش`;
    return jalali(iso, false);
  }

  async function call(promise) {
    const result = await promise;
    if (!result || result.ok !== true) throw new Error(result?.error || 'خطای نامشخص رخ داد.');
    return result.data;
  }

  function toast(message, kind = 'success') {
    const root = $('#toast-root');
    const element = document.createElement('div');
    element.className = `toast ${kind}`;
    element.innerHTML = `<span>${esc(message)}</span><button type="button" aria-label="بستن">×</button>`;
    element.querySelector('button').addEventListener('click', () => element.remove());
    root.appendChild(element);
    setTimeout(() => element.remove(), kind === 'error' ? 8000 : 4500);
  }

  const deviceById = (id) => state.config.devices.find((device) => device.id === id) || null;
  const summaryFor = (id) => state.summaries.find((item) => item.deviceId === id) || {};
  const peopleDevice = () => deviceById(state.peopleDeviceId);
  const toolsDevice = () => deviceById(state.toolsDeviceId);

  function statusBadge(deviceId) {
    const status = state.status[deviceId];
    if (!status) return '<span class="badge neutral">بررسی نشده</span>';
    if (status.state === 'testing') return '<span class="badge warn">در حال تست…</span>';
    if (status.state === 'disabled') return '<span class="badge neutral">غیرفعال</span>';
    const checked = status.at ? `آخرین بررسی: ${jalali(status.at)}` : '';
    if (status.state === 'ok') return `<span class="badge success" title="${esc(checked)}">آنلاین</span>`;
    const title = [status.error, checked].filter(Boolean).join(' — ');
    return `<span class="badge error" title="${esc(title)}">آفلاین</span>`;
  }

  const pad2 = (value) => String(value).padStart(2, '0');
  const clockText = (input) => {
    const date = input instanceof Date ? input : new Date(input);
    if (Number.isNaN(date.getTime())) return '—';
    return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`;
  };
  const WEEKDAYS = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
  const weekdayOf = (date) => WEEKDAYS[date.getDay()] || '';
  const jalaliDate = (date) => {
    try {
      return window.flo.formatJalali(date, false);
    } catch {
      return '—';
    }
  };

  function deviceClockRows() {
    if (!state.config.devices.length) return '<span class="muted text-sm">دستگاهی ثبت نشده است.</span>';
    return state.config.devices
      .map((device) => {
        const status = state.status[device.id] || {};
        const online = status.state === 'ok';
        const time = online && status.deviceTime ? clockText(status.deviceTime) : '—';
        const note = !device.active
          ? 'غیرفعال'
          : online
            ? `آخرین خواندن: ${status.at ? clockText(status.at) : '—'}`
            : status.at
              ? `آفلاین — بررسی ${clockText(status.at)}`
              : 'در انتظار بررسی…';
        return `<div class="clock-device">
          <span class="clock-device-name">${esc(device.name)}</span>
          <strong class="clock-device-time mono">${esc(time)}</strong>
          <span class="clock-device-note ${online ? 'ok' : 'off'}">${esc(note)}</span>
        </div>`;
      })
      .join('');
  }

  function clockBar() {
    const now = new Date();
    return `<div class="clock-bar card">
      <div class="clock-block">
        <span class="clock-label">${icon('clock')} ساعت سیستم</span>
        <strong class="clock-value mono" id="sys-clock">${clockText(now)}</strong>
        <span class="clock-sub" id="sys-date">${jalaliDate(now)} · ${weekdayOf(now)}</span>
      </div>
      <div class="clock-block">
        <span class="clock-label">تاریخ شمسی</span>
        <strong class="clock-value" id="sys-jdate">${jalaliDate(now)}</strong>
        <span class="clock-sub" id="sys-weekday">${weekdayOf(now)}</span>
      </div>
      <div class="clock-block clock-devices-block">
        <span class="clock-label">${icon('device')} ساعت دستگاه</span>
        <div class="clock-devices">${deviceClockRows()}</div>
      </div>
    </div>`;
  }

  function tickClock() {
    const now = new Date();
    const time = $('#sys-clock');
    if (time) time.textContent = clockText(now);
    const date = $('#sys-date');
    if (date) date.textContent = `${jalaliDate(now)} · ${weekdayOf(now)}`;
    const jdate = $('#sys-jdate');
    if (jdate) jdate.textContent = jalaliDate(now);
    const weekday = $('#sys-weekday');
    if (weekday) weekday.textContent = weekdayOf(now);
  }

  // ---------- layout ----------
  function render() {
    if (!state.ready) return;
    const activeElement = document.activeElement;
    const focusId = activeElement?.id || null;
    const caret = activeElement && 'selectionStart' in activeElement ? activeElement.selectionStart : null;

    $$('.nav-item').forEach((button) => button.classList.toggle('active', button.dataset.page === state.page));
    const page = PAGES[state.page];
    $('#page-title').textContent = page.title;
    $('#page-subtitle').textContent = page.subtitle;

    const view =
      state.page === 'devices'
        ? viewDevices()
        : state.page === 'people'
          ? viewPeople()
          : state.page === 'tools'
            ? viewTools()
            : state.page === 'server'
              ? viewServer()
              : state.page === 'sync'
                ? viewSync()
                : viewActivity();

    $('#topbar-actions').innerHTML = view.actions || '';
    $('#content').innerHTML = view.body;
    renderUpdateCard();
    renderNet();

    if (focusId) {
      const element = document.getElementById(focusId);
      if (element) {
        element.focus({ preventScroll: true });
        if (caret != null && typeof element.setSelectionRange === 'function') {
          element.setSelectionRange(caret, caret);
        }
      }
    }
  }

  function renderNet() {
    const pill = $('#net-pill');
    const text = $('#net-text');
    if (!pill || !text) return;
    pill.classList.toggle('online', Boolean(state.net.online));
    pill.classList.toggle('offline', !state.net.online);
    text.textContent = state.net.online ? 'اینترنت متصل است' : 'اینترنت قطع است';
    pill.title = state.net.online
      ? 'ارتباط اینترنت برقرار است.'
      : 'برای همگام‌سازی و ارسال به سرور به اینترنت نیاز است.';
  }

  function renderUpdateCard() {    const title = $('#update-title');
    const text = $('#update-text');
    const dot = $('#update-dot');
    const button = $('#update-button');
    if (!text || !button) return;
    dot.className = 'update-dot';
    button.style.display = 'none';
    title.textContent = 'بروزرسانی';

    const update = state.update;
    switch (update.state) {
      case 'checking':
        dot.classList.add('busy');
        text.textContent = 'در حال بررسی نسخهٔ جدید…';
        break;
      case 'available':
        dot.classList.add('warn');
        title.textContent = 'نسخهٔ جدید';
        text.textContent = `نسخهٔ ${update.version || ''} آمادهٔ دانلود است.`;
        break;
      case 'downloading':
        dot.classList.add('busy');
        text.textContent = `در حال دانلود ${fa(update.percent || 0)}٪`;
        break;
      case 'downloaded':
        dot.classList.add('warn');
        title.textContent = 'آمادهٔ نصب';
        text.textContent = `نسخهٔ ${update.version || ''} دانلود شد.`;
        button.style.display = '';
        button.textContent = 'نصب و راه‌اندازی مجدد';
        button.dataset.action = 'install-update';
        break;
      case 'available-manual':
        dot.classList.add('warn');
        title.textContent = 'نسخهٔ جدید';
        text.textContent = `نسخهٔ ${update.version || ''} روی سرور آماده است. دانلود و نصب کنید.`;
        button.style.display = '';
        button.textContent = 'دانلود نسخهٔ جدید';
        button.dataset.action = 'download-update';
        break;
      case 'current':
        text.textContent = 'برنامه به‌روز است.';
        break;
      case 'offline':
        dot.classList.add('warn');
        text.textContent = 'برای بررسی بروزرسانی، اتصال اینترنت برقرار نیست.';
        button.style.display = '';
        button.textContent = 'تلاش دوباره';
        button.dataset.action = 'check-update';
        break;
      case 'dev':
        dot.classList.add('warn');
        text.textContent = 'بررسی نسخه فقط در نسخهٔ نصب‌شده فعال است.';
        break;
      case 'error':
        dot.classList.add('warn');
        text.textContent = (update.message || 'بررسی نسخه ناموفق بود.').slice(0, 120);
        button.style.display = '';
        button.textContent = 'تلاش دوباره';
        button.dataset.action = 'check-update';
        break;
      default:
        text.textContent = 'نسخهٔ نصب‌شده را بررسی کنید.';
        button.style.display = '';
        button.textContent = 'بررسی بروزرسانی';
        button.dataset.action = 'check-update';
    }
  }

  // ---------- devices ----------
  function viewDevices() {
    const devices = state.config.devices.filter((device) => {
      const needle = state.deviceQuery.trim().toLowerCase();
      if (!needle) return true;
      return `${device.name} ${device.ip} ${device.note}`.toLowerCase().includes(needle);
    });
    const totalUsers = state.summaries.reduce((sum, item) => sum + (item.userCount || 0), 0);
    const totalPunches = state.summaries.reduce((sum, item) => sum + (item.punchCount || 0), 0);
    const activeCount = state.config.devices.filter((device) => device.active).length;
    const online = Object.values(state.status).filter((item) => item.state === 'ok').length;
    const lastSync = state.summaries
      .map((item) => item.updatedAt)
      .filter(Boolean)
      .sort()
      .pop();

    const actions = `
      <button class="btn" data-action="sync-all">${icon('refresh')} همگام‌سازی همه</button>
      <button class="btn btn-primary" data-action="add-device">${icon('plus')} افزودن دستگاه</button>`;

    const rows = devices
      .map((device) => {
        const summary = summaryFor(device.id);
        const toolsActive = state.live.running && state.live.deviceId === device.id;
        return `
        <tr>
          <td>
            <div class="device-name">
              <span class="device-avatar">${icon('device')}</span>
              <div>
                <strong>${esc(device.name)}</strong>
                <span>${device.active ? 'فعال' : 'غیرفعال'}${device.note ? ` · ${esc(device.note)}` : ''}</span>
              </div>
            </div>
          </td>
          <td class="mono">${esc(device.ip)}:${esc(device.port)}</td>
          <td><span class="badge plain">${device.udp ? 'UDP' : 'TCP'}</span> <span class="muted text-sm">${device.encoding === 'utf8' ? 'UTF-8' : device.encoding === 'cp1256' ? 'CP1256' : 'ASCII'}</span></td>
          <td>${summary.userCount ? fa(summary.userCount) : '—'}</td>
          <td>${summary.punchCount ? fa(summary.punchCount) : '—'}</td>
          <td>${statusBadge(device.id)}${toolsActive ? ' <span class="badge warn">ورود و خروج لحظه‌ای</span>' : ''}</td>
          <td class="muted text-sm" title="${summary.updatedAt ? esc(jalali(summary.updatedAt)) : ''}">${since(summary.updatedAt)}</td>
          <td>
            <div class="actions">
              <button class="icon-btn" title="تست اتصال" aria-label="تست اتصال ${esc(device.name)}" data-action="test-device" data-id="${device.id}">${icon('plug')}</button>
              <button class="icon-btn" title="پرسنل" aria-label="پرسنل ${esc(device.name)}" data-action="goto-people" data-id="${device.id}">${icon('users')}</button>
              <button class="icon-btn" title="ابزارها" aria-label="ابزارهای ${esc(device.name)}" data-action="goto-tools" data-id="${device.id}">${icon('wrench')}</button>
              <button class="icon-btn" title="ویرایش" aria-label="ویرایش ${esc(device.name)}" data-action="edit-device" data-id="${device.id}">${icon('edit')}</button>
              <button class="icon-btn danger" title="حذف" aria-label="حذف ${esc(device.name)}" data-action="delete-device" data-id="${device.id}">${icon('trash')}</button>
            </div>
          </td>
        </tr>`;
      })
      .join('');

    const body = `
      ${clockBar()}
      <div class="stats">
        <div class="stat card accent">
          <div class="stat-label">دستگاه‌های ثبت‌شده</div>
          <div class="stat-value">${fa(state.config.devices.length)} <small>دستگاه</small></div>
          <div class="stat-sub">${fa(activeCount)} دستگاه فعال در همگام‌سازی</div>
        </div>
        <div class="stat card">
          <div class="stat-label">پرسنل روی دستگاه‌ها</div>
          <div class="stat-value">${fa(totalUsers)} <small>نفر</small></div>
          <div class="stat-sub">جمع پرسنل دریافت‌شده</div>
        </div>
        <div class="stat card">
          <div class="stat-label">رکوردهای حضور</div>
          <div class="stat-value">${fa(totalPunches)}</div>
          <div class="stat-sub">ذخیره‌شده در این رایانه</div>
        </div>
        <div class="stat card">
          <div class="stat-label">وضعیت</div>
          <div class="stat-value" style="font-size:19px">${fa(online)} آنلاین</div>
          <div class="stat-sub">آخرین همگام‌سازی: ${since(lastSync)}</div>
        </div>
        <div class="stat card">
          <div class="stat-label">اینترنت</div>
          <div class="stat-value" style="font-size:19px">${state.net.online ? 'متصل' : 'قطع'}</div>
          <div class="stat-sub">${state.net.online ? 'ارسال به سرور ممکن است' : 'همگام‌سازی با سرور انجام نمی‌شود'}</div>
        </div>
      </div>
      ${
        state.config.sync?.paused
          ? `<div class="notice warn" style="margin-bottom:14px">${icon('alert')}<span>همگام‌سازی خودکار متوقف است. برای ادامه، از صفحهٔ «همگام‌سازی» یا آیکون کنار ساعت، همگام‌سازی را دوباره فعال کنید.</span></div>`
          : ''
      }

      <div class="card">
        <div class="card-head">
          <div>
            <h2>فهرست دستگاه‌ها</h2>
            <p>برای شروع، دستگاه ZKTeco خود را اضافه کنید.</p>
          </div>
          <div class="search">
            ${icon('search')}
            <input id="device-search" data-search="devices" value="${esc(state.deviceQuery)}" placeholder="جستجوی نام یا IP" aria-label="جستجوی دستگاه" />
          </div>
        </div>
        ${
          devices.length
            ? `<div class="table-wrap">
                <table class="table">
                  <thead>
                    <tr>
                      <th>دستگاه</th><th>آدرس</th><th>پروتکل</th><th>پرسنل</th><th>رکورد</th><th>وضعیت</th><th>آخرین همگام‌سازی</th><th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>${rows}</tbody>
                </table>
              </div>`
            : `<div class="empty">
                <span class="empty-icon">${icon('device')}</span>
                <strong>هنوز دستگاهی اضافه نشده است</strong>
                <p>آدرس IP دستگاه حضور و غیاب را وارد کنید تا پرسنل و رکوردهای حضور به‌صورت خودکار دریافت شوند.</p>
                <button class="btn btn-primary" data-action="add-device">${icon('plus')} افزودن دستگاه</button>
              </div>`
        }
      </div>`;

    return { actions, body };
  }

  function openDeviceModal(device) {
    const data = device || {
      name: '',
      ip: '',
      port: 4370,
      commKey: '',
      udp: false,
      encoding: 'cp1256',
      active: true,
      note: '',
    };
    openModal(`
      <form id="device-form" data-id="${esc(data.id || '')}">
        <div class="modal-head">
          <div>
            <h2>${data.id ? 'ویرایش دستگاه' : 'افزودن دستگاه جدید'}</h2>
            <p>اطلاعات اتصال دستگاه ZKTeco را وارد کنید.</p>
          </div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="بستن">${icon('x')}</button>
        </div>
        <div class="modal-body">
          <div class="field">
            <label for="d-name">نام دستگاه</label>
            <input id="d-name" name="name" class="input" maxlength="60" required placeholder="مثلاً درب ورودی فروشگاه" value="${esc(data.name)}" />
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="d-ip">آدرس IP</label>
              <input id="d-ip" name="ip" class="input ltr" required placeholder="192.168.1.201" value="${esc(data.ip)}" />
            </div>
            <div class="field">
              <label for="d-port">پورت</label>
              <input id="d-port" name="port" type="number" min="1" max="65535" class="input ltr" value="${esc(data.port)}" />
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="d-key">کلید ارتباط (Comm Key)</label>
              <input id="d-key" name="commKey" class="input ltr" placeholder="در صورت تنظیم بودن" value="${esc(data.commKey)}" />
            </div>
            <div class="field">
              <label for="d-enc">کدگذاری نام</label>
              <select id="d-enc" name="encoding" class="select">
                <option value="cp1256" ${data.encoding !== 'utf8' && data.encoding !== 'ascii' ? 'selected' : ''}>Windows-1256 (فارسی)</option>
                <option value="utf8" ${data.encoding === 'utf8' ? 'selected' : ''}>UTF-8</option>
                <option value="ascii" ${data.encoding === 'ascii' ? 'selected' : ''}>ASCII</option>
              </select>
            </div>
          </div>
          <label class="check">
            <input type="checkbox" name="udp" ${data.udp ? 'checked' : ''} />
            <span>ارتباط از نوع UDP<small>اگر ارتباط TCP برقرار نشد، این گزینه را فعال کنید.</small></span>
          </label>
          <label class="check">
            <input type="checkbox" name="active" ${data.active !== false ? 'checked' : ''} />
            <span>دستگاه فعال است<small>در همگام‌سازی خودکار شرکت کند.</small></span>
          </label>
          <div class="field">
            <label for="d-note">یادداشت</label>
            <input id="d-note" name="note" class="input" maxlength="120" placeholder="مثلاً طبقهٔ دوم" value="${esc(data.note)}" />
          </div>
          <div id="device-test-result"></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn" data-action="test-device-form">${icon('plug')} تست اتصال</button>
          <span class="spacer"></span>
          <button type="button" class="btn btn-ghost" data-action="close-modal">انصراف</button>
          <button type="submit" class="btn btn-primary">ذخیرهٔ دستگاه</button>
        </div>
      </form>
    `);
    setTimeout(() => $('#d-name')?.focus(), 30);
  }

  function formToDevice(form) {
    const data = new FormData(form);
    return {
      id: form.dataset.id || undefined,
      name: String(data.get('name') || ''),
      ip: String(data.get('ip') || '').trim(),
      port: Number(data.get('port') || 4370),
      commKey: String(data.get('commKey') || ''),
      udp: data.get('udp') === 'on',
      encoding: String(data.get('encoding') || 'cp1256'),
      active: data.get('active') === 'on',
      note: String(data.get('note') || ''),
    };
  }

  // ---------- people ----------
  function viewPeople() {
    if (!state.config.devices.length) {
      return {
        actions: `<button class="btn btn-primary" data-action="add-device">${icon('plus')} افزودن دستگاه</button>`,
        body: `<div class="card"><div class="empty">
          <span class="empty-icon">${icon('users')}</span>
          <strong>برای دیدن پرسنل، ابتدا دستگاه اضافه کنید</strong>
          <p>پرسنل از روی دستگاه ZKTeco خوانده می‌شوند.</p>
          <button class="btn btn-primary" data-action="add-device">${icon('plus')} افزودن دستگاه</button>
        </div></div>`,
      };
    }

    const device = peopleDevice() || state.config.devices[0];
    if (!state.peopleDeviceId) state.peopleDeviceId = device.id;
    const summary = summaryFor(device.id);
    const needle = state.peopleQuery.trim().toLowerCase();
    const users = (state.peopleUsers || []).filter((user) => {
      if (!needle) return true;
      return `${user.name} ${user.userId} ${user.card}`.toLowerCase().includes(needle);
    });

    const options = state.config.devices
      .map((item) => `<option value="${item.id}" ${item.id === device.id ? 'selected' : ''}>${esc(item.name)} — ${esc(item.ip)}</option>`)
      .join('');

    const rows = users
      .map(
        (user, index) => `
        <tr>
          <td class="muted">${fa(index + 1)}</td>
          <td><strong>${esc(user.name)}</strong></td>
          <td class="mono">${esc(user.userId)}</td>
          <td class="mono">${user.card ? esc(user.card) : '—'}</td>
          <td>${esc(user.privilegeLabel)}</td>
          <td>
            <div class="actions">
              <button class="btn btn-xs" data-action="open-user" data-id="${esc(user.userId)}">پروفایل و رکوردها</button>
              <button class="btn btn-xs btn-ghost" data-action="edit-person" data-id="${esc(user.userId)}">${icon('edit')} ویرایش نام</button>
              <button class="btn btn-xs btn-ghost" data-action="transfer-user" data-id="${esc(user.userId)}">انتقال</button>
            </div>
          </td>
        </tr>`,
      )
      .join('');

    const actions = `
      <button class="btn" data-action="excel-template">${icon('download')} فایل نمونهٔ اکسل</button>
      <button class="btn" data-action="import-excel">${icon('upload')} ورود از اکسل</button>
      <button class="btn" data-action="server-receive">${icon('server')} دریافت از سرور</button>
      <button class="btn" data-action="add-person">${icon('plus')} افزودن پرسنل</button>
      <button class="btn btn-primary" data-action="refresh-people">${icon('refresh')} دریافت از دستگاه</button>`;

    const body = `
      <div class="card" style="margin-bottom:14px">
        <div class="card-pad row-between" style="flex-wrap:wrap; gap:12px">
          <div class="row" style="gap:10px">
            <span class="device-avatar">${icon('device')}</span>
            <div>
              <select id="people-device" class="select" aria-label="انتخاب دستگاه" style="min-width:250px">${options}</select>
              <div class="muted text-sm" style="margin-top:5px">
                ${since(summary.updatedAt)} همگام‌سازی شده
                <span class="dot-sep"></span> ${fa(summary.userCount || 0)} پرسنل
                <span class="dot-sep"></span> ${fa(summary.punchCount || 0)} رکورد
              </div>
            </div>
          </div>
          <div class="search" style="flex:1; max-width:300px">
            ${icon('search')}
            <input id="people-search" data-search="people" value="${esc(state.peopleQuery)}" placeholder="جستجوی نام یا شمارهٔ پرسنلی" aria-label="جستجوی پرسنل" />
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <div>
            <h2>پرسنل دستگاه</h2>
            <p>${esc(device.name)} — ${esc(device.ip)}:${esc(device.port)}</p>
          </div>
          <div class="row">
            ${state.peopleLoading ? '<span class="spinner"></span>' : ''}
            <button class="btn btn-sm" data-action="refresh-people">${icon('refresh')} دریافت از دستگاه</button>
          </div>
        </div>
        ${state.peopleError ? `<div style="padding:14px 18px"><div class="notice warn">${icon('alert')}<span>${esc(state.peopleError)}</span></div></div>` : ''}
        ${
          state.peopleLoading && !state.peopleUsers
            ? '<div class="loading-row"><span class="spinner"></span> در حال خواندن پرسنل از دستگاه…</div>'
            : users.length
              ? `<div class="table-wrap"><table class="table">
                  <thead><tr><th>#</th><th>نام</th><th>شمارهٔ پرسنلی</th><th>کارت</th><th>سطح دسترسی</th><th>عملیات</th></tr></thead>
                  <tbody>${rows}</tbody>
                </table></div>`
              : `<div class="empty">
                  <span class="empty-icon">${icon('users')}</span>
                  <strong>${state.peopleUsers ? 'پرسنلی پیدا نشد' : 'پرسنل این دستگاه دریافت نشده است'}</strong>
                  <p>${state.peopleUsers ? 'عبارت جستجو را تغییر دهید.' : 'با دکمهٔ «دریافت از دستگاه»، پرسنل را از روی دستگاه بخوانید.'}</p>
                  <button class="btn btn-primary" data-action="refresh-people">${icon('refresh')} دریافت از دستگاه</button>
                </div>`
        }
      </div>`;

    return { actions, body };
  }

  async function loadPeople(refresh = false) {
    const device = peopleDevice() || state.config.devices[0];
    if (!device) return;
    state.peopleDeviceId = device.id;
    state.peopleLoading = true;
    state.peopleError = '';
    if (refresh) state.peopleUsers = null;
    render();
    try {
      const data = await call(window.flo.deviceUsers(device.id, refresh));
      state.peopleUsers = data.users || [];
      if (refresh) {
        toast(`${fa(state.peopleUsers.length)} پرسنل از ${device.name} دریافت شد.`);
        if (data.summaries) state.summaries = data.summaries;
      }
    } catch (error) {
      state.peopleError = error.message;
    } finally {
      state.peopleLoading = false;
      render();
    }
  }

  async function openUser(userId) {
    const device = peopleDevice();
    if (!device) return;
    const user = (state.peopleUsers || []).find((item) => item.userId === userId);
    if (!user) return;
    state.selectedUser = user;
    state.punches = [];
    state.punchFilter = 'all';
    state.punchesLoading = true;
    openDrawer(user, device);
    try {
      const data = await call(window.flo.devicePunches(device.id, userId));
      state.punches = data.punches || [];
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      state.punchesLoading = false;
      openDrawer(user, device);
    }
  }

  function openDrawer(user, device) {
    const allPunches = state.punches || [];
    const punches =
      state.punchFilter === 'unsynced' ? allPunches.filter((punch) => !punch.synced) : allPunches;
    const rows = punches
      .slice(0, 200)
      .map(
        (punch) => `
        <div class="punch-item">
          <span class="punch-date">${esc(punch.jalali)}</span>
          <span class="row" style="gap:8px">
            ${
              punch.synced
                ? `<span class="badge success" title="به سرور ارسال شده">${icon('check')} همگام‌شده</span>`
                : '<span class="badge plain">ارسال‌نشده</span>'
            }
            <span class="punch-time">${esc(punch.time)}</span>
          </span>
        </div>`,
      )
      .join('');

    closeDrawer();
    const root = $('#modal-root');
    const wrapper = document.createElement('div');
    wrapper.className = 'drawer-overlay';
    wrapper.dataset.drawer = '1';
    wrapper.innerHTML = `
      <aside class="drawer" role="dialog" aria-modal="true" aria-label="پروفایل ${esc(user.name)}">
        <div class="drawer-head">
          <div class="row-between">
            <div class="profile-top" style="margin:0">
              <div class="avatar-lg">${esc((user.name || '؟').trim().charAt(0))}</div>
              <div>
                <h3>${esc(user.name)}</h3>
                <p>${esc(device.name)}</p>
              </div>
            </div>
            <button type="button" class="icon-btn" data-action="close-drawer" aria-label="بستن">${icon('x')}</button>
          </div>
        </div>
        <div class="drawer-body">
          <div class="kv">
            <div><span>شمارهٔ پرسنلی</span><strong class="mono">${esc(user.userId)}</strong></div>
            <div><span>شمارهٔ کارت</span><strong class="mono">${user.card ? esc(user.card) : '—'}</strong></div>
            <div><span>سطح دسترسی</span><strong>${esc(user.privilegeLabel)}</strong></div>
            <div><span>شناسهٔ داخلی</span><strong class="mono">${esc(user.uid)}</strong></div>
          </div>

          <div class="row" style="gap:8px">
            <button class="btn btn-sm" data-action="edit-person" data-id="${esc(user.userId)}">${icon('edit')} ویرایش نام</button>
            <button class="btn btn-sm" data-action="transfer-user" data-id="${esc(user.userId)}">${icon('send')} انتقال به دستگاه دیگر</button>
            <button class="btn btn-sm btn-ghost" data-action="refresh-people">${icon('refresh')} به‌روزرسانی</button>
          </div>

          <div class="section-title">
            <span>رکوردهای حضور</span>
            <small>${state.punchesLoading ? 'در حال خواندن…' : `${fa(allPunches.length)} رکورد`}</small>
          </div>
          <div class="segmented" role="group" aria-label="فیلتر رکوردها" style="margin-bottom:10px; align-self:flex-start">
            <button data-action="punch-filter" data-filter="all" class="${state.punchFilter === 'all' ? 'active' : ''}">همه</button>
            <button data-action="punch-filter" data-filter="unsynced" class="${state.punchFilter === 'unsynced' ? 'active' : ''}">ارسال‌نشده‌ها</button>
          </div>
          ${
            state.punchesLoading
              ? '<div class="loading-row"><span class="spinner"></span> در حال خواندن…</div>'
              : rows
                ? `<div class="punch-list">${rows}</div>`
                : '<div class="empty" style="padding:24px 10px"><p>برای این پرسنل رکوردی ذخیره نشده است.</p></div>'
          }
          <p class="muted text-sm" style="margin-top:12px">
            رکوردها از آخرین همگام‌سازی روی این رایانه خوانده می‌شوند. برای دریافت رکوردهای تازه، از صفحهٔ همگام‌سازی استفاده کنید.
          </p>
        </div>
      </aside>`;
    root.appendChild(wrapper);
    wrapper.addEventListener('mousedown', (event) => {
      if (event.target === wrapper) closeDrawer();
    });
  }

  function closeDrawer() {
    $$('[data-drawer]').forEach((element) => element.remove());
  }

  function openTransferModal(userId) {
    closeDrawer();
    const device = peopleDevice();
    const targets = state.config.devices.filter((item) => item.id !== device?.id);
    if (!targets.length) {
      toast('دستگاه دیگری برای انتقال وجود ندارد.', 'warn');
      return;
    }
    const user = (state.peopleUsers || []).find((item) => item.userId === userId);
    openModal(`
      <form id="transfer-form" data-user="${esc(userId)}">
        <div class="modal-head">
          <div>
            <h2>انتقال پرسنل</h2>
            <p>${esc(user?.name || userId)} از «${esc(device?.name || '')}» به دستگاه مقصد نوشته می‌شود.</p>
          </div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="بستن">${icon('x')}</button>
        </div>
        <div class="modal-body">
          <div class="field">
            <label for="t-target">دستگاه مقصد</label>
            <select id="t-target" name="targetId" class="select">
              ${targets.map((item) => `<option value="${item.id}">${esc(item.name)} — ${esc(item.ip)}</option>`).join('')}
            </select>
          </div>
          <div class="notice">${icon('info')}<span>پرسنل با همان شمارهٔ پرسنلی روی دستگاه مقصد ساخته یا به‌روزرسانی می‌شود. اثر انگشت منتقل نمی‌شود.</span></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-action="close-modal">انصراف</button>
          <button type="submit" class="btn btn-primary">${icon('send')} انتقال</button>
        </div>
      </form>
    `);
  }

  function openPersonModal(user) {
    const device = peopleDevice();
    if (!device) return;
    const data = user || { userId: '', name: '', card: 0, privilege: 0, password: '' };
    openModal(`
      <form id="person-form" data-user="${esc(user ? data.userId : '')}">
        <div class="modal-head">
          <div>
            <h2>${user ? 'ویرایش پرسنل' : 'افزودن پرسنل'}</h2>
            <p>${esc(device.name)} — اطلاعات روی دستگاه نوشته می‌شود.</p>
          </div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="بستن">${icon('x')}</button>
        </div>
        <div class="modal-body">
          <div class="grid-2">
            <div class="field">
              <label for="p-userid">شمارهٔ پرسنلی</label>
              <input id="p-userid" name="userId" class="input ltr" dir="ltr" maxlength="9" required value="${esc(data.userId)}" ${user ? 'readonly' : ''} />
            </div>
            <div class="field">
              <label for="p-name">نام و نام خانوادگی</label>
              <input id="p-name" name="name" class="input" maxlength="40" required value="${esc(data.name)}" />
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="p-card">شمارهٔ کارت</label>
              <input id="p-card" name="card" class="input ltr" dir="ltr" inputmode="numeric" placeholder="اختیاری" value="${data.card ? esc(data.card) : ''}" />
            </div>
            <div class="field">
              <label for="p-privilege">سطح دسترسی</label>
              <select id="p-privilege" name="privilege" class="select">
                ${[0, 1, 2, 3, 4]
                  .map((value) => `<option value="${value}" ${Number(data.privilege) === value ? 'selected' : ''}>${esc(PRIVILEGE_LABELS[value])}</option>`)
                  .join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="p-password">رمز دستگاه</label>
            <input id="p-password" name="password" class="input ltr" dir="ltr" maxlength="8" placeholder="اختیاری" value="${esc(data.password || '')}" />
          </div>
          <div class="notice">${icon('info')}<span>نام فارسی با کدگذاری انتخاب‌شدهٔ دستگاه نوشته می‌شود. اگر نام روی دستگاه درست نبود، در تنظیمات دستگاه «کدگذاری نام» را به Windows-1256 تغییر دهید.</span></div>
        </div>
        <div class="modal-foot">
          <button type="button" class="btn btn-ghost" data-action="close-modal">انصراف</button>
          <button type="submit" class="btn btn-primary">${icon('check')} ذخیره روی دستگاه</button>
        </div>
      </form>
    `);
    setTimeout(() => $('#p-name')?.focus(), 30);
  }

  async function importFromExcel() {
    try {
      const picked = await call(window.flo.pickExcel());
      if (picked.canceled) return;
      openImportPreview(`اکسل «${picked.filePath.split(/[\\/]/).pop()}»`, picked.users, picked.skipped);
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  async function receiveFromServer() {
    try {
      if (!state.config.server?.token) {
        toast('ابتدا در صفحهٔ «اتصال به سرور» توکن دسترسی را وارد کنید.', 'warn');
        return;
      }
      toast('در حال دریافت پرسنل از سرور…');
      const result = await call(window.flo.serverUsers());
      openImportPreview('سامانهٔ فلو پوشاک', result.users, []);
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  function openImportPreview(sourceLabel, users, skipped) {
    const device = peopleDevice();
    if (!device) return;
    state.importPreview = users;
    const list = users
      .slice(0, 30)
      .map(
        (user) =>
          `<tr><td class="mono">${esc(user.userId)}</td><td>${esc(user.name)}</td><td class="mono">${user.card ? esc(user.card) : '—'}</td><td>${esc(PRIVILEGE_LABELS[Number(user.privilege)] || 'کاربر عادی')}</td></tr>`,
      )
      .join('');
    const skippedRows = (skipped || [])
      .slice(0, 8)
      .map((item) => `<li>ردیف ${fa(item.row)}: ${esc(item.reason)}</li>`)
      .join('');
    openModal(
      `
      <div class="modal-head">
        <div>
          <h2>پیش‌نمایش ورود پرسنل</h2>
          <p>${esc(sourceLabel)} — ${fa(users.length)} پرسنل برای «${esc(device.name)}»</p>
        </div>
        <button type="button" class="icon-btn" data-action="close-modal" aria-label="بستن">${icon('x')}</button>
      </div>
      <div class="modal-body">
        <div class="table-wrap" style="max-height:330px; overflow:auto">
          <table class="table">
            <thead><tr><th>شمارهٔ پرسنلی</th><th>نام</th><th>کارت</th><th>سطح دسترسی</th></tr></thead>
            <tbody>${list}</tbody>
          </table>
        </div>
        ${users.length > 30 ? `<p class="muted text-sm" style="margin-top:8px">و ${fa(users.length - 30)} نفر دیگر…</p>` : ''}
        ${skippedRows ? `<div class="notice warn" style="margin-top:12px">${icon('alert')}<span><strong>ردیف‌های نادیده‌گرفته‌شده:</strong><ul style="margin:6px 18px 0">${skippedRows}</ul></span></div>` : ''}
        <div class="notice" style="margin-top:12px">${icon('info')}<span>پرسنل با همین شمارهٔ پرسنلی روی دستگاه ساخته یا به‌روزرسانی می‌شوند. اثر انگشت منتقل نمی‌شود.</span></div>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-action="close-modal">انصراف</button>
        <button type="button" class="btn btn-primary" data-action="import-confirm">${icon('upload')} نوشتن روی دستگاه</button>
      </div>
      `,
      { wide: true },
    );
  }

  function personFromForm(form) {
    const data = new FormData(form);
    return {
      userId: String(data.get('userId') || '').trim(),
      name: String(data.get('name') || '').trim(),
      card: Number(String(data.get('card') || '').replace(/\D/g, '')) || 0,
      privilege: Number(data.get('privilege') || 0) || 0,
      password: String(data.get('password') || ''),
    };
  }

  // ---------- tools ----------
  function viewTools() {
    if (!state.config.devices.length) {
      return {
        actions: `<button class="btn btn-primary" data-action="add-device">${icon('plus')} افزودن دستگاه</button>`,
        body: `<div class="card"><div class="empty">
          <span class="empty-icon">${icon('wrench')}</span>
          <strong>دستگاهی برای ابزارها انتخاب نشده است</strong>
          <p>ابتدا یک دستگاه اضافه کنید.</p>
          <button class="btn btn-primary" data-action="add-device">${icon('plus')} افزودن دستگاه</button>
        </div></div>`,
      };
    }

    const device = toolsDevice() || state.config.devices[0];
    if (!state.toolsDeviceId) state.toolsDeviceId = device.id;
    const summary = summaryFor(device.id);
    const info = state.toolInfo || summary.info || null;
    const live = state.live.running && state.live.deviceId === device.id;

    const options = state.config.devices
      .map((item) => `<option value="${item.id}" ${item.id === device.id ? 'selected' : ''}>${esc(item.name)} — ${esc(item.ip)}</option>`)
      .join('');

    const tool = (name, id, title, description, danger = false) => `
      <button class="tool ${danger ? 'danger' : ''}" data-action="${id}" ${state.toolBusy ? 'disabled' : ''}>
        <span class="tool-icon">${icon(name)}</span>
        <span><strong>${title}</strong><span>${description}</span></span>
      </button>`;

    const actions = `<button class="btn btn-primary" data-action="tool-info">${icon('plug')} اتصال و اطلاعات دستگاه</button>`;

    const body = `
      <div class="card" style="margin-bottom:14px">
        <div class="card-pad row-between" style="flex-wrap:wrap; gap:12px">
          <div class="row" style="gap:10px">
            <span class="device-avatar">${icon('device')}</span>
            <div>
              <select id="tools-device" class="select" aria-label="انتخاب دستگاه" style="min-width:250px">${options}</select>
              <div class="muted text-sm" style="margin-top:5px">${statusBadge(device.id)} <span class="dot-sep"></span> ${device.udp ? 'UDP' : 'TCP'} <span class="dot-sep"></span> ${esc(device.encoding)}</div>
            </div>
          </div>
          ${state.toolBusy ? `<span class="row muted text-sm"><span class="spinner"></span> ${esc(state.toolBusy)}</span>` : ''}
        </div>
      </div>

      <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(170px,1fr))">
        <div class="stat card"><div class="stat-label">شمارهٔ سریال</div><div class="stat-value mono" style="font-size:17px">${esc(info?.serial || '—')}</div><div class="stat-sub">${esc(info?.name || 'نام دستگاه')}</div></div>
        <div class="stat card"><div class="stat-label">فریمور</div><div class="stat-value" style="font-size:17px">${esc(info?.firmware || '—')}</div><div class="stat-sub">${esc(info?.platform || 'پلتفرم نامشخص')}</div></div>
        <div class="stat card"><div class="stat-label">پرسنل / ظرفیت</div><div class="stat-value" style="font-size:20px">${info?.users != null ? fa(info.users) : '—'} <small>/ ${info?.capacity ? fa(info.capacity) : '—'}</small></div><div class="stat-sub">${info?.punches != null ? `${fa(info.punches)} رکورد حضور` : 'رکورد نامشخص'}</div></div>
        <div class="stat card"><div class="stat-label">ساعت دستگاه</div><div class="stat-value" style="font-size:15px">${info?.deviceTime ? esc(jalali(info.deviceTime)) : '—'}</div><div class="stat-sub">آخرین دریافت: ${since(summary.updatedAt)}</div></div>
      </div>

      <div class="card" style="margin-bottom:14px">
        <div class="card-head">
          <div><h2>ابزارها</h2><p>عملیات مستقیم روی ${esc(device.name)}</p></div>
        </div>
        <div class="card-pad">
          <div class="tool-grid">
            ${tool('info', 'tool-info', 'اطلاعات دستگاه', 'سریال، فریمور، ظرفیت و ساعت')}
            ${tool('clock', 'tool-set-time', 'هم‌زمان‌سازی ساعت', 'ساعت دستگاه را با این رایانه تنظیم می‌کند')}
            ${tool('refresh', 'tool-refresh', 'بازخوانی داده', 'دستگاه را برای دریافت دادهٔ تازه آماده می‌کند')}
            ${tool('volume', 'tool-voice', 'تست صدا', 'صدای راهنمای دستگاه را آزمایش می‌کند')}
            ${tool('database', 'tool-backup', 'پشتیبان‌گیری', 'پرسنل و رکوردها در فایل JSON')}
            ${tool('upload', 'tool-restore', 'بازیابی پرسنل', 'نوشتن پرسنل از فایل پشتیبان')}
            ${tool('radio', 'tool-live', live ? 'توقف نمایش لحظه‌ای' : 'ورود و خروج لحظه‌ای تردد', 'نمایش رکوردها در لحظهٔ ثبت')}
            ${tool('power', 'tool-reboot', 'راه‌اندازی مجدد', 'دستگاه را ریست می‌کند', true)}
            ${tool('eraser', 'tool-clear-log', 'پاک کردن لاگ حضور', 'همهٔ رکوردهای دستگاه حذف می‌شود', true)}
          </div>
        </div>
      </div>

      ${
        live
          ? `<div class="card">
              <div class="card-head">
                <div><h2>ورود و خروج لحظه‌ای تردد</h2><p>رکوردهای جدید ${esc(device.name)}</p></div>
                <button class="btn btn-sm btn-danger" data-action="tool-live-stop">${icon('x')} توقف</button>
              </div>
              <div class="live-table">
                <table class="table">
                  <thead><tr><th>زمان</th><th>نام</th><th>شمارهٔ پرسنلی</th></tr></thead>
                  <tbody id="live-body">
                    ${state.live.rows
                      .map(
                        (row) => `<tr><td class="mono">${esc(row.time)}</td><td>${esc(row.name || '—')}</td><td class="mono">${esc(row.userId)}</td></tr>`,
                      )
                      .join('') || '<tr><td colspan="3" class="muted" style="text-align:center;padding:22px">در انتظار ثبت رکورد…</td></tr>'}
                  </tbody>
                </table>
              </div>
            </div>`
          : ''
      }`;

    return { actions, body };
  }

  // ---------- server ----------
  function viewServer() {
    const server = state.config.server || {};
    const links = (typeof window !== 'undefined' && window.flo && window.flo.links) || {};
    const serverUrl = links.server || server.baseUrl || '';
    const downloadUrl = links.download || '';
    const deviceOptions = state.config.devices
      .map((item) => `<option value="${item.id}">${esc(item.name)} — ${esc(item.ip)}</option>`)
      .join('');

    const actions = `<button class="btn btn-primary" data-action="save-server">${icon('check')} ذخیرهٔ تنظیمات</button>`;

    const body = `
      <div class="stats" style="grid-template-columns:repeat(auto-fit,minmax(200px,1fr))">
        <div class="stat card ${server.baseUrl && server.token ? 'accent' : ''}">
          <div class="stat-label">وضعیت اتصال</div>
          <div class="stat-value" style="font-size:19px">${server.baseUrl && server.token ? 'تنظیم‌شده' : 'تنظیم نشده'}</div>
          <div class="stat-sub">${esc(server.baseUrl || 'آدرس سرور خالی است')}</div>
        </div>
        <div class="stat card">
          <div class="stat-label">ارسال خودکار</div>
          <div class="stat-value" style="font-size:19px">${server.autoPush ? 'فعال' : 'غیرفعال'}</div>
          <div class="stat-sub">پس از هر همگام‌سازی موفق</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:14px">
        <div class="card-head"><div><h2>تنظیمات سرور</h2><p>داده به سامانه‌ی حضور و غیاب فلو پوشاک ارسال می‌شود.</p></div></div>
        <div class="card-pad">
          <form id="server-form">
            <div class="field">
              <label for="s-url">آدرس سرور</label>
              <input id="s-url" class="input ltr" dir="ltr" value="${esc(serverUrl)}" readonly aria-readonly="true" tabindex="-1" />
              <span class="hint">این آدرس ثابت است و قابل تغییر نیست.</span>
            </div>
            <div class="field">
              <label for="s-token">توکن دسترسی</label>
              <input id="s-token" name="token" type="password" class="input ltr" dir="ltr" placeholder="توکن API" value="${esc(server.token || '')}" autocomplete="off" />
              <span class="hint">توکن را از «حضور و غیاب ← دستگاه‌ها ← توکن API» در سامانه بسازید.</span>
            </div>
            <label class="check">
              <input type="checkbox" name="autoPush" ${server.autoPush ? 'checked' : ''} />
              <span>ارسال خودکار به سرور<small>بعد از هر همگام‌سازی موفق، داده‌ها ارسال می‌شوند.</small></span>
            </label>
            <div class="form-actions">
              <button type="button" class="btn" data-action="test-server">${icon('plug')} تست اتصال</button>
              <span class="spacer"></span>
              <button type="submit" class="btn btn-primary">${icon('check')} ذخیره</button>
            </div>
          </form>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h2>ارسال دستی دادهٔ یک دستگاه</h2><p>آخرین دادهٔ ذخیره‌شده روی این رایانه ارسال می‌شود.</p></div></div>
        <div class="card-pad">
          ${
            state.config.devices.length
              ? `<div class="row" style="flex-wrap:wrap">
                  <select id="push-device" class="select" style="max-width:330px">${deviceOptions}</select>
                  <button class="btn btn-primary" data-action="push-device">${icon('send')} ارسال به سرور</button>
                </div>`
              : '<p class="muted">ابتدا دستگاه اضافه کنید.</p>'
          }
          <div class="notice" style="margin-top:14px">${icon('info')}<span>اگر پاسخ خطا گرفتید، توکن دسترسی را از سامانه بررسی کنید.</span></div>
        </div>
      </div>

      ${
        downloadUrl
          ? `<div class="card">
        <div class="card-head"><div><h2>دانلود نصب‌کننده</h2><p>برای نصب فلو تردد روی رایانه‌های دیگر فروشگاه، همین نسخه را نصب کنید.</p></div></div>
        <div class="card-pad">
          <div class="row" style="flex-wrap:wrap; align-items:center; gap:12px">
            <a class="btn btn-primary" href="${esc(downloadUrl)}" target="_blank" rel="noopener">${icon('download')} دانلود نسخهٔ ویندوز</a>
            <span class="muted text-sm" dir="ltr">${esc(downloadUrl)}</span>
          </div>
        </div>
      </div>`
          : ''
      }`;

    return { actions, body };
  }

  // ---------- sync ----------
  function viewSync() {
    const sync = state.config.sync || {};
    const rows = state.config.devices
      .map((device) => {
        const summary = summaryFor(device.id);
        return `<tr>
          <td><div class="device-name"><span class="device-avatar">${icon('device')}</span><div><strong>${esc(device.name)}</strong><span>${esc(device.ip)}:${esc(device.port)}</span></div></div></td>
          <td>${statusBadge(device.id)}${device.active ? '' : ' <span class="badge plain">در همگام‌سازی غیرفعال</span>'}</td>
          <td>${summary.userCount ? fa(summary.userCount) : '—'}</td>
          <td>${summary.punchCount ? fa(summary.punchCount) : '—'}</td>
          <td class="muted text-sm" title="${summary.updatedAt ? esc(jalali(summary.updatedAt)) : ''}">${since(summary.updatedAt)}</td>
          <td><button class="btn btn-xs" data-action="sync-one" data-id="${device.id}" ${state.sync.running ? 'disabled' : ''}>${icon('refresh')} همگام‌سازی</button></td>
        </tr>`;
      })
      .join('');

    const percent = state.sync.total ? Math.round((state.sync.done / state.sync.total) * 100) : 0;

    const actions = `
      <button class="btn" data-action="toggle-sync-pause">${icon(sync.paused ? 'refresh' : 'power')} ${sync.paused ? 'ادامهٔ همگام‌سازی' : 'توقف همگام‌سازی'}</button>
      <button class="btn btn-primary" data-action="sync-all" ${state.sync.running ? 'disabled' : ''}>${icon('refresh')} ${state.sync.running ? 'در حال همگام‌سازی…' : 'همگام‌سازی همه'}</button>`;

    const body = `
      ${
        state.net.online
          ? ''
          : `<div class="notice warn" style="margin-bottom:14px">${icon('alert')}<span>اینترنت قطع است؛ همگام‌سازی دستگاه انجام می‌شود ولی ارسال به سرور تا وصل‌شدن اینترنت ناموفق خواهد بود.</span></div>`
      }
      <div class="card" style="margin-bottom:14px">
        <div class="card-head"><div><h2>همگام‌سازی خودکار</h2><p>داده‌های دستگاه‌ها به‌صورت دوره‌ای روی این رایانه ذخیره می‌شوند.</p></div></div>
        <div class="card-pad">
          <div class="row" style="gap:18px; flex-wrap:wrap">
            <label class="check" style="padding:0">
              <input type="checkbox" id="auto-enabled" ${sync.autoEnabled ? 'checked' : ''} />
              <span>همگام‌سازی خودکار فعال باشد</span>
            </label>
            <div class="row" style="gap:8px">
              <label for="auto-interval" class="text-sm muted">هر</label>
              <select id="auto-interval" class="select" style="width:auto">
                ${[5, 10, 15, 30, 60]
                  .map((value) => `<option value="${value}" ${Number(sync.intervalMinutes) === value ? 'selected' : ''}>${fa(value)} دقیقه</option>`)
                  .join('')}
              </select>
            </div>
            <span class="spacer" style="flex:1"></span>
            <button class="btn btn-primary" data-action="sync-all" ${state.sync.running ? 'disabled' : ''}>${icon('refresh')} همگام‌سازی همه</button>
          </div>
          <div style="margin-top:16px">
            <div class="row-between text-sm muted" style="margin-bottom:6px">
              <span>${state.sync.running ? 'در حال دریافت داده…' : 'آخرین اجرا'}</span>
              <span>${state.sync.total ? `${fa(state.sync.done)} از ${fa(state.sync.total)} دستگاه` : '—'}</span>
            </div>
            <div class="progress"><i id="sync-bar" style="width:${state.sync.running ? percent : 0}%"></i></div>
          </div>
        </div>
      </div>

      <div class="card" style="margin-bottom:14px">
        <div class="card-head"><div><h2>حالت هوشمند و صدا</h2><p>ارسال لحظه‌ای تردد و کنترل صدای دستگاه.</p></div></div>
        <div class="card-pad" style="display:grid; gap:14px">
          <label class="check" style="padding:0">
            <input type="checkbox" id="smart-send" ${sync.smartSend ? 'checked' : ''} />
            <span>ارسال هوشمند تردد<small>هر تردد همان لحظه به سرور ارسال می‌شود و منتظر همگام‌سازی نمی‌ماند.</small></span>
          </label>
          <label class="check" style="padding:0">
            <input type="checkbox" id="mute-device" ${sync.muteDevice ? 'checked' : ''} />
            <span>بی‌صدا کردن دستگاه<small>صدای راهنمای دستگاه هنگام ارسال دستور از این رایانه قطع می‌شود.</small></span>
          </label>
          <label class="check" style="padding:0">
            <input type="checkbox" id="auto-launch" ${state.config.ui?.autoLaunch !== false ? 'checked' : ''} />
            <span>اجرا با بالا آمدن ویندوز<small>برنامه در پس‌زمینه (کنار ساعت) بالا می‌آید و همگام‌سازی را شروع می‌کند.</small></span>
          </label>
          <label class="check" style="padding:0">
            <input type="checkbox" id="close-to-tray" ${state.config.ui?.closeToTray !== false ? 'checked' : ''} />
            <span>ماندن در پس‌زمینه با بستن پنجره<small>با ضربدر، برنامه بسته نمی‌شود و کنار ساعت می‌ماند.</small></span>
          </label>
          <div class="notice">${icon('info')}<span>برای توقف یا اجرای دوبارهٔ همگام‌سازی، روی آیکون فلو تردد کنار ساعت کلیک راست کنید.</span></div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><div><h2>وضعیت دستگاه‌ها</h2><p>آخرین دادهٔ ذخیره‌شده برای هر دستگاه</p></div></div>
        ${
          state.config.devices.length
            ? `<div class="table-wrap"><table class="table">
                <thead><tr><th>دستگاه</th><th>وضعیت</th><th>پرسنل</th><th>رکورد</th><th>آخرین همگام‌سازی</th><th>عملیات</th></tr></thead>
                <tbody>${rows}</tbody>
              </table></div>`
            : `<div class="empty"><span class="empty-icon">${icon('refresh')}</span><strong>دستگاهی برای همگام‌سازی نیست</strong><p>ابتدا دستگاه اضافه کنید.</p><button class="btn btn-primary" data-action="add-device">${icon('plus')} افزودن دستگاه</button></div>`
        }
      </div>`;

    return { actions, body };
  }

  // ---------- activity ----------
  function viewActivity() {
    const rows = state.log
      .map((entry) => {
        const level = entry.level === 'success' ? 'موفق' : entry.level === 'warn' ? 'هشدار' : entry.level === 'error' ? 'خطا' : 'اطلاع';
        const className = entry.level === 'success' ? 'success' : entry.level === 'warn' ? 'warn' : entry.level === 'error' ? 'error' : 'plain';
        return `<tr>
          <td class="mono nowrap">${esc(jalali(entry.ts))}</td>
          <td><span class="badge ${className}">${level}</span></td>
          <td>${esc(entry.action || '—')}</td>
          <td class="muted">${esc(entry.deviceName || '—')}</td>
          <td>${esc(entry.message)}</td>
        </tr>`;
      })
      .join('');

    const actions = `<button class="btn btn-danger" data-action="clear-log">${icon('trash')} پاک کردن گزارش</button>`;

    const body = `
      <div class="card">
        <div class="card-head">
          <div><h2>گزارش فعالیت‌ها</h2><p>${fa(state.log.length)} رویداد اخیر</p></div>
          <div class="row">
            <div class="segmented" role="group" aria-label="فیلتر سطح">
              ${[
                ['', 'همه'],
                ['success', 'موفق'],
                ['warn', 'هشدار'],
                ['error', 'خطا'],
              ]
                .map(([value, label]) => `<button data-action="log-level" data-level="${value}" class="${state.logFilter.level === value ? 'active' : ''}">${label}</button>`)
                .join('')}
            </div>
            <div class="search" style="min-width:200px">
              ${icon('search')}
              <input id="log-search" data-search="log" value="${esc(state.logFilter.search)}" placeholder="جستجو در گزارش" aria-label="جستجوی گزارش" />
            </div>
          </div>
        </div>
        ${
          rows
            ? `<div class="table-wrap"><table class="table">
                <thead><tr><th>زمان</th><th>سطح</th><th>رویداد</th><th>دستگاه</th><th>پیام</th></tr></thead>
                <tbody>${rows}</tbody>
              </table></div>`
            : `<div class="empty"><span class="empty-icon">${icon('info')}</span><strong>رویدادی ثبت نشده است</strong><p>عملیات انجام‌شده در برنامه اینجا ثبت می‌شود.</p></div>`
        }
      </div>`;

    return { actions, body };
  }

  // ---------- modal ----------
  function openModal(html, { wide = false } = {}) {
    closeDrawer();
    const root = $('#modal-root');
    root.innerHTML = `<div class="overlay" data-overlay><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true">${html}</div></div>`;
    const overlay = $('[data-overlay]', root);
    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay) closeModal();
    });
  }

  function closeModal() {
    $('#modal-root').innerHTML = '';
    if (confirmResolver) {
      confirmResolver(false);
      confirmResolver = null;
    }
  }

  let confirmResolver = null;

  function confirmDialog({ title, message, confirmLabel = 'تأیید', danger = false }) {
    return new Promise((resolve) => {
      confirmResolver = resolve;
      openModal(`
        <div class="modal-head">
          <div><h2>${esc(title)}</h2><p>${esc(message)}</p></div>
          <button type="button" class="icon-btn" data-action="close-modal" aria-label="بستن">${icon('x')}</button>
        </div>
        <div class="modal-foot" style="border-top:0; margin-top:4px">
          <button type="button" class="btn btn-ghost" data-action="confirm-no">انصراف</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm-yes">${esc(confirmLabel)}</button>
        </div>
      `);
    });
  }

  function settleConfirm(value) {
    if (confirmResolver) {
      confirmResolver(value);
      confirmResolver = null;
    }
    closeModal();
  }

  // ---------- operations ----------
  async function syncAll() {
    if (state.sync.running) return;
    if (!state.config.devices.length) {
      toast('دستگاهی برای همگام‌سازی وجود ندارد.', 'warn');
      return;
    }
    state.sync = { running: true, done: 0, total: state.config.devices.length };
    if (state.page === 'sync') render();
    try {
      const result = await call(window.flo.syncAll());
      state.summaries = result.summaries || state.summaries;
      if (result.failed) toast(`${fa(result.ok)} دستگاه موفق، ${fa(result.failed)} دستگاه ناموفق.`, 'warn');
      else toast(`همگام‌سازی ${fa(result.ok)} دستگاه انجام شد.`);
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      state.sync.running = false;
      render();
    }
  }

  async function syncOne(deviceId) {
    const device = deviceById(deviceId);
    if (!device) return;
    state.sync = { running: true, done: 0, total: 1 };
    if (state.page === 'sync') render();
    try {
      const result = await call(window.flo.syncDevice(deviceId));
      state.summaries = result.summaries || state.summaries;
      toast(`${device.name} همگام‌سازی شد (${fa(result.users?.length || 0)} پرسنل، ${fa(result.punches?.length || 0)} رکورد).`);
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      state.sync.running = false;
      render();
    }
  }

  async function testDevice(deviceId) {
    const device = deviceById(deviceId);
    if (!device) return;
    state.status[deviceId] = { state: 'testing' };
    render();
    try {
      const result = await call(window.flo.testDevice(device));
      state.status[deviceId] = {
        state: 'ok',
        info: result.info,
        deviceTime: result.info?.deviceTime || null,
        at: Date.now(),
      };
      toast(`اتصال به ${device.name} برقرار شد${result.info.serial ? ` — سریال ${result.info.serial}` : ''}.`);
    } catch (error) {
      state.status[deviceId] = { state: 'error', error: error.message, at: Date.now() };
      toast(error.message, 'error');
    } finally {
      render();
    }
  }

  async function toolOperation(action) {
    const device = toolsDevice();
    if (!device) return;
    try {
      switch (action) {
        case 'info': {
          state.toolBusy = 'در حال اتصال…';
          render();
          const result = await call(window.flo.deviceInfo(device.id));
          state.toolInfo = result.info;
          if (result.summaries) state.summaries = result.summaries;
          state.status[device.id] = { state: 'ok', info: result.info, deviceTime: result.info?.deviceTime || null, at: Date.now() };
          toast(`اطلاعات ${device.name} دریافت شد.`);
          break;
        }
        case 'set-time':
          state.toolBusy = 'در حال تنظیم ساعت…';
          render();
          await call(window.flo.setDeviceTime(device.id));
          toast('ساعت دستگاه با این رایانه هم‌زمان شد.');
          break;
        case 'refresh':
          state.toolBusy = 'در حال بازخوانی…';
          render();
          await call(window.flo.deviceCommand(device.id, 'refresh'));
          toast('دستگاه بازخوانی شد.');
          break;
        case 'voice':
          state.toolBusy = 'در حال ارسال فرمان…';
          render();
          await call(window.flo.deviceCommand(device.id, 'test-voice'));
          toast('فرمان تست صدا ارسال شد.');
          break;
        case 'reboot': {
          const yes = await confirmDialog({
            title: 'راه‌اندازی مجدد دستگاه',
            message: `دستگاه «${device.name}» چند لحظه قطع می‌شود. ادامه می‌دهید؟`,
            confirmLabel: 'راه‌اندازی مجدد',
            danger: true,
          });
          if (!yes) return;
          await call(window.flo.deviceCommand(device.id, 'reboot'));
          toast('فرمان راه‌اندازی مجدد ارسال شد.');
          break;
        }
        case 'clear-log': {
          const yes = await confirmDialog({
            title: 'پاک کردن لاگ حضور',
            message: `همهٔ رکوردهای حضور روی «${device.name}» حذف می‌شود. ابتدا همگام‌سازی کنید. ادامه می‌دهید؟`,
            confirmLabel: 'پاک کردن',
            danger: true,
          });
          if (!yes) return;
          await call(window.flo.deviceCommand(device.id, 'clear-log'));
          toast('لاگ حضور دستگاه پاک شد.', 'warn');
          break;
        }
        case 'backup': {
          state.toolBusy = 'در حال خواندن داده‌ها…';
          render();
          const result = await call(window.flo.backupDevice(device.id));
          if (result.canceled) return;
          toast(`پشتیبان ذخیره شد: ${fa(result.counts.users)} پرسنل، ${fa(result.counts.punches)} رکورد.`);
          break;
        }
        case 'restore': {
          const picked = await call(window.flo.pickBackup());
          if (picked.canceled) return;
          const yes = await confirmDialog({
            title: 'بازیابی پرسنل',
            message: `${fa(picked.backup.users.length)} پرسنل از فایل پشتیبان روی «${device.name}» نوشته می‌شود.`,
            confirmLabel: 'بازیابی',
            danger: true,
          });
          if (!yes) return;
          state.toolBusy = 'در حال نوشتن پرسنل…';
          render();
          const result = await call(window.flo.restoreBackup(device.id, picked.backup));
          toast(`${fa(result.written.length)} پرسنل بازیابی شد${result.failed.length ? `، ${fa(result.failed.length)} خطا` : ''}.`, result.failed.length ? 'warn' : 'success');
          break;
        }
        case 'live-start': {
          state.toolBusy = 'در حال اتصال برای لاگ زنده…';
          render();
          await call(window.flo.startLive(device.id));
          state.live = { running: true, deviceId: device.id, rows: [] };
          toast('لاگ زنده فعال شد. اکنون رکوردها را در لحظه می‌بینید.');
          break;
        }
        case 'live-stop':
          await call(window.flo.stopLive()).catch(() => {});
          state.live = { running: false, deviceId: null, rows: [] };
          break;
      }
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      state.toolBusy = '';
      render();
    }
  }

  // ---------- events ----------
  document.addEventListener('click', async (event) => {
    const nav = event.target.closest('.nav-item');
    if (nav) {
      state.page = nav.dataset.page;
      if (state.page === 'people') {
        state.peopleDeviceId = state.peopleDeviceId || state.config.ui?.lastDeviceId || state.config.devices[0]?.id;
        state.peopleUsers = null;
        render();
        if (state.peopleDeviceId) loadPeople(false);
        return;
      }
      if (state.page === 'tools') {
        state.toolsDeviceId = state.toolsDeviceId || state.config.devices[0]?.id;
      }
      if (state.page === 'activity') loadLog();
      render();
      return;
    }

    const actionElement = event.target.closest('[data-action]');
    if (!actionElement) return;
    const action = actionElement.dataset.action;
    const id = actionElement.dataset.id;

    try {
      switch (action) {
        case 'add-device':
          openDeviceModal(null);
          break;
        case 'edit-device':
          openDeviceModal(deviceById(id));
          break;
        case 'delete-device': {
          const device = deviceById(id);
          if (!device) return;
          const yes = await confirmDialog({
            title: 'حذف دستگاه',
            message: `«${device.name}» از فهرست حذف می‌شود. دادهٔ ذخیره‌شدهٔ آن هم پاک خواهد شد.`,
            confirmLabel: 'حذف',
            danger: true,
          });
          if (!yes) return;
          const result = await call(window.flo.deleteDevice(id));
          state.config = result.config;
          state.summaries = result.summaries;
          if (state.peopleDeviceId === id) state.peopleDeviceId = null;
          if (state.toolsDeviceId === id) state.toolsDeviceId = null;
          toast('دستگاه حذف شد.', 'warn');
          render();
          break;
        }
        case 'test-device':
          await testDevice(id);
          break;
        case 'goto-people':
          state.peopleDeviceId = id;
          state.peopleUsers = null;
          state.page = 'people';
          render();
          loadPeople(false);
          break;
        case 'goto-tools':
          state.toolsDeviceId = id;
          state.toolInfo = summaryFor(id).info || null;
          state.page = 'tools';
          render();
          break;
        case 'close-modal':
          closeModal();
          break;
        case 'close-drawer':
          closeDrawer();
          break;
        case 'confirm-yes':
          settleConfirm(true);
          break;
        case 'confirm-no':
          settleConfirm(false);
          break;
        case 'test-device-form': {
          const form = $('#device-form');
          if (!form) return;
          const region = $('#device-test-result');
          region.innerHTML = '<div class="loading-row"><span class="spinner"></span> در حال اتصال…</div>';
          try {
            const result = await call(window.flo.testDevice(formToDevice(form)));
            const info = result.info;
            region.innerHTML = `<div class="notice">${icon('check')}<span>اتصال برقرار شد — سریال ${esc(info.serial || '—')}، فریمور ${esc(info.firmware || '—')}، ${fa(info.users)} پرسنل و ${fa(info.punches)} رکورد (${fa(result.elapsedMs)} میلی‌ثانیه).</span></div>`;
            toast('اتصال با موفقیت برقرار شد.');
          } catch (error) {
            region.innerHTML = `<div class="notice warn">${icon('alert')}<span>${esc(error.message)}</span></div>`;
          }
          break;
        }
        case 'refresh-people':
          await loadPeople(true);
          break;
        case 'open-user':
          await openUser(id);
          break;
        case 'add-person':
          openPersonModal(null);
          break;
        case 'edit-person': {
          const user = (state.peopleUsers || []).find((item) => item.userId === id) || state.selectedUser;
          if (!user) return;
          openPersonModal(user);
          break;
        }
        case 'import-excel':
          await importFromExcel();
          break;
        case 'server-receive':
          await receiveFromServer();
          break;
        case 'excel-template': {
          const result = await call(window.flo.saveExcelTemplate());
          if (!result.canceled) toast(`فایل نمونه ذخیره شد: ${result.filePath}`);
          break;
        }
        case 'import-confirm': {
          const device = peopleDevice();
          const users = state.importPreview || [];
          if (!device || !users.length) return;
          closeModal();
          toast(`در حال نوشتن ${fa(users.length)} پرسنل روی ${device.name}…`, 'warn');
          try {
            const result = await call(window.flo.writeUsers(device.id, users));
            const byId = new Map((state.peopleUsers || []).map((item) => [item.userId, item]));
            for (const user of users) {
              const current = byId.get(user.userId) || { uid: '', privilegeLabel: PRIVILEGE_LABELS[user.privilege] };
              byId.set(user.userId, {
                ...current,
                ...user,
                privilegeLabel: PRIVILEGE_LABELS[user.privilege] || current.privilegeLabel,
              });
            }
            state.peopleUsers = [...byId.values()].sort((a, b) => String(a.userId).localeCompare(String(b.userId), 'fa'));
            if (result.summaries) state.summaries = result.summaries;
            toast(
              `${fa(result.written.length)} پرسنل روی دستگاه نوشته شد${result.failed.length ? `، ${fa(result.failed.length)} خطا` : ''}.`,
              result.failed.length ? 'warn' : 'success',
            );
            render();
          } catch (error) {
            toast(error.message, 'error');
          }
          state.importPreview = null;
          break;
        }
        case 'punch-filter':
          state.punchFilter = actionElement.dataset.filter === 'unsynced' ? 'unsynced' : 'all';
          if (state.selectedUser && peopleDevice()) openDrawer(state.selectedUser, peopleDevice());
          break;
        case 'toggle-sync-pause': {
          const result = await call(window.flo.setSyncPaused(!state.config.sync?.paused));
          state.config = result;
          toast(state.config.sync.paused ? 'همگام‌سازی متوقف شد.' : 'همگام‌سازی دوباره فعال شد.', state.config.sync.paused ? 'warn' : 'success');
          render();
          break;
        }
        case 'transfer-user':
          openTransferModal(id);
          break;
        case 'sync-all':
          await syncAll();
          break;
        case 'sync-one':
          await syncOne(id);
          break;
        case 'tool-info':
        case 'tool-refresh':
        case 'tool-voice':
        case 'tool-reboot':
        case 'tool-clear-log':
        case 'tool-backup':
        case 'tool-restore':
        case 'tool-set-time': {
          const map = {
            'tool-info': 'info',
            'tool-refresh': 'refresh',
            'tool-voice': 'voice',
            'tool-reboot': 'reboot',
            'tool-clear-log': 'clear-log',
            'tool-backup': 'backup',
            'tool-restore': 'restore',
            'tool-set-time': 'set-time',
          };
          await toolOperation(map[action]);
          break;
        }
        case 'tool-live':
          if (state.live.running) {
            await toolOperation('live-stop');
          } else {
            await toolOperation('live-start');
          }
          break;
        case 'tool-live-stop':
          await toolOperation('live-stop');
          break;
        case 'save-server': {
          const form = $('#server-form');
          if (form) form.requestSubmit();
          break;
        }
        case 'test-server': {
          const form = $('#server-form');
          if (!form) return;
          const data = new FormData(form);
          const server = {
            token: String(data.get('token') || ''),
          };
          toast('در حال تست اتصال…');
          try {
            const result = await call(window.flo.serverTest(server));
            toast(`اتصال به سرور برقرار شد (${fa(result.deviceCount)} دستگاه روی سرور، ${fa(result.elapsedMs)} میلی‌ثانیه).`);
          } catch (error) {
            toast(error.message, 'error');
          }
          break;
        }
        case 'push-device': {
          const select = $('#push-device');
          if (!select) return;
          const result = await call(window.flo.serverPush(select.value));
          toast(result.message);
          break;
        }
        case 'log-level':
          state.logFilter.level = actionElement.dataset.level || '';
          await loadLog();
          break;
        case 'clear-log': {
          const yes = await confirmDialog({
            title: 'پاک کردن گزارش',
            message: 'همهٔ گزارش فعالیت‌ها پاک شود؟',
            confirmLabel: 'پاک کردن',
            danger: true,
          });
          if (!yes) return;
          state.log = await call(window.flo.logClear());
          toast('گزارش پاک شد.', 'warn');
          render();
          break;
        }
        case 'check-update':
          state.update = { state: 'checking' };
          renderUpdateCard();
          try {
            const result = await call(window.flo.checkUpdates());
            if (result.state === 'dev') state.update = { state: 'dev' };
            renderUpdateCard();
          } catch (error) {
            state.update = { state: 'error', message: error.message };
            renderUpdateCard();
          }
          break;
        case 'install-update':
          await window.flo.installUpdate().catch((error) => toast(error.message, 'error'));
          break;
        case 'download-update':
          await window.flo.downloadUpdate().catch((error) => toast(error.message, 'error'));
          break;
        case 'open-data':
          await window.flo.openDataFolder();
          break;
        default:
          break;
      }
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  document.addEventListener('submit', async (event) => {
    event.preventDefault();
    const form = event.target;
    try {
      if (form.id === 'device-form') {
        const result = await call(window.flo.saveDevice(formToDevice(form)));
        state.config = result.config;
        state.summaries = result.summaries;
        closeModal();
        toast('دستگاه ذخیره شد.');
        render();
      }

      if (form.id === 'server-form') {
        const data = new FormData(form);
        const server = {
          token: String(data.get('token') || '').trim(),
          autoPush: data.get('autoPush') === 'on',
        };
        state.config = await call(window.flo.saveConfig({ server }));
        toast('تنظیمات سرور ذخیره شد.');
        render();
      }

      if (form.id === 'person-form') {
        const device = peopleDevice();
        if (!device) throw new Error('دستگاهی انتخاب نشده است.');
        const person = personFromForm(form);
        if (!person.userId || !person.name) throw new Error('شمارهٔ پرسنلی و نام اجباری است.');
        const result = await call(window.flo.writeUsers(device.id, [person]));
        if (result.failed?.length) throw new Error(result.failed[0].error || 'نوشتن پرسنل روی دستگاه ناموفق بود.');
        const editing = form.dataset.user;
        const users = [...(state.peopleUsers || [])];
        const index = users.findIndex((item) => item.userId === person.userId);
        const merged = {
          ...(index >= 0 ? users[index] : { uid: '' }),
          ...person,
          privilegeLabel: PRIVILEGE_LABELS[person.privilege] || 'کاربر عادی',
        };
        if (index >= 0) users[index] = merged;
        else users.push(merged);
        state.peopleUsers = users;
        if (result.summaries) state.summaries = result.summaries;
        closeModal();
        toast(editing ? 'نام پرسنل روی دستگاه به‌روزرسانی شد.' : 'پرسنل روی دستگاه ثبت شد.');
        render();
      }

      if (form.id === 'transfer-form') {
        const targetId = new FormData(form).get('targetId');
        const userId = form.dataset.user;
        const result = await call(window.flo.transferUsers(state.peopleDeviceId, targetId, [userId]));
        closeModal();
        toast(`${fa(result.written.length)} پرسنل منتقل شد${result.failed.length ? `، ${fa(result.failed.length)} خطا` : ''}.`, result.failed.length ? 'warn' : 'success');
        render();
      }
    } catch (error) {
      toast(error.message, 'error');
    }
  });

  document.addEventListener('input', (event) => {
    const target = event.target;
    if (target.dataset.search === 'devices') {
      state.deviceQuery = target.value;
      render();
    }
    if (target.dataset.search === 'people') {
      state.peopleQuery = target.value;
      render();
    }
    if (target.dataset.search === 'log') {
      state.logFilter.search = target.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadLog(), 300);
    }
  });

  let searchTimer = null;

  document.addEventListener('change', async (event) => {
    const target = event.target;
    if (target.id === 'smart-send' || target.id === 'mute-device') {
      const key = target.id === 'smart-send' ? 'smartSend' : 'muteDevice';
      try {
        state.config = await call(window.flo.setSyncOption(key, target.checked));
        toast(
          key === 'smartSend'
            ? `ارسال هوشمند ${target.checked ? 'فعال' : 'غیرفعال'} شد.`
            : `صدای دستگاه ${target.checked ? 'قطع' : 'وصل'} شد.`,
          'success',
        );
        render();
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }
    if (target.id === 'auto-launch' || target.id === 'close-to-tray') {
      const key = target.id === 'auto-launch' ? 'autoLaunch' : 'closeToTray';
      try {
        state.config = await call(window.flo.saveConfig({ ui: { [key]: target.checked } }));
        toast('تنظیمات پس‌زمینه ذخیره شد.');
        render();
      } catch (error) {
        toast(error.message, 'error');
      }
      return;
    }
    if (target.id === 'people-device') {
      state.peopleDeviceId = target.value;
      state.peopleUsers = null;
      state.peopleError = '';
      window.flo.saveConfig({ ui: { lastDeviceId: target.value } }).catch(() => {});
      render();
      await loadPeople(false);
      return;
    }
    if (target.id === 'tools-device') {
      state.toolsDeviceId = target.value;
      state.toolInfo = summaryFor(target.value).info || null;
      if (state.live.running && state.live.deviceId !== target.value) {
        await window.flo.stopLive().catch(() => {});
        state.live = { running: false, deviceId: null, rows: [] };
      }
      render();
      return;
    }
    if (target.id === 'auto-enabled' || target.id === 'auto-interval') {
      const enabled = $('#auto-enabled')?.checked;
      const interval = Number($('#auto-interval')?.value || 10);
      try {
        state.config = await call(window.flo.saveConfig({ sync: { autoEnabled: enabled, intervalMinutes: interval } }));
        toast(`همگام‌سازی خودکار ${enabled ? 'فعال' : 'غیرفعال'} شد (هر ${fa(interval)} دقیقه).`);
        render();
      } catch (error) {
        toast(error.message, 'error');
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if ($('[data-drawer]')) closeDrawer();
      else closeModal();
    }
  });

  async function loadLog() {
    try {
      state.log = await call(window.flo.logList(state.logFilter));
      if (state.page === 'activity') render();
    } catch (error) {
      toast(error.message, 'error');
    }
  }

  // ---------- live updates ----------
  window.flo.onLivePunch((punch) => {
    if (!state.live.running) return;
    state.live.rows.unshift(punch);
    if (state.live.rows.length > 60) state.live.rows.pop();
    const body = $('#live-body');
    if (body) {
      body.innerHTML = state.live.rows
        .map(
          (row) => `<tr><td class="mono">${esc(row.time)}</td><td>${esc(row.name || '—')}</td><td class="mono">${esc(row.userId)}</td></tr>`,
        )
        .join('');
    }
  });

  window.flo.onLiveStatus((status) => {
    if (status.state === 'stopped') {
      state.live = { running: false, deviceId: null, rows: [] };
      if (state.page === 'tools') render();
    }
  });

  window.flo.onSyncProgress((progress) => {
    state.sync.running = true;
    state.sync.done = progress.done;
    state.sync.total = progress.total;
    const bar = $('#sync-bar');
    if (bar) bar.style.width = `${Math.round((progress.done / Math.max(1, progress.total)) * 100)}%`;
  });

  window.flo.onSyncFinished(async (result) => {
    if (result.summaries) state.summaries = result.summaries;
    if (result.state === 'done') {
      state.sync.running = false;
      if (result.reason === 'auto' || result.reason === 'startup' || result.reason === 'timer') {
        const ok = result.ok ?? 0;
        const failed = result.failed ?? 0;
        if (failed) toast(`همگام‌سازی خودکار: ${fa(ok)} موفق، ${fa(failed)} ناموفق.`, 'warn');
        else if (ok) toast(`همگام‌سازی خودکار ${fa(ok)} دستگاه انجام شد.`);
      }
      if (state.page === 'sync' || state.page === 'devices') render();
    }
  });

  window.flo.onUpdateStatus((status) => {
    state.update = status;
    renderUpdateCard();
  });

  window.flo.onNetStatus((status) => {
    state.net = { online: status.online !== false };
    renderNet();
    if (state.page === 'devices' || state.page === 'sync') render();
  });

  window.flo.onSyncPaused((status) => {
    state.config = { ...state.config, sync: { ...state.config.sync, paused: Boolean(status.paused) } };
    if (state.page === 'sync' || state.page === 'devices') render();
  });

  window.flo.onSyncSmart((status) => {
    if (status.state === 'error') {
      toast(`اتصال ارسال هوشمند برقرار نشد: ${status.error || 'خطا'}`, 'warn');
    }
    if (status.ok === false) toast(`ارسال لحظه‌ای تردد ناموفق بود: ${status.error || 'خطا'}`, 'error');
  });

  window.flo.onDeviceStatus((status) => {
    if (!status?.deviceId) return;
    state.status[status.deviceId] = { ...(state.status[status.deviceId] || {}), ...status };
    if (state.page === 'devices' || state.page === 'sync' || state.page === 'tools') render();
  });

  // ---------- boot ----------
  (async function boot() {
    try {
      const data = await call(window.flo.bootstrap());
      state.version = data.version;
      state.packaged = data.packaged;
      state.config = data.config;
      state.summaries = data.summaries;
      state.log = data.log;
      state.net = { online: data.network?.online !== false };
      state.peopleDeviceId = data.config.ui?.lastDeviceId || data.config.devices[0]?.id || null;
      state.toolsDeviceId = data.config.devices[0]?.id || null;
      state.ready = true;
      $('#app-version').textContent = data.version;
      render();
      if (data.config.devices.length) render();
      tickClock();
      setInterval(tickClock, 1000);
      if (data.config.devices.length) {
        call(window.flo.refreshDeviceStatus())
          .then((list) => {
            for (const status of Array.isArray(list) ? list : []) {
              if (status?.deviceId) {
                state.status[status.deviceId] = { ...(state.status[status.deviceId] || {}), ...status };
              }
            }
            if (state.page === 'devices' || state.page === 'sync' || state.page === 'tools') render();
          })
          .catch(() => {});
      }
    } catch (error) {
      $('#content').innerHTML = `<div class="card"><div class="empty"><span class="empty-icon">${icon('alert')}</span><strong>برنامه بالا نیامد</strong><p>${esc(error.message)}</p></div></div>`;
    }
  })();
})();
