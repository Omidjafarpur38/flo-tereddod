'use strict';

const ExcelJS = require('exceljs');
const { PRIVILEGES } = require('../zk/constants');

// عنوان‌های رایج ستون‌ها در فایل اکسل پرسنل
const HEADER_ALIASES = {
  userId: ['شماره پرسنلی', 'کد پرسنلی', 'شماره پرسنل', 'کد پرسنل', 'کد', 'شناسه', 'userid', 'user id', 'id', 'personnel id', 'employee no'],
  name: ['نام', 'نام و نام خانوادگی', 'نام کامل', 'name', 'full name'],
  card: ['شماره کارت', 'کارت', 'card', 'card no', 'card number'],
  privilege: ['سطح دسترسی', 'دسترسی', 'privilege', 'level'],
  password: ['رمز', 'رمز عبور', 'کلمه عبور', 'password'],
};

const PRIVILEGE_ALIASES = {
  'کاربر عادی': 0,
  'مدیر ثبت‌نام': 1,
  'مدیر ثبت نام': 1,
  'مدیر': 2,
  'مدیر ارشد': 3,
  'مهمان': 4,
  'کاربر مهمان': 4,
};

const MAX_ROWS = 5000;

function normalize(value) {
  return String(value ?? '')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function latinDigits(value) {
  return String(value ?? '')
    .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

function cellText(cell) {
  const value = cell?.value;
  if (value == null) return '';
  if (typeof value === 'object') {
    if (value.text != null) return String(value.text).trim();
    if (value.richText) return value.richText.map((part) => part.text || '').join('').trim();
    if (value.result != null) return String(value.result).trim();
    return '';
  }
  return String(value).trim();
}

function findColumns(row) {
  const columns = {};
  row.eachCell({ includeEmpty: false }, (cell, index) => {
    const text = normalize(cellText(cell));
    if (!text) return;
    for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
      if (columns[key]) continue;
      if (aliases.some((alias) => normalize(alias) === text)) columns[key] = index;
    }
  });
  return columns;
}

function parsePrivilege(value) {
  const text = normalize(value);
  if (!text) return 0;
  if (PRIVILEGE_ALIASES[text] != null) return PRIVILEGE_ALIASES[text];
  const number = Number(latinDigits(text));
  if (Number.isInteger(number) && number >= 0 && number <= 8) return number;
  // نام سطح‌هایی که در PRIVILEGES آمده‌اند
  for (const [key, label] of Object.entries(PRIVILEGES)) {
    if (normalize(label) === text) return Number(key);
  }
  return 0;
}

async function loadWorkbook(filePath) {
  const workbook = new ExcelJS.Workbook();
  if (/\.csv$/i.test(filePath)) {
    await workbook.csv.readFile(filePath);
  } else {
    await workbook.xlsx.readFile(filePath);
  }
  return workbook;
}

async function readPeople(filePath) {
  const workbook = await loadWorkbook(filePath);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('فایل اکسل هیچ برگه‌ای ندارد.');

  const columns = findColumns(sheet.getRow(1));
  if (!columns.userId) {
    throw new Error('ستون «شماره پرسنلی» در فایل پیدا نشد. فایل نمونه را دانلود و مطابق آن تکمیل کنید.');
  }

  const users = [];
  const skipped = [];
  const seen = new Set();
  const lastRow = Math.min(sheet.rowCount, MAX_ROWS + 1);

  for (let rowNumber = 2; rowNumber <= lastRow; rowNumber += 1) {
    const row = sheet.getRow(rowNumber);
    const userId = latinDigits(cellText(row.getCell(columns.userId))).replace(/[^\dA-Za-z_-]/g, '').trim();
    const name = columns.name ? cellText(row.getCell(columns.name)) : '';
    if (!userId && !name) continue;
    if (!userId) {
      skipped.push({ row: rowNumber, reason: 'شماره پرسنلی خالی است.' });
      continue;
    }
    if (seen.has(userId)) {
      skipped.push({ row: rowNumber, reason: `شمارهٔ ${userId} تکراری است.` });
      continue;
    }
    if (!name) {
      skipped.push({ row: rowNumber, reason: 'نام خالی است.' });
      continue;
    }
    seen.add(userId);
    const cardText = columns.card ? latinDigits(cellText(row.getCell(columns.card))) : '';
    users.push({
      userId,
      name,
      card: Number(cardText.replace(/\D/g, '')) || 0,
      privilege: columns.privilege ? parsePrivilege(cellText(row.getCell(columns.privilege))) : 0,
      password: columns.password ? cellText(row.getCell(columns.password)) : '',
    });
  }

  if (sheet.rowCount > MAX_ROWS + 1) {
    skipped.push({ row: MAX_ROWS + 2, reason: `بیش از ${MAX_ROWS} ردیف خوانده نشد.` });
  }
  if (!users.length) {
    throw new Error('در فایل، پرسنل معتبری پیدا نشد. ستون شمارهٔ پرسنلی و نام را بررسی کنید.');
  }
  return { users, skipped };
}

async function writeTemplate(filePath) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'فلو تردد';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('پرسنل', { views: [{ rightToLeft: true }] });
  sheet.columns = [
    { header: 'شماره پرسنلی', key: 'userId', width: 18 },
    { header: 'نام', key: 'name', width: 30 },
    { header: 'شماره کارت', key: 'card', width: 18 },
    { header: 'سطح دسترسی', key: 'privilege', width: 18 },
    { header: 'رمز', key: 'password', width: 14 },
  ];
  sheet.addRow({ userId: '1001', name: 'مثال: علی رضایی', card: '', privilege: 'کاربر عادی', password: '' });
  sheet.getRow(1).font = { bold: true };
  sheet.getRow(1).alignment = { horizontal: 'center' };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEDE7F6' } };

  const guide = workbook.addWorksheet('راهنما', { views: [{ rightToLeft: true }] });
  guide.columns = [{ width: 100 }];
  [
    'راهنمای فایل ورود پرسنل به فلو تردد',
    '',
    '۱. ردیف اول عنوان ستون‌هاست؛ آن را تغییر ندهید.',
    '۲. هر ردیف یک پرسنل است. شمارهٔ پرسنلی و نام اجباری‌اند.',
    '۳. شمارهٔ کارت اختیاری است و فقط عدد پذیرفته می‌شود.',
    '۴. سطح دسترسی: کاربر عادی، مدیر ثبت‌نام، مدیر، مدیر ارشد یا مهمان.',
    '۵. رمز اختیاری است و روی دستگاه ذخیره می‌شود.',
    '۶. ردیف نمونه را پاک کنید و پرسنل خود را وارد کنید.',
  ].forEach((line) => guide.addRow([line]));
  guide.getRow(1).font = { bold: true, size: 13 };

  await workbook.xlsx.writeFile(filePath);
  return filePath;
}

module.exports = { readPeople, writeTemplate };
