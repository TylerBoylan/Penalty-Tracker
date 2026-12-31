/* Repped: gym logging, plans, meals, food, and Watch import. Data stays in this browser unless a sheet is connected. */
'use strict';
const D = window.REPPED_DATA;
const KEY = 'repped_v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const weekday = (iso = today()) => new Date(iso + 'T12:00:00').getDay();
const fmtDay = iso => { const d = new Date(String(iso).slice(0, 10) + 'T12:00:00'); return isNaN(d) ? String(iso || '') : d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' }); };
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAYSHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const clone = x => JSON.parse(JSON.stringify(x));
const exById = id => D.byId[id] || (S.customEx || []).find(e => e.id === id) || { id, name: id, muscle: 'other', eq: 'db', unit: 'lb' };
const mealById = id => D.MEALS.find(m => m.id === id);

function blankPlan() {
  const p = {};
  for (let i = 0; i < 7; i++) p[i] = clone(D.PLAN[i]);
  return p;
}
function blank() {
  return {
    v: 1, updatedAt: Date.now(),
    settings: { kcal: 2400, kcalMin: 2300, kcalMax: 2500, protein: 140, proteinMin: 130, proteinMax: 150, units: 'lb', restSec: 90, couple: false },
    plan: blankPlan(), lastWeights: { ...D.LAST }, sessions: [], active: null,
    foods: [], savedFoods: [], favMeals: [], customWorkouts: [], customEx: [],
    healthDays: {}, watchImports: [], weekPlan: null,
    ui: { view: 'today', planTab: 'week', foodTab: 'log', logTab: 'sessions', mealSet: 'yours', mealSlot: 'all', logEx: 'db-bench', planDay: weekday() }
  };
}
function normalize(s) {
  const b = blank();
  if (!s || typeof s !== 'object') return b;
  const out = Object.assign(b, s);
  out.settings = Object.assign(b.settings, s.settings || {});
  out.plan = s.plan && typeof s.plan === 'object' ? s.plan : blankPlan();
  for (let i = 0; i < 7; i++) if (!out.plan[i]) out.plan[i] = clone(D.PLAN[i]);
  out.lastWeights = Object.assign({}, D.LAST, s.lastWeights || {});
  out.sessions = Array.isArray(s.sessions) ? s.sessions : [];
  out.foods = Array.isArray(s.foods) ? s.foods : [];
  out.savedFoods = Array.isArray(s.savedFoods) ? s.savedFoods : [];
  out.favMeals = Array.isArray(s.favMeals) ? s.favMeals : [];
  out.customWorkouts = Array.isArray(s.customWorkouts) ? s.customWorkouts : [];
  out.healthDays = s.healthDays && typeof s.healthDays === 'object' ? s.healthDays : {};
  out.watchImports = Array.isArray(s.watchImports) ? s.watchImports : [];
  out.ui = Object.assign(b.ui, s.ui || {});
  return out;
}
function load() { try { return normalize(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return blank(); } }
let S = load();
let view = S.ui.view || 'today';
let rest = { on: false, end: 0, tick: 0 };
let toastT = 0;
let syncTimer = 0;

function persistLocal() {
  S.updatedAt = Date.now();
  S.ui.view = view;
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Could not save: storage full?'); }
  if (window.ReppedSync) window.ReppedSync.idbSet('state', JSON.stringify(S));
}
function save(syncSoon) {
  persistLocal();
  if (syncSoon !== false) scheduleSync();
}
function scheduleSync() {
  if (!window.ReppedSync || !window.ReppedSync.SY.sheetId) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => doSync(), 900);
}
async function doSync() {
  if (!window.ReppedSync) return;
  const payload = JSON.stringify({ app: 'repped', version: 1, exported: new Date().toISOString(), data: S });
  const r = await window.ReppedSync.syncRepped(payload, S.updatedAt, (json, at) => {
    try {
      const j = JSON.parse(json);
      const data = j.data || j;
      if (data && data.v) { S = normalize(data); S.updatedAt = at || Date.now(); persistLocal(); render(); }
    } catch (e) { }
  });
  if (r && r.pulled) toast('Pulled the newer copy from your sheet');
}

function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.remove('hide');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.add('hide'), 2400);
}
function openSheet(html, bind) {
  $('#sheet').innerHTML = '<button class="sheetx" id="sheetx" type="button" aria-label="Close">Close</button>' + html;
  $('#sheet').classList.remove('hide'); $('#scrim').classList.remove('hide');
  $('#sheetx').onclick = closeSheet;
  if (bind) bind($('#sheet'));
}
function closeSheet() { $('#sheet').classList.add('hide'); $('#scrim').classList.add('hide'); $('#sheet').innerHTML = ''; }
$('#scrim').onclick = closeSheet;

function lastSessionFor(exId) {
  for (let i = S.sessions.length - 1; i >= 0; i--) {
    const hit = (S.sessions[i].exercises || []).find(x => x.id === exId && (x.sets || []).some(s => s.done));
    if (hit) return { session: S.sessions[i], ex: hit };
  }
  return null;
}
function incrementFor(ex) {
  if (!ex || ex.unit === 'bw' || ex.unit === 'min' || ex.unit === 'sec') return 0;
  if (ex.eq === 'db') return 5;
  return 5;
}
function suggest(item) {
  const ex = exById(item.id);
  const last = lastSessionFor(item.id);
  let weight = S.lastWeights[item.id];
  if (weight == null && last) {
    const done = last.ex.sets.filter(s => s.done && s.w != null);
    if (done.length) weight = done[done.length - 1].w;
  }
  let bump = false;
  if (last) {
    const done = last.ex.sets.filter(s => s.done);
    if (done.length && done.every(s => (+s.r || 0) >= (item.max || item.min || 0))) bump = true;
  }
  if (bump && weight != null && incrementFor(ex)) weight = +weight + incrementFor(ex);
  else bump = false;
  return { weight: weight == null ? null : +weight, bump, last };
}
function meganReps(item) {
  const max = item.max || item.min || 10;
  if (max <= 10) return { min: 12, max: 15 };
  return { min: Math.max(12, item.min || 12), max: Math.max(15, max) };
}
function targetLabel(item) {
  const ex = exById(item.id);
  if (ex.unit === 'min') return item.min === item.max ? item.min + ' min' : item.min + '–' + item.max + ' min';
  if (ex.unit === 'sec') return item.min === item.max ? item.min + 's' : item.min + '–' + item.max + 's';
  const reps = item.min === item.max ? String(item.min) : item.min + '–' + item.max;
  return item.sets + '×' + reps + (ex.side ? '/side' : '');
}
function herLabel(item) {
  const ex = exById(item.id);
  if (ex.unit === 'min' || ex.unit === 'sec') return targetLabel(item);
  const h = meganReps(item);
  const reps = h.min === h.max ? String(h.min) : h.min + '–' + h.max;
  return item.sets + '×' + reps + (ex.side ? '/side' : '');
}

function makeSets(item, couple) {
  const sug = suggest(item);
  const sets = [];
  for (let i = 0; i < item.sets; i++) {
    const row = { w: sug.weight, r: item.max || item.min, done: false };
    if (couple) { const h = meganReps(item); row.mw = sug.weight; row.mr = h.max; row.mdone = false; }
    sets.push(row);
  }
  return { id: item.id, name: exById(item.id).name, sets, min: item.min, max: item.max, bump: sug.bump };
}
function startWorkout(day, custom) {
  const src = custom || S.plan[day] || D.PLAN[day];
  const couple = !!(S.settings.couple || src.couple);
  const exercises = (src.items || []).map(it => makeSets(it, couple));
  S.active = {
    id: uid(), date: today(), weekday: day, name: src.name || 'Workout', couple, finisher: !!src.finisher,
    started: Date.now(), exercises, finisherDone: false, notes: ''
  };
  save(); render();
}
function finishWorkout() {
  const a = S.active; if (!a) return;
  a.ended = Date.now();
  a.exercises.forEach(ex => {
    const done = (ex.sets || []).filter(s => s.done && s.w != null);
    if (done.length) S.lastWeights[ex.id] = done[done.length - 1].w;
  });
  attachWatch(a);
  S.sessions.push(a);
  S.active = null;
  stopRest();
  save(); toast('Workout saved'); render();
}
function attachWatch(session) {
  const day = session.date;
  const hits = S.watchImports.filter(w => w.date === day && !w.sessionId);
  if (!hits.length) return;
  const best = hits.sort((a, b) => (b.duration || 0) - (a.duration || 0))[0];
  session.watch = best;
  best.sessionId = session.id;
}

