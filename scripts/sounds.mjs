#!/usr/bin/env node
/**
 * Render every sound offline, measure it, write it down, photograph the sheet.
 *
 * `sounds.html` renders every row of `CONFIG.audio` on the game's own synth
 * through an OfflineAudioContext — the same code that plays on a board, a
 * seeded stream so a render is the same twice — and reports what it measured.
 * This holds each row to a band and writes the WAVs beside a contact sheet,
 * so a change to a row can be LOOKED at (the spectrogram) and LISTENED to
 * (the file) before it is felt on a board. It is the studio for sound.
 *
 *     npm run sounds                       # every row → shots/sounds/*.wav, shots/sounds.png
 *     npm run sounds -- --only sound:shieldCatch,kill:brute
 *     npm run sounds -- --dry              # measure and report, write nothing
 *
 * THE BANDS: a row must not clip (peak under −0.5 dBFS), must be audible
 * (peak over −40, RMS over −60), must end (under six seconds), and must
 * carry no DC. A wake or a bed is quieter by design and is held to being
 * there at all — AND TO NOT BEING STATIC (2026-09-21): `static` is the
 * sheet's per-octave spectral flatness over 300 Hz – 9.6 kHz weighted by
 * each octave's share of the row's energy (0 a tone, 1 white noise), and a
 * held sound — a bed layer, a wake — must read under `STATIC_MAX`. The
 * rows every listen had named measured 0.5 (the wind's whistle, the
 * leaves), 0.34 (the murmur), 0.1 (the old wind in a gust); a chord, a
 * hum, a chime, a crackle of pops all read under 0.1. A one-shot is not
 * held to it: a groan has breath and a shatter is a burst. Nothing here
 * says a row sounds right: that is a pair of ears on `npm run dev` and
 * /sounds.html.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { browserOptions, startServer } from './lib/server.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const argv = process.argv.slice(2);
const arg = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const has = (n) => argv.includes(`--${n}`);
const OUT = arg('out', 'shots/sounds');
const SHEET = arg('sheet', 'shots/sounds.png');
const ONLY = arg('only', '').split(',').filter(Boolean);

const STATIC_MAX = 0.2;

/** the band a row has to land in, by what kind of row it is */
function judge(s, r) {
  const faults = [];
  if (r.peakDb > -0.5) faults.push(`clips (peak ${r.peakDb.toFixed(1)} dB)`);
  const quiet = s.group === 'wake' || s.group === 'bed';
  // the score is music: held to not being static as the air is
  if ((quiet || s.group === 'score') && r.flat > STATIC_MAX) faults.push(`static (${r.flat.toFixed(2)} over ${STATIC_MAX})`);
  if (r.peakDb < (quiet ? -60 : -40)) faults.push(`inaudible (peak ${r.peakDb.toFixed(1)} dB)`);
  if (r.rmsDb < (quiet ? -75 : -60)) faults.push(`silent (rms ${r.rmsDb.toFixed(1)} dB)`);
  // a one-shot ends; a bed tile and a line of the score are as long as they are rendered
  if (s.group !== 'bed' && s.group !== 'score' && r.seconds > 6) faults.push(`runs on (${r.seconds.toFixed(2)} s)`);
  if (!quiet && r.seconds < 0.005) faults.push(`nothing there (${r.seconds.toFixed(3)} s)`);
  if (Math.abs(r.dc) > 0.02) faults.push(`dc ${(r.dc * 1000).toFixed(1)}‰`);
  return faults;
}

async function main() {
  const server = await startServer(arg('url', ''));
  let browser;
  try { browser = await chromium.launch(browserOptions(undefined, has('headless'))); }
  catch { browser = await chromium.launch(browserOptions(undefined, true)); }
  let failed = 0;
  let wrote = 0;
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(`${server.url}/sounds.html`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.__sounds !== undefined, null, { timeout: 20_000 });
    const list = await page.evaluate(() => window.__sounds.list());
    const chosen = ONLY.length ? list.filter((s) => ONLY.includes(s.id)) : list;
    if (!has('dry')) mkdirSync(OUT, { recursive: true });
    console.log(`${'row'.padEnd(30)} ${'peak'.padStart(7)} ${'rms'.padStart(7)} ${'length'.padStart(8)} ${'static'.padStart(7)}`);
    for (const s of chosen) {
      const r = await page.evaluate((id) => window.__sounds.render(id), s.id);
      const faults = judge(s, r);
      const line = `${s.id.padEnd(30)} ${r.peakDb.toFixed(1).padStart(7)} ${r.rmsDb.toFixed(1).padStart(7)} ${(r.seconds.toFixed(2) + ' s').padStart(8)} ${r.flat.toFixed(2).padStart(7)}`;
      console.log(`${faults.length ? 'FAIL' : ' ok '} ${line}${faults.length ? '  ' + faults.join('; ') : ''}`);
      if (faults.length) failed++;
      if (!has('dry')) {
        writeFileSync(`${OUT}/${s.id.replace(/[:/]/g, '-')}.wav`, Buffer.from(r.wav, 'base64'));
        wrote++;
      }
    }
    // every tile has drawn once every render has resolved; the sheet is the
    // page itself, grown to fit
    await page.waitForFunction(() => document.querySelectorAll('.sn-tile canvas[width]').length === document.querySelectorAll('.sn-tile').length, null, { timeout: 120_000 });
    await page.evaluate(() => window.__sounds.close());
    if (!has('dry')) {
      const tall = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: 1280, height: Math.min(tall, 16_000) });
      await page.screenshot({ path: SHEET, timeout: 60_000 });
    }
    if (errors.length) { console.log('\npage errors:'); for (const e of errors) console.log('  ' + e); failed++; }
  } finally {
    await browser.close();
    server.stop();
  }
  console.log(`\n${chosen_count(wrote)} · ${failed ? `${failed} FAIL` : 'PASS'}${has('dry') ? ' (dry: nothing written)' : ` · ${OUT}, sheet ${SHEET}`}`);
  process.exit(failed ? 1 : 0);
}
const chosen_count = (n) => (n ? `${n} written` : 'measured');

main().catch((e) => { console.error(e); process.exit(1); });
