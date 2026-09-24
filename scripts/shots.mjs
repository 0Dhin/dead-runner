#!/usr/bin/env node
/**
 * Photograph the game, on a real GPU, at pinned moments.
 *
 * The tests prove the simulation; nothing but a picture proves the picture.
 * This drives a real Chromium through `window.__zb` (hold the RAF clock,
 * step N ticks with the autopilot, draw once) so every frame is a fixed
 * (seed, tick) and two runs are comparable. It also reports what the
 * renderer spent and asserts the page raised no error.
 *
 *     npm run shots                      # every case, to ./shots
 *     npm run shots -- --only fight,cleared
 *     npm run shots -- --headless        # the same GPU, and no window
 *     npm run shots -- --url http://localhost:5173
 *     npm run shots -- --out /some/dir --width 932 --height 430 --dpr 2
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';
// THE LISTS ARE THE TABLES' (2026-09-22): every ball row and every shield
// row is photographed, read off the config node can import directly, so a
// row added to a table is a case here without anyone remembering to add it
import { BALL_KINDS, PADDLE_KINDS } from '../src/config.ts';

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

/**
 * A corpse lies ON the floor: nothing under it, nothing hovering over it.
 *
 * Read straight off the body InstancedMesh's raw matrix array rather than
 * through THREE, which the page does not expose. Instance matrices are
 * column-major, so for a unit-cube geometry a box's half-extent along world Y
 * is half the summed |y| of its three already-scaled basis columns, and its
 * lowest corner is the translation's y minus that.
 *
 * BY NAME, not by picking the biggest InstancedMesh: the set's prop mesh is
 * unit cubes under the same cel material, and its instance count divides by
 * the body pool just as cleanly, so the old guess would one day have measured
 * a street full of wheelie bins and reported it clean.
 *
 * This lives here and not in `test/` because tests import only the sim; the
 * pose path is render-side, so the real GPU is where it gets checked. It
 * guards the bug where a body knocked over sideways landed on its shoulder
 * and the sprawl drove an arm straight through the ground.
 */
const corpseFloor = (page, maxSink, maxUpright) => page.evaluate(([sink, upright, hz]) => {
  const dt = 1 / hz;
  const boxes = __zb.scene.getObjectByName('bodies');
  if (!boxes || !boxes.isInstancedMesh) return ['no mesh named "bodies" in the scene'];
  // Derived, never written down: the bone count comes from the app
  // (`__zb.bones`), and so does where each corpse is drawn (`__zb.bodyAt`)
  // — the mesh is the parts' pool then the PACKED bodies, a block wherever
  // its slot is. A wrong count here reads straight across body boundaries
  // and reports nonsense rather than failing.
  const LIVE = __zb.sim.zombies.length;
  const N = __zb.bones;
  if (!Number.isInteger(N)) return [`no bone count from the app (${N})`];
  const a = boxes.instanceMatrix.array;
  const bad = [];
  let n = 0;
  for (let j = 0; j < __zb.sim.corpses.length; j++) {
    const c = __zb.sim.corpses[j];
    if (!c.used || (__zb.sim.tick - c.tick) * dt < 1.2) continue; // still falling
    if (c.fell) continue; // over the edge: it lies below the road on purpose
    // faded and going INTO the road (`render.corpseSink`), or gone: below
    // the floor on purpose, and not a body on the floor to measure
    if ((__zb.sim.tick - c.tick) * dt > 1.1 + __zb.CONFIG.render.corpseFade) continue;
    if (__zb.view.presence && __zb.view.presence(j) < 1) continue;
    // WHERE the corpse is drawn, from the app: the bodies are PACKED since
    // 2026-09-23 (`Puppets.slotOf`), a block's boxes wherever its slot is
    const at = __zb.bodyAt(LIVE + j);
    if (at < 0) continue; // gone into the road, or never drawn
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < N; i++) {
      const b = (at + i) * 16;
      const half = 0.5 * (Math.abs(a[b + 1]) + Math.abs(a[b + 5]) + Math.abs(a[b + 9]));
      if (half === 0) continue; // a zeroed slot: eyes are drawn from the other mesh
      lo = Math.min(lo, a[b + 13] - half);
      hi = Math.max(hi, a[b + 13] + half);
    }
    if (lo === Infinity) continue;
    n++;
    // Two different failures, and the second is the trap. UNDER the floor is
    // the literal bug. But a ground lift on its own "fixes" that by hoisting a
    // whole body onto one buried fingertip, so the second check is that the
    // body is actually LYING DOWN: a settled corpse standing at most of its
    // walking height has not fallen, it has been stood back up.
    const tall = hi - lo;
    const stands = tall / __zb.CONFIG.zombies[c.type].height;
    if (lo < -sink) bad.push(`corpse ${j} (${c.type}) is ${(-lo).toFixed(2)} through the floor`);
    else if (stands > upright) bad.push(`corpse ${j} (${c.type}) is still upright: ${(stands * 100) | 0}% of its standing height`);
  }
  return n ? bad : ['no settled corpses to check'];
}, [maxSink, maxUpright, HZ]);

/** Nothing under the floor at all (the lift makes that exact, so the tolerance
 *  is float noise), and no settled body standing at more than 55 % of its
 *  walking height. With the old sideways landing they ran 32 % to 103 %,
 *  propped on a shoulder or an elbow; 55 % sits in the gap above that.
 *
 *  THE BAND, remeasured 2026-09-14 over 87 settled corpses on ten boards,
 *  because the first figure here came from three and was a SAMPLE reported as
 *  a bound. It said 31–47 %. The truth at the time was 24–56 %, with nine of
 *  the 87 over 47 % and two over this threshold — the press was clamping each
 *  joint on its own while X accumulates down a limb, so an arm could stack to
 *  1.74 radians and prop the body up. With the chain capped
 *  (`CORPSE_RISE_CHAIN`) the same 87 run 27–48 %, median 32 %, which is what
 *  this threshold now has seven points of margin over.
 *
 *  If this ever trips again, the number to distrust is the pose, not the
 *  threshold: any change that reorders the deaths reshuffles which body draws
 *  which sprawl (`gaitSigOf(c.id * 7 + c.gen * 13 + j)` keys off the corpse
 *  SLOT), so a latent pose gets drawn rather than a new one being created. */
const GROUNDED = (page) => corpseFloor(page, 0.02, 0.55);

/**
 * THE SIGHT TEST, measured like the ball test: the ball must never vanish
 * behind a hazard. Empties the horde, parks the ball at the closest
 * reachable point on every side of every block and up-lane of every bar,
 * and reads its brightest pixel — a 1.42-tall dumpster failed this at 0.11
 * (2026-09-16), which is why the mid-lane props are low. Runs AFTER the
 * screenshot, so the stills stay honest.
 */
