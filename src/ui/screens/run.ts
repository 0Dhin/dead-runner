// The screens a run puts up around the board: the title, W9 the pause sheet,
// and the two endings — W10 Overrun and W11 Dawn (docs/screens/cleared.md, plan §8 P5).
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

import { CONFIG, type BallKind, type FinaleCue, type PaddleKind, type SceneKind } from '../../config.ts';
import type { Opened } from '../../meta/profile.ts';
import { clockOf } from '../../meta/night.ts';
import type { Run } from '../../meta/run.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Placed } from '../../app/standings.ts';
import { el } from '../el.ts';
import { bareName, hhmm, num } from '../format.ts';
import { button, footnote, group, row, scrap, sectionHeader } from '../kit/index.ts';
import { incomeLine } from './income.ts';
import { packLine } from './loadout.ts';
import type { Screen, Shell } from '../shell.ts';
import { briefingSheet, startScreen } from './start.ts';
import './run.css';
import { clamp } from '../../math.ts';

export type RunScreenId = 'title' | 'pause' | 'cleared' | 'over' | 'dawn';

/** what a screen around the board is drawn from: the board that just ended,
 *  the night it ended in, and what that night OPENED — which is the whole
 *  shape of progress now, and the one thing a Dawn screen has to say */
/** the siege's destructive verb, said the same on the pause sheet, its confirm and Tonight */
export const END_RUN = 'End the run';

export interface View {
  sim: Sim;
  run: Run;
  unlocked: Opened[];
  /** a night is under way and waiting: the title's one action goes back to it */
  resume: boolean;
  /** THE PLAYER HAS NEVER FINISHED A NIGHT (2026-09-23): the title stands
   *  the horde further off, says how to play in a line, and its Play is a
   *  ball — straight into the first board (`main.ts`) */
  newcomer: boolean;
  /** THE CONTRACTS FINISHED (2026-09-21): on this board, and over the
   *  night — ids of standing contracts and dailies alike, read off a
   *  projection of the night as it stands (`main.ts`), so the cleared card
   *  says it the board it happens */
  done: string[];
  nightDone: string[];
  /** THE SIEGE'S BESTS (2026-09-22), on a siege run and nowhere else: the
   *  day's best score and deepest wave, and the all-time best — the numbers
   *  an endless board's ending is read against, since it has no Dawn */
  siege: { today: number; wave: number; runs: number; all: number } | null;
  /** …AND WHERE THE RUN LANDED ON THE DAY'S STANDINGS (2026-09-23): the
   *  run was sent as it ended and the server is replaying it; null when
   *  there are no standings, or the run was not one to send */
  placing: Promise<Placed> | null;
  /** THE WALK (2026-09-24): where this dawn can walk on to — the next place
   *  along the chain at the same difficulty — or null */
  walk: SceneKind | null;
}

export interface RunActions {
  /** THE TITLE'S TAP, synchronously: whatever needs the gesture it is in
   *  (fullscreen and the portrait lock) — `onPlay` comes a beat later, when
   *  the horde has noticed you */
  onPress(): void;
  onPlay(): void;
  onResume(): void;
  /** the night is over and the player wants another: the loadout, over Tonight */
  onRestart(): void;
  /** …or just Tonight */
  onHome(): void;
  /** WALK ON from a dawn into the next place, carrying everything (`View.walk`) */
  onWalkOn(): void;
  /** the board is over and answered — on to the map */
  onNext(): void;
  /** LEAVE FOR NOW: the night waits, exactly where it is, on Tonight */
  onSuspend(): void;
  /** GIVE THE NIGHT UP: it ends, banking what was earned. The pause sheet
   *  asks the app for it; the app asks the player first (`giveUpSheet`). */
  onGiveUp(): void;
  /** THE CEREMONY'S CUES ARE SOUNDED (`audio/finale.ts`, the ninth pass):
   *  the count's run, a roll landing and the total locking in, each star,
   *  a star missed, the verdict, the dawn. The screen says when; the app
   *  owns the instrument. */
  finale?(cue: FinaleCue, n?: number): void;
}

function centred(...kids: (Node | null)[]): HTMLElement {
  return el('div', 'run', el('div', 'run__card', ...kids));
}

