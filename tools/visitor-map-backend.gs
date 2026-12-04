/**
 * I Learn English Here — Visitor Map backend (free Google Apps Script web app)
 * by Online Business Awareness
 *
 * What it stores (nothing personal):
 *   - LIVE visitors: approximate city (from the browser's time zone), kept 2 minutes in cache only.
 *   - PINS students choose to add: random id, colour, emoji avatar, level, rounded spot (~10 km), last-seen time.
 *   No names, no photos, no IP addresses, no free text.
 *
 * SETUP (about 3 minutes, once):
 *   1. Go to https://script.google.com  →  New project  →  name it "ILEH Visitor Map".
 *   2. Delete the sample code, paste this whole file, Save.
 *   3. Run the function "setup" once (top bar) → Allow the permissions (it only creates its own Google Sheet).
 *   4. Deploy → New deployment → type "Web app" → Execute as: Me → Who has access: Anyone → Deploy.
 *   5. Copy the Web app URL (ends in /exec) and give it to Claude (or paste it into assets/ileh-map.js, EP = '...').
 */

var LIVE_SECONDS = 120;          // a pin "lights up" if seen in the last 2 minutes
var MAX_PINS = 5000;             // oldest pins are trimmed beyond this
var PIN_DAYS = 365;              // pins not seen for a year fade off the map
var COLOURS = 8, EMOJIS = 16, LEVELS = 6;

function setup() {
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('SHEET_ID')) {
    var ss = SpreadsheetApp.create('ILEH Visitor Map pins');
    ss.getSheets()[0].setName('pins').appendRow(['id', 'lat', 'lon', 'colour', 'emoji', 'level', 'cc', 'first', 'last', 'visits']);
    p.setProperty('SHEET_ID', ss.getId());
  }
  return p.getProperty('SHEET_ID');
}

function sheet_() {
  var id = PropertiesService.getScriptProperties().getProperty('SHEET_ID') || setup();
  return SpreadsheetApp.openById(id).getSheetByName('pins');
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function num_(v, lo, hi, dp) {
  v = Number(v); if (!isFinite(v)) return null;
  v = Math.max(lo, Math.min(hi, v)); var m = Math.pow(10, dp); return Math.round(v * m) / m;
}
function int_(v, max) { v = parseInt(v, 10); return (v >= 0 && v < max) ? v : 0; }
function id_(v) { v = String(v || ''); return /^[a-z0-9]{8,24}$/.test(v) ? v : null; }
function cc_(v) { v = String(v || '').toUpperCase(); return /^[A-Z]{2}$/.test(v) ? v : ''; }

/* ---------- live presence (cache only, never written to the sheet) ---------- */
function liveGet_() {
  var raw = CacheService.getScriptCache().get('live');
  var now = Date.now(), live = raw ? JSON.parse(raw) : {}, k;
  for (k in live) if (now - live[k].t > LIVE_SECONDS * 1000) delete live[k];
  return live;
}
function beat_(d) {
  var id = id_(d.id); if (!id) return;
  var lat = num_(d.lat, -85, 85, 1), lon = num_(d.lon, -180, 180, 1);
  if (lat === null || lon === null) return;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(3000)) return;
  try {
    var live = liveGet_();
    live[id] = { t: Date.now(), lat: lat, lon: lon, cc: cc_(d.cc) };
    var keys = Object.keys(live); if (keys.length > 2000) delete live[keys[0]];
    CacheService.getScriptCache().put('live', JSON.stringify(live), 600);
  } finally { lock.releaseLock(); }
}

