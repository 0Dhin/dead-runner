// The stage: renderer, the fixed camera, the lights, and the arena FURNITURE
// — sill, band, breach line — which is the game's and is the same in every
// scene. The place itself (ground, kerbs, lamps, what the horde walks out
// of) is render/set/scenery.ts, which recolours the lights and fog here per
// scene. Things that move each frame live in view.ts and fx.ts.
//
// Coordinates. Sim (x, y) → world (x − W/2, 0, H/2 − y): the arena floor is
// the XZ plane, sim "up the arena" is world −Z, and the camera sits on +Z
// looking down and away. It never rotates during play (plan §1) — the paddle
// stays a horizontal line on screen so a drag maps to it without any math.

import {
  BoxGeometry, Color, DirectionalLight, Fog, HemisphereLight, Mesh, MeshBasicMaterial, NeutralToneMapping,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, PointLight, Scene, Vector3, WebGLRenderer,
} from 'three';
import { CONFIG } from '../config.ts';
import { fogFar, fogNear, setHaze } from './fog.ts';

const DEG = Math.PI / 180;

/**
 * WHAT SITS OVER WHAT on the ground. Everything down there is a transparent
 * quad a few millimetres above the road, so three's depth sort has nothing
 * useful to go on — and the order is not cosmetic. A light pool is ADDITIVE,
 * so a shadow drawn under one cannot cut it, and a shadow that cannot cut the
 * light is invisible exactly where there was light to lose. Shadows therefore
 * go over the pools, and the game's own marks over everything.
 */
export const LAYER = { pool: 1, shadow: 2, mist: 3, furniture: 4 };

const R = CONFIG.render;
const KS = R.keyShadow;
const W = CONFIG.arena.w;
/** the ball's ceiling, and the near end of the entry corridor */
const H = CONFIG.arena.h;
/** the tallest body, for fitting the pitched view */
const TALLEST = Math.max(...Object.values(CONFIG.zombies).map((z) => z.height));

export interface Stage {
  renderer: WebGLRenderer;
  scene: Scene;
  camera: OrthographicCamera;
  /** the fill — a scene sets its colours and strength */
  fill: HemisphereLight;
  /** …and the key, which a scene also AIMS: elevation above the horizon and
   *  azimuth around it, in degrees. Low is what makes the long shadows. */
  aimKey(color: number, intensity: number, elevation: number, azimuth: number): void;
  /** WHAT THE CORRIDOR FADES INTO, in two colours: the MURK (the air at
   *  road level), the HAZE (what the far end and everything high resolves
   *  to, and what the sky behind everything is painted), and how far up the
   *  lane it takes to close (`SkyDef.fogSpan`). Two and not one because one
   *  cannot be both the street's air and the sky without a seam between
   *  them — `render/fog.ts` has the argument. */
  atmosphere(murk: number, haze: number, span: number): void;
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
  /** the breach line and its lamp: the board's chrome, off under a screen
   *  (see `View.chrome`) */
  chrome(on: boolean): void;
}

