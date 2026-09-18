// THE BETWEEN-NIGHT SCREENS — W2 Tonight, W15 Contracts, W21 Settings and
// W17 Stats (a page off Settings since 2026-09-17), and the tab bar the four
// tabs hang off (docs/ui.md, plan §8 P7).
//
// These are the only screens in the game that carry a tab bar. There is none
// inside a run: nothing may compete with the ball. Each is a PAGE with a
// large title and a back chevron's worth of hierarchy above it, which is the
// Apple habit v3 leans on hardest — type carries it, and nothing here is
// outlined.
//
// The four tabs are one screen each and they all read the same context, so
// the router at the bottom is the only thing that knows there are four.

import { CONFIG, type DropKind, type SceneKind, type ZombieType } from '../../config.ts';
import { cardsFor, claim, contractDone } from '../../meta/profile.ts';
import { DRAG_FEELS, FRAME_RATES, QUALITIES, type Settings } from '../../meta/settings.ts';
import { el, svg } from '../el.ts';
import { cssHex, hhmm, num, routeLine } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, segmented, type TabId } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { collection } from './collection.ts';
import { dropArt } from './loadout.ts';
import { briefingSheet } from './start.ts';
import { betweenPage, type Between } from './between-shell.ts';
import './between.css';

// ── W2 · Tonight ──────────────────────────────────────────────────────────

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 20260915 → "15 September". The night is the date's, so the date is what
 *  says whose night it is. */
function dateLine(day: number): string {
  if (day <= 0) return 'Tonight';
  return `${day % 100} ${MONTHS[Math.floor(day / 100) % 100 - 1] ?? ''}`.trim();
}

/**
 * The hero card, App Store Today style: the night on the capture of itself.
 * It is a WINDOW — the shell cuts it out of the page and the live board
 * shows through, dressed for tonight's first node, so it is the street you
 * are about to walk rather than a picture of one. A gradient inside the card
 * puts the text on the road, which is where v3 says it sits.
 *
 * WHEN A NIGHT IS WAITING (2026-09-17) the card is that night: the street in
 * the window is the board left paused, the eyebrow says whose night it is
 * and that it is unfinished, the line says where it stands, the fact is
 * the score and lives in hand, and the one action is Continue. This is the
 * design's Continue row, grown into the card — a half-played night is the
 * most important thing on the home page, so it is the hero, not a row.
 */
function tonightCard(c: Between, spent: boolean): HTMLElement {
  const p = c.profile;
  const s = c.suspended;
  if (s) {
    const node = c.run.node;
    const where = `${CONFIG.night.types[node.type].label} · ${hhmm(node.hour)}`;
    return el('div', 'bt-hero',
      el('div', 'bt-hero__scrim'),
      el('div', 'bt-hero__text',
        el('div', { class: 'bt-hero__eyebrow t-section', text: `${dateLine(c.run.day)} · Unfinished` }),
        el('h2', { class: 'bt-hero__name t-title-1', text: CONFIG.scenes[node.scene].name }),
        el('p', {
          class: 'bt-hero__line t-subhead',
          text: s.midBoard
            ? `Paused on board ${c.run.depth + 1} of ${c.run.length} · ${where}`
            : `Board ${c.run.depth + 1} of ${c.run.length} cleared · ${where}`,
        }),
        el('div', 'bt-hero__row',
          el('div', { class: 'bt-hero__fact t-footnote', text: `Score ${num(s.score)} · ${s.lives} ${s.lives === 1 ? 'life' : 'lives'}` }),
          button({ text: 'Continue', style: 'filled', small: true, role: 'primary', onTap: c.onContinue }),
        ),
      ),
    );
  }
  const first = c.run.night.nodes[c.run.night.start];
  const forks = c.run.night.layers.filter((l) => l.length > 1).length;
  return el('div', 'bt-hero',
    el('div', 'bt-hero__scrim'),
    el('div', 'bt-hero__text',
      // the DATE, in tracked caps: Apple's Today page, and the one line on
      // this card that the screen's own title does not already say
      el('div', { class: 'bt-hero__eyebrow t-section', text: dateLine(c.day) }),
      el('h2', { class: 'bt-hero__name t-title-1', text: CONFIG.scenes[first.scene].name }),
      el('p', { class: 'bt-hero__line t-subhead', text: routeLine(c.run.length, forks) }),
      el('div', 'bt-hero__row',
        el('div', {
          class: 'bt-hero__fact t-footnote',
          text: spent ? `Scored ${num(p.daily.score)} today` : p.stats.best > 0 ? `Your best ${num(p.stats.best)}` : 'Your first night',
        }),
        button({ text: spent ? 'Walk it again' : 'Play', style: 'filled', small: true, role: 'primary', onTap: c.onPlay }),
      ),
    ),
  );
}

