// The start menu — S1 and S2, which are one screen with two amounts of
// earned state (docs/screens/title.md).
//
// S1 is what a returning player sees: the horde is already watching, the
// title sits where the murk turns to black, and there is one action. S2 is
// night one — the horde is further off, nothing has noticed you yet, and the
// line under the title says how to play.
//
// WHAT IT IS FOR, since Tonight became the home (2026-09-23): the doorway.
// The brand, the horde in the dark, and one way in — and its tap is also
// the gesture a browser wants before it will play a sound or go fullscreen,
// which is why it is not simply skipped. So it carries no more than that:
// the eyebrow is where a WAITING night stands and nothing else (a place is
// Tonight's to choose), the lifetime best went (bests are a place's and a
// difficulty's now, and a number that is neither says nothing), and the
// three gestures went to *How to play* — a first launch reads one line.
//
// A FIRST TAP IS A BALL. A player who has never finished a night goes
// straight into the first board of the first campaign (`main.ts`); every
// other Play opens Tonight, and *Continue* goes straight back into the
// night that is waiting. Pressing it, THE HORDE NOTICES YOU (`murk.notice`)
// and the screen goes a beat later — the fullscreen request is made in the
// tap itself (`onPress`), because a request made after it is refused.
//
// S3 — the diegetic version where the paddle itself serves and there is no
// button at all — is deliberately not built. It is the most characterful and
// the only one that can leave a player on a screen with nothing to press;
// it goes in when a playtest asks for it.

import { dailySeed } from '../../meta/daily.ts';
import { el } from '../el.ts';
import { button, group, logotype, row } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import { murk } from './murk.ts';
import './start.css';

/** the three gestures, on the briefing sheet (*How to play*). The first
 *  launch listed them under the title until 2026-09-23; it says them in one
 *  line now and keeps the list a tap away */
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

/** the red line the board itself draws, at the foot of the screen: the menu
 *  is already the arena */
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
  /** the tap itself, SYNCHRONOUSLY — a fullscreen request made a beat later
   *  has lost the gesture it needs */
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
      // a CAP, not a size: the mark fills the column and only reaches 68 on a
      // phone wide enough for it (`.k-logo`). It was pinned at 62, which is
      // what overflowed the inset below 393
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
