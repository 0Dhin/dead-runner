---
kind: system
title: The survivors
status: current
updated: 2026-09-25
verified: 2ed80bb86d
source:
  - src/config/roles.ts
  - src/config/people.ts
  - src/config/traits.ts
  - src/meta/people.ts
  - src/meta/look.ts
  - src/meta/profile.ts#roadAndRoster
  - src/meta/profile.ts#recruitsOn
  - src/meta/profile.ts#recruit
  - src/meta/profile.ts#nightOpts
  - src/meta/profile.ts#newsOf
  - src/meta/profile.ts#mend
  - src/meta/profile.ts#rebuild
  - src/meta/profile.ts#reliefHolds
  - src/meta/profile.ts#heldByHand
  - src/meta/run.ts#Run.mods
  - src/sim/sim.ts#Sim.moveBall
---

# The survivors

A survivor is a PERSON in a ROLE. How they play is the role; who they are is
the person, drawn from a seed and kept on the ROSTER, and theirs to lose.

## Roles

`CONFIG.roles` (`RoleDef`, keyed by `ROLE_KINDS`, the Sentry first): what a
survivor plays as. A role carries at most ONE verb the sim copies at a
board's opening, its words, its motion, the garment it is known by and the
palettes that garment is drawn in, and the kinds of person who may take it.

| Role | Verb | Who |
|---|---|---|
| The Sentry | none | human, cyborg |
| The Keeper | `dive` | human, cyborg |
| The Relief | `relief` — input, never sim | robot, and only a robot |

The sim reads `Ledger.role` and nothing else about a survivor (`Sim.role`,
its verb onto `Sim.survivor`); it never learns a name.

**The dive (the Keeper).** At the end of `moveBall`, a ball whose centre
crossed the shield's top plane this tick — read off `py`, so a ball put back
on the plane cannot dive twice — past an end of the box by no more than
`reach`, with the bar moving TOWARD it at `speed` or more, is put on the
plane and caught through `paddleBounce`. The bearer is then DOWN for `down`:
the paddle frozen and blocking no body. `hashSim` folds `diveUntil`.

**The Relief is input, never sim.** `reliefHolds(profile, run)`: the role
is the Relief and the node's LEVEL has been cleared by hand at this
difficulty (`Profile.held`, node ids per place per tier, or tonight's
`Run.held`). Decided where a board opens, never mid-board. THE HAND
OUTRANKS IT (`Input.driving`): a finger down or a key held, within
`input.reliefGrace` of lifting; a mouse steers by hovering. The unit waits
`input.reliefServe` before serving, and a blur does not pause a board it
holds. A board the Relief held BANKS NOTHING (`Run.finish`). It never holds
the fallen's board (holding out or turned) or a board with Dread on it. The
visor, the tray's glyph and a card on the handover say who has the shield
([hud](../screens/hud.md)).

## People

`meta/people.ts`: `person(seed, draw, taken)` is a `Person` — a KIND
(`CONFIG.people.kinds`: human, cyborg, robot, drawn by weight), a BODY (a
human's or a cyborg's masc or fem, a machine's unit or endo), a role the kind may
take, a name never worn at the Camp, on the road or on the memorial, a
cyborg's AUGMENT, and the first TRAIT. The id is the seed in base 36.
Everything but the seed and what the roster wrote over the draw is drawn
again on every read, so a save keeps a number and not a model.

**The look** (`meta/look.ts`, `lookOf(sitter)`) comes off the same seed on
a stream of its own, so adding a draw to who a person is never moves how
they look. The seed first chooses the FEATURES (`featuresOf`): a BUILD the
body weights (`people.builds`: a height, a girth and bones scaled — lean,
broad, heavy, stocky — and what is worn on a bone moves out or in with it),
a head of the body's shapes, skin, irises, a hair style (bald and balding
among them, a crest dyed now and then), what grows on the face (stubble to a
full beard hanging below the jaw), now and then a scar or glasses. Then the
role's garment in one of its palettes (trousers now and then from another).
Built off the head's own box: a feature on the front plane, hair the head
grown by its depth. A look is memoised by sitter, since the rig dresses by
identity (`PaddleRig.wear`); every look fits `people.gearMax`.

**Steel.** A cyborg's augment is the bare endoskeleton on the model: a
forearm of rods and a piston with a steel hand, half the face a plate with a
lens that always burns, or a window in the chest onto a reactor; half of
them wear a plate in the scalp too. A machine is one of two chassis
(`BodyDef.chassis`): the riot UNIT behind a visor, or the ENDOSKELETON — a
skull with a jaw and teeth, ribs, a spine and rods for limbs, its hardware
the body's own gear. A machine's lit eyes (`Look.visor`) dim while the thumb
has the shield.