// ── THE CEREMONY ──────────────────────────────────────────────────────────
// The tally is PLAYED, not printed (2026-09-17): elements land at their
// cues, the score ROLLS through its bonus steps, the stars light one by
// one, and the verdict answers. A tap anywhere lands everything at once —
// a ceremony is a reward, never a wait — and reduced motion gets the
// finished card outright. All wall-clock and DOM: the sim, the run and the
// shell never learn any of this is happening.

interface Ceremony {
  /** reveal `elm` at `at` ms — it gets the hidden class now, `is-in` then */
  reveal<T extends HTMLElement | null>(elm: T, at: number, cls?: string): T;
  /** run anything else at a cue (a star lighting, a class landing) */
  act(at: number, fn: () => void): void;
  /** roll `elm`'s text from `from`; each step ADDS to the target at its cue.
   *  `cue` hears the roll: how far along it is (0..1) every few hundredths
   *  while the number moves, and once, `landed`, when it stops — with the
   *  number it stands at, so a listener can tell the last landing */
  tally(elm: HTMLElement, from: number, cue?: (progress: number, landed: boolean, value: number) => void): (add: number, at: number) => void;
  /** a tap landed the whole card at once: its cues are firing together */
  skipped(): boolean;
  /** hand this to the Screen: stops the clock and the listeners */
  release(): void;
}

function ceremony(root: HTMLElement): Ceremony {
  const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const acts: { at: number; fn: () => void; done: boolean }[] = [];
  let raf = 0;
  let skipped = reduce;
  let shown = 0;
  let target = 0;
  let scoreEl: HTMLElement | null = null;
  let onRoll: ((progress: number, landed: boolean, value: number) => void) | null = null;
  let rollFrom = 0;
  let lastTick = -Infinity;
  let last = performance.now();
  const t0 = last;

  const frame = (): void => {
    raf = 0;
    const now = performance.now();
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = skipped ? Infinity : now - t0;
    let waiting = false;
    for (const a of acts) {
      if (a.done) continue;
      if (a.at <= t) { a.done = true; a.fn(); } else waiting = true;
    }
    if (scoreEl) {
      // toward the target on two gears — an exponential that snaps the last
      // few points, floored so a big bonus still ARRIVES rather than crawls
      const was = shown;
      if (skipped) shown = target;
      else if (shown < target) shown = Math.min(target, shown + Math.max((target - shown) * 8 * dt, 900 * dt));
      scoreEl.textContent = num(Math.round(shown));
      if (shown < target) waiting = true;
      // THE COUNT IS HEARD: a tick every few hundredths while it moves,
      // climbing with it, and a landing when it stops having moved
      if (onRoll && shown > was) {
        if (shown >= target) onRoll(1, true, shown);
        else if (now - lastTick > 45) { lastTick = now; onRoll(target > rollFrom ? (shown - rollFrom) / (target - rollFrom) : 1, false, shown); }
      }
    }
    if (waiting) raf = requestAnimationFrame(frame);
  };

  const skip = (): void => {
    if (skipped) return;
    skipped = true;
    if (!raf) raf = requestAnimationFrame(frame);
  };
  root.addEventListener('pointerdown', skip, { capture: true, passive: true });
  raf = requestAnimationFrame(frame);

  return {
    reveal(elm, at, cls = 'run__cue') {
      if (!elm) return elm;
      elm.classList.add(...cls.split(' '));
      acts.push({ at, fn: () => elm.classList.add('is-in'), done: false });
      return elm;
    },
    act(at, fn) { acts.push({ at, fn, done: false }); },
    skipped: () => skipped,
    tally(elm, from, cue) {
      scoreEl = elm;
      onRoll = cue ?? null;
      rollFrom = from;
      shown = target = from;
      elm.textContent = num(from);
      return (add, at) => { acts.push({ at, fn: () => { target += add; }, done: false }); };
    },
    release() {
      if (raf) cancelAnimationFrame(raf);
      root.removeEventListener('pointerdown', skip, { capture: true });
    },
  };
}

function stars(n: number): HTMLElement {
  return el('div', 'run__stars',
    el('span', { class: 'run__stars-on', text: '★'.repeat(n) }),
    el('span', { class: 'run__stars-off', text: '★'.repeat(3 - n) }),
  );
}

/** how far into the night you got, as the clock — because the clock IS the
 *  run's structure, and the hour is still what the Blade and the stats read */
const reached = (run: Run): string => hhmm(run.path.length ? run.path[run.path.length - 1].hour : clockOf(run.place).from);

