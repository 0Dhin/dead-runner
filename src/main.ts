// Boot + frame loop + handler policy. The sim steps at a fixed rate from an
// accumulator; the renderer interpolates between the last two ticks. Nothing
// physical is ever driven by a render frame's dt (plan §3).

import type * as THREE from 'three';
import { Vector3 } from 'three';
import { BALL_KINDS, CONFIG, SURVIVOR_KINDS, type SurvivorDef, type BallKind, type EncounterDef, type PaddleKind, type SceneKind, type SurvivorKind, type Tier } from './config.ts';
import { Run, type RunOpts, type WalkLeg } from './meta/run.ts';
import type { NightNode } from './meta/night.ts';
import { type Opened, type Profile, ballsIn, beaten, dreadOpen, paintOf, paletteOf, fallenIn, packFor, packSlots, walkOn, walkTo, bestOf, chosenTier, clearedFor, contractsAfter, contractsReady, emptyProfile, homePlace, keepFind, paddleFor, placeAllowed, placeOpen, placeOrder, recordNight, reliefHolds, survivorFor, unlockedBalls, unlockedPaddles, withKit, kitForRun, packKindFor } from './meta/profile.ts';
import { dailiesReady, rolloverDaily } from './meta/dailies.ts';
import { dayIndex } from './meta/daily.ts';
import { isSiege } from './meta/night.ts';
import { LODGE, siegeOpts } from './meta/lodge.ts';
import { noteOf, readNote, runOfNote } from './meta/siege.ts';
import { claimTab, clearAll, clearRun, clearSiege, isSandboxed, load, loadRun, loadSettings, loadSiege, sandbox, save, saveRun, saveSettings, saveSiege } from './app/save.ts';
import { unlockedProfile } from './app/unlock.ts';
import { webStore, type StoreStatus } from './app/store.ts';
import { spend } from './meta/profile.ts';
import { Sim } from './sim/sim.ts';
import { autopilot } from './sim/autopilot.ts';
import { Recorder, encodeFrames, logOf, rebuild } from './sim/replay.ts';
import { createStandings, type Placed } from './app/standings.ts';
import type { Ledger, SimInput } from './sim/types.ts';
import { approach, clamp, smoothstep } from './math.ts';
import { createStage, type Stage, tierFor } from './render/stage.ts';
import { createHero } from './render/hero.ts';
import { BONE_COUNT } from './render/body.ts';
import { createView } from './render/view.ts';
import { createFx } from './render/fx.ts';
import { createSprites } from './render/vfx.ts';
import { createScenery } from './render/set/scenery.ts';
import { createDissolve } from './render/dissolve.ts';
import { createHud } from './app/hud.ts';
import { createShell, type Screen } from './ui/shell.ts';
import { createRunScreens, giveUpSheet, type View } from './ui/screens/run.ts';
import { nightMap, nodePreview, type NightActions } from './ui/screens/night.ts';
import { takeOne, theFind, theTrader } from './ui/screens/draft.ts';
import { type LoadoutMode, type PickActions, loadout, packLine } from './ui/screens/loadout.ts';
import { chooseBallFor, choosePaddle, chooseSurvivor, packPicker } from './ui/screens/picker.ts';
import { boardFor, goodOn } from './meta/board.ts';
import { tabScreen } from './ui/screens/between.ts';
import type { Between } from './ui/screens/between-shell.ts';
import type { TabId } from './ui/kit/index.ts';
import { laneOf, pinShape, pinSpecial, specialOf } from './meta/board.ts';
import { bareName, hhmm, num } from './ui/format.ts';
import { createInput } from './input/input.ts';
import { createAudio } from './audio/audio.ts';
import { enterDisplayNow, onHidden } from './app/display.ts';
import { fatal, installErrorTraps } from './app/errors.ts';
import { installDev } from './app/dev.ts';
import { $ } from './app/dom.ts';
import { createPace } from './app/pace.ts';
import { createGovernor } from './app/governor.ts';
import { calBoardOf, readParams } from './app/params.ts';

installErrorTraps();

const P = readParams(location.search, import.meta.env.DEV);
if (P.special) pinSpecial(P.special);
if (P.shape) pinShape(P.shape);
const calParam = calBoardOf(P, laneOf, specialOf);
/** the reference player drives, and the frame clock can boot frozen — both
 *  start from the URL and both are then the harness's to move (`__zb`) */
let auto = P.auto;
let hold = P.hold;

const canvas = $<HTMLCanvasElement>('scene');
let stage: Stage;
try {
  // `?quality=phone|wide` pins the tier (`render.perf`); otherwise the screen decides
  stage = createStage(canvas, tierFor(P.quality ?? (loadSettings().quality === 'auto' ? null : loadSettings().quality)));
} catch (e) {
  fatal('This browser could not start WebGL 2, which Zombie Breakout needs. ' + (e as Error).message, e);
  throw e;
}
if (Number.isFinite(P.pitch) || Number.isFinite(P.far)) {
  const s = stage.spec();
  stage.view(Number.isFinite(P.pitch) ? P.pitch * (Math.PI / 180) : s.pitch, Number.isFinite(P.far) ? P.far : s.farScale);
}

// THE SPRITES are one pool for every emitter (`render/vfx.ts`): the view's
// bodies and the ball rig's wake spawn into it, so does every event `fx`
// answers, and the loop integrates it once behind them
const sprites = createSprites(stage, { ground: true });
const view = createView(stage, sprites);
// THE SOUND (`audio/audio.ts`): built on the first gesture, keyed to the
// same quality tier as the picture
const audio = createAudio(tierFor(P.quality ?? null));
const fx = createFx(stage, sprites);
const scenery = createScenery(stage);
// the street behind Tonight changes place by a dissolve, never a cut
const dissolve = createDissolve(stage);
// THE SET ANSWERS THE BALL (2026-09-22): the ear asks it what was struck,
// and it speaks through the ear
audio.surfaces({
  hazard: (i) => scenery.hazardProp(i),
  wall: (x, y) => scenery.wallAt(x, y),
  abyss: () => CONFIG.scenes[sim.encounter.scene].ground.drop?.void === true,
});
scenery.onSay((key, x, y) => audio.say(key, x, y));
if (P.sky) scenery.cast(P.sky);

// `?unlock`: the session's profile is an unlocked one held in memory, and
// `app/save.ts` stops every write — so the player's own save is neither read
// nor overwritten. Folded out of a deploy build with the module it calls.
if (import.meta.env.DEV && P.unlock) sandbox(unlockedProfile());
// `?free` (dev only) is the same shape the other way round: the player's
// own profile, read once and SEALED, so the free side can be looked at
// without a boot writing `full: false` onto the disk — it did, for a day,
// harmless since the next plain boot wrote it back, and still a dev switch
// touching a save
else if (P.free) sandbox(load());
// ONE TAB AT A TIME (`app/save.ts` `claimTab`, 2026-09-24): this tab takes
// the save BEFORE it reads it — so another tab has stopped writing by the
// time this one loads what it wrote (found in review: claimed after the
// read, a night the old tab banked in between was written back over) — and
// if another takes it later this one stops, pauses its board and says where
// the game went. A second tab playing the same stash was a pack spent twice
claimTab(() => { onElsewhere(); });
let profile = load();
// THE STORE SAYS WHAT THE PLAYER HAS (`app/store.ts`, 2026-09-22): the
// profile's `full` is its cached answer, re-said at every boot — the web
// backend says full, `?free` makes it say free — and written down only when
// it changed. Everything downstream reads the profile and never the store.
const store = webStore(P.free);
/** THE STANDINGS (`app/standings.ts`, 2026-09-23): on when the build names a
 *  server (`VITE_STANDINGS`), sealed — reading, never writing — in a session
 *  that is sealed off from the save, and posting only while the player's
 *  setting says so (`Settings.standings`) */
const standings = createStandings((import.meta.env.VITE_STANDINGS as string | undefined) || null, isSandboxed(), () => settings.standings);
/** where the last Lodge run is landing on the day's standings: sent as the
 *  run ends (`bankNight`), read by its ending */
let placing: Promise<Placed> | null = null;
function grant(status: StoreStatus): void {
  const full = status === 'full';
  if (profile.full === full) return;
  profile = { ...profile, full };
  save(profile);
}
grant(store.status());
// A SIEGE THE PHONE KILLED (`meta/siege.ts`): a note still on the disk is
// a run that ended where it stood — folded in as one, then cleared. A
// shaped boot leaves the disk alone, like everything else it does.
if (P.kept()) {
  const note = readNote(loadSiege());
  if (note) { profile = recordNight(profile, runOfNote(note)).profile; save(profile); }
  clearSiege();
}
/** THE DAY TURNS OVER (`meta/dailies.ts`): at boot and before every tab is
 *  drawn, so a phone left open across midnight still gets its three. Pure,
 *  and written down only when the day actually changed. */
function rollover(): void {
  const next = rolloverDaily(profile);
  if (next !== profile) { profile = next; save(profile); }
}
rollover();
/** what the nav bar last said the balance was (`Between.scrapFrom`): a
 *  screen drawn after it changed rolls from here */
let shownScrap = profile.scrap;
/** THE PLAYER'S SWITCHES (`meta/settings.ts`): read live by the loop, the
 *  stage and the input, and applied the moment the tab hands a new record
 *  back. The URL's `?quality=` outranks the quality setting, for the
 *  harnesses. */
let settings = loadSettings();
function applySettings(): void {
  stage.allowShake(settings.shake);
  const L = CONFIG.audio.mix.levels;
  audio.setLevels({ sfx: L[settings.effects], ambience: L[settings.air], ui: L[settings.shell], music: L[settings.music] });
  if (P.quality === null) stage.retier(settings.quality === 'auto' ? tierFor(null) : settings.quality);
  // a pinned tier pins the pixel ratio with it; `auto` hands it to the
  // governor, which sets it on the next frame in play
  if (!adaptive()) stage.resolution(Infinity);
}
/** whether the pixel ratio follows the frames (`app/governor.ts`): only
 *  under the `auto` quality, and never under `?quality=` */
