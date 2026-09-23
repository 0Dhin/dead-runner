#!/usr/bin/env node
/**
 * Draw the WORDMARK — ZOMBIE over BREAKOUT, in Inter Black — as paths.
 *
 * The logotype was typed text in the platform's font stack, which made it a
 * different mark on every device: SF Pro Black on an iPhone, Roboto Black on
 * Android, Segoe UI Black on Windows, and on a Linux machine without any of
 * them Liberation Sans Bold — an Arial clone at 700, asked for 900
 * (measured through the DevTools protocol, 2026-09-23). A logo has to be one
 * picture everywhere, so it is outlines now: Inter Black, the face the Figma
 * screens were drawn in (as SF Pro's stand-in), whose OFL licence allows its
 * glyphs to be used as artwork — SF Pro's does not, off Apple's platforms.
 *
 * The font is a build input and never ships: this reads it from the
 * `@fontsource/inter` package, lays the two words out at the logotype's own
 * tracking and leading, finds the counter of ZOMBIE's O and seats the
 * horde's eyes in it, and writes path data into `src/ui/kit/wordmark.ts`,
 * which `kit/logotype.ts` draws as an inline SVG. The master of record is
 * this command, the way `npm run icons` is the icons'.
 *
 *     npm run logo            # write src/ui/kit/wordmark.ts
 *     npm run logo -- --dry   # measure and print, write nothing
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const opentype = require('opentype.js');

const DRY = process.argv.includes('--dry');
const FONT = 'node_modules/@fontsource/inter/files/inter-latin-900-normal.woff';
const OUT = 'src/ui/kit/wordmark.ts';

/** THE SETTING, in em. The tracking is the typed logotype's (−0.03em); the
 *  leading is a little under its line-height of 0.84, because text has to
 *  leave room for descenders and capitals never have any. */
const TRACK = -0.03;
const LEADING = 0.8;
/** THE EYES in the O's counter: each eye's diameter and the gap between them
 *  as a share of the counter's inner width, seated on the counter's centre —
 *  the pair spans about two thirds of it, which reads as a pair at 40 px and
 *  still leaves the O an O. */
const EYE = 0.26;
const GAP = 0.13;

const buf = readFileSync(FONT);
const font = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
const EM = font.unitsPerEm;

/** a path command list's box, per contour */
function contours(cmds) {
  const out = [];
  for (const c of cmds) {
    if (c.type === 'M') out.push({ x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity });
    if (c.x === undefined) continue;
    const b = out[out.length - 1];
    b.x1 = Math.min(b.x1, c.x); b.x2 = Math.max(b.x2, c.x);
    b.y1 = Math.min(b.y1, c.y); b.y2 = Math.max(b.y2, c.y);
  }
  return out;
}

/** a word set on a baseline at `y`, its ink starting at x = 0: the path
 *  data, its width, and each glyph's origin so a letter can be found again.
 *  Glyph by glyph rather than `stringToGlyphs`, which runs the font's GSUB
 *  and opentype.js has not got every lookup Inter uses; Inter's kerning on
 *  these capitals is nothing, so the advance and the tracking are the set. */
function word(text, y) {
  const glyphs = [...text].map((ch) => font.charToGlyph(ch));
  const lsb = glyphs[0].getBoundingBox().x1;
  let x = -lsb;
  const origins = [];
  const parts = [];
  glyphs.forEach((g, i) => {
    origins.push(x);
    parts.push(g.getPath(x, y, EM));
    x += g.advanceWidth + (i < glyphs.length - 1 ? TRACK * EM : 0);
  });
  const last = glyphs[glyphs.length - 1];
  const ink = origins[origins.length - 1] + last.getBoundingBox().x2;
  return { glyphs, origins, parts, width: ink };
}

// the cap height sets the top: the first line's capitals touch y = 0
const cap = font.charToGlyph('H').getBoundingBox().y2;
const zombie = word('ZOMBIE', cap);
const breakout = word('BREAKOUT', cap + LEADING * EM);
// the O's overshoot hangs a little under the baseline, and the box holds it
const bottom = Math.max(...breakout.parts.flatMap((p) => contours(p.commands).map((b) => b.y2)));
const width = Math.ceil(Math.max(zombie.width, breakout.width));
const height = Math.ceil(bottom);

/** path data to whole font units: 2048 to the em is finer than any screen */
const data = (paths) => paths.map((p) => p.toPathData(0)).join('');

// THE O's counter: the inner contour of ZOMBIE's O, and the eyes centred in it
const oIndex = [...'ZOMBIE'].indexOf('O');
const counter = contours(zombie.parts[oIndex].commands)
  .sort((a, b) => (a.x2 - a.x1) - (b.x2 - b.x1))[0];
const inner = counter.x2 - counter.x1;
const d = EYE * inner;
const gap = GAP * inner;
const cx = (counter.x1 + counter.x2) / 2;
const cy = (counter.y1 + counter.y2) / 2;
const eyes = {
  cx: [Math.round(cx - gap / 2 - d / 2), Math.round(cx + gap / 2 + d / 2)],
  cy: Math.round(cy),
  r: Math.round(d / 2),
};

const a = data(zombie.parts);
const b = data(breakout.parts);
console.log(`Inter Black · ${EM} to the em · ${width} × ${height} (${(width / EM).toFixed(3)} × ${(height / EM).toFixed(3)} em)`);
console.log(`ZOMBIE ${(zombie.width / EM).toFixed(3)} em · BREAKOUT ${(breakout.width / EM).toFixed(3)} em · leading ${LEADING} · tracking ${TRACK}`);
console.log(`O counter ${(inner / EM).toFixed(3)} × ${((counter.y2 - counter.y1) / EM).toFixed(3)} em · eyes r ${eyes.r} at (${eyes.cx.join(', ')}, ${eyes.cy})`);
console.log(`path data ${((a.length + b.length) / 1024).toFixed(1)} kB`);

const src = `// GENERATED by \`npm run logo\` (scripts/logo.mjs) — do not edit by hand.
//
// THE WORDMARK: ZOMBIE over BREAKOUT in Inter Black (SIL OFL 1.1, © The
// Inter Project Authors), set at the logotype's tracking (${TRACK} em) and a
// leading of ${LEADING} em, as outlines in font units (${EM} to the em), the
// first line's capitals at y 0 and the ink starting at x 0. The eyes sit in
// the counter of ZOMBIE's O, centred on it. \`kit/logotype.ts\` draws it.

export const WORDMARK = {
  em: ${EM},
  width: ${width},
  height: ${height},
  /** ZOMBIE, in the ink */
  a: '${a}',
  /** BREAKOUT, in the tint */
  b: '${b}',
  /** the horde's eyes in the O: the two centres, their line and their radius */
  eyes: { cx: [${eyes.cx.join(', ')}], cy: ${eyes.cy}, r: ${eyes.r} },
} as const;
`;
if (!DRY) {
  writeFileSync(OUT, src);
  console.log(`written to ${OUT}`);
}