/** what the daily's row and footnote say, given what is under way. A night
 *  waiting is TODAY's attempt under way, or an older day's still to finish —
 *  it spends its own day when it ends, so today's stays open behind it and
 *  the footnote has to say why Play is not on offer. */
function dailyLines(c: Between, spent: boolean): { detail: string; tone: 'tint' | undefined; note: string } {
  const p = c.profile;
  const s = c.suspended;
  if (s && c.run.day === c.day) {
    // the attempt is under way only if today's is still open: a second
    // night on a spent day risks nothing, and must not claim to
    if (spent) return { detail: num(p.daily.score), tone: 'tint', note: 'Spent. The night under way is practice against yourself; finish it or give it up before another.' };
    return { detail: 'Under way', tone: 'tint', note: 'Tonight’s attempt is under way. Finish it or give it up; it is spent when the night ends, however it ends.' };
  }
  if (s) {
    const whose = c.run.day > 0 ? `from ${dateLine(c.run.day)} ` : '';
    return {
      detail: spent ? num(p.daily.score) : 'Open',
      tone: spent ? 'tint' : undefined,
      note: `An unfinished night ${whose}is waiting. Finish it or give it up before tonight’s can begin.`,
    };
  }
  // ONE attempt, and every ending spends it — an overrun and a walk-away
  // as much as a dawn. It said "finish a night and it counts", which is
  // not what `bankNight` does
  return {
    detail: spent ? num(p.daily.score) : 'Open',
    tone: spent ? 'tint' : undefined,
    note: spent ? 'Spent. The route is still open: walk it again for practice.' : 'One scored attempt a day, however the night ends.',
  };
}

/**
 * WHAT IS NEXT: the one contract nearest to paying, which is what makes the
 * home page pull rather than report. A finished one comes first, because it
 * is a thing you can go and take; otherwise the furthest along.
 */
function nextContract(c: Between): string | null {
  const ids = Object.keys(CONFIG.contracts).filter((id) => !c.profile.claimed.includes(id));
  const done = ids.find((id) => contractDone(c.profile, id));
  if (done) return done;
  let best: string | null = null;
  let at = -1;
  for (const id of ids) {
    const u = (c.profile.contracts[id] ?? 0) / CONFIG.contracts[id].n;
    if (u > at) { at = u; best = id; }
  }
  return best;
}

export function tonight(c: Between): Screen {
  const p = c.profile;
  const spent = p.daily.day === c.day;
  const next = nextContract(c);
  const hero = tonightCard(c, spent);
  const daily = dailyLines(c, spent);
  const screen = betweenPage(c, { id: 'tonight', title: 'Tonight' },
    hero,
    sectionHeader({ title: 'The daily' }),
    group(
      row({
        kind: 'value',
        title: 'Scored attempt',
        subtitle: 'Everyone walks the same route today',
        detail: daily.detail,
        detailTone: daily.tone,
      }),
    ),
    footnote(daily.note),
    // THE WAY TO END A WAITING NIGHT lives here, on the home page, because
    // the map's way out no longer ends anything and a night left on the map
    // has no pause sheet to end it from. Destructive, and it asks first.
    c.suspended ? button({ text: 'Give up the night', style: 'destructive', onTap: c.onGiveUp }) : null,
    next ? sectionHeader({ title: 'Next', action: { text: 'See all', onTap: () => c.onTab('contracts') } }) : null,
    next ? group(contractRow(c, next)) : null,
  );
  screen.window = hero;
  return screen;
}

