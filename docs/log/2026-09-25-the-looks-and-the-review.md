---
kind: log
title: The looks, and the roster reviewed
status: current
updated: 2026-09-25
date: 2026-09-25
source:
  - src/config/people.ts
  - src/config/roles.ts
  - src/meta/look.ts
  - src/render/hero.ts
  - src/ui/screens/people.ts
---

# The looks, and the roster reviewed — 2026-09-25

After [the roster](2026-09-25-the-roster.md) the user asked for it to be
gone over, and for the people to be "really cool and artistic and high
quality": more hair ("bald male or male with beard"), more bodies, some
machines "more skeleton or terminator", better roles, no Play at the Camp,
and good DRY.

**Built.**
- BUILDS (`people.builds`: lean, broad, heavy, stocky) on the masc and fem
  bodies, four heads each, more hair styles (bald, balding, mohawk, slick,
  afro, curly, topknot, pixie among them), facial hair from stubble to a
  full beard below the jaw, now and then a scar or glasses
  ([the survivors](../systems/survivors.md)).
- The ENDOSKELETON chassis beside the riot unit: a skull with a jaw and
  teeth, ribs, a spine, rods and pistons for limbs, two lit eyes. A
  cyborg's augment is the same bare steel: the rod forearm, half a face with
  a burning lens, the chest window.
- The garments: the Sentry's vest plate and knee pads; the Keeper's crest
  and sleeve bands. The Relief's hardware moved onto the machines' bodies.

**Fixed, found in the review.**
- A build scaled a bone but not what was worn on it, so a heavy survivor's
  duty band and the Keeper's number sank inside the hips.
- A portrait's lens came back unlit about one sitting in nine: the canvas
  copy raced the pass's last draw. The copy now waits for the GPU
  ([studio and art](../systems/studio-and-art.md#people)).
- A fallen from before people was named on the HUD with a stranger's drawn
  name; now *Your fallen*.
- The one out on the night that waits could be sent away.

**Removed.** Play and *Continue the night* from the Camp's dock
([decision](../decisions/2026-09-25-playing-is-tonights.md)); four copies
of a seeded pick (now `Prng.pick`, the same draws), three of the carried
line, the price buttons' hand-built words (now three helpers, `priced`,
`shortOf` and `buyFoot`), twenty hand-written plurals (now `count`); dead
styles; exports nothing imported.

**What went wrong first.** The afro and the curls were slabs over the head
and read as hats, and the swept-back quiff sat under the cap unseen: an
afro is a dome over the cap from where its top rounds, curls are lumps
breaking the crown's line. A cool grey read as a steel helmet. The unlit
lens looked like the model's fault until the same cyborg, sat alone, lit.

**Owed.** The roles' play (a new verb or a new role means a sim change and
a bumped `SIM_VERSION`) is the user's to choose from ranked options. The
machines' eyes burn red-orange, near the breach's red: the user's eye
decides whether they stay.
