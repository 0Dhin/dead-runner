// Boot, the frame loop and the app's policy. The sim steps at a fixed rate
// from an accumulator and the renderer interpolates between the last two
// ticks: nothing physical is driven by a render frame's dt.

import type * as THREE from 'three';
import { Vector3 } from 'three';
import { BALL_KINDS, CONFIG, verbOf, type BallKind, type EncounterDef, type Look, type PaddleKind, type SceneKind, type Tier } from './config.ts';
import { ballsIn } from './meta/record.ts';
import { Run, plainBearer, type RunOpts, type WalkLeg } from './meta/run.ts';
import type { NightNode } from './meta/night.ts';
import { type KitPatch, type News, type Opened, type Profile, newsOf, nightOpts, choose, dreadOpen, paintOf, heldPaddles, walkOn, walkTo, bestOf, chosenTier, clearedFor, contractsAfter, contractsReady, emptyProfile, homePlace, keepFind, paddleFor, personOf, placeAllowed, placeOpen, placeOrder, recordNight, reliefHolds, unlockedBalls, unlockedPacks, unlockedPaddles, withKit, kitForRun, kitSet } from './meta/profile.ts';
import { bearerOf, livesOf, person, shortName, type Person } from './meta/people.ts';
import { lookOf } from './meta/look.ts';
import { dailyKit } from './meta/kit.ts';
import { dailiesReady, rolloverDaily } from './meta/dailies.ts';
import { dayIndex } from './meta/daily.ts';
import { afterMidnight, isSiege } from './meta/night.ts';
import { LODGE, siegeOpts } from './meta/lodge.ts';
import { paintFaces, type Held } from './ui/faces.ts';
import { noteOf, readNote, runOfNote } from './meta/siege.ts';
import { claimTab, clearAll, clearRun, clearSiege, freshSeed, isSandboxed, load, loadRun, loadSettings, loadSiege, sandbox, save, saveRun, saveSettings, saveSiege } from './app/save.ts';
import { unlockedProfile } from './app/unlock.ts';
import { webStore, type StoreStatus } from './app/store.ts';
import { spend } from './meta/profile.ts';
import { Sim } from './sim/sim.ts';
import { autopilot } from './sim/autopilot.ts';
import { Recorder, encodeFrames, logOf, rebuild } from './sim/replay.ts';
import { createStandings, type Placed } from './app/standings.ts';
import { createAnalytics } from './app/analytics.ts';
import type { Ledger, SimInput } from './sim/types.ts';
import { approach, clamp, smoothstep } from './math.ts';
import { createStage, type Stage, tierFor } from './render/stage.ts';
import type { Lens } from './render/camera.ts';
import { createHero } from './render/hero.ts';
import { BONE_COUNT } from './render/body.ts';
import { toggleJoints } from './render/shapebox.ts';
import { createView } from './render/view.ts';
import { createFx } from './render/fx.ts';
import { createSprites } from './render/vfx.ts';
import { createScenery } from './render/set/scenery.ts';
import { createDissolve } from './render/dissolve.ts';
import { createHud } from './app/hud.ts';
import { createShell, type Screen } from './ui/shell.ts';
import { createRunScreens, giveUpSheet, type View } from './ui/screens/run.ts';
import { nightMap, type NightActions } from './ui/screens/night.ts';
import { takeOne, theFind, theTrader } from './ui/screens/draft.ts';
import { type LoadoutMode, type PickActions, loadout } from './ui/screens/loadout.ts';
import { choosePaddle, chooseSurvivor, openBag, openBall } from './ui/screens/picker.ts';
import { carried } from './ui/screens/people.ts';
import { tabScreen } from './ui/screens/between.ts';
import { campAt, type Between } from './ui/screens/between-shell.ts';
import type { TabId } from './ui/kit/index.ts';
import { laneOf, pinShape, pinSpecial, specialOf } from './meta/board.ts';
import { hhmm } from './ui/format.ts';
import { createInput } from './input/input.ts';
import { createAudio } from './audio/audio.ts';
import { enterDisplayNow, onFullscreenLeft, onHidden } from './app/display.ts';
import { host } from './app/host.ts';
import { adoptCloud, watchCloud } from './app/cloud.ts';
import { hostStats } from './meta/hoststats.ts';
import { fatal, installErrorTraps } from './app/errors.ts';
import { installDev } from './app/dev.ts';
import { $ } from './app/dom.ts';
import { createPace } from './app/pace.ts';
import { createGovernor } from './app/governor.ts';
import { calBoardOf, readParams } from './app/params.ts';

// the script is parsed: a third of the load, for a host's bar
host.loading(0.3);

installErrorTraps();

const P = readParams(location.search, import.meta.env.DEV);
if (P.special) pinSpecial(P.special);
if (P.shape) pinShape(P.shape);
const calParam = calBoardOf(P, laneOf, specialOf);
/** the reference player drives, and the frame clock can boot frozen: both
 *  from the URL, then the harness's to move (`__zb`) */
let auto = P.auto;
let hold = P.hold;

// Under a host the save lives in its cloud (`app/cloud.ts`): the newer copy
// is on the disk before anything reads it, the host's loader covering the wait
if (host.on && P.kept()) await adoptCloud(host);

const canvas = $<HTMLCanvasElement>('scene');
let stage: Stage;
try {
  stage = createStage(canvas, tierFor(P.quality ?? (loadSettings().quality === 'auto' ? null : loadSettings().quality)));
} catch (e) {
  fatal('This browser could not start WebGL 2, which Zombie Breakout needs. ' + (e as Error).message, e);
  throw e;
}
if (Number.isFinite(P.pitch) || Number.isFinite(P.far)) {
  const s = stage.spec();
  stage.view(Number.isFinite(P.pitch) ? P.pitch * (Math.PI / 180) : s.pitch, Number.isFinite(P.far) ? P.far : s.farScale);
}

const sprites = createSprites(stage, { ground: true });
const view = createView(stage, sprites);
// built on the first gesture, keyed to the picture's quality tier
const audio = createAudio(tierFor(P.quality ?? null));
const fx = createFx(stage, sprites);
const scenery = createScenery(stage);
// the stage and its scenery stand: most of the load, for a host's bar
host.loading(0.7);
const dissolve = createDissolve(stage);
audio.surfaces({
  hazard: (i) => scenery.hazardProp(i),
  wall: (x, y) => scenery.wallAt(x, y),
  abyss: () => CONFIG.scenes[sim.encounter.scene].ground.drop?.void === true,
});
scenery.onSay((key, x, y) => audio.say(key, x, y));
if (P.sky) scenery.cast(P.sky);

// `?unlock`: an unlocked profile in memory, every write stopped (`app/save.ts`)
if (import.meta.env.DEV && P.unlock) sandbox(unlockedProfile());
// `?free` (dev only): the player's own profile, read once and sealed
else if (P.free) sandbox(load(false));
// One tab at a time: this tab takes the save before it reads it, so another
// tab has stopped writing first; if another takes it later this one stops.
claimTab(() => { onElsewhere(); });
if (host.on) watchCloud(host);
let profile = load();
/** when the disk last took the save, before this session writes it: how long
 *  the player was away, for the `open` event */
