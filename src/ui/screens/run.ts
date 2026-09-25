// The screens around the board: the title, W9 the pause sheet, the cleared
// card, W10 Overrun and W11 Dawn (docs/screens/cleared.md), on the live board
// through a scrim. W10 spends red exactly twice, W11 not at all.

import { CONFIG, type BallKind, type FinaleCue, type PaddleKind, type SceneKind } from '../../config.ts';
import type { News, Opened } from '../../meta/profile.ts';
import { fullName, holdOf, livesOf, shortName, type Person } from '../../meta/people.ts';
import { clockOf } from '../../meta/night.ts';
import type { Run } from '../../meta/run.ts';
import type { Sim } from '../../sim/sim.ts';
import type { Placed } from '../../app/standings.ts';
import { el } from '../el.ts';
import { hhmm, num } from '../format.ts';
import { button, footnote, group, row, scrap, sectionHeader, sheetBody } from '../kit/index.ts';
import { incomeLine } from './income.ts';
import { packLine } from './loadout.ts';
import { kindName, traitLine } from './people.ts';
import type { Screen, Shell } from '../shell.ts';
import { briefingSheet, startScreen } from './start.ts';
import './run.css';
import { clamp } from '../../math.ts';

export type RunScreenId = 'title' | 'pause' | 'cleared' | 'over' | 'dawn';

/** the siege's destructive verb, said the same on the pause sheet, its confirm and Tonight */
export const END_RUN = 'End the run';

/** what a screen around the board is drawn from: the board that just ended,
 *  the night it ended in, and what that night opened */
export interface View {
  sim: Sim;
  run: Run;
  unlocked: Opened[];
  /** a night is under way and waiting: the title's one action goes back to it */
  resume: boolean;
  /** the player has never finished a night: the title's Play is a ball */
  newcomer: boolean;
  /** contract ids finished on this board and over the night, off a
   *  projection of the night (`main.ts`) */
  done: string[];
  nightDone: string[];
  /** a siege's bests (the day's score and wave, and all time): what an
   *  endless board's ending is read against */
  siege: { today: number; wave: number; runs: number; all: number } | null;
  /** where the run is landing on the day's standings; null when there are
   *  none or the run was not one to send */
  placing: Promise<Placed> | null;
  /** where this dawn can walk on to, or null */
  walk: SceneKind | null;
  /** what the banked night did to the people (`newsOf`); null before it is
   *  banked, and for a shaped run, which banks nothing */
  news: News | null;
  /** who was on the road in this place as the night opened, for a board
   *  that brings them home to name them */
  onRoad: Person | null;
}

export interface RunActions {
  /** the title's tap, synchronously, for what needs the gesture (fullscreen,
   *  the portrait lock); `onPlay` comes a beat later */
  onPress(): void;
  onPlay(): void;
  onResume(): void;
  /** the night is over and the player wants another: the loadout, over Tonight */
  onRestart(): void;
  onHome(): void;
  /** walk on from a dawn into the next place, carrying everything */
  onWalkOn(): void;
  onNext(): void;
  /** leave for now: the night waits, exactly where it is */
  onSuspend(): void;
  /** give the night up; the app asks the player first (`giveUpSheet`) */
  onGiveUp(): void;
  /** the ceremony's cues (`audio/finale.ts`): the screen says when, the app
   *  owns the instrument */
  finale?(cue: FinaleCue, n?: number): void;
}

function centred(...kids: (Node | null)[]): HTMLElement {
  return el('div', 'run', el('div', 'run__card', ...kids));
}

// ── the ceremony ──────────────────────────────────────────────────────────
// The tally is played, not printed: elements land at their cues, the score
// rolls, the stars light one by one. A tap lands everything at once (a
// ceremony is never a wait); reduced motion gets the finished card. All wall
// clock and DOM: the sim and the run never learn of it.

