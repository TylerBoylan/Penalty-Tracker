/* Swiped v2: Points Max coach for Tyler's 6 cards. Sheet IDs and balances stay in this browser. */
'use strict';
const KEY = 'swiped_v2';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(+n || 0)).toLocaleString('en-US');
const money2 = n => (n < 0 ? '-' : '') + '$' + Math.abs(+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pts = n => Math.round(+n || 0).toLocaleString('en-US');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const monthKey = () => today().slice(0, 7);
const daysUntil = iso => { if (!iso) return 999; const a = new Date(today() + 'T00:00:00'), b = new Date(String(iso).slice(0, 10) + 'T00:00:00'); return Math.round((b - a) / 86400000); };
const fmtDay = iso => { const d = new Date(String(iso).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? String(iso || '') : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }); };
const feeLabel = c => c.ftf ? '3% FTF' : 'No FTF';
function flexFiveX(catId, Q = activeQuarter()) {
  return (catId === 'groceries' && Q.grocery) || (catId === 'dining' && Q.dining) || (catId === 'streaming' && Q.streaming) || (catId === 'gas' && Q.gas) || (catId === 'lyft' && Q.transit);
}
function cardPill(id) {
  const c = cardById(id) || CARDS[0];
  return `<span class="cardpill ${c.id}">${esc(c.short === 'Sapphire' ? 'Sapphire Preferred' : c.short)}</span>`;
}

