// The people (docs/systems/survivors.md): who is at the Camp and who is gone.
// The roster's cards and dock, a person's page, the gate's recruits, the
// memorial, and the words every screen says a person in — one home, so a
// survivor reads the same on the Camp, the loadout, the map and an ending.

import { CONFIG } from '../../config.ts';
import { bunkFree, bunksOf, bunksUsed, buildBunks, chosenTier, dismiss, nextBunks, rebuild, recruit, recruitPrice, recruitTaken, recruitsOn, rename, mend, mendPrice, type Fallen, type Profile } from '../../meta/profile.ts';
import { fullName, livesOf, rankOf, shortName, type Joined, type Person, type Remembered } from '../../meta/people.ts';
import { dayIndex } from '../../meta/daily.ts';
import { el } from '../el.ts';
import { hhmm, num } from '../format.ts';
import { faceOf, standOf } from '../faces.ts';
import { button, chip, deck, field, footnote, group, poster, row, scrap, sectionHeader, sheetBody, tile, type Tone } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { liveCard, liveHero, packLine, type SurvivorActions } from './loadout.ts';
import { FROM_CAMP, buySheet, itemScreen, kitStrip, stat, watchesStood, type From } from './item.ts';
import { rowContracts } from './contracts.ts';
import { openPage, stackOf, type Between, type Page } from './between-shell.ts';

const P = CONFIG.people;

// ── the words ─────────────────────────────────────────────────────────────

export const rankName = (p: Person): string => P.ranks[rankOf(p)].name;
/** "Veteran Sentry": the eyebrow wherever a person is named */
export const standingOf = (p: Person): string => `${rankName(p)} ${CONFIG.roles[p.role].word}`;
export const kindName = (p: Person): string => P.kinds[p.kind].name;
/** "Broad · Night owl" */
export const traitLine = (p: Person): string => p.traits.map((id) => CONFIG.traits[id].name).join(' · ');

/** their wounds, said; null when whole */
export function woundsLine(p: Person): string | null {
  if (p.wounds === 0) return null;
  const lives = livesOf(p, CONFIG.run.lives);
  const what = P.kinds[p.kind].heals ? (p.wounds === 1 ? 'Wounded' : `${p.wounds} wounds`) : 'Damaged';
  return `${what} · out with ${lives} ${lives === 1 ? 'life' : 'lives'}`;
}

/** the chip a card or a tile wears: how they are, when it is not whole */
export function woundChip(p: Person): HTMLElement | null {
  if (p.wounds === 0) return null;
  return chip(P.kinds[p.kind].heals ? (p.wounds === 1 ? 'Wounded' : `${p.wounds} wounds`) : 'Damaged', 'danger');
}

/** where on the road: "board 3 of Halloway Street" */
export const boardOf = (f: Fallen): string => `board ${f.depth + 1} of ${CONFIG.scenes[f.place].name}`;

const nights = (n: number): string => `${n} ${n === 1 ? 'night' : 'nights'}`;

/** the one line about the fallen, as Tonight and the Camp say it */
export function fallenLine(f: Fallen): string {
  const who = f.who ? shortName(f.who) : 'Your fallen';
  if (f.nights > 0) return `${who} is holding out on ${boardOf(f)}. ${nights(f.nights)} left to bring them home.`;
  return `${who} has turned. They walk ${boardOf(f)}, carrying ${carried(f)}.`;
}

/** what the fallen carries: "the Cordon, Frost ×2, 60 scrap" */
export function carried(f: Pick<Fallen, 'paddle' | 'balls' | 'scrap'>): string {
  return [f.paddle !== 'hands' ? CONFIG.paddles[f.paddle].name : '', packLine(f.balls), f.scrap > 0 ? `${num(f.scrap)} scrap` : ''].filter(Boolean).join(', ') || 'nothing';
}

/** their story in a line: how they came, and how long they have lasted */
export function storyOf(p: Person): string {
  const r = p.record;
  if (r.nights === 0) return `${JOINED[p.joined]}. Never been out.`;
  return `${JOINED[p.joined]}. ${nights(r.nights)}, ${num(r.dawns)} ${r.dawns === 1 ? 'dawn' : 'dawns'}.`;
}

const JOINED: Record<Joined, string> = {
  start: 'One of the first',
  recruit: 'Came to the gate',
  shelter: 'Found at a shelter',
  rebuilt: 'Rebuilt from its core',
};

