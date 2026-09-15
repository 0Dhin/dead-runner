// THE BETWEEN-NIGHT SCREENS — W2 Tonight, W15 Contracts and W17 Stats, and
// the tab bar all four of them hang off (docs/ui.md, plan §8 P7).
//
// These are the only screens in the game that carry a tab bar. There is none
// inside a run: nothing may compete with the ball. Each is a PAGE with a
// large title and a back chevron's worth of hierarchy above it, which is the
// Apple habit v3 leans on hardest — type carries it, and nothing here is
// outlined.
//
// The four tabs are one screen each and they all read the same context, so
// the router at the bottom is the only thing that knows there are four.

import { CONFIG, type SceneKind } from '../../config.ts';
import { cardsFor, claim, contractDone } from '../../meta/profile.ts';
import { el } from '../el.ts';
import { num, routeLine } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, type TabId } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { collection } from './collection.ts';
import { bandList, betweenPage, type Between } from './between-shell.ts';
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
 */
function tonightCard(c: Between, spent: boolean): HTMLElement {
  const first = c.run.night.nodes[c.run.night.start];
  const forks = c.run.night.layers.filter((l) => l.length > 1).length;
  const p = c.profile;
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
  const screen = betweenPage(c, { id: 'tonight', title: 'Tonight' },
    hero,
    sectionHeader({ title: 'The daily' }),
    group(
      row({
        kind: 'value',
        title: 'Scored attempt',
        subtitle: 'Everyone walks the same route today',
        detail: spent ? num(p.daily.score) : 'Open',
        detailTone: spent ? 'tint' : undefined,
      }),
    ),
    // ONE attempt, and every ending spends it — an overrun and a walk-away
    // as much as a dawn. It said "finish a night and it counts", which is
    // not what `bankNight` does
    footnote(spent
      ? 'Spent. The route is still open: walk it again for practice.'
      : 'One scored attempt a day, however the night ends.'),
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

// ── W17 · Stats ───────────────────────────────────────────────────────────

/** which bands have been played ANYWHERE — the union of every place's cards */
function playedBands(c: Between): boolean[] {
  const places = Object.keys(CONFIG.scenes) as SceneKind[];
  return CONFIG.night.bands.map((_, i) => places.some((k) => cardsFor(c.profile, k)[i]));
}

/** one of W17's four: the label ABOVE the number, as Health draws its tiles,
 *  and one secondary fact under it. Named for what it is, so it does not
 *  read as the kit's Tile component, which is a different thing entirely */
function statTile(label: string, value: string, sub: string): HTMLElement {
  return el('div', 'bt-stat',
    el('div', { class: 'bt-stat__l t-footnote', text: label }),
    el('div', { class: 'bt-stat__n t-title-1', text: value }),
    el('div', { class: 'bt-stat__s t-caption', text: sub }),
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

export function stats(c: Between): Screen {
  const p = c.profile;
  const cleared = p.stats.boards;
  const played = playedBands(c);
  const deep = p.deepest > 0 ? `Deepest ${deepestHour(p.deepest)}` : 'Nowhere yet';
  return betweenPage(c, { id: 'stats', title: 'Stats' },
    el('div', 'bt-stats',
      statTile('Nights', num(p.stats.nights), `${num(p.dawns)} reached dawn`),
      statTile('Boards', num(cleared), p.stats.nights ? `${(cleared / p.stats.nights).toFixed(1)} a night` : 'None yet'),
      statTile('Put down', num(p.stats.kills), `${num(p.stats.breaches)} got through`),
      statTile('Best night', num(p.stats.best), deep),
    ),
    sectionHeader({ title: 'Where it ends' }),
    overrunChart(c),
    // the second list is MEMORY too: where you have been, by hour. A seed
    // number was here and it is a debug value wearing a list's clothes
    sectionHeader({ title: 'Hours you have played' }),
    bandList(played, 'Played'),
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
  if (id === 'collection') return collection(c);
  if (id === 'contracts') return contracts(c);
  if (id === 'stats') return stats(c);
  return tonight(c);
}
