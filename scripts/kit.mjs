#!/usr/bin/env node
/**
 * Photograph the v3 kit page.
 *
 * The kit is the only part of the app whose correctness IS its picture: every
 * screen is instances of it, so a component that drifts from the Figma drifts
 * on twenty screens at once. This shoots `kit.html` at 393 CSS px — the width
 * every v3 frame is drawn at — so the PNG can be held straight against the
 * Figma kit stage.
 *
 *     npm run kit                       # to ./shots/kit.png
 *     npm run kit -- --url http://localhost:5173
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const OUT = arg('out', 'shots');
const WIDTH = Number(arg('width', '393'));

const { url, stop } = await startServer(arg('url', ''));
const browser = await chromium.launch(browserOptions(process.env.ZB_CHROME, true));
let failed = false;
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: 1200 }, deviceScaleFactor: 2 });
  const errors = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(`${url}/kit.html`, { waitUntil: 'networkidle' });
  mkdirSync(OUT, { recursive: true });
  await page.screenshot({ path: `${OUT}/kit.png`, fullPage: true });
  const h = await page.evaluate(() => document.body.scrollHeight);
  console.log(`kit.png · ${WIDTH}×${h}`);
  if (errors.length) { failed = true; for (const e of errors) console.error(`  error: ${e}`); }
} finally {
  await browser.close();
  stop();
}
process.exit(failed ? 1 : 0);
