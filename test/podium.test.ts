// THE LODGE'S DAY IN THREE PLACES (2026-09-24): what Tonight's card shows.

import { describe, expect, it } from 'vitest';
import { podium } from '../src/meta/podium.ts';
import type { DayStandings, Standing } from '../src/meta/protocol.ts';

/** a day the way the server answers it: the top ten, and — for a player
 *  below them — the neighbours two either side */
function day(total: number, you: number | null): DayStandings {
  const at = (rank: number): Standing => ({ rank, id: `p${rank}`, name: `Player ${rank}`, score: 10_000 - rank * 100, wave: 30 - rank, you: rank === you });
  const top = Array.from({ length: Math.min(total, 10) }, (_, i) => at(i + 1));
  const d: DayStandings = { day: 20_719, total, top };
  if (you !== null) {
    d.you = { rank: you, score: at(you).score, wave: at(you).wave };
    if (you > 10) d.around = Array.from({ length: 5 }, (_, i) => at(you - 2 + i)).filter((s) => s.rank <= total);
  }
  return d;
}
const ranks = (d: DayStandings, placedAt: number | null = null): number[] => podium(d, placedAt).rows.map((s) => s.rank);

describe('the Lodge card\'s three places', () => {
  it('before you are on the day: the top three, or as many as there are', () => {
    expect(ranks(day(40, null))).toEqual([1, 2, 3]);
    expect(ranks(day(2, null))).toEqual([1, 2]);
    expect(ranks(day(0, null))).toEqual([]);
    expect(podium(day(40, null), 3).passed).toBe(0);
  });

  it('in the top three: the top three, which is you and your neighbours', () => {
    for (const you of [1, 2, 3]) expect(ranks(day(40, you))).toEqual([1, 2, 3]);
  });

  it('below it: the leader, the one to pass, and you — from the neighbours when past the top ten', () => {
    expect(ranks(day(40, 4))).toEqual([1, 3, 4]);
    expect(ranks(day(40, 7))).toEqual([1, 6, 7]);
    expect(ranks(day(40, 11))).toEqual([1, 10, 11]);
    expect(ranks(day(40, 27))).toEqual([1, 26, 27]);
    expect(podium(day(40, 27), null).rows[2].you).toBe(true);
  });

  it('names the one to pass, and the one you lead', () => {
    expect(podium(day(40, 27), null).above?.rank).toBe(26);
    expect(podium(day(40, 2), null).above?.rank).toBe(1);
    expect(podium(day(40, 1), null).above).toBeNull();
    expect(podium(day(40, 1), null).below?.rank).toBe(2);
    expect(podium(day(1, 1), null).below).toBeNull();
  });

  it('counts the places lost since your run, and never a place gained', () => {
    expect(podium(day(40, 7), 5).passed).toBe(2);
    expect(podium(day(40, 7), 7).passed).toBe(0);
    expect(podium(day(40, 7), 9).passed).toBe(0);
    expect(podium(day(40, 7), null).passed).toBe(0);
  });

  it('still shows you when the server left your row out', () => {
    const d = day(40, 27);
    delete d.around;
    d.me = { id: 'p27', name: 'Player 27', named: false };
    const p = podium(d, null);
    expect(p.rows.map((s) => s.rank)).toEqual([1, 27]);
    expect(p.rows[1]).toMatchObject({ you: true, name: 'Player 27', score: d.you!.score });
  });
});
