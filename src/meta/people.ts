// Who a survivor is (docs/systems/survivors.md): a person drawn from a seed —
// their kind, body, role, name, augment and first trait — and what they
// become on the roster: a rank off dawns survived, a trait slot filled at
// Veteran and at Legend, a nickname. Pure: the same seed is the same person
// on every read and every build. How they LOOK is `look.ts`, off the same seed.

import { BALL_KINDS, CONFIG, KINDS, ROLE_KINDS, TRAIT_IDS, type Augment, type BallKind, type Body, type Kind, type PackKind, type PaddleKind, type RoleKind, type SceneKind, type TraitId } from '../config.ts';
import { Prng } from '../sim/prng.ts';
import { emptyNightRecord, recordsFor, type NightRecord } from './record.ts';
import { count, ids, isCount, isObj, isRow } from './salvage.ts';
import type { Bearer } from './run.ts';

/** what a survivor holds when they go out */
export interface SurvivorKit {
  /** checked against what is held when a night is made (`paddleFor`) */
  paddle: PaddleKind;
  /** checked against what is open (`packKindFor`) */
  packKind: PackKind;
  /** the bag's balls, packed again every night as far as the stash allows */
  pack: Record<BallKind, number>;
  /** the ball the night opens with, taken from the stash with the bag's;
   *  the Standard for none (`ballFor`) */
  ball: BallKind;
}

/** how they came to the Camp */
export type Joined = 'start' | 'recruit' | 'shelter' | 'rebuilt';
const JOINED: readonly Joined[] = ['start', 'recruit', 'shelter', 'rebuilt'];

export interface Person {
  /** unique on the roster and the memorial: the seed, in base 36 */
  id: string;
  seed: number;
  kind: Kind;
  body: Body;
  role: RoleKind;
  /** yours to change */
  name: string;
  /** drawn at `people.nicknameAt`, yours to change; '' until then */
  nickname: string;
  /** a cyborg's replaced part; its trait is the first held */
  augment: Augment | null;
  /** held in slot order; a rank's new slot is filled as it is reached */
  traits: TraitId[];
  joined: Joined;
  /** lives short of whole (`people.wounds` at most) */
  wounds: number;
  record: NightRecord;
  kit: SurvivorKit;
}

/** how a survivor's story ended: lost on the road, laid to rest by your own
 *  hand, or a machine scrapped, whose core can be rebuilt */
export type End = 'lost' | 'rest' | 'scrapped';
export const ENDS: readonly End[] = ['lost', 'rest', 'scrapped'];

/** one name on the memorial */
export interface Remembered {
  /** as they were at the end */
  who: Person;
  end: End;
  place: SceneKind;
  /** the hour they fell at */
  hour: number;
  /** the save's night it ended on (`stats.nights`) */
  night: number;
}

/** what a draw may be told, the rest left to the seed */
export interface Draw {
  kind?: Kind;
  role?: RoleKind;
  body?: Body;
  joined?: Joined;
}

const P = CONFIG.people;
/** the identity draws and the look's are separate streams, so adding a draw
 *  to one never moves the other */
const WHO_SALT = 0x2f6b3c1d;

/** a seed off several numbers, never 0: the day's recruits, a night's
 *  strangers, a crew. Murmur3's finaliser over each in turn */
export function mix(...xs: number[]): number {
  let h = 0x9747b28c;
  for (const x of xs) {
    h = Math.imul(h ^ (x >>> 0), 0xcc9e2d51);
    h ^= h >>> 15;
    h = Math.imul(h, 0x85ebca6b);
    h ^= h >>> 13;
  }
  return (h >>> 0) || 1;
}

export const noKit = (): SurvivorKit => ({ paddle: 'hands', packKind: 'satchel', pack: recordsFor(BALL_KINDS, () => 0), ball: 'standard' });

/** one of `keys` by its weight */
export function weighted<K>(r: Prng, keys: readonly K[], weight: (k: K) => number): K {
  const total = keys.reduce((n, k) => n + weight(k), 0);
  let x = r.next() * total;
  for (const k of keys) { x -= weight(k); if (x < 0) return k; }
  return keys[keys.length - 1];
}

/** the roles a kind may take, in table order */
const rolesFor = (kind: Kind): RoleKind[] => ROLE_KINDS.filter((k) => CONFIG.roles[k].kinds.includes(kind));

/** the traits a person may draw into a slot: their kind's, never an
 *  augment's, never one held */
