// The start menu — S1 and S2, which are one screen with two amounts of
// earned state (docs/ui.md).
//
// S1 is what a returning player sees: the horde is already watching, the
// title sits where the murk turns to black, and there is one action. S2 is
// night one — the horde is further off, nothing has noticed you yet, and the
// screen carries the three gestures instead of a best score. It replaces the
// design's W1, so a first-time player reaches a ball in one tap rather than
// spending a whole screen on a capture they are about to see anyway.
//
// S3 — the diegetic version where the paddle itself serves and there is no
// button at all — is deliberately not built. It is the most characterful and
// the only one that can leave a player on a screen with nothing to press;
// it goes in when a playtest asks for it.

import { CONFIG } from '../../config.ts';
import { dailySeed } from '../../meta/daily.ts';
import type { Sim } from '../../sim/sim.ts';
import { el } from '../el.ts';
import { hhmm, num } from '../format.ts';
import { button, group, logotype, row } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { murk } from './murk.ts';
import './start.css';

/** the three gestures, written once: S2 lists them and the briefing sheet
 *  shows the same three to a player who asks later */
const GESTURES = [
  { title: 'Drag', line: 'Anywhere on the screen. The shield follows your thumb.' },
  { title: 'Tap', line: 'Serve the ball off the shield.' },
  { title: 'Survive', line: 'Until the sky goes grey. Every board is another hour of the night.' },
];

function gestureRows(): HTMLElement {
  return group(...GESTURES.map((g) => row({
    kind: 'plain',
    title: g.title,
    subtitle: g.line,
    icon: el('span', 'start__dot'),
  })));
}

/** the red line the board itself draws, at the foot of the screen: the menu
 *  is already the arena */
function breachLine(): HTMLElement {
  return el('div', 'start__breach', el('div', 'start__bloom'), el('div', 'start__line'));
}

export interface StartOpts {
  sim: Sim;
  best: number;
  /** a night left for now is waiting under this screen: the place and the
   *  hour are already its, and the one action is going back to it */
  resume?: boolean;
  /** the board under this screen is a SIEGE (2026-09-22): no dawn to run
   *  to, so the line says what it is instead of when it ends */
  endless?: boolean;
  onPlay(): void;
  onHowToPlay(): void;
}

export function startScreen(o: StartOpts): Screen {
  // night one is the run with nothing earned yet, which is the same test the
  // design makes: S1 for returning players, S2 for the first launch
  const first = o.best <= 0;
  const place = CONFIG.scenes[o.sim.encounter.scene].name;
  // the hour the first board opens at, and where it runs to. It read
  // "23:36 until morning" for a while, which is a countdown to nothing
  const when = o.endless ? 'Endless' : `${hhmm(o.sim.encounter.hour)} to dawn`;

  return {
    id: 'title',
    chrome: { opaque: true },
    back: el('div', 'start__back', murk({ seed: dailySeed(), thin: first }), breachLine()),
    body: el('div', 'start',
      el('div', { class: 'start__where t-section', text: `${place} · ${when}` }),
      // a CAP, not a size: the mark fills the column and only reaches 68 on a
      // phone wide enough for it (`.k-logo`). It was pinned at 62, which is
      // what overflowed the inset below 393
      logotype(68),
      first
        ? gestureRows()
        : el('p', { class: 'start__tag t-body', text: 'Keep the ball in play. Hold the line until morning.' }),
      first
        ? null
        : el('div', { class: 'start__best t-footnote', text: `Your best ${num(o.best)}` }),
      // PLAY opens Tonight, which is where a place and a difficulty are
      // chosen (docs/levels.md). It said "Play Tonight" while the night was
      // the date's and there was only one to play; there are six now.
      button({ text: o.resume ? 'Back to the night' : first ? 'Play Night One' : 'Play', style: 'filled', role: 'primary', onTap: o.onPlay }),
      first ? null : button({ text: 'How to play', style: 'plain', role: 'secondary', onTap: o.onHowToPlay }),
    ),
  };
}

/** the same three gestures, on a sheet, for a player who asks after night one */
export function briefingSheet(shell: Shell): Screen {
  return {
    id: 'briefing',
    chrome: { sheet: true, scrim: 0.5 },
    body: el('div', 'start__sheet',
      el('h2', { class: 'start__sheet-title t-title-2', text: 'How to play' }),
      gestureRows(),
      button({ text: 'Got it', style: 'filled', role: 'primary', onTap: () => shell.pop() }),
    ),
  };
}
