-- Every accepted run is kept, not only a best: it is the history a board is
-- drawn from, and a resend is one run (`runs_log`).
--
-- A best is a board's and a period's (the Lodge's local day now), so a new
-- board is rows, never a table.
--
-- `seen` is the last run or name a player sent. `banned` refuses their runs;
-- a ban also deletes their bests, so no board has to ask.

DROP TABLE lodge;

ALTER TABLE players ADD COLUMN seen INTEGER NOT NULL DEFAULT 0;
ALTER TABLE players ADD COLUMN banned INTEGER NOT NULL DEFAULT 0;

CREATE TABLE runs (
  id        TEXT PRIMARY KEY,
  player    TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  board     TEXT NOT NULL,
  period    INTEGER NOT NULL,
  score     INTEGER NOT NULL,
  wave      INTEGER NOT NULL,
  -- how long the board ran, in sim ticks (`CONFIG.sim.hz` a second)
  ticks     INTEGER NOT NULL,
  -- the state hash the replay landed on, and the sim that replayed it
  hash      INTEGER NOT NULL,
  sim       INTEGER NOT NULL,
  -- 'web', 'ios', 'android' — what sent it
  platform  TEXT NOT NULL,
  at        INTEGER NOT NULL
);
-- a player's run is one run however often it is sent
CREATE UNIQUE INDEX runs_log ON runs (player, board, period, hash);
CREATE INDEX runs_player ON runs (player, at);

CREATE TABLE bests (
  board     TEXT NOT NULL,
  period    INTEGER NOT NULL,
  player    TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  run       TEXT NOT NULL REFERENCES runs(id) ON DELETE CASCADE,
  score     INTEGER NOT NULL,
  wave      INTEGER NOT NULL,
  -- when this best was set, which breaks a tie (the earlier stands higher)
  at        INTEGER NOT NULL,
  PRIMARY KEY (board, period, player)
);
CREATE INDEX bests_rank ON bests (board, period, score DESC, at ASC);
CREATE INDEX bests_player ON bests (player);
