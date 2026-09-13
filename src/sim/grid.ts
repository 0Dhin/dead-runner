// Uniform spatial grid over the arena for candidate zombie hits. With ≤ 32
// bodies a brute-force scan would be fine today; the grid exists so the cost
// of a ball step is a function of what's NEAR the sweep, not of the horde
// size, which is the property later encounters and multi-ball rely on.
//
// Fixed-capacity cells, integer-typed storage, a stamp array for de-duping
// queries: zero allocation after construction.

export class Grid {
  readonly cols: number;
  readonly rows: number;
  private readonly inv: number;
  private readonly cap: number;
  private readonly cells: Int32Array;
  private readonly counts: Uint8Array;
  private readonly seen: Uint32Array;
  private stamp = 1;

  constructor(w: number, h: number, cell: number, maxIds: number, perCell = 16) {
    this.inv = 1 / cell;
    this.cols = Math.ceil(w * this.inv) + 2;
    this.rows = Math.ceil(h * this.inv) + 2;
    this.cap = perCell;
    this.cells = new Int32Array(this.cols * this.rows * perCell);
    this.counts = new Uint8Array(this.cols * this.rows);
    this.seen = new Uint32Array(maxIds);
  }

  clear(): void {
    this.counts.fill(0);
  }

  private cx(x: number): number {
    const c = Math.floor(x * this.inv) + 1; // +1: one guard column each side
    return c < 0 ? 0 : c >= this.cols ? this.cols - 1 : c;
  }

  private cy(y: number): number {
    const c = Math.floor(y * this.inv) + 1;
    return c < 0 ? 0 : c >= this.rows ? this.rows - 1 : c;
  }

  insert(id: number, x: number, y: number, r: number): void {
    const x0 = this.cx(x - r);
    const x1 = this.cx(x + r);
    const y0 = this.cy(y - r);
    const y1 = this.cy(y + r);
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const c = j * this.cols + i;
        const n = this.counts[c];
        if (n < this.cap) {
          this.cells[c * this.cap + n] = id;
          this.counts[c] = n + 1;
        }
        // an overfull cell silently drops — bounded by design; 16 bodies in
        // one 1-unit cell can't happen with the radii in config
      }
    }
  }

  /** Unique ids whose cells intersect the box. Returns the count written. */
  query(x0: number, y0: number, x1: number, y1: number, out: Int32Array): number {
    const s = ++this.stamp;
    if (s === 0xffffffff) { this.seen.fill(0); this.stamp = 1; }
    const cx0 = this.cx(Math.min(x0, x1));
    const cx1 = this.cx(Math.max(x0, x1));
    const cy0 = this.cy(Math.min(y0, y1));
    const cy1 = this.cy(Math.max(y0, y1));
    let n = 0;
    for (let j = cy0; j <= cy1; j++) {
      for (let i = cx0; i <= cx1; i++) {
        const c = j * this.cols + i;
        const cnt = this.counts[c];
        const base = c * this.cap;
        for (let k = 0; k < cnt; k++) {
          const id = this.cells[base + k];
          if (this.seen[id] !== this.stamp) {
            this.seen[id] = this.stamp;
            if (n < out.length) out[n++] = id;
          }
        }
      }
    }
    return n;
  }
}
