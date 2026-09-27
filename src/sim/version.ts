// The sim a run on the wire says it was played on. A replay lands on the
// player's hash only on the same sim, so the server refuses another version's.
//
// Bump it by hand whenever the sim, or a table it reads, plays differently,
// and record the new hashes in `test/version.test.ts`, which fails until you do.
export const SIM_VERSION = 10;
