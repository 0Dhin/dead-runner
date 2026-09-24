// THE STANDINGS ON SCREEN (2026-09-23): the Last Lodge's day, your name on
// it, and the sheets it needs — choosing a name, reporting one, and leaving
// the standings altogether. Drawn from the kit's rows (a place on the list is
// a Row's `rank`, yours its `mine`), and every read is ASYNCHRONOUS: a section
// is drawn at once with a line saying it is being read, and filled when the
// server answers, so a page never waits on the network to appear.
//
// TWO DEPTHS. The Lodge's own page carries a SUMMARY — the top five and
// where you stand — because the page is also the climb, your record and the
// place; the whole day (a hundred deep, today or yesterday, your place over
// it) is a page of its own behind *See all*. Yesterday is there because a
// day that has ended is the only one whose standings are final.
//
// "Standings", never "leaderboard" or "board": a board is what the player
// plays (`CLAUDE.md`'s one word per thing).

import { dayIndex } from '../../meta/daily.ts';
import { NAME_MAX, NAME_WHY, checkName } from '../../meta/names.ts';
import { podium } from '../../meta/podium.ts';
import { TOP_MAX, type DayStandings, type Standing } from '../../meta/protocol.ts';
import { el, fill } from '../el.ts';
import { num } from '../format.ts';
import { button, chip, field, footnote, group, row, rowGap, sectionHeader, segmented, type PosterFoot, type TabId } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import { betweenPage, statTile, type Between } from './between-shell.ts';
import { waveOf } from './run.ts';

/** how many of the day the Lodge's page shows before *See all* */
const SUMMARY = 5;

/** what is left of the player's own day, as they would say it — `short`
 *  drops the minutes while there are hours enough not to need them, for a
 *  line on a card that has one line to say it in */
export function untilMidnight(now = new Date(), short = false): string {
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const min = Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 60_000));
  const h = Math.floor(min / 60);
  if (short && h >= 2) return `${h} h`;
  return h > 0 ? `${h} h ${min % 60} min` : `${min} min`;
}

/** one place on the day. A name can be reported — never your own, and never
 *  one already hidden, which is drawn dim */
function standingRow(c: Between, s: Standing, refresh: () => void): HTMLElement {
  const tappable = !s.you && s.name !== null;
  return row({
    kind: 'value',
    rank: s.rank,
    title: s.name ?? 'Name hidden',
    subtitle: waveOf(s.wave),
    detail: num(s.score),
    mine: s.you,
    dim: s.name === null,
    chip: s.you ? chip('You', 'tint') : undefined,
    onTap: tappable ? () => c.shell.push(() => reportSheet(c, s, refresh)) : undefined,
  });
}

/**
 * A DAY AS ROWS: the first `head` places, then — when you stand below them —
 * a gap and your neighbours `span` either side, with the gap drawn only where
 * places are really skipped. The top and the neighbours can overlap (you at
 * eleven, the neighbours from nine), so a place is drawn once.
 */
function dayRows(c: Between, d: DayStandings, head: number, span: number, refresh: () => void): HTMLElement[] {
  const rows = d.top.slice(0, head).map((s) => standingRow(c, s, refresh));
  const you = d.you;
  if (!you || you.rank <= head) return rows;
  const byRank = new Map([...d.top, ...(d.around ?? [])].map((s) => [s.rank, s]));
  const near = [...byRank.values()]
    .filter((s) => s.rank > head && Math.abs(s.rank - you.rank) <= span)
    .sort((a, b) => a.rank - b.rank);
  if (near.length && near[0].rank > head + 1) rows.push(rowGap());
  for (const s of near) rows.push(standingRow(c, s, refresh));
  return rows;
}

/** the line under a day: how many are on it, and when it ends */
function dayLine(d: DayStandings, today: boolean): string {
  const on = `${num(d.total)} on the standings`;
  return today ? `${on}. A new day in ${untilMidnight()}.` : `${on}. Final.`;
}