function startRest() {
  rest.on = true; rest.end = Date.now() + (S.settings.restSec || 90) * 1000;
  paintRest();
  clearInterval(rest.tick);
  rest.tick = setInterval(paintRest, 250);
}
function stopRest() { rest.on = false; clearInterval(rest.tick); $('#restbar').classList.add('hide'); }
function paintRest() {
  if (!rest.on) return;
  const left = Math.max(0, Math.ceil((rest.end - Date.now()) / 1000));
  $('#restlab').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
  $('#restbar').classList.remove('hide');
  if (left <= 0) { stopRest(); toast('Rest done'); if (navigator.vibrate) navigator.vibrate(200); }
}
$('#restminus').onclick = () => { rest.end -= 15000; paintRest(); };
$('#restplus').onclick = () => { rest.end += 15000; paintRest(); };
$('#restskip').onclick = stopRest;

function alternatives(exId) {
  const ex = exById(exId);
  return D.EX.filter(e => e.id !== exId && e.muscle === ex.muscle);
}

function renderSync() {
  const SY = window.ReppedSync && window.ReppedSync.SY;
  const pill = $('#syncpill'); const lab = $('#synclab');
  pill.className = 'syncpill';
  if (!SY || !SY.sheetId) { lab.textContent = 'Local'; return; }
  if (SY.status === 'ok') { pill.classList.add('ok'); lab.textContent = 'Synced'; }
  else if (SY.status === 'syncing') { pill.classList.add('syncing'); lab.textContent = 'Syncing'; }
  else if (SY.status === 'signin' || SY.status === 'cached') { pill.classList.add('signin'); lab.textContent = 'Sign in'; }
  else if (SY.status === 'offline') { pill.classList.add('err'); lab.textContent = 'Offline'; }
  else if (SY.status === 'error') { pill.classList.add('err'); lab.textContent = 'Sync error'; }
  else lab.textContent = 'Sheet';
}

function go(v) {
  view = v;
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  ['today', 'plan', 'food', 'log', 'set'].forEach(id => $('#v-' + id).classList.toggle('hide', id !== v));
  const titles = { today: 'Today', plan: 'Plan', food: 'Food', log: 'Log', set: 'Settings' };
  $('#ttl').textContent = titles[v] || 'Repped';
  window.scrollTo(0, 0);
  render();
}
$$('nav button').forEach(b => b.onclick = () => go(b.dataset.v));
$('#gear').onclick = () => go('set');
$('#syncpill').onclick = () => {
  const SY = window.ReppedSync && window.ReppedSync.SY;
  if (SY && SY.sheetId && window.ReppedSync.hasToken()) doSync();
  else { go('set'); setTimeout(() => $('#sheet-sid') && $('#sheet-sid').focus(), 50); }
};

function render() {
  renderSync();
  if (view === 'today') renderToday();
  else if (view === 'plan') renderPlan();
  else if (view === 'food') renderFood();
  else if (view === 'log') renderLog();
  else renderSettings();
}

