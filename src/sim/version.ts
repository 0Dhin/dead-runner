// THE SIM'S VERSION (2026-09-23) — what a run on the wire says it was played
// on. A replay lands on the player's hash only on the sim that played it, so
// the standings' server refuses a run from another version with a refusal of
// its own (`version`), and the game says to update rather than that the run
// could not be checked: a tab left open across a deploy, and an app store
// build a few weeks behind the server, are the everyday cases.
//
// BUMPED BY HAND whenever the sim, or a table it reads, plays differently —
// and `test/version.test.ts` fails until it is: it plays the Lodge on every
// ball, shield and survivor and holds the hashes to the ones recorded
// against this number.
export const SIM_VERSION = 1;
