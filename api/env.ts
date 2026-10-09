// What the standings' Worker is given (`wrangler.api.jsonc`).

export interface Env {
  DB: D1Database;
  /** per IP, on making a player */
  JOIN: RateLimit;
  /** per player, on everything a player writes */
  WRITE: RateLimit;
  /** per IP, on runs sent — a replay is the expensive thing here, and a
   *  player is free to make, so the per-player limit alone is no limit */
  RUNS: RateLimit;
  /** per IP, on a day's standings read */
  READ: RateLimit;
  /** per IP, on the game's anonymous events */
  EVENTS: RateLimit;
  /** where those events are written (docs/systems/analytics.md) */
  ANALYTICS: AnalyticsEngineDataset;
  /** who may call from a browser, comma-separated; `http://localhost:*`
   *  is any port on that host */
  ORIGINS: string;
}
