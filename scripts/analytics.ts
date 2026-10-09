// `npm run analytics` — who came, who played, who came back
// (docs/instruments/analytics.md). It reads the game's anonymous events
// (docs/systems/analytics.md) back out of Workers Analytics Engine through
// the account's SQL API and prints them per platform: the web and Wavedash.
//
//   npm run analytics                  the last fourteen days
//   npm run analytics -- --days 60     further back (the dataset keeps three months)
//
// It needs two things in the environment, never in the repo:
//   CLOUDFLARE_ACCOUNT_ID   the account the standings' server runs on
//   CLOUDFLARE_API_TOKEN    a token with Account Analytics Read
//
// A count is the sum of `_sample_interval`, never a row count: Analytics
// Engine samples a busy index, and each row it keeps stands for that many.
// Days are UTC.

import { EVENT_BLOBS, EVENT_DOUBLES } from '../src/meta/analytics.ts';
import { PLATFORMS } from '../src/meta/protocol.ts';

const DATASET = 'dead_runner_events';
const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? process.argv[i + 1] : undefined;
};
const DAYS = Math.max(1, Math.min(90, Math.floor(Number(arg('days') ?? 14)) || 14));

const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID;
const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
if (!ACCOUNT || !TOKEN) {
  console.error('npm run analytics needs CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (Account Analytics Read) in the environment');
  process.exit(1);
}

/** a field's column, by its place in `meta/analytics.ts` */
const col = (name: (typeof EVENT_BLOBS)[number] | (typeof EVENT_DOUBLES)[number]): string => {
  const b = EVENT_BLOBS.indexOf(name as (typeof EVENT_BLOBS)[number]);
  return b >= 0 ? `blob${b + 1}` : `double${EVENT_DOUBLES.indexOf(name as (typeof EVENT_DOUBLES)[number]) + 1}`;
};
const KIND = col('kind');
/** how many events a condition holds for, sampling counted */
const n = (cond: string): string => `sumIf(_sample_interval, ${cond})`;
const WINDOW = `timestamp > now() - INTERVAL '${DAYS}' DAY`;

type Row = Record<string, string | number>;
async function sql(query: string): Promise<Row[]> {
  const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/analytics_engine/sql`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}` },
    body: query,
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return ((await r.json()) as { data: Row[] }).data;
}
const num = (v: string | number | undefined): number => Number(v ?? 0) || 0;
const pct = (a: number, b: number): string => (b > 0 ? `${Math.round((100 * a) / b)}%` : '—');

function table(head: string[], rows: (string | number)[][]): void {
  const w = head.map((h, i) => Math.max(h.length, ...rows.map((r) => String(r[i]).length)));
  const line = (r: (string | number)[]): string => r.map((c, i) => (i === 0 ? String(c).padEnd(w[i]) : String(c).padStart(w[i]))).join('  ');
  console.log(line(head));
  for (const r of rows) console.log(line(r));
}

const opens = `${KIND} = 'open'`;
const ends = `${KIND} = 'end'`;
const daily = await sql(`
  SELECT toStartOfDay(timestamp) AS d, ${col('platform')} AS platform,
    ${n(opens)} AS opens,
    ${n(`${opens} AND ${col('away')} = -1`)} AS fresh,
    ${n(`${opens} AND ${col('away')} = 1`)} AS nextDay,
    ${n(`${opens} AND ${col('away')} > 1`)} AS later,
    ${n(`${KIND} = 'night'`)} AS begun,
    ${n(`${ends} AND ${col('outcome')} = 'dawn'`)} AS dawns,
    ${n(`${ends} AND ${col('outcome')} = 'overrun'`)} AS overruns,
    ${n(`${ends} AND ${col('outcome')} = 'left'`)} AS walked,
    sumIf(_sample_interval * ${col('seconds')}, ${KIND} = 'hide') / 3600 AS hours
  FROM ${DATASET} WHERE ${WINDOW}
  GROUP BY d, platform ORDER BY d`);

