// Boot + frame loop + handler policy. The sim steps at a fixed rate from an
// accumulator; the renderer interpolates between the last two ticks. Nothing
// physical is ever driven by a render frame's dt (plan §3).

import type * as THREE from 'three';
import { Vector3 } from 'three';
import { CONFIG, type BallKind, type EncounterDef, type PaddleKind, type SceneKind } from './config.ts';
import { Run } from './meta/run.ts';
import type { NightNode } from './meta/night.ts';
import { type Profile, ballFor, contractsAfter, dailyOpen, keepFind, paddleFor, recordDaily, recordNight, unlockedBalls, unlockedPaddles, unlockedPlaces } from './meta/profile.ts';
import { dailySeed, dayNumber } from './meta/daily.ts';
import { load, save } from './app/save.ts';
import { spend } from './meta/profile.ts';
import { Sim } from './sim/sim.ts';
import { autopilot } from './sim/autopilot.ts';
import { Recorder } from './sim/replay.ts';
import type { SimInput } from './sim/types.ts';
import { approach, smoothstep } from './math.ts';
import { createStage, type Stage, tierFor } from './render/stage.ts';
import { BONE_COUNT } from './render/body.ts';
import { createView } from './render/view.ts';
import { createFx } from './render/fx.ts';
import { createScenery } from './render/set/scenery.ts';
import { createHud } from './app/hud.ts';
import { createShell, type Screen } from './ui/shell.ts';
import { createRunScreens } from './ui/screens/run.ts';
import { nightMap } from './ui/screens/night.ts';
import { takeOne, theFind } from './ui/screens/draft.ts';
import { type PickActions, chooseBall, choosePaddle, loadout } from './ui/screens/loadout.ts';
import { tabScreen } from './ui/screens/between.ts';
import type { Between } from './ui/screens/between-shell.ts';
import type { TabId } from './ui/kit/index.ts';
import { boardFor } from './meta/board.ts';
import { hhmm } from './ui/format.ts';
import { createInput } from './input/input.ts';
import { enterDisplayNow, onHidden } from './app/display.ts';
import { fatal, installErrorTraps } from './app/errors.ts';
import { installDev } from './app/dev.ts';
import { $ } from './app/dom.ts';

installErrorTraps();

const params = new URLSearchParams(location.search);
/** `?node=3` opens tonight's route at its fourth board — the dev keys drive
 *  the same number. The run still starts on a full sheet of lives. */
let startNode = Math.max(0, Number(params.get('node') ?? 0) || 0);
/** …and `?cal=1` pins one of the three calibration boards at every node, so
 *  the screenshot harness photographs the same board it always has, whatever
 *  the night generates (`CONFIG.run.calibration`). */
const calParamBase = params.has('cal')
  ? CONFIG.run.calibration[Math.min(CONFIG.run.calibration.length - 1, Math.max(0, Number(params.get('cal')) || 0))]
  : null;
/** `?layout=wreck` lays a named layout's hazards onto the pinned board,
 *  verbatim and unjittered, so the shots harness photographs the same
 *  hazards it always has. Dev and harness only; the calibration rows
 *  themselves stay clean. */
const layoutRow = CONFIG.board.layouts.find((l) => l.name === params.get('layout'));
const calParam = calParamBase && layoutRow
  ? {
    ...calParamBase,
    ...(layoutRow.blocks ? { blocks: layoutRow.blocks } : {}),
    ...(layoutRow.bars ? { bars: layoutRow.bars } : {}),
    ...(layoutRow.gap ? { gap: layoutRow.gap } : {}),
    ...(layoutRow.line ? { hazardLine: layoutRow.line } : {}),
  }
  : calParamBase;
const seedParam = params.get('seed');
/** `?paddle=blade` and `?ball=frost` open every night on that row whether or
 *  not it is earned — the shots harness photographs each row this way. Dev
 *  and harness only. */
const rowParam = <K extends string>(table: Record<K, unknown>, key: string): K | null => {
  const v = params.get(key) ?? '';
  return v in table ? v as K : null;
};
const paddleParam = rowParam<PaddleKind>(CONFIG.paddles, 'paddle');
const ballParam = rowParam<BallKind>(CONFIG.balls, 'ball');
/** `?hour=6.5` opens every board at that hour instead of its own, so a place
 *  can be looked at in any light without editing the table */
