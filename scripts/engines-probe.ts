// THE ENGINE PROBE — the half of `npm run engines` that runs INSIDE each
// engine (2026-09-23, the standings' first step). No node, no DOM: it is run
// as TypeScript by node (V8) and by Bun (JavaScriptCore), and bundled by Bun
// for WebKit's own `jsc` shell, and every engine must print the same lines.
// `scripts/engines.mjs` runs it and compares.
//
// It plays the Last Lodge on every ball, shield and survivor row with the
// SCRIPTED player (`follow` in `test/helpers.ts` — built of comparisons and
// arithmetic, where the reference autopilot uses `Math.atan2`), and prints
// each run's state hash every twenty-five seconds of play, so a divergence
// says roughly when. The last lines digest `Math`'s own sin, cos, hypot and
// pow against `sim/exact.ts`'s over the same inputs: the first may differ
// between engines (that is why the second exists), the second may not.

import { BALL_KINDS, CONFIG, PADDLE_KINDS, SURVIVOR_KINDS, type BallKind, type PaddleKind, type SurvivorKind } from '../src/config.ts';
import { dcos, dhypot, dsin, powi } from '../src/sim/exact.ts';
import { hashSim } from '../src/sim/replay.ts';
import { scriptedLodge } from '../test/helpers.ts';

declare const print: ((line: string) => void) | undefined;
const say = (line: string): void => {
  if (typeof print === 'function') print(line);
  else console.log(line);
};

const SECONDS = 150;
const EVERY = 25 * CONFIG.sim.hz;

function play(ball: BallKind, paddle: PaddleKind, survivor: SurvivorKind): string {
  const hashes: string[] = [];
  const sim = scriptedLodge({ ball, paddle, survivor }, SECONDS, (s) => {
    if (s.tick % EVERY === 0) hashes.push(hashSim(s).toString(16));
  });
  hashes.push(hashSim(sim).toString(16));
  return `${ball}/${paddle}/${survivor} tick ${sim.tick} score ${sim.score} wave ${sim.waveOn} kills ${sim.stats.kills} · ${hashes.join(' ')}`;
}

for (const ball of BALL_KINDS) say(play(ball, 'cordon', 'sentry'));
for (const paddle of PADDLE_KINDS) if (paddle !== 'cordon') say(play('standard', paddle, 'sentry'));
for (const survivor of SURVIVOR_KINDS) if (survivor !== 'sentry') say(play('standard', 'cordon', survivor));

// what the sim stopped trusting, and what it trusts instead
const f64 = new Float64Array(1);
const u32 = new Uint32Array(f64.buffer);
function digest(fn: (x: number) => number): string {
  let h = 0x811c9dc5;
  for (let i = 1; i <= 20000; i++) {
    f64[0] = fn(i * 0.000731 - 7.3);
    h = Math.imul(h ^ u32[0], 0x01000193);
    h = Math.imul(h ^ u32[1], 0x01000193);
  }
  return (h >>> 0).toString(16);
}
say(`Math   sin ${digest(Math.sin)} cos ${digest(Math.cos)} hypot ${digest((x) => Math.hypot(x, 0.37))} pow ${digest((x) => Math.pow(0.93, Math.abs(x) * 3))}`);
say(`exact  sin ${digest(dsin)} cos ${digest(dcos)} hypot ${digest((x) => dhypot(x, 0.37))} pow ${digest((x) => powi(0.93, Math.round(Math.abs(x) * 3)))}`);
