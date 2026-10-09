// `npm run api:smoke` — the standings' server, end to end, against
// `npm run api:dev` (`API` points it elsewhere — never at the live server,
// which it would fill with test players). It plays a genuine Last Lodge run
// with the game's own code and walks everything a player can do: be made,
// named and refused a name; send a run, be ranked by the server's replay and
// be refused a forged run, another sim's, a run of nothing and a shut day;
// read the day; report a name until it hides; be banned (`BAN`) and deleted
// with every run. CORS and the limit on making players are checked as the
// browser meets them, and an anonymous event taken or refused.

import { execFileSync } from 'node:child_process';
import { CONFIG } from '../src/config.ts';
import { checkName } from '../src/meta/names.ts';
import { dayIndex } from '../src/meta/daily.ts';
import { lodgeRun } from '../src/meta/lodge.ts';
import { toWire, type LodgeWire, type PlayerKey } from '../src/meta/protocol.ts';
import { autopilot } from '../src/sim/autopilot.ts';
import { Recorder, encodeFrames, hashSim } from '../src/sim/replay.ts';
import { Sim } from '../src/sim/sim.ts';
import type { SimInput } from '../src/sim/types.ts';

const API = process.env.API ?? 'http://localhost:8787';
/** A BAN, as a moderator runs it (`docs/systems/standings.md`): the player flagged,
 *  so every write of theirs is refused, and taken off every board */
const BAN = (id: string): string => `UPDATE players SET banned = 1 WHERE id = '${id}'; DELETE FROM bests WHERE player = '${id}';`;
const sql = (command: string): void => {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'dead-runner', '--local', '-c', 'wrangler.api.jsonc', '--command', command], { stdio: 'ignore' });
};
let failed = 0;
const check = (ok: boolean, what: string, detail: unknown = ''): void => {
  if (!ok) failed++;
  console.log(`${ok ? ' ok ' : 'FAIL'} ${what}${detail === '' ? '' : `  ${typeof detail === 'string' ? detail : JSON.stringify(detail)}`}`);
};

type Player = PlayerKey;
async function call(method: string, path: string, who?: Player | null, body?: unknown, origin?: string): Promise<{ status: number; json: any; headers: Headers }> {
  const headers: Record<string, string> = {};
  if (who) headers.Authorization = `Bearer ${who.id}.${who.key}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (origin) headers.Origin = origin;
  const r = await fetch(`${API}${path}`, { method, headers, body: body === undefined ? null : JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => null), headers: r.headers };
}

/** today's Lodge, played by the reference for `seconds`, as the game sends it */
function playToday(seconds: number, idle = false): { body: LodgeWire; score: number } {
  const day = dayIndex();
  const r = lodgeRun(day);
  const sim = new Sim(r.seed, r.board(), r.ledger());
  const rec = new Recorder();
  const input: SimInput = { move: 0, target: NaN, launch: false };
  const end = Math.round(seconds * CONFIG.sim.hz);
  while (sim.tick < end && sim.phase !== 'over') {
    if (!idle) autopilot(sim, input);
    rec.record(sim.tick, input);
    sim.step(input);
  }
  return { body: toWire({ day, startedAt: 0, ticks: sim.tick, hash: hashSim(sim), log: encodeFrames(rec.frames) }, 'web'), score: sim.score };
}

const health = await call('GET', '/v1/health').catch(() => null);
if (!health || health.status !== 200) { console.log(`no server at ${API} — run \`npm run api:dev\` first`); process.exit(1); }

// ── players ──
const made = async (): Promise<Player> => (await call('POST', '/v1/players')).json as Player;
const a = await made();
const b = await made();
check(!!a?.id && !!a?.key && checkName(a.name).ok, 'a player is made silently, with a generated name the rules take', a?.name);
check((await call('GET', '/v1/players/me', a)).json?.name === a.name, 'the key is the player');
check((await call('GET', '/v1/players/me', { ...a, key: a.key.slice(0, -1) + (a.key.endsWith('A') ? 'B' : 'A') })).status === 401, 'a wrong key is no one');
check((await call('GET', '/v1/players/me')).status === 401, 'no key is no one');

