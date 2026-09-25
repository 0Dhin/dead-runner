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
 *     npm run studio -- --only park        # a place's poster, by its key
 *
 * The frame is measured, not eyeballed: every shot reports its ink and its
 * bounding box, and a sitter that draws nothing or touches an edge fails the
 * run (a clipped head is invisible in a thumbnail).
 *
 * And the places: each place's poster, its card on Tonight
 * (`CONFIG.studio.place`), is a whole dressed board and so is shot in the
 * real game on the dev server: the reference plays the board the table names,
 * the photographer looks every `every` seconds, and the frame with the most
 * in it is kept (`frameScore`). A poster fails when no frame had a crowd and
 * a ball in flight, or when the picture is near black or blown out.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';
import { CONFIG, PLACES } from '../src/config.ts';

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
/** a poster's mean luma has to land in here: under it the night is mud at a
 *  card's size, over it the grade has blown the street out */
const POSTER_LUMA = [0.035, 0.45];
/** …and the frame it keeps must have had at least this much in it */
const POSTER_MIN = { crowd: 4, ball: 1 };

/**
 * What makes a frame a poster, as a number. The crowd in the
 * middle distance is the subject — every live body between the bearer's
 * reach and the far lamps, and more for one near enough to read as a body
 * rather than a figure — capped, because the fortieth body adds nothing a
 * card can show. A ball IN FLIGHT out in the middle ground is the light of
 * the picture and the thing that says this is a game and not a diorama —
 * one still at the bearer's hand is lost behind the shield. A few bodies
 * already down tell the story, a little. And a body inside the bearer's
 * reach costs: the moment before a breach reads as a loss.
 * Read off the sim, in sim units, from the page (`__zb.sim`).
 */
function frameScore(f) {
  return Math.min(f.crowd + 0.6 * f.near, 20) + 5 * f.ball + 0.4 * Math.min(f.corpses, 6) - 2 * f.close;
}

/** photograph every place's poster, or the ones `--only` names, and hand
 *  the files back to be written with the rest */