// ── W15 · Contracts ───────────────────────────────────────────────────────

/** Reminders-style: a check circle, the task, the pay in the tint, and a
 *  progress line under it. The pay is the tint because the tint is the only
 *  interactive colour and the pay is the thing you can go and take. One row
 *  of one grouped list, which is what Reminders is; they were a card each. */
function contractRow(c: Between, id: string): HTMLElement {
  const def = CONFIG.contracts[id];
  const at = c.profile.contracts[id] ?? 0;
  const done = contractDone(c.profile, id);
  const paid = c.profile.claimed.includes(id);
  return el('div', `bt-task${done ? ' bt-task--done' : ''}`,
    el('div', 'bt-task__head',
      el('span', { class: 'bt-task__check', 'aria-hidden': true }),
      el('div', 'bt-task__text',
        el('div', { class: 'bt-task__name t-body', text: def.name }),
        el('div', { class: 'bt-task__line t-footnote', text: def.line }),
      ),
      paid
        ? chip('Paid', 'neutral')
        : done
          ? button({ text: `Take ${def.pay}`, style: 'tinted', small: true, onTap: () => c.onProfile(claim(c.profile, id)) })
          : el('div', { class: 'bt-task__pay t-subhead-sb', text: `+${def.pay}` }),
    ),
    paid ? null : el('div', 'bt-task__progress',
      el('div', 'bt-task__bar', el('i', { style: `width: ${Math.round((at / def.n) * 100)}%` })),
      el('div', { class: 'bt-task__at t-caption', text: `${num(at)} of ${num(def.n)}` }),
    ),
  );
}

export function contracts(c: Between): Screen {
  const ids = Object.keys(CONFIG.contracts);
  const open = ids.filter((id) => !c.profile.claimed.includes(id));
  const paid = ids.filter((id) => c.profile.claimed.includes(id));
  return betweenPage(c, { id: 'contracts', title: 'Contracts' },
    sectionHeader({ title: `${open.length} open` }),
    group(...open.map((id) => contractRow(c, id))),
    footnote('Contracts pay in scrap and nothing else. Scrap buys what is on the collection’s shelves, never power.'),
    paid.length ? sectionHeader({ title: 'Paid' }) : null,
    paid.length ? group(...paid.map((id) => contractRow(c, id))) : null,
  );
}

// ── W21 · Settings ────────────────────────────────────────────────────────
//
// The fourth tab. A HUB the way the collection is: the pages that are about
// the PLAYER rather than the game live behind it, stats first. It exists
// because Stats stopped being one screen's worth — and because the day a
// real switch arrives (audio is still first in that queue), this is where
// it goes. No dead toggles in the meantime: a switch that switches nothing
// is furniture.

/** a segmented choice inside a group, one per line of a setting */
function choice<T extends string>(labels: string[], of: readonly T[], value: T, pick: (v: T) => void): HTMLElement {
  return el('div', 'bt-seg', segmented({ labels, selected: Math.max(0, of.indexOf(value)), onPick: (i) => pick(of[i]) }));
}

/**
 * THE GAME'S SWITCHES (2026-09-18), every one a real one: the loop, the
 * stage or the input reads it live the moment it is thrown, and
 * `meta/settings.ts` is the record. Then the hub as it was — Stats and How
 * to play — and the footnote saying where the save lives.
 */
