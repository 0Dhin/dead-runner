# The v3 kit — the app around the board

The game is the canvas; this is everything drawn over and around it. The
designs live in Figma, [Zombie Breakout ▸ *v3 — Apple-informed*][fig] (page
`116:1131`), and this page is that design written down so the code does not
need the file open. `docs/brief.md` is the game's decisions in force; this is
the app's.

[fig]: https://www.figma.com/design/Y8jAjl9PBOGCl8ywwj02Cb/Zombie-Breakout?node-id=116-1131

**One system.** Every screen is an instance of one small kit bound to one set
of variables. A change to a token reaches every screen; a screen that wants a
new look wants a new *variant of a kit component*, not a new div.

## What we took from Apple, and where we part

| The habit | How it shows up here | Where we part ways |
|---|---|---|
| Type carries the hierarchy | One ramp, Large Title 34 → Caption 11, title case everywhere. Tracked capitals survive only as grouped-list section headers | Apple leans on Light and Thin. Over a dark diorama they vanish, so the ramp stops at Regular |
| Depth from fill, not lines | Pure-black base, cards two steps lighter, a third step for controls inside cards, separators at 14 % white. **No outlined cards anywhere** | No light mode. The game is a night; a white theme would be a different product |
| One tint | Lamp amber `tint` on everything the finger can go to: links, tabs, progress, the tinted button. Teal stays in-game state, red danger, gold rating, violet perk | Apple's default tint is blue. Blue is the sky here, so it can never be a control |
| Grouped inset lists | 17 pt title, secondary detail, a chevron on anything that opens, inset separators, a section header above and a footnote below that explains | — |
| Materials | Sheets, the tab bar and the pause overlay are translucent blurred material, so the scene stays visible under them | Blur costs GPU on a phone already drawing a horde. Ship it on sheets first; **measure before the tab bar** |
| Large titles, back chevron | Every between-night screen opens with a large title and a back chevron naming where you came from. Night screens use inline titles — the map IS the title | — |
| A tab bar, always | Four tabs between nights: Tonight, Collection, Contracts, Settings | **No tab bar inside a run.** Nothing may compete with the ball |
| Imagery does the talking | Tonight's cards are PHOTOGRAPHS of each place in play — the horde walking in, a ball in flight, the bearer braced — App Store Today style, the name at the top and the one sentence at the foot, each over a short scrim (2026-09-23: they were one live window onto an empty street). Art slots use captures, never a grey box with a glyph | Apple's imagery is bright; ours is night. The posters take a grade on the exposure, the type sits where the street is dark, and the middle, where the crowd is, is left clear |
| Restraint | One primary action per screen, at most one chip per row, whitespace as a component. **A screen must still read with its colour removed** | Apple explains nothing. Our amber notes explain everything — for us, not the player |

## Tokens

`src/ui/tokens.css` is the only place any of these values is written. No
component and no screen may name a colour, a size or a weight of its own.

**And that now includes the BOARD's chrome** (2026-09-20). `src/styles.css`
— the margin, the tray, the rail, the pause pill and the fatal screen — used
to open with a `:root` block of its own, and one of the three colours in it
was `--danger` at `#ff3b3b` against this file's `#ff453a`. Two definitions of
one token on the same selector: which one painted the six stylesheets that
use it was down to nothing but stylesheet order. It is one definition now,
the documented one, and `styles.css` holds no colour literal at all — its
translucent inks and its shadows are tokens too (`--ink-track`, `--ink-fill`,
`--ink-soft`, `--board-shadow`, `--board-vignette-*`, `--board-pill*`).
`styles.css` `@import`s this file rather than relying on the bundle to have
loaded it, because it is linked from `index.html` and paints before any JS
runs — including the fatal screen, whose whole job is to be legible when the
bundle did not.

The board's ink is its own (`--ink`, `--ink-dim`) and not `--label-primary`,
deliberately: it is read against a blue-grey road at night rather than
against a card, so it runs a touch cooler, and it is shadowed rather than
filled because there is no surface behind it.

### Surfaces and ink

| Token | Value | What it is |
|---|---|---|
| `bg/base` | `#000000` | the ground. OLED black, and the same black the diorama fades into |
| `bg/card` | `#15171e` | a grouped list, a card |
| `bg/card2` | `#23252e` | a control *inside* a card |
| `bg/fill` | `#ffffff14` | the Gray button, the unselected segment |
| `bg/material` | `#15171ee0` | sheets and the pause overlay — with a backdrop blur |
| `bg/glass` | `#1c1f28b8` | the floating tab bar (2026-09-23), a step clearer than the material and blurred harder, with `glass/edge` (a light top edge), `glass/rim` (a hairline that holds its shape over black), `glass/shadow` under it, and `glass/lens`, the chosen tab's pill |
| `separator` | `#f5f5f724` | the hairline inside a group |
| `label/primary` | `#f5f5f7` | |
| `label/secondary` | `#f5f5f799` | |
| `label/tertiary` | `#f5f5f752` | |
| `label/quaternary` | `#f5f5f729` | empty bars, disabled |
| `label/soft` | `#f5f5f729` | |
| `label/on-tint` | `#000000` | text on a Filled button |

### The accents — one is a control, the rest are meanings