/** where and how hard, in one line — the eyebrow every ending leads with,
 *  because a night is a place at a difficulty and an ending has to say which */
const whichNight = (run: Run): string => (run.siege
  ? `${CONFIG.scenes[run.place].name} · Endless`
  : `${CONFIG.scenes[run.place].name} · ${CONFIG.difficulty[run.tier].name}${run.dread > 0 ? ` · Dread ${run.dread}` : ''}`);

/** the player's count of a wave: the sim's index, from one */
export const waveOf = (k: number): string => `Wave ${k + 1}`;

/** WHAT THE NIGHT OPENED, as rows. The one moment progress is visible, so it
 *  is a list and not a footnote: a new place on the map, or the next
 *  difficulty where you already are. */
function openedRows(unlocked: Opened[]): HTMLElement {
  return group(...unlocked.map((o) => row({
    kind: 'value',
    title: o.dread ? `${CONFIG.scenes[o.place].name} · Dread ${o.dread}` : o.tier ? `${CONFIG.scenes[o.place].name} · ${CONFIG.difficulty[o.tier].name}` : CONFIG.scenes[o.place].name,
    subtitle: o.dread ? CONFIG.dread.rungs[o.dread - 1].line : o.tier ? CONFIG.difficulty[o.tier].line : CONFIG.scenes[o.place].rule,
    detail: 'New',
    detailTone: 'tint',
  })));
}

/** a contract or a daily by id — the two tables share nothing but a shape */
const contractOf = (id: string): { name: string; line: string; pay: number } | undefined => CONFIG.contracts[id] ?? CONFIG.dailies[id];

/** THE CONTRACTS THE NIGHT FINISHED, as rows: what each pays, in the tint,
 *  because it is there to be taken — on the Contracts tab, which the
 *  footnote says. Standing ones and dailies alike. */
function doneRows(ids: string[]): (Node | null)[] {
  const rows = ids.map((id) => contractOf(id)).filter((d): d is NonNullable<typeof d> => d !== undefined);
  if (!rows.length) return [];
  return [
    sectionHeader({ title: 'Contracts done' }),
    group(...rows.map((d) => row({ kind: 'value', title: d.name, subtitle: d.line, detail: scrap(d.pay, { sign: '+' }), detailTone: 'tint' }))),
    footnote('Take them on the Contracts tab.'),
  ];
}

/** the road walked, one row a board, with the stars it was cleared for */
function route(run: Run): HTMLElement {
  return group(...run.path.map((node, i) => row({
    kind: 'value',
    title: CONFIG.night.types[node.type].label,
    subtitle: `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}`,
    detail: run.stars[i] > 0 ? stars(run.stars[i]) : undefined,
  })));
}

/** what the night is handing over, or taking away. A value may be drawn
 *  (the scrap with its glyph) and may carry a line under it (where the
 *  scrap came from) */
/** THE ENDING'S LINE: where the run just sent landed on the day, filled in
 *  when the server has replayed it — a row of "The day", replaced in place */
function placedRow(placing: Promise<Placed>): HTMLElement {
  const title = 'Your place today';
  const now = row({ kind: 'value', title, subtitle: 'Checking your run…', detail: '…' });
  void placing.then((p) => {
    // how far the run moved you, when the day had said where you stood
    const up = p.kind === 'placed' && p.improved && p.was !== null && p.was > p.rank ? p.was - p.rank : 0;
    now.replaceWith(p.kind === 'placed'
      ? row({
        kind: 'value', title,
        subtitle: `of ${num(p.total)} · ${up ? `up ${num(up)} ${up === 1 ? 'place' : 'places'}` : p.improved ? 'a new best today' : `your best today, ${num(p.best)}, stands`}`,
        detail: `#${num(p.rank)}`,
        detailTone: p.rank <= 3 ? 'gold' : undefined,
      })
      : row({
        kind: 'value', title, detail: '—',
        subtitle: p.kind === 'waiting' ? 'Not sent yet. It goes when there is a connection.'
          : p.kind === 'stale' ? 'Played on an older version of the game, so it is not ranked. Update to be ranked.'
          : 'This run could not be checked, so it is not ranked.',
      }));
  });
  return now;
}

function ledger(items: [string, string | Node, (string | undefined)?][]): HTMLElement {
  return group(...items.map(([title, detail, subtitle]) => row({ kind: 'value', title, detail, subtitle })));
}

