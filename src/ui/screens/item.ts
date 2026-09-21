// W13 AN ITEM — a ball's, a shield's, a perk's or a survivor's own page —
// and W22 Drops, the reference beside them (docs/ui.md, 2026-09-17).
//
// THE PRODUCT-PAGE RHYTHM the design drew for Ember, cut for every table:
// the row as itself on a card with its state in the corner; the name; one
// tinted line saying where it stands with you; its line; then WHAT CHANGES
// against the baseline as paired bars — the row's bar in its own colour
// over the baseline's in grey, the delta beside; what it DOES, as rows;
// your RECORD with it (`meta/record.ts`); the way in, if it is not yet
// yours; and ONE action pinned at the foot — take it in, buy it, or nothing
// to do. A hidden row is a question mark with the feat under it, and
// nothing else: a page that names it has revealed it.
//
// NO GOOD, NO BAD. Every ball and shield is a sidegrade by law
// (docs/night.md), so a delta is a number in quiet ink and never green or
// red — a page that coloured Ember's +2 hit good and its pace a cost would
// be arguing with the game.
//
// A change made here — equipping, buying — redraws the whole stack under
// it (`stackOf`), so backing out to the shelf and the hub shows now.

import { CONFIG, DROP_KINDS, SURVIVOR_KINDS, type BallDef, type BallKind, type Earned, type PaddleDef, type PaddleKind, type PerkTier, type SurvivorKind } from '../../config.ts';
import { spend, unlockedBalls, unlockedPaddles, unlockedSurvivors, heldFor, unlockedPlaces } from '../../meta/profile.ts';
import type { NightRecord, RowRecord } from '../../meta/record.ts';
import { standColour } from '../art.ts';
import { el } from '../el.ts';
import { cssHex, num } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, type Tone } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { ballArt, dropArt, paddleArt, perkGlyph, survivorArt, wayIn, type WayIn } from './loadout.ts';
import { betweenPage, openPage, stackOf, type Between, type Page } from './between-shell.ts';
import './item.css';

// ── the page shape ────────────────────────────────────────────────────────

export interface ItemOpts {
  id: string;
  back: string;
  name: string;
  line: string;
  art: Node;
  /** the row's own colour, for its bars */
  colour?: number;
  chip: { text: string; tone: Tone } | null;
  /** the tinted line: kind, and where it stands with you */
  eyebrow: string;
  body: (Node | null)[];
  foot: Node | null;
}

export function itemScreen(c: Between, o: ItemOpts): Screen {
  return {
    id: o.id,
    chrome: {
      // an inline title — the large one is the name, in the page — and the
      // tab bar kept live: visible chrome is tappable chrome
      nav: { kind: 'inline', title: o.name, back: { text: o.back, onTap: () => c.shell.pop() } },
      tabs: { active: 'collection', onPick: c.onTab },
      scrim: 0.82,
    },
    body: el('div', { class: 'it', style: o.colour !== undefined ? `--row:${cssHex(o.colour)}` : '' },
      el('div', 'it-hero', o.chip ? el('div', 'it-hero__chip', chip(o.chip.text, o.chip.tone)) : null, o.art),
      el('h1', { class: 'it-name t-large-title', text: o.name }),
      el('div', { class: 'it-kind t-subhead', text: o.eyebrow }),
      el('p', { class: 'it-line t-body', text: o.line }),
      // the one action sits under the name, in view before any scroll
      o.foot ? el('div', 'it-foot', o.foot) : null,
      ...o.body,
    ),
  };
}

/** where a row stands with you, said once for the chip and the eyebrow */
function standing(w: WayIn, noun: string): { eyebrow: string; chip: ItemOpts['chip'] } {
  switch (w.state) {
    case 'equipped': return { eyebrow: `${noun} · yours · in your loadout`, chip: { text: 'Equipped', tone: 'state' } };
    case 'owned': return { eyebrow: `${noun} · yours`, chip: { text: 'Yours', tone: 'neutral' } };
    case 'hidden': return { eyebrow: `${noun} · not yet revealed`, chip: null };
    default: return { eyebrow: `${noun} · not yet yours`, chip: { text: 'Locked', tone: 'neutral' } };
  }
}

