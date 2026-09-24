-- THE STANDINGS AS THEY WILL GROW (2026-09-23, applied before a single
-- player had written anything — the cheapest moment there will ever be).
--
-- A RUN IS KEPT, not only a best: every run the server accepted, what it
-- scored, how long it ran, the sim that checked it and what sent it. That is
-- the history a board is drawn from and the one thing that could never be
-- recovered later; it also answers a resend — a run the device sent twice,
-- because the answer to the first was lost, is ONE run (`runs_log`).
--
-- A BEST IS A BOARD'S AND A PERIOD'S: the Lodge's day now (`board` 'lodge',
-- `period` the local day), a place's all-time board or a season later — so a
-- new board is rows, never a table, and never a migration of live data.
--
-- A PLAYER IS SEEN (the last run or name they sent, for knowing who plays and
-- for one day releasing a name held by nobody) and can be BANNED (their
-- runs refused; a ban also deletes their bests, so no board has to ask).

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