const savedBefore = profile.savedAt;
// The profile's `full` is the store's cached answer, re-said at every boot and
// written only when it changed. Everything downstream reads the profile.
const store = webStore(P.free);
/** on when the build names a server; sealed with the save; posting only while
 *  `Settings.standings` says so */
const standings = createStandings(
  (import.meta.env.VITE_STANDINGS as string | undefined) || null,
  isSandboxed(),
  () => settings.standings,
  // a host's player: proved by its token, named by it, the build called its
  // own, and the day's best said to the host's one Lodge board as well
  host.on
    ? {
      name: () => host.user()?.name ?? '',
      avatar: () => host.user()?.avatar ?? null,
      token: () => host.token(),
      platform: 'wavedash',
      friends: () => host.friends(),
      mirror: (score, wave, day) => void host.score(LODGE, score, { day, wave }),
    }
    : null,
);
/** the game's anonymous events, to the same server; off with the standings
 *  off, in a sealed session, or where the browser opts its player out */
const analytics = createAnalytics(
  (import.meta.env.VITE_STANDINGS as string | undefined) || null,
  isSandboxed(),
  host.on ? 'wavedash' : 'web',
  () => profile.stats.nights,
);
/** where the last Lodge run is landing on the day's standings */
let placing: Promise<Placed> | null = null;
function grant(status: StoreStatus): void {
  const full = status === 'full';
  if (profile.full === full) return;
  profile = { ...profile, full };
  save(profile);
}
grant(store.status());
// A siege the phone killed: a note still on the disk is a run that ended where
// it stood, folded in and cleared. A shaped boot leaves the disk alone.
if (P.kept()) {
  const note = readNote(loadSiege());
  if (note) { profile = recordNight(profile, runOfNote(note)).profile; save(profile); }
  clearSiege();
}
/** at boot and before every tab is drawn, so a phone left open past midnight
 *  still gets its three */
function rollover(): void {
  const next = rolloverDaily(profile);
  if (next !== profile) { profile = next; save(profile); }
}
rollover();
/** what the nav bar last said the balance was: a screen drawn after it
 *  changed rolls from here */
let shownScrap = profile.scrap;
let settings = loadSettings();
function applySettings(): void {
  stage.allowShake(settings.shake);
  const L = CONFIG.audio.mix.levels;
  audio.setLevels({ sfx: L[settings.effects], ambience: L[settings.air], ui: L[settings.shell], music: L[settings.music] });
  if (P.quality === null) stage.retier(settings.quality === 'auto' ? tierFor(null) : settings.quality);
  // a pinned tier pins the pixel ratio; `auto` hands it to the governor
  if (!adaptive()) stage.resolution(Infinity);
}
function adaptive(): boolean {
  return P.quality === null && settings.quality === 'auto';
}
let banked = false;
/** what the night just ended opened, for the Dawn screen to name */
let unlocked: Opened[] = [];
/** a place a night opened, not yet shown off on Tonight's deck */
let reveal: SceneKind | null = null;
/** Contracts finished, read off a projection of the night as it stands
 *  (`recordNight` is pure), so the cleared card can say "Cullers · done" the
 *  board it happens. `boardDone` is this board's, `nightDone` the night's. */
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
/** the ledger the open board opened with, which a saved board is rebuilt
 *  from (a shield swapped mid-night is the next board's) */
let opened: Ledger = run.ledger();
let recorder = new Recorder();
let running = false;
let paused = false;
/** the player went into the night's first board; until then the run is a
 *  route being read, not a night to come back to */
let begun = false;
let acc = 0;
/** seconds left of the hold after a brute goes down (`render.hitstop`).
 *  Never reaches the log or the hash. */
let hitstop = 0;
const HITSTOP = CONFIG.render.hitstop;
/** delay before a result screen, so the last kill's feedback lands first */
let screenAt = -1;
const inp: SimInput = { move: 0, target: NaN, launch: false };
/** the place last announced, so the card shows on arriving somewhere new */
let announced: SceneKind | null = null;
/** a board waiting to be named: said when first seen, since a card fired
 *  under a screen has faded before anyone reads it */
let announce = false;

/** The place a night may be made in: the one asked for unless the profile is
 *  not entitled to it, in a deploy build. `?place=` ships, so the entitlement
 *  is checked here and not only by the picker; the dev server honours anything. */
function placeFor(asked?: SceneKind | null): SceneKind { return placeAllowed(profile, asked ?? P.place, import.meta.env.DEV); }

function newNight(place: SceneKind, tier: Tier, walk?: WalkLeg, dread?: number): Run {
  const rung = tier === 'hard' ? Math.min(dread ?? profile.dreadPick, dreadOpen(profile, place)) : 0;
  // A siege is the day's: the very options the standings' server replays a
  // Lodge run on. A route is decided here against the profile (the repeat
  // rate, the pack, the fallen), since the run does not know the profile.
  const own: RunOpts = isSiege(place)
    ? { ...siegeOpts(place, dayIndex()), ...(P.tier ? { tier: P.tier } : {}) }
    : nightOpts(profile, place, tier, { ...(walk ? { walk } : {}), dread: rung });
  // …and the dev switches over either; a run they shape is never kept
  return new Run({
    ...own,
    ...(P.seed ? { seed: Number(P.seed) >>> 0 } : {}),
    ...(P.paddle ? { paddle: P.paddle } : {}),
    ...(P.ball ? { ball: P.ball, pinBall: P.ball } : {}),
    // a role asked for is nobody: no traits, and nobody's wounds
    ...(P.role ? { bearer: plainBearer(P.role), lives: CONFIG.run.lives } : {}),
    at: P.node,
    pin: calParam,
  });
}

/** what the night banked last did to the people, for its ending */
let news: News | null = null;

/** The night is over: fold it into the profile and write it down. Guarded,
 *  because two paths end a night and a night banked twice is paid twice. A
 *  shaped run banks nothing: the dev switches ship, and none may write
 *  progress (`?keep` excepted, for `scripts/smoke.mjs`). */