function renderToday() {
  const root = $('#v-today');
  const a = S.active;
  if (a) { root.innerHTML = liveWorkout(a); bindLive(root); return; }
  const day = weekday();
  const plan = S.plan[day];
  const done = S.sessions.find(s => s.date === today());
  const health = S.healthDays[today()];
  const food = dayFood(today());
  let html = `<div class="card hero"><div class="eyebrow">${esc(DAYS[day])}</div><div class="xl">${esc(plan.name)}</div>
    <div class="why">${plan.rest ? 'Rest or an easy walk/bike together.' : (plan.couple ? 'Couple day. Megan’s reps sit next to yours when Couple mode is on.' : 'Built from this week’s plan.')}</div>
    <div class="stats"><div class="stat"><span>Food</span><b>${Math.round(food.kcal)} / ${S.settings.kcal}</b></div>
    <div class="stat"><span>Protein</span><b>${Math.round(food.protein)} / ${S.settings.protein}g</b></div>
    <div class="stat"><span>Watch</span><b>${health && health.steps ? health.steps.toLocaleString() + ' steps' : '—'}</b></div></div></div>`;
  html += coupleToggle();
  if (done) {
    html += `<div class="banner">Logged ${esc(done.name)} today · ${done.exercises.length} exercises${done.watch ? ' · Watch attached' : ''}.</div>`;
  }
  html += `<div class="card">${(plan.items || []).map(it => previewItem(it)).join('') || '<div class="sub">No exercises planned.</div>'}</div>`;
  if (plan.finisher) html += finisherCard(false);
  html += `<div class="row"><button class="pri" id="start">${done ? 'Train again' : (plan.rest ? 'Log a walk' : 'Start workout')}</button>
    <button id="otherday">Different day</button></div>
    <button class="ghost" id="watchimp" style="width:100%;margin-top:8px">Import Apple Watch data</button>`;
  if (S.watchImports.filter(w => w.date === today()).length) {
    html += `<h2>Watch today</h2>` + S.watchImports.filter(w => w.date === today()).map(watchCard).join('');
  }
  root.innerHTML = html;
  const tog = $('#couple'); if (tog) tog.onclick = () => { S.settings.couple = !S.settings.couple; save(); render(); };
  $('#start').onclick = () => startWorkout(day);
  $('#otherday').onclick = pickDay;
  $('#watchimp').onclick = () => { go('set'); setTimeout(() => { const el = $('#watchbox'); if (el) el.scrollIntoView({ behavior: 'smooth' }); }, 50); };
}
function coupleToggle() {
  return `<button class="tog ${S.settings.couple ? 'on' : ''}" id="couple" type="button"><span>Couple mode · Megan logs with you</span><span class="sw"><i></i></span></button>`;
}
function previewItem(it) {
  const sug = suggest(it);
  const w = sug.weight != null ? sug.weight + ' lb' : 'log first time';
  return `<div class="kv"><span><b>${esc(exById(it.id).name)}</b><div class="tiny">${esc(targetLabel(it))}${S.settings.couple ? ' · Megan ' + esc(herLabel(it)) : ''}</div></span>
    <span>${esc(w)}${sug.bump ? ' <span class="badge up">Go up</span>' : ''}</span></div>`;
}
function finisherCard(live) {
  const f = D.FINISHER;
  return `<div class="card"><b>${esc(f.name)}</b><div class="sub">${f.rounds} rounds · ${f.moves.map(m => m.label).join(' · ')}</div>
    ${live ? `<button class="pri" id="fin-done" style="width:100%;margin-top:8px">${S.active && S.active.finisherDone ? 'Finisher logged' : 'Mark finisher done'}</button>` : ''}</div>`;
}
function liveWorkout(a) {
  let html = `<div class="card hero"><div class="eyebrow">In progress</div><div class="xl">${esc(a.name)}</div>
    <div class="why">${a.couple ? 'Couple mode on. Log Megan’s sets under each exercise.' : 'What you actually do is what gets logged.'}</div></div>`;
  html += coupleToggle();
  a.exercises.forEach((ex, i) => { html += liveEx(ex, i, a.couple); });
  if (a.finisher) html += finisherCard(true);
  html += `<div class="row" style="margin-top:8px"><button id="addex">Add exercise</button><button class="pri" id="finish">Finish workout</button></div>
    <button class="dng" id="discard" style="width:100%;margin-top:8px">Discard workout</button>`;
  return html;
}
function liveEx(ex, i, couple) {
  const meta = exById(ex.id);
  const item = { id: ex.id, sets: ex.sets.length, min: ex.min, max: ex.max };
  let html = `<div class="card ex" data-i="${i}"><div class="exhead"><div><b>${esc(ex.name)}</b>
    <div class="tiny">${esc(targetLabel(item))}${ex.bump ? ' · ready to go up' : ''}${couple ? ' · Megan ' + esc(herLabel(item)) : ''}</div></div>
    <div class="row tight"><button data-swap="${i}">Swap</button></div></div>`;
  ex.sets.forEach((s, si) => {
    html += `<div class="set"><div class="setlab">${si + 1}</div>
      <button class="num" data-edit="${i}:${si}:w">${s.w == null ? '—' : s.w}${meta.unit === 'lb' ? '' : ''}</button>
      <button class="num" data-edit="${i}:${si}:r">${s.r == null ? '—' : s.r}</button>
      <button class="done ${s.done ? 'on' : ''}" data-done="${i}:${si}">${s.done ? 'Done' : 'Log'}</button></div>`;
    if (couple) {
      html += `<div class="set meganrow"><div class="setlab">M</div>
        <button class="num" data-edit="${i}:${si}:mw">${s.mw == null ? '—' : s.mw}</button>
        <button class="num" data-edit="${i}:${si}:mr">${s.mr == null ? '—' : s.mr}</button>
        <button class="done ${s.mdone ? 'on' : ''}" data-mdone="${i}:${si}">${s.mdone ? 'Done' : 'Log'}</button></div>`;
    }
  });
  html += `<div class="row" style="margin-top:8px"><button data-addset="${i}">Add set</button><button data-rmset="${i}">Remove set</button><button class="dng" data-rmex="${i}">Remove</button></div></div>`;
  return html;
}
function bindLive(root) {
  const tog = $('#couple'); if (tog) tog.onclick = () => {
    S.settings.couple = !S.settings.couple;
    if (S.active) {
      S.active.couple = S.settings.couple;
      if (S.active.couple) S.active.exercises.forEach(ex => ex.sets.forEach(s => { if (s.mr == null) { const h = meganReps(ex); s.mw = s.w; s.mr = h.max; s.mdone = false; } }));
    }
    save(); render();
  };
  $$('[data-edit]', root).forEach(b => b.onclick = () => editNum(b.dataset.edit));
  $$('[data-done]', root).forEach(b => b.onclick = () => {
    const [i, si] = b.dataset.done.split(':').map(Number);
    const s = S.active.exercises[i].sets[si]; s.done = !s.done; save(); if (s.done) startRest(); render();
  });
  $$('[data-mdone]', root).forEach(b => b.onclick = () => {
    const [i, si] = b.dataset.mdone.split(':').map(Number);
    const s = S.active.exercises[i].sets[si]; s.mdone = !s.mdone; save(); if (s.mdone) startRest(); render();
  });
  $$('[data-swap]', root).forEach(b => b.onclick = () => swapEx(+b.dataset.swap));
  $$('[data-addset]', root).forEach(b => b.onclick = () => {
    const ex = S.active.exercises[+b.dataset.addset];
    const last = ex.sets[ex.sets.length - 1] || { w: null, r: ex.max };
    const row = { w: last.w, r: last.r, done: false };
    if (S.active.couple) { row.mw = last.mw; row.mr = last.mr; row.mdone = false; }
    ex.sets.push(row); save(); render();
  });
  $$('[data-rmset]', root).forEach(b => b.onclick = () => {
    const ex = S.active.exercises[+b.dataset.rmset]; if (ex.sets.length > 1) ex.sets.pop(); save(); render();
  });
  $$('[data-rmex]', root).forEach(b => b.onclick = () => { S.active.exercises.splice(+b.dataset.rmex, 1); save(); render(); });
  $('#addex').onclick = addExercise;
  $('#finish').onclick = () => { if (confirm('Save this workout?')) finishWorkout(); };
  $('#discard').onclick = () => { if (confirm('Discard this workout?')) { S.active = null; stopRest(); save(); render(); } };
  const fd = $('#fin-done'); if (fd) fd.onclick = () => { S.active.finisherDone = true; save(); render(); };
}
function editNum(key) {
  const [i, si, field] = key.split(':');
  const s = S.active.exercises[+i].sets[+si];
  const cur = s[field] == null ? '' : String(s[field]);
  openSheet(`<h3>${field.includes('r') ? 'Reps' : 'Weight'}</h3><div class="xl" id="padv" style="text-align:center;font-size:36px;font-weight:800">${esc(cur || '0')}</div>
    <div class="pad">${['1','2','3','4','5','6','7','8','9','.','0','⌫'].map(k => `<button data-k="${k}">${k}</button>`).join('')}</div>
    <div class="row" style="margin-top:8px"><button id="pad-minus">−</button><button id="pad-plus">+</button><button class="pri" id="pad-ok">Save</button></div>`, sh => {
    let v = cur;
    const show = () => $('#padv', sh).textContent = v || '0';
    $$('[data-k]', sh).forEach(b => b.onclick = () => { const k = b.dataset.k; if (k === '⌫') v = v.slice(0, -1); else if (k === '.' && v.includes('.')) return; else v += k; show(); });
    $('#pad-minus', sh).onclick = () => { v = String(Math.max(0, (+v || 0) - (field.includes('r') ? 1 : 5))); show(); };
    $('#pad-plus', sh).onclick = () => { v = String((+v || 0) + (field.includes('r') ? 1 : 5)); show(); };
    $('#pad-ok', sh).onclick = () => { s[field] = v === '' ? null : +v; save(); closeSheet(); render(); };
  });
}
function swapEx(i) {
  const cur = S.active.exercises[i];
  const alts = alternatives(cur.id);
  openSheet(`<h3>Swap ${esc(cur.name)}</h3><div class="sub">Same muscle, equipment you actually have.</div>` +
    (alts.map(e => `<button class="miss" data-id="${e.id}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left"><span><b>${esc(e.name)}</b><div class="tiny">${esc(e.eq)}</div></span></button>`).join('') || '<div class="sub">No alternatives.</div>'), sh => {
    $$('[data-id]', sh).forEach(b => b.onclick = () => {
      const item = { id: b.dataset.id, sets: cur.sets.length, min: cur.min, max: cur.max };
      S.active.exercises[i] = makeSets(item, S.active.couple);
      save(); closeSheet(); render();
    });
  });
}
function addExercise() {
  openSheet(`<h3>Add exercise</h3><input id="q" placeholder="Search"><div id="exlist"></div>`, sh => {
    const paint = () => {
      const q = ($('#q', sh).value || '').toLowerCase();
      $('#exlist', sh).innerHTML = D.EX.filter(e => !q || e.name.toLowerCase().includes(q)).map(e =>
        `<button class="miss" data-id="${e.id}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left"><span><b>${esc(e.name)}</b><div class="tiny">${esc(e.muscle)} · ${esc(e.eq)}</div></span></button>`).join('');
      $$('[data-id]', sh).forEach(b => b.onclick = () => {
        S.active.exercises.push(makeSets({ id: b.dataset.id, sets: 3, min: 8, max: 12 }, S.active.couple));
        save(); closeSheet(); render();
      });
    };
    $('#q', sh).oninput = paint; paint();
  });
}
function pickDay() {
  openSheet(`<h3>Train a different day</h3>` + [1, 2, 3, 4, 5, 6, 0].map(d =>
    `<button class="miss" data-d="${d}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left"><span><b>${esc(DAYS[d])}</b><div class="tiny">${esc(S.plan[d].name)}</div></span></button>`).join('') +
    (S.customWorkouts.map(w => `<button class="miss" data-c="${w.id}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left"><span><b>${esc(w.name)}</b><div class="tiny">Saved workout</div></span></button>`).join('')), sh => {
    $$('[data-d]', sh).forEach(b => b.onclick = () => { closeSheet(); startWorkout(+b.dataset.d); });
    $$('[data-c]', sh).forEach(b => b.onclick = () => { const w = S.customWorkouts.find(x => x.id === b.dataset.c); closeSheet(); startWorkout(weekday(), w); });
  });
}

