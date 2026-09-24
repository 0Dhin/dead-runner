---
kind: system
title: Bodies — the puppets
status: current
updated: 2026-09-24
source:
  - src/render/body.ts
  - src/render/puppet.ts
  - src/render/gait.ts
  - src/render/parts.ts
  - src/render/shapebox.ts
  - src/config/zombies.ts
  - src/config/render.ts
  - test/parts.test.ts
  - test/character.test.ts
  - test/corpse.test.ts
---

# Bodies — the puppets

Every zombie and every corpse is boxes on one bone table, drawn from one
InstancedMesh (plus one for the eyes, and a third that casts the shadow),
posed on the CPU every frame from what the sim says. A kind is a body
PLAN, a body is a LOOK, a hit costs an arm through a MASK, a death throws
a part from a POOL in the same meshes, a corpse comes to rest by a table
of sprawls pressed flat, and the floor has a budget. The sim never learns
that limbs, looks or sprawls exist; nothing here writes back.

## The shape

**The bone table** (`render/body.ts`). `BONES` names 32 bones — the
trunk (pelvis, belly, chest, neck), a head with eyes, a BROW, a maw and a
jaw, shoulder caps, arms, forearms and hands that are MITTS (palm,
fingers, thumb), legs, and four zero-sized bones something may size:
three CLOTH bones (`hair` on the head, `strap` on the chest's front,
`tail` on the pelvis' back) and the rigid `back`. THE TABLE IS AT ITS MASK
WORD'S LIMIT: a thirty-third bone is a second mask word first
(`BONE_COUNT > 32` throws). `PARENT` is topological. A bone may be
ANCHORED (`BoneDef.anchor`): its pivot stated from a point of its
parent's box, so a plan that resizes the head or the chest carries the
eyes, the brow, a tie or a hood along. `SLOTS` are eleven named colours
(skin, top, arm, bottom, shin, sleeve, hand, shoes, hair, accent, coat) a
look fills. `compileSkeleton(height, girth, morph, bevel)` builds a
`Skeleton` whose `root` height is read off the legs and whose `leg`
scales the stride.

**The meshes** (`render/puppet.ts`). `boxes` (`bodies`): the shaped-box
geometry under the cel material with the character light, sized to the
limbs' pool plus every live and corpse slot × the bone count; `eyes`
(`bodyEyes`): unlit; `caster` (`bodyCasters`): PLAIN boxes sharing the
bodies' matrices, colours and shape, `count` 0 in the main pass and the
whole horde in the shadow pass (`onBeforeShadow`), because the bevel is
invisible at a shadow texel and cost 200 k triangles a frame there. Two
draws in the main pass, one in the depth pass
([decision](../decisions/2026-09-13-bodies-are-boxes-in-two-draws.md)).
The mesh is PACKED: a body `claim`s the next slot when it walks on or
its corpse first draws, and `release` moves the last slot's block whole
into the freed one, so `count` is the bodies there are; the limbs' pool
is the fixed front and a harness asks `bodyAt(block)`
([performance](performance.md)). Uploads are the live front
(`uploadFirst`).

**Shaped boxes** (`render/shapebox.ts`). A per-instance `shape` vec4 —
taper x, taper z, a bevel in world units, a kind (object, cloth, skin) —
TAPERS a box and BEVELS its edges in the vertex shader: the box's own 24
vertices and 32 stitch triangles that open into chamfers, still one unit
geometry, never bigger than the unit box. The casters take the taper and
no bevel. A character program has no foliage, so it stays at 13 of the 16
vertex attributes WebGL2 promises.

**Plans, outfits, looks.** `ZombieDef.plan` is a morph per bone — the
walker's hung head and knee-long arms, the runner's legs and craned head,
the brute's gorilla shoulders and forearms that widen to the wrist.
`ZombieDef.outfits` are Halloway Street's evacuees, each a weight, colour
lists per slot (each colour a colourway), optional hair, accent, coat, a
morph and CLOTH pieces (`strap`, `tail`); a LOOK is rolled per body off
its slot and entry tick in `dress` and carried to its corpse; a NEGATIVE
entry tick is the studio asking for the kind's signature. Hair RECEDES:
the top of a head is as tall on screen as the face, and a full head of
hair read as a crowd in top hats. The horde is LIT BY THE HOUR: the sky's
`bodies` tint and gain multiplied into a body's own palette, never a
repaint per place; the kind's hue survives the moon through the
character light ([light](render-light.md),
[decision](../decisions/2026-09-23-the-character-pass.md)).

**Gait** (`render/gait.ts`). A BASE generator clears the pose array
(`gaitPose`, `idlePose`, `corpsePose`) and an OVERLAY adds (posture, arm
drift and lag, lean, look, coil, lunge, flinch) — the alternative is
unbounded accumulation in bones no base generator mentions. Each body's
phase, stride, limp, tilt, droop, hunch and sprawl come off
`gaitSigOf(id)`, pure irrational multiples of its id. The head watches
the paddle to `LOOK_MAX`. The strap and the tail — and whatever a
survivor's `cloth` names — swing on damped springs (`swingPiece`,
`render.cloth`) toward PLUMB, which is the NEGATIVE of the summed fold
above, because rotations add down a chain.

**Rest.** `SPRAWLS` is a table of five ways a body comes down, drawn by
the corpse's own signature — `gaitSigOf(c.id × 7 + c.gen × 13 + j)`, so
any change that reorders the deaths reshuffles a board's poses.
`flattenCorpse` presses the body flat: only Z stays in the ground plane,
and the PRESS CLAMPS A CHAIN (`CORPSE_RISE_CHAIN` 0.45) rather than a
joint, because X accumulates down a limb
([decision](../decisions/2026-09-14-the-press-clamps-a-chain.md)).
`groundLift` puts the lowest corner of every box on the road, skipping
masked bones.