const QUARTERS = [
  { id: '2026Q4', short: "Q4 '26", span: "Q4 '26 (Oct–Dec)", start: '2026-10-01', end: '2026-12-31', grocery: true, dining: true, streaming: false, gas: false, transit: false,
    cats: 'Grocery Stores, Dining (stacks to 7X!), American Red Cross', next: "Next up · Q1 '27: Grocery Stores & Top Streaming" },
  { id: '2027Q1', short: "Q1 '27", span: "Q1 '27 (Jan–Mar)", start: '2027-01-01', end: '2027-03-31', grocery: true, dining: false, streaming: true, gas: false, transit: false,
    cats: 'Grocery Stores & Top Streaming', next: "Next up · Q2 '27: Gas Stations, EV Charging, Public Transit" },
  { id: '2027Q2', short: "Q2 '27", span: "Q2 '27 (Apr–Jun)", start: '2027-04-01', end: '2027-06-30', grocery: false, dining: false, streaming: false, gas: true, transit: true,
    cats: 'Gas Stations, EV Charging, Public Transit', next: 'Next up · watch Chase for the Q3 rotating list' }
];
const PERK_ROWS = [
  { id: 'hotel', title: '$100 Chase Travel hotel credit', card: 'csp', note: 'Book a prepaid hotel in Chase Travel.', value: 100 },
  { id: 'dashpass', title: 'DoorDash DashPass', card: 'csp', note: 'Turn on DashPass in the DoorDash app.', value: 120 },
  { id: 'global', title: '$120 Global Entry / PreCheck', card: 'csp', note: 'Pay the application fee with Sapphire.', value: 120 },
  { id: 'appletv', title: 'Free 1-year Apple TV', card: 'csp', note: 'Activate by Dec 31, 2026.', value: 156 },
  { id: 'flexq', title: 'Activate Flex 5X this quarter', card: 'cff', note: 'Turn on the quarter in the Chase app.', value: 0 }
];
const CATS = [
  { id: 'dining', name: 'Dining', ico: '🍽️' }, { id: 'groceries', name: 'Groceries', ico: '🛒' },
  { id: 'gas', name: 'Gas & EV', ico: '⛽' }, { id: 'amazon', name: 'Amazon', ico: '📦' },
  { id: 'travel', name: 'Travel', ico: '✈️' }, { id: 'other', name: 'Everyday', ico: '💳' },
  { id: 'drugstores', name: 'Drugstore', ico: '💊' }, { id: 'streaming', name: 'Streaming', ico: '📺' },
  { id: 'apple', name: 'Apple Pay', ico: '📱' }, { id: 'lyft', name: 'Lyft', ico: '🚕' },
  { id: 'rent', name: 'Rent', ico: '🏠' }, { id: 'airbnb', name: 'Airbnb', ico: '🏡' }
];
const CARDS = [
  { id: 'csp', name: 'Chase Sapphire Preferred', short: 'Sapphire', last4: '9165', fee: 95, ftf: false, chase: true,
    heads: ['5X Chase Travel', '5X Lyft', '3X Dining / Gas / Streaming'],
    earn: [['Chase Travel', '5X'], ['Lyft', '5X'], ['Dining', '3X'], ['Gas & EV', '3X'], ['Vacation homes', '3X'], ['Streaming', '3X'], ['Online grocery', '3X'], ['Other travel', '2X'], ['Everything else', '1X']],
    tips: ['Pool Flex and Unlimited points here before transferring to travel partners.'] },
  { id: 'cff', name: 'Chase Freedom Flex', short: 'Freedom Flex', last4: '6239', fee: 0, ftf: false, chase: true,
    heads: ['5X rotating', '7X dining in Q4 2026', '3X drugstores'],
    earn: [['Rotating 5X', '5X'], ['Chase Travel', '5X'], ['Dining', '3X'], ['Drugstores', '3X'], ['Everything else', '1X']],
    tips: ['Activate this quarter, then move Flex points onto Sapphire for transfers.'] },
  { id: 'cfu', name: 'Chase Freedom Unlimited', short: 'Freedom Unl.', last4: '0986', fee: 0, ftf: true, chase: true,
    heads: ['1.5X everything', '3X dining', '3X drugstores'],
    earn: [['Chase Travel', '5X'], ['Dining', '3X'], ['Drugstores', '3X'], ['Everything else', '1.5X']],
    tips: ['Use this for everyday spend when you want Chase points, not cash.'] },
  { id: 'prime', name: 'Prime Visa', short: 'Prime Visa', last4: '7692', fee: 0, ftf: false, chase: true,
    heads: ['5% Amazon / Whole Foods', '2% gas & dining'],
    earn: [['Amazon, Prime Video, Whole Foods, Chase Travel', '5%'], ['Gas, restaurants, transit', '2%'], ['Everything else', '1%']],
    tips: ['Use this at Amazon and Whole Foods. 100 points = $1.'] },
  { id: 'bilt', name: 'Bilt Blue', short: 'Bilt Blue', last4: '', fee: 0, ftf: false, chase: false,
    heads: ['Rent points', '3X Bilt hotels', '3X Lyft'],
    earn: [['Everyday', '1X'], ['Bilt Travel hotels', '3X'], ['Bilt Travel flights', '2X'], ['Lyft linked', '3X'], ['Partner dining', 'up to 4X']],
    tips: ['Pay rent here. Housing-only tiers depend on everyday Bilt spend.'] },
  { id: 'apple', name: 'Apple Card', short: 'Apple Card', last4: '', fee: 0, ftf: false, chase: false,
    heads: ['3% Apple', '2% Apple Pay'],
    earn: [['Apple & select Apple Pay partners', '3%'], ['Apple Pay elsewhere', '2%'], ['Titanium card', '1%']],
    tips: ['Use Apple Pay for 2% Daily Cash. Costco warehouses are Visa-only.'] }
];
const EXAMPLE = {
  cards: [
    { id: 'csp', balance: 420, month_spend: 610, available_credit: 9580, due_date: '2027-01-12', flex_5x_used: 0 },
    { id: 'cff', balance: 180, month_spend: 540, available_credit: 4820, due_date: '2026-12-31', flex_5x_used: 860 },
    { id: 'cfu', balance: 95, month_spend: 220, available_credit: 3905, due_date: '2027-01-08', flex_5x_used: 0 },
    { id: 'prime', balance: 260, month_spend: 410, available_credit: 7740, due_date: '2027-01-15', flex_5x_used: 0 },
    { id: 'bilt', balance: 3110, month_spend: 640, available_credit: 0, due_date: '2027-01-01', flex_5x_used: 0 },
    { id: 'apple', balance: 88, month_spend: 190, available_credit: 0, due_date: '2026-12-31', flex_5x_used: 0 }
  ],
  insights: [
    { date: '2026-12-26', merchant: 'Example Cafe', amount: 28, used: 'Freedom Unlimited', best: 'Freedom Flex', extra_pts: 154, note: 'Q4 dining is 7X on Flex.' },
    { date: '2026-12-24', merchant: 'Sample Market', amount: 64, used: 'Apple Card', best: 'Freedom Flex', extra_pts: 192, note: 'Q4 grocery is 5X on Flex.' },
    { date: '2026-12-22', merchant: 'Demo Rides', amount: 18, used: 'Prime Visa', best: 'Sapphire Preferred', extra_pts: 54, note: 'Lyft is 5X on Sapphire through Sep 2027.' }
  ],
  earned: 1840, potential: 2460
};

