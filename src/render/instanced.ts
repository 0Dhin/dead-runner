import { Color, DynamicDrawUsage, type BufferGeometry, InstancedMesh, type Material, type Scene } from 'three';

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
