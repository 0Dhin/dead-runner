---
kind: system
title: The bearer — the paddle rig
status: current
updated: 2026-10-27
verified: 88f6f4e105
source:
  - src/render/paddle.ts
  - src/render/bearer.ts
---

# The bearer — the paddle rig

The sim's paddle is a box; what is DRAWN is a survivor on the horde's own
bone table, braced behind an object whose front face is the box's front
edge (`render/paddle.ts`, the poses in `render/bearer.ts`). The rig reads
the sim and writes nothing back. It is posed, not animated; its readouts
are the HUD's in-rally half; it carries the pack, holds the waiting ball
up, wears whoever goes out — their look and their role's motion — and
takes a light of its own at night.

## The shape

- **Two meshes**: `paddle` under the cel material with the character light
  (the bones, the survivor's gear, the pack, then the shield's parts), and
  `paddleLights`, unlit (the rim, the canisters, the caps, the visor, any
  `lit` part, and a look's lights: its `glow` gear, at most
  `people.glowMax`). Built once at the kit's capacity: `people.gearMax` gear
  boxes, the largest pack, the widest shield's parts. The bones weld and
  shade round as the horde's do ([bodies](render-bodies.md)), the solved
  elbows among them; gear, the pack and the shield's parts keep their
  ends, and a shield's parts take their finish's edges, an object's round
  where soft, never the character light.
- **Posed, not animated** ([decision](../decisions/2026-09-15-the-paddle-is-a-shield-bearer.md)):
  three BASE poses blended by the phase — braced (sagging as the pips run
  out), rested on a cleared board, down on an overrun — and OVERLAYS that
  add: a side-step whose phase rides distance and never crosses its feet, a
  SPRUNG LEAN that skids past what feet can do, the catch, the bash, the
  glance, the slump, the dive, the look. BOTH ARMS ARE SOLVED onto the
  shield's handles every frame (`solveArm`, a two-bone IK with a pole).
- **Each role moves its own way** ([decision](../decisions/2026-09-26-a-survivor-moves-as-who-they-are.md)),
  off `Motion`: its STEP (`steps`) — the Sentry's drag-step that barely
  lifts the trailing foot, the Keeper's hop with both feet off the road on a
  quick move, the Brawler's shuffle under a weave of the trunk, the Scout up
  on the toes with the feet lifted high, the machine's STOP-MOTION: the pose
  held and snapped `steps.tick` times a second while the hands stay on the
  handles and the root glides with the sim. On show, between tosses, its
  IDLE with the free right hand (`show.idle`): a tap on the chest, a pat on
  the ball (the arm solved to it), a jab at the air, a hand over the eyes, a
  self-test with the visor flickering. A cleared board, its CHEER with the
  free left arm while the right rests on the rim (`cheer`): a fist up, a
  pump, a flex, a salute, the machine's head spun right round. A lost ball
  slumps a person and JOLTS a machine.
