---
kind: system
title: The shell, the kit and the HUD
status: current
updated: 2026-09-24
source:
  - src/ui/shell.ts
  - src/ui/shell.css
  - src/ui/el.ts
  - src/ui/kit/index.ts
  - src/ui/kit/kit.css
  - src/ui/kit/tabbar.ts
  - src/ui/tokens.css
  - src/styles.css
  - src/app/hud.ts
  - src/ui/screens/between-shell.ts
  - src/ui/screens/between.ts
  - src/ui/screens/picker.ts
  - src/ui/kit/slots.ts
  - src/main.ts
---

# The shell, the kit and the HUD

The game is the canvas; the shell is everything drawn over and around it.
It is a STACK of screens (`src/ui/shell.ts`) assembled from one small kit
(`src/ui/kit/`) bound to one set of tokens (`src/ui/tokens.css`), with no
framework: a screen builds its nodes once through `el()` and updates them
through handles it kept, so nothing diffs a tree while the renderer poses a
horde. The in-play HUD (`src/app/hud.ts`) is not a screen — it is the
BOARD's chrome, and the shell takes it away by writing the top screen's id
onto the document. The between-night screens share one context (`Between`)
and one page shape (`betweenPage`); a screen never paints its own chrome, it
declares a nav bar, a tab bar, a sheet or a scrim and the shell draws them.

## The shape

```text
src/ui/tokens.css        every colour, size, weight and the type ramp; 1:1
                         with the Figma "UI v3" collection
src/ui/el.ts             el / set / fill / svg — the whole view machinery
src/ui/kit/              nineteen components, one file each (below)
src/ui/kit/kit.css       their styles, sectioned per component; the tone
                         helpers last so a caller's meaning wins
src/ui/shell.ts          the stack: push / replace / pop / clear / rebuild
src/ui/icon.ts           the ten drawn glyphs (heart, shield, canister, lance,
                         cluster, unit, shove, scrap, menu, lock)
src/ui/art.ts            the portraits, by row key, through one glob
src/ui/format.ts         how a number and the clock are written
src/styles.css           the HUD, the pause pill, the dissolve, the fatal
                         screen; @imports tokens.css because it paints first
src/app/hud.ts           the margin, the rail and the tray over the board
src/ui/screens/          one file per screen — see the screen notes
kit.html                 the kit page, dev only (`npm run kit`)
```

### The stack

A `Screen` is `{ id, chrome?, body, back?, onGround?, release? }`. `Chrome`
is `nav`, `tabs`, `sheet`, `scrim` (0..1, stated against the board) and
`opaque` (the title: the renderer rests, `Shell.covered()`). `Shell` is
`push`, `replace`, `pop`, `clear`, `top`, `covered`, `depth` and `rebuild`.
Nothing in `shell.ts` knows what a board, a night or a run is.

- **How a screen arrives** (`enterOf`): a sheet RISES, a page pushed over
  another SLIDES in, a page arriving over the bare board FADES — transform
  and opacity only, none under Reduce Motion, no exit animations. A
  REPLACEMENT arrives with none of them ([decision](../decisions/2026-09-20-a-replacement-is-not-an-arrival.md)):
  `replace` hands the outgoing screen to the incoming one, and `leaving`
  remembers the screen that just left until the next microtask, so a caller
  that clears and then mounts in one turn is a replacement too.
- **After every push and pop** (`announce`): the top id goes onto
  `html[data-screen]`; every layer below the top is `inert`; a SHEET over a
  tabbed layer takes `sh-layer--overtabs` (its foot clears the bar); a PAGE
  above the bottom layer takes `sh-layer--over`, the base black behind it —
  a sheet never does ([decision](../decisions/2026-09-15-a-scrim-is-stated-against-the-board.md)).
- **"Tap anywhere"** is the whole LAYER (`onGround`), never the scrim: a page
  panel covers the scrim entirely. A control handles its own tap.
- **`rebuild(makes)`** remakes the whole stack in one synchronous block and
  gives a layer drawn again as the same screen at the same depth its scroll
  back ([decision](../decisions/2026-09-23-a-rebuild-keeps-where-you-were.md)).
- **Hooks**: `enter(how)` and `leave()` are what the app hears; `main.ts`
  sounds them (a push, a sheet, a card, a pop) and every button under the
  thumb through one capture listener, `data-quiet` excepted.
