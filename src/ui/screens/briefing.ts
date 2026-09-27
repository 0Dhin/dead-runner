// How to play — the briefing sheet (docs/screens/how-to-play.md), off the
// title and Settings: what a board asks and what it costs, a row each, and
// nothing a night teaches where it happens (the bag, the fallen, a road). A
// row leads with what it is about: the gesture, what it costs in the tray's
// own glyph, or the Dawn the map ends on.

import { svg } from '../el.ts';
import { icon } from '../icon.ts';
import { button, footnote, group, mapNode, row, sheetBody } from '../kit/index.ts';
import type { Screen, Shell } from '../shell.ts';
import './briefing.css';

/** the two gestures in a 24 box: a way either side over the shield, and a
 *  thumb's tap */
const DRAG = '<path d="M3 9h18M6.5 5.5 3 9l3.5 3.5M17.5 5.5 21 9l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>'
  + '<rect x="6" y="16" width="12" height="3.5" rx="1.75" fill="currentColor"/>';
const TAP = '<circle cx="12" cy="12" r="3.5" fill="currentColor"/><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2" opacity="0.55"/>';

/** What a board asks, what it costs, and how a night ends. */
export function briefingSheet(shell: Shell): Screen {
  const rules = group(
    row({ kind: 'plain', icon: svg(22, DRAG), title: 'Drag', subtitle: 'Anywhere. The shield follows your thumb.' }),
    row({ kind: 'plain', icon: svg(22, TAP), title: 'Tap', subtitle: 'Serve the ball off the shield.' }),
    row({ kind: 'plain', icon: icon('shield', 'bf-pip'), title: 'Hold the line', subtitle: 'Each one over the red line costs a pip; with none left, a life.' }),
    row({ kind: 'plain', icon: icon('heart', 'bf-life'), title: 'Don’t drop it', subtitle: 'A ball past the shield costs a life.' }),
    row({ kind: 'plain', icon: mapNode('dawn', 'ahead'), title: 'Reach dawn', subtitle: 'Clear every board. Out of lives, the night ends.' }),
  );
  rules.classList.add('bf-rules');
  // said only where there are keys to press
  const keys = footnote('On a keyboard: ← → or A D to move · Space to serve · P to pause');
  keys.classList.add('bf-keys');
  return {
    id: 'briefing',
    chrome: {
      sheet: { title: 'How to play', line: 'Put every one down with the ball to clear the board.', control: 'none', onClose: () => shell.pop() },
      scrim: 0.5,
    },
    body: sheetBody(
      rules,
      keys,
      button({ text: 'Got it', style: 'filled', role: 'primary', onTap: () => shell.pop() }),
    ),
  };
}
