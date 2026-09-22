#!/usr/bin/env node
/**
 * Photograph the collection's art, on a real GPU.
 *
 * The shelves and the bestiary draw a row as itself, and for a posed body that
 * means a picture of the rig: `studio.html` stands one sitter at a time in the
 * game's own renderer, on one frame under one light, and hands back a WebP
 * with alpha. This writes those where the app reads them (`src/ui/art/`) — so
 * a row's art is regenerated with one command, and a new row is a shot rather
 * than a drawing.
 *
 * It is the one thing in the repo that makes a binary; `ASSETS.md` records
 * what they are and where they came from.
 *
 *     npm run studio                      # every sitter, into src/ui/art/
 *     npm run studio -- --only walker,brute
 *     npm run studio -- --dry             # measure and report, write nothing
 *     npm run studio -- --dry --q "yaw=34&frames=140"   # sweep the framing
 *     npm run studio -- --out /tmp/art --url http://localhost:5173
 *
 * THE FRAME IS MEASURED, not eyeballed: every shot reports the ink it carries
 * and the bounding box of it, and a sitter that draws nothing or touches an
 * edge fails the run. A clipped head is the failure this catches, and it is
 * invisible in a thumbnail — which is the size the art is mostly seen at.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);
const OUT = arg('out', 'src/ui/art');
const SHEET = arg('sheet', 'shots/studio.png');
const ONLY = arg('only', '').split(',').filter(Boolean);
/** a sitter has to cover at least this much of its frame, and no more: the
 *  first catches an empty shot (nothing stood up, or it stood outside the
 *  frame), the second a camera that has ended up inside the subject */
const INK = [0.02, 0.6];
/** …and it must keep this much clear of every edge, or it is being cropped */
const EDGE = 0.01;

