// THE CONTRACT ROWS — one row shape for a standing contract, a daily and a
// row's feat, and the sections built from them that more than one screen
// draws (2026-09-21): the day's three on Tonight and on the Contracts tab,
// a place's contracts on its page, a row's on its page.
//
// A LEAF on purpose: the tab itself lives in `between.ts`, which can reach
// the item pages to open a feat's row; this module reaches nothing above
// the kit, so a page may import it without a circle.
//
// Reminders-style, as the design drew W15: a check circle, the task, the
// pay in the tint, a progress line under it. The pay is the tint because
// the tint is the only interactive colour and the pay is the thing you can
// go and take; a done row's button is the tint for the same reason.

import { CONFIG, CONTRACT_IDS, PLACES, type ContractDef, type SceneKind } from '../../config.ts';
import { claim, contractDone, contractShown, contractsReady } from '../../meta/profile.ts';
import { claimDaily, dailiesReady, dailyAt, dailyDone, dailyIds, dailyKept, streakBonus, streakToday } from '../../meta/dailies.ts';
import { el } from '../el.ts';
import { bareName, num } from '../format.ts';
import { button, chip, footnote, group, scrap, sectionHeader, type TabId } from '../kit/index.ts';
import type { Between } from './between-shell.ts';

/** the pieces every task row is drawn from */
interface Task {
  name: string;
  line: string;
  at: number;
  n: number;
  done: boolean;
  /** what sits at the right: the pay, a Take button, a Paid chip */
  tail: Node | null;
  /** a tappable row (a feat opens its row's page) */
  onTap?: (() => void) | undefined;
  /** a paid row keeps no progress line */
  paid?: boolean | undefined;
}

function taskRow(t: Task): HTMLElement {
  const root = el(t.onTap ? 'button' : 'div', {
    class: `bt-task${t.done ? ' bt-task--done' : ''}${t.onTap ? ' bt-task--tap' : ''}`,
    ...(t.onTap ? { type: 'button', onclick: t.onTap } : {}),
  },
    el('div', 'bt-task__head',
      el('span', { class: 'bt-task__check', 'aria-hidden': true }),
      el('div', 'bt-task__text',
        el('div', { class: 'bt-task__name t-body', text: t.name }),
        el('div', { class: 'bt-task__line t-footnote', text: t.line }),
      ),
      t.tail,
      t.onTap ? el('span', { class: 'k-row__chevron', 'aria-hidden': true }) : null,
    ),
    t.paid ? null : el('div', 'bt-task__progress',
      el('div', 'bt-task__bar', el('i', { style: `width: ${Math.round((Math.min(t.at, t.n) / Math.max(1, t.n)) * 100)}%` })),
      el('div', { class: 'bt-task__at t-caption', text: `${num(Math.min(t.at, t.n))} of ${num(t.n)}` }),
    ),
  );
  return root;
}

/** the tail of a contract: what it pays, the button to take it, or Paid */
function payTail(pay: number, done: boolean, paid: boolean, take: () => void, extra = 0): Node {
  if (paid) return chip('Paid', 'neutral');
  if (done) {
    return button({
      text: extra > 0 ? `Take ${num(pay)} +${num(extra)}` : `Take ${num(pay)}`,
      label: el('span', null, 'Take ', scrap(pay), extra > 0 ? ' ' : null, extra > 0 ? scrap(extra, { sign: '+' }) : null),
      style: 'tinted', small: true, onTap: take,
    });
  }
  return el('div', 'bt-task__pay t-subhead-sb', scrap(pay, { sign: '+' }));
}

/**
 * WHERE THE MISSING SCRAP WOULD COME FROM — under a price the player cannot
 * meet (2026-09-21). Something already done and not taken comes first,
 * because it is one tap away; else the contract or daily furthest along,
 * with how far it has to go and what it pays. One sentence, and it names a
 * place to go.
 */
export function nearestPay(c: Between, gap: number): string {
  const p = c.profile;
  const waiting = contractsReady(p).reduce((s, id) => s + CONFIG.contracts[id].pay, 0)
    + dailiesReady(p).reduce((s, id) => s + CONFIG.dailies[id].pay, 0);
  if (waiting > 0) return `${num(gap)} more. ${num(waiting)} scrap is waiting on Contracts.`;
  let best: { name: string; left: number; pay: number; u: number } | null = null;
  const offer = (name: string, at: number, n: number, pay: number): void => {
    const u = at / n;
    if (!best || u > best.u) best = { name, left: n - at, pay, u };
  };
  for (const id of CONTRACT_IDS) {
    if (!contractShown(p, id) || contractDone(p, id) || p.claimed.includes(id)) continue;
    offer(CONFIG.contracts[id].name, p.contracts[id] ?? 0, CONFIG.contracts[id].n, CONFIG.contracts[id].pay);
  }
  for (const id of dailyIds(p)) {
    if (dailyDone(p, id) || p.daily.claimed.includes(id)) continue;
    offer(CONFIG.dailies[id].name, dailyAt(p, id), CONFIG.dailies[id].n, CONFIG.dailies[id].pay);
  }
  if (!best) return `${num(gap)} more to go.`;
  const b: { name: string; left: number; pay: number } = best;
  return `${num(gap)} more. Nearest: ${b.name}, ${num(b.left)} to go for ${num(b.pay)} scrap.`;
}

/** a standing contract. `stack` is the pushed page's trail, when the row
 *  is on one, so a claim redraws the page and the tab under it */