/** the feat still to do, and how far along it is */
function featRow(feat: NonNullable<WayIn['feat']>): HTMLElement {
  return el('div', 'it-feat',
    el('div', 'it-feat__head',
      el('div', { class: 'it-feat__line t-body', text: feat.line }),
      el('div', { class: 'it-feat__at t-footnote', text: `${num(feat.at)} of ${num(feat.n)}` }),
    ),
    el('div', 'it-feat__bar', el('i', { style: `width: ${Math.round((feat.at / Math.max(1, feat.n)) * 100)}%` })),
  );
}

/** THE WAY IN as rows: a feat and its progress, and — under a waiting
 *  night — when a change takes effect: the next board for a ball or a
 *  shield, the next night for a survivor, since a night is walked as one */
function wayRows(c: Between, w: WayIn, next: 'board' | 'night' = 'board'): (Node | null)[] {
  return [
    w.feat && w.state !== 'equipped' && w.state !== 'owned' ? sectionHeader({ title: 'The way in' }) : null,
    w.feat && w.state !== 'equipped' && w.state !== 'owned' ? group(featRow(w.feat)) : null,
    c.suspended && w.state === 'owned'
      ? footnote(next === 'board' ? 'A night is under way. What you take in here is the next board’s.' : 'A night is under way, walked as its own survivor. What you take in here is the next night’s.')
      : null,
  ];
}

/** …and as the one button: take it in, buy it, or the reason there is
 *  nothing to press — Gray and disabled, never hidden */
function wayFoot(c: Between, w: WayIn, def: Earned, equip: () => void, buy: (cost: number) => void): Node | null {
  switch (w.state) {
    case 'equipped': return button({ text: 'In your loadout', style: 'gray', disabled: true });
    case 'owned': return button({ text: 'Take it in', style: 'filled', role: 'primary', onTap: equip });
    case 'hidden': return null;
    default:
      if (def.cost !== undefined) {
        return w.canBuy
          ? button({ text: `Buy · ${num(def.cost)} scrap`, style: 'filled', role: 'primary', onTap: () => buy(def.cost!) })
          : button({ text: `${num(def.cost)} scrap · you have ${num(c.profile.scrap)}`, style: 'gray', disabled: true });
      }
      if (def.find) return button({ text: 'Found on the road', style: 'gray', disabled: true });
      return null; // a feat: the row above says it
  }
}

/** a hidden row's page: the question mark and the feat, nothing revealed */
function hiddenPage(c: Between, id: string, back: string, noun: string, feat: NonNullable<WayIn['feat']>): Screen {
  return itemScreen(c, {
    id, back,
    name: `Unknown ${noun}`,
    line: `${feat.line}.`,
    art: el('div', { class: 'it-unknown t-large-title', text: '?' }),
    chip: null,
    eyebrow: `${noun[0].toUpperCase()}${noun.slice(1)} · not yet revealed`,
    body: [sectionHeader({ title: 'The way in' }), group(featRow(feat)), footnote('Revealed by what you do, and then earned the same way.')],
    foot: null,
  });
}

// ── the trade, as paired bars ─────────────────────────────────────────────

export interface Stat<D> { key: keyof D; label: string; fmt: 'abs' | 'mult' | 'deg' }

const DEG = 180 / Math.PI;
const tidy = (n: number): string => String(+n.toFixed(2));

/** a value on its own — the baseline's page */
function said(v: number, fmt: Stat<unknown>['fmt']): string {
  if (fmt === 'deg') return `${Math.round(v * DEG)}°`;
  if (fmt === 'mult') return v === 1 ? 'the baseline' : `×${tidy(v)}`;
  return v === 0 ? 'none' : tidy(v);
}