function bankNight(): void {
  if (banked) return;
  banked = true;
  if (!P.kept()) return;
  const folded = recordNight(profile, run);
  news = newsOf(profile, folded.profile, run);
  profile = folded.profile;
  analytics.say('end', { place: run.place, tier: run.tier, outcome: run.outcome === 'running' ? '' : run.outcome, boards: run.path.length, wave: run.wave, seconds: run.totals.ticks / CONFIG.sim.hz });
  unlocked = folded.opened;
  // a place (not a Dread rung) is brought into the middle of Tonight's deck
  reveal = folded.opened.find((o) => o.tier === undefined && o.dread === undefined)?.place ?? reveal;
  save(profile);
  persist();
  // the counters as they stand, for the host's feats
  if (host.on) host.stats(hostStats(profile));
  // The Lodge's run goes to the standings as its input log; the server
  // ranks its own replay. After the night is banked, and never able to undo it.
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

/** a night under way that could be continued: begun and not over */
const suspended = (): boolean => running && begun && !run.done;

/** nobody who has finished a night, with none waiting: a Play that is a ball */
const newcomer = (): boolean => profile.stats.nights === 0 && !suspended();
/** …on the first open route (a siege has no first board to learn on) */
const firstPlace = (): SceneKind | null => placeOrder().find((k) => placeOpen(profile, k) && !isSiege(k)) ?? null;

/** Write the night down, or erase it. Called wherever the ledger changes hands
 *  and whenever the player might not come back. A board open under it goes as
 *  its input log (`logOf`), so a reload rebuilds it tick for tick. */
let persisted = '';
function persist(): void {
  if (!P.kept()) return;
  // A siege is a sitting: never the run key, only the note (score and wave),
  // so a run the phone kills still counts
  if (run.siege) {
    if (!begun || run.done || !running) clearSiege();
    else saveSiege(noteOf(run, sim));
    clearRun();
    persisted = '';
    return;
  }
  if (!begun || run.done) { clearRun(); persisted = ''; return; }
  // a hidden tab fires blur, visibilitychange and pagehide; write once
  const stamp = [run.place, run.tier, run.node.id, run.settled, sim.tick, recorder.frames.length, run.paddleKind, run.ballKind, run.bearer.id,
    run.perks.length, run.scrap, run.owed, run.carry, run.lives, run.score, run.shield, ballsIn(run.carried), run.bought.length].join('|');
  if (stamp === persisted) return;
  persisted = stamp;
  saveRun(run.save(!run.settled && running ? logOf(sim, opened, recorder.frames) : null));
}

function openSim(fresh: boolean): void {
  // a board the Relief holds is played on the Standard: decide before the ledger
  watch();
  opened = run.ledger(run.watch === 'relief');
  if (fresh) sim = new Sim(run.seed, run.board(), opened);
  else sim.startBoard(run.board(), opened);
  recorder = new Recorder();
}

/** Who holds this board: the Relief on one cleared by hand (`reliefHolds`),
 *  else the hand. Decided as a board opens; nothing here reaches the sim. */
function watch(): void {
  run.watch = (P.held && verbOf(run.role) === 'relief') || reliefHolds(profile, run) ? 'relief' : 'hand';
}

/** the thumb outranks the Relief: a touch, drag or key on the shield, or one
 *  within `input.reliefGrace`, drives */
const unitDrives = (): boolean => run.watch === 'relief' && !input.driving(performance.now());
const reliefServeTicks = Math.round(CONFIG.input.reliefServe * CONFIG.sim.hz);

/** the tray's glyph on a Relief night; why the unit is not driving is the
 *  opening card's to say */
function watchState(unit: boolean): 'holds' | 'yours' | null {
  if (verbOf(run.role) !== 'relief') return null;
  if (run.watch !== 'relief') return 'yours';
  return unit ? 'holds' : 'yours';
}
/** the last handover said, so the card lands once per change */
let saidUnit = false;
let saidAt = -Infinity;

/** The night that was waiting, unless a dev URL shaped this boot. A board that
 *  was open is rebuilt from its log, or restarted as it opened if the log will
 *  not replay; either way paused. A board whose log ran to its ending is left
 *  there, never settled at boot, so Continue lands the ending normally. */
function restoreNight(): boolean {
  if (P.shaped() && !P.keep) return false;
  const saved = Run.restore(loadRun());
  if (!saved) { clearRun(); return false; }
  run = saved.run;
  // the marks are never saved with a run: they are the profile's
  if (!run.siege) run.marks = profile.marks;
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

/** Leave for now: the night waits exactly where it is, written down. */
function suspend(): void {
  if (run.siege) { giveUp(); return; }
  if (!run.settled) paused = true;
  persist();
  showTab('tonight');
}

/** …and Continue: onto the pause sheet or the stretch between boards, never
 *  straight into a rally */
function resume(): void {
  if (!suspended()) return;
  if (!run.settled) {
    // a board that ended before it was left is uncovered so the ending lands
    const over = sim.phase === 'cleared' || sim.phase === 'over';
    paused = !over;
    screens.show(over ? null : 'pause', view0());
    return;
  }
  betweenBoards();
}

/** Give the night up, after the sheet has asked. */
function giveUp(): void {
  if (run.done) return;
  // the open board is folded on the way out, so its ball is spent
  run.leave(running && !run.settled ? sim : undefined);
  bankNight();
  paused = false;
  screenAt = -1;
  screens.show('over', view0());
}

/** the confirm, over whatever asked — the pause sheet or Tonight */
function askGiveUp(): void {
  // a siege's score is the sim's while the board is open
  const standing = run.siege && running && !run.settled ? { score: sim.score, wave: Math.max(0, sim.waveOn) } : null;
  shell.push(() => giveUpSheet(run, shell, giveUp, standing, profile.roster.find((x) => x.id === run.bearer.id) ?? null));
}

function boardLine(): string {
  if (run.siege) return sim.encounter.name;
  return `${sim.encounter.name} · ${run.depth + 1} of ${run.length}`;
}

/** A board is now on screen: every way into one comes through here. */
function openBoard(uncover = true): void {
  input.reset(); view.reset(); fx.reset(); sprites.reset(); audio.reset();
  saidUnit = run.watch === 'relief';
  saidAt = -Infinity;
  setScene();
  running = true;
  paused = false;
  acc = 0;
  screenAt = -1;
  // …uncovered, unless re-dressed under a screen that stays (`onChoose`)
  if (uncover) screens.show(null, view0());
  persist();
}

/** who is out tonight: the run's person, the day's on a siege, or someone
 *  drawn in a bare role (`?role=` shapes one) */
function outTonight(): Person {
  if (run.siege) return dailyKit(run.day || dayIndex()).who;
  return profile.roster.find((x) => x.id === run.bearer.id) ?? person(1, { role: run.role });
}

/** the shield someone goes out with: their own if it is in hand, else bare
 *  hands; and the paint a shield wears, if any */
const shieldOf = (who: Person): PaddleKind => (heldPaddles(profile).includes(who.kit.paddle) ? who.kit.paddle : 'hands');
const paintOn = (paddle: PaddleKind): number | null => (profile.worn.paddles[paddle] ? paintOf(profile, paddle) : null);

/** the rig dressed: tonight's person and kit, or for the live hero anyone's
 *  own (the shield drawn over the sim's, `View.shield`). Remembered, so a
 *  portrait's sitting can put it back */
let dressed: { who: Person | null; paddle: PaddleKind | null; override: boolean } = { who: null, paddle: null, override: false };
function dressBearer(who: Person = outTonight(), paddle: PaddleKind = run.paddleKind, override = false): void {
  dressed = { who, paddle, override };
  view.wear(lookOf(who));
  view.paint(paintOn(paddle));
  view.pack(unlockedPacks(profile).includes(who.kit.packKind) ? who.kit.packKind : 'satchel');
  view.shield(override ? paddle : null);
}

/** the survivor a night left on this board, turned and walking; a fallen
 *  saved with no person (an older save's) has no name, and wears someone
 *  drawn for them */
function turnedHere(): { who: Person | null; look: Look; balls: Record<BallKind, number>; scrap: number; paddle: PaddleKind } | null {
  const f = run.fallenOn() && run.fallen?.turned ? run.fallen : null;
  if (!f) return null;
  const who = profile.fallen?.who ?? null;
  return { who, look: lookOf(who ?? person(profile.seed, { kind: 'human', role: 'sentry' })), balls: f.balls, scrap: f.scrap, paddle: f.paddle };
}

/** dress the board the sim is on, and name it if we have arrived somewhere new */
function setScene(): void {
  dressBearer();
  // …and the fallen, on their board, in their own look
  const t = turnedHere();
  view.fallen(t ? t.look : null, t ? fallenGlow(t.balls) : null, t && t.paddle !== 'hands' ? t.paddle : null);
  hud.fallen(t ? { name: t.who ? shortName(t.who) : 'Your fallen', carried: carried(t) } : null);
  view.show(sim.encounter, scenery.show(sim.encounter));
  // a new set casts new shadows, even under a page
  stage.refreshShadows();
  audio.place(sim.encounter.scene);
  if (Number.isFinite(P.hour)) scenery.clock(P.hour);
  announce = true;
}

function onElsewhere(): void {
  if (running && !paused && screens.current() === null) togglePause();
  document.body.append(elsewhereCard());
}

/** the game went to another tab: this tab, reloaded, takes the save back */
function elsewhereCard(): HTMLElement {
  const card = document.createElement('div');
  card.className = 'elsewhere';
  card.innerHTML = '<div class="elsewhere__card"><h2 class="t-title-2">Open in another tab</h2><p class="t-subhead">Zombie Breakout is playing in another tab or window, so this one has stopped.</p><button class="elsewhere__btn t-body" type="button">Play here instead</button></div>';
  card.querySelector('button')!.addEventListener('click', () => location.reload());
  return card;
}

/** the glow of the ball a fallen carries most of, so the pack is seen before
 *  it is recovered */
function fallenGlow(balls: Record<BallKind, number>): number | null {
  let best: BallKind | null = null;
  for (const k of BALL_KINDS) if (k !== 'standard' && balls[k] > 0 && (!best || balls[k] > balls[best])) best = k;
  return best ? CONFIG.balls[best].glow : null;
}

/** name the place if it is new, then the board; with the Relief along, who
 *  has the watch */
function announceBoard(): void {
  announce = false;
  audio.ui('card');
  const fresh = sim.encounter.scene !== announced;
  announced = sim.encounter.scene;
  const parts: string[] = [];
  if (fresh) parts.push(CONFIG.scenes[announced].name);
  // a special says itself as the board opens: the light has just changed
  if (sim.encounter.special) parts.push(CONFIG.specials[sim.encounter.special].line);
  if (run.dread > 0 && run.path.length === 0) parts.push(`Dread ${run.dread}`);
  if (verbOf(run.role) === 'relief') parts.push(run.watch === 'relief' ? 'The Relief has the watch' : 'Yours. The Relief has not held this board.');
  // someone holding out on this board: clearing it brings them home
  if (run.fallenOn() && !run.fallen!.turned && profile.fallen?.who) parts.push(`${shortName(profile.fallen.who)} is holding out here. Clear the board to bring them home`);
  hud.board(boardLine(), parts.length ? parts.join(' · ') : undefined);
}

const hud = createHud({ onMenu: togglePause, onSwap: () => input.swap(), screen: (x, y, h) => stage.screen(x, y, h) });
// the shell sounds its own moves, and every button under the thumb
const shell = createShell(document.body, {
  // defeat is quiet, so a screen fading over the board gets the quietest tick
  enter: (how) => audio.ui(how === 'push' ? 'push' : how === 'rise' ? 'sheet' : 'card'),
  leave: () => audio.ui('pop'),
});
document.addEventListener('click', (e) => {
  const b = (e.target as Element | null)?.closest?.('button');
  // `data-quiet`: a control with a cue of its own
  if (!b || b.disabled || b.hasAttribute('data-quiet')) return;
  audio.ui(b.classList.contains('k-switch') ? 'toggle' : 'tap');
}, true);
const screens = createRunScreens(shell, {
  finale: (cue, n) => audio.finale(cue, n),
  onPress() { enterDisplayNow(); },
  // Play opens Tonight, except: a waiting night is gone back into, and a
  // newcomer's first tap is a ball on the first route, unless the URL shaped
  // the run.
  onPlay() {
    const first = newcomer() && !P.shaped() ? firstPlace() : null;
    if (suspended()) resume();
    else if (first) newRun(false, first, 'easy');
    else newRun(true);
  },
  onResume() { paused = false; screens.show(null, view0()); },
  // An ending leads home: another go is the same campaign, through the
  // loadout over Tonight.
  onRestart() {
    newRun(true, run.place, run.tier);
    openLoadout('night');
  },
  onHome() {
    newRun(true, run.place, run.tier);
  },
  // walk on from a dawn to the next place at the same difficulty; what the
  // walk carries is taken back out of the balance
  onWalkOn() {
    const to = walkTo(profile, run);
    if (!to) return;
    const w = walkOn(profile, run);
    // a shaped run banked nothing, so there is nothing to take back
    if (P.kept()) { profile = w.profile; save(profile); }
    newRun(true, to, run.tier, true, w.leg, Math.min(run.dread, dreadOpen(profile, to)));
    openLoadout('night');
  },
  onNext() { betweenBoards(); },
  onSuspend() { suspend(); },
  onGiveUp() { askGiveUp(); },
  // the best on the endings: the night's own score (a walk's runs on across
  // its places, `scoreFrom`)
}, () => Math.max(profile.stats.best, run.score - run.scoreFrom, sim.score - run.scoreFrom));
// the drag carries a light row (weight under 1) further; a heavy one's weight
// is the sim's lag and cap instead
const input = createInput(canvas, stage, () => sim.paddle.x, togglePause,
  () => CONFIG.input.drag[settings.drag] * Math.max(1, 1 / CONFIG.paddles[sim.paddleKind].weight),
  () => running && !paused && screens.current() === null);
applySettings();

/** A new night. Through the loadout it has not begun until "Into the night";
 *  opened straight onto its board (`?play`, `__zb.play`, the dev keys) it has. */
function newRun(viaLoadout = false, place?: SceneKind, tier?: Tier, redraw = true, walk?: WalkLeg, dread?: number): void {
  const where = placeFor(place);
  run = newNight(where, tier ?? P.tier ?? chosenTier(profile, where), walk, dread);
  host.presence(CONFIG.scenes[where].name, CONFIG.difficulty[run.tier].name);
  placing = null;
  // a leg of a walk has begun the moment it is made: its scrap is already
  // out of the balance, so it must be written down
  begun = !viaLoadout || walk !== undefined;
  if (begun) analytics.say('night', { place: run.place, tier: run.tier });
  unlocked = [];
  seenDone = takeable(profile);
  boardDone = [];
  nightDone = [];
  begin(redraw);
  if (viaLoadout && redraw) showTab('tonight');
}

/** Tonight's choice of where and how hard, remembered and the run remade at
 *  once. From Tonight's deck (`redraw` false) nothing is redrawn: the card at
 *  rest is already in the middle. */
function chooseNight(place: SceneKind, tier: Tier, redraw = true): void {
  // the entitlement's second lock, and never over a night that is waiting
  if (!placeOpen(profile, place) || suspended()) return;
  // the quiet choice changes the street behind the page by a dissolve
  if (!redraw) dissolve.hold();
  // a siege's one difficulty is never written over the profile's choice
  profile = { ...profile, place, tier: isSiege(place) ? profile.tier : tier };
  save(profile);
  newRun(true, place, tier, redraw);
}

function begin(uncover = true): void {
  openSim(true);
  announced = null;
  banked = false;
  openBoard(uncover);
}

// ── the between-night screens ─────────────────────────────────────────────

/** what the tabs are drawn from, rebuilt on each draw: a screen holds no state */
function between(): Between {
  rollover();
  const scrapFrom = shownScrap;
  shownScrap = profile.scrap;
  return {
    scrapFrom,
    settings,
    hosted: host.on,
    host: host.user(),
    nowPlaying: () => audio.music(),
    onSettings(next, stack) {
      settings = next;
      saveSettings(next);
      applySettings();
      // a switch on a pushed page redraws the stack; on the tab, the tab
      if (stack) shell.rebuild(stack(between()));
      else showTab('settings');
    },
    // getters: Tonight remakes the run without a redraw, so a page pushed
    // after reads them as they are
    get profile() { return profile; },
    get run() { return run; },
    // a board open under the screens is the sim's to count
    suspended: suspended()
      ? { midBoard: !run.settled, score: run.settled ? run.score : sim.score, lives: run.settled ? run.lives : sim.lives }
      : null,
    shell,
    onTab: showTab,
    onPlay: () => openLoadout('night'),
    onPick: (place, tier) => chooseNight(place, tier),
    onChoose: (place, tier) => chooseNight(place, tier, false),
    onDread(place, n) {
      profile = { ...profile, dreadPick: n };
      save(profile);
      chooseNight(place, 'hard', false);
    },
    onHero: showHero,
    onKitSet: setKit,
    onSurvivor(id, stack) {
      takeSurvivor(id);
      save(profile);
      persist();
      audio.ui('equip');
      if (stack) shell.rebuild(stack(between()));
    },
    takeReveal() { const k = reveal; reveal = null; return k; },
    onContinue: resume,
    onGiveUp: askGiveUp,
    onReset: startOver,
    standings,
    store: {
      price: store.price(),
      onUnlock: () => void store.purchase().then((s) => { const had = profile.full; grant(s); if (!had && profile.full) audio.ui('find'); showTab('tonight'); }),
      onRestore: () => void store.restore().then((s) => { grant(s); showTab('tonight'); }),
    },
    onProfile(next, stack) {
      // scrap arriving is heard; nothing else about a profile change is
      if (next.scrap > profile.scrap) audio.ui('buy');
      profile = next;
      save(profile);
      syncRun();
      persist();
      // a pushed page redraws the stack under it; a tab redraws itself
      if (stack) shell.rebuild(stack(between()));
      else showTab((shell.top() as TabId) ?? 'tonight');
    },
  };
}

/** Start over (Settings → Account). A claim about the whole app: the three
 *  keys of progress go (`clearAll`, the legacy best included), every derived
 *  thing here is re-seeded and a new night shown. The settings are kept. */
function startOver(): void {
  clearAll();
  // a purchase is not progress
  profile = { ...emptyProfile(freshSeed()), full: profile.full };
  rollover();
  save(profile);
  shownScrap = profile.scrap;
  seenDone = takeable(profile);
  boardDone = [];
  nightDone = [];
  unlocked = [];
  newRun(true, homePlace(), 'easy');
}

function showTab(id: TabId): void {
  host.presence('At the Camp');
  // the Stocktake contract's counter: ticks once, never on the free side
  if (id === 'camp' && profile.full && !profile.contracts.collection) {
    profile = contractsAfter({ ...profile, contracts: { ...profile.contracts, collection: 1 } });
    save(profile);
  }
  // a tab tapped from a pushed page unwinds to the tab layer first
  while (shell.depth() > 1) shell.pop();
  shell.replace(() => tabScreen(id, between()));
}

/** W3: before the first board, or on the `road` a page over the map. The sim
 *  copies a row at a board's opening, so nothing here reaches into a board. */
function openLoadout(mode: LoadoutMode): void {
  shell.push(() => loadoutScreen(mode));
}

function loadoutScreen(mode: LoadoutMode, scrapAt = profile.scrap): Screen {
  const redraw = (): void => shell.replace(() => loadoutScreen(mode, scrapAt));
  return loadout(run, {
    onStart() {
      if (mode === 'road') { backToMap(); return; }
      // a Lodge card left past midnight is yesterday's: remade for today
      if (run.siege && !P.shaped() && run.day !== dayIndex()) newRun(true, run.place, run.tier, false);
      // the board opened under Tonight has not ticked: it opens again on the
      // run as it is now, so whatever changed since (a kit, a person, their
      // wounds, a mark) reaches it and the rig. The night begins here.
      openSim(false);
      dressBearer();
      if (!begun) analytics.say('night', { place: run.place, tier: run.tier });
      begun = true;
      persist();
      shell.clear();
    },
    // Tonight under it is redrawn if scrap was spent here
    onBack: () => { if (mode === 'road') backToMap(); else if (profile.scrap !== scrapAt) showTab('tonight'); else shell.pop(); },
    // the scrap goes where scrap is spent (never on the road, where it is a fact)
    onShop: () => { shell.pop(); campAt.part = 'shop'; showTab('camp'); },
    // no pickers on a siege (the day's kit); on the road a shield is changed
    // for the next board, never bought
    onChoosePaddle: run.siege ? undefined : chooser<PaddleKind>(choosePaddle, (kind) => { run.paddleKind = kind; profile = withKit(profile, { paddle: kind }, run.bearer.id); }, redraw, mode === 'night'),
    // the bag and the ball the night opens with, only before it begins: on
    // the road the ball is switched at the serve
    onChooseBall: kitOpen() ? () => openBall(shell, () => profile, run.bearer.id, (patch) => setKit(patch), redraw) : undefined,
    onPack: kitOpen() ? () => openBag(shell, () => profile, run.bearer.id, (patch) => setKit(patch), redraw) : undefined,
    // the roster, whenever there is anyone else on it; never mid-night, which
    // is walked as one, and never on a siege (the day's person)
    onChooseSurvivor: profile.roster.length > 1 && !suspended() && !run.siege
      ? chooser<string>(chooseSurvivor, takeSurvivor, redraw, false)
      : undefined,
    onHero: (plate, who) => showHero(plate, who, run.paddleKind),
  }, profile, mode);
}

/** the kit is the night's to change: not a siege (the day's), not begun, and
 *  not pinned by a dev switch (`?ball`, `?paddle`, `?role` hold the run) */
const kitOpen = (): boolean => !run.siege && !begun && run.leg === 0 && !P.ball && !P.paddle && !P.role;

const mapActions = (): NightActions => ({
  onWalk: walk, onHome: suspend, onLoadout: () => openLoadout('road'),
  // with the Relief along, who holds each road — the whole rule (never the
  // fallen's board, never with Dread on)
  holds: verbOf(run.role) === 'relief' ? (node) => P.held || reliefHolds(profile, run, node) : undefined,
  // with the Scout out, what each road holds
  ahead: verbOf(run.role) === 'scout' ? (node) => run.ahead(node, profile.owned, unlockedBalls(profile)) : undefined,
  fallen: run.fallen ? profile.fallen?.who ?? null : null,
});
const mapScreen = (): Screen => nightMap(run, mapActions(), shell);

/** back from the road's loadout: the map is remade, not uncovered, so its
 *  Loadout row says what the next board is played with */
function backToMap(): void {
  shell.pop();
  shell.rebuild([mapScreen]);
}

/** A picker's wiring: a pick is the run's tonight and the profile's after; a
 *  priced row is bought first, and the sheet redraws to show it. */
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
    // what is under it is redrawn, for the scrap a buy spent
    onClose: () => { shell.pop(); redraw(); },
  };
  return () => shell.push(() => open(run, profile, a));
}