export function traitPool(kind: Kind, held: readonly TraitId[]): TraitId[] {
  return TRAIT_IDS.filter((id) => {
    const d = CONFIG.traits[id];
    return !d.augment && !held.includes(id) && (!d.kinds || d.kinds.includes(kind));
  });
}

/** A person from a seed. `taken` are the names already on the roster and the
 *  memorial: a name is never worn twice, so the draw walks on until it is new. */
export function person(seed: number, draw: Draw = {}, taken: readonly string[] = []): Person {
  const r = new Prng((seed ^ WHO_SALT) >>> 0);
  const kinds = draw.role ? KINDS.filter((k) => CONFIG.roles[draw.role!].kinds.includes(k)) : KINDS;
  const kind = draw.kind ?? weighted(r, kinds, (k) => P.kinds[k].weight);
  const role = draw.role ?? r.pick(rolesFor(kind));
  const body = draw.body ?? r.pick(P.kinds[kind].bodies);
  const augment = kind === 'cyborg' ? r.pick(P.augments) : null;
  const first = augment ? augmentTrait(augment) : null;
  const traits: TraitId[] = first ? [first] : [r.pick(traitPool(kind, []))];
  let name = nameOf(r, kind, body);
  for (let i = 0; taken.includes(name) && i < 40; i++) name = nameOf(r, kind, body);
  if (taken.includes(name)) name = `${name} ${taken.length + 1}`;
  return {
    id: (seed >>> 0).toString(36),
    seed: seed >>> 0,
    kind, body, role, name,
    nickname: '',
    augment,
    traits,
    joined: draw.joined ?? 'recruit',
    wounds: 0,
    record: emptyNightRecord(),
    kit: noKit(),
  };
}

/** the trait an augment carries */
function augmentTrait(a: Augment): TraitId {
  return TRAIT_IDS.find((id) => CONFIG.traits[id].augment === a)!;
}

function nameOf(r: Prng, kind: Kind, body: Body): string {
  if (kind === 'robot') return `${r.pick(P.series)}-${1 + Math.floor(r.next() * 98)}`;
  return `${r.pick(P.bodies[body].names)} ${r.pick(P.surnames)}`;
}

// ── the roster's view of a person ─────────────────────────────────────────

/** the rank reached, an index into `people.ranks` */
export function rankOf(p: Person): number {
  let at = 0;
  P.ranks.forEach((rank, i) => { if (p.record.dawns >= rank.dawns) at = i; });
  return at;
}

/** A person grown into their rank: each trait slot it opens filled from the
 *  seed, and the nickname drawn when it comes. Pure, and a no-op for anyone
 *  already whole, so it is folded after every night. */