**Dismemberment** (`PARTS`, `render/parts.ts`, `render.dismember`). A
part is a CLOSED SUBTREE of the table derived from `PARENT`: the left
arm, the right arm (from the shoulder — the cap is a sibling and stays as
the stump), the head. A hit that costs hp costs a WHOLE ARM and the
living body wears it — the mask derived from `def.hp − hp` in
`Puppets.write` alone, never counted, so a missed event self-heals; the
head only ever on a kill, because lit eyes are the tell a body is
running; a blast takes everything left; a void fall throws nothing.
Flying parts are a ring pool of `dismember.pool` in the SAME meshes:
thrown at `launch + the body's knock × the ball's` so a runner's arm
sails and a brute's drops at its feet, one bounce, landing by
`Parts.flatten`'s three rules IN ORDER — a chain with a clearly THIN axis
puts that axis down, a chain with a clearly LONG axis lies horizontal,
anything else (the head) puts its most-downward face flat. Every roll is
`breakSigOf(id, gen)`, pure ([decision](../decisions/2026-09-17-dismemberment-is-masks-and-a-pool.md),
[the shoulder](../decisions/2026-09-19-a-limb-leaves-at-the-shoulder.md)).
THE DEATH POPS: the fresh corpse burns white for `KILL_FLASH`, its slide
rides the ball row's knock, fx answer with the type's spray and an ichor
fan, a brute going down shakes the frame and holds the world
(`render.hitstop`).

**The floor budget** (`render.corpseSink`, `corpseKeep`, `corpseFade`).
A corpse that has faded SINKS into the road over `corpseSink` — straight
down, eased, no shrink — and is drawn no more; its stain follows
`presence(j)`; a thrown limb the same. Never more than `corpseKeep` are
drawn at once: past that the oldest sink early. The sim's corpse ring is
untouched — it is replay state
([decision](../decisions/2026-09-18-the-floor-has-a-budget.md)).

**The fallen's slung shield.** `Puppets.fallen(who, shield)` dresses one
body in a survivor's own colours (the walker's first outfit over the
jacket, trousers and gloves) and, when a shield was lost, sizes the rigid
`back` bone into a slab in the row's body colour with the `strap`
re-anchored beside it as the rim's strip along its top — both rigid on
the chest so they never part, hidden through the mask when nothing was
lost, one token size for every row
([decision](../decisions/2026-09-24-the-fallen-wears-the-shield.md)).

**The void** (`render.abyss`, `Puppets.intoTheVoid`). On a place whose
flanks are the void (`ground.drop.void`) a body shoved over the edge tips
over the rail, is kicked clear of the walk, then FALLS under gravity,
drifting out, tumbling end over end with its arms flung up, shrinking
away over its last part while the view sheds it as pixels; whole, no
stain, no floor budget, `presence` 0. On a terrace (`drop.depth`) it
drops and lies on what is below
([decision](../decisions/2026-09-22-a-body-over-the-edge-never-lands.md)).

## The rules it keeps

- `test/parts.test.ts`: every part a closed subtree; masks disjoint and
  bone lists; an arm leaves at the shoulder and the cap stays; the living
  give up arms and the head is a kill's alone; an arm off a living body
  is an L that the THIN rule lands, over walk, reach, idle and corpse ×
  three types × two sides; a head is stubby; the break rolls pure and in
  range.
- `test/character.test.ts`: 24 verts and 44 tris; no bevel is the exact
  box; plans name real bones; every look's soles at zero; three kinds
  are three bodies; the face rides the head; the cloth bones are zero;
  the masks fit 32 bits; looks fit a byte; no red cloth; a survivor
  swings only cloth it sized; the spring hangs plumb, overshoots and
  survives a hitch.
- `test/corpse.test.ts`: a chain never rises over 0.45; a limb still
  lifts; digging is not clamping.
- `npm run shots`' grounded check fails a board whose corpses stand too
  tall and skips one that is sinking.
- A new body feature is a pose generator, not a new mesh; a base
  generator clears, an overlay adds.
- Measure allocation after a minute of play ([performance](performance.md)).

## See also

- Decisions: [boxes in two draws](../decisions/2026-09-13-bodies-are-boxes-in-two-draws.md) ·
  [the press clamps a chain](../decisions/2026-09-14-the-press-clamps-a-chain.md) ·
  [the ragdoll, never built](../decisions/2026-09-14-ragdoll-not-built.md) ·
  [masks and a pool](../decisions/2026-09-17-dismemberment-is-masks-and-a-pool.md) ·
  [the floor has a budget](../decisions/2026-09-18-the-floor-has-a-budget.md) ·
  [a crowd is bodies on the board](../decisions/2026-09-18-a-crowd-is-bodies-on-the-board.md) ·
  [a limb leaves at the shoulder](../decisions/2026-09-19-a-limb-leaves-at-the-shoulder.md) ·
  [over the edge, never landing](../decisions/2026-09-22-a-body-over-the-edge-never-lands.md) ·
  [the character pass](../decisions/2026-09-23-the-character-pass.md) ·
  [the fallen wears the shield](../decisions/2026-09-24-the-fallen-wears-the-shield.md)
- Measurements: [lift](../measurements/lift.md) · [performance](../measurements/performance.md)
- Log: [the character pass](../log/2026-09-23-character-pass.md) ·
  [the performance pass](../log/2026-09-23-performance-pass.md) ·
  [the packs and the live hero](../log/2026-09-24-packs-and-live-hero.md)
