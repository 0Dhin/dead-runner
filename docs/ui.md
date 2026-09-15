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
| A tab bar, always | Four tabs between nights: Tonight, Collection, Contracts, Stats | **No tab bar inside a run.** Nothing may compete with the ball |
| Imagery does the talking | Hero cards are real captures of tonight's street, App Store Today style, with a scrim and the title on top. Art slots use captures, never a grey box with a glyph | Apple's imagery is bright; ours is night. Scrims run darker and text sits on the road, not the sky |
| Restraint | One primary action per screen, at most one chip per row, whitespace as a component. **A screen must still read with its colour removed** | Apple explains nothing. Our amber notes explain everything — for us, not the player |

## Tokens

`src/ui/tokens.css` is the only place any of these values is written. No
component and no screen may name a colour, a size or a weight of its own.

### Surfaces and ink

| Token | Value | What it is |
|---|---|---|
| `bg/base` | `#000000` | the ground. OLED black, and the same black the diorama fades into |
| `bg/card` | `#15171e` | a grouped list, a card |
| `bg/card2` | `#23252e` | a control *inside* a card |
| `bg/fill` | `#ffffff14` | the Gray button, the unselected segment |
| `bg/material` | `#15171ee0` | sheets, the tab bar, the pause overlay — with a backdrop blur |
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
| `semantic/state` | `#35e0c8` | in-game state (the paddle, a thing equipped) |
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

## The kit — twelve components, and that is the whole vocabulary

Measured off the 393-wide frames. Content inset is **16** everywhere: a group
is 361 wide inside a 393 screen, and a row's own padding is 16 again.

| Component | Variants | Size |
|---|---|---|
| **Button** | Style = Filled · Tinted · Gray · Plain · Destructive × Size = Large · Small | Large 361 × 50, Small hugs × 34 |
| **Chip** | Tone = Tint · Neutral · State · Danger · Gold · Perk | hugs × 21, pill |
| **Row** | Kind = Navigation · Value · Toggle · Plain | 361 × 63 (× 81 with a subtitle) |
| **Section header** | — | 393 × 45 — tracked caps left, an optional tinted action right |
| **Segmented** | Selected = 1 · 2 · 3 | 361 × 32 |
| **Tab bar** | Active = Tonight · Collection · Contracts · Stats | 393 × 83, material |
| **Nav bar** | Kind = Large · Inline | 393 × 95 / 393 × 44 |
| **Tile** | State = Owned · Equipped · Locked · Hidden · New | 172 × 204 |
| **Node** | Type = Start · Horde · Brutes · Cache · Shelter · Nest · Dawn | 52 × 52 |
| **Toggle** | State = On · Off | 51 × 31 |
| **Status bar** | — | 393 × 54 |
| **Logotype** | — | ZOMBIE in `label/primary`, BREAKOUT in `tint` |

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

## The screens

Seventeen between-night and in-night screens, three start screens. Marked
**·** where the design has already settled a fight for us.

### The start

| | Screen | What it is |
|---|---|---|
| S1 | Start — the murk | **the recommended one, and built.** Eyes in the dark, the title where the murk turns to black, one action |
| S2 | Start — first launch | the same screen with a thinner, further-off horde, the three gestures and one button · **replaces W1**, so a first-time player reaches a ball in one tap. **Built** — it is what a player with nothing banked sees |
| S3 | Start — the paddle serves | no button: the paddle sits at the thumb line with a ball on it and dragging starts the game. **Deliberately not built** — kept for a playtest, since it is the only one that can leave a player with nothing to press |

### Inside a night

| | Screen | Its state |
|---|---|---|
| W3 | Loadout | three slots as a grouped list, the choice on the right; the route as a capture card |
| W4 | Choose a ball | a material sheet, six tiles in five states |
| W5 | The Night | the run map: sky clock as a hairline progress, nodes as circles, the road taken in amber, a **place band** in the gutter naming where each stretch sits |
| W6 | Node preview | a sheet: the place as a capture, the horde line, threat pips, what it pays, and the road not taken |
| W7 | Take one | the draft. Three cards, each with a Small Tinted *Take*; a Gray *Skip* banks scrap |
| W8 | The find | the one permanent moment: art with a halo (two soft rings at 6 % and 14 %, no effects), the item as a title, then the drop to carry |
| W9 | Paused | the board stays visible through the material. Resume (Filled) · Leave (Gray) · Abandon (Destructive), then three switches. **Reached by tapping the top edge — there is no pause button** |
| W10 | Overrun | the loss, on the capture of where it happened. Red exactly twice. What you KEEP comes before what you lost |
| W11 | Dawn | the win, on the morning capture. Score and stars on the image, then two lists that are memory |

