-- The standings' first tables. Only `api/` reads or writes them.

-- A player: a public id and the SHA-256 of the device's secret key (the key
-- is never stored). `name_key` (`meta/names.ts` `nameKey`) makes two
-- spellings one name. `hidden`: a name reported enough is shown hidden.
CREATE TABLE players (
  id        TEXT PRIMARY KEY,
  key_hash  TEXT NOT NULL,
  name      TEXT NOT NULL,
  name_key  TEXT NOT NULL UNIQUE,
  named     INTEGER NOT NULL DEFAULT 0,
  hidden    INTEGER NOT NULL DEFAULT 0,
  created   INTEGER NOT NULL
);

-- A player's best Lodge run of a day, as the replay scored it; `at` breaks a
-- tie (the earlier stands higher). Dropped by 0002.
CREATE TABLE lodge (
  day       INTEGER NOT NULL,
  player    TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  score     INTEGER NOT NULL,
  wave      INTEGER NOT NULL,
  at        INTEGER NOT NULL,
  PRIMARY KEY (day, player)
);
CREATE INDEX lodge_rank ON lodge (day, score DESC, at ASC);
-- so a cascading delete of a player is not a scan
CREATE INDEX lodge_player ON lodge (player);

-- a name reported, once per reporter
CREATE TABLE reports (
  player    TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  reporter  TEXT NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  at        INTEGER NOT NULL,
  PRIMARY KEY (player, reporter)
);
CREATE INDEX reports_reporter ON reports (reporter);
