/* Shared Playwright helpers for the GitHub Pages apps. */
'use strict';

const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const { extname, join, normalize } = require('node:path');
const { chromium } = require('playwright');

const ROOT = join(__dirname, '..');
const VIEWPORT = { width: 390, height: 844 };

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

const APPS = [
  {
    id: 'gigs',
    name: 'Clocked',
    path: '/gigs/',
    screens: [
      { id: 'home', title: 'Home' },
      { id: 'shifts', title: 'Shifts', click: 'nav button[data-v="shifts"]' },
      { id: 'form', title: 'Shift', click: 'nav button[data-v="form"]' },
      { id: 'cal', title: 'Calendar', click: 'nav button[data-v="cal"]' },
      { id: 'pay', title: 'Pay', click: 'nav button[data-v="pay"]' },
      { id: 'audit', title: 'Overnight', click: 'nav button[data-v="audit"]' },
      { id: 'audit-game', title: 'Overnight Game', click: 'nav button[data-v="audit"]', then: '#v-audit [data-audit], #v-audit .aday.open .abody [data-audit], #v-audit .audit-card' },
      { id: 'set', title: 'Settings', click: '#gear' },
    ],
  },
  {
    id: 'budget',
    name: 'Stacked',
    path: '/budget/',
    screens: [
      { id: 'welcome', title: 'Welcome' },
      { id: 'home', title: 'Home', prepare: 'budget-ready', click: 'nav button[data-v="home"]' },
      { id: 'tx', title: 'Activity', prepare: 'budget-ready', click: 'nav button[data-v="tx"]' },
      { id: 'add', title: 'Add Transaction', prepare: 'budget-ready', click: 'nav button[data-v="add"]' },
      { id: 'plan', title: 'Plan', prepare: 'budget-ready', click: 'nav button[data-v="plan"]' },
      { id: 'year', title: 'Year', prepare: 'budget-ready', click: 'nav button[data-v="year"]' },
      { id: 'set', title: 'Settings', prepare: 'budget-ready', click: '#gear' },
    ],
  },
  {
    id: 'cards',
    name: 'Swiped',
    path: '/cards/',
    screens: [
      { id: 'swipe', title: 'Swipe' },
      { id: 'score', title: 'Score', click: 'nav button[data-v="score"]' },
      { id: 'score-preview', title: 'Score Preview', click: 'nav button[data-v="score"]', then: '#prev' },
      { id: 'cards', title: 'Cards', click: 'nav button[data-v="cards"]' },
      { id: 'perks', title: 'Perks', click: 'nav button[data-v="perks"]' },
      { id: 'bilt', title: 'Bilt Rent Math', click: 'nav button[data-v="perks"]', then: '#ptab button[data-t="bilt"]' },
    ],
  },
  {
    id: 'fit',
    name: 'Repped',
    path: '/fit/',
    screens: [
      { id: 'today', title: 'Today' },
      { id: 'plan', title: 'Plan', click: 'nav button[data-v="plan"]' },
      { id: 'ideas', title: 'Ideas', click: 'nav button[data-v="plan"]', then: '#v-plan .seg button[data-t="ideas"]' },
      { id: 'build', title: 'Build', click: 'nav button[data-v="plan"]', then: '#v-plan .seg button[data-t="build"]' },
      { id: 'food', title: 'Food', click: 'nav button[data-v="food"]' },
      { id: 'meals', title: 'Meals', click: 'nav button[data-v="food"]', then: '#v-food .seg button[data-t="meals"]' },
      { id: 'food-week', title: 'Food Week', click: 'nav button[data-v="food"]', then: '#v-food .seg button[data-t="week"]' },
      { id: 'log', title: 'Log', click: 'nav button[data-v="log"]' },
      { id: 'progress', title: 'Progress', click: 'nav button[data-v="log"]', then: '#v-log .seg button[data-t="progress"]' },
      { id: 'prs', title: 'PRs', click: 'nav button[data-v="log"]', then: '#v-log .seg button[data-t="prs"]' },
      { id: 'set', title: 'Settings', click: '#gear' },
    ],
  },
];

