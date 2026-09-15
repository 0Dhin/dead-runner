// The screens a run puts up around the board: the title, W9 the pause sheet,
// and the two endings — W10 Overrun and W11 Dawn (docs/ui.md, plan §8 P5).
//
// The design asks all three of these to sit on a CAPTURE of where they
// happened. They sit on something better: the board itself, through a scrim.
// W10 is on the street that overran you and W11 is on the morning you reached,
// live, because the renderer is still running under the shell — a stored PNG
// would be a worse picture of the same thing and a row in `ASSETS.md`.
//
// The two endings differ by what they list and in which order, so they stay a
// TABLE. What they must never share is red: W10 spends it exactly twice and
// W11 does not spend it at all.
//
// AN ENDING LEADS HOME. Both used to drop the player straight into board one
// of a new night — no Tonight, no loadout, and no sign that the day's scored
// attempt was now spent. The primary opens the loadout over Tonight and the
// plain button under it is Home, which is the design's own pair.

import { CONFIG } from '../../config.ts';
import type { Run } from '../../meta/run.ts';
import type { Sim } from '../../sim/sim.ts';
import { el } from '../el.ts';
import { hhmm, num } from '../format.ts';
import { button, footnote, group, row, sectionHeader } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { briefingSheet, startScreen } from './start.ts';
import './run.css';

export type RunScreenId = 'title' | 'pause' | 'cleared' | 'over' | 'dawn';

/** what a screen around the board is drawn from: the board that just ended,
 *  the night it ended in, and whether today's scored attempt is already gone */
export interface View {
  sim: Sim;
  run: Run;
  spent: boolean;
}

export interface RunActions {
  onPlay(): void;
  onResume(): void;
  /** the night is over and the player wants another: the loadout, over Tonight */
  onRestart(): void;
  /** …or just Tonight */
  onHome(): void;
  /** the board is over and answered — on to the map */
  onNext(): void;
  /** end the night from the pause sheet, banking what was earned */
  onLeave(): void;
}

function centred(...kids: (Node | null)[]): HTMLElement {
  return el('div', 'run', el('div', 'run__card', ...kids));
}

function stars(n: number): HTMLElement {
  return el('div', 'run__stars',
    el('span', { class: 'run__stars-on', text: '★'.repeat(n) }),
    el('span', { class: 'run__stars-off', text: '★'.repeat(3 - n) }),
  );
}

/** how far into the night you got, as the clock — because the clock IS the
 *  run's structure, and "reached 04:40" is the feat a place unlocks on */
const reached = (run: Run): string => hhmm(run.path.length ? run.path[run.path.length - 1].hour : CONFIG.night.from);

/** the road walked, one row a board, with the stars it was cleared for */
function route(run: Run): HTMLElement {
  return group(...run.path.map((node, i) => row({
    kind: 'value',
    title: CONFIG.night.types[node.type].label,
    subtitle: `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}`,
    detail: run.stars[i] > 0 ? stars(run.stars[i]) : undefined,
  })));
}

/** what the night is handing over, or taking away */
function ledger(items: [string, string][]): HTMLElement {
  return group(...items.map(([title, detail]) => row({ kind: 'value', title, detail })));
}

/** The foot of an ending: the one Filled action and Home under it. Pinned
 *  to the bottom, where a thumb is, rather than wherever the lists ended. */
function endingFoot(v: View, a: RunActions): HTMLElement {
  if (v.run.practice) {
    return el('div', 'run__foot', button({ text: 'Done', style: 'filled', role: 'primary', onTap: () => a.onRestart() }));
  }
  return el('div', 'run__foot',
    // the scored attempt is spent by any ending, so another go at tonight's
    // route is practice against yourself — and the button says so
    button({ text: v.spent ? 'Walk it again' : 'Another night', style: 'filled', role: 'primary', onTap: () => a.onRestart() }),
    button({ text: 'Home', style: 'plain', role: 'secondary', onTap: () => a.onHome() }),
  );
}

// ── W10 · Overrun ─────────────────────────────────────────────────────────

function overrun(v: View, best: number, a: RunActions): Screen {
  const { run } = v;
  // Walking away is not being overrun. Both end the night early and both keep
  // the scrap, but only one of them is a loss, and only a loss gets the red.
  const lost = run.outcome === 'overrun';
  return {
    id: 'over',
    // the street that overran you is the picture, and it is a night one
    chrome: { scrim: 0.6 },
    body: el('div', 'run run--result',
      el('div', 'run__scroll',
        el('div', `run__result${lost ? ' run__result--lost' : ''}`,
          // RED, ONCE
          el('h1', { class: 'run__title t-large-title', text: lost ? 'Overrun' : 'You walked away' }),
          el('p', { class: 'run__line t-subhead', text: `${CONFIG.scenes[run.node.scene].name} · ${hhmm(run.node.hour)}` }),

          // what you KEEP comes before what you lost. That order is the screen
          sectionHeader({ title: 'You keep' }),
          ledger([
            ['Scrap banked', num(run.scrap)],
            ['Reached', reached(run)],
            ['Boards survived', `${run.totals.boards} of ${run.length}`],
            ['Best night', num(best)],
          ]),
          // RED, TWICE — and that is the budget spent
          sectionHeader({ title: lost ? 'You lost' : 'You left behind', tone: lost ? 'danger' : undefined }),
          ledger([
            ['Score', num(run.score)],
            ['Perks held', run.perks.length ? run.perks.map((id) => CONFIG.perks[id].name).join(', ') : 'None'],
          ]),
        ),
      ),
      endingFoot(v, a),
    ),
  };
}

// ── W11 · Dawn ────────────────────────────────────────────────────────────