async function shootPlaces(browser, url) {
  const P = CONFIG.studio.place;
  const shots = [];
  for (const id of PLACES) {
    if (ONLY.length && !ONLY.includes(id)) continue;
    const at = P.shots[id];
    // the master's own size at a pixel ratio of 2, and the wide tier's
    // shadow map whatever the viewport would pick
    const page = await browser.newPage({ viewport: { width: P.size.w / 2, height: P.size.h / 2 }, deviceScaleFactor: 2 });
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    // held from the first frame (`?hold`): a board opened by `?play` runs in
    // real time until something holds it, and each run would start a
    // different board. On the baseline rows (Sentry, Cordon, Standard): a
    // poster is of the place, and a siege would otherwise wear the day's kit
    await page.goto(`${url}/?place=${id}&tier=${at.tier}&node=${at.node}&seed=${at.seed}&survivor=sentry&paddle=cordon&ball=standard&play=1&hold&quality=wide`);
    await page.waitForFunction(() => window.__zb !== undefined, null, { timeout: 60_000 });
    await page.waitForTimeout(800);
    const step = (sec) => page.evaluate((n) => { for (let i = 0; i < n; i += 20) __zb.step(20, true); }, Math.round(sec * 120));
    await step(at.from);
    const board = await page.evaluate(() => { const s = __zb.state(); return `${s.encounter}${s.special ? ` · ${s.special}` : ''}`; });
    let best = null;
    for (let t = at.from; t <= at.to; t += P.every) {
      await step(P.every);
      const f = await page.evaluate(() => {
        const s = __zb.sim;
        let crowd = 0;
        let near = 0;
        let close = 0;
        for (let i = 0; i < s.zombieCount; i++) {
          const z = s.zombies[i];
          if (!z.alive || z.pending) continue;
          if (z.y > 5 && z.y < 17) crowd++;
          if (z.y > 5 && z.y < 12) near++;
          if (z.y <= 5) close++;
        }
        let ball = 0;
        for (const b of s.balls) if (b.alive && !b.attached && b.y > 6 && b.y < 15) ball = 1;
        let corpses = 0;
        for (const c of s.corpses) if (c.used && c.y > 3 && c.y < 16) corpses++;
        return { crowd, near, close, ball, corpses, live: s.phase === 'playing' || s.phase === 'ready' };
      });
      if (!f.live) break;
      const score = frameScore(f);
      if (best && score <= best.score) continue;
      const pic = await page.evaluate(([lens, exposure, q]) => __zb.photo(lens, exposure, q), [P.lens, P.exposure, P.quality]);
      best = { t, score, f, ...pic };
    }
    await page.close();
    const complaints = [...errors];
    if (!best) complaints.push('no frame was taken — the board ended before the window opened');
    else {
      if (best.f.crowd < POSTER_MIN.crowd || best.f.ball < POSTER_MIN.ball) complaints.push(`the best frame had ${best.f.crowd} in the crowd and ${best.f.ball ? 'a' : 'no'} ball in flight`);
      if (best.luma < POSTER_LUMA[0] || best.luma > POSTER_LUMA[1]) complaints.push(`mean luma ${best.luma.toFixed(3)} is outside ${POSTER_LUMA.join('–')}`);
    }
    const png = best ? Buffer.from(best.url.slice(best.url.indexOf(',') + 1), 'base64') : null;
    console.log(
      `${complaints.length ? '!' : ' '} ${id.padEnd(10)} ${png ? (png.length / 1024).toFixed(1).padStart(6) : '     –'} kB` +
      (best ? ` · ${board} · ${best.t.toFixed(1)} s in · ${best.f.crowd} in the crowd, ${best.f.corpses} down, ${best.f.ball ? 'a ball in flight' : 'no ball'} · luma ${best.luma.toFixed(3)}` : '') +
      (complaints.length ? `\n    ${complaints.join('\n    ')}` : ''),
    );
    shots.push({ id, png, ok: complaints.length === 0 });
  }
  return shots;
}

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
    /** The studio can be reloaded under us: a freshly spawned Vite finishes
     *  optimising its dependencies a second or two in and reloads the page,
     *  destroying the execution context mid-shoot. So wait for the page to go
     *  quiet, and treat a lost context as a reload — every shot is
     *  self-contained, so taking it again gives the same picture. */
    const ready = async () => {
      await page.waitForFunction(() => window.__studio !== undefined, null, { timeout: 20_000 });
      return page.evaluate(() => window.__studio.list());
    };
    await page.goto(`${server.url}/studio.html?${arg('q', '')}`);
    await ready();
    await page.waitForLoadState('networkidle').catch(() => {});
    const sitters = await ready();
    // the places first, and in memory: they are shot in the game on the same
    // dev server, and a file written under `src/` would reload that page in
    // the middle of a board. They are written with the rest, below.
    const places = await shootPlaces(browser, server.url);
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
    for (const p of places) {
      if (!p.ok) failed++;
      if (!p.png || has('dry')) continue;
      mkdirSync(`${OUT}/places`, { recursive: true });
      writeFileSync(`${OUT}/places/${p.id}.webp`, p.png);
      wrote++;
    }
    // the contact sheet: every sitter at the three sizes the app uses, over
    // the collection's own card. The art is judged here, not in the files.
    mkdirSync(SHEET.slice(0, SHEET.lastIndexOf('/')) || '.', { recursive: true });
    // The order matters, or the capture hangs. The writes come first: they
    // land under `src/ui/art/`, which the dev server watches, so wait for the
    // reload they provoke to land. Then the GPU goes back (`close()` drops the
    // preserved WebGL context), and the viewport grows to the page so an
    // ordinary screenshot fits it — a `fullPage` stitch over a live context
    // hangs. The sheet is a grid so it stays about one screen tall.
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