const hourParam = params.has('hour') ? Number(params.get('hour')) : NaN;
/** `?pitch=42&far=0.74` re-aim the camera — the pitch in degrees, the
 *  convergence as the far end's scale — how the shots grid photographs the
 *  dial, and a look at it without editing the table. The dev keys move the
 *  same two numbers. */
const pitchParam = params.has('pitch') ? Number(params.get('pitch')) : NaN;
const farParam = params.has('far') ? Number(params.get('far')) : NaN;
let auto = params.has('auto');
// `?hold=1` boots with the frame loop's clock already frozen, so a harness can
// take control before a single tick has run. Without it `__zb.hold(true)`
// races the RAF loop: under load the game steps a few ticks first, and two
// runs of the same (seed, tick) case are then not the same picture.
let hold = params.has('hold');

const canvas = $<HTMLCanvasElement>('scene');
let stage: Stage;
try {
  // `?quality=phone|wide` pins the tier (`render.perf`); otherwise the screen decides
  stage = createStage(canvas, tierFor(params.get('quality')));
} catch (e) {
  fatal('This browser could not start WebGL 2, which Zombie Breakout needs. ' + (e as Error).message, e);
  throw e;
}
if (Number.isFinite(pitchParam) || Number.isFinite(farParam)) {
  const s = stage.spec();
  stage.view(Number.isFinite(pitchParam) ? pitchParam * (Math.PI / 180) : s.pitch, Number.isFinite(farParam) ? farParam : s.farScale);
}

const view = createView(stage);
const fx = createFx(stage);
const scenery = createScenery(stage);

let profile = load();
let banked = false;
let run = newNight(seedParam ? Number(seedParam) >>> 0 : freshSeed());
let sim = new Sim(run.seed, run.board(), run.ledger());
let recorder = new Recorder();
let running = false;
let paused = false;
let acc = 0;
/** delay before a result screen, so the last kill's feedback lands first */
let screenAt = -1;
const inp: SimInput = { move: 0, target: NaN, launch: false };
/** the place last announced, so the card shows on arriving somewhere new and
 *  not on every board played there */
let announced: SceneKind | null = null;
/** a board waiting to be NAMED — said when it is first seen, not when it
 *  opens. Play opens the board and then puts Tonight over it, and a toast
 *  fired under a screen has faded before anyone could read it. */
let announce = false;

/**
 * THE NIGHT IS THE DATE'S. Everyone who opens the app on the same day walks
 * the same route, which is what makes the daily a fair contest and what
 * `meta/daily.ts` was built for — the start menu's eye field has been drawing
 * from it since P3, and the run itself had been on a random seed until now,
 * which quietly made the loadout's own copy untrue.
 *
 * `?seed=` still overrides it, because looking at a particular night is what
 * the dev switches are for.
 */
function freshSeed(): number {
  return dailySeed();
}

/** A run over tonight's route, through the places the profile has opened. A
 *  place unlocks by a feat, so a new player's nights are all street. */
function newNight(seed: number): Run {
  return new Run({ seed, at: startNode, pin: calParam, places: unlockedPlaces(profile), paddle: paddleParam ?? paddleFor(profile), ball: ballParam ?? ballFor(profile) });
}

/**
 * The night is over: fold it into the profile and write it down. Guarded,
 * because two paths end a night — the last board finishing, and the pause
 * sheet's two ways out — and a night banked twice is a night paid twice.
 */
function bankNight(): void {
  if (banked) return;
  banked = true;
  profile = recordNight(profile, run);
  // …and the day's one scored attempt, if it has not been spent already
  if (!seedParam && !calParam) profile = recordDaily(profile, dayNumber(), run.score);
  save(profile);
}

/** what the HUD's centre column says: which board of the night, and its name */
function boardLine(): string {
  return `${run.depth + 1}/${run.length} · ${sim.encounter.name}`;
}