function adaptive(): boolean {
  return P.quality === null && settings.quality === 'auto';
}
let banked = false;
/** WHAT THE NIGHT JUST ENDED OPENED — a place, a difficulty — for the Dawn
 *  screen to name. Written by `bankNight` and cleared with each new run;
 *  empty for every ending but a first dawn on a campaign. */
let unlocked: Opened[] = [];
/** a place a night opened, not yet shown off on Tonight's deck */
let reveal: SceneKind | null = null;
/** WHAT THE NIGHT HAS FINISHED (2026-09-21): the contracts there were to
 *  take when the night began, and the ones that became takeable at each
 *  board's end — read off a PROJECTION of the night as it stands
 *  (`recordNight` is pure), so the cleared card can say "Cullers · done" the
 *  board the two-hundredth went down rather than at dawn. `boardDone` is
 *  this board's, `nightDone` the night's. A shaped run projects nothing,
 *  because it banks nothing. */
const takeable = (p: Profile): Set<string> => new Set([...contractsReady(p), ...dailiesReady(p)]);
let seenDone = takeable(profile);
let boardDone: string[] = [];
let nightDone: string[] = [];
function noteDone(): void {
  boardDone = [];
  if (!P.kept()) return;
  const now = takeable(run.done ? profile : recordNight(profile, run).profile);
  boardDone = [...now].filter((id) => !seenDone.has(id));
  nightDone.push(...boardDone);
  seenDone = now;
}
let run = newNight(placeFor(), P.tier ?? chosenTier(profile, placeFor()));
let sim = new Sim(run.seed, run.board(), run.ledger());
/** WHAT THE OPEN BOARD OPENED WITH. A board in progress is saved as this
 *  ledger plus its input log and rebuilt from them (`sim/replay.ts`), and
 *  it has to be THIS ledger rather than `run.ledger()` now: a shield swapped
 *  on a shelf mid-night is the next board's, and the board under way must
 *  come back on the row it was playing. */
let opened: Ledger = run.ledger();
/** the open board's input log — one per board, because a board is what is
 *  rebuilt. `walk` and `begin` start a fresh one. */
let recorder = new Recorder();
let running = false;
let paused = false;
/** THE NIGHT HAS BEGUN: the player went into its first board. Play makes a
 *  run and opens its board under Tonight; until "Into the night" that run
 *  is a route being read, not a night to come back to. */
let begun = false;
let acc = 0;
/** HITSTOP (`render.hitstop`, 2026-09-22): seconds left of the world's hold
 *  after a brute goes down. Set where the kill is seen (`stepOnce`), spent
 *  by the frame: no ticks, and a dt of 0 to everything that integrates
 *  render time. Nothing about it reaches the log or the hash. */
let hitstop = 0;
const HITSTOP = CONFIG.render.hitstop;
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
 * A NIGHT IS A PLACE AND A DIFFICULTY (docs/systems/night-and-board.md). Tonight's picker
 * chooses them, the profile remembers the choice, and the campaign table
 * does the rest — the same levels every time, which is what makes "beat
 * the Street" a thing a player can set out to do.
 *
 * `?seed=` still overrides the campaign's own seed, because looking at a
 * particular arrangement is what the dev switches are for. It moves which
 * shape each level draws, never the route: the route is a table.
 */
/**
 * THE PLACE A NIGHT MAY BE MADE IN. The one asked for — by a screen, by
 * `?place=`, or the remembered choice — unless it is not this player's to
 * play: A NIGHT IS MADE AGAINST THE ENTITLEMENT, NOT THE PICKER
 * (2026-09-22). The picker only offers open places, but `?place=park` ships
 * and is read unconditionally, and with a purchase between a free player
 * and the Park that switch would play the paid game for nothing. So a
 * place the profile is not entitled to falls back to the one it is, in a
 * deploy build; the dev server honours anything, for the harnesses. The
 * CHAIN is still the picker's alone — `?place=park` before the Street is
 * beaten is a shaped run and banks nothing, as it always was.
 */
function placeFor(asked?: SceneKind | null): SceneKind { return placeAllowed(profile, asked ?? P.place, import.meta.env.DEV); }

function newNight(place: SceneKind, tier: Tier, walk?: WalkLeg, dread?: number): Run {
  // DREAD (2026-09-24): the rung asked for — the player's last choice, or a
  // walk's own — as far as this place has it open, and only ever on Hard
  const rung = tier === 'hard' ? Math.min(dread ?? profile.dreadPick, dreadOpen(profile, place)) : 0;
  // A SIEGE IS THE DAY'S (`siegeOpts`, `meta/lodge.ts`): its waves, its kit
  // and its one difficulty, the same for everyone today — the very options
  // the standings' server replays a Lodge run on. A route is the place at the
  // difficulty chosen, on the player's own rows, and a campaign beaten before
  // pays its base at the repeat rate (decided here, because the run does not
  // know the profile)
  const own: RunOpts = isSiege(place)
    ? { ...siegeOpts(place, dayIndex()), ...(P.tier ? { tier: P.tier } : {}) }
    : {
      place, tier, paddle: paddleFor(profile), survivor: survivorFor(profile), again: beaten(profile, place, tier),
      // THE PACK AND THE FALLEN (2026-09-24): what the stash can give of the
      // pack last carried, and whoever a lost night left in this place
      pack: packFor(profile), fallen: fallenIn(profile, place),
      // …or A LEG OF A WALK, which carries its pack and everything else in
      ...(walk ? { walk } : {}),
      dread: rung,
      // the pack worn, and the marks held (2026-09-24)
      slots: packSlots(profile), marks: profile.marks,
    };
  // …and the dev switches over either, for the harnesses. A run they shape
  // is never kept, and never sent to the standings
  return new Run({
    ...own,
    ...(P.seed ? { seed: Number(P.seed) >>> 0 } : {}),
    ...(P.paddle ? { paddle: P.paddle } : {}),
    ...(P.ball ? { ball: P.ball, pinBall: P.ball } : {}),
    ...(P.survivor ? { survivor: P.survivor } : {}),
    at: P.node,
    pin: calParam,
  });
}

/**
 * The night is over: fold it into the profile and write it down. Guarded,
 * because two paths end a night — the last board finishing, and giving it
 * up — and a night banked twice is a night paid twice.
 *
 * It also keeps WHAT THE NIGHT OPENED, which is the whole shape of progress
 * now: a first dawn on a campaign opens the next difficulty here and the next
 * place along the chain, and the Dawn screen is where that is said.
 *
 * A SHAPED RUN BANKS NOTHING (`P.kept()`, 2026-09-18). The dev switches are for
 * LOOKING at the game, and none of them should be able to write progress into
 * the player's save — but `?node=` and the rest are read unconditionally and
 * DO ship, so on the live site `?node=6` plus one cleared board was a dawn:
 * it opened the next difficulty, the next place, three contracts and every
 * `deepest` feat, off a single board. The run half of the save has refused a
 * shaped run since it could be written down at all (`persist`); this is the
 * same rule on the other half, and it is what makes the claim above
 * `P.shaped()` true rather than merely intended. `?keep` still means "write
 * this one down anyway", which is how `scripts/smoke.mjs` proves the ladder
 * opens without needing to play seven boards.
 */
function bankNight(): void {
  if (banked) return;
  banked = true;
  if (!P.kept()) return;
  const folded = recordNight(profile, run);
  profile = folded.profile;
  unlocked = folded.opened;
  // a PLACE this night opened is brought into the middle of Tonight's deck
  // the next time it is drawn (`takeReveal`)
  // (a PLACE, not a rung of Dread, which names a place it did not open)
  reveal = folded.opened.find((o) => o.tier === undefined && o.dread === undefined)?.place ?? reveal;
  save(profile);
  // and there is nothing left to come back to
  persist();
  // THE LODGE'S RUN GOES TO THE STANDINGS (`app/standings.ts`) — its input
  // log, which the server replays; the score it is ranked by is the replay's.
  // After the night is banked and written down, and never able to undo that:
  // a standings that cannot take a run costs the run its place, nothing more.
  // Never a shaped run, whose board is not the day's
  if (run.place === LODGE && !P.shaped() && run.score > 0 && standings.writes && settings.standings) {
    try {
      const log = logOf(sim, opened, recorder.frames);
      placing = standings.send({ day: run.day, startedAt: log.startedAt, ticks: log.ticks, hash: log.hash, log: encodeFrames(log.frames) });
    } catch (e) {
      console.warn('standings: the run could not be sent', e);
    }
  }
}

// ── a night can be left, and come back to ─────────────────────────────────

/** is this run one the disk keeps? Every real night is — there is no daily
 *  to be nobody's any more, so a night is kept unless a dev switch shaped it
 *  (`shaped`), and `?keep` keeps a shaped one anyway. That last is what lets
 *  `scripts/smoke.mjs` prove a night comes back across a reload without ever
 *  writing over the player's own. */
/** A NIGHT IS UNDER WAY and could be continued: begun and not over. What
 *  Tonight's one card turns into Continue for, and what the title's one action
 *  goes back to. */
const suspended = (): boolean => running && begun && !run.done;

/** A NEWCOMER: nobody who has finished a night, with none waiting — the
 *  title's S2, and a Play that is a ball (`onPlay`) */
const newcomer = (): boolean => profile.stats.nights === 0 && !suspended();
/** …and where that first ball is: the first campaign open to them that is a
 *  ROUTE — the Street, on the web — since a siege has no first board to
 *  learn on. None on the free side, whose one place is the Lodge: there the
 *  first Play opens Tonight like any other, where the day's kit is said */
const firstPlace = (): SceneKind | null => placeOrder().find((k) => placeOpen(profile, k) && !isSiege(k)) ?? null;