function view0(): View {
  // a siege's ending is read against the day, with the run's own score folded
  // in by hand (a shaped run is not in the profile)
  const today = profile.siege.day === run.day ? profile.siege : null;
  const siege = run.siege
    ? { today: today?.best ?? 0, wave: today?.wave ?? 0, runs: (today?.runs ?? 0) + (banked ? 0 : 1), all: Math.max(bestOf(profile, run.place, run.tier), run.score) }
    : null;
  const walk = banked && run.outcome === 'dawn' ? walkTo(profile, run) : null;
  return { sim, run, unlocked, resume: suspended(), newcomer: newcomer(), done: boardDone, nightDone, siege, placing: run.siege ? placing : null, walk, news: banked ? news : null, onRoad: profile.fallen?.who ?? null };
}

// ── between boards: what the node owed, then the map ──────────────────────

/** The stretch of a night that is not a board: a node pays first, so a draft
 *  is answered while the board that earned it is still under the screen; then
 *  the map. */
function betweenBoards(): void {
  screens.show(null, view0());
  // a run between boards is a ledger: written down as one
  persist();
  if (run.owed === 'perk') shell.push(() => takeOne(run, { onDone: betweenBoards, sound: (k) => audio.ui(k) }));
  else if (run.owed === 'find') {
    audio.ui('find');
    shell.push(() => theFind(run, profile.owned, unlockedBalls(profile), {
      onDone: betweenBoards,
      // a shaped run banks nothing, and a find is banking
      onKeep(id) {
        if (!P.kept()) return;
        profile = keepFind(profile, id);
        // a shield found by a bare bearer is taken up, and no longer lost
        if (run.paddleKind === id) profile = withKit({ ...profile, lost: profile.lost.filter((k) => k !== id) }, { paddle: id as PaddleKind }, run.bearer.id);
        save(profile);
        syncRun();
      },
    }));
  }
  // the trader: bought out of the night's own scrap, redrawn with every buy
  else if (run.owed === 'trade') {
    const stall = (): Screen => theTrader(run, unlockedBalls(profile), {
      onDone: betweenBoards,
      onBuy: () => { audio.ui('buy'); persist(); shell.replace(stall); },
    });
    shell.push(stall);
  }
  else shell.push(mapScreen);
}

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
  // The Relief keeps the watch through a blur (a hidden tab still pauses),
  // and the player can turn the pause off (`Settings.pauseOnLeave`).
  const unitHolds = why === 'blur' && run.watch === 'relief';
  if (settings.pauseOnLeave && running && !paused && screens.current() === null && !unitHolds) togglePause();
  else persist();
});
// leaving fullscreen is leaving the board, the same pause and the same
// setting: Escape never reaches the keys inside fullscreen, the browser
// spends it on the way out
onFullscreenLeft(() => {
  if (settings.pauseOnLeave && running && !paused && screens.current() === null) togglePause();
});
// the tab being closed or the app swapped out is the reload this is for
window.addEventListener('pagehide', persist);
// a hidden page is silent, and the context rests
document.addEventListener('visibilitychange', () => audio.hidden(document.hidden));