/**
 * A BOARD IS NOW ON SCREEN. Every way into one comes through here — a new
 * night, a road taken off the map, a practice board — because the three of
 * them were the same eleven lines written out three times, and the copy in
 * `walk` had already lost `acc = 0`: the accumulator carried the leftover
 * fraction of the last board's tick into the first frame of the next one.
 */
function openBoard(): void {
  input.reset(); view.reset(); fx.reset();
  setScene();
  running = true;
  paused = false;
  acc = 0;
  screenAt = -1;
  screens.show(null, view0());
}

/** dress the board the sim is on — the place, and the light the horde stands
 *  in — and name it if we have arrived somewhere new */
function setScene(): void {
  view.show(sim.encounter, scenery.show(sim.encounter));
  if (Number.isFinite(hourParam)) scenery.clock(hourParam);
  announce = true;
}

/** the board is in front of the player now: name where it is set, if that
 *  is new, and then the board — the HUD carries neither as a title */
function announceBoard(): void {
  announce = false;
  const fresh = sim.encounter.scene !== announced;
  announced = sim.encounter.scene;
  hud.board(boardLine(), fresh ? CONFIG.scenes[announced].name : undefined);
}

const hud = createHud();
const shell = createShell();
const screens = createRunScreens(shell, {
  // Play does not open a board: it opens Tonight, which is the between-night
  // home and the only place the tab bar exists (W2)
  onPlay() { enterDisplayNow(); newRun(true); },
  onResume() { paused = false; screens.show(null, view0()); },
  // AN ENDING LEADS HOME. Another go opens the loadout over Tonight, so the
  // player passes the screen that says the day's attempt is spent; it used to
  // drop them straight into board one of a new night, unscored and unsaid.
  onRestart() {
    if (run.practice) { screens.show(null, view0()); showTab('collection'); return; }
    newRun(true);
    openLoadout();
  },
  onHome() {
    if (run.practice) { screens.show(null, view0()); showTab('collection'); return; }
    newRun(true);
  },
  // a cleared board leads to what the node owed and then to the map. The map
  // is where the next board is chosen, so nothing here picks a road.
  onNext() { betweenBoards(); },
  onLeave() { endNight(); },
  // the best comes off the HUD and onto the endings, where comparing is the
  // point: the profile's, or tonight's if it has already beaten it
}, () => Math.max(profile.stats.best, run.score, sim.score));
const input = createInput(canvas, stage, () => sim.paddle.x, togglePause);

function newRun(viaLoadout = false, seed = seedParam ? Number(seedParam) >>> 0 : freshSeed()): void {
  run = newNight(seed);
  begin();
  // the board is dressed and waiting underneath while Tonight is read
  if (viaLoadout) showTab('tonight');
}

/** a new RUN's first board: everything `openBoard` does, plus the things that
 *  belong to a run rather than to a board */
function begin(): void {
  sim = new Sim(run.seed, run.board(), run.ledger());
  recorder = new Recorder();
  announced = null;
  banked = false;
  openBoard();
}

// ── the between-night screens (plan §8 P7) ────────────────────────────────

/** What the four tabs and everything off them are drawn from. Rebuilt on each
 *  draw so a tab redrawn after a contract is claimed reads the new profile —
 *  there is no state in a screen, only handles it kept. */
function between(): Between {
  return {
    profile,
    run,
    day: dayNumber(),
    shell,
    onTab: showTab,
    onPlay: openLoadout,
    onPractice: startPractice,
    onProfile(next) {
      profile = next;
      save(profile);
      showTab((shell.top() as TabId) ?? 'tonight');
    },
  };
}

function showTab(id: TabId): void {
  // the Stocktake contract steers at the collection — a contract selling the
  // collection, which is the healthiest kind of ad (docs/night.md). This is
  // the counter behind it, and it only ever ticks once.
  if (id === 'collection' && !profile.contracts.collection) {
    profile = contractsAfter({ ...profile, contracts: { ...profile.contracts, collection: 1 } });
    save(profile);
  }
  // a tab tapped from a page PUSHED over one unwinds to the tab layer
  // first — replace alone stranded the parent beneath the new tab
  while (shell.depth() > 1) shell.pop();
  shell.replace(() => tabScreen(id, between()));
}

