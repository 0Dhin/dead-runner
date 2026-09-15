// The five screens a run puts up: the title, the pause sheet, and the three
// results. Built from the kit, mounted on the shell.
//
// The three results differ by four things — the title, whether stars show,
// the line under them, and what the button says — so they are a TABLE, the
// same as a zombie or a ball. Adding "you reached dawn" is adding a row.
//
// These are the v3 flow's placeholders: S1 replaces the title (P3), and
// W9/W10/W11 replace the pause and the results (P5). What is already true is
// that every pixel here comes from the kit.

import { CONFIG } from '../../config.ts';
import type { Sim } from '../../sim/sim.ts';
import { el } from '../el.ts';
import { button, chip, group, logotype, row } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import './run.css';

export type RunScreenId = 'title' | 'pause' | 'cleared' | 'over' | 'won';

export interface RunActions {
  onPlay(): void;
  onResume(): void;
  onRestart(): void;
  onNext(): void;
}

interface Result {
  title(sim: Sim): string;
  stars: boolean;
  line(sim: Sim, best: number): string;
  label(sim: Sim): string;
  act(a: RunActions): void;
}

const RESULTS: Record<'cleared' | 'over' | 'won', Result> = {
  cleared: {
    title: (sim) => `${sim.encounter.name} cleared`,
    stars: true,
    line: (sim) => `${sim.stats.kills} down · ${sim.score} pts`,
    // the last board of the run finishes it rather than leading anywhere
    label: (sim) => (sim.encounterIndex + 1 >= CONFIG.run.encounters.length ? 'Finish' : 'Next'),
    act: (a) => a.onNext(),
  },
  over: {
    title: () => 'Overrun',
    stars: false,
    line: (sim, best) => `${sim.score} pts · best ${best}`,
    label: () => 'Try again',
    act: (a) => a.onRestart(),
  },
  won: {
    title: () => 'Run complete',
    stars: false,
    line: (sim, best) => `${sim.score} pts · best ${best}`,
    label: () => 'Play again',
    act: (a) => a.onRestart(),
  },
};

/** the harness clicks by role, not by copy — a button's label is content */
function act(node: HTMLButtonElement, role: 'primary' | 'secondary'): HTMLButtonElement {
  node.dataset.act = role;
  return node;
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

function build(id: RunScreenId, sim: Sim, best: number, a: RunActions): Screen {
  if (id === 'title') {
    return {
      id,
      chrome: { scrim: 0.55 },
      // the whole ground is Play, which is how the screen has always worked
      onGround: () => a.onPlay(),
      body: centred(
        logotype(40),
        el('p', { class: 'run__line t-subhead', text: 'Keep the ball in play. Hit the horde. Hold the line.' }),
        el('div', 'run__legend', chip('multi-ball', 'neutral'), chip('pierce', 'perk'), chip('blast', 'tint')),
        act(button({ text: 'Play', style: 'filled', onTap: () => a.onPlay() }), 'primary'),
      ),
    };
  }
  if (id === 'pause') {
    return {
      id,
      // the board stays visible through the material: the game is never gone
      chrome: { sheet: true, scrim: 0.35 },
      body: el('div', 'run__sheet',
        el('h2', { class: 'run__title t-title-2', text: 'Paused' }),
        group(row({ kind: 'value', title: sim.encounter.name, detail: `${sim.score} pts` })),
        act(button({ text: 'Resume', style: 'filled', onTap: () => a.onResume() }), 'primary'),
        act(button({ text: 'Restart run', style: 'gray', onTap: () => a.onRestart() }), 'secondary'),
      ),
    };
  }
  const r = RESULTS[id];
  return {
    id,
    chrome: { scrim: 0.55 },
    body: centred(
      el('h1', { class: 'run__title t-large-title', text: r.title(sim) }),
      r.stars ? stars(sim.stars) : null,
      el('p', { class: 'run__line t-subhead', text: r.line(sim, best) }),
      act(button({ text: r.label(sim), style: 'filled', onTap: () => r.act(a) }), 'primary'),
    ),
  };
}

export interface RunScreens {
  /** null uncovers the board */
  show(id: RunScreenId | null, sim: Sim): void;
  current(): RunScreenId | null;
}

export function createRunScreens(shell: Shell, a: RunActions, best: () => number): RunScreens {
  return {
    show(id, sim) {
      if (id === null) shell.clear();
      else shell.replace(() => build(id, sim, best(), a));
    },
    current: () => shell.top() as RunScreenId | null,
  };
}