function startServer() {
  return new Promise((resolve, reject) => {
    const server = createServer(async (req, res) => {
      try {
        let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
        if (urlPath.endsWith('/')) urlPath += 'index.html';
        const file = normalize(join(ROOT, urlPath));
        if (!file.startsWith(ROOT)) {
          res.writeHead(403);
          res.end('forbidden');
          return;
        }
        const data = await readFile(file);
        res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end('not found');
      }
    });
    server.listen(0, '127.0.0.1', () => resolve(server));
    server.on('error', reject);
  });
}

async function launchBrowser() {
  return chromium.launch({
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
}

async function newAppPage(browser, origin, app) {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    if (isBenignConsole(text)) return;
    errors.push(`console: ${text}`);
  });
  page.on('response', (res) => {
    const url = res.url();
    if (!url.startsWith(origin)) return;
    if (res.status() >= 400) errors.push(`http ${res.status()}: ${url}`);
  });
  await page.addInitScript(() => {
    try {
      if (navigator.serviceWorker) {
        navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
      }
    } catch (e) {}
  });
  await page.goto(origin + app.path, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await page.waitForTimeout(700);
  return { context, page, errors };
}

function isBenignConsole(text) {
  const t = String(text || '');
  if (/Failed to load resource/i.test(t) && /assets\.nhle\.com|accounts\.google\.com|googleapis\.com|gstatic\.com|openfoodfacts\.org/i.test(t)) return true;
  if (/net::ERR_/i.test(t) && /assets\.nhle\.com|accounts\.google\.com|googleapis\.com/i.test(t)) return true;
  if (/Download the React DevTools/i.test(t)) return true;
  return false;
}

async function closeSheets(page) {
  await page.keyboard.press('Escape').catch(() => {});
  const scrim = page.locator('#scrim');
  if (await scrim.count()) {
    const hidden = await scrim.evaluate((el) => el.classList.contains('hide') || getComputedStyle(el).display === 'none').catch(() => true);
    if (!hidden) await scrim.click({ force: true }).catch(() => {});
  }
  await page.waitForTimeout(150);
}

async function prepareBudget(page) {
  await closeSheets(page);
  const ready = await page.evaluate(() => {
    try {
      const s = JSON.parse(localStorage.getItem('stacked_v1') || 'null');
      if (!s) return false;
      if (Array.isArray(s.txns) && s.txns.length) return true;
      return Object.values(s.months || {}).some((m) => Object.values((m && m.budgets) || {}).some((n) => Number(n) > 0));
    } catch (e) {
      return false;
    }
  });
  if (!ready) {
    const planBtn = page.locator('#e-plan');
    if (await planBtn.isVisible().catch(() => false)) {
      await planBtn.click();
      await page.waitForTimeout(250);
    } else {
      await page.click('nav button[data-v="plan"]');
      await page.waitForTimeout(250);
    }
    const rent = page.locator('#v-plan input[data-b="rent"]');
    if (await rent.count()) {
      await rent.fill('1');
      await rent.dispatchEvent('change');
      await page.waitForTimeout(200);
    }
  }
  await closeSheets(page);
}

async function openScreen(page, app, screen) {
  await closeSheets(page);
  if (screen.prepare === 'budget-ready') await prepareBudget(page);
  if (screen.click) {
    await page.click(screen.click, { timeout: 8000 });
    await page.waitForTimeout(250);
  }
  if (screen.then) {
    const extra = page.locator(screen.then);
    if (await extra.count()) {
      await extra.first().click({ timeout: 8000 });
      await page.waitForTimeout(250);
    }
  }
}

async function collectLabels(page) {
  return page.evaluate(() => {
    const visible = (el) => {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) === 0) return false;
      if (el.closest('.hide')) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };
    const ownText = (el) => {
      const clone = el.cloneNode(true);
      clone.querySelectorAll('svg, script, style, input, select, textarea, button').forEach((n) => n.remove());
      return (clone.textContent || '').replace(/\s+/g, ' ').trim();
    };
    const buttonText = (el) => {
      const clone = el.cloneNode(true);
      clone.querySelectorAll('svg, script, style').forEach((n) => n.remove());
      const parts = [];
      const walk = (node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const t = node.textContent.replace(/\s+/g, ' ').trim();
          if (t) parts.push(t);
          return;
        }
        if (node.nodeType === Node.ELEMENT_NODE) [...node.childNodes].forEach(walk);
      };
      walk(clone);
      return parts.join(' ').replace(/\s+/g, ' ').trim();
    };
    const skipButton = (el, text) => {
      if (!text) return true;
      if (el.closest('.cal') && el.classList.contains('d')) return true;
      if (el.closest('.kp, .pad')) return true;
      if (/^[0-9$+\-−–—.⌫C‹›★☆✕×÷…·]+$/.test(text)) return true;
      if (el.classList.contains('num') || el.classList.contains('check') || el.classList.contains('iconbtn') || el.classList.contains('more')) return true;
      if (el.dataset.day) return true;
      if (/hidden ·|· hidden|still coming/i.test(text)) return true;
      return false;
    };
    const skipRole = (el, text) => {
      if (el.matches('button, a, h1, h2, h3')) return true;
      if (el.classList.contains('swf') || el.closest('.swr')) return true;
      if (el.classList.contains('ah') || el.closest('.aday')) return true;
      if (el.hasAttribute('data-audit') || el.hasAttribute('data-ng') || el.hasAttribute('data-t')) return true;
      if (text.length > 42) return true;
      if (/\$\d/.test(text) || /@/.test(text)) return true;
      if (el.classList.contains('chk') || el.classList.contains('crow') || el.classList.contains('stt')) return true;
      if (/still coming|hidden ·/i.test(text)) return true;
      return false;
    };
    const items = [];
    const seen = new Set();
    const add = (kind, el, text) => {
      if (!visible(el) || !text) return;
      const key = kind + '|' + text + '|' + (el.id || '') + '|' + (el.className || '');
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ kind, text });
    };

    document.querySelectorAll('h1, h2, h3, .callsec-h').forEach((el) => add('heading', el, ownText(el)));
    document.querySelectorAll('button, .cbtn, .chip, .tog, .autotog, .syncpill, .micbtn').forEach((el) => {
      const text = buttonText(el);
      if (skipButton(el, text)) return;
      add(el.closest('nav') ? 'nav' : 'button', el, text);
    });
    document.querySelectorAll('[role="button"]').forEach((el) => {
      const text = buttonText(el);
      if (skipRole(el, text) || skipButton(el, text)) return;
      add('toggle', el, text);
    });
    document.querySelectorAll('.seg button, nav button').forEach((el) => {
      const text = buttonText(el);
      if (skipButton(el, text)) return;
      add('tab', el, text);
    });
    document.querySelectorAll('label').forEach((el) => {
      const text = ownText(el);
      if (!text) return;
      const words = text.split(/\s+/);
      if (words.length > 6) return;
      if (/[:;]/.test(text) && words.length > 4) return;
      add('label', el, text);
    });
    return items;
  });
}