- `.sh-layer` and `.sh-body` are stacking contexts (`isolation: isolate`),
  `.sh-body` is the one scroller, `.sh-panel` is capped at `--app-max` and
  centred while the scrim stays full-bleed ([decision](../decisions/2026-09-15-the-app-is-never-wider-than-the-widest-phone.md)).

What the stack does to the game lives in `main.ts` and is the run's to
describe: the board's chrome hides under any screen but the pause sheet
(`View.chrome`, `Stage.chrome`), and a board under a screen does not tick
(`live` asks `screens.current() === null`) — see [the run](run.md) and
[the smoke harness](../instruments/smoke.md), which is the only thing that
can prove it.

### The kit — nineteen components

Every one is a file in `src/ui/kit/`, exported from `index.ts` (which
imports the tokens and `kit.css`, so a screen imports one thing). The Figma
("UI v3") has the sizes; here is what each IS.

| Component | What it is |
|---|---|
| Button | Filled · Tinted · Gray · Plain · Destructive, Large or Small; one Filled per screen, Gray the neutral role, Destructive red and last |
| Chip | a LABEL in a tone (tint, neutral, state, danger, gold, perk), never a border; an optional `lead` glyph or node |
| Row | the grouped inset list: Navigation · Value · Toggle · Plain, with `group`, `footnote`, `rowGap` (the standings' ellipsis) beside it; `rank` and `mine` for a standing; a button whenever it has an action, a chevron only when `navigation` |
| Field | a text field in the Row's shape, 17 px so Safari does not zoom, Done on the keyboard, no autocorrect |
| Section header | tracked caps, an optional tinted action, a `danger` tone |
| Segmented | up to three choices, disabled ones shown greyed and never hidden |
| Stepper | a count with a less and a more, a row's DETAIL never a row (Dread's rung) |
| Slots | a strip of plates with a name under each, empty ones a dashed ring, a mark chip in the corner; a slot with `onTap` is a button |
| Tab bar | the floating glass capsule (below) |
| Nav bar | Large or Inline, a back chevron, an action or a `detail` |
| Tile | Owned · Equipped · Locked · Hidden · New, art first |
| Shelf | tiles in a snapped row, two in view and a third peeking; drag, hover arrows and wheel for a mouse |
| Deck | big cards, one in the middle, one card a gesture, `onSettle` when a card comes to rest; focus follows the card at rest |
| Poster | a place as a card with its photograph, eyebrow and name at the top, a line or a few ranks and a fact at the foot; `shut`, `empty`, `update(foot)`; never outlined |
| Node | the map's circles, a type per row (start, horde, brutes, cache, shelter, nest, dawn, siege, trader) and a state (taken, here, ahead) |
| Toggle | the switch, the only thing ever `--switch-on` |
| Status bar / Home indicator | MOCK ONLY, for the kit page against the Figma frames |
| Logotype | Inter Black's outlines as an inline SVG (`wordmark.ts`, generated by `npm run logo`), the horde's eyes in the O |
| Scrap | an AMOUNT: the hex nut and the number as one span; `from` rolls a changed balance |

`gallery.ts` is the kit page's contents, dev only. The Figma's table counts
eighteen because Scrap (2026-09-21) is not in it.

### Tokens

`tokens.css` is the only place a colour, a size or a weight is written:
the surfaces (`--bg-base` … `--bg-glass` and the glass edge, rim, shadow
and lens), the labels, the accents (`--tint` the ONLY interactive colour;
`--state` teal, `--danger`, `--gold`, `--perk`, `--switch-on` are
meanings), the board's own inks (`--ink`, `--ink-dim`, the tracks and
shadows), the drops' three, `--eye`, the geometry (`--app-max` 430, the
insets, the radii, `--tabbar-*`) and `--font-ui` (`-apple-system`, with
Inter as the stand-in). `styles.css` `@import`s it because it is linked
from `index.html` and paints before any JS — the fatal screen's whole job.
`[hidden] { display: none !important }` is stated there once, so a
component may hide with the attribute whatever display it was given.

### The tab bar

