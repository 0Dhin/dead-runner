// Every tunable number in the game, as a barrel over `src/config/` (one module
// per family: a table and the interface its rows are checked against), so no
// consumer learns where a table lives. A number typed inline belongs here.
//
// A table is annotated, never cast: `const X: Record<Kind, XDef> = { … }` is a
// check. `as` is silent on a missing field or row; `satisfies` keeps each
// row's literal type, so an optional field vanishes from rows that lack it.
// `satisfies` is right only for a plain map of numbers.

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
import { ROLES } from './config/roles.ts';
import { PEOPLE } from './config/people.ts';
import { TRAITS } from './config/traits.ts';
import { VFX } from './config/vfx.ts';
import { HOST_FEATS, HOST_STATS } from './config/host.ts';

export type { Earned } from './config/earned.ts';
export type { HostFeat, HostFeatDef, HostStat, HostStatDef } from './config/host.ts';
export { HOST_FEAT_IDS, HOST_STAT_IDS } from './config/host.ts';
export type { BoneMorph, ClothPiece, Counter, Outfit, Paint, ZombieDef, ZombieType } from './config/zombies.ts';
export { mergeMorph } from './config/zombies.ts';
export type { BallDef, BallGood, BallKind } from './config/balls.ts';
export type { PaddleDef, PaddleKind, ShieldBuild, ShieldPart, ShieldReact } from './config/paddles.ts';
export type { Gear, Habit, Look, Manner, Motion } from './config/look.ts';
export { PLAIN_MANNER } from './config/look.ts';
export type { GarmentGear, RoleDef, RoleKind, RoleVerb, Tone, VerbKind } from './config/roles.ts';
export { VERBS, verbOf } from './config/roles.ts';
export type { Augment, Body, BodyDef, BuildDef, BuildKind, FacialHair, HairStyle, HeadShape, Kind, KindDef, PeopleConfig, Rank } from './config/people.ts';
export { FACIAL_HAIR, HAIR_STYLES } from './config/people.ts';
export type { TraitDef, TraitId } from './config/traits.ts';
export type { DropKind, DropRowDef } from './config/drops.ts';
export type {
  DressRule, FinishDef, FinishKind, GrainDef, PropKind, SceneDef, SceneKind, Tilt,
} from './config/scenes.ts';
export type { SkyDef, SkyVariant, SkyVariantKind } from './config/sky.ts';
export type {
  BoardLayout, BoardShape, EncounterDef, LaneBarDef, LaneBlockDef, PushShape,
  WallGapDef, WaveDef,
} from './config/board.ts';
export type {
  CampaignDef, DifficultyDef, LayerDef, NodeDef, NodeType, Pay,
  RouteDef, SiegeDef, SiegeLaw, SpecialDef, SpecialKind, Tier,
} from './config/night.ts';
export type {
  ContractDef, ContractGroup, ContractOf, ContractStat, DailyDef, PerkDef, PerkSlot, PerkTier, RunMods,
} from './config/perks.ts';
export type { EconomyDef } from './config/economy.ts';
export type { PackDef, PackKind, StashDef } from './config/stash.ts';
export type { DreadDef, DreadRung } from './config/dread.ts';
export type { PaintLook, WardrobeDef } from './config/wardrobe.ts';
export type { MarkDef } from './config/marks.ts';
export { marksOf } from './config/marks.ts';
export { dreadOf } from './config/dread.ts';
export type { PlaceShot, StudioFamily, StudioFrame } from './config/studio.ts';
export type { DebrisKind, PuffDef, SpritePool, WakeKind } from './config/vfx.ts';
export type { SolidKind } from './config/render.ts';
export type {
  AmbienceDef, AudioBus, BallVoice, BedKind, BedLayer, FinaleCue, Filter, Jitter, Key, MaterialDef, MaterialKind,
  Level, ModalLayer, Motif, NoiseColor, NoiseLayer, PingsLayer, RoomDef, SoundDef, SoundKey, SoundLayer, ToneLayer, UiKey,
  VoiceLayer, Vowel, WakeDef, Wave,
} from './config/audio.ts';

// the key of every table — never `Object.keys(...) as K[]` at a call site
export {
  BALL_KINDS, CONTRACT_IDS, DAILY_IDS, DROP_KINDS, NODE_TYPES, PACK_KINDS, PADDLE_KINDS, PERK_IDS,
  BUILD_KINDS, KINDS, LEVELS, PLACES, ROLE_KINDS, SOUND_KEYS, SPECIAL_KINDS, TIERS, TRAIT_IDS, UI_KEYS, ZOMBIE_TYPES,
} from './config/rows.ts';

export const CONFIG = {
  hostStats: HOST_STATS,
  hostFeats: HOST_FEATS,
  sim: SIM,
  arena: ARENA,
  spawn: SPAWN,
  band: BAND,
  breach: BREACH,
  paddle: PADDLE,
  paddles: PADDLES,
  roles: ROLES,
  people: PEOPLE,
  traits: TRAITS,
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