export function settings(c: Between): Screen {
  const s = c.settings;
  const set = (patch: Partial<Settings>): void => c.onSettings({ ...s, ...patch });
  return betweenPage(c, { id: 'settings', title: 'Settings' },
    sectionHeader({ title: 'Game' }),
    group(
      row({
        kind: 'toggle', title: 'Pause when you leave',
        subtitle: 'The board pauses when the window loses focus or the tab is hidden.',
        on: s.pauseOnLeave, onToggle: (on) => set({ pauseOnLeave: on }),
      }),
      row({
        kind: 'toggle', title: 'Screen shake',
        subtitle: 'The frame kicks when a brute goes down, a blast lands, a body gets through.',
        on: s.shake, onToggle: (on) => set({ shake: on }),
      }),
    ),
    footnote('With the pause off, a board plays on while you are away. The Relief keeps a watch it holds either way.'),
    sectionHeader({ title: 'Drag' }),
    group(choice(['Light', 'Normal', 'Heavy'], DRAG_FEELS, s.drag, (drag) => set({ drag }))),
    footnote('How far the shield moves for a thumb’s travel.'),
    sectionHeader({ title: 'Frame rate' }),
    group(choice(['60 a second', 'The display’s'], FRAME_RATES, s.frameRate, (frameRate) => set({ frameRate }))),
    footnote('Sixty saves the battery. A 120 Hz display is smoother at its own rate, and spends more for it.'),
    sectionHeader({ title: 'Quality' }),
    group(choice(['Auto', 'Phone', 'Full'], QUALITIES, s.quality, (quality) => set({ quality }))),
    footnote('Auto is chosen by the screen: a phone gets a lighter shadow map. Full on a phone costs battery.'),
    sectionHeader({ title: 'More' }),
    group(
      row({
        kind: 'navigation', title: 'Stats',
        subtitle: 'The nights, the horde, where it ends',
        onTap: () => c.shell.push(() => stats(c)),
      }),
      row({
        kind: 'navigation', title: 'How to play',
        subtitle: 'The shield, the ball, and the line',
        onTap: () => c.shell.push(() => briefingSheet(c.shell)),
      }),
    ),
    footnote('Your progress lives in this browser. One scored attempt a day; practice pays nothing.'),
  );
}

// ── W17 · Stats, off Settings ─────────────────────────────────────────────

/** which bands have been played ANYWHERE — the union of every place's cards */
function playedBands(c: Between): boolean[] {
  const places = Object.keys(CONFIG.scenes) as SceneKind[];
  return CONFIG.night.bands.map((_, i) => places.some((k) => cardsFor(c.profile, k)[i]));
}

/** one of the header's four: the label ABOVE the number, as Health draws its
 *  tiles, and one secondary fact under it. Named for what it is, so it does
 *  not read as the kit's Tile component, which is a different thing */
function statTile(label: string, value: string, sub: string): HTMLElement {
  return el('div', 'bt-stat',
    el('div', { class: 'bt-stat__l t-footnote', text: label }),
    el('div', { class: 'bt-stat__n t-title-1', text: value }),
    el('div', { class: 'bt-stat__s t-caption', text: sub }),
  );
}

/**
 * THE HORDE LEDGER — the stats page's centrepiece. The lifetime count, then
 * one proportional bar split by kind in each kind's own ring colour, then a
 * legend row per kind with the same body glyph the collection draws. A
 * number is a fact; the BAR is the story — most players will find they have
 * put down a wall of walkers and a handful of brutes, which is the horde's
 * own mix read back at them.
 */
function hordeLedger(c: Between): HTMLElement {
  const p = c.profile.stats;
  const types = Object.keys(CONFIG.zombies) as ZombieType[];
  const split = types.reduce((n, t) => n + p.killsBy[t], 0);
  const R = CONFIG.render.colors;
  return el('div', 'bt-horde',
    el('div', 'bt-horde__head',
      el('div', { class: 'bt-horde__n t-title-1', text: num(p.kills) }),
      el('div', { class: 'bt-horde__l t-footnote', text: 'put down' }),
    ),
    split > 0 ? el('div', 'bt-horde__bar', ...types.map((t) => p.killsBy[t] > 0
      ? el('i', { style: `flex: ${p.killsBy[t]}; background: ${cssHex(R[t])}` })
      : null)) : null,
    ...types.map((t) => {
      const n = p.killsBy[t];
      const share = split > 0 ? ` · ${Math.round((n / split) * 100)} %` : '';
      return el('div', 'bt-horde__row',
        // the same colour the BAR wears — the ring colour is the kind's UI
        // identity, and a legend that disagrees with its own bar reads off
        el('span', { class: 'bt-body', style: `--tone: ${cssHex(R[t])}` }),
        el('span', { class: 'bt-horde__t t-body', text: t[0].toUpperCase() + t.slice(1) + 's' }),
        el('span', { class: 'bt-horde__c t-subhead', text: num(n) + share }),
      );
    }),
    footnote(split < p.kills
      ? `${num(p.breaches)} got through. Kinds are counted from your next night on.`
      : `${num(p.breaches)} got through.`),
  );
}