const SIGHT = (page) => page.evaluate(() => {
  const bad = [];
  const sim = __zb.sim;
  for (let i = 0; i < sim.zombieCount; i++) { sim.zombies[i].alive = false; sim.zombies[i].pending = false; }
  // …but leave the board OWED one body it will never see: an empty horde
  // resolves the board CLEARED on the next step, and a cleared board's ball
  // flies home to the bearer's hand (`render.ceremony.recall`) instead of
  // sitting where this test parks it. Pending and never due, it draws
  // nothing and keeps the board honest about still being in play.
  if (sim.zombieCount > 0) {
    sim.zombies[0].pending = true;
    sim.zombies[0].enterTick = sim.tick + 1e9;
  }
  const b = sim.balls[0];
  b.alive = true;
  b.attached = false;
  sim.phase = 'playing';
  const r = __zb.CONFIG.ball.r;
  const spots = [];
  for (let k = 0; k < sim.hzBlockN; k++) {
    const h = sim.hzBlocks[k];
    const d = h.r + r + 0.06;
    spots.push([h.x, h.y + d], [h.x, h.y - d], [h.x - d, h.y], [h.x + d, h.y]);
  }
  for (let k = 0; k < sim.hzBarN; k++) {
    const bar = sim.hzBars[k];
    const mx = Math.max(0.4, Math.min(sim.W - 0.4, (bar.x0 + bar.x1) / 2));
    spots.push([mx, bar.y1 + r + 0.06]);
  }
  // a spot INSIDE a neighbouring circle is not a place the ball can be —
  // the down-lane spot of a car's nose circle sits under its own roof
  const reachable = (x, y) => {
    for (let k = 0; k < sim.hzBlockN; k++) {
      const h = sim.hzBlocks[k];
      if (Math.hypot(x - h.x, y - h.y) < h.r + r - 0.01) return false;
    }
    return true;
  };
  for (const [x, y] of spots) {
    if (x < r + 0.05 || x > sim.W - r - 0.05 || y > sim.H - r || y < 3) continue;
    if (!reachable(x, y)) continue;
    for (let j = 0; j < 12; j++) { b.x = b.px = x; b.y = b.py = y; b.vx = 0; b.vy = 0.01; __zb.step(1); }
    const v = __zb.sample(b.x - r, b.y - r, b.x + r, b.y + r, 0, 2 * r);
    if (v < 0.5) bad.push(`ball dim (${v.toFixed(2)}) behind a hazard at (${x.toFixed(2)}, ${y.toFixed(2)})`);
  }
  return bad;
});

/**
 * THE BALL TEST, measured. The ball is what you track, so it must be the
 * brightest thing on the road; a paddle that out-shouts it pulls the eye to
 * the slow object. The harness reads the brightest pixel inside each one's
 * screen box straight off the drawing buffer (`__zb.sample`), which is the
 * one way to know — reasoning it from the numbers is how the teal bar came
 * to be louder than the ball it served. Run at 22:00 in the lamps and at noon
 * under a white key five times stronger, because a paddle that only works
 * at night is not finished.
 */
const BALL_TEST = async (page) => {
  const r = await page.evaluate(() => {
    const sim = __zb.sim;
    const b = sim.balls.find((x) => x.alive && !x.attached);
    if (!b) return null;
    const p = sim.paddle;
    const r = __zb.CONFIG.ball.r;
    return {
      ball: __zb.sample(b.x - r, b.y - r, b.x + r, b.y + r, 0, 2 * r),
      // the box is as tall as the TALLEST build (a door, 1.0) — a row's
      // height is its own (`PaddleDef.build`), and a box cut at the riot
      // shield's 0.8 read nothing of a door's lit fanlight
      paddle: __zb.sample(p.x - p.w / 2, p.y - p.h / 2, p.x + p.w / 2, p.y + p.h / 2, 0,
        Math.max(...Object.values(__zb.CONFIG.paddles).map((r) => r.build.height)) + 0.05),
    };
  });
  if (!r) return ['no ball in flight to measure against'];
  const line = `paddle ${r.paddle.toFixed(2)} vs ball ${r.ball.toFixed(2)}`;
  console.log(`            ball test · ${line}`);
  return r.paddle >= r.ball ? [`the paddle out-shouts the ball (${line})`] : [];
};

/** step until a ball is in flight and away from the paddle, so the two boxes
 *  the ball test measures do not overlap */
const IN_FLIGHT = (n) => { for (let i = 0; i < n; i++) { __zb.step(1); const b = __zb.sim.balls.find((x) => x.alive && !x.attached); if (b && b.y > __zb.sim.paddle.y + 2) return; } };

/** Play the board out with the autopilot and let its result screen land. Sim
 *  time, not wall time: `__zb.step` runs as fast as the machine will go, so a
 *  forty-second board costs about a second here. */
async function clearBoard(page) {
  await page.evaluate((n) => { for (let i = 0; i < n && __zb.sim.phase !== 'cleared'; i += 30) __zb.step(30); }, s(240));
  await page.evaluate(() => __zb.hold(false));
  await page.waitForTimeout(1300); // the result screen lands after 0.9 s
}

/** THE TITLE'S PLAY WAITS ON THE HORDE (2026-09-23): the eyes flare and the
 *  crowd lunges for a beat before the screen goes, so a case that starts on
 *  the title waits for what the tap lands on rather than a fixed pause */
const fromTitle = async (p) => {
  await p.click('.sh-layer:last-child [data-act="primary"]');
  await p.waitForFunction(() => __zb.state().screen !== 'title', null, { timeout: 5000 });
  await p.waitForTimeout(120);
};

/** THE MARK HAS TO FIT ITS COLUMN, AND THE STILLS CANNOT SEE THAT (2026-09-20).
 *  The harness photographs at 430 — the widest phone — where the mark has
 *  room to spare, so a title that overflows every narrower phone takes a
 *  clean picture here. It did: the typed mark was pinned at 62 px and ran
 *  341 px into a 335 px column at 375 (the SE, the 13 mini) and into 280 at
 *  320. So the check RESIZES and measures the mark against the column.
 *
 *  SINCE THE MARK IS A DRAWING (2026-09-23, `npm run logo`) it is the same
 *  outlines on every machine, so a pass here is a pass on the device — the
 *  typed mark could only ever be measured in whatever face the machine had. */
const LOGO_FITS = async (page) => {
  const bad = [];
  for (const width of [320, 375, 393, 430]) {
    await page.setViewportSize({ width, height: HEIGHT });
    await page.waitForTimeout(90);
    const m = await page.evaluate(() => {
      const host = document.querySelector('.start');
      const mark = document.querySelector('.k-logo__mark');
      if (!host || !mark) return null;
      const cs = getComputedStyle(host);
      const col = host.getBoundingClientRect().width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const r = mark.getBoundingClientRect();
      return { col, ink: r.width, tall: r.height };
    });
    if (!m) return ['no logotype on screen to measure'];
    const line = `${width}: the mark ${m.ink.toFixed(1)} × ${m.tall.toFixed(1)} in a ${m.col.toFixed(0)} column`;
    console.log(`            logo fit · ${line}`);
    if (m.ink > m.col + 0.5) bad.push(`the logotype overflows its inset — ${line}`);
    if (m.ink < m.col * 0.6) bad.push(`the logotype has collapsed — ${line}`);
  }
  await page.setViewportSize({ width: WIDTH, height: HEIGHT });
  return bad;
};

/** Each case: a URL query, then a script against __zb, then a shot.
 *  `check(page)` may return a list of complaints; empty means clean.
 *
 *  Nearly every case pins a CALIBRATION board (`?cal=`), because a picture is
 *  only worth comparing against yesterday's if it is the same board: the
 *  night generates a different seven every seed, and a shot that drifts with
 *  it cannot catch a regression. The one case that does not is `night`, which
 *  is there to photograph what the generator actually makes. */
