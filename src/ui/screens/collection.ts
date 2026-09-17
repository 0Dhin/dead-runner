// W12 The collection, and the four screens off it: W18 Places, W19 a place,
// W14 The horde, and W20 Practice (docs/ui.md, plan §8 P7).
//
// The collection is a HUB more than a shop. What is in it is five balls and
// five shields (each shelf the same tiles its W4 sheet shows, so the two can
// never disagree), the perk pool as a reference, one place and three bodies
// — and the number at the top is the one that actually grows with play:
// HOUR CARDS, a pip per place per band. A collector's number that reads
// "1 of 1" teaches nothing.
//
// W13, an item's own page, is not here yet: a product page for something you
// own, waiting on the roster settling.
//
// EVERY LINE HERE IS THE PLAYER'S. The footnotes used to say "rows", "the
// config" and "the bug this replaced" — our notes, shipped. A player owns
// balls and places, not rows.

import { CONFIG, type PerkTier, type SceneKind, type ZombieType } from '../../config.ts';
import { bandsOf, cardsFor, spend, unlockedPlaces } from '../../meta/profile.ts';
import { el, fill } from '../el.ts';
import { cssHex, num } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, segmented, tile, type Tone } from '../kit/index.ts';
import { ballTiles, paddleTiles, perkGlyph } from './loadout.ts';
import type { Screen } from '../shell.ts';
import { bandList, betweenPage, type Between } from './between-shell.ts';
import './between.css';

// ── W12 ───────────────────────────────────────────────────────────────────

/** THE COLLECTOR'S NUMBER. Hour cards rather than things owned, because it is
 *  the one that moves: a pip per place per band, earned by being there. */
function cardCount(c: Between): { at: number; of: number } {
  const places = Object.keys(CONFIG.scenes) as SceneKind[];
  let at = 0;
  for (const place of places) at += cardsFor(c.profile, place).filter(Boolean).length;
  return { at, of: places.length * CONFIG.night.bands.length };
}

/** a tier on the shelf is its ODDS said plainly — how often the road offers
 *  it — because "Common" as a label teaches nothing and "never offered" is
 *  what a player actually wants to know about a prized row. The tones are
 *  the draft card's: violet for scarce, gold for prized. */
const PERK_NOTE: Record<PerkTier, { text: string; tone?: Tone }> = {
  common: { text: 'Offered often' },
  scarce: { text: 'Offered rarely', tone: 'perk' },
  prized: { text: 'Almost never offered', tone: 'gold' },
};

/** the shelf on show, kept across redraws: equipping or buying redraws the
 *  tab, and coming back to the Balls shelf every time was the tell */
let shelfShown = 0;

export function collection(c: Between): Screen {
  const n = cardCount(c);
  let shelf = shelfShown;
  const grid = el('div', 'bt-grid');

  const shelves: { name: string; fill(): Node[] }[] = [
    {
      // a ball is a SIDEGRADE like a shield: a different skill tested, never
      // a stronger player. The hidden row is the shelf's question mark until
      // its feat is done (`ballTiles`)
      name: 'Balls',
      fill: () => ballTiles(c.profile, c.run.ballKind, {
        onPick(kind) { c.run.ballKind = kind; c.onProfile({ ...c.profile, ball: kind }); },
        onBuy(kind, cost) { c.onProfile(spend(c.profile, cost, kind)); },
      }),
    },
    {
      // a shield is a SIDEGRADE (docs/night.md): what this shelf sells is a
      // different skill to be tested, never a stronger player. SHIELD is the
      // player's word for the code's paddle row, everywhere on screen
      name: 'Shields',
      fill: () => paddleTiles(c.profile, c.run.paddleKind, {
        onPick(kind) { c.run.paddleKind = kind; c.onProfile({ ...c.profile, paddle: kind }); },
        onBuy(kind, cost) { c.onProfile(spend(c.profile, cost, kind)); },
      }),
    },
    {
      name: 'Perks',
      // not owned and never bought: a perk is drafted on the road and vanishes
      // at dawn, so the shelf is a REFERENCE and says so — and what it
      // teaches is the draft's odds. The note is the tier said as how often
      // the road offers it, the art the same footprint glyph the draft card
      // leads with, so a card met at 02:00 is recognisable here.
      fill: () => Object.values(CONFIG.perks).map((def) => {
        const t = PERK_NOTE[def.tier];
        return tile({
          name: def.name,
          line: def.line,
          state: 'owned',
          note: t.text,
          noteTone: t.tone,
          art: perkGlyph(def.slot, true),
        });
      }),
    },
  ];

  const draw = (): void => {
    grid.replaceChildren();
    for (const node of shelves[shelf].fill()) grid.append(node);
  };
  draw();

  return betweenPage(c, { id: 'collection', title: 'Collection' },
    el('div', 'bt-count',
      el('div', { class: 'bt-count__n t-large-title', text: `${n.at} of ${n.of}` }),
      el('div', { class: 'bt-count__l t-subhead', text: 'hour cards. One for every place, at every hour it opens.' }),
    ),
    sectionHeader({ title: 'Shelves' }),
    segmented({ labels: shelves.map((s) => s.name), selected: shelf, onPick: (i) => { shelf = shelfShown = i; draw(); } }),
    grid,
    sectionHeader({ title: 'More' }),
    group(
      row({ kind: 'navigation', title: 'Places', subtitle: `${unlockedPlaces(c.profile).length} of ${Object.keys(CONFIG.scenes).length + CONFIG.night.coming.length} open`, onTap: () => c.shell.push(() => places(c)) }),
      row({ kind: 'navigation', title: 'The horde', subtitle: 'What walks at you, and what it is worth', onTap: () => c.shell.push(() => horde(c)) }),
      row({ kind: 'navigation', title: 'Practice', subtitle: 'Any place, any hour. Pays nothing.', onTap: () => c.shell.push(() => practice(c)) }),
    ),
    footnote('Scrap buys what is on the shelves and never power. A place is earned by how deep into a night you get, never bought.'),
  );
}

