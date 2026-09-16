// THE PADDLE'S FINISH — a cel body under the hour's light with one emissive
// strip along the far edge of its top face, the blast charges notched into
// that face, and the shield as segments on the road beneath it. Every row in
// `CONFIG.paddles` is drawn by this one rig: a row brings a body colour, an
// edge colour and its proportions, never a different kind of effect — the
// same rule the balls keep.
//
// THE PADDLE IS THE HUD (docs/ui.md). What changes DURING a rally is drawn
// here, where the eyes already are: the shield on every breach, the charges
// as they are spent, a drop state as the edge's colour — the same colour the
// ball's glow takes, so the two readouts agree. The margin keeps only what is
// checked between rallies (`app/hud.ts`).
//
// The body is an InstancedMesh of ONE so it takes the cel material every prop
// and body takes — the per-instance lamp float, the rim, the haze — and the
// lamp field is sampled at the paddle's own x each frame, so it lights up
// under a lamp the way a body walking under one does. Emissive is OFF on the
// body: the hour lights the paddle and only state shines. That is what puts
// it on the road rather than on the screen, and it is what lets it hold its
// value at noon under a key five times the night's (the Figma's morning test)
// while never out-shouting the ball (its ball test — `npm run shots` measures
// both).

import { BoxGeometry, Color, Group, InstancedMesh, Mesh, MeshBasicMaterial, Object3D } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CONFIG, type PaddleKind } from '../config.ts';
import type { Sim } from '../sim/sim.ts';
import { approach, lerp } from '../math.ts';
import { lampAttribute, makeCelMaterial } from './cel.ts';
import { type Lamp, type SceneLight, lampAt } from './set/light.ts';
import { LAYER, type Stage } from './stage.ts';

const P = CONFIG.render.paddle;
const N_NOTCH = CONFIG.drops.blastMax;
const N_SEG = CONFIG.breach.shieldMax;

export interface PaddleRig {
  /** per frame. `stateColor` is the drop state the ball's glow is showing,
   *  or null — the edge takes the same one */
  update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null): void;
  /** once per sim step: the edge flares on a catch */
  consume(sim: Sim): void;
  reset(): void;
  chrome(on: boolean): void;
}