/* ---------- pins (opt-in, saved) ---------- */
function pinsRead_() {
  var c = CacheService.getScriptCache(), raw = c.get('pins');
  if (raw) return JSON.parse(raw);
  var v = sheet_().getDataRange().getValues(), now = Date.now(), list = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i]; if (!r[0]) continue;
    if (now - Number(r[8]) > PIN_DAYS * 864e5) continue;
    list.push({ id: String(r[0]), lat: r[1], lon: r[2], c: r[3], e: r[4], l: r[5], cc: r[6], last: Number(r[8]) });
  }
  try { c.put('pins', JSON.stringify(list), 300); } catch (e) {}
  return list;
}
function pin_(d) {
  var id = id_(d.id); if (!id) return { ok: false };
  var lat = num_(d.lat, -85, 85, 1), lon = num_(d.lon, -180, 180, 1);
  if (lat === null || lon === null) return { ok: false };
  var lock = LockService.getScriptLock(); lock.waitLock(8000);
  try {
    var sh = sheet_(), v = sh.getDataRange().getValues(), now = Date.now(), row = -1;
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) { row = i + 1; break; }
    var rec = [id, lat, lon, int_(d.c, COLOURS), int_(d.e, EMOJIS), int_(d.l, LEVELS), cc_(d.cc)];
    if (row > 0) {
      sh.getRange(row, 1, 1, 7).setValues([rec]);
      sh.getRange(row, 9, 1, 2).setValues([[now, Number(v[row - 1][9] || 1) + 1]]);
    } else {
      sh.appendRow(rec.concat([now, now, 1]));
      if (sh.getLastRow() - 1 > MAX_PINS) sh.deleteRow(2);
    }
    CacheService.getScriptCache().remove('pins');
  } finally { lock.releaseLock(); }
  return { ok: true };
}
function seen_(d) {   // returning student with a pin: refresh "last visited" at most every 6 hours
  var id = id_(d.id); if (!id) return;
  var c = CacheService.getScriptCache(); if (c.get('seen_' + id)) return;
  c.put('seen_' + id, '1', 21600);
  var lock = LockService.getScriptLock(); if (!lock.tryLock(5000)) return;
  try {
    var sh = sheet_(), v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
    for (var i = 1; i < v.length; i++) if (String(v[i][0]) === id) {
      var r = i + 1, n = Number(sh.getRange(r, 10).getValue() || 1);
      sh.getRange(r, 9, 1, 2).setValues([[Date.now(), n + 1]]);
      c.remove('pins'); break;
    }
  } finally { lock.releaseLock(); }
}
function unpin_(d) {
  var id = id_(d.id); if (!id) return { ok: false };
  var lock = LockService.getScriptLock(); lock.waitLock(8000);
  try {
    var sh = sheet_(), v = sh.getRange(1, 1, sh.getLastRow(), 1).getValues();
    for (var i = v.length - 1; i >= 1; i--) if (String(v[i][0]) === id) sh.deleteRow(i + 1);
    CacheService.getScriptCache().remove('pins');
  } finally { lock.releaseLock(); }
  return { ok: true };
}

/* ---------- web app ---------- */
function snapshot_() {
  var live = liveGet_(), pins = pinsRead_(), now = Date.now(), dots = {}, liveIds = {}, k;
  for (k in live) {
    liveIds[k] = 1;
    var key = live[k].lat + ',' + live[k].lon;
    dots[key] = dots[key] || { lat: live[k].lat, lon: live[k].lon, n: 0, cc: live[k].cc };
    dots[key].n++;
  }
  var outPins = pins.map(function (p) {
    return { k: p.id.slice(0, 6), lat: p.lat, lon: p.lon, c: p.c, e: p.e, l: p.l, cc: p.cc,
             live: liveIds[p.id] ? 1 : 0, ago: Math.round((now - p.last) / 36e5) };   // hours since last visit
  });
  return { ok: true, live: Object.keys(dots).map(function (x) { return dots[x]; }), liveCount: Object.keys(live).length, pins: outPins, t: now };
}

function doGet(e) { return out_(snapshot_()); }

function doPost(e) {
  var d = {}; try { d = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false }); }
  var a = String(d.a || '');
  if (a === 'beat') { beat_(d); if (d.pinned) seen_(d); return out_(snapshot_()); }
  if (a === 'pin') { beat_(d); var r = pin_(d); var s = snapshot_(); s.ok = r.ok; return out_(s); }
  if (a === 'unpin') { return out_(unpin_(d)); }
  return out_({ ok: false });
}
