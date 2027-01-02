#!/usr/bin/env node
/* Fail CI when a user-facing UI label is lowercase or not Title Case.
   Labels are collected from the rendered apps because most chrome is JS-built. */
'use strict';

const {
  APPS,
  startServer,
  launchBrowser,
  newAppPage,
  openScreen,
  collectLabels,
} = require('./ui-browser');

const UNITS = new Set(['g', 'lb', 'kg', 'kcal', 'min', 'sec', 'ml', 'oz', 'cal', 'h', 'tsp', 'tbsp', 'mg', 'hr', 'hrs', 'mo']);
const MINOR = new Set(['a', 'an', 'the', 'and', 'but', 'or', 'nor', 'for', 'at', 'by', 'in', 'of', 'on', 'to', 'vs', 'via', 'per', 'from', 'with', 'into', 'my', 'it', 'this', 'as']);
const ALLOWLIST = new Set([
  'iOS',
  'e.g.',
  'Q4 \'26',
  'Q1 \'27',
  'Q2 \'27',
  'W-2',
  '1099',
  'PRs',
  'PR',
  'CSV',
  'JSON',
  'NHL',
  'AM',
  'PM',
  'ET',
  'FTF',
  'IRA',
  'OSRS',
  'TV',
  'EV',
  'ID',
  'OK',
  'vs',
]);

function stripDecorations(text) {
  return String(text || '')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[‹›★☆✕×÷]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isDateLike(text) {
  return /^(Sun|Mon|Tue|Wed|Thu|Fri|Sat),?\s/i.test(text) ||
    /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}$/.test(text) ||
    /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{4}$/.test(text);
}

function wordCore(word) {
  return word.replace(/^[^A-Za-z0-9$]+|[^A-Za-z0-9%]+$/g, '');
}

function isAcronym(word) {
  return /^[A-Z0-9][A-Z0-9+./-]*$/.test(word) && /[A-Z]/.test(word) && word.length >= 2;
}

function isNumeric(word) {
  return /^[$]?\d[\d,./:%xX+-]*$/.test(word) || /^\d+[xX%]$/.test(word);
}

function titleCaseProblem(raw) {
  const text = stripDecorations(raw);
  if (!text) return null;
  if (!/[A-Za-z]/.test(text)) return null;
  if (ALLOWLIST.has(text) || ALLOWLIST.has(raw.trim())) return null;
  if (isDateLike(text)) return null;

  const firstLetter = text.match(/[A-Za-z]/);
  if (firstLetter && firstLetter[0] === firstLetter[0].toLowerCase() && !UNITS.has(firstLetter[0].toLowerCase() + text.slice(firstLetter.index + 1).split(/[^A-Za-z]/)[0].slice(1).toLowerCase())) {
    if (/^[a-z]/.test(text)) return 'starts with a lowercase letter';
  }
  if (/^[a-z]/.test(text)) return 'starts with a lowercase letter';

  const words = text.split(/\s+/).filter(Boolean);
  const lastIndex = words.length - 1;
  for (let i = 0; i < words.length; i++) {
    const rawWord = words[i];
    const core = wordCore(rawWord);
    if (!core || isNumeric(core) || /^\$/.test(core)) continue;
    if (ALLOWLIST.has(core) || ALLOWLIST.has(rawWord)) continue;

    const parts = core.split('-');
    for (let p = 0; p < parts.length; p++) {
      const part = parts[p];
      if (!part || isNumeric(part) || ALLOWLIST.has(part)) continue;
      const lower = part.toLowerCase();
      if (UNITS.has(lower) && part === lower) continue;
      if (UNITS.has(lower) && part !== lower && /^(g|lb|kg|kcal|ml|oz|cal|tsp|tbsp|mg)$/i.test(part)) {
        return `unit "${part}" should stay lowercase`;
      }
      if (isAcronym(part) || /^[A-Z]\d/.test(part) || /^\d/.test(part)) continue;
      if (/^[A-Z][a-z]+[A-Z]/.test(part)) continue; // DoorDash, DashPass, HealthKit

      const isFirst = i === 0 && p === 0;
      if (!isFirst && MINOR.has(lower)) continue; // minor words may be lower or Title Case
      if (p > 0 && part === lower) continue; // In-person
      if (!/^[A-Z]/.test(part)) return `"${part}" is not Title Case`;
      if (part !== part[0].toUpperCase() + part.slice(1) && !isAcronym(part) && part !== 'iPhone' && part !== 'iOS') {
        // Allow mixed tokens like 50/50 already skipped; flag ALLCAPS words that are not acronyms of 2-4 letters? 
        // CSS uppercase is ignored because we read textContent. Source ALLCAPS labels still fail Title Case
        // unless they are short acronyms.
        if (part === part.toUpperCase() && part.length > 4) return `"${part}" should be Title Case, not all caps`;
      }
    }
  }
  return null;
}

async function main() {
  const server = await startServer();
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  const browser = await launchBrowser();
  const failures = [];
  let checked = 0;

  try {
    for (const app of APPS) {
      const { context, page } = await newAppPage(browser, origin, app);
      try {
        for (const screen of app.screens) {
          await openScreen(page, app, screen);
          const labels = await collectLabels(page);
          for (const label of labels) {
            checked += 1;
            const problem = titleCaseProblem(label.text);
            if (problem) {
              failures.push({
                app: app.name,
                screen: screen.title,
                kind: label.kind,
                text: label.text,
                problem,
              });
            }
          }
        }
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  const unique = [];
  const seen = new Set();
  for (const f of failures) {
    const key = `${f.app}|${f.kind}|${f.text}|${f.problem}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(f);
  }

  if (unique.length) {
    console.error(`Capitalization check failed: ${unique.length} label(s) across ${checked} scanned.`);
    for (const f of unique) {
      console.error(`- ${f.app} / ${f.screen} [${f.kind}] "${f.text}" — ${f.problem}`);
    }
    process.exit(1);
  }
  console.log(`Capitalization check passed: ${checked} labels across ${APPS.length} apps.`);
}

if (require.main === module) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = { titleCaseProblem };