// ── W18 · Places ──────────────────────────────────────────────────────────

/** the row of hour-card pips a place has — W19's row of three, in miniature */
function pips(c: Between, place: SceneKind | null): HTMLElement {
  const got = place ? cardsFor(c.profile, place) : CONFIG.night.bands.map(() => false);
  return el('div', { class: 'bt-cards', 'aria-label': 'hour cards' },
    ...got.map((on) => el('i', on ? 'on' : '')));
}

/** what a built place says of itself in one line. The street is the
 *  baseline, so its line is that it has no rule */
const RULE: Record<SceneKind, string> = {
  street: 'The baseline. Every board is tuned against it.',
};

export function places(c: Between): Screen {
  const open = unlockedPlaces(c.profile);
  const all = Object.keys(CONFIG.scenes) as SceneKind[];
  return betweenPage(c, { id: 'places', title: 'Places', back: 'Collection', tab: 'collection' },
    // a LIST, not a grid: a place is a paragraph and a set of pips, and a tile
    // would have nowhere to put the one rule. Every place is on it — the four
    // still to come are locked rows with the feat that opens them, which is
    // what the list is FOR: it says what there is to reach.
    group(
      ...all.map((k) => {
        const unlocked = open.includes(k);
        return row({
          kind: unlocked ? 'navigation' : 'plain',
          title: CONFIG.scenes[k].name,
          subtitle: unlocked ? RULE[k] : 'Locked',
          detail: pips(c, k),
          dim: !unlocked,
          onTap: unlocked ? () => c.shell.push(() => aPlace(c, k)) : undefined,
        });
      }),
      ...CONFIG.night.coming.map((p) => row({
        kind: 'plain',
        title: p.name,
        subtitle: p.feat,
        detail: pips(c, null),
        dim: true,
      })),
    ),
    footnote('A place opens by how deep into a night you get, never by scrap. Each one changes one rule of the lane and nothing else.'),
  );
}

// ── W19 · a place ─────────────────────────────────────────────────────────

export function aPlace(c: Between, place: SceneKind): Screen {
  const def = CONFIG.scenes[place];
  const got = cardsFor(c.profile, place);
  return betweenPage(c, { id: 'place', title: def.name, back: 'Places', tab: 'collection' },
    el('div', 'bt-rule',
      el('div', { class: 'bt-rule__eyebrow t-section', text: 'What changes here' }),
      el('p', { class: 'bt-rule__line t-body', text: 'Nothing. This is the street every other place is measured against, and the only one a new player sees.' }),
    ),
    sectionHeader({ title: 'Hour cards' }),
    bandList(got, 'Earned'),
    footnote('An hour card is earned by playing a place in that band. Practice does not earn one.'),
    sectionHeader({ title: 'The street' }),
    group(
      row({ kind: 'plain', title: 'Halloway Street', subtitle: 'An evacuation corridor, cordoned down the lane. What fled is nosed at you; the checkpoint on the apron is the last line, and your shield is what is left of it.' }),
    ),
    button({ text: 'Practice here', style: 'filled', role: 'primary', onTap: () => c.onPractice(place, bandsOf(place)[0]) }),
  );
}