- **A free hand near the body is REACHED, never turned there**: an idle, a
  habit or a cheer that brings a hand to the chest, the brow or up in the
  air names a point on that bone's own box and how far before its face
  (`Reach`: `idleReach`, `habitReach`, `cheerReach`), and the arm is solved
  to it as to a handle, so the palm lands on the chest of whoever wears it
  — deep or slim, in a vest or bare. The pose's own FK keeps the trunk and
  the head; the arm is the solve's. The shoulder hinges at the chest's
  side, so the ELBOW GOES OUT AND FORWARD (the reach's pole): one that
  drops or swings behind a hand before the body drives the upper arm
  through the chest, and no elbow keeps it out of the chest's corner for a
  hand across to the far side, so a hand to the chest lands at its middle.
  A palm laid on a box has its wrist drawn back along that box's face, as
  fingers lie on it. A reach takes its share of what holds the hand
  (`reachOver`): all of it where nothing else does — on show the free
  hand's target is the planted shield's handle, behind him — and its pole
  is turned as far, never snapped.
- **An arm goes over the top as a turn, never angle by angle**: the solve
  writes the upper arm as YXZ angles, and above level those carry
  half-turns, so a blend or an ease across them swings the arm out the side
  and round the back. A reach is taken up and let go only while the arm is
  below level — the STRETCH (the yawn) goes up before the shoulder, then
  over on an arc with the elbow turning from under the arm to out, and back
  down the same way — and the pose eases each upper arm toward the
  animation's as a turn (`easeTurn`), wherever the solve left it.
- **Each person moves their own way** (`Look.manner`, summed by
  `mannerOf`): their build's WEIGHT settles slower, dips deeper and stands
  wider; their traits make them stiller or more restless (the head's drift
  and a held glance away), tilt the head, carry the chest proud, keep a lost
  ball from bowing them, give them a HABIT on show between the role's idles
  (a strap checked, a shoulder rolled, a steel hand flexed, a yawn), and
  slow them in their low hours past or before midnight (`PaddleRig.hour`).
- **Events are envelopes**: a catch is an absorb that rings down (× the
  row's `give`), and a cut after it a FOLLOW-THROUGH, the face turned after
  the ball the way it was swung (`shield.follow`, × the swing's share); a bash a lunge (the Ram's pulse, the Brawler's shove); a breach a glance over the shoulder it went
  past; a lost life a slump. A cleared board stands him up and grounds the
  shield for the 900 ms before the result; an overrun sinks him. The head
  watches the nearest ball.
- **The shield as an object** (`ShieldBuild`): `parts` as boxes in the
  shield's own frame, every x riding the LIVE width so a perk widens the
  whole thing, a run's pieces (`tile`) as wide as their place and a gate's
  scissor links (`cross`) flattening as it opens; a `rim` as a strip or a
  row of lamps; `caps` on a row with an active, the rest standing on their
  own ends; the handles; `give`; `swing` (the Door turns about its hinge on
  the lean; the sim's box does not). A catch's material is `voice`, what it
  throws is `fx`
  ([decision, the Door swings](../decisions/2026-09-22-a-shield-row-is-an-object.md)).
  The body is the row's or a wardrobe paint; the rim is never painted; gear
  coloured `'row'` takes the shield's body as the kit's one accent.
- **Each shield is the object itself**
  ([decision](../decisions/2026-09-26-a-shield-answers-as-its-object.md)):
  its own outline from this camera, no part past its width or before its
  face. Its parts are shaped by the set's finishes
  ([set](render-set.md)) and shade round as an OBJECT (`shape.w` 3 and 4),
  which takes none of the character light. A catch moves them as the object
  would (`react`, `shieldReact`): a RING shivers the face, a BULGE bows it
  back and down round where the ball landed and springs it out, a SQUASH
  sinks and flattens it there and lets it come back slowly, a RATTLE shakes
  each part on its own phase, a FLICKER stutters its lights and the light
  it throws (`PaddleRig.shine`). A part's `flex` is its share: a post holds
  still. The Barrier judders and flashes its lamps where it hurts a body.
  It WEARS as the pips go: a part is gone from `whole` and there only from
  `worn`, a share of the pips lost — a crack, a torn strand, a split
  panel, stuffing out. On show and in a portrait it is whole.
- **The HUD on the bearer** ([hud](../screens/hud.md)): the SHIELD PIPS
  are the rim's lit segments in two spans either side of the head
  (`rim.headGap`), so no pip is behind it; their colour is pulled
  toward the drop state's glow. A catch flares them, and where the ball
  struck they take its light (`paddle.hit`), falling off along the rim —
  the offset a catch was made at, on show where this camera looks. BLAST CHARGES are canisters on the worn pack;
  an ACTIVE's charges are the caps. The counts are the tray's.
- **The held ball** (`shield.hold`): drawn in the near hand beside the
  head, because the sim's waiting ball sits behind the shield AND the
  bearer's chest from this camera; on HANDS in both hands over the head, the
  throw-in, just clear of the head and low enough that the palms meet it
  (`hands.hold`: the arm solve stops short of straight, so a ball held
  higher floats over the hands). The serve blends from the hand onto the
  sim's ball ([decision](../decisions/2026-09-15-chrome-rides-the-ray.md)).
- **Hands**: a build with no parts draws nothing on the box, and the arms
  are solved to the box's ends, palms out
  ([decision](../decisions/2026-09-24-hands-are-the-floor.md)).
- **The packs** (`render.paddle.packs`, `PackBuild`): the stash's three
  tiers as objects hung on bones — a messenger bag, a daypack, a frame pack
  — any box on a bone of its own (`PackBox.bone`), the canisters riding
  whichever is worn. So THE BACK IS THE PACK'S, and a survivor's identity is
  off it ([decision](../decisions/2026-09-24-the-pack-is-the-rigs.md)). A
  pack is laid out round the table's torso and FITTED to the wearer's
  (`onWearer`, through `onBox`): each box's offset from its bone's box is
  stretched by the wearer's size over the table's, so a strap lies on a
  deep chest and a slim one alike. A pack is a few boxes in its cloth, its panels a shade
  down (`PANEL`), the straps the only dark, one piece of metal; the two
  back packs share one harness (`HARNESS`). Shot alone, a pack drops what
  lies on his front, which would hang in the air.
- **The hero light** (`render.paddle.hero`): a pale light from the camera's
  side through the per-instance glow term at the hour's night, costing no
  light, gone by day ([decision](../decisions/2026-09-22-night-is-a-colour.md)).
- **A person on the rig** ([survivors](survivors.md)): the rig wears a
  `Look` (`config/look.ts`, drawn by `lookOf` off the person's seed) and
  compares it by identity, so the same person dresses once. It compiles the
  wearer's own skeleton (`bearerSkeleton`: the size, the morph, the bevel
  and the build's `frame`, [bodies](render-bodies.md)) and lays each gear
  box onto it (`gearOn`, the maths the packs use): stated round the box its
  garment was cut on (`Look.cut`, the masc body's), so a garment lies on any
  body and a build carries it. The slots are dressed by `bearerSlots`
  (`clothesOf`, the rule the fallen dress by too), and a bone is lit as
  skin where its colour is the skin's — the face, bare arms, and the nape
  where `Look.flesh` says. A look is a build,
  palette (jacket, trousers, gloves: the sleeves run to the wrist unless
  the gloves run to the elbow, `gauntlets`, or the arms are bare to the
  shoulder, `bareArms`), skin, `gear` on named bones
  (at most `people.gearMax`), a per-bone `morph`, `cloth`, the `visor`, and
  the role's MOTION table. The camera sees him from behind and above, so
  identity lives on the head, the shoulders, the arms and the legs — the
  Keeper's number and pads, the machines' plating and rods, the Sentry's
  duty belt, the Brawler's bare arms and belt, the Scout's scarf — and past
  the role, a person's EXTRAS and a machine's PARTS ([survivors](survivors.md#people)).
  A gear box may be turned (`rot`), coloured `'skin'` (lit as skin) or
  `'eyes'`, or LIT (`glow`: drawn in the unlit mesh in that light, its
  `color` shown where the look is drawn unlit). Before anyone is dressed
  it is a plain body (`PLAIN`).
- **The face** ([decision](../decisions/2026-09-25-a-survivor-wears-a-face-of-their-own.md),
  [no hat](../decisions/2026-09-25-a-survivor-wears-no-hat.md)):
  a person's face is gear on the head — brows, an eye as a white and an
  iris, a nose, one mouth, ears, hair — and the horde's (its eyes, maw,
  brow and jaw) is hidden, because it is the fallen's. A person wears no
  hat: the head is the model. It runs down to the chin in ONE box with a
  flat front (no taper in depth), so the face sits on a true plane; a jaw of
  its own left a crease that read as a second mouth. The head, the face and
  the hair are built for each person off the head's box (`meta/look.ts`),
  never placed by hand. HAIR is the head grown
  by the hair's depth — a cap rounded as the head is and flush with the
  face, so its lower bevel dives into the forehead and that line is the
  hairline, then sides and a back flush with the cap and rising inside it.
  What meets OVERLAPS, never abuts, or the taper and the bevels open a gap.
  `Gear.face` names
  the parts the rig moves (`render.paddle.bearer.face`): an EYE shuts on a
  blink, spread over a few seconds and sometimes twice; an IRIS shuts with
  it and looks across the eye it sits on (its side's, nearest in height),
  leading the head, and on show it is on the lens; a BROW lifts at a toss
  or a breach and knits while braced. A machine's face is its chassis's —
  a visor, or a skull — and what burns in it is the table's eyes drawn lit
  (`visor`), as a cyborg's one lens is.
- **The display pose** (`showcase`, `render.hero.show`): while a hero plate
  is up, the rig is TURNED to face the lens and stands at ease
  (`showPose`: the weight on one leg, the arms loose) whatever the board is
  doing; the shield is PLANTED ON ITS BASE BEHIND HIM as it stands against
  the horde, square to the lens and centred on him down the lens's line
  (`show.shield.back`), his barricade framing him and hiding nothing, the
  other arm hanging free
  ([decision](../decisions/2026-09-25-the-shield-stands-behind-him.md)); a
  waiting ball rides the free hand at the chest
  — both hands on bare hands — and is tossed now and then, the head tipping
  up after it. It is held OFF THE WEARER'S OWN TRUNK (`showHold`), the widest
  and deepest of the chest and the belly, so a broad chest or a heavy belly
  never swallows it, and a holding elbow goes out, down and a little forward
  (`POLE_HOLD`). A keeper's pat brings it up before the middle and the other
  hand pats its near side, the elbow before him: from the trunk's corner the
  ball is past the far side of a wide chest and out of a short arm's reach,
  and a hand on its top as well as one under it would straighten an arm
  through a deep chest. A hand holding it is turned PALM TO THE BALL after
  the arm solve (`palmAt`), as far as the arm is solved, so a hold taken up
  or let go turns the hand and never snaps it; the fingers carry on from the
  forearm, so the thumb falls outward on either hand; its wrist sits behind
  the ball
  (`render.hero.show.palm`), so the ball rests on the palm. It is lit by the
  studio's row (`studioSky`), the pose snapped rather than eased across the
  change, and the held point turns with the rig
  ([decision](../decisions/2026-09-24-the-hero-faces-the-lens.md)).
- **A sitting** (`sit`): the display pose for a portrait's one frame
  (`Hero.still`) — empty hands and nothing tossed, the head level, no shield
  drawn (but the one they would go out with and its paint are dressed, so
  gear coloured `'row'` takes their own accent), eyes open, snapped
  ([studio and art](studio-and-art.md#people)). On show — the plate or a
  sitting — a visor never goes dark for what the board under the screen
  did.
- **Overrides**: `View.shield(kind)` draws a page's row over the sim's for
  the live hero ([stage](render-stage-and-camera.md)); the studio's
  `alone`, `packOnly` and `reset`, the plate's `showcase` and a portrait's
  `sit`, are never on while the board is seen.

## The rules it keeps

- The sim's box is untouched by any of it.
- No two rows share a rim colour (`test/paddles.test.ts`).
- The shield's body is never emissive; teal is state, never a body colour;
  the ball test fails a rig that out-shouts its ball
  ([ball test](../measurements/ball-test.md)).
- A person's motion is their role's table, never literals in the rig.
- The bone table is the horde's; a bone the rig needs, every body pays for.
  A face is gear, so it costs the horde nothing.
- Every look a seed can draw fits the rig; a person hides the horde's
  face, and every iris sits on an eye it can look across
  (`test/people.test.ts`).
- A pack's harness lies on the front of every wearer's chest
  (`test/character.test.ts`).
- Every shield's reaction is still at rest and after, and seen when it
  answers, three pixels on a phone at least; every object shows its wear;
  a net gives where the ball landed, a mattress sinks and comes back
  (`test/paddles.test.ts`).
- A reaching or holding arm — an idle, a habit, a pat, a cheer, the ball in
  one hand or two — sinks no deeper into the trunk or the head than it does
  hanging, but at the armpit, on every build of every body its role is drawn
  in; the ball on show clears the trunk; a hand laid on the ball, the chest
  or a strap gets there; a reach weighs nothing at rest; and a stretch,
  eased and solved frame by frame as the rig does, rises before him, more
  forward than out the side where it is level, and comes down the same
  way, no part of the arm ever behind him (`test/manner.test.ts`).
- Bare hands holding the ball while the thumb walks, strafes and reverses,
  posed by the frame loop's own accumulator and alpha at 30, 60 and 144 Hz
  (`test/held.ts`): no shoulder cap or arm top turns further in a frame
  than the arm it rides ([the caps](render-bodies.md)), and the hands keep
  to the ball as smoothly at 144 Hz as at 30 (`test/held.test.ts`).

## See also

- Decisions: [the hero's plate](../decisions/2026-09-24-a-survivors-page-is-a-character-sheet-with-a-live-hero.md) ·
  [the hero faces the lens](../decisions/2026-09-24-the-hero-faces-the-lens.md) ·
  [a face of their own](../decisions/2026-09-25-a-survivor-wears-a-face-of-their-own.md) ·
  [no hat](../decisions/2026-09-25-a-survivor-wears-no-hat.md)
- Measurements: [shields](../measurements/shields.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the character pass](../log/2026-09-23-character-pass.md) ·
  [bare hands, the marks and the packs](../log/2026-09-24-bare-hands-the-marks-and-the-packs.md) ·
  [the survivors' faces](../log/2026-09-25-the-survivors-faces.md) ·
  [extras, parts and reaches](../log/2026-09-26-extras-parts-and-reaches.md) ·
  [the shields as objects](../log/2026-09-26-the-shields-as-objects.md)
