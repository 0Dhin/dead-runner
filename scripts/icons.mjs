#!/usr/bin/env node
/**
 * Draw the app's icons, from the game's own art.
 *
 *     npm run icons            # writes public/ and shots/icons.png
 *     npm run icons -- --dry   # draw and report, write nothing
 *
 * THE MARK IS THE HORDE'S EYES. The start menu's eye field (`ui/screens/
 * murk.ts`) is the only real art in the shell, and a pair of red eyes in the
 * dark is the one thing in this game that survives being drawn at sixteen
 * pixels — a shield, a ball and a lane all turn to mush there, which is what
 * the first favicon proved (a teal bar, a white ball, a red line and two
 * green circles, none of them legible in a tab).
 *
 * It follows the field's own rules, so the icon and the menu are one object:
 *   · ONE RED ONLY (`--eye`). The pale pupil is a HIGHLIGHT — the field's
 *     `--eye 30% + white` — and never a second hue.
 *   · A near eye carries TWO soft shadows, which is what glowing in the dark
 *     actually looks like. Here they are radial gradients rather than CSS
 *     blur: a filter is the one SVG feature a favicon rasteriser is likely
 *     to get wrong, and a gradient cannot be got wrong.
 *   · The air is the murk's own ramp, `--murk` into black.
 *
 * Every file below is GENERATED from the one SVG this file writes, which is
 * what keeps `public/favicon.svg` and the PNGs beside it from drifting apart
 * — and is the provenance `ASSETS.md` asks for: nothing is copied in, the
 * command that made them is in the repo, and re-running it is the check.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const sharp = require('sharp');

const argv = process.argv.slice(2);
const DRY = argv.includes('--dry');
const PUBLIC = 'public';
const SHOTS = 'shots';

// ── the palette, 1:1 with `src/ui/tokens.css` ────────────────────────────
/** `--eye`: the horde's own red, and the only hue in the mark */
const EYE = '#ff2a2a';
/** the field's hot pupil — `color-mix(in srgb, var(--eye) 30%, #fff)` */
const PUPIL = '#ffbfbf';
/** `--murk`, the air at the top of the start menu */
const MURK = '#0a1120';

/** the eye field's own proportions: the gap between a pair is 1.15 eyes
 *  (`.murk__eyes`). The field's hot pupil is 42 % of the eye (`inset: 29%`)
 *  and this one is 32 %, which is the single place the icon departs from the
 *  art and does it on purpose: in the menu an eye is 4–6 px and a 42 % pupil
 *  is a GLINT, at 256 px it is a disc, and a big centred disc inside a ring
 *  stops reading as an eye and starts reading as a target. */
const GAP = 1.15;
const PUPIL_SCALE = 0.32;

/** mulberry32, the sim's own generator (`src/sim/prng.ts`) — so the social
 *  card's crowd is the same crowd every time this is run */
