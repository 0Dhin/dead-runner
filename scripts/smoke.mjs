#!/usr/bin/env node
/**
 * Real-time interaction smoke test: the RAF loop, touch tap-to-launch, the
 * one-thumb relative drag, mouse tracking, keyboard, pause/resume. Everything
 * shots.mjs deliberately freezes. Asserts through `window.__zb.state()`.
 *
 *     node scripts/smoke.mjs [--headless] [--url http://localhost:5173]
 */
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);

const W = 430;
const H = 932;
let failures = 0;
const check = (ok, what, detail = '') => {
  console.log(`${ok ? ' ok ' : 'FAIL'} ${what}${detail ? '  ' + detail : ''}`);
  if (!ok) failures++;
};

async function touchDrag(page, x0, y0, x1, y1, steps = 12) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0 }] });
  for (let i = 1; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    const y = y0 + ((y1 - y0) * i) / steps;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

async function main() {
  const server = await startServer(arg('url', ''));
  let browser;
  try { browser = await chromium.launch(browserOptions(undefined, has('headless'))); }
  catch { browser = await chromium.launch(browserOptions(undefined, true)); }
  try {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const state = () => page.evaluate(() => __zb.state());
    const paddleX = () => page.evaluate(() => __zb.sim.paddle.x);

    // ── title → play by tapping the screen ─────────────────────────────
    await page.goto(`${server.url}/?seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    let s = await state();
    check(s.screen === 'title' && !s.running, 'boots to the title screen', JSON.stringify({ screen: s.screen }));
    await page.click('[data-act="primary"]'); // Play Tonight / Play Night One
    await page.waitForTimeout(250);
    s = await state();
    check(s.running && s.screen === null && s.phase === 'ready', 'the start menu\'s one action starts a run', `phase=${s.phase} screen=${s.screen}`);

    // ── the loop runs in real time ──────────────────────────────────────
    const t0 = s.tick;
    await page.waitForTimeout(1000);
    s = await state();
    const ticksPerSec = s.tick - t0;
    check(ticksPerSec > 100 && ticksPerSec < 140, 'sim steps ~120 ticks per real second', `${ticksPerSec}`);

    // ── touch: a drag moves the paddle relatively, then a tap launches ──
    const bandY = H * 0.86;
    const before = await paddleX();
    await touchDrag(page, W * 0.5, bandY, W * 0.5 + 120, bandY);
    await page.waitForTimeout(150);
    const after = await paddleX();
    check(after - before > 1.5 && after - before < 5, 'a 120 px touch drag moves the paddle right by a few units', `${before.toFixed(2)} → ${after.toFixed(2)}`);
    s = await state();
    check(s.phase === 'ready', 'a drag is not a launch', `phase=${s.phase}`);
    await page.touchscreen.tap(W * 0.3, bandY);
    await page.waitForTimeout(200);
    s = await state();
    check(s.phase === 'playing' && s.balls === 1, 'a tap launches the ball', `phase=${s.phase} balls=${s.balls}`);
    const afterTap = await paddleX();
    check(Math.abs(afterTap - after) < 0.3, 'a tap does not jump the paddle under the thumb', `${after.toFixed(2)} → ${afterTap.toFixed(2)}`);

    // ── keyboard: arrows move, P pauses and resumes ─────────────────────
    const k0 = await paddleX();
    await page.keyboard.down('ArrowLeft');
    await page.waitForTimeout(300);
    await page.keyboard.up('ArrowLeft');
    const k1 = await paddleX();
    check(k0 - k1 > 2, 'ArrowLeft moves the paddle left', `${k0.toFixed(2)} → ${k1.toFixed(2)}`);
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(100);
    s = await state();
    const pausedTick = s.tick;
    check(s.paused && s.screen === 'pause', 'P pauses with the pause screen');
    await page.waitForTimeout(400);
    s = await state();
    check(s.tick === pausedTick, 'the sim does not advance while paused');
    await page.click('[data-act="primary"]'); // Resume
    await page.waitForTimeout(300);
    s = await state();
    check(!s.paused && s.screen === null && s.tick > pausedTick, 'Resume continues the run');

    // ── the pause button, and the hidden-tab pause ──────────────────────
    await page.click('#pause');
    await page.waitForTimeout(80);
    s = await state();
    check(s.paused, 'the HUD pause button pauses');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    s = await state();
    check(!s.paused, 'Escape resumes');

    // ── mouse: absolute tracking, armed by a click ──────────────────────
    await page.mouse.move(W * 0.2, bandY);
    await page.waitForTimeout(200);
    const m0 = await paddleX();
    check(Math.abs(m0 - k1) < 0.3, 'an unclicked mouse does not steer', `${k1.toFixed(2)} → ${m0.toFixed(2)}`);
    await page.mouse.click(W * 0.2, bandY);
    await page.waitForTimeout(200);
    const m1 = await paddleX();
    await page.mouse.move(W * 0.8, bandY, { steps: 4 });
    await page.waitForTimeout(250);
    const m2 = await paddleX();
    check(m2 - m1 > 3, 'the mouse steers the paddle absolutely', `${m1.toFixed(2)} → ${m2.toFixed(2)}`);

    // ── let the autopilot finish the board; the result screen appears ──
    await page.evaluate(() => __zb.setAuto(true));
    const started = Date.now();
    while (Date.now() - started < 90_000) {
      s = await state();
      if (s.screen === 'cleared' || s.screen === 'over') break;
      await page.waitForTimeout(500);
    }
    check(s.screen === 'cleared', 'the autopilot clears Shamblers and the cleared screen shows', `phase=${s.phase} screen=${s.screen} in ${((Date.now() - started) / 1000).toFixed(0)}s`);
    check(s.corpses === s.kills && s.kills > 0, 'every kill is still on the floor at the result screen', `corpses=${s.corpses} kills=${s.kills}`);
    await page.click('[data-act="primary"]'); // Next
    await page.waitForTimeout(200);
    s = await state();
    check(s.encounter === 'Runners' && (s.phase === 'ready' || s.phase === 'playing') && s.screen === null, 'Next starts the second encounter', `enc=${s.encounter} phase=${s.phase}`);

    const perf = await page.evaluate(() => __zb.perf());
    check(perf.fps > 50, 'frame rate on this machine', JSON.stringify(perf));
    check(errors.length === 0 && !s.err, 'no page errors', errors.join(' | '));
    await ctx.close();
  } finally {
    await browser.close();
    server.stop();
  }
  console.log(failures ? `\n${failures} FAILED` : '\nall clean');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
