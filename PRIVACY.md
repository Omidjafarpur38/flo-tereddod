# Privacy policy

Flo Tereddod (فلو تردد) is a desktop client for ZKTeco attendance devices. This page lists
exactly what it stores and what it sends.

## Local data

- Device settings (name, address, port, communication key) and the optional server token are stored
  in `%APPDATA%\FloTereddod\config.json` on this PC.
- Staff records, attendance records and activity logs read from the devices are cached locally so the
  app can show them without a device connection.
- Backups you export are written only to the path you choose.

## Data sent over the network

| When | Where | What |
|---|---|---|
| Device connection | the device's own IP address on your LAN | protocol commands to read or write staff and attendance data |
| Connection test and manual/automatic sync, only after you enter a token | the ERP server `https://poshakerp.top` | device serial, name and IP; staff rows (user id, name, card, privilege); attendance punches; the timestamp of the send; the Bearer token you entered |
| Update check | `https://poshakerp.top` | a plain HTTPS request for the update manifest; the server sees your IP address and time, as with any web request |

The server address is fixed in `electron/lib/app-config.js`. The app does not contact any other
third-party service.

## What the app does not do

- No analytics, advertising, tracking, crash reporting or telemetry.
- No reading of documents, browser data, e-mail, contacts, clipboard, screen, keyboard, camera,
  microphone or location.
- No scanning of the local network beyond the device addresses you configure.
- No writing of tokens, device communication keys or backup contents into the activity log.

## Your choices

- Leave the server token empty to use the app fully offline.
- Remove `%APPDATA%\FloTereddod` after uninstalling to delete the local cache and settings.

Questions: info@flopoushak.ir