/** a day that cannot be shown — unreachable, or nobody on it yet */
function emptyRow(d: DayStandings | null, today: boolean): HTMLElement {
  if (!d) return row({ kind: 'plain', title: 'The standings can’t be reached', subtitle: 'Your runs are kept and sent when they can be.' });
  return today
    ? row({ kind: 'plain', title: 'No runs yet today', subtitle: 'The first run of the day tops it.' })
    : row({ kind: 'plain', title: 'Nobody ran that day' });
}

/** THE ROW THAT OPENS THE NAME SHEET — your name as its value, and one short
 *  line only while there is something to do about it (a name given, or none
 *  yet): a phone has no room beside a name for a sentence, and it wrapped.
 *  Here, beside the Lodge's day, and on Account */
export function nameRow(c: Between, after: () => void): HTMLElement {
  const card = c.standings.card();
  return row({
    kind: c.standings.writes ? 'navigation' : 'value',
    title: 'Your name',
    subtitle: card?.named || !c.standings.writes ? undefined : card ? 'Choose your own' : 'Given on your first run',
    detail: card?.name ?? '—',
    dim: !c.standings.writes,
    onTap: c.standings.writes ? () => c.shell.push(() => nameSheet(c, after)) : undefined,
  });
}

/** the one line a page says when the player has turned posting off */
const postingOff = (c: Between): HTMLElement | null =>
  c.settings.standings ? null : footnote('Your runs are not posted. Settings › Account turns it back on.');

/**
 * THE LODGE'S DAY, on its own page: the top five, where you stand, how many
 * are on it and when it ends, *See all* for the rest, and your name — or
 * nothing at all when there is no server to read (`Standings.on`).
 */
export function lodgeStandings(c: Between, tab: TabId): (Node | null)[] {
  if (!c.standings.on) return [];
  const day = dayIndex();
  const slot = group(row({ kind: 'plain', title: 'Reading the standings…' }));
  const note = footnote('');
  note.hidden = true;
  const you = group();

  const draw = (d: DayStandings | null): void => {
    fill(you, nameRow(c, refresh));
    if (!d || d.total === 0) {
      fill(slot, emptyRow(d, true));
      note.hidden = true;
      return;
    }
    fill(slot, ...dayRows(c, d, SUMMARY, 1, refresh));
    note.textContent = dayLine(d, true);
    note.hidden = false;
  };

  function refresh(): void {
    const cached = c.standings.cached(day);
    if (cached) draw(cached);
    void c.standings.day(day).then(draw);
  }
  fill(you, nameRow(c, refresh));
  refresh();
  return [
    sectionHeader({ title: 'Today’s standings', action: { text: 'See all', onTap: () => c.shell.push(() => standingsPage(c, tab, refresh)) } }),
    slot,
    note,
    postingOff(c),
    you,
  ];
}

/**
 * THE LODGE'S CARD ON TONIGHT (2026-09-24), once the player has run it and
 * the day has been read: three places on the day (`meta/podium.ts`) where the
 * card's sentence was, and one line under them — the NEWS first (places lost
 * since your run: what the day did while you were away), then the one to
 * pass or the lead; and before you are on today's, yesterday's result, or how
 * many are on it and how long it has left. Your own row says "You": your name
 * is on the Lodge's page, and on a card this small the row has to be found at
 * a glance. Null when nothing has been read to say it from, and the card
 * says what it always said.
 */
