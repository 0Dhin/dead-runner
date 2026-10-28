---
kind: system
title: Bodies — the puppets
status: current
updated: 2026-10-27
verified: fa87740dc3
source:
  - src/render/body.ts
  - src/render/puppet.ts
  - src/render/gait.ts
  - src/render/parts.ts
  - src/render/shapebox.ts
---

# Bodies — the puppets

Every zombie and every corpse is boxes on one bone table, drawn from one
InstancedMesh (plus one for the eyes and the mouth, and a third that casts the shadow),
posed on the CPU every frame from what the sim says. A kind is a body
PLAN, a body is a LOOK, a hit costs an arm through a MASK, a death throws a
part from a POOL in the same meshes, a corpse comes to rest by a table of
sprawls pressed flat, and the floor has a budget. The sim never learns
that limbs, looks or sprawls exist; nothing here writes back.

## The shape

- **The bone table** (`render/body.ts`, `BONES`, 32): the trunk, a head
  with eyes, a BROW, a maw and a jaw, shoulder caps, arms, forearms, hands
  that are MITTS, legs, three CLOTH bones (`hair`, `strap`, `tail`) zero
  until something sizes them, and the rigid `back`. THE TABLE IS AT ITS
  MASK WORD'S LIMIT: a thirty-third bone is a second mask word first. A
  bone may be ANCHORED (`BoneDef.anchor`) to a point of its parent's box,
  so a plan that resizes the head carries the face along. `onBox` moves a
  point laid out round a box — the table's, or a reference box it is handed
  — onto this skeleton's, axis by axis: the one maths the packs' fit and
  `gearOn` (a look's gear, stated round the box its garment was cut on,
  `Look.cut`) share ([the bearer](render-bearer.md)). `SLOTS` are the
  named colours a look fills. `compileSkeleton` reads the root's height off
  the legs and scales the stride with them, and lays a build's `frame`
  (`Look.build.frame`) on: each named bone scaled about its own pivot, its
  box and the pivots of what hangs from it, so a shorter limb keeps its
  joints and the shoulders and arms follow the chest's width, the thighs
  the pelvis's.