/**
 * WRITE THE NIGHT DOWN, or erase it. Called wherever the ledger changes
 * hands — a board opened, a board finished, a draft answered, a road taken,
 * a row equipped — and whenever the player might not come back: pausing,
 * leaving for now, the tab going hidden, the page unloading. A board open
 * under it goes as its input log (`logOf`): its opening ledger, every input
 * since, and a hash of where it stands, so a reload rebuilds it tick for
 * tick. A finished night, or one not yet begun, is nothing to keep.
 */
let persisted = '';
function persist(): void {
  if (!P.kept()) return;
  // A SIEGE IS A SITTING (2026-09-22): never the run key, never a log.
  // What is written is the NOTE — the score and the wave as they stand,
  // so a run the phone kills still counts — and it goes the moment the
  // run is over or was never begun
  if (run.siege) {
    if (!begun || run.done || !running) clearSiege();
    else saveSiege(noteOf(run, sim));
    clearRun();
    persisted = '';
    return;
  }
  if (!begun || run.done) { clearRun(); persisted = ''; return; }
  // the tab going hidden fires blur, visibilitychange and pagehide in a row,
  // each landing here; the same state is written once
  const stamp = [run.place, run.tier, run.node.id, run.settled, sim.tick, recorder.frames.length, run.paddleKind, run.ballKind, run.survivorKind,
    run.perks.length, run.scrap, run.owed, run.carry, run.lives, run.score, run.shield, ballsIn(run.carried), run.bought.length].join('|');
  if (stamp === persisted) return;
  persisted = stamp;
  saveRun(run.save(!run.settled && running ? logOf(sim, opened, recorder.frames) : null));
}

/** the sim opens the run's current board — freshly built, or the sim it has
 *  — and the ledger it opens with is written down beside a new log */
function openSim(fresh: boolean): void {
  // WHO HOLDS IT FIRST (2026-09-24): a board the Relief holds is played on
  // the Standard, so the ledger has to know before it is written
  watch();
  opened = run.ledger(run.watch === 'relief');
  if (fresh) sim = new Sim(run.seed, run.board(), opened);
  else sim.startBoard(run.board(), opened);
  recorder = new Recorder();
}

/**
 * WHO HOLDS THIS BOARD. The Relief holds a board whose place and hour the
 * player has cleared by hand (`reliefHolds` — the profile's record, or this
 * night's own), and hands over any other. Decided here, where a board
 * opens, and never mid-board: the run reads it back at `finish` to strike
 * the board from the tally. `?held` counts every board as held, for the
 * harnesses. Nothing here reaches the sim: who drives is input.
 */
function watch(): void {
  run.watch = (P.held && CONFIG.survivors[run.survivorKind].relief) || reliefHolds(profile, run) ? 'relief' : 'hand';
}

/** THE THUMB OUTRANKS THE RELIEF: the unit drives a board it holds unless
 *  a touch, a drag or a key is on the shield, or was within the grace
 *  (`input.reliefGrace`) — then the thumb drives, and lifting it hands the
 *  shield back. The visor says which (`View.drive`). */
const unitDrives = (): boolean => run.watch === 'relief' && !input.driving(performance.now());
const reliefServeTicks = Math.round(CONFIG.input.reliefServe * CONFIG.sim.hz);

/** WHO HAS THE SHIELD on a Relief night, for the tray's glyph. Three
 *  wordings under the hour became two STATES: the live question is only
 *  whether the unit is driving right now, and the two reasons it is not —
 *  you took the shield, or it stands down on a level it has not held by
 *  hand — are said in words by the board's opening card, which is where a
 *  reason belongs and where there is time to read one. */
function watchState(unit: boolean): 'holds' | 'yours' | null {
  if (!CONFIG.survivors[run.survivorKind].relief) return null;
  if (run.watch !== 'relief') return 'yours';
  return unit ? 'holds' : 'yours';
}
/** the last handover said, so the card lands once per change and never
 *  more often than the card can be read */
let saidUnit = false;
let saidAt = -Infinity;

/**
 * THE NIGHT THAT WAS WAITING, if the disk has one and this boot is the
 * player's rather than a dev URL's (`shaped`; `?keep` overrides for the
 * harness). The run comes back as its ledger; a board that was open comes
 * back REBUILT from its log (`rebuild`), or — if the log will not replay to
 * the state it claims, because a build changed the sim under it — restarted
 * as it opened, on the row it opened with. Either way the board is paused:
 * Continue lands on the pause sheet, never mid-rally. A board whose log ran
 * to its ENDING is left exactly there — not settled here at boot, which
 * would bank a finished night with its dawn never seen (found in review,
 * 2026-09-17) — and Continue uncovers it so the ending lands the way it
 * always does, through the frame loop's 900 ms.
 */
function restoreNight(): boolean {
  if (P.shaped() && !P.keep) return false;
  const saved = Run.restore(loadRun());
  if (!saved) { clearRun(); return false; }
  run = saved.run;
  watch();
  opened = run.ledger(run.watch === 'relief');
  sim = new Sim(run.seed, run.board(), opened);
  recorder = new Recorder();
  if (saved.board) {
    opened = saved.board.ledger;
    const back = rebuild(run.seed, run.board(), saved.board);
    if (back) { sim = back; recorder = new Recorder(saved.board.frames); }
    else sim = new Sim(run.seed, run.board(), opened);
  }
  begun = true;
  banked = false;
  announced = null;
  input.reset(); view.reset(); fx.reset(); sprites.reset();
  setScene();
  running = true;
  paused = true;
  acc = 0;
  screenAt = -1;
  return true;
}

/** LEAVE FOR NOW: the night waits exactly where it is. A board under way
 *  stays paused under the tabs — the loop never ticks a board under a
 *  screen anyway — and the run is written down; Tonight offers it back. */
function suspend(): void {
  // a siege cannot be left for now: leaving it ends it, at its score
  if (run.siege) { giveUp(); return; }
  if (!run.settled) paused = true;
  persist();
  showTab('tonight');
}

/** …and CONTINUE: back onto the pause sheet over the board left open, or
 *  onto the stretch between boards the night was left at. Never straight
 *  into a rally — a ball mid-flight after ten minutes away is not fair. */
function resume(): void {
  if (!suspended()) return;
  if (!run.settled) {
    // a board that ENDED before it was left — the 900 ms before its card, or
    // a log that ran to its ending — is uncovered so the ending lands; a
    // board still in play waits on the pause sheet
    const over = sim.phase === 'cleared' || sim.phase === 'over';
    paused = !over;
    screens.show(over ? null : 'pause', view0());
    return;
  }
  betweenBoards();
}

/** GIVE THE NIGHT UP, after the sheet has asked: the old Leave. What was
 *  banked is kept, the attempt is spent, and the ending says you walked. */
function giveUp(): void {
  if (run.done) return;
  // a siege's open board is the run: it is folded on the way out — and a
  // route's open board is handed over too, so the ball it was being played
  // on is spent (2026-09-24; found by `scripts/smoke.mjs`: the fallen carried
  // the very ball the board was in play on)
  run.leave(running && !run.settled ? sim : undefined);
  bankNight();
  paused = false;
  screenAt = -1;
  screens.show('over', view0());
}

/** the confirm, over whatever asked — the pause sheet or Tonight */
function askGiveUp(): void {
  // a siege's sheet says the score as the SIM holds it: the run's copy is
  // stale while the board is open
  const standing = run.siege && running && !run.settled ? { score: sim.score, wave: Math.max(0, sim.waveOn) } : null;
  shell.push(() => giveUpSheet(run, shell, giveUp, standing));
}

/** what the HUD's centre column says: which board of the night, and its name */
/** the board's name, and where it sits in the night — the NAME leads, as
 *  it does on the level sheet and the cleared card, and the count is said
 *  the way every other screen says it rather than as a fraction */
function boardLine(): string {
  // a siege is one board with no count to give: its name alone
  if (run.siege) return sim.encounter.name;
  return `${sim.encounter.name} · ${run.depth + 1} of ${run.length}`;
}

/**
 * A BOARD IS NOW ON SCREEN. Every way into one comes through here — a new
 * night, and a road taken off the map — because they were the same eleven
 * lines written out twice over, and the copy in `walk` had already lost
 * `acc = 0`: the accumulator carried the leftover fraction of the last
 * board's tick into the first frame of the next one.
 */
function openBoard(uncover = true): void {
  input.reset(); view.reset(); fx.reset(); sprites.reset(); audio.reset();
  saidUnit = run.watch === 'relief';
  saidAt = -Infinity;
  setScene();
  running = true;
  paused = false;
  acc = 0;
  screenAt = -1;
  // …UNCOVERED, unless the board is being re-dressed UNDER a screen that
  // stays: Tonight's deck choosing a place (`onChoose`) changes the board
  // behind the page and must not take the page away to do it
  if (uncover) screens.show(null, view0());
  persist();
}

/** dress the board the sim is on — the place, and the light the horde stands
 *  in — and name it if we have arrived somewhere new */
/** A SURVIVOR IN THE LOOK THEY WEAR (`CONFIG.wardrobe`): the row, with the
 *  outfit's palette — one object per (row, outfit), so the rig dresses
 *  again only when the look changes */
const wornDefs = new Map<string, SurvivorDef>();
/** THE RIG DRESSED (2026-09-24): a survivor in their worn look, a shield in
 *  its paint, the pack they wear — the run's, or for the LIVE HERO any
 *  survivor's own kit, the shield drawn over the sim's (`View.shield`) */
function dressBearer(survivor: SurvivorKind = run.survivorKind, paddle: PaddleKind = run.paddleKind, override = false): void {
  view.wear(wornSurvivor(survivor));
  view.paint(profile.worn.paddles[paddle] ? paintOf(profile, paddle) : null);
  view.pack(packKindFor(profile, survivor));
  view.shield(override ? paddle : null);
}

