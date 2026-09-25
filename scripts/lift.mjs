#!/usr/bin/env node
/**
 * The chrome lift's two bounds, measured (`render.chromeLift`, `render/lift.ts`).
 *
 * The ball is drawn a step along the ray to the eye so it wins the depth
 * test over a settled corpse; the same step shows it through a live body it
 * is touching. Both are questions about the picture, so both are answered
 * from it: the body mesh's own instance matrices, cast against along rays
 * from the LIVE camera, on the three calibration boards at two seeds, every
 * three seconds of a board.
 *
 *   · a corpse demands the far exit of its boxes along the ray, worst case
 *     over ground positions around it — the lift a ball on the road behind
 *     it needs to draw in front;
 *   · a live body allows the nearest entry into its trunk (boxes within
 *     0.28 of its axis, so a swung arm does not count) along the ray from a
 *     ball at contact range behind it — the lift at which the ball starts
 *     to show through.
 *
 * Centre-based: the sphere's own radius is not added on either side. These
 * are the camera's numbers: run it again when `render.camera.pitch` moves or
 * a body plan changes.
 *
 *     npm run lift
 *     npm run lift -- --headless        # the same GPU, and no window
 */
import { createRequire } from 'node:module';
import { Matrix4, Vector3 } from 'three';
import { browserOptions, startServer } from './lib/server.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BALL_R = 0.17;
// the arena's size comes from the page, never from here
let W = 9, H = 24;
const wx = (x) => x - W / 2, wz = (y) => H / 2 - y;

// ray vs unit cube under an instance matrix: returns [tIn, tOut] in world units, or null
const inv = new Matrix4(), m4 = new Matrix4();
const o = new Vector3(), d = new Vector3(), p = new Vector3(), q = new Vector3();
function slab(mat, origin, dir) {
  m4.fromArray(mat);
  inv.copy(m4).invert();
  o.copy(origin).applyMatrix4(inv);
  // direction: transform a second point
  d.copy(origin).add(dir).applyMatrix4(inv).sub(o);
  let t0 = -Infinity, t1 = Infinity;
  for (const k of ['x', 'y', 'z']) {
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < -0.5 || o[k] > 0.5) return null; continue; }
    let a = (-0.5 - o[k]) / d[k], b = (0.5 - o[k]) / d[k];
    if (a > b) [a, b] = [b, a];
    if (a > t0) t0 = a;
    if (b < t1) t1 = b;
  }
  if (t1 < t0 || t1 < 0) return null;
  // back to world distances
  p.copy(o).addScaledVector(d, t0).applyMatrix4(m4);
  q.copy(o).addScaledVector(d, t1).applyMatrix4(m4);
  return [p.distanceTo(origin) * (t0 < 0 ? -1 : 1), q.distanceTo(origin)];
}
const eyeV = new Vector3(), bV = new Vector3(), dirV = new Vector3();
function boxes(block, N) { const out = []; for (let i = 0; i < N; i++) { const b = block.slice(i * 16, i * 16 + 16); const half = 0.5 * (Math.abs(b[1]) + Math.abs(b[5]) + Math.abs(b[9])); if (half > 0) out.push(b); } return out; }
function footprint(bx) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const b of bx) { const ex = 0.5 * (Math.abs(b[0]) + Math.abs(b[4]) + Math.abs(b[8])); const ez = 0.5 * (Math.abs(b[2]) + Math.abs(b[6]) + Math.abs(b[10])); x0 = Math.min(x0, b[12] - ex); x1 = Math.max(x1, b[12] + ex); z0 = Math.min(z0, b[14] - ez); z1 = Math.max(z1, b[14] + ez); } return [x0, x1, z0, z1]; }