function prng(seed) {
  let s = seed >>> 0;
  return () => {
    let t = (s = (s + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * One pair of eyes: the two shadows as a single radial gradient behind each
 * eye, the eye, and — on a hot pair — the pale pupil. `e` is the eye's
 * DIAMETER, and everything else is stated in it, exactly as the field does.
 */
function pair(cx, cy, e, { hot = false, alpha = 1, bloom = 1 } = {}) {
  const r = e / 2;
  const dx = (e * (1 + GAP)) / 2;
  const out = [];
  for (const side of [-1, 1]) {
    const x = cx + side * dx;
    // the bloom: `e * 5` of blur at 26 % and `e * 2.2` at 55 %, as the one
    // gradient whose stops are those two shadows' reach
    out.push(`<circle cx="${x.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(e * 2.4).toFixed(2)}" fill="url(#bloom)" opacity="${(alpha * bloom).toFixed(3)}"/>`);
  }
  for (const side of [-1, 1]) {
    const x = cx + side * dx;
    out.push(`<circle cx="${x.toFixed(2)}" cy="${cy.toFixed(2)}" r="${r.toFixed(2)}" fill="${EYE}" opacity="${alpha.toFixed(3)}"/>`);
    if (hot) out.push(`<circle cx="${x.toFixed(2)}" cy="${cy.toFixed(2)}" r="${(r * PUPIL_SCALE).toFixed(2)}" fill="${PUPIL}" opacity="${alpha.toFixed(3)}"/>`);
  }
  return out.join('');
}

/** the shared defs: the murk's air, and one bloom gradient every eye reuses */
const defs = (w, h) => `<defs>
    <linearGradient id="air" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${MURK}"/>
      <stop offset="0.5" stop-color="#050a13"/>
      <stop offset="1" stop-color="#000000"/>
    </linearGradient>
    <radialGradient id="bloom">
      <stop offset="0" stop-color="${EYE}" stop-opacity="0.44"/>
      <stop offset="0.2" stop-color="${EYE}" stop-opacity="0.2"/>
      <stop offset="0.5" stop-color="${EYE}" stop-opacity="0.05"/>
      <stop offset="1" stop-color="${EYE}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="lamp">
      <stop offset="0" stop-color="#ffa040" stop-opacity="0.14"/>
      <stop offset="1" stop-color="#ffa040" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#air)"/>`;

/**
 * THE MARK, square and full bleed. No rounded corners on purpose: iOS masks
 * its own squircle over an apple-touch-icon and Android masks a maskable
 * one, so a corner drawn here is a corner drawn twice.
 *
 * The pair spans 3.15 eyes, which at `e = 116` is 71 % of the tile — inside
 * the maskable safe zone (the middle 80 %) without being shrunk for it, so
 * the bold mark and the masked one are the same drawing.
 */
function markSvg(size = 512) {
  const e = size * 0.2266; // 116 at 512 — ~3.6 px of eye in a 16 px tab
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">
  ${defs(size, size)}
  <ellipse cx="${size * 0.5}" cy="${size * 0.12}" rx="${size * 0.5}" ry="${size * 0.3}" fill="url(#lamp)"/>
  ${pair(size * 0.5, size * 0.5, e, { hot: true })}
</svg>`;
}

/**
 * THE SOCIAL CARD: the menu's own crowd, receding. No wordmark on it —
 * the app ships no font binary (`--font-ui` is a system stack), so text
 * drawn here would be whatever font the renderer happened to find, and a
 * link preview already prints `og:title` beside the picture.
 */
function cardSvg(w = 1200, h = 630) {
  const rng = prng(0x2a2a);
  const eyes = [];
  // three layers, far to near — the field's own depth rule: far pairs are
  // dots with a thin bloom, near ones are three times the size and hot
  const layers = [
    { n: 16, e: [7, 9], band: [0.1, 0.34], alpha: [0.55, 0.78], bloom: 0.5 },
    { n: 7, e: [13, 17], band: [0.33, 0.55], alpha: [0.8, 0.95], bloom: 0.8 },
    { n: 3, e: [24, 30], band: [0.52, 0.72], alpha: [1, 1], bloom: 1 },
  ];
  // the hot pair is PLACED first and claims its space: it is the thing the
  // eye lands on, and a card has one of those. Everything else is rolled
  // around it and must keep clear — a pair standing inside another pair
  // reads as four single eyes, which is soup rather than a crowd.
  const placed = [{ x: w * 0.5, y: h * 0.63, keep: 150 }];
  for (const L of layers) {
    for (let i = 0; i < L.n; i++) {
      const e = L.e[0] + rng() * (L.e[1] - L.e[0]);
      const keep = e * 3.4;
      for (let attempt = 0; attempt < 40; attempt++) {
        const x = w * (0.05 + rng() * 0.9);
        const y = h * (L.band[0] + rng() * (L.band[1] - L.band[0]));
        if (placed.some((p) => Math.hypot(p.x - x, (p.y - y) * 1.6) < Math.max(p.keep, keep))) continue;
        placed.push({ x, y, keep });
        eyes.push(pair(x, y, e, { alpha: L.alpha[0] + rng() * (L.alpha[1] - L.alpha[0]), bloom: L.bloom }));
        break;
      }
    }
  }
  eyes.push(pair(w * 0.5, h * 0.63, 44, { hot: true }));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">
  ${defs(w, h)}
  <ellipse cx="${w * 0.26}" cy="${h * 0.06}" rx="${w * 0.4}" ry="${h * 0.44}" fill="url(#lamp)"/>
  <ellipse cx="${w * 0.84}" cy="${h * 0.16}" rx="${w * 0.3}" ry="${h * 0.4}" fill="url(#lamp)"/>
  ${eyes.join('\n  ')}
  <rect x="0" y="${h - 5}" width="${w}" height="5" fill="${EYE}" opacity="0.85"/>
</svg>`;
}

/** An ICO holding PNGs (the Vista-and-later container): a 6-byte header, a
 *  16-byte directory entry per size, then the PNG bytes. Written by hand
 *  because sharp encodes every format but this one — and `/favicon.ico` is
 *  worth having, since an SPA fallback answers a missing one with the whole
 *  index.html at 200. */
function ico(entries) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(entries.length, 4);
  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + 16 * entries.length;
  entries.forEach((en, i) => {
    const at = i * 16;
    dir.writeUInt8(en.size >= 256 ? 0 : en.size, at);
    dir.writeUInt8(en.size >= 256 ? 0 : en.size, at + 1);
    dir.writeUInt16LE(1, at + 4); // colour planes
    dir.writeUInt16LE(32, at + 6); // bits per pixel
    dir.writeUInt32LE(en.buf.length, at + 8);
    dir.writeUInt32LE(offset, at + 12);
    offset += en.buf.length;
  });
  return Buffer.concat([head, dir, ...entries.map((e) => e.buf)]);
}

const png = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

async function main() {
  const svg = markSvg();
  const written = [];
  const put = (path, buf) => {
    if (!DRY) writeFileSync(path, buf);
    written.push(`${path}  ${(buf.length / 1024).toFixed(1)} kB`);
  };
  if (!DRY) {
    mkdirSync(PUBLIC, { recursive: true });
    mkdirSync(SHOTS, { recursive: true });
  }

  // the source of truth, shipped as-is: a tab on a modern browser takes the
  // vector and never asks for a raster
  put(`${PUBLIC}/favicon.svg`, Buffer.from(markSvg(64)));

  // …and the rasters, for everything that cannot
  put(`${PUBLIC}/favicon.ico`, ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, buf: await png(svg, size) })))));

  // iOS: PNG only (it ignores an SVG here), 180 square, and FLATTENED —
  // an alpha channel on a touch icon renders black on some iOS versions
  put(`${PUBLIC}/apple-touch-icon.png`, await sharp(Buffer.from(svg)).resize(180, 180).flatten({ background: '#000000' }).png({ compressionLevel: 9 }).toBuffer());

  // the manifest's pair, and the maskable pair beside it. The mark is
  // already inside the safe zone, so the maskable one is the same drawing
  // with room around it rather than a second design.
  for (const size of [192, 512]) {
    put(`${PUBLIC}/icon-${size}.png`, await png(svg, size));
    const inner = Math.round(size * 0.78);
    const pad = Math.round((size - inner) / 2);
    put(`${PUBLIC}/icon-maskable-${size}.png`, await sharp({
      create: { width: size, height: size, channels: 4, background: '#05070f' },
    }).composite([{ input: await png(svg, inner), top: pad, left: pad }]).png({ compressionLevel: 9 }).toBuffer());
  }

  // the link preview
  put(`${PUBLIC}/og.png`, await sharp(Buffer.from(cardSvg())).png({ compressionLevel: 9 }).toBuffer());

  // a contact sheet, because the only test of an icon is looking at it —
  // every size it will actually be seen at, on the grey a browser tab is
  const sizes = [16, 32, 48, 64, 128, 180, 256];
  const W = 20 + sizes.reduce((x, s) => x + s + 14, 0);
  const sheet = await sharp({ create: { width: W, height: 700, channels: 4, background: '#2b2b2e' } })
    .composite([
      // bottom-aligned on one line, so the small ones read as a row rather
      // than as specks floating above the big one
      ...(await Promise.all(sizes.map(async (size, i) => ({
        input: await png(svg, size),
        top: 30 + (256 - size),
        left: 20 + sizes.slice(0, i).reduce((x, s) => x + s + 14, 0),
      })))),
      { input: await sharp(Buffer.from(cardSvg())).resize(W - 40, Math.round(((W - 40) * 630) / 1200)).png().toBuffer(), top: 330, left: 20 },
    ])
    .png()
    .toBuffer();
  put(`${SHOTS}/icons.png`, sheet);

  console.log(written.join('\n'));
  console.log(DRY ? '\n(dry run — nothing written)' : `\n${written.length} files`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
