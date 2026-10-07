#!/usr/bin/env node
/**
 * The store page's art, from the game itself (docs/systems/host-wavedash.md):
 * a 16:9 COVER of a rally with the wordmark over it and nothing else said,
 * and a CLIP in cuts — the title's eyes, then the reference player on three
 * boards with the HUD running, ten seconds in all, since the host keeps the
 * first ten and drops the sound, so every cut must carry on motion alone. A
 * real browser on the real GPU, driven through `window.__zb` like
 * `npm run shots`, and no window. Nothing here ships: the files go to the
 * Developer Portal by hand.
 *
 *     npm run wavedash:art                 # wavedash/cover.png and wavedash/preview.mp4
 *     npm run wavedash:art -- --cover      # the still alone
 *     npm run wavedash:art -- --clip       # the clip alone
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';
import { CONFIG } from '../src/config.ts';
import { SAVE_VERSION } from '../src/meta/profile.ts';
import { WORDMARK } from '../src/ui/kit/wordmark.ts';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const sharp = require('sharp');

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);
const OUT = 'wavedash';
const W = 1920;
const H = 1080;
const s = (sec) => Math.round(sec * CONFIG.sim.hz);
const both = !has('cover') && !has('clip');

/** The clip's cuts, in order: the query that opens the board (the dev
 *  switches shape it, which a clip may), how far the sim is stepped before
 *  the reference takes over in real time, and how many seconds of that
 *  are kept. Ten seconds in all. */
const CUTS = [
  // the title's eye field: a breath, and whose game this is
  { name: 'title', q: 'seed=7&hold=1', sim: 0, real: 0.8 },
  // Halloway Street: the horde walked in, the first rally
  { name: 'street', q: 'seed=7&cal=0&play=1&auto=1&hold=1', sim: 10, real: 3.2 },
  // the Park on Hard with a loud ball: bodies coming apart
  { name: 'park', q: 'seed=7&unlock&place=park&tier=hard&ball=blast&play=1&auto=1&hold=1', sim: 14, real: 3 },
  // the Lodge: a wave at the line
  { name: 'lodge', q: 'seed=7&unlock&place=illuminati&play=1&auto=1&hold=1', sim: 40, real: 3 },
];

/** a new game on a fixed seed, on a fixed day — `scripts/shots.mjs`'s rule */
const NEW_GAME = { v: SAVE_VERSION, seed: 7 };
const newGame = (p) => { if (localStorage.getItem('zb.profile') === null) localStorage.setItem('zb.profile', JSON.stringify(p)); };
const DAY = [2026, 9, 21];
const pinDay = ([y, m, d]) => {
  const Real = Date;
  const shift = new Real(y, m - 1, d, 12).getTime() - Real.now();
  const now = () => Real.now() + shift;
  globalThis.Date = new Proxy(Real, {
    construct: (T, args, to) => Reflect.construct(T, args.length ? args : [now()], to),
    get: (T, k) => (k === 'now' ? now : Reflect.get(T, k)),
  });
};

/** the wordmark over a fade, in the kit's own colours, the eyes lit */
function markSvg() {
  const M = WORDMARK;
  const markW = Math.round(W * 0.46);
  const scale = markW / M.width;
  const x = (W - markW) / 2;
  const y = Math.round(H * 0.14);
  const [e1, e2] = M.eyes.cx;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0.82"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </linearGradient>
    <filter id="glow" x="-300%" y="-300%" width="700%" height="700%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${M.eyes.r * 0.45}" result="bloom"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${M.eyes.r * 1.6}" result="wide"/>
      <feColorMatrix in="wide" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.55 0" result="halo"/>
      <feMerge><feMergeNode in="halo"/><feMergeNode in="bloom"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${W}" height="${H * 0.66}" fill="url(#fade)"/>
  <g transform="translate(${x} ${y}) scale(${scale})">
    <path d="${M.a}" fill="#f5f5f7"/>
    <path d="${M.b}" fill="#ffa040"/>
    <g filter="url(#glow)">
      <circle cx="${e1}" cy="${M.eyes.cy}" r="${M.eyes.r}" fill="#ff3b3b"/>
      <circle cx="${e2}" cy="${M.eyes.cy}" r="${M.eyes.r}" fill="#ff3b3b"/>
    </g>
  </g>
</svg>`;
}

/** a page at a board (or the title), the clock held at tick 0 until told */
async function boot(ctx, url, q = 'seed=7&cal=0&play=1&auto=1&hold=1') {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(pinDay, DAY);
  await page.addInitScript(newGame, NEW_GAME);
  await page.goto(`${url}/?${q}`);
  await page.waitForFunction(() => window.__zb !== undefined, null, { timeout: 20_000 });
  await page.waitForTimeout(150);
  return { page, errors };
}

async function cover(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const { page, errors } = await boot(ctx, url);
  await page.evaluate((n) => __zb.step(n), s(16));
  // the title and nothing else said: the board's chrome goes
  await page.addStyleTag({ content: '#hud { visibility: hidden !important; }' });
  await page.waitForTimeout(240);
  const shot = await page.screenshot({ type: 'png' });
  await ctx.close();
  if (errors.length) throw new Error(errors.join(' | '));
  await sharp(shot).composite([{ input: Buffer.from(markSvg()) }]).png({ compressionLevel: 9 }).toFile(`${OUT}/cover.png`);
  console.log(`${OUT}/cover.png · ${W}×${H}`);
}

/** one cut, recorded from the page's birth and trimmed to the play */
async function cut(browser, url, c, dir) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: W, height: H } } });
  const t0 = Date.now();
  const { page, errors } = await boot(ctx, url, c.q);
  if (c.sim) await page.evaluate((n) => __zb.step(n), s(c.sim));
  const from = (Date.now() - t0) / 1000 + 0.35;
  if (c.sim) await page.evaluate(() => { __zb.setAuto(true); __zb.hold(false); });
  // well past the cut's end: the recorder's last second is never whole
  await page.waitForTimeout(c.real * 1000 + 1800);
  const video = page.video();
  await ctx.close();
  if (errors.length) throw new Error(`${c.name}: ${errors.join(' | ')}`);
  const raw = await video.path();
  const out = join(dir, `${c.name}.mp4`);
  // the same encoding for every cut, so they concatenate without a re-encode
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', raw, '-t', String(c.real), '-an', '-r', '30', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', out]);
  return out;
}

async function clip(browser, url) {
  const dir = mkdtempSync(join(tmpdir(), 'zb-clip-'));
  const parts = [];
  for (const c of CUTS) parts.push(await cut(browser, url, c, dir));
  const list = join(dir, 'cuts.txt');
  writeFileSync(list, parts.map((p) => `file '${p}'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', `${OUT}/preview.mp4`]);
  rmSync(dir, { recursive: true, force: true });
  const seconds = CUTS.reduce((a, c) => a + c.real, 0);
  console.log(`${OUT}/preview.mp4 · ${W}×${H} · ${seconds} s in ${CUTS.length} cuts`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const server = await startServer(arg('url', ''));
  const browser = await chromium.launch(browserOptions(arg('chrome', undefined), true));
  try {
    if (both || has('cover')) await cover(browser, server.url);
    if (both || has('clip')) await clip(browser, server.url);
  } finally {
    await browser.close();
    server.stop();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