async function main() {
  const server = await startServer(arg('url', ''));
  let browser;
  try {
    browser = await chromium.launch(browserOptions(arg('chrome', undefined), has('headless')));
  } catch (e) {
    // the cel bands and the key's shadow are what is being judged here, so a
    // fall back to SwiftShader is worth saying out loud
    console.warn('headed launch failed, falling back to headless:', e.message);
    browser = await chromium.launch(browserOptions(arg('chrome', undefined), true));
  }
  let failed = 0;
  let wrote = 0;
  try {
    const page = await browser.newPage({ viewport: { width: 1240, height: 1200 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', (e) => errors.push(String(e)));
    /** THE STUDIO CAN BE RELOADED UNDER US, and the longer the table gets the
     *  likelier it is: a freshly spawned Vite finishes optimising its
     *  dependencies a second or two in and reloads the page, which destroys
     *  the execution context mid-shoot ("most likely because of a
     *  navigation"). With six sitters it always landed before the first
     *  shot; with fourteen it landed in the middle, at a different sitter
     *  each run (2026-09-18). So: wait for the page to go quiet before
     *  starting, and treat a lost context as a reload rather than a failure —
     *  every shot is self-contained, so re-waiting and taking it again gives
     *  the same picture. */
    const ready = async () => {
      await page.waitForFunction(() => window.__studio !== undefined, null, { timeout: 20_000 });
      return page.evaluate(() => window.__studio.list());
    };
    await page.goto(`${server.url}/studio.html?${arg('q', '')}`);
    await ready();
    await page.waitForLoadState('networkidle').catch(() => {});
    const sitters = await ready();
    /** take one, once more if the page went out from under it */
    const shoot = async (id) => {
      try {
        return await page.evaluate((x) => window.__studio.shoot(x), id);
      } catch (e) {
        if (!/Execution context was destroyed|Target closed/.test(String(e))) throw e;
        await ready();
        return page.evaluate((x) => window.__studio.shoot(x), id);
      }
    };
    for (const s of sitters) {
      if (ONLY.length && !ONLY.includes(s.id)) continue;
      const shot = await shoot(s.id);
      const complaints = [];
      if (shot.ink < INK[0] || shot.ink > INK[1]) complaints.push(`ink ${(shot.ink * 100).toFixed(1)} % is outside ${INK[0] * 100}–${INK[1] * 100} %`);
      for (const [edge, v] of [['left', shot.left], ['top', shot.top], ['right', 1 - shot.right], ['bottom', 1 - shot.bottom]]) {
        if (v < EDGE) complaints.push(`cropped at the ${edge} (${(v * 100).toFixed(1)} % clear)`);
      }
      const file = `${OUT}/${s.group}/${s.id}.webp`;
      const png = Buffer.from(shot.url.slice(shot.url.indexOf(',') + 1), 'base64');
      if (!has('dry')) {
        mkdirSync(`${OUT}/${s.group}`, { recursive: true });
        writeFileSync(file, png);
        wrote++;
      }
      const ok = complaints.length === 0;
      if (!ok) failed++;
      // the box, so the frame can be tuned by reading rather than guessing:
      // how tall the sitter stands in its frame, and how much air is over it
      const tall = shot.bottom - shot.top;
      console.log(
        `${ok ? ' ' : '!'} ${s.id.padEnd(10)} ${(png.length / 1024).toFixed(1).padStart(6)} kB` +
        ` ink ${(shot.ink * 100).toFixed(1).padStart(4)} %` +
        ` · stands ${(tall * 100).toFixed(0).padStart(3)} % of the frame, head ${(shot.top * 100).toFixed(0).padStart(3)} % down, feet ${(shot.bottom * 100).toFixed(0)} %` +
        ` · x ${(shot.left * 100).toFixed(0)}–${(shot.right * 100).toFixed(0)} %` +
        (ok ? '' : `\n    ${complaints.join('\n    ')}`),
      );
    }
    // the contact sheet: every sitter at the three sizes the app uses, over
    // the collection's own card. The art is judged here, not in the files.
    // A generous timeout because the sheet grows with the table: a full-page
    // capture is stitched scroll by scroll, and fourteen sitters is a page
    // seven thousand pixels tall with a live WebGL context on it, which ran
    // past Playwright's 30 s default (2026-09-18).
    mkdirSync(SHEET.slice(0, SHEET.lastIndexOf('/')) || '.', { recursive: true });
    // THE GPU GOES BACK FIRST, and the capture is an ordinary one — neither
    // is optional here (2026-09-18). A screenshot over this page hung,
    // intermittently and for as long as it was given, three minutes included:
    // it carries a live WebGL context with a preserved drawing buffer, and
    // `fullPage` asks Chromium to stitch it with capture-beyond-viewport.
    // `close()` drops the context and the canvas, and growing the viewport to
    // the page means an ordinary screenshot fits it — which is also why the
    // sheet is a grid: it stays about one screen tall however many sitters
    // there are.
    // …AND THE WRITES COME FIRST, then a breath (2026-09-22). The portraits
    // are written under `src/ui/art/`, which the dev server WATCHES: a run
    // that writes many files provokes a reload of the studio page a moment
    // after the last one, and a screenshot taken over a page mid-reload —
    // re-shooting every sitter on load, on a fresh WebGL context — hung for
    // as long as it was given. Measured: three hangs in four runs that
    // wrote ten shields, none in five dry runs of any size. So the sheet
    // waits for the reload to land and the page to be ready again, and only
    // then gives the GPU back and captures.
    if (!has('dry')) {
      await page.waitForTimeout(1500);
      await ready();
      await page.waitForLoadState('networkidle').catch(() => {});
    }
    await page.evaluate(() => window.__studio.close());
    const tall = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width: 1240, height: Math.min(4000, tall) });
    await page.screenshot({ path: SHEET, timeout: 180_000 });
    if (errors.length) {
      failed++;
      for (const e of errors) console.error(`  error: ${e}`);
    }
  } finally {
    await browser.close();
    server.stop();
  }
  console.log(`\n${wrote} written to ${OUT}${has('dry') ? ' (dry: nothing written)' : ''} · sheet: ${SHEET}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