/** how a story ended, in a line: "Lost on board 3 of the Park, 01:30" */
export function endLine(m: Remembered): string {
  const where = `${CONFIG.scenes[m.place].name}, ${hhmm(m.hour)}`;
  return m.end === 'rest' ? `Laid to rest · ${where}` : m.end === 'scrapped' ? `Scrapped · ${where}` : `Lost · ${where}`;
}

/** someone on the roster as a tile: their portrait, their standing and
 *  traits, and how they are (the picker's, the free side's shelf) */
export function survivorTile(who: Person, equipped: string | null, a: SurvivorActions): HTMLElement {
  const on = who.id === equipped;
  const hurt = woundsLine(who);
  return tile({
    name: fullName(who),
    line: `${standingOf(who)} · ${traitLine(who)}`,
    state: on ? 'equipped' : 'owned',
    badge: on ? 'Going out' : undefined,
    note: hurt ?? (on ? 'Going out' : a.onOpen ? kindName(who) : 'Tap to send out'),
    noteTone: hurt ? 'danger' : on ? 'state' : undefined,
    art: faceOf(who),
    onTap: on && !a.onOpen ? undefined : () => (a.onOpen ?? a.onPick)?.(who.id),
  });
}

export const survivorTiles = (profile: Profile, equipped: string | null, a: SurvivorActions): HTMLElement[] =>
  profile.roster.map((who) => survivorTile(who, equipped, a));

// ── the roster, on the Camp ───────────────────────────────────────────────

interface Card { el: HTMLElement; plate: HTMLCanvasElement | null; who: Person; home: boolean }

/** a roster card: the person drawn live in their kit, their rank and role,
 *  their traits, and how they are */
function rosterCard(c: Between, here: Page[], who: Person): Card {
  const live = liveCard(who);
  const w = woundsLine(who);
  const card = poster({
    art: live.node,
    eyebrow: standingOf(who),
    title: fullName(who),
    corner: woundChip(who),
    line: traitLine(who),
    fact: w ?? `${kindName(who)} · ${num(who.record.dawns)} ${who.record.dawns === 1 ? 'dawn' : 'dawns'}`,
    factTone: w ? 'tint' : 'plain',
    onTap: () => openPage(c, here, personPage(who.id)),
    label: `${fullName(who)}'s page`,
  });
  return { el: card.el, plate: live.plate, who, home: true };
}

/** the one on the road: their photograph, drained, and what can still be done */
function fallenCard(c: Between, here: Page[], f: Fallen & { who: Person }): Card {
  const card = poster({
    art: el('div', 'k-live', faceOf(f.who, true)),
    eyebrow: f.nights > 0 ? 'Missing' : 'Turned',
    tone: 'tint',
    title: fullName(f.who),
    corner: chip(f.nights > 0 ? nights(f.nights) : 'Turned', f.nights > 0 ? 'tint' : 'danger'),
    line: fallenLine(f),
    shut: true,
    onTap: () => openPage(c, here, fallenPage),
    label: `${fullName(f.who)}, on the road`,
  });
  return { el: card.el, plate: null, who: f.who, home: false };
}

/** go where the fallen is, at the difficulty last chosen there */
const goTo = (c: Between, f: Fallen): void => c.onPick(f.place, chosenTier(c.profile, f.place));

/** the dock under the card in the middle: their kit strip over Play, or for
 *  the one on the road, the way to them */
function dockOf(c: Between, here: Page[], card: Card): Node[] {
  const f = c.profile.fallen;
  if (!card.home && f) {
    return [
      group(row({
        kind: 'plain',
        title: f.nights > 0 ? 'Bring them home' : 'Lay them to rest',
        subtitle: f.nights > 0
          ? `Clear ${boardOf(f)} yourself within ${nights(f.nights)}, and they come home with what they carry.`
          : `Put them down on ${boardOf(f)} to take back what they carry.`,
      })),
      button({ text: `Go to ${CONFIG.scenes[f.place].name}`, style: 'filled', role: 'primary', onTap: () => goTo(c, f) }),
    ];
  }
  return [
    kitStrip(c, here, card.who.id),
    c.suspended
      ? button({ text: 'Continue the night', style: 'filled', role: 'primary', onTap: c.onContinue })
      : button({ text: `Play · ${CONFIG.scenes[c.run.place].name}`, style: 'filled', role: 'primary', onTap: c.onPlay }),
  ];
}

