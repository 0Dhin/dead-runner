-- The standings' first tables (2026-09-23). `api/worker.ts` is the only
-- thing that reads or writes them.

-- A PLAYER is an account made silently the first time the game needs one:
-- a public id, and the SHA-256 of a secret key the device keeps (the key
-- itself is never stored). The name is generated until the player chooses
-- one (`named`); `name_key` is what makes two names one name
-- (`meta/names.ts` `nameKey`), and it is unique. `hidden` is moderation: a
-- name reported enough is shown as hidden. A login attached later is a
-- table beside this one, never a new player.
CREATE TABLE players (
  id        TEXT PRIMARY KEY,
  key_hash  TEXT NOT NULL,
  name      TEXT NOT NULL,
  name_key  TEXT NOT NULL UNIQUE,
  named     INTEGER NOT NULL DEFAULT 0,
  hidden    INTEGER NOT NULL DEFAULT 0,
  created   INTEGER NOT NULL
);

-- THE LAST LODGE, A DAY AT A TIME: a player's BEST run of a day, as the
-- server's own replay scored it. `at` is when that best was set, which
-- breaks a tie (the earlier stands higher).
CREATE TABLE lodge (
  day       INTEGER NOT NULL,
  player    TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  score     INTEGER NOT NULL,
  wave      INTEGER NOT NULL,
  at        INTEGER NOT NULL,
  PRIMARY KEY (day, player)
);
CREATE INDEX lodge_rank ON lodge (day, score DESC, at ASC);
-- …and by player, so deleting one (`ON DELETE CASCADE`) is not a scan of
-- every day there has ever been
CREATE INDEX lodge_player ON lodge (player);

-- A NAME REPORTED, once per reporter; enough distinct reporters hide it.
CREATE TABLE reports (
  player    TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  reporter  TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  at        INTEGER NOT NULL,
  PRIMARY KEY (player, reporter)
);
CREATE INDEX reports_reporter ON reports (reporter);
