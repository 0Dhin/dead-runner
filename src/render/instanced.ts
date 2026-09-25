import {
  type BufferAttribute, Color, DynamicDrawUsage, type BufferGeometry, InstancedMesh,
  type InterleavedBufferAttribute, type Material, type Scene,
} from 'three';

const ALLOCATE = new Color(0xffffff);

/** An InstancedMesh as everything that moves here needs it: `frustumCulled` off,
 *  since three's bounding sphere is from construction and meshes blink out at the
 *  edges; and one `setColorAt`, the only way to make three allocate `instanceColor`. */
export function instanced(scene: Scene, geometry: BufferGeometry, material: Material, count: number): InstancedMesh {
  const m = new InstancedMesh(geometry, material, count);
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  m.frustumCulled = false;
  m.setColorAt(0, ALLOCATE);
  scene.add(m);
  return m;
}

/** an attribute's array narrowed: every attribute this renderer builds is a Float32Array */
export const f32 = (a: BufferAttribute | InterleavedBufferAttribute): Float32Array =>
  a.array as Float32Array;

/** Upload only the first `n` instances: three sends the whole array unless handed a
 *  range, and every pool here keeps its live entries at the front. */
export function uploadFirst(a: BufferAttribute, n: number): void {
  a.clearUpdateRanges();
  if (n <= 0) return;
  a.addUpdateRange(0, n * a.itemSize);
  a.needsUpdate = true;
}

/** …or instances `from` to `to` inclusive, for a pool whose writes are scattered */
export function uploadSpan(a: BufferAttribute, from: number, to: number): void {
  if (to < from) return;
  a.clearUpdateRanges();
  a.addUpdateRange(from * a.itemSize, (to - from + 1) * a.itemSize);
  a.needsUpdate = true;
}

const NO_ATTRS: readonly BufferAttribute[] = [];

/** a pool's live front: `n` drawn and uploaded, hidden when empty or under a screen
 *  (an empty mesh still costs a program switch) */
export function showFront(mesh: InstancedMesh, n: number, shown: boolean, extra: readonly BufferAttribute[] = NO_ATTRS): void {
  mesh.count = n;
  mesh.visible = shown && n > 0;
  uploadFirst(mesh.instanceMatrix, n);
  if (mesh.instanceColor) uploadFirst(mesh.instanceColor, n);
  for (let i = 0; i < extra.length; i++) uploadFirst(extra[i], n);
}

/** What a frame touched, over attributes several writers share. A range is
 *  all-or-nothing per attribute, so writers mark what they wrote and one `flush` a
 *  frame sends everything, or one range from the first touched to the last. */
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
