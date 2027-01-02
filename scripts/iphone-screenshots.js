#!/usr/bin/env node
/* Load each GitHub Pages app at iPhone size, save screenshots, and fail on
   console errors, horizontal overflow, or content hidden under fixed bars. */
'use strict';

const { mkdir } = require('node:fs/promises');
const { join } = require('node:path');
const {
  APPS,
  startServer,
  launchBrowser,
  newAppPage,
  openScreen,
  layoutIssues,
} = require('./ui-browser');

const OUT = process.env.UI_SCREENSHOT_DIR || join(__dirname, '..', 'ui-screenshots');

async function main() {
  await mkdir(OUT, { recursive: true });
  const server = await startServer();
  const { port } = server.address();
  const origin = `http://127.0.0.1:${port}`;
  const browser = await launchBrowser();
  const failures = [];
  const shots = [];

  try {
    for (const app of APPS) {
      const { context, page, errors } = await newAppPage(browser, origin, app);
      try {
        for (const screen of app.screens) {
          await openScreen(page, app, screen);
          const file = `${app.id}-${screen.id}.png`;
          const path = join(OUT, file);
          await page.screenshot({ path, fullPage: false });
          shots.push(file);
          const layout = await layoutIssues(page);
          for (const issue of layout) failures.push(`${app.name} / ${screen.title}: ${issue}`);
        }
        for (const err of errors) failures.push(`${app.name}: ${err}`);
      } finally {
        await context.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  console.log(`Wrote ${shots.length} iPhone screenshots to ${OUT}`);
  for (const shot of shots) console.log(`- ${shot}`);

  if (failures.length) {
    console.error(`iPhone UI check failed (${failures.length}):`);
    for (const f of failures) console.error(`- ${f}`);
    process.exit(1);
  }
  console.log('iPhone UI check passed: no console errors, overflow, or content hidden under fixed bars.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
