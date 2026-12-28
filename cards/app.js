/* Swiped: Tyler's 6-card rewards and benefits tracker. All state stays in this browser. */
'use strict';
const KEY = 'swiped_v1';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => (n < 0 ? '-' : '') + '$' + Math.abs(Math.round(+n || 0)).toLocaleString('en-US');
const money2 = n => (n < 0 ? '-' : '') + '$' + Math.abs(+n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pts = n => Math.round(+n || 0).toLocaleString('en-US');
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const monthKey = () => today().slice(0, 7);

const QUARTERS = [
  { id: '2026Q4', label: 'Q4 2026', short: "Q4 '26", start: '2026-10-01', end: '2026-12-31', activateBy: '2026-12-31',
    cats: 'Grocery stores (excl. Walmart/Target), Dining, American Red Cross',
    grocery: true, dining: true, streaming: false, gas: false, transit: false },
  { id: '2027Q1', label: 'Q1 2027', short: "Q1 '27", start: '2027-01-01', end: '2027-03-31', activateBy: '2027-03-14',
    cats: 'Grocery stores (excl. Walmart/Target/clubs) & top streaming',
    grocery: true, dining: false, streaming: true, gas: false, transit: false },
  { id: '2027Q2', label: 'Q2 2027', short: "Q2 '27", start: '2027-04-01', end: '2027-06-30', activateBy: '2027-06-14',
    cats: 'Gas, EV charging, public transit, rideshare, tolls, parking',
    grocery: false, dining: false, streaming: false, gas: true, transit: true }
];

const CATS = [
  { id: 'groceries', name: 'Groceries', ico: '🛒', keys: 'grocery groceries supermarket kroger safeway albertsons publix heb wegmans aldi lidl trader joe instacart online grocery' },
  { id: 'dining', name: 'Dining', ico: '🍽️', keys: 'dining restaurant restaurants takeout delivery doordash uber eats grubhub cafe coffee starbucks' },
  { id: 'gas', name: 'Gas & EV', ico: '⛽', keys: 'gas gasoline fuel ev charging chargepoint tesla supercharger shell chevron bp exxon mobil' },
  { id: 'amazon', name: 'Amazon / WF', ico: '📦', keys: 'amazon prime video whole foods wholefoods wf marketplace' },
  { id: 'streaming', name: 'Streaming', ico: '📺', keys: 'streaming netflix hulu disney max hbo peacock paramount spotify youtube tv apple tv prime video apple music' },
  { id: 'apple', name: 'Apple Pay', ico: '📱', keys: 'apple apple pay app store itunes icloud nike uber ace hardware hertz booking.com' },
  { id: 'travel', name: 'Travel', ico: '✈️', keys: 'travel flight flights hotel hotels airline chase travel united delta american southwest marriott hilton' },
  { id: 'airbnb', name: 'Airbnb / Vrbo', ico: '🏡', keys: 'airbnb vrbo vacation home vacation rental' },
  { id: 'lyft', name: 'Lyft / Transit', ico: '🚕', keys: 'lyft uber transit subway bus train taxi rideshare ferry toll parking metro commuting' },
  { id: 'drugstores', name: 'Drugstores', ico: '💊', keys: 'drugstore pharmacy cvs walgreens rite aid' },
  { id: 'rent', name: 'Rent', ico: '🏠', keys: 'rent housing landlord apartment bilt' },
  { id: 'other', name: 'Everything Else', ico: '💳', keys: 'other everything else walmart target costco warehouse club utilities insurance shopping' }
];

const CARDS = [
  {
    id: 'csp', name: 'Chase Sapphire Preferred', short: 'Sapphire', fee: 95, ftf: 'Yes · 3%', color: '#7eb6ff', mark: 'CSP',
    earn: [
      ['Chase Travel', '5X'], ['Lyft (through Sep 30, 2027)', '5X'], ['Dining worldwide, takeout & delivery', '3X'],
      ['Gas stations & EV charging', '3X'], ['Vacation homes (Airbnb, Vrbo)', '3X'], ['Top streaming', '3X'],
      ['Online grocery (excl. Walmart/Target/clubs)', '3X'], ['All other travel', '2X'], ['Everything else', '1X']
    ],
    perks: [
      '$100 Chase Travel hotel credit each anniversary year (raised from $50 in June 2026).',
      '$120 Global Entry / TSA PreCheck / NEXUS credit every 4 years.',
      'DoorDash DashPass + $10/mo non-restaurant DoorDash promo ($120/yr, through Dec 31, 2029).',
      'Complimentary 1-year Apple TV — activate by Dec 31, 2026 ($156–$180 value).',
      'Primary rental car CDW, trip cancellation/delay, baggage delay, emergency evacuation.',
      'Unlocks Ultimate Rewards transfers for Freedom Flex & Freedom Unlimited. Hyatt transfers at 4:3 for accounts opened before June 15, 2026.'
    ]
  },
  {
    id: 'flex', name: 'Chase Freedom Flex', short: 'Freedom Flex', fee: 0, ftf: 'None', color: '#64d2ff', mark: 'FF',
    earn: [
      ['Rotating 5X categories (up to $1,500/qtr, activation required)', '5X'],
      ['Chase Travel', '5X'], ['Dining', '3X'], ['Drugstores', '3X'], ['Everything else', '1X']
    ],
    perks: [
      'Cell phone protection up to $800/claim, $50 deductible, when you pay the cell bill on this card.',
      'Pools into Chase Ultimate Rewards with Sapphire Preferred.',
      'Q4 2026 dining stacks: 3X dining + 5X rotating = 7X.'
    ]
  },
  {
    id: 'cfu', name: 'Chase Freedom Unlimited', short: 'Freedom Unl.', fee: 0, ftf: 'Yes · 3%', color: '#5e5ce6', mark: 'FU',
    earn: [
      ['Chase Travel', '5X'], ['Dining', '3X'], ['Drugstores', '3X'], ['Everything else', '1.5X']
    ],
    perks: ['Pools into Chase Ultimate Rewards with Sapphire Preferred.', 'Best no-fee Chase card for uncategorized spend when you are not chasing Bilt rent tiers.']
  },
  {
    id: 'prime', name: 'Prime Visa', short: 'Prime Visa', fee: 0, ftf: 'None', color: '#ff9f0a', mark: 'PV',
    earn: [
      ['Amazon.com, Prime Video, Whole Foods, Chase Travel', '5%'],
      ['Gas stations, restaurants, local transit/commuting', '2%'],
      ['Everything else', '1%']
    ],
    perks: ['No annual fee with Prime. 100 points = $1.', 'No foreign transaction fees.']
  },
  {
    id: 'bilt', name: 'Bilt Blue', short: 'Bilt Blue', fee: 0, ftf: 'None', color: '#30d158', mark: 'BB',
    earn: [
      ['Everyday spend', '1X'], ['Bilt Travel hotels', '3X'], ['Bilt Travel flights', '2X'],
      ['Lyft (linked)', '3X'], ['Bilt Partner restaurants', 'up to 4X'], ['Rent (housing-only tiers)', 'up to 1.25X']
    ],
    perks: [
      'Pay rent with no fee and earn Bilt points. Housing-only is the default calculator mode.',
      'Flexible Bilt Cash: 4% Bilt Cash on everyday spend; $3 Bilt Cash unlocks 100 rent points, up to 1X.',
      'Switches to Housing-only at the 2027 card anniversary unless you opt out in the Bilt app.'
    ]
  },
  {
    id: 'apple', name: 'Apple Card', short: 'Apple Card', fee: 0, ftf: 'None', color: '#d0d0d0', mark: 'AC',
    earn: [
      ['Apple (hardware, App Store, services) & select Apple Pay partners', '3%'],
      ['Apple Pay everywhere else', '2%'],
      ['Physical titanium card', '1%']
    ],
    perks: [
      '0% APR Apple Card Monthly Installments on Apple gear.',
      'Daily Cash paid daily. Optional Apple Savings (~3.50% APY).',
      'Select 3% Apple Pay partners: Nike, Uber, ExxonMobil, Ace Hardware, ChargePoint, Hertz, Booking.com. Mastercard — Costco warehouses are Visa-only.'
    ]
  }
];

const blank = () => ({
  v: 1,
  chaseBilt: true,
  quarter: null,
  cat: 'dining',
  q: '',
  cardFilter: 'all',
  openCard: 'csp',
  rent: 3110,
  biltSpend: 0,
  flexSpend: { '2026Q4': 0, '2027Q1': 0, '2027Q2': 0 },
  perks: {},
  dashMonths: {},
  biltMonths: {}
});

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && s.v) return Object.assign(blank(), s, {
      flexSpend: { ...blank().flexSpend, ...(s.flexSpend || {}) },
      perks: s.perks || {},
      dashMonths: s.dashMonths || {},
      biltMonths: s.biltMonths || {}
    });
  } catch (e) { console.warn('load failed', e); }
  return blank();
}
let S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

