-- A host's player wears the host's picture on the standings
-- (docs/systems/host-wavedash.md): the URL the host's SDK hands the game,
-- sent with every join and kept current, on the host's own image host and
-- nowhere else. Null for a player of ours, and never shown for a hidden name.

ALTER TABLE players ADD COLUMN avatar TEXT;
