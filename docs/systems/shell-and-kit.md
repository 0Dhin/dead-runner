---
kind: system
title: The shell, the kit and the HUD
status: current
updated: 2026-10-07
verified: 4e6630639a
source:
  - src/ui/shell.ts
  - src/ui/shell.css
  - src/ui/sheet-drag.ts
  - src/ui/kit/sheet.ts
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
src/ui/shell.ts     the stack: push / replace / pop / clear / rebuild, and every sheet's ways away
src/ui/sheet-drag.ts a sheet dragged: the finger followed, the release judged (`letGo`)
src/ui/icon.ts      the drawn glyphs
src/ui/art.ts       the portraits, by row key
src/ui/faces.ts     a person's portrait, drawn at runtime by the app's rig
src/styles.css      the HUD, the dissolve, the fatal screen; @imports tokens.css
src/app/hud.ts      the margin, the rally, the rail and the tray over the board
src/ui/screens/     one file per screen — the screen notes
kit.html            the kit page, dev only (`npm run kit`)
```

## The stack

A `Screen` is `{ id, chrome?, body, back?, release? }`; `Chrome` is `nav`,
`tabs`, `sheet`, `scrim` (stated against the board) and `opaque` (the
renderer rests, `Shell.covered()`). Nothing in `shell.ts` knows what a
board or a night is.

- **How a screen arrives** (`enterOf`): a sheet RISES, a page over another
  SLIDES in, a page over the bare board FADES — none under reduced motion.
  THE SAME SCREEN REDRAWN arrives with none of them and keeps its scroll
  (`replace`, `rebuild`: `keepScroll`, for the same id only). A page
  replacing another page arrives with none either, because a fade takes
  the scrim with it and flashes the street, but opens at its top; `leaving`
  remembers the screen that just left until the next microtask, so
  clear-then-mount in one turn is a replacement too
  ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
- **How a screen leaves** (`depart`): the way it came, from wherever it is
  — a sheet falls from where a drag left it, a page slides off, a faded
  one fades — in a container above the stack and outside it (`.sh-exits`,
  the layer `.sh-gone` and inert), so `.sh-layer:last-child` is always the
  live top. `clear()` sends the top the way it came and uncovers the rest
  at once. A layer mounted in the same turn at the depth one just left is
  its replacement: the one leaving goes at once. A replacement and a
  rebuild leave at once.
- **A sheet** is declared (`Chrome.sheet`, a `SheetChrome`): its head (a
  title, a line, art, a trail, what is pinned, `tone`) and ONE control —
  × on a sheet that chooses or tells, Done on one that edits, none where
  its foot names the way back — and `onClose`, what putting it away means.
  The shell draws the head pinned over the scroller and puts it away six
  ways, all `onClose`: a DRAG down from the head or from the top of its
  list (`sheet-drag.ts`: 1:1 down, a give up, past 0.3 of its height or a
  flick it goes, else it springs back), the grabber, the control, a tap
  OUTSIDE it (its ground, never the sheet itself; not on the pause,
  `ground: false`), ESCAPE (heard first and kept, so the board's own
  Escape does not undo it), and the system's BACK (each sheet on the stack
  owns a history entry, given back when it goes another way). It takes
  focus as it arrives and gives it back as it goes (once the layer under it
  is no longer inert), is a `dialog` named by its title, and stops short of
  the top of the screen
  ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).
- **After every push and pop** (`announce`): the top id goes onto
  `html[data-screen]`; every layer below the top is `inert`; a SHEET over a
  tabbed layer clears the bar; a PAGE above the bottom layer gets the base
  black behind it, a sheet never ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md)).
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
| Row | the grouped inset list: Navigation · Value · Toggle · Plain; a chevron only when it navigates; `rank` a place on a list, `face` a person beside it — their picture in a disc, or the first letter of their name on the fill |
| Field | a text field in the Row's shape, 17 px so Safari does not zoom |
| Section header | tracked caps, an optional action, a `danger` tone |
| Segmented | up to three choices, a disabled one shown greyed, never hidden |
| Stepper | a count with a less and a more, a row's detail (Dread's rung) |
| Slots | a strip of plates, an empty one a dashed ring, a mark chip |
| Tab bar | the floating glass capsule (below) |
| Nav bar | Large or Inline, a back chevron, an action or a `detail`; under a large title an `accessory` pinned with it (the Camp's Segmented); `late`, an inline title that waits for the page's own to scroll under the bar |
| Sheet | the head a sheet is drawn with (`sheetHead`: grabber, title and line, art, trail, the one control, what is pinned) and the one layout of its content (`sheetBody`) |
| Tile | Owned · Equipped · Locked · Hidden · New, art first |
| Shelf | tiles in a snapped row, with drag, arrows and wheel for a mouse |
| Deck | big cards, one in the middle, one card a gesture, `onSettle` at rest |
| Poster | a place as a card with its photograph; never outlined; `hero`, the head of a place's own page, its name the page's title |
| Node | the map's tokens: a type drawn by its KIND — a fight small and grey, a gift in its own colour, the danger red and larger, Dawn the largest, in gold (`nodeSize`) — a state, and `hard`, the hard road's, red whatever it holds |
| Toggle | the switch, the only thing ever `--switch-on` |
| Logotype | Inter Black's outlines (`wordmark.ts`, generated), the eyes in the O |
| Scrap | an AMOUNT: the nut and the number as one span, rolling a change; `priced` (*Buy · 320 scrap*) and `shortOf` (*320 scrap · 40 more*) are a button's words for a price, the amount wearing the nut |
| Status bar / Home indicator | mock only, for the kit page |

## Tokens

`tokens.css` is the only place a colour, a size or a weight is written:
`--tint` is the ONLY interactive colour; `--state` teal, `--danger`,
`--gold`, `--perk` are meanings; the board's inks, the drops' three, the
geometry, the sky a route is drawn on (`--sky-dusk`, `--sky-night`,
`--sky-dawn`) and `--font-ui`. `styles.css` `@import`s it because it paints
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
  the standings, `scrapFrom`, `hosted` ([the host](host-wavedash.md)), and
  the verbs the app answers (`onPlay`,
  `onChoose`, `onHero` — a plate and a person — `onSurvivor` — a person's
  id — `onProfile`, `onSettings`, …).
- **The rebuild rule**: `onProfile` and `onSettings` redraw the TAB from a
  tab and REBUILD THE STACK from a pushed page that names its trail —
  redrawing the tab would unwind the page from under the thumb.
- `betweenPage` is the one page shape: a large title (and its accessory) —
  or, with `hero`, the page's own title in a picture that heads it, the bar
  inline and its title arriving once that has scrolled under it
  (`watchPast`, measured against the page's own scroller, so the bar's foot
  whatever the safe area over it; a page may use it for its own chrome
  too) — scrap in the nav bar opening the Camp's Shop (`openCamp`; absent on the
  free side), the tab bar (live on a pushed page too, `PageOpts.tab`),
  scrim 0.82. `equippedRows` is what a tile calls equipped. `campAt` keeps
  the Camp's part across a rebuild ([the Camp](../screens/camp.md)).
- `tabScreen(id, c)` in `between.ts` is the router.

## The HUD (`app/hud.ts`)

What sits over the board, where and why, is [the HUD screen](../screens/hud.md).

## The picker and the slots

One sheet for every choice about what is carried (`pickerSheet`), opened by
every slot ([picker](../screens/picker.md),
[decision](../decisions/2026-09-24-one-picker-and-slots-everywhere.md)).

## The rules it keeps

- A colour lives once, in `tokens.css`; no component or screen names one; a
  screen's CSS is layout only, except the screens that are art (the eye
  field, the map and a place's night, the find's halo) and the tones a
  level's facts are said in
  ([decision](../decisions/2026-09-15-the-shell-is-a-kit-and-a-colour-lives-once.md)).
- The HUD hides under any screen by one rule in `styles.css`
  ([decision](../decisions/2026-09-15-the-hud-is-the-boards-chrome-and-the-shell-takes-it-away.md)).
- A covered layer is inert ([decision](../decisions/2026-09-15-the-shell-is-a-stack.md));
  visible chrome is tappable chrome ([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md));
  chrome outranks content, and says so ([decision](../decisions/2026-09-17-visible-chrome-is-tappable-chrome.md)).
- A replacement is not an arrival — held by `scripts/smoke.mjs`, since the
  stills hold the frame clock; nor is the same screen redrawn.
- Every sheet is put away the same ways and goes the way it came: the
  release rule by `test/sheet.test.ts`, the feel in real time by
  `scripts/smoke.mjs` ([decision](../decisions/2026-09-25-every-sheet-is-put-away-the-same-ways.md)).
- The kit is the one part of the app whose correctness is its picture:
  `npm run kit` ([kit, logo, icons](../instruments/kit-logo-icons.md)) and
  `npm run shots` ([shots](../instruments/shots.md)).

## See also

- Decisions: [one word per thing, the game never explains its own design](../decisions/2026-09-21-one-word-per-thing.md)
- Screens: [the screen notes](../screens/)
- Log: [the shell](../log/2026-09-15-the-shell.md) ·
  [the sheets](../log/2026-09-25-the-sheets.md) ·
  [the tray and the rail](../log/2026-09-20-the-tray-the-rail-and-the-hud.md) ·
  [the copy pass](../log/2026-09-21-the-copy-pass-and-the-settings-router.md) ·
  [the tab bar](../log/2026-09-23-the-floating-tab-bar.md) ·
  [the board pages](../log/2026-09-26-the-board-pages.md)
