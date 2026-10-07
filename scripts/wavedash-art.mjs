#!/usr/bin/env node
/**
 * The store page's art, from the game itself (docs/systems/host-wavedash.md):
 * a 16:9 COVER and a ten-second CLIP in four cuts, shot through the game's
 * own camera and a lens the stage holds for the harness (`__zb.lens`) by
 * turns. A real browser on the real GPU, driven through `window.__zb` like
 * `npm run shots`, and no window. The host keeps the clip's first ten seconds
 * and drops the sound, so every cut must carry on motion alone: one take of
 * the loop with a serve that burns the pack, a Blast bursting in it in slow
 * motion, three balls at the Lodge, the wordmark. A drop a cut needs is dealt
 * by the harness so it lands on cue, and the boards are shaped by the dev
 * switches, which a clip may be. Nothing here ships: the files go to the
 * Developer Portal by hand.
 *
 *     npm run wavedash:art                 # wavedash/cover.png, cover-lodge.png, preview.mp4 and gameplay.mp4
 *     npm run wavedash:art -- --cover      # the stills alone
 *     npm run wavedash:art -- --clip       # the ten-second clip alone
 *     npm run wavedash:art -- --gameplay   # the fifteen-second gameplay reel alone
 *     npm run wavedash:art -- --only blast # one cut, kept as wavedash/cut-blast.mp4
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
const HZ = CONFIG.sim.hz;
const s = (sec) => Math.round(sec * HZ);
const ONLY = arg('only', '');
const both = !has('cover') && !has('clip') && !has('gameplay') && !ONLY;

// ── the lenses, in sim units: x across the lane (0..9), y up it, height ──
/** over the survivor's shoulder, low, the lane and the pack ahead; the
 *  horizon kept low so the frame is road and bodies, not sky */
const SHOULDER = { eye: [4.5, -1.8, 2.0], at: [4.5, 9, 0.8], fov: 46, track: 0.85 };
/** the same, tighter on the pack, for a burst in it */
const TIGHT = { ...SHOULDER, at: [4.5, 10, 0.8], fov: 38 };

// ── what a cut waits for before it is played, said in the page ───────────
/** live bodies alight */
const BURNING = '__zb.sim.zombies.filter((z) => z.alive && z.burnUntil > __zb.sim.tick).length';
/** a ball in flight, going up, within `d` of a live body */
const NEAR = (d) => `(() => { const S = __zb.sim; const b = S.balls.find((x) => x.alive && !x.attached); if (!b || b.vy <= 0) return false;
  for (const z of S.zombies) if (z.alive && Math.hypot(z.x - b.x, z.y - b.y) < ${d}) return true; return false; })()`;
const CLOSING = NEAR(3.2);

/** The cuts, in order; ten seconds in all, and only four of them, in the
 *  shape a trailer is cut to (docs/instruments/wavedash-art-and-setup.md):
 *  the GENRE first, one unbroken take of the loop through the game's own
 *  camera with the HUD on, the hook in it; then the beat, a burst in slow
 *  motion; then the peak, more of everything; then the title. Nothing
 *  cinematic opens it, since a lens without the player acting is a shot a
 *  viewer scrubs past, and each shot breathes two to four seconds.
 *  `sim` is how far the board is stepped before the cut, `until` what it
 *  then waits for (stepping on, up to twenty seconds), `deal` a drop put
 *  over the paddle until it is caught, `lens` the held lens (`push` slides
 *  its eye up the lane over the cut), `rate` the play's speed (1 real time,
 *  under it slow motion, 0 still), and `real` the seconds kept. */
const CUTS = [
  // the genre and the hook in one take: a serve off the shield, the wall,
  // a flaming arc into the pack and bodies catching, scored by the HUD
  { name: 'loop', q: 'seed=7&cal=0&ball=wildfire&play=1&auto=1&hold=1', sim: 8, until: `${BURNING} >= 1 && ${NEAR(9)}`, rate: 1, real: 3.8, hud: true },
  // the beat: over the shoulder, tight on the pack, a Blast bursting in it at
  // half speed, from well before the ball lands
  { name: 'blast', q: 'seed=7&cal=0&play=1&auto=1&hold=1', sim: 12, deal: 'blast', until: `__zb.sim.mods.blast > 0 && ${NEAR(7)}`, lens: TIGHT, rate: 0.5, real: 2.4, hud: false },
  // the peak: another place, the siege in rows, three balls off a Multi and
  // the rally climbing — slowed only enough to keep all three in frame
  { name: 'multi', q: 'seed=7&unlock&place=illuminati&play=1&auto=1&hold=1', sim: 45, deal: 'multi', rate: 0.7, real: 2.8, hud: true },
  // the title's eye field and the wordmark, with the menu's own buttons and
  // words hidden: a card, not a menu
  { name: 'title', q: 'seed=7&hold=1', sim: 0, rate: 0, real: 1.0, hud: false, hide: '.start .k-btn, .start__tag, .start__where' },
];

