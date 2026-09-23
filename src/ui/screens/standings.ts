// THE STANDINGS ON SCREEN (2026-09-23): the Last Lodge's day, your name on
// it, and the three sheets it needs — choosing a name, reporting one, and
// leaving the standings altogether. Drawn from the kit's rows (a place on the
// list is a Row's `rank`), and every read is ASYNCHRONOUS: a section is drawn
// at once with a line saying it is being read, and filled when the server
// answers, so a page never waits on the network to appear.
//
// "Standings", never "leaderboard" or "board": a board is what the player
// plays (`CLAUDE.md`'s one word per thing).

import { dayIndex } from '../../meta/daily.ts';
import { NAME_MAX, NAME_WHY, checkName } from '../../meta/names.ts';
import type { DayStandings, Standing } from '../../meta/protocol.ts';
import { el, fill } from '../el.ts';
import { num } from '../format.ts';
import { button, chip, field, footnote, group, row, sectionHeader } from '../kit/index.ts';
import type { Screen } from '../shell.ts';
import type { Between } from './between-shell.ts';
import { waveOf } from './run.ts';

/** one place on the day */
function standingRow(c: Between, s: Standing, refresh: () => void): HTMLElement {
  // a name can be reported, never your own and never one already hidden
  const tappable = !s.you && s.name !== null;
  return row({
    kind: 'value',
    rank: s.rank,
    title: s.name ?? 'Name hidden',
    subtitle: waveOf(s.wave),
    detail: num(s.score),
    chip: s.you ? chip('You', 'tint') : undefined,
    onTap: tappable ? () => c.shell.push(() => reportSheet(c, s, refresh)) : undefined,
  });
}

/**
 * THE LODGE'S DAY, for its own page: the top of the standings, your
 * neighbours when you stand below it, and your name — or nothing at all
 * when there is no server to read (`Standings.on`).
 */
export function lodgeStandings(c: Between): (Node | null)[] {
  if (!c.standings.on) return [];
  const day = dayIndex();
  const slot = group(row({ kind: 'plain', title: 'Reading the standings…' }));
  const note = footnote('');
  note.hidden = true;
  const you = group();

  const drawYou = (): void => {
    const card = c.standings.card();
    fill(you, row({
      kind: 'navigation',
      title: 'Your name',
      subtitle: card ? (card.named ? 'Beside your runs, for everyone' : 'Given to you until you choose one') : 'Choose one, or be given one on your first run',
      detail: card?.name ?? '—',
      onTap: () => c.shell.push(() => nameSheet(c, refresh)),
    }));
  };

  const draw = (d: DayStandings | null): void => {
    drawYou();
    if (!d) {
      fill(slot, row({ kind: 'plain', title: 'The standings can’t be reached', subtitle: 'Your runs are kept and sent when they can be.' }));
      note.hidden = true;
      return;
    }
    if (d.total === 0) {
      fill(slot, row({ kind: 'plain', title: 'No runs yet today', subtitle: 'The first run of the day tops it.' }));
      note.hidden = true;
      return;
    }
    const rows: HTMLElement[] = d.top.map((s) => standingRow(c, s, refresh));
    // your neighbours below the top — with a "…" only where places are skipped
    const below = (d.around ?? []).filter((s) => s.rank > d.top.length);
    if (below.length && below[0].rank > d.top.length + 1) rows.push(row({ kind: 'plain', title: '…' }));
    for (const s of below) rows.push(standingRow(c, s, refresh));
    fill(slot, ...rows);
    note.textContent = `${num(d.total)} on the standings today. Your best run of the day counts.`;
    note.hidden = false;
  };

  function refresh(): void {
    const cached = c.standings.cached(day);
    if (cached) draw(cached);
    void c.standings.day(day).then(draw);
  }
  drawYou();
  refresh();
  return [sectionHeader({ title: 'Today’s standings' }), slot, note, you];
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
        el('div', { class: 'bt-sheet__line t-footnote', text: 'On the standings, beside your runs.' }),
      ),
      group(node),
      said,
      save,
      button({ text: 'Cancel', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
      card ? button({ text: 'Leave the standings', style: 'plain', onTap: () => c.shell.push(() => leaveSheet(c, after)) }) : null,
    ),
  };
}

/** REPORTING A NAME: one tap, said once — a name reported enough is hidden */
function reportSheet(c: Between, s: Standing, after: () => void): Screen {
  const line = el('div', { class: 'bt-sheet__line t-footnote', text: `#${num(s.rank)} today · ${waveOf(s.wave)} · ${num(s.score)}` });
  const go = button({
    text: 'Report this name', style: 'destructive', role: 'primary',
    onTap: async () => {
      go.disabled = true;
      const ok = await c.standings.report(s.id);
      go.textContent = ok ? 'Reported' : 'Could not report it';
      line.textContent = ok ? 'Thank you.' : 'The standings can’t be reached. Try again in a moment.';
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
 *  the server — asked first, in the start-over sheet's manners */
function leaveSheet(c: Between, after: () => void): Screen {
  const go = button({
    text: 'Leave the standings', style: 'destructive', role: 'primary',
    onTap: async () => {
      go.disabled = true;
      if (await c.standings.leave()) {
        c.shell.pop();
        c.shell.pop();
        after();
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
        row({ kind: 'value', title: 'Your name and your runs', subtitle: 'On every day’s standings', detail: 'Gone', detailTone: 'danger' }),
        row({ kind: 'value', title: 'Your progress', subtitle: 'Everything in the game itself', detail: 'Kept' }),
      ),
      go,
      button({ text: 'Stay on them', style: 'gray', role: 'secondary', onTap: () => c.shell.pop() }),
    ),
  };
}