function detectedQuarter(d = today()) {
  const hit = QUARTERS.find(q => d >= q.start && d <= q.end);
  if (hit) return hit;
  if (d < QUARTERS[0].start) return QUARTERS[0];
  return QUARTERS[QUARTERS.length - 1];
}
function activeQuarter() {
  return QUARTERS.find(q => q.id === S.quarter) || detectedQuarter();
}
function daysUntil(iso) {
  const a = new Date(today() + 'T00:00:00');
  const b = new Date(iso + 'T00:00:00');
  return Math.round((b - a) / 86400000);
}
function perkOn(id) { return !!S.perks[id]; }
function setPerk(id, on) { S.perks[id] = !!on; save(); }

function housingRentPts(spend, rent) {
  if (rent <= 0) return 0;
  const pct = spend / rent;
  if (pct < 0.25) return 250;
  if (pct < 0.50) return Math.round(0.5 * rent);
  if (pct < 0.75) return Math.round(0.75 * rent);
  if (pct < 1.00) return Math.round(1.0 * rent);
  return Math.round(1.25 * rent);
}
function flexRentPts(spend, rent) {
  const cash = spend * 0.04;
  return Math.min(rent, cash / 3 * 100);
}
function biltThreshold(rent) { return Math.round(rent * 0.25); }