/** a plate that left the middle shows its portrait again */
function clearPlate(plate: HTMLCanvasElement | null): void {
  plate?.getContext('2d')?.clearRect(0, 0, plate.width, plate.height);
}

/** The Survivors part: the roster as a deck (the one on the road last), the
 *  dock, and under them the gate, the bunks and the memorial. */
export function rosterPart(c: Between, here: Page[]): Node[] {
  const p = c.profile;
  const f = p.fallen;
  const cards = p.roster.map((who) => rosterCard(c, here, who));
  if (f?.who) cards.push(fallenCard(c, here, { ...f, who: f.who }));
  const start = Math.max(0, p.roster.findIndex((x) => x.id === p.survivor));
  const dock = el('div', 'cp-dock');
  let heroAt = -1;
  const settle = (i: number): void => {
    const card = cards[i];
    // a card at rest is the survivor, if at the Camp: taken up with their
    // kit, no redraw
    if (card.home && card.who.id !== c.profile.survivor) c.onSurvivor(card.who.id);
    if (heroAt !== i) { clearPlate(cards[heroAt]?.plate ?? null); heroAt = i; }
    if (card.plate) c.onHero(card.plate, card.who);
    dock.replaceChildren(...dockOf(c, here, card));
  };
  const d = deck({ cards: cards.map((x) => x.el), names: cards.map((x) => fullName(x.who)), start, label: 'Survivors', onSettle: settle });
  settle(start);
  return [el('div', 'cp-roster', d.el), dock, ...gate(c, here), ...campRows(c, here)];
}

/** the day's recruits not yet taken in, a tile each */
function gate(c: Between, here: Page[]): Node[] {
  const p = c.profile;
  const day = dayIndex();
  const waiting = recruitsOn(p, day).map((who, i) => ({ who, i })).filter(({ i }) => !recruitTaken(p, day, i));
  return [
    sectionHeader({ title: 'At the gate' }),
    waiting.length
      ? el('div', 'ld-tiles', ...waiting.map(({ who, i }) => {
        const price = recruitPrice(who);
        return tile({
          name: fullName(who),
          line: `${kindName(who)} ${CONFIG.roles[who.role].word} · ${traitLine(who)}`,
          note: scrap(price),
          noteTone: p.scrap >= price && bunkFree(p) ? 'tint' : undefined,
          art: faceOf(who),
          onTap: () => openPage(c, here, recruitPage(day, i)),
        });
      }))
      : group(row({ kind: 'plain', title: 'Nobody else today', subtitle: 'Others come to the gate after midnight.' })),
    footnote(`${num(P.recruits)} come to the gate a day, each needing a bunk. Shelters on the road may hold someone too.`),
  ];
}

/** the bunks and the memorial */
function campRows(c: Between, here: Page[]): Node[] {
  const p = c.profile;
  const next = nextBunks(p);
  return [
    sectionHeader({ title: 'The Camp' }),
    group(
      row({
        kind: 'value',
        title: 'Bunks',
        subtitle: `${num(bunksUsed(p))} of ${num(bunksOf(p))} taken${next ? ` · room for ${next.to} next` : ''}`,
        detail: next
          ? button({
            text: `Build · ${num(next.price)} scrap`, label: el('span', null, 'Build · ', scrap(next.price)),
            style: 'tinted', small: true, disabled: p.scrap < next.price,
            onTap: () => c.shell.push(() => buySheet(c, `Bunks for ${next.to}`, el('span'), next.price, () => c.onProfile(buildBunks(c.profile), stackOf(here)))),
          })
          : 'All built',
      }),
      row({
        kind: p.memorial.length ? 'navigation' : 'plain',
        title: 'Remembered',
        subtitle: p.memorial.length ? `${num(p.memorial.length)} ${p.memorial.length === 1 ? 'name' : 'names'}` : 'Nobody lost yet',
        dim: p.memorial.length === 0,
        onTap: p.memorial.length ? () => openPage(c, here, memorialPage) : undefined,
      }),
    ),
  ];
}

// ── a person's page ───────────────────────────────────────────────────────

/** the sections every page about a person has: their traits and the rank's
 *  next, what their role brings, and their service */
