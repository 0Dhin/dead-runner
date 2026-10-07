#!/usr/bin/env node
// Make the host's stats and feats from the tables (`CONFIG.hostStats`,
// `CONFIG.hostFeats`; docs/systems/host-wavedash.md), through the signed-in
// CLI, once each. A stat has no list on the host, so the id each was made
// with is kept in `wavedash.stats.json` and committed; a feat is listed, so
// one already there is left alone. Idempotent: run it after adding a row.
//
//     npm run wavedash:setup

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { CONFIG, HOST_FEAT_IDS, HOST_STAT_IDS } from '../src/config.ts';

const RECORD = 'wavedash.stats.json';

function cli(args: string[]): string {
  return execFileSync('wavedash', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

const ids: Record<string, string> = existsSync(RECORD) ? (JSON.parse(readFileSync(RECORD, 'utf8')) as Record<string, string>) : {};

let made = 0;
for (const id of HOST_STAT_IDS) {
  if (ids[id]) continue;
  const out = cli(['stat', 'create', '--identifier', id, '--name', CONFIG.hostStats[id].name]);
  const m = /\(id: ([a-z0-9]+)/.exec(out);
  if (!m) throw new Error(`no id in the answer for ${id}: ${out}`);
  ids[id] = m[1];
  writeFileSync(RECORD, `${JSON.stringify(ids, null, 2)}\n`);
  made++;
  console.log(`stat ${id} → ${m[1]}`);
}

interface Listed { _id: string; identifier: string; statId: string; statThreshold: number }
const listed = JSON.parse(cli(['achievement', 'list', '--json'])) as Listed[];
const have = new Map(listed.map((a) => [a.identifier, a]));
for (const id of HOST_FEAT_IDS) {
  const f = CONFIG.hostFeats[id];
  const stat = ids[f.stat];
  if (!stat) throw new Error(`${id} names ${f.stat}, which has no id yet`);
  const there = have.get(id);
  if (there) {
    // a threshold or a stat moved in the table follows; the words are the portal's to edit
    if (there.statThreshold === f.n && there.statId === stat) continue;
    cli(['achievement', 'update', '--id', there._id, '--identifier', id, '--threshold', String(f.n)]);
    made++;
    console.log(`feat ${id}: now at ${f.stat} ≥ ${f.n}`);
    continue;
  }
  cli([
    'achievement', 'create', '--identifier', id, '--title', f.title, '--description', f.line,
    '--triggered-by-stat-id', stat, '--threshold', String(f.n), ...(f.secret ? ['--secret'] : []),
  ]);
  made++;
  console.log(`feat ${id}: ${f.title} at ${f.stat} ≥ ${f.n}`);
}

console.log(made ? `${made} made; ${HOST_STAT_IDS.length} stats and ${HOST_FEAT_IDS.length} feats on the host` : 'nothing to make: every stat and feat is on the host');
