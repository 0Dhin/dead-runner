---
kind: system
title: The shell, the kit and the HUD
status: current
updated: 2026-09-24
verified: 2903071c99
source:
  - src/ui/shell.ts
  - src/ui/shell.css
  - src/ui/kit/index.ts
  - src/ui/kit/tabbar.ts
  - src/ui/tokens.css
  - src/ui/screens/between-shell.ts
---

# The shell, the kit and the HUD

The game is the canvas; the shell is everything drawn over and around it.
It is a STACK of screens (`src/ui/shell.ts`) assembled from one small kit
(`src/ui/kit/`) bound to one set of tokens (`src/ui/tokens.css`), with no
framework: a screen builds its nodes once through `el()` and updates them
through handles it kept, so nothing diffs a tree while the renderer poses a
horde. The in-play HUD (`src/app/hud.ts`) is not a screen — it is the
BOARD's chrome, and the shell takes it away by writing the top screen's id
onto the document. A screen never paints its own chrome: it declares a nav
bar, a tab bar, a sheet or a scrim and the shell draws them.

## The shape

```text
src/ui/tokens.css   every colour, size, weight and the type ramp (1:1 with Figma "UI v3")
src/ui/el.ts        el / set / fill / svg — the whole view machinery
src/ui/kit/         the components, one file each; kit.css their styles, tone helpers last
src/ui/shell.ts     the stack: push / replace / pop / clear / rebuild
src/ui/icon.ts      the drawn glyphs
src/ui/art.ts       the portraits, by row key
src/styles.css      the HUD, the dissolve, the fatal screen; @imports tokens.css
src/app/hud.ts      the margin, the rally, the rail and the tray over the board
src/ui/screens/     one file per screen — the screen notes
kit.html            the kit page, dev only (`npm run kit`)
```

## The stack

A `Screen` is `{ id, chrome?, body, back?, onGround?, release? }`; `Chrome`
is `nav`, `tabs`, `sheet`, `scrim` (stated against the board) and `opaque`
(the renderer rests, `Shell.covered()`). Nothing in `shell.ts` knows what a
board or a night is.

- **How a screen arrives** (`enterOf`): a sheet RISES, a page over another
  SLIDES in, a page over the bare board FADES — none under reduced motion.
  A REPLACEMENT arrives with none of them, because a fade takes the scrim
  with it and flashes the street; `leaving` remembers the screen that just
  left until the next microtask, so clear-then-mount in one turn is a
  replacement too ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
- **After every push and pop** (`announce`): the top id goes onto
  `html[data-screen]`; every layer below the top is `inert`; a SHEET over a
  tabbed layer clears the bar; a PAGE above the bottom layer gets the base
  black behind it, a sheet never ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
- **"Tap anywhere"** is the whole LAYER (`onGround`), never the scrim.
- **`rebuild(makes)`** remakes the whole stack in one synchronous block and
  gives a layer drawn again as the same screen at the same depth its scroll
  back ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
- **Hooks**: `enter` and `leave` are what the app hears and sounds; every
  button is sounded through one capture listener.
- `.sh-layer` and `.sh-body` isolate their paint order; `.sh-body` is the
  one scroller; `.sh-panel` is capped at `--app-max` and centred
  ([decision](../decisions/2026-09-15-the-shell-is-a-kit-and-a-colour-lives-once.md)).
  Scrolled, `.sh-body` masks its top edge to a fade, so content passing
  under the title thins out rather than being cut at a line.

A board under a screen does not tick and its chrome hides — [the run](run.md),
proved by [the smoke](../instruments/smoke.md).

## The kit

Every component is a file in `src/ui/kit/`, exported from `index.ts`
(which imports the tokens and `kit.css`, so a screen imports one thing);
the Figma has the sizes.