const CASES = [
  // the field fades up over a second and a half, layer by layer
  { name: 'title', q: 'seed=7&cal=0', run: async (p) => { await p.waitForTimeout(1600); }, check: LOGO_FITS },
  // ── the between-night screens (plan §8 P7) ──
  // Play opens Tonight, the tab bar's home; the rest are a tap off it. The
  // selector is scoped to the TOP layer, because the stack keeps covered
  // screens in the DOM and a stale button underneath is still a match.
  ...[
    { name: 'tonight', taps: [] },
    // TONIGHT AS A DECK (2026-09-23): a fresh profile lands on the Lodge, the
    // free game, so the Street's card — the one a new player swipes to — is
    // its own case, the chosen place in the middle with the difficulty and
    // Play under it
    { name: 'tonight-street', q: 'seed=7&place=street', taps: [] },
    // THE LOADOUT CASES ASK FOR THE STREET: a fresh profile opens on the
    // Lodge since 2026-09-22, and a siege's loadout is the day's kit with no
    // slot to open
    { name: 'loadout', q: 'seed=7&place=street', taps: ['.sh-layer:last-child [data-act="primary"]'] },
    { name: 'collection', taps: ['.k-tabs__item:nth-child(2)'] },
    { name: 'contracts', taps: ['.k-tabs__item:nth-child(3)'] },
    // …AND THE HUB ON A PLAYED PROFILE (2026-09-21): the day's three done
    // with the streak chip and a bonus on the first Take, every standing
    // contract lifted to Ready, the Paid row — the other end from the fresh
    // one above, which shows the groups and Rows to earn
    { name: 'contracts-unlocked', q: 'seed=7&unlock', taps: ['.k-tabs__item:nth-child(3)'] },
    // W21 IS A HUB SINCE 2026-09-21: four rows in two groups, every control
    // on the page it belongs to. The three pages off it are photographed
    // with it — the switches, the account with its reset, and the sheet
    // that asks first
    // THE FREE GAME (2026-09-22, `?free`): the store answering free, so the
    // gates shut — the paid places locked on Tonight's shelf with no Today
    // section and no scrap in the bar, the two locked tabs as the pages
    // that say what is behind them, the unlock sheet off the gate's button
    // (the web has nothing to sell, so it says the stores are coming), and
    // the Account row that names the full game
    { name: 'free-tonight', q: 'seed=7&free', taps: [] },
    { name: 'free-collection', q: 'seed=7&free', taps: ['.k-tabs__item:nth-child(2)'] },
    { name: 'free-contracts', q: 'seed=7&free', taps: ['.k-tabs__item:nth-child(3)'] },
    { name: 'free-unlock', q: 'seed=7&free', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .bt-gate [data-act="primary"]'] },
    { name: 'free-account', q: 'seed=7&free', taps: ['.k-tabs__item:nth-child(4)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Account"))'] },
    { name: 'settings', taps: ['.k-tabs__item:nth-child(4)'] },
    { name: 'settings-game', taps: ['.k-tabs__item:nth-child(4)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Game"))'] },
    // a PLAYED profile for the account page, so its four tiles have numbers
    // and Start over is asking for something
    { name: 'account', q: 'seed=7&unlock', taps: ['.k-tabs__item:nth-child(4)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Account"))'] },
    { name: 'start-over', q: 'seed=7&unlock', taps: ['.k-tabs__item:nth-child(4)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Account"))', '.sh-layer:last-child .k-btn--destructive'] },
    { name: 'stats', taps: ['.k-tabs__item:nth-child(4)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Stats"))'] },
    { name: 'places', taps: ['.k-tabs__item:nth-child(2)', 'text=Places'] },
    // by the row's title: the Net's line has "the horde" in it
    { name: 'horde', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("The horde"))'] },
    // W14b: the heavy's page, off the roster
    { name: 'body', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("The horde"))', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Brute"))'] },
    // W19 A PLACE, and the three difficulties that are now its progress
    // (2026-09-18). Practice was photographed here until the same day; it
    // existed because the route was random and unscored play was the only
    // way to choose a level, and Tonight is the level select now. Since
    // 2026-09-20 the page leads with THE ITINERARY — the route drawn with
    // every level on it — so this is a fresh player's Street: no level held,
    // no night ended, Medium and Hard shut on the picker.
    // by the Street's NAME: the Places list leads with the Lodge, the free
    // game, since 2026-09-22, and a siege has no itinerary to tap a level on
    { name: 'place-tiers', taps: ['.k-tabs__item:nth-child(2)', 'text=Places', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Halloway Street"))'] },
    // …a LEVEL off it: the third node is the Street's first hard road, the
    // Brutes under the blackout, so the sheet shows the danger row, the
    // special and the record together
    { name: 'place-level', taps: ['.k-tabs__item:nth-child(2)', 'text=Places', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Halloway Street"))', ':nth-match(.sh-layer:last-child .rt-hit, 3)'] },
    // …and THE PARK ON A PLAYED PROFILE: eight levels, every one held by
    // hand on the difficulty shown, red counts down the right where nights
    // ended, the record tiles full — the other end of the ladder from the
    // fresh Street above
    { name: 'place-park', q: 'seed=7&unlock', taps: ['.k-tabs__item:nth-child(2)', 'text=Places', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("The Park"))'] },
    { name: 'place-park-level', q: 'seed=7&unlock', taps: ['.k-tabs__item:nth-child(2)', 'text=Places', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("The Park"))', ':nth-match(.sh-layer:last-child .rt-hit, 6)'] },
    // ABOUT THIS PLACE, off Tonight's card (2026-09-20): the same page
    // pushed over the Tonight tab, its back chevron reading Tonight and its
    // button reading Play
    { name: 'tonight-about', taps: ['.sh-layer:last-child .k-poster.is-centre .k-poster__hit'] },
    // THE COLLECTION'S PAGES (2026-09-17): the shelf pages off *See all*,
    // and W13's item pages off a tile — a shield, a ball, a perk, the
    // survivor, the drops. The hub itself is `collection` above
    { name: 'paddles', taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-sec__action, 1)'] },
    { name: 'balls-shelf', taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-sec__action, 2)'] },
    // the perks: the footprint glyphs and the tier notes are this shelf's job
    { name: 'perks-shelf', taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-sec__action, 3)'] },
    { name: 'item-shield', taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-shelf, 1) .k-tile:nth-child(3)'] },
    { name: 'item-ball', taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-shelf, 2) .k-tile:nth-child(2)'] },
    { name: 'item-ball-baseline', taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-shelf, 2) .k-tile:nth-child(1)'] },
    // THE BUY SHEET (2026-09-21): a player with the scrap for the Ember and
    // not the Ember, on its page, tapping Buy — the price, the balance
    // either side of it, and the one button that spends. `item-ball` above
    // is the same page with no scrap: the price with how much more, and
    // where the rest would come from
    { name: 'buy-sheet', profile: { v: 3, scrap: 900 }, taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-shelf, 2) .k-tile:nth-child(2)', '.sh-layer:last-child [data-act="primary"]'] },
    { name: 'item-perk', taps: ['.k-tabs__item:nth-child(2)', ':nth-match(.sh-layer:last-child .k-shelf, 3) .k-tile:nth-child(1)'] },
    // THE ROSTER (2026-09-24): the card in the middle opens the survivor's
    // page, and the dock's second slot the pack's
    { name: 'survivor', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .k-poster__hit'] },
    // by the row's title, not `text=Drops`: Ember's line begins "Drops a brute"
    { name: 'drops-page', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .k-row:has(.k-row__title:text-is("Drops"))'] },
    // THE PICKERS off the loadout (2026-09-24, `picker.ts`): every slot of
    // the character sheet's strip opens one — the shield's (the second slot)
    // and the first board's ball (the one Navigation row under the strip)
    { name: 'paddle-sheet', q: 'seed=7&place=street', taps: ['.sh-layer:last-child [data-act="primary"]', '.sh-layer:last-child .k-slots .k-slot:nth-child(2)'] },
    { name: 'ball-sheet', q: 'seed=7&place=street', taps: ['.sh-layer:last-child [data-act="primary"]', '.sh-layer:last-child .k-row--navigation'] },
    // THE ROGUELIKE (2026-09-24): the loadout with a pack in it (the live
    // hero over the strip), the PACK PICKER off its third slot, the first
    // board's ball picked off the pack, Tonight on Hard with DREAD in the
    // note row, and a shield's page down at its Paint — each on the
    // unlocked profile, which has a stash to show
    { name: 'loadout-pack', q: 'seed=7&unlock&place=street&tier=easy', taps: ['.sh-layer:last-child [data-act="primary"]'] },
    { name: 'pack-sheet', q: 'seed=7&unlock&place=street&tier=easy', taps: ['.sh-layer:last-child [data-act="primary"]', '.sh-layer:last-child .k-slots .k-slot:nth-child(3)'] },
    { name: 'first-ball', q: 'seed=7&unlock&place=street&tier=easy', taps: ['.sh-layer:last-child [data-act="primary"]', '.sh-layer:last-child .k-row--navigation'] },
    { name: 'tonight-dread', q: 'seed=7&unlock&place=street&tier=hard', taps: [] },
    // BARE HANDS, THE MARKS AND THE PACK (2026-09-24): a fresh shelf leads
    // with two palms, a shield's page carries its ladder, the pack has a
    // page of its own, and a lost shield's page sells it back
    { name: 'shelf-hands', q: 'seed=7&place=street', taps: ['.k-tabs__item:nth-child(2)'] },
    { name: 'shield-marks', q: 'seed=7&unlock&place=street', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .k-shelf .k-tile:nth-child(2)'], scroll: 900 },
    { name: 'pack-page', q: 'seed=7&unlock&place=street', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .cl-dock .k-slot:nth-child(2)'] },
    {
      name: 'shield-lost', q: 'seed=7&place=street', taps: ['.k-tabs__item:nth-child(2)', '.sh-layer:last-child .k-shelf .k-tile:nth-child(2)'],
      profile: { v: 4, full: true, scrap: 300, owned: ['cordon'], lost: ['cordon'], stats: { nights: 3 },
        fallen: { place: 'street', depth: 1, balls: {}, scrap: 40, survivor: 'sentry', paddle: 'cordon' } },
    },
    // …and TONIGHT WITH YOUR FALLEN on the Street: the card says where they
    // walk and what they carry, where its rule was
    {
      name: 'tonight-fallen', q: 'seed=7&place=street', taps: [],
      profile: { v: 4, full: true, scrap: 240, owned: ['frost'], granted: ['frost'], stock: { frost: 2 }, stats: { nights: 4 },
        fallen: { place: 'street', depth: 2, balls: { frost: 2 }, scrap: 64, survivor: 'keeper', paddle: 'cordon' } },
    },
  ].map((c) => ({
    name: c.name,
    profile: c.profile,
    // A FRESH PROFILE, as these have always been: the shelves' locked and
    // hidden states are half of what they are photographed for, and the
    // ladder — Halloway Street open, the Park behind it, Medium and Hard
    // shut — is the thing a new player actually meets. `tonight-park` below
    // is the unlocked one, deliberately and on its own.
    q: c.q ?? 'seed=7',
    run: async (p) => {
      await fromTitle(p); // Play
      await p.waitForTimeout(180);
      for (const sel of c.taps) { await p.click(sel); await p.waitForTimeout(280); }
      // a case may scroll its page down to what it is photographing
      if (c.scroll) { await p.evaluate((y) => document.querySelector('.sh-layer:last-child .sh-body')?.scrollBy(0, y), c.scroll); await p.waitForTimeout(200); }
    },
  })),
  // TONIGHT WITH THE MAP OPEN: the Park chosen, on Hard, every pip lit —
  // the other end of the ladder from the `tonight` case above, which is a
  // new player's and shows the Park locked behind the Street.
  {
    name: 'tonight-park', q: 'seed=7&unlock&place=park&tier=hard',
    run: async (p) => { await fromTitle(p); await p.waitForTimeout(280); },
  },
  // A PLACE JUST OPENED (2026-09-23): the Street beaten on Easy, a few
  // nights behind the player and none of them in the Park — its card wears
  // New in the corner, and the deck opens on it
  {
    name: 'tonight-new', q: 'seed=7', profile: { v: 3, full: true, place: 'park', cleared: { street: 1 }, bests: { street: { easy: 9400 } }, stats: { nights: 3 } },
    run: async (p) => { await fromTitle(p); await p.waitForTimeout(280); },
  },
  // …and A SHUT CARD brought to the middle: a new player's Park, behind the
  // Street — the picture drained, the way in on the card and under it, and
  // the dock's one button a road back to the Street
  {
    name: 'tonight-shut', q: 'seed=7&place=street',
    run: async (p) => {
      await fromTitle(p);
      await p.waitForTimeout(280);
      await p.click('.sh-layer:last-child .k-deck__dot:nth-child(3)');
      await p.waitForTimeout(900);
    },
  },
  // THE SHELF AS A SLIDER on a desktop (2026-09-17): the arrows appear on
  // hover for a fine pointer and page the shelf; a phone never shows them
  {
    name: 'collection-wide', q: 'seed=7', size: { width: 1440, height: 900, dpr: 1 }, mouse: true,
    run: async (p) => {
      await fromTitle(p); // Play
      await p.waitForTimeout(180);
      await p.click('.k-tabs__item:nth-child(2)');
      await p.waitForTimeout(280);
      await p.locator('.sh-layer:last-child .k-shelf__arrow--next').first().click({ force: true });
      await p.waitForTimeout(500);
      await p.hover('.sh-layer:last-child .k-shelf__row');
      await p.waitForTimeout(250);
    },
  },
  // the horde walking in out of the dark, before a ball is even launched
  { name: 'entering', q: 'seed=7&cal=0&play=1', run: (p) => p.evaluate((n) => __zb.step(n, false), s(9)) },
  { name: 'fight', q: 'seed=7&cal=0&play=1', run: (p) => p.evaluate((n) => __zb.step(n), s(16)) },
  {
    name: 'commit', q: 'seed=7&cal=1&play=1',
    // step until a body has telegraphed its run at the line and is mid-lunge
    run: (p) => p.evaluate((n) => {
      for (let i = 0; i < n; i++) {
        __zb.step(1, false);
        for (let k = 0; k < __zb.sim.zombieCount; k++) {
          const z = __zb.sim.zombies[k];
          if (z.alive && z.commitAt >= 0 && __zb.sim.tick - z.commitAt > 40) return;
        }
      }
    }, s(150)),
  },
  {
    name: 'blast', q: 'seed=11&cal=2&play=1',
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      __zb.sim.mods.blast = 1;
      for (let i = 0; i < 1200; i++) {
        __zb.step(1);
        for (let k = 0; k < __zb.sim.eventCount; k++) if (__zb.sim.events[k].kind === 'blast') { __zb.step(6); return; }
      }
    }, s(26)),
    check: GROUNDED,
  },
  {
    name: 'cleared', q: 'seed=7&cal=0&play=1',
    // the board after the last kill: every body still on the floor
    run: async (p) => {
      await p.evaluate((n) => { for (let i = 0; i < n && __zb.sim.phase !== 'cleared'; i += 30) __zb.step(30); }, s(200));
      await p.evaluate(() => __zb.hold(false));
      await p.waitForTimeout(1300); // the result screen lands after 0.9 s
    },
    check: GROUNDED,
  },
  {
    // THE DROPS' SILHOUETTES, all three rows falling abreast — the cluster,
    // the lance, the canister (`CONFIG.drops.kinds`). Which pickup a drop is
    // has to survive the night palette in the street, not just the tokens on
    // a screen, and only a picture can say so.
    name: 'drops', q: 'seed=7&cal=0&play=1',
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      __zb.sim.dropAt('multi', 2.2, 9);
      __zb.sim.dropAt('pierce', 4.5, 9);
      __zb.sim.dropAt('blast', 6.8, 9);
      __zb.step(30);
    }, s(16)),
  },
  {
    // THE RAIL, three deep (2026-09-20): the board's card leading, a repeat
    // coalesced into a count, and a life under it. It replaced one line at
    // 38 % of the screen's height in 26px caps, across the lane — so what
    // this picture is for is that the cards are READABLE over a lit corridor
    // and still small enough to leave the lane alone. Fired through
    // `hud.consume` with the events the sim would raise, so the mapping from
    // event to card is photographed too, not just the CSS.
    name: 'rail', q: 'seed=7&cal=2&play=1',
    run: async (p) => {
      await p.evaluate((n) => __zb.step(n), s(15));
      await p.evaluate(() => {
        __zb.hud.board('Halloway Street · Nest', 'The Park · The moon is wrong tonight. They come heavier. · The Relief has the watch');
        __zb.hud.consume({ eventCount: 3, events: [
          { kind: 'breach', value: 2, y: 5 }, { kind: 'breach', value: 1, y: 5 }, { kind: 'lifeLost', value: 2, y: 0 },
        ] });
      });
      await p.waitForTimeout(300);
      await p.evaluate(() => __zb.step(1));
    },
  },
  {
    // THE TRAY, in the apron under the breach line (2026-09-20): lives and
    // shield pips left, what you are carrying right. Spent glyphs stay in
    // the row at 16 % so it never reflows, and the pierce fuse is drawn
    // part-spent because the whole point of it is the proportion. Photograph
    // it over a LIT apron — the breach glow is right above these, and a
    // glyph that only works on a dark road does not work.
    // …AT ITS BUSIEST, and on purpose: a Stitched run at five lives with the
    // Ram's charges and the Relief's watch is every glyph the tray can hold
    // at once, which is the case that would collide on the narrowest phone.
    // `se` below shoots the same board at 375 px.
    name: 'tray', q: 'seed=7&cal=1&play=1&paddle=ram&survivor=relief&held',
    run: async (p) => {
      await p.evaluate((n) => __zb.step(n), s(12));
      await p.evaluate(() => {
        const sim = __zb.sim;
        sim.lives = 5; sim.maxShield = 4; sim.shield = 3; sim.mods.blast = 2;
        sim.mods.pierceUntil = sim.tick + Math.round(0.55 * __zb.CONFIG.drops.pierceTime * __zb.CONFIG.sim.hz);
        if (sim.active.max) sim.active.charges = sim.active.max - 1;
        __zb.hud.consume({ eventCount: 1, events: [{ kind: 'catch', value: 0, y: 0 }] });
        __zb.step(2);
      });
      await p.waitForTimeout(320);   // the glyphs cross-fade; a still mid-fade is a lie
      await p.evaluate(() => __zb.step(1));
    },
  },
  // THE BOARD'S HAZARDS (`?layout=` pins a named layout onto the cal board):
  // the wreck the horde streams around, the bar with its open end, and the
  // broken cordon the ball dies through — which must read as DOWN, or the
  // first loss through it is the game cheating
  { name: 'hazard-wreck', q: 'seed=7&cal=1&play=1&layout=wreck', run: (p) => p.evaluate((n) => __zb.step(n), s(22)), check: SIGHT },
  { name: 'hazard-leavings', q: 'seed=7&cal=1&play=1&layout=strays', run: (p) => p.evaluate((n) => __zb.step(n), s(22)), check: SIGHT },
  { name: 'hazard-bar', q: 'seed=7&cal=1&play=1&layout=checkline', run: (p) => p.evaluate((n) => __zb.step(n), s(22)), check: SIGHT },
  { name: 'hazard-dumpster', q: 'seed=7&cal=1&play=1&layout=spill', run: (p) => p.evaluate((n) => __zb.step(n), s(22)), check: SIGHT },
  // the failing cordon, boarded — and the same wall after its planks give
  { name: 'hazard-gap', q: 'seed=7&cal=0&play=1&layout=brokenWest', run: (p) => p.evaluate((n) => __zb.step(n), s(14)) },
  {
    name: 'hazard-broken', q: 'seed=7&cal=0&play=1&layout=brokenWest',
    run: (p) => p.evaluate((n) => { __zb.step(n); __zb.sim.gapHp = 0; __zb.step(6); }, s(14)),
  },
  { name: 'brutes', q: 'seed=3&cal=2&play=1', run: (p) => p.evaluate((n) => __zb.step(n), s(48)), check: GROUNDED },
  {
    name: 'overrun', q: 'seed=5&cal=2&play=1',
    // never launch: the horde walks in and the run ends on breaches alone
    run: async (p) => {
      await p.evaluate((n) => { for (let i = 0; i < n && __zb.sim.phase !== 'over'; i += 60) __zb.step(60, false); }, s(400));
      await p.evaluate(() => __zb.hold(false));
      await p.waitForTimeout(1300);
    },
  },
  // ── the ball: waiting on the shield, close up, at the two hours the
  //    design tests at. No autopilot, so nothing ever serves it: this is the
  //    rest the bearer holds the ball up in his hand for (`render.paddle.shield.hold`) ──
  ...[{ name: 'ball-rest-night', hour: 22 }, { name: 'ball-rest-noon', hour: 12 }].map((c) => ({
    name: c.name, q: 'seed=7&cal=0&play=1', size: { width: 1440, height: 900, dpr: 2 },
    run: async (p) => {
      await p.evaluate((h) => __zb.clock(h), c.hour);
      await p.evaluate((n) => __zb.step(n, false), s(6));
    },
  })),
  // ── every ball row in flight, close up, at both hours, under the ball
  //    test. `?ball=` pins the row whether or not it is earned ──
  ...BALL_KINDS.flatMap((kind) => [
    { name: `ball-${kind}-night`, hour: 22 },
    { name: `ball-${kind}-noon`, hour: 12 },
  ].map((c) => ({
    name: c.name, q: `seed=7&cal=0&play=1&ball=${kind}`, size: { width: 1440, height: 900, dpr: 2 },
    run: async (p) => {
      await p.evaluate((h) => __zb.clock(h), c.hour);
      await p.evaluate((n) => __zb.step(n), s(15));
      await p.evaluate(IN_FLIGHT, 600);
    },
    check: BALL_TEST,
  }))),
  {
    // the ball itself, big enough to judge: several of them, mid-flight, with
    // pierce up so the glow's state tint is visible against the core's own
    name: 'balls', q: 'seed=7&cal=0&play=1', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      const sim = __zb.sim;
      sim.mods.pierceUntil = sim.tick + 8 * 120;
      const src = sim.balls.find((b) => b.alive && !b.attached);
      if (src) {
        let made = 0;
        for (const b of sim.balls) {
          if (b.alive || made >= 3) continue;
          const a = (made + 1) * 0.5;
          b.alive = true; b.attached = false; b.kind = src.kind;
          b.x = b.px = src.x; b.y = b.py = src.y;
          b.vx = src.vx * Math.cos(a) - src.vy * Math.sin(a);
          b.vy = src.vx * Math.sin(a) + src.vy * Math.cos(a);
          made++;
        }
      }
      __zb.step(70);
    }, s(14)),
  },
  // ── THE WEATHER ON BODIES (2026-09-20): a crowd ALIGHT under the
  //    Wildfire and a crowd CHILLED under the Frost, deep enough into the
  //    brutes board that the crowd is thick, at night where the sprites
  //    carry the picture and at noon where the smoke and the breath do ──
  ...[
    { name: 'fire-night', ball: 'wildfire', hour: 22 },
    { name: 'fire-noon', ball: 'wildfire', hour: 12 },
    { name: 'frost-night', ball: 'frost', hour: 22 },
  ].map((c) => ({
    name: c.name, q: `seed=3&cal=2&play=1&ball=${c.ball}`,
    run: async (p) => {
      await p.evaluate((h) => __zb.clock(h), c.hour);
      await p.evaluate((n) => __zb.step(n), s(14));
      // …then until a body is actually wearing the weather — alight or
      // chilled — so the still has something to show, and a beat more so
      // the flames or the flakes have risen off it
      await p.evaluate((n) => {
        const sim = __zb.sim;
        const wearing = () => sim.zombies.some((z) => z.alive && (z.burnUntil > sim.tick || z.chillUntil > sim.tick));
        for (let i = 0; i < n && !wearing(); i += 6) __zb.step(6);
        __zb.step(30);
      }, s(40));
    },
    check: BALL_TEST,
  })),
  // ── THE FOUR OF 2026-09-21, each caught in its own moment: the Arc a
  //    tick after a bolt landed (a bolt lives a fifth of a second), the
  //    Void with a crowd being drawn under it, the Comet on a charged
  //    contact, the Rift a few ticks after both mouths opened. Every one
  //    under the ball test at night, where the sprites carry the picture ──
  ...[
    { name: 'arc-night', ball: 'arc', hour: 22, event: 'arc', after: 1 },
    { name: 'void-night', ball: 'void', hour: 22, event: 'kill', after: 8 },
    { name: 'comet-night', ball: 'comet', hour: 22, event: 'surge', after: 3 },
    { name: 'rift-night', ball: 'rift', hour: 22, event: 'rift', after: 2 },
    { name: 'void-noon', ball: 'void', hour: 12, event: 'kill', after: 8 },
  ].map((c) => ({
    name: c.name, q: `seed=3&cal=2&play=1&ball=${c.ball}`,
    run: async (p) => {
      await p.evaluate((h) => __zb.clock(h), c.hour);
      await p.evaluate((n) => __zb.step(n), s(14));
      await p.evaluate(({ n, event, after }) => {
        const sim = __zb.sim;
        const fired = () => { for (let i = 0; i < sim.eventCount; i++) if (sim.events[i].kind === event) return true; return false; };
        for (let i = 0; i < n && !fired(); i++) __zb.step(1);
        __zb.step(after);
      }, { n: s(60), event: c.event, after: c.after });
    },
    check: BALL_TEST,
  })),
  // a board the NIGHT built rather than one that was authored: deep enough in
  // that the threat has bought runners and the crowd is at its thickest
  // 20 s until 2026-09-19, when a walker started taking two hits: the first
  // kill comes later now, and a corpse has to have SETTLED for the grounded
  // check to have anything to look at
  { name: 'night', q: 'seed=7&node=4&play=1&place=street', run: (p) => p.evaluate((n) => __zb.step(n), s(30)), check: GROUNDED },
  { name: 'paused', q: 'seed=7&cal=0&play=1&place=street', run: async (p) => { await p.evaluate((n) => __zb.step(n), s(12)); await p.keyboard.press('KeyP'); await p.waitForTimeout(200); } },
  // a night LEFT FOR NOW: the pause sheet's Gray, and Tonight's deck is the
  // waiting night's one card, still, with Continue under it (2026-09-17)
  { name: 'waiting', q: 'seed=7&cal=0&play=1&place=street', run: async (p) => { await p.evaluate((n) => __zb.step(n), s(12)); await p.keyboard.press('KeyP'); await p.waitForTimeout(200); await p.click('.sh-layer:last-child [data-act="secondary"]'); await p.waitForTimeout(400); } },
  // a desktop framing, for the letterbox
  // the same street by the clock: the grey before dawn, the sun coming up
  // across the lane, and full morning — the second and third boards' hours
  { name: 'predawn', q: 'seed=7&cal=1&play=1', run: async (p) => { await p.evaluate((h) => __zb.clock(h), 5.3); await p.evaluate((n) => __zb.step(n), s(14)); } },
  { name: 'sunrise', q: 'seed=7&cal=1&play=1', run: async (p) => { await p.evaluate((h) => __zb.clock(h), 6.6); await p.evaluate((n) => __zb.step(n), s(14)); } },
  { name: 'morning', q: 'seed=7&cal=2&play=1', run: async (p) => { await p.evaluate((h) => __zb.clock(h), 9.5); await p.evaluate((n) => __zb.step(n), s(18)); } },
  // ── the paddle: every row, at the two hours the design tests it at ──
  // 22:00 inside the lamps, and noon under a white key. `?paddle=` pins the
  // row whether or not it is earned; the ball test is measured, not judged
  ...PADDLE_KINDS.flatMap((kind) => [
    { name: `paddle-${kind}-night`, hour: 22 },
    { name: `paddle-${kind}-noon`, hour: 12 },
  ].map((c) => ({
    name: c.name,
    q: `seed=7&cal=0&play=1&paddle=${kind}`,
    run: async (p) => {
      await p.evaluate((h) => __zb.clock(h), c.hour);
      await p.evaluate((n) => __zb.step(n), s(15));
      await p.evaluate(IN_FLIGHT, 600);
    },
    check: BALL_TEST,
  }))),
  // the paddle as the HUD, close up: a shield spent, charges held, a drop
  // state on the edge — the three readouts the margin gave up
  {
    name: 'paddle-hud', q: 'seed=7&cal=0&play=1', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      __zb.sim.shield = 2;
      __zb.sim.mods.blast = 2;
      __zb.sim.mods.pierceUntil = __zb.sim.tick + 8 * 120;
      __zb.step(30);
    }, s(14)),
  },
  // ── the bearer, close up: mid side-step at a walking pace, skidding
  //    under a fast drag, and glancing back at a breach. The drag is
  //    stated by moving the sim's paddle directly between idle steps —
  //    the rig reads motion off the drawn position, not the input ──
  ...[
    { name: 'bearer-step', per: 0.028, n: 26 },
    { name: 'bearer-skid', per: 0.1, n: 26 },
  ].map((c) => ({
    name: c.name, q: 'seed=7&cal=0&play=1', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate(([n, per, steps]) => {
      __zb.step(n);
      for (let i = 0; i < steps; i++) { __zb.sim.paddle.x += per; __zb.step(1, false); }
    }, [s(12), c.per, c.n]),
  })),
  // ── THE SURVIVORS (2026-09-18): every row at the two hours, under the
  //    ball test — a purple keeper and a gunmetal machine both have to stay
  //    under the ball at noon; then the Keeper's dive at its three beats
  //    (the stretch, the landing, the push-up), posed through `view.demo`
  //    because a real one is a fixed tick only by luck; the Relief on its
  //    short quick stride under a fast drag, snapping its mast at a breach, and
  //    holding the watch with its visor lit (`?held` makes it hold) ──
  ...['keeper', 'relief'].flatMap((kind) => [
    { name: `survivor-${kind}-night`, hour: 22 },
    { name: `survivor-${kind}-noon`, hour: 12 },
  ].map((c) => ({
    name: c.name,
    q: `seed=7&cal=0&play=1&survivor=${kind}&held`,
    run: async (p) => {
      await p.evaluate((h) => __zb.clock(h), c.hour);
      await p.evaluate((n) => __zb.step(n), s(15));
      await p.evaluate(IN_FLIGHT, 600);
    },
    check: BALL_TEST,
  }))),
  ...[
    { name: 'keeper-dive-stretch', after: 0.1 },
    { name: 'keeper-dive-down', after: 0.33 },
    { name: 'keeper-dive-up', after: 0.62 },
  ].map((c) => ({
    name: c.name, q: 'seed=7&cal=0&play=1&survivor=keeper', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate(([n, k]) => {
      __zb.step(n);
      __zb.view.demo('dive', 1);
      __zb.step(k, false);
    }, [s(12), s(c.after)]),
  })),
  {
    name: 'relief-stride', q: 'seed=7&cal=0&play=1&survivor=relief&held', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate(([n, per, steps]) => {
      __zb.step(n);
      for (let i = 0; i < steps; i++) { __zb.sim.paddle.x += per; __zb.step(1, false); }
    }, [s(12), 0.1, 26]),
  },
  {
    name: 'relief-breach', q: 'seed=7&cal=0&play=1&survivor=relief&held', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      const z = __zb.sim.zombies.find((b) => b.alive);
      z.x = __zb.sim.paddle.x + 1.2; z.y = 0.45;
      __zb.step(1, false);
      __zb.step(16, false);
    }, s(12)),
  },
  // ── the survivors on the shelves: the chooser sheet with all three rows
  //    earned (a profile written before the boot), and the Relief's page
  //    with the watches it can take ──
  {
    name: 'survivor-sheet', q: 'seed=7&cal=0&place=street',
    run: async (p) => {
      await p.evaluate(() => localStorage.setItem('zb.profile', JSON.stringify({ v: 1, owned: ['keeper'], dawns: 1, held: { street: 3 } })));
      await p.reload();
      await p.waitForFunction(() => window.__zb !== undefined);
      await fromTitle(p); // Play → Tonight
      await p.waitForTimeout(150);
      await p.click('.sh-layer:last-child [data-act="primary"]'); // → the loadout
      await p.waitForTimeout(250);
      await p.click('.sh-layer:last-child .k-slots .k-slot:nth-child(1)'); // the survivor slot
      await p.waitForTimeout(400);
    },
  },
  {
    name: 'item-survivor-relief', q: 'seed=7&cal=0',
    run: async (p) => {
      await p.evaluate(() => localStorage.setItem('zb.profile', JSON.stringify({ v: 1, owned: ['keeper'], dawns: 1, held: { street: 3 } })));
      await p.reload();
      await p.waitForFunction(() => window.__zb !== undefined);
      await fromTitle(p); // Play → Tonight
      await p.waitForTimeout(150);
      await p.click('.k-tabs__item:nth-child(2)'); // Collection
      await p.waitForTimeout(250);
      await p.click('.sh-layer:last-child .k-poster__hit'); // the card in the middle: the survivor's page
      await p.waitForTimeout(300);
      await p.click('.sh-layer:last-child .k-row:has(.k-row__title:text-is("The Relief"))');
      await p.waitForTimeout(400);
    },
  },
  {
    name: 'bearer-breach', q: 'seed=7&cal=0&play=1', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      const z = __zb.sim.zombies.find((b) => b.alive);
      z.x = __zb.sim.paddle.x + 1.2; z.y = 0.45;
      __zb.step(1, false);
      __zb.step(30, false);
    }, s(12)),
  },
  {
    name: 'bearer-catch', q: 'seed=7&cal=0&play=1', size: { width: 1440, height: 900, dpr: 2 },
    run: (p) => p.evaluate((n) => {
      // step until a catch, then eight ticks into the absorb
      let caught = false;
      for (let i = 0; i < n && !caught; i++) {
        __zb.step(1);
        for (let k = 0; k < __zb.sim.eventCount; k++) if (__zb.sim.events[k].kind === 'paddle') caught = true;
      }
      __zb.step(8);
    }, s(40)),
  },
  // ── the night's own screens (plan §8 P5) ──
  // Each one is reached the way a player reaches it: clear the board, let the
  // result land, press what is in front of you. A screen photographed from a
  // shortcut is a screen nobody has checked the route to.
  ...[
    // `on` is how many times the primary is pressed once the board's own
    // result card has landed. A cleared board leads to what the node owed and
    // then to the map, so one press is one screen along that road.
    { name: 'map', q: 'seed=7&play=1&place=street', on: 1 },
    // THE WIDTH GUARD. The map's nodes are DOM and its roads are an SVG, and
    // for a while the two only agreed at exactly 393: the nodes were absolute
    // pixels while the viewBox was centred in whatever width the field had.
    // A second capture at a width nothing else uses is what would catch that
    // coming back, since every other case here is a phone.
    { name: 'map-wide', q: 'seed=7&play=1&place=street', on: 1, size: { width: 1440, height: 900, dpr: 1 } },
    { name: 'preview', q: 'seed=7&play=1&place=street', on: 1, then: '.rt-hit' },
    // THE LOADOUT ON THE ROAD (2026-09-21): off the map's Loadout row, mid
    // night — backs to The Night, ends in Done, the survivor slot flat
    // because a night is walked as one, and a swap here is the next
    // board's. Nothing photographed it before
    { name: 'loadout-road', q: 'seed=7&play=1&place=street', on: 1, then: '.ng-foot .k-row' },
    // THE HARD ROAD (2026-09-18): the second road out of the first fork —
    // the danger ring on the map above, and here what it costs beside what
    // it pays. A fork is only a decision if both halves are on screen.
    { name: 'preview-hard', q: 'seed=7&play=1&place=street', on: 1, then: ':nth-match(.rt-hit, 2)' },
    // node 1 of this night is a Cache, which pays a find…
    { name: 'find', q: 'seed=7&node=1&play=1&place=street', on: 1 },
    // THE TRADER (2026-09-24): its board cleared, *Take stock* pressed, the
    // stall — for what the night has earned, on a profile with a ball of its
    // own to sell more of
    { name: 'trader', q: 'seed=7&node=4&play=1&place=street&unlock', on: 1 },
    // …and of this one a Brutes, which pays a draft — node 2 since the Street
    // was reshaped (2026-09-20; node 1 is the Shelter and paid nothing, so
    // this still was a map until 2026-09-21)
    { name: 'draft', q: 'seed=1&node=2&play=1&place=street', on: 1 },
    // The last board of the night, so its result card IS Dawn — and on a
    // fresh profile clearing it OPENS Halloway Street's Medium and the Park,
    // so this is also the capture of the Opened list (2026-09-18). The WAIT
    // is what makes that visible: Dawn is a ceremony whose cues land out to
    // 1.85 s on the wall clock, and the Opened list is one of the later
    // ones, so the old 150 ms caught the card with three of its rows still
    // to reveal and the one thing worth checking not yet drawn.
    { name: 'dawn', q: 'seed=7&node=6&play=1&place=street', on: 0, wait: 2400 },
    // …and the same card with nothing left to open, which is the other half
    // of that screen and the one a returning player sees
    { name: 'dawn-again', q: 'seed=7&node=6&play=1&unlock&place=street', on: 0, wait: 2400 },
  ].map((c) => ({
    name: c.name,
    q: c.q,
    ...(c.size ? { size: c.size } : {}),
    run: async (p) => {
      await clearBoard(p);
      for (let i = 0; i < c.on; i++) {
        await p.click('[data-act="primary"]');
        await p.waitForTimeout(250);
      }
      if (c.then) { await p.click(c.then); await p.waitForTimeout(250); }
      await p.waitForTimeout(c.wait ?? 150);
    },
  })),
  // ── THE PARK (2026-09-18): the calibration opener on the terrace at the
  //    two ends of its band, under the ball test in its own lamps; the drop
  //    taking a body; the tide streaming past the pool; and the night's
  //    casts over both places, measured like any hour ──
  {
    name: 'park-night', q: 'seed=7&cal=0&play=1&place=park',
    run: async (p) => { await p.evaluate((h) => __zb.clock(h), 23.5); await p.evaluate((n) => __zb.step(n), s(15)); await p.evaluate(IN_FLIGHT, 600); },
    check: BALL_TEST,
  },
  // 16 s until 2026-09-19: a walker takes two hits now, so nothing had died
  // and settled by then and the grounded check had nothing to look at
  { name: 'park-small-hours', q: 'seed=7&cal=1&play=1&place=park', run: async (p) => { await p.evaluate((h) => __zb.clock(h), 4.5); await p.evaluate((n) => __zb.step(n), s(26)); }, check: GROUNDED },
  { name: 'park-wide', q: 'seed=7&cal=0&play=1&place=park', size: { width: 1440, height: 900, dpr: 1 }, run: async (p) => { await p.evaluate((h) => __zb.clock(h), 23.5); await p.evaluate((n) => __zb.step(n), s(16)); } },
  { name: 'park-entering', q: 'seed=7&cal=2&play=1&place=park', run: async (p) => { await p.evaluate((h) => __zb.clock(h), 1.5); await p.evaluate((n) => __zb.step(n, false), s(9)); } },
  {
    name: 'park-fall', q: 'seed=7&cal=0&play=1&place=park',
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      const sim = __zb.sim;
      // over the edging, mid-trip: the long stretch a shove sends a body over
      const t = __zb.CONFIG.scenes.park.lane.trip;
      const z = sim.zombies.find((b) => b.alive);
      z.x = 0.3; z.y = (t.from + t.to) / 2; z.kx = -3;
      __zb.step(45, false);
    }, s(14)),
  },
  // (the fifth board's own hour is morning; the park is played in the dark,
  // so the still is taken at two)
  { name: 'park-tide', q: 'seed=7&node=5&play=1&place=park&shape=tide&hour=2', run: (p) => p.evaluate((n) => __zb.step(n), s(70)), check: GROUNDED },
  // a board the park's own generator made, mid-night: the crowd the place
  // brings (`SceneDef.horde`), thickest as the third push lands. Depth 5 at
  // 90 s since the Park went eight deep (2026-09-20): its pace stretches
  // every arrival 2.6×, and measured with the reference driving, no
  // mid-night board here has a body down before 60 s — depth 3 at 30 s had
  // one hit and nothing on the road for GROUNDED to check; depth 5 at 90 s
  // has thirteen up and nine down, which is the picture
  { name: 'park-horde', q: 'seed=7&node=5&play=1&place=park&hour=1.5', run: (p) => p.evaluate((n) => __zb.step(n), s(90)), check: GROUNDED },
  // ── THE TEMPLE (2026-09-22): the free place and the siege. A calibration
  //    board on its set under the ball test (the checkerboard is the risk);
  //    the siege itself a minute in with the reference driving, the crowd
  //    up and bodies down for the grounded check; a wide window for the
  //    void, the fragments and the stars; a body going over the edge ──
  {
    name: 'temple-night', q: 'seed=7&cal=0&play=1&place=illuminati',
    run: async (p) => { await p.evaluate((n) => __zb.step(n), s(15)); await p.evaluate(IN_FLIGHT, 600); },
    check: BALL_TEST,
  },
  { name: 'temple-siege', q: 'seed=7&play=1&place=illuminati', run: (p) => p.evaluate((n) => __zb.step(n), s(75)), check: GROUNDED },
  { name: 'temple-wide', q: 'seed=7&cal=0&play=1&place=illuminati', size: { width: 1440, height: 900, dpr: 1 }, run: (p) => p.evaluate((n) => __zb.step(n), s(16)) },
  { name: 'temple-entering', q: 'seed=7&cal=2&play=1&place=illuminati', run: (p) => p.evaluate((n) => __zb.step(n, false), s(9)) },
  {
    name: 'temple-fall', q: 'seed=7&cal=0&play=1&place=illuminati',
    run: (p) => p.evaluate((n) => {
      __zb.step(n);
      const sim = __zb.sim;
      // over the right-hand balustrade, mid-lane: the edge on the side the park never had
      const z = sim.zombies.find((b) => b.alive);
      z.x = 8.7; z.y = 12; z.kx = 3;
      __zb.step(45, false);
    }, s(14)),
  },
  ...[
    { name: 'park-blood', q: 'seed=7&cal=0&play=1&place=park&sky=blood', hour: 0.5 },
    { name: 'park-frost', q: 'seed=7&cal=0&play=1&place=park&sky=frost', hour: 0.5 },
    { name: 'street-blood', q: 'seed=7&cal=0&play=1&sky=blood', hour: 23.5 },
    // ── THE SPECIAL ROUNDS (2026-09-18). `?special=` pins the game's own
    //    row rather than the renderer's cast, so these also exercise what a
    //    special does to the HORDE and the line the board card says.
    //    Each at both ends of the band it can open at, under the ball test:
    //    a special may change the picture without limit and the ball has to
    //    stay the brightest thing on the screen through all of it. The
    //    BLACKOUT is the one that had to be looked at rather than measured —
    //    with the lamps at a tenth, what the shot is for is whether the
    //    breach line and the ball still read as the only two things you can
    //    steer by.
    { name: 'special-blackout', q: 'seed=7&cal=0&play=1&special=blackout', hour: 23.5 },
    { name: 'special-blackout-late', q: 'seed=7&cal=0&play=1&special=blackout', hour: 5.2 },
    { name: 'special-murk', q: 'seed=7&cal=0&play=1&special=fog', hour: 23.5 },
    { name: 'special-murk-late', q: 'seed=7&cal=0&play=1&special=fog', hour: 5.2 },
    { name: 'special-blood', q: 'seed=7&cal=0&play=1&special=blood', hour: 0.5 },
    { name: 'special-frost', q: 'seed=7&cal=0&play=1&special=frost', hour: 0.5 },
  ].map((c) => ({
    name: c.name, q: c.q,
    run: async (p) => { await p.evaluate((h) => __zb.clock(h), c.hour); await p.evaluate((n) => __zb.step(n), s(15)); await p.evaluate(IN_FLIGHT, 600); },
    check: BALL_TEST,
  })),
  { name: 'desktop', q: 'seed=7&cal=0&play=1', size: { width: 1440, height: 900, dpr: 1 }, run: (p) => p.evaluate((n) => __zb.step(n), s(18)) },
  // The same moment on the other common phones and a tablet, so the fit can
  // be judged across sizes: a 19.5:9 iPhone, a 20:9 Android, the 16:9 SE
  // (height-bound: the arena narrows and the flanks show), and an iPad.
  { name: 'iphone15', q: 'seed=7&cal=0&play=1', size: { width: 393, height: 852, dpr: 2 }, run: (p) => p.evaluate((n) => __zb.step(n), s(16)) },
  { name: 'pixel8', q: 'seed=7&cal=0&play=1', size: { width: 412, height: 915, dpr: 2 }, run: (p) => p.evaluate((n) => __zb.step(n), s(16)) },
  { name: 'se', q: 'seed=7&cal=0&play=1', size: { width: 375, height: 667, dpr: 2 }, run: (p) => p.evaluate((n) => __zb.step(n), s(16)) },
  { name: 'ipad', q: 'seed=7&cal=0&play=1', size: { width: 820, height: 1180, dpr: 2 }, run: (p) => p.evaluate((n) => __zb.step(n), s(16)) },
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
      // a phone, unless the case asks for a MOUSE: the shelf's arrows are a
      // hover affordance a touch screen never shows
      const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.dpr, hasTouch: !c.mouse });
      const page = await ctx.newPage();
      const errors = [];
      page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('pageerror', (e) => errors.push(String(e)));
      // `hold=1` freezes the clock from boot, so the case starts at tick 0 no
      // matter how loaded the machine is. Calling __zb.hold(true) after the
      // page is live raced the frame loop and cost a handful of ticks.
      // A CASE MAY SEED THE PROFILE (2026-09-21): a screen whose state is
      // "has some scrap and not this row" — the buy sheet — is neither the
      // fresh profile nor `?unlock`'s. Written before the app boots, read by
      // `load()` like any save, salvaged like any save.
      if (c.profile) await page.addInitScript((p) => localStorage.setItem('zb.profile', JSON.stringify(p)), c.profile);
      await page.goto(`${server.url}/?${c.q}&hold=1`);
      await page.waitForFunction(() => window.__zb !== undefined, null, { timeout: 20_000 });
      await page.waitForTimeout(150);
      await c.run(page);
      // long enough for the place card's fade-out to finish, or every still
      // catches it half gone
      await page.waitForTimeout(240);
      const file = `${OUT}/${c.name}.png`;
      await page.screenshot({ path: file });
      const state = await page.evaluate(() => __zb.state());
      const perf = await page.evaluate(() => __zb.perf());
      const gl = await page.evaluate(() => {
        const dbg = __zb.view && document.querySelector('canvas').getContext('webgl2');
        const ext = dbg && dbg.getExtension('WEBGL_debug_renderer_info');
        return ext ? dbg.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'n/a';
      });
      const complaints = c.check ? await c.check(page) : [];
      errors.push(...complaints);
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
