---
kind: log
title: Survivors add their own extras, machines their parts, and a free hand stops going through the body
status: current
updated: 2026-09-26
date: 2026-09-26
source:
  - src/meta/look.ts
  - src/render/bearer.ts
  - src/render/paddle.ts
---

# Survivors add their own extras, machines their parts, and a free hand stops going through the body

The user asked for more variety in the survivors' clothes, for robots that
look less like a bare skeleton (computer parts, wires) while keeping the
skeleton, and said the new idles and cheers sometimes went through the body.

The clipping was the poses: a tap on the chest, a hand over the eyes, a
strap checked, a pump and a salute were arm angles authored on one body, so
on a deep chest, a broad build or a vest the hand went in. They became
REACHES: a point on the chest's or the head's own box and a distance before
its face, solved as the handles are ([bearer](../systems/render-bearer.md)).
Probed on the line-up: the Scout's hand shades the brow and follows the
head, the Sentry's tap lands on the vest plate, the Brawler's guard stands
before the face.

Built: a person's EXTRAS, one to three off their own stream (twelve kinds,
each worn in the roles that would); a machine's PARTS, four to six on the
endoskeleton and three to five on the unit, and actuators and cable
bundles on every endoskeleton's rods; `glow` gear drawn lit, which the
core, the lamps and a cyborg's reactor use. The endoskeleton's parts
first went unseen at card size and were grown; the vest read as a band
until it ran down over the belly; the pouch, tags, pads and patch were
moved or wrapped to where a lens looks. `people.gearMax` rose to 88 for
the fullest endoskeleton. The line-up gained the Extras and Parts sections
and a Cheering pose ([line-up](../instruments/lineup.md)). What a crowd
looks like is the eye's on the dev server; a still cannot say it varies
enough. [Survivors](../systems/survivors.md).

The user then saw the Sentry's hand come up toward the mouth with the arm
through the body and the elbow down in it. The reaches had been tested only
for where the palm landed. Posed by the rig's own solve and measured as
boxes, the tap sank the upper arm 4 to 7 cm into the chest, the Scout's
shade as far, the jab, the pump and the salute 2 to 3. Three faults: an
elbow pole down and behind the hand; a palm's wrist drawn back toward the
shoulder, into the chest; and a hand let go of on show drawn in from the
shield's handle behind him, its pole switched at half weight. A search
over poles showed that no elbow clears a hand across to the far side of
the chest, so the tap now lands at the chest's middle with the elbow out
and forward, the fist up became a reach, the jab goes out along the
shoulder, and the shade's scan turns the shoulders too. Every idle, habit
and cheer now sinks no deeper than the arm hanging, but at the armpit, on
every build (`test/manner.test.ts`); filmed on the line-up from the front
and both three-quarters.

Then a bigger survivor's arm still crossed through the body to tap the
opposite shoulder or the ball: the Keeper's pat, which was never a reach
and so never tested. The ball rode a fixed point in the root's frame: past
the far side of a broad chest, out of a stocky arm's reach (64 cm against
50), and 5 cm inside a heavy belly; the patting arm straightened through
the chest and stopped short, the elbow still down and behind. The ball is
now held off the wearer's own trunk (`showHold`), a holding elbow goes out
(`POLE_HOLD`), a palm turns as far as its arm is solved, and the pat
brings the ball up before the middle and pats its side: on a deep chest a
hand on top and one under the ball leave an arm straight through it
whatever the spot. The test poses both arms as the rig does, the ball and
bare hands too, and found the bare-handed hold on a heavy chest and a habit
that never let go of the ball with bare hands; the yawn became a reach.

Later the same day the user saw the yawn's arm "spin backwards" up and
back down in the loadout. Its reach aimed straight over the shoulder from
the hanging arm, and the solve's answer there is YXZ angles with
half-turns on two axes: blended in from rest angle by angle it went out the
side twisting some 84° about its own length, and let go overhead it was
eased back the same way. A still of the end pose had passed. Filmed
headless and read off the live rig's bones, the stretch now goes up before
the shoulder, arcs over and comes down its own path, and the arms are eased
as turns (`easeTurn`); a quaternion blend inside the solve was tried and
put back, since it moved the Keeper's pat 1–2 cm into a stocky chest.
