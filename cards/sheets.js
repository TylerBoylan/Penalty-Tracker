/* Swiped ⇄ Google Sheets sync.
   Talks only to Google: accounts.google.com (sign-in) and sheets.googleapis.com (your spreadsheet).
   The spreadsheet ID and cached Swiped tabs live in this browser only. Never writes Stacked tabs. */
'use strict';
const GS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const GS_API = 'https://sheets.googleapis.com/v4/spreadsheets/';
const GS_GIS = 'https://accounts.google.com/gsi/client';
const K_SID = 'swiped_sheet_id', K_STACKED = 'stacked_sheet_id', K_CACHE = 'swiped_sheet_cache', K_TOK = 'swiped_tok', K_CONSENT = 'swiped_consented';
const READ_RANGES = ['SwipedCards!A1:M20', 'SwipedInsights!A1:J50', 'SwipedState!A1:C100'];
const str = v => v == null ? '' : String(v).trim();
const lc = v => str(v).toLowerCase();
const sheetIdFrom = v => { const s = str(v); const m = s.match(/\/d\/([A-Za-z0-9_-]{20,})/); if (m) return m[1]; return /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : ''; };
const num = v => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(/[$,]/g, '')); return isFinite(n) ? n : 0; };

const ckPath = () => location.pathname.replace(/[^/]*$/, '') || '/';
function cookieGet(name) { try { const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + name + '=([A-Za-z0-9_-]{20,})')); return m ? m[1] : ''; } catch (e) { return ''; } }
function cookieSet(id) { try { document.cookie = `swiped_sid=${id || ''}; path=${ckPath()}; max-age=${id ? 34560000 : 0}; SameSite=Strict${location.protocol === 'https:' ? '; Secure' : ''}`; } catch (e) { } }