const server = await startServer('');
// `--headless` keeps the real GPU and opens no window (scripts/lib/server.mjs)
const browser = await chromium.launch(browserOptions(undefined, process.argv.includes('--headless')));
const corpseMax = {}, liveMin = {};
let nCorpse = 0, nLive = 0;
try {
  for (const cal of [0, 1, 2]) for (const seed of [7, 3]) {
    const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 1, hasTouch: true });
    const page = await ctx.newPage();
    await page.goto(`${server.url}/?seed=${seed}&cal=${cal}&play=1&hold=1`);
    await page.waitForFunction(() => window.__zb !== undefined, null, { timeout: 20_000 });
    await page.waitForTimeout(150);
    ({ w: W, h: H } = await page.evaluate(() => __zb.CONFIG.arena));
    for (let s = 0; s < 20; s++) {
      const snap = await page.evaluate(() => {
        __zb.step(360);
        if (__zb.sim.phase !== 'playing' && __zb.sim.phase !== 'ready') return null;
        const mesh = __zb.scene.getObjectByName('bodies');
        const LIVE = __zb.sim.zombies.length;
        // from the app, not by dividing the count — and WHERE each body is
        // drawn from the app too: the bodies are packed (`__zb.bodyAt`)
        const N = __zb.bones;
        const at = (block) => __zb.bodyAt(block);
        const a = mesh.instanceMatrix.array;
        const e = __zb.camera.position;
        const live = [], corpses = [];
        for (let i = 0; i < LIVE; i++) { const z = __zb.sim.zombies[i]; const b = at(i); if (!z.alive || b < 0) continue; live.push({ x: z.x, y: z.y, r: z.r, type: z.type, m: Array.from(a.subarray(b * 16, (b + N) * 16)) }); }
        for (let j = 0; j < __zb.sim.corpses.length; j++) { const c = __zb.sim.corpses[j]; const b = at(LIVE + j); if (!c.used || b < 0 || (__zb.sim.tick - c.tick) / 120 < 1.2) continue; corpses.push({ type: c.type, m: Array.from(a.subarray(b * 16, (b + N) * 16)) }); }
        return { eye: [e.x, e.y, e.z], N, live, corpses };
      });
      if (!snap) break;
      eyeV.fromArray(snap.eye);
      for (const c of snap.corpses) {
        const bx = boxes(c.m, snap.N);
        const [x0, x1, z0, z1] = footprint(bx);
        let need = 0;
        for (let x = x0 - 0.3; x <= x1 + 0.3; x += 0.08) for (let z = z0 - 0.3; z <= z1 + 0.3; z += 0.08) {
          bV.set(x, BALL_R, z);
          dirV.copy(eyeV).sub(bV).normalize();
          for (const b of bx) { const hit = slab(b, bV, dirV); if (hit && hit[1] > need) need = hit[1]; }
        }
        corpseMax[c.type] = Math.max(corpseMax[c.type] ?? 0, need);
        nCorpse++;
      }
      for (const z of snap.live) {
        // the TRUNK's boxes only — centre within 0.28 of the body's axis, so
        // an arm swung out does not count as the body hiding the ball
        const bx = boxes(z.m, snap.N).filter((b) => Math.hypot(b[12] - wx(z.x), b[14] - wz(z.y)) < 0.28);
        let allow = Infinity;
        // the ball BEHIND the body (up the lane of it, within ±50° of straight
        // behind), at contact range: where the body is between it and the eye
        for (let k = -5; k <= 5; k++) {
          const a = Math.PI / 2 + k * (Math.PI / 18);
          bV.set(wx(z.x + Math.cos(a) * (z.r + BALL_R)), BALL_R, wz(z.y + Math.sin(a) * (z.r + BALL_R)));
          dirV.copy(eyeV).sub(bV).normalize();
          for (const b of bx) { const hit = slab(b, bV, dirV); if (hit && hit[0] > 0 && hit[0] < allow) allow = hit[0]; }
        }
        if (allow < Infinity) { liveMin[z.type] = Math.min(liveMin[z.type] ?? Infinity, allow); nLive++; }
      }
    }
    await ctx.close();
    console.log(`cal ${cal} seed ${seed}: corpses need`, JSON.stringify(Object.fromEntries(Object.entries(corpseMax).map(([k, v]) => [k, +v.toFixed(3)]))), 'live allow', JSON.stringify(Object.fromEntries(Object.entries(liveMin).map(([k, v]) => [k, +v.toFixed(3)]))));
  }
} finally { await browser.close(); server.stop(); }
console.log(`over ${nCorpse} corpse samples and ${nLive} live samples: corpses demand up to`, JSON.stringify(corpseMax), 'the living allow down to', JSON.stringify(liveMin));