function about(c: Between, who: Person): (Node | null)[] {
  const role = CONFIG.roles[who.role];
  const at = rankOf(who);
  const next = P.ranks.slice(at + 1).find((r) => r.traits > P.ranks[at].traits) ?? null;
  return [
    sectionHeader({ title: 'Traits' }),
    group(
      ...who.traits.map((id) => row({ kind: 'plain', title: CONFIG.traits[id].name, subtitle: CONFIG.traits[id].line })),
      next ? row({ kind: 'plain', title: `Another at ${next.name}`, subtitle: `${num(Math.max(0, next.dawns - who.record.dawns))} more dawns`, dim: true }) : null,
    ),
    sectionHeader({ title: `The ${role.word}` }),
    group(
      role.ability
        ? row({ kind: 'plain', title: role.ability.name, subtitle: role.ability.line })
        : row({ kind: 'plain', title: 'Nothing but nerve', subtitle: 'The shield, the ball, and nerve.' }),
      // the dive's one price (its reach is in arena units, which mean nothing)
      role.dive ? row({ kind: 'value', title: 'Down after a save', detail: `${role.dive.down.toFixed(1)} s` }) : null,
    ),
    ...(role.relief ? watchesStood(c) : []),
    // a record only once there is one: a recruit has never been out
    ...(who.record.nights === 0 ? [] : service(who)),
  ];
}

/** their record: the strip, and the rows under it */
function service(who: Person): Node[] {
  const at = rankOf(who);
  const up = P.ranks[at + 1] ?? null;
  return [
    sectionHeader({ title: 'Service' }),
    el('div', 'it-stats', stat(num(who.record.nights), 'Nights'), stat(num(who.record.dawns), 'Dawns'), stat(num(who.record.best), 'Best night')),
    group(
      row({ kind: 'value', title: 'Rank', subtitle: up ? `${up.name} at ${num(up.dawns)} dawns` : 'As high as it goes', detail: rankName(who) }),
      row({ kind: 'value', title: 'Boards', detail: num(who.record.boards) }),
      row({ kind: 'value', title: 'Put down', detail: num(who.record.kills) }),
      row({ kind: 'value', title: kindName(who), detail: JOINED[who.joined] }),
    ),
  ];
}

/** how they are: wounds, what mends them, and mending them now */
function woundRows(c: Between, here: Page[], who: Person): (Node | null)[] {
  const w = woundsLine(who);
  if (!w) return [];
  const heals = P.kinds[who.kind].heals;
  const price = mendPrice(who);
  const verb = heals ? 'Mend' : 'Repair';
  return [
    sectionHeader({ title: heals ? 'Wounds' : 'Damage' }),
    group(row({
      kind: 'value',
      title: w,
      subtitle: heals ? 'A wound heals every night someone else goes out, or now, for scrap.' : 'A machine does not heal. It is repaired here.',
      detail: button({
        text: `${verb} · ${num(price)} scrap`, label: el('span', null, `${verb} · `, scrap(price)),
        style: 'tinted', small: true, disabled: c.profile.scrap < price,
        onTap: () => c.onProfile(mend(c.profile, who.id), stackOf(here)),
      }),
    })),
  ];
}

/** someone at the Camp: their kit, how they are, who they are; and their name
 *  to change, or to send them away */
export const personPage = (id: string, from: From = FROM_CAMP): Page => (c, here) => {
  const who = c.profile.roster.find((x) => x.id === id);
  // gone since the page was pushed (dismissed, or fallen): the memorial's
  if (!who) return memorialPage(c, here);
  const chosen = c.profile.survivor === id;
  return itemScreen(c, {
    id: `person-${id}`, back: from.back, tab: from.tab, name: fullName(who), line: storyOf(who),
    art: liveHero(c.onHero, who), hero: 'live', colour: standOf(who),
    chip: chosen ? { text: 'Going out', tone: 'state' } : null,
    eyebrow: `${standingOf(who)} · ${kindName(who)}`,
    body: [
      sectionHeader({ title: 'Standing in' }),
      kitStrip(c, here, who.id, shortName(who)),
      ...woundRows(c, here, who),
      ...about(c, who),
      ...rowContracts(c, { role: who.role }, stackOf(here)),
      sectionHeader({ title: 'At the Camp' }),
      group(
        row({ kind: 'navigation', title: 'Name', subtitle: fullName(who), onTap: () => c.shell.push(() => renameSheet(c, here, who)) }),
        c.profile.roster.length > 1
          ? row({ kind: 'navigation', title: 'Send away', subtitle: 'They leave the Camp for good', onTap: () => c.shell.push(() => dismissSheet(c, here, who)) })
          : null,
      ),
      c.suspended && c.run.bearer.id === id ? footnote('A change is the next night’s.') : null,
    ],
    foot: chosen
      ? button({ text: 'Going out next', style: 'gray', disabled: true })
      : button({ text: 'Send out next', style: 'filled', role: 'primary', onTap: () => c.onSurvivor(id, stackOf(here)) }),
  });
};