const blank = () => ({ v: 2, chaseBilt: true, quarter: null, cat: 'dining', q: '', openCard: 'cff', perkTab: 'perks', insightSort: 'newest', rent: 3110, biltSpend: 0, preview: false, perks: {}, dashMonths: {}, flexSpend: { '2026Q4': 0, '2027Q1': 0, '2027Q2': 0 } });
function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v) return Object.assign(blank(), s); } catch (e) { } return blank(); }
let S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));
const Sync = window.SwipedSync.SY;

function detectedQuarter(d = today()) { return QUARTERS.find(q => d >= q.start && d <= q.end) || QUARTERS[0]; }
function activeQuarter() { return QUARTERS.find(q => q.id === S.quarter) || detectedQuarter(); }
function cardById(id) { return CARDS.find(c => c.id === id || (id === 'flex' && c.id === 'cff')); }
function liveCards() {
  if (Sync.data && Sync.data.cards && Sync.data.cards.length && !S.preview) return Sync.data.cards;
  if (S.preview || Sync.preview) return EXAMPLE.cards;
  return [];
}
function liveInsights() {
  if (Sync.data && Sync.data.insights && !S.preview) return Sync.data.insights;
  if (S.preview || Sync.preview) return EXAMPLE.insights;
  return [];
}
function liveRow(id) { return liveCards().find(c => c.id === id || (id === 'cff' && c.id === 'flex')); }
function flexUsed() {
  const row = liveRow('cff');
  if (row && row.flex_5x_used) return row.flex_5x_used;
  return +(S.flexSpend[activeQuarter().id] || 0);
}
function biltThresh() { return Math.round((+S.rent || 3110) * 0.25); }

function rec(best, rate, runner, runnerRate, reason, cardId) { return { best, rate, runner, runnerRate, reason, cardId }; }
function recommend(catId, query) {
  const q = (query || '').toLowerCase().trim();
  const Q = activeQuarter();
  const chasing = !!S.chaseBilt && (+S.biltSpend || 0) < biltThresh();
  if (/whole\s*foods|amazon|prime video/.test(q)) return rec('Prime Visa', '5%', 'Apple Card', '2%', 'Amazon, Prime Video, and Whole Foods pay 5%.', 'prime');
  if (/netflix|hulu|spotify|disney/.test(q) || catId === 'streaming') {
    if (Q.streaming) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '3X', 'Q1 2027 Flex 5X covers top streaming.', 'cff');
    return rec('Sapphire Preferred', '3X', 'Prime Visa', '5%', 'Sapphire 3X streaming. Prime Video is 5% on Prime Visa.', 'csp');
  }
  switch (catId) {
    case 'groceries':
      if (Q.grocery) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '3X', Q.id === '2026Q4' ? 'Q4 Flex 5X grocery, up to $1,500.' : 'Q1 Flex 5X grocery. Activate by Mar 14.', 'cff');
      return rec('Prime Visa', '5%', 'Sapphire Preferred', '3X', 'Whole Foods 5%. Online grocery Sapphire 3X.', 'prime');
    case 'dining':
      if (Q.dining) return rec('Freedom Flex', '7X', 'Sapphire Preferred', '3X', 'Q4 dining stacks: 3X + 5X rotating = 7X.', 'cff');
      return rec('Sapphire Preferred', '3X', 'Bilt Blue', '4X', 'Chase cards earn 3X dining. Bilt partners can hit 4X.', 'csp');
    case 'gas':
      if (Q.gas) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '3X', 'Q2 Flex 5X gas and EV charging.', 'cff');
      return rec('Sapphire Preferred', '3X', 'Apple Card', '3%', 'Sapphire 3X gas and EV. Apple 3% at Exxon and ChargePoint.', 'csp');
    case 'amazon':
      return rec('Prime Visa', '5%', 'Apple Card', '2%', 'Amazon and Whole Foods are 5% on Prime Visa.', 'prime');
    case 'travel':
      return rec('Sapphire Preferred', '5X', 'Bilt Blue', '3X', 'Book in Chase Travel for 5X.', 'csp');
    case 'airbnb':
      return rec('Sapphire Preferred', '3X', 'Apple Card', '2%', 'Sapphire 3X vacation homes.', 'csp');
    case 'apple':
      return rec('Apple Card', '3%', 'Freedom Unlimited', '1.5X', '3% at Apple, 2% Apple Pay elsewhere.', 'apple');
    case 'lyft':
      if (Q.transit) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '5X', 'Q2 Flex 5X transit and rideshare.', 'cff');
      return rec('Sapphire Preferred', '5X', 'Prime Visa', '2%', 'Sapphire 5X Lyft through Sep 30, 2027.', 'csp');
    case 'drugstores':
      return rec('Freedom Flex', '3X', 'Freedom Unlimited', '3X', 'Flex and Unlimited earn 3X at drugstores.', 'cff');
    case 'rent':
      return rec('Bilt Blue', 'Rent', '—', '—', 'Bilt Blue is the rent card.', 'bilt');
    default:
      if (chasing) return rec('Bilt Blue', '~3X', 'Apple Card', '2%', `Put everyday spend on Bilt until ${money(biltThresh())}.`, 'bilt');
      return rec('Apple Card', '2%', 'Freedom Unlimited', '1.5X', 'Apple Pay 2%, or Unlimited 1.5X for Chase points.', 'apple');
  }
}