// A lost WebGL context pauses the board whatever `pauseOnLeave` says: three
// heals the picture, but meanwhile the loop would play on blind. The restore
// leaves it paused.
stage.onContext((state) => {
  if (state === 'lost' && running && !paused && screens.current() === null) togglePause();
  else persist();
});

const IDLE: SimInput = { move: 0, target: NaN, launch: false };
let idleInput = false;

function stepOnce(): void {
  // nobody plays under a harness's still; the reference player drives for
  // `auto` and for the Relief on a board it holds, unless the thumb is on it
  if (idleInput) { inp.move = IDLE.move; inp.target = IDLE.target; inp.launch = IDLE.launch; inp.swap = false; }
  else if (auto) { autopilot(sim, inp); inp.swap = false; }
  else if (unitDrives()) {
    // the controls are still polled, so a tap made while the unit drove is
    // spent now; the unit waits a beat before serving so the card is read
    input.poll(inp);
    autopilot(sim, inp);
    if (sim.tick - sim.stats.startedAt < reliefServeTicks) inp.launch = false;
  }
  else input.poll(inp);
  recorder.record(sim.tick, inp);
  sim.step(inp);
  // a brute down holds the world (`render.hitstop`); the slot's type is still
  // the dead body's here. A siege's wave is a moment to write its note.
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

const pulse = (): number => sim.threat;
const CEREMONY = CONFIG.render.ceremony;
/** how much of the breach line's red is left: it dies when the board is won,
 *  and a fresh board eases it back */
let breachRed = 1;

// ── loop ────────────────────────────────────────────────────────────────
const perf = { stepMs: 0, renderMs: 0, drawCalls: 0, triangles: 0, fps: 0, hz: 0 };
let last = performance.now();
let chromeShown = true;
const pace = createPace(last);
const governor = createGovernor();

// The live hero (`render/hero.ts`): the rig drawn into a page's plate every
// frame, in the same task, before the frame's own render. `seen`: the plate
// reached the document — a page is built before it is mounted, so only a
// plate that was seen and left ends the hero.
const hero = createHero(stage);
let heroOn: { plate: HTMLCanvasElement; card: string; seen: boolean; since: number } | null = null;
/** the board under the page wears the plate's person until the plate leaves:
 *  their own shield, or the one tonight is played with (the loadout's, a
 *  siege's day's kit) */
function showHero(plate: HTMLCanvasElement, who: Person, paddle: PaddleKind = shieldOf(who)): void {
  heroOn = { plate, card: '', seen: false, since: performance.now() };
  dressBearer(who, paddle, true);
}
/** a kit changed from a picker, its bag or the ball it opens with (a ball
 *  the stash lacks bought first): remembered, and tonight's while the night
 *  has not begun (`Run.takeKit`) */
function setKit(patch: KitPatch, who: string = run.bearer.id): void {
  profile = kitSet(profile, patch, who);
  if (who === run.bearer.id && kitOpen()) run.takeKit(kitForRun(profile, who));
  save(profile);
  audio.ui('equip');
}
/** someone taken up: the profile's choice, and the run's bearer with their
 *  kit and their wounds while the night is not begun */
function takeSurvivor(id: string): void {
  profile = choose(profile, id);
  if (kitOpen()) {
    const who = personOf(profile);
    run.bearer = bearerOf(who);
    run.lives = livesOf(who, CONFIG.run.lives);
    run.takeKit(kitForRun(profile, who.id));
  }
}
/** the run brought in line with a profile changed off it (the Camp, a page, a
 *  find): a mark bought is the next board's, and before the night begins the
 *  one going out is taken up again as they are now (mended, their bag, or
 *  someone else if they were sent away) */
function syncRun(): void {
  if (run.siege) return;
  run.marks = profile.marks;
  takeSurvivor(profile.survivor);
}

// Portraits: a person has no file to ship, so the rig sits for them — one a
// frame, only while a screen covers the board and the rig is drawn for
// nobody but the lens (`Hero.still`) — with the shield they would go out
// with, as the live hero is dressed: its colour is their kit's one accent
const sittings: { who: Person; held: Held; done: (url: string | null) => void; tries: number }[] = [];
paintFaces(
  (who, held, done) => { sittings.push({ who, held, done, tries: 0 }); },
  (who) => {
    const paddle = shieldOf(who);
    return { paddle, paint: paintOn(paddle) };
  },
);

function frame(now: number): void {
  // Whether to draw at all (`app/pace.ts`): whole frames skipped to the cap
  // (`render.perf.fps`, or the display's rate by setting), and under a screen
  // at most `perf.menuFps`.
  const under = screens.current() !== null;
  const cap = settings.frameRate === 'display' ? Infinity : CONFIG.render.perf.fps;
  const beat = pace.frame(now, under ? Math.min(cap, CONFIG.render.perf.menuFps) : cap);
  if (!beat) return;
  const w0 = performance.now();
  perf.hz = beat.hz;
  perf.fps = beat.fps;
  const dt = beat.dt;
  audio.frame();

  // A board under a screen does not tick: Play opens the board and then puts
  // Tonight over it, and `ready` still walks the horde in. Nor while the
  // context is lost (it would be played blind). The shots harness holds the
  // clock and cannot see this; `scripts/smoke.mjs` guards it in real time.
  const live = running && !paused && !hold && !stage.lost() && screens.current() === null
    && (sim.phase === 'ready' || sim.phase === 'playing');
  // The hitstop: the sim holds and the puppets, fx and sprites get a dt of 0;
  // the shake, the clock, the air and the HUD run on. `acc` keeps its fraction.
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
    // a board already taken back never shows its ending again: a settled
    // board uncovered by mistake goes home, or on to the map
    if (run.settled) {
      screenAt = -1;
      if (run.done) newRun(true); else betweenBoards();
    } else if (screenAt < 0) screenAt = now + 900;
    else if (now >= screenAt) {
      // the ledger comes back to the run before anything reads it
      run.finish(sim);
      if (run.done) bankNight(); else persist();
      noteDone();
      if (boardDone.length > 0) audio.ui('done');
      const endId = run.outcome === 'dawn' ? 'dawn' : run.done ? 'over' : 'cleared';
      // the day breaks live behind the Dawn screen (`render.ceremony.dawn`)
      if (endId === 'dawn') scenery.sweep(Math.max(CEREMONY.dawn.to, scenery.hour() + CEREMONY.dawn.rise), CEREMONY.dawn.seconds);
      // a loss is the music box winding down, never for a night walked away from
      if (endId === 'over' && run.outcome === 'overrun') { audio.finale('begin', 3); audio.finale('overrun'); }
      screens.show(endId, view0());
      screenAt = -1;
    }
  }

  // The board's chrome hides under a screen, except the pause sheet: a paused
  // game shows its state.
  const chromeOn = screens.current() === null || screens.current() === 'pause';
  if (chromeOn !== chromeShown) { chromeShown = chromeOn; view.chrome(chromeOn); stage.chrome(chromeOn); }
  if (announce && running && screens.current() === null) announceBoard();

  const alpha = live ? acc / sim.dt : 1;
  const r0 = performance.now();
  stage.follow(stage.wx(sim.paddle.x));
  // the menu dolly: under Tonight the camera slides down-lane to the lit mid-lane
  stage.menu((screens.current() as string | null) === 'tonight' ? 1 : 0);
  // the punch-in rides the 900 ms before a result screen
  stage.punch(screenAt >= 0 ? smoothstep((now - (screenAt - 900)) / 900) : 0, stage.wx(sim.paddle.x), stage.wz(sim.paddle.y - 0.4));
  // the last kill hangs: on a cleared board presentation time runs slow; the
  // camera and the clock stay on real time. Defeat is quiet.
  const slowmo = screenAt >= 0 && sim.phase === 'cleared' ? CEREMONY.slow : 1;
  breachRed += ((sim.phase === 'cleared' ? 0 : 1) - breachRed) * approach(CEREMONY.redOut, dt);
  // the Last Lodge's rendered edge creeps in as a siege climbs (`render.beyond`)
  stage.pressure(sim.waveOn > 1 ? clamp((sim.waveOn - 1) / 24, 0, 1) : 0);
  // the key's shadow map is live in play and lazy under a screen
  stage.shadowsLive(!under);
  stage.update(dt, pulse(), breachRed);
  scenery.update(dt);
  // who has the shield: the visor, the tray's glyph, a card on the handover
  const unit = unitDrives();
  view.drive(unit);
  view.hour(afterMidnight(run.node.hour));
  hud.watch(running ? watchState(unit) : null);
  if (live && run.watch === 'relief' && unit !== saidUnit && now - saidAt > 1500) {
    saidUnit = unit;
    saidAt = now;
    hud.toast(unit ? 'The Relief takes the shield' : 'The shield is yours');
  }
  // a portrait's sitting: the rig wears them for this frame alone, lit as
  // a machine's visor is on show, with nothing on the back
  const sitting = !chromeOn && !stage.lost() ? sittings.shift() ?? null : null;
  if (sitting) {
    view.wear(lookOf(sitting.who));
    view.pack(null);
    view.drive(true);
    view.shield(sitting.held.paddle);
    view.paint(sitting.held.paint);
  }
  view.sit(sitting !== null);
  // a paused board spawns no weather: what is in the air finishes
  // a hero plate up: the rig stands for the lens (the board is under a screen)
  view.showcase(heroOn !== null && heroOn.plate.isConnected);
  view.update(sim, alpha, pdt * slowmo, !paused);
  // the balls' light on the set, after the ball rig has written this frame's
  scenery.glow();
  fx.update(pdt * slowmo);
  sprites.update(pdt * slowmo);
  // the air: full on a board, back under a screen, gone under the title
  {
    const on = screens.current();
    const { lamps, gust } = scenery.air();
    audio.update(sim, dt, { lamps, gust, air: on === 'title' ? 0 : on === null ? 1 : CONFIG.audio.mix.menus, live, role: run.role, musicInPlay: settings.musicInPlay });
  }
  hud.update(sim, dt * 1000);
  // the still or the hero first, in this task, before the frame's render
  // paints over the buffer; a sitting's frame leaves the hero's plate as it was
  if (sitting) {
    view.hero(true, false);
    const still = hero.still(sim.paddle.x, sim.paddle.y);
    view.hero(false);
    if (dressed.who) dressBearer(dressed.who, dressed.paddle ?? run.paddleKind, dressed.override);
    else dressBearer();
    // a still that would not come out sits again, a few times, then gives
    // up: the plate keeps its ground, and the next ask sits again
    if (!still) { if (++sitting.tries < 3) sittings.push(sitting); else sitting.done(null); }
    else still.toBlob((b) => sitting.done(b ? URL.createObjectURL(b) : null), 'image/webp', 0.9);
  } else if (heroOn) {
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
  // the start menu covers the board completely: the street is drawn for nobody
  if (!screens.covered()) stage.renderer.render(stage.scene, stage.camera);
  perf.renderMs += (performance.now() - r0 - perf.renderMs) * 0.05;
  perf.drawCalls = stage.renderer.info.render.calls;
  perf.triangles = stage.renderer.info.render.triangles;
  // the pixel ratio follows the frames of play alone, each with its own work,
  // so a frame the CPU missed never costs pixels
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
    joints() { hud.toast(`bodies · ${toggleJoints() ? 'joined' : 'boxes'}`); },
    perf: () => `${Math.round(perf.fps)} fps of ${Math.round(perf.hz)} Hz · render ${perf.renderMs.toFixed(2)} ms · step ${perf.stepMs.toFixed(2)} ms · ${perf.drawCalls} draws · ${(perf.triangles / 1000).toFixed(0)} k tris · ${stage.tier} tier · ${stage.renderer.getPixelRatio()} of ${window.devicePixelRatio}× dpr · ${hhmm(scenery.hour())}`,
  });
}

