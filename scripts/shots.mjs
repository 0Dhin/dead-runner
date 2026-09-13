#!/usr/bin/env node
/**
 * Photograph the game, on a real GPU, at pinned moments.
 *
 * The tests prove the simulation; nothing but a picture proves the picture.
 * This drives a real Chromium through `window.__dead` (hold the RAF clock,
 * step N ticks with the autopilot, draw once) so every frame is a fixed
 * (seed, tick) and two runs are comparable. It also reports what the
 * renderer spent and asserts the page raised no error.
 *
 *     npm run shots                      # every case, to ./shots
 *     npm run shots -- --only fight,cleared
 *     npm run shots -- --headless        # SwiftShader; fine for layout checks
 *     npm run shots -- --url http://localhost:5173
 *     npm run shots -- --out /some/dir --width 932 --height 430 --dpr 2
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);
const OUT = arg('out', 'shots');
const ONLY = arg('only', '').split(',').filter(Boolean);
// iPhone 15 Pro Max, portrait, CSS px — the phone the brief targets first
const WIDTH = Number(arg('width', '430'));
const HEIGHT = Number(arg('height', '932'));
const DPR = Number(arg('dpr', '2'));
const HZ = 120;
const s = (sec) => Math.round(sec * HZ);

/** Each case: a URL query, then a script against __dead, then a shot. */
const CASES = [
  { name: 'title', q: 'seed=7', run: async () => {} },
  // the horde walking in out of the dark, before a ball is even launched
  { name: 'entering', q: 'seed=7&play=1', run: (p) => p.evaluate((n) => __dead.step(n, false), s(9)) },
  { name: 'fight', q: 'seed=7&play=1', run: (p) => p.evaluate((n) => __dead.step(n), s(16)) },
  {
    name: 'commit', q: 'seed=7&enc=1&play=1',
    // step until a body has telegraphed its run at the line and is mid-lunge
    run: (p) => p.evaluate((n) => {
      for (let i = 0; i < n; i++) {
        __dead.step(1, false);
        for (let k = 0; k < __dead.sim.zombieCount; k++) {
          const z = __dead.sim.zombies[k];
          if (z.alive && z.commitAt >= 0 && __dead.sim.tick - z.commitAt > 40) return;
        }
      }
    }, s(150)),
  },
  {
    name: 'blast', q: 'seed=11&enc=2&play=1',
    run: (p) => p.evaluate((n) => {
      __dead.step(n);
      __dead.sim.mods.blast = 1;
      for (let i = 0; i < 1200; i++) {
        __dead.step(1);
        for (let k = 0; k < __dead.sim.eventCount; k++) if (__dead.sim.events[k].kind === 'blast') { __dead.step(6); return; }
      }
    }, s(26)),
  },
  {
    name: 'cleared', q: 'seed=7&play=1',
    // the board after the last kill: every body still on the floor
    run: async (p) => {
      await p.evaluate((n) => { for (let i = 0; i < n && __dead.sim.phase !== 'cleared'; i += 30) __dead.step(30); }, s(200));
      await p.evaluate(() => __dead.hold(false));
      await p.waitForTimeout(1300); // the result screen lands after 0.9 s
    },
  },
  { name: 'brutes', q: 'seed=3&enc=2&play=1', run: (p) => p.evaluate((n) => __dead.step(n), s(48)) },
  {
    name: 'overrun', q: 'seed=5&enc=2&play=1',
    // never launch: the horde walks in and the run ends on breaches alone
    run: async (p) => {
      await p.evaluate((n) => { for (let i = 0; i < n && __dead.sim.phase !== 'over'; i += 60) __dead.step(60, false); }, s(400));
      await p.evaluate(() => __dead.hold(false));
      await p.waitForTimeout(1300);
    },
  },
  { name: 'paused', q: 'seed=7&play=1', run: async (p) => { await p.evaluate((n) => __dead.step(n), s(12)); await p.keyboard.press('KeyP'); await p.waitForTimeout(200); } },
  // a desktop framing, for the letterbox
  { name: 'desktop', q: 'seed=7&play=1', size: { width: 1440, height: 900, dpr: 1 }, run: (p) => p.evaluate((n) => __dead.step(n), s(18)) },
];

async function main() {
  mkdirSync(OUT, { recursive: true });
  const server = await startServer(arg('url', ''));
  let browser;
  try {
    browser = await chromium.launch(browserOptions(arg('chrome', undefined), has('headless')));
  } catch (e) {
    console.warn('headed launch failed, falling back to headless:', e.message);
    browser = await chromium.launch(browserOptions(arg('chrome', undefined), true));
  }
  const report = [];
  let failed = 0;
  try {
    for (const c of CASES) {
      if (ONLY.length && !ONLY.includes(c.name)) continue;
      const size = c.size ?? { width: WIDTH, height: HEIGHT, dpr: DPR };
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr, hasTouch: true });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      await page.goto(`${server.url}/?${c.q}`);
      await page.waitForFunction(() => window.__dead !== undefined, null, { timeout: 20_000 });
      await page.evaluate(() => __dead.hold(true));
      await page.waitForTimeout(150);
      await c.run(page);
      await page.waitForTimeout(80);
      const file = `${OUT}/${c.name}.png`;
      await page.screenshot({ path: file });
      const state = await page.evaluate(() => __dead.state());
      const perf = await page.evaluate(() => __dead.perf());
      const gl = await page.evaluate(() => {
        const dbg = __dead.view && document.querySelector('canvas').getContext('webgl2');
        const ext = dbg && dbg.getExtension('WEBGL_debug_renderer_info');
        return ext ? dbg.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a';
      });
      const ok = !state.err && errors.length === 0;
      if (!ok) failed++;
      report.push({ case: c.name, ok, state, perf, gl, errors });
      console.log(`${ok ? ' ' : '!'} ${c.name.padEnd(9)} phase=${state.phase} tick=${state.tick} score=${state.score} lives=${state.lives} alive=${state.alive}/${state.left} corpses=${state.corpses} draws=${perf.drawCalls} tris=${perf.triangles} render=${perf.renderMs}ms step=${perf.stepMs}ms${errors.length ? ' ERRORS: ' + errors.join(' | ') : ''}`);
      await ctx.close();
    }
  } finally {
    await browser.close();
    server.stop();
  }
  writeFileSync(`${OUT}/report.json`, JSON.stringify(report, null, 2));
  console.log(`\n${report.length - failed}/${report.length} clean · gpu: ${report[0]?.gl}`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