function dawn(v: View, best: number, a: RunActions): Screen {
  const { run } = v;
  const earned = run.stars.reduce((s, n) => s + n, 0);
  return {
    id: 'dawn',
    // the morning is the brightest picture the game has, and v3's scrims run
    // darker than Apple's for exactly this reason: the text sits on the road
    chrome: { scrim: 0.66 },
    body: el('div', 'run run--result',
      el('div', 'run__scroll',
        el('div', 'run__result',
          // the score and the stars sit ON the morning, above everything else
          el('div', { class: 'run__eyebrow t-section', text: 'You made it to' }),
          el('h1', { class: 'run__title t-large-title', text: 'Dawn' }),
          el('div', { class: 'run__score t-title-1', text: num(run.score) }),
          el('div', { class: 'run__stars run__stars--big' },
            el('span', { class: 'run__stars-on', text: `★ ${earned}` }),
            el('span', { class: 'run__stars-off', text: ` / ${run.length * 3}` }),
          ),

          // the two lists that are MEMORY: where you went, and what it gave
          sectionHeader({ title: 'The road you walked' }),
          route(run),
          sectionHeader({ title: 'What outlives it' }),
          ledger([
            ['Scrap banked', num(run.scrap)],
            ['Put down', num(run.totals.kills)],
            ['Time on the boards', `${Math.round(run.totals.ticks / CONFIG.sim.hz / 60)} min`],
            ['Best night', num(best)],
          ]),
        ),
      ),
      endingFoot(v, a),
    ),
  };
}

// ── the board cleared, between the board and the map ──────────────────────

function cleared(v: View, a: RunActions): Screen {
  const { sim, run } = v;
  return {
    id: 'cleared',
    chrome: { scrim: 0.55 },
    body: centred(
      el('h1', { class: 'run__title t-large-title', text: `${sim.encounter.name} cleared` }),
      stars(sim.stars),
      el('p', { class: 'run__line t-subhead', text: `${num(sim.score)} pts · ${sim.stats.kills} put down` }),
      button({
        text: run.practice ? 'Done' : run.owed ? 'Take stock' : 'The road on',
        style: 'filled', role: 'primary', onTap: () => a.onNext(),
      }),
    ),
  };
}

// ── W9 · Paused ───────────────────────────────────────────────────────────

/** The board stays visible through the material: the game is never gone. It
 *  is reached by tapping the top edge — the design took the pause button off
 *  the HUD, so nothing competes with the ball (docs/ui.md).
 *
 *  TWO ACTIONS, not three. Resume is the Filled one and Leave is Gray. The
 *  design's third, Abandon, keeps the run alive to come back to and ends it
 *  otherwise; without a run that can be resumed it was a button whose only
 *  effect was to throw your scrap away, so it is gone until there is a run to
 *  keep. Leaving says what it costs, because on a phone the footnote under a
 *  Gray button is where a consequence is read. The design's three switches
 *  wait on something to switch — audio is the first of them and there is
 *  none yet. */
function paused(v: View, a: RunActions): Screen {
  const { sim, run } = v;
  const held = run.perks.map((id) => CONFIG.perks[id].name);
  return {
    id: 'pause',
    chrome: { sheet: true, scrim: 0.35 },
    body: el('div', 'run__sheet',
      el('div', 'run__sheet-head',
        el('h2', { class: 'run__title t-title-2', text: 'Paused' }),
        el('div', { class: 'run__line t-footnote', text: `${sim.encounter.name} · board ${run.depth + 1} of ${run.length} · ${hhmm(sim.encounter.hour)}` }),
      ),
      group(
        row({ kind: 'value', title: 'Score', detail: num(sim.score) }),
        row({ kind: 'value', title: 'Lives', detail: String(sim.lives) }),
        row({ kind: 'value', title: 'Shield', detail: `${sim.shield} of ${sim.maxShield} pips`, detailTone: sim.shield > 0 ? 'state' : undefined }),
        row({ kind: 'value', title: 'Scrap banked', detail: num(run.scrap) }),
        held.length ? row({ kind: 'value', title: 'Holding', detail: held.join(' · '), detailTone: 'perk' }) : null,
      ),
      button({ text: 'Resume', style: 'filled', role: 'primary', onTap: () => a.onResume() }),
      run.practice
        ? button({ text: 'Stop practising', style: 'gray', role: 'secondary', onTap: () => a.onLeave() })
        : button({ text: 'Leave the night', style: 'gray', role: 'secondary', onTap: () => a.onLeave() }),
      run.practice
        ? null
        : footnote('Leaving ends the night and spends today’s attempt. Scrap is kept; perks are not.'),
    ),
  };
}

// ── the stack ─────────────────────────────────────────────────────────────

function build(id: RunScreenId, v: View, best: number, a: RunActions, shell: Shell): Screen {
  // the title is the start menu now: S1 or S2 by whether anything is earned
  if (id === 'title') {
    return startScreen({
      sim: v.sim,
      best,
      onPlay: () => a.onPlay(),
      onHowToPlay: () => shell.push(() => briefingSheet(shell)),
    });
  }
  if (id === 'pause') return paused(v, a);
  if (id === 'cleared') return cleared(v, a);
  if (id === 'over') return overrun(v, best, a);
  return dawn(v, best, a);
}

export interface RunScreens {
  /** null uncovers the board */
  show(id: RunScreenId | null, v: View): void;
  current(): RunScreenId | null;
  /** the board is hidden: the renderer has nothing to do */
  covered(): boolean;
}

export function createRunScreens(shell: Shell, a: RunActions, best: () => number): RunScreens {
  return {
    show(id, v) {
      if (id === null) shell.clear();
      else shell.replace(() => build(id, v, best(), a, shell));
    },
    current: () => shell.top() as RunScreenId | null,
    covered: () => shell.covered(),
  };
}
