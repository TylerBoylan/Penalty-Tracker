/* Optional link from Clocked to the Stacked budget sheet.
   The spreadsheet id is pasted in Settings and stays on this phone. It is never shipped in the repo.
   The OAuth client id is public (same client as budget/config.js). The token is kept on this phone
   until it expires (about an hour) so a home-screen relaunch can still send paydays.
   This file only creates and updates a Job2Expected tab. It does not read or write any other tab. */
'use strict';
(function () {
  var CLIENT = '34415784075-7o67ejuikhaj47lkbc00gsjjsu3lu4vs.apps.googleusercontent.com';
  var SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
  var GIS = 'https://accounts.google.com/gsi/client';
  var API = 'https://sheets.googleapis.com/v4/spreadsheets/';
  var HEADER = ['pay_date', 'month', 'gross', 'est_take_home', 'games', 'updated_at'];
  var SID = 'gt_stacked_sid', TOK = 'gt_stacked_tok';
  var snap = null, timer = 0, chain = Promise.resolve(), lastErr = '', lastSent = 0, tokClient = null, gisP = null, tokWait = [];

  function pad(n) { return String(n).padStart(2, '0'); }
  function r2(n) { return Math.round((+n || 0) * 100) / 100; }
  function parseD(s) { var p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function lastDay(y, m) { return new Date(y, m + 1, 0).getDate(); }
  function secondPay(y, m) { return Math.min(30, lastDay(y, m)); }
  function defaultHours(mode) { return mode === 'In-person' ? 5 : 4; }
  function hoursOf(s) {
    if (s && s.hours !== '' && s.hours != null && !isNaN(+s.hours)) return +s.hours;
    if (s && s.start && s.end) {
      var a = s.start.split(':').map(Number), b = s.end.split(':').map(Number);
      var m = (b[0] * 60 + b[1]) - (a[0] * 60 + a[1]); if (m < 0) m += 1440; return m / 60;
    }
    return defaultHours(s && s.mode);
  }
  function grossOf(s, set) { return hoursOf(s) * (s && s.rate != null && s.rate !== '' ? +s.rate : (set && set.rate) || 29); }
  // Days 1..split pay on the 30th (last day in February). Later days pay on the 15th of the next month.
  function periodFor(dateStr, set) {
    var d = parseD(dateStr), y = d.getFullYear(), m = d.getMonth(), day = d.getDate();
    var sp = Math.min((set && set.split) || 15, lastDay(y, m) - 1);
    if (day <= sp) return y + '-' + pad(m + 1) + '-' + pad(secondPay(y, m));
    var py = y, pm = m + 1; if (pm > 11) { pm = 0; py++; }
    return py + '-' + pad(pm + 1) + '-15';
  }
  function sheetIdFrom(v) {
    var s = String(v || '').trim();
    var m = s.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]+)/);
    if (m) return m[1];
    return /^[A-Za-z0-9_-]{20,}$/.test(s) ? s : '';
  }
  function readSid() { try { return localStorage.getItem(SID) || ''; } catch (e) { return ''; } }
  function readTok() {
    try {
      var t = JSON.parse(localStorage.getItem(TOK) || 'null');
      if (t && t.token && t.exp > Date.now() + 60000) return t.token;
    } catch (e) {}
    return '';
  }
  function clearTok() { try { localStorage.removeItem(TOK); } catch (e) {} }
  function paint() {
    var el = document.getElementById('st-status');
    if (el) el.textContent = clockedStackedStatus();
  }

  // One row per payday. Take-home uses the newest Clocked "received" deposit divided by that payday's gross.
  function clockedBuildJob2Rows(shifts, set, pays) {
    var cfg = Object.assign({ rate: 29, split: 15 }, set || {});
    var by = {};
    (shifts || []).forEach(function (s) {
      if (!s || !s.date) return;
      var pay = periodFor(s.date, cfg);
      var g = by[pay] || (by[pay] = { gross: 0, games: 0 });
      g.gross += grossOf(s, cfg); g.games++;
    });
    var best = null;
    Object.keys(by).forEach(function (pay) {
      var rec = pays && pays[pay];
      var amt = rec && isFinite(+rec.amount) ? +rec.amount : 0;
      if (!(amt > 0) || !(by[pay].gross > 0)) return;
      if (!best || pay > best.pay) best = { pay: pay, ratio: amt / by[pay].gross };
    });
    var ratio = best ? best.ratio : 0;
    var now = new Date().toISOString();
    return Object.keys(by).filter(function (pay) { return by[pay].games > 0; }).sort().map(function (pay) {
      var gross = r2(by[pay].gross);
      return [pay, pay.slice(0, 7), gross, ratio > 0 ? r2(gross * ratio) : gross, by[pay].games, now];
    });
  }

  function gs(id, token, path, opt) {
    var url = API + encodeURIComponent(id) + path;
    return fetch(url, {
      method: (opt && opt.method) || 'GET',
      headers: Object.assign({ Authorization: 'Bearer ' + token }, opt && opt.body ? { 'Content-Type': 'application/json' } : {}),
      body: opt && opt.body ? JSON.stringify(opt.body) : undefined,
      cache: 'no-store'
    }).then(function (r) {
      if (r.status === 401) { clearTok(); throw new Error('Google sign-in expired. Tap Connect Stacked Sheet again.'); }
      if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) {
        var m = j && j.error && j.error.message;
        throw new Error('Google Sheets error ' + r.status + (m ? ': ' + m : ''));
      });
      return r.json();
    });
  }

  function ensureTab(id, token) {
    return gs(id, token, '?fields=' + encodeURIComponent('sheets.properties(title,sheetId)')).then(function (meta) {
      var titles = ((meta && meta.sheets) || []).map(function (s) { return s.properties && s.properties.title; });
      if (titles.indexOf('Job2Expected') >= 0) return;
      return gs(id, token, ':batchUpdate', { method: 'POST', body: { requests: [{ addSheet: { properties: { title: 'Job2Expected', gridProperties: { frozenRowCount: 1 } } } }] } }).then(function () {
        return gs(id, token, '/values/' + encodeURIComponent('Job2Expected!A1:F1') + '?valueInputOption=RAW', { method: 'PUT', body: { values: [HEADER] } });
      });
    });
  }

  function upsert(id, token, rows) {
    return gs(id, token, '/values/' + encodeURIComponent('Job2Expected!A2:F') + '?valueRenderOption=UNFORMATTED_VALUE').then(function (got) {
      var have = (got && got.values) || [];
      var at = {};
      have.forEach(function (r, i) { var d = String(r[0] == null ? '' : r[0]).slice(0, 10); if (/^\d{4}-\d{2}-\d{2}$/.test(d)) at[d] = i + 2; });
      var data = [], add = [];
      rows.forEach(function (row) {
        var line = at[row[0]];
        if (line) data.push({ range: 'Job2Expected!A' + line + ':F' + line, values: [row] });
        else add.push(row);
      });
      var jobs = [];
      if (data.length) jobs.push(gs(id, token, '/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data: data } }));
      if (add.length) jobs.push(gs(id, token, '/values/' + encodeURIComponent('Job2Expected!A1') + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: { values: add } }));
      return Promise.all(jobs);
    });
  }

  function send() {
    var cur = snap;
    if (!cur || !cur.shifts) return Promise.resolve();
    var id = readSid(), token = readTok();
    if (!id || !token) return Promise.resolve();
    var rows = clockedBuildJob2Rows(cur.shifts, cur.set, cur.pays);
    if (!rows.length) return Promise.resolve();
    return ensureTab(id, token).then(function () { return upsert(id, token, rows); }).then(function () {
      lastSent = Date.now(); lastErr = ''; paint();
    });
  }

  function clockedPublishJob2(data) {
    try {
      if (data && data.shifts) snap = { shifts: data.shifts, set: data.set || { rate: 29, split: 15 }, pays: data.pays || {} };
      if (!(data && data.now)) {
        clearTimeout(timer);
        timer = setTimeout(function () { timer = 0; clockedPublishJob2({ now: true }); }, 800);
        return Promise.resolve();
      }
      clearTimeout(timer); timer = 0;
      chain = chain.then(send).catch(function (e) { lastErr = (e && e.message) || 'Could not update the Stacked sheet.'; paint(); });
      return chain;
    } catch (e) { return Promise.resolve(); }
  }

  function gisLoaded() { return !!(window.google && google.accounts && google.accounts.oauth2); }
  function loadGis() {
    if (gisLoaded()) return Promise.resolve();
    if (!gisP) gisP = new Promise(function (res, rej) {
      var s = document.createElement('script'); s.src = GIS; s.async = true;
      s.onload = function () { res(); }; s.onerror = function () { gisP = null; rej(new Error('Could not reach Google sign-in. Are you offline?')); };
      document.head.appendChild(s);
    });
    return gisP;
  }
  function finishWait(err, val) { var w = tokWait; tokWait = []; w.forEach(function (x) { if (err) x.rej(err); else x.res(val); }); }
  function signIn() {
    return new Promise(function (res, rej) {
      var go = function () {
        if (!tokClient) tokClient = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT, scope: SCOPE,
          callback: function (r) {
            if (!r || r.error) return finishWait(new Error('Google sign-in was cancelled or failed' + (r && r.error ? ' (' + r.error + ')' : '')));
            if (!google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) return finishWait(new Error('Clocked needs permission to edit the Stacked sheet. Tick the box on Google\'s screen.'));
            var exp = Date.now() + (+r.expires_in || 3599) * 1000;
            try { localStorage.setItem(TOK, JSON.stringify({ token: r.access_token, exp: exp })); localStorage.setItem('gt_stacked_ok', '1'); } catch (e) {}
            finishWait(null, r.access_token);
          },
          error_callback: function (e) { finishWait(new Error(e && e.type === 'popup_failed_to_open' ? 'The Google sign-in popup was blocked. Allow popups and try again.' : 'Google sign-in was closed before finishing.')); }
        });
        tokWait.push({ res: res, rej: rej });
        var consented = false; try { consented = !!localStorage.getItem('gt_stacked_ok'); } catch (e) {}
        tokClient.requestAccessToken({ prompt: consented ? '' : 'consent' });
      };
      if (gisLoaded()) go(); else loadGis().then(go, rej);
    });
  }

  function clockedStackedConnect(link) {
    var id = sheetIdFrom(link);
    if (!id) { lastErr = 'Paste the link to your Stacked Google Sheet.'; paint(); return Promise.resolve(); }
    lastErr = '';
    try { localStorage.setItem(SID, id); } catch (e) {}
    paint();
    return signIn().then(function () { return clockedPublishJob2({ now: true }); }).then(function () {
      if (!lastErr) lastErr = '';
      paint();
    }).catch(function (e) { lastErr = (e && e.message) || 'Could not sign in.'; paint(); });
  }

  function clockedStackedStatus() {
    if (lastErr) return lastErr;
    if (!readSid()) return 'Not connected. Paste your Stacked sheet link and sign in once. Clocked keeps working without this.';
    if (!readTok()) return 'Sheet link saved on this phone. Tap Connect Stacked Sheet to sign in.';
    if (lastSent) return 'Connected. Last sent ' + new Date(lastSent).toLocaleString() + '.';
    return 'Signed in. Job 2 paydays are sent when shifts change and when Clocked opens.';
  }

  window.clockedPublishJob2 = clockedPublishJob2;
  window.clockedStackedConnect = clockedStackedConnect;
  window.clockedStackedStatus = clockedStackedStatus;
  window.clockedBuildJob2Rows = clockedBuildJob2Rows;
})();