/** …and against the baseline */
function delta(v: number, b: number, fmt: Stat<unknown>['fmt']): string {
  if (v === b) return 'same';
  if (v === 0) return 'none';
  if (fmt === 'deg') return `${v > b ? '+' : '−'}${Math.round(Math.abs(v - b) * DEG)}°`;
  if (fmt === 'mult') return b === 0 ? said(v, 'abs') : `×${tidy(v / b)}`;
  return `${v > b ? '+' : '−'}${tidy(Math.abs(v - b))}`;
}

export function trade<D>(table: Record<string, D>, def: D, base: D, stats: Stat<D>[], isBase: boolean): HTMLElement {
  return group(...stats.map((s) => {
    const v = def[s.key] as unknown as number;
    const b = base[s.key] as unknown as number;
    const max = Math.max(1e-9, ...Object.values(table).map((d) => d[s.key] as unknown as number));
    const text = isBase ? said(v, s.fmt) : delta(v, b, s.fmt);
    return el('div', 'it-stat',
      el('div', 'it-stat__head',
        el('span', { class: 'it-stat__label t-body', text: s.label }),
        el('span', { class: `it-stat__delta t-subhead${text !== 'same' ? ' is-diff' : ''}`, text }),
      ),
      el('div', 'it-stat__bars',
        el('i', { class: 'it-stat__bar', style: `width: ${Math.round((v / max) * 100)}%` }),
        isBase ? null : el('i', { class: 'it-stat__base', style: `width: ${Math.round((b / max) * 100)}%` }),
      ),
    );
  }));
}

/** what a row DOES beyond its numbers: its verbs, as rows */
function verbs(items: { title: string; subtitle: string }[]): (Node | null)[] {
  if (!items.length) return [];
  return [sectionHeader({ title: 'What it does' }), group(...items.map((v) => row({ kind: 'plain', ...v })))];
}

// ── the record ────────────────────────────────────────────────────────────

function rowRecord(r: RowRecord, lost: string, noun: string): (Node | null)[] {
  return [
    sectionHeader({ title: `With this ${noun}` }),
    group(
      row({ kind: 'value', title: 'Boards', detail: `${num(r.boards)} · ${num(r.cleared)} cleared` }),
      row({ kind: 'value', title: 'Put down', detail: num(r.kills) }),
      row({ kind: 'value', title: 'Hits landed', detail: num(r.hits) }),
      row({ kind: 'value', title: lost, detail: num(lost === 'Balls lost' ? r.ballsLost : r.breaches) }),
      row({ kind: 'value', title: 'Points scored', detail: num(r.points) }),
    ),
    r.boards === 0 ? footnote('Nothing yet. Take it in and this fills as you play.') : null,
  ];
}

// ── W13 · a ball ──────────────────────────────────────────────────────────

const BALL_STATS: Stat<BallDef>[] = [
  { key: 'damage', label: 'Hit', fmt: 'abs' },
  { key: 'speed', label: 'Pace off the shield', fmt: 'abs' },
  { key: 'cap', label: 'Top pace', fmt: 'abs' },
  { key: 'gain', label: 'Quickens per catch', fmt: 'mult' },
  { key: 'knock', label: 'Shove', fmt: 'mult' },
  { key: 'drops', label: 'Drops', fmt: 'mult' },
  { key: 'light', label: 'Light it throws', fmt: 'mult' },
];

