---
kind: log
title: The survivors' faces
status: current
updated: 2026-09-25
date: 2026-09-25
source:
  - src/meta/look.ts
  - src/render/paddle.ts
  - src/config/render.ts
---

# The survivors' faces — 2026-09-25

With the Camp showing the live hero facing the lens, the user asked what
could be done about the survivors' faces and heads. Five options were
ranked. The user took the recommendation: faces of their own made of boxes,
faces that move, and headgear that works from the front as well as from
behind ([decision](../decisions/2026-09-25-a-survivor-wears-a-face-of-their-own.md)).

**What they were.** Every survivor wore the horde's face: black square eyes
set wide, the open maw, a brow ledge and a jaw slab. There was no nose, ear
or hairline. The headgear had been drawn for the play camera behind them,
so from the front the Sentry's riot helmet was a beanie and the Keeper's
backward cap a beret, a chef's hat under the white Net.

**What was built.** Gear learned a turn (`rot`), the row's skin lit as skin
(`'skin'`), the row's eye paint (`'eyes'`), and a `face` role the rig moves
([the bearer](../systems/render-bearer.md)).
- **The Sentry:** heavy straight brows, a broad nose, a set mouth, a
  stubbled square jaw. The helmet became a dark dome banded in the shield's
  colour, with a brim, a raised visor and a chin strap.
- **The Keeper:** arched brows, lash lines, a small nose and a full lip, a
  lock of hair either side of her face, a narrower jaw and a skin-coloured
  neck. Her cap is a dark crown, with the shield's colour on the peak (seen
  from behind) and on the button.
- **The Relief:** a brow plate over its visor, a jaw grille, ear hubs.

**What went wrong first, by look.**
- The helmet's tapered front let the head box through as a tan strip that
  read as skin. The shell got deeper with less taper.
- A raised visor tipped far back read as a lid on a flat cap. It now leans
  with the dome's front.
- The Keeper's swept fringe and a snap strap read as a third brow and a
  headband. Both went, and the crown came down to the brow.
- A lash line is an eye too (it shuts with the blink), and it is wider than
  the white. So an iris now looks across the eye nearest it in height,
  never simply the first one on its side.

**Measured.** A burst of the Camp plate every 60 ms shows the blinks (one
of them twice) and the head tipping after the toss. The ball test held for
the Keeper and the Relief at 22:00 and noon. The full shots run was 174 of
177, and its three failures fail the same way with this pass stashed
([ball test](../measurements/ball-test.md)).

**The second round, the same day.** The user saw hair that looked
disconnected where it met a hat or a helmet, and a double mouth on the
Sentry and the Keeper. The first was a head bald at the sides and back,
under a hat that sat on top: the Keeper's locks and the Sentry's chin straps
floated on bare skin, and her peak was a board in the air. The second was
the table's jaw, a box under the head whose seam read as a second mouth
under the real one, and the Keeper's lower lip was a third line.
- **Both heads:** the head runs to the chin in one box, the jaw is hidden,
  and there is one mouth.
- **The Keeper:** her hair is a shell round the head with a nape, and her
  locks grow out of it along the cheek. Her cap is one crown sat down over
  the hair, in her team's purple, since a dark crown was lost against the
  hair. The peak dips.
- **The Sentry:** his helmet is a dome and a skirt over his ears and nape,
  both in the shield's colour so they read as one shell. A rubber rim runs
  along the brow, the visor is raised and tilted back on a hinge at each
  temple, and cropped sideburns come out from under it. The chin straps and
  the ears went.

Every shield's night and noon ball test still passes with the whole helmet
in the shield's colour again; the Net at noon is the closest
([ball test](../measurements/ball-test.md)).

**The third round.** The user asked to simplify, to make sure everything
lined up, and to take the hats off and fix the heads instead
([decision](../decisions/2026-09-25-a-survivor-wears-no-hat.md)); and to go
over the packs for a more minimal, premium look.
- **The heads:** each head's front is a flat plane now (no taper in depth),
  so the face sits true on it. The first hair was a crown box a little
  bigger than the head, and it still read as a flat brown hat: it
  overhung the forehead like a brim, and its top caught the key. The hair
  became the head grown by the hair's depth, a rounded cap flush with the
  face, whose lower bevel dives into the forehead as the hairline, with
  sides and a back flush with it.
  - *The Sentry:* a crew cut, sideburns and ears.
  - *The Keeper:* a bob read as a block from the side and hid her ponytail.
    Her hair is pulled back now into a high ponytail with a tie in the
    shield's colour, with ears, and a strand before each ear that leans
    with the cheek and rises into the cap. She lost her lash lines to
    simplify, and her head is a little shorter.
- **The packs:** they were laid out at fixed offsets while the torsos
  differ. The Sentry's chest is 5 cm deeper than the Keeper's, so the
  harness sank into one and floated off the other. They are fitted to the
  wearer now, and `test/character.test.ts` holds it.
  - *The satchel:* a flap and one clasp, its strap one straight run.
  - *The backpack:* a pocket, a pull and a grab loop.
  - *The rucksack:* its frame's rails hug the sack, and it has a hip belt
    with a buckle.
  - *All three:* the panels are a shade of the cloth, and the two back
    packs share one harness that lies on the chest front. A pack shot
    alone drops what lies on his front.

The play stills, the pack cases and every shield's ball test are clean
([ball test](../measurements/ball-test.md)).

**The ball hand.** In the Camp the hand under the ball faced sideways: its
direction came only from the forearm's roll, and the wrist was aimed under
the ball, so the ball sat over the wrist. The display pose now turns a
holding hand's palm to the ball once the arm is solved, and sets the wrist
back so the ball rests on the palm. Bare hands hold it at its sides, palms
in.

**The shield on show.** The user found the shield stood on its end beside
him a little random, and asked for alternatives. Five were rendered in the
Camp behind a switch taken out afterwards: as it was; stood straight and
square beside him; planted behind him turned with his body; planted behind
him square to the lens; and none. The user took the fourth
([decision](../decisions/2026-09-25-the-shield-stands-behind-him.md)). The
framing lost the room it had made for a shield at his side, and zoomed in
from 1.12 to 1.0, with the Gate and the Frame, the widest shields at 2.6,
still inside the loadout's plate.

**Still owed.** The user's look on a phone.
