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

import { CONFIG } from '../../config.ts';
import { cardsFor, claim, contractDone } from '../../meta/profile.ts';
import type { SceneKind } from '../../config.ts';
import { el } from '../el.ts';
import { hhmm, num } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader, type TabId } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { collection, practice } from './collection.ts';
import type { Between } from './between-ctx.ts';
import './between.css';

// ── W2 · Tonight ──────────────────────────────────────────────────────────

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** 20260915 → "15 September". The night is the date's, so the date is what
 *  says whose night it is. */
function dateLine(day: number): string {
  if (day <= 0) return 'Tonight';
  return `${day % 100} ${MONTHS[Math.floor(day / 100) % 100 - 1] ?? ''}`.trim();
}

/** The hero card. App Store Today style: the night on the capture of itself —
 *  which here is the live board under the page, dressed for tonight's first
 *  node, so it is the street you are about to walk rather than a picture. */
function tonightCard(c: Between): HTMLElement {
  const first = c.run.night.nodes[c.run.night.start];
  const forks = c.run.night.layers.filter((l) => l.length > 1).length;
  return el('div', 'bt-hero',
    // the DATE, in tracked caps: Apple's Today page, and the one line on this
    // card that the screen's own title does not already say
    el('div', { class: 'bt-hero__eyebrow t-section', text: dateLine(c.day) }),
    el('h2', { class: 'bt-hero__name t-title-1', text: CONFIG.scenes[first.scene].name }),
    el('p', {
      class: 'bt-hero__line t-subhead',
      text: `${c.run.length} boards from ${hhmm(CONFIG.night.from)} to dawn, ${forks} forks on the way.`,
    }),
    button({ text: 'Into the night', style: 'filled', role: 'primary', onTap: c.onPlay }),
  );
}

export function tonight(c: Between): Screen {
  const p = c.profile;
  const today = c.day;
  const spent = p.daily.day === today;
  return page('tonight', 'Tonight', c,
    tonightCard(c),
    sectionHeader({ title: 'The daily' }),
    group(
      row({
        kind: 'value',
        title: 'Tonight’s run',
        subtitle: 'Everyone walks the same route today',
        detail: spent ? num(p.daily.score) : 'Unplayed',
        detailTone: spent ? 'tint' : undefined,
      }),
      row({ kind: 'value', title: 'Scored attempt', detail: spent ? 'Spent' : 'Open' }),
    ),
    footnote(spent
      ? 'The scored attempt is spent; the night is not. Walk it again for practice.'
      : 'One scored attempt a day. Finish a night and it counts.'),
    sectionHeader({ title: 'Banked' }),
    group(
      row({ kind: 'value', title: 'Scrap', detail: num(p.scrap), detailTone: 'tint' }),
      row({ kind: 'value', title: 'Best night', detail: num(p.stats.best) }),
      row({ kind: 'value', title: 'Nights walked', detail: num(p.stats.nights) }),
      row({ kind: 'value', title: 'Deepest', detail: p.deepest > 0 ? hhmm(CONFIG.night.from + p.deepest) : '—' }),
    ),
  );
}

// ── W15 · Contracts ───────────────────────────────────────────────────────

/** Reminders-style: a check circle, the task, the pay in the tint, and a
 *  progress line under it. The pay is the tint because the tint is the only
 *  interactive colour and the pay is the thing you can go and take. */
function contractRow(c: Between, id: string): HTMLElement {
  const def = CONFIG.contracts[id];
  const at = c.profile.contracts[id] ?? 0;
  const done = contractDone(c.profile, id);
  const paid = c.profile.claimed.includes(id);
  const node = el('div', `bt-task${done ? ' bt-task--done' : ''}`,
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
          : el('div', { class: 'bt-task__pay t-subhead-sb', text: `${def.pay}` }),
    ),
    el('div', 'bt-task__bar', el('i', { style: `width: ${Math.round((at / def.n) * 100)}%` })),
    el('div', { class: 'bt-task__at t-caption', text: `${num(at)} / ${num(def.n)}` }),
  );
  return node;
}

export function contracts(c: Between): Screen {
  const ids = Object.keys(CONFIG.contracts);
  const open = ids.filter((id) => !c.profile.claimed.includes(id));
  const paid = ids.filter((id) => c.profile.claimed.includes(id));
  return page('contracts', 'Contracts', c,
    sectionHeader({ title: `${open.length} open` }),
    el('div', 'bt-tasks', ...open.map((id) => contractRow(c, id))),
    footnote('Contracts pay in scrap and nothing else. Scrap buys rows in the collection, never power.'),
    paid.length ? sectionHeader({ title: 'Paid' }) : null,
    paid.length ? el('div', 'bt-tasks', ...paid.map((id) => contractRow(c, id))) : null,
  );
}