function renderPlan() {
  const root = $('#v-plan');
  const tab = S.ui.planTab || 'week';
  let html = `<div class="seg"><button data-t="week" class="${tab === 'week' ? 'on' : ''}">Week</button><button data-t="ideas" class="${tab === 'ideas' ? 'on' : ''}">Ideas</button><button data-t="build" class="${tab === 'build' ? 'on' : ''}">Build</button></div>`;
  if (tab === 'week') {
    html += [1, 2, 3, 4, 5, 6, 0].map(d => {
      const p = S.plan[d];
      return `<div class="card"><div class="exhead"><div><b>${esc(DAYS[d])}</b><div class="tiny">${esc(p.name)}${p.couple ? ' · couple' : ''}</div></div><button data-editday="${d}">Edit</button></div>
        ${(p.items || []).map(it => `<div class="kv"><span>${esc(exById(it.id).name)}</span><span>${esc(targetLabel(it))}</span></div>`).join('')}</div>`;
    }).join('');
  } else if (tab === 'ideas') {
    html += `<div class="chips">${['all', 'push', 'pull', 'legs', 'upper', 'lower', 'glutes', 'core', 'cardio', 'couple', 'quick'].map(t => `<button class="chip ${(!S.ui.ideaTag || S.ui.ideaTag === t) ? (t === (S.ui.ideaTag || 'all') ? 'on' : '') : ''}" data-tag="${t}">${t}</button>`).join('')}</div>`;
    const tag = S.ui.ideaTag || 'all';
    html += D.IDEAS.filter(x => tag === 'all' || x.tag === tag).map(idea => `<div class="card"><div class="exhead"><div><b>${esc(idea.name)}</b><div class="tiny">${idea.mins} min · ${esc(idea.tag)}</div></div><button data-use="${idea.id}">Use today</button></div>
      ${idea.items.map(it => `<div class="kv"><span>${esc(exById(it.id).name)}</span><span>${esc(targetLabel(it))}</span></div>`).join('')}</div>`).join('');
  } else {
    const draft = S.ui.draft || (S.ui.draft = { name: 'Custom workout', couple: false, items: [] });
    html += `<div class="card"><label>Name</label><input id="cname" value="${esc(draft.name)}">
      <button class="tog ${draft.couple ? 'on' : ''}" id="ccouple" type="button"><span>Couple workout</span><span class="sw"><i></i></span></button>
      ${(draft.items || []).map((it, i) => `<div class="kv"><span>${esc(exById(it.id).name)}</span><span>${esc(targetLabel(it))} <button data-rmd="${i}">✕</button></span></div>`).join('') || '<div class="sub">Add exercises from your gym.</div>'}
      <div class="row" style="margin-top:8px"><button id="adddraft">Add exercise</button><button class="pri" id="savedraft">Save workout</button></div></div>`;
    html += `<h2>Saved</h2>` + (S.customWorkouts.map(w => `<div class="card"><div class="exhead"><b>${esc(w.name)}</b><button data-startc="${w.id}">Start</button></div>
      <div class="tiny">${w.items.length} exercises</div><button class="dng" data-delc="${w.id}" style="margin-top:8px">Delete</button></div>`).join('') || '<div class="sub">No saved workouts yet.</div>');
  }
  root.innerHTML = html;
  $$('[data-t]', root).forEach(b => b.onclick = () => { S.ui.planTab = b.dataset.t; save(false); render(); });
  $$('[data-editday]', root).forEach(b => b.onclick = () => editDay(+b.dataset.editday));
  $$('[data-tag]', root).forEach(b => b.onclick = () => { S.ui.ideaTag = b.dataset.tag; save(false); render(); });
  $$('[data-use]', root).forEach(b => b.onclick = () => {
    const idea = D.IDEAS.find(x => x.id === b.dataset.use);
    startWorkout(weekday(), { name: idea.name, couple: !!idea.couple, items: idea.items, finisher: !!idea.couple });
    go('today');
  });
  const cname = $('#cname'); if (cname) cname.onchange = () => { S.ui.draft.name = cname.value; save(false); };
  const cc = $('#ccouple'); if (cc) cc.onclick = () => { S.ui.draft.couple = !S.ui.draft.couple; save(false); render(); };
  const ad = $('#adddraft'); if (ad) ad.onclick = () => addDraftEx();
  $$('[data-rmd]', root).forEach(b => b.onclick = () => { S.ui.draft.items.splice(+b.dataset.rmd, 1); save(false); render(); });
  const sd = $('#savedraft'); if (sd) sd.onclick = () => {
    const d = S.ui.draft; if (!d.items.length) return toast('Add at least one exercise');
    S.customWorkouts.push({ id: uid(), name: d.name || 'Custom workout', couple: !!d.couple, items: clone(d.items) });
    S.ui.draft = { name: 'Custom workout', couple: false, items: [] }; save(); toast('Workout saved'); render();
  };
  $$('[data-startc]', root).forEach(b => b.onclick = () => { const w = S.customWorkouts.find(x => x.id === b.dataset.startc); startWorkout(weekday(), w); go('today'); });
  $$('[data-delc]', root).forEach(b => b.onclick = () => { S.customWorkouts = S.customWorkouts.filter(x => x.id !== b.dataset.delc); save(); render(); });
}
function addDraftEx() {
  openSheet(`<h3>Add exercise</h3><div id="exlist">${D.EX.map(e => `<button class="miss" data-id="${e.id}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left"><span><b>${esc(e.name)}</b></span></button>`).join('')}</div>`, sh => {
    $$('[data-id]', sh).forEach(b => b.onclick = () => { S.ui.draft.items.push({ id: b.dataset.id, sets: 3, min: 8, max: 12 }); save(false); closeSheet(); render(); });
  });
}
function editDay(d) {
  const p = S.plan[d];
  openSheet(`<h3>${esc(DAYS[d])}</h3><label>Name</label><input id="dn" value="${esc(p.name)}">
    <div id="dlist">${(p.items || []).map((it, i) => `<div class="kv"><span>${esc(exById(it.id).name)}</span><span>${it.sets}×${it.min}-${it.max} <button data-rm="${i}">✕</button></span></div>`).join('')}</div>
    <button id="dadd" style="width:100%;margin-top:8px">Add exercise</button>
    <button class="pri" id="dsave" style="width:100%;margin-top:8px">Save day</button>`, sh => {
    $$('[data-rm]', sh).forEach(b => b.onclick = () => { p.items.splice(+b.dataset.rm, 1); save(); editDay(d); });
    $('#dadd', sh).onclick = () => {
      closeSheet();
      openSheet(`<h3>Add to ${esc(DAYS[d])}</h3>` + D.EX.map(e => `<button class="miss" data-id="${e.id}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left"><b>${esc(e.name)}</b></button>`).join(''), s2 => {
        $$('[data-id]', s2).forEach(b => b.onclick = () => { p.items.push({ id: b.dataset.id, sets: 3, min: 8, max: 12 }); save(); closeSheet(); editDay(d); });
      });
    };
    $('#dsave', sh).onclick = () => { p.name = $('#dn', sh).value || p.name; save(); closeSheet(); render(); };
  });
}