function ballVerbs(def: BallDef): { title: string; subtitle: string }[] {
  const out: { title: string; subtitle: string }[] = [];
  if (def.chill) out.push({ title: 'Chills what it hits', subtitle: `${def.chill.seconds} seconds at ${Math.round(def.chill.pace * 100)} % pace, and a longer stagger.` });
  if (def.plough) out.push({ title: 'Ploughs through', subtitle: 'It carries on through a body it puts down. One it only hurts still returns it.' });
  if (def.burn) {
    const b = def.burn;
    out.push({ title: 'Sets what it hits alight', subtitle: `${b.seconds} seconds of fire that burns a body down and catches on the one beside it, a little shorter each time it spreads.` });
    out.push({ title: 'What burns runs', subtitle: `A burning body stops holding and comes on at ${Math.round(b.panic * 100)} % pace. What the fire puts down drops nothing.` });
  }
  if (def.arc) {
    const a = def.arc;
    out.push({ title: 'A hit jumps', subtitle: `From the body it strikes to the nearest within reach, ${a.hops} times, a point each. A crowd is a chain; a straggler is a hit.` });
    out.push({ title: 'What it shocks is thrown apart', subtitle: 'Every body the charge lands on is jolted away from the one it came from, so the next jump finds fewer. Its own shove is light.' });
  }
  if (def.pull) {
    out.push({ title: 'Draws the horde', subtitle: `Every body within ${def.pull.reach} of it in flight is pulled toward it, and turns to follow. It brings them home with it.` });
    out.push({ title: 'What it puts down is unmade', subtitle: 'No blood, no body left on the road. The ground takes it.' });
  }
  if (def.charge) {
    const c = def.charge;
    out.push({ title: 'Hits harder the further it flies', subtitle: `One more point per ${c.per} units flown since the last body, up to ${c.max} over. A wall keeps the charge; a body spends it. The tail shows it.` });
  }
  if (def.rift) {
    out.push({ title: 'Through the walls', subtitle: 'It leaves through one side and returns through the other at the same height. A boarded stretch is still a wall; an open one still loses it.' });
  }
  return out;
}

export const ballPage = (kind: BallKind): Page => (c, here) => {
  const def = CONFIG.balls[kind];
  const owned = unlockedBalls(c.profile).includes(kind);
  const w = wayIn(def, c.profile, owned, c.run.ballKind === kind, true);
  if (w.state === 'hidden') return hiddenPage(c, `ball-${kind}`, 'Balls', 'ball', w.feat!);
  const isBase = kind === 'standard';
  const st = standing(w, 'Ball');
  return itemScreen(c, {
    id: `ball-${kind}`, back: 'Balls', name: def.name, line: def.line, art: ballArt(kind, true), colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      sectionHeader({ title: isBase ? 'The baseline · every ball is measured against it' : 'What changes · against Standard' }),
      trade(CONFIG.balls, def, CONFIG.balls.standard, BALL_STATS, isBase),
      ...verbs(ballVerbs(def)),
      ...rowRecord(c.profile.stats.balls[kind], 'Balls lost', 'ball'),
      ...wayRows(c, w),
      footnote('Every ball is a trade. None is stronger.'),
    ],
    foot: wayFoot(c, w, def,
      () => { c.run.ballKind = kind; c.onProfile({ ...c.profile, ball: kind }, stackOf(here)); },
      (cost) => c.onProfile(spend(c.profile, cost, kind), stackOf(here))),
  });
};

// ── a shield ──────────────────────────────────────────────────────────────

const PADDLE_STATS: Stat<PaddleDef>[] = [
  { key: 'w', label: 'Width', fmt: 'mult' },
  { key: 'maxAngle', label: 'Angle off the edge', fmt: 'deg' },
  { key: 'gain', label: 'Quickens per catch', fmt: 'mult' },
  { key: 'slide', label: 'A body slides off', fmt: 'mult' },
  { key: 'contact', label: 'Hurts what leans on it', fmt: 'abs' },
];

function paddleVerbs(def: PaddleDef): { title: string; subtitle: string }[] {
  const out: { title: string; subtitle: string }[] = [];
  if (def.sticky) out.push({ title: 'Holds the ball', subtitle: 'Every catch holds it where it landed. Tap to serve it from there, at the pace it arrived.' });
  if (def.contact > 0) out.push({ title: 'Hurts what leans on it', subtitle: 'A body held against it takes a hit at a time, and slides off slower.' });
  if (def.active) out.push({ title: 'Shove', subtitle: `Tap while the ball is up. ${def.active.charges} charges, one back every ${def.active.recharge} seconds. The shield’s side frames are the count.` });
  return out;
}

