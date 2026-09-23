import {
  type BufferAttribute, Color, DynamicDrawUsage, type BufferGeometry, InstancedMesh,
  type InterleavedBufferAttribute, type Material, type Scene,
} from 'three';

const ALLOCATE = new Color(0xffffff);

/**
 * An InstancedMesh set up the way everything that moves here needs it. Two of
 * the four lines are non-obvious enough to be worth doing in one place:
 *
 * - `frustumCulled = false` — instance matrices live on the GPU, so three's
 *   bounding sphere is the one from construction and is wrong the moment
 *   anything moves. Left on, whole meshes blink out near the edges.
 * - one `setColorAt` — the only way to make three allocate `instanceColor`.
 *   The colour is irrelevant (callers set their own); without it the buffer
 *   does not exist and per-instance tint is silently ignored.
 */
export function instanced(scene: Scene, geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
  const m = new InstancedMesh(geometry, material, count);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.frustumCulled = false;
  m.setColorAt(0, ALLOCATE);
  scene.add(m);
  return m;
}

/**
 * An instanced attribute's backing store, typed.
 *
 * three declares `BufferAttribute.array` as the union of every TypedArray,
 * so writing to one needs a narrowing — and every attribute this renderer
 * makes is a Float32Array (matrices, per-instance light, direction, colour,
 * crown and leaf). That assertion was written out twenty-two times across
 * six modules; it is one fact about how this renderer builds buffers, so it
 * is stated once. Nothing here checks it at runtime: the attributes are all
 * built a few lines from where they are read, by `instanced` above or by an
 * explicit `new InstancedBufferAttribute(new Float32Array(...))`.
 */
export const f32 = (a: BufferAttribute | InterleavedBufferAttribute): Float32Array =>
  a.array as Float32Array;

/**
 * UPLOAD WHAT IS USED (2026-09-23, the performance pass). three sends an
 * attribute's WHOLE array to the GPU on `needsUpdate` unless it is handed an
 * update range, and every instanced pool here keeps its live entries at the
 * front: a sprite pool of 640 with thirty puffs alive was sending 640's
 * worth of matrices, colours and cells every frame, and one with none alive
 * was sending all of it too. This sends the first `n` instances' worth — the
 * array's element count is `n × itemSize` — and nothing at all for none.
 * Measured with the frame's other uploads at 1.1–1.5 MB a frame of play.
 */
export function uploadFirst(a: BufferAttribute, n: number): void {
  a.clearUpdateRanges();
  if (n <= 0) return;
  a.addUpdateRange(0, n * a.itemSize);
  a.needsUpdate = true;
}

/** …and a stretch in the middle: instances `from` to `to`, inclusive —
 *  what a pool whose writes are scattered (a flapping tarp, a struck prop)
 *  touched, sent as one range rather than the whole array */
export function uploadSpan(a: BufferAttribute, from: number, to: number): void {
  if (to < from) return;
  a.clearUpdateRanges();
  a.addUpdateRange(from * a.itemSize, (to - from + 1) * a.itemSize);
  a.needsUpdate = true;
}

/** nothing extra to send (`showFront`'s default, so a call allocates none) */
const NO_ATTRS: readonly BufferAttribute[] = [];

/** A POOL'S LIVE FRONT, drawn and sent: `n` instances drawn, the mesh hidden
 *  outright when there are none or its chrome is down (an empty mesh still
 *  costs a program switch a frame), and only those `n` of its matrices, its
 *  colours and any `extra` attribute uploaded (`uploadFirst`) */
export function showFront(mesh: InstancedMesh, n: number, shown: boolean, extra: readonly BufferAttribute[] = NO_ATTRS): void {
  mesh.count = n;
  mesh.visible = shown && n > 0;
  uploadFirst(mesh.instanceMatrix, n);
  if (mesh.instanceColor) uploadFirst(mesh.instanceColor, n);
  for (let i = 0; i < extra.length; i++) uploadFirst(extra[i], n);
}

/**
 * WHAT A FRAME TOUCHED, over attributes that several writers share
 * (2026-09-23). The set's props mesh is written whole when a board is
 * dressed and a few instances at a time after — a tarp on the wind, a prop
 * springing from a blow, the boxes a ball is lighting — and an upload range
 * is all-or-nothing per attribute: a partial range added after a full write
 * in the same frame would have sent only the range. So writers MARK what
 * they wrote (`mark`, or `markAll` for a whole write) and ONE `flush` a
 * frame sends it: everything if anything was whole, else one range from the
 * first instance touched to the last. A dressing also clears the ranges at
 * once (`markAll` does), so a render before the next flush sends it whole.
 */
export class Dirty {
  private lo = Infinity;
  private hi = -1;
  private all = false;

  constructor(private readonly attrs: readonly BufferAttribute[]) {}

  mark(i: number): void {
    if (i < this.lo) this.lo = i;
    if (i > this.hi) this.hi = i;
  }

  markAll(): void {
    this.all = true;
    for (let k = 0; k < this.attrs.length; k++) {
      this.attrs[k].clearUpdateRanges();
      this.attrs[k].needsUpdate = true;
    }
  }

  flush(): void {
    if (this.all) {
      for (let k = 0; k < this.attrs.length; k++) {
        this.attrs[k].clearUpdateRanges();
        this.attrs[k].needsUpdate = true;
      }
    } else if (this.hi >= this.lo) {
      for (let k = 0; k < this.attrs.length; k++) uploadSpan(this.attrs[k], this.lo, this.hi);
    }
    this.lo = Infinity;
    this.hi = -1;
    this.all = false;
  }
}