- **Clothes** (`clothesOf`): the one rule a person's clothes fill the slots
  by — the jacket's top and sleeves (bare arms, or the gloves from the
  elbow), the trousers to the ankle, the gloves, and `BOOTS`, one dark
  leather. The bearer (`bearerSlots`, their own skin) and the fallen (the
  horde's skin) both dress from it. A bone's surface is skin (2) or cloth
  (1) off its slot (`surfaceOf`); on the bearer a bone of a colour of its
  own is skin only where `Look.flesh` says.
- **The meshes** (`render/puppet.ts`): `bodies` under the cel material with
  the character light, `bodyEyes` unlit, and `bodyCasters` — PLAIN boxes
  sharing the bodies' matrices, drawing nothing in the main pass and the
  whole horde in the shadow pass, because the bevel is invisible at a
  shadow texel and cost 200 k triangles a frame there
  ([decision](../decisions/2026-09-13-bodies-are-boxes-in-two-draws.md)).
  The mesh is PACKED ([performance](performance.md)).
- **Shaped boxes** (`render/shapebox.ts`): a per-instance `shape` TAPERS a
  box and BEVELS its edges in the vertex shader — the box's own 24 vertices
  and stitch triangles that open into chamfers, still one geometry. A
  character program has no foliage, so it stays at 15 of the 16 vertex
  attributes WebGL2 promises. The set is shaped by the same box, with the
  set's own round and its welds whole ([set](render-set.md)).
- **Every joint closes** ([decision](../decisions/2026-09-26-every-joint-closes.md)).
  A weld (`BoneDef.weld`, `WELDS`, `weldInto`) turns a box's END about its
  own centre, and is one of three kinds. `both` — the knees, the elbows, the
  spine's two joints — turns each of the two ends by HALF the bend, the
  parent's one way and the child's back, so they land on one plane, a
  mitre. `parent` — the ankles and wrists — turns only the limb's end,
  halfway after the foot or hand, which keep their shapes (a foot's top is
  not centred on its ankle; a hand's base turn would twist the forearm).
  `self` — the arms — turns the arm's top end halfway back under its cap, of
  the turn the cap did not follow (`capShare`), so a raised arm's top stays
  under the cap rather than folding out from it. A
  turn is taken OFF REST (a base turn out), and the CPU writes two
  quaternions an instance (`weldUp`, `weldDown`), NEGATED where an end is
  welded, which is the shader's mark; a welded end is square (its sides run
  to the joint) and its round is across the limb only.
- **The drawn box** (`Skeleton.box`, `at`; `closeJoints`): what is DRAWN is
  the box gear, packs and anchors are laid on (`size`, `offset`) closed at
  every weld, since a table or a morph leaves a joint short or long of its
  pivot (a foot hung 1–4 cm below its shin). The parent's end runs to the
  pivot; a `parent` child reaches `joints.overlap` past it into the limb;
  and a `both` weld's two ends take one cross-section, the mean of theirs —
  the drawn box resized across and its taper refitted — so a chest runs
  into its belly with no ledge. A bone no weld touches is drawn as laid.
- **The caps follow** (`BoneDef.follow`, `FOLLOWS`, `capShare`): a shoulder
  cap takes `joints.follow` of its arm's turn about the shared pivot, after
  FK, so a reach lifts the shoulder with the arm — and past `joints.raise`
  a fixed share more of each radian, so a deltoid rides an arm held over
  the head rather than jutting out beside the chest as a second arm. The
  share climbs with the angle and never jumps, so past the threshold the
  cap's turn grows at one steady rate a little over its arm's: a share
  that caught up inside a window flicked the shoulders as bare hands threw
  the ball up in a tenth of a second. That rate is derived so the cap takes
  ALL of the turn at a half-turn: a turn is read the short way round, so
  its axis flips as an arm held over the head sways across 180°, and only
  the whole of it lands in the same place either side — a cap short of
  whole there pops by 2π times what it lacks, in one frame
  ([decision](../decisions/2026-10-27-a-cap-is-whole-at-a-half-turn.md)).
  A lost arm's stump keeps still.
  The welds ride the packed block and a thrown part keeps the ones it had.
- **The round** (`render.character.joints.round`): a cloth or skin box
  shades as the ellipsoid inside it — its normals leaned toward that
  ellipsoid's, which in the unit box is the sphere's — so the ramp's band
  wraps round a head or a torso while the silhouette stays a box; an
  object stays square unless its finish rounds it — a shield's rope, a
  mattress (`shape.w` 3 and 4) — and then takes none of the character
  light ([bearer](render-bearer.md)). The weld and the round are one uniform
  (`setShapeLook`), and at zero a body is the rigid flat boxes it was: the
  dev key `j` and the line-up's *Joined* compare the two.
- **The horde is a CARTOON** ([decision](../decisions/2026-09-26-the-horde-is-a-cartoon.md)),
  read at forty pixels by its silhouette, its lit face and its manner.
  `ZombieDef.plan` is a morph per bone: the walker a big head with an
  underbite on a thin neck, a paunch, skinny arms to big mitts, clown feet;
  the runner a gremlin, a wedge of a head with huge eyes on a wiry body;
  the brute a small head sunk under a heavy brow and one arm half again the
  other; the warden square behind a riot shield, a helmet for `hair` and
  the slab on the rigid `back` bone, hung from the chest's front so the
  hunch leans it into the lane (the bone the fallen's slung shield rides). Each kind is one skin family (green, pale lavender, bruise-purple)
  its hands a step lighter; `ZombieDef.outfits` are Halloway Street's
  evacuees under it. A LOOK — an outfit in one of its colourways
  (`looksOf`) — is rolled per body off its slot and entry tick, weighted,
  its hair apart from it and its WEAR apart again (`rolledLook`,
  `rolledHair`, `rolledWear`: pure, so [the line-up](../instruments/lineup.md)
  asks them which tick dresses a slot as it wants), and carried to its
  corpse; a negative entry tick is the kind's signature, which walks on
  whole. WEAR (`ZombieDef.wear`) tears a sleeve off one arm (a third of
  them to the shoulder) or a trouser leg to the knee, showing the kind's
  skin, or bandages a hand (`render.character.bandage`). Hair RECEDES: a
  full head of it read as a crowd in top hats. The horde is LIT BY THE
  HOUR, never repainted per place
  ([decision](../decisions/2026-09-13-bodies-are-boxes-in-two-draws.md)).
- **The face** (`render.character.face`): two eyes over a MOUTH, under a
  brow, anchored to the head so a plan sizes them and never places them.
  The eyes and the mouth are LIT (`LIT`, `LIT_N` a body), drawn unlit in
  the eyes' mesh — the mouth at `face.mouth` of the eyes' colour, a
  cartoon's dark open mouth by day and a glow by night. A body's eyes are
  mismatched off its signature and pop as it lunges; its jaw hangs and
  CHOMPS while it comes on and gapes on the lunge and in death; a brow is
  cocked.
- **The manner** (`Posture`, `mannerPose`): each kind carries itself its
  own way and each body its own side — a lolling head, a dropped shoulder,
  a share of walkers with that side's arm hanging DEAD and swinging loose,
  knees in or bowed over turned-out feet, the walker's head wobbling on the
  stride, the runner's twitching, the brute's shoulders rolling and its big
  arm dragged low and near straight (`heavy`, `heavyReach`). A BRACE
  (`Posture.brace`, `bracePose`) is laid over every arm overlay last — the
  reach, the lunge, a swing and a flinch — so a shield-bearer's hands stay
  on the grips behind the shield whatever the rest of the body does.
- **Gait** (`render/gait.ts`): a BASE generator clears the pose array and
  an OVERLAY adds — the alternative is unbounded accumulation in bones no
  base generator mentions. Each body's phase and quirks — its limp, tilt,
  arms, eyes, brow and side — come off `gaitSigOf(id)`, pure. Cloth swings on damped springs toward PLUMB, which
  is the NEGATIVE of the summed fold above, because rotations add down a
  chain.
- **Rest**: a table of `SPRAWLS` drawn by the corpse's signature — keyed off
  the corpse SLOT, so any change that reorders the deaths reshuffles a
  board's poses. `flattenCorpse` presses the body flat, and THE PRESS CLAMPS
  A CHAIN, not a joint, because X accumulates down a limb
  ([decision](../decisions/2026-09-14-the-press-clamps-a-chain.md)).
- **Dismemberment** (`PARTS`, `render/parts.ts`): a part is a CLOSED
  SUBTREE of the table — an arm from the SHOULDER (the cap is a sibling and
  stays as the stump), the head, or the SHIELD: the one bone on `back`,
  thrown when a warden's guard breaks (`guard` 0) and laid flat by the
  thin-axis rule, unsized on every other kind. A hit costs a whole arm and the living
  body wears it, the mask derived from `def.hp − hp` so a missed event
  self-heals; the head only ever on a kill, because a lit face is the tell
  a body is running. Flying parts are a ring pool in the SAME meshes, thrown
  by the ball's knock, landing by `Parts.flatten`'s three rules IN ORDER:
  a thin axis down, else a long axis horizontal, else the most-downward
  face flat ([decision, the shoulder](../decisions/2026-09-17-dismemberment-is-masks-and-a-pool.md)).
  The death POPS: a white flash, a slide, a spray and an ichor fan — gore
  is ICHOR, a cold blue-violet, never the breach line's red.
- **The floor budget** (`render.corpseSink`, `corpseKeep`): a faded corpse
  SINKS into the road and is drawn no more, its stain with it; past
  `corpseKeep` the oldest sink early. The sim's corpse ring is untouched
  ([decision](../decisions/2026-09-18-the-floor-has-a-budget.md)).
- **The turned fallen and their slung shield**: `Puppets.fallen(look,
  shield)` dresses the one marked body in the clothes the bearer wore
  (`clothesOf` in the walker's grey skin and face: boots, and a vest's bare
  arms in the horde's skin), written over the one look built for it —
  colours and surfaces into arrays made once, relit the next frame — and
  sizes the rigid `back` bone into a slab of the lost
  shield, the strap re-anchored beside it, both rigid on the chest so they
  never part ([decision](../decisions/2026-09-25-a-fallen-survivor-is-missing-then-turned.md)).
- **The void** (`render.abyss`, `Puppets.intoTheVoid`): a body shoved over
  a void edge falls under gravity, tumbling, and is shed as pixels — whole,
  no stain, no floor budget. On a terrace it drops and lies on what is below
  ([decision](../decisions/2026-09-18-the-floor-has-a-budget.md)).

## The rules it keeps

- `test/parts.test.ts`: every part a closed subtree; an arm leaves at the
  shoulder; the head is a kill's alone; the shield is a plate on the Warden
  and nothing on anyone else; a thrown arm lands by a rule in
  every pose, an L by its thin axis and a straight one (the brute's big
  arm) by its length; the break rolls pure.
- `test/character.test.ts`: every kind's face is two eyes over a lit mouth
  under a brow; wear is rolled near its chances, never on the signature,
  and only ever a limb; the shaped box's counts; every joint of every
  kind and build closes as drawn, a `both` weld's two ends one width, and
  a bent joint's ends land on one ring or halfway after it; the box gear
  is laid on is untouched;
  plans name real bones;
  every look's soles at zero; the face rides the head; the masks fit 32
  bits; the spring hangs plumb; every look and hair colour is rolled; a
  cap takes its share of a low swing, past the threshold turns at one
  rate, and is where it was as its arm crosses a half-turn.
- `test/corpse.test.ts`: a chain never rises over its clamp.
- `npm run shots`' grounded check fails a board whose corpses stand too
  tall.
- A new body feature is a pose generator, not a new mesh.

## See also

- Decisions: [the ragdoll, never built](../decisions/2026-09-14-ragdoll-not-built.md) ·
  [every joint closes](../decisions/2026-09-26-every-joint-closes.md) ·
  [the horde is a cartoon](../decisions/2026-09-26-the-horde-is-a-cartoon.md) ·
  [a crowd is bodies on the board](../decisions/2026-09-18-a-difficulty-is-zombies.md)
- Measurements: [lift](../measurements/lift.md)
- Log: [the character pass](../log/2026-09-23-character-pass.md) ·
  [the joints](../log/2026-09-26-the-joints.md) ·
  [the cartoon horde](../log/2026-09-26-the-cartoon-horde.md) ·
  [bare hands, the marks and the packs](../log/2026-09-24-bare-hands-the-marks-and-the-packs.md)
