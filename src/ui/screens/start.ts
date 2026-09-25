// The start menu — S1 and S2, one screen with two amounts of earned state
// (docs/screens/title.md). The doorway: the logotype, the horde in the dark,
// one way in — and its tap is the gesture a browser wants before sound or
// fullscreen, which is why it is not skipped. A newcomer's Play is a ball
// (`main.ts`). Pressing it the horde notices (`murk.notice`) and the screen
// goes a beat later; fullscreen is asked in the tap itself (`onPress`).

import { dailySeed } from '../../meta/daily.ts';
import { el } from '../el.ts';
import { button, group, logotype, row } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { murk } from './murk.ts';
import './start.css';

/** the three gestures, on *How to play* */
const GESTURES = [
  { title: 'Drag', line: 'Anywhere on the screen. The shield follows your thumb.' },
  { title: 'Tap', line: 'Serve the ball off the shield.' },
  { title: 'Survive', line: 'Until the sky goes grey. Every board is another hour of the night.' },
  { title: 'Pack', line: 'Balls are spent by playing them. Fall, and yours walk on with the horde until you take them back.' },
];

function gestureRows(): HTMLElement {
  return group(...GESTURES.map((g) => row({
    kind: 'plain',
    title: g.title,
    subtitle: g.line,
    icon: el('span', 'start__dot'),
  })));
}

/** the red line the board draws, at the foot: the menu is already the arena */
function breachLine(): HTMLElement {
  return el('div', 'start__breach', el('div', 'start__bloom'), el('div', 'start__line'));
}

/** how long the horde's lunge plays before the screen goes */
const NOTICE_MS = 380;

export interface StartOpts {
  /** the player has never finished a night: the field stands further off
   *  and the line says how to play */
  newcomer: boolean;
  /** a night left for now is waiting under this screen: where it stands,
   *  and the one action is going back into it */
  resume: string | null;
  /** the tap itself, synchronously: fullscreen asked a beat later has lost
   *  the gesture */
  onPress(): void;
  onPlay(): void;
  onHowToPlay(): void;
}

export function startScreen(o: StartOpts): Screen {
  const field = murk({ seed: dailySeed(), thin: o.newcomer && !o.resume, width: window.innerWidth });
  const back = el('div', 'start__back', field.el, breachLine());
  let gone = false;
  const play = (): void => {
    if (gone) return;
    gone = true;
    o.onPress();
    field.notice();
    back.classList.add('is-noticed');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) o.onPlay();
    else window.setTimeout(() => { if (back.isConnected) o.onPlay(); }, NOTICE_MS);
  };
  const line = o.resume
    ? 'The night is waiting where you left it.'
    : o.newcomer
      ? 'Drag to move the shield. Tap to serve. Hold the line till dawn.'
      : 'Keep the ball in play. Hold the line until morning.';

  return {
    id: 'title',
    chrome: { opaque: true },
    back,
    release: () => field.stop(),
    body: el('div', 'start',
      o.resume ? el('div', { class: 'start__where t-section', text: o.resume }) : null,
      // a cap, not a size: the mark fills the column (`.k-logo`)
      logotype(68, { eyes: true }),
      el('p', { class: 'start__tag t-body', text: line }),
      button({ text: o.resume ? 'Continue' : 'Play', style: 'filled', role: 'primary', onTap: play }),
      button({ text: 'How to play', style: 'plain', role: 'secondary', onTap: o.onHowToPlay }),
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