/** The foot of an ending: the one Filled action and Home under it. Pinned
 *  to the bottom, where a thumb is, rather than wherever the lists ended. */
function endingFoot(v: View, a: RunActions): HTMLElement {
  // ANOTHER GO IS THE SAME LEVEL SET at the same difficulty, because that is
  // the thing you set out to beat — the button used to offer "another night",
  // which was the right word for a route drawn from the date and the wrong
  // one for a campaign. It leads through the loadout over Tonight, where the
  // picker is, so choosing somewhere else is still one tap away.
  // …AND A DAWN THAT CAN WALK ON LEADS ON (2026-09-24): the next place is
  // the primary and going home — banking it all — is the plain one under it
  if (v.walk) {
    return el('div', 'run__foot',
      button({ text: `Walk on to ${CONFIG.scenes[v.walk].name}`, style: 'filled', role: 'primary', onTap: () => a.onWalkOn() }),
      button({ text: 'Go home and bank it', style: 'plain', role: 'secondary', onTap: () => a.onHome() }),
    );
  }
  return el('div', 'run__foot',
    button({ text: v.run.outcome === 'dawn' ? 'Play it again' : 'Try again', style: 'filled', role: 'primary', onTap: () => a.onRestart() }),
    button({ text: 'Home', style: 'plain', role: 'secondary', onTap: () => a.onHome() }),
  );
}

/** WHAT THE FALLEN MEANT TONIGHT, as rows (2026-09-24): what came back from
 *  one put down, and — on a night that ended early — what stays on the
 *  road with the one this night leaves. Empty for a night that met nobody
 *  and lost nothing. */
function recoveredRows(run: Run): HTMLElement[] {
  if (!run.recovered) return [];
  return [row({ kind: 'value', title: 'Recovered from your fallen', subtitle: carriedLine(run.recovered.balls, run.recovered.scrap, run.recovered.paddle), detail: 'Back', detailTone: 'state' })];
}

/** a shield, a pack and some scrap, in a line: "The Cordon · Frost ×2 · 60 scrap" */
function carriedLine(balls: Record<BallKind, number>, scrap: number, shield: PaddleKind | null = null): string {
  return [shield && shield !== 'hands' ? CONFIG.paddles[shield].name : '', packLine(balls), scrap > 0 ? `${num(scrap)} scrap` : ''].filter(Boolean).join(' · ') || 'Nothing';
}

// ── W10 · Overrun ─────────────────────────────────────────────────────────

