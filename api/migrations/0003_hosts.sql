-- A player who is a host's user (docs/systems/host-wavedash.md): found by the
-- host's name and the token's subject, never by a key. No key is ever issued,
-- so `key_hash` is '' and matches nothing. The name is the host's username
-- until the player chooses one here, and `name_key` is `host:subject` until
-- then — no chosen name can spell it, so the unique index holds without the
-- host's names competing with ours.

ALTER TABLE players ADD COLUMN host TEXT;
ALTER TABLE players ADD COLUMN subject TEXT;
CREATE UNIQUE INDEX players_host ON players (host, subject);
