// The stage: renderer, the fixed camera, lights and the arena set. Everything
// static lives here; things that move each frame live in view.ts and fx.ts.
//
// Coordinates. Sim (x, y) → world (x − W/2, 0, H/2 − y): the arena floor is
// the XZ plane, sim "up the arena" is world −Z, and the camera sits on +Z
// looking down and away. It never rotates during play (plan §1) — the paddle
// stays a horizontal line on screen so a drag maps to it without any math.

import {
  ACESFilmicToneMapping, BoxGeometry, BufferGeometry, Color, DirectionalLight, Float32BufferAttribute,
  Fog, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  OrthographicCamera, PlaneGeometry, PointLight, Scene, Vector3, WebGLRenderer,
} from 'three';
import { CONFIG } from '../config.ts';

const R = CONFIG.render;
const W = CONFIG.arena.w;
/** the ball's ceiling, and the near end of the entry corridor */
const H = CONFIG.arena.h;
/** …and how far the set actually reaches beyond it */
const FAR = H + R.corridor;
/** the tallest body, for fitting the pitched view */
const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: OrthographicCamera;
  resize(): void;
  wx(x: number): number;
  wz(y: number): number;
  /** arena units per CSS pixel along x, at the current fit */
  unitsPerPixel(): number;
  /** the arena x under a client-space x */
  simXFromClient(clientX: number): number;
  /** kick the camera; decays on its own */
  shake(amount: number): void;
  /** per-frame: breach-line pulse and shake decay */
  update(dt: number, pulse: number): void;
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = R.exposure;
  renderer.shadowMap.enabled = false; // budget rule: no real-time shadows (plan §3)

  const scene = new Scene();
  scene.background = new Color(0x000000);

  // ── camera ────────────────────────────────────────────────────────────
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 200);
  const DIST = 60;
  // the target sits up the arena (−Z) by half the visible entry corridor plus
  // the margin imbalance, so the corridor is what the HUD sits over and the
  // paddle keeps its room at the bottom
  const target = new Vector3(0, 0, -(R.lead + R.marginTop - R.marginBottom) / 2);
  const basePos = new Vector3(0, Math.cos(R.pitch) * DIST, Math.sin(R.pitch) * DIST).add(target);
  const shakeOff = new Vector3();
  let shakeAmt = 0;
  camera.position.copy(basePos);
  camera.lookAt(target);

  // ── lights: one warm key from the front-left, one cool fill, one red
  //    lamp on the breach line. Two contrasting lights on a black stage. ──
  const key = new DirectionalLight(0xffe6c8, 2.4);
  key.position.set(-9, 16, 12);
  scene.add(key, key.target);
  const fill = new HemisphereLight(0x6d86bd, 0x05060a, 0.7);
  scene.add(fill);
  const lamp = new PointLight(R.colors.breach, 18, 9, 2);
  lamp.position.set(0, 0.9, H / 2 - CONFIG.breach.y);
  scene.add(lamp);

  // ── the set ───────────────────────────────────────────────────────────
  // The alley runs from the paddle at the near end out to FAR, well past the
  // ball's ceiling: the far stretch is the ENTRY CORRIDOR the horde walks out
  // of. Fog (below) eats it, so the set has no visible end.
  const floorLen = FAR + 6;
  const floor = new Mesh(new PlaneGeometry(W + 6, floorLen), new MeshStandardMaterial({ color: R.colors.floor, roughness: 1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = H / 2 - (floorLen / 2 - 3);
  scene.add(floor);

  // a one-unit grid: the ball's scale reference, carried up the corridor so
  // the ground a body walks in over is the same ground
  const gridPts: number[] = [];
  for (let x = 0; x <= W; x++) gridPts.push(x - W / 2, 0.004, H / 2, x - W / 2, 0.004, H / 2 - FAR);
  for (let y = 0; y <= FAR; y++) gridPts.push(-W / 2, 0.004, H / 2 - y, W / 2, 0.004, H / 2 - y);
  const gridGeo = new BufferGeometry();
  gridGeo.setAttribute('position', new Float32BufferAttribute(gridPts, 3));
  scene.add(new LineSegments(gridGeo, new LineBasicMaterial({ color: R.colors.grid, transparent: true, opacity: 0.7 })));

  // walls: low slabs so the ball's rebound edge is visible from the pitch.
  // They run the whole length — there is no back wall, because the horde has
  // to come through where one would be.
  const wallMat = new MeshStandardMaterial({ color: R.colors.wall, roughness: 0.85 });
  const side = new BoxGeometry(0.3, 0.5, FAR + 0.6);
  const left = new Mesh(side, wallMat);
  left.position.set(-W / 2 - 0.15, 0.25, H / 2 - FAR / 2);
  const right = new Mesh(side, wallMat);
  right.position.set(W / 2 + 0.15, 0.25, H / 2 - FAR / 2);
  scene.add(left, right);

  // THE SILL — the ball's ceiling, drawn flat on the ground rather than as a
  // wall. The ball bounces off it; the horde steps over it. A wall there
  // would be a lie in one direction or the other, and this is the arcade's
  // own answer (the shots stop at the top of the screen, the enemies do not).
  const sill = new Mesh(
    new PlaneGeometry(W, 0.09),
    new MeshBasicMaterial({ color: R.colors.sill, transparent: true, opacity: 0.55, depthWrite: false }),
  );
  sill.rotation.x = -Math.PI / 2;
  sill.position.set(0, 0.006, H / 2 - H);
  scene.add(sill);

  // the control band: the thumb's territory, faintly lit
  const band = new Mesh(
    new PlaneGeometry(W, CONFIG.band.top),
    new MeshBasicMaterial({ color: R.colors.band, transparent: true, opacity: 0.22, depthWrite: false }),
  );
  band.rotation.x = -Math.PI / 2;
  band.position.set(0, 0.006, H / 2 - CONFIG.band.top / 2);
  scene.add(band);

  // the breach line
  const breachColor = new Color(R.colors.breach);
  const breachMat = new MeshBasicMaterial({ color: breachColor });
  const breach = new Mesh(new BoxGeometry(W, 0.05, 0.08), breachMat);
  breach.position.set(0, 0.03, H / 2 - CONFIG.breach.y);
  scene.add(breach);
  const breachGlow = new Mesh(
    new PlaneGeometry(W, 0.5),
    new MeshBasicMaterial({ color: R.colors.breach, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  breachGlow.rotation.x = -Math.PI / 2;
  breachGlow.position.set(0, 0.005, H / 2 - CONFIG.breach.y + 0.25);
  scene.add(breachGlow);

  // ── fit ───────────────────────────────────────────────────────────────
  let cssW = 1;
  function resize(): void {
    const w = window.innerWidth;
    const h = window.innerHeight;
    cssW = w;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, R.maxPixelRatio));
    renderer.setSize(w, h, false);
    // the play area projects to H·cos(pitch) tall, plus the slice of entry
    // corridor the camera shows; the far bodies add their height·sin(pitch)
    const viewH = (H + R.lead) * Math.cos(R.pitch) + TALLEST * Math.sin(R.pitch) + R.marginTop + R.marginBottom;
    const viewW = W + 2 * R.margin;
    const aspect = w / h;
    let hw: number;
    let hh: number;
    if (aspect > viewW / viewH) { hh = viewH / 2; hw = hh * aspect; } else { hw = viewW / 2; hh = hw / aspect; }
    camera.left = -hw;
    camera.right = hw;
    camera.top = hh;
    camera.bottom = -hh;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);
  resize();

  // ── fog: the corridor goes black, so bodies walk out of the dark ──────
  //
  // Derived from the live camera, not authored: fog is stated in depth, and
  // how deep a given row of the arena is depends on the pitch. Two hand-typed
  // numbers would be silently wrong the first time the pitch moved.
  //
  // It must be VIEW depth — what the shader uses — and not distance from the
  // camera's position. Those are different under an orthographic camera, and
  // the first cut of this used the radial distance: it put `near` about 0.6
  // past where the play area actually ends and the whole corridor rendered
  // unfogged, which is why bodies were arriving at full brightness.
  //
  // The two anchors are chosen so the fade lands where it belongs: the FLOOR
  // at the sill is where the darkness starts, and a standing BODY at the top
  // of the visible corridor is where it finishes. A body therefore walks in
  // out of pure black and is fully lit by the time it is in play, while the
  // ground under it dims a little sooner — which reads as haze down the alley
  // rather than as a line.
  camera.updateMatrixWorld();
  const probe = new Vector3();
  const viewDepth = (y: number, height: number): number => {
    probe.set(0, height, H / 2 - y).applyMatrix4(camera.matrixWorldInverse);
    return -probe.z;
  };
  /** roughly a walker's middle — what "a body is at this depth" means here */
  const BODY_REF = 0.8;
  const near = viewDepth(H, 0);
  const far = viewDepth(H + R.lead, BODY_REF);
  scene.fog = new Fog(0x000000, near, near + (far - near) * R.fogSpan);

  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shakeT = 0;

  return {
    renderer,
    scene,
    camera,
    resize,
    wx: (x) => x - W / 2,
    wz: (y) => H / 2 - y,
    unitsPerPixel: () => (camera.right - camera.left) / cssW,
    simXFromClient: (clientX) => camera.left + (clientX / cssW) * (camera.right - camera.left) + W / 2,
    shake(amount) {
      if (reduceMotion) return;
      shakeAmt = Math.min(0.6, shakeAmt + amount);
    },
    update(dt, pulse) {
      // breach line: pulses on the windup, glows steady otherwise
      const k = 1 + pulse * 2.2;
      breachMat.color.copy(breachColor).multiplyScalar(k);
      breachGlow.material.opacity = 0.12 + pulse * 0.3;
      lamp.intensity = 18 + pulse * 40;
      // camera shake: a decaying jitter, pan only, so the read never rotates
      if (shakeAmt > 0.001) {
        shakeT += dt * 60;
        shakeOff.set(Math.sin(shakeT * 1.7) * shakeAmt, 0, Math.cos(shakeT * 2.3) * shakeAmt * 0.6);
        shakeAmt *= Math.max(0, 1 - dt * 9);
      } else {
        shakeOff.set(0, 0, 0);
        shakeAmt = 0;
      }
      camera.position.copy(basePos).add(shakeOff);
      camera.lookAt(target.x + shakeOff.x, target.y, target.z + shakeOff.z);
    },
  };
}
