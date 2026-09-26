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
  /** A new game draws its people off a fresh seed, and whoever goes out first
   *  plays the boards with their trait: so wherever a context has no save,
   *  it is a new game on a fixed seed, the same people every run */
  const seedGames = (c) => c.addInitScript(() => {
    if (localStorage.getItem('zb.profile') === null) localStorage.setItem('zb.profile', JSON.stringify({ v: 6, seed: 7 }));
  });
  let browser;
  try { browser = await chromium.launch(browserOptions(undefined, has('headless'))); }
  catch { browser = await chromium.launch(browserOptions(undefined, true)); }
  try {
    const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
    await seedGames(ctx);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    const state = () => page.evaluate(() => __zb.state());
    // The stack keeps covered screens in the DOM on purpose, so a selector
    // that is not scoped to the top layer finds the button underneath — two
    // screens in a row with a primary called "Into the night" is all it takes.
    const tap = (sel) => page.click(`.sh-layer:last-child ${sel}`);
    // the title's Play waits on the horde: the eyes flare and
    // the crowd lunges for a beat before the screen goes, so a tap on the
    // title is waited out by what it lands on, not by a fixed pause
    const fromTitle = async () => {
      await tap('[data-act="primary"]');
      await page.waitForFunction(() => __zb.state().screen !== 'title', null, { timeout: 5000 });
      await page.waitForTimeout(150);
    };
    const paddleX = () => page.evaluate(() => __zb.sim.paddle.x);

    // ── title → play by tapping the screen ─────────────────────────────
    // `keep` writes this seeded night down, so the reloads below can prove a
    // night comes back (main.ts, `kept`); `place=street` because a fresh
    // profile boots on the Lodge, whose one board never clears. On a player
    // who has the Cordon: the scripted drags below would cost a bare-handed
    // player a life the whole-night claim cannot spare. The bare start has a
    // stretch of its own, at the end.
    await page.goto(`${server.url}/?place=street`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.evaluate(() => localStorage.setItem('zb.profile', JSON.stringify({ v: 4, full: true, owned: ['cordon'], paddle: 'cordon' })));
    await page.goto(`${server.url}/?seed=7&keep&place=street`);
    await page.waitForFunction(() => window.__zb !== undefined);
    let s = await state();
    check(s.screen === 'title' && !s.running, 'boots to the title screen', JSON.stringify({ screen: s.screen }));
    await fromTitle(); // Play
    await page.waitForTimeout(250);
    s = await state();
    // Play opens Tonight (W2) — the between-night home, and the only place in
    // the game with a tab bar. The board is dressed underneath it all along.
    check(s.running && s.screen === 'tonight', 'the start menu\'s one action opens Tonight', `phase=${s.phase} screen=${s.screen}`);
    // A board under a screen does not tick. Play opens the board and then
    // puts Tonight over it, and `ready` is not a waiting phase — `step` walks
    // the horde in regardless, so ungated, time in the menus is time on the
    // board. Only a real-time harness can see it; `npm run shots` holds the
    // frame clock.
    const idleFrom = s.tick;
    // ── the music is whatever is in src/audio/music/: with
    // tracks there, one plays on Tonight within a moment of the unlock (the
    // Play tap was it); with none, the player is idle and says so. Either
    // is right; a track that is there and silent is not.
    {
      const audio = () => page.evaluate(() => __zb.audio());
      let au = await audio();
      if (au.tracks > 0) {
        for (let i = 0; i < 16 && !(await audio()).music; i++) await page.waitForTimeout(250);
        au = await audio();
        check(au.music !== null, `a track plays between boards (${au.tracks} in the folder)`, `music=${au.music} state=${au.state}`);
      } else check(au.music === null, 'no tracks in the folder, and the player is idle');
    }
    // ── Tonight is a deck, and a card at rest is the choice ──
    // The place asked for is the card in the middle on arrival; swiping to
    // another re-dresses the board behind the page without redrawing the
    // page — the same layer, the same scroll — and the dock under it follows.
    // Time passing (a smooth snap settling) is this harness's to prove.
    {
      const centre = () => page.evaluate(() => document.querySelector('.sh-layer:last-child .k-poster.is-centre .k-poster__title')?.textContent ?? '');
      check((await centre()) === 'Halloway Street', 'Tonight opens with the chosen place in the middle of the deck', await centre());
      await page.evaluate(() => { const l = document.querySelector('.sh-layer:last-child'); l.dataset.probe = 'kept'; document.querySelector('.sh-layer:last-child .sh-body').scrollTop = 40; });
      const top0 = await page.evaluate(() => document.querySelector('.sh-layer:last-child .sh-body').scrollTop);
      await page.click('.sh-layer:last-child .k-deck__dot:nth-child(1)'); // the Lodge
      await page.waitForTimeout(1100);
      s = await state();
      const kept = await page.evaluate(() => ({
        probe: document.querySelector('.sh-layer:last-child')?.dataset.probe ?? null,
        top: document.querySelector('.sh-layer:last-child .sh-body').scrollTop,
        kit: document.querySelector('.sh-layer:last-child .tn-kit') !== null,
      }));
      check(s.place === 'illuminati' && s.screen === 'tonight', 'a card coming to rest chooses its place and re-dresses the board', `${s.place} screen=${s.screen}`);
      check(kept.probe === 'kept' && kept.top === top0, 'without redrawing the page or moving its scroll', `probe=${kept.probe} scroll ${top0} → ${kept.top}`);
      check(kept.kit, 'and the dock follows the card: the siege shows the day\'s kit');
      await page.click('.sh-layer:last-child .k-deck__dot:nth-child(2)'); // back to the Street
      await page.waitForTimeout(1100);
      s = await state();
      check(s.place === 'street' && (await centre()) === 'Halloway Street', 'and back again', `${s.place}`);
      await page.evaluate(() => { document.querySelector('.sh-layer:last-child .sh-body').scrollTop = 0; });
    }
    // ── the four tabs, and the screens off the Camp ──
    for (const id of ['camp', 'contracts', 'settings', 'tonight']) {
      await page.click(`.k-tabs__item:nth-child(${['tonight', 'camp', 'contracts', 'settings'].indexOf(id) + 1})`);
      await page.waitForTimeout(160);
      s = await state();
      check(s.screen === id, `the ${id} tab opens`, `screen=${s.screen}`);
    }
    await page.click('.k-tabs__item:nth-child(2)'); // the Camp
    await page.waitForTimeout(160);
    // its three parts, the control pinned under the title
    const parts = await page.locator('.sh-layer:last-child .k-nav .k-seg__item').allInnerTexts();
    check(parts.join() === 'Survivors,Gear,Shop', 'the Camp is three parts under its title', parts.join());
    await page.click('.sh-layer:last-child .k-seg__item:nth-child(2)'); // Gear
    await page.waitForTimeout(160);
    // by the row's title: a tile is a button too, and the Net's line has
    // "the horde" in it
    const rowTitled = (title) => page.locator(`.sh-layer:last-child .k-row:has(.k-row__title:text-is("${title}"))`);
    for (const [label, id] of [['Perks', 'perks'], ['The horde', 'horde'], ['Drops', 'drops']]) {
      await rowTitled(label).click();
      await page.waitForTimeout(200);
      s = await state();
      check(s.screen === id, `the Camp's Gear opens ${label}`, `screen=${s.screen}`);
      if (id === 'horde') {
        // W14b: a body's own page off the roster, and back
        await rowTitled('Runner').click();
        await page.waitForTimeout(220);
        s = await state();
        check(s.screen === 'body-runner', 'a body on the roster opens its page', `screen=${s.screen}`);
        const works = await page.locator('.sh-layer:last-child .k-row--navigation').count();
        check(works >= 2, 'with what works against it as rows that open their pages', `${works} rows`);
        await tap('.k-nav__back');
        await page.waitForTimeout(160);
      }
      await tap('.k-nav__back');
      await page.waitForTimeout(160);
    }
    // ── Settings is the fourth tab, and a hub of pages (W21) ──
    await page.click('.k-tabs__item:nth-child(4)');
    await page.waitForTimeout(200);
    const hubRows = await page.locator('.sh-layer:last-child .k-row--navigation').count();
    const hubSwitches = await page.locator('.sh-layer:last-child .k-switch').count();
    check(hubRows === 5 && hubSwitches === 0, 'Settings is a router: rows to its pages, no controls of its own', `${hubRows} rows, ${hubSwitches} switches`);
    await page.getByRole('button', { name: 'Stats', exact: false }).first().click();
    await page.waitForTimeout(220);
    s = await state();
    check(s.screen === 'stats', 'Settings opens the stats page', `screen=${s.screen}`);
    await tap('.k-nav__back');
    await page.waitForTimeout(160);
    s = await state();
    check(s.screen === 'settings', 'and its back chevron returns to Settings', `screen=${s.screen}`);

    await page.click('.k-tabs__item:nth-child(1)'); // back to Tonight
    await page.waitForTimeout(200);

    // ── the menu dolly (`render.camera.menu`): under Tonight the camera
    // slides down-lane, and it eases home for play — a real-time camera
    // move, so it is proved here
    await page.waitForTimeout(1200);
    const zTonight = await page.evaluate(() => __zb.camera.position.z);

    await tap('[data-act="primary"]'); // Play
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'loadout', 'Tonight leads to the loadout', `screen=${s.screen}`);
    // Read here rather than after the reveal: this is the last moment before
    // the board is uncovered, so every tick since Play was spent under a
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

    // …and by now the menu dolly has eased home: the board is framed for
    // play, a couple of units nearer than Tonight held it
    const zBoard = await page.evaluate(() => __zb.camera.position.z);
    check(zTonight - zBoard > 2, 'the menu dolly frames the street for Tonight and eases home for play', `z ${zTonight.toFixed(2)} → ${zBoard.toFixed(2)}`);

    // ── the margin dims while a ball is in flight, and only then ──
    // A fade is time passing, so only a real-time harness can see it: the
    // stills hold the clock. Before the serve the margin is up; after it,
    // 30 %; and the instant no ball is in flight it comes back.
    const marginOpacity = () => page.evaluate(() => Number(getComputedStyle(document.querySelector('.hud__margin')).opacity));
    check(Math.abs((await marginOpacity()) - 1) < 0.02, 'the margin is at full strength before the serve', `${await marginOpacity()}`);
    const missingHud = await page.evaluate(() => ['.hud__enc', '.hud__shield', '.hud__mods', '.hud__sub', '.hud__hour'].every((sel) => document.querySelector(sel) === null));
    check(missingHud, 'the board title, shield pips, drop chips and the hour are gone from the margin');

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
    // ── the sound: unlocked by the first gesture, the air on ──
    // A context may only start inside a gesture and iOS hands it back
    // suspended whenever it likes, so "it is running" is a real-time claim
    // and this harness's to make. `__zb.audio()` is the engine's own word.
    const audio = () => page.evaluate(() => __zb.audio());
    let au = await audio();
    check(au.state === 'running' && au.unlocked, 'the sound engine is unlocked and running by the first tap', `state=${au.state} unlocked=${au.unlocked}`);
    check(au.bed && au.scene === 'street', 'and the street\'s air is on under the board', `bed=${au.bed} scene=${au.scene}`);
    const onRoad = au.air;
    check(Math.abs(onRoad - 0.5) < 0.001, 'the air plays at `mix.air` on the road', `air=${onRoad}`);
    // the music waits for between boards by default (`Settings.musicInPlay`
    // false): on a live board nothing plays whatever is in the folder. That
    // it plays at all is checked on Tonight, above, where it is wanted.
    check(au.music === null, `the music keeps off the road by default (${au.tracks} in the folder)`, `music=${au.music}`);
    const afterTap = await paddleX();
    check(Math.abs(afterTap - after) < 0.3, 'a tap does not jump the paddle under the thumb', `${after.toFixed(2)} → ${afterTap.toFixed(2)}`);
    await page.waitForTimeout(250); // the 120 ms fade, and then some
    const dimmed = await marginOpacity();
    check(Math.abs(dimmed - 0.3) < 0.03, 'the margin dims to 30 % once the ball is in flight', `${dimmed}`);
    // drop the ball below the floor: the sim loses it (a life, a respawn),
    // and the margin has to come back up with the fresh serve. Not by
    // flipping `alive` — a ball the sim never saw lost is never served again
    await page.evaluate(() => { for (const b of __zb.sim.balls) if (b.alive) b.y = b.py = -2; });
    await page.waitForTimeout(950); // respawn is 0.7 s, then the 180 ms fade
    const back = await marginOpacity();
    check(Math.abs(back - 1) < 0.03, 'and comes back the instant no ball is in flight', `${back}`);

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
    // the air is the board's: under a screen it stands down to a trace,
    // because between boards the player's own track owns that channel. A
    // level, so only real time says it.
    const underScreen = (await audio()).air;
    check(underScreen < onRoad / 3, 'and the air stands down under a screen', `${onRoad} → ${underScreen}`);
    await tap('[data-act="primary"]'); // Resume
    await page.waitForTimeout(300);
    s = await state();
    check(!s.paused && s.screen === null && s.tick > pausedTick, 'Resume continues the run');

    // ── the top edge is the pause; there is no button (docs/screens/pause.md) ──────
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
    // ── …and the corner glyph is that gesture made visible ──
    await page.click('.hud__menu');
    await page.waitForTimeout(80);
    s = await state();
    check(s.paused && s.screen === 'pause', 'the menu glyph in the corner pauses');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(80);
    s = await state();
    check(!s.paused, 'Escape resumes after the glyph');

    // ── a lost WebGL context pauses the board ───────────────────────────
    // three heals the picture by itself, but in between the canvas draws
    // nothing, and an ungated loop would walk the horde into a breach line
    // the player cannot see. Only a real browser can say this.
    // The extension has to be grabbed before the loss and kept: while the
    // context is gone `getContext` answers null, so it cannot be re-fetched
    const loseContext = (restore) => page.evaluate((back) => {
      const w = window;
      w.__lose ??= document.getElementById('scene').getContext('webgl2')?.getExtension('WEBGL_lose_context');
      if (!w.__lose) return false;
      if (back) w.__lose.restoreContext(); else w.__lose.loseContext();
      return true;
    }, restore);

    check(await loseContext(false), 'the test can take the GL context away');
    await page.waitForTimeout(120);
    s = await state();
    const lostAt = s.tick;
    check(s.paused && s.screen === 'pause', 'a lost context pauses the board', `screen=${s.screen}`);
    await page.waitForTimeout(400);
    s = await state();
    check(s.tick === lostAt, 'and the sim does not advance while the picture is gone', `${lostAt} → ${s.tick}`);
    await loseContext(true);
    await page.waitForTimeout(300);
    s = await state();
    check(s.paused && s.screen === 'pause',
      'the restore leaves the game paused — the picture is not permission to resume', `screen=${s.screen}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(160);
    s = await state();
    check(!s.paused && s.tick > lostAt, 'and the board plays on once the player says so', `tick=${s.tick}`);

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
    // voices come and go with the rally: sample for a moment and take the most
    let voicesSeen = 0;
    for (let i = 0; i < 12; i++) { await page.waitForTimeout(250); voicesSeen = Math.max(voicesSeen, (await audio()).voices); }
    check(voicesSeen > 0, 'the rally plays voices', `${voicesSeen} at most over three seconds`);
    const cuesBefore = (await audio()).score.cues;
    // a hidden page is silent: the context rests, and comes back with the page
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(150);
    au = await audio();
    check(au.state === 'suspended', 'a hidden page suspends the sound', `state=${au.state}`);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(150);
    au = await audio();
    check(au.state === 'running', 'and a shown one resumes it', `state=${au.state}`);
    // the hidden tab paused the board (pauseOnLeave): the autopilot needs it back
    s = await state();
    if (s.paused) { await page.keyboard.press('Escape'); await page.waitForTimeout(100); }
    const started = Date.now();
    while (Date.now() - started < 90_000) {
      s = await state();
      if (s.screen === 'cleared' || s.screen === 'over') break;
      await page.waitForTimeout(500);
    }
    check(s.screen === 'cleared', 'the autopilot clears the night’s first board and the cleared screen shows', `phase=${s.phase} screen=${s.screen} in ${((Date.now() - started) / 1000).toFixed(0)}s`);
    check(s.corpses === s.kills && s.kills > 0, 'every kill is still on the floor at the result screen', `corpses=${s.corpses} kills=${s.kills}`);
    // the score plays on a live board — its first cue five to
    // ten seconds into play — and nothing new under a screen
    const cuesAtEnd = (await audio()).score;
    check(cuesAtEnd.cues > 0, 'the score played a cue on the road', `cues=${cuesAtEnd.cues} (${cuesBefore} three seconds in) bars=${cuesAtEnd.bars}`);
    // ── the ceremony lands: the rolled score reaches the sim's
    // own total, the stars light, the verdict answers. Wall-clock animation,
    // so it is this harness's to prove, not a still's.
    await page.waitForTimeout(2900);
    const cuesUnder = (await audio()).score.cues;
    check(cuesUnder === cuesAtEnd.cues, 'and none under the result screen', `${cuesAtEnd.cues} → ${cuesUnder}`);
    const tally = await page.evaluate(() => ({
      score: document.querySelector('.run__score--tally')?.textContent ?? '',
      verdict: document.querySelector('.run__verdict')?.textContent ?? '',
      lit: document.querySelectorAll('.run__star.is-lit').length,
    }));
    check(Number(tally.score.replace(/\D/g, '')) === s.score, 'the cleared ceremony rolls the score to the sim’s total', `card="${tally.score}" sim=${s.score}`);
    check(tally.lit > 0 && tally.verdict.length > 0, 'the stars light and the verdict lands', `lit=${tally.lit} verdict="${tally.verdict}"`);
    // ── the stretch of the night that is not a board ──
    // a cleared board leads to what the node owed, then to the map, and the
    // map is the only place a road is chosen
    await tap('[data-act="primary"]'); // Take stock / The road on
    await page.waitForTimeout(200);
    s = await state();
    if (s.screen === 'draft') {
      // the card is the action: a tap anywhere on a card takes
      // it — no Take button to find — and the run walks on after the beat
      const perksBefore = s.perks.length;
      const picked = await page.evaluate(() => document.querySelector('.dr-card')?.getAttribute('data-perk'));
      check(await page.locator('.dr-card .k-btn').count() === 0, 'a draft card carries no button of its own');
      await tap('.dr-card');
      await page.waitForTimeout(500);
      s = await state();
      check(s.perks.length === perksBefore + 1 && s.perks[s.perks.length - 1] === picked, 'tapping a card takes that perk', `perks ${perksBefore} → ${s.perks.length} (${s.perks[s.perks.length - 1]}), picked ${picked}`);
    } else if (s.screen === 'find') {
      const before = s.scrap;
      const ownedBefore = s.owned.length;
      await tap('[data-act="primary"]');
      await page.waitForTimeout(200);
      s = await state();
      // a find hands over a paddle the player does not own, or pays scrap
      // for one they do. Either way it pays (a skipped draft's pay is the
      // walk's to prove, below, where every draft is skipped)
      check(s.scrap > before || s.owned.length > ownedBefore, 'a find pays before the map', `scrap ${before} → ${s.scrap}, owned ${ownedBefore} → ${s.owned.length}`);
    }
    check(s.screen === 'map', 'the map is what a cleared board leads to', `screen=${s.screen}`);

    // ── left on the map: between boards the night is a ledger,
    // and the loadout is a row on the map — what is chosen there is the next
    // board's. The map's way out leaves the night waiting on Tonight, and a
    // reload brings it back to the map.
    await tap('.ng-foot .k-row'); // Loadout
    await page.waitForTimeout(220);
    s = await state();
    check(s.screen === 'loadout', 'the map opens the loadout between boards', `screen=${s.screen}`);
    await tap('[data-act="primary"]'); // Done
    await page.waitForTimeout(200);
    s = await state();
    check(s.screen === 'map', 'and Done returns to the map', `screen=${s.screen}`);
    await tap('.k-nav__back'); // Tonight
    await page.waitForTimeout(220);
    s = await state();
    check(s.screen === 'tonight' && s.suspended && s.settled, 'the map\'s way out leaves the night waiting on Tonight', `screen=${s.screen} suspended=${s.suspended}`);
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.screen === 'title' && s.suspended && s.settled && s.survived === 1, 'a night left on the map survives a reload', `screen=${s.screen} survived=${s.survived}`);
    // the title's Continue goes straight back into the night
    await fromTitle(); // Continue
    s = await state();
    check(s.screen === 'map' && s.node === 0, 'and the title\'s Continue comes back to the map', `screen=${s.screen} node=${s.node}`);

    // tap a road, then walk it
    await tap('.rt-hit');
    await page.waitForTimeout(200);
    s = await state();
    check(s.screen === 'preview', 'tapping a road opens the node preview', `screen=${s.screen}`);
    await tap('[data-act="primary"]'); // Walk this road
    await page.waitForTimeout(300);
    s = await state();
    check(s.node === 1 && (s.phase === 'ready' || s.phase === 'playing') && s.screen === null, 'walking the road opens the night’s second board', `node=${s.node}/${s.nodes} board=${s.encounter} phase=${s.phase}`);

    // ── a night can be left mid-board and come back to ──────────────────
    // Leave for now from the pause sheet: the board stops where it is, the
    // tabs open over it and nothing ticks, and a reload rebuilds the board
    // from its input log tick for tick (`sim/replay.ts`, `rebuild`).
    await page.evaluate(() => __zb.setAuto(true));
    await page.waitForTimeout(1500);
    await page.evaluate(() => __zb.setAuto(false));
    await page.keyboard.press('KeyP');
    await page.waitForTimeout(120);
    s = await state();
    check(s.screen === 'pause' && s.tick > 0, 'the second board is paused mid-play', `tick=${s.tick} alive=${s.alive}`);
    await tap('[data-act="secondary"]'); // Leave for now
    await page.waitForTimeout(220);
    s = await state();
    const leftAt = s.tick;
    const leftScore = s.score;
    const leftAlive = s.alive;
    check(s.screen === 'tonight' && s.paused && s.suspended && !s.settled, 'Leave for now puts the night on Tonight, paused mid-board', `screen=${s.screen} tick=${leftAt}`);
    const heroText = (await page.locator('.sh-layer:last-child .tn').innerText()).replace(/\s+/g, ' ');
    check(/Continue/.test(heroText) && /Paused on board 2 of/.test(heroText), 'Tonight\'s card is the waiting night, with Continue under it', heroText);
    // the tabs over a waiting board: nothing ticks under them
    await page.click('.k-tabs__item:nth-child(3)'); // Contracts
    await page.waitForTimeout(300);
    await page.click('.k-tabs__item:nth-child(2)'); // the Camp
    await page.waitForTimeout(300);
    s = await state();
    check(s.tick === leftAt, 'a board left for now does not tick under the tabs', `${s.tick - leftAt} ticks`);
    // one night at a time: another would take the board and the run, so
    // Tonight's picker is shown and disabled while one waits, with the
    // reason under it
    await page.click('.k-tabs__item:nth-child(1)'); // Tonight
    await page.waitForTimeout(220);
    const pickerOff = await page.locator('.sh-layer:last-child .k-seg__item').first().isDisabled();
    check(pickerOff, 'the place and difficulty picker is disabled while a night is under way');
    const cards = await page.locator('.sh-layer:last-child .k-deck__card').count();
    check(cards === 1, 'and the deck is the waiting night alone: no other place to choose', `${cards} cards`);
    // the reload: the board comes back where it was left, on the pause sheet
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.screen === 'title' && s.suspended && s.node === 1 && s.tick === leftAt && s.score === leftScore && s.alive === leftAlive,
      'a reload rebuilds the board from its log, tick for tick',
      `screen=${s.screen} node=${s.node} tick=${s.tick} (was ${leftAt}) score=${s.score} (was ${leftScore}) alive=${s.alive} (was ${leftAlive})`);
    const titleBtn = await page.locator('.sh-layer:last-child [data-act="primary"]').innerText();
    const titleWhere = await page.locator('.sh-layer:last-child .start__where').innerText().catch(() => '');
    check(titleBtn === 'Continue' && /board 2 of/i.test(titleWhere), 'the title\'s one action is Continue, and it says where the night stands', `${titleBtn} · ${titleWhere}`);
    await fromTitle(); // Continue
    s = await state();
    check(s.screen === 'pause' && s.paused && s.tick === leftAt, 'Continue lands on the pause sheet, never mid-rally', `screen=${s.screen} tick=${s.tick}`);
    await tap('[data-act="primary"]'); // Resume
    await page.waitForTimeout(500);
    s = await state();
    check(!s.paused && s.screen === null && s.tick > leftAt && s.node === 1, 'Resume carries on where the night left off', `tick ${leftAt} → ${s.tick}`);

    // ── a whole night, start to dawn, through the real screens ──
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
      // Filled button because there is no default choice (docs/screens/draft.md).
      //
      // Drafts are skipped, deliberately: skipping banks scrap every time,
      // which makes "the night is folded into the profile" a fact of the
      // walk rather than of which rows this seed's drafts happen to offer.
      // Taking is covered above, at the first owed screen, and in
      // test/perks.test.ts.
      if (s.screen === 'map') await tap('.rt-hit');
      else if (s.screen === 'draft') await tap('.dr__foot .k-btn');
      else await tap('[data-act="primary"]');
      await page.waitForTimeout(260);
    }
    // the first board was played by the checks above, so this walk finished
    // the rest — what has to be true is that every one was survived
    check(
      s.screen === 'dawn' && s.survived === s.nodes && s.node === s.nodes - 1,
      'a whole night is playable start to dawn',
      `screen=${s.screen} survived=${s.survived}/${s.nodes} perks=${(s.perks ?? []).join(',') || 'none'} scrap=${s.scrap}`,
    );
    await page.evaluate(() => __zb.hold(false));

    // ── the day breaks behind the dawn screen (`render.ceremony.dawn`):
    // the clock sweeps to morning in real time — exactly the kind of claim
    // a still can never prove, which is why it is asserted here
    const dawnHour = s.hour;
    await page.waitForTimeout(2500);
    s = await state();
    check(s.hour - dawnHour > 0.5, 'the day breaks behind the dawn screen', `hour ${dawnHour.toFixed(2)} → ${s.hour.toFixed(2)}`);

    // the frame rate is measured while the street is still drawn — after the
    // reloads below there is only a title screen, which draws nothing. The
    // dawn screen is up over it here, and under a screen the loop draws at
    // most `perf.menuFps`, so the bar is five sixths of the
    // cap that applies and not of the play cap
    const perf = await page.evaluate(() => ({ ...__zb.perf(), under: __zb.state().screen !== null, caps: __zb.CONFIG.render.perf }));
    const cap = perf.under ? perf.caps.menuFps : perf.caps.fps;
    check(perf.fps > cap * 5 / 6, 'frame rate on this machine', JSON.stringify({ ...perf, caps: undefined, cap }));
    check(errors.length === 0 && !s.err, 'no page errors while a night was played', errors.join(' | '));

    // ── the profile outlives the tab ───────────────────────────────────
    const banked = s.banked;
    const nights = s.nights;
    check(banked > 0 && nights === 1, 'the night is folded into the profile', `scrap=${banked} nights=${nights} best=${s.best}`);
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.banked === banked && s.nights === nights && s.best > 0, 'and it is still there after a reload', `scrap=${s.banked} nights=${s.nights} best=${s.best}`);

    // ── the paddles: earned by the night, equipped on the shelf, remembered ──
    // A whole night reaches 03:00, which opens the Blade, and the Net was
    // found on the road; the Barrier's hundred and fifty is a second night's
    // work. Equip one through the real screens and reload.
    check(s.paddles.includes('blade') && s.paddles.includes('net'), 'a night to dawn earns the Blade, and the road hands over the Net', `open: ${s.paddles.join(',')}`);
    await fromTitle(); // Play → Tonight
    await page.waitForTimeout(250);
    await page.click('.k-tabs__item:nth-child(2)'); // the Camp
    await page.waitForTimeout(200);
    // ── the Camp's pages: a tile in Gear opens the row's page, and the
    // page's one button equips. The Camp under it redraws on the part it was
    // left on, so Gear shows the change when the player backs out.
    await page.click('.sh-layer:last-child .k-seg__item:nth-child(2)'); // Gear
    await page.waitForTimeout(200);
    await page.locator('.sh-layer:last-child .k-tile', { hasText: 'The Blade' }).click();
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'shield-blade' && s.equipped === 'cordon', 'tapping a shield in Gear opens its page', `screen=${s.screen}`);
    // only what differs: the Blade moves four of the Cordon's numbers —
    // width, the angle off the edge, the gain per catch and its weight — and
    // the page draws those and one line for the rest
    const bars = await page.locator('.sh-layer:last-child .it-stat').count();
    check(bars === 4, 'the page shows the rows that differ from the Cordon as paired bars, and only those', `${bars} stats`);
    await tap('[data-act="primary"]'); // Equip
    await page.waitForTimeout(250);
    s = await state();
    check(s.equipped === 'blade' && s.screen === 'shield-blade', 'its one button equips it, on the page', `equipped=${s.equipped} screen=${s.screen}`);
    const footText = await page.locator('.sh-layer:last-child .it-foot .k-btn').innerText();
    check(footText === 'Equipped', 'and the page now says so', footText);
    await tap('.k-nav__back'); // → the Camp, on Gear
    await page.waitForTimeout(200);
    s = await state();
    const bladeNote = await page.locator('.sh-layer:last-child .k-tile', { hasText: 'The Blade' }).locator('.k-tile__note').innerText();
    check(s.screen === 'camp' && bladeNote === 'Equipped', 'the Camp beneath was redrawn with the change, on the part it was left on', `screen=${s.screen} note="${bladeNote}"`);
    await page.click('.k-tabs__item:nth-child(1)'); // Tonight
    await page.waitForTimeout(200);
    await tap('[data-act="primary"]'); // Play → loadout
    await page.waitForTimeout(250);
    // the strip's second slot is the shield's (survivor, shield, bag, ball)
    const slot = await page.locator('.sh-layer:last-child .k-slots .k-slot:nth-child(2)').innerText();
    check(slot.includes('The Blade'), 'the loadout\'s shield slot names it', slot.replace(/\s+/g, ' '));
    await tap('[data-act="primary"]'); // Into the night
    await page.waitForTimeout(250);
    s = await state();
    check(s.paddle === 'blade' && s.screen === null, 'and the board is played on it', `paddle=${s.paddle}`);
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.equipped === 'blade' && s.paddles.includes('net'), 'the choice and the unlocks survive a reload', `equipped=${s.equipped} open=${s.paddles.join(',')}`);

    // ── a priced row: scrap buys it on the shelf, and buying is not equipping ──
    // The night banked nowhere near the price, so the save is given the scrap
    // by hand — the profile is the one thing a harness may write, since a
    // player's disk can say anything and `read` has to take it
    const cost = await page.evaluate(() => __zb.CONFIG.paddles.ram.cost);
    await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('zb.profile')); p.scrap = 500; localStorage.setItem('zb.profile', JSON.stringify(p)); });
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    // a night is waiting, so the title's one action is Continue, which goes
    // straight back to the board's pause sheet; Leave for now is the way to
    // the tabs with it still waiting
    await fromTitle(); // Continue → the pause sheet
    // the pause is put away by Resume, a drag or Escape, never by a thumb
    // landing on the board behind it
    await page.mouse.click(200, 90);
    await page.waitForTimeout(300);
    s = await state();
    check(s.screen === 'pause' && s.paused, 'a tap on the board behind the pause leaves it paused', `screen=${s.screen} paused=${s.paused}`);
    await tap('[data-act="secondary"]'); // Leave for now → Tonight
    await page.waitForTimeout(250);
    await page.click('.k-tabs__item:nth-child(2)'); // the Camp
    await page.waitForTimeout(200);
    await page.click('.sh-layer:last-child .k-seg__item:nth-child(3)'); // the Shop: not yours yet
    await page.waitForTimeout(200);
    await page.locator('.sh-layer:last-child .k-tile', { hasText: 'The Ram' }).click(); // its page
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'shield-ram', 'a priced shield opens its page', `screen=${s.screen}`);
    // buying asks first: Buy opens the sheet and spends nothing;
    // Not now keeps the scrap; the sheet's own Buy is what spends
    await tap('[data-act="primary"]'); // Buy · ⬡ 500 → the sheet
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'buy' && !s.owned.includes('ram') && s.banked === 500, 'Buy opens the sheet and spends nothing yet', `screen=${s.screen} scrap=${s.banked}`);
    await tap('[data-act="secondary"]'); // Not now
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'shield-ram' && !s.owned.includes('ram') && s.banked === 500, 'Not now keeps the scrap and the page', `screen=${s.screen} scrap=${s.banked}`);
    // ── a sheet is put away every way it says, in real time: a drag past its
    //    line (a short one springs back), Escape, a tap outside. It leaves the
    //    way it came, and nothing of it is left once it has ──
    const dragSheet = async (px) => {
      const b = await page.locator('.sh-layer:last-child .k-sheet__head').boundingBox();
      const x = b.x + b.width / 2;
      const y = b.y + 30;
      await page.mouse.move(x, y);
      await page.mouse.down();
      for (let i = 1; i <= 10; i++) { await page.mouse.move(x, y + (px * i) / 10); await page.waitForTimeout(16); }
      // held still, so the release is read by where it is, not by a flick
      await page.waitForTimeout(140);
      await page.mouse.up();
    };
    const gone = () => page.evaluate(() => document.querySelectorAll('.sh-gone').length);
    await tap('[data-act="primary"]'); // Buy → the sheet
    await page.waitForTimeout(400);
    await dragSheet(40);
    await page.waitForTimeout(400);
    s = await state();
    check(s.screen === 'buy', 'a short drag on a sheet springs it back', `screen=${s.screen}`);
    await dragSheet(420);
    const going = await gone();
    await page.waitForTimeout(450);
    s = await state();
    const left = await gone();
    check(s.screen === 'shield-ram' && going === 1 && left === 0 && s.banked === 500,
      'a sheet dragged past its line goes the way it came, spends nothing, and leaves nothing behind',
      `screen=${s.screen} going=${going} after=${left} scrap=${s.banked}`);
    await tap('[data-act="primary"]'); // Buy → the sheet
    await page.waitForTimeout(400);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(400);
    s = await state();
    check(s.screen === 'shield-ram' && s.banked === 500, 'Escape puts a sheet away', `screen=${s.screen} scrap=${s.banked}`);
    await tap('[data-act="primary"]'); // Buy → the sheet
    await page.waitForTimeout(400);
    await page.mouse.click(200, 12); // above it
    await page.waitForTimeout(400);
    s = await state();
    check(s.screen === 'shield-ram' && s.banked === 500, 'a tap outside a sheet puts it away', `screen=${s.screen} scrap=${s.banked}`);
    await tap('[data-act="primary"]'); // Buy → the sheet again
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]'); // Buy for ⬡ 500
    await page.waitForTimeout(250);
    s = await state();
    check(s.owned.includes('ram') && s.banked === 500 - cost, 'the sheet’s Buy spends the scrap on the Ram', `owned=${s.owned.join(',')} scrap=${s.banked}`);
    check(s.equipped === 'blade' && s.screen === 'shield-ram', 'buying is not equipping, and the page stays', `equipped=${s.equipped} screen=${s.screen}`);
    await tap('[data-act="primary"]'); // Equip
    await page.waitForTimeout(250);
    s = await state();
    check(s.equipped === 'ram', 'the same button now equips it', `equipped=${s.equipped}`);
    await tap('.k-nav__back');
    await page.waitForTimeout(200);

    // ── give up the night, from Tonight, behind its confirm ──
    // The night begun on the Blade above is still waiting under these tabs;
    // the Ram just equipped is the next board's, and the board under way
    // keeps the row it opened with. Giving up asks first, Keep it keeps it,
    // and the confirm ends the night as walking away — and leaves nothing
    // on the disk to come back to.
    await page.click('.k-tabs__item:nth-child(1)'); // Tonight
    await page.waitForTimeout(200);
    s = await state();
    check(s.suspended && s.paddle === 'blade' && s.equipped === 'ram', 'the board under way keeps its row; the shelf\'s pick is the next board\'s', `paddle=${s.paddle} equipped=${s.equipped}`);
    await page.locator('.sh-layer:last-child .k-btn--destructive').click(); // Give up the night
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'giveup' && s.suspended, 'giving up asks first', `screen=${s.screen}`);
    await tap('[data-act="secondary"]'); // Keep it
    await page.waitForTimeout(220);
    s = await state();
    check(s.screen === 'tonight' && s.suspended, 'Keep it keeps it', `screen=${s.screen}`);
    await page.locator('.sh-layer:last-child .k-btn--destructive').click();
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]'); // Give up the night, confirmed
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'over' && s.outcome === 'left' && !s.suspended, 'the confirm ends the night as walking away', `screen=${s.screen} outcome=${s.outcome}`);
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.screen === 'title' && !s.suspended && !s.running, 'and nothing is left to come back to', `suspended=${s.suspended} running=${s.running}`);

    // ── the picker chooses a campaign, and the board follows: choosing a
    // place re-dresses the board behind the page, without a redraw. Both
    // states are a correct-looking still; only the transition can be wrong.
    // A new player's ladder has to be checked on a new player's save: this
    // run has reached a dawn by now, which opens the Park and Medium.
    // A first tap is a ball: a player who has never finished a night, on a
    // plain boot, goes from the title straight into the Street's first board
    // on Easy. Asked of an unshaped boot, since a shaped URL lands on Tonight
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${server.url}/`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(400);
    const firstLine = await page.locator('.sh-layer:last-child .start__tag').innerText();
    check(/Drag/.test(firstLine) && /Tap/.test(firstLine), 'a first launch says how to play in one line', firstLine);
    await fromTitle(); // Play
    s = await state();
    check(s.screen === null && s.place === 'street' && s.tier === 'easy' && s.node === 0 && (s.phase === 'ready' || s.phase === 'playing'),
      'and its Play is a ball: the first board of the Street, on Easy', `screen=${s.screen} ${s.place}/${s.tier} node=${s.node} phase=${s.phase}`);
    await page.evaluate(() => localStorage.clear());
    await page.goto(`${server.url}/?seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(400);
    await fromTitle(); // Play → Tonight
    await page.waitForTimeout(300);
    s = await state();
    check(s.place === 'illuminati' && s.tier === 'easy', 'a new player opens on the Illuminati, the free game, on Easy', `${s.place}/${s.tier}`);
    // the deck is the free place first, then the table's (`placeOrder`):
    // the Street is second and the Park third
    const parkCard = page.locator('.sh-layer:last-child .k-deck__card:nth-child(3)');
    check(await parkCard.evaluate((el) => el.classList.contains('is-shut')), 'the Park is shut until the Street is beaten');
    // the ladder is a route's: a siege has one difficulty and no picker.
    // A tap on a neighbour brings it to the middle, which chooses it
    await page.click('.sh-layer:last-child .k-deck__card:nth-child(2)'); // the Street, a neighbour of the Lodge
    await page.waitForTimeout(1100);
    s = await state();
    check(s.place === 'street' && s.tier === 'easy', 'the Street is open from the start, on Easy', `${s.place}/${s.tier}`);
    const mediumOff = await page.locator('.sh-layer:last-child .k-seg__item').nth(1).isDisabled();
    check(mediumOff, 'Medium is shut until Easy is beaten');
    // …and the one that is open is the one they can press
    const easyOn = await page.locator('.sh-layer:last-child .k-seg__item').first().isEnabled();
    check(easyOn, 'Easy is open from the start');

    // ── and then they beat it, and the ladder opens: only a real browser
    // shows that `recordNight`'s answer reaches the disk and the next boot
    // reads it back. `?node=6` opens on the last board, so one cleared board
    // is a dawn, which on a fresh save opens two things at once. A shaped
    // run banks nothing (`bankNight`), so `?keep` says write it down anyway.
    // A plain Sentry (`?role=`): the proof is the ladder, and a trait in the
    // bag reseeds the crowd, which can flip the one board it rides on.
    await page.goto(`${server.url}/?node=6&play=1&keep&place=street&role=sentry`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.evaluate(() => __zb.hold(true));
    await page.evaluate((n) => { for (let i = 0; i < n && (__zb.sim.phase === 'ready' || __zb.sim.phase === 'playing'); i += 30) __zb.step(30); }, 120 * 300);
    await page.evaluate(() => __zb.hold(false));
    await page.waitForTimeout(3000);
    s = await state();
    check(s.screen === 'dawn' && s.outcome === 'dawn', 'the last board of a campaign is a Dawn', `screen=${s.screen} outcome=${s.outcome}`);
    check(JSON.stringify(s.opened) === JSON.stringify([{ place: 'street', tier: 'medium' }, { place: 'park' }]),
      'and beating it on Easy opens the next difficulty AND the next place', JSON.stringify(s.opened));

    // the reload is the point: progress that only lives in memory is not
    // progress, and the ladder has to be open to the next boot
    await page.goto(`${server.url}/`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(500);
    await fromTitle(); // Play → Tonight
    await page.waitForTimeout(400);
    // by its dot: the Street may already be in the middle here, and a tap on
    // the card in the middle opens the place's page rather than choosing it
    await page.click('.sh-layer:last-child .k-deck__dot:nth-child(2)'); // the Street, whose ladder this is
    await page.waitForTimeout(1100);
    const parkOpen = await page.locator('.sh-layer:last-child .k-deck__card:nth-child(3)')
      .evaluate((el) => !el.classList.contains('is-shut'));
    check(parkOpen, '…and after a reload the Park is open on Tonight');
    const mediumNowOn = await page.locator('.sh-layer:last-child .k-seg__item').nth(1).isEnabled();
    check(mediumNowOn, '…and Medium can be chosen');
    // clear it again so the stretch below starts where it expects to
    await page.evaluate(() => localStorage.clear());

    // ?unlock opens the chain, and then the picker really does move the board
    await page.goto(`${server.url}/?seed=7&unlock`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(400);
    await fromTitle(); // Play → Tonight
    await page.waitForTimeout(300);
    await page.click('.sh-layer:last-child .k-deck__dot:nth-child(3)'); // the Park
    await page.waitForTimeout(1100);
    s = await state();
    check(s.place === 'park' && s.screen === 'tonight', 'choosing a place remakes the night behind the page', `${s.place} screen=${s.screen}`);
    // …and it does not flash the street: a replacement carries no enter
    // class, since a fade carries the ground the scrim is painted on and
    // would bring the board up to full brightness for its 0.18 s. Only an
    // arrival over the bare board fades. Stills-blind by construction.
    const enter = await page.evaluate(() =>
      [...document.querySelectorAll('.sh-layer')].map((l) => [...l.classList].filter((c) => c.startsWith('sh-layer--'))).flat());
    check(!enter.includes('sh-layer--fade'), 'and it does not fade the scrim up over the live board', `classes ${enter.join(' ') || 'none'}`);
    check(s.encounter !== undefined && s.hour >= 22.9 && s.hour <= 23.2, "…dressed for the Park's own first hour", `hour=${s.hour}`);
    const easyLeft = s.left;
    await page.locator('.sh-layer:last-child .k-seg__item').nth(2).click(); // Hard
    await page.waitForTimeout(500);
    s = await state();
    check(s.tier === 'hard' && s.place === 'park', 'and choosing a difficulty remakes it again', `${s.place}/${s.tier}`);
    // the board behind it is the one the tier bought: Hard streams, so the
    // first level of the Park holds far more than its Easy one does — stated
    // against Easy, not a number, which would be a fact about one tuning
    check(s.left > easyLeft * 3, 'the board behind the card is the difficulty that was chosen', `${easyLeft} on Easy → ${s.left} on Hard`);

    // The disk is already clean for the corrupt-save boot below: this
    // stretch cleared it and then ran on `?seed=` and `?unlock`, both of
    // which are shaped, so nothing since has been written down.

    // ── the Relief drives, in real time. `?role=relief&held` is a
    // Relief that holds every board: the shield plays itself with nobody
    // touching the screen — a serve with no tap is the proof — and the
    // thumb outranks it: a drag takes the shield, lifting it hands it
    // back after the grace. Only a real-time harness can see any of this.
    await page.goto(`${server.url}/?seed=7&role=relief&held&play&place=street`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(400);
    s = await state();
    check(s.screen === null && s.role === 'relief' && s.watch === 'relief' && s.driving, 'a Relief board opens with the unit holding the watch', `screen=${s.screen} role=${s.role} watch=${s.watch} driving=${s.driving}`);
    await page.waitForTimeout(2500);
    s = await state();
    check(s.phase === 'playing' && s.tick > 120, 'the unit serves and plays with nobody touching the screen', `phase=${s.phase} tick=${s.tick}`);
    await touchDrag(page, 215, 720, 150, 720, 10);
    s = await state();
    check(!s.driving && s.watch === 'relief', 'a drag takes the shield off the unit', `driving=${s.driving}`);
    await page.waitForTimeout(1500);
    s = await state();
    check(s.driving, 'and lifting the thumb hands it back', `driving=${s.driving}`);
    // A mouse steers by hovering, so its hand is on while it is over the
    // board and moving: a click takes the shield, a parked mouse hands it
    // back after the grace, moving it takes it again, and taking it off
    // the board hands it back at once
    await page.mouse.move(215, 700);
    await page.mouse.down();
    await page.mouse.up();
    await page.mouse.move(240, 700);
    s = await state();
    check(!s.driving, 'a click takes the shield off the unit', `driving=${s.driving}`);
    await page.waitForTimeout(1500);
    s = await state();
    check(s.driving, 'a parked mouse hands it back', `driving=${s.driving}`);
    await page.mouse.move(200, 690);
    await page.waitForTimeout(60);
    s = await state();
    check(!s.driving, 'moving the mouse takes it again', `driving=${s.driving}`);
    await page.evaluate(() => document.getElementById('scene').dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })));
    s = await state();
    check(s.driving, 'and taking the mouse off the board hands it back at once', `driving=${s.driving}`);
    // …and losing the window's focus does not pause a board the unit holds
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(60);
    s = await state();
    check(!s.paused && s.screen === null, 'the unit keeps the watch through a blur', `paused=${s.paused} screen=${s.screen}`);
    // …and the Sentry on the same URL holds nothing: no unit, no watch
    await page.goto(`${server.url}/?seed=7&role=sentry&held&play`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(300);
    s = await state();
    check(s.watch === 'hand' && !s.driving, 'the watch is the Relief\'s alone', `watch=${s.watch} driving=${s.driving}`);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(60);
    s = await state();
    check(s.paused, 'and a blur still pauses a board the thumb holds', `paused=${s.paused}`);
    // …unless the player has turned the pause off (W21, `Settings.pauseOnLeave`)
    await page.evaluate(() => localStorage.setItem('zb.settings', JSON.stringify({ pauseOnLeave: false })));
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(300);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForTimeout(60);
    s = await state();
    check(!s.paused && s.screen === null, 'with the pause turned off, leaving does not pause', `paused=${s.paused} screen=${s.screen}`);
    // and the switch itself is on the Settings tab: throwing it writes the record
    await page.goto(`${server.url}/?seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await fromTitle(); // Play → Tonight
    await page.waitForTimeout(250);
    await page.click('.k-tabs__item:nth-child(4)'); // Settings
    await page.waitForTimeout(200);
    // …on the Game page off it
    await page.locator('.sh-layer:last-child .k-row', { hasText: 'Game' }).first().click();
    await page.waitForTimeout(220);
    const switches = await page.locator('.sh-layer:last-child .k-switch').count();
    check(switches >= 2, 'the Game page carries the game\'s switches', `${switches} switches`);
    const pauseBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.settings') ?? '{}').pauseOnLeave);
    await page.locator('.sh-layer:last-child .k-switch').first().click();
    await page.waitForTimeout(200);
    const pauseAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.settings') ?? '{}').pauseOnLeave);
    check(pauseBefore === false && pauseAfter === true, 'throwing a switch writes the record', `${pauseBefore} → ${pauseAfter}`);
    // …and the page stays under the thumb: redrawing the tab would unwind
    // this page out from under it (`onSettings`'s stack)
    s = await state();
    check(s.screen === 'settings-game', 'and the page it was thrown on stays', `screen=${s.screen}`);
    await page.evaluate(() => localStorage.removeItem('zb.settings'));

    // ── starting over: Settings → Account → Start over ───────────────────
    // "As if we are a new user" is a claim about the whole app and the whole
    // disk — the profile, the night, the legacy best key that `load()` folds
    // in when there is no profile, and every number the app derives from
    // them — so it is proved here and not in a unit test. A seeded profile
    // gives the reset something to take.
    await page.evaluate(() => {
      localStorage.setItem('zb.profile', JSON.stringify({ v: 3, scrap: 4200, owned: ['ember', 'net'], dawns: 3, cleared: { street: 1 }, stats: { nights: 9, best: 15_000 } }));
      localStorage.setItem('zb.best', '12345');
      localStorage.setItem('zb.settings', JSON.stringify({ pauseOnLeave: false, shake: false, drag: 'heavy', frameRate: 'display', quality: 'phone' }));
    });
    await page.goto(`${server.url}/?seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await fromTitle(); // Play → Tonight
    await page.waitForTimeout(250);
    s = await state();
    check(s.banked === 4200 && s.owned.includes('ember') && s.nights === 9, 'a played profile to start over from', `scrap=${s.banked} owned=${s.owned.join(',')} nights=${s.nights}`);
    await page.click('.k-tabs__item:nth-child(4)'); // Settings
    await page.waitForTimeout(200);
    await page.locator('.sh-layer:last-child .k-row', { hasText: 'Account' }).first().click();
    await page.waitForTimeout(220);
    s = await state();
    check(s.screen === 'account', 'Settings opens the account page', `screen=${s.screen}`);
    // it asks first, and the way out keeps everything
    await page.locator('.sh-layer:last-child .k-btn--destructive').first().click();
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'startover', 'Start over asks first', `screen=${s.screen}`);
    await tap('[data-act="secondary"]'); // Keep my progress
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'account' && s.banked === 4200, 'Keep my progress keeps it', `screen=${s.screen} scrap=${s.banked}`);
    // …and the Destructive one does it
    await page.locator('.sh-layer:last-child .k-btn--destructive').first().click();
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]'); // Start over
    await page.waitForTimeout(500);
    s = await state();
    check(s.screen === 'tonight' && s.banked === 0 && s.owned.length === 0 && s.nights === 0 && s.cleared.every((on) => !on),
      'starting over empties the profile and lands on Tonight', `screen=${s.screen} scrap=${s.banked} owned=${s.owned.join(',')} nights=${s.nights}`);
    const reset = await page.evaluate(() => ({
      profile: JSON.parse(localStorage.getItem('zb.profile') ?? '{}'),
      best: localStorage.getItem('zb.best'),
      run: localStorage.getItem('zb.run'),
      settings: JSON.parse(localStorage.getItem('zb.settings') ?? '{}'),
    }));
    check(reset.profile.scrap === 0 && (reset.profile.owned ?? []).length === 0 && reset.profile.dawns === 0,
      'the profile on the disk is a new player\'s', JSON.stringify(reset.profile).slice(0, 64));
    check(reset.best === null && reset.run === null, 'the legacy best and the saved night go with it', `best=${reset.best} run=${reset.run}`);
    check(reset.settings.drag === 'heavy' && reset.settings.quality === 'phone', 'and the settings are kept', JSON.stringify(reset.settings));
    // a reload is the test that nothing comes back — the legacy key would
    // hand the "new" player their old best on the very next boot
    await page.reload();
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.banked === 0 && !s.suspended, 'and a reload brings nothing back', `scrap=${s.banked} suspended=${s.suspended}`);
    await page.evaluate(() => localStorage.removeItem('zb.settings'));

    await page.goto(`${server.url}/?seed=7&keep`);
    await page.waitForFunction(() => window.__zb !== undefined);

    // ── ?unlock must not be able to touch the player's save ──
    // Its whole safety is that `app/save.ts` is the only door to storage — a
    // claim about a whole session of destructive things.
    //
    // The records are seeded at document start by an init script, not from a
    // live page: a page with the game running legitimately clears an
    // unreadable `zb.run` on its way out (`persist()` → `clearRun()`), which
    // would eat the fixture before the unlocked session began.
    //
    // An unreadable run is the fixture on purpose: a normal boot deletes it,
    // so a sandbox that leaves it alone has its guard on the `clearRun` path
    // and not just the `saveRun` one.
    const KEPT = {
      'zb.profile': JSON.stringify({
        v: 4, scrap: 77, owned: ['frost'], paddle: 'cordon', ball: 'frost', survivor: 'sentry',
        deepest: 2, nests: 0, dawns: 0, cards: {}, held: {}, contracts: {}, claimed: [],
        stats: {
          nights: 3, boards: 9, kills: 120, killsBy: { walker: 80, runner: 30, brute: 10 },
          breaches: 4, best: 4200, perfect: 1, drops: { multi: 2, pierce: 1, blast: 0 },
          hits: 300, ballsLost: 5, ticks: 9000, recent: [4200], days: 3, firstDay: 20260910, overruns: [1, 0, 0],
        },
        daily: { day: 0, score: 0 },
      }),
      'zb.run': JSON.stringify({ not: 'a readable run' }),
      'zb.settings': JSON.stringify({ pauseOnLeave: false }),
    };
    const records = () => page.evaluate((keys) => keys.map((k) => localStorage.getItem(k)), Object.keys(KEPT));
    await ctx.addInitScript((kept) => {
      // once, and the flag is what makes it once: an init script stays armed
      // for the whole context, so every later navigation in this harness —
      // the corrupt-save case below included — has to see what the app left
      // rather than a fresh fixture. The flag is never cleared.
      if (localStorage.getItem('zb.seeded')) return;
      for (const [k, v] of Object.entries(kept)) localStorage.setItem(k, v);
      localStorage.setItem('zb.seeded', '1');
    }, KEPT);

    // …on the Street: a siege is never beaten, so its three bits stay clear
    await page.goto(`${server.url}/?unlock&place=street`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(400);
    s = await state();
    check(s.banked === 19999 && s.cleared.every(Boolean), '?unlock boots on an unlocked profile, every difficulty beaten', `scrap=${s.banked} cleared=${s.cleared}`);
    check(!s.suspended, '…and it does not see the player\'s waiting night', `suspended=${s.suspended}`);
    check((await records()).join('') === Object.values(KEPT).join(''), '…and BOOTING under it changed nothing on the disk');

    // now do the damage: claim, buy, equip, throw a switch, begin a night
    await fromTitle(); // Play → Tonight
    await page.waitForTimeout(250);
    // the dot and the take: a contract done and not taken marks
    // the tab, and taking it pays — the one interaction the hub is for
    const dots = await page.locator('.sh-layer:last-child .k-tabs__dot').count();
    check(dots === 1, 'a contract waiting to be taken puts a dot on the Contracts tab', `${dots} dots`);
    await page.click('.k-tabs__item:nth-child(3)'); // Contracts
    await page.waitForTimeout(250);
    const owedBefore = (await state()).banked;
    await page.locator('.sh-layer:last-child .k-btn').first().click(); // claim one
    await page.waitForTimeout(250);
    const owedAfter = (await state()).banked;
    check(owedAfter > owedBefore, 'taking a finished contract pays', `${owedBefore} → ${owedAfter}`);
    await page.click('.k-tabs__item:nth-child(2)'); // the Camp
    await page.waitForTimeout(300);
    await page.click('.sh-layer:last-child .k-seg__item:nth-child(2)'); // Gear: unlocked, every row is yours
    await page.waitForTimeout(200);
    await page.locator('.sh-layer:last-child .k-tile:has-text("The Ram")').first().click();
    await page.waitForTimeout(400);
    await page.locator('.sh-layer:last-child .k-btn').first().click(); // take it in
    await page.waitForTimeout(400);
    await tap('.k-nav__back');
    await page.waitForTimeout(250);
    await page.click('.k-tabs__item:nth-child(4)'); // Settings
    await page.waitForTimeout(250);
    await page.locator('.sh-layer:last-child .k-row', { hasText: 'Game' }).first().click();
    await page.waitForTimeout(250);
    await page.locator('.sh-layer:last-child .k-switch').first().click();
    await page.waitForTimeout(250);
    // scoped to the top layer: a tab tapped from a pushed page unwinds the
    // stack (the app's rule), but the covered page keeps its own bar in the
    // DOM — an unscoped selector finds that one first, and it is inert
    await page.locator('.sh-layer:last-child .k-tabs__item:nth-child(1)').click(); // Tonight
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]'); // the loadout
    await page.waitForTimeout(300);
    // Into the night: the run begins here, which is the moment `persist()`
    // writes it down — the write this switch has to be unable to make
    await tap('[data-act="primary"]');
    await page.waitForTimeout(1200);
    s = await state();
    check(s.begun && s.running, '…and a night under it plays normally', `begun=${s.begun} running=${s.running}`);

    const now = await records();
    const names = Object.keys(KEPT);
    for (let i = 0; i < names.length; i++) {
      check(now[i] === KEPT[names[i]], `${names[i]} survives an unlocked session untouched`,
        now[i] === KEPT[names[i]] ? '' : `was ${String(KEPT[names[i]]).slice(0, 44)} … now ${String(now[i]).slice(0, 44)}`);
    }
    // …and a normal boot still finds the player's own profile exactly as it was
    await page.goto(`${server.url}/`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(300);
    s = await state();
    check(s.banked === 77 && s.owned.join() === 'frost', 'and a normal boot still finds the player\'s own profile', `scrap=${s.banked} owned=${s.owned.join()}`);
    await page.evaluate(() => { localStorage.removeItem('zb.run'); localStorage.removeItem('zb.settings'); });

    // ── the free game: `?free` boots the free side and writes nothing —
    // the player's own profile, read once and sealed, the way
    // `?unlock` seals its unlocked one. The disk says full (the web
    // store's answer, written by the boot above) and must still say so
    const fullBefore = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.profile') ?? '{}').full);
    check(fullBefore === true, 'the web store says full, and the disk says so', `full=${fullBefore}`);
    await page.goto(`${server.url}/?free`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await fromTitle();
    await page.waitForTimeout(250);
    s = await state();
    check(s.screen === 'tonight', '`?free` boots to Tonight like any other boot', `screen=${s.screen}`);
    await page.click('.k-tabs__item:nth-child(2)'); // the Camp
    await page.waitForTimeout(250);
    const gated = await page.evaluate(() => document.querySelector('.sh-layer:last-child .bt-gate') !== null);
    check(gated, 'the Camp is behind the gate on the free side');
    const fullAfter = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.profile') ?? '{}').full);
    check(fullAfter === true, '…and the disk still says full: a dev switch writes nothing', `full=${fullAfter}`);

    // ── the siege note (`meta/siege.ts`): a siege the tab
    // closed on is a run that ended where it stood, banked at the next
    // boot and its note cleared. Only a whole app across a reload can say so
    await page.goto(`${server.url}/?place=illuminati&play=1&keep`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.evaluate(() => __zb.hold(true));
    await page.evaluate(() => __zb.setAuto(true));
    // the reference plays until the second wave walks on, which writes the note
    await page.evaluate((n) => { for (let i = 0; i < n && __zb.state().wave < 1 && (__zb.sim.phase === 'ready' || __zb.sim.phase === 'playing'); i += 60) __zb.step(60); }, 120 * 300);
    s = await state();
    check(s.siege === true && s.wave >= 1, 'the reference reaches a siege\'s second wave', `siege=${s.siege} wave=${s.wave} phase=${s.phase}`);
    const note = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.siege') ?? 'null'));
    check(note !== null && note.wave >= 1 && note.score > 0, 'the wave wrote the note down', JSON.stringify(note));
    await page.evaluate(() => __zb.hold(false));
    await page.goto(`${server.url}/`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.waitForTimeout(300);
    const folded = await page.evaluate(() => ({ note: localStorage.getItem('zb.siege'), siege: JSON.parse(localStorage.getItem('zb.profile') ?? '{}').siege }));
    check(folded.note === null && !!folded.siege && folded.siege.best >= (note?.score ?? 1) && folded.siege.runs >= 1,
      'the next boot banks it as a run that ended where it stood, and clears the note', JSON.stringify(folded));

    // ── the roguelike: a night opened on the kit's ball, switched on the
    // shield from the HUD while it waits, a night given up — which is falling
    // — and the fallen met the next night. The stash is settled only when a
    // night is banked, a ball is spent only by being lost, and the bag goes
    // with the fallen: all things only a whole app across its own screens
    // can say together
    // in a context of its own: nothing an earlier stretch left on the disk
    // or in memory may reach it
    {
    const rctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
    await seedGames(rctx);
    const page = await rctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    const state = () => page.evaluate(() => __zb.state());
    const tap = (sel) => page.click(`.sh-layer:last-child ${sel}`);
    const fromTitle = async () => {
      await tap('[data-act="primary"]');
      await page.waitForFunction(() => __zb.state().screen !== 'title', null, { timeout: 5000 });
      await page.waitForTimeout(150);
    };
    await page.goto(`${server.url}/?place=street`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.evaluate(() => localStorage.setItem('zb.profile', JSON.stringify({
      v: 4, full: true, scrap: 100, owned: ['frost'], granted: ['frost'], stock: { frost: 3 }, pack: { frost: 2 }, stats: { nights: 5 },
    })));
    await page.goto(`${server.url}/?place=street&keep&seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await fromTitle();
    await page.locator('.sh-layer:last-child .k-btn').filter({ hasText: 'Play' }).first().click();
    await page.waitForTimeout(250);
    s = await state();
    // an old save's two Frosts: the first is the ball the night opens with,
    // the second the satchel's one
    check(s.screen === 'loadout' && s.carried.frost === 2, 'the night takes the kit, the ball it opens with and the bag, as far as the stash holds them', `screen=${s.screen} carried=${JSON.stringify(s.carried)}`);
    await tap('[data-act="primary"]'); // Into the night
    await page.waitForTimeout(300);
    s = await state();
    check(s.ball === 'frost' && s.screen === null, 'the first board opens on the kit\'s ball', `ball=${s.ball} screen=${s.screen}`);
    // the ball waits on the shield: the HUD's ball is live, and a tap on it
    // switches to the next the bag holds — the Standard, with only Frosts
    const live = await page.evaluate(() => { const b = document.querySelector('.hud__ball'); return b && !b.hidden && !b.disabled; });
    check(live === true, 'while the ball waits the HUD\'s ball can be tapped', `live=${live}`);
    await page.click('.hud__ball');
    await page.waitForTimeout(200);
    s = await state();
    check(s.ball === 'standard', 'a tap on it switches the waiting ball for the next the bag holds', `ball=${s.ball}`);
    await page.click('.hud__ball');
    await page.waitForTimeout(200);
    s = await state();
    check(s.ball === 'frost' && s.carried.frost === 2, 'and back round to the Frost, nothing spent by a switch', `ball=${s.ball} carried=${JSON.stringify(s.carried)}`);
    // give it up from the pause sheet: nothing was lost past the shield, so
    // nothing is spent, and the bag stays on the road with the fallen
    await page.evaluate(() => { __zb.hold(true); __zb.step(120); });
    await page.keyboard.press('Escape');
    await page.waitForTimeout(250);
    await page.locator('.sh-layer:last-child .k-btn--destructive').click();
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]');
    await page.waitForTimeout(300);
    let saved = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.profile') ?? '{}'));
    check(saved.stock?.frost === 1 && saved.fallen?.place === 'street' && saved.fallen?.depth === 0 && saved.fallen?.balls?.frost === 2,
      'giving up is falling: nothing lost is nothing spent, and the bag is on the fallen', JSON.stringify({ stock: saved.stock, fallen: saved.fallen }));
    // …and the next night in that place finds them holding out on that board
    await page.goto(`${server.url}/?place=street&keep&seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await fromTitle();
    const card = await page.locator('.sh-layer:last-child').innerText();
    const holding = /is holding out on board 1 of Halloway Street/.exec(card);
    check(holding !== null, 'Tonight\'s card says who is holding out, and where', card.slice(Math.max(0, card.indexOf('Halloway')), 200).replace(/\s+/g, ' '));
    await page.locator('.sh-layer:last-child .k-btn').filter({ hasText: 'Play' }).first().click();
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]'); // Into the night
    await page.waitForTimeout(300);
    s = await state();
    check(s.fallenHere === 0, 'the night carries the fallen on its first layer', `fallenHere=${s.fallenHere}`);
    await page.evaluate(() => __zb.hold(true));
    await page.evaluate((n) => { for (let i = 0; i < n && (__zb.sim.phase === 'ready' || __zb.sim.phase === 'playing'); i += 30) __zb.step(30); }, 120 * 300);
    const met = await page.evaluate(() => ({ phase: __zb.sim.phase, walker: __zb.sim.stats.fallen }));
    // someone holding out is not a body on the board: clearing it is the rescue
    check(met.phase === 'cleared' && met.walker === 0, 'the reference clears that board, with nobody to put down on it', JSON.stringify(met));
    await page.evaluate(() => __zb.hold(false));
    await page.waitForTimeout(1300);
    s = await state();
    check(s.rescued === true && s.recovered === true, 'and they are brought home with what they carried', `rescued=${s.rescued} recovered=${s.recovered} screen=${s.screen}`);
    // the bag comes home when the night is banked: give it up to bank it
    await page.keyboard.press('Escape').catch(() => {});
    await page.evaluate(() => window.__zb.state());
    await page.goto(`${server.url}/?place=street&keep&seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    saved = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.profile') ?? '{}'));
    check(saved.fallen?.place === 'street', 'a night left waiting has not banked the recovery yet — the stash moves only at bank', JSON.stringify({ stock: saved.stock, fallen: saved.fallen }));
    await rctx.close();
    }

    // ── bare hands: a new player has no shield, the first
    // shelter hands them the Cordon, a fall loses it to the fallen, and the
    // shield's page sells it back. In a context of its own, like the loop
    {
    const hctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 2, hasTouch: true });
    await seedGames(hctx);
    const page = await hctx.newPage();
    page.on('pageerror', (e) => errors.push(String(e)));
    const state = () => page.evaluate(() => __zb.state());
    const tap = (sel) => page.click(`.sh-layer:last-child ${sel}`);
    await page.goto(`${server.url}/?place=street`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await page.evaluate(() => localStorage.setItem('zb.profile', JSON.stringify({ v: 4, full: true, scrap: 300, stats: { nights: 2 } })));
    await page.goto(`${server.url}/?place=street&keep&seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    s = await state();
    check(s.paddle === 'hands' && s.paddles.length === 1 && s.paddles[0] === 'hands', 'a player with no shield opens bare-handed', `paddle=${s.paddle} held=${JSON.stringify(s.paddles)}`);
    await tap('[data-act="primary"]');
    await page.waitForFunction(() => __zb.state().screen !== 'title', null, { timeout: 5000 });
    await page.waitForTimeout(200);
    await page.locator('.sh-layer:last-child .k-btn').filter({ hasText: 'Play' }).first().click();
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]'); // Into the night
    await page.waitForTimeout(300);
    await page.evaluate(() => __zb.hold(true));
    const bare = await page.evaluate(() => ({ max: __zb.sim.maxShield, w: __zb.sim.paddle.w }));
    check(bare.max === 0 && bare.w < 1.5, 'bare hands carry no pips, on a catch half a shield wide', JSON.stringify(bare));
    // clear Start, then the Shelter — which hands over the Cordon as a find
    for (let b = 0; b < 2; b++) {
      await page.evaluate((n) => { for (let i = 0; i < n && (__zb.sim.phase === 'ready' || __zb.sim.phase === 'playing'); i += 30) __zb.step(30); }, 120 * 300);
      await page.evaluate(() => __zb.hold(false));
      await page.waitForTimeout(1300);
      await page.evaluate(() => __zb.hold(true));
      if (b === 0) {
        await tap('[data-act="primary"]'); // The road on → the map
        await page.waitForTimeout(250);
        await page.click('.rt-hit'); // the first road: the Shelter
        await page.waitForTimeout(250);
        await tap('[data-act="primary"]'); // Walk this road
        await page.waitForTimeout(300);
      }
    }
    await tap('[data-act="primary"]'); // Take stock → the find
    await page.waitForTimeout(300);
    s = await state();
    const findText = await page.locator('.sh-layer:last-child').innerText();
    check(s.screen === 'find' && /Cordon/.test(findText), 'the first shelter hands a bare bearer the Cordon', `screen=${s.screen} ${findText.slice(0, 60).replace(/\s+/g, ' ')}`);
    await tap('[data-act="primary"]'); // Take it into the night
    await page.waitForTimeout(300);
    s = await state();
    // the sim's own row changes at the next board's opening; the run's and
    // the profile's change now
    check(s.equipped === 'cordon' && s.owned.includes('cordon') && !s.lost.includes('cordon'), 'taken up at once, and remembered', `equipped=${s.equipped} owned=${s.owned.includes('cordon')}`);
    // give the night up from the map: the Cordon goes to the fallen
    await page.locator('.sh-layer:last-child .k-nav__back').click(); // Tonight
    await page.waitForTimeout(250);
    await page.locator('.sh-layer:last-child .k-btn--destructive').click();
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]');
    await page.waitForTimeout(300);
    let prof = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.profile') ?? '{}'));
    check(prof.lost?.includes('cordon') && prof.fallen?.paddle === 'cordon', 'a fall loses the shield to the fallen', JSON.stringify({ lost: prof.lost, fallen: prof.fallen?.paddle }));
    // …and the shield's page sells it back
    await page.goto(`${server.url}/?place=street&keep&seed=7`);
    await page.waitForFunction(() => window.__zb !== undefined);
    await tap('[data-act="primary"]');
    await page.waitForFunction(() => __zb.state().screen !== 'title', null, { timeout: 5000 });
    await page.waitForTimeout(200);
    await page.click('.k-tabs__item:nth-child(2)');
    await page.waitForTimeout(250);
    await page.click('.sh-layer:last-child .k-seg__item:nth-child(2)'); // Gear: lost, but still yours
    await page.waitForTimeout(200);
    await page.locator('.sh-layer:last-child .k-tile').filter({ hasText: 'The Cordon' }).first().click();
    await page.waitForTimeout(300);
    const pageText = await page.locator('.sh-layer:last-child').innerText();
    check(/With your fallen/.test(pageText) && /Replace/.test(pageText), 'its page says it is with the fallen and offers a replacement', pageText.slice(0, 80).replace(/\s+/g, ' '));
    await page.locator('.sh-layer:last-child .k-btn').filter({ hasText: 'Replace' }).first().click();
    await page.waitForTimeout(250);
    await tap('[data-act="primary"]'); // Buy for N
    await page.waitForTimeout(300);
    prof = await page.evaluate(() => JSON.parse(localStorage.getItem('zb.profile') ?? '{}'));
    check(!prof.lost?.includes('cordon') && prof.scrap < 300, 'replaced: in hand again, for scrap', JSON.stringify({ lost: prof.lost, scrap: prof.scrap }));
    await hctx.close();
    }

    // a corrupt save must not brick the app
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
