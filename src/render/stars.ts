// THE VOID (2026-09-22): the sky of a place in space, as points.
//
// A textured quad on the sky was tried first and measured as a grey smear
// (a texel stretched over six hundred units at a grazing angle is a
// smudge), then a floor of points below the set (bunched at the horizon,
// nothing under the eye). What is here is a SHELL round the set — the eye
// inside it, the same density in every direction the set does not cover —
// and everything on it is a POINT at a constant pixel size, because a star
// is a point of light or it is nothing:
//
//   · the faint many, most of them gathered into a BAND across the sky (a
//     galaxy seen edge-on) and the rest spread everywhere
//   · the bright few, drawn through the soft sprite so each has a halo
//   · a NEBULA — large, very faint, soft points in a few deep colours,
//     clumped along the band, which overlap into cloud without a single
//     quad ever being stretched
//   · a RINGED PLANET, a sprite of a baked disc, low in the void
//   · METEORS now and then: a head and a line, falling and gone
//
// Additive and unfogged, depth-tested so the platform occludes them, and
// the whole sky wheels about the vertical slowly enough to be felt and
// never seen. LAID OUT FROM THE CAMERA (`place`): the frame is thirteen
// degrees across on a phone and thirty on a wide window, so the planet,
// the band and a meteor's birth are stated as points of the FRAME and
// unprojected, or they are off screen at once (measured: a planet put at
// a direction projected to three frames off the left edge). Nothing here
// reads the sim. Every number is `render.stars`.

import { AdditiveBlending, BufferAttribute, BufferGeometry, Group, Line, LineBasicMaterial, Points, PointsMaterial, Sprite, SpriteMaterial, Vector3, type Camera, type DataTexture } from 'three';
import { CONFIG } from '../config.ts';
import { glowTexture } from './glow.ts';
import { rgbaTexture } from './paint.ts';

type StarsDef = typeof CONFIG.render.stars;

export interface Stars {
  group: Group;
  /** build the sky for this camera — once, the first time it is shown */
  place(camera: Camera): void;
  /** the wheel and the meteors, per frame */
  update(dt: number, camera: Camera): void;
}

/** THE PLANET, painted once — AS THE SIMULATION HAS NOT DRAWN IT YET
 *  (2026-09-22, the Last Lodge's one idea: the lodge is the last place the
 *  world still renders). A globe's graticule in the code's cyan — parallels
 *  and meridians on a sphere tilted toward the viewer, brighter at the limb
 *  where they crowd — over a faint dark body that still hides the stars
 *  behind it, and its ring a dotted ellipse, the far half behind the disc.
 *  It was a lit, banded disc with a painted ring: the one thing in the sky
 *  that had been finished. */
function planetTexture(gain: number, wire: number): DataTexture {
  const N = 256;
  const c = (N - 1) / 2;
  const R = 0.44;
  const tilt = 0.38;
  const cs = Math.cos(tilt);
  const sn = Math.sin(tilt);
  const lean = 0.45;
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  const wr = ((wire >> 16) & 255) / 255;
  const wg = ((wire >> 8) & 255) / 255;
  const wb = (wire & 255) / 255;
  const body = [0.03, 0.03, 0.07];
  const step = Math.PI / 8;
  return rgbaTexture(N, N, (x, y, out) => {
    const u = (x - c) / c;
    const v = (y - c) / c;
    const ru = u * cs + v * sn;
    const rv = -u * sn + v * cs;
    const e = Math.hypot(ru / 0.96, rv / 0.3);
    // the ring: dots round an ellipse
    const ang = Math.atan2(rv / 0.3, ru / 0.96);
    const dot = 0.5 + 0.5 * Math.cos(ang * 64);
    const ringA = Math.max(0, 1 - Math.abs(e - 1) / 0.022) * (dot > 0.55 ? 1 : 0) * 0.8;
    const near = rv < 0;
    const r = Math.hypot(u, v);
    let line = 0;
    let pa = 0;
    if (r < R + 0.012) {
      const nx = Math.min(1, u / R);
      const ny = Math.min(1, v / R);
      const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      // the sphere's own frame, its pole leaned toward the viewer
      const py = ny * cl + nz * sl;
      const pz = -ny * sl + nz * cl;
      const lat = Math.asin(Math.max(-1, Math.min(1, py)));
      const lon = Math.atan2(nx, pz);
      // a line's width in radians grows toward the limb, where the sphere
      // turns away and a fixed width on the texture is a wider angle
      const wAng = 0.035 / Math.max(0.25, nz);
      const dLat = Math.abs(((lat + step / 2) % step + step) % step - step / 2);
      const dLon = Math.abs(((lon + step / 2) % step + step) % step - step / 2) * Math.cos(lat);
      line = Math.max(1 - dLat / wAng, 1 - dLon / wAng, 0);
      const rim = Math.max(0, 1 - Math.abs(r - R) / 0.012);
      line = Math.max(line * 0.55, rim);
      pa = Math.max(0, Math.min(1, (R + 0.012 - r) / 0.014));
    }
    const lr = body[0] + wr * line * gain;
    const lg = body[1] + wg * line * gain;
    const lb = body[2] + wb * line * gain;
    if (pa > 0 && !near) { out[0] = lr; out[1] = lg; out[2] = lb; out[3] = Math.max(pa * 0.85, line); return; }
    const a = ringA;
    out[0] = lr * (1 - a) + wr * gain * a;
    out[1] = lg * (1 - a) + wg * gain * a;
    out[2] = lb * (1 - a) + wb * gain * a;
    out[3] = Math.max(pa * 0.85, a, line * pa);
  });
}