export function createPaddleRig(stage: Stage): PaddleRig {
  const { scene, wx, wz } = stage;
  const group = new Group();
  scene.add(group);
  const dummy = new Object3D();
  const color = new Color();
  const tmp = new Color();
  const lamp: Lamp = { steady: 0, flicker: 0 };

  // ── the body: rebuilt when the ROW changes, never per frame ──
  // A row can change the bar's size and bevel, and a perk its width, so the
  // geometry is the board's; what is kept is the mesh and its material.
  let built: { kind: PaddleKind | null; w: number; h: number } = { kind: null, w: 0, h: 0 };
  const bodyMat = makeCelMaterial();
  let body = new InstancedMesh(new BoxGeometry(1, 1, 1), bodyMat, 1);
  let lampLight = lampAttribute(body.geometry, 1);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  body.name = 'paddle';
  group.add(body);

  // ── the edge: the one strip that glows, along the far side of the top ──
  const edgeMat = new MeshBasicMaterial({ color: 0xffffff });
  const edge = new Mesh(new BoxGeometry(1, P.edge.height, P.edge.depth), edgeMat);
  group.add(edge);

  // ── the charges: notches in the top face, lit while held ──
  const notches = new InstancedMesh(new BoxGeometry(P.notch.w, 0.02, P.notch.d), new MeshBasicMaterial({ color: 0xffffff }), N_NOTCH);
  notches.frustumCulled = false;
  notches.setColorAt(0, color.set(0xffffff));
  group.add(notches);

  // ── an active's charges: the bar's end caps, lit while a charge is held.
  //    Count 0 on a row without one ──
  const caps = new InstancedMesh(new BoxGeometry(P.cap.w, 0.02, 1), new MeshBasicMaterial({ color: 0xffffff }), 2);
  caps.frustumCulled = false;
  caps.setColorAt(0, color.set(0xffffff));
  caps.count = 0;
  group.add(caps);

  // ── the shield: segments on the road just under the bar, riding with it.
  //    Ground marks, so they draw in the ground's order and a body that got
  //    past walks OVER them ──
  const segments = new InstancedMesh(new BoxGeometry(1, 0.012, P.segment.d), new MeshBasicMaterial({ color: 0xffffff, depthWrite: false }), N_SEG);
  segments.frustumCulled = false;
  segments.renderOrder = LAYER.furniture;
  segments.setColorAt(0, color.set(0xffffff));
  group.add(segments);

  let flash = 0;
  let time = 0;

  /** lay the rig out for the row the board is on — once per board, since
   *  nothing here changes size mid-board */
  function build(sim: Sim): void {
    const kind = sim.paddleKind;
    const { w, h } = sim.paddle;
    if (built.kind === kind && built.w === w && built.h === h) return;
    built = { kind, w, h };
    const row = CONFIG.paddles[kind];

    body.geometry.dispose();
    body.geometry = new RoundedBoxGeometry(w, P.height, h, 2, row.bevel);
    lampLight = lampAttribute(body.geometry, 1);
    dummy.position.set(0, P.height / 2, 0);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    body.setMatrixAt(0, dummy.matrix);
    body.instanceMatrix.needsUpdate = true;
    body.setColorAt(0, color.set(row.body));
    if (body.instanceColor) body.instanceColor.needsUpdate = true;

    // the strip sits ON the top face, inset from the bevel, at the far side
    edge.scale.set(Math.max(0.1, w - 2 * row.bevel - 0.02), 1, 1);
    edge.position.set(0, P.height + P.edge.height / 2 - 0.006, -(h / 2 - P.edge.depth / 2 - row.bevel));

    // the notches, centred on the top face
    const pitch = P.notch.w + P.notch.gap;
    for (let i = 0; i < N_NOTCH; i++) {
      dummy.position.set((i - (N_NOTCH - 1) / 2) * pitch, P.height + 0.004, 0.02);
      dummy.updateMatrix();
      notches.setMatrixAt(i, dummy.matrix);
    }
    notches.instanceMatrix.needsUpdate = true;

    // the end caps, on the top face at either end, the depth of the bar
    caps.count = row.active ? 2 : 0;
    for (let i = 0; i < 2; i++) {
      dummy.position.set((i === 0 ? -1 : 1) * (w / 2 - P.cap.w / 2 - row.bevel), P.height + 0.004, 0);
      dummy.scale.set(1, 1, Math.max(0.05, h - 2 * row.bevel));
      dummy.updateMatrix();
      caps.setMatrixAt(i, dummy.matrix);
    }
    dummy.scale.setScalar(1);
    caps.instanceMatrix.needsUpdate = true;
  }

  function update(sim: Sim, alpha: number, dt: number, light: SceneLight, stateColor: number | null): void {
    time += dt;
    build(sim);
    const row = CONFIG.paddles[sim.paddleKind];
    const px = lerp(sim.paddle.px, sim.paddle.x, alpha);
    group.position.set(wx(px), 0, wz(sim.paddle.y));

    // the lamps' light on it, sampled where it is — one float, like a body's
    lampAt(light.casters, px, sim.paddle.y, lamp);
    (lampLight.array as Float32Array)[0] = lamp.steady * light.steady + lamp.flicker * light.flicker;
    lampLight.needsUpdate = true;

    // the edge: the row's colour, pulled toward the drop state, flared by a
    // catch — and breathing softly while a ball waits on the bar
    flash *= 1 - approach(P.flashEase, dt);
    color.set(row.edge);
    if (stateColor !== null) color.lerp(tmp.set(stateColor), P.stateMix);
    let glow = P.edge.glow * (1 + P.flash * flash);
    if (sim.attachedBall()) glow *= 1 + 0.12 * Math.sin(time * 3);
    edgeMat.color.copy(color).multiplyScalar(glow);

    // the charges
    for (let i = 0; i < N_NOTCH; i++) notches.setColorAt(i, color.set(i < sim.mods.blast ? P.notch.lit : P.notch.dark));
    if (notches.instanceColor) notches.instanceColor.needsUpdate = true;
    // …and the active's, in the row's own edge colour
    if (caps.count) {
      for (let i = 0; i < 2; i++) caps.setColorAt(i, i < sim.active.charges ? color.set(row.edge).multiplyScalar(P.edge.glow) : color.set(P.cap.dark));
      if (caps.instanceColor) caps.instanceColor.needsUpdate = true;
    }

    // the shield: as many segments as the run may hold, the earned ones lit.
    // Laid out every frame because the paddle's width is the board's and the
    // pip count the run's, and this is cheaper than remembering either
    const n = Math.max(1, sim.maxShield);
    const { w, h } = sim.paddle;
    const segW = (w - (n - 1) * P.segment.gap) / n;
    for (let i = 0; i < N_SEG; i++) {
      if (i < n) {
        dummy.position.set(-w / 2 + segW / 2 + i * (segW + P.segment.gap), 0.008, h / 2 + P.segment.below);
        dummy.scale.set(segW, 1, 1);
      } else {
        dummy.position.set(0, -1, 0);
        dummy.scale.setScalar(0);
      }
      dummy.updateMatrix();
      segments.setMatrixAt(i, dummy.matrix);
      segments.setColorAt(i, color.set(i < sim.shield ? P.segment.on : P.segment.off));
    }
    segments.instanceMatrix.needsUpdate = true;
    if (segments.instanceColor) segments.instanceColor.needsUpdate = true;
  }

  function consume(sim: Sim): void {
    for (let i = 0; i < sim.eventCount; i++) {
      const e = sim.events[i];
      if (e.kind === 'paddle' || e.kind === 'catch') flash = 1;
    }
  }

  return {
    update,
    consume,
    reset() { flash = 0; },
    chrome(on) { group.visible = on; },
  };
}