function wornSurvivor(k: SurvivorKind): SurvivorDef {
  const id = profile.worn.survivors[k];
  if (!id) return CONFIG.survivors[k];
  const key = `${k}:${id}`;
  let def = wornDefs.get(key);
  if (!def) { def = { ...CONFIG.survivors[k], palette: paletteOf(profile, k) }; wornDefs.set(key, def); }
  return def;
}

function setScene(): void {
  // who stands behind the shield: the run's survivor wears their row — in
  // the look they wear, and the shield in its paint (2026-09-24)
  dressBearer();
  // …and who walks with the horde, when this is the fallen's board: they
  // wear their own survivor, and the cards name them and what they carry
  const f = run.fallenOn() ? run.fallen : null;
  view.fallen(f ? f.survivor : null, f ? fallenGlow(f.balls) : null, f && f.paddle !== 'hands' ? f.paddle : null);
  hud.fallen(f ? { name: bareName(CONFIG.survivors[f.survivor].name), carried: carriedLine(f.balls, f.scrap) } : null);
  view.show(sim.encounter, scenery.show(sim.encounter));
  // a new set casts new shadows, even under a page (`Stage.shadowsLive`)
  stage.refreshShadows();
  audio.place(sim.encounter.scene);
  if (Number.isFinite(P.hour)) scenery.clock(P.hour);
  announce = true;
}

/** the game went to another tab: the board pauses, and the card says so */
function onElsewhere(): void {
  if (running && !paused && screens.current() === null) togglePause();
  document.body.append(elsewhereCard());
}

/** THE GAME WENT TO ANOTHER TAB: a card over everything, and the one way
 *  back — this tab, reloaded, takes the save back */
function elsewhereCard(): HTMLElement {
  const card = document.createElement('div');
  card.className = 'elsewhere';
  card.innerHTML = '<div class="elsewhere__card"><h2 class="t-title-2">Open in another tab</h2><p class="t-subhead">Zombie Breakout is playing in another tab or window, so this one has stopped.</p><button class="elsewhere__btn t-body" type="button">Play here instead</button></div>';
  card.querySelector('button')!.addEventListener('click', () => location.reload());
  return card;
}

/** what a fallen carries, in a line: "Frost ×2 · 60 scrap" */
function carriedLine(balls: Record<BallKind, number>, scrap: number): string {
  return [packLine(balls), scrap > 0 ? `${num(scrap)} scrap` : ''].filter(Boolean).join(' · ') || 'nothing';
}

/** THE LIGHT A FALLEN CARRIES: the glow of the ball they carry most of, so
 *  the pack is seen before it is recovered — the tint where they carry
 *  scrap alone */
function fallenGlow(balls: Record<BallKind, number>): number | null {
  let best: BallKind | null = null;
  for (const k of BALL_KINDS) if (k !== 'standard' && balls[k] > 0 && (!best || balls[k] > balls[best])) best = k;
  return best ? CONFIG.balls[best].glow : null;
}

/** the board is in front of the player now: name where it is set, if that
 *  is new, and then the board — the HUD carries neither as a title. With
 *  the Relief along, the card says who has the watch: the unit, or you */
function announceBoard(): void {
  announce = false;
  audio.ui('card');
  const fresh = sim.encounter.scene !== announced;
  announced = sim.encounter.scene;
  const parts: string[] = [];
  if (fresh) parts.push(CONFIG.scenes[announced].name);
  // A SPECIAL SAYS ITSELF as the board opens, in its own words — the light
  // has just changed and the player is owed the reason. W6 said it before
  // the road was walked; this is the same line, where it lands.
  if (sim.encounter.special) parts.push(CONFIG.specials[sim.encounter.special].line);
  // …and DREAD, on the night's first board: how far past Hard this is
  if (run.dread > 0 && run.path.length === 0) parts.push(`Dread ${run.dread}`);
  if (CONFIG.survivors[run.survivorKind].relief) parts.push(run.watch === 'relief' ? 'The Relief has the watch' : 'Yours. The Relief has not held this board.');
  hud.board(boardLine(), parts.length ? parts.join(' · ') : undefined);
}

const hud = createHud({ onMenu: togglePause, screen: (x, y, h) => stage.screen(x, y, h) });
// THE SHELL SOUNDS ITS OWN MOVES: a sheet rising, a page sliding in, one
// going, and every button under the thumb (below) — glassy, short, quiet
const shell = createShell(document.body, {
  // a page slides in with a note going up, a sheet rises on air, a screen
  // fading over the board (the endings, the map) gets the quietest tick:
  // defeat is quiet, and the ceremony has cues of its own
  enter: (how) => audio.ui(how === 'push' ? 'push' : how === 'rise' ? 'sheet' : 'card'),
  leave: () => audio.ui('pop'),
});
document.addEventListener('click', (e) => {
  const b = (e.target as Element | null)?.closest?.('button');
  // `data-quiet`: a control with a cue of its own (the draft's cards)
  if (!b || b.disabled || b.hasAttribute('data-quiet')) return;
  audio.ui(b.classList.contains('k-switch') ? 'toggle' : 'tap');
}, true);
const screens = createRunScreens(shell, {
  finale: (cue, n) => audio.finale(cue, n),
  onPress() { enterDisplayNow(); },
  // PLAY OPENS TONIGHT, the between-night home and the only place the tab
  // bar exists (W2) — with two exceptions (2026-09-23). A night waiting is
  // gone straight back into (*Continue*: the pause sheet, or the map), and
  // A FIRST TAP IS A BALL: a player who has never finished a night goes
  // straight into the first board of the first ROUTE open to them (the
  // Street), on Easy, with no Tonight and no loadout between the tap and the
  // street.
  // Unless the URL asked for a run — `?place=park` is a link to the Park, and
  // it lands on Tonight showing it, as every harness does
  onPlay() {
    const first = newcomer() && !P.shaped() ? firstPlace() : null;
    if (suspended()) resume();
    else if (first) newRun(false, first, 'easy');
    else newRun(true);
  },
  onResume() { paused = false; screens.show(null, view0()); },
  // AN ENDING LEADS HOME. It used to drop the player straight into board one
  // of a new night, unannounced. ANOTHER GO IS THE SAME CAMPAIGN: a place at a difficulty is a thing you
  // set out to beat, so the button that follows an ending walks the level
  // set you just walked, not a different one. The loadout opens over Tonight
  // so the player passes the screen that says where they are going.
  onRestart() {
    newRun(true, run.place, run.tier);
    openLoadout('night');
  },
  onHome() {
    newRun(true, run.place, run.tier);
  },
  // WALK ON (2026-09-24): from a dawn, into the next place along the chain
  // at the same difficulty — the dawn already banked, and what the walk
  // carries taken back out of the balance, at risk again. Through the
  // loadout, over Tonight, like any night's first board.
  onWalkOn() {
    const to = walkTo(profile, run);
    if (!to) return;
    const w = walkOn(profile, run);
    // a shaped run banked nothing, so there is nothing to take back out
    if (P.kept()) { profile = w.profile; save(profile); }
    newRun(true, to, run.tier, true, w.leg, Math.min(run.dread, dreadOpen(profile, to)));
    openLoadout('night');
  },
  // a cleared board leads to what the node owed and then to the map. The map
  // is where the next board is chosen, so nothing here picks a road.
  onNext() { betweenBoards(); },
  onSuspend() { suspend(); },
  onGiveUp() { askGiveUp(); },
  // the best comes off the HUD and onto the endings, where comparing is the
  // point: the profile's, or tonight's if it has already beaten it
  // …the NIGHT's own score: a walk's runs on across its places (`scoreFrom`)
}, () => Math.max(profile.stats.best, run.score - run.scoreFrom, sim.score - run.scoreFrom));
// THE DRAG CARRIES A LIGHT ROW FURTHER (`PaddleDef.weight`, 2026-09-22): the
// setting's feel, times the thumb's gain over the weight on a row under 1 —
// quick and twitchy — and 1 on any row at or over it, whose weight is felt
// as the sim's lag and cap instead
const input = createInput(canvas, stage, () => sim.paddle.x, togglePause,
  () => CONFIG.input.drag[settings.drag] * Math.max(1, 1 / CONFIG.paddles[sim.paddleKind].weight));
applySettings();

/**
 * A new night. `seed` given is a harness's or a dev key's and is nobody's
 * daily (`day` 0); otherwise it is the date's, unless a switch shaped it.
 * Through the loadout, the night has not BEGUN until "Into the night";
 * opened straight onto its board — `?play`, `__zb.play`, the dev keys — it
 * has, there being no other moment for it to.
 */
function newRun(viaLoadout = false, place?: SceneKind, tier?: Tier, redraw = true, walk?: WalkLeg, dread?: number): void {
  const where = placeFor(place);
  run = newNight(where, tier ?? P.tier ?? chosenTier(profile, where), walk, dread);
  placing = null;
  // A LEG OF A WALK HAS BEGUN the moment it is made (found in review,
  // 2026-09-24): the scrap it carries has already been taken back out of
  // the balance, so a leg that was only "a route being read" was written
  // nowhere — backing out of the loadout, a reload or a swipe on Tonight
  // replaced it and the walk's scrap was gone. Begun, it is a night waiting,
  // written down, and Tonight is its one card over Continue
  begun = !viaLoadout || walk !== undefined;
  unlocked = [];
  seenDone = takeable(profile);
  boardDone = [];
  nightDone = [];
  begin(redraw);
  // the board is dressed and waiting underneath while Tonight is read
  if (viaLoadout && redraw) showTab('tonight');
}

/**
 * TONIGHT'S PICKER: where, and how hard. The choice is remembered on the
 * profile the way the paddle is, and the run is remade at once, so the board
 * behind the page is always the place chosen and Play opens it without a
 * wait. From a place's own page it redraws Tonight with the choice in the
 * middle (`onPick`); from Tonight's deck it redraws NOTHING (`onChoose`,
 * `redraw` false) — the card that came to rest is already in the middle, and
 * a redraw would snap the page to its top under the thumb that chose.
 */