/** one of the day's recruits: who they would be, for their price and a bunk */
export const recruitPage = (day: number, i: number, from: From = FROM_CAMP): Page => (c, here) => {
  const p = c.profile;
  const who = recruitsOn(p, day)[i];
  const price = recruitPrice(who);
  const room = bunkFree(p);
  const take = (): void => c.onProfile(recruit(c.profile, day, i), stackOf(here.slice(0, -1)));
  const foot = recruitTaken(p, day, i) ? button({ text: 'At the Camp', style: 'gray', disabled: true })
    : !room ? button({ text: 'No bunk free', style: 'gray', disabled: true })
      : p.scrap >= price
        ? button({
          text: `Take in · ${num(price)} scrap`, label: el('span', null, 'Take in · ', scrap(price)),
          style: 'filled', role: 'primary',
          onTap: () => c.shell.push(() => buySheet(c, fullName(who), faceOf(who), price, take)),
        })
        : button({ text: `${num(price)} scrap · ${num(price - p.scrap)} more`, label: el('span', null, scrap(price), ` · ${num(price - p.scrap)} more`), style: 'gray', disabled: true });
  return itemScreen(c, {
    id: `recruit-${who.id}`, back: from.back, tab: from.tab, name: fullName(who), line: CONFIG.roles[who.role].hook,
    art: liveHero(c.onHero, who, 'hands'), hero: 'live', colour: standOf(who),
    chip: { text: 'At the gate', tone: 'tint' },
    eyebrow: `${CONFIG.roles[who.role].word} · ${kindName(who)}`,
    body: [
      ...about(c, who),
      room ? null : footnote('Every bunk is taken. Build more, or send someone away.'),
    ],
    foot,
  });
};

/** the one on the road */
const fallenPage: Page = (c, here) => {
  const f = c.profile.fallen;
  if (!f?.who) return memorialPage(c, here);
  const who = f.who;
  return itemScreen(c, {
    id: `fallen-${who.id}`, back: 'Camp', tab: 'camp', name: fullName(who), line: fallenLine(f),
    art: faceOf(who, true), colour: standOf(who),
    chip: f.nights > 0 ? { text: 'Missing', tone: 'tint' } : { text: 'Turned', tone: 'danger' as Tone },
    eyebrow: `${standingOf(who)} · ${kindName(who)}`,
    body: [
      sectionHeader({ title: 'With them' }),
      group(row({ kind: 'plain', title: carried(f), subtitle: f.nights > 0 ? 'Comes home with them.' : 'Taken back when they are put down.' })),
      ...about(c, who),
    ],
    foot: button({ text: `Go to ${CONFIG.scenes[f.place].name}`, style: 'filled', role: 'primary', onTap: () => goTo(c, f) }),
  });
};

/** a name on the memorial: who they were, and a machine's core to rebuild */
const rememberedPage = (index: number): Page => (c, here) => {
  const m = c.profile.memorial[index];
  if (!m) return memorialPage(c, here);
  const who = m.who;
  const room = bunkFree(c.profile);
  const price = P.rebuild;
  const foot = m.end !== 'scrapped' ? null
    : !room ? button({ text: 'No bunk free', style: 'gray', disabled: true })
      : c.profile.scrap >= price
        ? button({
          text: `Rebuild · ${num(price)} scrap`, label: el('span', null, 'Rebuild · ', scrap(price)),
          style: 'filled', role: 'primary',
          onTap: () => c.shell.push(() => buySheet(c, fullName(who), faceOf(who), price, () => c.onProfile(rebuild(c.profile, index), stackOf(here.slice(0, -1))))),
        })
        : button({ text: `${num(price)} scrap · ${num(price - c.profile.scrap)} more`, label: el('span', null, scrap(price), ` · ${num(price - c.profile.scrap)} more`), style: 'gray', disabled: true });
  return itemScreen(c, {
    id: `remembered-${index}`, back: 'Remembered', tab: 'camp', name: fullName(who), line: endLine(m),
    art: faceOf(who, true), colour: standOf(who),
    chip: { text: m.end === 'rest' ? 'At rest' : m.end === 'scrapped' ? 'Scrapped' : 'Lost', tone: 'neutral' },
    eyebrow: `${standingOf(who)} · ${kindName(who)}`,
    body: [
      m.end === 'scrapped' ? footnote('Its core survived. Rebuilt, it keeps its name, its record and its traits, and comes back with nothing in its hands.') : null,
      ...about(c, who),
    ],
    foot,
  });
};