export function createStars(o: StarsDef): Stars {
  const group = new Group();
  let seed = 0x9e3779b1;
  const rnd = (): number => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const gauss = (): number => { let s = 0; for (let i = 0; i < 4; i++) s += rnd(); return (s - 2) * 1.732; };
  const soft = glowTexture();
  const Y = new Vector3(0, 1, 0);
  /** a point of the frame, as a direction in the sky's own frame */
  const unproject = (camera: Camera, x: number, y: number, out: Vector3): Vector3 =>
    out.set(x, y, 0.5).unproject(camera).sub(camera.position).normalize().applyAxisAngle(Y, -group.rotation.y);

  const material = (size: number, halo: boolean): PointsMaterial => new PointsMaterial({
    size, sizeAttenuation: false, vertexColors: true, transparent: true, blending: AdditiveBlending,
    depthWrite: false, fog: false, toneMapped: false, ...(halo ? { map: soft } : {}),
  });
  const cloud = (count: number, size: number, halo: boolean, at: (out: Vector3, i: number) => void, tint: (i: number) => [number, number, number]): Points => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const p = new Vector3();
    for (let i = 0; i < count; i++) {
      at(p, i);
      pos[i * 3] = p.x * o.radius;
      pos[i * 3 + 1] = p.y * o.radius;
      pos[i * 3 + 2] = p.z * o.radius;
      const [r, g, bl] = tint(i);
      col[i * 3] = r; col[i * 3 + 1] = g; col[i * 3 + 2] = bl;
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('color', new BufferAttribute(col, 3));
    const pts = new Points(geo, material(size, halo));
    pts.frustumCulled = false;
    return pts;
  };
  /** white leaning blue or amber, by `warmth` */
  const starTint = (gain: number): [number, number, number] => {
    const warm = (rnd() * 2 - 1) * o.warmth;
    const k = gain * (0.45 + rnd() * 0.55);
    return [k * (1 + warm * 0.8), k, k * (1 - warm * 1.2)];
  };

  // ── the meteors: one at a time, a line with a head ──
  const mpos = new Float32Array(6);
  const mgeo = new BufferGeometry();
  mgeo.setAttribute('position', new BufferAttribute(mpos, 3));
  mgeo.setAttribute('color', new BufferAttribute(new Float32Array([1, 0.97, 0.9, 0, 0, 0]), 3));
  const tail = new Line(mgeo, new LineBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  tail.frustumCulled = false;
  const hgeo = new BufferGeometry();
  const hpos = new Float32Array(3);
  hgeo.setAttribute('position', new BufferAttribute(hpos, 3));
  const head = new Points(hgeo, new PointsMaterial({ map: soft, size: o.meteor.head, sizeAttenuation: false, color: 0xfff6e0, transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  head.frustumCulled = false;
  tail.visible = head.visible = false;
  group.add(tail, head);
  const from = new Vector3();
  const along = new Vector3();
  const tmp = new Vector3();
  let wait = o.meteor.every[0] + Math.random() * (o.meteor.every[1] - o.meteor.every[0]);
  let life = 0;
  let placed = false;

  return {
    group,
    place(camera) {
      if (placed) return;
      placed = true;
      // the band's plane: the great circle through two points of the frame
      const d1 = unproject(camera, o.band.ndc[0][0], o.band.ndc[0][1], new Vector3());
      const d2 = unproject(camera, o.band.ndc[1][0], o.band.ndc[1][1], new Vector3());
      const n = new Vector3().crossVectors(d1, d2).normalize();
      const a = d1.clone();
      const b = new Vector3().crossVectors(n, a).normalize();
      /** a direction on the shell: uniform, or gathered toward the band */
      const direction = (out: Vector3, inBand: boolean): Vector3 => {
        for (;;) {
          const y = rnd() * 2 - 1;
          const t = rnd() * Math.PI * 2;
          const r = Math.sqrt(1 - y * y);
          out.set(Math.cos(t) * r, y, Math.sin(t) * r);
          if (!inBand) return out;
          const s = out.dot(n) / o.band.width;
          if (rnd() < Math.exp(-s * s)) return out;
        }
      };

      // ── the nebula, drawn first so the stars sit over it: a knot is a
      //    place along the band and ONE colour, so a cloud is a hue; they
      //    are spread round the whole band from the frame's first point,
      //    so the clouds run through what is seen ──
      const knots: { theta: number; rgb: [number, number, number] }[] = [];
      for (let k = 0; k < o.nebula.knots; k++) {
        const hex = o.nebula.palette[k % o.nebula.palette.length];
        knots.push({ theta: (k / o.nebula.knots) * Math.PI * 2 + rnd() * 0.4, rgb: [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255] });
      }
      let knot = knots[0];
      // one size per point is not what a PointsMaterial offers, so the
      // nebula is several clouds at sizes drawn between the row's two
      for (let i = 0; i < o.nebula.layers; i++) {
        const size = o.nebula.size[0] + ((i + 0.5) / o.nebula.layers) * (o.nebula.size[1] - o.nebula.size[0]);
        const layer = cloud(Math.round(o.nebula.count / o.nebula.layers), size, true, (out) => {
          knot = knots[Math.floor(rnd() * knots.length)];
          const theta = knot.theta + gauss() * o.nebula.along;
          const s = gauss() * o.nebula.across;
          out.copy(a).multiplyScalar(Math.cos(theta)).addScaledVector(b, Math.sin(theta)).addScaledVector(n, s).normalize();
        }, () => {
          // the knot's hue, a little warmer or cooler per point, fainter
          // for the big layers so the overlap sums to the same cloud
          const k = o.nebula.gain * (0.6 + rnd() * 0.8) * (o.nebula.size[0] / size);
          const w = 1 + (rnd() - 0.5) * 0.3;
          return [knot.rgb[0] * k * w, knot.rgb[1] * k, knot.rgb[2] * k * (2 - w)];
        });
        layer.renderOrder = -3;
        group.add(layer);
      }

      // ── the stars: the band's share gathered, the rest everywhere ──
      for (const c of o.clouds) {
        const pts = cloud(c.count, c.size, c.halo, (out) => direction(out, rnd() < c.band), () => starTint(c.gain));
        pts.renderOrder = -2;
        group.add(pts);
      }

      // ── the planet, at its point of the frame ──
      const planet = new Sprite(new SpriteMaterial({ map: planetTexture(o.planet.gain, o.planet.wire), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
      unproject(camera, o.planet.ndc[0], o.planet.ndc[1], planet.position).multiplyScalar(o.radius * 0.97);
      planet.scale.set(o.planet.size, o.planet.size, 1);
      planet.renderOrder = -2;
      group.add(planet);
    },
    update(dt, camera) {
      group.rotation.y += dt * o.drift;
      if (life > 0) {
        life -= dt;
        const t = 1 - Math.max(0, life) / o.meteor.life;
        // the head runs on; the tail is the stretch behind it, longest midway
        tmp.copy(from).addScaledVector(along, t * o.meteor.length * 1.6);
        hpos[0] = tmp.x; hpos[1] = tmp.y; hpos[2] = tmp.z;
        mpos[0] = tmp.x; mpos[1] = tmp.y; mpos[2] = tmp.z;
        tmp.addScaledVector(along, -o.meteor.length * Math.sin(Math.PI * t));
        mpos[3] = tmp.x; mpos[4] = tmp.y; mpos[5] = tmp.z;
        hgeo.attributes.position.needsUpdate = mgeo.attributes.position.needsUpdate = true;
        const k = Math.sin(Math.PI * t);
        (tail.material as LineBasicMaterial).opacity = k;
        (head.material as PointsMaterial).opacity = k;
        if (life <= 0) tail.visible = head.visible = false;
        return;
      }
      wait -= dt;
      if (wait > 0) return;
      wait = o.meteor.every[0] + Math.random() * (o.meteor.every[1] - o.meteor.every[0]);
      // born at a point of the frame in a flank, so the ones that fall are seen
      const M = o.meteor.ndc;
      const sx = (Math.random() < 0.5 ? -1 : 1) * (M.x[0] + Math.random() * (M.x[1] - M.x[0]));
      const sy = M.y[0] + Math.random() * (M.y[1] - M.y[0]);
      unproject(camera, sx, sy, from);
      // a tangent, mostly downward — a meteor falls
      tmp.set(Math.random() - 0.5, -1, Math.random() - 0.5);
      along.copy(tmp).addScaledVector(from, -from.dot(tmp)).normalize();
      from.multiplyScalar(o.radius * 0.94);
      life = o.meteor.life;
      tail.visible = head.visible = true;
    },
  };
}
