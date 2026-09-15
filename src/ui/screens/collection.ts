// W12 The collection, and the four screens off it: W18 Places, W19 a place,
// W14 The horde, and W20 Practice (docs/ui.md, plan §8 P7).
//
// The collection is a HUB more than a shop. What is in it today is one ball,
// the perk pool as a reference, one place and three bodies — so the number at
// the top is the one that actually grows with play: HOUR CARDS, a pip per
// place per band. A collector's number that reads "1 of 1" teaches nothing.
//
// W13, an item's own page, is not here. It is a product page for something
// you own, and there is exactly one ball to own; it goes in when P9 gives the
// collection rows worth a page each.

import { CONFIG, type SceneKind, type ZombieType } from '../../config.ts';
import { bandsOf, cardsFor, unlockedPlaces } from '../../meta/profile.ts';
import { el, fill } from '../el.ts';
import { num } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, segmented, tile } from '../kit/index.ts';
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

export function collection(c: Between): Screen {
  const n = cardCount(c);
  let shelf = 0;
  const grid = el('div', 'bt-grid');

  const shelves: { name: string; fill(): Node[] }[] = [
    {
      name: 'Balls',
      fill: () => Object.entries(CONFIG.balls).map(([id, def]) => tile({
        name: id === 'standard' ? 'Standard' : id,
        line: `${def.damage} damage · ${def.facets > 1 ? 'faceted' : 'smooth'}`,
        state: id === c.run.ballKind ? 'equipped' : 'owned',
        note: id === c.run.ballKind ? 'In your loadout' : 'Owned',
        noteTone: id === c.run.ballKind ? 'state' : undefined,
        colour: `#${def.core.toString(16).padStart(6, '0')}`,
      })),
    },
    {
      name: 'Perks',
      // not owned and never bought: a perk is drafted on the road and vanishes
      // at dawn, so the shelf is a REFERENCE and says so
      fill: () => Object.values(CONFIG.perks).map((def) => tile({
        name: def.name,
        line: def.line,
        state: 'owned',
        note: 'Found on the road',
        colour: 'var(--perk)',
      })),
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
      el('div', { class: 'bt-count__l t-subhead', text: 'hour cards — a pip for every place, at every hour it opens at' }),
    ),
    sectionHeader({ title: 'Shelves' }),
    segmented({ labels: shelves.map((s) => s.name), selected: 0, onPick: (i) => { shelf = i; draw(); } }),
    grid,
    sectionHeader({ title: 'The rest of it' }),
    group(
      row({ kind: 'navigation', title: 'Places', subtitle: `${unlockedPlaces(c.profile).length} open`, onTap: () => c.shell.push(() => places(c)) }),
      row({ kind: 'navigation', title: 'The horde', subtitle: 'What walks at you, and what it takes', onTap: () => c.shell.push(() => horde(c)) }),
      row({ kind: 'navigation', title: 'Practice', subtitle: 'Any place, any hour. Pays nothing', onTap: () => c.shell.push(() => practice(c)) }),
    ),
    footnote('Scrap buys rows here and never power. A place is not bought — it is earned by how deep into a night you get.'),
  );
}

// ── W18 · Places ──────────────────────────────────────────────────────────

/** the row of hour-card pips a place has — W19's row of three, in miniature */
function pips(c: Between, place: SceneKind): HTMLElement {
  return el('div', { class: 'bt-cards', 'aria-label': 'hour cards' },
    ...cardsFor(c.profile, place).map((on) => el('i', on ? 'on' : '')));
}

export function places(c: Between): Screen {
  const open = unlockedPlaces(c.profile);
  const all = Object.keys(CONFIG.scenes) as SceneKind[];
  return betweenPage(c, { id: 'places', title: 'Places', back: 'Collection' },
    // a LIST, not a grid: a place is a paragraph and a set of pips, and a tile
    // would have nowhere to put the one rule
    group(...all.map((k) => {
      const unlocked = open.includes(k);
      return row({
        kind: unlocked ? 'navigation' : 'plain',
        title: CONFIG.scenes[k].name,
        subtitle: unlocked ? 'No rule of its own — the baseline every board is tuned against' : 'Locked',
        detail: pips(c, k),
        dim: !unlocked,
        onTap: unlocked ? () => c.shell.push(() => aPlace(c, k)) : undefined,
      });
    })),
    footnote('Four more places are designed and not yet built — the Car Park, the Park, the Underpass and the Rooftop. Each brings one rule of the lane and nothing else.'),
  );
}