const renamed = await call('PUT', '/v1/players/me/name', a, { name: '  Pale   Crow ' });
check(renamed.status === 200 && renamed.json?.name === 'Pale Crow', 'a name is chosen, tidied', renamed.json);
check((await call('PUT', '/v1/players/me/name', b, { name: 'pale.crow' })).status === 409, 'the same name another way is taken');
check((await call('PUT', '/v1/players/me/name', a, { name: 'PALE CROW' })).status === 200, '…but not from its own player');
const rude = await call('PUT', '/v1/players/me/name', b, { name: 'Sh1t Crow' });
check(rude.status === 422 && rude.json?.error === 'word', 'a rude name is refused, and says why', rude.json);
const kept = await call('PUT', '/v1/players/me/name', b, { name: 'Admin Crow' });
check(kept.status === 422 && kept.json?.error === 'reserved', 'a name kept for the game says so, and is not called rude', kept.json);

// ── runs ──
const run = playToday(45);
const sent = await call('POST', '/v1/lodge/runs', a, run.body);
check(sent.status === 200 && sent.json?.best?.score === run.score && sent.json?.best?.rank === 1, 'a genuine run is replayed and ranked by the SERVER\'s score', sent.json);
const forged = await call('POST', '/v1/lodge/runs', b, { ...run.body, hash: (run.body.hash ^ 1) >>> 0 });
check(forged.status === 422 && forged.json?.error === 'replay', 'a forged run is refused', forged.json);
const shut = await call('POST', '/v1/lodge/runs', b, { ...run.body, day: run.body.day - 3 });
check(shut.status === 409 && shut.json?.error === 'day', 'a day that is over is shut', shut.json);
check((await call('POST', '/v1/lodge/runs', b, { day: 1 })).status === 400, 'a run that is not one is a bad request');
const old = await call('POST', '/v1/lodge/runs', b, { ...run.body, sim: run.body.sim + 1 });
check(old.status === 409 && old.json?.error === 'version', 'a run played on another sim is refused as that', old.json);
const idle = playToday(5, true);
const nothing = await call('POST', '/v1/lodge/runs', b, idle.body);
check(idle.score === 0 && nothing.status === 422 && nothing.json?.error === 'empty', 'a run of nothing is no place on the day', nothing.json);

const twice = await call('POST', '/v1/lodge/runs', a, run.body);
check(twice.status === 200 && twice.json?.improved === false && twice.json?.best?.score === run.score && twice.json?.total === 1, 'a run sent twice is one run, answered from the first', twice.json);

const shorter = playToday(20);
const second = await call('POST', '/v1/lodge/runs', b, shorter.body);
check(second.status === 200 && second.json?.best?.rank === 2 && second.json?.total === 2, 'a lower score stands below', second.json);
const again = await call('POST', '/v1/lodge/runs', a, shorter.body);
check(again.json?.improved === false && again.json?.best?.score === run.score, 'a worse run the same day keeps the best', again.json);

const day = await call('GET', `/v1/lodge/${run.body.day}`, b);
check(day.status === 200 && day.json?.total === 2 && day.json?.top?.[0]?.name === 'PALE CROW' && day.json?.you?.rank === 2 && day.json?.top?.[1]?.you === true,
  'the day reads in order, with you marked', day.json);
check((await call('GET', `/v1/lodge/${run.body.day}`)).json?.you === undefined, 'without a key, the day and nobody in it');
const one = await call('GET', `/v1/lodge/${run.body.day}?top=1`, b);
check(one.json?.top?.length === 1 && one.json?.you?.rank === 2 && one.json?.around?.some((s: { you: boolean }) => s.you), 'a day read one deep still finds you below it', one.json);
check((await call('GET', `/v1/lodge/${run.body.day}?top=100000`)).json?.top?.length === 2, 'a read past a hundred is held to it, not refused');