function rec(best, rate, runner, runnerRate, reason) {
  return { best, rate, runner, runnerRate, reason };
}

function recommend(catId, query) {
  const q = (query || '').toLowerCase().trim();
  const Q = activeQuarter();
  const rent = +S.rent || 3110;
  const thresh = biltThreshold(rent);
  const biltMo = +(S.biltMonths[monthKey()] ?? S.biltSpend) || 0;
  const chasing = !!S.chaseBilt && biltMo < thresh;

  if (q) {
    if (/whole\s*foods|\bwf\b/.test(q)) return rec('Prime Visa', '5%', 'Freedom Flex', Q.grocery ? '5X' : '1X', 'Whole Foods codes as 5% on Prime Visa. Flex 5X grocery excludes warehouse-style Whole Foods in some quarters — Prime is the sure 5%.');
    if (/prime video/.test(q)) return rec('Prime Visa', '5%', 'Sapphire Preferred', '3X', 'Prime Video is 5% on Prime Visa, better cash than Sapphire 3X streaming.');
    if (/apple tv|apple music|app store|icloud|apple\.com/.test(q)) return rec('Apple Card', '3%', 'Sapphire Preferred', '3X', 'Apple hardware, App Store, and Apple services pay 3% Daily Cash.');
    if (/walmart|target/.test(q)) return rec(S.chaseBilt && chasing ? 'Bilt Blue' : 'Apple Card', S.chaseBilt && chasing ? '1X + rent' : '2%', 'Freedom Unlimited', '1.5X', 'Walmart and Target do not count as grocery on Chase. Use Apple Pay 2%, or Bilt if you are still short of the rent tier.');
    if (/costco|sam'?s club|bj'?s/.test(q)) return rec('Freedom Unlimited', '1.5X', 'Freedom Flex', Q.grocery ? '1X' : '1X', 'Warehouse clubs are excluded from Chase grocery bonuses. Costco US warehouses take Visa, not Apple Card.');
    if (/\bcvs\b|walgreens|rite aid|pharmacy/.test(q)) return recommend('drugstores');
    if (/airbnb|vrbo/.test(q)) return recommend('airbnb');
    if (/\blyft\b/.test(q)) return rec('Sapphire Preferred', '5X', 'Bilt Blue', '3X', 'Sapphire Preferred earns 5X on Lyft through Sep 30, 2027. Link Lyft on Bilt for 3X if you are putting the ride there.');
    if (/\buber\b/.test(q) && !/eats/.test(q)) return rec(Q.transit ? 'Freedom Flex' : 'Apple Card', Q.transit ? '5X' : '3%', 'Prime Visa', '2%', Q.transit ? 'Q2 2027 Flex 5X includes rideshares. Activate the quarter first.' : 'Uber is a 3% Apple Pay partner. Prime Visa pays 2% on local transit/commuting.');
    if (/exxon|mobil/.test(q)) return rec(Q.gas ? 'Freedom Flex' : 'Sapphire Preferred', Q.gas ? '5X' : '3X', 'Apple Card', '3%', 'ExxonMobil is a 3% Apple Pay partner. Chase still wins on points: Flex 5X in Q2, otherwise Sapphire 3X gas.');
    if (/chargepoint/.test(q)) return rec(Q.gas ? 'Freedom Flex' : 'Sapphire Preferred', Q.gas ? '5X' : '3X', 'Apple Card', '3%', 'ChargePoint is 3% with Apple Card. Sapphire 3X EV (or Flex 5X in Q2) is the points play.');
    if (/netflix|hulu|disney|spotify|youtube|hbo|\bmax\b|peacock|paramount/.test(q)) return recommend('streaming');
    if (/doordash/.test(q)) return rec(Q.dining ? 'Freedom Flex' : 'Sapphire Preferred', Q.dining ? '7X' : '3X', 'Freedom Unlimited', '3X', 'DoorDash restaurant orders code as dining. Use the Sapphire $10/mo non-restaurant promo in Perks.');
    if (/chase travel/.test(q)) return rec('Sapphire Preferred', '5X', 'Prime Visa', '5%', 'Any Chase card earns 5X in the Chase Travel portal; Sapphire is the one that unlocks transfers. Prime Visa also pays 5% there.');
    if (/\brent\b/.test(q)) return recommend('rent');
  }

  switch (catId) {
    case 'groceries':
      if (Q.grocery) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '3X', Q.id === '2026Q4'
        ? 'Q4 2026 Flex 5X grocery (excl. Walmart/Target), up to $1,500. Sapphire 3X is the online-grocery backup.'
        : 'Q1 2027 Flex 5X grocery (excl. Walmart/Target/clubs). Activate by Mar 14, 2027.');
      return rec('Prime Visa', '5% WF', 'Sapphire Preferred', '3X', 'Q2 has no Flex grocery bonus. Whole Foods → Prime 5%. Online grocery → Sapphire 3X. Other stores → Apple Pay 2%.');
    case 'dining':
      if (Q.dining) return rec('Freedom Flex', '7X', 'Sapphire Preferred', '3X', 'Q4 2026 dining stacks: Flex 3X dining + 5X rotating = 7X, inside the $1,500 quarterly cap.');
      return rec('Sapphire Preferred', '3X', 'Bilt Blue', 'up to 4X', 'Sapphire, Flex, and Unlimited all earn 3X dining. Bilt Partner restaurants can hit 4X if you use Bilt Dining.');
    case 'gas':
      if (Q.gas) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '3X', 'Q2 2027 Flex 5X covers gas stations and EV charging, up to $1,500. Activate the quarter first.');
      return rec('Sapphire Preferred', '3X', 'Apple Card', '3%', 'Sapphire Preferred added 3X gas and EV charging in June 2026. Apple Card is 3% at ExxonMobil and ChargePoint.');
    case 'amazon':
      return rec('Prime Visa', '5%', 'Apple Card', '2%', 'Amazon.com, Prime Video, and Whole Foods are 5% on Prime Visa (100 pts = $1).');
    case 'streaming':
      if (Q.streaming) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '3X', 'Q1 2027 Flex 5X includes Netflix, Hulu, Disney+, Max, Spotify, YouTube Premium, and the rest of Chase’s streaming list.');
      return rec('Sapphire Preferred', '3X', 'Prime Visa', '5%', 'Sapphire 3X covers top streaming. Prime Video is 5% on Prime Visa; Apple TV/Music is 3% on Apple Card.');
    case 'apple':
      return rec('Apple Card', '3% / 2%', 'Freedom Unlimited', '1.5X', 'Apple Card pays 3% at Apple and select Apple Pay partners, 2% with Apple Pay everywhere else, 1% on the titanium card.');
    case 'travel':
      return rec('Sapphire Preferred', '5X', 'Bilt Blue', '3X / 2X', 'Book flights and hotels in Chase Travel for 5X. Direct Bilt Travel is 3X hotels and 2X flights. Other travel on Sapphire is 2X.');
    case 'airbnb':
      return rec('Sapphire Preferred', '3X', 'Apple Card', '2%', 'Sapphire Preferred added 3X vacation homes (Airbnb, Vrbo, and similar) in June 2026.');
    case 'lyft':
      if (Q.transit) return rec('Freedom Flex', '5X', 'Sapphire Preferred', '5X Lyft', 'Q2 2027 Flex 5X covers transit, taxis, rideshares, tolls, and parking. Sapphire still pays 5X on Lyft through Sep 30, 2027.');
      return rec('Sapphire Preferred', '5X Lyft', 'Prime Visa', '2%', 'Sapphire 5X Lyft through Sep 30, 2027. For trains, buses, and commuting, Prime Visa pays 2%. Bilt pays 3X on linked Lyft.');
    case 'drugstores':
      return rec('Freedom Flex', '3X', 'Freedom Unlimited', '3X', 'Flex and Unlimited both earn 3X at drugstores. Sapphire Preferred is only 1X here — leave it in the drawer.');
    case 'rent':
      return rec('Bilt Blue', 'rent pts', '—', '—', 'Bilt Blue is the rent card. Housing-only tiers depend on everyday Bilt spend vs rent. Open Bilt Math to compare.');
    case 'other':
    default:
      if (S.chaseBilt && chasing) {
        const left = Math.max(0, thresh - biltMo);
        return rec('Bilt Blue', '~3X eff.', 'Apple Card', '2%', `Chasing Bilt: put everyday spend on Bilt Blue until ${money(thresh)} this month (${money(left)} to go). Then Apple Pay 2% or Freedom Unlimited 1.5X.`);
      }
      if (S.chaseBilt && !chasing) {
        return rec('Apple Card', '2%', 'Freedom Unlimited', '1.5X', `Bilt ${money(thresh)} tier is already covered this month. Use Apple Pay 2%, or Freedom Unlimited 1.5X when you want Chase points.`);
      }
      return rec('Apple Card', '2%', 'Freedom Unlimited', '1.5X', 'Not chasing Bilt rent tiers. Apple Pay 2% Daily Cash, or Freedom Unlimited 1.5X if you want Ultimate Rewards.');
  }
}