function overrun(v: View, best: number, a: RunActions): Screen {
  const { run } = v;
  // Walking away is not being overrun. Both end the night early and both keep
  // the scrap, but only one of them is a loss, and only a loss gets the red.
  const lost = run.outcome === 'overrun';
  // A SIEGE ENDS ONE WAY (2026-09-22), and its ending is read against the
  // day: the wave it reached, the score, and whether that is the day's best
  // or the best there has ever been. No boards survived, no Dawn to name.
  if (run.siege && v.siege) {
    const sg = v.siege;
    const dayBest = run.score > 0 && run.score >= sg.today;
    const everBest = run.score > 0 && run.score >= sg.all;
    const day = ledger([
      ['Best today', num(Math.max(sg.today, run.score)), `${waveOf(Math.max(sg.wave, run.wave))} at the deepest`],
      ['Runs today', num(sg.runs)],
      ['Best ever', num(Math.max(sg.all, run.score))],
    ]);
    // the day's standings lead the day, once the run has been placed on them
    if (v.placing) day.prepend(placedRow(v.placing));
    return {
      id: 'over',
      chrome: { scrim: 0.6 },
      body: el('div', 'run run--result',
        el('div', 'run__scroll',
          el('div', `run__result${lost ? ' run__result--lost' : ''}`,
            el('h1', { class: 'run__title t-large-title', text: lost ? 'Overrun' : 'You stood down' }),
            el('p', { class: 'run__line t-subhead', text: `${whichNight(run)} · ${waveOf(run.wave)}` }),
            sectionHeader({ title: 'You keep' }),
            ledger([
              ['Score', num(run.score), everBest ? 'Your best ever.' : dayBest ? 'Your best today.' : undefined],
              ['Reached', waveOf(run.wave)],
              ['Put down', num(run.totals.kills)],
              ['Scrap banked', scrap(run.scrap), incomeLine(run)],
            ]),
            ...doneRows(v.nightDone),
            sectionHeader({ title: 'The day' }),
            day,
          ),
        ),
        endingFoot(v, a),
      ),
    };
  }
  const take = run.takings();
  const recovered = recoveredRows(run);
  const fallenHere = take.left > 0 || packLine(run.carried) !== '' || run.paddleKind !== 'hands';
  return {
    id: 'over',
    // the street that overran you is the picture, and it is a night one
    chrome: { scrim: 0.6 },
    body: el('div', 'run run--result',
      el('div', 'run__scroll',
        el('div', `run__result${lost ? ' run__result--lost' : ''}`,
          // RED, ONCE
          el('h1', { class: 'run__title t-large-title', text: lost ? 'Overrun' : 'You walked away' }),
          el('p', { class: 'run__line t-subhead', text: `${whichNight(run)} · ${hhmm(run.node.hour)}` }),

          // what you KEEP comes before what you lost. That order is the screen
          sectionHeader({ title: 'You keep' }),
          ledger([
            ['Scrap banked', scrap(take.banked), take.left > 0 ? `Half of what the night earned · ${incomeLine(run)}` : incomeLine(run)],
            ['Reached', reached(run)],
            ['Boards survived', `${run.totals.boards} of ${run.length}`],
            ['Best night', num(best)],
          ]),
          recovered.length ? group(...recovered) : null,
          ...doneRows(v.nightDone),
          // THE FALLEN (2026-09-24): who this night leaves on the road, and
          // what they carry — the reason to come back to this board
          fallenHere ? sectionHeader({ title: 'Your fallen' }) : null,
          fallenHere ? group(row({
            kind: 'value',
            title: `${CONFIG.scenes[run.place].name} · board ${run.depth + 1}`,
            subtitle: `Your ${bareName(CONFIG.survivors[run.survivorKind].name)} walks with them now, carrying ${carriedLine(run.carried, take.left, run.paddleKind)}. Reach this board again and put them down to take it back.`,
            detail: 'Waiting',
            detailTone: 'tint',
          })) : null,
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
  // THE DAY BREAKS BEHIND THIS SCREEN (`render.ceremony.dawn`, kicked in
  // main.ts): the sky sweeps to morning under the scrim while the tally
  // lands — the night's score counted up over the street it survived.
  const body = el('div', 'run run--result');
  const c = ceremony(body);
  const scoreEl = el('div', { class: 'run__score t-title-1' });
  const recovered = recoveredRows(run);
  // THE MORNING IS ITS OWN MUSIC (`FINALE.dawn`): the box's dawn line over
  // a swell, the chord and the birds — the count rolls under it unheard,
  // because a run up a minor key under a major line is two tunes at once
  a.finale?.('begin', 4.5);
  c.tally(scoreEl, 0)(run.score, 500);
  c.act(300, () => a.finale?.('dawn'));
  // banked before this screen builds (main.ts), so a run that set the best
  // IS the best here
  const bestLine = run.score > 0 && run.score >= best
    ? el('div', { class: 'run__verdict t-subhead', text: 'Your best night.' })
    : null;

  body.append(
    el('div', 'run__scroll',
      el('div', 'run__result',
        // the score and the stars sit ON the morning, above everything else
        c.reveal(el('div', { class: 'run__eyebrow t-section', text: run.leg > 0 ? `${whichNight(run)} · the walk, place ${run.leg + 1}` : whichNight(run) }), 0),
        c.reveal(el('h1', { class: 'run__title t-large-title', text: 'Dawn' }), 300, 'run__cue run__cue--stamp'),
        c.reveal(scoreEl, 600),
        c.reveal(el('div', { class: 'run__stars run__stars--big' },
          el('span', { class: 'run__stars-on', text: `★ ${earned}` }),
          el('span', { class: 'run__stars-off', text: ` / ${run.length * 3}` }),
        ), 1150),
        bestLine ? c.reveal(bestLine, 1450) : null,

        // WHAT IT OPENED comes first of the lists, when it opened anything:
        // it is the only thing on this screen that changes the game, and a
        // player who scrolls past the road and the ledger would miss it
        v.unlocked.length ? c.reveal(sectionHeader({ title: 'Opened' }), 1550) : null,
        v.unlocked.length ? c.reveal(openedRows(v.unlocked), 1550) : null,
        // …and what the night finished, beside it: the other thing on this
        // screen a player can go and act on
        ...doneRows(v.nightDone).map((n) => c.reveal(n as HTMLElement, 1575)),

        // the two lists that are MEMORY: where you went, and what it gave
        c.reveal(sectionHeader({ title: 'The road you walked' }), 1600),
        c.reveal(route(run), 1600),
        c.reveal(sectionHeader({ title: v.walk ? 'What you carry' : 'What outlives it' }), 1850),
        c.reveal(ledger([
          [v.walk ? 'Scrap' : 'Scrap banked', scrap(run.scrap + run.carriedScrap), run.carriedScrap > 0 ? `${num(run.carriedScrap)} carried in · ${incomeLine(run)}` : incomeLine(run)],
          ...(packLine(run.carried) ? [[v.walk ? 'Your pack' : 'Back in the stash', packLine(run.carried)] as [string, string]] : []),
          ['Put down', num(run.totals.kills)],
          ['Time on the boards', `${Math.round(run.totals.ticks / CONFIG.sim.hz / 60)} min`],
          ['Best night', num(best)],
        ]), 1850),
        recovered.length ? c.reveal(group(...recovered), 1850) : null,
        // THE WALK (2026-09-24): what walking on means, said where it is chosen
        v.walk ? c.reveal(footnote(`Walk on and all of it comes with you, with your lives and your perks. Bank it at a later dawn, or fall and it stays with your fallen.`), 1900) : null,
      ),
    ),
    endingFoot(v, a),
  );

  return {
    id: 'dawn',
    // the morning is the brightest picture the game has, and v3's scrims run
    // darker than Apple's for exactly this reason: the text sits on the road
    chrome: { scrim: 0.66 },
    body,
    release: () => c.release(),
  };
}

// ── the board cleared, between the board and the map ──────────────────────

/** one landed bonus: the reason on the left, what it paid on the right */
function bonusLine(why: string, pts: number): HTMLElement {
  return el('div', 'run__bonus',
    el('span', { class: 'run__bonus-why t-subhead', text: why }),
    el('span', { class: 'run__bonus-pts t-subhead', text: `+${num(pts)}` }),
  );
}

/**
 * W-CLEARED, replayed as a ceremony (2026-09-17). The rally score is on the
 * card at once; the bonuses land and the number ROLLS to take them; the
 * stars light one by one, the third hardest; the verdict answers the stars
 * (`CONFIG.score.verdicts`). The button is tappable from the first frame —
 * revealed last, never gated — and a tap anywhere lands the whole card.
 */
function cleared(v: View, a: RunActions): Screen {
  const { sim, run } = v;
  const S = CONFIG.score;
  const livesBonus = sim.lives * S.lifeBonus;
  const subtotal = sim.score - S.clearBonus - livesBonus;
  const verdict = S.verdicts[clamp(sim.stars - 1, 0, S.verdicts.length - 1)];

  const body = centred();
  const card = body.firstChild as HTMLElement;
  const c = ceremony(body);
  const starEls = [0, 1, 2].map((i) => el('span', { class: `run__star${i < sim.stars ? '' : ' run__star--off'}`, text: '★' }));
  const starWrap = el('div', 'run__stars run__stars--tally', ...starEls);
  const scoreEl = el('div', { class: 'run__score run__score--tally t-title-1' });
  // THE ENDING IS PLAYED (`FINALE`, the ninth pass): the count climbs the
  // key as it rolls, each roll lands on a bell, the total locks in on the
  // chord; the stars climb the triad, a star missed is its note muted; the
  // verdict is the cadence. A tap that lands the whole card at once hears
  // only the total and the verdict — five cues on one frame is a crash of
  // bells, not an ending.
  a.finale?.('begin', 3.2);
  const add = c.tally(scoreEl, subtotal, (p, landed, value) => a.finale?.(landed ? (value >= sim.score ? 'total' : 'land') : 'tick', p));
  add(S.clearBonus, 800);
  add(livesBonus, 1120);
  for (let i = 0; i < 3; i++) {
    c.act(1500 + i * 260, () => {
      if (i < sim.stars) starEls[i].classList.add('is-lit');
      if (!c.skipped()) a.finale?.(i < sim.stars ? 'star' : 'nostar', i);
    });
  }
  if (sim.stars === 3) c.act(1500 + 2 * 260, () => starWrap.classList.add('run__stars--perfect'));
  c.act(2180, () => a.finale?.('verdict', sim.stars));

  card.append(
    c.reveal(el('h1', { class: 'run__title t-large-title', text: `${sim.encounter.name} cleared` }), 0, 'run__cue run__cue--stamp'),
    c.reveal(scoreEl, 260),
    c.reveal(el('p', { class: 'run__line t-subhead', text: `${sim.stats.kills} put down` }), 380),
    c.reveal(bonusLine('Board cleared', S.clearBonus), 800),
    c.reveal(bonusLine(sim.lives > 1 ? `Lives in hand × ${sim.lives}` : 'A life in hand', livesBonus), 1120),
    c.reveal(starWrap, 1400),
    c.reveal(el('div', { class: 'run__verdict t-subhead', text: verdict }), 2180),
    // A CONTRACT FINISHED ON THIS BOARD is said here, the board it happens,
    // in the tint: the two-hundredth put down is a moment, and dawn is a
    // long way to wait to hear about it
    ...v.done.map((id) => contractOf(id)).filter((d) => d !== undefined).map((d) =>
      c.reveal(el('div', { class: 'run__contract t-subhead', text: `${d!.name} · done` }), 2300)),
    // THE FALLEN PUT DOWN ON THIS BOARD (2026-09-24): the pack is back
    ...(sim.stats.fallen === 1 && run.recovered
      ? [c.reveal(el('div', { class: 'run__contract t-subhead', text: `Your pack is back · ${carriedLine(run.recovered.balls, run.recovered.scrap)}` }), 2300)]
      : []),
    c.reveal(button({
      text: run.owed ? 'Take stock' : 'The road on',
      style: 'filled', role: 'primary', onTap: () => a.onNext(),
    }), 2420),
  );

  return { id: 'cleared', chrome: { scrim: 0.55 }, body, release: () => c.release() };
}

// ── W9 · Paused ───────────────────────────────────────────────────────────

/** The board stays visible through the material: the game is never gone. It
 *  is reached by tapping the top edge — the design took the pause button off
 *  the HUD, so nothing competes with the ball (docs/screens/hud.md).
 *
 *  THREE WAYS ON (2026-09-17). Resume is the Filled one. LEAVE FOR NOW is
 *  Gray — the neutral role — and costs nothing: the board stops where it
 *  is, the night is written down, and Tonight offers it back. GIVE UP THE
 *  NIGHT is Destructive and asks first (`giveUpSheet`), because it spends
 *  the night's score and perks and a phone thumb slips. This is the
 *  design's Leave/Abandon pair, which waited on a night that could be kept;
 *  the two used to both end the night, differing only in whether you kept
 *  your scrap, and a destructive button has to buy something.
 *  The design's three switches wait on something to switch. */
function paused(v: View, a: RunActions): Screen {
  const { sim, run } = v;
  const held = run.perks.map((id) => CONFIG.perks[id].name);
  // A SIEGE IS A SITTING (2026-09-22): there is no leaving it for now, only
  // ending it — which banks the score as it stands, so the button says so
  // and asks first like the give-up it is
  const siege = run.siege;
  return {
    id: 'pause',
    chrome: { sheet: true, scrim: 0.35 },
    body: el('div', 'run__sheet',
      el('div', 'run__sheet-head',
        el('h2', { class: 'run__title t-title-2', text: 'Paused' }),
        el('div', {
          class: 'run__line t-footnote',
          text: siege
            ? `${whichNight(run)} · ${waveOf(Math.max(0, sim.waveOn))}`
            : `${whichNight(run)} · board ${run.depth + 1} of ${run.length} · ${hhmm(sim.encounter.hour)}`,
        }),
      ),
      group(
        row({ kind: 'value', title: 'Score', detail: num(sim.score) }),
        row({ kind: 'value', title: 'Lives', detail: String(sim.lives) }),
        row({ kind: 'value', title: 'Shield', detail: `${sim.shield} of ${sim.maxShield} pips`, detailTone: sim.shield > 0 ? 'state' : undefined }),
        // the night's, not banked yet: half of it is the fallen's if it ends here
        siege ? null : row({ kind: 'value', title: 'Scrap this night', detail: scrap(run.scrap + run.carriedScrap) }),
        held.length ? row({ kind: 'value', title: 'Holding', detail: held.join(' · '), detailTone: 'perk' }) : null,
      ),
      button({ text: 'Resume', style: 'filled', role: 'primary', onTap: () => a.onResume() }),
      siege ? null : button({ text: 'Leave for now', style: 'gray', role: 'secondary', onTap: () => a.onSuspend() }),
      button({ text: siege ? END_RUN : 'Give up the night', style: 'destructive', onTap: () => a.onGiveUp() }),
      footnote(siege ? 'Ending the run banks the score as it stands.' : 'Leave for now keeps the night waiting on Tonight. Give up and it ends.'),
    ),
  };
}

/**
 * ARE YOU SURE. The one confirm in the game, and it earns its place: giving
 * up spends the day's one scored attempt, and on a phone a destructive
 * button one row under Resume is a slip away. A sheet over whatever asked —
 * the pause sheet, or Tonight — with the cost said once and the way back
 * Gray.
 */
export function giveUpSheet(run: Run, shell: Shell, onConfirm: () => void, standing: { score: number; wave: number } | null = null): Screen {
  // A SIEGE ENDS AT ITS SCORE (2026-09-22): nothing is lost by ending it
  // but the run itself, so the sheet says what is banked — the score as
  // the sim holds it now (`standing`), since the run's own copy is stale
  // while the board is open — and asks once, because a slip ends a run
  if (run.siege) {
    return {
      id: 'giveup',
      chrome: { sheet: true, scrim: 0.4 },
      onGround: () => shell.pop(),
      body: el('div', 'run__sheet',
        el('div', 'run__sheet-head',
          el('h2', { class: 'run__title t-title-2', text: `${END_RUN}?` }),
          el('div', { class: 'run__line t-footnote', text: `${whichNight(run)} · ${waveOf(standing?.wave ?? run.wave)}` }),
        ),
        group(
          row({ kind: 'value', title: 'Score', subtitle: 'Banked as it stands', detail: num(standing?.score ?? run.score) }),
          row({ kind: 'value', title: 'The run', subtitle: 'Ends here', detail: 'Over', detailTone: 'danger' }),
        ),
        button({ text: END_RUN, style: 'destructive', role: 'primary', onTap: () => { shell.pop(); onConfirm(); } }),
        button({ text: 'Keep going', style: 'gray', role: 'secondary', onTap: () => shell.pop() }),
      ),
    };
  }
  return {
    id: 'giveup',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => shell.pop(),
    body: el('div', 'run__sheet',
      el('div', 'run__sheet-head',
        el('h2', { class: 'run__title t-title-2', text: 'Give up the night?' }),
        el('div', { class: 'run__line t-footnote', text: `${whichNight(run)} · board ${run.depth + 1} of ${run.length}` }),
      ),
      group(
        // what leaving would land: the boards survived have paid as they
        // cleared, and half of it stays on the road with the fallen
        row({ kind: 'value', title: 'Scrap banked', subtitle: `Half of what the night earned · ${incomeLine(run, true)}`, detail: scrap(run.takings(true).banked) }),
        // …AND WHAT STAYS ON THE ROAD (2026-09-24): giving up is falling, or
        // it would be the way to keep a pack
        packLine(run.carried) || run.takings(true).left > 0 || run.paddleKind !== 'hands'
          ? row({ kind: 'value', title: 'Your fallen keeps', subtitle: carriedLine(run.carried, run.takings(true).left, run.paddleKind), detail: 'On the road', detailTone: 'tint' })
          : null,
        row({ kind: 'value', title: 'Score and perks', subtitle: 'Lost', detail: 'Gone', detailTone: 'danger' }),
      ),
      button({ text: 'Give up the night', style: 'destructive', role: 'primary', onTap: () => { shell.pop(); onConfirm(); } }),
      button({ text: 'Keep it', style: 'gray', role: 'secondary', onTap: () => shell.pop() }),
    ),
  };
}

// ── the stack ─────────────────────────────────────────────────────────────

function build(id: RunScreenId, v: View, best: number, a: RunActions, shell: Shell): Screen {
  // the title is the start menu now: S1 or S2 by whether anything is earned
  if (id === 'title') {
    return startScreen({
      newcomer: v.newcomer,
      // where a waiting night stands, in the words Tonight's card uses
      resume: v.resume
        ? `${CONFIG.scenes[v.run.place].name} · ${v.run.siege ? 'endless' : `board ${v.run.depth + 1} of ${v.run.length}`}`
        : null,
      onPress: () => a.onPress(),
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
