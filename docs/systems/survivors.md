---
kind: system
title: The survivors
status: current
updated: 2026-10-06
verified: 2b5be83d9a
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
  - src/meta/run.ts#Run.ahead
  - src/meta/kit.ts#kitPool
  - src/sim/sim.ts#Sim.moveBall
  - src/sim/sim.ts#Sim.blockAtPaddle
---

# The survivors

A survivor is a PERSON in a ROLE. How they play is the role; who they are is
the person, drawn from a seed and kept on the ROSTER, and theirs to lose.

## Roles

`CONFIG.roles` (`RoleDef`, keyed by `ROLE_KINDS`, the Sentry first): what a
survivor plays as. A role carries at most ONE verb (`RoleVerb`), what it
costs on the board (`mods`, folded with the traits' in `Run.mods`, and
on a siege too, where the role is the day's), its words, its nicknames, its
motion — how it steps, idles on show and cheers ([the bearer](render-bearer.md)) —
the garment it is known by and the palettes that garment is drawn in, and
the kinds of person who may take it.

| Role | Verb | Played in | Its price | Who |
|---|---|---|---|---|
| The Sentry | none | — | none | human, cyborg |
| The Keeper | `dive` | the sim | down after a save | human, cyborg |
| The Relief | `relief` | the input | a board it holds banks nothing | robot, and only a robot |
| The Brawler | `bash` | the sim | `pace` ×0.85 | human, cyborg |
| The Scout | `scout` | the map | `paddle` ×0.97 | human, cyborg |

**Where a verb is played** is its kind's (`VERBS`): the sim's tick, the
hand's input, or the night's map, and whether it has anything to do on a
siege, which is never cleared and has no map. A role whose verb has not is
never the day's (`kitPool`). A verb played off the board is still PAID FOR
ON IT, where the levels can measure the price ([the roles](../measurements/roles.md)).
The sim reads `Ledger.role` and nothing else about a survivor (`Sim.role`,
its verb's numbers onto `Sim.verb`); it never learns a name.

**A new role** is a row: its words, a verb of a kind that exists with its
own numbers (or none), its price, its motion, garment, palettes and
nicknames, and its footstep (`audio.STEPS`). A new KIND of verb is a
decision first, then a member of `RoleVerb`, a row in `VERBS`, and its code
where that row says; a sim verb bumps `SIM_VERSION`
([decision](../decisions/2026-09-25-a-roles-verb-is-played-where-its-kind-says.md)).

**The dive (the Keeper).** At the end of `moveBall`, a ball whose centre
crossed the shield's top plane this tick — read off `py`, so a ball put back
on the plane cannot dive twice — past an end of the box by no more than
`reach`, with the bar SWINGING toward it at `speed` or more (the swing,
never one tick's pace: a lunge from standing is not yet a dive,
[shields](shields.md)), is put on the plane and caught through
`paddleBounce`, bent by that swing. The bearer is then DOWN for `down`:
the paddle frozen and blocking no body. `hashSim` folds `diveUntil`.

**The bash (the Brawler).** In `blockAtPaddle`, when the bash is ready
(`bashAt`, ready from the board's opening), every body leaning on the
shield that tick is shoved straight up the lane at `force` through a hit's
knockback channel (so never past `horde.knockMax`; the one `shove` the
Ram's pulse uses) and staggered for `stagger`; then it waits `every`. No damage, no score. `hashSim` folds
`bashAt`. The price is the bar's `pace`.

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

**The Scout goes ahead, on the map.** `Run.ahead(node, owned, mine)` is
what a road holds before it is walked, off the same draws its board's end
makes, so what is seen is what is paid: the row it finds or, with nothing
left, its cache or scrap; the trader's wares; whoever shelters there
(`strangerAt`). The preview says it ([board preview](../screens/board-preview.md)).
A draft is dealt off what the board spends, so it is never seen ahead.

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
they look. The stream draws the role's garment first, in one of its
palettes (trousers now and then from another), then the FEATURES
(`featuresOf`): a BUILD the body weights (`people.builds`: a height, a
girth, a weight it moves with and parts scaled, `BuildPart` — lean, broad,
heavy, stocky), a head
of the body's shapes, skin, irises, a hair style (bald and balding
among them, a crest dyed now and then), what grows on the face (stubble to a
full beard hanging below the jaw), now and then a scar or glasses. Past
the role's garment a person adds one to three EXTRAS of their own
(`EXTRAS`, a stream of their own): a bandana, an armband or a patch,
taped wrists, elbow or knee pads, rolled sleeves, a holster, a pouch,
boots, dog tags, a vest over it all — one a place, only what their role
would wear, never on steel, and nothing over a window in the chest.
Built off the head's own box: a feature on the front plane, hair the head
grown by its depth. The look says only what it knows: the build's scale by
bone (`Look.build.frame`), the box a garment's gear was cut on where it is
not the wearer's own (`Look.cut`, the masc body's), and the skin's bones
(`Look.flesh`, the nape; `bareArms`, a vest's). Laying the frame on the
skeleton and fitting the gear to the wearer are
[the rig's](render-bodies.md). A look is memoised by sitter, the least
recently read going first past the cap, since the rig dresses by identity
(`PaddleRig.wear`); every look fits `people.gearMax`. A `Pin` sets one of
the seed's choices by hand — a build, a head, a kit, a skin, a hair style,
what grows on the face, a mark, the extras, a machine's parts — for [the line-up](../instruments/lineup.md):
the stream is drawn whole either way, so every feature it leaves alone is
the seed's.

**Steel.** A cyborg's augment is the bare endoskeleton on the model: a
forearm of rods and a piston with a steel hand, worn in place of whatever
the role has on that forearm; half the face a plate with a lens that always
burns; or a window in the chest onto a reactor. Half of them wear a plate
let into the scalp too, on top of the hair, and none where the hair stands
up over the crown. A machine is one of two chassis
(`BodyDef.chassis`): the riot UNIT behind a visor, or the ENDOSKELETON — a
skull with a jaw and teeth, ribs, a spine and rods for limbs, its hardware
the body's own gear — and now and then an antenna on the chest's top at the
right shoulder, where no pack runs. The endoskeleton's rods carry
actuators and cable bundles, so it reads as a machine and not a skeleton.
What a machine has been built up with since is its own: four to six PARTS
on the endoskeleton, three to five on the unit (`PARTS`, `PART_COUNT`, a
stream of their own), never one twice — a core that burns, sleeved cable,
a spine harness, a bare circuit board, heat fins, a scrap breastplate or a
plate on the thigh with its old paint, a hydraulic hose, status lamps, knee
servos; on a unit vents, a work lamp, a sensor dish, hazard stripes, fins
across the head. A part that burns is `glow` gear, drawn lit
([the rig](render-bearer.md)), at most `people.glowMax` a look. A
machine's lit eyes (`Look.visor`) dim while the thumb has the shield.

**Traits** (`CONFIG.traits`) are SIDEGRADES like every row: a plus and its
price, measured on the levels (`--trait`, [the measurement](../measurements/traits.md)),
never reasoned. A board trait is `RunMods`, folded where the perks'
are (`Run.mods`); an hour's trait turns at midnight (`afterMidnight`); a
roster trait changes a rule the profile keeps (`roster.heal`, `roster.hold`)
and pays on the board. Only dials that fold without a ceiling — width, knock
and drops multiply, blast adds, pierce is a floor — never the pips. A
cyborg's augment is its first trait. A siege folds none: the day is the same
contest for everyone. A trait also SHOWS in how they move (`TraitDef.manner`:
the deadeye still, the scrounger restless, the night owl slow before
midnight), folded with their build's weight into `Look.manner` (`mannerOf`),
which is presentation and never reaches the board; a look is keyed on its
sitter's traits, so a new one re-draws it.

**Ranks** come with dawns survived (`people.ranks`): a title, a trait slot at
Veteran and at Legend drawn off the seed, and a nickname at
`people.nicknameAt`. `grown(p)` fills them and is a no-op on anyone whole, so
it is folded after every night. A veteran is more, never stronger.

## The roster

`Profile.roster`, in bunk order, never empty; `Profile.survivor` is whoever
goes out next. Each person holds their own kit (the shield, the bag and
its balls, the ball a night opens with); the stash is shared
([stash](stash-and-fallen.md)). A new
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
record and traits, and nothing in its hands — bare hands, an empty bag,
the Standard.

## The siege's person

On a siege the kit and the person are THE DAY'S (`dailyKit`,
[lodge and siege](lodge-and-siege.md)).

## Portraits

A person is not a row and has no file: their portrait is drawn at runtime
([studio and art](studio-and-art.md#people)).

## The rules it keeps

- The roles' table, one verb each said on its page, a verb off the board
  paid for on it, a machine always the Relief — `test/roles.test.ts`; the
  dive, the bash, the Relief's watch and the Scout's look ahead there too.
- Every seed draws someone the rig can wear and the roster can keep; every
  build, style and beard a body weights is drawn and nothing else; a heavy
  build buries nothing; each chassis has its eyes; extras are one a place,
  the role's and never on steel; a machine's parts are within its count and
  never twice; every light and box fits the rig; traits are sidegrades and
  never the pips; a person off a disk is salvaged — `test/people.test.ts`.
- Rest and wounds, the road, the gate and bunks, mending and rebuilding,
  the traits in the mods, the save from before people — `test/roster.test.ts`.
- The day's person — `test/kit.test.ts`.
- Every role steps, idles and cheers unlike every other; a machine ticks and
  jolts; a manner folds the same way every time — `test/manner.test.ts`.
- A real-time watch is `scripts/smoke.mjs`'s to prove.

## See also

- Decisions: [every row is a sidegrade](../decisions/2026-09-15-every-row-is-a-sidegrade.md) ·
  [a role's verb is played where its kind says](../decisions/2026-09-25-a-roles-verb-is-played-where-its-kind-says.md) ·
  [a survivor is a person in a role](../decisions/2026-09-25-a-survivor-is-a-person-in-a-role.md) ·
  [wounds are lives, and rest heals them](../decisions/2026-09-25-wounds-are-lives-and-rest-heals-them.md) ·
  [missing, then turned](../decisions/2026-09-25-a-fallen-survivor-is-missing-then-turned.md)
- Log: [the roster](../log/2026-09-25-the-roster.md) · [the looks](../log/2026-09-25-the-looks-and-the-review.md) ·
  [the Brawler and the Scout](../log/2026-09-25-the-brawler-and-the-scout.md) ·
  [extras, parts and reaches](../log/2026-09-26-extras-parts-and-reaches.md)
- Measurements: [the traits](../measurements/traits.md) · [the roles](../measurements/roles.md)
- Screens: [a person's page](../screens/item-survivor.md) · [the Camp](../screens/camp.md) · [loadout](../screens/loadout.md)
