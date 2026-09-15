// Boot + frame loop + handler policy. The sim steps at a fixed rate from an
// accumulator; the renderer interpolates between the last two ticks. Nothing
// physical is ever driven by a render frame's dt (plan §3).

import type * as THREE from 'three';
import { CONFIG, type SceneKind } from './config.ts';
import { Sim } from './sim/sim.ts';
import { autopilot } from './sim/autopilot.ts';
import { Recorder } from './sim/replay.ts';
import type { SimInput } from './sim/types.ts';
import { createStage, type Stage } from './render/stage.ts';
import { createView } from './render/view.ts';
import { createFx } from './render/fx.ts';
import { createScenery } from './render/set/scenery.ts';
import { createHud } from './app/hud.ts';
import { createShell } from './ui/shell.ts';
import { createRunScreens } from './ui/screens/run.ts';
import { hhmm } from './ui/format.ts';
import { createInput } from './input/input.ts';
import { enterDisplayNow, onHidden } from './app/display.ts';
import { fatal, installErrorTraps } from './app/errors.ts';
import { installDev } from './app/dev.ts';
import { $ } from './app/dom.ts';

installErrorTraps();

const params = new URLSearchParams(location.search);
let startEncounter = Math.min(CONFIG.run.encounters.length - 1, Math.max(0, Number(params.get('enc') ?? 0) || 0));
const seedParam = params.get('seed');
/** `?hour=6.5` opens every board at that hour instead of its own, so a place
 *  can be looked at in any light without editing the table */
const hourParam = params.has('hour') ? Number(params.get('hour')) : NaN;
let auto = params.has('auto');
// `?hold=1` boots with the frame loop's clock already frozen, so a harness can
// take control before a single tick has run. Without it `__zb.hold(true)`
// races the RAF loop: under load the game steps a few ticks first, and two
// runs of the same (seed, tick) case are then not the same picture.
let hold = params.has('hold');

const canvas = $<HTMLCanvasElement>('scene');
let stage: Stage;
try {
  stage = createStage(canvas);
} catch (e) {
  fatal('This browser could not start WebGL 2, which Zombie Breakout needs. ' + (e as Error).message, e);
  throw e;
}

const view = createView(stage);
const fx = createFx(stage);
const scenery = createScenery(stage);

let sim = new Sim(seedParam ? Number(seedParam) >>> 0 : freshSeed(), startEncounter);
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

function freshSeed(): number {
  return (Date.now() ^ Math.floor(Math.random() * 0x7fffffff)) >>> 0;
}

/** dress the board the sim is on — the place, and the light the horde stands
 *  in — and name it if we have arrived somewhere new */
function setScene(): void {
  view.show(sim.encounter, scenery.show(sim.encounter));
  if (Number.isFinite(hourParam)) scenery.clock(hourParam);
  if (sim.encounter.scene !== announced) {
    announced = sim.encounter.scene;
    hud.place(CONFIG.scenes[announced].name);
  }
}

const hud = createHud(togglePause);
const shell = createShell();
const screens = createRunScreens(shell, {
  onPlay() { enterDisplayNow(); newRun(); },
  onResume() { paused = false; screens.show(null, sim); },
  onRestart() { newRun(); },
  onNext() {
    sim.next();
    if (sim.phase === 'won') { screens.show('won', sim); return; }
    input.reset(); view.reset(); fx.reset();
    setScene();
    screens.show(null, sim);
  },
}, hud.best);
const input = createInput(canvas, stage, () => sim.paddle.x, togglePause);

function newRun(seed = seedParam ? Number(seedParam) >>> 0 : freshSeed()): void {
  sim = new Sim(seed, startEncounter);
  recorder = new Recorder();
  input.reset(); view.reset(); fx.reset();
  announced = null;
  setScene();
  running = true;
  paused = false;
  acc = 0;
  screenAt = -1;
  screens.show(null, sim);
}