export const paddlePage = (kind: PaddleKind): Page => (c, here) => {
  const def = CONFIG.paddles[kind];
  const owned = unlockedPaddles(c.profile).includes(kind);
  const w = wayIn(def, c.profile, owned, c.run.paddleKind === kind, true);
  if (w.state === 'hidden') return hiddenPage(c, `shield-${kind}`, 'Shields', 'shield', w.feat!);
  const isBase = kind === 'cordon';
  const st = standing(w, 'Shield');
  return itemScreen(c, {
    id: `shield-${kind}`, back: 'Shields', name: def.name, line: def.line, art: paddleArt(def), colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      sectionHeader({ title: isBase ? 'The baseline · every shield is measured against it' : 'What changes · against the Cordon' }),
      trade(CONFIG.paddles, def, CONFIG.paddles.cordon, PADDLE_STATS, isBase),
      ...verbs(paddleVerbs(def)),
      ...rowRecord(c.profile.stats.paddles[kind], 'Got through', 'shield'),
      ...wayRows(c, w),
      footnote('Every shield is a trade. None is stronger.'),
    ],
    foot: wayFoot(c, w, def,
      () => { c.run.paddleKind = kind; c.onProfile({ ...c.profile, paddle: kind }, stackOf(here)); },
      (cost) => c.onProfile(spend(c.profile, cost, kind), stackOf(here))),
  });
};

// ── a perk ────────────────────────────────────────────────────────────────

/** a tier on a shelf is its ODDS said plainly — how often the road offers
 *  it — because "Common" as a label teaches nothing and "almost never" is
 *  what a player actually wants to know about a prized row. The tones are
 *  the draft card's: violet for scarce, gold for prized. */
export const PERK_NOTE: Record<PerkTier, { text: string; tone?: Tone }> = {
  common: { text: 'Offered often' },
  scarce: { text: 'Offered rarely', tone: 'perk' },
  prized: { text: 'Almost never offered', tone: 'gold' },
};

const SLOT_WHERE: Record<string, { title: string; subtitle: string }> = {
  shield: { title: 'On the shield', subtitle: 'The bar and the bearer show it working.' },
  ball: { title: 'On the ball', subtitle: 'What the ball does to a body shows it working.' },
  night: { title: 'In the night’s ledger', subtitle: 'Lives, scrap, and what falls.' },
};

/** what a perk writes, in the player's words — each float of `RunMods`
 *  has one line here, and a row that adds a float adds one */
function perkRows(id: string): HTMLElement[] {
  const def = CONFIG.perks[id];
  const m = def.mods ?? {};
  const out: HTMLElement[] = [];
  if (m.paddle !== undefined) out.push(row({ kind: 'value', title: 'Shield width', detail: `×${tidy(m.paddle)}` }));
  if (m.shield !== undefined) out.push(row({ kind: 'value', title: 'Shield pips', detail: String(m.shield) }));
  if (m.blast !== undefined) out.push(row({ kind: 'value', title: 'Blasts armed at every opening', detail: `+${m.blast}` }));
  if (m.pierce !== undefined) out.push(row({ kind: 'value', title: 'Pierce, from the first body', detail: `${m.pierce} s` }));
  if (m.drops !== undefined) out.push(row({ kind: 'value', title: 'Kills that drop something', detail: `×${tidy(m.drops)}` }));
  if (m.knock !== undefined) out.push(row({ kind: 'value', title: 'Shove on every hit', detail: `×${tidy(m.knock)}` }));
  if (def.once?.lives) out.push(row({ kind: 'value', title: def.once.lives === 1 ? 'A life, on taking it' : 'Lives, on taking it', detail: `+${def.once.lives}` }));
  if (def.once?.scrap) out.push(row({ kind: 'value', title: 'Scrap, on taking it', detail: `+${def.once.scrap}` }));
  return out;
}