// ── reports ──
const c = await made();
const d = await made();
await call('POST', '/v1/reports', c, { player: a.id });
await call('POST', '/v1/reports', d, { player: a.id });
await call('POST', '/v1/reports', b, { player: a.id });
check((await call('GET', `/v1/lodge/${run.body.day}`)).json?.top?.[0]?.name === 'PALE CROW', 'a report from a player with no run of their own does not count');
for (const r of [c, d]) await call('POST', '/v1/lodge/runs', r, shorter.body);
for (const r of [c, d]) await call('POST', '/v1/reports', r, { player: a.id });
check((await call('GET', `/v1/lodge/${run.body.day}`)).json?.top?.[0]?.name === null, 'a name reported by three players with runs is hidden');
await call('PUT', '/v1/players/me/name', a, { name: 'pale  crow' });
check((await call('GET', `/v1/lodge/${run.body.day}`)).json?.top?.[0]?.name === null, '…and "renaming" it to itself does not bring it back');
await call('PUT', '/v1/players/me/name', a, { name: 'Grey Heron 42' });
check((await call('GET', `/v1/lodge/${run.body.day}`)).json?.top?.[0]?.name === 'Grey Heron 42', '…and a new name starts clean');
check((await call('POST', '/v1/reports', a, { player: a.id })).status === 400, 'a player cannot report themselves');

// ── a ban ──
sql(BAN(c.id));
const banned = await call('POST', '/v1/lodge/runs', c, run.body);
check(banned.status === 403 && banned.json?.error === 'banned', 'a banned player\'s runs are refused', banned.json);
check(!(await call('GET', `/v1/lodge/${run.body.day}`)).json?.top?.some((s: { id: string }) => s.id === c.id), '…and they are off the day');

// ── deletion ──
check((await call('DELETE', '/v1/players/me', b)).json?.deleted === true, 'a player can delete themselves');
const after = await call('GET', `/v1/lodge/${run.body.day}`);
check(after.json?.total === 2 && (await call('GET', '/v1/players/me', b)).status === 401, '…and every run of theirs goes with them', after.json);

// ── the browser ──
const cors = await call('GET', '/v1/health', null, undefined, 'http://localhost:5173');
check(cors.headers.get('Access-Control-Allow-Origin') === 'http://localhost:5173', 'the dev server may call it');
const evil = await call('GET', '/v1/health', null, undefined, 'https://elsewhere.example');
check(evil.headers.get('Access-Control-Allow-Origin') === null, 'another site may not');
let limited = false;
for (let i = 0; i < 6 && !limited; i++) limited = (await call('POST', '/v1/players')).status === 429;
check(limited, 'making players is limited per address');

// ── the anonymous events (docs/systems/analytics.md) ──
const event = { kind: 'end', platform: 'web', sim: 1, nights: 1, away: 0, place: 'street', tier: 'easy', outcome: 'dawn', boards: 4, wave: 0, seconds: 300 };
const told = await call('POST', '/v1/events', null, event, 'http://localhost:5173');
check(told.status === 200 && told.headers.get('Access-Control-Allow-Origin') === 'http://localhost:5173', 'an event from the game is taken', told.json);
check((await call('POST', '/v1/events', null, event)).status === 403, '…one with no Origin, a script\'s, is refused');
check((await call('POST', '/v1/events', null, event, 'https://elsewhere.example')).status === 403, '…and one from another site');
check((await call('POST', '/v1/events', null, { ...event, kind: 'click' }, 'http://localhost:5173')).status === 400, '…and one the game would not send');

console.log(failed ? `\n${failed} FAILED` : '\nall clean');
process.exit(failed ? 1 : 0);
