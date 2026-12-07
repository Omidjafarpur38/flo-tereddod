'use strict';

const { contextBridge, ipcRenderer } = require('electron');
const { formatJalali } = require('./lib/jalali');
const { SERVER, DOWNLOAD_URL } = require('./lib/app-config');

const on = (channel) => (callback) => {
  const listener = (_event, payload) => callback(payload);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
};

contextBridge.exposeInMainWorld('flo', {
  bootstrap: () => ipcRenderer.invoke('app:bootstrap'),
  saveConfig: (patch) => ipcRenderer.invoke('config:save', patch),
  saveDevice: (device) => ipcRenderer.invoke('device:save', device),
  deleteDevice: (id) => ipcRenderer.invoke('device:delete', id),
  testDevice: (device) => ipcRenderer.invoke('device:test', device),
  refreshDeviceStatus: () => ipcRenderer.invoke('device:status:refresh'),
  deviceInfo: (deviceId) => ipcRenderer.invoke('device:info', deviceId),
  syncDevice: (deviceId) => ipcRenderer.invoke('device:sync', deviceId),
  syncAll: () => ipcRenderer.invoke('device:sync-all'),
  deviceUsers: (deviceId, refresh) => ipcRenderer.invoke('device:users', { deviceId, refresh }),
  devicePunches: (deviceId, userId) => ipcRenderer.invoke('device:punches', { deviceId, userId }),
  deviceCommand: (deviceId, command) => ipcRenderer.invoke('device:command', { deviceId, command }),
  setDeviceTime: (deviceId) => ipcRenderer.invoke('device:set-time', deviceId),
  backupDevice: (deviceId) => ipcRenderer.invoke('device:backup', deviceId),
  pickBackup: () => ipcRenderer.invoke('backup:pick'),
  restoreBackup: (deviceId, backup) => ipcRenderer.invoke('device:restore', { deviceId, backup }),
  writeUsers: (deviceId, users) => ipcRenderer.invoke('device:write-users', { deviceId, users }),
  pickExcel: () => ipcRenderer.invoke('people:pick-excel'),
  saveExcelTemplate: () => ipcRenderer.invoke('people:template'),
  serverUsers: () => ipcRenderer.invoke('server:users'),
  setSyncPaused: (paused) => ipcRenderer.invoke('sync:pause', paused),
  setSyncOption: (key, value) => ipcRenderer.invoke('sync:option', { key, value }),
  transferUsers: (sourceId, targetId, userIds) =>
    ipcRenderer.invoke('device:transfer', { sourceId, targetId, userIds }),
  startLive: (deviceId) => ipcRenderer.invoke('device:live:start', deviceId),
  stopLive: () => ipcRenderer.invoke('device:live:stop'),
  serverTest: (server) => ipcRenderer.invoke('server:test', server),
  serverPush: (deviceId) => ipcRenderer.invoke('server:push', deviceId),
  logList: (filter) => ipcRenderer.invoke('log:list', filter),
  logClear: () => ipcRenderer.invoke('log:clear'),
  checkUpdates: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  downloadUpdate: () => ipcRenderer.invoke('update:manual'),
  openDataFolder: () => ipcRenderer.invoke('app:data-folder'),
  formatJalali: (input, withTime = true) => formatJalali(input, withTime),
  links: Object.freeze({ server: SERVER.baseUrl, download: DOWNLOAD_URL }),
  onLivePunch: on('live:punch'),
  onLiveStatus: on('live:status'),
  onDeviceStatus: on('device:status'),
  onSyncProgress: on('sync:progress'),
  onSyncFinished: on('sync:finished'),
  onSyncPaused: on('sync:paused'),
  onSyncSmart: on('sync:smart'),
  onNetStatus: on('net:status'),
  onUpdateStatus: on('update:status'),
});
