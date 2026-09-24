// Central tuning surface for the whole game. Nothing in sim/ or render/ owns a
// magic number; if you find yourself typing one, it belongs here.
//
// This file is the BARREL and nothing else: every consumer imports `CONFIG`
// and its types from here, so the tables can be split by domain without any
// of them learning where a neighbour lives. The domains are `src/config/`,
// one module per family — a table, and the interface its rows are checked
// against, together. `units.ts` is what they are all stated in; `rows.ts` is
// the key of every table, derived once.
//
// A TABLE IS ANNOTATED, NEVER CAST: `const X: Record<Kind, XDef> = { … }`,
// which is a CHECK — a missing field, a typo'd field and a missing ROW are
// all compile errors. Neither `as` nor `satisfies` is the fix, and both are
// tempting; docs/decisions/2026-09-20-a-table-is-annotated-never-cast.md has the measurements that settle it.

import { ARENA, BAND, BOARD, BREACH, SIM, SPAWN } from './config/board.ts';
import { BALL, BALLS, BALL_FX } from './config/balls.ts';
import { CAMPAIGNS, DIFFICULTY, NIGHT, RUN, SCORE, SPECIALS, UNLOCKS } from './config/night.ts';
import { CONTRACTS, DAILIES, DAILY, PERKS } from './config/perks.ts';
import { DROPS, DROP_FX } from './config/drops.ts';
import { ECONOMY } from './config/economy.ts';
import { STASH } from './config/stash.ts';
import { DREAD } from './config/dread.ts';
import { WARDROBE } from './config/wardrobe.ts';
import { MARKS } from './config/marks.ts';
import { HAIR, HORDE, ZOMBIES } from './config/zombies.ts';
import { INPUT } from './config/input.ts';
import { PADDLE, PADDLES } from './config/paddles.ts';
import { POOLS, RENDER } from './config/render.ts';
import { SCENES, SET } from './config/scenes.ts';
import { SKY } from './config/sky.ts';
import { STUDIO } from './config/studio.ts';
import { AUDIO } from './config/audio.ts';
import { SURVIVORS } from './config/survivors.ts';
import { VFX } from './config/vfx.ts';

export type { Earned } from './config/earned.ts';
export type { BoneMorph, ClothPiece, Counter, Outfit, Paint, ZombieDef, ZombieType } from './config/zombies.ts';
export type { BallDef, BallGood, BallKind } from './config/balls.ts';
export type { PaddleDef, PaddleKind } from './config/paddles.ts';
export type {
  SurvivorDef, SurvivorGear, SurvivorKind, SurvivorMotion,
} from './config/survivors.ts';
export type { DropKind, DropRowDef } from './config/drops.ts';
export type {
  DressRule, GrainDef, PropKind, SceneDef, SceneKind, Tilt,
} from './config/scenes.ts';
export type { SkyDef, SkyVariant, SkyVariantKind } from './config/sky.ts';
export type {
  BoardLayout, BoardShape, EncounterDef, LaneBarDef, LaneBlockDef, PushShape,
  WallGapDef, WaveDef,
} from './config/board.ts';
export type {
  CampaignDef, ComingPlace, DifficultyDef, LayerDef, NodeDef, NodeType, Pay,
  RouteDef, SiegeDef, SiegeLaw, SpecialDef, SpecialKind, Tier,
} from './config/night.ts';
export type {
  ContractDef, ContractGroup, ContractOf, ContractStat, DailyDef, PerkDef, PerkSlot, PerkTier, RunMods,
} from './config/perks.ts';
export type { EconomyDef } from './config/economy.ts';
export type { PackDef, PackKind, StashDef } from './config/stash.ts';
export type { DreadDef, DreadRung } from './config/dread.ts';
export type { OutfitLook, PaintLook, WardrobeDef } from './config/wardrobe.ts';
export type { MarkDef } from './config/marks.ts';
export { marksOf } from './config/marks.ts';
export { dreadOf } from './config/dread.ts';
export type { PlaceShot, StudioFrame } from './config/studio.ts';
export type { DebrisKind, PuffDef, SpritePool, WakeKind } from './config/vfx.ts';
export type { SolidKind } from './config/render.ts';
export type {
  AmbienceDef, AudioBus, BallVoice, BedKind, BedLayer, FinaleCue, Filter, Jitter, Key, MaterialDef, MaterialKind,
  Level, ModalLayer, Motif, NoiseColor, NoiseLayer, PingsLayer, RoomDef, SoundDef, SoundKey, SoundLayer, ToneLayer, UiKey,
  VoiceLayer, Vowel, WakeDef, Wave,
} from './config/audio.ts';

// the key of every table, derived once — never `Object.keys(...) as K[]` at
// a call site again (`config/rows.ts` says why)
export {
  BALL_KINDS, CONTRACT_IDS, DAILY_IDS, DROP_KINDS, NODE_TYPES, PACK_KINDS, PADDLE_KINDS, PERK_IDS,
  LEVELS, PLACES, SOUND_KEYS, SPECIAL_KINDS, SURVIVOR_KINDS, TIERS, UI_KEYS, ZOMBIE_TYPES,
} from './config/rows.ts';

/** Every tunable number in the game, in the order the domains were written.
 *  The keys are the tables' own names; the modules behind them are where the
 *  reasoning lives. */
export const CONFIG = {
  sim: SIM,
  arena: ARENA,
  spawn: SPAWN,
  band: BAND,
  breach: BREACH,
  paddle: PADDLE,
  paddles: PADDLES,
  survivors: SURVIVORS,
  ball: BALL,
  balls: BALLS,
  ballFx: BALL_FX,
  dropFx: DROP_FX,
  vfx: VFX,
  zombies: ZOMBIES,
  hair: HAIR,
  horde: HORDE,
  drops: DROPS,
  scenes: SCENES,
  sky: SKY,
  set: SET,
  pools: POOLS,
  score: SCORE,
  run: RUN,
  night: NIGHT,
  difficulty: DIFFICULTY,
  specials: SPECIALS,
  campaigns: CAMPAIGNS,
  unlocks: UNLOCKS,
  economy: ECONOMY,
  stash: STASH,
  dread: DREAD,
  wardrobe: WARDROBE,
  marks: MARKS,
  contracts: CONTRACTS,
  dailies: DAILIES,
  daily: DAILY,
  perks: PERKS,
  board: BOARD,
  input: INPUT,
  render: RENDER,
  studio: STUDIO,
  audio: AUDIO,
};
