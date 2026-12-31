/* Repped ⇄ Google Sheets sync.
   Talks only to Google: accounts.google.com (sign-in) and sheets.googleapis.com (your spreadsheet).
   The spreadsheet ID lives in this browser only. Never writes Stacked, Swiped, or Clocked tabs. */
'use strict';
const GS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const GS_API = 'https://sheets.googleapis.com/v4/spreadsheets/';
const GS_GIS = 'https://accounts.google.com/gsi/client';
const K_SID = 'repped_sheet_id', K_CACHE = 'repped_sheet_cache', K_TOK = 'repped_tok', K_CONSENT = 'repped_consented';
const str = v => v == null ? '' : String(v).trim();
const sheetIdFrom = v => { const s = str(v); const m = s.match(/\/d\/([A-Za-z0-9_-]{20,})/); if (m) return m[1]; return /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : ''; };

const ckPath = () => location.pathname.replace(/[^/]*$/, '') || '/';
function cookieGet() { try { const m = document.cookie.match(/(?:^|;\s*)repped_sid=([A-Za-z0-9_-]{20,})/); return m ? m[1] : ''; } catch (e) { return ''; } }
function cookieSet(id) { try { document.cookie = `repped_sid=${id || ''}; path=${ckPath()}; max-age=${id ? 34560000 : 0}; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`; } catch (e) { } }

let idbP = null;
function idb() {
  if (!idbP) idbP = new Promise((res, rej) => {
    try { const r = indexedDB.open('repped', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); }
  });
  return idbP;
}
async function idbGet(k) {
  try { const db = await idb(); return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
  catch (e) { return undefined; }
}
async function idbSet(k, v) {
  try {
    const db = await idb();
    await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); if (v === undefined) tx.objectStore('kv').delete(k); else tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  } catch (e) { }
}

function recoverSheetId() {
  let id = '';
  try { id = localStorage.getItem(K_SID) || ''; } catch (e) { }
  if (!id) id = cookieGet();
  return sheetIdFrom(id);
}

const SY = { sheetId: '', status: 'idle', msg: '', lastSync: 0, syncing: false, token: '', exp: 0, title: '', remoteAt: 0 };
(() => {
  SY.sheetId = recoverSheetId();
  try {
    const t = JSON.parse(sessionStorage.getItem(K_TOK) || 'null'); if (t && t.exp > Date.now()) { SY.token = t.token; SY.exp = t.exp; }
    const c = JSON.parse(localStorage.getItem(K_CACHE) || 'null'); if (c) { SY.lastSync = c.lastSync || 0; SY.remoteAt = c.remoteAt || 0; if (!SY.sheetId && c.sheetId) SY.sheetId = c.sheetId; }
  } catch (e) { }
  if (SY.sheetId) SY.status = SY.token ? 'cached' : 'signin';
})();

const hasToken = () => !!SY.token && Date.now() < SY.exp - 60000;
function clearToken() { SY.token = ''; SY.exp = 0; try { sessionStorage.removeItem(K_TOK); } catch (e) { } }
const clientId = () => str(window.REPPED_CONFIG && window.REPPED_CONFIG.CLIENT_ID);
const clientReady = () => !!clientId();
const gisLoaded = () => !!(window.google && google.accounts && google.accounts.oauth2);
let gisP = null, tokClient = null, tokWait = [];
function loadGis() {
  if (gisLoaded()) return Promise.resolve();
  if (!clientReady()) return Promise.reject(new Error('Google Sign-In Is Not Set Up Yet.'));
  if (!gisP) gisP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = GS_GIS; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error('Could Not Reach Google Sign-In. Are You Offline?')); };
    document.head.appendChild(s);
  });
  return gisP;
}
function finishWait(err, val) { const w = tokWait; tokWait = []; w.forEach(x => err ? x.rej(err) : x.res(val)); }
function signIn(forceConsent) {
  return new Promise((res, rej) => {
    if (!clientReady()) return rej(new Error('Google Sign-In Is Not Set Up Yet.'));
    const go = () => {
      if (!tokClient) tokClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId(), scope: GS_SCOPE,
        callback: r => {
          if (!r || r.error) return finishWait(new Error('Google Sign-In Was Cancelled Or Failed' + (r && r.error ? ' (' + r.error + ')' : '')));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, GS_SCOPE)) return finishWait(new Error('Repped Needs Permission To Edit The Repped Tab On Your Spreadsheet.'));
          SY.token = r.access_token; SY.exp = Date.now() + (+r.expires_in || 3599) * 1000;
          try { sessionStorage.setItem(K_TOK, JSON.stringify({ token: SY.token, exp: SY.exp })); localStorage.setItem(K_CONSENT, '1'); } catch (e) { }
          finishWait(null, SY.token);
        },
        error_callback: e => finishWait(new Error(e && e.type === 'popup_failed_to_open' ? 'The Google Sign-In Popup Was Blocked. Allow Popups And Try Again.' : 'Google Sign-In Was Closed Before Finishing.'))
      });
      tokWait.push({ res, rej });
      let consented = false; try { consented = !!localStorage.getItem(K_CONSENT); } catch (e) { }
      tokClient.requestAccessToken({ prompt: forceConsent || !consented ? 'consent' : '' });
    };
    if (gisLoaded()) go(); else loadGis().then(go, rej);
  });
}

