---
kind: system
title: The bearer — the paddle rig
status: current
updated: 2026-09-24
source:
  - src/render/paddle.ts
  - src/render/bearer.ts
  - src/config/paddles.ts
  - src/config/survivors.ts
  - src/config/render.ts
  - src/render/view.ts
  - src/render/hero.ts
---

# The bearer — the paddle rig

The sim's paddle is a box; what is DRAWN is a survivor on the horde's own
bone table, braced behind an object whose front face is the box's front
edge (`render/paddle.ts`, the poses in `render/bearer.ts`). The rig reads
`sim.paddle`, the row, the phase, the pips, the balls, the bodies, the
charges and the events, and writes nothing back. It is posed, not
animated; its readouts are the HUD's in-rally half; it carries the pack
the stash rides in, holds the waiting ball up, wears whichever survivor
row is chosen with that row's gear and motion, and takes a light of its
own at night. "Paddle" is the code's word and "shield" the player's.

## The shape

**Two meshes.** `boxes` (`paddle`): the shaped-box geometry under the cel
material with the character light — the bones, the survivor's gear, the
pack's boxes, then the shield's parts; `lights` (`paddleLights`): unlit —
the rim's segments, the canisters, the caps, the bridge, the visor, any
`lit` part. Plus one lamp-shadow sprite at the feet. Built once at the
widest row's capacity. `compileSkeleton` runs per survivor row from its
`build` and `morph` ([bodies](render-bodies.md)).

**Posed, not animated** ([decision](../decisions/2026-09-15-the-paddle-is-a-shield-bearer.md)).
Three BASE poses blended by the phase — `bracePose` (the row's stance and
breathing; `worn`, eased off the pips left, folds him further and drops
his head), `restPose` on a cleared board, `downPose` on an overrun — and
OVERLAYS that add: a SIDE-STEP whose phase rides distance and never
crosses its feet, skidding past the row's `cadenceMax`; a SPRUNG LEAN off
the drawn velocity, under-damped so a stop rocks back, heavier rows
leaning more (the drag tops out at `PADDLE.maxSpeed`, a row's over the
root of its weight); a bounce; the catch, the bash, the glance or snap,
the slump, the re-grip, the dive, the look. Every angle eases at the
row's `motion.ease`. BOTH ARMS ARE SOLVED onto the shield's handles every
frame (`solveArm`: a closed-form two-bone IK in the chest's frame with a
pole for the elbow, the reach capped short of lock).

**Events are envelopes** (`consume`): a catch is an absorb that rings
down (`catchMag` × the row's `give` and the survivor's `absorb`, the ring
at the row's attack, decay and rate) and flashes the rim; a bash a lunge;
a breach a glance over the shoulder it went past (the Relief's `snap`
instead), harder for a life, the rim white; a lost life a slump and a
visor blink; a hit straight up from the bar a shove. A cleared board
stands him up and grounds the shield for the 900 ms before the result
screen, the near hand coming up for the ball; an overrun sinks him and
the shield falls forward. The head watches the nearest live ball — the
held one in the hand — or the Relief's stepped scan, or the nearest body.

**The shield as an object** (`PaddleDef.build`, `ShieldBuild`). A row
carries a BUILD: `parts` as boxes in the shield's own frame (x across, y
up from the road, z back toward the bearer), each `at`, `size`, an
optional `span` (drawn `w − span` wide), a `rot`, a colour of `body`,
`edge`, `frame` or a literal, `lit` to put it on the lights mesh; the
`rim` as a `strip` or a row of `lamps`; `caps` or none; the handles'
spread and height; `give`; `swing`. Every x rides the LIVE width (`w /
row.w`), so a perk widens the whole thing. A catch's MATERIAL is
`voice`, a row of the audio table; what it throws is `fx`. Ten objects a
survivor on Halloway Street would have picked up — the checkpoint's riot
shield, a road-works barrier whose pips are amber lamps, a length of
guardrail, a cargo net, the dead cruiser's door, a folding grille, a
sash window with the middle pane out and the bearer kept in the middle
by its rails, a bus shelter's lit panel, somebody's front door, a
mattress — and HANDS, the eleventh key, an empty build
([decision](../decisions/2026-09-22-a-shield-row-is-an-object.md)). The
Door SWINGS (a yaw about its hinge on the sprung lean; the sim's box
unturned); an object GIVES (a multiplier on the absorb)
([decision](../decisions/2026-09-22-the-door-swings-and-objects-give.md)).
The body colour is the row's or a wardrobe paint (`View.paint`); the rim
is never painted; any survivor gear coloured `'row'` (the helmet, the
cap, the crest) takes the shield's body as the kit's one accent — on
hands, the survivor's own jacket.

**The HUD on the bearer** ([hud](../screens/hud.md)). The SHIELD PIPS are
the rim's lit segments in two spans either side of the stretch the
helmet covers (`rim.headGap`), filled from the outside in, a spent one
dark, the lit colour the row's edge pulled toward the ball's drop-state
glow, flaring on a catch, breathing while a ball waits, white on a
breach; a `lamps` rim is one lamp a pip. BLAST CHARGES are canisters on
the worn PACK (`PackBuild.canister`), lit for `sim.mods.blast`. An
ACTIVE's charges are the two CAPS. A bearer with no pips left SAGS. The
counts themselves are the tray's.