/** the drops CAUGHT, each drawn as itself (`dropArt`) — a catch is a save,
 *  and the same silhouette that fell in the street says which */
function dropLedger(c: Between): HTMLElement {
  const kinds = Object.keys(CONFIG.drops.kinds) as DropKind[];
  return el('div', 'bt-drops', ...kinds.map((k) => el('div', 'bt-drops__cell',
    dropArt(k),
    el('div', { class: 'bt-drops__n t-title-2', text: num(c.profile.stats.drops[k]) }),
    el('div', { class: 'bt-drops__l t-caption', text: CONFIG.drops.kinds[k].name }),
  )));
}

/**
 * YOUR NIGHTS — the last twenty scored, oldest to newest, the best lit
 * amber. A run of bars is the shape of a player getting better, and no
 * single number says that.
 */
function nightSpark(recent: number[], best: number): HTMLElement | null {
  if (recent.length < 2) return null;
  const most = Math.max(1, ...recent);
  return el('div', 'bt-spark',
    el('div', 'bt-spark__bars', ...recent.map((n) => el('i', {
      class: n === most ? 'is-best' : '',
      style: `height: ${Math.max(6, Math.round((n / most) * 100))}%`,
    }))),
    footnote(`Your last ${recent.length} nights. Amber is the best of them${most >= best ? ' — and your best ever' : ''}.`),
  );
}

/**
 * THE NIGHT DIAL — the run's ten hours as an arc, dusk on the left, morning
 * on the right, each band's stretch lit once you have played it, and the
 * deepest hour you have reached sitting in the middle like a watch face.
 * It replaced a three-row list that said the same thing without once
 * looking like a night.
 */