export const perkPage = (id: string): Page => (c) => {
  const def = CONFIG.perks[id];
  const note = PERK_NOTE[def.tier];
  const weights = CONFIG.night.tierWeight;
  const total = Object.values(weights).reduce((s, n) => s + n, 0);
  const held = c.profile.stats.perks[id] ?? 0;
  return itemScreen(c, {
    id: `perk-${id}`, back: 'Perks', name: def.name, line: def.line, art: perkGlyph(def.slot, true),
    chip: def.tier === 'common' ? null : { text: def.tier === 'scarce' ? 'Scarce' : 'Prized', tone: note.tone ?? 'neutral' },
    eyebrow: `Perk · ${note.text.toLowerCase()} · ${Math.round((weights[def.tier] / total) * 100)} % of what the road deals`,
    body: [
      sectionHeader({ title: 'What it changes' }),
      group(...perkRows(id)),
      sectionHeader({ title: 'Where you see it' }),
      group(row({ kind: 'plain', ...SLOT_WHERE[def.slot] })),
      sectionHeader({ title: 'With this perk' }),
      group(row({ kind: 'value', title: 'Nights held to the end', detail: num(held) })),
      footnote('Drafted on the road, three at a time, and never packed. Perks vanish at dawn; scrap does not.'),
    ],
    foot: null,
  });
};

// ── a survivor ────────────────────────────────────────────────────────────

function nightRecord(r: NightRecord): (Node | null)[] {
  return [
    sectionHeader({ title: 'With this survivor' }),
    group(
      row({ kind: 'value', title: 'Nights', detail: `${num(r.nights)} · ${num(r.dawns)} to dawn` }),
      row({ kind: 'value', title: 'Boards', detail: num(r.boards) }),
      row({ kind: 'value', title: 'Put down', detail: num(r.kills) }),
      row({ kind: 'value', title: 'Best night', detail: num(r.best) }),
    ),
    r.nights === 0 ? footnote('Nothing yet. This fills as you play.') : null,
  ];
}

/** The Relief's page: the boards it will hold, which are the LEVELS cleared
 *  by hand — per place, per difficulty (2026-09-18). It used to be an hour
 *  band, which was the right unit while a place's boards were never the same
 *  twice; with a campaign the level itself repeats, so "you have held this
 *  one before" can mean exactly that, and Hard's version of a level you
 *  cleared on Easy is honestly a board you have not held. */
function watchesStood(c: Between): (Node | null)[] {
  const places = unlockedPlaces(c.profile);
  return [
    sectionHeader({ title: 'The watches it can take' }),
    group(...places.map((place) => {
      const held = heldFor(c.profile, place);
      const stood = held.filter((h) => h.at > 0);
      return row({
        kind: 'plain',
        title: CONFIG.scenes[place].name,
        subtitle: stood.length
          ? stood.map((h) => `${CONFIG.difficulty[h.tier].name} ${h.at} of ${h.of}`).join(' · ')
          : 'No level held here yet. Clear one by hand and it can take it.',
        dim: stood.length === 0,
      });
    })),
    footnote('It holds a level you have cleared yourself, at the difficulty you cleared it — not one it held for you.'),
  ];
}