**The held ball** (`shield.hold`, `PaddleRig.held`). While a ball is
attached — or flying home on a cleared board (`ceremony.recall`) — it is
drawn in the near hand beside the helmet, on a shield row in ONE hand at
the side it was caught on; on HANDS in BOTH hands over the head, the
throw-in (`shield.hands.hold`). The ball rig blends from the hand onto
the sim's ball over `ballFx.serveBlend`, which reads as the throw, and
the lift ramps in after ([decision](../decisions/2026-09-16-a-waiting-ball-is-held-in-the-hand.md)).

**Hands** (`shield.hands`). A row whose build has no parts draws nothing
on the box — no rim, no bridge, no caps — and the arms are solved to the
box's ends, palms out, a catch gathering both toward the ball by the
absorb; no pips means he never sags
([decision](../decisions/2026-09-24-hands-are-a-row-with-no-object.md)).

**The packs** (`render.paddle.packs`, `PackBuild`). What the stash rides
in is drawn on the bearer as a kit of boxes hung on a bone — the
messenger bag behind the right hip on the belly with its strap crossing
to the left shoulder in two pieces, the school bag on the chest with two
straps over the shoulder tops, the frame pack with rails, a lid, a
bedroll and a hip belt of two pads and a strip — any box may hang on a
bone of its own (`PackBox.bone`), and the canisters ride whichever pack
is worn. `View.pack(kind)`; `pack(null)` is no pack and no canisters. So
THE BACK IS THE PACK'S and a survivor's identity is off it
([decision](../decisions/2026-09-24-the-pack-is-the-rigs.md)).

**The hero light** (`render.paddle.hero`). A pale light from behind and
above him, the camera's side, on the whole rig through the balls'
per-instance glow term at `gain × SkyState.night` — the faces the camera
sees, no GPU light, gone by day
([decision](../decisions/2026-09-22-the-bearer-has-a-light-of-his-own.md)).

**Survivors on the rig** (`CONFIG.survivors`, [survivors](survivors.md)).
A row DRESSES the rig: `build` (height, girth, bevel), a palette the
wardrobe may swap (`View.wear`), a skin, `gear` hung on named bones
(colour `'row'` for the accent), a per-bone `morph` (the Relief's piston
legs and boxy head, the Keeper's mitts and ponytail), `cloth` the springs
may swing, `visor` (lit while the unit drives, dark on an overrun,
blinking on a lost ball), and a MOTION table: stance, breathing, stride
and cadence, ease, absorb, the ring, a glance or a snap, a slump or
nothing, a re-grip or a scan, the look rate, the bounce, the sway. The
dive is the one event with a choreography of its own (`bearer.dive`,
posed for the stills through `View.demo`). The camera sees the bearer
from behind and above, so a row's identity lives on the top of its head,
its shoulders, its arms and its legs — the Keeper's cap worn backward,
her ponytail down the nape and her number on her shorts, the Relief's
rams and calf plates on the backs of its legs, the Sentry's duty belt at
the pelvis, the one stretch no pack reaches.

**The hero's override.** The live hero and the roster's card draw the
rig wearing a page's row: `View.shield(kind)` draws that row's object at
its own width over the sim's; `dressBearer(survivor, paddle, true)` sets
it and clears it when the plate leaves
([stage](render-stage-and-camera.md)).

**The studio's switches.** `bare` (no shield parts), `alone` (no body,
turned by π), `packOnly` (the pack alone), `reset` (every clock and
envelope zeroed) — the game turns none of them on
([studio](studio-and-art.md)).

## The rules it keeps

- The sim's box is untouched by any of it; the rig writes nothing back.
- No two rows share a rim colour (`test/paddles.test.ts`); the rim is
  never painted by the wardrobe.
- The shield's body is never emissive: only the rim, the canisters, the
  caps, a `lit` part and the visor glow; the ball test fails a rig that
  out-shouts its ball ([ball test](../measurements/ball-test.md)).
- A row's ease, stride, absorb and envelopes are the survivor's table,
  never literals in the rig; a third survivor verb is a decision, not a
  row ([survivors](survivors.md)).
- The hands land where the ball meets the box on screen (measured: y 726
  against 727 on a phone; the Cordon's handle-hands at 728).
- The bone table is the horde's; a bone the rig needs is a bone every
  body pays for.

## See also

- Decisions: [the shield-bearer](../decisions/2026-09-15-the-paddle-is-a-shield-bearer.md) ·
  [the ball in the hand](../decisions/2026-09-16-a-waiting-ball-is-held-in-the-hand.md) ·
  [a row is an object](../decisions/2026-09-22-a-shield-row-is-an-object.md) ·
  [the Door swings, objects give](../decisions/2026-09-22-the-door-swings-and-objects-give.md) ·
  [the hero light](../decisions/2026-09-22-the-bearer-has-a-light-of-his-own.md) ·
  [hands](../decisions/2026-09-24-hands-are-a-row-with-no-object.md) ·
  [the pack is the rig's](../decisions/2026-09-24-the-pack-is-the-rigs.md) ·
  [the live hero](../decisions/2026-09-24-live-hero-one-renderer-in-shell.md)
- Measurements: [ball test](../measurements/ball-test.md) · [shields](../measurements/shields.md)
- Log: [the camera pass](../log/2026-09-16-camera-pass.md) ·
  [the character pass](../log/2026-09-23-character-pass.md) ·
  [the packs and the live hero](../log/2026-09-24-packs-and-live-hero.md)
