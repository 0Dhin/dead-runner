// THE KEY OF EVERY TABLE, DERIVED ONCE (2026-09-20).
//
// `Object.keys` answers `string[]`, so reading a table's own keys back as its
// own union needs an assertion — and that assertion was written out at forty
// call sites across meta, ui, render, the studio, the harnesses and the
// tests. Forty copies of one fact is forty places to miss when a row is
// added, and `meta/night.ts` had already grown a second, private copy of the
// tier list beside `meta/profile.ts`'s exported one.
//
// So the lists live HERE, beside the tables they are the keys of, and every
// consumer imports them. One assertion each, in the one file that is allowed
// to make it, and a new row reaches every screen and every test at once.
//
// They are stated against the TABLE rather than the union type on purpose:
// `Object.keys(PADDLES)` is what the game will actually iterate, so a row
// present in the type and missing from the table cannot hide here. The
// annotation on each table (see `config.ts`) is what makes the two agree.
//
// Two tables' keys are NOT here and should not move: `DRAG_FEELS` and
// `QUALITIES` (`meta/settings.ts`) are already one list each, in the module
// that owns their types — and `config/` must not import from `meta/`.

import { BALLS } from './balls.ts';
import { CONTRACTS, DAILIES, PERKS } from './perks.ts';
import { DIFFICULTY, NIGHT, SPECIALS } from './night.ts';
import { DROPS } from './drops.ts';
import { PADDLES } from './paddles.ts';
import { SCENES } from './scenes.ts';
import { STASH, type PackKind } from './stash.ts';
import { SURVIVORS } from './survivors.ts';
import { ZOMBIES } from './zombies.ts';
import { MIX, SOUNDS, UI } from './audio.ts';
import type { BallKind } from './balls.ts';
import type { DropKind } from './drops.ts';
import type { PaddleKind } from './paddles.ts';
import type { SceneKind } from './scenes.ts';
import type { NodeType, SpecialKind, Tier } from './night.ts';
import type { SurvivorKind } from './survivors.ts';
import type { ZombieType } from './zombies.ts';
import type { Level, SoundKey, UiKey } from './audio.ts';

/** every place, in table order — the campaign chain's order, so `PLACES[0]`
 *  is Halloway Street and the ladder reads down the list */
export const PLACES = Object.keys(SCENES) as SceneKind[];

/** easy → medium → hard. The ladder is a PREFIX (`Profile.cleared`), so the
 *  order here is what "the tier above" means everywhere. */
export const TIERS = Object.keys(DIFFICULTY) as Tier[];

export const BALL_KINDS = Object.keys(BALLS) as BallKind[];
export const PADDLE_KINDS = Object.keys(PADDLES) as PaddleKind[];
export const SURVIVOR_KINDS = Object.keys(SURVIVORS) as SurvivorKind[];
export const ZOMBIE_TYPES = Object.keys(ZOMBIES) as ZombieType[];
export const DROP_KINDS = Object.keys(DROPS.kinds) as DropKind[];
export const SPECIAL_KINDS = Object.keys(SPECIALS) as SpecialKind[];
/** smallest first: the satchel every player begins with, then up */
export const PACK_KINDS = Object.keys(STASH.packs) as PackKind[];
export const NODE_TYPES = Object.keys(NIGHT.types) as NodeType[];

/** Perks and contracts are keyed by a free-form id rather than a union —
 *  a row is added without touching a type — so these stay `string[]`. */
export const PERK_IDS = Object.keys(PERKS);
export const CONTRACT_IDS = Object.keys(CONTRACTS);
export const DAILY_IDS = Object.keys(DAILIES);

/** every synthesized sound, the shell's, and the three settings of the one
 *  switch (`config/audio.ts`) — the sheet `npm run sounds` walks */
export const SOUND_KEYS = Object.keys(SOUNDS) as SoundKey[];
export const UI_KEYS = Object.keys(UI) as UiKey[];
export const LEVELS = Object.keys(MIX.levels) as Level[];