export const survivorPage = (kind: SurvivorKind): Page => (c, here) => {
  const def = CONFIG.survivors[kind];
  const owned = unlockedSurvivors(c.profile).includes(kind);
  const w = wayIn(def, c.profile, owned, c.profile.survivor === kind, true);
  if (w.state === 'hidden') return hiddenPage(c, `survivor-${kind}`, 'Collection', 'survivor', w.feat!);
  const st = standing(w, 'Survivor');
  // typed through string: with one row in the table the literal type makes
  // "every other row" `never`, and the roster is exactly what a second row adds
  const others = (SURVIVOR_KINDS as string[]).filter((k) => k !== kind) as SurvivorKind[];
  return itemScreen(c, {
    id: `survivor-${kind}`, back: 'Collection', name: def.name, line: def.line, art: survivorArt(kind, true), colour: standColour(kind),
    chip: st.chip, eyebrow: st.eyebrow,
    body: [
      sectionHeader({ title: 'What they bring' }),
      group(
        def.ability
          ? row({ kind: 'plain', title: def.ability.name, subtitle: def.ability.line })
          : row({ kind: 'plain', title: 'Nothing but nerve', subtitle: 'The shield and the ball are the whole of it, and the helmet takes the shield’s colour.' }),
        // the dive's numbers, in the player's words: how far past the edge,
        // and the price
        def.dive ? row({ kind: 'value', title: 'Reaches past the edge', detail: `${def.dive.reach.toFixed(1)} units` }) : null,
        def.dive ? row({ kind: 'value', title: 'Down after a save', detail: `${def.dive.down.toFixed(1)} s` }) : null,
      ),
      // THE WATCHES STOOD: which places, in which hours, the Relief may
      // hold — the profile's record of what you have cleared by hand, one
      // row per place with its three bands
      ...(def.relief ? watchesStood(c) : []),
      ...nightRecord(c.profile.stats.survivors[kind]),
      // THE ROSTER, when there is one: every other survivor, locked rows
      // with the way in, the same list the places keep — it says what there
      // is to reach. With one row it says the roster is coming, and no more
      others.length ? sectionHeader({ title: 'Others' }) : null,
      others.length
        ? group(...others.map((k) => {
          const o = CONFIG.survivors[k];
          const ow = wayIn(o, c.profile, unlockedSurvivors(c.profile).includes(k), c.profile.survivor === k, true);
          return row({
            kind: 'navigation', title: ow.state === 'hidden' ? 'Unknown survivor' : o.name,
            subtitle: ow.state === 'hidden' ? `${ow.feat!.line}.` : o.line, detail: ow.note, dim: ow.state === 'locked' || ow.state === 'hidden',
            // the row as itself, the way the horde's roster does it — and
            // nothing for one still HIDDEN, whose whole point is that you
            // have not seen it yet
            icon: ow.state === 'hidden' ? undefined : survivorArt(k),
            onTap: () => openPage(c, here, survivorPage(k)),
          });
        }))
        : null,
      ...wayRows(c, w, 'night'),
      footnote(others.length ? 'Every survivor is a different way to hold the line.' : 'Others will join the cordon. Each will be a different way to hold the line.'),
    ],
    foot: wayFoot(c, w, def,
      () => {
        // a night under way is walked as one survivor: the change is the
        // next night's, and the profile is what carries it there
        if (!c.suspended) c.run.survivorKind = kind;
        c.onProfile({ ...c.profile, survivor: kind }, stackOf(here));
      },
      (cost) => c.onProfile(spend(c.profile, cost, kind), stackOf(here))),
  });
};

// ── W22 · Drops ───────────────────────────────────────────────────────────

/** the three drops as a reference, each drawn as itself, with how many of
 *  each you have caught — the same silhouettes the street shows and the
 *  find's picker draws (`dropArt`) */
export const dropsPage: Page = (c) => {
  return betweenPage(c, { id: 'drops', title: 'Drops', back: 'Collection', tab: 'collection' },
    group(...DROP_KINDS.map((k) => {
      const def = CONFIG.drops.kinds[k];
      return row({ kind: 'plain', title: def.name, subtitle: def.line, icon: dropArt(k), detail: `${num(c.profile.stats.drops[k])} caught` });
    })),
    footnote(`About ${Math.round(CONFIG.drops.chance * 100)} in a hundred kills leave one behind; a Lantern and some perks raise that. Two never fall close together, though, however thick the crowd gets. A find lets you carry one into the next board.`),
    sectionHeader({ title: 'How they show' }),
    group(
      row({ kind: 'plain', title: 'On the ball', subtitle: 'A pierce or a blast tints the ball’s glow, never its core, so it still reads as itself.' }),
      row({ kind: 'plain', title: 'On the bearer', subtitle: 'Blast charges are the canisters on the pack. The shield’s rim takes the drop’s colour.' }),
    ),
  );
};