export function lodgeFace(c: Between): PosterFoot | null {
  if (!c.standings.on) return null;
  const day = dayIndex();
  const d = c.standings.cached(day);
  if (!d) return null;
  const y = c.standings.cached(day - 1)?.you;
  const lastNight: PosterFoot | null = y
    ? { fact: `Yesterday you finished #${num(y.rank)} of ${num(c.standings.cached(day - 1)!.total)}`, factTone: y.rank <= 3 ? 'gold' : 'plain' }
    : null;
  if (d.total === 0) return { line: 'No runs yet today. The first run tops it.', ranks: [], fact: lastNight?.fact, factTone: lastNight?.factTone ?? 'plain' };

  const p = podium(d, c.standings.placedAt(day));
  const foot: PosterFoot = {
    line: undefined,
    ranks: p.rows.map((s) => ({
      rank: s.rank,
      name: s.you ? 'You' : s.name ?? 'Name hidden',
      score: num(s.score),
      you: s.you,
      dim: !s.you && s.name === null,
    })),
  };
  const you = d.you;
  if (!you) return { ...foot, ...(lastNight ?? { fact: `${num(d.total)} on today’s standings · ${untilMidnight(new Date(), true)} left`, factTone: 'plain' }) };
  if (p.passed > 0) return { ...foot, fact: `Down ${num(p.passed)} ${p.passed === 1 ? 'place' : 'places'} since your run`, factTone: 'tint' };
  if (you.rank === 1) return { ...foot, fact: p.below ? `First, ahead by ${num(you.score - p.below.score)}` : 'First on today’s standings', factTone: 'gold' };
  const tone = you.rank <= 3 ? 'gold' : 'plain';
  const a = p.above;
  if (!a) return { ...foot, fact: `#${num(you.rank)} of ${num(d.total)} today`, factTone: tone };
  const who = a.name ?? `#${num(a.rank)}`;
  const gap = a.score - you.score;
  return { ...foot, fact: gap > 0 ? `${num(gap)} behind ${who}` : `Level with ${who}`, factTone: tone };
}

/**
 * YESTERDAY, UNDER TONIGHT'S DOCK while the Lodge is the card in the middle
 * (2026-09-24): the day just ended, final — its top three, and your place in
 * it when you were lower. It stands where the dailies do under every other
 * card, because half of the daily pool (a dawn, a nest, boards survived, a
 * board with none through) is nothing the Lodge can move; the dailies are
 * still counted there, and are a tab away. A day's winners are on every
 * player's Tonight for the whole of the next day, which is a reason to win
 * one. Yesterday is final, so it is read once and not again while it is
 * fresh — a report is the one thing that re-reads it.
 */
export function yesterdaySection(c: Between, tab: TabId): (Node | null)[] {
  const day = dayIndex() - 1;
  const slot = group(row({ kind: 'plain', title: 'Reading the standings…' }));
  const note = footnote('');
  note.hidden = true;
  const draw = (d: DayStandings | null): void => {
    if (!d || d.total === 0) {
      fill(slot, emptyRow(d, false));
      note.hidden = true;
      return;
    }
    fill(slot, ...dayRows(c, d, 3, 0, () => read(true)));
    note.textContent = dayLine(d, false);
    note.hidden = false;
  };
  function read(again: boolean): void {
    const cached = c.standings.cached(day);
    if (cached) draw(cached);
    if (again || !cached) void c.standings.day(day).then(draw);
  }
  read(false);
  return [
    sectionHeader({ title: 'Yesterday’s standings', action: { text: 'See all', onTap: () => c.shell.push(() => standingsPage(c, tab, () => read(true), { yesterday: true, back: 'Tonight' })) } }),
    slot,
    note,
  ];
}

/**
 * THE WHOLE DAY — today or yesterday, a hundred deep. Your place leads it as
 * two tiles (where you stand, what put you there), the list marks your row,
 * and a name on it can be reported. Reads the day on arrival and on every
 * switch; a day already read is drawn at once and refreshed under it.
 */
