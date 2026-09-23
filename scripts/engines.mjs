// `npm run engines` — DOES EVERY ENGINE PLAY THE SAME GAME? (2026-09-23)
//
// The leaderboard trusts a score only once a server has replayed the run's
// input log and landed on the state the player's device did. The player may
// be on an iPhone (JavaScriptCore, in Safari and in an iOS app's web view)
// and the server is a Cloudflare Worker (V8), so the sim has to compute bit
// for bit alike in both — which is what `src/sim/exact.ts` is for, and what
// this proves: `scripts/engines-probe.ts` plays the Last Lodge on every ball,
// shield and survivor row with a scripted player and prints state hashes, and
// this runs it on
//
//   node   V8, the TypeScript run directly — the Worker's engine
//   bun    JavaScriptCore, the TypeScript run directly (`BUN`, a `bun` on the
//          PATH, or fetched once by `npx bun@1` into npx's own cache)
//   jsc    WebKit's own JavaScriptCore shell on the bundle Bun builds (`JSC`,
//          a `jsc` on the PATH, WebKitGTK's, or macOS's framework copy)
//
// and fails if any line of play differs, or if no JavaScriptCore ran at all.
// The `Math` line is printed per engine and not compared: it is the engines'
// own sin, cos and hypot, which DO differ between V8 and JavaScriptCore —
// the reason the sim stopped using them.
//
// Run it whenever the sim changes how it computes anything. It says nothing
// about an iPhone's own maths library (only a device can), and needs none of
// it: the sim uses + − × ÷ and sqrt, which IEEE 754 rounds exactly everywhere.

import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PROBE = 'scripts/engines-probe.ts';

const onPath = (name) => spawnSync('sh', ['-c', `command -v ${name}`], { encoding: 'utf8' }).stdout.trim() || null;
const bun = process.env.BUN ?? onPath('bun');
const bunCmd = bun ? [bun] : ['npx', '--yes', 'bun@1'];
const jsc = process.env.JSC ?? onPath('jsc') ?? [
  '/usr/lib/webkit2gtk-4.1/jsc',
  '/usr/lib/webkit2gtk-4.0/jsc',
  '/usr/lib/x86_64-linux-gnu/webkit2gtk-4.1/jsc',
  '/System/Library/Frameworks/JavaScriptCore.framework/Versions/Current/Helpers/jsc',
].find((p) => existsSync(p)) ?? null;

/** stdout of a command, or null (and why) when it would not run */
function run(label, cmd, args) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 16 << 20 });
  if (r.status !== 0 || !r.stdout.trim()) {
    console.log(`  ${label.padEnd(5)} did not run: ${(r.stderr || r.error?.message || `exit ${r.status}`).trim().split('\n')[0]}`);
    return null;
  }
  return r.stdout.trim().split('\n');
}

const results = [];
const t0 = performance.now();
results.push(['node', run('node', process.execPath, [PROBE])]);
results.push(['bun', run('bun', bunCmd[0], [...bunCmd.slice(1), PROBE])]);
if (jsc) {
  const dir = mkdtempSync(join(tmpdir(), 'zb-engines-'));
  try {
    const out = join(dir, 'probe.mjs');
    execFileSync(bunCmd[0], [...bunCmd.slice(1), 'build', PROBE, '--target=browser', '--format=esm', `--outfile=${out}`], { stdio: 'ignore' });
    results.push(['jsc', run('jsc', jsc, ['-m', out])]);
  } catch (e) {
    console.log(`  jsc   did not run: the bundle failed (${String(e.message).split('\n')[0]})`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
} else {
  console.log('  jsc   not found (set JSC to a JavaScriptCore shell to add it)');
}

const ran = results.filter(([, lines]) => lines !== null);
const play = (lines) => lines.filter((l) => !l.startsWith('Math ') && !l.startsWith('exact '));
const [refName, refLines] = ran[0] ?? [];
let bad = 0;
if (!refLines) { console.log('\nnode itself did not run the probe'); process.exit(1); }
for (const [name, lines] of ran.slice(1)) {
  const a = play(refLines);
  const b = play(lines);
  const differ = a.map((l, i) => (l === b[i] ? null : i)).filter((i) => i !== null);
  if (a.length !== b.length || differ.length) {
    bad++;
    console.log(`\n\x1b[31m${name} disagrees with ${refName}\x1b[0m`);
    for (const i of differ.slice(0, 5)) console.log(`  ${refName.padEnd(5)} ${a[i]}\n  ${name.padEnd(5)} ${b[i]}`);
  }
  const exactA = refLines.find((l) => l.startsWith('exact '));
  const exactB = lines.find((l) => l.startsWith('exact '));
  if (exactA !== exactB) { bad++; console.log(`\n\x1b[31m${name}'s exact maths disagrees:\x1b[0m\n  ${exactA}\n  ${exactB}`); }
}

console.log(`\n${play(refLines).length} runs of the Last Lodge, every ball, shield and survivor row, on ${ran.map(([n]) => n).join(', ')} (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
for (const [name, lines] of ran) console.log(`  ${name.padEnd(5)} ${lines.find((l) => l.startsWith('Math '))}`);
const jscRan = ran.some(([n]) => n !== 'node');
if (!jscRan) { console.log('\n\x1b[31mNo JavaScriptCore ran: nothing was compared.\x1b[0m'); process.exit(1); }
if (bad) { console.log('\n\x1b[31mThe engines disagree: a run recorded on one would not verify on another.\x1b[0m'); process.exit(1); }
console.log('\n\x1b[32mEvery engine played every run to the same hash.\x1b[0m');