function searchHits(q) {
  q = q.toLowerCase().trim();
  if (!q) return [];
  const hits = [];
  for (const c of CATS) {
    if (c.name.toLowerCase().includes(q) || c.keys.includes(q) || c.id.includes(q)) hits.push({ type: 'cat', id: c.id, title: c.name, sub: 'Category' });
  }
  for (const card of CARDS) {
    if (card.name.toLowerCase().includes(q) || card.short.toLowerCase().includes(q)) hits.push({ type: 'card', id: card.id, title: card.name, sub: 'Card' });
    for (const [label, rate] of card.earn) {
      if (label.toLowerCase().includes(q)) hits.push({ type: 'earn', id: card.id, title: card.short + ' · ' + rate, sub: label });
    }
  }
  return hits.slice(0, 8);
}

function annualCaptured() {
  let got = 0, max = 0;
  const add = (id, val) => { max += val; if (perkOn(id)) got += val; };
  add('hotel', 100);
  add('dashpass', 120);
  add('global', 120);
  add('appletv', 156);
  const months = Object.values(S.dashMonths).filter(Boolean).length;
  got += Math.min(12, months) * 10;
  max += 120;
  return { got, max, left: Math.max(0, max - got) };
}

function renderSwipe() {
  const Q = activeQuarter();
  const detected = detectedQuarter();
  const cat = CATS.find(c => c.id === S.cat) || CATS[0];
  const r = recommend(S.cat, S.q);
  const hits = searchHits(S.q);
  const thresh = biltThreshold(+S.rent || 3110);
  const biltMo = +(S.biltMonths[monthKey()] ?? S.biltSpend) || 0;
  $('#v-swipe').innerHTML = `
    <div class="search"><input id="q" type="search" placeholder="Search a store, category, or card" value="${esc(S.q)}" autocomplete="off"></div>
    ${hits.length ? `<div class="card">${hits.map(h => `<div class="hit" data-hit="${esc(h.type)}" data-id="${esc(h.id)}"><div><b>${esc(h.title)}</b><div class="tiny">${esc(h.sub)}</div></div><span class="chev">›</span></div>`).join('')}</div>` : ''}
    <div class="seg" id="qseg">${QUARTERS.map(q => `<button data-q="${q.id}" class="${q.id === Q.id ? 'on' : ''}">${q.short}</button>`).join('')}</div>
    <div class="sub" style="margin:-4px 4px 12px">${Q.id === detected.id ? 'Current quarter · ' : 'Previewing · '}${esc(Q.cats)}</div>
    <button class="tog ${S.chaseBilt ? 'on' : ''}" id="biltog"><span>Chasing Bilt ${money(thresh)}/mo?</span><span class="sw"><i></i></span></button>
    <h2>Where are you paying?</h2>
    <div class="cgrid">${CATS.map(c => `<button class="cbtn ${c.id === S.cat ? 'on' : ''}" data-cat="${c.id}"><span class="ico">${c.ico}</span>${esc(c.name)}</button>`).join('')}</div>
    <h2>Best card</h2>
    <div class="card pick hero">
      <div class="eyebrow">${esc(S.q.trim() ? 'Search · ' + S.q.trim() : cat.name)}</div>
      <div class="xl">${esc(r.best)}</div>
      <div class="rate">${esc(r.rate)}</div>
      <div class="sub" style="margin-top:8px">${esc(r.reason)}</div>
      <div class="runner">
        <div class="who">Runner-up · ${esc(r.runner)} · ${esc(r.runnerRate)}</div>
      </div>
    </div>
    <div class="card">
      <div class="kv"><span>Freedom Flex cap</span><b>${money(S.flexSpend[Q.id] || 0)} / $1,500</b></div>
      <div class="bar"><i style="width:${clamp((S.flexSpend[Q.id] || 0) / 1500 * 100, 0, 100)}%"></i></div>
      <div class="kv" style="margin-top:8px"><span>Bilt spend this month</span><b>${money(biltMo)} / ${money(thresh)}</b></div>
      <div class="bar"><i class="${biltMo >= thresh ? 'grn' : ''}" style="width:${clamp(biltMo / thresh * 100, 0, 100)}%"></i></div>
    </div>
    <div class="tiny foot">Swiped · a sibling of Clocked &amp; Stacked · rules verified Dec 2026</div>`;
  $('#q').oninput = e => { S.q = e.target.value; save(); renderSwipe(); const el = $('#q'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } };
  $$('#qseg button').forEach(b => b.onclick = () => { S.quarter = b.dataset.q; save(); render(); });
  $('#biltog').onclick = () => { S.chaseBilt = !S.chaseBilt; save(); renderSwipe(); };
  $$('#v-swipe .cbtn').forEach(b => b.onclick = () => { S.cat = b.dataset.cat; S.q = ''; save(); renderSwipe(); });
  $$('#v-swipe .hit').forEach(h => h.onclick = () => {
    if (h.dataset.hit === 'cat') { S.cat = h.dataset.id; S.q = ''; }
    else { S.openCard = h.dataset.id; S.q = ''; save(); show('cards'); return; }
    save(); renderSwipe();
  });
}