export function createStage(canvas: HTMLCanvasElement): Stage {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  // NEUTRAL, NOT ACES. The sibling kit this cel material came from says why
  // in one line — a filmic curve desaturates toward grey, which is the exact
  // opposite of a painted look — and this game shipped the material without
  // the tone map that goes with it. What it cost was every warm hour: a
  // 0xffb474 sunrise key at 3.6 came out of ACES as brown, the sodium pools
  // came out as mud, and the horde's rot greens went grey against them. The
  // road's darks are also where ACES has its steepest toe, so the night
  // frames were losing their shadow separation to the curve as well.
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = R.exposure;
  // THE KEY'S SHADOW, and nothing else's — see `render.keyShadow` for why
  // this one is inside plan §3's budget and eight street lamps are not.
  renderer.shadowMap.enabled = KS.on;
  // PCF, not VSM. `PCFSoftShadowMap` is deprecated in r186 and silently
  // becomes this anyway; VSM is the other real option and is wrong here,
  // because under it every shadow RECEIVER also becomes a caster — which
  // would put the road itself in the depth pass. The softness this picture
  // wants comes from `shadow.radius` and from the cel bands, not the filter.
  renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene();
  const background = new Color(0x000000);
  scene.background = background;
  /** scratch for the haze handed to `fog.ts`, so `atmosphere` allocates none */
  const hazeColor = new Color(0x000000);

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

  // ── lights: the key (the hour says what colour and from where), a fill,
  //    and one red lamp on the breach line — the only point light in the
  //    scene. A street lamp is not one (see set/light.ts). ──
  const key = new DirectionalLight(0xffe6c8, 2.4);
  if (KS.on) {
    key.castShadow = true;
    key.shadow.mapSize.set(KS.size, KS.size);
    // The box never moves and never needs to: the camera is fixed and the
    // set is 9 × 20 plus its corridor, so one ortho frustum covers every
    // shadow the game can draw. No cascade, no per-frame refit — the two
    // things that make a shadow map expensive in an open world are the two
    // things this arena does not have.
    const cam = key.shadow.camera;
    cam.left = -KS.extent;
    cam.right = KS.extent;
    cam.top = KS.extent;
    cam.bottom = -KS.extent;
    cam.near = 0.5;
    cam.far = KS.far;
    cam.updateProjectionMatrix();
    key.shadow.bias = KS.bias;
    key.shadow.normalBias = KS.normalBias;
    key.shadow.intensity = KS.intensity;
  }
  scene.add(key, key.target);
  const fill = new HemisphereLight(0x6d86bd, 0x05060a, 0.7);
  scene.add(fill);
  const lamp = new PointLight(R.colors.breach, 18, 9, 2);
  lamp.position.set(0, 0.9, H / 2 - CONFIG.breach.y);
  scene.add(lamp);

  // ── the furniture: the game's own marks on the ground, same in every scene ──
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
  sill.renderOrder = LAYER.furniture;
  scene.add(sill);

  // the control band: the thumb's territory, faintly lit. Faint — on a real
  // road at 0.22 it read as a sheet of blue film.
  const band = new Mesh(
    new PlaneGeometry(W, CONFIG.band.top),
    new MeshBasicMaterial({ color: R.colors.band, transparent: true, opacity: 0.12, depthWrite: false }),
  );
  band.rotation.x = -Math.PI / 2;
  band.position.set(0, 0.006, H / 2 - CONFIG.band.top / 2);
  band.renderOrder = LAYER.furniture;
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
  breachGlow.renderOrder = LAYER.furniture;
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

  // ── the murk the corridor ends in, so bodies walk out of it ──────────
  // Stated up the lane and applied with a height — `render/fog.ts` is both
  // the maths and the reason three's own fog could not do it. `near` and
  // `far` here are arena units up the lane, which is that file's
  // reinterpretation of three's two fog uniforms.
  const fog = new Fog(0x000000, fogNear(), fogFar(1));
  scene.fog = fog;

  const reduceMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shakeT = 0;

  return {
    renderer,
    scene,
    camera,
    fill,
    aimKey(color, intensity, elevation, azimuth) {
      key.color.set(color);
      key.intensity = intensity;
      // The floor is the shadow map's, and it clamps the LIGHT rather than
      // just its camera: a shadow cast from a different angle than the one
      // the shading is lit from disagrees with its own terminator, which
      // reads worse than a slightly higher sun. `keyShadow.minElevation`
      // has the argument; the shipped frames are authored clear of it.
      const el = Math.max(KS.on ? KS.minElevation : 0, elevation) * DEG;
      const az = azimuth * DEG;
      // The direction from the scene TOWARD the light. A directional light
      // only has a direction — but the shadow camera is a real camera AT
      // this position, so the distance is not arbitrary once one is on: it
      // has to put every caster between the shadow camera's near and far.
      // Half the far plane leaves the whole `extent` box either side of the
      // set with room to spare.
      const D = KS.far / 2;
      const flat = D * Math.cos(el);
      key.position.set(Math.sin(az) * flat, D * Math.sin(el), -Math.cos(az) * flat);
    },
    atmosphere(murk, haze, span) {
      // The MURK is what the air in the street is; the HAZE is what the far
      // end resolves to, and the background is painted the same colour so
      // that the two meet with nothing between them to make an edge of.
      // They were one colour until 2026-09-14 and the seam was the cost.
      fog.color.set(murk);
      setHaze(hazeColor.set(haze));
      background.set(haze);
      fog.far = fogFar(span);
    },
    resize,
    wx: (x) => x - W / 2,
    wz: (y) => H / 2 - y,
    unitsPerPixel: () => (camera.right - camera.left) / cssW,
    simXFromClient: (clientX) => camera.left + (clientX / cssW) * (camera.right - camera.left) + W / 2,
    shake(amount) {
      if (reduceMotion) return;
      shakeAmt = Math.min(0.6, shakeAmt + amount);
    },
    chrome(on) {
      breach.visible = on;
      breachGlow.visible = on;
      lamp.visible = on;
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