// ── W14 · The horde ───────────────────────────────────────────────────────

/** what each body does, as the player sees it — not how the sim decides it */
const BEHAVIOUR: Record<ZombieType, string> = {
  walker: 'Slow, and in no hurry. Hangs back in the crowd, then comes on when it decides to.',
  runner: 'Fast, and comes in on a curve. Flinches away from a ball that nearly hits it.',
  brute: 'Heavy. Holds near the front and takes three hits; the crowd parts around it.',
};

export function horde(c: Between): Screen {
  const types = Object.keys(CONFIG.zombies) as ZombieType[];
  return betweenPage(c, { id: 'horde', title: 'The horde', back: 'Collection', tab: 'collection' },
    // one grouped list, and a variant you have not met is tertiary text with a
    // hint — never a dashed box
    group(...types.map((t) => {
      const z = CONFIG.zombies[t];
      return row({
        kind: 'plain',
        title: t[0].toUpperCase() + t.slice(1),
        subtitle: BEHAVIOUR[t],
        icon: el('span', { class: 'bt-body', style: `--tone: ${cssHex(z.palette[0])}` }),
        chip: chip(`${z.hp} ${z.hp === 1 ? 'hit' : 'hits'}`, 'neutral'),
      });
    })),
    sectionHeader({ title: 'Points' }),
    group(...types.map((t) => row({
      kind: 'value',
      title: t[0].toUpperCase() + t.slice(1),
      detail: num(CONFIG.zombies[t].score),
    }))),
    footnote('Every body walks its own walk. There is no formation, so no two crowds come at you the same way.'),
  );
}

// ── W20 · Practice ────────────────────────────────────────────────────────

/** The only place a player picks a level. Unscored, and it pays nothing at
 *  all — which is what keeps the collection fillable only by real nights and
 *  the daily a fair contest. What it gives instead is the thing a skill
 *  player actually wants: the same board until it stops costing you balls.
 *  That it pays nothing is said ONCE, in the footnote; it was three rows of
 *  "Nothing". */
export function practice(c: Between): Screen {
  const open = unlockedPlaces(c.profile);
  const all = Object.keys(CONFIG.scenes) as SceneKind[];
  let place = open[0];
  let band = bandsOf(place)[0];

  // the hour picker is rebuilt when the place changes, because WHICH bands are
  // greyed is the place's answer and not a constant
  const hours = el('div', 'bt-hours');
  const rows = new Map<SceneKind, HTMLElement>();

  const pickPlace = (k: SceneKind): void => {
    place = k;
    if (!bandsOf(place).includes(band)) band = bandsOf(place)[0];
    draw();
  };

  const draw = (): void => {
    for (const [k, node] of rows) node.classList.toggle('bt-chosen', k === place);
    const can = bandsOf(place);
    fill(hours, segmented({
      labels: CONFIG.night.bands.map((b) => b.name),
      selected: band,
      // a band a place cannot open at is SHOWN and disabled, never hidden, so
      // the player learns the place's shape (docs/night.md)
      disabled: CONFIG.night.bands.map((_, i) => i).filter((i) => !can.includes(i)),
      onPick: (i) => { band = i; },
    }));
  };

  for (const k of all) {
    const unlocked = open.includes(k);
    const node = row({
      // a Value row, not Navigation: this picker SELECTS, and a chevron on it
      // would promise a screen behind it. A locked place is not a choice at
      // all, so it gets no action either.
      kind: 'value',
      title: CONFIG.scenes[k].name,
      subtitle: bandsOf(k).length === CONFIG.night.bands.length
        ? 'Opens at every hour'
        : bandsOf(k).map((i) => CONFIG.night.bands[i].name).join(' · '),
      detail: unlocked ? undefined : 'Locked',
      dim: !unlocked,
      onTap: unlocked ? () => pickPlace(k) : undefined,
    });
    rows.set(k, node);
  }
  draw();

  return betweenPage(c, { id: 'practice', title: 'Practice', back: 'Collection', tab: 'collection' },
    sectionHeader({ title: 'Place' }),
    group(...rows.values()),
    sectionHeader({ title: 'Hour' }),
    hours,
    footnote('Practice pays nothing: no scrap, no finds, no hour cards. It never spends today’s attempt.'),
    button({ text: 'Start practice', style: 'filled', role: 'primary', onTap: () => c.onPractice(place, band) }),
  );
}