function dayFood(date) {
  return S.foods.filter(f => f.date === date).reduce((a, f) => ({ kcal: a.kcal + (+f.kcal || 0), protein: a.protein + (+f.protein || 0) }), { kcal: 0, protein: 0 });
}
function renderFood() {
  const root = $('#v-food');
  const tab = S.ui.foodTab || 'log';
  let html = `<div class="seg"><button data-t="log" class="${tab === 'log' ? 'on' : ''}">Log</button><button data-t="meals" class="${tab === 'meals' ? 'on' : ''}">Meals</button><button data-t="week" class="${tab === 'week' ? 'on' : ''}">Week</button></div>`;
  if (tab === 'log') html += foodLogHtml();
  else if (tab === 'meals') html += mealsHtml();
  else html += weekMealsHtml();
  root.innerHTML = html;
  $$('[data-t]', root).forEach(b => b.onclick = () => { S.ui.foodTab = b.dataset.t; save(false); render(); });
  bindFood(root);
}
function foodLogHtml() {
  const t = dayFood(today());
  const kcalPct = clamp(t.kcal / S.settings.kcal * 100, 0, 100);
  const pPct = clamp(t.protein / S.settings.protein * 100, 0, 100);
  const recent = [...S.foods].reverse().filter((f, i, a) => a.findIndex(x => x.name === f.name) === i).slice(0, 8);
  return `<div class="card hero"><div class="eyebrow">Today</div><div class="xl">${Math.round(t.kcal)} kcal</div>
    <div class="why">${Math.round(t.protein)} g protein · target ${S.settings.kcalMin}–${S.settings.kcalMax} kcal and ${S.settings.proteinMin}–${S.settings.proteinMax} g</div>
    <div class="bar"><i class="${t.kcal > S.settings.kcalMax ? 'amb' : 'grn'}" style="width:${kcalPct}%"></i></div>
    <div class="tiny" style="margin-top:8px">Protein</div><div class="bar"><i class="${t.protein >= S.settings.proteinMin ? 'grn' : ''}" style="width:${pPct}%"></i></div></div>
    <div class="row"><button class="pri" id="addfood">Add food</button><button id="searchoff">Search foods</button></div>
    <h2>Quick add</h2><div class="quick">${D.BEERS.map(b => `<button data-quick="${esc(b.id)}">${esc(b.name)}</button>`).join('')}
      ${S.savedFoods.map(b => `<button data-saved="${esc(b.id)}">${esc(b.name)}</button>`).join('')}</div>
    <h2>Saved / recent</h2><div class="card">${recent.map(f => `<div class="kv"><span>${esc(f.name)}<div class="tiny">${Math.round(f.kcal)} kcal · ${Math.round(f.protein)} g</div></span><button data-readd="${esc(f.id)}">Add</button></div>`).join('') || '<div class="sub">Logged foods show up here for one-tap re-add.</div>'}</div>
    <h2>Today’s log</h2><div class="card">${S.foods.filter(f => f.date === today()).map(f => `<div class="kv"><span>${esc(f.name)}<div class="tiny">${Math.round(f.kcal)} kcal · ${Math.round(f.protein)} g protein</div></span><button data-delf="${esc(f.id)}">✕</button></div>`).join('') || '<div class="sub">Nothing logged yet.</div>'}</div>`;
}
function mealsHtml() {
  const set = S.ui.mealSet || 'yours';
  const slot = S.ui.mealSlot || 'all';
  let html = `<div class="seg"><button data-ms="yours" class="${set === 'yours' ? 'on' : ''}">Your meals</button><button data-ms="new" class="${set === 'new' ? 'on' : ''}">Try something new</button><button data-ms="fav" class="${set === 'fav' ? 'on' : ''}">Favorites</button></div>
    <div class="chips">${['all', 'breakfast', 'lunch', 'dinner', 'snack'].map(s => `<button class="chip ${slot === s ? 'on' : ''}" data-slot="${s}">${s}</button>`).join('')}</div>`;
  let list = D.MEALS.filter(m => set === 'new' ? m.tryNew : set === 'fav' ? S.favMeals.includes(m.id) : !m.tryNew);
  if (slot !== 'all') list = list.filter(m => m.slot === slot);
  if (set === 'yours') html += `<div class="sub" style="margin:0 2px 8px">Built from what you actually cook: chicken, rice, steak, potatoes, salmon, fajitas, pasta, kale, cabbage, and the rest. Eggs show up only sometimes.</div>`;
  if (set === 'new') html += `<div class="sub" style="margin:0 2px 8px">New cuisines and combos on proteins you already like. The weekly plan mixes in one or two of these.</div>`;
  html += list.map(m => mealCard(m)).join('') || '<div class="card sub">No meals in this filter.</div>';
  return html;
}
function mealCard(m) {
  const fav = S.favMeals.includes(m.id);
  return `<div class="card"><div class="exhead"><div><b>${esc(m.name)}</b><div class="tiny">${esc(m.slot)} · ${esc(m.cook)} · ${esc(m.cuisine)}</div></div>
    <button data-fav="${m.id}">${fav ? '★' : '☆'}</button></div>
    <div class="mealmeta"><span class="badge">${m.kcal} kcal</span><span class="badge">${m.protein} g protein</span><span class="badge">${m.carbs} C</span><span class="badge">${m.fat} F</span>${m.tryNew ? '<span class="badge try">Try new</span>' : ''}${m.eggs ? '<span class="badge">Eggs sometimes</span>' : ''}</div>
    <div class="sub" style="margin-top:8px">${esc(m.her)}</div>
    <div class="tiny" style="margin-top:6px">${esc(m.steps)}</div>
    <button data-logmeal="${m.id}" style="width:100%;margin-top:8px">Log my serving</button></div>`;
}
function weekMealsHtml() {
  if (!S.weekPlan) S.weekPlan = buildWeekPlan();
  const wp = S.weekPlan;
  let html = `<div class="row"><button class="pri" id="rebuild">Rebuild week</button><button id="groc">Grocery list</button></div>
    <div class="sub" style="margin:8px 2px">Mostly your usual meals, plus one or two new recipes to cook together. Eggs at most once.</div>`;
  wp.days.forEach(d => {
    const meals = d.ids.map(mealById).filter(Boolean);
    const kcal = meals.reduce((a, m) => a + m.kcal, 0);
    const p = meals.reduce((a, m) => a + m.protein, 0);
    html += `<div class="card"><b>${esc(d.label)}</b><div class="tiny">${kcal} kcal · ${p} g protein</div>
      ${meals.map(m => `<div class="kv"><span>${esc(m.name)}${m.tryNew ? ' <span class="badge try">New</span>' : ''}<div class="tiny">${esc(m.slot)} · ${m.kcal} kcal · ${m.protein} g · ${esc(m.her)}</div></span></div>`).join('')}</div>`;
  });
  return html;
}
function buildWeekPlan() {
  const fav = S.favMeals.map(mealById).filter(Boolean);
  const yours = slot => {
    const f = fav.filter(m => m.slot === slot && !m.tryNew);
    const seed = D.MEALS.filter(m => m.slot === slot && !m.tryNew);
    return (f.length ? f : seed).slice();
  };
  const news = D.MEALS.filter(m => m.tryNew);
  const pick = (arr, i) => arr[i % arr.length];
  const days = [];
  let eggUsed = false;
  const labels = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  for (let i = 0; i < 7; i++) {
    const bPool = yours('breakfast').filter(m => !m.eggs || !eggUsed);
    let b = pick(bPool.length ? bPool : yours('breakfast').filter(m => !m.eggs), i);
    if (i === 5 && !eggUsed) { const egg = D.MEALS.find(m => m.eggs); if (egg) { b = egg; eggUsed = true; } }
    if (b && b.eggs) eggUsed = true;
    const ids = [b.id, pick(yours('lunch'), i + 1).id, pick(yours('dinner'), i + 2).id, pick(yours('snack'), i).id];
    days.push({ label: labels[i], ids });
  }
  // Mix in one or two try-new meals.
  const n1 = news[0], n2 = news[3] || news[1];
  if (n1) days[1].ids[n1.slot === 'lunch' ? 1 : n1.slot === 'breakfast' ? 0 : 2] = n1.id;
  if (n2) days[4].ids[n2.slot === 'lunch' ? 1 : n2.slot === 'breakfast' ? 0 : 2] = n2.id;
  return { built: today(), days };
}
function groceryFrom(plan) {
  const counts = {};
  (plan.days || []).forEach(d => d.ids.forEach(id => {
    const m = mealById(id); if (!m) return;
    m.ingredients.forEach(ing => { counts[ing] = (counts[ing] || 0) + 1; });
  }));
  return Object.keys(counts).sort().map(k => ({ name: k, n: counts[k] }));
}
function bindFood(root) {
  $$('[data-ms]', root).forEach(b => b.onclick = () => { S.ui.mealSet = b.dataset.ms; save(false); render(); });
  $$('[data-slot]', root).forEach(b => b.onclick = () => { S.ui.mealSlot = b.dataset.slot; save(false); render(); });
  $$('[data-fav]', root).forEach(b => b.onclick = () => {
    const id = b.dataset.fav; if (S.favMeals.includes(id)) S.favMeals = S.favMeals.filter(x => x !== id); else S.favMeals.push(id); save(); render();
  });
  $$('[data-logmeal]', root).forEach(b => b.onclick = () => {
    const m = mealById(b.dataset.logmeal); if (!m) return;
    addFood({ name: m.name, kcal: m.kcal, protein: m.protein, src: 'meal' });
  });
  const add = $('#addfood'); if (add) add.onclick = manualFood;
  const so = $('#searchoff'); if (so) so.onclick = searchOff;
  $$('[data-quick]', root).forEach(b => b.onclick = () => { const x = D.BEERS.find(f => f.id === b.dataset.quick); if (x) addFood({ name: x.name, kcal: x.kcal, protein: x.protein, src: 'beer' }); });
  $$('[data-saved]', root).forEach(b => b.onclick = () => { const x = S.savedFoods.find(f => f.id === b.dataset.saved); if (x) addFood({ name: x.name, kcal: x.kcal, protein: x.protein, src: 'saved' }); });
  $$('[data-readd]', root).forEach(b => b.onclick = () => { const x = S.foods.find(f => f.id === b.dataset.readd); if (x) addFood({ name: x.name, kcal: x.kcal, protein: x.protein, src: 'readd' }); });
  $$('[data-delf]', root).forEach(b => b.onclick = () => { S.foods = S.foods.filter(f => f.id !== b.dataset.delf); save(); render(); });
  const rb = $('#rebuild'); if (rb) rb.onclick = () => { S.weekPlan = buildWeekPlan(); save(); render(); };
  const gr = $('#groc'); if (gr) gr.onclick = () => {
    if (!S.weekPlan) S.weekPlan = buildWeekPlan();
    const list = groceryFrom(S.weekPlan);
    openSheet(`<h3>Grocery list</h3><div class="sub">For both of you, from this week’s plan. Counts are how many meals use the item.</div>` +
      list.map(x => `<div class="kv"><span>${esc(x.name)}</span><b>${x.n}</b></div>`).join(''));
  };
}
function addFood(f) {
  S.foods.push({ id: uid(), date: today(), name: f.name, kcal: +f.kcal || 0, protein: +f.protein || 0, src: f.src || 'manual' });
  save(); toast('Logged ' + f.name); render();
}
function manualFood() {
  openSheet(`<h3>Add food</h3><label>Name</label><input id="fn"><label>Calories</label><input id="fk" inputmode="decimal"><label>Protein (g)</label><input id="fp" inputmode="decimal">
    <label>Barcode (optional)</label><input id="fb" inputmode="numeric" placeholder="Scan is unreliable in a web app, so type it">
    <button id="look" style="width:100%;margin-top:8px">Look up barcode</button>
    <button class="pri" id="fsave" style="width:100%;margin-top:8px">Log it</button>
    <button id="fsaved" style="width:100%;margin-top:8px">Save as favorite food</button>`, sh => {
    $('#look', sh).onclick = () => lookupBarcode($('#fb', sh).value, sh);
    $('#fsave', sh).onclick = () => { addFood({ name: $('#fn', sh).value || 'Food', kcal: $('#fk', sh).value, protein: $('#fp', sh).value }); closeSheet(); };
    $('#fsaved', sh).onclick = () => {
      S.savedFoods.push({ id: uid(), name: $('#fn', sh).value || 'Food', kcal: +$('#fk', sh).value || 0, protein: +$('#fp', sh).value || 0 });
      save(); toast('Saved'); closeSheet(); render();
    };
  });
}
async function lookupBarcode(code, sh) {
  code = String(code || '').replace(/\D/g, '');
  if (!code) return toast('Enter a barcode');
  try {
    const r = await fetch('https://world.openfoodfacts.org/api/v2/product/' + encodeURIComponent(code) + '.json?fields=product_name,nutriments,serving_size');
    const j = await r.json();
    const p = j.product; if (!p) throw new Error('Not found');
    const n = p.nutriments || {};
    const kcal = n['energy-kcal_serving'] || n['energy-kcal_100g'] || 0;
    const protein = n.proteins_serving || n.proteins_100g || 0;
    if (sh) { $('#fn', sh).value = p.product_name || code; $('#fk', sh).value = Math.round(kcal); $('#fp', sh).value = Math.round(protein * 10) / 10; }
    toast('Found ' + (p.product_name || code));
  } catch (e) { toast('Barcode lookup failed. Enter macros by hand.'); }
}
function searchOff() {
  openSheet(`<h3>Search foods</h3><input id="oq" placeholder="chicken, yogurt, beer…"><button class="pri" id="ogo" style="width:100%;margin-top:8px">Search</button><div id="ores" class="sub" style="margin-top:8px">Uses Open Food Facts. If search is down, log by hand.</div>`, sh => {
    const run = async () => {
      const q = $('#oq', sh).value.trim(); if (!q) return;
      $('#ores', sh).textContent = 'Searching…';
      try {
        const r = await fetch('https://search.openfoodfacts.org/search?q=' + encodeURIComponent(q) + '&page_size=12&fields=code,product_name,brands,nutriments,serving_size');
        if (!r.ok) throw new Error('bad');
        const j = await r.json();
        const hits = j.hits || [];
        $('#ores', sh).innerHTML = hits.map((h, i) => {
          const n = h.nutriments || {};
          const kcal = Math.round(n['energy-kcal_serving'] || n['energy-kcal_100g'] || 0);
          const protein = Math.round((n.proteins_serving || n.proteins_100g || 0) * 10) / 10;
          return `<button class="miss" data-i="${i}" style="width:100%;background:none;border:0;border-bottom:1px solid var(--line);border-radius:0;text-align:left"><span><b>${esc(h.product_name || 'Food')}</b><div class="tiny">${kcal} kcal · ${protein} g · ${esc(h.serving_size || 'per 100 g if no serving')}</div></span></button>`;
        }).join('') || 'No matches.';
        $$('[data-i]', sh).forEach(b => b.onclick = () => {
          const h = hits[+b.dataset.i]; const n = h.nutriments || {};
          addFood({ name: h.product_name || 'Food', kcal: n['energy-kcal_serving'] || n['energy-kcal_100g'] || 0, protein: n.proteins_serving || n.proteins_100g || 0, src: 'off' });
          closeSheet();
        });
      } catch (e) {
        $('#ores', sh).textContent = 'Search is unavailable right now. Add the food by hand.';
      }
    };
    $('#ogo', sh).onclick = run;
  });
}