let idbP = null;
function idbOpen(name) {
  return new Promise((res, rej) => {
    try { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('kv')) r.result.createObjectStore('kv'); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); }
  });
}
function idb() { if (!idbP) idbP = idbOpen('swiped'); return idbP; }
async function idbGet(k, dbName) {
  try {
    const db = dbName ? await idbOpen(dbName) : await idb();
    return await new Promise((res, rej) => { const q = db.transaction('kv').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
  } catch (e) { return undefined; }
}
async function idbSet(k, v) {
  try {
    const db = await idb();
    await new Promise((res, rej) => { const tx = db.transaction('kv', 'readwrite'); if (v === undefined) tx.objectStore('kv').delete(k); else tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
  } catch (e) { }
}

function recoverSheetId() {
  let id = '';
  try { id = localStorage.getItem(K_SID) || localStorage.getItem(K_STACKED) || ''; } catch (e) { }
  if (!id) id = cookieGet('swiped_sid') || cookieGet('stacked_sid') || '';
  return sheetIdFrom(id);
}

const SY = { sheetId: '', status: 'idle', msg: '', lastSync: 0, syncing: false, token: '', exp: 0, title: '', preview: false, data: null };
(() => {
  SY.sheetId = recoverSheetId();
  try {
    const t = JSON.parse(sessionStorage.getItem(K_TOK) || 'null'); if (t && t.exp > Date.now()) { SY.token = t.token; SY.exp = t.exp; }
    const c = JSON.parse(localStorage.getItem(K_CACHE) || 'null'); if (c && c.data) { SY.data = c.data; SY.lastSync = c.lastSync || 0; if (!SY.sheetId && c.sheetId) SY.sheetId = c.sheetId; }
    SY.preview = localStorage.getItem('swiped_preview') === '1';
  } catch (e) { }
  if (SY.sheetId) SY.status = SY.token ? 'cached' : 'signin';
})();

const hasToken = () => !!SY.token && Date.now() < SY.exp - 60000;
function clearToken() { SY.token = ''; SY.exp = 0; try { sessionStorage.removeItem(K_TOK); } catch (e) { } }
const clientId = () => str(window.SWIPED_CONFIG && window.SWIPED_CONFIG.CLIENT_ID);
const clientReady = () => !!clientId();
const gisLoaded = () => !!(window.google && google.accounts && google.accounts.oauth2);
let gisP = null, tokClient = null, tokWait = [];
function loadGis() {
  if (gisLoaded()) return Promise.resolve();
  if (!clientReady()) return Promise.reject(new Error('Google sign-in is not set up yet.'));
  if (!gisP) gisP = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = GS_GIS; s.async = true;
    s.onload = () => res(); s.onerror = () => { gisP = null; rej(new Error('Could not reach Google sign-in. Are you offline?')); };
    document.head.appendChild(s);
  });
  return gisP;
}
function finishWait(err, val) { const w = tokWait; tokWait = []; w.forEach(x => err ? x.rej(err) : x.res(val)); }
function signIn(forceConsent) {
  return new Promise((res, rej) => {
    if (!clientReady()) return rej(new Error('Google sign-in is not set up yet.'));
    const go = () => {
      if (!tokClient) tokClient = google.accounts.oauth2.initTokenClient({
        client_id: clientId(), scope: GS_SCOPE,
        callback: r => {
          if (!r || r.error) return finishWait(new Error('Google sign-in was cancelled or failed' + (r && r.error ? ' (' + r.error + ')' : '')));
          if (!google.accounts.oauth2.hasGrantedAllScopes(r, GS_SCOPE)) return finishWait(new Error('Swiped needs permission to edit the Swiped tabs on your spreadsheet.'));
          SY.token = r.access_token; SY.exp = Date.now() + (+r.expires_in || 3599) * 1000;
          try { sessionStorage.setItem(K_TOK, JSON.stringify({ token: SY.token, exp: SY.exp })); localStorage.setItem(K_CONSENT, '1'); } catch (e) { }
          finishWait(null, SY.token);
        },
        error_callback: e => finishWait(new Error(e && e.type === 'popup_failed_to_open' ? 'The Google sign-in popup was blocked. Allow popups and try again.' : 'Google sign-in was closed before finishing.'))
      });
      tokWait.push({ res, rej });
      let consented = false; try { consented = !!localStorage.getItem(K_CONSENT); } catch (e) { }
      tokClient.requestAccessToken({ prompt: forceConsent || !consented ? 'consent' : '' });
    };
    if (gisLoaded()) go(); else loadGis().then(go, rej);
  });
}

async function gapi(path, opt = {}) {
  if (!hasToken()) throw Object.assign(new Error('Sign in with Google to sync.'), { auth: true });
  let r;
  try {
    r = await fetch(GS_API + path, { method: opt.method || 'GET', headers: Object.assign({ Authorization: 'Bearer ' + SY.token }, opt.body ? { 'Content-Type': 'application/json' } : {}), body: opt.body ? JSON.stringify(opt.body) : undefined, cache: 'no-store' });
  } catch (e) { throw Object.assign(new Error('Offline. Showing the last synced copy on this device.'), { offline: true }); }
  if (r.status === 401) { clearToken(); throw Object.assign(new Error('Google sign-in expired. Tap to sign in again.'), { auth: true }); }
  if (!r.ok) {
    let m = ''; try { m = (await r.json()).error.message; } catch (e) { }
    throw Object.assign(new Error(r.status === 404 ? 'Spreadsheet not found. Check the sheet link.' : r.status === 403 ? 'This Google account cannot edit that spreadsheet.' : 'Google Sheets error ' + r.status + (m ? ': ' + m : '')), { status: r.status });
  }
  return r.json();
}
const sidPath = () => encodeURIComponent(SY.sheetId);

function headerMap(row) {
  const m = {};
  (row || []).forEach((h, i) => { const k = lc(h).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); if (k) m[k] = i; });
  return m;
}
function cell(row, map, names, fallbackIdx) {
  for (const n of names) if (map[n] != null) return row[map[n]];
  return fallbackIdx != null ? row[fallbackIdx] : '';
}
function parseCards(values) {
  const rows = values || [];
  if (!rows.length) return [];
  const map = headerMap(rows[0]);
  const hasHeader = map.id != null || map.card_id != null || map.card != null || map.name != null;
  return rows.slice(hasHeader ? 1 : 0).map((r, i) => {
    const id = lc(cell(r, map, ['id', 'card_id', 'card'], 0) || '');
    if (!id) return null;
    return {
      id: id === 'flex' ? 'cff' : id,
      name: str(cell(r, map, ['name'], 1)),
      last4: str(cell(r, map, ['last4', 'last_4'], 2)).replace(/\D/g, '').slice(-4),
      balance: num(cell(r, map, ['balance'], 3)),
      month_spend: num(cell(r, map, ['month_spend', 'spend'], 4)),
      available_credit: num(cell(r, map, ['available_credit', 'available'], 5)),
      due_date: str(cell(r, map, ['due_date', 'due'], 6)),
      flex_5x_used: num(cell(r, map, ['flex_5x_used', 'flex_used'], 7)),
      row: (hasHeader ? 2 : 1) + i
    };
  }).filter(Boolean);
}
function parseInsights(values) {
  const rows = values || [];
  if (!rows.length) return [];
  const map = headerMap(rows[0]);
  const hasHeader = map.date != null || map.merchant != null;
  return rows.slice(hasHeader ? 1 : 0).map(r => {
    const merchant = str(cell(r, map, ['merchant', 'name'], 1));
    if (!merchant && !str(cell(r, map, ['date'], 0))) return null;
    return {
      date: str(cell(r, map, ['date'], 0)),
      merchant,
      amount: num(cell(r, map, ['amount', 'amt'], 2)),
      used: str(cell(r, map, ['used', 'used_card', 'card'], 3)),
      best: str(cell(r, map, ['best', 'best_card'], 4)),
      extra_pts: num(cell(r, map, ['extra_pts', 'missed_pts', 'pts'], 5)),
      note: str(cell(r, map, ['note', 'reason'], 6))
    };
  }).filter(Boolean);
}
function parseState(values) {
  const rows = values || [];
  if (!rows.length) return {};
  const map = headerMap(rows[0]);
  const hasHeader = map.key != null;
  const out = {};
  rows.slice(hasHeader ? 1 : 0).forEach((r, i) => {
    const key = str(cell(r, map, ['key'], 0));
    if (!key) return;
    out[key] = { value: cell(r, map, ['value'], 1), row: (hasHeader ? 2 : 1) + i };
  });
  return out;
}

function persistCache() {
  const payload = { sheetId: SY.sheetId, data: SY.data, lastSync: SY.lastSync, savedAt: Date.now() };
  try { localStorage.setItem(K_CACHE, JSON.stringify(payload)); } catch (e) { }
  idbSet('cache', payload);
}
function setSheetId(id) {
  SY.sheetId = id;
  try { localStorage.setItem(K_SID, id); } catch (e) { }
  cookieSet(id); idbSet('sid', id);
}

async function recoverFromIdb() {
  if (SY.sheetId && SY.data) return false;
  const sid = sheetIdFrom(await idbGet('sid') || await idbGet('sid', 'stacked') || '');
  const cache = await idbGet('cache');
  let changed = false;
  if (!SY.sheetId && sid) { SY.sheetId = sid; try { localStorage.setItem(K_SID, sid); } catch (e) { } changed = true; }
  if (!SY.data && cache && cache.data) { SY.data = cache.data; SY.lastSync = cache.lastSync || 0; changed = true; }
  return changed;
}

async function fetchSwiped() {
  const q = READ_RANGES.map(r => 'ranges=' + encodeURIComponent(r)).join('&');
  const j = await gapi(sidPath() + '/values:batchGet?' + q + '&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING');
  const ranges = j.valueRanges || [];
  const meta = await gapi(sidPath() + '?fields=properties.title');
  SY.title = meta.properties && meta.properties.title || '';
  return {
    cards: parseCards(ranges[0] && ranges[0].values),
    insights: parseInsights(ranges[1] && ranges[1].values),
    state: parseState(ranges[2] && ranges[2].values),
    rawCards: (ranges[0] && ranges[0].values) || [],
    rawState: (ranges[2] && ranges[2].values) || []
  };
}

async function ensureSwipedTabs() {
  const j = await gapi(sidPath() + '?fields=properties.title,sheets.properties(sheetId,title)');
  const ids = {};
  (j.sheets || []).forEach(s => ids[s.properties.title] = s.properties.sheetId);
  if (ids.Transactions == null) throw new Error('That spreadsheet is not the Stacked Budget Data sheet.');
  const missing = ['SwipedCards', 'SwipedInsights', 'SwipedState'].filter(t => ids[t] == null);
  if (!missing.length) return;
  await gapi(sidPath() + ':batchUpdate', { method: 'POST', body: { requests: missing.map(t => ({ addSheet: { properties: { title: t, gridProperties: { frozenRowCount: 1 } } } })) } });
  const headers = {
    SwipedCards: [['id', 'name', 'last4', 'balance', 'month_spend', 'available_credit', 'due_date', 'flex_5x_used']],
    SwipedInsights: [['date', 'merchant', 'amount', 'used', 'best', 'extra_pts', 'note']],
    SwipedState: [['key', 'value', 'updated_at']]
  };
  await gapi(sidPath() + '/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data: missing.map(t => ({ range: t + '!A1', values: headers[t] })) } });
}

async function writeState(pairs) {
  if (!SY.sheetId || !hasToken()) return;
  const fresh = await fetchSwiped();
  const updates = [], appends = [];
  const now = new Date().toISOString();
  Object.entries(pairs).forEach(([key, value]) => {
    const hit = fresh.state[key];
    const row = [key, value, now];
    if (hit && hit.row) updates.push({ range: `SwipedState!A${hit.row}:C${hit.row}`, values: [row] });
    else appends.push(row);
  });
  if (updates.length) await gapi(sidPath() + '/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data: updates } });
  if (appends.length) await gapi(sidPath() + '/values/' + encodeURIComponent('SwipedState!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: { values: appends } });
}

async function writeManualCard(id, balance, monthSpend) {
  if (!['bilt', 'apple'].includes(id)) throw new Error('Only Bilt Blue and Apple Card can be updated by hand.');
  const fresh = await fetchSwiped();
  const hit = fresh.cards.find(c => c.id === id);
  const now = new Date().toISOString();
  if (hit && hit.row) {
    await gapi(sidPath() + '/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data: [
      { range: `SwipedCards!D${hit.row}`, values: [[balance]] },
      { range: `SwipedCards!E${hit.row}`, values: [[monthSpend]] }
    ] } });
  } else {
    await gapi(sidPath() + '/values/' + encodeURIComponent('SwipedCards!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: { values: [[id, id === 'bilt' ? 'Bilt Blue' : 'Apple Card', '', balance, monthSpend, '', '', '']] } });
  }
  await writeState({ [id + '_balance']: balance, [id + '_month_spend']: monthSpend, [id + '_updated']: now });
}

async function syncSwiped() {
  if (!SY.sheetId) { SY.status = 'idle'; return; }
  if (SY.syncing) return;
  if (!hasToken()) { SY.status = 'signin'; if (typeof renderSync === 'function') renderSync(); return; }
  if (navigator.onLine === false) { SY.status = 'offline'; if (typeof renderSync === 'function') renderSync(); return; }
  SY.syncing = true; SY.status = 'syncing'; if (typeof renderSync === 'function') renderSync();
  try {
    await ensureSwipedTabs();
    SY.data = await fetchSwiped();
    SY.lastSync = Date.now(); persistCache(); SY.status = 'ok'; SY.msg = '';
  } catch (e) {
    SY.msg = e.message || 'Sync failed';
    SY.status = e.auth ? 'signin' : e.offline ? 'offline' : 'error';
  } finally {
    SY.syncing = false;
    if (typeof renderSync === 'function') renderSync();
    if (typeof render === 'function') render();
  }
}

async function connectSheet(id) {
  const sid = sheetIdFrom(id) || SY.sheetId;
  if (!sid) throw new Error('Paste your Stacked Budget Data sheet link or ID.');
  setSheetId(sid);
  if (!hasToken()) await signIn();
  await syncSwiped();
  if (SY.status !== 'ok') throw new Error(SY.msg || 'Could not sync that sheet.');
}

window.SwipedSync = { SY, sheetIdFrom, recoverSheetId, recoverFromIdb, connectSheet, syncSwiped, writeState, writeManualCard, signIn, loadGis, hasToken, setSheetId };
