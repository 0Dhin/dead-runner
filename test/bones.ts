// FK for the render tests, mirroring `Puppets.compose`: a skeleton and a
// pose into one world matrix per bone, root at the origin. A claim about
// where a bone IS — a part's flight frame, a tie hanging plumb — can only be
// made against really composed bones. Render-side, so it may import three;
// the sim's tests never reach for it.

import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { BONE_COUNT, type Skeleton } from '../src/render/body.ts';
import type { Pose } from '../src/render/gait.ts';

export function composeBones(sk: Skeleton, a: Pose): Matrix4[] {
  const world: Matrix4[] = [];
  const q = new Quaternion(), qBase = new Quaternion(), e = new Euler();
  const v = new Vector3(), one = new Vector3(1, 1, 1), m = new Matrix4(), id = new Matrix4();
  for (let i = 0; i < BONE_COUNT; i++) world.push(new Matrix4());
  for (let i = 0; i < BONE_COUNT; i++) {
    q.setFromEuler(e.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2], 'YXZ'));
    if (sk.hasRot[i]) {
      qBase.set(sk.rot[i * 4], sk.rot[i * 4 + 1], sk.rot[i * 4 + 2], sk.rot[i * 4 + 3]);
      q.premultiply(qBase);
    }
    v.set(sk.pivot[i * 3], sk.pivot[i * 3 + 1], sk.pivot[i * 3 + 2]);
    m.compose(v, q, one);
    world[i].multiplyMatrices(sk.parent[i] < 0 ? id : world[sk.parent[i]], m);
  }
  return world;
}