function chooseNight(place: SceneKind, tier: Tier, redraw = true): void {
  // the picker offers only open places; a screen that got it wrong is
  // refused here rather than trusted (the entitlement's second lock) — and
  // never over a night that is waiting, whose deck is that night alone
  if (!placeOpen(profile, place) || suspended()) return;
  // the quiet choice is re-dressed under a page that stays, so the street
  // behind it changes by a dissolve (`render/dissolve.ts`); a redraw brings
  // its own screen, and that is the transition
  if (!redraw) dissolve.hold();
  // A SIEGE HAS NO DIFFICULTY TO REMEMBER: its one is Easy, and writing that
  // over the profile's choice sent a player who swiped past the Lodge back
  // to the Street on Easy from Medium (2026-09-23)
  profile = { ...profile, place, tier: isSiege(place) ? profile.tier : tier };
  save(profile);
  newRun(true, place, tier, redraw);
}

/** a new RUN's first board: everything `openBoard` does, plus the things that
 *  belong to a run rather than to a board */
function begin(uncover = true): void {
  openSim(true);
  announced = null;
  banked = false;
  openBoard(uncover);
}

// ── the between-night screens (plan §8 P7) ────────────────────────────────

/** What the four tabs and everything off them are drawn from. Rebuilt on each
 *  draw so a tab redrawn after a contract is claimed reads the new profile —
 *  there is no state in a screen, only handles it kept. */
function between(): Between {
  rollover();
  const scrapFrom = shownScrap;
  shownScrap = profile.scrap;
  return {
    scrapFrom,
    settings,
    nowPlaying: () => audio.music(),
    onSettings(next, stack) {
      settings = next;
      saveSettings(next);
      applySettings();
      // a switch thrown on a PUSHED page redraws the stack under it; one
      // thrown on the tab redraws the tab (`onProfile`'s rule, applied to
      // the other record the screens hand back)
      if (stack) shell.rebuild(stack(between()));
      else showTab('settings');
    },
    // READ LIVE: Tonight re-makes the run without being redrawn
    // (`onChoose`), so a page it pushes afterwards reads the run and the
    // profile as they are, never as they were when the tab was drawn
    get profile() { return profile; },
    get run() { return run; },
    // a board open under the screens is the SIM's to count; between boards
    // the run has the ledger back
    suspended: suspended()
      ? { midBoard: !run.settled, score: run.settled ? run.score : sim.score, lives: run.settled ? run.lives : sim.lives }
      : null,
    shell,
    onTab: showTab,
    onPlay: () => openLoadout('night'),
    onPick: (place, tier) => chooseNight(place, tier),
    onChoose: (place, tier) => chooseNight(place, tier, false),
    // DREAD, picked on the dock (2026-09-24): remembered, and the night
    // re-made under the page the way a quiet choice is
    onDread(place, n) {
      profile = { ...profile, dreadPick: n };
      save(profile);
      chooseNight(place, 'hard', false);
    },
    onHero: showHero,
    onPackSet: setPack,
    onSurvivor(kind, stack) {
      takeSurvivor(kind);
      save(profile);
      persist();
      audio.ui('equip');
      if (stack) shell.rebuild(stack(between()));
    },
    takeReveal() { const k = reveal; reveal = null; return k; },
    onContinue: resume,
    onGiveUp: askGiveUp,
    onReset: startOver,
    // THE STORE (2026-09-22): a purchase or a restore comes back as a
    // status, is written down through the one door `grant`, and the tab
    // is redrawn where the sheet was asked from — home, since the sheet
    // has popped and Tonight is where an unlocked player wants to be
    standings,
    store: {
      price: store.price(),
      onUnlock: () => void store.purchase().then((s) => { const had = profile.full; grant(s); if (!had && profile.full) audio.ui('find'); showTab('tonight'); }),
      onRestore: () => void store.restore().then((s) => { grant(s); showTab('tonight'); }),
    },
    onProfile(next, stack) {
      // scrap arriving — a contract claimed, a daily taken — is the buy's
      // small arpeggio; nothing else about a profile change is heard
      if (next.scrap > profile.scrap) audio.ui('buy');
      profile = next;
      save(profile);
      // a mark bought while a night waits is the next board's, and a pack
      // worn is on his back at once
      run.marks = profile.marks;
      // a row equipped on a shelf is the waiting night's next board's
      persist();
      // a change made on a PUSHED page redraws the whole stack under it,
      // so backing out never shows yesterday; a tab redraws itself
      if (stack) shell.rebuild(stack(between()));
      else showTab((shell.top() as TabId) ?? 'tonight');
    },
  };
}

/**
 * START OVER — the account reset, from Settings → Account, behind its own
 * confirm (2026-09-21).
 *
 * "As if we are a new user" is a claim about the WHOLE app and not only the
 * profile, so it is the app that does it: the disk's three keys of progress
 * go (`clearAll`, which takes the legacy best with them), the profile is a
 * fresh one with today's dailies drawn, every derived thing this module
 * remembers about the player is re-seeded, and a new night is made and
 * shown — which unwinds the stack the sheet was asked from and lands on
 * Tonight, where a new player starts. The settings are preferences rather
 * than progress and are deliberately kept.
 */
function startOver(): void {
  clearAll();
  // a purchase is not progress: the full game stays, and the sheet said so
  profile = { ...emptyProfile(), full: profile.full };
  rollover();
  save(profile);
  shownScrap = profile.scrap;
  seenDone = takeable(profile);
  boardDone = [];
  nightDone = [];
  unlocked = [];
  // a fresh night where a new player lands, shown on Tonight
  newRun(true, homePlace(), 'easy');
}

function showTab(id: TabId): void {
  // the Stocktake contract steers at the collection — a contract selling the
  // collection, which is the healthiest kind of ad (docs/systems/economy-and-contracts.md). This is
  // the counter behind it, and it only ever ticks once — and never on the
  // free side, where the tab is a locked page and not the collection
  if (id === 'collection' && profile.full && !profile.contracts.collection) {
    profile = contractsAfter({ ...profile, contracts: { ...profile.contracts, collection: 1 } });
    save(profile);
  }
  // a tab tapped from a page PUSHED over one unwinds to the tab layer
  // first — replace alone stranded the parent beneath the new tab
  while (shell.depth() > 1) shell.pop();
  shell.replace(() => tabScreen(id, between()));
}

/** W3: the last thing between Tonight and the first board — or, on the
 *  `road`, a page over the map that changes what the next board is played
 *  with. The sim copies a row at a board's opening and never reads it
 *  again, so nothing here reaches into a board (docs/systems/run.md). */
function openLoadout(mode: LoadoutMode): void {
  shell.push(() => loadoutScreen(mode));
}

function loadoutScreen(mode: LoadoutMode): Screen {
  const redraw = (): void => shell.replace(() => loadoutScreen(mode));
  return loadout(run, {
    onStart() {
      if (mode === 'road') { backToMap(); return; }
      // A LODGE RUN IS THE DAY'S (`meta/lodge.ts`), and a card left on Tonight
      // past midnight holds yesterday's — made again for today before a tick
      // is played, or it would be sent to a day that is over
      if (run.siege && !P.shaped() && run.day !== dayIndex()) newRun(true, run.place, run.tier, false);
      // the board was opened under Tonight with the ledger as it stood then;
      // a paddle or a ball chosen since has to reach it, and the board has
      // not ticked — and a survivor chosen since has to reach the rig, which
      // wears at the scene and not at the sim. THE NIGHT BEGINS HERE, and is
      // written down from here on
      if (sim.paddleKind !== run.paddleKind || sim.ballKind !== run.ballKind || sim.survivorKind !== run.survivorKind) openSim(false);
      dressBearer();
      begun = true;
      persist();
      shell.clear();
    },
    onBack: () => { if (mode === 'road') backToMap(); else shell.pop(); },
    // the scrap in the bar goes where scrap is spent. From the road that
    // means leaving the night for now, which a settled night does for free
    onCollection: () => { shell.pop(); if (mode === 'road') persist(); showTab('collection'); },
    // W4's shape for each live slot: a sheet over the loadout — and no
    // sheet at all on a siege, whose rows are the day's kit
    // a shield is bought before the night and never on the road: the road
    // spends nothing but the pack (2026-09-24)
    onChoosePaddle: run.siege ? undefined : chooser<PaddleKind>(choosePaddle, (kind) => { run.paddleKind = kind; profile = withKit(profile, { paddle: kind }, run.survivorKind); }, redraw, mode === 'night'),
    // THE NEXT BOARD'S BALL is picked from the pack, and is that board's
    // alone — the run's, never the profile's
    onChooseBall: run.siege ? undefined : chooser<BallKind>(chooseBallFor(mode === 'night' ? run.node : undefined), (kind) => { run.ballKind = kind; }, redraw, false),
    // THE PACK, before the night begins: what it reserves, and what the
    // next night packs again (`Profile.pack`)
    onPack: run.siege || begun || run.leg > 0 ? undefined : () => openPack(redraw),
    // THE SURVIVOR SLOT OPENS ITS SHEET WHENEVER THERE IS A TABLE TO BROWSE,
    // which is the test the ball and shield slots pass by not having one.
    // It used to ask how many rows were UNLOCKED — written when the table
    // held one row (the Sentry) and "more than one to choose from" and "more
    // than one row" were the same sentence; the Keeper and the Relief landed
    // the commit after and it was not revisited, so the one slot of the three
    // that could teach you a survivor exists stayed shut until you had
    // already earned one elsewhere (2026-09-18). A sheet with one row owned
    // does not lie: it shows the others locked with the way in, exactly as
    // the ball's does with the Lantern.
    //
    // A night under way still keeps its survivor — the rig wears them at a
    // board's opening (`setScene`) and a night is walked as one — and the
    // row says so where the finger lands rather than just going flat.
    onChooseSurvivor: SURVIVOR_KINDS.length > 1 && !suspended() && !run.siege
      ? chooser<SurvivorKind>(chooseSurvivor, takeSurvivor, redraw)
      : undefined,
    onHero: showHero,
  }, profile, mode);
}