export function standingsPage(c: Between, tab: TabId, after: () => void, o: { yesterday?: boolean; back?: string } = {}): Screen {
  const today = dayIndex();
  let day = o.yesterday ? today - 1 : today;
  const head = el('div', 'bt-stats');
  const list = group(row({ kind: 'plain', title: 'Reading the standings…' }));
  const note = footnote('');
  const name = group();

  const draw = (d: DayStandings | null, which: number): void => {
    if (which !== day) return; // a switch landed first
    const isToday = which === today;
    fill(name, nameRow(c, changed));
    const mine = d?.you;
    fill(head,
      statTile('Your place', mine ? `#${num(mine.rank)}` : '—', mine ? `of ${num(d.total)} ${isToday ? 'today' : 'that day'}` : isToday ? 'Not on today’s yet' : 'Not on that day’s'),
      statTile(isToday ? 'Your best today' : 'Your best', mine ? num(mine.score) : '—', mine ? waveOf(mine.wave) : isToday ? 'Your best run of the day counts' : 'No run that day'),
    );
    if (!d || d.total === 0) {
      fill(list, emptyRow(d, isToday));
      note.textContent = isToday ? 'Your best run of the day counts.' : '';
      return;
    }
    fill(list, ...dayRows(c, d, d.top.length, 2, changed));
    // YOUR PLACE TAKES YOU THERE: a hundred rows is a long way down to find
    // one, so the tile that says where you stand is also the way to it
    const place = head.firstElementChild as HTMLElement | null;
    const yours = list.querySelector<HTMLElement>('.k-row--mine');
    if (place && yours) {
      const go = (): void => yours.scrollIntoView({ block: 'center', behavior: 'smooth' });
      place.setAttribute('role', 'button');
      place.setAttribute('aria-label', `Your place, #${num(d.you!.rank)} — show it on the list`);
      place.tabIndex = 0;
      place.onclick = go;
      place.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    }
    note.textContent = `${dayLine(d, isToday)} Tap a name to report it.`;
  };

  function refresh(): void {
    const which = day;
    const cached = c.standings.cached(which);
    if (cached && cached.top.length >= Math.min(cached.total, TOP_MAX)) draw(cached, which);
    void c.standings.day(which, TOP_MAX).then((d) => draw(d, which));
  }
  /** a name reported or changed here: this page, and the summary under it */
  function changed(): void {
    refresh();
    after();
  }
  refresh();

  return betweenPage(c, { id: 'standings', title: 'Standings', back: o.back ?? 'The Last Lodge', tab },
    el('div', 'bt-seg', segmented({
      labels: ['Today', 'Yesterday'],
      selected: today - day,
      onPick: (i) => { day = today - i; refresh(); },
    })),
    head,
    postingOff(c),
    sectionHeader({ title: 'The Last Lodge' }),
    list,
    note,
    sectionHeader({ title: 'You' }),
    name,
  );
}

/**
 * CHOOSING A NAME. Checked as it is typed, against the same rules the server
 * holds it to (`meta/names.ts`), so the field says why before the button is
 * pressed; the server still decides whether it is taken.
 */