function renderCards() {
  const f = S.cardFilter;
  const list = CARDS.filter(c => f === 'all' || (f === 'chase' && ['csp', 'flex', 'cfu'].includes(c.id)) || (f === 'nofee' && c.fee === 0) || (f === 'noftf' && c.ftf === 'None'));
  $('#v-cards').innerHTML = `
    <div class="chips">${[['all', 'All'], ['chase', 'Chase'], ['nofee', 'No annual fee'], ['noftf', 'No FTF']].map(([id, l]) => `<button class="chip ${f === id ? 'on' : ''}" data-f="${id}">${l}</button>`).join('')}</div>
    <div class="lineup">${list.map(c => `
      <div class="pcard ${S.openCard === c.id ? 'open' : ''}" data-card="${c.id}">
        <div class="phead">
          <div class="badge" style="background:${c.color}">${c.mark}</div>
          <div class="mid"><b>${esc(c.name)}</b><small>${c.fee ? money(c.fee) + '/yr' : '$0/yr'} · FTF ${esc(c.ftf)}</small></div>
          <span class="chev">›</span>
        </div>
        ${S.openCard === c.id ? `<div class="pbody">
          <h2>Earn</h2>
          ${c.earn.map(([k, v]) => `<div class="earn"><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join('')}
          <h2>Worth using</h2>
          ${c.perks.map(p => `<div class="perk">${esc(p)}</div>`).join('')}
        </div>` : ''}
      </div>`).join('')}</div>
    <div class="tiny foot">Annual fees: Sapphire Preferred $95. The other five are $0.</div>`;
  $$('#v-cards .chip').forEach(b => b.onclick = () => { S.cardFilter = b.dataset.f; save(); renderCards(); });
  $$('#v-cards .phead').forEach(h => h.onclick = () => {
    const id = h.parentElement.dataset.card;
    S.openCard = S.openCard === id ? '' : id; save(); renderCards();
  });
}

function perkRow(id, title, sub, amt) {
  const on = perkOn(id);
  return `<div class="chk ${on ? 'in' : ''}" data-perk="${id}"><div class="mark">${on ? '✓' : ''}</div><div class="mid"><b>${esc(title)}</b><div class="tiny">${esc(sub)}</div></div><div class="amt">${amt}</div></div>`;
}

function renderPerks() {
  const Q = activeQuarter();
  const cap = annualCaptured();
  const appleDays = daysUntil('2026-12-31');
  const q1Days = daysUntil('2027-03-14');
  const mk = monthKey();
  const dashOn = !!S.dashMonths[mk];
  const biltMo = +(S.biltMonths[mk] ?? S.biltSpend) || 0;
  const thresh = biltThreshold(+S.rent || 3110);
  const flex = +(S.flexSpend[Q.id] || 0);
  const appleUrgent = appleDays >= 0 && !perkOn('appletv');
  $('#v-perks').innerHTML = `
    ${appleUrgent ? `<div class="banner"><div><b>Apple TV deadline.</b> Activate the complimentary Sapphire year by Dec 31, 2026. ${appleDays === 0 ? 'Today is the last day.' : appleDays + ' day' + (appleDays === 1 ? '' : 's') + ' left.'}</div></div>` : ''}
    ${Q.id === '2027Q1' && q1Days >= 0 && !perkOn('flexq1') ? `<div class="banner warn"><div><b>Activate Freedom Flex Q1.</b> Grocery + streaming 5X needs activation by Mar 14, 2027.</div></div>` : ''}
    <div class="card hero ${cap.left === 0 ? 'ok' : appleUrgent ? 'urgent' : ''}">
      <div class="eyebrow">Annual value</div>
      <div class="xl">${money(cap.got)}</div>
      <div class="sub">captured · ${money(cap.left)} still on the table · ${money(cap.max)} tracked</div>
      <div class="bar"><i class="grn" style="width:${clamp(cap.got / cap.max * 100, 0, 100)}%"></i></div>
      <div class="stats">
        <div class="stat"><span>Hotel</span><b>${perkOn('hotel') ? '$100' : '$0'}</b></div>
        <div class="stat"><span>DoorDash</span><b>${money(Object.values(S.dashMonths).filter(Boolean).length * 10)}</b></div>
        <div class="stat"><span>Apple TV</span><b>${perkOn('appletv') ? '$156' : '$0'}</b></div>
      </div>
    </div>
    <h2>Sapphire Preferred</h2>
    <div class="card">
      ${perkRow('hotel', '$100 Chase Travel hotel credit', 'Once per anniversary year. Book in Chase Travel.', '$100')}
      ${perkRow('dashpass', 'DoorDash DashPass', 'Complimentary DashPass while the promo is active.', '$120')}
      <div class="chk ${dashOn ? 'in' : ''}" id="dashmo"><div class="mark">${dashOn ? '✓' : ''}</div><div class="mid"><b>$10 DoorDash promo · ${esc(mk)}</b><div class="tiny">Non-restaurant order. $120/yr through Dec 31, 2029.</div></div><div class="amt">$10</div></div>
      ${perkRow('global', '$120 Global Entry / PreCheck / NEXUS', 'Every 4 years. Pay the application on Sapphire.', '$120')}
      ${perkRow('appletv', 'Free 1-year Apple TV', 'Activate by Dec 31, 2026. $156–$180 value.', '$156')}
    </div>
    <h2>Freedom Flex · ${esc(Q.label)}</h2>
    <div class="card">
      ${perkRow(Q.id === '2027Q1' ? 'flexq1' : Q.id === '2027Q2' ? 'flexq2' : 'flexq4', 'Activate 5X · ' + Q.label, Q.cats + (Q.id === '2027Q1' ? ' · activate by Mar 14, 2027' : ''), '5X')}
      <label>Quarterly 5X spend (cap $1,500)</label>
      <input id="flexsp" inputmode="decimal" value="${flex || ''}" placeholder="0">
      <div class="bar"><i class="${flex >= 1500 ? 'amb' : ''}" style="width:${clamp(flex / 1500 * 100, 0, 100)}%"></i></div>
      <div class="tiny" style="margin-top:6px">${money(Math.max(0, 1500 - flex))} left in the ${esc(Q.label)} 5X cap. After the cap, Flex drops to the everyday rate.</div>
    </div>
    <h2>Bilt Blue · ${esc(mk)}</h2>
    <div class="card">
      <div class="kv"><span>Everyday spend toward ${money(thresh)}</span><b>${money(biltMo)}</b></div>
      <input id="biltsp" inputmode="decimal" value="${biltMo || ''}" placeholder="0">
      <div class="bar"><i class="${biltMo >= thresh ? 'grn' : ''}" style="width:${clamp(biltMo / thresh * 100, 0, 100)}%"></i></div>
      <div class="tiny" style="margin-top:6px">${biltMo >= thresh ? '25% rent tier unlocked for this month.' : money(thresh - biltMo) + ' more on Bilt Blue unlocks 0.5X rent points.'}</div>
    </div>
    <div class="tiny foot">Checks stay on this phone. Sapphire $95 fee is worth keeping if you use the hotel credit, DashPass, and transfers.</div>`;
  $$('#v-perks .chk[data-perk]').forEach(el => el.onclick = () => { setPerk(el.dataset.perk, !perkOn(el.dataset.perk)); renderPerks(); });
  $('#dashmo').onclick = () => { S.dashMonths[mk] = !S.dashMonths[mk]; save(); renderPerks(); };
  $('#flexsp').onchange = e => { S.flexSpend[Q.id] = Math.max(0, +e.target.value || 0); save(); renderPerks(); };
  $('#biltsp').onchange = e => { const n = Math.max(0, +e.target.value || 0); S.biltMonths[mk] = n; S.biltSpend = n; save(); renderPerks(); };
}

function biltCompare(spend, rent) {
  const hoRent = housingRentPts(spend, rent);
  const fxRent = flexRentPts(spend, rent);
  const ho = { id: 'ho', name: 'Housing-only', total: spend * 1 + hoRent, everyday: spend, rentPts: hoRent, note: hoRent === 250 && spend < rent * 0.25 ? 'Below 25% of rent → 250 rent pts flat, plus 1X everyday.' : 'Rent multiplier steps at 25 / 50 / 75 / 100% of rent, plus 1X everyday.' };
  const fx = { id: 'fx', name: 'Flexible Bilt Cash', total: spend * 1 + fxRent, everyday: spend, rentPts: fxRent, note: '4% Bilt Cash, $3 unlocks 100 rent pts (~1.33 pts per $1), capped at 1X rent, plus 1X everyday.' };
  const cfu = { id: 'cfu', name: 'Freedom Unlimited + 250', total: spend * 1.5 + 250, everyday: spend * 1.5, rentPts: 250, note: 'Put the everyday spend on Freedom Unlimited at 1.5X and keep Bilt at the 250-pt floor.' };
  const win = [ho, fx, cfu].slice().sort((a, b) => b.total - a.total)[0];
  return { ho, fx, cfu, win };
}

function renderBilt() {
  const rent = Math.max(0, +S.rent || 0);
  const spend = Math.max(0, +S.biltSpend || 0);
  const C = biltCompare(spend, rent || 3110);
  const thresh = biltThreshold(rent || 3110);
  const maxSpend = Math.max(4000, Math.ceil((rent || 3110) * 1.2));
  $('#v-bilt').innerHTML = `
    <div class="card hero">
      <div class="eyebrow">Winner at this spend</div>
      <div class="xl">${esc(C.win.name)}</div>
      <div class="sub">${pts(C.win.total)} total points · rent ${money(rent || 3110)} · everyday ${money(spend)}</div>
    </div>
    <div class="g2">
      <div class="card">
        <label>Monthly rent</label>
        <input id="rent" inputmode="decimal" value="${rent || ''}">
        <input id="rentsl" type="range" min="500" max="8000" step="10" value="${clamp(rent || 3110, 500, 8000)}">
        <label>Everyday spend on Bilt Blue</label>
        <input id="spend" inputmode="decimal" value="${spend || ''}">
        <input id="spendsl" type="range" min="0" max="${maxSpend}" step="1" value="${clamp(spend, 0, maxSpend)}">
        <div class="tiny" style="margin-top:8px">25% tier starts at ${money(thresh)} · 50% ${money((rent || 3110) * 0.5)} · 75% ${money((rent || 3110) * 0.75)} · 100% ${money(rent || 3110)}.</div>
      </div>
      <div>
        <div class="cmp">
          ${[C.ho, C.fx, C.cfu].map(o => `<div class="opt ${C.win.id === o.id ? 'win' : ''}"><div class="k">${esc(o.name)}${C.win.id === o.id ? ' · wins' : ''}</div><div class="n">${pts(o.total)}</div><div class="d">${pts(o.everyday)} everyday + ${pts(o.rentPts)} rent<br>${esc(o.note)}</div></div>`).join('')}
        </div>
      </div>
    </div>
    <h2>Housing-only tiers</h2>
    <div class="card">
      ${[['Under 25%', '< ' + money(thresh), '250 pts flat'], ['25%+', money(thresh), '0.5X rent'], ['50%+', money((rent || 3110) * 0.5), '0.75X rent'], ['75%+', money((rent || 3110) * 0.75), '1X rent'], ['100%+', money(rent || 3110), '1.25X rent']].map(([a, b, c]) => `<div class="kv"><span>${a} · ${b}</span><b>${c}</b></div>`).join('')}
    </div>
    <div class="banner warn"><div>Flexible Bilt Cash switches to Housing-only at the 2027 card anniversary unless you opt out in the Bilt app. Totals mix Bilt points and Chase UR — treat the winner as a points race, then pick the currency you actually redeem.</div></div>
    <div class="tiny foot">Default rent is $3,110. Change it here and the Swipe / Perks Bilt target updates too.</div>`;
  const sync = () => {
    S.rent = Math.max(0, +$('#rent').value || 0);
    S.biltSpend = Math.max(0, +$('#spend').value || 0);
    S.biltMonths[monthKey()] = S.biltSpend;
    save(); renderBilt();
  };
  $('#rent').onchange = sync;
  $('#spend').onchange = sync;
  $('#rentsl').oninput = e => { $('#rent').value = e.target.value; };
  $('#rentsl').onchange = e => { $('#rent').value = e.target.value; sync(); };
  $('#spendsl').oninput = e => { $('#spend').value = e.target.value; };
  $('#spendsl').onchange = e => { $('#spend').value = e.target.value; sync(); };
}

const TITLES = { swipe: 'Swipe', cards: 'Cards', perks: 'Perks', bilt: 'Bilt Math' };
let view = 'swipe';
function show(v) {
  view = v;
  $$('nav button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  $$('.view').forEach(el => el.classList.toggle('hide', el.id !== 'v-' + v));
  $('#ttl').textContent = TITLES[v];
  render();
}
function render() {
  const Q = activeQuarter();
  $('#qlab').textContent = Q.label;
  if (view === 'swipe') renderSwipe();
  else if (view === 'cards') renderCards();
  else if (view === 'perks') renderPerks();
  else renderBilt();
}

$$('nav button').forEach(b => b.onclick = () => show(b.dataset.v));
if (!S.quarter) S.quarter = detectedQuarter().id;
render();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  const had = !!navigator.serviceWorker.controller;
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!had || reloading) return;
    reloading = true;
    location.reload();
  });
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
