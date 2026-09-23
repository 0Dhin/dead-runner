// Upload what is used (`render/instanced.ts`, 2026-09-23). three sends an
// attribute's WHOLE array on `needsUpdate` unless it holds update ranges, so
// the range each helper leaves behind IS the upload — and a range added after
// a whole write in the same frame would have sent only the range. These hold
// the shapes the pools, the set and the horde rely on.

import { describe, expect, it } from 'vitest';
import { BoxGeometry, InstancedBufferAttribute, InstancedMesh, MeshBasicMaterial } from 'three';
import { Dirty, showFront, uploadFirst, uploadSpan } from '../src/render/instanced.ts';

const attr = (n: number, size: number): InstancedBufferAttribute =>
  new InstancedBufferAttribute(new Float32Array(n * size), size);

describe('the helpers leave the upload they mean', () => {
  it('uploadFirst sends the first n instances, and nothing at all for none', () => {
    const a = attr(640, 16);
    uploadFirst(a, 30);
    expect(a.updateRanges).toEqual([{ start: 0, count: 30 * 16 }]);
    expect(a.version).toBe(1);
    uploadFirst(a, 0);
    expect(a.updateRanges).toEqual([]);
    expect(a.version).toBe(1);
  });

  it('uploadSpan sends from one instance to another, both ends in', () => {
    const a = attr(100, 3);
    uploadSpan(a, 10, 12);
    expect(a.updateRanges).toEqual([{ start: 30, count: 9 }]);
    uploadSpan(a, 5, 4);
    expect(a.version).toBe(1);
  });
});

describe('a shared attribute is flushed once a frame', () => {
  it('scattered marks are one range from the first to the last', () => {
    const a = attr(500, 16);
    const b = attr(500, 1);
    const d = new Dirty([a, b]);
    d.mark(40);
    d.mark(7);
    d.mark(19);
    d.flush();
    expect(a.updateRanges).toEqual([{ start: 7 * 16, count: 34 * 16 }]);
    expect(b.updateRanges).toEqual([{ start: 7, count: 34 }]);
  });

  it('a whole write outranks every mark in the same frame', () => {
    const a = attr(500, 16);
    const d = new Dirty([a]);
    d.mark(3);
    d.markAll();
    d.mark(9);
    d.flush();
    // no range: three sends the whole array
    expect(a.updateRanges).toEqual([]);
    expect(a.version).toBeGreaterThan(0);
  });

  it('a frame that touched nothing sends nothing, and the next starts clean', () => {
    const a = attr(50, 4);
    const d = new Dirty([a]);
    d.flush();
    expect(a.version).toBe(0);
    d.mark(2);
    d.flush();
    d.mark(30);
    d.flush();
    expect(a.updateRanges).toEqual([{ start: 120, count: 4 }]);
  });
});

describe('a pool shows its live front', () => {
  it('draws and sends that many, and is not drawn at all with none or its chrome down', () => {
    const mesh = new InstancedMesh(new BoxGeometry(), new MeshBasicMaterial(), 64);
    const cell = attr(64, 1);
    showFront(mesh, 5, true, [cell]);
    expect([mesh.count, mesh.visible]).toEqual([5, true]);
    expect(mesh.instanceMatrix.updateRanges).toEqual([{ start: 0, count: 5 * 16 }]);
    expect(cell.updateRanges).toEqual([{ start: 0, count: 5 }]);
    showFront(mesh, 0, true);
    expect(mesh.visible).toBe(false);
    showFront(mesh, 5, false);
    expect(mesh.visible).toBe(false);
  });
});