/** THE PACK PICKER (2026-09-24, `picker.ts`), over the loadout: a tap
 *  packs or unpacks one — the run re-packed and the next night remembering
 *  it — and the sheet redraws in place; closing it redraws the loadout
 *  under it. A ball right for the FIRST board says so on its tile. */
function openPack(redraw: () => void): void {
  const node = run.node;
  const board = boardFor(run.seed, node);
  const sheet = (): Screen => packPicker(run.carried, profile, run.slots, {
    onChange(next) { setPack(next); shell.replace(sheet); },
    onClose() { shell.pop(); redraw(); },
    good: (kind) => goodOn(kind, node, board),
  }, run.survivorKind);
  shell.push(sheet);
}

/** the map, as the shell makes it: the one place a road is chosen */
const mapActions = (): NightActions => ({
  onWalk: walk, onHome: suspend, onLoadout: () => openLoadout('road'),
  // THE NEXT BOARD'S BALL, off the road's preview: the sheet over the
  // preview, and the preview redrawn with the pick
  onBall: (node) => chooser<BallKind>(chooseBallFor(node), (kind) => { run.ballKind = kind; },
    () => shell.rebuild([mapScreen, () => nodePreview(run, node, mapActions(), shell)]), false)(),
  // with the Relief along, the preview says who will hold each road
  // (the whole rule, not only the level held: never the fallen's board,
  // never a night with Dread on it — found in review)
  holds: CONFIG.survivors[run.survivorKind].relief ? (node) => P.held || reliefHolds(profile, run, node) : undefined,
});
const mapScreen = (): Screen => nightMap(run, mapActions(), shell);

/** back from the road's loadout: the map is REMADE, not uncovered — its
 *  Loadout row names what the next board is played with, and a swap on the
 *  page over it had left the row saying yesterday (found in review) */
function backToMap(): void {
  shell.pop();
  shell.rebuild([mapScreen]);
}

/** A W4 sheet's wiring, the same for the shield and the ball: a pick is the
 *  run's for tonight and the profile's for every night after; a priced row
 *  is bought first, never on credit, and the sheet redraws to show it. */
function chooser<K extends string>(
  open: (run: Run, profile: Profile, a: PickActions<K> & { onClose(): void }) => Screen,
  equip: (kind: K) => void,
  redraw: () => void,
  buying = true,
): () => void {
  const a: PickActions<K> & { onClose(): void } = {
    onPick(kind: K) {
      equip(kind);
      save(profile);
      persist();
      audio.ui('equip');
      shell.pop();
      redraw();
    },
    ...(buying ? {
      onBuy(kind: K, cost: number) {
        profile = spend(profile, cost, kind);
        save(profile);
        audio.ui('buy');
        shell.replace(() => open(run, profile, a));
      },
    } : {}),
    onClose: () => shell.pop(),
  };
  return () => shell.push(() => open(run, profile, a));
}

/** the board that is being played, the night it sits in, what that night
 *  opened if it has ended, and whether a night is waiting — what every
 *  screen around the board is drawn from */
function view0(): View {
  // a siege's ending is read against the day: the profile has this run
  // folded in by the time the screen builds (`bankNight`), or, shaped, has
  // not — so the run's own score is folded in by hand either way
  const today = profile.siege.day === run.day ? profile.siege : null;
  const siege = run.siege
    ? { today: today?.best ?? 0, wave: today?.wave ?? 0, runs: (today?.runs ?? 0) + (banked ? 0 : 1), all: Math.max(bestOf(profile, run.place, run.tier), run.score) }
    : null;
  // THE WALK (2026-09-24): where a dawn can walk on to, once it is banked
  const walk = banked && run.outcome === 'dawn' ? walkTo(profile, run) : null;
  return { sim, run, unlocked, resume: suspended(), newcomer: newcomer(), done: boardDone, nightDone, siege, placing: run.siege ? placing : null, walk };
}

// ── between boards: what the node owed, then the map ──────────────────────

/**
 * The stretch of a night that is not a board. A node pays before the map is
 * reached, so a draft is answered while the board that earned it is still
 * under the screen; then the map, which is the only place a road is chosen.
 */
function betweenBoards(): void {
  screens.show(null, view0());
  // what the node owed has been answered by the time this is called again,
  // and a run between boards is a ledger: written down as one
  persist();
  if (run.owed === 'perk') shell.push(() => takeOne(run, { onDone: betweenBoards, sound: (k) => audio.ui(k) }));
  // a find hands over a row the player does not own yet, or pays scrap for
  // one they do; the profile is what remembers it, so the app writes it down
  else if (run.owed === 'find') {
    audio.ui('find');
    shell.push(() => theFind(run, profile.owned, unlockedBalls(profile), {
      onDone: betweenBoards,
      // a shaped run banks nothing, and a find is banking (found in review:
      // `?node=1` wrote a found row — and now its starter balls — into the
      // player's own save)
      onKeep(id) {
        if (!P.kept()) return;
        profile = keepFind(profile, id);
        // a shield found by a bare bearer is the one remembered, too — and
        // in hand again if it was the one lost
        if (run.paddleKind === id) profile = withKit({ ...profile, lost: profile.lost.filter((k) => k !== id) }, { paddle: id as PaddleKind }, run.survivorKind);
        save(profile);
        run.marks = profile.marks;
      },
    }));
  }
  // THE TRADER (2026-09-24): a stall over the board that earned it, bought
  // from out of the night's own scrap, redrawn in place with every buy
  else if (run.owed === 'trade') {
    const stall = (): Screen => theTrader(run, unlockedBalls(profile), {
      onDone: betweenBoards,
      onBuy: () => { audio.ui('buy'); persist(); shell.replace(stall); },
    });
    shell.push(stall);
  }
  else shell.push(mapScreen);
}

/** take a road: the board on that node opens, dressed for its place and hour */
function walk(node: NightNode): void {
  run.go(node);
  openSim(false);
  openBoard();
}

function togglePause(): void {
  if (!running || screens.current() !== null && screens.current() !== 'pause') return;
  paused = !paused;
  screens.show(paused ? 'pause' : null, view0());
  // a pause is the moment a phone gets put down
  if (paused) persist();
}

onHidden((why) => {
  // THE UNIT KEEPS THE WATCH through a blur: a Relief board plays on while
  // you look away, click elsewhere or take the mouse off the pane — that is
  // what it is for. A hidden tab still pauses: nothing can be watched, and
  // the loop stops with it anyway. And the player can turn the pause off
  // altogether (`Settings.pauseOnLeave`): the board plays on, and is still
  // written down in case they do not come back.
  const unitHolds = why === 'blur' && run.watch === 'relief';
  if (settings.pauseOnLeave && running && !paused && screens.current() === null && !unitHolds) togglePause();
  else persist();
});
// the tab being closed or the app swapped out is the reload this is for
window.addEventListener('pagehide', persist);
// and a hidden page is silent: nothing plays, and the context rests
document.addEventListener('visibilitychange', () => audio.hidden(document.hidden));

// A LOST CONTEXT IS A HIDDEN TAB THAT DID NOT SAY SO (2026-09-20). The GPU
// takes the context back when the OS is short of memory or another tab wants
// it — routine on a phone, which is the budget this game is built to. three
// heals the picture on its own (`Stage.onContext` says how), but for the
// seconds in between the canvas draws NOTHING while the loop goes on
// stepping: the horde keeps walking, the balls keep falling and the breach
// line the player cannot see keeps taking lives. So a loss pauses the board
// the way a hidden tab does, and unlike a hidden tab it pauses whatever the
// `pauseOnLeave` setting says — that setting is about whether to stop for a
// player who looked away, and this player is still here, looking at a blank
// street. The restore leaves the game PAUSED: the picture coming back is not
// permission to resume a rally, and the sheet is already the way back in.
stage.onContext((state) => {
  if (state === 'lost' && running && !paused && screens.current() === null) togglePause();
  else persist();
});

const IDLE: SimInput = { move: 0, target: NaN, launch: false };
let idleInput = false;