function togglePause(): void {
  if (!running || screens.current() !== null && screens.current() !== 'pause') return;
  paused = !paused;
  screens.show(paused ? 'pause' : null, sim);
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

// ── loop ────────────────────────────────────────────────────────────────
const perf = { stepMs: 0, renderMs: 0, drawCalls: 0, triangles: 0, fps: 0 };
let last = performance.now();

function frame(now: number): void {
  let dt = (now - last) / 1000;
  last = now;
  if (dt > 0.1) dt = 0.1; // a tab-out is not a physics event
  perf.fps += (1 / Math.max(1e-3, dt) - perf.fps) * 0.05;

  const live = running && !paused && !hold && (sim.phase === 'ready' || sim.phase === 'playing');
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
    else if (now >= screenAt) { screens.show(sim.phase, sim); screenAt = -1; }
  }

  const alpha = live ? acc / sim.dt : 1;
  const r0 = performance.now();
  stage.update(dt, pulse());
  scenery.update(dt);
  view.update(sim, alpha, dt);
  fx.update(dt);
  hud.update(sim, dt * 1000);
  // the start menu is its own art and covers the board completely, so the
  // street behind it is drawn for nobody. Everything above still ticks —
  // the scene has to be current the moment Play uncovers it.
  if (!screens.covered()) stage.renderer.render(stage.scene, stage.camera);
  perf.renderMs += (performance.now() - r0 - perf.renderMs) * 0.05;
  perf.drawCalls = stage.renderer.info.render.calls;
  perf.triangles = stage.renderer.info.render.triangles;
}

stage.renderer.setAnimationLoop(frame);

// ── the dev keys: any board, any hour. Compiled out of a deploy build. ──
if (import.meta.env.DEV) {
  const said = (): void => hud.toast(`${startEncounter + 1}/${CONFIG.run.encounters.length} · ${sim.encounter.name} · ${hhmm(scenery.hour())}`);
  installDev({
    board: () => startEncounter,
    open(i) { startEncounter = i; newRun(); said(); },
    wind(hours) { scenery.clock(scenery.hour() + hours); said(); },
  });
}

// ── start ───────────────────────────────────────────────────────────────
// the title sits over the first board's street, so it is dressed before Play
view.show(sim.encounter, scenery.show(sim.encounter));
if (params.has('play')) newRun();
else screens.show('title', sim);

// ── debug handle (the screenshot harness drives the game through this) ──
declare global {
  interface Window { __zb?: ZbDebug }
}
interface ZbDebug {
  readonly sim: Sim;
  CONFIG: typeof CONFIG;
  /** freeze the RAF-driven stepping so `step` is the only clock */
  hold(on: boolean): void;
  /** advance n ticks — the autopilot plays, or nobody does (idle input; the
   *  real controls are NOT polled, so a still can't be disturbed) — and draw once */
  step(n: number, useAuto?: boolean): void;
  setAuto(on: boolean): void;
  play(seed?: number): void;
  state(): Record<string, unknown>;
  perf(): typeof perf;
  replay(): { seed: number; encounter: number; frames: ReturnType<Recorder['frames']['slice']> };
  /** the input log's frame count, for a "the recorder is recording" check */
  hud: typeof hud;
  /** the live scene and camera, for harness probes (fog ranges, framing) */
  scene: THREE.Scene;
  camera: THREE.Camera;
  fx: typeof fx;
  view: typeof view;
  /** set the sky's clock, 0..24 — a still at a chosen hour */
  clock(hour: number): void;
}
window.__zb = {
  get sim() { return sim; },
  CONFIG,
  hold(on) { hold = on; },
  step(n, useAuto = true) {
    const was = auto;
    auto = useAuto;
    idleInput = !useAuto;
    // the presentation advances with every tick too, so debris, rings and
    // trails are where a real frame loop would have them
    for (let i = 0; i < n; i++) {
      stepOnce();
      stage.update(sim.dt, pulse());
      scenery.update(sim.dt);
      fx.update(sim.dt);
      view.update(sim, 1, sim.dt);
    }
    auto = was;
    idleInput = false;
    hud.update(sim, n * sim.dt * 1000);
    stage.renderer.render(stage.scene, stage.camera);
  },
  setAuto(on) { auto = on; },
  play(seed) { newRun(seed); },
  state() {
    return {
      phase: sim.phase, tick: sim.tick, score: sim.score, lives: sim.lives, shield: sim.shield,
      encounter: sim.encounter.name, alive: sim.aliveZombies(), left: sim.remaining(), balls: sim.aliveBalls(),
      corpses: sim.corpses.filter((c) => c.used).length, kills: sim.stats.kills, breaches: sim.stats.breaches,
      screen: screens.current(), paused, running, err: window.__ZB_ERR ?? null,
    };
  },
  perf: () => ({ ...perf, stepMs: +perf.stepMs.toFixed(3), renderMs: +perf.renderMs.toFixed(2), fps: Math.round(perf.fps) }),
  replay: () => ({ seed: sim.seed, encounter: startEncounter, frames: recorder.frames.slice() }),
  hud, fx, view,
  scene: stage.scene,
  camera: stage.camera,
  clock(hour) { scenery.clock(hour); },
};