### Between nights — these four carry the tab bar

| | Screen | Its state |
|---|---|---|
| W2 | Tonight | home as a Today page: large title, one hero card on a capture of tonight, two grouped lists |
| W12 | Collection | the collector's number, seven shelves as Small buttons, a tile grid that scrolls under the material tab bar |
| W13 | An item (Ember) | product-page rhythm: art, name, a line in its own colour, the trade against Standard as paired bars, then your record with it |
| W14 | The horde | the bestiary as one grouped list; hidden variants are tertiary text with a hint, never a dashed box |
| W15 | Contracts | Reminders-style: a check circle, the task, the pay in the tint, a progress line |
| W16 | Daily results | your rank as one big number, the field as a histogram with a single tinted bar, the three around you |
| W17 | Stats | four tiles, one chart that teaches (overruns by hour), two lists |
| W18 | Collection — Places | a list, not a grid: picture, name, the one rule, hour-card pips, and while locked the feat that opens it |
| W19 | A place (the Park) | the one rule stated plainly, the hour cards as a row of three, what the horde does differently here |
| W20 | Practice | the only place a player picks a level. Unscored, pays nothing — it exists so unlocking a place means something |

## The eye field — the one piece of real art in the shell

S1/S2's background, and cheap: about 24 pairs — 48 circles, 9 blurred bodies,
2 blurred lamp ellipses. Static geometry, animated by transform only.

| Layer | Pairs | Eye | Band | Body | What it does |
|---|---|---|---|---|---|
| Far | 14–15 | 1.8–2.1 px | y 40–150 | none | depth. One soft red shadow at 20–35 % |
| Mid | 5–6 | 2.6–3.2 px | y 155–220 | 0.30–0.40 | the crowd. Two shadows, a blurred body behind each. **One pair per screen is CLOSED** — a 1 px slit instead of two dots, and that single detail is what makes every other pair read as an eye |
| Near | 3 | 4.6–5.8 px | y 230–280 | 0.58–0.65 | the threat. A 42 %-size pale pupil on the largest so it reads hot, not white. Heads tilt ±1° so no pair is level |
| Bodies | — | — | — | `#0F1523` | two ellipses (76 × 52 shoulders, 23 × 25 head) under a 4–8 px blur at 16–34 %. *Lighter* than the void behind them, which is what fog actually does to a silhouette |

Built in `ui/screens/murk.ts`, with one correction taken from the frames
themselves: the bands above are the spec panel's summary, and the drawn S1
runs to y 335 while S2 tops out at 2.4 px with no near layer. The two fields
are two rows, not one scaled by a density.

It has to move or it is wallpaper: each pair drifts ±3 px over 6–14 s (never
in step — one shared sine is the tell); a pair blinks for 120 ms about once
every 8 s and two pairs may never blink together; device tilt parallaxes the
layers 2 / 5 / 9 px, capped, and off under Reduce Motion; on appear the field
fades up over 900 ms back-to-front so the crowd assembles rather than cuts in.

And its rules: **seeded by the date**, so everyone opens the app to the same
crowd and its density is the night's wave count — the menu is a preview of the
run. **Never behind type:** no eye above the scrim's 88 % mark. **One red
only** (`#FF2A2A`, the game's own eye colour; the pale pupil is a highlight,
never a second hue — amber belongs to the lamps and the UI).

## Open

- **The name.** The logotype says ZOMBIE BREAKOUT; the repo, the deploy and
  `README.md` say Zombie Breakout. One of them has to give.
- **W1 is dead** by the design's own note — S2 does its job in one screen.
- The Figma also references a Progression page (sections 1–6), a HUD page and
  a finish page that are not reachable through the MCP. The HUD one matters
  first: the pause button is gone from the design and the top edge is the
  gesture.