/** a live board with a crowd on it: this many bodies up and the ball in flight */
const CROWDED = (n) => `__zb.sim.zombies.filter((z) => z.alive).length >= ${n} && __zb.sim.balls.some((b) => b.alive && !b.attached)`;

/** The gameplay reel (`wavedash/gameplay.mp4`, fifteen seconds): the game's
 *  own camera and the HUD throughout, nothing slowed and nothing held — four
 *  boards on Hard at the deep end of the night, where the crowd streams, a
 *  different person, shield and ball on each, the Park and the Street twice
 *  over, the last under a blood moon. */
const GAMEPLAY = [
  // `hour=` is the renderer's clock alone: a lit board so the crowd can be counted
  { name: 'street-comet', q: 'seed=7&unlock&place=street&tier=hard&node=4&role=sentry&paddle=cordon&ball=comet&hour=5.8&play=1&auto=1&hold=1', sim: 16, until: CROWDED(24), rate: 1, real: 3.8, hud: true },
  { name: 'street-frost', q: 'seed=11&unlock&place=street&tier=hard&node=5&role=keeper&paddle=gate&ball=frost&play=1&auto=1&hold=1', sim: 12, until: CROWDED(22), rate: 1, real: 3.6, hud: true },
  { name: 'park-arc', q: 'seed=7&unlock&place=park&tier=hard&node=4&role=brawler&paddle=ram&ball=arc&hour=6&play=1&auto=1&hold=1', sim: 16, until: CROWDED(26), rate: 1, real: 3.8, hud: true },
  { name: 'park-wildfire', q: 'seed=11&unlock&place=park&tier=hard&node=5&special=blood&role=relief&held&paddle=door&ball=wildfire&play=1&auto=1&hold=1', sim: 16, until: CROWDED(30), rate: 1, real: 3.8, hud: true },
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
function markSvg(width = 0.42, top = 0.07) {
  const M = WORDMARK;
  const markW = Math.round(W * width);
  const scale = markW / M.width;
  const x = (W - markW) / 2;
  const y = Math.round(H * top);
  const [e1, e2] = M.eyes.cx;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
  <defs>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#000" stop-opacity="0.72"/>
      <stop offset="1" stop-color="#000" stop-opacity="0"/>
    </linearGradient>
    <filter id="glow" x="-300%" y="-300%" width="700%" height="700%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${M.eyes.r * 0.45}" result="bloom"/>
      <feGaussianBlur in="SourceGraphic" stdDeviation="${M.eyes.r * 1.6}" result="wide"/>
      <feColorMatrix in="wide" type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 0.55 0" result="halo"/>
      <feMerge><feMergeNode in="halo"/><feMergeNode in="bloom"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <rect width="${W}" height="${H * 0.5}" fill="url(#fade)"/>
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
async function boot(ctx, url, q) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.addInitScript(pinDay, DAY);
  await page.addInitScript(newGame, NEW_GAME);
  await page.goto(`${url}/?${q}`);
  await page.waitForFunction(() => window.__zb !== undefined, null, { timeout: 20_000 });
  await page.waitForTimeout(150);
  await page.evaluate(AIMED);
  return { page, errors };
}

/** step the board to where the cut begins: so far, a drop dealt and caught,
 *  then on until the moment it waits for */
async function arrive(page, c) {
  if (c.sim) await page.evaluate((n) => __zb.step(n), s(c.sim));
  if (c.deal) {
    const caught = await page.evaluate(({ kind, hz }) => {
      const S = __zb.sim;
      const got = () => (kind === 'multi' ? S.balls.filter((b) => b.alive).length > 1 : kind === 'blast' ? S.mods.blast > 0 : S.mods.pierceUntil > S.tick);
      for (let tries = 0; tries < 10 && !got(); tries++) {
        S.dropAt(kind, S.paddle.x, S.paddle.y + 2.5);
        for (let t = 0; t < hz && !got(); t++) __zb.step(1);
      }
      return got();
    }, { kind: c.deal, hz: HZ });
    if (!caught) console.warn(`${c.name}: the ${c.deal} was never caught`);
  }
  if (c.until) {
    const met = await page.evaluate(({ expr, max }) => {
      const test = new Function(`return (${expr});`);
      for (let t = 0; t < max; t += 6) {
        if (test()) return true;
        __zb.step(6);
      }
      return false;
    }, { expr: c.until, max: s(20) });
    if (!met) console.warn(`${c.name}: the moment it waits for never came`);
  }
  if (!c.hud) await page.addStyleTag({ content: '#hud { visibility: hidden !important; }' });
  if (c.hide) await page.addStyleTag({ content: `${c.hide} { visibility: hidden !important; }` });
  if (c.lens) await page.evaluate((l) => __zb.lens(aimed(l)), c.lens);
}

/** a lens's first aim in the page: one that follows the ball stands `back`
 *  down the lane from it and looks at it (none does today; kept for a cut
 *  that wants one) */
const AIMED = `window.aimed = (l) => {
  if (l.follow !== 'ball') return l;
  const S = __zb.sim;
  const b = S.balls.find((x) => x.alive) ?? { x: S.paddle.x, y: S.paddle.y + 6 };
  return { ...l, eye: [l.eye[0], Math.max(-1, b.y - l.back), l.eye[2]], at: [b.x, b.y, 0.6] };
};`;

/** let the cut play: real time under the frame loop, or slow motion stepped
 *  by hand at `rate`, the lens pushed up the lane meanwhile */
async function play(page, c) {
  await page.evaluate(({ rate, hz, lens, push, real }) => {
    if (lens && (push || lens.follow)) {
      const t0 = performance.now();
      const first = aimed(lens);
      const tick = () => {
        const u = Math.min(1, (performance.now() - t0) / (real * 1000));
        let l = first;
        // the push slides the eye up the lane; a follow keeps the aim on the ball
        if (push) l = { ...l, eye: [l.eye[0], push[0] + (push[1] - push[0]) * u, l.eye[2]] };
        if (lens.follow === 'ball') {
          const b = __zb.sim.balls.find((x) => x.alive);
          if (b) l = { ...l, at: [b.x, b.y, 0.6] };
        }
        __zb.lens(l);
        if (u < 1.2) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    if (rate >= 1) { __zb.setAuto(true); __zb.hold(false); return; }
    if (rate > 0) {
      // slow motion: the sim stepped by hand at thirty draws a second
      const per = Math.max(1, Math.round((hz * rate) / 30));
      window.setInterval(() => __zb.step(per), 1000 / 30);
    }
  }, { rate: c.rate, hz: HZ, lens: c.lens ?? null, push: c.push ?? null, real: c.real });
}

async function cover(browser, url) {
  const shots = [
    { file: 'cover.png', q: 'seed=7&cal=0&ball=wildfire&play=1&auto=1&hold=1', sim: 12, until: `${BURNING} >= 2 && __zb.sim.balls.some((b) => b.alive && !b.attached)` },
    { file: 'cover-lodge.png', q: 'seed=7&unlock&place=illuminati&play=1&auto=1&hold=1', sim: 45, until: CLOSING },
  ];
  for (const c of shots) {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    const { page, errors } = await boot(ctx, url, c.q);
    await arrive(page, { ...c, hud: false, lens: SHOULDER, name: c.file });
    // one draw through the lens, then the still
    await page.evaluate(() => __zb.step(1));
    await page.waitForTimeout(120);
    const shot = await page.screenshot({ type: 'png' });
    await ctx.close();
    if (errors.length) throw new Error(errors.join(' | '));
    await sharp(shot).composite([{ input: Buffer.from(markSvg()) }]).png({ compressionLevel: 9 }).toFile(`${OUT}/${c.file}`);
    console.log(`${OUT}/${c.file} · ${W}×${H}`);
  }
}

/** one cut, recorded from the page's birth and trimmed to the play */
async function cut(browser, url, c, dir) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, recordVideo: { dir, size: { width: W, height: H } } });
  const t0 = Date.now();
  const { page, errors } = await boot(ctx, url, c.q);
  await arrive(page, c);
  const from = (Date.now() - t0) / 1000 + 0.35;
  await play(page, c);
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

async function clip(browser, url, all = CUTS, name = 'preview') {
  const dir = mkdtempSync(join(tmpdir(), 'zb-clip-'));
  const cuts = ONLY ? all.filter((c) => c.name === ONLY) : all;
  const parts = [];
  for (const c of cuts) parts.push(await cut(browser, url, c, dir));
  const file = ONLY ? `${OUT}/cut-${ONLY}.mp4` : `${OUT}/${name}.mp4`;
  const list = join(dir, 'cuts.txt');
  writeFileSync(list, parts.map((p) => `file '${p}'`).join('\n'));
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list, '-c', 'copy', '-movflags', '+faststart', file]);
  rmSync(dir, { recursive: true, force: true });
  const seconds = cuts.reduce((a, c) => a + c.real, 0);
  console.log(`${file} · ${W}×${H} · ${seconds} s in ${cuts.length} cuts`);
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const server = await startServer(arg('url', ''));
  const browser = await chromium.launch(browserOptions(arg('chrome', undefined), true));
  try {
    if (both || has('cover')) await cover(browser, server.url);
    if (both || has('clip') || (ONLY && CUTS.some((c) => c.name === ONLY))) await clip(browser, server.url);
    if (both || has('gameplay') || (ONLY && GAMEPLAY.some((c) => c.name === ONLY))) await clip(browser, server.url, GAMEPLAY, 'gameplay');
  } finally {
    await browser.close();
    server.stop();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