export function nameSheet(c: Between, after: () => void): Screen {
  const card = c.standings.card();
  const said = footnote('');
  let saving = false;
  const save = button({
    text: 'Save', style: 'filled', role: 'primary', disabled: true,
    onTap: () => void submit(),
  });
  const { node, input } = field({
    value: card?.named ? card.name : '',
    placeholder: card?.name ?? 'Your name',
    label: 'Your name',
    // a little past the limit, so a name too long is TOLD so rather than
    // silently stopped at the sixteenth character
    maxLength: NAME_MAX + 8,
    onInput: () => judge(),
    onDone: () => void submit(),
  });
  const judge = (): boolean => {
    const v = input.value;
    const c1 = checkName(v);
    const same = card?.named === true && c1.ok && c1.name === card.name;
    said.textContent = v.trim() === '' ? `${NAME_MAX} characters at most: letters, numbers and spaces.` : c1.ok ? (same ? 'That is your name now.' : 'Everyone on the standings will see it.') : NAME_WHY[c1.why];
    save.disabled = saving || !c1.ok || same;
    return c1.ok && !same;
  };
  const submit = async (): Promise<void> => {
    if (!judge() || saving) return;
    saving = true;
    save.disabled = true;
    save.textContent = 'Saving…';
    const r = await c.standings.rename(input.value);
    saving = false;
    save.textContent = 'Save';
    if (r.ok) { c.shell.pop(); after(); return; }
    said.textContent = r.why === 'offline' ? 'The standings can’t be reached. Try again in a moment.' : NAME_WHY[r.why];
    save.disabled = false;
  };
  judge();
  // the field has the focus when the sheet arrives, so a keyboard can type at
  // once — on iOS the on-screen keyboard still waits for a tap on the field,
  // since only a gesture may raise it
  requestAnimationFrame(() => input.focus());
  return {
    id: 'name',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => c.shell.pop(),
    body: el('div', 'bt-sheet',
      el('div', 'bt-sheet__head',
        el('h2', { class: 'bt-sheet__title t-title-2', text: 'Your name' }),
        el('div', { class: 'bt-sheet__line t-footnote', text: card?.named ? 'On the standings, beside your runs.' : `You are ${card?.name ?? 'given a name'} until you choose one.` }),
      ),
      group(node),
      said,
      save,
      button({ text: 'Cancel', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
    ),
  };
}

/** REPORTING A NAME: one tap, said once — a name reported enough is hidden */
function reportSheet(c: Between, s: Standing, after: () => void): Screen {
  const line = el('div', { class: 'bt-sheet__line t-footnote', text: `#${num(s.rank)} · ${waveOf(s.wave)} · ${num(s.score)}` });
  const go = button({
    text: 'Report this name', style: 'destructive', role: 'primary',
    onTap: async () => {
      go.disabled = true;
      const ok = await c.standings.report(s.id);
      go.textContent = ok ? 'Reported' : 'Could not report it';
      line.textContent = ok ? 'Thank you. A name reported enough is hidden.' : 'The standings can’t be reached. Try again in a moment.';
      if (!ok) go.disabled = false;
      else after();
    },
  });
  return {
    id: 'report',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => c.shell.pop(),
    body: el('div', 'bt-sheet',
      el('div', 'bt-sheet__head',
        el('h2', { class: 'bt-sheet__title t-title-2', text: s.name ?? 'Name hidden' }),
        line,
      ),
      go,
      button({ text: 'Done', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
    ),
  };
}

/** LEAVING THE STANDINGS: the player and every run of theirs deleted from
 *  the server — asked first, in the start-over sheet's manners. `done` is the
 *  caller's, and turns posting off, or the next run would join again */
export function leaveSheet(c: Between, done: () => void): Screen {
  const go = button({
    text: 'Leave the standings', style: 'destructive', role: 'primary',
    onTap: async () => {
      go.disabled = true;
      if (await c.standings.leave()) {
        c.shell.pop();
        done();
      } else {
        go.textContent = 'Could not leave — try again';
        go.disabled = false;
      }
    },
  });
  return {
    id: 'leave',
    chrome: { sheet: true, scrim: 0.4 },
    onGround: () => c.shell.pop(),
    body: el('div', 'bt-sheet',
      el('div', 'bt-sheet__head',
        el('h2', { class: 'bt-sheet__title t-title-2', text: 'Leave the standings?' }),
        el('div', { class: 'bt-sheet__line t-footnote', text: c.standings.card()?.name ?? '' }),
      ),
      group(
        row({ kind: 'value', title: 'Your name and your runs', subtitle: 'Off every day’s standings', detail: 'Gone', detailTone: 'danger' }),
        row({ kind: 'value', title: 'Posting your runs', subtitle: 'Until you turn it back on', detail: 'Off' }),
        row({ kind: 'value', title: 'Your progress', subtitle: 'Everything in the game itself', detail: 'Kept' }),
      ),
      go,
      button({ text: 'Stay on them', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
    ),
  };
}