async function layoutIssues(page) {
  return page.evaluate(() => {
    const issues = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scrollW = Math.max(document.documentElement.scrollWidth, document.body.scrollWidth);
    if (scrollW > vw + 1) issues.push(`horizontal overflow: scrollWidth ${scrollW} > viewport ${vw}`);

    const bars = [...document.querySelectorAll('nav, .restbar, .finishdock, .toast')].filter((el) => {
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || el.classList.contains('hide')) return false;
      if (s.position !== 'fixed' && s.position !== 'sticky') return false;
      const r = el.getBoundingClientRect();
      return r.height > 8 && r.bottom > vh - 4 && r.top < vh;
    });

    if (!bars.length) return issues;
    const barTop = Math.min(...bars.map((bar) => bar.getBoundingClientRect().top));
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - vh);
    window.scrollTo(0, maxScroll);

    let lastBottom = 0;
    let lastText = '';
    const nodes = [...document.querySelectorAll('button, a, h1, h2, h3, input, label, .card, p, .sub')];
    for (const el of nodes) {
      if (el.closest('nav, .restbar, .finishdock, .toast, .sheet, .scrim')) continue;
      const s = getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden' || s.position === 'fixed') continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      if (r.bottom > lastBottom) {
        lastBottom = r.bottom;
        lastText = (el.innerText || el.getAttribute('aria-label') || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 60);
      }
    }
    if (lastBottom > barTop + 8) {
      issues.push(`content hidden under fixed bar after scrolling to the end: "${lastText}"`);
    }
    window.scrollTo(0, 0);
    return issues;
  });
}

module.exports = {
  ROOT,
  VIEWPORT,
  APPS,
  startServer,
  launchBrowser,
  newAppPage,
  openScreen,
  collectLabels,
  layoutIssues,
  closeSheets,
};