interface Ceremony {
  /** reveal `elm` at `at` ms — it gets the hidden class now, `is-in` then */
  reveal<T extends HTMLElement | null>(elm: T, at: number, cls?: string): T;
  act(at: number, fn: () => void): void;
  /** roll `elm`'s text from `from`; each step adds to the target at its cue.
   *  `cue` hears the roll (0..1) while it moves and once `landed`, with the
   *  value, so a listener can tell the last landing */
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
      // an exponential that snaps the last few points, floored so a big bonus
      // still arrives rather than crawls
      const was = shown;
      if (skipped) shown = target;
      else if (shown < target) shown = Math.min(target, shown + Math.max((target - shown) * 8 * dt, 900 * dt));
      scoreEl.textContent = num(Math.round(shown));
      if (shown < target) waiting = true;
      // the count is heard while it moves, and lands when it stops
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

const reached = (run: Run): string => hhmm(run.path.length ? run.path[run.path.length - 1].hour : clockOf(run.place).from);

/** where and how hard: the eyebrow every ending leads with */
const whichNight = (run: Run): string => (run.siege
  ? `${CONFIG.scenes[run.place].name} · Endless`
  : `${CONFIG.scenes[run.place].name} · ${CONFIG.difficulty[run.tier].name}${run.dread > 0 ? ` · Dread ${run.dread}` : ''}`);

/** the player's count of a wave: the sim's index, from one */
export const waveOf = (k: number): string => `Wave ${k + 1}`;

/** what the night opened, as rows: the one moment progress is visible */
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

/** the contracts the night finished, as rows, what each pays in the tint */
function doneRows(ids: string[]): (Node | null)[] {
  const rows = ids.map((id) => contractOf(id)).filter((d): d is NonNullable<typeof d> => d !== undefined);
  if (!rows.length) return [];
  return [
    sectionHeader({ title: 'Contracts done' }),
    group(...rows.map((d) => row({ kind: 'value', title: d.name, subtitle: d.line, detail: scrap(d.pay, { sign: '+' }), detailTone: 'tint' }))),
    footnote('Take them on the Contracts tab.'),
  ];
}

const nightsOf = (n: number): string => `${n} ${n === 1 ? 'night' : 'nights'}`;

/** what the night did to the people, a row each: who rose, who is hurt, who
 *  is on the road, who came home, turned, ended or joined */
function newsRows(n: News | null): HTMLElement[] {
  if (!n) return [];
  const rows: HTMLElement[] = [];
  const o = n.out;
  if (o && n.fell) {
    rows.push(row({ kind: 'value', title: `${fullName(o)} is missing`, subtitle: `Holding out where they fell. Clear that board yourself within ${nightsOf(holdOf(o))} to bring them home.`, detail: 'Missing', detailTone: 'tint' }));
  } else if (o) {
    if (n.rank) rows.push(row({ kind: 'value', title: fullName(o), subtitle: n.rank.trait ? `A new trait: ${n.rank.trait}.` : `${num(o.record.dawns)} dawns survived.`, detail: n.rank.name, detailTone: 'gold' }));
    if (o.wounds > 0) {
      const heals = CONFIG.people.kinds[o.kind].heals;
      const lives = livesOf(o, CONFIG.run.lives);
      rows.push(row({
        kind: 'value',
        title: `${shortName(o)} is ${heals ? 'wounded' : 'damaged'}`,
        subtitle: heals ? 'A wound heals every night someone else goes out, or at the Camp, for scrap.' : 'A machine is repaired at the Camp, for scrap.',
        detail: `${lives} ${lives === 1 ? 'life' : 'lives'}`, detailTone: 'danger',
      }));
    }
  }
  if (n.home) rows.push(row({ kind: 'value', title: `${fullName(n.home)} came home`, subtitle: 'Found holding out, wounded, with everything they carried.', detail: 'Home', detailTone: 'state' }));
  if (n.turned) rows.push(row({ kind: 'value', title: `${fullName(n.turned)} has turned`, subtitle: 'Put them down where they fell to take back what they carry.', detail: 'Turned', detailTone: 'danger' }));
  for (const m of n.ended) {
    rows.push(row({
      kind: 'value', title: fullName(m.who),
      subtitle: m.end === 'rest' ? 'You put them down. They are at rest.' : m.end === 'scrapped' ? 'Its core can be rebuilt at the Camp.' : 'Lost on the road.',
      detail: m.end === 'rest' ? 'At rest' : m.end === 'scrapped' ? 'Scrapped' : 'Lost', detailTone: m.end === 'lost' ? 'danger' : undefined,
    }));
  }
  for (const j of n.joined) rows.push(row({ kind: 'value', title: `${fullName(j)} joined`, subtitle: `${kindName(j)} ${CONFIG.roles[j.role].word} · ${traitLine(j)}`, detail: j.joined === 'shelter' ? 'From a shelter' : 'Off the road', detailTone: 'state' }));
  if (!rows.length) return [];
  return [sectionHeader({ title: 'Survivors' }), group(...rows)];
}

function route(run: Run): HTMLElement {
  return group(...run.path.map((node, i) => row({
    kind: 'value',
    title: CONFIG.night.types[node.type].label,
    subtitle: `${CONFIG.scenes[node.scene].name} · ${hhmm(node.hour)}`,
    detail: run.stars[i] > 0 ? stars(run.stars[i]) : undefined,
  })));
}

/** where the run landed on the day, filled in when the server has replayed it */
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

/** the foot of an ending: the one Filled action and Home, pinned to the bottom */
function endingFoot(v: View, a: RunActions): HTMLElement {
  // Another go is the same campaign, through the loadout over Tonight; a dawn
  // that can walk on leads with the next place, going home under it.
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

/** what the fallen meant tonight: what came back from one put down, and what
 *  stays on the road with the one this night leaves */
/** what came back off a turned fallen put down; someone brought home is
 *  the news's to say */
function recoveredRows(run: Run): HTMLElement[] {
  if (!run.recovered || run.rescued) return [];
  return [row({ kind: 'value', title: 'Recovered from your fallen', subtitle: carriedLine(run.recovered.balls, run.recovered.scrap, run.recovered.paddle), detail: 'Back', detailTone: 'state' })];
}

/** a shield, a pack and some scrap, in a line: "The Cordon · Frost ×2 · 60 scrap" */
function carriedLine(balls: Record<BallKind, number>, scrap: number, shield: PaddleKind | null = null): string {
  return [shield && shield !== 'hands' ? CONFIG.paddles[shield].name : '', packLine(balls), scrap > 0 ? `${num(scrap)} scrap` : ''].filter(Boolean).join(' · ') || 'Nothing';
}

// ── W10 · Overrun ─────────────────────────────────────────────────────────

function overrun(v: View, best: number, a: RunActions): Screen {
  const { run } = v;
  // walking away is not being overrun: only a loss gets the red
  const lost = run.outcome === 'overrun';
  // a siege ends one way, read against the day: the wave, the score, the bests
  if (run.siege && v.siege) {
    const sg = v.siege;
    const dayBest = run.score > 0 && run.score >= sg.today;
    const everBest = run.score > 0 && run.score >= sg.all;
    const day = ledger([
      ['Best today', num(Math.max(sg.today, run.score)), `${waveOf(Math.max(sg.wave, run.wave))} at the deepest`],
      ['Runs today', num(sg.runs)],
      ['Best ever', num(Math.max(sg.all, run.score))],
    ]);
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
    chrome: { scrim: 0.6 },
    body: el('div', 'run run--result',
      el('div', 'run__scroll',
        el('div', `run__result${lost ? ' run__result--lost' : ''}`,
          // red, once
          el('h1', { class: 'run__title t-large-title', text: lost ? 'Overrun' : 'You walked away' }),
          el('p', { class: 'run__line t-subhead', text: `${whichNight(run)} · ${hhmm(run.node.hour)}` }),

          // what you keep comes before what you lost
          sectionHeader({ title: 'You keep' }),
          ledger([
            ['Scrap banked', scrap(take.banked), take.left > 0 ? `Half of what the night earned · ${incomeLine(run)}` : incomeLine(run)],
            ['Reached', reached(run)],
            ['Boards survived', `${run.totals.boards} of ${run.length}`],
            ['Best night', num(best)],
          ]),
          recovered.length ? group(...recovered) : null,
          ...doneRows(v.nightDone),
          ...newsRows(v.news),
          // what stays on the road with them
          fallenHere ? sectionHeader({ title: 'On the road' }) : null,
          fallenHere ? group(row({
            kind: 'value',
            title: `${CONFIG.scenes[run.place].name} · board ${run.depth + 1}`,
            subtitle: `${v.news?.out ? shortName(v.news.out) : 'Your fallen'} has ${carriedLine(run.carried, take.left, run.paddleKind)}.`,
            detail: 'Waiting',
            detailTone: 'tint',
          })) : null,
          // red, twice — the budget spent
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
  // the sky sweeps to morning behind this screen (kicked in main.ts)
  const body = el('div', 'run run--result');
  const c = ceremony(body);
  const scoreEl = el('div', { class: 'run__score t-title-1' });
  const recovered = recoveredRows(run);
  // the morning is its own music: the count rolls under it unheard
  a.finale?.('begin', 4.5);
  c.tally(scoreEl, 0)(run.score, 500);
  c.act(300, () => a.finale?.('dawn'));
  // banked before this screen builds, so a run that set the best is the best
  const bestLine = run.score > 0 && run.score >= best
    ? el('div', { class: 'run__verdict t-subhead', text: 'Your best night.' })
    : null;

  body.append(
    el('div', 'run__scroll',
      el('div', 'run__result',
        c.reveal(el('div', { class: 'run__eyebrow t-section', text: run.leg > 0 ? `${whichNight(run)} · the walk, place ${run.leg + 1}` : whichNight(run) }), 0),
        c.reveal(el('h1', { class: 'run__title t-large-title', text: 'Dawn' }), 300, 'run__cue run__cue--stamp'),
        c.reveal(scoreEl, 600),
        c.reveal(el('div', { class: 'run__stars run__stars--big' },
          el('span', { class: 'run__stars-on', text: `★ ${earned}` }),
          el('span', { class: 'run__stars-off', text: ` / ${run.length * 3}` }),
        ), 1150),
        bestLine ? c.reveal(bestLine, 1450) : null,

        // what it opened leads the lists: the one thing here that changes the game
        v.unlocked.length ? c.reveal(sectionHeader({ title: 'Opened' }), 1550) : null,
        v.unlocked.length ? c.reveal(openedRows(v.unlocked), 1550) : null,
        ...doneRows(v.nightDone).map((n) => c.reveal(n as HTMLElement, 1575)),
        ...newsRows(v.news).map((n) => c.reveal(n, 1590)),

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
        v.walk ? c.reveal(footnote(`Walk on and all of it comes with you, with your lives and your perks. Bank it at a later dawn, or fall and it stays with your fallen.`), 1900) : null,
      ),
    ),
    endingFoot(v, a),
  );

  return {
    id: 'dawn',
    // the morning is the brightest picture, so a darker scrim under the text
    chrome: { scrim: 0.66 },
    body,
    release: () => c.release(),
  };
}

// ── the board cleared, between the board and the map ──────────────────────

function bonusLine(why: string, pts: number): HTMLElement {
  return el('div', 'run__bonus',
    el('span', { class: 'run__bonus-why t-subhead', text: why }),
    el('span', { class: 'run__bonus-pts t-subhead', text: `+${num(pts)}` }),
  );
}

/** The board cleared, as a ceremony: the bonuses land and the score rolls, the
 *  stars light one by one, the verdict answers (`CONFIG.score.verdicts`). The
 *  button is tappable from the first frame. */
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
  // The ending is played (`FINALE`): the count climbs the key, the stars the
  // triad, the verdict is the cadence. A tap that lands the card at once hears
  // only the total and the verdict.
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
    // a contract finished on this board is said the board it happens
    ...v.done.map((id) => contractOf(id)).filter((d) => d !== undefined).map((d) =>
      c.reveal(el('div', { class: 'run__contract t-subhead', text: `${d!.name} · done` }), 2300)),
    // the fallen put down on this board: the pack is back; someone holding
    // out on it: they are coming home
    ...(sim.stats.fallen === 1 && run.recovered
      ? [c.reveal(el('div', { class: 'run__contract t-subhead', text: `Your pack is back · ${carriedLine(run.recovered.balls, run.recovered.scrap)}` }), 2300)]
      : []),
    ...(run.rescued && run.recovered && run.fallen?.depth === run.node.depth
      ? [c.reveal(el('div', { class: 'run__contract t-subhead', text: `${v.onRoad ? shortName(v.onRoad) : 'Your fallen'} held out · coming home with ${carriedLine(run.recovered.balls, run.recovered.scrap, run.recovered.paddle)}` }), 2300)]
      : []),
    c.reveal(button({
      text: run.owed ? 'Take stock' : 'The road on',
      style: 'filled', role: 'primary', onTap: () => a.onNext(),
    }), 2420),
  );

  return { id: 'cleared', chrome: { scrim: 0.55 }, body, release: () => c.release() };
}

// ── W9 · Paused ───────────────────────────────────────────────────────────

/** W9. Reached by the top edge or the menu glyph. Resume is Filled; Leave for
 *  now is Gray and costs nothing; Give up is Destructive and asks first
 *  (`giveUpSheet`). */
function paused(v: View, a: RunActions): Screen {
  const { sim, run } = v;
  const held = run.perks.map((id) => CONFIG.perks[id].name);
  // a siege is a sitting: no leaving it for now, only ending it at its score
  const siege = run.siege;
  return {
    id: 'pause',
    chrome: {
      // put away, it resumes; never by a tap on the board behind, where a
      // thumb reaching for the shield would
      sheet: {
        title: 'Paused',
        line: siege
          ? `${whichNight(run)} · ${waveOf(Math.max(0, sim.waveOn))}`
          : `${whichNight(run)} · board ${run.depth + 1} of ${run.length} · ${hhmm(sim.encounter.hour)}`,
        control: 'none', ground: false, onClose: () => a.onResume(),
      },
      scrim: 0.35,
    },
    body: sheetBody(
      group(
        row({ kind: 'value', title: 'Score', detail: num(sim.score) }),
        row({ kind: 'value', title: 'Lives', detail: String(sim.lives) }),
        row({ kind: 'value', title: 'Shield', detail: `${sim.shield} of ${sim.maxShield} pips`, detailTone: sim.shield > 0 ? 'state' : undefined }),
        // the night's, not banked yet: half is the fallen's if it ends here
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

/** The one confirm in the game: giving up is falling, and a destructive button
 *  one row under Resume is a slip away. A sheet over whatever asked, the cost
 *  said once, the way back Gray. */
export function giveUpSheet(run: Run, shell: Shell, onConfirm: () => void, standing: { score: number; wave: number } | null = null, who: Person | null = null): Screen {
  // a siege ends at its score: the sim's (`standing`), the run's copy being
  // stale while the board is open
  if (run.siege) {
    return {
      id: 'giveup',
      chrome: {
        sheet: { title: `${END_RUN}?`, line: `${whichNight(run)} · ${waveOf(standing?.wave ?? run.wave)}`, control: 'none', onClose: () => shell.pop() },
        scrim: 0.4,
      },
      body: sheetBody(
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
    chrome: {
      sheet: { title: 'Give up the night?', line: `${whichNight(run)} · board ${run.depth + 1} of ${run.length}`, control: 'none', onClose: () => shell.pop() },
      scrim: 0.4,
    },
    body: sheetBody(
      group(
        // the boards survived paid as they cleared; half stays with the fallen
        row({ kind: 'value', title: 'Scrap banked', subtitle: `Half of what the night earned · ${incomeLine(run, true)}`, detail: scrap(run.takings(true).banked) }),
        // …and who stays on the road: giving up is falling
        who ? row({ kind: 'value', title: fullName(who), subtitle: `Left where they stand, holding out for ${nightsOf(holdOf(who))}`, detail: 'Missing', detailTone: 'danger' }) : null,
        packLine(run.carried) || run.takings(true).left > 0 || run.paddleKind !== 'hands'
          ? row({ kind: 'value', title: who ? `${shortName(who)} keeps` : 'Your fallen keeps', subtitle: carriedLine(run.carried, run.takings(true).left, run.paddleKind), detail: 'On the road', detailTone: 'tint' })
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
  if (id === 'title') {
    return startScreen({
      newcomer: v.newcomer,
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