function volumeOf(session) {
  return (session.exercises || []).reduce((a, ex) => a + (ex.sets || []).filter(s => s.done).reduce((b, s) => b + ((+s.w || 0) * (+s.r || 0)), 0), 0);
}
function prs() {
  const map = {};
  S.sessions.forEach(ses => (ses.exercises || []).forEach(ex => (ex.sets || []).forEach(s => {
    if (!s.done || s.w == null || +s.w <= 0) return;
    const w = +s.w;
    if (!map[ex.id] || w > map[ex.id].w) map[ex.id] = { id: ex.id, name: ex.name, w, r: s.r, date: ses.date };
  })));
  return Object.values(map).sort((a, b) => b.w - a.w);
}
function weekStreak() {
  const weeks = {};
  S.sessions.forEach(s => {
    const d = new Date(s.date + 'T12:00:00');
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    const key = d.toISOString().slice(0, 10);
    weeks[key] = (weeks[key] || 0) + 1;
  });
  const keys = Object.keys(weeks).sort();
  let streak = 0;
  for (let i = keys.length - 1; i >= 0; i--) { if (weeks[keys[i]] >= 3) streak++; else break; }
  const thisWeek = (() => {
    const d = new Date(today() + 'T12:00:00'); const day = (d.getDay() + 6) % 7; d.setDate(d.getDate() - day);
    const start = d.toISOString().slice(0, 10);
    return S.sessions.filter(s => s.date >= start).length;
  })();
  return { streak, thisWeek, planned: 5 };
}
function renderLog() {
  const root = $('#v-log');
  const tab = S.ui.logTab || 'sessions';
  let html = `<div class="seg"><button data-t="sessions" class="${tab === 'sessions' ? 'on' : ''}">Sessions</button><button data-t="progress" class="${tab === 'progress' ? 'on' : ''}">Progress</button><button data-t="prs" class="${tab === 'prs' ? 'on' : ''}">PRs</button></div>`;
  const st = weekStreak();
  html += `<div class="card hero"><div class="eyebrow">This week</div><div class="xl">${st.thisWeek} / ${st.planned}</div>
    <div class="why">Weekday sessions logged. Streak: ${st.streak} week${st.streak === 1 ? '' : 's'} with 3+ sessions.</div></div>`;
  if (tab === 'sessions') {
    html += [...S.sessions].reverse().map(s => `<div class="card"><div class="exhead"><div><b>${esc(s.name)}</b><div class="tiny">${esc(fmtDay(s.date))} · ${Math.round(volumeOf(s))} lb volume${s.watch ? ' · Watch' : ''}</div></div></div>
      ${(s.exercises || []).map(ex => `<div class="kv"><span>${esc(ex.name)}</span><span>${(ex.sets || []).filter(x => x.done).map(x => (x.w == null ? '—' : x.w) + '×' + x.r).join(', ') || '—'}</span></div>`).join('')}
      ${s.watch ? `<div class="tiny" style="margin-top:6px">${esc(s.watch.type || 'Workout')} · ${Math.round((s.watch.duration || 0) / 60)} min · ${s.watch.activeCalories || '—'} kcal · HR ${s.watch.avgHeartRate || '—'}/${s.watch.maxHeartRate || '—'}</div>` : ''}
      </div>`).join('') || '<div class="card sub">No sessions yet. Finish a workout on Today.</div>';
  } else if (tab === 'progress') {
    const ids = [...new Set(S.sessions.flatMap(s => (s.exercises || []).map(e => e.id)))];
    const cur = S.ui.logEx && ids.includes(S.ui.logEx) ? S.ui.logEx : (ids[0] || 'db-bench');
    html += `<label>Exercise</label><select id="logex">${(ids.length ? ids : D.EX.map(e => e.id)).map(id => `<option value="${id}" ${id === cur ? 'selected' : ''}>${esc(exById(id).name)}</option>`).join('')}</select>
      <div class="card"><canvas class="chart" id="chart" width="640" height="280"></canvas><div class="tiny" id="chartlab"></div></div>`;
  } else {
    html += `<div class="card">${prs().map(p => `<div class="kv"><span>${esc(p.name)}<div class="tiny">${esc(fmtDay(p.date))}</div></span><b>${p.w} lb × ${p.r}</b></div>`).join('') || '<div class="sub">PRs appear after you log weighted sets.</div>'}</div>`;
  }
  root.innerHTML = html;
  $$('[data-t]', root).forEach(b => b.onclick = () => { S.ui.logTab = b.dataset.t; save(false); render(); });
  const sel = $('#logex'); if (sel) { sel.onchange = () => { S.ui.logEx = sel.value; save(false); drawChart(sel.value); }; drawChart(sel.value); }
}
function drawChart(exId) {
  const c = $('#chart'); if (!c) return;
  const pts = [];
  S.sessions.forEach(s => {
    const ex = (s.exercises || []).find(e => e.id === exId); if (!ex) return;
    const done = (ex.sets || []).filter(x => x.done);
    if (!done.length) return;
    const top = Math.max(...done.map(x => +x.w || 0));
    const vol = done.reduce((a, x) => a + ((+x.w || 0) * (+x.r || 0)), 0);
    pts.push({ date: s.date, top, vol });
  });
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.fillStyle = '#8e8e93'; ctx.font = '20px sans-serif';
  if (!pts.length) { ctx.fillText('Log this exercise to see the chart.', 20, 40); return; }
  const max = Math.max(...pts.map(p => p.top), 1);
  const pad = 30;
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.beginPath(); ctx.moveTo(pad, 10); ctx.lineTo(pad, c.height - pad); ctx.lineTo(c.width - 10, c.height - pad); ctx.stroke();
  ctx.strokeStyle = '#30d158'; ctx.lineWidth = 3; ctx.beginPath();
  pts.forEach((p, i) => {
    const x = pad + (pts.length === 1 ? (c.width - pad - 20) / 2 : i * (c.width - pad - 20) / (pts.length - 1));
    const y = (c.height - pad) - (p.top / max) * (c.height - pad - 20);
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();
  ctx.fillStyle = '#fff';
  pts.forEach((p, i) => {
    const x = pad + (pts.length === 1 ? (c.width - pad - 20) / 2 : i * (c.width - pad - 20) / (pts.length - 1));
    const y = (c.height - pad) - (p.top / max) * (c.height - pad - 20);
    ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill();
  });
  const lab = $('#chartlab'); if (lab) lab.textContent = pts.map(p => fmtDay(p.date) + ' · ' + p.top + ' lb · vol ' + Math.round(p.vol)).join('  ·  ');
}

function watchCard(w) {
  return `<div class="card"><b>${esc(w.type || 'Workout')}</b><div class="tiny">${esc(fmtDay(w.date))} · ${Math.round((w.duration || 0) / 60)} min · ${w.activeCalories || '—'} kcal · HR ${w.avgHeartRate || '—'}/${w.maxHeartRate || '—'}${w.sessionId ? ' · attached' : ''}</div></div>`;
}
function parseImport(raw) {
  let j = raw;
  if (typeof raw === 'string') {
    const s = raw.trim();
    try { j = JSON.parse(s); } catch (e) {
      try { j = JSON.parse(decodeURIComponent(s)); } catch (e2) { throw new Error('That is not valid JSON.'); }
    }
  }
  const workouts = [];
  const days = [];
  const pushW = w => {
    if (!w) return;
    const start = w.start || w.startDate || w.date;
    const date = String(start || today()).slice(0, 10);
    let duration = +w.duration || +w.durationSec || 0;
    if (duration > 0 && duration < 20) duration *= 60; // minutes mistaken for seconds if tiny? skip
    if (w.durationMin && !w.duration) duration = +w.durationMin * 60;
    workouts.push({
      id: uid(), type: w.type || w.workoutType || 'Workout', start: start || date, date,
      duration: duration || +w.durationSeconds || 0,
      activeCalories: +w.activeCalories || +w.kcal || +w.activeEnergy || 0,
      avgHeartRate: +w.avgHeartRate || +w.avgHR || 0,
      maxHeartRate: +w.maxHeartRate || +w.maxHR || 0
    });
  };
  if (Array.isArray(j)) j.forEach(pushW);
  else {
    (j.workouts || j.workout && [j.workout] || []).forEach(pushW);
    if (j.type && (j.start || j.duration)) pushW(j);
    (j.days || []).forEach(d => days.push(d));
    if (j.steps || j.activeEnergy || j.weight) days.push(j);
  }
  return { workouts, days };
}
function applyImport(raw) {
  const { workouts, days } = parseImport(raw);
  let n = 0;
  workouts.forEach(w => {
    S.watchImports.push(w);
    const ses = [...S.sessions].reverse().find(s => s.date === w.date && !s.watch);
    if (ses) { ses.watch = w; w.sessionId = ses.id; }
    if (S.active && S.active.date === w.date) { S.active.watch = w; w.sessionId = S.active.id; }
    n++;
  });
  days.forEach(d => {
    const date = String(d.date || today()).slice(0, 10);
    S.healthDays[date] = Object.assign({}, S.healthDays[date] || {}, {
      steps: d.steps != null ? +d.steps : (S.healthDays[date] || {}).steps,
      activeEnergy: d.activeEnergy != null ? +d.activeEnergy : (S.healthDays[date] || {}).activeEnergy,
      weight: d.weight != null ? +d.weight : (S.healthDays[date] || {}).weight
    });
    n++;
  });
  save();
  return n;
}
function consumeUrlImport() {
  const u = new URL(location.href);
  const raw = u.searchParams.get('import') || (location.hash.startsWith('#import=') ? location.hash.slice(8) : '');
  if (!raw) return;
  try {
    const n = applyImport(raw);
    toast('Imported ' + n + ' Watch item' + (n === 1 ? '' : 's'));
  } catch (e) { toast(e.message); }
  u.searchParams.delete('import');
  history.replaceState({}, '', u.pathname + u.search);
}

function renderSettings() {
  const root = $('#v-set');
  const SY = window.ReppedSync && window.ReppedSync.SY;
  root.innerHTML = `
    <div class="card"><h2 style="margin-top:0">Targets</h2>
      <label>Daily calories</label><input id="sk" type="number" value="${S.settings.kcal}">
      <label>Calorie range min / max</label><div class="row"><input id="skmin" type="number" value="${S.settings.kcalMin}"><input id="skmax" type="number" value="${S.settings.kcalMax}"></div>
      <label>Protein (g)</label><input id="sp" type="number" value="${S.settings.protein}">
      <label>Protein range min / max</label><div class="row"><input id="spmin" type="number" value="${S.settings.proteinMin}"><input id="spmax" type="number" value="${S.settings.proteinMax}"></div>
      <label>Rest timer (seconds)</label><input id="sr" type="number" value="${S.settings.restSec}">
      <label>Units</label><select id="su"><option value="lb" selected>Pounds (lb)</option></select>
      <button class="pri" id="ssave" style="width:100%;margin-top:10px">Save targets</button></div>
    <div class="card" id="watchbox"><h2 style="margin-top:0">Apple Watch Ultra</h2>
      <div class="sub">A Home Screen web app cannot read HealthKit. The honest path is an iOS Shortcut that reads Health and hands Repped a JSON payload.</div>
      <ol class="steps">
        <li>Open the Shortcuts app and tap + to make a new shortcut named <b>Repped Watch Import</b>.</li>
        <li>Add <b>Find Health Samples</b>. Type: Steps. Start Date: today. Then add another for Active Energy, and another for Weight if you want it.</li>
        <li>Add <b>Find Workouts</b>. Start Date: today. Sort by Start Date, latest first.</li>
        <li>Add <b>Repeat with Each</b> on the workouts. Inside the loop, get Workout Type, Start Date, Duration, Active Energy, Average Heart Rate, and Max Heart Rate.</li>
        <li>Build a Dictionary (or Text) that looks like the sample below. Duration should be seconds.</li>
        <li>Add <b>Copy to Clipboard</b> and <b>Open URLs</b> with <code>https://tylerboylan.github.io/Penalty-Tracker/fit/</code>. If the JSON is short, you can Open URL with <code>?import=</code> plus the encoded JSON. Paste is more reliable for a full day.</li>
        <li>In Repped, paste the JSON below and tap Import.</li>
        <li>To run it automatically: Shortcuts › Automation › + › Workout › When I end a workout › Run Repped Watch Import. Turn off Ask Before Running if you want it hands-free.</li>
      </ol>
      <label>Sample JSON</label>
      <textarea id="sample" readonly>{"workouts":[{"type":"Traditional Strength Training","start":"${today()}T17:30:00","duration":3120,"activeCalories":420,"avgHeartRate":128,"maxHeartRate":162}],"days":[{"date":"${today()}","steps":8400,"activeEnergy":620,"weight":152}]}</textarea>
      <label>Paste JSON from the Shortcut</label>
      <textarea id="paste" placeholder="Paste Watch JSON here"></textarea>
      <button class="pri" id="doimp" style="width:100%;margin-top:8px">Import</button>
      <button id="usesample" style="width:100%;margin-top:8px">Import sample</button>
    </div>
    <div class="card"><h2 style="margin-top:0">Sync</h2>
      <div class="sub">Optional. Paste a Google Sheet link. The ID stays on this device. Repped writes only a ReppedState tab.</div>
      <label>Sheet link or ID</label><input id="sheet-sid" placeholder="https://docs.google.com/spreadsheets/d/…" value="">
      <button class="pri" id="connect" style="width:100%;margin-top:8px">${SY && SY.sheetId ? 'Reconnect sheet' : 'Connect sheet'}</button>
      <div class="tiny" style="margin-top:6px">${SY && SY.sheetId ? 'Sheet saved on this device.' : 'Works fully offline without a sheet.'}</div>
    </div>
    <div class="card"><h2 style="margin-top:0">Backup</h2>
      <div class="row"><button id="exp">Export JSON</button><button id="imp">Import backup</button></div>
      <button class="dng" id="wipe" style="width:100%;margin-top:8px">Erase this device</button>
    </div>`;
  $('#ssave').onclick = () => {
    S.settings.kcal = +$('#sk').value || 2400;
    S.settings.kcalMin = +$('#skmin').value || 2300;
    S.settings.kcalMax = +$('#skmax').value || 2500;
    S.settings.protein = +$('#sp').value || 140;
    S.settings.proteinMin = +$('#spmin').value || 130;
    S.settings.proteinMax = +$('#spmax').value || 150;
    S.settings.restSec = +$('#sr').value || 90;
    S.settings.units = 'lb';
    save(); toast('Targets saved');
  };
  $('#doimp').onclick = () => { try { const n = applyImport($('#paste').value); toast('Imported ' + n); render(); } catch (e) { toast(e.message); } };
  $('#usesample').onclick = () => { $('#paste').value = $('#sample').value; $('#doimp').click(); };
  $('#connect').onclick = async () => {
    try {
      await window.ReppedSync.loadGis();
      await window.ReppedSync.connectSheet($('#sheet-sid').value);
      await doSync();
      toast(window.ReppedSync.SY.status === 'ok' ? 'Sheet connected' : (window.ReppedSync.SY.msg || 'Signed in'));
      render();
    } catch (e) { toast(e.message); }
  };
  $('#exp').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'repped', version: 1, exported: new Date().toISOString(), data: S }, null, 1)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'repped-backup-' + today() + '.json'; a.click();
    toast('Backup downloaded');
  };
  $('#imp').onclick = () => $('#file').click();
  $('#wipe').onclick = () => { if (confirm('Erase all Repped data in this browser?')) { S = blank(); save(); render(); } };
}
$('#file').onchange = async e => {
  const f = e.target.files && e.target.files[0]; if (!f) return;
  try {
    const j = JSON.parse(await f.text());
    const data = j.data || j;
    if (!data || !data.v) throw new Error('Not a Repped backup');
    if (!confirm('Replace this device’s Repped data with the backup?')) return;
    S = normalize(data); save(); toast('Backup restored'); render();
  } catch (err) { toast(err.message || 'Could not read that file'); }
  e.target.value = '';
};

function boot() {
  consumeUrlImport();
  if (window.ReppedSync) {
    window.ReppedSync.recoverFromIdb().then(async () => {
      const raw = await window.ReppedSync.idbGet('state');
      if (raw && !localStorage.getItem(KEY)) { try { S = normalize(JSON.parse(raw)); } catch (e) { } }
      renderSync();
      if (window.ReppedSync.SY.sheetId) doSync();
    });
  }
  go(view === 'set' ? 'today' : view);
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
boot();
window.ReppedApp = { get S() { return S; }, applyImport, buildWeekPlan, startWorkout, finishWorkout, save };