async function gapi(path, opt = {}) {
  if (!hasToken()) throw Object.assign(new Error('Sign In With Google To Sync.'), { auth: true });
  let r;
  try {
    r = await fetch(GS_API + path, { method: opt.method || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + SY.token }, opt.body ? { 'Content-Type': 'application/json' } : {}), body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' });
  } catch (e) { throw Object.assign(new Error('Offline. Your Training Log Is Still Saved On This Device.'), { offline: true }); }
  if (r.status === 401) { clearToken(); throw Object.assign(new Error('Google Sign-In Expired. Tap To Sign In Again.'), { auth: true }); }
  if (!r.ok) {
    let m = ''; try { m = (await r.json()).error.message; } catch (e) { }
    throw Object.assign(new Error(r.status === 404 ? 'Spreadsheet Not Found. Check The Sheet Link.' : r.status === 403 ? 'This Google Account Cannot Edit That Spreadsheet.' : 'Google Sheets Error ' + r.status + (m ? ': ' + m : '')), { status: r.status });
  }
  return r.json();
}
const sidPath = () => encodeURIComponent(SY.sheetId);

function persistCache() {
  const payload = { sheetId: SY.sheetId, lastSync: SY.lastSync, remoteAt: SY.remoteAt, savedAt: Date.now() };
  try { localStorage.setItem(K_CACHE, JSON.stringify(payload)); } catch (e) { }
  idbSet('cache', payload);
}
function setSheetId(id) {
  SY.sheetId = id;
  try { localStorage.setItem(K_SID, id); } catch (e) { }
  cookieSet(id); idbSet('sid', id);
}

async function recoverFromIdb() {
  if (SY.sheetId) return false;
  const sid = sheetIdFrom(await idbGet('sid') || '');
  if (!sid) return false;
  SY.sheetId = sid; try { localStorage.setItem(K_SID, sid); } catch (e) { }
  return true;
}

async function ensureTab() {
  const j = await gapi(sidPath() + '?fields=properties.title,sheets.properties(sheetId,title)');
  SY.title = j.properties && j.properties.title || '';
  const ids = {};
  (j.sheets || []).forEach(s => ids[s.properties.title] = s.properties.sheetId);
  if (ids.ReppedState != null) return;
  await gapi(sidPath() + ':batchUpdate', { method: 'POST', body: { requests: [{ addSheet: { properties: { title: 'ReppedState', gridProperties: { frozenRowCount: 1 } } } }] } });
  await gapi(sidPath() + '/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data: [{ range: 'ReppedState!A1', values: [['key', 'value', 'updated_at']] }] } });
}

function chunk(s, n) { const out = []; for (let i = 0; i < s.length; i += n) out.push(s.slice(i, i + n)); return out.length ? out : ['']; }

async function readState() {
  const j = await gapi(sidPath() + '/values/' + encodeURIComponent('ReppedState!A1:C200'));
  const rows = j.values || [];
  const map = {};
  rows.slice(1).forEach(r => { if (r[0]) map[str(r[0])] = { value: r[1] == null ? '' : String(r[1]), at: str(r[2]) }; });
  return map;
}

async function writeBackup(json, updatedAt) {
  await ensureTab();
  const parts = chunk(json, 40000);
  const values = [['key', 'value', 'updated_at'], ['updated_at', updatedAt, updatedAt], ['parts', String(parts.length), updatedAt]];
  parts.forEach((p, i) => values.push(['part_' + i, p, updatedAt]));
  await gapi(sidPath() + '/values/' + encodeURIComponent('ReppedState!A1:C200') + '?valueInputOption=RAW', { method: 'PUT', body: { values } });
}

async function pullBackup() {
  await ensureTab();
  const map = await readState();
  const n = parseInt(map.parts && map.parts.value, 10) || 0;
  if (!n) return null;
  let json = '';
  for (let i = 0; i < n; i++) json += (map['part_' + i] && map['part_' + i].value) || '';
  const at = Date.parse((map.updated_at && map.updated_at.value) || '') || 0;
  return { json, at };
}

async function syncRepped(localJson, localAt, applyRemote) {
  if (!SY.sheetId) { SY.status = 'idle'; return { pulled: false }; }
  if (SY.syncing) return { pulled: false };
  if (!hasToken()) { SY.status = 'signin'; if (typeof renderSync === 'function') renderSync(); return { pulled: false }; }
  if (navigator.onLine === false) { SY.status = 'offline'; if (typeof renderSync === 'function') renderSync(); return { pulled: false }; }
  SY.syncing = true; SY.status = 'syncing'; if (typeof renderSync === 'function') renderSync();
  let pulled = false;
  try {
    const remote = await pullBackup();
    if (remote && remote.at > (localAt || 0) + 500) {
      applyRemote(remote.json, remote.at);
      pulled = true;
      SY.remoteAt = remote.at;
    } else {
      const stamp = new Date(localAt || Date.now()).toISOString();
      await writeBackup(localJson, stamp);
      SY.remoteAt = localAt || Date.now();
    }
    SY.lastSync = Date.now(); persistCache(); SY.status = 'ok'; SY.msg = '';
  } catch (e) {
    SY.msg = e.message || 'Sync Failed';
    SY.status = e.auth ? 'signin' : e.offline ? 'offline' : 'error';
  } finally {
    SY.syncing = false;
    if (typeof renderSync === 'function') renderSync();
  }
  return { pulled };
}

async function connectSheet(id) {
  const sid = sheetIdFrom(id) || SY.sheetId;
  if (!sid) throw new Error('Paste A Google Sheet Link Or ID.');
  setSheetId(sid);
  if (!hasToken()) await signIn();
}

window.ReppedSync = { SY, sheetIdFrom, recoverSheetId, recoverFromIdb, connectSheet, syncRepped, signIn, loadGis, hasToken, setSheetId, idbGet, idbSet };