function mini(id) {
  const c = cardById(id) || CARDS[0];
  return `<div class="mini ${c.id}" data-last="${esc(c.last4 || c.short.slice(0, 2))}"></div>`;
}
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.remove('hide'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.add('hide'), 2200); }

function renderSync() {
  const pill = $('#syncpill'), lab = $('#synclab');
  pill.className = 'syncpill';
  if (Sync.status === 'ok') { pill.classList.add('ok'); lab.textContent = 'Synced'; }
  else if (Sync.status === 'syncing') { pill.classList.add('syncing'); lab.textContent = 'Syncing'; }
  else if (Sync.status === 'offline' || Sync.status === 'cached') { lab.textContent = 'Offline'; }
  else if (Sync.status === 'error' || Sync.status === 'signin') { pill.classList.add(Sync.status === 'error' ? 'err' : 'signin'); lab.textContent = 'Reconnect'; }
  else lab.textContent = 'Connect Sync';
}

function openConnect() {
  const pre = window.SwipedSync.recoverSheetId();
  $('#scrim').classList.remove('hide'); $('#sheet').classList.remove('hide');
  $('#sheet').innerHTML = `<h3>Connect Live Sync</h3>
    <div class="sub">Uses the same private Google Sheet as Stacked. 1-tap Google Sign-In. The sheet ID stays on this device.</div>
    <label class="tiny" style="display:block;margin:12px 0 6px">Stacked sheet link or ID</label>
    <input id="sid" placeholder="Paste the Google Sheet URL" value="${pre ? 'Saved on this device' : ''}" ${pre ? 'data-pre="1"' : ''}>
    <button class="pri" id="go" style="width:100%;margin-top:12px">Connect with Google</button>
    <button id="cancel" style="width:100%;margin-top:8px">Cancel</button>`;
  const close = () => { $('#scrim').classList.add('hide'); $('#sheet').classList.add('hide'); };
  $('#cancel').onclick = close; $('#scrim').onclick = close;
  $('#go').onclick = async () => {
    const raw = $('#sid').dataset.pre ? pre : $('#sid').value;
    try { await window.SwipedSync.loadGis(); await window.SwipedSync.connectSheet(raw); close(); toast('Live sync connected'); render(); }
    catch (e) { toast(e.message); }
  };
}

