// The key of every table, derived once from the table itself, so a row
// present in the type and missing from the table cannot hide, and a new row
// reaches every consumer at once. `DRAG_FEELS` and `QUALITIES` live in
// `meta/settings.ts`, which owns their types; `config/` may not import `meta/`.

import { BALLS } from './balls.ts';
import { CONTRACTS, DAILIES, PERKS } from './perks.ts';
import { DIFFICULTY, NIGHT, SPECIALS } from './night.ts';
import { DROPS } from './drops.ts';
import { PADDLES } from './paddles.ts';
import { SCENES } from './scenes.ts';
import { STASH, type PackKind } from './stash.ts';
import { ROLES } from './roles.ts';
import { PEOPLE } from './people.ts';
import { TRAITS } from './traits.ts';
import { ZOMBIES } from './zombies.ts';
import { MIX, SOUNDS, UI } from './audio.ts';
import type { BallKind } from './balls.ts';
import type { DropKind } from './drops.ts';
import type { PaddleKind } from './paddles.ts';
import type { SceneKind } from './scenes.ts';
import type { NodeType, SpecialKind, Tier } from './night.ts';
import type { RoleKind } from './roles.ts';
import type { BuildKind, Kind } from './people.ts';
import type { TraitId } from './traits.ts';
import type { ZombieType } from './zombies.ts';
import type { Level, SoundKey, UiKey } from './audio.ts';

/** every place, in table order (a campaign's seed hashes the index, so a
 *  new place goes last); a shelf reads `placeOrder()` */
export const PLACES = Object.keys(SCENES) as SceneKind[];

/** easy → medium → hard: what "the tier above" means everywhere */
export const TIERS = Object.keys(DIFFICULTY) as Tier[];

export const BALL_KINDS = Object.keys(BALLS) as BallKind[];
export const PADDLE_KINDS = Object.keys(PADDLES) as PaddleKind[];
/** the Sentry first: the role a bare sim plays, and the order the day's kit draws in */
export const ROLE_KINDS = Object.keys(ROLES) as RoleKind[];
export const KINDS = Object.keys(PEOPLE.kinds) as Kind[];
export const BUILD_KINDS = Object.keys(PEOPLE.builds) as BuildKind[];
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];
export const ZOMBIE_TYPES = Object.keys(ZOMBIES) as ZombieType[];
export const DROP_KINDS = Object.keys(DROPS.kinds) as DropKind[];
export const SPECIAL_KINDS = Object.keys(SPECIALS) as SpecialKind[];
/** smallest first: the satchel every player begins with, then up */
export const PACK_KINDS = Object.keys(STASH.packs) as PackKind[];
export const NODE_TYPES = Object.keys(NIGHT.types) as NodeType[];

/** free-form ids rather than a union, so these stay `string[]` */
export const PERK_IDS = Object.keys(PERKS);
export const CONTRACT_IDS = Object.keys(CONTRACTS);
export const DAILY_IDS = Object.keys(DAILIES);

/** every synthesized sound, the shell's, and the level settings (`config/audio.ts`) */
export const SOUND_KEYS = Object.keys(SOUNDS) as SoundKey[];
export const UI_KEYS = Object.keys(UI) as UiKey[];
export const LEVELS = Object.keys(MIX.levels) as Level[];