| Component | What it is |
|---|---|
| Button | Filled · Tinted · Gray · Plain · Destructive; one Filled per screen |
| Chip | a LABEL in a tone, never a border |
| Row | the grouped inset list: Navigation · Value · Toggle · Plain; a chevron only when it navigates |
| Field | a text field in the Row's shape, 17 px so Safari does not zoom |
| Section header | tracked caps, an optional action, a `danger` tone |
| Segmented | up to three choices, a disabled one shown greyed, never hidden |
| Stepper | a count with a less and a more, a row's detail (Dread's rung) |
| Slots | a strip of plates, an empty one a dashed ring, a mark chip |
| Tab bar | the floating glass capsule (below) |
| Nav bar | Large or Inline, a back chevron, an action or a `detail`; under a large title an `accessory` pinned with it (the Camp's Segmented) |
| Tile | Owned · Equipped · Locked · Hidden · New, art first |
| Shelf | tiles in a snapped row, with drag, arrows and wheel for a mouse |
| Deck | big cards, one in the middle, one card a gesture, `onSettle` at rest |
| Poster | a place as a card with its photograph; never outlined |
| Node | the map's circles, a type and a state |
| Toggle | the switch, the only thing ever `--switch-on` |
| Logotype | Inter Black's outlines (`wordmark.ts`, generated), the eyes in the O |
| Scrap | an AMOUNT: the nut and the number as one span, rolling a change |
| Status bar / Home indicator | mock only, for the kit page |

## Tokens

`tokens.css` is the only place a colour, a size or a weight is written:
`--tint` is the ONLY interactive colour; `--state` teal, `--danger`,
`--gold`, `--perk` are meanings; the board's inks, the drops' three, the
geometry and `--font-ui`. `styles.css` `@import`s it because it paints
before any JS — the fatal screen's whole job is to be legible when the
bundle did not load. `[hidden] { display: none !important }` is stated there
once, because the UA's rule loses to any author `display`.

## The tab bar (`kit/tabbar.ts`)

Four tabs with this game's glyphs — a moon for Tonight, a tent for the
Camp, a clipboard, sliders. It FLOATS: `.k-tabs` is a full-bleed
band that is never hit-tested, `z-index: 1` stated rather than inherited
from an effect; `.k-tabs__bar` is the glass capsule and the one thing that
takes a tap. The chosen tab's LENS slides by a view transition: the root's
cross-fade is off so the pages still swap without animation; a hidden
document skips it, and a skipped transition's rejected `ready` is answered,
or the error traps put the fatal screen over a working app; a covered
layer's lens has no name, or two of one name cancel the transition
([decision](../decisions/2026-09-23-the-tab-bar-floats.md)). A tab tapped
from a pushed page unwinds the stack first (`showTab`).

## The between-shell (`between-shell.ts`)

- `Between` carries the profile and the run as LIVE GETTERS (a card at rest
  changes the run without a redraw), the settings, the shell, the store,
  the standings, `scrapFrom`, and the verbs the app answers (`onPlay`,
  `onChoose`, `onHero`, `onSurvivor`, `onProfile`, `onSettings`, …).
- **The rebuild rule**: `onProfile` and `onSettings` redraw the TAB from a
  tab and REBUILD THE STACK from a pushed page that names its trail —
  redrawing the tab would unwind the page from under the thumb.
- `betweenPage` is the one page shape: a large title (and its accessory),
  scrap in the nav bar opening the Camp's Shop (`openCamp`; absent on the
  free side), the tab bar (live on a pushed page too, `PageOpts.tab`),
  scrim 0.82. `equippedRows` is what a tile calls equipped. `campAt` keeps
  the Camp's part across a rebuild ([the Camp](../screens/camp.md)).
- `tabScreen(id, c)` in `between.ts` is the router.

## The HUD (`app/hud.ts`)

Built once, read off the sim once a frame, touching the DOM only when a
value changed. One rule places everything: on the bearer if it changes
during a rally, in the margin if it is only checked between them, in the
tray if it is a COUNT. The margin, the rally, the multi-kill mark, the rail
and the tray are [the HUD screen](../screens/hud.md).

## The picker and the slots

One sheet for every choice about what is carried (`pickerSheet`), opened by
every slot ([picker](../screens/picker.md),
[decision](../decisions/2026-09-24-one-picker-and-slots-everywhere.md)).

## The rules it keeps

- A colour lives once, in `tokens.css`; no component or screen names one; a
  screen's CSS is layout only, except the three screens that are art (the
  eye field, the map, the find's halo)
  ([decision](../decisions/2026-09-15-the-shell-is-a-kit-and-a-colour-lives-once.md)).
- The HUD hides under any screen by one rule in `styles.css`
  ([decision](../decisions/2026-09-15-the-hud-is-the-boards-chrome-and-the-shell-takes-it-away.md)).
- A covered layer is inert ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md));
  visible chrome is tappable chrome ([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md));
  chrome outranks content, and says so ([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md)).
- A replacement is not an arrival — held by `scripts/smoke.mjs`, since the
  stills hold the frame clock.
- The kit is the one part of the app whose correctness is its picture:
  `npm run kit` ([kit, logo, icons](../instruments/kit-logo-icons.md)) and
  `npm run shots` ([shots](../instruments/shots.md)).

## See also

- Decisions: [one word per thing, the game never explains its own design](../decisions/2026-09-21-one-word-per-thing.md)
- Screens: [the screen notes](../screens/)
- Log: [the shell](../log/2026-09-15-the-shell.md) ·
  [the tray and the rail](../log/2026-09-20-the-tray-the-rail-and-the-hud.md) ·
  [the copy pass](../log/2026-09-21-the-copy-pass-and-the-settings-router.md) ·
  [the tab bar](../log/2026-09-23-the-floating-tab-bar.md)
