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
    // The stack keeps covered screens in the DOM on purpose, so a selector
    // that is not scoped to the TOP layer finds the button underneath — two
    // screens in a row with a primary called "Into the night" is all it takes.
    const tap = (sel) => page.click(`.sh-layer:last-child ${sel}`);
    const paddleX = () => page.evaluate(() => __zb.sim.paddle.x);

    // ── title → play by tapping the screen ─────────────────────────────
    await page.goto(`${server.url}/?seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    let s = await state();
    check(s.screen === 'title' && !s.running, 'boots to the title screen', JSON.stringify({ screen: s.screen }));
    await tap('[data-act="primary"]'); // Play Tonight / Play Night One
    await page.waitForTimeout(250);
    s = await state();
    // Play opens Tonight (W2) — the between-night home, and the only place in
    // the game with a tab bar. The board is dressed underneath it all along.
    check(s.running && s.screen === 'tonight', 'the start menu\'s one action opens Tonight', `phase=${s.phase} screen=${s.screen}`);
    // A BOARD UNDER A SCREEN DOES NOT TICK. Play opens the board and then puts
    // Tonight over it, and `ready` is not a waiting phase — `step` spawns the
    // waves and walks the horde in regardless. Left ungated, the night's first
    // board ran for as long as the player spent in the menus: thirty-five
    // seconds of reading and it opened with every body already walking, a
    // minute and the shield was gone. Only a REAL-TIME harness can see it —
    // `npm run shots` holds the frame clock, which is why this lives here.
    const idleFrom = s.tick;
    // ── the four tabs, and the screens off the collection (plan §8 P7) ──
    for (const id of ['collection', 'contracts', 'stats', 'tonight']) {
      await page.click(`.k-tabs__item:nth-child(${['tonight', 'collection', 'contracts', 'stats'].indexOf(id) + 1})`);
      await page.waitForTimeout(160);
      s = await state();
      check(s.screen === id, `the ${id} tab opens`, `screen=${s.screen}`);
    }
    await page.click('.k-tabs__item:nth-child(2)'); // Collection
    await page.waitForTimeout(160);
    for (const [label, id] of [['Places', 'places'], ['The horde', 'horde'], ['Practice', 'practice']]) {
      await page.getByRole('button', { name: label, exact: false }).first().click();
      await page.waitForTimeout(200);
      s = await state();
      check(s.screen === id, `the collection opens ${label}`, `screen=${s.screen}`);
      await tap('.k-nav__back');
      await page.waitForTimeout(160);
    }
    await page.click('.k-tabs__item:nth-child(1)'); // back to Tonight
    await page.waitForTimeout(200);

    await tap('[data-act="primary"]'); // the hero card: Into the night
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'loadout', 'Tonight leads to the loadout', `screen=${s.screen}`);
    // Read here rather than after the reveal: this is the last moment before
    // the board is uncovered, so EVERY tick since Play was spent under a
    // screen and the window contains no legitimate play at all.
    check(s.tick === idleFrom && s.alive === 0,
      'the board does not play itself while the menus are up',
      `ran ${s.tick - idleFrom} ticks under the menus, ${s.alive} bodies already walking`);
    await tap('[data-act="primary"]'); // Into the night
    await page.waitForTimeout(250);
    s = await state();
    check(s.running && s.screen === null && s.phase === 'ready', 'and the loadout leads to the first board', `phase=${s.phase} screen=${s.screen}`);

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
    await tap('[data-act="primary"]'); // Resume
    await page.waitForTimeout(300);
    s = await state();
    check(!s.paused && s.screen === null && s.tick > pausedTick, 'Resume continues the run');

    // ── the top edge is the pause; there is no button (docs/ui.md) ──────
    const missing = await page.evaluate(() => document.getElementById('pause') === null);
    check(missing, 'the HUD has no pause button');
    await page.mouse.click(200, 20);
    await page.waitForTimeout(80);
    s = await state();
    check(s.paused, 'a tap on the top edge pauses');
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
    check(s.screen === 'cleared', 'the autopilot clears the night’s first board and the cleared screen shows', `phase=${s.phase} screen=${s.screen} in ${((Date.now() - started) / 1000).toFixed(0)}s`);
    check(s.corpses === s.kills && s.kills > 0, 'every kill is still on the floor at the result screen', `corpses=${s.corpses} kills=${s.kills}`);
    // ── the stretch of the night that is not a board (plan §8 P5) ──
    // a cleared board leads to what the node owed, then to the map, and the
    // map is the only place a road is chosen
    await tap('[data-act="primary"]'); // Take stock / The road on
    await page.waitForTimeout(200);
    s = await state();
    if (s.screen === 'draft' || s.screen === 'find') {
      const owed = s.screen;
      const before = s.scrap;
      await tap('[data-act="secondary"], [data-act="primary"]');
      await page.waitForTimeout(200);
      s = await state();
      check(s.scrap > before, `a ${owed} pays before the map`, `scrap ${before} → ${s.scrap}`);
    }
    check(s.screen === 'map', 'the map is what a cleared board leads to', `screen=${s.screen}`);

    // tap a road, then walk it
    await tap('.ng-hit');
    await page.waitForTimeout(200);
    s = await state();
    check(s.screen === 'preview', 'tapping a road opens the node preview', `screen=${s.screen}`);
    await tap('[data-act="primary"]'); // Walk this road
    await page.waitForTimeout(300);
    s = await state();
    check(s.node === 1 && (s.phase === 'ready' || s.phase === 'playing') && s.screen === null, 'walking the road opens the night’s second board', `node=${s.node}/${s.nodes} board=${s.encounter} phase=${s.phase}`);

    // ── P5's exit: a whole night, start to dawn, through the real screens ──
    // The board is played by the autopilot at sim speed; every screen between
    // boards is reached by pressing what is actually in front of you, so this
    // walks the same road a player walks.
    await page.evaluate(() => __zb.hold(true));
    let boards = 0;
    for (let guard = 0; guard < 40; guard++) {
      s = await state();
      if (s.screen === 'dawn' || s.screen === 'over') break;
      if (s.screen === null) {
        // a board: play it out, then let its result card land
        await page.evaluate((n) => { for (let i = 0; i < n && __zb.sim.phase === 'ready' || __zb.sim.phase === 'playing'; i += 30) __zb.step(30); }, 120 * 300);
        await page.evaluate(() => __zb.hold(false));
        await page.waitForTimeout(1200);
        await page.evaluate(() => __zb.hold(true));
        boards++;
        continue;
      }
      // A screen. Two of them have no primary to press, and both for a
      // reason: the map's action is a road, and the draft deliberately has no
      // Filled button because there is no default choice (docs/ui.md).
      if (s.screen === 'map') await tap('.ng-hit');
      else if (s.screen === 'draft') await tap('.dr-card .k-btn');
      else await tap('[data-act="primary"]');
      await page.waitForTimeout(260);
    }
    // the first board was played by the checks above, so this walk finished
    // the remaining six — what has to be true is that all seven were survived
    check(
      s.screen === 'dawn' && s.survived === s.nodes && s.node === s.nodes - 1,
      'a whole night is playable start to dawn',
      `screen=${s.screen} survived=${s.survived}/${s.nodes} perks=${(s.perks ?? []).join(',') || 'none'} scrap=${s.scrap}`,
    );
    await page.evaluate(() => __zb.hold(false));

    // the frame rate is measured while a board is still live — after the
    // reloads below there is only a title screen, which draws nothing
    const perf = await page.evaluate(() => __zb.perf());
    check(perf.fps > 50, 'frame rate on this machine', JSON.stringify(perf));
    check(errors.length === 0 && !s.err, 'no page errors while a night was played', errors.join(' | '));

    // ── the profile outlives the tab (plan §8 P6) ──────────────────────
    const banked = s.banked;
    const nights = s.nights;
    check(banked > 0 && nights === 1, 'the night is folded into the profile', `scrap=${banked} nights=${nights} best=${s.best}`);
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.banked === banked && s.nights === nights && s.best > 0, 'and it is still there after a reload', `scrap=${s.banked} nights=${s.nights} best=${s.best}`);

    // a corrupt save must not brick the app — the one thing P6 exists for
    await page.evaluate(() => localStorage.setItem('zb.profile', '{"scrap": 9e9, "owned'));
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined, null, { timeout: 10_000 });
    s = await state();
    check(s.screen === 'title' && s.banked === 0, 'a corrupt save boots to a fresh profile, not an error', `screen=${s.screen} scrap=${s.banked} err=${s.err}`);

    check(errors.length === 0 && !s.err, 'no page errors, corrupt save included', errors.join(' | '));
    await ctx.close();
  } finally {
    await browser.close();
    server.stop();
  }
  console.log(failures ? `\n${failures} FAILED` : '\nall clean');
  process.exit(failures ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