**Traits** (`CONFIG.traits`) are SIDEGRADES like every row: a plus and its
price, measured on the levels (`--trait`, [the measurement](../measurements/traits.md)),
never reasoned. A board trait is a bag of `RunMods` folded where the perks'
are (`Run.mods`); an hour's trait turns at midnight (`afterMidnight`); a
roster trait changes a rule the profile keeps (`roster.heal`, `roster.hold`)
and pays on the board. Only dials that fold without a ceiling — width, knock
and drops multiply, blast adds, pierce is a floor — never the pips. A
cyborg's augment is its first trait. A siege folds none: the day is the same
contest for everyone.

**Ranks** come with dawns survived (`people.ranks`): a title, a trait slot at
Veteran and at Legend drawn off the seed, and a nickname at
`people.nicknameAt`. `grown(p)` fills them and is a no-op on anyone whole, so
it is folded after every night. A veteran is more, never stronger.

## The roster

`Profile.roster`, in bunk order, never empty; `Profile.survivor` is whoever
goes out next. Each person holds their own kit (the shield, the pack tier,
what is packed); the stash is shared ([stash](stash-and-fallen.md)). A new
game begins with `people.start` off the game's seed (`crew`).

**A night banked** (`recordNight` → `roadAndRoster`), on the road only —
never a siege:
- the one who went out adds the night to their record, and a WOUND a life
  lost (`Run.wounds`, the Relief's boards too), never past `people.wounds`;
- everyone else who heals rests one off (two for the quick to mend); a
  machine never heals;
- the fallen is brought home, laid to rest, lost, or holds out a night less
  ([the fallen](stash-and-fallen.md));
- a night that ends early leaves the one who went out on the road;
- a stranger met at a shelter comes home at dawn if there is a bunk;
- a Camp left with nobody takes someone in, free.

`newsOf(before, after, run)` reads what changed for the ending to say: who
rose, who is hurt, who is missing, who came home, turned, ended or joined.

**Wounds are lives.** A night opens with `livesOf(person, run.lives)`, never
under one (`nightOpts`, which the app and `npm run economy` both make nights
from). Any wound can be MENDED at the Camp for scrap (`kinds[k].mend` a
wound, all at once); a machine only mends so.

**Bunks** (`people.bunks`, built up a step at a time for `bunkPrice`); one on
the road holding out keeps theirs. **Recruits**: `people.recruits` a day at
the gate off the game's seed and the day, each taken once, priced by kind
(`recruitsOn`, `recruit`). **Strangers**: a shelter cleared by hand holds
someone at `people.shelter`, off a seed the night is handed. **Dismissed**,
someone leaves for good and is not remembered; never the last. **Rebuilt**, a
scrapped machine comes back off its core for `people.rebuild`: its name,
record and traits, nothing in its hands.

## The siege's person

On a siege the kit is THE DAY'S (`dailyKit` in `meta/kit.ts`): a role, a ball
and a shield on a stream salted off the day's seed — never the Relief, a
hidden row or the hands, drawn in that order since the standings replay off
them — and then a human of the day to wear it, a name and a look only
([lodge and siege](lodge-and-siege.md)).

## Portraits

A person is not a row and has no file: their portrait is drawn at runtime
([studio and art](studio-and-art.md#people)).

## The rules it keeps

- The roles' table, one verb each, a machine always the Relief —
  `test/roles.test.ts`; the dive and the Relief's watch there too.
- Every seed draws someone the rig can wear and the roster can keep; every
  build, style and beard a body weights is drawn and nothing else; a heavy
  build buries nothing; each chassis has its eyes; traits are sidegrades and
  never the pips; a person off a disk is salvaged — `test/people.test.ts`.
- Rest and wounds, the road, the gate and bunks, mending and rebuilding,
  the traits in the bag, the save from before people — `test/roster.test.ts`.
- The day's person — `test/kit.test.ts`.
- A real-time watch is `scripts/smoke.mjs`'s to prove.

## See also

- Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [a survivor is a person in a role](../decisions/2026-09-25-a-survivor-is-a-person-in-a-role.md) ·
  [wounds are lives, and rest heals them](../decisions/2026-09-25-wounds-are-lives-and-rest-heals-them.md) ·
  [missing, then turned](../decisions/2026-09-25-a-fallen-survivor-is-missing-then-turned.md)
- Log: [the roster](../log/2026-09-25-the-roster.md)
- Screens: [a person's page](../screens/item-survivor.md) · [the Camp](../screens/camp.md) · [loadout](../screens/loadout.md)