export function grown(p: Person): Person {
  const rank = rankOf(p);
  const slots = P.ranks[rank].traits;
  let traits = p.traits;
  for (let i = traits.length; i < slots; i++) {
    const pool = traitPool(p.kind, traits);
    if (!pool.length) break;
    const r = new Prng((p.seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0);
    traits = [...traits, r.pick(pool)];
  }
  const nickname = p.nickname || (rank >= P.nicknameAt
    ? new Prng((p.seed ^ 0x51ed270b) >>> 0).pick(CONFIG.roles[p.role].nicknames)
    : '');
  return traits === p.traits && nickname === p.nickname ? p : { ...p, traits, nickname };
}

/** how a person is called: `Dan "Brick" Mercer`, `RL-7 "Tin"` */
export function fullName(p: Person): string {
  if (!p.nickname) return p.name;
  const parts = p.name.split(' ');
  return parts.length > 1 ? `${parts[0]} “${p.nickname}” ${parts.slice(1).join(' ')}` : `${p.name} “${p.nickname}”`;
}

/** what a line calls them where room is short: a first name, or a unit's designation */
export const shortName = (p: Person): string => (p.kind === 'robot' ? p.name : p.name.split(' ')[0]);

/** who the run is handed: the role and the traits, never the name */
export const bearerOf = (p: Person): Bearer => ({ id: p.id, role: p.role, traits: p.traits.slice() });

/** lives a person goes out with: whole, less their wounds, never under one */
export const livesOf = (p: Person, whole: number): number => Math.max(1, whole - Math.min(p.wounds, P.wounds));

/** a name as typed: trimmed, spaces folded, no quotes (the nickname's), at
 *  most `people.nameMax`; empty is no change */
export function cleanName(raw: string): string {
  return raw.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim().slice(0, P.nameMax);
}

/** the crew a game begins with (`people.start`), off the game's seed */
export function crew(seed: number): Person[] {
  const out: Person[] = [];
  P.start.forEach((role, i) => {
    out.push(person(mix(seed, i), { role, kind: 'human', joined: 'start' }, out.map((x) => x.name)));
  });
  return out;
}

/** wounds healed a night rested (`TraitDef.roster.heal`); a machine's none */
export const healOf = (p: Person): number =>
  (P.kinds[p.kind].heals ? Math.max(1, ...p.traits.map((id) => CONFIG.traits[id].roster?.heal ?? 0)) : 0);

/** nights held out on the road before they turn */
export const holdOf = (p: Person): number => P.missing + p.traits.reduce((n, id) => n + (CONFIG.traits[id].roster?.hold ?? 0), 0);

/** the most nights anyone holds out, for the salvage's cap */
export const HOLD_MOST = P.missing + TRAIT_IDS.reduce((n, id) => n + (CONFIG.traits[id].roster?.hold ?? 0), 0);

// ── off a disk ────────────────────────────────────────────────────────────

/** A person off a disk, or null without a seed. Who they are is drawn again
 *  from the seed wherever the save's field is not one they could be; what
 *  the roster wrote over the draw (a name, the traits, the record, the kit)
 *  is salvaged field by field. */
export function personFrom(raw: unknown): Person | null {
  if (!isObj(raw) || !isCount(raw.seed) || raw.seed === 0 || raw.seed > 0xffffffff) return null;
  const kind = isRow(P.kinds, raw.kind) ? raw.kind : undefined;
  const role = isRow(CONFIG.roles, raw.role) && (!kind || CONFIG.roles[raw.role].kinds.includes(kind)) ? raw.role : undefined;
  const body = kind && isRow(P.bodies, raw.body) && P.kinds[kind].bodies.includes(raw.body) ? raw.body : undefined;
  const drawn = person(raw.seed, { ...(kind && { kind }), ...(role && { role }), ...(body && { body }) });
  const augment = drawn.kind === 'cyborg' && P.augments.includes(raw.augment as Augment) ? raw.augment as Augment : drawn.augment;
  // the augment's trait first, then what the kind may hold, each once
  const kept = ids(raw.traits).filter((id): id is TraitId => isRow(CONFIG.traits, id) && !CONFIG.traits[id].augment && traitPool(drawn.kind, []).includes(id));
  const traits = [...(augment ? [augmentTrait(augment)] : []), ...kept].slice(0, P.ranks[P.ranks.length - 1].traits);
  const rec = isObj(raw.record) ? raw.record : {};
  return grown({
    ...drawn,
    augment,
    traits: traits.length ? traits : drawn.traits,
    name: typeof raw.name === 'string' && cleanName(raw.name) ? cleanName(raw.name) : drawn.name,
    nickname: typeof raw.nickname === 'string' ? cleanName(raw.nickname) : '',
    joined: JOINED.includes(raw.joined as Joined) ? raw.joined as Joined : 'recruit',
    wounds: Math.min(P.wounds, count(raw.wounds)),
    record: { nights: count(rec.nights), dawns: count(rec.dawns), boards: count(rec.boards), kills: count(rec.kills), best: count(rec.best) },
    kit: kitFrom(raw.kit),
  });
}

/** a kit salvaged field by field: an unknown row costs that field */
function kitFrom(raw: unknown): SurvivorKit {
  const kit = isObj(raw) ? raw : {};
  const out = noKit();
  if (isRow(CONFIG.paddles, kit.paddle)) out.paddle = kit.paddle;
  if (isRow(CONFIG.stash.packs, kit.packKind)) out.packKind = kit.packKind;
  if (isObj(kit.pack)) for (const k of BALL_KINDS) if (k !== 'standard') out.pack[k] = count(kit.pack[k]);
  if (isRow(CONFIG.balls, kit.ball)) out.ball = kit.ball;
  return out;
}

/** an hour off a disk: one on the clock as it is, any other number wrapped
 *  onto it, anything else dusk */
export function hourFrom(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return CONFIG.night.from;
  return v >= 0 && v < 24 ? v : ((v % 24) + 24) % 24;
}

/** a name on the memorial off a disk, or null */
export function rememberedFrom(raw: unknown): Remembered | null {
  if (!isObj(raw)) return null;
  const who = personFrom(raw.who);
  if (!who || !ENDS.includes(raw.end as End) || !isRow(CONFIG.scenes, raw.place)) return null;
  const hour = hourFrom(raw.hour);
  // a machine is scrapped, and only a machine (a kind that never turns)
  const end = raw.end as End;
  if ((end === 'scrapped') !== !CONFIG.people.kinds[who.kind].turns) return null;
  return { who, end, place: raw.place, hour, night: count(raw.night) };
}
