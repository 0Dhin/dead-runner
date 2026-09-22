// The URL switches (`app/params.ts`) and, chiefly, WHICH OF THEM SHAPE A RUN.
//
// This is the one piece of policy in the boot path with a shipped bug in its
// history: until 2026-09-18 `?node=6` on the live site plus one cleared board
// was a dawn, and a dawn opens the next difficulty, the next place, three
// contracts and every `deepest` feat. The guard against a repeat used to be a
// hand-written fifteen-term `||` a hundred lines below the parsing, in a
// module no test could import. It is derived now, and this is what says so.

import { describe, expect, it } from 'vitest';
import { CONFIG } from '../src/config.ts';
import { calBoardOf, readParams } from '../src/app/params.ts';
import { laneOf, specialOf } from '../src/meta/board.ts';

const p = (search: string, dev = true): ReturnType<typeof readParams> => readParams(search, dev);

describe('a plain URL is a real night', () => {
  it('shapes nothing and is written down', () => {
    const q = p('');
    expect(q.shaped()).toBe(false);
    expect(q.kept()).toBe(true);
  });

  it('…and neither do the switches that only change the PICTURE', () => {
    // the hour is the RENDERER's clock; a node's own hour, which `deepest`
    // is counted off, is untouched by it
    const q = p('?hour=6.5&pitch=42&far=0.74&quality=phone');
    expect(q.shaped()).toBe(false);
    expect(q.hour).toBe(6.5);
    expect(q.pitch).toBe(42);
    expect(q.quality).toBe('phone');
  });

  it('…nor does ?node=0, which is where a night starts anyway', () => {
    expect(p('?node=0').shaped()).toBe(false);
  });

  it('…nor ?layout on its own: with no ?cal there is no board to lay it on', () => {
    const q = p('?layout=wreck');
    expect(q.shaped()).toBe(false);
    expect(calBoardOf(q, laneOf, specialOf)).toBe(null);
  });

  it('…nor ?free, which previews the free game and shapes no run — and is the dev server\'s alone', () => {
    const q = p('?free');
    expect(q.free).toBe(true);
    expect(q.shaped()).toBe(false);
    expect(q.kept()).toBe(true);
    expect(p('?free', false).free).toBe(false);
  });
});

describe('every switch that changes the RUN shapes it', () => {
  // the list CLAUDE.md publishes, each one on its own
  const SHAPING = [
    '?seed=7', '?cal=0', '?node=6', '?paddle=blade', '?ball=frost',
    '?survivor=relief', '?held', '?place=park', '?tier=hard',
    '?special=blood', '?sky=frost', '?shape=tide', '?play', '?auto',
    '?hold', '?unlock',
  ];
  for (const s of SHAPING) {
    it(`${s} shapes the run, so it banks nothing`, () => {
      const q = p(s);
      expect(q.shaped(), s).toBe(true);
      expect(q.kept(), `${s} without ?keep`).toBe(false);
    });
  }

  it('and ?keep writes a shaped run down anyway', () => {
    const q = p('?seed=7&keep');
    expect(q.shaped()).toBe(true);
    expect(q.kept()).toBe(true);
  });
});

describe('a name that is not a row is not a switch', () => {
  it('an unknown row name shapes nothing and reads as absent', () => {
    const q = p('?paddle=nonesuch&ball=nonesuch&place=nonesuch');
    expect(q.paddle).toBe(null);
    expect(q.ball).toBe(null);
    expect(q.place).toBe(null);
    expect(q.shaped()).toBe(false);
  });

  it('an empty value is not a switch either', () => {
    expect(p('?seed=&shape=').shaped()).toBe(false);
  });
});

describe('?unlock is the dev server\'s alone', () => {
  it('is refused, and shapes nothing, in a deploy build', () => {
    const q = readParams('?unlock', false);
    expect(q.unlock).toBe(false);
    expect(q.shaped()).toBe(false);
  });
});

describe('the dev keys move the node through the registry', () => {
  it('opening a deeper board shapes the run that was not shaped', () => {
    const q = p('');
    expect(q.shaped()).toBe(false);
    q.openAt(4);
    expect(q.node).toBe(4);
    expect(q.shaped(), 'a board four deep was not walked to').toBe(true);
    expect(q.kept()).toBe(false);
  });

  it('…and going back to the first board does not un-shape it', () => {
    const q = p('');
    q.openAt(4);
    q.openAt(0);
    expect(q.shaped(), 'the night still did not start at its start').toBe(true);
  });
});

describe('the pinned calibration board', () => {
  it('is null without ?cal', () => {
    expect(calBoardOf(p('?place=park'), laneOf, specialOf)).toBe(null);
  });

  it('is the calibration row, set in the place and wearing its rule', () => {
    const q = p('?cal=1&place=park');
    const board = calBoardOf(q, laneOf, specialOf)!;
    expect(board.name).toBe(CONFIG.run.calibration[1].name);
    expect(board.scene).toBe('park');
    // the park's one rule is a hazard row merged onto every board played there
    expect(board.gap ?? board.trip).toBeDefined();
  });

  it('clamps an out-of-range index rather than handing back nothing', () => {
    expect(calBoardOf(p('?cal=99'), laneOf, specialOf)!.name)
      .toBe(CONFIG.run.calibration[CONFIG.run.calibration.length - 1].name);
    expect(calBoardOf(p('?cal=-3'), laneOf, specialOf)!.name)
      .toBe(CONFIG.run.calibration[0].name);
  });

  it('takes a named layout\'s hazards verbatim', () => {
    const row = CONFIG.board.layouts.find((l) => l.blocks)!;
    const board = calBoardOf(p(`?cal=0&layout=${row.name}`), laneOf, specialOf)!;
    expect(board.blocks).toEqual(row.blocks);
  });
});