function nightDial(c: Between): HTMLElement {
  const played = playedBands(c);
  const bands = CONFIG.night.bands;
  const span = CONFIG.night.span;
  const cx = 150;
  const cy = 138;
  const R = 112;
  const at = (h: number): [number, number] => {
    const a = Math.PI - (Math.PI * h) / span;
    return [cx + R * Math.cos(a), cy - R * Math.sin(a)];
  };
  const arc = (h0: number, h1: number): string => {
    const [x0, y0] = at(h0);
    const [x1, y1] = at(h1);
    return `M ${x0.toFixed(1)} ${y0.toFixed(1)} A ${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
  };
  const parts: string[] = [];
  bands.forEach((b, i) => {
    parts.push(`<path class="bt-dial__arc${played[i] ? ' is-played' : ''}" d="${arc(b.from + 0.12, b.to - 0.12)}"/>`);
  });
  if (c.profile.deepest > 0) {
    const [dx, dy] = at(Math.min(span, c.profile.deepest));
    parts.push(`<circle class="bt-dial__deep" cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="5"/>`);
  }
  const dial = svg(300, parts.join(''), { viewBox: '0 0 300 150', class: 'bt-dial__svg', height: 150 });
  const centre = c.profile.deepest > 0
    ? [el('div', { class: 'bt-dial__n t-title-1', text: deepestHour(c.profile.deepest) }), el('div', { class: 'bt-dial__l t-caption', text: 'deepest so far' })]
    : [el('div', { class: 'bt-dial__n t-title-1', text: '22:00' }), el('div', { class: 'bt-dial__l t-caption', text: 'the night starts here' })];
  return el('div', 'bt-dial',
    el('div', 'bt-dial__face', dial, el('div', 'bt-dial__centre', ...centre)),
    el('div', 'bt-dial__ends',
      el('span', { class: 't-caption', text: '22:00' }),
      el('span', { class: 't-caption', text: '08:00' }),
    ),
    el('div', 'bt-dial__legend', ...bands.map((b, i) => el('span', {
      class: `bt-dial__band t-caption${played[i] ? ' is-played' : ''}`,
      text: b.name,
    }))),
  );
}

/** THE ONE CHART THAT TEACHES: where the night takes you. A player who reads
 *  nothing else on this screen should come away knowing which hour is killing
 *  them, so it is overruns per band and not a line of everything. Until there
 *  is one it is a sentence, not a box of empty axes. */
function overrunChart(c: Between): HTMLElement {
  const bars = c.profile.stats.overruns;
  const most = Math.max(1, ...bars);
  const worst = bars.indexOf(Math.max(...bars));
  const any = bars.some((n) => n > 0);
  return el('div', 'bt-chart',
    any ? el('div', 'bt-chart__bars', ...bars.map((n, i) => el('div', 'bt-chart__col',
      el('div', { class: `bt-chart__bar${i === worst && n > 0 ? ' is-worst' : ''}`, style: `height: ${Math.round((n / most) * 100)}%` }),
      el('div', { class: 'bt-chart__k t-caption', text: CONFIG.night.bands[i].name }),
      el('div', { class: 'bt-chart__v t-caption', text: String(n) }),
    ))) : null,
    footnote(any
      ? `${CONFIG.night.bands[worst].name} is where the night ends for you.`
      : 'Nothing has overrun you yet. This chart fills in as it does.'),
  );
}

/** lifetime board time as the clock would say it */
function boardTime(ticks: number): string {
  const min = Math.floor(ticks / CONFIG.sim.hz / 60);
  if (min < 1) return 'Under a minute';
  if (min < 60) return `${min} min`;
  return `${Math.floor(min / 60)} h ${min % 60} min`;
}

export function stats(c: Between): Screen {
  const p = c.profile;
  const cleared = p.stats.boards;
  const deep = p.deepest > 0 ? `Deepest ${deepestHour(p.deepest)}` : 'Nowhere yet';
  return betweenPage(c, { id: 'stats', title: 'Stats', back: 'Settings', tab: 'settings' },
    el('div', 'bt-stats',
      statTile('Nights', num(p.stats.nights), `${num(p.dawns)} reached dawn`),
      statTile('Best night', num(p.stats.best), deep),
      statTile('Boards', num(cleared), p.stats.nights ? `${(cleared / p.stats.nights).toFixed(1)} a night` : 'None yet'),
      statTile('Perfect boards', num(p.stats.perfect), 'Not one through.'),
    ),
    nightSpark(p.stats.recent, p.stats.best),
    sectionHeader({ title: 'The horde' }),
    hordeLedger(c),
    sectionHeader({ title: 'Drops caught' }),
    dropLedger(c),
    sectionHeader({ title: 'Where it ends' }),
    overrunChart(c),
    sectionHeader({ title: 'The night' }),
    nightDial(c),
    sectionHeader({ title: 'The long haul' }),
    group(
      row({ kind: 'value', title: 'Time on the boards', detail: boardTime(p.stats.ticks) }),
      row({ kind: 'value', title: 'Days you showed up', detail: p.stats.days > 0 ? num(p.stats.days) : '—' }),
      p.stats.firstDay > 0 ? row({ kind: 'value', title: 'Surviving since', detail: dateLine(p.stats.firstDay) }) : null,
      row({ kind: 'value', title: 'Hits landed', detail: num(p.stats.hits) }),
      row({ kind: 'value', title: 'Balls lost', detail: num(p.stats.ballsLost) }),
      row({ kind: 'value', title: 'Nests cleared', detail: num(p.nests) }),
    ),
  );
}

/** hours past dusk as the clock reads it — the same as `format.deepest`
 *  without the dash, because the tile says "Nowhere yet" in words */
function deepestHour(pastDusk: number): string {
  const h = (CONFIG.night.from + pastDusk) % 24;
  return `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
}

// ── the tab bar's four ────────────────────────────────────────────────────

export function tabScreen(id: TabId, c: Between): Screen {
  if (id === 'collection') return collection(c, [collection]);
  if (id === 'contracts') return contracts(c);
  if (id === 'settings') return settings(c);
  return tonight(c);
}
