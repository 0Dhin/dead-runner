// W3 Loadout — the screen between pressing Play and the first board
// (docs/ui.md, plan §8 P5). Three slots as a grouped list with the choice on
// the right, and the route above them.
//
// TWO OF THE THREE SLOTS HAVE NOTHING IN THEM YET, and they are shown anyway.
// That is the same rule the design already makes about a place's hour bands —
// a band a place cannot open at is shown and DISABLED, never hidden, so the
// player learns the shape of the thing. A slot that appears the week its
// first row ships teaches nothing; a locked one says there will be a choice
// here and what it will be about.
//
// It is titled LOADOUT and backs to TONIGHT, and it carries nothing Tonight
// already said. It was titled Tonight, repeated the route line and the banked
// list, and ended in the same button — two screens in a row that looked the
// same and asked the same thing, which reads as the app stuttering.
//
// The collection that fills them is P6 (which remembers what you own) and P9
// (which has the rows to own). W4, the ball sheet, is what the Ball row opens
// when there is more than one ball.

import { CONFIG, type BallDef } from '../../config.ts';
import type { Profile } from '../../meta/profile.ts';
import type { Run } from '../../meta/run.ts';
import { el } from '../el.ts';
import { num, routeLine } from '../format.ts';
import { button, chip, footnote, group, row, sectionHeader } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import './loadout.css';

export interface LoadoutActions {
  /** into the night: the first board opens */
  onStart(): void;
  onBack(): void;
  /** the scrap in the nav bar goes where scrap is spent */
  onCollection(): void;
}

/** The route as a card: where tonight goes, how many forks are in it, and
 *  what it ends at. Not a capture — the map is two taps away and a picture of
 *  it would be a worse map. */
function routeCard(run: Run): HTMLElement {
  const forks = run.night.layers.filter((l) => l.length > 1).length;
  const places = [...new Set(run.night.nodes.map((n) => CONFIG.scenes[n.scene].name))];
  return el('div', 'ld-route',
    el('div', 'ld-route__head',
      el('div', { class: 'ld-route__where t-headline', text: places.join(' · ') }),
      chip(`${run.length} boards`, 'tint'),
    ),
    // one wording of one fact, shared with Tonight's hero card
    el('p', { class: 'ld-route__line t-subhead', text: `${routeLine(run.length, forks)} Everyone plays the same night.` }),
  );
}

export function loadout(run: Run, a: LoadoutActions, profile: Profile): Screen {
  const ball: BallDef = CONFIG.balls[run.ballKind];
  return {
    id: 'loadout',
    chrome: {
      nav: { title: 'Loadout', kind: 'large', back: { text: 'Tonight', onTap: a.onBack }, action: { text: `${num(profile.scrap)} scrap`, onTap: a.onCollection } },
      scrim: 0.72,
    },
    body: el('div', 'ld',
      sectionHeader({ title: 'What you take in' }),
      group(
        // the one slot with something in it
        row({
          kind: 'value',
          title: 'Ball',
          subtitle: `${ball.facets > 1 ? 'Faceted' : 'Smooth'} · ${ball.damage} damage`,
          detail: 'Standard',
          // the ball's own cream, read from its row rather than copied into
          // this screen's CSS — P9's rows each bring their own
          icon: el('span', { class: 'ld-dot', style: `--tone: #${ball.core.toString(16).padStart(6, '0')}` }),
        }),
        row({
          kind: 'value',
          title: 'Paddle',
          subtitle: 'The cordon’s last line, and what is left of it',
          detail: 'Standard',
          icon: el('span', 'ld-dot ld-dot--paddle'),
          dim: true,
        }),
        row({
          kind: 'value',
          title: 'Perk',
          subtitle: 'Drafted on the road, not packed before it',
          detail: 'None',
          icon: el('span', 'ld-dot ld-dot--perk'),
          dim: true,
        }),
      ),
      footnote('Perks vanish at dawn. Scrap does not.'),
      sectionHeader({ title: 'Tonight' }),
      routeCard(run),
      button({ text: 'Into the night', style: 'filled', role: 'primary', onTap: a.onStart }),
    ),
  };
}