// ── W17 · Stats ───────────────────────────────────────────────────────────

/** which bands have been played ANYWHERE — the union of every place's cards */
function playedBands(c: Between): boolean[] {
  const places = Object.keys(CONFIG.scenes) as SceneKind[];
  return CONFIG.night.bands.map((_, i) => places.some((k) => cardsFor(c.profile, k)[i]));
}

function tile(label: string, value: string): HTMLElement {
  return el('div', 'bt-stat',
    el('div', { class: 'bt-stat__n t-title-1', text: value }),
    el('div', { class: 'bt-stat__l t-caption', text: label }),
  );
}

/** THE ONE CHART THAT TEACHES: where the night takes you. A player who reads
 *  nothing else on this screen should come away knowing which hour is killing
 *  them, so it is overruns per band and not a line of everything. */
function overrunChart(c: Between): HTMLElement {
  const bars = c.profile.stats.overruns;
  const most = Math.max(1, ...bars);
  const worst = bars.indexOf(Math.max(...bars));
  const any = bars.some((n) => n > 0);
  return el('div', 'bt-chart',
    el('div', 'bt-chart__bars', ...bars.map((n, i) => el('div', 'bt-chart__col',
      el('div', { class: `bt-chart__bar${any && i === worst && n > 0 ? ' is-worst' : ''}`, style: `height: ${Math.round((n / most) * 100)}%` }),
      el('div', { class: 'bt-chart__k t-caption', text: CONFIG.night.bands[i].name }),
      el('div', { class: 'bt-chart__v t-caption', text: String(n) }),
    ))),
    footnote(any
      ? `The ${CONFIG.night.bands[worst].name.toLowerCase()} is where the night ends for you.`
      : 'Nothing has overrun you yet. This chart fills in as it does.'),
  );
}

export function stats(c: Between): Screen {
  const p = c.profile;
  const cleared = p.stats.boards;
  return page('stats', 'Stats', c,
    el('div', 'bt-stats',
      tile('Nights', num(p.stats.nights)),
      tile('Boards', num(cleared)),
      tile('Bodies', num(p.stats.kills)),
      tile('Dawns', num(p.dawns)),
    ),
    sectionHeader({ title: 'Where it ends' }),
    overrunChart(c),
    sectionHeader({ title: 'The record' }),
    group(
      row({ kind: 'value', title: 'Best night', detail: num(p.stats.best) }),
      row({ kind: 'value', title: 'Deepest reached', detail: p.deepest > 0 ? hhmm(CONFIG.night.from + p.deepest) : '—' }),
      row({ kind: 'value', title: 'Breaches', detail: num(p.stats.breaches) }),
      row({ kind: 'value', title: 'Boards a night', detail: p.stats.nights ? (cleared / p.stats.nights).toFixed(1) : '—' }),
    ),
    // the second list is MEMORY too: where you have been, by hour. A seed
    // number was here and it is a debug value wearing a list's clothes
    sectionHeader({ title: 'Hours you have played' }),
    group(...CONFIG.night.bands.map((band, i) => row({
      kind: 'value',
      title: band.name,
      subtitle: `${hhmm(CONFIG.night.from + band.from)} – ${hhmm((CONFIG.night.from + band.to) % 24)}`,
      detail: playedBands(c)[i] ? 'Played' : 'Not yet',
      detailTone: playedBands(c)[i] ? 'gold' : undefined,
      dim: !playedBands(c)[i],
    }))),
  );
}

// ── the tab bar's four ────────────────────────────────────────────────────

/** Every tab screen is the same page with a different body: a large title, a
 *  tab bar the shell draws, and content that scrolls under it. */
export function page(id: string, title: string, c: Between, ...body: (Node | null)[]): Screen {
  return {
    id,
    chrome: {
      nav: { title, kind: 'large' },
      tabs: { active: id as TabId, onPick: c.onTab },
      scrim: 0.82,
    },
    body: el('div', 'bt', ...body),
  };
}

export function tabScreen(id: TabId, c: Between): Screen {
  if (id === 'collection') return collection(c);
  if (id === 'contracts') return contracts(c);
  if (id === 'stats') return stats(c);
  return tonight(c);
}

export { practice };