function stepOnce(): void {
  // nobody plays when a harness says so (a still must not be disturbed);
  // otherwise the reference player drives for a harness (`auto`) and for
  // the Relief on a board it holds — unless the thumb is on the shield
  if (idleInput) { inp.move = IDLE.move; inp.target = IDLE.target; inp.launch = IDLE.launch; }
  else if (auto) autopilot(sim, inp);
  else if (unitDrives()) {
    // the controls are still polled, so a tap made while the unit drove is
    // spent now and not the moment the thumb next takes the shield; and
    // the unit waits a beat before serving a fresh board, so the card
    // saying it has the watch is read before the ball is up
    input.poll(inp);
    autopilot(sim, inp);
    if (sim.tick - sim.stats.startedAt < reliefServeTicks) inp.launch = false;
  }
  else input.poll(inp);
  recorder.record(sim.tick, inp);
  sim.step(inp);
  // a brute down holds the world for a beat (`render.hitstop`); the slot's
  // type is still the dead body's here, the re-arm being ticks away — and a
  // siege's wave arriving is a moment to write its note down
  for (let i = 0; i < sim.eventCount; i++) {
    const e = sim.events[i];
    if (e.kind === 'kill' && sim.zombies[e.id].type === 'brute') hitstop = HITSTOP.brute;
    if (e.kind === 'wave' && e.value > 0 && run.siege) persist();
  }
  view.consume(sim);
  fx.consume(sim);
  scenery.consume(sim);
  hud.consume(sim);
  audio.consume(sim);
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
const pace = createPace(last);
/** the pixel ratio, stepped with the frames drawn in play */
const governor = createGovernor();

// THE LIVE HERO (`render/hero.ts`, 2026-09-24): a survivor's page hands
// over the canvas its plate is (`Between.onHero`), and every frame the rig
// — wearing that row — is drawn into it in the same task, before the
// frame's own render. `seen` is the plate having reached the document: a
// page is built before it is mounted, so a plate that is not connected has
// either not arrived yet or has gone, and only the second ends the hero
const hero = createHero(stage);
let heroOn: { plate: HTMLCanvasElement; survivor: SurvivorKind; card: string; seen: boolean; since: number } | null = null;
/** a page or the loadout hands over its plate: the board under it wears
 *  the row the plate is about, in its worn look, until the plate leaves
 *  the document (`frame`) */
function showHero(plate: HTMLCanvasElement, survivor: SurvivorKind): void {
  heroOn = { plate, survivor, card: '', seen: false, since: performance.now() };
  dressBearer(survivor, paddleFor(profile, survivor), true);
}
/** THE PACK AS IT SHOULD BE NOW (`picker.ts`, from the loadout or a page):
 *  remembered for the next night (`Profile.pack`), and tonight's while it
 *  has not begun — the run reserves it (`Run.repack`) */
function setPack(next: Record<BallKind, number>, who: SurvivorKind = run.survivorKind): void {
  if (who === run.survivorKind && !run.siege && !begun && run.leg === 0) run.repack(next);
  profile = withKit(profile, { pack: { ...next } }, who);
  save(profile);
  audio.ui('equip');
}
/** A SURVIVOR TAKEN UP (the roster, 2026-09-24): the profile's, and the
 *  run's — with THEIR kit, the shield, the slots and the pack — while the
 *  night is not yet begun (a night under way is walked as one survivor) */
function takeSurvivor(kind: SurvivorKind): void {
  profile = { ...profile, survivor: kind };
  if (!run.siege && !begun && run.leg === 0) {
    run.survivorKind = kind;
    run.takeKit(kitForRun(profile, kind));
  }
}

function frame(now: number): void {
  // WHETHER TO DRAW AT ALL (`app/pace.ts`): the display's rate is capped to
  // `render.perf.fps` by skipping whole frames, because what a phone feels
  // is pixels per second. The cap is the player's to lift
  // (`Settings.frameRate`): at the display's own rate every frame runs.
  // …AND UNDER A SCREEN, AT MOST `perf.menuFps` (2026-09-23): the street
  // behind a page does not tick, and drawing it at 60 was the whole cost of
  // a hard board in play, spent on a scrim
  const under = screens.current() !== null;
  const cap = settings.frameRate === 'display' ? Infinity : CONFIG.render.perf.fps;
  const beat = pace.frame(now, under ? Math.min(cap, CONFIG.render.perf.menuFps) : cap);
  if (!beat) return;
  const w0 = performance.now();
  perf.hz = beat.hz;
  perf.fps = beat.fps;
  const dt = beat.dt;
  audio.frame();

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
  // …and `!stage.lost()` for the same reason: with the context gone the
  // canvas draws nothing, so a board that ticked would be played blind.
  // `togglePause` above covers the ordinary case; this covers the one where
  // the pause was refused because a screen was already up.
  const live = running && !paused && !hold && !stage.lost() && screens.current() === null
    && (sim.phase === 'ready' || sim.phase === 'playing');
  // THE HITSTOP: for `render.hitstop` seconds after a brute goes down the
  // sim is not stepped and the puppets, the fx and the sprites get a dt of
  // 0, so the frame holds on the kill; the shake, the clock, the air and the
  // HUD's own timers run on, which is what keeps a held frame from reading
  // as a hitch. `acc` keeps its fraction, so the interpolated picture is the
  // same one until the hold lets go.
  const held = hitstop > 0;
  if (held) hitstop -= dt;
  const pdt = held ? 0 : dt;
  if (live && !held) {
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
    // A BOARD ALREADY TAKEN BACK NEVER SHOWS ITS ENDING AGAIN. A finished
    // board used to be able to stay as "the run" after its ending: Play
    // walked back into it, this branch showed the ending once more, and the
    // button led round again — a victory screen you could never get past.
    // The endings make a fresh run now; this is the guard that makes the
    // loop impossible by construction rather than by policy: a settled
    // board uncovered by mistake goes home, or on to the map.
    if (run.settled) {
      screenAt = -1;
      if (run.done) newRun(true); else betweenBoards();
    } else if (screenAt < 0) screenAt = now + 900;
    else if (now >= screenAt) {
      // the ledger comes back to the run here, before anything reads it: the
      // result screens are the first thing to show a night-level number —
      // and the night is written down as it now stands
      run.finish(sim);
      if (run.done) bankNight(); else persist();
      noteDone();
      if (boardDone.length > 0) audio.ui('done');
      const endId = run.outcome === 'dawn' ? 'dawn' : run.done ? 'over' : 'cleared';
      // THE DAY BREAKS BEHIND THE DAWN SCREEN (`render.ceremony.dawn`):
      // the clock winds forward live — lamps dying, the key climbing, the
      // murk lifting — the whole lighting rig as the fireworks. Proved by
      // `scripts/smoke.mjs`, the way anything about time passing is.
      if (endId === 'dawn') scenery.sweep(Math.max(CEREMONY.dawn.to, scenery.hour() + CEREMONY.dawn.rise), CEREMONY.dawn.seconds);
      // A LOSS IS THE MUSIC BOX WINDING DOWN (`FINALE.overrun`), as its
      // screen comes up — never for a night walked away from
      if (endId === 'over' && run.outcome === 'overrun') { audio.finale('begin', 3); audio.finale('overrun'); }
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
  // THE MENU DOLLY (`render.camera.menu`): under Tonight the street is the
  // ground beneath the page's scrim — the place the deck has in the middle,
  // re-dressed as it comes to rest — and the dolly slides the camera
  // down-lane so what reads through it is the lit mid-lane rather than the
  // fogged corridor, easing home the moment play is next.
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
  // THE SIMULATION LOSING GROUND (`render.beyond`): as a siege's waves climb
  // the Last Lodge's rendered edge creeps in; wave 25 is about where the
  // reference is put down
  stage.pressure(sim.waveOn > 1 ? clamp((sim.waveOn - 1) / 24, 0, 1) : 0);
  // the key's shadow map is live in play and lazy under a screen
  stage.shadowsLive(!under);
  stage.update(dt, pulse(), breachRed);
  scenery.update(dt);
  // WHO HAS THE SHIELD, said three ways: the visor, the tray's glyph, and a
  // card on the handover itself
  const unit = unitDrives();
  view.drive(unit);
  hud.watch(running ? watchState(unit) : null);
  if (live && run.watch === 'relief' && unit !== saidUnit && now - saidAt > 1500) {
    saidUnit = unit;
    saidAt = now;
    hud.toast(unit ? 'The Relief takes the shield' : 'The shield is yours');
  }
  // a paused board spawns no weather: what is in the air finishes
  view.update(sim, alpha, pdt * slowmo, !paused);
  // the balls' light on the set, now the ball rig has written this frame's
  scenery.glow();
  fx.update(pdt * slowmo);
  sprites.update(pdt * slowmo);
  // THE AIR follows the street: full on a board, back under a screen over
  // it, gone under the title (which covers the street completely)
  {
    const on = screens.current();
    const { lamps, gust } = scenery.air();
    audio.update(sim, dt, { lamps, gust, air: on === 'title' ? 0 : on === null ? 1 : CONFIG.audio.mix.menus, live, survivor: run.survivorKind, musicInPlay: settings.musicInPlay });
  }
  hud.update(sim, dt * 1000);
  // the start menu is its own art and covers the board completely, so the
  // street behind it is drawn for nobody. Everything above still ticks —
  // the scene has to be current the moment Play uncovers it.
  // THE LIVE HERO: drawn into its plate first, in this task, so the copy
  // reads a buffer the frame's own render has not yet painted over
  if (heroOn) {
    if (heroOn.plate.isConnected) {
      if (!heroOn.seen) { heroOn.seen = true; heroOn.card = getComputedStyle(heroOn.plate).backgroundColor || 'rgb(0, 0, 0)'; }
      view.hero(true);
      hero.render(heroOn.plate, sim.paddle.x, sim.paddle.y, heroOn.card);
      view.hero(false);
    } else if (heroOn.seen || performance.now() - heroOn.since > 2000) {
      heroOn = null;
      dressBearer();
    }
  }
  if (!screens.covered()) stage.renderer.render(stage.scene, stage.camera);
  perf.renderMs += (performance.now() - r0 - perf.renderMs) * 0.05;
  perf.drawCalls = stage.renderer.info.render.calls;
  perf.triangles = stage.renderer.info.render.triangles;
  // THE PIXEL RATIO FOLLOWS THE FRAMES (`app/governor.ts`): judged on the
  // frames of play alone, each with its own work, so a frame the CPU missed
  // never costs the picture its pixels
  if (adaptive()) {
    if (live) stage.resolution(governor.frame(dt, performance.now() - w0));
    else governor.idle();
  }
}

stage.renderer.setAnimationLoop(frame);

// ── the dev keys: any board of the night, any hour. Out of a deploy build. ──
if (import.meta.env.DEV) {
  const said = (): void => hud.toast(`${boardLine()} · ${CONFIG.night.types[run.node.type].label} · ${hhmm(scenery.hour())}`);
  installDev({
    board: () => run.depth,
    length: () => run.length,
    // a new run opened at that node, since a night's ledger cannot be rewound
    // — and nobody's daily, so it is never written down over the player's
    open(i) { P.openAt(i); newRun(false); said(); },
    wind(hours) { scenery.clock(scenery.hour() + hours); said(); },
    view(dPitch, dFar) {
      const DEG = Math.PI / 180;
      const s = stage.spec();
      stage.view(s.pitch + dPitch * DEG, s.farScale + dFar);
      hud.toast(`camera · pitch ${Math.round(s.pitch / DEG)}° · far end ${s.farScale.toFixed(2)}`);
    },
    audition(dir) { const name = audio.audition(dir); hud.toast(`sound · ${name}`); return name; },
    skip() { audio.skip(); hud.toast(`music · ${audio.music() ?? 'nothing playing'}`); },
    // …and the sky's clock, since the margin stopped saying it (2026-09-22)
    perf: () => `${Math.round(perf.fps)} fps of ${Math.round(perf.hz)} Hz · render ${perf.renderMs.toFixed(2)} ms · step ${perf.stepMs.toFixed(2)} ms · ${perf.drawCalls} draws · ${(perf.triangles / 1000).toFixed(0)} k tris · ${stage.tier} tier · ${stage.renderer.getPixelRatio()} of ${window.devicePixelRatio}× dpr · ${hhmm(scenery.hour())}`,
  });
}

// ── start ───────────────────────────────────────────────────────────────
// a night left for now comes back first, board and all; otherwise the title
// sits over the first board's street, so it is dressed before Play
if (!restoreNight()) view.show(sim.encounter, scenery.show(sim.encounter));
// EVERY SHADER BEFORE PLAY (2026-09-22). three builds a material's program
// the first time its object is DRAWN, and nothing is drawn under the title —
// so the first Tonight built the set's programs and the FIRST FRAME OF PLAY
// built the board's own (the shield, the ball, the pickups, the rings, the
// sprites), measured at thirteen and five. On a phone a compile is tens of
// milliseconds, and that frame was a stall right as the board began.
// `compileAsync` walks every object in the scene, the hidden chrome
// included, against the lights as they stand, and waits on the driver
// without blocking (KHR_parallel_shader_compile where there is one) while
// the title is up. The board has just been dressed, so the road's map is on
// and its program is the one play will ask for. Then ONE FRAME is drawn
// under the title — nobody sees it — for what `compileAsync` cannot reach:
// the key's depth programs (built at the first shadow pass) and the first
// uploads of the set's textures and buffers.
stage.renderer.compileAsync(stage.scene, stage.camera)
  .then(() => {
    if (stage.lost()) return;
    // the shadow map is lazy under a screen (`Stage.shadowsLive`), and this
    // frame is FOR the depth programs: it draws the shadow pass, whatever
    stage.renderer.shadowMap.needsUpdate = true;
    stage.renderer.render(stage.scene, stage.camera);
  })
  .catch(() => {
    // a context lost mid-compile: the first frame builds them, as it always did
  });
// a Lodge run that could not be sent last time goes now, once the game is up
if (standings.on) window.setTimeout(() => void standings.flush(), 4000);
if (P.play) newRun();
else screens.show('title', view0());

// ── debug handle (the screenshot harness drives the game through this) ──
//
// DEV SERVER ONLY (2026-09-20). Every harness — shots, smoke, kit, studio,
// lift — drives `npx vite`, so this has never needed to exist in a deploy
// build, and `import.meta.env.DEV` is a compile-time constant, so the guard
// below folds to `if (false)` and the whole handle falls out of the bundle
// the way `app/unlock.ts` does.
//
// It was shipping, and one method of it was a hole: `__zb.play(place, tier)`
// opens any campaign at any difficulty, and unlike every URL switch it went
// nowhere near the shaping registry — so on the live site a console call
// started an unearned Park-Hard night that `bankNight` then BANKED, opening
// the next place, the next difficulty and three contracts. That is the
// `?node=6` hole of 2026-09-18 through a second door (found in review).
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
  /** where a block's boxes start in the bodies mesh, or −1 while it is
   *  dark: the bodies are PACKED (`Puppets.slotOf`), so never `block × N` */
  bodyAt(block: number): number;
  /** freeze the RAF-driven stepping so `step` is the only clock */
  hold(on: boolean): void;
  /** advance n ticks — the autopilot plays, or nobody does (idle input; the
   *  real controls are NOT polled, so a still can't be disturbed) — and draw once */
  step(n: number, useAuto?: boolean): void;
  setAuto(on: boolean): void;
  play(place?: SceneKind, tier?: Tier): void;
  state(): Record<string, unknown>;
  perf(): typeof perf & { dpr: number };
  replay(): { seed: number; board: EncounterDef; frames: ReturnType<Recorder['frames']['slice']> };
  /** the input log's frame count, for a "the recorder is recording" check */
  hud: typeof hud;
  /** the live scene and camera, for harness probes (fog ranges, framing) */
  scene: THREE.Scene;
  camera: THREE.Camera;
  /** the renderer, for the harnesses' own questions of it — how many
   *  programs are built and when (`renderer.info.programs`) */
  renderer: THREE.WebGLRenderer;
  /** A PLACE'S POSTER (`CONFIG.studio.place`, `scripts/studio.mjs`): the
   *  board as it stands, from the studio's lens instead of the game's — the
   *  breach line's red out, the tone map lifted by `exposure` — rendered
   *  and read back in one task. Its mean luma comes back with it, which is
   *  how the harness knows a poster is not black. The stage's own camera is
   *  re-aimed and handed back: the next frame solves it again. */
  photo(lens: { eye: readonly number[]; at: readonly number[]; fov: number; track: number }, exposure: number, quality: number): { url: string; luma: number };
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
  /** the sound engine's state: unlocked, voices alive, the air, the level */
  audio(): ReturnType<typeof audio.stats>;
}
if (import.meta.env.DEV) {
  window.__zb = {
    get sim() { return sim; },
    CONFIG,
    bones: BONE_COUNT,
    // where a block is drawn in the packed bodies mesh (−1 dark): a live
    // body's block is its slot, a corpse's the live pool plus its own
    bodyAt: (block: number) => view.bodyAt(block),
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
        scenery.glow();
        sprites.update(sim.dt);
      }
      auto = was;
      idleInput = false;
      hud.update(sim, n * sim.dt * 1000);
      stage.renderer.render(stage.scene, stage.camera);
    },
    setAuto(on) { auto = on; },
    audio: () => audio.stats(),
    play(place, tier) { newRun(false, place, tier); },
    state() {
      return {
        phase: sim.phase, tick: sim.tick, score: sim.score, lives: sim.lives, shield: sim.shield,
        encounter: sim.encounter.name, alive: sim.aliveZombies(), left: sim.remaining(), balls: sim.aliveBalls(),
        paddle: sim.paddleKind, ball: sim.ballKind, inFlight: sim.inFlight(), charges: sim.mods.blast,
        survivor: run.survivorKind, watch: run.watch, driving: unitDrives(), dives: sim.stats.dives,
        // WHERE AND HOW HARD, and what the campaign has opened — what every
        // harness assertion about progress reads
        place: run.place, tier: run.tier, hard: run.node.hard, special: run.node.special ?? null,
        cleared: clearedFor(profile, run.place), opened: unlocked.slice(),
        held: (profile.held[run.place] ?? {})[run.tier] ?? 0, heldNow: run.held,
        owned: profile.owned.slice(), paddles: unlockedPaddles(profile), equipped: paddleFor(profile), lost: profile.lost.slice(), pack: packKindFor(profile), marks: { ...profile.marks },
        ballsOpen: unlockedBalls(profile), ballNext: run.ballKind, stock: { ...profile.stock }, carried: { ...run.carried },
        fallen: profile.fallen ? { place: profile.fallen.place, depth: profile.fallen.depth } : null, fallenHere: run.fallen?.depth ?? null,
        recovered: run.recovered !== null, leg: run.leg,
        corpses: sim.corpses.filter((c) => c.used).length, kills: sim.stats.kills, breaches: sim.stats.breaches,
        node: run.depth, nodes: run.length, outcome: run.outcome, scrap: run.scrap,
        siege: run.siege, wave: sim.waveOn, fed: sim.wave, total: sim.total, queued: sim.queued(),
        survived: run.totals.boards, perks: run.perks.slice(), carry: run.carry,
        begun, settled: run.settled, suspended: suspended(),
        banked: profile.scrap, nights: profile.stats.nights, best: profile.stats.best,
        screen: screens.current(), paused, running, err: window.__ZB_ERR ?? null,
        hour: scenery.hour(),
      };
    },
    perf: () => ({ ...perf, dpr: stage.renderer.getPixelRatio(), stepMs: +perf.stepMs.toFixed(3), renderMs: +perf.renderMs.toFixed(2), fps: Math.round(perf.fps), hz: Math.round(perf.hz) }),
    replay: () => ({ seed: sim.seed, board: sim.encounter, frames: recorder.frames.slice() }),
    hud, fx, view,
    scene: stage.scene,
    camera: stage.camera,
    renderer: stage.renderer,
    photo(lens, exposure, quality) {
      // the red goes first: `update` is also what re-solves the camera, so
      // it has to run BEFORE the lens is set, never after
      stage.update(0, 0, 0);
      const cam = stage.camera;
      const fov = cam.fov;
      const lean = (sim.paddle.x - CONFIG.arena.w / 2) * lens.track;
      cam.position.set(stage.wx(lens.eye[0] + lean), lens.eye[2], stage.wz(lens.eye[1]));
      cam.up.set(0, 1, 0);
      cam.lookAt(stage.wx(lens.at[0] + lean), lens.at[2], stage.wz(lens.at[1]));
      cam.fov = lens.fov;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      const was = stage.renderer.toneMappingExposure;
      stage.renderer.toneMappingExposure = was * exposure;
      stage.renderer.render(stage.scene, cam);
      stage.renderer.toneMappingExposure = was;
      const gl = stage.renderer.getContext();
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      const buf = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i += 4) sum += 0.2126 * buf[i] + 0.7152 * buf[i + 1] + 0.0722 * buf[i + 2];
      const url = stage.renderer.domElement.toDataURL('image/webp', quality);
      cam.fov = fov;
      cam.updateProjectionMatrix();
      return { url, luma: sum / (w * h * 255) };
    },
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
}