// ── start ───────────────────────────────────────────────────────────────
// a night left for now comes back first; otherwise the title sits over the
// first board's street, dressed before Play
if (!restoreNight()) view.show(sim.encounter, scenery.show(sim.encounter));
// Every shader before Play: three builds a program the first time its object
// is drawn, and the first frame of play stalled on a phone. `compileAsync`
// walks the whole scene (the hidden chrome included) while the title is up;
// then one frame drawn unseen builds the depth programs and the first uploads.
stage.renderer.compileAsync(stage.scene, stage.camera)
  .then(() => {
    if (stage.lost()) return;
    // this frame is for the depth programs, so it draws the shadow pass
    stage.renderer.shadowMap.needsUpdate = true;
    stage.renderer.render(stage.scene, stage.camera);
  })
  .catch(() => {
    // a context lost mid-compile: the first frame builds them
  });
// a Lodge run that could not be sent last time goes now, once the game is up
if (standings.on) window.setTimeout(() => void standings.flush(), 4000);
if (P.play) newRun();
else screens.show('title', view0());
// the game is up: a host lifts its loading screen now, not a frame sooner
host.presence('At the title');
host.ready();
analytics.open(savedBefore > 0 ? dayIndex() - dayIndex(new Date(savedBefore)) : -1);

// ── debug handle: the harnesses drive the game through this ─────────────────
// Dev server only (`import.meta.env.DEV` folds it out of the bundle): shipped,
// `__zb.play` banked an unearned campaign.
declare global {
  interface Window { __zb?: ZbDebug }
}
interface ZbDebug {
  readonly sim: Sim;
  CONFIG: typeof CONFIG;
  /** bones per body block in the 'bodies' mesh */
  bones: number;
  /** where a block's boxes start in the bodies mesh, or −1 while it is dark:
   *  the bodies are packed (`Puppets.slotOf`), so never `block × N` */
  bodyAt(block: number): number;
  /** freeze the RAF-driven stepping so `step` is the only clock */
  hold(on: boolean): void;
  /** advance n ticks — the autopilot plays, or nobody does (the real controls
   *  are not polled, so a still can't be disturbed) — and draw once */
  step(n: number, useAuto?: boolean): void;
  setAuto(on: boolean): void;
  play(place?: SceneKind, tier?: Tier): void;
  state(): Record<string, unknown>;
  perf(): typeof perf & { dpr: number };
  replay(): { seed: number; board: EncounterDef; frames: ReturnType<Recorder['frames']['slice']> };
  hud: typeof hud;
  scene: THREE.Scene;
  camera: THREE.Camera;
  /** the renderer, for the harnesses' questions (`renderer.info.programs`) */
  renderer: THREE.WebGLRenderer;
  /** a place's poster (`CONFIG.studio.place`): the board from the studio's
   *  lens, the breach red out, rendered and read back in one task with its
   *  mean luma. The stage's camera is re-aimed; the next frame solves it. */
  photo(lens: Lens, exposure: number, quality: number): { url: string; luma: number };
  /** a lens held over the camera until null (`Stage.lens`): the store page's art */
  lens(l: Lens | null): void;
  fx: typeof fx;
  view: typeof view;
  clock(hour: number): void;
  /** the ball test: the brightest pixel (0..1 luma) in the screen box of a
   *  sim-space box between heights `h0` and `h1`, off the drawing buffer */
  sample(x0: number, y0: number, x1: number, y1: number, h0: number, h1: number): number;
  /** the sound engine's state: unlocked, voices alive, the air, the level */
  audio(): ReturnType<typeof audio.stats>;
}
if (import.meta.env.DEV) {
  window.__zb = {
    get sim() { return sim; },
    CONFIG,
    bones: BONE_COUNT,
    bodyAt: (block: number) => view.bodyAt(block),
    hold(on) { hold = on; },
    step(n, useAuto = true) {
      const was = auto;
      auto = useAuto;
      idleInput = !useAuto;
      // the presentation advances with every tick, as a real frame loop's would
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
        survivor: run.bearer.id, role: run.role, watch: run.watch, driving: unitDrives(), dives: sim.stats.dives, bashes: sim.stats.bashes,
        place: run.place, tier: run.tier, hard: run.node.hard, special: run.node.special ?? null,
        cleared: clearedFor(profile, run.place), opened: unlocked.slice(),
        held: (profile.held[run.place] ?? {})[run.tier] ?? 0, heldNow: run.held,
        owned: profile.owned.slice(), paddles: unlockedPaddles(profile), equipped: paddleFor(profile), lost: profile.lost.slice(), pack: personOf(profile).kit.packKind, marks: { ...profile.marks },
        ballsOpen: unlockedBalls(profile), ballNext: run.ballKind, stock: { ...profile.stock }, carried: { ...run.carried }, bag: sim.bagged ? { ...sim.carried } : null,
        fallen: profile.fallen ? { place: profile.fallen.place, depth: profile.fallen.depth } : null, fallenHere: run.fallen?.depth ?? null,
        recovered: run.recovered !== null, rescued: run.rescued, leg: run.leg,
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
    lens(l) { stage.lens(l); },
    photo(lens, exposure, quality) {
      // `update` re-solves the camera, so it runs before the lens is set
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