`kit/tabbar.ts` draws four tabs — Tonight, Collection, Contracts, Settings
— with this game's glyphs, outline until chosen and filled once. It FLOATS:
`.k-tabs` is a full-bleed band at the panel's foot with a dark fade, never
hit-tested, `position: absolute` and `z-index: 1`; `.k-tabs__bar` inside it
is the capsule (`--bg-glass`, at most `--tabbar-w`, lifted `--tabbar-lift`
over the home indicator's strip) and the one thing that takes a tap. The
chosen tab sits in a LENS named `k-tab-lens` that slides between tabs by a
view transition wrapped around `onPick` (`slide`): the root's cross-fade is
off so the pages still swap without animation, a hidden document or reduced
motion skips it, and `[inert] .k-tabs__lens` has no name so a covered
layer's bar cannot cancel it. A tab tapped from a pushed page unwinds the
stack first (`showTab` in `main.ts` pops to depth 1). `dots` marks a tab
with something to take ([contracts](../screens/contracts.md)). Where blur
cannot run or transparency is reduced the capsule is
`--bg-material-opaque`. There is no tab bar inside a run.

### The between-shell

`between-shell.ts` is the context every between-night screen reads and the
one page shape they are cut from.

- `Between` carries the profile and the run as LIVE GETTERS (Tonight changes
  the run without being redrawn, so a page pushed after reads it as it is),
  the settings, `suspended` (a night waiting: mid-board or on the map), the
  shell, the store, the standings, `scrapFrom` (the balance the nav bar
  last showed, so a changed one rolls), and the verbs the app answers:
  `onTab`, `onPlay`, `onPick`, `onChoose` (the quiet choice), `onDread`,
  `onHero`, `onPackSet`, `onSurvivor`, `takeReveal`, `onContinue`,
  `onGiveUp`, `onReset`, `onProfile`, `onSettings`.
- **The rebuild rule**: `onProfile(next, stack?)` and `onSettings(next,
  stack?)` redraw the TAB when called from a tab and REBUILD THE WHOLE STACK
  when a pushed page names its trail — redrawing the tab would unwind the
  page from under the thumb.
- A `Page` is `(c, here) => Screen`; `stackOf(here)` turns the trail into
  the factories `rebuild` wants; `openPage` pushes a child with its trail.
- `betweenPage(c, opts, ...body)` is a large title, scrap in the nav bar (an
  action to the collection, and absent on the free side where scrap buys
  nothing), and either the tab bar (a tab) or a back chevron plus the tab
  bar named by `PageOpts.tab` (a page over one), at scrim 0.82.
- `equippedRows` is what a shelf calls equipped: the run's rows, or the
  profile's while a siege waits; a ball is never among them.
- `statTile` and `tierPips` are the two shared drawings.

`tabScreen(id, c)` in `between.ts` is the router: four tabs, two of them
the locked pages on the free side ([full game](../screens/full-game.md)).

### The HUD — `app/hud.ts`

Three parts, built once into `#hud` under `document.body`, read off the sim
once a frame and touching the DOM only when a value changed. One rule
places everything: on the bearer if it changes during a rally, in the
margin if it is only checked between them, in the tray if it is a COUNT.

- **The margin**: score left (grouped with `num`, KICKED on an award,
  harder at the heaviest body's score), the MENU GLYPH right — a real
  button doing what the top edge does — and a hairline of the board's
  progress (`remaining() / total`, hidden on a siege). `hud--flight` dims
  the margin to 30 % while a ball is in flight.
- **The rally** (`Sim.streak`, `SCORE.rally`): centred under the top edge
  from `show` catches, popping on every catch, `--state` at the first tier
  and `--gold` at the second, red and FALLING on a lost ball or life. It does
  not dim in flight.
- **The mark** (`Sim.flightKills`, `SCORE.combo`): `×n` at the spot of the
  body that made it, projected once through `Stage.screen`, one per throw,
  a heavier count moving it.
- **The rail**: every transient card, `RAIL` (3) deep, ranked; a repeat
  bumps a count; the lowest rank goes when a fourth arrives, never the
  newest; a drop's card leads with its own silhouette; the board's card is
  the WIDE one (the name leading, the place, the special, the watch and
  Dread beneath). Never dims in flight.
- **The tray**, in the apron under the breach line: lives and shield pips
  left, pierce (a lance; over an emptying fuse while running), blast
  canisters, an active's charges and the Relief's watch glyph right; a spent
  glyph stays at 16 %. `pointer-events: none` — the thumb crosses it.
- **The pulses**: a breach at pips blooms the line, a life the whole edge.
- Pops, the fall and the flash go through the Web Animations API and honour
  reduced motion.

The hitstop that holds the world on a brute down is `main.ts`'s and the
renderer's ([render, stage and camera](render-stage-and-camera.md)); the
HUD's clocks run on through it.

### The picker and the slots

One sheet for every choice about what is carried (`picker.ts`,
`pickerSheet`): the rows as tiles, a title, a count where one is due, the
SLOTS across the top for the pack, a note only where it changes what the
player does next, a Done where a pick does not close the sheet. Every slot
on the loadout, on a survivor's page and on the collection's dock opens one
([decision](../decisions/2026-09-24-one-picker-and-slots-everywhere.md));
a collection page keeps its one button for the deep path.

## The rules it keeps

- A colour lives once, in `tokens.css`; `styles.css` holds no literal — held
  by reading, and by `npm run kit`'s picture ([decision](../decisions/2026-09-15-the-shell-is-a-kit-and-a-colour-lives-once.md)).
- The HUD hides under any screen: `html[data-screen] .hud { opacity: 0 }` in
  `styles.css`, one rule ([decision](../decisions/2026-09-15-the-hud-is-the-boards-chrome-and-the-shell-takes-it-away.md)).
- A covered layer is inert (`announce`) ([decision](../decisions/2026-09-15-a-covered-layer-goes-inert.md)).
- Visible chrome is tappable chrome: a pushed page keeps the tab bar live
  (`PageOpts.tab`), a locked tab opens a page ([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md)).
- Chrome outranks content, and says so: `.k-tabs` states `z-index: 1`,
  `.sh-body` and `.sh-layer` isolate ([decision](../decisions/2026-09-16-chrome-outranks-content.md)).
- A replacement is not an arrival — measured off the compositor, held by
  `scripts/smoke.mjs` ([instrument](../instruments/smoke.md)).
- The tab bar floats and the lens slides; a skipped transition never puts up
  the fatal screen ([decision](../decisions/2026-09-23-the-tab-bar-floats.md)).
- The margin dims in flight, the rail and the rally do not; every fact has
  one home ([decision](../decisions/2026-09-20-the-counting-is-the-trays.md), [decision](../decisions/2026-09-20-every-transient-card-is-a-rail.md)).
- The app is never wider than `--app-max`; the board is not capped.
- No component and no screen names a colour; a screen's own CSS is layout
  only; the three screens that are art are the eye field, the map and the
  find's halo.
- `npm run shots` photographs every screen and `npm run kit` the kit page —
  the kit is the one part of the app whose correctness is its picture
  ([instrument](../instruments/shots.md), [instrument](../instruments/kit-logo-icons.md)).

## See also

- Decisions: the ones linked above, and [Tonight is a deck](../decisions/2026-09-23-tonight-is-a-deck.md), [the title is the doorway](../decisions/2026-09-23-the-title-is-the-doorway.md), [the collection is a roster](../decisions/2026-09-24-the-collection-is-a-roster.md), [one word per thing](../decisions/2026-09-21-one-word-per-thing.md), [the game never explains its own design](../decisions/2026-09-21-the-game-never-explains-its-own-design.md).
- Screens: [the screen notes](../screens/), one per screen.
- Log: [2026-09-15 the shell](../log/2026-09-15-the-shell.md) · [09-17 shelves and the stack](../log/2026-09-17-collection-shelves-and-the-between-night-stack.md) · [09-18 the pushed pages](../log/2026-09-18-the-pushed-pages-and-the-settings-tab.md) · [09-20 the tray and the rail](../log/2026-09-20-the-tray-the-rail-and-the-hud.md) · [09-21 the copy pass](../log/2026-09-21-the-copy-pass-and-the-settings-router.md) · [09-22 the HUD juice pass](../log/2026-09-22-the-hud-juice-pass.md) · [09-23 the deck](../log/2026-09-23-the-tonight-deck.md) · [09-23 the tab bar](../log/2026-09-23-the-floating-tab-bar.md) · [09-23 the title](../log/2026-09-23-the-title-is-the-doorway.md) · [09-24 the character sheet](../log/2026-09-24-the-character-sheet-the-picker-and-the-roster.md).