| Token | Value | Means |
|---|---|---|
| `tint` / `tint/soft` | `#ffa040` / 16 % | **the only interactive colour.** Lamp amber |
| `semantic/state` | `#35e0c8` | in-game state (the shield's pips, a thing equipped) |
| `semantic/danger` | `#ff453a` | loss, abandon, the hour that killed you |
| `semantic/gold` | `#ffd166` | rating, stars, trophies |
| `semantic/perk` | `#d9b8ff` | a run perk |
| `semantic/switch-on` | `#30d158` | a switch, and nothing else |

Each of the five has a `-soft` at 16 % for chips and haloes.

### Type — Inter at Apple's scale

| Style | Size / line / weight / tracking |
|---|---|
| Large Title | 34 / 41 / 700 / −1 |
| Title 1 | 28 / 34 / 700 / −0.6 |
| Title 2 | 22 / 28 / 700 / −0.4 |
| Title 3 | 20 / 25 / 600 / −0.3 |
| Body | 17 / 22 / 400 / −0.2 |
| Headline | 17 / 22 / 600 / −0.2 |
| Subheadline | 15 / 20 / 400 / −0.1 |
| Subheadline Semibold | 15 / 20 / 600 / −0.1 |
| Footnote | 13 / 18 / 400 / 0 |
| Footnote Semibold | 13 / 18 / 600 / 0 |
| Section Header | 13 / 18 / 400 / +0.6, uppercase |
| Caption 2 | 11 / 13 / 500 / +0.2 |
| Tab Label | 10 / 12 / 500 / 0 |

Inter is the stand-in for SF Pro, which we may not ship. The face is named
once, in `tokens.css`; every style is a class.

## The kit — eighteen components, and that is the whole vocabulary

Measured off the 393-wide frames. Content inset is **16** everywhere: a group
is 361 wide inside a 393 screen, and a row's own padding is 16 again.

| Component | Variants | Size |
|---|---|---|
| **Button** | Style = Filled · Tinted · Gray · Plain · Destructive × Size = Large · Small | Large 361 × 50, Small hugs × 34 |
| **Chip** | Tone = Tint · Neutral · State · Danger · Gold · Perk | hugs × 21, pill; an optional `lead` before the words — a glyph at 11 px (*Locked* with its padlock), or something drawn in their place (Tonight's pips) |
| **Row** | Kind = Navigation · Value · Toggle · Plain; a leading RANK in place of the icon (2026-09-23, the standings: tabular figures in secondary ink, gold for the top three — never the tint, which is state), the score in tabular figures too; `mine`, the player's own place, lifted in the tint's soft fill (never outlined); and `rowGap`, the places skipped between the top and yours — a short row of an ellipsis with no separator either side | 361 × 63 (× 81 with a subtitle) |
| **Field** | — | a text field in a group, the Row's shape with what is typed in the title's place: 17 px so Safari does not zoom onto it, the caret as its focus, a keyboard that says Done and does not autocorrect (2026-09-23 — a name on the standings, the first thing the game asks a player to type) |
| **Section header** | — | 393 × 45 — tracked caps left, an optional tinted action right |
| **Segmented** | Selected = 1 · 2 · 3 | 361 × 32 |
| **Stepper** | a count with a less and a more, each end greyed where it cannot go (2026-09-24, the pack's) — a row's DETAIL, never a row of its own, so the row says what is counted and the stepper how many | 104 × 32 |
| **Slots** | what is carried, as a strip of plates with a name under each — the shield with its mark chipped in the corner, the pack, the pack's slots with the balls packed and the empty ones a dashed ring (2026-09-24, the character sheet's kit and the pack page's inventory); a slot with a tap is a button to the row's page; scrolls sideways past the width | 72 wide a slot, 80 the plate |
| **Tab bar** | Active = Tonight · Collection · Contracts · Settings; a DOT at a glyph's shoulder, in the tint, ringed in the bar's colour, for a tab with something waiting on it (a contract done and not taken, 2026-09-21). **It FLOATS (2026-09-23):** a capsule of GLASS inset from the edges and lifted over the home indicator's strip, the chosen tab in a LENS of lighter glass that SLIDES between tabs (a view transition; the pages themselves swap with no animation), each glyph in outline until chosen and filled once it is — a crescent moon with a star, the bearer's shield, a clipboard with a tick, the sliders — labels 11 px at 60 % white, and a dark fade behind it, full bleed, so text passing under the capsule does not read below it. Opaque where blur cannot run or transparency is reduced | 336 × 58 at most, radius a pill, 12 px above the screen's foot (the strip's height less 12 where there is one); a page pads by `--tabbar-clear` |
| **Nav bar** | Kind = Large · Inline | 393 × 95 / 393 × 44 |
| **Tile** | State = Owned · Equipped · Locked · Hidden · New | 172 × 204 |
| **Shelf** | — | a scrolling row of Tiles at 156 wide, two in view and a third peeking, scroll-snapped (2026-09-17) |
| **Deck** | Still (one card, no motion) | a row of big cards, ONE in the middle and its neighbours peeking 28 px at the edges, centre-snapped one card a gesture; the card that comes to rest is the choice (`onSettle`), a tap on a neighbour brings it in, focus follows the card that comes to rest, dots under it, hover arrows and drag for a mouse; the neighbours scale to 0.95 and dim on a scroll-driven animation (2026-09-23, Tonight's places) |
| **Poster** | Open · Standings (a few ranked places in place of the line) · Shut (the picture drained) · Empty (the murk, a place not built) | the row's width × the screen's `--poster-h`, radius 18: a photograph edge to edge, eyebrow and title at the top over a short scrim, a corner chip on material, a line (three at most) and a fact at the foot; never outlined, whatever it has earned (2026-09-23). The STANDINGS foot (2026-09-24, `PosterOpts.ranks`) is a list on material, the chip's ground for the chip's reason: rank in tabular secondary ink (gold for the top three, as the Row's), name, score; the player's own place lifted in `--tint-soft` with its name in the tint, as a list lifts it; places skipped a dotted hairline, not a row. `Poster.update` rewrites the whole foot — line, places, fact — without touching the picture |
| **Node** | Type = Start · Horde · Brutes · Cache · Shelter · Nest · Dawn | 52 × 52 |
| **Toggle** | State = On · Off | 51 × 31 |
| **Status bar** | — | 393 × 54 |
| **Logotype** | Eyes (2026-09-23): a pair of the horde's red eyes in the counter of ZOMBIE's O, glowing (an SVG filter) and blinking on their own clock | an inline SVG of Inter Black's outlines (`npm run logo`), ZOMBIE in `label/primary` over BREAKOUT in `tint`, tracking −0.03 em, leading 0.8 em; 5.4 em wide, capped at `--logo` and shrinking to its column |

Rules that come with them:

- **One primary action per screen.** Never two Filled buttons. A card with its
  own action uses a Small Tinted; a screen with no default choice (the draft)
  has no Filled button at all.
- **Gray is the neutral role**, and it is what banking scrap, leaving a run and
  skipping a draft all use — visible, never the easiest thing to press.
- **Destructive is red and last.**
- **A chip is a label, never a border.** Rarity is a chip and a dot; it never
  becomes a bigger card or an outline.
- **Art slots are captures.** A grey box with a glyph is not a placeholder we
  ship; `shots/` already produces the captures the kit calls for.
- **The logotype is sized to its column, never to a px** (2026-09-20).
  `--logo` is a CAP the mark takes only where there is room. Pinned at 62 px
  the typed mark overflowed the start menu's own inset on every phone under
  393 — 341 px of BREAKOUT into a 335 px column at 375 — and the stills never
  caught it, because the harness photographs at 430 where it fits.
  `LOGO_FITS` in `scripts/shots.mjs` measures it at 320, 375, 393 and 430.
- **…and it is a DRAWING, not text** (2026-09-23). Typed in the platform's
  stack it was a different logo on every device — SF Pro Black on an iPhone,
  Roboto Black on Android, Segoe UI Black on Windows, and on a Linux desktop
  Liberation Sans Bold, an Arial clone at 700 standing in for the 900 asked
  for (measured through the DevTools protocol). It is Inter Black's outlines
  now — the face the Figma frames were drawn in, OFL, so its glyphs may be
  used as artwork, which SF Pro's licence does not allow off Apple's
  platforms — laid out by `npm run logo` into `kit/wordmark.ts` and drawn as
  an inline SVG (`role="img"`, *Zombie Breakout*): the same picture
  everywhere, nothing to load, the eyes seated in the O by the generator
  rather than measured at run time, and it scales to its column rather than
  needing the `15.5vw` rule the text did.

## The screens

Seventeen between-night and in-night screens, three start screens. Marked
**·** where the design has already settled a fight for us.

### The start

| | Screen | What it is |
|---|---|---|
| S1 | Start — the murk | **the recommended one, and built — and REBUILT 2026-09-23 as the doorway** (Tonight is the home). Eyes in the dark that WATCH you, close in while you wait and are shown by a flickering lamp (the eye field, below); the logotype with the horde's eyes in its O; one line — *Keep the ball in play. Hold the line until morning.*; **Play**, which opens Tonight; a quiet *How to play*. Pressing Play the horde NOTICES YOU — every eye flares, the crowd lunges, the breach line flares — and the screen goes a beat later. **A night waiting** puts where it stands over the logo in the tint (*Halloway Street · board 2 of 6*) and the button reads **Continue**, going straight back into it (the pause sheet or the map). Gone: the place and hours over the logo (a place is Tonight's to choose) and the lifetime best (bests are a place's and a difficulty's) |
| S2 | Start — first launch | the same screen with a thinner, further-off horde and no hot pupil — nothing has noticed you yet — and the line *Drag to move the shield. Tap to serve. Hold the line till dawn.* where the three gestures were a grouped list (they are *How to play*'s sheet now). **Its Play is a ball** (2026-09-23): a player who has never finished a night goes straight into the first board of the first ROUTE open to them — Halloway Street, on Easy — with no Tonight and no loadout; after that board the night goes on as any night does. Not on the free side, whose only place is the Lodge (Tonight says its day's kit first), and not from a URL that shapes the run (`?place=park` is a link to the Park, and lands on Tonight showing it). A newcomer is someone with no night finished and none waiting |
| S3 | Start — the paddle serves | no button: the paddle sits at the thumb line with a ball on it and dragging starts the game. **Deliberately not built** — kept for a playtest, since it is the only one that can leave a player with nothing to press |

### Inside a night

All eight are **built** (P5, 2026-09-15; W4 for the ball on 2026-09-16).

| | Screen | Its state |
|---|---|---|
| W3 | Loadout | **built.** Four slots as a grouped list, the choice on the right. **The SURVIVOR slot leads (2026-09-17)**, shown never hidden, the perk slot's rule. It opens W4's sheet whenever the TABLE has more than one row — not once more than one is EARNED, which is what it asked until 2026-09-18, when the test was still the one written for a table of one. A sheet with one row owned does not lie: it shows the rest locked with the way in, exactly as the ball's does with the Lantern, and it is where a player finds out another survivor exists. **The shield slot is live (2026-09-15; the code's paddle row, the player's *Shield*) and the ball slot with it (2026-09-16):** Navigation rows naming the row held, each opening W4's sheet; the choice is the run's for tonight and the profile's after. The perk slot is empty and SHOWN — the same rule the hour bands follow, because a slot that appears the week its first row ships teaches nothing. Titled *Loadout*, backs to *Tonight*, and repeats nothing Tonight said — the ROUTE CARD went on 2026-09-18 for exactly that, and with it 151 px of a screen whose own primary would not fit (at 375 × 667 the body ran 78 px over). The slots and the button now, and it fits every phone the kit is drawn for. **It also opens on the road (2026-09-17)** off the map's *Loadout* row, backing to *The Night* with the perk slot naming what is held and the survivor slot flat — a night is walked as one survivor, and the row SAYS so where the finger lands, because a row that loses its chevron between two that keep theirs reads as broken rather than as a rule — ending in *Done*: what is chosen there is the next board's | **The survivor slot is live (2026-09-18):** a Navigation row opening W4's sheet with the three rows as tiles, each drawn as itself
| W4 | Choose a ball | a material sheet, six tiles in five states. **Built for the SHIELD (2026-09-15) and for the BALL (2026-09-16)** — `choosePaddle` and `chooseBall`, five tiles two across in the kit's states, each drawn as itself — a shield from its row's two colours and at its row's width (`.ld-shield`), a ball, a drop and a survivor as PHOTOGRAPHS (see *What gets PHOTOGRAPHED, and what stays CSS*) — the way in written under a locked one (the feat, the price, or *Found on the road*). The sheet's sixth tile, the *Unknown ball*, is the hidden Lantern: the kit's question mark with the feat and its progress under it until three dawns reveal it — and a seventh since 2026-09-20, the Wildfire, behind four hundred put down. **Ten tiles since 2026-09-21:** the Arc (priced), the Comet (a find), the Rift (a feat in the open, forty boards) and a third question mark, the Void, behind ten nights ended — the one feat written against losing, so a player on a losing streak finds a row rather than a wall. Of the sheet's rows, Scatter was not taken and Ember's trade changed from a shorter glow to pace (`docs/brief.md`) |
| W5 | The Night | **built 2026-09-15, and the hard road landed 2026-09-18.** The run map: an inline nav bar naming the night — *Halloway Street · Medium*, with *Tonight* on the left and the hour on the right — a *Loadout* row at the foot naming what the next board is played with, the sky clock as a hairline progress on the PLACE's own hours, nodes as circles, the road taken in amber. **THE MAP HAS TWO COLOURS NOW.** The tint is the road taken, as it always was; RED is the hard road — the game's danger colour everywhere else, spent here on the one thing at a fork that is genuinely dangerous — drawn as a ring on the node, a label that is always shown, and a dashed road into it. Three cues for one fact, because this is the one tap on the map that can end a night. A SPECIAL wears a violet mark in the node's corner: the preview says which, this only says "look". The **place band** in the gutter is gone with the seeded route — a night is one place, and the nav bar says it rather than the gutter repeating it seven times. **THE FIELD FITS THE SCREEN (2026-09-20)**, since a night is as deep as its place says and the Park is eight layers: the drawing states its height at one authored pitch and scales whole where there is less room, so a route is never scrolled and never squeezes the sky clock or the Loadout row off the phone. See below — the lines not matching the choices turned out to be the graph's fault, not the drawing's |
| W6 | Node preview | **built** as a sheet over the map — grabber, the place and hour, the horde line, threat pips, what it pays, the road not taken, *Walk this road* and a plain *Back to the map*. The "capture" is the map, and the live board under it. **A board's hazard is said here first (2026-09-16):** *The street* row carries the layout's line ("A wreck blocks the middle of the street."), and a broken cordon wears the danger chip (*Open*) — a hole the ball dies through has to be a choice, never an ambush. **THE HARD ROAD LEADS (2026-09-18):** its chip outranks what it pays, and the first row of the group is *The hard road* — far more of them, for 1.5× the score and 40 scrap on clearing it — because a fork is only a decision if the price and the pay are both on screen. A SPECIAL is a row of its own in its own words, so the light changing is never a surprise. The road not taken shows the other road's counts beside it, and a hard road there is titled *… · the hard road* with a danger chip |
| W7 | Take one | **built, and THE CARD IS THE ACTION since 2026-09-21.** Three cards, each a button the whole of: a tap anywhere on one takes it — it lifts, the other two fall back at 30 %, and the run walks on after the beat (at once under reduced motion). It carried a Small Tinted *Take* in its header until then, a two-step on a target a few millimetres wide beside the thing being chosen. The subtitle says so (*Tap a card. It lasts until dawn.*), the card presses in under the thumb and takes the keyboard focus ring, and its cue is the equip's, the shell's tap kept off it. A Gray *Skip* banks scrap from the foot, and there is no Filled button anywhere on it. **The card's anatomy (2026-09-16):** it leads with the perk's FOOTPRINT glyph — teal shield, white ball, violet night diamond — and a Scarce or Prized row carries its tier as a chip (violet, gold); a common carries no label, because "Common" on two of three cards is noise. The tier chip is not the old *Perk* chip come back: that one said the same thing on every card, this one says a different thing on some |
| W8 | The find | **built**: the halo (two soft rings at 6 % and 14 %, no effects), the pay-out, and the drop to carry — each drop drawn AS ITSELF (`dropArt`: the cluster, the lance, the canister, the same silhouettes the street shows — PHOTOGRAPHED since 2026-09-18, in the balls' own frame and the balls' own material). The permanent ITEM half waits on P6's profile to remember one and P9's rows to be one |
| W9 | Paused | **built.** The board stays visible through the material. Resume (Filled) · Leave for now (Gray) · Give up the night (Destructive), with a footnote saying what each costs. **Reached by tapping the top edge — there is no pause button**, and the button is gone from the HUD; **since 2026-09-22 a three-bar glyph top right, where the hour was, labels the gesture** — a real button doing what the edge does, because tappable chrome nobody can see is the visible-chrome rule broken the other way round. **The design's Leave/Abandon pair landed 2026-09-17** as *Leave for now* — the night waits, exactly here, on Tonight — and *Give up the night*, which asks first (the one confirm sheet in the game: what stays, what goes, Destructive over Gray) because it ends the night's score and perks. The three switches wait on something to switch |
| W10 | Overrun | **built.** The loss, on the live street it happened on. Red exactly twice. What you KEEP comes before what you lost. The eyebrow names the campaign — *Halloway Street · Hard* — and the foot is pinned: **Try again** (2026-09-18: the same place at the same difficulty, because that is the thing you set out to beat; it said *Walk it again* while there was an attempt to spend) over a plain *Home*, and both lead through Tonight |
| W11 | Dawn | **built** — and since 2026-09-24, where the next place is open at this difficulty, its foot is *Walk on to the Park* over a plain *Go home and bank it*, the ledger headed *What you carry*, and one footnote saying what walking on risks. The win, on the live morning. Score and stars on the image, then **OPENED** — the one moment progress is visible, so it is a list and not a footnote: the next place on the map, the next difficulty where you are, each with a New chip (2026-09-18) — then the two lists that are memory, and the same pinned foot as W10 (*Play it again*). **The day breaks behind it (2026-09-17):** the clock sweeps to full morning in real time under the scrim (`render.ceremony.dawn`) — lamps dying, shadows softening — and the card lands as a ceremony: eyebrow, *Dawn*, the score counted up from zero, the stars, *Your best night.* when it is, then the two lists |
| W3b | Pack | **built 2026-09-24** (`packSheet`). A sheet over the loadout, before the night begins and never after: every ball row that is yours, how many the stash holds, and a Stepper for how many go in, up to four of any mix, the count *n of 4* beside the title. What is packed is reserved, not spent — spent is a board played on it — and one footnote says where more are bought. The loadout's rows under it are *Pack* and *First board*; on the road, *Pack · what is left of it* and *Next board*. |
| W4b | Ball for the next board | **built 2026-09-24** (`chooseBall`, `packTiles`). W4's tiles for what can be PLAYED: the Standard (*Never runs out*) and every ball still in the pack (*2 in the pack*), the one picked wearing *Picked* — never *Equipped*, because a ball is never equipped. Opened from the loadout's board row and from W6's new *Ball* row, where it is picked knowing what walks in. |
| W6b | The fallen, on W6 | **built 2026-09-24.** On the layer where a lost night's bearer walks, the preview leads with *Your fallen Keeper* and what they carry (*Frost ×2 · 60 scrap*), a *Fallen* chip, and the map names that layer *Your fallen* whatever else it names. Tonight's card for that place says so where its rule was. |
| W8b | The trader | **built 2026-09-24** (`theTrader`). W8's halo and shape: the night's own scrap as the title, a row a ware — balls for the pack drawn as themselves, two lit pips, a drop drawn as itself — each with a small Tinted price or why it cannot be bought (*Bought*, *40 short*, *The shield is whole*), and *Walk on* at the foot. Nothing is owed for leaving empty-handed. |

### Between nights — these four carry the tab bar

Built in P7 (2026-09-15) except the two noted.

| | Screen | Its state |
|---|---|---|
| W2 | Tonight | **built 2026-09-15 — and on Hard, once Hard is beaten there, the note row under the difficulty is DREAD: its rung, its words and a Stepper, in the note's own row so Play never moves (2026-09-24); a card whose place holds your fallen says so where its rule was — made THE LEVEL SELECT on 2026-09-18, and made A DECK on 2026-09-23** (`tonight.ts`). Home as a Today page: scrap in the nav bar, then **the places as a deck** — a Poster per place in `placeOrder` (the free game first) and ONE *Still to come* card for the places not built (three dark cards at the end of a deck were three swipes of nothing), with dots under it — then **the dock**, then *Today*, the day's three contracts (the full game's). Each card is the place's PHOTOGRAPH in play (`npm run studio`, `CONFIG.studio.place`): the night's shape as the eyebrow (*6 boards · 22:00–08:00*, *Endless*), the name with a chevron — a tap opens the place's page (W19) — the corner a chip on material (the three pips, gold where beaten; *New* in the tint on a place open and never played, once the player has played anything; *Daily* on a siege; *Locked* or *Full game* with a padlock), and at the foot the place's ONE RULE (three lines at most) over a fact: the difficulty the card would open on and *not yet beaten*, its best, or — gold — *Beaten on Medium · best 14,600*; a siege's is today's best and wave. **THE LODGE'S FOOT IS ITS DAY** (2026-09-24), once the player has run it and the standings answer: three places in place of the rule — the top three before you are on today's; on it, the leader, the place just above you and *You* — over one line, the news first: *Down 2 places since your run* in the tint, else *564 behind Rust Owl 77* (*Level with …* on a tie), *First, ahead by 680* in gold, and before you are on it *Yesterday you finished #4 of 38* or *39 on today's standings · 16 h left*; an empty day is the line *No runs yet today. The first run tops it.* A first look keeps the rule, which says what the place is. **UNDER THE DOCK, the Lodge's is YESTERDAY'S STANDINGS**, final — the top three, your place under a gap when lower, *38 on the standings. Final.*, *See all* opening the whole day on Yesterday — where every other card has *Today*'s dailies, because half the daily pool (a dawn, a nest, boards survived, a board with none through) is nothing the Lodge can move; they still count there and are a tab away. A day's winners are on everyone's Tonight all the next day. The space under the dock never gets shorter as the deck is swiped. **THE CARD THAT COMES TO REST IN THE MIDDLE IS THE CHOICE.** It re-dresses the board behind the page and remembers the choice WITHOUT A REDRAW, so the page's scroll, the deck and the thumb stay where they were (the shelf it replaced redrew the page to its top on every pick, with the chosen card scrolled out of view — and began at y 995 on a 393 × 852 whose tab bar is at 803, below the fold on every phone). A shut card is looked at, never chosen. **The dock acts on the card in the middle**, in three rows of fixed height so Play never moves as the deck is swiped: a route's difficulty Segmented with its sentence right under it (what the chosen one asks, and the way into the next one shut — it was 500 px from its control when it sat under the hero), then a full-width Filled *Play*; a siege's day's kit as three cells the Segmented's height (the survivor, the ball, the shield, portraits and names) with *The same three for everyone today. A new kit at midnight.*; a shut place's way in over a Tinted *Go to Halloway Street* that brings the prerequisite into the middle; a place in the full game over a Tinted *Unlock the full game*; the *Still to come* card over a disabled *Coming soon*. The card's height is what the screen leaves once the dock, the dots and a glimpse of Today are on it: 477 on a 393 × 852 (467 with a home indicator), 300 on an SE, capped at 560. **A place just opened is brought into the middle once**, a beat after Tonight arrives, the night that opened it having said so. **With a night waiting** the deck is that night's one card, still — eyebrow *Unfinished* in the tint, the line where it stands (*Paused on board 4 of 6 · Cache · 04:00*), the fact its score and lives — over the difficulty shown DISABLED with the reason, a Filled *Continue* and a Destructive *Give up the night* behind W9's confirm, because one run at a time. What went with the rebuild: the hero WINDOW onto the live board (it could only ever show one place, and that place empty — a board under a screen does not tick and its chrome hides), the difficulty on a material strip over the picture, *About this place* (the card is the button), the place's silhouette on the card (it is on Places and the map). The page's ground is the live street under the 0.82 scrim, like every tab's, and it is the place in the middle of the deck — changing place by a half-second DISSOLVE as a card comes to rest, never a cut (`render/dissolve.ts`) |
| W12 | Collection | **built, and rebuilt as SHELVES (2026-09-17).** The collector's number is what is yours over what there is — shields, balls and survivors — with a hairline of it and, beside it, how many difficulties you have beaten of how many there are (it was the hour cards until 2026-09-18, and they alone read "1 of 1" when the collection was five things). Then the SURVIVOR as a row with their art, then a Shelf per table under a header carrying the count earned and *See all* — Shields, Balls, Perks — and rows to Places, The horde and Drops. **A tile OPENS ITS PAGE**; equipping and buying moved onto the page's one button, because a shelf you can only look at is what makes a collection feel like one. A segmented control showing one shelf of three was the shape before. **The Perks shelf teaches the draft's odds (2026-09-16):** each tile's art is the row's footprint glyph and its note is the tier said plainly — *Offered often* / *Offered rarely* (violet) / *Almost never offered* (gold) |
| W13b | The pack | **built 2026-09-24** (`packPage`), off a row under the survivor on the Collection hub: the pack worn as the hero (its slot count, large — no portrait yet), the three tiers as rows with *Worn*, *Wear*, a price or a feat's progress, and the stash under them, each ball opening its page. Balls are packed on the loadout, not here. |
| W13 | An item | **built (2026-09-17), for every table** — **and a SURVIVOR'S page is a CHARACTER SHEET with a LIVE HERO (2026-09-24, `render/hero.ts`)**: the plate is the rig itself drawn live into a canvas — the row in the look it wears, the pack on its back, the shield in hand, the ball held up — over the portrait, which shows until the first frame lands; under it *Standing in*, a Slots strip of the shield (its mark in the corner), the pack (its size) and the pack's slots with what is packed, each a way to its page; then what they bring, looks, the record as three numerals (nights, dawns, best) over the rest, contracts, the roster. **And the PACK's page is the INVENTORY**: the tier photographed, *In the pack* as slots, the stash as rows with a Stepper each (packing is done here as well as on W3b, one drawing), the fallen's rule as a footnote, and the tiers with their portraits — a pack on the road is shown packed and not repacked. and since 2026-09-24 a shield or ball that is yours carries its MARKS as a ladder (*Taken*, a price, *n boards to go*, *After the last*), a shield lost to the fallen says *With your fallen* or *Lost* in its eyebrow and chip with a Filled *Replace · N* where its Equip was, and bare hands draw two palms on the plate — and since 2026-09-24 a ball that is yours says how many are in the stash in its eyebrow and buys a lot at a time (*Buy 1 · 45*, *Buy 5 · 225*, no sheet first: small change, and the count moving is the confirmation), and a shield or a survivor that is yours carries its LOOKS — *As issued* and each outfit or paint as a swatch of its colours with *Wear*, a price or *Worn*: a ball, a shield, a perk, the survivor. The design's rhythm, kept: the row as itself on a card with its state chip; the name; one tinted line saying where it stands with you (*Ball · Equipped*, or the way in for a locked row: *Ball · 500 scrap*); its line; WHAT CHANGES against the baseline (Standard, the Cordon) as PAIRED BARS — the row's in its own colour over the baseline's in grey, the delta in quiet ink, **never green or red, because every row is a sidegrade and a coloured delta would argue with the game**; what it DOES as rows (chill, plough, hold, hurt, shove); YOUR RECORD with it — boards and cleared, put down, hits, lost or through, points — tallied per board off the row the board was held on (`meta/record.ts`), since a night can swap rows; the way in, as a feat with its progress; and ONE action pinned above the tab bar — *Equip*, *Buy · ⬡ 500*, or a Gray disabled reason. **BUYING ASKS FIRST (2026-09-21):** *Buy* opens a SHEET — the row, its price, *You have* and *After*, a Filled *Buy for ⬡ 500* and a Gray *Not now* — and the page redraws with its *Yours* chip and an *Equip* foot while the nav bar's balance rolls down; a price the player cannot meet reads *⬡ 500 · 280 more* with a footnote naming where the rest would come from (`nearestPay`: scrap waiting on Contracts, else the contract or daily furthest along). A hidden row is the question mark and the feat, nothing revealed. A change here redraws the whole stack under it (`Shell.rebuild`), so backing out never shows yesterday. A perk's page says what it writes in words, where you see it, the odds, and the nights it was held; the survivor's, what they bring, their nights, and the roster once there is one |
| W22 | Drops | **built (2026-09-17)**, off the collection: the three drops drawn as themselves with how many of each you have caught, and how a drop shows on the ball and the bearer. **Photographed since 2026-09-18** — the CSS had the silhouette right, which is the information; the picture adds the finish, which is the ball's own |
| W23 | A survivor | **built (2026-09-17)** in W13's shape, for the one row there is: *The Sentry*, who brings nothing but nerve and says so. The table (`CONFIG.survivors`) is what makes a second character a row: name, line, cloth the rig wears, and an ability the page already knows how to read. Equipping is the next night's; a night is walked as one survivor | **Three rows (2026-09-18):** the Keeper's page says the dive's reach and its price; the Relief's lists THE WATCHES IT CAN TAKE — a row per place, the bands cleared by hand, dim where none is — and the map's preview (W6) says who will hold each road. **The art is a PORTRAIT (2026-09-18)**, shot in the studio like the horde's and standing in all five places a survivor is drawn — the loadout's slot, the collection's row, W4's tiles, this page's hero and its roster. It replaced four boxes of CSS with a variant per row, which was a fair silhouette, a poor survivor, and one more stylesheet to teach every new row by hand. The camera did not move for them: the lens is at the near end, so a body walking toward it is met face-on and the bearer braced against it shows his BACK — the only side of a survivor a player has ever seen, and the side every row's identity was drawn onto. The shield is not in the picture (it is `CONFIG.paddles`, a row with art of its own, and the same Cordon three times would be the one thing these three had in common)
| W14 | The horde | **built, and rebuilt 2026-09-17** as a place to learn. The roster leads — every body as itself (`bodyArt`), its place in the crowd, its hits and its points, each opening a page — under a count of kinds met; then *How the horde works*, the four rules of the crowd (no formation, the mass, the commit, the line). A hidden body not yet met is tertiary text with a hint, never a dashed box. **W14b, a body's page,** is W13's rhythm: how it MOVES against the walker as paired bars (pace, hits, weight, size, how much it comes for you, how far it wanders), how to spot it and what to do in the row's own words, WHAT WORKS AGAINST IT as rows that open the ball, shield or drop named (`ZombieDef.counters`), and your record. The words live on the row (`name`, `role`, `line`, `tell`, `counter`, `counters`), so a new body is a row and its page is free. **The art is a PHOTOGRAPH (2026-09-18):** the row shot in the game's own renderer (`src/studio/`, `npm run studio`), mid-stride with its eyes lit, on a stand in its hit-ring colour — one frame for the whole table, so the brute reads a head taller than the walker exactly as its page claims. One master per row serves the 30 px icon and the 148 px hero. It replaced six CSS boxes standing in for the rig |
| W15 | Contracts | **built, and made a HUB on 2026-09-21.** Reminders-style rows — a check circle, the task, the pay in the tint as *+60*, a progress line, a tinted *Take 60* once done, a *Paid* chip after — in sections: **Today** (the three dailies, a *Day 4* chip on the header, gold once today is kept, the first Take carrying the streak bonus as *Take 25 +15*), **Ready to take** (every standing contract done and unpaid, lifted to the top because it is a thing to do), then the open contracts BY GROUP — *The night*, *The horde*, one section per open place, *Your kit*, *The collection* — each showing the next step of its chains only; **Rows to earn** (the feat of every locked row as a task with no pay and a chevron, opening the row's page; a hidden row named by its table alone); and the paid ones behind one *Paid · 12* row. A contract's row also appears on the page of the place or row it is written against (W19 *Contracts here*, W13 *Contracts with it*). Progress is derived off the profile's counters |
| W16 | Daily results | your rank as one big number, the field as a histogram with a single tinted bar, the three around you. **Built as the STANDINGS (2026-09-23)**, for the Last Lodge's day, once there was a server to rank against: the ending's *Your place today* (#35 of 49, and how many places the run moved you), the Lodge's card on Tonight (your place, or before you have played how many are on the day and what tops it), the Lodge's page (*Today's standings*: the top five, a gap, you and a neighbour either side, how many are on it and when the day ends, your name), and a page of its own behind *See all* — *Today* · *Yesterday*, your place and your best as two tiles (the place a button to your row), the day a hundred deep with your row lifted, a name tapped to report it. The histogram was not built: a list with your row in it says the same to a player and a histogram needs a field of hundreds to be anything |
| W17 | Stats | **built, and rebuilt as a page off Settings (2026-09-17).** Four tiles (Nights · Best night · Boards · Perfect boards, the verdict's own words under the last), then YOUR NIGHTS — the last twenty scored as a spark of bars, the best lit amber — THE HORDE LEDGER (the lifetime count over one proportional bar split by kind in the kinds' ring colours, the legend wearing the same colour as its segment), the drops caught drawn as themselves (`dropArt`), the one chart that teaches (overruns by band), THE NIGHT DIAL — the run's ten hours as an arc, dusk left and morning right, each band lit once played, the deepest hour sitting in the middle like a watch face (it replaced a three-row list that said the same without once looking like a night) — and the long haul (board time, days showed up, surviving since, hits, balls lost, nests). New profile counters behind it (kills and drops by kind, perfect boards, hits, balls lost, ticks, the last twenty scores, days and first day), all salvage-safe: a keyed table is rebuilt from today's keys, and an old save's split "counts from your next night on" rather than lying with a bar that does not add up |
| W21 | Settings | **built (2026-09-17), carrying the game's switches (2026-09-18), and made A ROUTER on 2026-09-21.** The fourth tab, and nothing but four navigation rows in two groups: **The game** — *Game*, *How to play* — and **You** — *Account*, *Stats*. It had the five switches sitting on top of those rows, which is five section headers, five footnotes and two rows on one scroller: a settings page nobody can scan. Every control lives on the page it belongs to now, and the split is the honest one, two pages about the game and two about the player. **W21a · Game** is the switches as they were: *Play* (the two Toggle rows), then a Segmented each for *Drag*, *Frame rate* and *Quality* with one caption under each, every one applied live the moment it is thrown (`meta/settings.ts`, `zb.settings`, salvaged like the profile). A switch thrown on it rebuilds the STACK rather than the tab (`onSettings`' second argument, `onProfile`'s rule applied to the other record) — redrawing the tab unwinds the page out from under the thumb that threw it. **W21b · Account** is what the save holds and how to put it down: four tiles (*Nights*, *Collected*, *Scrap*, *Beaten*), the footnote saying where progress lives, and one Destructive *Start over* behind a sheet in the give-up sheet's shape — what goes (red *Gone*) and what stays (*Kept*), a Destructive button naming the act and a Gray *Keep my progress*. **W21c · Sound** (2026-09-21, the fifth row on the hub, under *The game*): a level per bus — *Music*, *Effects*, *The street*, *Interface* — each a Segmented *Off* · *Quiet* · *Normal* · *Loud* (`CONFIG.audio.mix.levels` holds the gain behind each name), one Toggle under Music (*On the road*: plays under a live board, quieter and ducked, or waits for between boards), and a footnote naming the track playing. It replaced a three-way *Sound* Segmented on the Game page the day the music arrived. No dead toggles anywhere: a switch is here because the loop, the stage or the input reads it |
| W18 | Collection — Places | **built**, and given its marks 2026-09-20. A list, not a grid: each built place leads with its SILHOUETTE — the route as a glyph (`routeMark`), which no two places may share — then its name, the one rule, a pip per difficulty beaten; a locked one says what opens it — *Beat Halloway Street on Easy to open*. All five places are on it; the three still to come are `CONFIG.night.coming`, locked rows naming the place they stand behind, with an empty slot where the mark would be |
| W19 | A place | **built**, rebuilt 2026-09-18, and REBUILT AGAIN 2026-09-20 as the place's own reference (`place.ts`), reachable from Places and from Tonight's card (a tap on the card in the middle of the deck). Its hero is THE ROUTE DRAWN AS AN ITINERARY — the map's own drawing (`route.ts`) with no "here" on it: every level full, the hours down the left, the type under each node, the hard road ringed red with its dashed road in, a special's mark, Dawn in gold — with the player's record laid over it: a level held by hand at the difficulty shown wears the tint ring, a level that has ended nights carries a red count down the right. A Segmented above it picks the difficulty shown (a shut one disabled); every level is tappable and opens a LEVEL SHEET in W6's shape (`level.ts`): the hard road's price, the special, the threat pips, what walks in, the lane, what it pays, then *Held by hand* at which difficulties and *Nights ended here*, and the other road at its fork. Under it **Your record here** — four tiles off the place's own record (`stats.places`): nights and dawns, best night and on which difficulty, boards a night, put down and got through — then **How hard** (each difficulty's line or *Beaten*, its best, how many levels held by hand, a shut one's way in), **The place** (the story, the horde it brings in words off its row, the lane's line, the night's clock), **The chain** (what opens it, what beating it opens), and one button: *Play here* from the collection (sets the picker, lands on Tonight) or *Play* from the card (straight into the loadout at the difficulty shown). A live window onto the place was not taken — the board under the tabs is dressed for the CHOSEN run, so the Park's page over a Street run would show the street; the place's photograph is its card's on Tonight, and this page's picture is the route, which a card cannot show |
| W20 | Practice | **GONE (2026-09-18).** It was the only place a player could pick a level, and it existed because the route was drawn from the date: choosing where to play had to be unscored or the daily was not a contest. Tonight is the level select now, every night is worth playing, and what stops the easiest place being a scrap farm is a RATE rather than an attempt limit (`night.pay.repeat`). Its row on the collection went with it |

### The free game, and the siege (2026-09-22)

Nothing new in the kit; every one of these is a state of a screen above.

| | Screen | Its state |
|---|---|---|
| W2 | Tonight, on a siege | the Lodge's card on the deck: eyebrow *Endless*, a *Daily* chip, the fact today's best — or *Best ever 4,120 · not yet played today*, or *Not yet played* — and in the dock, where a route's difficulty sits, **today's kit** as three cells (the survivor, the ball and the shield, nobody's choice) with *The same three for everyone today. A new kit at midnight.* The deck leads with the Lodge (`placeOrder`: the free places first, then the table's); on the free side the Street and the Park are shut cards wearing *Full game*, and the dock under them is *Unlock the full game* |
| W3 | Loadout, on a siege | the three slots as VALUE rows under *Today's kit* — no chevron, no sheet, no perk row — and the same footnote. The collection's pages read `equippedRows`: while a siege waits, a shelf calls the PROFILE's rows equipped, since the run's are the day's |
| W9 | Paused, on a siege | *Leave for now* is *End the run* (Destructive, behind the confirm): a siege is never left for later. The give-up sheet says where it stands — *Illuminati · Endless · Wave 14*, and the score as the sim holds it, *Banked as it stands* |
| W10 | Overrun, on a siege | *Score* with *Your best today.* / *Your best ever.*, *Reached · Wave 27*, *Put down*, *Scrap banked* (the waves' pay in the ledger's line), then **The day** — *Best today*, *Runs today*, *Best ever*. *Try again* is the same siege, the next kit at midnight |
| W19 | A place, for a siege | no itinerary and no level sheet (one node at one hour is not a route, and a sheet off wave 0 says nothing true about the climb): **the climb** in four plain rows off the law instead — the waves, a surge, a rest, the score — no difficulty picker, and the record tiles read TODAY's record only while the day is (`Profile.siege.day`): *Runs* with today's count and deepest wave, *Best run* ever, *Best today*, *Put down* |
| HUD | the rail | a *Wave 6* card as each wave's first body walks on, from the second wave; *Shield restored* on a rest. The hairline is off, since there is no total; the board card at the opening says *Endless* under the name |
| W12 | Collection, locked | the real shelves — every tile in its state, the equipped ones marked as nothing (`equipped: null`) — under a GATE card: *The full game · The collection*, the line, and *About the full game* (the unlock sheet). What is banked toward it is on the card, since scrap keeps counting on the free side; the nav bar's scrap action is off (it went to the collection, where nothing can be bought) |
| W15 | Contracts, locked | the same gate over the chain heads as dim rows, so a free player reads what a contract is without one to take; the dailies are not drawn (`dailiesReady` answers none), because on the free side they would pay toward nothing |
| W24 | The full game | a SHEET (`fullgame.ts`): *One purchase. Everything below, for good.* — three rows (the places, at how many difficulties; the collection, by count; the contracts and the dailies) — a footnote that scrap and records come with you — and either a Filled *Unlock the full game · price* over *Restore a purchase* (a store with a price) or *Coming to the App Store and Google Play.* (the web), and a Gray *Not now*. Reached from every gate, every place card wearing *Full game* on Tonight and the dock under it, and Account |
| W21b | Account | a row, *The full game*, saying *Yours* or *Not yet*, opening the sheet; Start over's sheet lists the purchase under *Kept*. **THE STANDINGS (2026-09-23)**, apart from what the save holds because Start over keeps them: *Your name* (the name sheet), a Toggle *Post my Lodge runs*, a footnote that the standings keep a name and Lodge runs and nothing else, and a Destructive *Leave the standings* behind a sheet in Start over's manners — the name and runs *Gone*, posting *Off*, progress *Kept* |

`?free` boots the whole of it on the dev server, and `npm run shots` keeps
a still of each (`free-*`).

## The eye field — the one piece of real art in the shell

S1/S2's background, and cheap: nothing but pairs of red eyes, the blurred
bodies behind the nearer ones, two lamp pools and a flicker. Static geometry,
animated by `translate`, `scale` and `opacity`, plus one `filter` on one
element for the moment it notices you. REBUILT 2026-09-23 (`murk.ts`): it
had been a field in the top 40 % of an 852 frame that drifted two pixels and
blinked — beautiful up close, wallpaper at a glance, too small to read on a
phone, and the same 24 pairs spread across a desktop.

| Layer | Pairs per 393 px | Eye | Band (of the room) | Body | What it does |
|---|---|---|---|---|---|
| Horizon | 16 | 1.3–1.7 px | 6–30 % | none | depth: specks too far to resolve, one soft shadow, dimmed |
| Far | 10 | 1.9–2.4 px | 20–50 % | 14–18 px at 16–24 % | the crowd behind the crowd |
| Mid | 6 | 3–3.8 px | 44–72 % | 30–38 px at 30–40 % | the crowd. **One bodied pair per screen is CLOSED** — a slit, and that single detail is what makes every other pair read as an eye |
| Near | 3.5 | 5.4–7 px | 72–95 % | 56–66 px at 50–60 % | the threat. A 42 %-size pale pupil on the largest so it reads hot |

**THE ROOM** is everything above the title's own block (`--foot`, 420 with
the safe area), so the field fills it on any screen, and a wider screen is a
wider crowd (pairs per 393 px, capped). Night one is its own row — horizon,
far and a sparse mid, no near layer and no hot pupil — because a thinner crowd
is a crowd standing further off, not a scaled copy.

It is ALIVE:
- **They watch you.** Every pair nearer than the horizon turns toward the
  finger or the cursor, nearer ones further (up to 10 px); the one pupil
  looks too. With no hand on the screen they look down, at the line.
- **They close in while you wait**: each layer comes forward from the
  vanishing point over 48 s — the near ones by a quarter — and stays there,
  sinking into the scrim behind the title.
- **A lamp flickers**, twice in a 21 s cycle, the first about five seconds
  in: the two pools catch and the fog low in the room lights, and the bodies
  — revealed on the same clock — stand against it as silhouettes. For a beat
  you see how many there are.
- **Pressing Play, they notice**: every eye flares, the crowd lunges, the
  breach line flares, and the screen goes 380 ms later (the fullscreen
  request is made in the tap itself).
- Each pair drifts on its own 6–14 s with a negative delay and blinks for
  120 ms of every 8 s; the field fades up back to front. Reduced motion keeps
  the field and the fade and drops the rest.

And its rules: **seeded by the date**, so everyone opens the app to the same
crowd. **Never over type:** the scrim takes the room's foot into black behind
the title, and the nearest band ends above it. **One red only** (`--eye`, the
game's own eye colour; the pale pupil is a highlight, never a second hue —
amber belongs to the lamps, the flicker and the UI). Not taken: device-tilt
parallax (iOS asks permission for it, and a menu is the wrong place to ask),
the real street behind the eyes (the dark IS the idea, and this is the one
screen where the renderer rests), a status line of what is waiting (Tonight
carries it — the tab's dot, the Today section).

## What building the night's screens taught

Four things the frames could not have told us, all found in a PNG rather than
a test (`npm run shots`, one case per screen).

- **An art slot wants the live board, not a capture.** W6, W10 and W11 all ask
  for "the place as a capture". They sit on the renderer instead, through a
  scrim — W10 on the street that overran you and W11 on the morning you
  reached. A stored PNG would be a worse picture of the same thing and a row
  in `ASSETS.md`. What it costs is a darker scrim than Apple's, which the
  table above already predicted: our imagery is night, and at dawn it is the
  brightest thing the game draws.
- **…but a ROW's art is a capture, on purpose** (2026-09-18). The rule above is
  about a PLACE: a street is live, it is already being drawn, and a still of it
  is strictly less. A row is the other case — a body is not on screen when you
  are reading about it, and drawing one live to fill a 30 px icon would mean a
  renderer inside the shell. So the horde's rows are photographed in the studio
  (`src/studio/`, `npm run studio`, `docs/architecture.md`) and the pictures
  ship: the game's own rig, one frame and one light for the whole table, on
  alpha, with the plate and the stand drawn here from tokens. It cost the six
  CSS boxes that stood in for a body, and it is the first and only thing in
  `ASSETS.md`.
- **The HUD is the board's chrome, so the SHELL has to take it away.** Every
  screen was drawing over a live score, lives and shield. A screen must not
  have to remember to hide them and none of them can be trusted to: the shell
  writes what is on top onto the document (`html[data-screen]`) and one rule
  in `styles.css` reads it.
- **The paddle is the HUD (2026-09-15, the Figma's HUD page) — and the
  paddle is a SHIELD-BEARER (later the same day).** One rule places
  everything: on the paddle if it changes during a rally, in the margin if
  it is only checked between them. The paddle is drawn as a survivor braced
  behind a riot shield, so the readouts live on the kit: the shield pips are
  lit segments of the shield's top rim (two spans, clear of the helmet), the
  blast charges are canisters on the bearer's back, an active's charges are
  the shield's side frames, a drop state is the hue of the lit rim (the same
  colour the ball's glow takes), and a bearer with no pips left sags. THE
  PLAYER'S WORD IS SHIELD: the *Shields* shelf, the *Shield* slot, *Choose a
  shield*, the find's chip, the perks' lines. `paddle` is the sim's word and
  the code's, and never reaches the screen.
  The margin keeps score, the hour at 34 % and a
  1 px hairline of the board's progress across the top edge, and it DIMS to
  30 % while a ball is in flight — out over 120 ms on the serve, back over
  180 ms on the catch. Off it: the best score (the dawn screen is where
  comparing is the point), the board's title (a card in the rail at the
  opening), "N left", the pierce and blast chips, the emoji hearts. No boxes, no borders,
  no fills. Two of the page's proposals were left: H3a, the margin GONE
  mid-rally (a player has to be able to glance at lives), and tap-to-spend a
  BLAST charge (a charge waits by nature; tap stays the serve, and the Net's
  re-serve). What a tap does spend is a paddle's own active when its row has
  one — the Ram's shove — and those charges are the bar's end caps, lit in
  the row's edge colour. The board's name is said when the board is first SEEN, because
  a card fired under Tonight has faded before anyone can read it.
- **THE RAIL: every transient card, under the margin** (2026-09-20,
  `.rail`). It replaced ONE line at 38 % of the screen's height in 26px
  letterspaced caps — across the lane, at the height the ball and the horde
  are, at full opacity while the margin dimmed around it, and one slot deep
  so the newest card wiped whatever was still being read. Measured over
  every level of both places: a hard board raises 8–13 cards and 25–39 % of
  them landed on a card nobody had finished. A card carries its kind as a
  4px DOT (`--danger`, `--state`) rather than as size or weight, the rail is
  three deep, a repeat bumps a COUNT instead of taking a second slot
  (breaches come in bursts), and when a fourth arrives the LOWEST RANK goes
  — never the newest. **It does not dim in flight, and that is the margin's
  rule applied rather than broken:** the margin is reference you check
  between rallies, a card is an event, and an event you cannot read during
  the rally it belongs to is not worth drawing. **The board's card is the
  WIDE one** — the name leading, the place, the special and the watch
  beneath it, wrapping and balanced. It was the other way round until then,
  which set a special's whole sentence as a 26px nowrap headline and ran it
  off both edges. **What no longer gets a card:** the three drop labels (the
  shield's rim takes the drop's colour and the bearer carries the canisters
  — the same argument that took the chips off the margin, applied to the
  text that replaced them), and the two wordings of a lost life, which are
  one *Life lost* card now however it went. **A DROP CAUGHT IS SAID AGAIN**
  (2026-09-20): that cut was right about blast and pierce, which the tray
  now counts, and was never right about MULTI — it is not a held thing at
  all, it happens and it is over, and nothing anywhere said it had. All
  three are carded, quietly and last in rank, and a drop's card leads with
  the drop's own SILHOUETTE in place of the dot, which is the drops' own law.
  **The barricade going down** is carded too — the one hazard event whose
  consequence you cannot see coming, since past it the wall is open and a
  ball leaves through it; `gapCrack` is not, because it fires per plank and
  the planks are the count.
- **THE TRAY: what you HOLD, in the apron under the breach line**
  (2026-09-20, `.tray`). Lives and shield pips left, what you are carrying
  right — a drawn glyph each (`ui/icon.ts`), 13 px, filled rather than
  stroked because a 1 px stroke at that size is under a device pixel on a 1×
  screen. **It is "the paddle is the HUD" followed, not broken:** what is
  DRAWN ON the bearer stays his — the rim's colour, the sag at no pips, the
  canisters on his back as objects — and what came down here is the
  COUNTING, because a count has to be read and the bearer is a poor place to
  read one from (measured at 3× on a phone: a rim pip is 20 × 4 CSS px and a
  canister 3 × 7, on a target that slides across the lane and leans as you
  drag it). The lives left the margin in the same change — 2 × 11 px marks
  at 30 % opacity mid-rally, which is exactly when one goes — so every fact
  has ONE home. **The apron** is the strip below the breach line: 50 CSS px
  on the shortest phone, 68 on a desktop, and the only band on screen never
  played in. A SPENT glyph stays in the row at 16 % rather than vanishing,
  or the row reflows and the readout reads as twitching. **Pierce is the one
  that had no readout anywhere** — it is ARMED when caught and does not open
  until the first contact, and the ball's glow, its only tell, said nothing
  for that whole wait; armed is the lance alone, running is the lance over a
  fuse that empties along a track, because a window whose end you cannot see
  is a window you cannot spend. **Colour:** a life is `--ink` and a pip is
  `--state`. Red was tried and put back — it is the breach line's and the
  walkers' eyes' (the gore went blue-violet in 2026-09-18 for this reason),
  and a row of red hearts sits an inch under the red line. **The right side
  is everything that is ON:** the pierce window, blast charges, an ACTIVE's
  charges when the row has one (the same argument as blast — the shield's
  side frames stay the bearer's, the count is the tray's), and **the
  RELIEF's watch**, which moved here from a line under the hour. Two states,
  not the three wordings it had: lit while the unit drives, dim while you
  do. The live question is only ever "is it driving right now"; the two
  reasons it is not — you took the shield, or it stands down on a level you
  have not held by hand — are the opening card's to say in words, where
  there is time to read one. At its busiest (a Stitched run at five lives,
  four pips, three charges, the Ram and the Relief) the two sides still
  clear each other by 34 px on a 375 px phone, which is what the `tray`
  still is shot at.
- **The margin is TWO ANCHORS.** Score left, the hour right. It was
  score-left / hour-centre / lives-right until the lives went to the tray,
  and a centred hour over an empty right column read as a caption for the
  lane rather than as chrome.
- **Amber means one thing on the map, and "you can go here" is not it.** A
  reachable node was given a tint halo and immediately read as a second "you
  are here". A road you can take now lifts by being at full opacity with a
  plain hairline; the tint is the road walked, and nothing else.
- **A row that selects is not a row that navigates.** The find's three drops
  were Navigation rows, and three chevrons promised three screens. They are a
  Segmented now — the kit already had the component for "three choices, one
  picked", so the fix removed a variant rather than adding one.
- **Chrome outranks content, and says so** (2026-09-16). Content scrolls
  UNDER the tab bar on purpose, which makes the bar's place in the paint
  order load-bearing — so it has to be STATED (`z-index: 1`; the bar is
  `position: absolute` since it floats, 2026-09-23), never inherited from an
  effect. It was inherited: nothing
  but `backdrop-filter` incidentally making a stacking context held the bar
  above the scroll, so anywhere the filter does not run — hardware
  acceleration off, reduced transparency, a browser without it — the bar
  fell back into normal flow and the scrolling text painted over the tabs,
  labels and all. Two halves to the fix, because either alone leaves a way
  through: the bar states its own rank, and `.sh-body` is a stacking
  context of its own (`isolation: isolate`) so nothing a screen stacks
  inside the scroller can climb out over the chrome. And a bar whose blur
  cannot run spends its translucency instead (`--bg-material-opaque`, also
  under `prefers-reduced-transparency`) — frosted glass with nothing
  blurred behind it is not frosted glass, it is 12 % of the text showing
  through.
- **…AND A LAYER CONTAINS ITS OWN PAINT ORDER** (2026-09-18). A rank stated
  inside a screen has to STOP at that screen, and the bar's did not: a
  `.sh-layer` is `position: absolute; z-index: auto` and a `.sh-panel`
  `position: relative; z-index: auto`, so neither made a stacking context
  and the bar's `z-index: 1` resolved all the way up in `.sh-root` —
  painting above every SIBLING layer, the ones pushed on top of it
  included. The loadout pushed over Tonight had Tonight's tab bar drawn
  across *Into the night* on any screen short enough for the button to
  reach the foot (375 × 667). The layer beneath is inert, so the tap still
  landed — a paint bug with the same signature as the one the bar's
  z-index was added to fix, and the exact inverse of *visible chrome is
  tappable chrome*: a bar you can see and cannot press. `.sh-layer` is a
  stacking context of its own now, so the rank means what it says inside
  the panel that declared it and nothing outside.

And two more from the tab screens (P7):

- **A covered layer has to go INERT.** The stack keeps what is underneath in
  the DOM on purpose — that is what lets the map sit behind its own sheet —
  but a button under another screen is still focusable, still in the
  accessibility tree, and still the first thing a selector finds. Two screens
  in a row with a primary called "Into the night" is all it takes, and the
  loadout over Tonight was exactly that.
- **A flex column shrinks its children.** Every page taller than the screen
  compressed into itself instead of scrolling, and the compressed rows sat on
  top of the button underneath them. `.sh-body` is the scroller; a screen's
  own children keep their height.

Three things the kit gained, each because a screen asked and none of them a
new look. A Row's `detail` takes a **Node** as well as a string (the same
courtesy `icon` already extended to the leading slot), which is how threat
draws as five pips. A Section header takes a `danger` **tone**, which is the
second and last red W10 is allowed to spend. And **being tappable and having
a chevron came apart**: a Row is a button whenever it has an action, and
`navigation` is what the chevron means. Tying the two together had put a
chevron on every picker that SELECTS rather than opens — the find's three
drops and the old Practice screen's place list both promised a screen that
was not there. (Tonight's place picker, which replaced that list in
2026-09-18, is a CARD with the whole of it as one target, for the same
reason: it selects, so there is nothing behind it to chevron at.)

## What gets PHOTOGRAPHED, and what stays CSS (2026-09-18)

Four tables have portraits now and two deliberately do not. The test is the
one the studio was built on: **does the drawing lie about the row?**

- **The horde and the survivors are photographed.** Six CSS boxes cannot say
  which of three bodies you are looking at — a rot palette on a posed skeleton
  with its eyes lit, or a braced survivor whose identity is on her back.
- **The balls are photographed**, and they were the clearest case after the
  bodies: the ball tiles drew one radial gradient from the row's two colours, and
  what the rows actually differ in is the FINISH (the Frost is `cut`,
  flat-shaded and faceted; the seam band runs 0 to 0.55) and the GLOW (a halo
  2.0 across on a Bowling, 3.4 on a Lantern, which is that row's whole claim).
  Four of the five were one orb in four hues.
- **The drops are photographed, but they went second and for a second reason.**
  Their CSS already had the SILHOUETTE right, which is the information a drop
  carries — colour alone fails small, fogged and colourblind. What the picture
  adds is only the finish. They went with the balls because the two tables make
  one claim together (`dropFx.halo` is authored UNDER the balls': a pickup
  glows, the ball SHINES), and photographed balls beside drawn drops would have
  broken it on the find screen. What neither can carry is the row's MOTION
  signature — the orbit, the stillness, the heartbeat; that lives in the street.
- **The shields are, since 2026-09-22 — and were NOT before it**, for a
  reason that stopped being true. While a shield was a panel and a rim,
  `.ld-shield` drew every part the rig drew in the row's two colours, scaled
  off the row so a narrower bar was narrower, and CSS was the honest answer.
  A shield is an OBJECT now (`PaddleDef.build`: a barrier in hazard stripes
  with its pips as amber lamps, a length of guardrail, a cargo net, the
  cruiser's door with the glass gone), and CSS drawing seventeen boxes in
  perspective is a second renderer in the shell. So they are shot like
  everything else, in a box of their own (`studio.frame.shield`, one for the
  table so width stays information), ALONE — the bearer is a row of his own
  with art of his own (`PaddleRig.alone`) — and TURNED to face the lens: the
  lens stands where the horde does, so unturned it would take the back, the
  side with the handles on it. The portrait is the face the horde sees; the
  back, which is the side the player knows, is what the build is authored
  for in play.
- **The packs are, since 2026-09-24**, for the shields' reason: a pack is
  an OBJECT the bearer wears (`render.paddle.packs` — a messenger bag, a
  school bag, a frame pack with a bedroll under it), and its page's numeral
  said only how many balls it holds. Shot alone (`PaddleRig.packOnly`) in a
  box of their own (`studio.frame.pack`, sized to the rucksack, so the
  satchel is small in it because a satchel is small), hung where a braced
  bearer would carry them, and UNTURNED — unlike a shield, a pack's outward
  face is the side the player knows, and the lens already takes it. The
  survivors are shot with no pack on, so their portrait is the person and
  not a record of the tier worn the day they were taken.
- **The perks are NOT, categorically.** `perkGlyph` is a FOOTPRINT — three
  glyphs (shield · ball · night) for fifteen rows — and that is the design: the
  surface you will watch it work on. A perk writes six floats. There is no
  object to photograph.

## What the map taught (2026-09-15)

W5 was built and did not read. The complaint was that the lines did not match
up with the roads you could choose, and chasing it produced the most useful
lesson in this file so far.

**IT WAS THE GRAPH, NOT THE DRAWING.** Three forks scattered through five
middle layers put two wide layers next to each other on most seeds, and a wide
layer leading to a wide layer is all-to-all — four roads that cross, drawn as
an X, twice over on a typical night. Curving them, pruning the dead branches
and restyling the live ones were all tried in the head and all of them are
makeup: a real choice at a forked layer whose next layer also forks REQUIRES
the lines to cross. Making a fork a DIAMOND — open from one node, close into
one, wide layers every other layer — removes the crossing at the source.
Twelve roads instead of fourteen and every one of them walkable. The screen
was fixed in `meta/night.ts`.

Five things the picture wanted once the structure was right, and each is a
rule rather than a tweak:

- **Where you are must be the one solid thing.** "Here" and "taken" were both
  a tinted ring on a dark node, so at a glance the road behind you and the
  node under you were the same mark. Here is FILLED now, with the glyph
  knocked out of it, and it is the only filled thing on the screen.
- **Scale is distance.** Full size where you stand and on the roads out of it;
  receding either way. Hierarchy and a depth metaphor in one move — and the
  label does not shrink with its node, because a receding node is depth and a
  shrinking caption is just small type.
- **A label only where you can act.** Seven of them, with *Horde*, *Cache* and
  *Shelter* each appearing twice, read as noise down a column; the glyph is
  the label anyway. Where you stand, the two roads out, and Dawn. And where
  you stand at a fork the label goes ABOVE, because two roads leaving downward
  make a V and a caption sits in it.
- **A road stops at the circle, not at its centre.** Centre-to-centre lines
  run under every node and through every label.
- **TWO HALVES OF ONE DRAWING NEED ONE COORDINATE SYSTEM.** The nodes are DOM
  and the roads are an SVG, and they were stated in different spaces: the
  nodes in absolute pixels from the field's left edge, the roads in a viewBox
  left to `preserveAspectRatio`'s default, which scales to FIT and CENTRES.
  They agreed at exactly one screen width — 393, the width the kit is
  measured at — and nowhere else. At 430, which is what `npm run shots`
  itself runs at, the roads sat 18 px beside the nodes; on a desktop, 500.
  The nodes are a percentage of the field now and the SVG stretches rather
  than fits, and `shots/map-wide.png` is a second capture at a width nothing
  else uses, because everything else here is a phone.
- **`translate: -50% -50%` centres what you put it on.** The kit's Node is a
  wrapper of a circle AND its caption, so centring the wrapper drew a labelled
  node about 15 px above the point its roads ran to — and the only labelled
  nodes are the four you are looking at. The caption is out of flow now, so
  the wrapper is the circle and the centring means what it says.
- **A scrim is one number and a map needs a curve.** Flat at 0.74 the street's
  corpses and lamps came through the middle of the route, which is exactly
  where the nodes are. The ground is light now and a vertical gradient does
  the work where it is needed, so the diorama stays present at the clock and
  the foot without reading through the route.

## What a review against the frames taught (2026-09-15)

Every built screen was put beside its Figma frame and read as a player would.
The kit held; what had drifted was the flow between screens, the copy, and a
handful of the design's best ideas that the build had quietly dropped. Each
is a rule now.

- **A screen never repeats the one before it.** Tonight and the loadout were
  both titled Tonight, both said the route line, both carried the banked list
  and both ended in *Into the night* — the app stuttering. The loadout is
  titled Loadout, backs to Tonight, and says only what Tonight did not.
- **An ending leads HOME.** *Play again* used to drop the player into board
  one of a new night with no Tonight, no loadout, and no sign that the day's
  attempt was now spent. The primary opens the loadout over Tonight and the
  plain button under it is Home; the primary reads *Play it again* after a
  dawn and *Try again* after a loss — the same place at the same difficulty,
  because a campaign is the thing you set out to beat (2026-09-18; it read
  *Walk it again* while there was a daily attempt to spend).
- **A destructive button must buy something.** Leave and Abandon both ended
  the night and both ended it for good; the only difference was that Abandon
  threw your scrap away, so it went. It came back on 2026-09-17 the day a
  run could be kept: *Leave for now* keeps the night, and *Give up the
  night* — Destructive, behind a confirm — is what ends it. The pair means
  something now.
- **A sheet is felt over what is beneath; a page is not.** The shell put base
  black behind every layer above the bottom one, which hid the map under its
  own node preview — the one thing that sheet is for. A PAGE over a screen
  still gets the black (its scrim would show the screen's text through the
  gaps between groups); a sheet never does. Sheets carry a grabber.
- ~~**The hero card is a WINDOW.**~~ **Replaced 2026-09-23 by the deck.** The
  shell masked the card's rectangle out of the ground and the live street
  showed through it (`Screen.window`). It was the right idea for one place
  and the wrong one for three: only one board can be live, and a board
  under a screen is an empty street — it does not tick, its chrome hides. A
  deck of PHOTOGRAPHS, one per place, shows every place with its horde in
  it; the window and its machinery are gone from the shell.
- **Scrap rides the nav bar** on every between-night page, in the bar above
  the large title that was otherwise empty. It was a row on one tab.
- **The home page pulls.** A *Today* section carries the day's three
  contracts and the streak (2026-09-21; it was *Next*, the one contract
  nearest to paying) — derived, so it costs nothing — where a Banked list of
  four zeros had been.
- **A contract is said the board it happens.** The cleared card carries
  *Cullers · done* in the tint under the verdict, off a projection of the
  night as it stands, and the two endings list *Contracts done* beside
  *Opened* with *Take them on the Contracts tab* under it (2026-09-21).
- **The primary is PINNED.** It sat under the content and so at a different
  height on every screen of the night. Every overlay's action is at the foot
  now, and the map's *Leave* is the nav bar's leading slot rather than a Gray
  bar at the bottom.
- **The board's chrome hides under a screen.** Paddle, ball, hit rings, drops
  and the breach line are the game's UI in world space; under a list the
  street is scenery, and a teal bar sitting under every screen of the night
  was the tell. The pause sheet is the one exception — a paused game shows
  its state (`View.chrome`, `Stage.chrome`).
- **A card's action is in its header — or the card IS the action** (the draft, 2026-09-21: the whole card takes, and no button is in it). The draft's *Take* sat under the
  line with half the card empty beside it; the frame draws it top right. And
  the *Perk* chip on all three cards said nothing, so it is gone.
- **An empty state is a sentence, not an empty box.** The overruns chart was
  a tall card of nothing on day one; the collection was one tile beside a
  hole. The chart is its footnote until there is a bar, and the kit's Hidden
  tile stands beside Standard.
- **A row answers the finger, and a screen arrives.** Rows had no pressed
  state and nothing moved: a sheet rises, a pushed page slides in, a replaced
  page fades, and a button row lifts a step under the thumb — all transform
  and opacity, none of it under Reduce Motion.
- **A replacement does not arrive.** Moving along the tab bar is a swap with
  no animation, and so is any screen exchanged for another — Tonight's
  pickers and every way out of an ending re-dress the board, and those
  flashed the street until 2026-09-20: the fade runs on the whole layer, scrim included, so fading one
  tab in flashed the street behind it on every tap. You are already inside
  the tab bar; nothing is arriving over the game.
- **Copy is the player's.** "Rows", "the config", "tuned against", "the bug
  this replaced", "designed and not yet built", a lamp's hex colour and the
  lane's dimensions were all on screen. The frames' amber notes are for us;
  nothing a player reads may say how the game is built.
- **One glossary.** Score is *Score* in a labelled row and *pts* only in a
  free line; the best is *Best night*; kills are *put down*; the bands are
  Night, The small hours and Morning — 22:00 to 02:00 was called Dusk.
  **And one word per thing (the copy pass, 2026-09-21):** a night is so
  many *boards* deep and the map's nodes are boards (never levels); a row
  is *Equipped*, on the tile, the chip and the page's button alike (never
  "in your loadout", "taken in"); a board is *cleared* (never "held by
  hand"); the other side of a fork is *The other road* on both screens
  that show one.
- **A hook and a line.** Every ball, shield and survivor row carries a
  `hook` of five words or fewer — what a tile, a loadout slot and a list
  say under the name, and it never truncates — and a `line` of at most
  two sentences for its page. One field was doing both jobs and clipped
  mid-word on every shelf ("What is left of the checkpoint. The baseli…").
- **The game never explains its own design.** "Scrap never buys power",
  "none is stronger", "every row is a trade", "a place is never bought",
  "the road deals", "shows it working", "a board spends its threat" were
  on six screens; the player has no monetisation worry to be reassured
  about and no sim to be told about. A footnote is one sentence, at most
  one a screen, and only if it changes what the player does next. A number
  is on a page only where the player acts on it: a body's weight in the
  crowd, how far it wanders and the light a ball throws all went, and a
  trade shows only the rows that differ from the baseline, with one line
  for the rest.

## Bigger screens: a centred column, and an uncapped board

Mobile is the target and every screen in this kit is measured at 393. On a
tablet or a desktop that design was being stretched across the window, which
put the score and the hearts a thousand pixels apart from a board that is
390 wide in the middle of the screen.

So **the app is never wider than the widest phone** (`--app-max`, 430). The
shell's panel and the in-play HUD are capped and centred; below that nothing
changes at all, so every phone renders exactly as it did — 393 is 393, 412 is
412. Above it you get the same layout as a 430 phone, centred.

**The board is NOT capped.** The diorama already fills a wide window properly
— the set spreads out and the lane stays in the middle — and that is the one
thing about a big screen that was already right. A centred UI column over a
full-bleed street is the honest way to show a phone design on a desktop.

What we did not do, and might: size the column to the BOARD's lane rather than
to a constant. The stage knows how wide the lane is drawn, and on a desktop
that comes out around 390 — within forty pixels of the cap — so the extra
coupling buys very little today. It would matter if the camera ever framed
differently.

## Open

- **The name.** The logotype says ZOMBIE BREAKOUT; the repo, the deploy and
  `README.md` say Zombie Breakout. One of them has to give.
- **W1 is dead** by the design's own note — S2 does its job in one screen.
- The Figma also references a Progression page (sections 1–6) that is not
  reachable through the MCP. The HUD page (`29:2`) and the paddle page
  (`39:2`) are, and both are **built** (2026-09-15): the pause button is gone
  and the top edge is the gesture (`CONFIG.input.topEdge`, 56 px — the ball's
  ceiling is further down than that on every phone in `npm run shots`), the
  paddle is the HUD, and the paddle is Blue Steel under the cel material.
- **W9's three switches.** The design names three and we have nothing to
  switch: audio is the first of them and there is none. Two dead toggles
  beside a live one is worse than three that are not there yet.
- ~~**W9's Abandon, and W2's Continue row.**~~ **Built 2026-09-17.** A run
  is written down (`zb.run`, beside the profile) between boards and, with
  a board open, as that board's input log; the pause sheet's *Leave for
  now* keeps it, Tonight's deck offers it back as *Continue*, and *Give up
  the night* ends it behind a confirm. What is deliberately NOT built: a
  second run beside a waiting one (practice is disabled while a night
  waits), and Continue straight into a rally (it lands on the pause sheet).
- **The four coming places** are locked rows on W18 with the feat that opens
  each (`CONFIG.night.coming`). That is a promise P8 has to keep: a player
  who reaches 01:00 is owed the Park.
- **W16 needs a field.** "Your rank as one big number, the field as a
  histogram" is the one screen in v3 that cannot be built from local state —
  it wants everybody else's score for the same seeded night, which means a
  server. The daily's own half (the seed, whether the scored attempt is spent,
  what it scored) is on W2 and works. **The siege is that daily again
  (2026-09-22):** the same board and the same kit for everyone that day, a
  record kept per day (`Profile.siege`), and no field — the day a server
  arrives, this is the screen it fills first.
- **W12's seven shelves** are two, because there are two kinds of thing to
  put on them. The number goes up as P9's rows land; the screen does not
  change shape when they do.
