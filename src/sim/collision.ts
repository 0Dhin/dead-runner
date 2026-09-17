// Swept (continuous) collision for a circle moving along a straight segment
// in one tick. Every function writes into a caller-owned `Hit` and allocates
// nothing — this is the hottest path in the sim.
//
// Convention: the sweep is p + d·t for t in [0, 1]. A hit's normal points
// OUT of the surface, toward the side the ball arrives from. "Start inside"
// is never a hit: a circle already overlapping a surface either entered it
// on an earlier tick (and was handled then) or is being deliberately let
// through (pierce), and reporting t = 0 would make the ball re-hit the same
// body every tick — the double-hit class of bug the tests pin.

export interface Hit {
  t: number;
  nx: number;
  ny: number;
}

const EPS = 1e-9;

/** Point sweep against a circle (centre c, radius R). Use with R = ball.r +
 *  target.r for circle-vs-circle. */
export function sweepPointCircle(
  px: number, py: number, dx: number, dy: number,
  cx: number, cy: number, R: number, out: Hit,
): boolean {
  const fx = px - cx;
  const fy = py - cy;
  const c = fx * fx + fy * fy - R * R;
  if (c < 0) return false; // start inside
  const a = dx * dx + dy * dy;
  if (a < EPS) return false;
  const b = 2 * (fx * dx + fy * dy);
  if (b >= 0) return false; // moving away (or tangent) — can't enter
  const disc = b * b - 4 * a * c;
  if (disc < 0) return false;
  const t = (-b - Math.sqrt(disc)) / (2 * a);
  if (t > 1) return false;
  const tt = t < 0 ? 0 : t; // c ≥ 0 and b < 0 guarantee t ≥ 0 up to rounding
  const hx = px + dx * tt - cx;
  const hy = py + dy * tt - cy;
  const inv = 1 / R;
  out.t = tt;
  out.nx = hx * inv;
  out.ny = hy * inv;
  return true;
}

/** Point sweep against a one-sided segment A→B with outward normal n. Only
 *  arrivals from the front count; a start behind the plane is "inside". */
export function sweepPointSegment(
  px: number, py: number, dx: number, dy: number,
  ax: number, ay: number, bx: number, by: number,
  nx: number, ny: number, out: Hit,
): boolean {
  const denom = dx * nx + dy * ny;
  if (denom >= -EPS) return false; // moving away or parallel
  const dist = (px - ax) * nx + (py - ay) * ny; // signed distance to the plane
  if (dist < 0) return false; // behind the face
  const t = dist / -denom;
  if (t > 1) return false;
  const hx = px + dx * t;
  const hy = py + dy * t;
  // within the segment's extent?
  const ex = bx - ax;
  const ey = by - ay;
  const len2 = ex * ex + ey * ey;
  const u = ((hx - ax) * ex + (hy - ay) * ey) / len2;
  if (u < 0 || u > 1) return false;
  out.t = t;
  out.nx = nx;
  out.ny = ny;
  return true;
}

/** Circle (radius r) swept against a solid axis-aligned box. Exact: the
 *  Minkowski sum of a box and a disc is a rounded box, so it's four faces
 *  pushed out by r plus four corner discs. Returns the earliest hit. */
export function sweepCircleAABB(
  px: number, py: number, dx: number, dy: number, r: number,
  x0: number, y0: number, x1: number, y1: number, out: Hit,
): boolean {
  let best = 2;
  let found = false;
  // faces
  if (sweepPointSegment(px, py, dx, dy, x0, y1 + r, x1, y1 + r, 0, 1, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  if (sweepPointSegment(px, py, dx, dy, x0, y0 - r, x1, y0 - r, 0, -1, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  if (sweepPointSegment(px, py, dx, dy, x0 - r, y0, x0 - r, y1, -1, 0, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  if (sweepPointSegment(px, py, dx, dy, x1 + r, y0, x1 + r, y1, 1, 0, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  // corners
  if (sweepPointCircle(px, py, dx, dy, x0, y0, r, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  if (sweepPointCircle(px, py, dx, dy, x1, y0, r, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  if (sweepPointCircle(px, py, dx, dy, x0, y1, r, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  if (sweepPointCircle(px, py, dx, dy, x1, y1, r, tmp) && tmp.t < best) { best = tmp.t; copy(out, tmp); found = true; }
  return found;
}

/** Circle swept against the INSIDE of the arena: walls at x = 0, x = W and
 *  y = H; the bottom is open (that's where balls are lost).
 *
 *  A wall may carry ONE GAP (`WallGapDef`, the board's broken cordon):
 *  `gapWall` is 0 for the left wall, 1 for the right, −1 for none, and a
 *  crossing whose contact point lies a ball's radius inside [gapFrom,
 *  gapTo] reports no hit — the ball sails out and is lost. A crossing at
 *  the gap's lip still bounces, so the edges are walls, not soft. */
export function sweepCircleWalls(
  px: number, py: number, dx: number, dy: number, r: number,
  W: number, H: number, out: Hit,
  gapWall = -1, gapFrom = 0, gapTo = 0,
): boolean {
  let best = 2;
  let found = false;
  if (dx < 0) {
    const t = (r - px) / dx; // reach x = r
    if (t >= 0 && t <= 1 && t < best) {
      const cy = py + t * dy;
      if (!(gapWall === 0 && cy > gapFrom + r && cy < gapTo - r)) {
        best = t; out.t = t; out.nx = 1; out.ny = 0; found = true;
      }
    }
  } else if (dx > 0) {
    const t = (W - r - px) / dx;
    if (t >= 0 && t <= 1 && t < best) {
      const cy = py + t * dy;
      if (!(gapWall === 1 && cy > gapFrom + r && cy < gapTo - r)) {
        best = t; out.t = t; out.nx = -1; out.ny = 0; found = true;
      }
    }
  }
  if (dy > 0) {
    const t = (H - r - py) / dy;
    if (t >= 0 && t <= 1 && t < best) { best = t; out.t = t; out.nx = 0; out.ny = -1; found = true; }
  }
  return found;
}

/** Does the circle overlap the box right now? Used for the one case sweeps
 *  can't express: the paddle sliding sideways INTO a resting ball. */
export function circleOverlapsAABB(
  px: number, py: number, r: number,
  x0: number, y0: number, x1: number, y1: number,
): boolean {
  const cx = px < x0 ? x0 : px > x1 ? x1 : px;
  const cy = py < y0 ? y0 : py > y1 ? y1 : py;
  const ex = px - cx;
  const ey = py - cy;
  return ex * ex + ey * ey < r * r;
}

const tmp: Hit = { t: 0, nx: 0, ny: 0 };
function copy(dst: Hit, src: Hit): void {
  dst.t = src.t;
  dst.nx = src.nx;
  dst.ny = src.ny;
}