/** W3: the last thing between Tonight and the first board */
function openLoadout(): void {
  shell.push(loadoutScreen);
}

function loadoutScreen(): ReturnType<typeof loadout> {
  return loadout(run, {
    // the board was opened under Tonight with the ledger as it stood then; a
    // paddle or a ball chosen since has to reach it, and the board has not
    // ticked
    onStart() {
      if (sim.paddleKind !== run.paddleKind || sim.ballKind !== run.ballKind) sim.startBoard(run.board(), run.ledger());
      shell.clear();
    },
    onBack: () => shell.pop(),
    onCollection: () => { shell.pop(); showTab('collection'); },
    // W4's shape for each live slot: a sheet over the loadout
    onChoosePaddle: chooser<PaddleKind>(choosePaddle, (kind) => { run.paddleKind = kind; profile = { ...profile, paddle: kind }; }),
    onChooseBall: chooser<BallKind>(chooseBall, (kind) => { run.ballKind = kind; profile = { ...profile, ball: kind }; }),
  }, profile);
}

/** A W4 sheet's wiring, the same for the shield and the ball: a pick is the
 *  run's for tonight and the profile's for every night after; a priced row
 *  is bought first, never on credit, and the sheet redraws to show it. */
function chooser<K extends string>(
  open: (run: Run, profile: Profile, a: PickActions<K> & { onClose(): void }) => Screen,
  equip: (kind: K) => void,
): () => void {
  const a = {
    onPick(kind: K) {
      equip(kind);
      save(profile);
      shell.pop();
      shell.replace(loadoutScreen);
    },
    onBuy(kind: K, cost: number) {
      profile = spend(profile, cost, kind);
      save(profile);
      shell.replace(() => open(run, profile, a));
    },
    onClose: () => shell.pop(),
  };
  return () => shell.push(() => open(run, profile, a));
}

/**
 * A practice board: one board, in a chosen place, at the hour a chosen band
 * opens at. It pays nothing — `Run.practice` is what `recordNight` refuses —
 * so it is a `Run` like any other and the ledger, the HUD and the result
 * screens need to know nothing about it.
 */