// a newcomer's first night is begun at `nights` 0 and banked at 1
const funnel = await sql(`
  SELECT ${col('platform')} AS platform,
    ${n(`${opens} AND ${col('away')} = -1`)} AS fresh,
    ${n(`${KIND} = 'night' AND ${col('nights')} = 0`)} AS firstNight,
    ${n(`${ends} AND ${col('nights')} = 1`)} AS banked,
    ${n(`${ends} AND ${col('nights')} = 1 AND ${col('outcome')} = 'dawn'`)} AS dawn,
    ${n(`${KIND} = 'night' AND ${col('nights')} = 1`)} AS secondNight
  FROM ${DATASET} WHERE ${WINDOW}
  GROUP BY platform`);

const seen = await sql(`
  SELECT ${col('platform')} AS platform, quantileExactWeighted(0.5)(${col('seconds')}, _sample_interval) AS median
  FROM ${DATASET} WHERE ${WINDOW} AND ${KIND} = 'hide'
  GROUP BY platform`);

const places = await sql(`
  SELECT ${col('platform')} AS platform, ${col('place')} AS place, ${col('tier')} AS tier,
    ${n(`${KIND} = 'night'`)} AS begun,
    ${n(ends)} AS ended,
    ${n(`${ends} AND ${col('outcome')} = 'dawn'`)} AS dawns,
    sumIf(_sample_interval * ${col('boards')}, ${ends}) AS boards
  FROM ${DATASET} WHERE ${WINDOW} AND ${col('place')} != ''
  GROUP BY platform, place, tier ORDER BY begun DESC`);

const countries = await sql(`
  SELECT ${col('platform')} AS platform, ${col('country')} AS country, ${n(opens)} AS opens
  FROM ${DATASET} WHERE ${WINDOW} AND ${opens}
  GROUP BY platform, country ORDER BY opens DESC LIMIT 40`);

console.log(`The game's anonymous events, the last ${DAYS} days (UTC)\n`);
for (const platform of PLATFORMS) {
  const days = daily.filter((r) => r.platform === platform);
  if (days.length === 0) continue;
  console.log(`── ${platform} ──\n`);
  table(['day', 'opens', 'new', 'next day', 'later', 'nights', 'dawns', 'overruns', 'left', 'hours'],
    days.map((r) => [String(r.d).slice(0, 10), num(r.opens), num(r.fresh), num(r.nextDay), num(r.later), num(r.begun), num(r.dawns), num(r.overruns), num(r.walked), num(r.hours).toFixed(1)]));

  const f = funnel.find((r) => r.platform === platform);
  if (f) {
    const fresh = num(f.fresh);
    console.log(`\n  new players            ${fresh}`);
    console.log(`  began a first night    ${num(f.firstNight)}  (${pct(num(f.firstNight), fresh)})`);
    console.log(`  banked it              ${num(f.banked)}  (${pct(num(f.banked), fresh)}), ${num(f.dawn)} at dawn`);
    console.log(`  began a second         ${num(f.secondNight)}  (${pct(num(f.secondNight), fresh)})`);
  }
  const m = seen.find((r) => r.platform === platform);
  if (m) console.log(`  in sight, the median   ${(num(m.median) / 60).toFixed(1)} min between a hide and the last`);

  const at = places.filter((r) => r.platform === platform);
  if (at.length > 0) {
    console.log('');
    table(['place', 'tier', 'begun', 'ended', 'dawn', 'boards'],
      at.map((r) => [String(r.place), String(r.tier), num(r.begun), num(r.ended), pct(num(r.dawns), num(r.ended)), (num(r.ended) > 0 ? num(r.boards) / num(r.ended) : 0).toFixed(1)]));
  }

  const from = countries.filter((r) => r.platform === platform).slice(0, 8);
  if (from.length > 0) console.log(`\n  from: ${from.map((r) => `${r.country || '??'} ${num(r.opens)}`).join(' · ')}`);
  console.log('');
}
if (daily.length === 0) console.log('No events in the window: is the server shipped (`npm run api:deploy`) and the build live?');