export function contractRow(c: Between, id: string, stack?: Parameters<Between['onProfile']>[1]): HTMLElement {
  const def = CONFIG.contracts[id];
  const at = c.profile.contracts[id] ?? 0;
  const done = contractDone(c.profile, id);
  const paid = c.profile.claimed.includes(id);
  // …and a contract that pays balls says which, under its line
  const balls = def.balls && def.of?.ball ? ` Pays ${def.balls} ${bareName(CONFIG.balls[def.of.ball].name).replace(/ ball$/, '')} balls too.` : '';
  return taskRow({
    name: def.name, line: `${def.line}${balls}`, at, n: def.n, done, paid,
    tail: payTail(def.pay, done, paid, () => c.onProfile(claim(c.profile, id), stack)),
  });
}

/** one of the day's three. The first taken today carries the streak's
 *  bonus, and the button says so. */
export function dailyRow(c: Between, id: string): HTMLElement {
  const def = CONFIG.dailies[id];
  const done = dailyDone(c.profile, id);
  const paid = c.profile.daily.claimed.includes(id);
  const bonus = c.profile.daily.claimed.length === 0 ? streakBonus(c.profile) : 0;
  return taskRow({
    name: def.name, line: def.line, at: dailyAt(c.profile, id), n: def.n, done, paid,
    tail: payTail(def.pay, done, paid, () => c.onProfile(claimDaily(c.profile, id)), bonus),
  });
}

/** a row's feat, listed among the contracts: the same row, no pay, and it
 *  opens the row's page. A hidden row is named by its table alone. */
export function featRow(name: string, line: string, at: number, n: number, onTap: () => void): HTMLElement {
  return taskRow({ name, line, at, n, done: at >= n, tail: null, onTap });
}

// ── the sections more than one screen draws ───────────────────────────────

/**
 * TODAY: the three, the streak beside the header, and the one line that
 * says how it works. On Tonight it is the home page's pull — the section
 * that used to carry the contract nearest to paying — and on the tab it
 * leads. `seeAll` is Tonight's way to the tab.
 */
export function todaySection(c: Between, seeAll: boolean): (Node | null)[] {
  const ids = dailyIds(c.profile);
  if (!ids.length) return [];
  const streak = streakToday(c.profile);
  const kept = dailyKept(c.profile);
  // the streak rides the header as a chip: gold once today is kept, quiet
  // while yesterday's is still there to keep. The header is the kit's, with
  // its title and the chip held together on the left
  const head = el('div', 'k-sec',
    el('div', 'bt-sec__lead',
      el('div', { class: 'k-sec__title t-section', text: 'Today' }),
      streak > 0 ? chip(`Day ${streak}`, kept ? 'gold' : 'neutral') : null,
    ),
    seeAll ? el('button', { class: 'k-sec__action t-subhead', type: 'button', text: 'All contracts', onclick: () => c.onTab('contracts') }) : null,
  );
  return [
    head,
    group(...ids.map((id) => dailyRow(c, id))),
    footnote(streak > 1
      ? `Three new at midnight. Finish one to keep the streak; the first you take pays ${num(CONFIG.daily.bonus)} a day extra, up to a week.`
      : 'Three new at midnight. Finish one a day to build a streak, and the first you take each day pays extra.'),
  ];
}

/** the OPEN standing contracts that pass a filter — shown and unpaid, done
 *  ones first because a done one is a thing to take */
export function contractsWhere(c: Between, keep: (def: ContractDef, id: string) => boolean): string[] {
  const ids = CONTRACT_IDS.filter((id) => contractShown(c.profile, id) && !c.profile.claimed.includes(id) && keep(CONFIG.contracts[id], id));
  return [...ids.filter((id) => contractDone(c.profile, id)), ...ids.filter((id) => !contractDone(c.profile, id))];
}

/** a place's contracts, for its page — or nothing, when it has none open */
export function placeContracts(c: Between, place: SceneKind, stack?: Parameters<Between['onProfile']>[1]): (Node | null)[] {
  const ids = contractsWhere(c, (d) => d.of?.place === place);
  if (!ids.length) return [];
  return [sectionHeader({ title: 'Contracts here' }), group(...ids.map((id) => contractRow(c, id, stack)))];
}

/** a row's contracts, for its page: the ones written against this ball,
 *  shield or survivor, once it is yours */
export function rowContracts(c: Between, of: { ball?: string; paddle?: string; survivor?: string }, stack?: Parameters<Between['onProfile']>[1]): (Node | null)[] {
  const ids = contractsWhere(c, (d) => (of.ball !== undefined && d.of?.ball === of.ball)
    || (of.paddle !== undefined && d.of?.paddle === of.paddle)
    || (of.survivor !== undefined && d.of?.survivor === of.survivor));
  if (!ids.length) return [];
  return [sectionHeader({ title: 'Contracts with it' }), group(...ids.map((id) => contractRow(c, id, stack)))];
}

/** the group a contract is listed under on the tab, in the order the tab
 *  reads them: the night, the horde, each place, your kit, the collection */
export function groupOf(def: ContractDef): string {
  return def.group === 'place' && def.of?.place ? CONFIG.scenes[def.of.place].name : GROUP_TITLES[def.group];
}
const GROUP_TITLES: Record<ContractDef['group'], string> = {
  night: 'The night', horde: 'The horde', place: 'Places', kit: 'Your kit', collection: 'The collection',
};
export const GROUP_ORDER = (): string[] => ['The night', 'The horde', ...PLACES.map((k) => CONFIG.scenes[k].name), 'Your kit', 'The collection'];

/** the tabs with something to take on them — the tab bar's dots */
export const tabDots = (c: Between): TabId[] =>
  contractsReady(c.profile).length + dailiesReady(c.profile).length > 0 ? ['contracts'] : [];