function startPractice(scene: SceneKind, band: number): void {
  const b = CONFIG.night.bands[band];
  const hour = (CONFIG.night.from + (b.from + b.to) / 2) % 24;
  // the threat a night would ask for at that hour, so practising a band is
  // practising the boards that band actually holds
  const depth = Math.round(((b.from + b.to) / 2 / CONFIG.night.span) * (CONFIG.night.nodes - 1));
  const node = { id: 0, depth, lane: 0, type: 'horde' as const, scene, hour, threat: CONFIG.night.threat.base + CONFIG.night.threat.step * depth, roads: [] };
  // practice is not the daily and must not be the same board twice, so this
  // is the ONE place that still wants a seed off the clock
  const seed = (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
  run = new Run({ seed, practice: true, pin: boardFor(seed, node), paddle: paddleParam ?? paddleFor(profile), ball: ballParam ?? ballFor(profile) });
  begin();
}

/** the board that is being played, the night it sits in, and whether today's
 *  scored attempt is already gone — what every screen around the board is
 *  drawn from */
function view0(): { sim: Sim; run: Run; spent: boolean } {
  return { sim, run, spent: !dailyOpen(profile, dayNumber()) };
}

// ── between boards: what the node owed, then the map ──────────────────────

/**
 * The stretch of a night that is not a board. A node pays before the map is
 * reached, so a draft is answered while the board that earned it is still
 * under the screen; then the map, which is the only place a road is chosen.
 */
function betweenBoards(): void {
  screens.show(null, view0());
  // a practice board is one board and leads nowhere: it goes back to the
  // shelf it was started from rather than onto a route it is not walking
  if (run.practice) { showTab('collection'); return; }
  if (run.owed === 'perk') shell.push(() => takeOne(run, { onDone: betweenBoards }));
  // a find hands over a row the player does not own yet, or pays scrap for
  // one they do; the profile is what remembers it, so the app writes it down
  else if (run.owed === 'find') {
    shell.push(() => theFind(run, profile.owned, {
      onDone: betweenBoards,
      onKeep(id) { profile = keepFind(profile, id); save(profile); },
    }));
  }
  else shell.push(() => nightMap(run, { onWalk: walk, onLeave: endNight }, shell));
}

/** take a road: the board on that node opens, dressed for its place and hour */
function walk(node: NightNode): void {
  run.go(node);
  sim.startBoard(run.board(), run.ledger());
  openBoard();
}

/** the way out of a night that is not an ending: the pause sheet's Leave and
 *  the map's. What was banked is kept; the day's attempt is spent, and the
 *  sheet says so. (The design's third way out, Abandon, keeps a run to come
 *  back to; there is no resumable run yet, so there is no button.) */
function endNight(): void {
  run.leave(true);
  bankNight();
  paused = false;
  screenAt = -1;
  screens.show('over', view0());
}

function togglePause(): void {
  if (!running || screens.current() !== null && screens.current() !== 'pause') return;
  paused = !paused;
  screens.show(paused ? 'pause' : null, view0());
}

onHidden(() => { if (running && !paused && screens.current() === null) togglePause(); });

const IDLE: SimInput = { move: 0, target: NaN, launch: false };
let idleInput = false;

function stepOnce(): void {
  if (auto) autopilot(sim, inp);
  else if (idleInput) { inp.move = IDLE.move; inp.target = IDLE.target; inp.launch = IDLE.launch; }
  else input.poll(inp);
  recorder.record(sim.tick, inp);
  sim.step(inp);
  view.consume(sim);
  fx.consume(sim);
  hud.consume(sim);
}

/** How hard the breach line is glowing: how close the nearest body is to it,
 *  full the moment anything commits. The sim computes it; this is only the
 *  name the render loop calls it by. */
const pulse = (): number => sim.threat;
const CEREMONY = CONFIG.render.ceremony;
/** how much of the breach line's red is left. THE RED DIES WHEN THE BOARD
 *  IS WON (`render.ceremony.redOut`) — the threat is over, and the line
 *  going out as the bearer stands down is the street saying so. A loss
 *  keeps its red, and a fresh board eases it back in. */
let breachRed = 1;

// ── loop ────────────────────────────────────────────────────────────────
const perf = { stepMs: 0, renderMs: 0, drawCalls: 0, triangles: 0, fps: 0, hz: 0 };
let last = performance.now();
let chromeShown = true;
/** the display's own rate, as the interval between animation frames, eased */
let rafMs = 1000 / 60;
let lastRaf = last;
let rafCount = 0;

function frame(now: number): void {
  // THE CAP (`render.perf.fps`): the loop runs at the display's rate, and a
  // 120 Hz phone is twice the GPU work for nothing. When the display is
  // well over the cap, only every Nth frame runs — the rest are skipped
  // whole, no dt, no step, no draw — and the time they covered lands in
  // the next frame's dt. N is the display's rate over the cap, rounded, so
  // 120 and 240 Hz render at 60, 144 at 72, and 90 keeps its 90 rather
  // than juddering at 45 (the 1.5× threshold).
  const raw = now - lastRaf;
  lastRaf = now;
  if (raw > 0 && raw < 100) rafMs += (raw - rafMs) * 0.1;
  perf.hz = 1000 / rafMs;
  const cap = CONFIG.render.perf.fps;
  const every = perf.hz > cap * 1.5 ? Math.max(1, Math.round(perf.hz / cap)) : 1;
  if (++rafCount % every !== 0) return;

  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1; // a tab-out is not a physics event
  perf.fps += (1 / Math.max(1e-3, dt) - perf.fps) * 0.05;

  // A BOARD UNDER A SCREEN DOES NOT TICK, and `screens.current() === null` is
  // the whole of that rule. Pressing Play opens the board and THEN pushes
  // Tonight over it, so without this the night's first board ran for as long
  // as the player spent reading — and `ready` is not a waiting phase: `step`
  // spawns the waves and walks the horde in whether or not the ball has been
  // served. Measured on 2026-09-15: thirty-five seconds in the menus and the
  // first board opened with all six bodies already walking and none left off
  // screen; a minute and the shield was gone and a life with it, spent on a
  // board the player had not yet seen.
  //
  // This is the same rule the chrome follows a few lines down — if a screen is
  // up, the street is scenery — and the pause sheet needs no exception,
  // because pausing already sets `paused`.
  //
  // Note the shots harness could never have caught this: it holds the frame
  // clock and steps by hand, so `live` is false there whatever is on screen.
  // The guard for it is in `scripts/smoke.mjs`, which runs in real time.
  const live = running && !paused && !hold && screens.current() === null
    && (sim.phase === 'ready' || sim.phase === 'playing');
  if (live) {
    acc += dt;
    const t0 = performance.now();
    let steps = 0;
    while (acc >= sim.dt && steps < CONFIG.sim.maxStepsPerFrame) {
      stepOnce();
      acc -= sim.dt;
      steps++;
    }
    if (steps === CONFIG.sim.maxStepsPerFrame) acc = 0; // hitch: drop time, don't spiral
    perf.stepMs += (performance.now() - t0 - perf.stepMs) * 0.05;
  }
  if (running && screens.current() === null && (sim.phase === 'cleared' || sim.phase === 'over')) {
    if (screenAt < 0) screenAt = now + 900;
    else if (now >= screenAt) {
      // the ledger comes back to the run here, before anything reads it: the
      // result screens are the first thing to show a night-level number
      run.finish(sim);
      if (run.done) bankNight();
      const endId = run.outcome === 'dawn' ? 'dawn' : run.done ? 'over' : 'cleared';
      // THE DAY BREAKS BEHIND THE DAWN SCREEN (`render.ceremony.dawn`):
      // the clock winds forward live — lamps dying, the key climbing, the
      // murk lifting — the whole lighting rig as the fireworks. Proved by
      // `scripts/smoke.mjs`, the way anything about time passing is.
      if (endId === 'dawn') scenery.sweep(Math.max(CEREMONY.dawn.to, scenery.hour() + CEREMONY.dawn.rise), CEREMONY.dawn.seconds);
      screens.show(endId, view0());
      screenAt = -1;
    }
  }

  // THE BOARD'S CHROME HIDES UNDER A SCREEN. Paddle, ball, hit rings, drops
  // and the breach line are the game's own UI in world space; under the map,
  // a draft or a tab the street is scenery, and a teal bar sitting under
  // every list was the tell. The pause sheet is the one exception — a paused
  // game shows its state.
  const chromeOn = screens.current() === null || screens.current() === 'pause';
  if (chromeOn !== chromeShown) { chromeShown = chromeOn; view.chrome(chromeOn); stage.chrome(chromeOn); }
  if (announce && running && screens.current() === null) announceBoard();

  const alpha = live ? acc / sim.dt : 1;
  const r0 = performance.now();
  stage.follow(stage.wx(sim.paddle.x));
  // THE MENU DOLLY (`render.camera.menu`): Tonight's hero window is a hole
  // to the live street, and the card happens to sit over the fogged
  // corridor — the dolly slides the camera down-lane so the window frames
  // the mid-lane instead, and eases home the moment play is next.
  stage.menu((screens.current() as string | null) === 'tonight' ? 1 : 0);
  // THE PUNCH-IN rides the 900 ms above: eased in over the window, and let
  // go the moment a screen covers the board (the chrome is hidden under
  // one, so there is nobody to dolly toward). `render.camera.punch`.
  stage.punch(screenAt >= 0 ? smoothstep((now - (screenAt - 900)) / 900) : 0, stage.wx(sim.paddle.x), stage.wz(sim.paddle.y - 0.4));
  // THE LAST KILL HANGS (`render.ceremony.slow`): through the punch-in on
  // a CLEARED board, presentation time runs slow — the sim is over, and fx
  // and puppets integrate render dt, so the final body's fall and its
  // thrown parts tumble through the dolly in slow time. A loss gets none:
  // defeat is quiet. The camera and the clock stay on real time.
  const slowmo = screenAt >= 0 && sim.phase === 'cleared' ? CEREMONY.slow : 1;
  breachRed += ((sim.phase === 'cleared' ? 0 : 1) - breachRed) * approach(CEREMONY.redOut, dt);
  stage.update(dt, pulse(), breachRed);
  scenery.update(dt);
  view.update(sim, alpha, dt * slowmo);
  fx.update(dt * slowmo);
  hud.update(sim, dt * 1000, scenery.hour());
  // the start menu is its own art and covers the board completely, so the
  // street behind it is drawn for nobody. Everything above still ticks —
  // the scene has to be current the moment Play uncovers it.
  if (!screens.covered()) stage.renderer.render(stage.scene, stage.camera);
  perf.renderMs += (performance.now() - r0 - perf.renderMs) * 0.05;
  perf.drawCalls = stage.renderer.info.render.calls;
  perf.triangles = stage.renderer.info.render.triangles;
}

stage.renderer.setAnimationLoop(frame);

// ── the dev keys: any board of the night, any hour. Out of a deploy build. ──
if (import.meta.env.DEV) {
  const said = (): void => hud.toast(`${boardLine()} · ${CONFIG.night.types[run.node.type].label} · ${hhmm(scenery.hour())}`);
  installDev({
    board: () => run.depth,
    // a new run opened at that node, since a night's ledger cannot be rewound
    open(i) { startNode = i; newRun(); said(); },
    wind(hours) { scenery.clock(scenery.hour() + hours); said(); },
    view(dPitch, dFar) {
      const DEG = Math.PI / 180;
      const s = stage.spec();
      stage.view(s.pitch + dPitch * DEG, s.farScale + dFar);
      hud.toast(`camera · pitch ${Math.round(s.pitch / DEG)}° · far end ${s.farScale.toFixed(2)}`);
    },
    perf: () => `${Math.round(perf.fps)} fps of ${Math.round(perf.hz)} Hz · render ${perf.renderMs.toFixed(2)} ms · step ${perf.stepMs.toFixed(2)} ms · ${perf.drawCalls} draws · ${(perf.triangles / 1000).toFixed(0)} k tris · ${stage.tier} tier · ${window.devicePixelRatio}× dpr`,
  });
}

// ── start ───────────────────────────────────────────────────────────────
// the title sits over the first board's street, so it is dressed before Play
view.show(sim.encounter, scenery.show(sim.encounter));
if (params.has('play')) newRun();
else screens.show('title', view0());

// ── debug handle (the screenshot harness drives the game through this) ──
declare global {
  interface Window { __zb?: ZbDebug }
}
interface ZbDebug {
  readonly sim: Sim;
  CONFIG: typeof CONFIG;
  /** bones per body block in the 'bodies' mesh. The harness used to derive
   *  this by dividing the mesh's count, which stopped working when the
   *  detached-parts pool moved into the same mesh (`render/parts.ts`). */
  bones: number;
  /** freeze the RAF-driven stepping so `step` is the only clock */
  hold(on: boolean): void;
  /** advance n ticks — the autopilot plays, or nobody does (idle input; the
   *  real controls are NOT polled, so a still can't be disturbed) — and draw once */
  step(n: number, useAuto?: boolean): void;
  setAuto(on: boolean): void;
  play(seed?: number): void;
  state(): Record<string, unknown>;
  perf(): typeof perf;
  replay(): { seed: number; board: EncounterDef; frames: ReturnType<Recorder['frames']['slice']> };
  /** the input log's frame count, for a "the recorder is recording" check */
  hud: typeof hud;
  /** the live scene and camera, for harness probes (fog ranges, framing) */
  scene: THREE.Scene;
  camera: THREE.Camera;
  fx: typeof fx;
  view: typeof view;
  /** set the sky's clock, 0..24 — a still at a chosen hour */
  clock(hour: number): void;
  /** THE BALL TEST, measured: the brightest pixel (0..1 luma) inside the
   *  screen box of a sim-space box `x0..x1 × y0..y1` between heights `h0`
   *  and `h1`, read straight off the drawing buffer after a render. The
   *  harness asks it about the paddle and about the ball, and fails a paddle
   *  row that out-shouts the thing you are meant to track. */
  sample(x0: number, y0: number, x1: number, y1: number, h0: number, h1: number): number;
}
window.__zb = {
  get sim() { return sim; },
  CONFIG,
  bones: BONE_COUNT,
  hold(on) { hold = on; },
  step(n, useAuto = true) {
    const was = auto;
    auto = useAuto;
    idleInput = !useAuto;
    // the presentation advances with every tick too, so debris, rings and
    // trails are where a real frame loop would have them
    for (let i = 0; i < n; i++) {
      stepOnce();
      stage.follow(stage.wx(sim.paddle.x));
      stage.update(sim.dt, pulse());
      scenery.update(sim.dt);
      fx.update(sim.dt);
      view.update(sim, 1, sim.dt);
    }
    auto = was;
    idleInput = false;
    hud.update(sim, n * sim.dt * 1000, scenery.hour());
    stage.renderer.render(stage.scene, stage.camera);
  },
  setAuto(on) { auto = on; },
  play(seed) { newRun(false, seed); },
  state() {
    return {
      phase: sim.phase, tick: sim.tick, score: sim.score, lives: sim.lives, shield: sim.shield,
      encounter: sim.encounter.name, alive: sim.aliveZombies(), left: sim.remaining(), balls: sim.aliveBalls(),
      paddle: sim.paddleKind, ball: sim.ballKind, inFlight: sim.inFlight(), charges: sim.mods.blast,
      owned: profile.owned.slice(), paddles: unlockedPaddles(profile), equipped: profile.paddle,
      ballsOpen: unlockedBalls(profile), ballEquipped: profile.ball,
      corpses: sim.corpses.filter((c) => c.used).length, kills: sim.stats.kills, breaches: sim.stats.breaches,
      node: run.depth, nodes: run.length, outcome: run.outcome, scrap: run.scrap,
      survived: run.totals.boards, perks: run.perks.slice(), carry: run.carry,
      banked: profile.scrap, nights: profile.stats.nights, best: profile.stats.best,
      daily: profile.daily.day, dailyScore: profile.daily.score,
      screen: screens.current(), paused, running, err: window.__ZB_ERR ?? null,
      hour: scenery.hour(),
    };
  },
  perf: () => ({ ...perf, stepMs: +perf.stepMs.toFixed(3), renderMs: +perf.renderMs.toFixed(2), fps: Math.round(perf.fps), hz: Math.round(perf.hz) }),
  replay: () => ({ seed: sim.seed, board: sim.encounter, frames: recorder.frames.slice() }),
  hud, fx, view,
  scene: stage.scene,
  camera: stage.camera,
  clock(hour) { scenery.clock(hour); },
  sample(x0, y0, x1, y1, h0, h1) {
    const gl = stage.renderer.getContext();
    const W = gl.drawingBufferWidth;
    const H = gl.drawingBufferHeight;
    let px0 = W; let px1 = 0; let py0 = H; let py1 = 0;
    const v = new Vector3();
    for (const x of [x0, x1]) for (const y of [y0, y1]) for (const h of [h0, h1]) {
      v.set(stage.wx(x), h, stage.wz(y)).project(stage.camera);
      const sx = (v.x + 1) / 2 * W;
      const sy = (v.y + 1) / 2 * H; // GL rows run bottom-up, and so does readPixels
      px0 = Math.min(px0, sx); px1 = Math.max(px1, sx);
      py0 = Math.min(py0, sy); py1 = Math.max(py1, sy);
    }
    const bx = Math.max(0, Math.floor(px0));
    const by = Math.max(0, Math.floor(py0));
    const bw = Math.min(W - bx, Math.ceil(px1) - bx + 1);
    const bh = Math.min(H - by, Math.ceil(py1) - by + 1);
    if (bw <= 0 || bh <= 0) return 0;
    stage.renderer.render(stage.scene, stage.camera);
    const buf = new Uint8Array(bw * bh * 4);
    gl.readPixels(bx, by, bw, bh, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    let max = 0;
    for (let i = 0; i < buf.length; i += 4) {
      const l = (0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2]) / 255;
      if (l > max) max = l;
    }
    return max;
  },
};
