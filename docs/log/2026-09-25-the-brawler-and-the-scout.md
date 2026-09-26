---
kind: log
title: The Brawler and the Scout, and a role's verb typed
status: current
updated: 2026-09-25
date: 2026-09-25
source:
  - src/config/roles.ts
  - src/sim/sim.ts#Sim.blockAtPaddle
  - src/meta/run.ts#Run.ahead
  - src/ui/screens/night.ts#nodePreview
---

# The Brawler and the Scout, and a role's verb typed — 2026-09-25

From a ranked list of five new roles the user chose two to start with,
"the brawler and the scout for now", and asked for "a good system for
adding new ones in the future".

**Decided.** [A role's verb is played where its kind says, and paid for on
the board](../decisions/2026-09-25-a-roles-verb-is-played-where-its-kind-says.md).

**Built.**
- `RoleVerb` (dive, bash, relief, scout) and `VERBS`, where each kind is
  played and whether it has anything to do on a siege; a role's `mods`
  folded first in `Run.mods`; the nicknames moved onto the role; `verbOf`
  where the Relief was asked for by name, the day's kit pool read off
  `VERBS`.
- `pace`, a new dial in `RunMods`: × the bar's top speed.
- THE BRAWLER: doormen and club boxers. The bash in `blockAtPaddle`, its
  event, sound, ring and the rig's lunge; a vest with the arms bare
  (`bareArms`), taped fists and a belt.
- THE SCOUT: couriers and fell runners. `Run.ahead`, the node now a
  parameter of `find`, `cache`, `wares` and `strangerAt`, and the preview's
  *Scouted* section; a scarf, field glasses and running tights.
- A contract each, a Brawler and a Scout on the `?unlock` roster, the
  stills of both under the noon ball test and the Scout's preview on both
  roads of the first fork.
- `SIM_VERSION` 6.

**Measured.** [The roles](../measurements/roles.md), on the autopilot and
on the reference that can miss: the Brawler at a bash every 1.5 s and pace
×0.85, the Scout at width ×0.97.

**What went wrong first.**
- Offered, the Scout would have shown the horde ahead: the preview already
  does. It shows what a road pays instead, which the preview only named.
- Offered, the Scout would have paid in scrap: a price the levels cannot
  see, where the traits already pay a plus off the board on it.
- The Scout's preview laid bare that a bare bearer's shelter was said to
  pay pips while it pays a find; the preview says a find now.
- The kit test pinned the day's pool as the roster pass left it, since
  the version held then; the Brawler joins the day's kits with this one.

**Owed.** `npm run api:deploy` with the push to main — the server refuses
another version's runs, and the pipeline's health check goes red without
it. What seeing ahead is worth is the playtest's to say.