/** everyone lost and laid to rest, the newest first */
export const memorialPage: Page = (c, here) => {
  const m = c.profile.memorial;
  const rows = m.map((x, i) => ({ x, i })).reverse().map(({ x, i }) => row({
    kind: 'navigation',
    title: fullName(x.who),
    subtitle: `${standingOf(x.who)} · ${endLine(x)}`,
    icon: faceOf(x.who),
    onTap: () => openPage(c, here, rememberedPage(i)),
  }));
  return itemScreen(c, {
    id: 'memorial', back: 'Camp', tab: 'camp', name: 'Remembered', line: 'Everyone the road took, and everyone you laid to rest.',
    // the newest faces, side by side
    art: el('div', 'it-faces', ...m.slice(-3).reverse().map((x) => faceOf(x.who, true))), chip: null,
    eyebrow: `${num(m.length)} ${m.length === 1 ? 'name' : 'names'}`,
    body: [rows.length ? group(...rows) : group(row({ kind: 'plain', title: 'Nobody yet', subtitle: 'Keep it that way.' }))],
    foot: null,
  });
};

// ── the sheets ────────────────────────────────────────────────────────────

/** a new name and nickname; an empty name keeps the one they have */
function renameSheet(c: Between, here: Page[], who: Person): Screen {
  const name = field({ value: who.name, placeholder: who.name, label: 'Name', maxLength: P.nameMax });
  const nick = field({ value: who.nickname, placeholder: 'None', label: 'Nickname', maxLength: P.nameMax });
  const done = (): void => {
    c.shell.pop();
    c.onProfile(rename(c.profile, who.id, { name: name.input.value, nickname: nick.input.value }), stackOf(here));
  };
  name.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') nick.input.focus(); });
  nick.input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(); });
  requestAnimationFrame(() => name.input.focus());
  return {
    id: 'rename',
    chrome: { sheet: { title: 'Their name', line: standingOf(who), control: 'none', onClose: () => c.shell.pop() }, scrim: 0.4 },
    body: sheetBody(
      sectionHeader({ title: 'Name' }),
      group(name.node),
      sectionHeader({ title: 'Nickname' }),
      group(nick.node),
      button({ text: 'Save', style: 'filled', role: 'primary', onTap: done }),
      button({ text: 'Cancel', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
    ),
  };
}

/** sending someone away asks first, and names what goes with them */
function dismissSheet(c: Between, here: Page[], who: Person): Screen {
  return {
    id: 'dismiss',
    chrome: { sheet: { title: `Send ${shortName(who)} away?`, line: standingOf(who), art: el('div', 'it-buy__art', faceOf(who)), control: 'none', onClose: () => c.shell.pop() }, scrim: 0.4 },
    body: sheetBody(
      group(
        row({ kind: 'value', title: fullName(who), subtitle: `${nights(who.record.nights)}, ${num(who.record.dawns)} dawns, ${traitLine(who)}`, detail: 'Gone', detailTone: 'danger' }),
        row({ kind: 'value', title: 'Their kit', subtitle: 'Shields and balls stay in the stash', detail: 'Kept' }),
      ),
      button({ text: `Send ${shortName(who)} away`, style: 'destructive', role: 'primary', onTap: () => { c.shell.pop(); c.onProfile(dismiss(c.profile, who.id), stackOf(here.slice(0, -1))); } }),
      button({ text: 'Keep them', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
      footnote('They are not remembered: nobody was lost.'),
    ),
  };
}