// ── W19 · a place ─────────────────────────────────────────────────────────

export function aPlace(c: Between, place: SceneKind): Screen {
  const def = CONFIG.scenes[place];
  const got = cardsFor(c.profile, place);
  return betweenPage(c, { id: 'place', title: def.name, back: 'Places' },
    el('div', 'bt-rule',
      el('div', { class: 'bt-rule__eyebrow t-section', text: 'The one rule' }),
      el('p', { class: 'bt-rule__line t-body', text: 'None. It is the baseline every board is tuned against, and the only place a new player sees.' }),
    ),
    sectionHeader({ title: 'Hour cards' }),
    bandList(got, 'Earned'),
    footnote('An hour card is earned by playing a place in that band. Practice does not earn one.'),
    sectionHeader({ title: 'What stands here' }),
    group(
      row({ kind: 'value', title: 'The lane', detail: `${CONFIG.arena.w} × ${CONFIG.arena.h}` }),
      row({ kind: 'value', title: 'Lamps', detail: `#${def.lamp.color.toString(16).padStart(6, '0')}` }),
      row({ kind: 'plain', title: 'The story', subtitle: 'An evacuation corridor, cordoned down the lane. What fled is nosed at you; the checkpoint on the apron is the last line, and your paddle is what is left of it.' }),
    ),
  );
}

// ── W14 · The horde ───────────────────────────────────────────────────────

const BEHAVIOUR: Record<ZombieType, string> = {
  walker: 'Walks its own walk, holds in the crowd, then presses when it decides to.',
  runner: 'Arcs in rather than marching, and flinches off a ball that nearly hits it.',
  brute: 'Draws its hold line near the front and is heavy, so the crowd parts around it.',
};

export function horde(c: Between): Screen {
  const types = Object.keys(CONFIG.zombies) as ZombieType[];
  return betweenPage(c, { id: 'horde', title: 'The horde', back: 'Collection' },
    // one grouped list, and a variant you have not met is tertiary text with a
    // hint — never a dashed box
    group(...types.map((t) => {
      const z = CONFIG.zombies[t];
      return row({
        kind: 'plain',
        title: t[0].toUpperCase() + t.slice(1),
        subtitle: BEHAVIOUR[t],
        icon: el('span', { class: 'bt-body', style: `--tone: #${z.palette[0].toString(16).padStart(6, '0')}` }),
        chip: chip(`${z.hp} hp`, t === 'brute' ? 'danger' : 'neutral'),
      });
    })),
    sectionHeader({ title: 'What they take' }),
    group(...types.map((t) => row({
      kind: 'value',
      title: t[0].toUpperCase() + t.slice(1),
      detail: `${num(CONFIG.zombies[t].score)} pts`,
    }))),
    footnote('Every body walks its own walk. There is no formation and no advance beat — anything that would make them move as one is the bug this replaced.'),
  );
}

// ── W20 · Practice ────────────────────────────────────────────────────────

/** The only place a player picks a level. Unscored, and it pays nothing at
 *  all — which is what keeps the collection fillable only by real nights and
 *  the daily a fair contest. What it gives instead is the thing a skill
 *  player actually wants: the same board until it stops costing you balls. */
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

  return betweenPage(c, { id: 'practice', title: 'Practice', back: 'Collection' },
    group(...rows.values()),
    sectionHeader({ title: 'Hour' }),
    hours,
    sectionHeader({ title: 'What it pays' }),
    group(
      row({ kind: 'value', title: 'Scrap', detail: 'Nothing' }),
      row({ kind: 'value', title: 'Finds', detail: 'Nothing' }),
      row({ kind: 'value', title: 'Hour cards', detail: 'Nothing' }),
    ),
    footnote('Paying nothing is the point. It keeps the collection something a real night fills.'),
    button({ text: 'Practice this board', style: 'filled', role: 'primary', onTap: () => c.onPractice(place, band) }),
  );
}