function renderSwipe() {
  const Q = activeQuarter();
  const r = recommend(S.cat, S.q);
  const showCap = (S.preview || Sync.preview || (Sync.data && Sync.data.cards && Sync.data.cards.length)) && r.cardId === 'cff' && flexFiveX(S.cat, Q);
  const used = flexUsed();
  $('#v-swipe').innerHTML = `
    <div class="search"><input id="q" type="search" placeholder="Search a store or card" value="${esc(S.q)}"></div>
    <div class="seg" id="qseg">${QUARTERS.map(q => `<button data-q="${q.id}" class="${q.id === Q.id ? 'on' : ''}">${q.short}</button>`).join('')}</div>
    <div class="cgrid">${CATS.map(c => `<button class="cbtn ${c.id === S.cat ? 'on' : ''}" data-cat="${c.id}"><span class="ico">${c.ico}</span>${esc(c.name)}</button>`).join('')}</div>
    <h2>Best Card</h2>
    <div class="card hero">
      ${mini(r.cardId)}
      <div>
        <div class="mult">${esc(r.rate)}</div>
        <div class="who">${esc(r.best)}</div>
        <div class="why">${esc(r.reason)}</div>
        <div class="pill">Runner-up · ${esc(r.runner)} · ${esc(r.runnerRate)}</div>
        ${showCap ? `<div class="pill cap">5X cap: ${money(used)} / $1,500</div>` : ''}
      </div>
    </div>
    <button class="tog ${S.chaseBilt ? 'on' : ''}" id="biltog"><span>Chasing Bilt ${money(biltThresh())}/mo?</span><span class="sw"><i></i></span></button>`;
  $('#q').oninput = e => { S.q = e.target.value; save(); renderSwipe(); const el = $('#q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
  $$('#qseg button').forEach(b => b.onclick = () => { S.quarter = b.dataset.q; save(); render(); });
  $$('#v-swipe .cbtn').forEach(b => b.onclick = () => { S.cat = b.dataset.cat; S.q = ''; save(); renderSwipe(); });
  $('#biltog').onclick = () => { S.chaseBilt = !S.chaseBilt; save(); renderSwipe(); };
}

function sortedInsights() {
  const rows = liveInsights().slice();
  if (S.insightSort === 'biggest') rows.sort((a, b) => (+b.extra_pts || 0) - (+a.extra_pts || 0) || String(b.date).localeCompare(String(a.date)));
  else rows.sort((a, b) => String(b.date).localeCompare(String(a.date)) || (+b.extra_pts || 0) - (+a.extra_pts || 0));
  return rows;
}
function scoreModel() {
  const insights = sortedInsights();
  const extra = insights.reduce((s, x) => s + (+x.extra_pts || 0), 0);
  const example = S.preview || Sync.preview || !(Sync.data && Sync.data.cards && Sync.data.cards.length);
  const earned = example && !(Sync.data && Sync.data.insights && Sync.data.insights.length && !S.preview) ? EXAMPLE.earned : Math.max(0, (liveCards().reduce((s, c) => s + (+c.month_spend || 0), 0) * 2) - extra);
  const potential = earned + extra;
  const pct = potential ? Math.round(earned / potential * 100) : 0;
  return { insights, extra, earned, potential, pct, example: !!(S.preview || Sync.preview) };
}

function renderScore() {
  const connected = !!(Sync.sheetId && (Sync.status === 'ok' || Sync.status === 'cached' || Sync.status === 'offline' || (Sync.data && Sync.data.cards)));
  if (!connected && !S.preview) {
    $('#v-score').innerHTML = `
      <div class="card">
        <h2 style="margin-top:0">Points Max Coach</h2>
        <div class="xl">Connect Live Sync</div>
        <div class="sub" style="margin:8px 0 12px">Reads SwipedCards and SwipedInsights from the same private Google Sheet as Stacked. 1-tap Google Sign-In. Nothing personal is stored in this public app.</div>
        <button class="pri" id="connect" style="width:100%">Connect Live Sync</button>
        <button class="tog" id="prev" style="margin-top:10px"><span>Preview Example</span><span class="badge ex">Example Data</span></button>
      </div>`;
    $('#connect').onclick = openConnect;
    $('#prev').onclick = () => { S.preview = true; save(); renderScore(); };
    return;
  }
  const M = scoreModel();
  const used = flexUsed(), left = Math.max(0, 1500 - used);
  const cards = liveCards();
  const chaseOwed = cards.filter(c => ['csp', 'cff', 'cfu', 'prime', 'flex'].includes(c.id)).reduce((s, c) => s + (+c.balance || 0), 0);
  const circ = 2 * Math.PI * 42;
  $('#v-score').innerHTML = `
    ${M.example ? `<div class="badge ex" style="margin-bottom:8px">Example Data</div>` : ''}
    <div class="card scorehero">
      <div class="ringwrap"><svg viewBox="0 0 108 108"><circle cx="54" cy="54" r="42" fill="none" stroke="#222" stroke-width="10"/><circle cx="54" cy="54" r="42" fill="none" stroke="#30d158" stroke-width="10" stroke-dasharray="${circ}" stroke-dashoffset="${circ * (1 - M.pct / 100)}" stroke-linecap="round"/></svg><div class="pct">${M.pct}%</div></div>
      <div>
        <div class="tiny">POINTS MAXED</div>
        <div class="xl">${pts(M.earned)}</div>
        <div class="sub">of ${pts(M.potential)} possible</div>
        <div class="call">+${pts(M.extra)} extra pts possible</div>
      </div>
    </div>
    <div class="card">
      <div class="kv"><span>Freedom Flex 5X cap</span><b>${money(used)} / $1,500</b></div>
      <div class="bar"><i class="${used >= 1500 ? 'amb' : ''}" style="width:${clamp(used / 15, 0, 100)}%"></i></div>
      <div class="tiny" style="margin-top:6px">${money(left)} left this quarter</div>
    </div>
    <div class="sechead"><h2>Missed-Points Coach</h2><div class="sortpills"><button class="chip ${S.insightSort !== 'biggest' ? 'on' : ''}" data-sort="newest">Newest</button><button class="chip ${S.insightSort === 'biggest' ? 'on' : ''}" data-sort="biggest">Biggest</button></div></div>
    <div class="card">${M.insights.length ? M.insights.map(x => `<div class="miss"><div><b>${esc(x.merchant)}</b><div class="tiny">${esc(fmtDay(x.date))} · ${money2(x.amount)}</div><div class="pill">${esc(x.used)} → ${esc(x.best)}</div><div class="tiny" style="margin-top:4px">${esc(x.note)}</div></div><span class="badge pts">+${pts(x.extra_pts)} pts</span></div>`).join('') : '<div class="sub">No missed swipes in the sheet yet.</div>'}</div>
    <h2>Live Balances</h2>
    <div class="card">
      <div class="kv"><span>Chase cards owed</span><b>${money(chaseOwed)}</b></div>
      ${CARDS.map(c => {
        const row = cards.find(x => x.id === c.id) || {};
        const due = daysUntil(row.due_date);
        return `<div class="rowc">${mini(c.id)}<div class="mid"><b>${esc(c.short)}</b><div class="tiny">${money(row.balance || 0)} owed · ${money(row.month_spend || 0)} this month${row.available_credit ? ' · ' + money(row.available_credit) + ' open' : ''}</div></div>${due <= 5 && due >= 0 ? '<span class="badge due">Due Soon</span>' : ''}${(c.id === 'bilt' || c.id === 'apple') ? `<button class="chip" data-upd="${c.id}">Update Spend</button>` : ''}</div>`;
      }).join('')}
    </div>
    ${!connected ? `<button class="pri" id="connect" style="width:100%">Connect Live Sync</button>` : ''}`;
  if ($('#connect')) $('#connect').onclick = openConnect;
  $$('#v-score [data-upd]').forEach(b => b.onclick = () => updateManual(b.dataset.upd));
  $$('#v-score [data-sort]').forEach(b => b.onclick = () => { S.insightSort = b.dataset.sort; save(); renderScore(); });
}

function updateManual(id) {
  const row = liveRow(id) || {};
  const bal = prompt((id === 'bilt' ? 'Bilt Blue' : 'Apple Card') + ' balance', row.balance || 0);
  if (bal == null) return;
  const spend = prompt('Month spend', row.month_spend || 0);
  if (spend == null) return;
  const balance = Math.max(0, +bal || 0), month_spend = Math.max(0, +spend || 0);
  if (S.preview || !Sync.sheetId) {
    toast('Connect Live Sync to save this to your sheet');
    return;
  }
  window.SwipedSync.writeManualCard(id, balance, month_spend).then(() => window.SwipedSync.syncSwiped()).then(() => toast('Saved')).catch(e => toast(e.message));
}

function renderCards() {
  const Q = activeQuarter();
  $('#v-cards').innerHTML = `<div class="wallet">${CARDS.map(c => {
      const row = liveRow(c.id) || {};
      const due = daysUntil(row.due_date);
      return `<div class="wcard ${S.openCard === c.id ? 'open' : ''}" data-card="${c.id}">
        <div class="whead">${mini(c.id)}<div class="mid"><b>${esc(c.name)}</b><div class="tiny">${c.fee ? money(c.fee) + '/yr' : '$0 fee'} · ${feeLabel(c)}${row.balance != null && (Sync.data || S.preview) ? ' · ' + money(row.balance) : ''}</div></div>${due <= 5 && due >= 0 ? '<span class="badge due">Due Soon</span>' : ''}</div>
        ${S.openCard === c.id ? `<div class="wbody">
          ${c.id === 'cff' ? `<div class="rot"><b>${esc(Q.span)} 5X</b><div>${esc(Q.cats)}</div><div class="tiny">${esc(Q.next)}</div></div>` : ''}
          ${row.due_date ? `<div class="tiny">Due ${esc(fmtDay(row.due_date))}</div>` : ''}
          <div class="earngrid">${c.earn.map(([k, v]) => `<div class="earn"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}</div>
          <div class="sub tip">${esc(c.tips[0])}</div>
        </div>` : ''}
      </div>`;
    }).join('')}</div>`;
  $$('#v-cards .whead').forEach(h => h.onclick = () => { const id = h.parentElement.dataset.card; S.openCard = S.openCard === id ? '' : id; save(); renderCards(); });
}

function housingRentPts(spend, rent) {
  if (rent <= 0) return 0;
  const pct = spend / rent;
  if (pct < 0.25) return 250;
  if (pct < 0.50) return Math.round(0.5 * rent);
  if (pct < 0.75) return Math.round(0.75 * rent);
  if (pct < 1) return Math.round(rent);
  return Math.round(1.25 * rent);
}
function flexRentPts(spend, rent) { return Math.min(rent, spend * 0.04 / 3 * 100); }

async function persistPerk(key, value) {
  save();
  if (Sync.sheetId && window.SwipedSync.hasToken()) {
    try { await window.SwipedSync.writeState({ [key]: value }); } catch (e) { toast(e.message); }
  }
}

function renderPerks() {
  if (S.perkTab === 'bilt') return renderBilt();
  const appleDays = daysUntil('2026-12-31');
  const Q = activeQuarter();
  const mk = monthKey();
  const claimed = PERK_ROWS.reduce((s, p) => s + (S.perks[p.id] ? p.value : 0), 0) + (S.dashMonths[mk] ? 10 : 0);
  const total = 506;
  $('#v-perks').innerHTML = `
    <div class="seg" id="ptab"><button data-t="perks" class="on">Perks & Caps</button><button data-t="bilt">Bilt Rent Math</button></div>
    ${appleDays >= 0 && !S.perks.appletv ? `<div class="banner"><b>Apple TV · ${appleDays} day${appleDays === 1 ? '' : 's'} left.</b> Activate the Sapphire year by Dec 31, 2026.</div>` : ''}
    <div class="card claim">
      <div class="kv"><span>Value claimed</span><b>${money(claimed)} / ${money(total)} claimed</b></div>
      <div class="bar"><i class="grn" style="width:${clamp(claimed / total * 100, 0, 100)}%"></i></div>
    </div>
    <div class="card">
      ${PERK_ROWS.map(p => `<div class="chk ${S.perks[p.id] ? 'in' : ''}" data-perk="${p.id}"><div class="mark">${S.perks[p.id] ? '✓' : ''}</div><div style="flex:1"><b>${esc(p.id === 'flexq' ? 'Activate Flex 5X · ' + Q.short : p.title)}</b><div class="perkmeta">${cardPill(p.card)}<span class="tiny">${esc(p.note)}</span></div></div><b>${p.value ? money(p.value) : '5X'}</b></div>`).join('')}
      <div class="chk ${S.dashMonths[mk] ? 'in' : ''}" id="dashmo"><div class="mark">${S.dashMonths[mk] ? '✓' : ''}</div><div style="flex:1"><b>$10 DoorDash promo · ${esc(new Date(mk + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' }))}</b><div class="perkmeta">${cardPill('csp')}<span class="tiny">Place a non-restaurant DoorDash order.</span></div></div><b>$10</b></div>
    </div>`;
  $$('#ptab button').forEach(b => b.onclick = () => { S.perkTab = b.dataset.t; save(); renderPerks(); });
  $$('#v-perks [data-perk]').forEach(el => el.onclick = () => { S.perks[el.dataset.perk] = !S.perks[el.dataset.perk]; persistPerk('perk_' + el.dataset.perk, S.perks[el.dataset.perk] ? '1' : '0'); renderPerks(); });
  $('#dashmo').onclick = () => { S.dashMonths[mk] = !S.dashMonths[mk]; persistPerk('dash_' + mk, S.dashMonths[mk] ? '1' : '0'); renderPerks(); };
}

function renderBilt() {
  const rent = Math.max(0, +S.rent || 0) || 3110;
  const spend = Math.max(0, +S.biltSpend || 0);
  const ho = spend + housingRentPts(spend, rent);
  const fx = spend + flexRentPts(spend, rent);
  const cfu = spend * 1.5 + 250;
  const win = ho >= fx && ho >= cfu ? 'Housing-only' : fx >= cfu ? 'Flexible Bilt Cash' : 'Freedom Unlimited';
  $('#v-perks').innerHTML = `
    <div class="seg" id="ptab"><button data-t="perks">Perks & Caps</button><button data-t="bilt" class="on">Bilt Rent Math</button></div>
    <div class="card"><div class="tiny">WINNER</div><div class="xl">${esc(win)}</div><div class="sub">${money(rent)} rent · ${money(spend)} everyday</div></div>
    <div class="card">
      <div class="tiny">Monthly rent</div><input id="rent" inputmode="decimal" value="${rent}">
      <input id="rentsl" type="range" min="500" max="8000" step="10" value="${clamp(rent, 500, 8000)}">
      <div class="tiny" style="margin-top:10px">Everyday Bilt spend</div><input id="spend" inputmode="decimal" value="${spend || ''}">
      <input id="spendsl" type="range" min="0" max="${Math.max(4000, rent)}" step="1" value="${spend}">
    </div>
    <div class="opt ${win === 'Housing-only' ? 'win' : ''}"><div class="tiny">HOUSING-ONLY</div><div class="n">${pts(ho)}</div><div class="sub">Brackets ${money(rent * 0.25)} / ${money(rent * 0.5)} / ${money(rent * 0.75)} / ${money(rent)}</div></div>
    <div class="opt ${win === 'Flexible Bilt Cash' ? 'win' : ''}"><div class="tiny">FLEXIBLE BILT CASH</div><div class="n">${pts(fx)}</div></div>
    <div class="opt ${win === 'Freedom Unlimited' ? 'win' : ''}"><div class="tiny">FREEDOM UNLIMITED 1.5X + 250</div><div class="n">${pts(cfu)}</div></div>`;
  $$('#ptab button').forEach(b => b.onclick = () => { S.perkTab = b.dataset.t; save(); renderPerks(); });
  const sync = () => { S.rent = Math.max(0, +$('#rent').value || 0); S.biltSpend = Math.max(0, +$('#spend').value || 0); persistPerk('bilt_rent', S.rent); persistPerk('bilt_spend', S.biltSpend); renderBilt(); };
  $('#rent').onchange = sync; $('#spend').onchange = sync;
  $('#rentsl').onchange = e => { $('#rent').value = e.target.value; sync(); };
  $('#spendsl').onchange = e => { $('#spend').value = e.target.value; sync(); };
}

let view = 'swipe';
function show(v) {
  view = v;
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $$('.view').forEach(el => el.classList.toggle('hide', el.id !== 'v-' + v));
  $('#ttl').textContent = 'Swiped';
  render();
}
function render() {
  renderSync();
  if (view === 'swipe') renderSwipe();
  else if (view === 'score') renderScore();
  else if (view === 'cards') renderCards();
  else renderPerks();
}

$$('nav button').forEach(b => b.onclick = () => show(b.dataset.v));
$('#syncpill').onclick = () => { if (Sync.sheetId && window.SwipedSync.hasToken()) window.SwipedSync.syncSwiped(); else openConnect(); };
if (!S.quarter) S.quarter = detectedQuarter().id;
render();

function applySheetState() {
  const st = Sync.data && Sync.data.state;
  if (!st) return;
  const val = k => st[k] ? st[k].value : null;
  if (val('bilt_rent') != null && val('bilt_rent') !== '') S.rent = +val('bilt_rent') || S.rent;
  if (val('bilt_spend') != null && val('bilt_spend') !== '') S.biltSpend = +val('bilt_spend') || 0;
  ['hotel', 'dashpass', 'global', 'appletv', 'flexq'].forEach(id => { if (val('perk_' + id) != null) S.perks[id] = String(val('perk_' + id)) === '1'; });
  save();
}
const _sync = window.SwipedSync.syncSwiped;
window.SwipedSync.syncSwiped = async function () { await _sync(); applySheetState(); render(); };
window.SwipedSync.recoverFromIdb().then(changed => { if (changed) render(); if (Sync.sheetId) window.SwipedSync.syncSwiped(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && Sync.sheetId) window.SwipedSync.syncSwiped(); });

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
