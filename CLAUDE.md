# Zombie Breakout — working notes

Touch-first 3D breakout vs a zombie horde. TypeScript + Vite + Three.js
(WebGL 2). `plan.md` is the roadmap; `docs/brief.md` the decisions in force.

## Commands

- `npm run dev` — dev server
- `npm run check` — typecheck + tests + build; must pass before a change is
  done. The typecheck is THREE projects: `tsconfig.json` (`src`, `test`, DOM
  only), `tsconfig.scripts.json` (`scripts/*.ts`, the one thing here
  allowed to see node's globals) and `tsconfig.api.json` (`api/`, the
  standings' Worker, on Cloudflare's runtime types — and the sim and meta
  it imports, checked there against a runtime with no window). `scripts/levels.ts` was outside both until
  2026-09-20 and had drifted: it is the tuning authority and it imports the
  game's own tables, so a reshaped `CONFIG` has to break it here and not at
  2 a.m. in the middle of a tuning run.
- `npm run shots` / `node scripts/smoke.mjs` — real browser, real GPU. The
  picture and the feel are the things tests cannot see; look at the PNGs.
  `--headless` keeps the real GPU (2026-09-23: Chromium's new headless runs
  on the RTX through ANGLE) and opens NO WINDOW — run a harness that way
  while the user is at the desktop; a headed one tiles in and takes focus.
- `npm run kit` — photograph the v3 kit page (`kit.html`, dev only) at the
  393 CSS px every Figma frame is drawn at, to `shots/kit.png`.
- `npm run logo` — draw the WORDMARK (2026-09-23): Inter Black's outlines
  for ZOMBIE over BREAKOUT, set at the logotype's tracking and leading, the
  horde's eyes seated in the O's counter, written as path data to
  `src/ui/kit/wordmark.ts` (generated — never edit it by hand). The font is
  a dev dependency (`@fontsource/inter`, read with `opentype.js`) and never
  ships; the mark is a drawing because typed in the platform's stack it was
  a different logo on every device, and an Arial clone on a Linux desktop.
  `--dry` measures and writes nothing.
- `npm run icons` — draw the app's icons and the link-preview card from the
  start menu's eye field, into `public/`, with a contact sheet at
  `shots/icons.png` at every size an icon is actually seen at. `--dry`
  writes nothing. The only test of an icon is looking at that sheet.
- `npm run studio` — photograph the collection's art (`studio.html`, dev only)
  into `src/ui/art/`, with a contact sheet at `shots/studio.png`. Measured as
  well as taken: an empty or cropped frame fails it. `--dry` writes nothing,
  `--q "yaw=34&frames=150"` sweeps the framing, `--only <id>` picks a sitter.
  THE WRITES PROVOKE A RELOAD (2026-09-22): the portraits land under `src/`,
  which the dev server watches, so a run that writes many files reloads the
  studio page a moment after the last one — and the sheet's screenshot over
  a page mid-reload hung for as long as it was given (three of four runs
  that wrote ten shields; never a dry run). The harness waits for the reload
  to land before it gives the GPU back and captures. The weather rows (fire,
  frost, sparks, the sigil) are `Math.random` and re-shoot a little
  differently every run, so a full run touches their files whether or not
  anything changed; shoot `--only` what changed, and `git checkout` the rest.
  **AND THE PLACES' POSTERS** (2026-09-23, `--only street,park,illuminati`):
  each place's card on Tonight is shot in the REAL GAME on the same dev
  server, not the studio's room — `?place=…&tier=…&node=…&seed=…&play&hold`
  on the baseline rows, the reference playing, a frame scored every half
  second (the crowd in the middle distance, a ball in flight out in front,
  bodies down, nothing at the bearer's reach) and the best kept, through
  `__zb.photo` (the studio's lens, the breach red out, a poster grade on
  the exposure) — `CONFIG.studio.place`. Held from the first frame, or every
  run started a different board. Shot before any file is written, since a
  write reloads that page too; a poster with no crowd or ball, or a mean
  luma outside 0.035–0.45, fails the run. On the contact sheet on the
  kit's own Poster, at a phone's card and an SE's.
- `npm run levels` — print every LEVEL of every place at every difficulty:
  what each one holds by kind, what it cost in threat points, and how the
  reference player did on it (cleared/lost, how long, lives spent, bodies
  through) — then PASS or FAIL per tier against the band it has to land in
  (`docs/levels.md`). The tuning instrument for `CONFIG.difficulty`: those
  three rows are placeholders until this says otherwise. `--place park`,
  `--tier hard`, `--no-play` narrow it; **`--ball wildfire` plays it on a
  BALL ROW** (2026-09-20), which is the sidegrade instrument — a row whose
  totals come out easier than the Standard's is strength, not skill.
  **`--paddle blade` plays it on a SHIELD ROW** (2026-09-22), the same
  instrument on the other table, and the reference knows every verb a row
  has (it taps the Ram, aims round the Frame's gap). Read
  the TOTALS for a row and not the bands — the script prints them on its
  last line now: a single edge board (the Park's
  streaming Dawn, a Nest) flips between cleared and lost on any change
  that reseeds the crowd's decisions, and it flipped a different one on
  each of five tuning passes. The noise is about eight lives either way:
  the Mattress's ceiling read 45, 32 and 40 at 0.85, 0.8 and 0.75. What
  the instrument CANNOT feel is width and pace-as-ease, because the
  reference never misses a ball — the Blade measures easier than the
  Cordon and the Frame harder for that one reason. TypeScript run by node
  directly, so it imports the game's own tables rather than a copy.
  **`--siege` plays the ENDLESS board** (2026-09-22): the reference on the
  Illuminati's climb over several seeds (`--seeds`, `--patience`), the wave
  it was put down on and where each life went, against `SIEGE_BAND` —
  nothing lost for five waves, wave 12 every time, never wave 45. The
  ordinary walk skips a siege, and so does `npm run economy`.
- `npm run economy` — how many DAYS a row costs, and whether SCRAP KEEPS A
  JOB (2026-09-21; the roguelike's since 2026-09-24). Three kinds of player
  (nightly, three a week, twice a day) walk nine weeks with every night
  played FOR REAL — the reference on the real sim, `Run` and `recordNight`
  as the app uses them (the pack from the stash, a fallen met in its place),
  the dailies rolled over, every contract taken the day it is done — and buy
  the cheapest row the day they can, then keep a stash of balls stocked,
  pack four, play one on every board worth one (a hard road, a special, a
  Nest, Brutes, Dawn), walk on from some dawns, go back for a fallen, and
  once the shelf is theirs buy LOOKS (the wardrobe). It prints the day each
  row was bought, the split of scrap by source, balls bought and lost, looks
  bought and what is left idle, then PASS/FAIL per player: the bands' own
  claim (about two, four and eight nights a row, SUMMED OVER THE SHELF UNDER
  THE TOP BAND — the 2,000 row was always the long game and with balls,
  looks, a lost shield and the pack to buy it is the last thing bought by a
  long way; the window is 0.7–1.6× those nights since scrap has more jobs
  than rows), SCRAP KEEPS A JOB (under
  fifteen nights' pay idle at the end — 8,630 sat idle by day 63 before
  balls were spent, and 6,158 still did with balls at 20–30 and no
  wardrobe), a stocked ball on a fifth to two thirds of the boards, and a
  split where no source carries more than 60 % or less than 15 % of the
  first month. `--days 21` is the quick look, `--dawn 0.8` scales how often
  the players reach dawn, `--seed` moves their luck about two days. About a
  minute. Move a price, a pay or a contract and run this before believing
  it. THE PLAYER IS THE MODEL, NOT THE SIM: what a board yields is measured,
  what a player does with a night is assumed and printed — and the model
  buys back the shield it plays when it is lost (never the Cordon, which a
  shelter hands back), which is what found the shield tax (2026-09-24: at
  40 % of the band the nightly player paid a shelf's worth in nine weeks).
  The grinder, who loses three nights in four in the model, lands its last
  paced row about five days past its window on balls alone, and that is
  the design.
- `npm run counters` — THE STASH'S INSTRUMENT (2026-09-24): every route
  level on every ball against the Standard ON THE SAME BOARD, cost = 5 ×
  lives + bodies through + 15 for a lost board, grouped by what the board's
  preview SHOWS (node type, the mix, size, streaming, the lane, the dark,
  the road), on the REFERENCE THAT CAN MISS; `--seeds`, `--ball`,
  `--perfect`, `--patch` (ball rows), `--set` (any CONFIG path), `--human`,
  `--all`, `--json`; worker threads, about a minute. And `npm run levels --
  --human` plays the table on that reference (`sim/human.ts`): the
  autopilot's catches with a 0.2 s reaction to a bounce, a landing misjudged
  by speed and distance, a 24 u/s thumb, a little aim and the dark —
  calibrated so the Street reaches dawn about three nights in four on Easy.
  Its bands are the autopilot's; read its totals. THE AUTOPILOT NEVER PAYS
  FOR PACE, which is why the Ember at four damage to everything read as
  parity for a week and measured 65 % strong here.
- `npm run sounds` — render EVERY SOUND offline on the game's own synth
  (`sounds.html`, dev only, an OfflineAudioContext with a seeded stream so a
  render is the same twice), measure each (peak, RMS over its own span,
  length to −60 dB, DC), FAIL a row that clips, vanishes or runs on, write
  the WAVs to `shots/sounds/` and photograph the sheet — waveform over
  spectrogram, a tile a row — to `shots/sounds.png` (2026-09-21). `--dry`
  writes nothing, `--only sound:blast,kill:brute` narrows it. THE ONLY TEST
  OF A SOUND IS HEARING IT: `npm run dev` then `/sounds.html` has a play
  button on every tile, and `s`/`S` in the game audition the rows in the
  live mix. The sheet is where a change is looked at first, because a
  spectrogram says whether the layers are there and a number says whether
  it clips, and neither says whether it is right. **AND `static` IS A
  NUMBER** (2026-09-21): per-octave spectral flatness over 300 Hz – 9.6 kHz
  weighted by each octave's share of the row's energy — 0 a tone, 1 white
  noise — and every HELD row (a bed layer, a wake) must read under 0.2.
  The rows every listen had called static measured 0.5; a chord, a hum, a
  chime, a crackle of pops read under 0.1. Frame it at 8192 points or a
  low throat's comb reads as noise (it did, at 2048: 0.40).
- `npm run engines` — DOES EVERY ENGINE PLAY THE SAME GAME (2026-09-23).
  Plays the Last Lodge on every ball, shield and survivor row with the
  scripted player (`follow` in `test/helpers.ts` — pointer and keys, serves
  and taps in flight; `scripts/engines-probe.ts` has no node and no DOM in
  it) in node (V8), in
  Bun and in WebKit's own `jsc` shell (JavaScriptCore), and fails if any
  state hash differs — the leaderboard's whole trust is a server replaying a
  phone's run. Bun is `BUN`, a `bun` on the PATH, or fetched once by `npx
  bun@1`; the shell is `JSC`, a `jsc` on the PATH, WebKitGTK's or macOS's.
  Playwright's WebKit will not start on this Arch box (it wants Ubuntu's ICU
  74), which is why it is not the one used. Run it whenever the sim changes
  how it computes anything. 5 s.
- `npm run api:dev` / `npm run api:smoke` / `npm run api:deploy` — THE
  STANDINGS' SERVER (2026-09-23, `api/`, `wrangler.api.jsonc`): a
  local Worker on :8787 over a LOCAL D1 database (nothing on the account is
  touched), the end-to-end check against it (it empties that database first;
  the limit on making players means a second run wants a minute's gap), and
  the deploy (migrations, then the Worker — the Paid plan, for the CPU a
  replay takes). `VITE_STANDINGS=http://localhost:8787 npm run dev` is the
  game talking to it; unset, the game has no standings at all.
- `npm run lift` — measure the chrome lift's two bounds from the live camera
  (what a corpse demands, what a live body allows). Run it whenever
  `render.camera.pitch` moves or a body plan changes; the numbers in
  `render.chromeLift` are its. `--headless` opens no window.

Under `npm run dev` only (`src/app/dev.ts`, compiled out of a build): `[` `]`
or `1`-`9` open a board of tonight's night (as many as it has), `,` `.` wind the clock an hour
(`<` `>` six), `-` `=` lower or raise the camera two degrees (`_` `+` pull
the far end in or push it out), `f` toggles the frame-cost readout (fps of
the display's Hz, render and step ms, draws, tris, the quality tier, and the
sky's clock, since the margin stopped saying the hour on 2026-09-22), `s`
`S` play the next or previous sound row centred (the rail names it), and
the HUD rail says where you are. `?quality=phone|wide` pins the tier.
`?node=0..N` does the same from a URL (clamped to the night's last board); `?pitch=42&far=0.74` re-aims the
camera (degrees from vertical; the far end's scale against the paddle row's);
`?cal=0..2` pins one of the three calibration boards at every node, which is
what the shots harness photographs; `?paddle=blade` opens on a paddle row
whether or not it is earned, and `?ball=frost` on a ball row;
`?layout=wreck` lays a named hazard layout onto the pinned board,
unjittered; **`?place=park&tier=hard` plays that CAMPAIGN** whether or not
it is earned (the real thing since 2026-09-18, not a dressing switch — a
place and a difficulty are what a night IS), and a pinned board is set there
WITH the place's own rule (`laneOf`); `?special=blood|blackout|fog|frost`
pins a special onto every board; `?sky=blood|frost` casts a named sky over
every board that has none, which is the renderer alone; `?shape=tide` pins
an arrangement onto every generated board. **`?free` boots as a FREE
player** (dev only, shapes nothing, WRITES NOTHING — the profile is sealed
like `?unlock`'s): the full game locked, the gates and the unlock sheet
where they would be. AND THE SMOKE HARNESS SAYS `place=street` on every
route stretch (2026-09-22): a fresh profile boots on the Illuminati, whose
one board never clears, so a harness that assumes the Street has to ask
for it — and so does every `npm run shots` case that shoots a route
(`night`, `map`, `preview`, `find`, `draft`, `dawn`, `paused`,
`waiting`), which photographed the temple or timed out until the night
pass (2026-09-22). The menu cases that open a loadout or a place's route
(`loadout`, the three W4 sheets, `place-tiers`, `place-level`) ask for the
Street too since 2026-09-23, and a full run goes through again — 163 of 165,
the two left being the noon ball test on the Ember and the Void (the paddle
out-shouting the ball), owed since the night pass. `?hour=`, `?seed=`, `?auto`,
`?play` as before — `?seed=` now overrides the CAMPAIGN's own seed, which
moves which arrangement each level draws and never the route, because the
route is a table. Any of `seed`, `cal`, `node`, `paddle`, `ball`, `survivor`,
`held`, `place`, `tier`, `special`, `sky`, `shape`, `play`, `auto`, `hold`,
`unlock` makes the run a SHAPED one — never written to `zb.run`, never read
back, and **it BANKS NOTHING** (`bankNight`): no scrap, no stats, nothing
unlocked. That last is not a nicety. These params are read unconditionally
and DO ship, so until 2026-09-18 `?node=6` on the live site plus one cleared
board was a dawn — and a dawn opens the next difficulty, the next place,
three contracts and every `deepest` feat. `?keep` writes such a run down
anyway, which is how `smoke.mjs` proves a night comes back across a reload
and proves the ladder opens without playing a whole night.

**THE LIST IS RECORDED, NOT RESTATED** (`app/params.ts`, 2026-09-20). Each
switch says whether it shapes AS IT IS READ, and `shaped()` is the answer to
"did any of them fire" — it was a hand-written fifteen-term `||` a hundred
lines below the parsing, which is the shape the 2026-09-18 hole had. A
switch that is never read cannot be forgotten now, because there is nowhere
else to say it, and `readParams` takes a query string rather than reading
`location`, so `test/params.test.ts` walks the whole published list. The
switches that shape only the PICTURE do not shape: `?hour=` is the
RENDERER's clock (a node's own hour, which `deepest` counts off, is
untouched), `?pitch=`/`?far=`/`?quality=` are the camera and the tier, and
`?layout=` has no pinned board without `?cal=`, which shapes already.

**AND `window.__zb` IS THE DEV SERVER'S ALONE** (2026-09-20). Every harness
drives `npx vite`, so it folds out of a deploy build the way `unlock.ts`
does. It was shipping, and `__zb.play()` was the hole above through a second
door — it banked an unearned campaign (`docs/architecture.md`).

**`?unlock` OPENS EVERYTHING, AND WRITES NOTHING** (`app/unlock.ts`,
2026-09-18). Every other switch shapes the RUN; none of them touches what
you OWN, so the half of the app that is about owning things — the shelves,
a page's states, buying, the two hidden rows, the contracts, the stats —
could only be reached by playing for it. This boots on a profile with every
row owned, 19,999 scrap, the feats long past, EVERY PLACE BEATEN AT EVERY
DIFFICULTY (so the whole chain is open and the pickers have something to
pick) with a best on each and every level held by hand, and every contract
done but UNCLAIMED (claiming is the thing there is to look at). THE PLAYER'S SAVE CANNOT BE CHANGED BY IT: `app/save.ts` is
the only file that touches storage, so `sandbox()` makes EVERY WRITE stop
there — profile, night and settings alike. Reads split on purpose: the
profile and the run answer from memory (progress, and an unlocked session
must neither inherit a real night nor delete one — `clearRun` is guarded for
that reason, since a normal boot really does remove a run it cannot read),
while the settings are read LIVE, being preferences rather than progress. It is the one dev switch genuinely NOT in the live game: it
sits behind `import.meta.env.DEV`, so `unlock.ts` tree-shakes out of the
bundle entirely — where the run-shaping params above are read
unconditionally and do ship (harmless, since a shaped run is never written
down, but present). What stays in a deploy build is the SINK's four null checks in
`save.ts`, 114 bytes, always false.
`test/unlock.test.ts` fails the day a new row's feat outruns it.

## Invariants

- **The sim never imports three.** `src/sim/*` is headless, fixed-step,
  allocation-free after construction, deterministic from (seed, input log).
  Render code reads it; nothing writes back. Tests import only the sim.
  **AND EVERY ENGINE COMPUTES IT ALIKE** (`sim/exact.ts`, 2026-09-23): no
  `Math.sin`, `cos`, `hypot`, `pow` or any other implementation-approximated
  function in the sim — `dsin`, `dcos`, `dhypot`, `powi`, built of `+ − × ÷`
  and `sqrt` — because a leaderboard replays a phone's run on a server, an
  iPhone is JavaScriptCore and a Worker is V8, and their own `sin`, `cos` and
  `hypot` DIFFER (measured, `npm run engines`). The drag reaches the sim on a
  grid (`snapTarget`) so a log is small whole numbers, and a log travels as
  bytes (`encodeFrames`, about two bytes a frame). The autopilot may use
  `Math`: it makes inputs, and the log holds what it made. **AND THE SIM HAS
  A VERSION** (`sim/version.ts`): a run carries it and the server refuses
  another version's, so BUMP `SIM_VERSION` whenever the sim or a table it
  reads plays differently — a tuning change included — and record the new
  fingerprint in `test/version.test.ts`, which fails until you do.
- **Tunable numbers live in `src/config.ts`.** Not inline. It is a BARREL
  over `src/config/` — one module per family, a table and the interface its
  rows are checked against together — so nothing that imports `CONFIG`
  ever learns a table moved. `config/units.ts` is what they are all stated
  in; `config/rows.ts` is the KEY of every table, derived once.
- **A TABLE IS ANNOTATED, NEVER CAST** (2026-09-20). Every family is
  `const X: Record<Kind, XDef> = { … }`, which is a CHECK. The
  `as Record<K, V>` this replaced is comparability, not assignability: it
  catches an extra or typo'd property and is SILENT on a missing required
  field and on a whole missing row. Measured on `CONFIG.paddles` — `slide`
  dropped from a row and the `net` row deleted outright both passed
  `npm run check`, and `slide` is the field that keeps a board from
  deadlocking. **`satisfies` is not the fix** and that is the trap: it keeps
  each row's own literal type, so `p.active`, `s.relief`, `scene.lane`,
  `n.favours` and `special.sky` stop existing on the rows that lack them:
  measured, 227 errors across 39 files. It is right only for a plain map of
  numbers (`board.cost`, `night.tierWeight`, `drops.weights`), where there is
  no optional field to widen for. A table NESTED in a bigger const cannot
  carry an annotation, so it is lifted to its own const and referenced
  (`NODE_ROWS`, `SKY_FRAMES`, `BOARD_SHAPES`, `CALIBRATION`, …).
  `docs/architecture.md` has the full account.
- **The paddle is SOLID to the horde, and the breach line is below it.**
  Bodies are blocked by the paddle, slide along it and come round the ends;
  they leave only by crossing the line beneath it. This replaced plan §2's
  rule that no ordinary zombie ever reaches the paddle (changed 2026-09-13 —
  blocking them is the point now). The blocking lives in one place,
  `Sim.blockAtPaddle`, which is also where a paddle that HURTS spends its
  `contact` — a whole point at a time through `damage()`, never per tick.
  **And the BOX rule under it is written once** (`Sim.outOfBox`,
  2026-09-20): the broad reject, the nearest-face escape for a centre swept
  inside, and the push out along the line from the nearest point. A hazard
  BAR is the same rule — CLAUDE.md has said so since the bars were built —
  and for two builds it was two copies that had drifted apart in three
  places. The one difference is a parameter: `keepClear` is the paddle's,
  because the paddle MOVES and a body it shoves must never be parked where
  it does not fit, or the board can deadlock. Held to being a no-op by
  fingerprinting 90 boards (every calibration row × every hazard layout ×
  three seeds, played by the reference) on phase, tick, kills, breaches,
  falls and `hashSim`.
- **The paddle never yields and a board can never deadlock.** The push is
  one-way — a body in the way is shoved, the paddle is not — so a held body
  must always be able to work its way off (`PaddleDef.slide`, above zero on
  every row). A perfect wall stalls the encounter, and the test suite catches
  it — over the whole table, times the widest perk stack.
- **A PADDLE IS A ROW, AND EVERY ROW IS A SIDEGRADE** (`CONFIG.paddles`,
  2026-09-15). The sim copies a row's numbers onto `Sim.paddle` at a board's
  opening and never reads the row by name again; the renderer reads its two
  colours; the meta reads how it is earned (a feat off a counter the profile
  keeps, a scrap price, or a find). Everyone walks the same seeded night and
  scrap never buys power, so a row may change the SKILL being tested and
  never the player's strength — strength stays in the perks, which multiply
  whatever row is held. The Cordon is the paddle the game shipped with, number
  for number. A sticky catch (the Net) HOLDS the ball at its offset and
  re-serves it at the speed it arrived with: the trade is time, not pace.
  **An ACTIVE is a field with ONE VERB** (`PaddleDef.active`, the Ram): a tap
  while a ball is in flight spends a charge to shove and stagger what is
  within reach of the bar, bounded by `knockMax` like every shove; the tap
  goes to `launch` first, so it never serves and pulses at once. Its charges
  are the shield's SIDE FRAMES (the bar's old end caps), never the blast
  canisters. A second verb is a decision, not a row.
  **A ROW IS AN OBJECT, AND THERE ARE TEN** (`PaddleDef.build`, 2026-09-22).
  Five rows shipped as one riot shield in five paints (the Figma's colour
  treatments), and from a camera that sees a shield's BACK and its top,
  five backs with the same dark cross were one shield; three rims read
  white at night and the Cordon and the Ram shared one. So a row carries
  a BUILD — a kit of boxes in the shield's own frame, the survivors' `gear`
  rule on the object, every x riding the live width so a perk widens the
  whole thing — its catch MATERIAL (`voice`, a row of the audio table:
  plywood knocks, a rail clangs, a net thuds, a car door bongs), what a
  catch THROWS (`fx`: sparks, dust, splinters), and a rim that is still
  the pips but may be a strip or a row of LAMPS. It is what a survivor on
  Halloway Street would have picked up: the checkpoint's riot shield (the
  Cordon), a road-works barrier whose pips are its amber lamps (the
  Barrier), a length of guardrail (the Blade), a cargo net (the Net), the
  dead cruiser's door with the glass gone (the Ram), a shop's folding
  grille (the Gate), a sash window with the middle pane out (the Frame), a
  bus shelter's lit panel (the Beacon), somebody's front door (the Door),
  a mattress (the Mattress). NO TWO ROWS SHARE A RIM COLOUR
  (`test/paddles.test.ts`), the sim's box is untouched by any of it, and
  the shields are PHOTOGRAPHED in the studio now, alone and turned to face
  the lens, in a frame of their own. THE FIVE VERBS OF 2026-09-22, one a
  row and each a number the sim copies: `unfold` (the Gate — the width
  follows `Sim.streak`, half to full over eight clean catches, folded by a
  lost ball, moved at a rate so a fold is ticks and never a snap, and the
  width is in the hash), `hole` (the Frame — the middle 0.6 is open to the
  ball, swept and ejected as two panels; bodies lean on the whole bar),
  `lure` (the Beacon — added to every body's `track` in `decide`, and the
  row throws real light through `SceneLight.glows`, appended after the
  balls fill it), `english` (the Door — a catch on the move bends the
  return by the bar's own `vx`, to `max`, never over `PADDLE.maxReturn`)
  and `ceiling` (the Mattress — the ball never comes off it over a share
  of the ball row's cap). MEASURED, every one, against the Cordon's 35
  lives and 180 through: Barrier 33/185, Blade 29/155, Net 42/215, Ram
  38/200, Gate 39/192, Frame 43/239, Beacon 36/188, Door 35/202, Mattress
  32/183. THREE LESSONS: the Frame's cost is STRUCTURAL (no catch nearer
  the centre than the gap plus the ball, so no return steeper than 24°)
  and nothing pays it back for a reference that never misses — its width
  is the Blade's narrowness in reverse; the Beacon's lure alone was
  STRENGTH (28/162: a crowd walking straight at the bar is a crowd the
  ball meets head-on) and is priced by a smooth panel bodies get round in
  half the time (`slide` 1.8); and a ball that LOSES pace cannot be paid
  for at all (a negative gain with a floor: 106/474; gain 0: 60/302),
  because a shield's whole worth to the crowd is contacts a second — so
  the Mattress is a ceiling, not a damper. The reference on the Frame
  treats a body in the dead cone as out of reach, the way it treats one
  past the open wall, and when the wall clamps the bar it lands the ball
  further along the panel rather than back in the gap: all ten of its
  lost balls before that were AT WALL. Not taken: a dozer that pushes
  leaning bodies (a third stand-in-the-way row), a dish with a curved
  rule (unreadable from above), a mirror (removes aim), a real two-panel
  bar (the Frame for a fifth of the code).
  **AND A ROW HAS A WEIGHT** (`PaddleDef.weight`, `PADDLE.lag`,
  `PADDLE.heaviest`, the second pass, 2026-09-22): ONE number for how the
  bar answers the thumb. At 1 it is the Cordon's rule exactly (measured:
  35/180, unchanged). Over 1 it is HEAVY — `lag` × (weight − 1) seconds to
  full pace on every reversal, BRAKING at the same rate early so it never
  overshoots the thumb (the discrete rule, v²/2a plus half a tick of v;
  the continuous one overshot by a tenth), a cap over the ROOT of the
  weight, the bearer leaning harder; under 1 it is LIGHT — no lag, a
  higher cap, and the touch drag carrying it further than the thumb
  (`main.ts` folds the gain over the weight into the drag feel; a mouse
  feels weight through the sim alone). THE CAP IS WHAT COSTS BALLS AND
  THE LAG IS WHAT A THUMB FEELS: on the Door at 1.4 a cap of 40 over the
  weight cost the reference seven lives alone and 80 ms of lag five, so
  the cap went to the root and the lag stayed. The carried pace is in the
  hash. Never over `heaviest` (1.4, 80 ms), a test holds it, and no row is
  there: the Door came down from 1.4 (47/238 — a bar still moving at the
  catch bends the ball, so a heavy door's lag and its english compound) to
  1.3. Weights: Door, Ram and Mattress 1.3; Barrier 1.15; Gate 1.1; Cordon
  and Frame 1; Beacon 0.9; Net 0.8; Blade 0.7. MEASURED WITH WEIGHT:
  Barrier 29/170, Blade 28/136, Net 39/200, Ram 41/190, Gate 42/210,
  Beacon 37/185, Door 42/210, Mattress 35/194 — and the Frame 57/299 at a
  pane's width of opening (0.85, asked for so it could be seen), the
  hardest row on the table for a reference that cannot lead a ball round
  a cone. THE DOOR SWINGS (`ShieldBuild.swing`: a yaw about its hinge on
  the bearer's sprung lean, the free edge trailing and rocking back, the
  sim's box unturned, `max` under a ball's radius at the free end); AN
  OBJECT GIVES (`ShieldBuild.give`, a multiplier on the catch's absorb: a
  mattress sinks, a net gives, a rail barely moves); and THE FRAME'S
  OPENING IS A PANE WIDE (0.85 from 0.6, because this camera puts the
  bearer over the middle of every shield and the whole opening sat behind
  him) with the bearer kept in the MIDDLE — the top and bottom rails run
  across the opening, so he carries it by the rails as he would, and the
  opening shows past his shoulders. A build that stood him behind one pane
  (`stand`) was tried the same afternoon and taken out. Not taken: spring
  overshoot (imprecise), weight on the ball's pace (the ball's table),
  weight as a perk (strength).
- **THE BEARER HAS A LIGHT OF HIS OWN** (`render.paddle.hero`, 2026-09-22):
  a pale light from behind and above him, the camera's side, on the whole
  rig through the balls' per-instance term, `gain` × `SkyState.night` —
  after the night pass he was a dark-blue figure on a moonlit blue road,
  the thing the player tracks every frame and the hardest to find. It finds
  the faces the camera sees (his back, the helmet's top, the shield's
  back), costs no light, and is gone by day, when the sun reads him.
- **THE PADDLE IS A SHIELD-BEARER** (`render/paddle.ts`, `render/bearer.ts`,
  2026-09-15). The sim's paddle box is unchanged; what is DRAWN is a survivor
  on the horde's own bone table, braced behind a riot shield whose front face
  is the box's front edge. The bearer is posed, not animated: a braced base
  pose, a side-step whose phase rides distance and never crosses its feet, a
  sprung lean that skids past what feet can do (the drag's top speed is 40
  u/s), and both arms SOLVED onto the shield's handles every frame
  (`solveArm`, a two-bone IK with a pole, after the dead kit's). Events are
  envelopes: a catch is an absorb that rings down, a bash a lunge, a breach a
  glance over the shoulder it went past, a loss a slump; the head watches the
  nearest ball. A cleared board stands the bearer up and grounds the shield
  for the 900 ms before the result screen; an overrun sinks it.
- **THE PADDLE IS STILL THE HUD** (`app/hud.ts`), and the readouts moved onto
  the bearer: the SHIELD PIPS are the shield's top rim in lit segments, in two
  spans either side of the stretch the helmet covers (`rim.headGap`), odd
  left and even right, so no pip is ever behind the head; BLAST CHARGES are
  canisters on the bearer's back, the surface this camera looks down onto;
  an ACTIVE's charges are the shield's side frames; a DROP STATE
  is the hue the lit rim takes (the ball's glow's colour); and a bearer with
  no pips left SAGS (`bracePose`'s `worn`). The margin keeps only what is
  checked between rallies — score, the hour, a hairline of progress — and
  DIMS to 30 % while a ball is in flight (`Sim.inFlight`).
  **…AND THE COUNTING IS THE TRAY'S** (`.tray`, `ui/icon.ts`, 2026-09-20),
  in the APRON under the breach line — the only band on screen never played
  in (50 CSS px on the shortest phone, 68 on a desktop). Lives and shield
  pips left, what you are carrying right, a drawn glyph each at 13px. THIS
  IS THE RULE ABOVE FOLLOWED, NOT BROKEN: what is DRAWN ON the bearer stays
  his — the rim's colour, the sag, the canisters as objects — and what moved
  is the COUNT, because a count has to be READ and the bearer is a poor
  place to read one from (measured at 3× on a phone: a rim pip is 20 × 4 CSS
  px and a canister 3 × 7, on a target that slides and leans as you drag
  it). The lives came OFF the margin in the same change, so every fact has
  one home. A spent glyph stays at 16 % rather than vanishing, or the row
  reflows and reads as twitching. PIERCE IS THE ONE THAT HAD NO READOUT
  ANYWHERE — armed on the catch, opening only at the first contact, with
  the ball's glow silent for the whole wait — so armed is the lance alone
  and running is the lance over a fuse emptying along a track. A life is
  `--ink` and a pip is `--state`: red is the breach line's and the eyes',
  and a row of red hearts sits an inch under the red line. The right side
  holds everything that is ON — the pierce window, blast charges, an
  ACTIVE's charges, and the RELIEF's watch (lit while the unit drives, dim
  while you do; it was a line under the hour in three wordings, and the two
  reasons it is not driving are the opening card's to say). THE MARGIN IS
  TWO ANCHORS since: score left, the menu glyph right (the hour came off on
  2026-09-22; the rally bullet below says why).
  **EVERY TRANSIENT CARD IS A RAIL UNDER THE MARGIN**
  (`.rail`, 2026-09-20): small type, three deep, each card's kind carried by
  a 4px dot, a repeat bumping a COUNT rather than taking a slot, and the
  LOWEST RANK dropped when a fourth arrives — never the newest. A DROP
  CAUGHT IS CARDED (restored 2026-09-20, leading with the drop's own
  silhouette rather than the dot): cutting it was right about blast and
  pierce, which the tray counts, and never right about MULTI, which is not
  a held thing at all. So is the BARRICADE going down, the one hazard event
  whose consequence you cannot see coming. It does not
  dim in flight, which is the margin's rule applied and not broken: the
  margin is reference checked between rallies, a card is an event. It
  replaced one line at 38 % of the screen's height in 26px caps, across the
  lane and one slot deep, which measured 8–13 cards on a hard board with
  25–39 % of them wiped before they were read. A drop caught gets NO card —
  the rim's colour and the bearer's canisters are the readout — and a life
  is one card however it went. The board's name is the rail's WIDE card at
  its opening, the name leading and the place, special and watch beneath,
  said when the board is first SEEN (`announceBoard`), because a card fired
  under Tonight has faded before anyone can read it. **PADDLE IS THE CODE'S WORD, SHIELD IS
  THE PLAYER'S:** every string on screen says shield (the *Shields* shelf,
  the *Shield* slot, *Choose a shield*, the find's chip, the perks' lines,
  the shelf's portrait of the object); `CONFIG.paddles`, `Sim.paddle`,
  `SurvivorKit.paddle` and `?paddle=` stay, because renaming a save field
  is a migration for nothing.
- **THE HOUR IS OFF, THE CORNER GLYPH SAYS WHERE THE PAUSE IS, AND THE RALLY
  IS THE COMBO** (`app/hud.ts`, `SCORE.rally`, `SCORE.combo`,
  `render.hitstop`, 2026-09-22). The hour left the margin: nothing in play
  acts on it — the sky says it, the board's card names it at the opening,
  the map says how far the night has gone — and a number is on screen only
  where the player does something with it (the dev readout under `f`
  carries it now). Where it stood is a THREE-BAR GLYPH, a real button that
  does what the top edge does: the edge was tappable chrome nobody could
  see, which is the visible-chrome rule broken the other way round. THE
  RALLY IS THE SIM'S (`Sim.streak`: clean catches in a row, reset by any
  lost ball, a lost life or a fresh board, folded by `hashSim`) so that the
  HUD's count and the music's climb are ONE number — it was a second
  counter in `audio/plan.ts`, and `MUSIC.streak.at` now READS
  `SCORE.rally.tiers`. Drawn centred under the top edge from three catches,
  popping on every catch, `--state` at six and `--gold` at fourteen (the
  beats the two chime notes land on), red and FALLING on a loss. It does
  not dim in flight, being the event of the rally and not reference, and IT
  PAYS NOTHING YET: whether a rally should pay is a decision to make after
  watching it, not before. A MULTI-KILL (`Sim.flightKills`, bodies put
  down since the last catch or serve — fire, an arc and a blast count, they
  are the throw's doing) is MARKED AT THE SPOT from three, `×3`, the ONE
  number that floats in the lane: a body's own score never varies, so "+50"
  on every corpse is a label, and the rail's measurement (8–13 cards on a
  hard board, a quarter to a third wiped unread) was of a far quieter thing
  than a number a contact. It is DOM, projected once through `Stage.screen`
  at birth and never following the camera's slide — one mark a throw, a
  heavier count moving it to the new body. The score KICKS on an award,
  harder at the heaviest body's score; a BREACH PULSES THE FRAME red (a
  bloom up from the line for a pip, the whole edge for a life — losing was
  the quietest thing on screen); and A BRUTE DOWN HOLDS THE WORLD 70 ms
  (`render.hitstop`, `main.ts`: no ticks and a dt of 0 to the puppets, the
  fx and the sprites, while the shake, the clock, the air and the HUD's
  timers run on — of the classic juice list it was the one missing, and the
  log, the hash and the replay never learn it happened). The breach line
  already breathed with pressure (`Sim.threat`), so nothing was added
  there. Pops, the fall and the flash go through the Web Animations API
  and honour reduced motion (the count still changes; the flash is half as
  strong). Not taken: a number per kill, combo text, a kill counter, a
  visible timer, a rally that pays.
- **The shield's body is never emissive, and teal means STATE.** The panel
  and the bearer are the cel material under the hour's light, sampling the
  lamp field where they stand, the bearer's palette lit by the hour the way
  the horde's is; only the rim, the canisters and the caps glow. A row
  brings the shield's colour (which the helmet takes as the kit's one
  accent) and the rim's, never a different kind of effect. `--state` teal is
  the shield and "equipped", never a body colour. The BALL TEST is measured,
  not reasoned: `npm run shots` reads the brightest pixel of the whole rig
  and of the ball off the drawing buffer at 22:00 and at noon (`__zb.sample`)
  and fails a row that out-shouts the thing you are meant to track.
- **A BALL IS A ROW, AND EVERY ROW IS A SIDEGRADE** (`CONFIG.balls`,
  2026-09-16), the paddles' law on the balls' table. The sim copies a row's
  numbers onto `Sim.ball` at a board's opening (speed, cap, damage, knock,
  gain, drops, the chill, the plough, the burn) and never reads the row by
  name again; every ball on a board is the same row, because `serve` hands
  out `ballKind` and a split inherits its parent. A row changes the SKILL
  being tested — pace (Ember), control (Frost), momentum (Bowling), a rush
  (Wildfire) — never the player's strength. **A ROW'S HIT MAY NAME A KIND**
  (`BallDef.vs`, 2026-09-24, the eighth verb): the Ember's four is a brute's
  alone. **AND PARITY IS MEASURED ON THE REFERENCE THAT CAN MISS**: every row
  within about 15 % of the Standard's cost on `npm run counters`. The Ember
  at four for everything was 65 % strong and had looked like parity only
  because the autopilot never pays for pace. Being the RIGHT BALL FOR A KIND
  OF BOARD is the claim the stash rests on, and it needs boards that are what
  they say — a Brutes board was 5 % brutes and a Nest 30 % runners until
  the board pass. The Standard is the ball the
  game shipped with, number for number. A row's verbs are `chill` (a hit
  body walks at a fraction of its pace for a while, with a longer stagger),
  `plough` (it carries on through a body it PUT DOWN, and is still returned
  by one it only hurt) and `burn` (below); a fourth verb is a decision, not
  a row. It is earned like a paddle — a feat, a price, or a find — and a
  `hidden` row is the shelf's question mark until its feat is done. The
  Figma's Scatter was not taken (a split is the multi drop's state; three
  balls is strength, not skill) and neither was Ember's drawn trade of a
  shorter glow, because sight is the guardrail. **The Ember's glow went
  from orange-red to GOLD** (2026-09-20) when the Wildfire took open flame:
  a hot coal against a fire, so the two warm rows read apart in the fog.
  **TEN ROWS SINCE 2026-09-21**, and the verbs are seven: `arc` (a body it
  puts down passes the charge to the nearest body within reach, two hops,
  a point each, every body it lands on JOLTED across the lane — a shove,
  never a stop), `pull` (every body within reach of a ball in flight is
  DRAWN to it, position and drift target both, and follows it home; what
  it puts down is `Corpse.taken` — no fan, no stain, the road takes it as
  it falls), `charge` (`Ball.charge` is units flown since the last BODY, a
  point per `per` over the hit up to `max`, a wall and a catch keep it, a
  body spends it) and `rift` (a side wall is a door: out through one, in
  through the other at the same height and heading, `px` moved with it;
  the boarded stretch is still a wall and an open one still loses it).
  THE ARC IS THE LESSON: chain lightning in a game about damage throughput
  cannot be paid for by the chain — on every touch the reference lost 1
  life over both places at every tier against the Standard's 35, with no
  stagger on the hops 9, released by a kill 2, jolted across the lane 3,
  with no jolt at all 1 — and is paid for with the Frost's pace and
  `drops` 0, the Lantern's trade run the other way (32 and 175). The
  instrument's NOISE is about eight lives either way: the same row re-run
  lands a different edge board, so a row is read as a band against 35 and
  180 and never as a number, and one band failing on a ball row (the
  Arc's Park Medium Cache) is an edge board, which is what CLAUDE.md said
  about the bands before. The Void is the one feat written against LOSING
  (`overruns`, a new `ContractStat` summed off the per-band chart the
  stats page keeps), a consolation on a losing streak. A row is measured
  by a wrapper that mutates `CONFIG.balls.<row>` before importing
  `scripts/levels.ts` — the tables are plain objects, so a sweep needs no
  flag on the script.
  **AND THE VOID IS THE OTHER LESSON: A RATE IS PER SECOND, AND THE BALL
  DOES NOT STAY** (2026-09-21). At `rate` 1.0 the row measured parity (34
  and 185) and read as NOTHING, and both were true at once — a 10 u/s ball
  is within reach of any one body for about 0.4 s, so a flyby moved a
  walker 0.11–0.18 units, a THIRD of its own 0.42 radius and less than it
  walks unaided in that time (probed: one parked body, one ball, nothing
  else acting; the totals can say a verb is paid for and say nothing about
  whether it can be SEEN). At 3.0 a pass moves it about half a unit, a
  body's width clear of the rank, priced in `drops` 1 → 0.4 — the burn
  verb's lever on a row that already UNMAKES what it kills — for 33 and
  176. NEITHER `speed` NOR `cap` CAN PAY FOR A PULL: a slower ball dwells
  longer in its own reach and pulls harder per pass, so cutting pace
  refunds the cost — `gain` pays only because it thins the CONTACTS, not
  because it slows the ball. **A WIDER `reach` IS THE STRONGEST LEVER THE
  VERB HAS, and this file said the opposite for a day.** The weight is
  `1 - gap/reach`, so widening RAISES it at every gap inside the old radius
  and lengthens the dwell on top: probed at 1 u of offset, a pass moves a
  walker 0.469 at reach 1.8 and 0.761 at 3.2 on the same rate. Reach alone
  to 2.6 took the row to 17 and 106 and 3.0 at rate 4.5 to 7 and 44 — so
  the shipped 2.6 at rate 4.0 costs BOTH remaining prices, `drops` to 0 and
  `gain` to 0.4, for 34 and 177. **AND THE PULL STOPS AT THE BALL'S SURFACE**, which is a fix and
  not a taste: `sweepPointCircle` refuses a hit it STARTS inside, rightly,
  for every other caller — and the pull is the only thing in the sim that
  moves a body ONTO a ball rather than the ball onto a body. At 1.0 it
  could never close the gap between two ticks; at 3.0 it can, and then the
  body sits AROUND the ball, every later sweep begins inside it, and the
  ball leaves the far side having hit nothing (measured: a gathered walker
  overlapped by 0.41 with no `kill`, where the Standard killed the same
  body). The step is clamped to `d - (b.r + z.r)`, which leaves `c` at
  zero rather than under it and hands the hit to the ball's own sweep.
  **AND THE ARC'S CHAIN STOPPED HURTING SO THAT IT COULD FIRE**
  (2026-09-21, the second pass). Measured over all 57 levels, a kill's
  charge found a neighbour 41 % of the time and landed 0.74 hops: the row's
  one verb, absent from three kills in five. Widening it is unaffordable
  WHILE THE HOPS HURT — reach 1.6 alone is 13 and 99 — and that is the
  paragraph above read forwards, the chain's DAMAGE being the strength;
  the row's pace and its drops were spent already and a bigger `jolt`
  cannot pay either (a cost, yes, since it scatters the ranks a later chain
  would have used, but a weak and non-monotonic one: 3.0 is 9 and 77, 5.0
  is 18 and 109). So `arc.damage` goes to 0 and the row buys its pace and
  its economy BACK — 1.8 of reach, three hops, the Standard's speed and cap,
  `drops` restored to 1 — for 32 and 171, which is where the row already
  stood, at 81 % of kills chaining and 2.12 hops landing. THREE TIMES THE
  LIGHTNING AT THE SAME STRENGTH. A hop still throws its body across the
  lane and still marks it shocked; it no longer takes a point of hp, and
  `damage(z, 0, …)` is what does that — hp untouched, the knock still
  applied. The alternative, one line away: reach 1.3 with the hops still
  hurting, paid at speed 8 and cap 11, is 32 and 183 and buys 41 % → 45 %,
  which is a number nobody feels.
- **A STILL CANNOT SEE A TENTH OF A SECOND** (2026-09-21). `npm run shots`
  waits 240 ms after a case for the board card's fade, and the frame loop
  keeps animating presentation while the sim is held, so a sprite alive a
  tenth of a second is in the pool at its own tick (a probe measured 52
  spawned and the brightest pixel 1.0 at the target) and gone by the
  shutter. The Arc's bolt lives a fifth now and its sparks nearly half;
  anything shorter is the probe's to prove, never the still's. And a STREAK
  (`Sprites.streak`, a puff laid from a point to a point) puts its length
  on the quad's x, the RAY cell's own axis — the stretched puffs turn their
  y to their motion, and a streak turned that way is a dash across its
  own line. The SIGILS are a sixth draw (`vfxSigils`): a mark that TURNS is
  not a mark the marks pool knows.
- **BURN IS THE THIRD VERB, AND IT WAS THE DECISION** (`BallDef.burn`,
  `Sim.burn`, the Wildfire, 2026-09-20). Chill and plough are instant and
  single-body; burn is the first verb that acts OVER TIME and BETWEEN
  bodies, which is why it earned the row rather than being a bigger
  number. A body the ball hits is ALIGHT for the row's seconds
  (`Zombie.burnUntil`), takes `dps` a second carried as a fraction and
  spent a whole point at a time (`scorch` — hp is an integer everywhere
  else), and on its own clock tries to pass the fire to every neighbour
  within `reach` of its hull with `chance`, off the BURNING body's own
  `Prng` so a spread roll shifts nobody else's decisions. FOUR KNOBS KEEP
  IT: every generation burns `decay` × as long and one under `min` never
  catches (a chain is three deep and dies); never more than `cap` alight
  at once, past which the fire spreads no further; A FIRE KILL DROPS
  NOTHING (the fire consumed it — the economy's lever on a verb that kills
  without the ball touching); and A BURNING BODY PANICS: it stops holding
  and walks at `panic` × its pace, which is the row's honest cost rather
  than a number tax — the front rank you set alight is the front rank
  running at you. A burn tick is its own event (`burn`), not a `hit`: an
  arm comes off with a BLOW and there was none, so the puppet chars the
  body instead. `Corpse.burned` is the picture's — a charred body burning
  down for a moment over a scorch — and a corpse never spreads anything.
  THE TRAIL SETS NOTHING ALIGHT, and that line is held on purpose: a
  ball's path leaving live fire on the road is a wall across the lane in
  ten seconds and nobody can read the board through it. Every number was
  MEASURED (`npm run levels --ball wildfire`, the totals against the
  Standard's): 3 s at 0.7 hp/s with panic 1.3 came out a third stronger
  than the Standard for the reference (22 lives to 35, 131 through to
  180); 2.5 s at 0.5 hp/s, cap 16, panic 1.3 is parity (33 to 35, 183 to
  180) and the shipped row. The reference never misses a ball, so what
  registers for it is the panic and the drops; a player pays the panic
  harder. Replay state, folded by `hashSim`; `test/balls.test.ts` holds
  the shape.
- **THE SOUND IS SYNTHESIZED, NEVER RECORDED, AND A SOUND IS A ROW**
  (`src/audio/`, `CONFIG.audio`, `config/audio.ts`, 2026-09-21). Nothing
  binary: every sound is layers — `tone` (a pitch envelope), `noise` (a
  colour through a filter with its own envelope), `modal` (a MATERIAL: a
  burst exciting a bank of damped resonators, the modes a table so a riot
  shield never shares a thunk with a wall), `voice` (a THROAT: a sawtooth
  through three vowel formants, wandering, trembling, roughened), `pings`
  — realized on Web Audio the moment it is needed (`synth.ts`), the noise
  and each place's ROOM (an impulse response: early taps, a darkening
  tail) baked at boot from a seed (`bake.ts`, pure, tested). THE PLANNER
  IS PURE (`plan.ts`): `fx.ts`'s switch for the ear, over the same pooled
  events — `EVENTS: Record<EventKind, …>` is the check that every kind says
  what it plays; a kill resolves by body AND ball (`KILLS` + the row's
  `BallVoice.kill`), a catch by drop, a lost ball by where it went, and
  every contact lays the BALL ROW'S NOTE over the material's sound. Force
  (speed over cap on a contact, weight on a kill, type on a throat: the
  runner high), jitter per row, and COALESCING (a repeat inside the row's
  window folds into the last and makes the next louder for it) are what
  keep a tide readable. The engine (`audio.ts`) is three buses into a
  limiter, a soft clip on the effects, one convolver as the room, a DUCK
  before the air for a breach, a life and a blast; voices are budgeted like
  the floor (`voices` per row, a cap by tier, the lowest priority stolen,
  a 10 ms fade never a cut); x is pan and y is distance (quieter, darker,
  more room — no HRTF, the camera never turns). The WAKES are a loop per
  ball riding speed; the FEET fire by distance walked (`mix.stride`), the
  Relief's a servo; the AIR (`beds.ts`) is a few layers — birds with the
  dawn, the WIND ON THE SCENERY'S OWN GUST (`scenery.air()`, so what you
  hear moves the litter), and a MURMUR beyond the ceiling riding what is
  queued: the horde is heard before it is seen, which is the one thing
  about sound that is information. SILENCE IS THE DEFAULT AND MUSIC IS AN EVENT (after
  Breath of the Wild): no bed of music; a struck `chime` for a find and a
  contract done, the score's sparse cues in play, and the ENDINGS on the
  score's own instruments (the ninth pass, below).
  THE UNLOCK is the first gesture anywhere (capture listeners on the
  window, off once running, re-armed when iOS interrupts); a hidden page
  SUSPENDS the context (`audio.hidden`) and `sound: 'off'` does the same;
  `Settings.sound` is the one switch (`mix.levels`). Presentation, like
  `render/`: reads the sim, never writes back, never imports three,
  `Math.random` for the jitter as `fx.ts`. `EVERY NUMBER IS MEASURED` by
  `npm run sounds` (first pass: five rows clipped raw, the throats read
  −28 dB and took `voiceBoost`; modal modes pass a fifth of their burst
  and take `modalBoost`) and heard by nobody yet but the author's
  spectrograms — the groans are the row to listen to first, being the one
  a synth may not carry, and if they do not hold, a generated bank of
  eight is the one place a recording would be justified. (They did not
  hold, and the user chose to stay synthesized with FEWER, better voices:
  the seventh pass, below.)
  **THE WIND IS LOW AND SLOW, NEVER A HISS** (the second pass, the same
  day, after the first listen): the first wind was brown noise through a
  BANDPASS at 380 Hz at half the mix plus a pink whistle at 2.5 kHz, and it
  was heard as "constant static, real loud" — the one thing about the
  first pass that was wrong, and it was the loudest thing. Wind is felt in
  the chest and heard in the gusts: two brown noises through a LOWPASS at
  200 Hz that breathes, panned apart, opening to 3× in a gust; the whistle
  at a thirtieth of that, ×5 in a gust; the Standard's wake a dark pink
  whisper that only rises at pace. A bed layer is measured at a level of 1
  on the sheet and heard at `mix.air` × the layer's gain in the game.
  **AND A CONTACT IS A NOTE** (`audio/key.ts`, `MUSIC`, `tuned`, the same
  pass): every ball row's `tone` layers are TUNED — quantized onto the
  nearest note of the board's KEY (a root per place, the Street in D and
  the Park in F; a scale per hour, minor pentatonic under the lamps and
  major once they are off, so the dawn is heard as a change of mode) and
  moved a scale step per ZONE across the lane (`zones` 6), so the lane is
  a keyboard and a rally is a melody the paddle writes. Pentatonic both
  ways so a tide of contacts landing together is a chord and never a
  wrong note; a tuned layer drops its jitter and its velocity pitch,
  because out of tune is worse than repeated — the material under it (the
  shield's ring, the concrete's knock) keeps both. The Frost's shatter and
  the Comet's sparks are tuned `pings` (the scale's notes inside the band:
  an arpeggio), the drops' catches are chords, the shell's chimes and taps
  land in key. The `KILL` and the throats stay untuned: a death is not a
  note. Rows keep their timbre — a sine, a triangle, a square, glass, a
  sub — which is how ten balls stay ten and all of them in tune.
  **NOTHING IN FLIGHT IS STATIC** (the third pass, after the second
  listen): "ember in flight, frost in flight, standard in flight, wildfire
  in flight, park buzz, park rustle" were every steady filtered noise in
  the table, and a filtered noise held still is static whatever it is
  called. A WAKE'S NOISE IS BROWN OR LOWPASSED UNDER 500 Hz (a roar, a
  rumble, a breath — `test/audio.test.ts` holds it), FIRE IS POPS
  (`WakePops`: short bursts at an uneven rate that rises with speed, over a
  low roar — a crackle is impulses, never a hiss), glass and lanterns are
  TUNED SHIMMERS (`WakeTone.tuned`, a `detune` pair that beats and stays a
  pair), the Standard is SILENT in flight (the contacts are its sound),
  the lamps HUM (three sines, never a square through a band) and the
  leaves FLUTTER (a fast random amplitude, deep) and live in the gusts.
  `audio/wake.ts` is one module the engine and the sheet share. AND THE
  SHEET IS THE MIX: a bed layer is rendered at `mix.air` × its gain, not
  at 1 — the first sheet played every layer at full and was heard as a
  wall the game never plays. THE RALLY CLIMBS (`MUSIC.streak`): clean
  catches in a row lift every tuned note three degrees (a fifth in both
  pentatonics), then five (an octave), two chime notes say so, and a lost
  ball drops it back — combat music entering quietly, as a system. A KILL
  IS A CHORD: every ball row voices its kill with a tuned note of its own
  (the Bowling and the Void the root an octave down, the Lantern a fifth
  up, the Wildfire a dyad). (The drone's third said the mode until the
  seventh pass took the drone out; the score's lines are minor under the
  lamps and major at dawn now.)
  **THE THROAT'S BREATH IS THE VOWEL WHISPERED** (the fourth pass, after
  the third listen): "near, commit, enter, fall, dive, launch, cleared,
  walker/runner/brute put down" all carried static, and the one thing they
  share is the `voice` layer — whose breath was raw white noise through a
  wide bandpass MIXED BESIDE the voice, which is static by construction. The
  breath now goes INTO THE SAME FORMANTS as the sawtooth (`mix.breath` of
  it), so it is a whisper of the same vowel; the saw is TILTED by a lowpass
  (`mix.tilt`) before the formants; the tremor is mostly PITCH
  (`mix.vibrato` cents) with a little amplitude (`mix.tremolo`); and the
  roughness is BAKED SLOW NOISE (`bake.wobble`, `synth.modulate`,
  `mix.wobbleHz`) on the gain and a little on the pitch — every slow
  modulator in the engine (the throat's roughness, a wake's flicker, the
  lamps' stutter, the leaves' flutter) was brown noise through a biquad at
  8–14 Hz, and a biquad that low leaks hiss into the thing it modulates.
  The kills' wet slaps and the dive's scrape went pink; the throw's air is
  a resonant whoosh, not a highpassed hiss. THE GUST IS 0..1 at
  `scenery.air()` (its raw peak is 1.56, and the park's wind was sized to
  1 and gusted to 1.56 — "the park wind gets too loud"). AND THE TALLY
  COUNTS (`Ceremony.tally`'s cue) — a tick every 45 ms and a chime where
  it lands, until the ninth pass made the count a run (below).
  **THE MUSIC IS THE PLAYER'S OWN MP3s, FOUND BY THE BUILD** (`src/audio/
  music/track-N.mp3`, `audio/music.ts`, the fifth pass): one `import.meta.
  glob`, the portraits' pattern — Vite hashes each file into `/assets/` and
  hands the player URLs, so a new track is a new file and nothing else.
  TWO DECKS, STREAMED: an `<audio>` element each behind a
  MediaElementAudioSourceNode (never `decodeAudioData` — a five-minute
  track is fifty megabytes of floats on a phone), alternating with a
  crossfade of `mix.music.fade`; a deck's gain is only the crossfade, the
  level is the bus's. THE BLESSING: a media element may only start inside
  a gesture and on iOS that is per ELEMENT, so the engine's unlock plays
  both decks on a generated instant of silence and pauses them, and a
  timer may start them after. The music has its own bus into the master
  (through the limiter, so a loud track cannot ride over a breach), a
  duck of its own (`mix.duck.music`), and `mix.music.inPlay` on the road —
  on a NODE OF ITS OWN (`musicIn`), because the duck and the road's share
  on one param fought and the duck lost. `Settings.musicInPlay` keeps it
  for between boards. EVERY TRACK NEEDS A ROW IN `ASSETS.md`: it is the
  first thing in the repo that is not the repo's own. And THE ONE SWITCH
  BECAME A LEVEL PER BUS (`Settings.effects/air/music/shell`, each a
  `Level` — `mix.levels` holds the gain, loud over 1 on purpose with the
  limiter as the ceiling) on a SOUND PAGE off Settings (W21c); the old
  `sound` field is read once more as the default the four salvage against.
  `m` under `npm run dev` skips to the next track. THE MUSIC IS QUIET AND
  BETWEEN BOARDS BY DEFAULT (`Settings.music` 'quiet', `musicInPlay`
  false, 2026-09-21): under the game, not over it, and the road is the
  sounds' — a player who wants it there turns it on.
  **THE AIR IS IN KEY, AND A GUST IS A NOTE** (the sixth pass, after the
  fifth listen, 2026-09-21): "background noises like humming", "this wind
  sound that comes on sometimes is almost pure noise, hard on the hearing".
  Five airs were filtered noises with a tone or two among them, and the
  gust lifted the whistle SIX TIMES (`gust: 5`) — that was the wind that
  comes on. So every held layer went TONAL, on the board's key: a pad, the
  lamps' hum on the root (the mains at 100 Hz against a root in D was a
  tritone, which is what "humming" was), crickets and a shimmer of leaves
  on the scale, and a field piano — all of which the seventh pass took
  out again (below). What stayed: THE WIND SINGS (`whistle`, replacing
  the hiss) — a gust's voice is an Aeolian tone, a sine on a note of the
  key's upper octave with its octave under it on the other side, swelling
  in late in the gust (`curve` 1.6) and rising less than a semitone as it
  peaks, the next note picked a step or two along the scale WHILE IT IS
  SILENT, so a night of gusts is a slow pentatonic wander. **AND THE AIR
  IS THE BOARD'S: BETWEEN BOARDS IT STANDS DOWN** (`mix.menus` 0.4 → 0.1,
  `mix.air` 0.6 → 0.5, the same listen): between boards the player's own
  track is playing in a key of its own, and two tonal beds in two keys is
  the one thing that cannot be mixed. The air steps aside for the music
  exactly as the music steps aside for the board (`mix.music.inPlay`).
  TUNED CONTENT CARRIES FAR FURTHER THAN NOISE AT THE SAME RMS — the pad
  measured 6 dB under the drone it replaced and was heard as louder — so
  nothing musical in the air may sit over the murmur, which is the one
  layer of it that is information (`test/audio.test.ts`). The one held
  noise is the BREATH (`wind`): brown under 110 Hz, a gust opening it to
  165 and lifting it at most 1.8× (`test/audio.test.ts` holds a noise
  layer's `gust` to 1).
  **THE HORDE HAS TWO VOICES, AND THE SCORE IS A MUSIC BOX** (the seventh
  pass, 2026-09-22, after "a lot of zombie sounds that all sound very
  similar and not very good", "the background music during the game is
  not pleasant", and Breath of the Wild, Goosebumps and Are You Afraid of
  the Dark? as the models). The user chose to stay SYNTHESIZED with fewer
  voices over a recorded or generated bank. SEVEN rows spoke on one throat
  — walking in, deciding on the line, a flinch at a ball, a yelp over the
  edge, a groan inside every kill, and the bearer's grunts — and now TWO
  do, each a small BANK (`SoundDef.variants`, one picked per instance by
  `layersOf`): a MOAN (three shapes) is a body that has DECIDED ON THE
  LINE, and a ROAR (two) is a brute. `THROATS` says who speaks: a walker
  walking in never, a body at the line a third of the time, a brute
  arriving always; a flinch is silent (`EVENTS.near` null); a kill is a
  thud and the ball's note, never a groan; the bearer does not grunt (the
  throw is air, the dive is air and a landing, a cleared board is the
  shield grounded). THE THROAT IS BETTER, NOT ONLY RARER (`synth.ts`
  `throat`): the mouth MOVES (`vowelTo`, the formants gliding — a held
  vowel is a filtered buzz), the pitch has a LINE (`arch`, up a third of
  the way in and falling away, the contour a moan is known by, where it
  was a random wander), the throat CREAKS (`fry`, the saw's level swung
  by a sine an octave under it — period doubling), a brute GROWLS
  (`growl`, the slow noise played at 34 Hz), a moan is darker (`tilt`),
  and every modulation acts on a stage BEFORE the envelope so it dies
  with the sound (it rode the envelope's own param and swung the tail
  round zero; the spectrograms of the old rows showed it as a deep pulse
  every tenth of a second). THE MURMUR IS THE SAME MOANS, FAR
  (`BED.murmur`): one at a time from anywhere across the lane, lowpassed,
  lower, mostly in the room, quicker the more is queued — it was three
  sawtooth throats HELD on an open fifth, a chord and not a crowd — so the
  horde has one voice. THE AIR IS MOSTLY SILENCE: the pad, the lamps' hum,
  the crickets, the shimmer and the field piano went — four held tonal
  beds under every second of a board were what "not pleasant" meant, and
  a random walk on a scale has no tune — and in their place is THE SCORE
  (`audio/score.ts`, `BED.score`): a CUE lands on the bar every 16–34 s,
  a WRITTEN motif on a MUSIC BOX (`tine`: a long fundamental, a twin a
  hair sharp for the shimmer, the tine's own 6.27× partial, a pin's
  click), a phrase on a THEREMIN (a sine with a triangle for the reed,
  sliding between notes, the vibrato arriving late on every note), or the
  box answered by the theremin; and when the crowd on the board is THICK
  (`pizz.on` 12 bodies) a low PIZZICATO (`pluck`: a string's harmonics
  and a finger's snap) walks under it for a PHRASE of four bars and then
  RESTS four to eight, louder with the threat — combat music entering as
  a system, never a loop (a park board holds eighty bodies for minutes).
  The lines are minor with the sixth and the raised seventh under the
  lamps — the lullaby's intervals — and major at dawn, when the theremin
  stops; exact semitones over the place's root FOLDED INTO EACH
  INSTRUMENT'S REGISTER (`registerRoot`), never quantized onto the
  contacts' pentatonic. Only while a board is played and no track of the
  player's is. A `sine` material is additive in every register (the
  switch from a filter to a sine by ring is a change of timbre) and has
  its transient from `click`. LEVELS ARE THE OLD AIR'S, MEASURED: the box
  peaks near the field piano (−26 dB on the sheet), the theremin's RMS
  near the pad's (at first it read −29.6, eleven over the pad the listen
  had already called too much). `npm run sounds` has a tile per motif,
  phrase and pizzicato bar (`score:*`), held to the static band like the
  air; `shots/sounds-before/` is the pass before, rendered from HEAD for an
  A/B; and `__zb.audio().score` counts cues and bars, so
  `scripts/smoke.mjs` proves the score plays on a live board and not
  under a screen.
  **THE BALLS, HEARD WELL: A FLIGHT IS A FLOURISH, NOT A DRONE** (the
  eighth pass, 2026-09-22, after "the arc ball and the frost ball sound
  good but it is too constant"). Five rows HELD a tone for as long as the
  ball flew — the Frost a beating pair at 2.6 kHz, where the ear is
  sharpest, the Arc a sawtooth buzz whose level barely followed speed, the
  Lantern, the Comet and the Rift a hum — and a rally is a minute: the
  pad's mistake again. A wake's BODY now swells after every launch and
  contact (`audio.ts` `kick`: a wall, the shield or a hazard names its
  ball; a body the ball nearest it) over `mix.wake.attack`, so the hit's
  own transient is heard first, and falls back over the row's `tail` to
  its `rest` (`WakeDef`): a held tone rests at 0.15 or under (a test holds
  it), a roar or a rolling rumble keeps a floor because a fire does not
  go out between hits. What TICKS is heard all through, thicker after a
  hit: the Frost's GLINTS (tuned sine pings, the key's notes in its band)
  and the Arc's SNAPS (its own `pops`) in place of the whine and the buzz.
  Over all of it a level the engine sets per frame: quieter up the lane
  (`far`), fuller coming AT the shield and thinner going away (`approach`,
  `recede` — you hear it coming), only the ball nearest the shield in full
  (`others`), and the wakes stepping back as a rally runs long
  (`fatigue`) so the notes carry it. Measured with a contact every 0.9 s,
  the Frost's flight is 5.7 dB under what it was and the Arc's 6.4, and
  both are near silence between hits. THE ARC'S CHAIN IS A RUN: every hop
  was the same zap on one tick, folded by the coalescing; each is a tuned
  zing now, a scale step over the last and `mix.arcStep` after it, folded
  only against its own hop. A CONTACT HAS A HAND IN IT (`mix.contact`): a
  row that answers force is heard through a lowpass from `soft` at a crawl
  to `hard` at the cap, every secondary layer takes its own level within ±
  `vary` (round-robin — `Shape.vary`), and a WALL takes the ball's pace
  like any contact: its force was the hit's NORMAL over the cap, a
  constant, until now, and `wallTrim` keeps the walls where that constant
  had them on average.
  **A SOUND NEVER STOPS THE GAME** (2026-09-22, after a crash in play:
  "Failed to execute 'start' on 'AudioBufferSourceNode'"). The eighth
  pass's flourish read seconds-since-contact, and a contact is stamped
  `mix.lookahead` AHEAD of the clock, so for a frame after every hit it was
  negative: a negative envelope, a negative rate of pops and glints, and a
  loop that counted backwards in time until a source started at a negative
  time threw — up through `audio.update`, the frame loop, and onto the
  fatal screen, on the Arc and the Frost. Three fixes, each enough alone:
  `flourish()` clamps (pure, tested at negative, zero, NaN and infinite
  times); every source starts and stops through `startAt`/`stopAt`, which
  make a bad time now and a bad offset 0; the tick loops schedule at most
  `MAX_TICKS` a frame; and every entry point of the engine is `guarded` —
  a throw is skipped and said once in the console, and the board plays on.
  THE ARC'S HOP IS A STRIKE AND A NOTE: a crack, a zap sweeping down, a
  crackle and the jolt in the body, with the tuned zing over it — the zing
  alone could not be heard as lightning.
  **THE STREET DOES NOT SQUEAK** (2026-09-22, after "a squeaking noise
  like mice or birds … happening too often"). Counted on the reference's
  street play: the dawn BIRDS were 140 chirps a minute at full morning — a
  phrase of two to five every 0.6–2.4 s, each detuned at random at 2.2–3.8
  kHz, through the last boards of every street night (04:00 on) — against
  4 car hits and 3 lamp sparks a minute. A call now: two or three notes of
  the key a step apart, 1.7–2.7 kHz, a gentle rise, one every 8–18 s at
  full morning and sparser before it, at about half the level. The
  `rattle` in a car's, a bin's and a case's hit was three TONE pings at
  random pitches (a chirp on a third of the street's wall hits) and is
  three clicks of noise; the lamp's spark sits lower and rests 7 s; and the
  crow's caw, which nothing played, is gone.
  **A BOARD ENDS IN THE VOICE IT WAS PLAYED IN** (the ninth pass,
  2026-09-22, `audio/finale.ts`, `FINALE`, `Audio.finale`). The endings
  were a chime per star, a chime for the verdict, four chimes at dawn and
  nothing on a loss — and the star chord was a MAJOR triad laid over a
  minor key, so the second star was out of tune on every night board. They
  are played on the score's instruments now, every note an exact frequency
  off the key's root folded into its register (`tineAt`, `bellAt`,
  `pluckAt`, `playTheremin`, `playBox` from `score.ts`). THE COUNT IS A
  RUN: a music-box note each time the rolling score reaches a new step of
  the key (`tickStep`), a bell where a roll lands, and the TOTAL locking in
  — a low pluck, a sub, the triad struck in bells (`Ceremony.tally`'s cue
  hears the value, so the last landing is known). THE STARS CLIMB THE KEY'S
  OWN TRIAD (`triad`: its third is whichever the hour's scale holds),
  fuller at every star — the box and a glint of glass, the box and a bell,
  then the octave, the whole chord, a low bloom and a sparkle — and a star
  NOT earned is its note muted, so a one-star board is felt. THE VERDICT IS
  THE CADENCE: down in minor for one star, up to a major chord for two
  (a minor piece ending major), the theremin rising over bells for three.
  A LOSS IS THE MUSIC BOX WINDING DOWN — a falling line, each note later,
  flatter and softer — under the theremin's wail and a low muted pluck,
  played as the overrun's screen comes up (`main.ts`, never for a night
  walked away from). THE DAWN is the box's dawn line in MAJOR over a warm
  swell, the chord in bells, and the birds. THE AIR STEPS BACK for all of
  it (`finale('begin', seconds)` ducks the player's music and the street's
  air). A tap that lands the card at once (`Ceremony.skipped`) hears only
  the total and the verdict. Levels measured on the sheet (`finale:*`
  tiles): three stars −7 dB, the count −8, dawn −9, two stars −11, the
  loss −13.5 and one star −14 — a build, and under the find's −5.6. The
  six ceremony rows of the shell's table (tick, land, star, perfect,
  verdict, dawn) are gone.
- **THE PARTICLES ARE SPRITES FROM TWO POOLS, AND THE ATLAS IS BAKED**
  (`render/vfx.ts`, `CONFIG.vfx`, 2026-09-20). Every soft thing in the
  street that is not a box — flame, sparks, smoke, frost, dust, ichor
  mist, a cold breath — is a camera-facing quad from one of two
  InstancedMeshes: ENERGY, additive, for anything that is light; MATTER,
  normal-blended, for anything that is stuff. Plus two flat pools of
  MARKS on the road (rime, additive; scorch, the blood's own multiply).
  Four draw calls for the whole vocabulary, none in the depth pass, a pool
  with nothing alive drawing nothing. CPU-stepped in typed arrays the way
  `fx.ts`'s debris is — a few hundred a frame is nothing beside posing
  192 bodies, and what a phone feels is FILL, so the levers are sprite
  size and the pools. The atlas is eight cells drawn at boot by `paint.ts`
  (four flame licks, a soot puff, a spark, a six-point flake, a shard):
  nothing binary ships, and a cell is a function. The lick is the one
  cell with COLOUR in it — a hot core and a warm edge are two colours at
  once, which a tint can scale and never draw. A PUFF IS A ROW
  (`PuffDef`): pool, cells, life, size and growth, speed, rise, gravity,
  drag, spin, a three-stop colour ramp, alpha, a step toward the eye (a
  flame on a body's chest is INSIDE its boxes; the lift puts it on the
  near face). MOTION IS THE READ, NOT COLOUR, the drops' law on weather:
  fire RISES and flickers, frost FALLS and lingers, so the two never read
  as each other in the fog. Who fires what: the BALL RIG spawns a row's
  `wake` by DISTANCE in flight (the same density at any frame rate) and
  by TIME at rest (a waiting fireball still burns in the bearer's hand,
  and its portrait has flames); the VIEW dresses a body that is alight or
  chilled and a burned corpse; `fx.ts` answers events — the blast is a
  detonation now (a flash, a ring of licks, embers, a smoke ring, a
  scorch) and not thirty-six grey cubes, a brute's landing throws dust,
  the barricade breathes concrete dust, a kill has an ichor mist beside
  its gore fan, the Frost's kill SHATTERS (ice does not bleed) and its
  rebounds leave rime. A burning body also LIGHTS ITSELF through the same
  `glowLight` term the balls use, from within, which is the strongest read
  a fire on a body has and costs no light; a chilled one goes to ice in
  `paint`. Nothing here reads the sim or writes to it; the randomness is
  `Math.random`, as the debris's is. Not taken: a GPU-integrated particle
  (cheaper on the one thing that is not the cost, and it cannot react
  mid-life), a flipbook PNG, heat haze and bloom (post, forbidden), fire
  spreading to the set, burning bodies lighting their neighbours (the glow
  budget is six), ambient ash.
  **…AND THEY ARE DRAWN THE WAY BREATH OF THE WILD DRAWS THEM** (the second
  pass, the same day). The first pass was soft radial gradients that faded
  out, and on a phone still a lick was a glow blob and smoke was fog. A
  cell is COVERAGE, a CORE mask and an EROSION noise now, and the fragment
  posterises the core into FLAT TONES with a hard edge (`vfx.tones`: a rim
  in shade, the tint, a core lifted toward white — three for light, two for
  stuff), disappears by EROSION (a threshold rising over the puff's `erode`
  window eats it from the thin edges inward; the silhouette stays crisp
  until it is gone — the noise weighted 0.72 against the coverage, because
  at 0.55 a smoke puff stayed a round bubble to the end), STRETCHES along
  its own motion as the camera sees it (`stretch`: a spark is a streak from
  the ray cell, a lick leans into its rise, dust elongates and relaxes),
  POPS in over its first tenth (`pop`), and draws an ASPECT of its own
  (`vfx.aspect`) so nothing is a uniform circle. The blast is STAGED the
  way that game's bomb is: a spiky star core with rays blasting out, the
  rings, licks thrown outward and half the cubes as shrapnel — three fast
  beats — then embers that fall and lit smoke that lingers, the two slow
  ones. Smoke is soot with a warm underside (measured twice: a dark blob was
  nothing at night, lifted a fifth to white it was a chain of pale bubbles).
  A burning body lays a warm pool IN the road (`Sprites.light` →
  `groundPool`, rewritten every frame — the ball's own pool on a body, and
  most of what makes fire read as light); the Frost trails hard-edged CRYSTALS from the shard cell,
  shatters bigger and tints a chilled body to ice at 0.5. A paused board
  spawns no weather (`View.update`'s `emit`); what is in the air finishes.
- **The ball collides only with live, arcade-owned hitboxes.** Corpses and
  effects never change a rebound. Its stretch, squash and roll are
  presentation: `CONFIG.ball.r` is the hit shape for every row. The board's
  HAZARDS are arcade-owned (below), so a wreck rebounds and a corpse still
  never does.
- **A HAZARD IS THE BOARD'S, NEVER THE SCENE'S** (2026-09-16, the street
  levels pass). What stands in the lane is gameplay, so it lives on the
  ENCOUNTER (`EncounterDef.blocks/bars/gap`) and comes from
  `CONFIG.board.layouts` — the `shapes` law applied to what stands still: a
  threat band, a weight, one row drawn per generated board, seeded. `clear`
  at weight 10 keeps hazards occasional, nothing spawns one under threat
  2.2, and the CALIBRATION BOARDS never carry one — they are the tuning
  reference. A BLOCK is a static circle (the ball rebounds, the horde
  flows around it on crowd pressure and its own drift — no pathfinding, no
  formation); a BAR is a box with the paddle's slide rule, PLUS a mind:
  the slide alone stalemated against a body's own drift (measured, two
  walkers parked on the corner after 120 s), so a held body's `tx` AND
  `lane` move past the open end — rubble changes a walker's mind, never
  just its position. A bar touches at most ONE wall. A GAP
  (`WallGapDef`, sides only — the far end is the horde's door and its wall
  is invisible) STARTS BOARDED AND FAILS UNDER HITS (2026-09-16,
  `hazard.gapHits`): plywood planks patch the broken barricade, every ball
  hit inside the span knocks planks down (`gapCrack`, then `gapBreak`),
  and only at zero is the wall open and the ball lost through it — the
  player can refuse to feed it, which is what makes a gap a skill test
  rather than an ambush. The planks are drawn by `view.ts` off `Sim.gapHp`
  — the ONE piece of the set that changes mid-board, which is why it is
  not the dresser's. A gap is rare (weight 1, threat 5+), carries its own
  threat REBATED off the body budget, and must be SEEN: the dresser breaks
  the barricade across it, drops a toppled piece in the gutter, and marks
  the lips (and a bar's open end) with knocked-over amber warning lamps,
  blinking like the dead signal. One source draws and collides: the dresser stands the same rows
  the sim reads (`Dressing.hazardFrom` marks whose boxes are whose), and
  W6's preview says the hazard before it is walked into
  (`EncounterDef.hazardLine`; a gap wears the danger chip). Guardrails are
  tests (`test/hazard.test.ts`): the lane is never sealed for the widest
  body, nothing stands in the paddle or commit bands, an unplayed bar
  board still empties, and a hazard board always ENDS — a gap board is
  allowed to be lost, which is its design, so the horde-tuning clearability
  test strips hazards first. `?layout=<name>` pins a row onto a cal board
  for the shots harness. **THE SIGHT TEST IS MEASURED** (the `hazard-sight`
  checks, 2026-09-16): the ball is parked at the closest reachable point on
  every side of every hazard and its brightest pixel read — a 1.42-tall
  dumpster hid it completely (0.11), which is why the mid-lane props are
  purpose-built LOW (`cases`, `binspill`, `dumpsterlow`, tops ≤ 0.75, held
  by test) and the car passes only because its circles stand proud of its
  nose. THE DUMPSTER STANDS UPRIGHT AND LOW (2026-09-20): it was tipped on
  its side with its wheels in the air, and from a camera looking straight
  down on it a box with its wheels up read as UPSIDE DOWN, not shoved over
  — so it is on its wheels at 0.69, lids thrown back flat on the road. A ball
  lost through the gap draws a ring WHERE it left (`fx`, `ballLost`) — a
  life mark dropping with no ring at the hole reads as the game cheating —
  and the road-not-taken row carries the other road's hazard line too. A
  decal pushed during dressing is silently clobbered by the shadow pass's
  slot reservation; hazard skids and stains are collected and pushed beside
  `stains()`, after it.
- **A PLACE'S ONE RULE IS A HAZARD ROW, AND THE PARK IS THE FIRST**
  (`SceneDef.lane`, `laneOf` in `meta/board.ts`, 2026-09-18). A scene
  changes the set, never the game — so the one thing a place may change
  about play is a row of the board's own hazard vocabulary, merged onto
  every board played there by the generator, and the sim never learns the
  place's name. THE PARK'S is the terrace: a gap that is OPEN from the
  first tick (`WallGapDef.open`, no planks, `Sim.gapFree`) at the STEPS by
  the shield, and a TRIP (`EncounterDef.trip`) up the same side — the
  knee-high edging where the ball rebounds and a body goes over. Two prices
  and both MEASURED: a ball down the steps costs THE RALLY, NOT A LIFE
  (`Sim.loseBall`, `stats.overEdge`; the ring at the hole is amber, red is
  a life's language) — the three-unit hole mid-lane it started as cost the
  reference 1.4 to 2 balls a board against none on the street, the short
  stair by the shield still one, every one a ricochet coming down and not
  one a serve, over thirty boards; a body whose centre crosses the edge, or
  one within `hazard.tripReach` shoved toward it by a hit, FALLS
  (`Sim.fall`, `stats.falls`): out of the fight for `fallScore` of its
  row, no drop rolled, a corpse marked `fell` that the puppets drop the
  terrace's depth (`Puppets.dropDepth`) — the shove alone moved a walker
  half a unit and took a body every ten boards. A place with a gap never
  draws a gap layout (one open wall is a rule, two is a sieve). The
  reference player knows an open wall (`overTheEdge` in `autopilot.ts`):
  a catch aimed through it is a ball thrown away. Water was designed for
  the open side and declined. `test/park.test.ts` holds all of it.
- **THE GROUND HAS A HEIGHT PER SIDE** (`groundHeightAt` in `dress.ts`,
  `ground.drop`, 2026-09-18). The park's left flank is a sunken garden
  nine tenths of a unit BELOW the road; the right is a lawn above it.
  Everything that stands, scurries, blows or lands on a flank asks that one
  function — the dresser, the litter, the painted pools, the rats, the far
  crowd, the fallen — never `pavementHeight` alone. The retaining wall is
  a `repeat` on the lower lawn whose cap stands a hand above the path.
  A `line` rule names its sides (`left`, `right`), what lies in the gap
  (`fallen`: the street's toppled jersey, the park's steps) and what runs
  along the trip (`trip`: the edging); a `scatter` or `cluster` names a
  `side`; `treeline` is the park's `crossing`; a `PropBox` may `roll` (a
  tent's roof, a leaning limb, a slide's chute); a lawn's grain carries
  MOWN STRIPES (`GrainDef.stripes`). Twenty-two props of its own, all
  boxes, every one built for THIS camera: a lamp is its lantern; a bench is its slats;
  a bandstand is a round floor, eight posts, three roof tiers and a
  festoon; the gate's piers and arch stand over the lane past where any
  body can appear; and the trees are GROWN (below).
- **A ROUND THING IS A CYLINDER, AND A THIN UPRIGHT IS A STICK**
  (`PropBox.round`, `pools.round`, `set.roundSides`, 2026-09-18). The
  bandstand's floor, the fountain's basin and the roundabout's deck were
  built by `turned` — same-size SQUARES stacked at equal angles, called an
  octagon. The union of those is a STAR: a square's corner stands 1.41× as
  far out as its own edge, so the silhouette rippled 41 % and this camera,
  which looks straight down on all three, drew a sixteen-toothed cog, a
  gear and a red asterisk. An inscribed-rectangle `disc` fixed the ripple
  (8 %) and was itself replaced the same day, because a round thing wants
  to BE round: a `round` box is drawn from a UNIT CYLINDER in a second
  instanced mesh — diameter 1 across x and z, height 1, so a `size` scales
  it exactly as it scales the unit cube and an uneven one is an elliptical
  column. That is the whole cost of circles in this set: ONE extra
  geometry, and two draws (the main pass and the depth pass) for every
  round thing on the board, paid only where there is one — the street's
  round mesh has a count of zero and draws nothing, which is why it still
  reads 37 draws and the park reads 39. A cylinder is bounded by its own
  box, so every footprint and every lane test reads it conservatively and
  no rule had to learn it exists. The bandstand is 15 of them (two plinth
  discs, three roof tiers, a two-piece finial, eight turned columns) and
  the fountain 9, which is all 24 the park stands — a count that had been
  written down as 12 + 9 + the roundabout's 2 and drifted as the bandstand
  grew, so it is MEASURED now (2026-09-20) rather than recited.
  **AND THE PLAYGROUND IS GONE, ALL THREE OF IT.** The swings (an A-frame,
  a beam, two hanging seats) and the slide (stringers, a ladder, a chute
  on a roll) went on 2026-09-18: made of thin uprights, and from forty
  units up looking into a sunken garden a thin upright is a loose stick,
  so both read as a jumble at every hour. THE ROUNDABOUT WENT ON
  2026-09-20, and it is the sharper lesson — it was kept precisely because
  it is FLAT and ROUND, which is what this camera reads best, and what it
  read as from straight above was a FERRIS WHEEL lying in the garden: a
  red disc with four spokes and a rail. Reading CLEARLY and reading RIGHT
  are not the same test, and a confident shape says the wrong thing
  confidently. The same call as the motorbike and the tipped dumpster.
- **A CROWN IS A FOOTPRINT, A BENCH FACES SOMETHING, AND AN AVENUE IS NOT
  A WALL** (2026-09-18, the placement pass). Three faults, one cause —
  nothing in the rules knew what a thing LOOKS like, only where its feet
  were. (1) `propBounds`' `ground` flag counts only boxes low enough to
  stand in the way, so a lamp's arm cannot fence off the pavement behind
  it; a bush's feet are its three stems, so the scatter happily stood its
  whole canopy over what it was placed beside (the garden's roundabout,
  since removed). A LEAF box now counts however high it sits, because a
  canopy is exactly how much room a tree takes on a lawn. (2) Benches were a `scatter` on a band at any angle, so half of
  them had their backs to the thing worth sitting for: on the promenade
  they are a `repeat` at a fixed yaw facing the path, and in the garden
  they say what they LOOK AT (`DressRule.face`, a sim point the dresser
  solves the yaw from — two at the bandstand, one at the fountain). (3)
  Nine trees on the right flank closed into one unbroken mass the moment
  the crowns grew; an avenue is trees you can see the path BETWEEN, so it
  is three at nine units with two behind, and the hedge stops at the near
  half so the far one opens onto the field instead of fencing it. A park
  board went ~1710 boxes → ~1400.
- **A CROWD IS BODIES ON THE BOARD, NEVER A PICTURE OF THEM BESIDE IT**
  (`SceneDef.horde`, `pools.zombies` 64, 2026-09-18). A far crowd of
  silhouettes — a mass in the murk beyond the ceiling, then bands pressing
  at the railing and climbing out of the garden — was built and CUT the
  same day: two draws and a per-frame walk for something that read as
  clutter at the top of the frame and as competition at the fences, with
  nothing to hit. What the Park has instead is MORE HORDE: the live pool
  went 32 → 96 and the corpse pool with it (the puppet mesh is sized from
  them — 192 bodies of 32 boxes in the same two draw calls; posing them is
  CPU and the dev readout's render time on a phone is the test), and a
  place may say how much horde its boards bring (`horde.budget` × the
  threat's budget, `horde.cap` on the board at once, under the pool, and
  `horde.pace` stretching every wave's arrival) — the park's 1.3× the
  street's, eighty at once, arriving at 2.6× the time (3 / 90 / 1.4 until
  the horde's hp went up, 2026-09-19: a budget is a claim about WORK and
  the walker's second hit doubled the work behind every point, so the crowd
  came down a step and the arrival gaps went up two). THE PACE IS WHY THE
  ROUNDS ARE LONG: a crowd fed as fast as it is put down is a short round
  however big it is — a ball puts down one a contact and in a dense crowd
  every flight is a contact (measured: three times the bodies at the
  street's pace added nothing to the round). The street keeps
  `board.maxBodies` at 28 and pace 1, so its nights are the nights they
  were. Measured against the reference: 9–130 bodies a board on Easy,
  rounds of 66–273 s, every level cleared for two lives across the night.
- **A SHAPE MAY STREAM** (`BoardShape.stream`, `board.maxTotal`,
  `Sim.total`, `Sim.queued()`, 2026-09-18). The live pool is a cap on the
  CROWD, never on the board: `scheduleHorde` writes every body as an entry,
  sorts them by the tick they walk on, arms the first pool's worth into
  slots and QUEUES the rest; a slot whose body has died, breached or fallen
  is re-armed with the next in line (`spawnDue`), no sooner than
  `rearmTicks` after it freed, so the corpse it left is drawn once before
  the block is a new body. A body's own stream is seeded by its index in
  WAVE order (`arm`), so a board that fits the pool is the board it always
  was, byte for byte; `hashSim` folds the queue; `remaining()` counts it;
  the HUD's hairline is over `total`. THE TIDE is the first streaming row:
  park only, threat 4.5 up, 2.2× the budget on top of the park's own,
  weighted 2 — more bodies than the live pool at every tier, the brutes
  last, up to `board.maxTotal`. THAT MULTIPLIER IS HELD BY A TEST, not a
  taste: it was cut to 1.1 during the 2026-09-19 tuning and the Park's Dawn
  stopped exceeding the pool, which stopped it STREAMING — and a siege that
  fits in the pool is not a siege, it is a big board (`test/park.test.ts`).
  A hundred bodies is minutes, not seconds: a ball puts down about one a
  contact, and nothing changes that.
- **A SPECIAL ROUND HAS A SKY** (`CONFIG.sky.variants`, `EncounterDef.sky`,
  `castSky` in `render/sky.ts`, 2026-09-18). A CAST over the hour's light —
  per-channel multipliers on the key, fill, murk, haze, shadow, mist and body
  tint, applied by how far on the LAMPS are, so it belongs to the dark hours
  and the morning is untouched. It was drawn per DATE for a whole night,
  weighted, so everyone on the same date saw the same moon; a level you can
  learn cannot also be a different colour each time you walk it, so the
  weights went with the daily and a cast now belongs to a SPECIAL you chose
  to walk into. A clear night is clear. The other two knobs a special has are
  the same shape: `EncounterDef.lamps` scales the hour's lamp gain (the
  blackout — applied BEFORE the cast, so both agree about how dark it is, and
  the ground's pools, the sprite shadows, the mist and the balls' glow all
  follow, since every one of them reads `sky.lamps`), and `EncounterDef.fog`
  overrides where the murk begins and how deep it closes (`setMurk` in
  `render/fog.ts`, a module-level override because `fogNear`, `fogFar` and
  `hazeAt` have to agree). The murk test still holds: nothing in play may
  ever be fogged. `clear` carries the weight; `frost` is a hard
  cold moon; `blood` is WINE, never red, because red is the breach line's
  and the walkers' eyes' (the first cut went red and the road went with
  it). The ball test measures every cast like any hour. `Scenery.cast`
  pins one for `?sky=`.
- **A PLACE KEEPS ITS OWN CLOCK** (`CampaignDef.from`/`span`, 2026-09-18).
  The Street runs 22:00 to 08:00 and the Park 23:00 to 05:00, and a place's
  hours sit INSIDE `CONFIG.night.from`/`span`, which stay the canonical
  night that `pastDusk`, the hour bands and the stats dial are stated
  against — so the Park's six hours land in the bands they always did and
  nothing downstream had to learn a second clock. It was a per-place list of
  allowed bands (`SceneDef.bands`) with a fix-up pass over the seeded route;
  a campaign names its own hours and there is nothing to fix up.
- **THE BALL IS A RIG** (`render/ball.ts`, 2026-09-16), the way the paddle
  is: one module draws the sphere, its halo and trail, its two shadows, the
  pool it lights on the road and the light it lands on bodies, and reads the
  sim. ONE MATERIAL FOR THE SET: the row's core banded against the hour's
  key with a shade floor (the shade side is the GLOW's hue, never black —
  the ball is its own light), a fresnel rim in the glow colour, one hot
  specular dot, and a seam band so a rolling ball reads as rolling; rows
  differ by attributes, never by shader (the Frost is `cut`, flat-shaded).
  It ROLLS about the axis across its path, the stretch applied in world
  space (T·A·S·A⁻¹·R) so the roll never tumbles the ellipsoid, the
  orientation carried as a quaternion so a rebound reverses the roll rather
  than snapping it. It throws THE KEY'S REAL SHADOW AND ONLY THAT, from an
  invisible proxy at the UNLIFTED position — the horde's second shadow, the
  lamps' sprite, was dropped from the ball (2026-09-16): it exists only
  while the lamps are on, which is exactly when the glow is brightest, and
  a ball that lights the road cannot also lay a dark smear inside its own
  pool. THE ENERGY GOES INTO THE WORLD: the
  halo hugs the ball, and the glow is spent as a pool on the road and as
  `SceneLight.glows` — the balls' light, a colour per instance every cel
  material adds beside the lamps' float (`glowLight`) — both fading with
  the hour's `lamps`. The old look was a flat-shaded emissive icosahedron
  under a halo three radii wide: no terminator, no highlight, no shadow, a
  bright round smear.
- **A WAITING BALL IS HELD UP IN THE BEARER'S HAND** (`shield.hold`,
  `PaddleRig.held`), beside the helmet, and drawn there; the serve blends
  it from the hand onto the sim's own ball over `ballFx.serveBlend`, which
  reads as the throw, and the lift ramps in after. Geometry, not mood: the
  sim seats a waiting ball just beyond the box's front edge, and from this
  camera that spot is behind the shield AND behind the bearer's own chest,
  a unit nearer the camera than the ball — no lift short of a unit shows
  it, so at rest the ball was a glow leaking round the bearer's back. Two
  other answers failed: on the rim (the rim and the helmet project to the
  same screen height, and the helmet is nearer) and leaning the shield back
  to 26° (measured: no change, the panel was never the occluder).
- **…and the PICTURE has to agree, so the chrome rides the RAY TO THE EYE,
  and takes what the neighbourhood allows.** The ball sits on the road and
  every settled corpse crests above it, so a ball passing over a corpse went
  through it and the depth buffer was right. A step along the ray from the
  ball to the eye (`render.chromeLift`, `render/lift.ts`, which drops also
  ride) is pure depth and moves nothing on screen — the ball draws on the
  same pixel and still wins the test. Both demands are MEASURED (`npm run
  lift`) and under this camera they no longer leave a gap: a brute's corpse
  demands 1.14 and a runner's trunk at contact allows 0.063 before the ball
  shows through it (2026-09-23, after the character pass reshaped both; a
  floor, since the tool casts against whole unit boxes and a shaped box is
  inside its own). So
  the lift is SITUATIONAL — `far` with nothing living within `reach` of the
  ball, `near` at contact, the slide along the ray so only the depth test
  sees it. Re-measure when the pitch moves OR A BODY CHANGES SHAPE. Occlusion is
  decided at the same SCREEN POSITION, never the same z — reasoning it at
  the same z is how the first value came out half what it needed to be.
- **A family of things is a table, not a code path.** `CONFIG.zombies`,
  `CONFIG.balls` and `CONFIG.paddles` are rows both halves read; a new
  zombie, ball or paddle is a new row. **And its KEYS are a table too**
  (`config/rows.ts`, 2026-09-20): `PLACES`, `TIERS`, `BALL_KINDS`,
  `PADDLE_KINDS`, `SURVIVOR_KINDS`, `ZOMBIE_TYPES`, `DROP_KINDS`,
  `SPECIAL_KINDS`, `NODE_TYPES`, `PERK_IDS`, `CONTRACT_IDS` — never
  `Object.keys(CONFIG.x) as K[]` at a call site, which had been written out
  fifty-one times and had already grown a second, private tier list beside
  `meta/profile.ts`'s. (`DRAG_FEELS` and `QUALITIES` stay in
  `meta/settings.ts`, which owns their types; `config/` may not import
  `meta/`.) A ball row brings its two colours,
  how far its light reaches, whether it is cut or smooth and how strong its
  seam is — never a different kind of effect — and a STATE (pierce, blast)
  tints the glow, never the core, so an upgraded ball still reads as itself.
- **No physics from render dt.** The loop accumulates and steps `sim.dt`;
  fx are presentation-only.
- **Bodies are boxes, in two draw calls.** `render/body.ts` is the bone
  table; `render/puppet.ts` draws every zombie and corpse from one
  InstancedMesh (+ one for eyes). A new body feature is a pose generator in
  `render/gait.ts`, not a new mesh. **THE BOXES ARE SHAPED** (the character
  pass, 2026-09-23, after Breath of the Wild; `docs/architecture.md` has the
  account): a per-instance `shape` TAPERS a box and BEVELS its edges in the
  vertex shader (`render/shapebox.ts` — the box's own 24 vertices and 32
  stitch triangles that open into chamfers), so a thigh narrows to the knee
  and an edge catches light; still one unit geometry, still one draw. THE
  SHADOW IS CAST FROM PLAIN BOXES: a third InstancedMesh sharing the
  bodies' matrices and shapes draws nothing in the main pass (`count` 0 in
  `onBeforeRender`) and the whole horde into the key's map
  (`onBeforeShadow`), because the bevel is invisible at a shadow texel and
  cost 200 k triangles a frame there. A KIND IS A BODY PLAN
  (`ZombieDef.plan`: the walker's hung head and knee-long arms, the
  runner's legs, the brute's gorilla shoulders and Popeye forearms) — the
  root's height is read off the legs (`Skeleton.root`) and the stride scales
  with them (`Skeleton.leg`) — and A BODY IS A LOOK: its kind, an OUTFIT
  (`Outfit`: Halloway Street's evacuees, muted so the kind reads first) and
  a colourway, rolled per body off its slot and entry tick and carried to
  its corpse; a negative entry tick is the studio asking for the kind's
  signature. Colours are NAMED SLOTS (`SLOTS`: skin, top, arm, bottom, shin,
  sleeve, hand, shoes, hair, accent, coat) that a look fills and a survivor
  maps onto its jacket, trousers and gloves. A hand is a MITT (palm,
  fingers, thumb); the head has a BROW; three CLOTH bones (`hair`, `strap`,
  `tail`) are zero until something sizes them, and the strap and tail —
  and whatever a survivor's `cloth` names — swing on damped springs
  (`gait.ts` `swingPiece`, `render.cloth`) toward PLUMB, which is the
  NEGATIVE of the fold above (rotations add down a chain). THE FACE AND THE CLOTH ARE
  ANCHORED (`BoneDef.anchor`): an eye, the brow, a tie, a hood states its
  pivot FROM a point of its parent's box, so a plan that resizes the head or
  the chest carries them along and no plan or outfit restates them.
  THE CHARACTER LIGHT (`cel.ts` `CEL_CHARACTER`,
  `render.character`) is the horde's and the bearer's alone: a rim of the
  key on edges that face it, a saturated terminator warmed on skin, a ramp
  that darkens the legs, painted over the finished pixel (never lifting the
  head, and never before the tone curve, whose shoulder undid it — both
  measured by the noon ball test), and THE KIND'S HUE THROUGH THE MOON
  (`render.character.hue`), per pixel, in linear light, on the reflected
  light alone (the lamps and the breach line's red keep their colour on a
  body), because what the camera sees of a walker at night is its
  blue-tinted shade side and a palette counter-tint turned every body
  orange under a lamp. A character has no foliage — its program stays at
  13 of the 16 vertex attributes WebGL2 promises.
  Hair RECEDES: the top of a head is as tall on screen as the face, and a
  full head of hair read as a crowd in top hats.
- **THE RENDERER'S HAND-MADE PIXELS ARE ONE MODULE** (`render/paint.ts`,
  2026-09-20): `toByte`, `scaleHex`, `alphaTexture`, `groundFinish`,
  `writeTint`. Four shapes that had each been written out more than once —
  a byte from a float (four copies under two names), a packed hex with its
  channels scaled (the sky's cast and a leaf's paint were the same function
  with different names), the white sprite whose only content is its alpha
  (the glow and the lamps' shadow), and the five lines that finish a ground
  tile. And `f32` in `render/instanced.ts` is the ONE place an instanced
  attribute's array is narrowed — three declares it as the union of every
  TypedArray, and that assertion had been spelled out twenty-two times
  across six modules.
- **`clamp` is in `math.ts` and nowhere else.** Nineteen two-sided clamps
  were written inline across thirteen files — seven of which had no reason
  not to import it, and six of which already did, elsewhere in the file.
- **DISMEMBERMENT IS MASKS AND A POOL, AND THE SIM NEVER LEARNS LIMBS EXIST**
  (`CONFIG.render.dismember`, `PARTS` in `body.ts`, `render/parts.ts`,
  2026-09-17). A hit that costs hp costs a WHOLE ARM and the LIVING body
  wears it (derived from `def.hp − hp`, never counted, so a missed event
  self-heals; the mask carries onto the corpse); a kill throws a part with
  the blow — the head only ever on a kill, because lit eyes are the tell a
  body is running. **A LIMB LEAVES AT THE SHOULDER, NOT THE ELBOW**
  (2026-09-19): the forearm chain was the first table's, and it took a 0.25
  stick off a body and left a 0.33 one on, so at this camera's distance the
  silhouette barely moved and a maiming read as a stumble. A body is read by
  the arms it reaches with, so the arms are what it loses. It is a table
  change and nothing else, because the SHOULDER CAP is a sibling of the arm
  rather than its parent — the cap stays as the stump, and what flies is a
  bent, two-colour limb (sleeve and skin) instead of a stick. A part is a
  CLOSED SUBTREE of the bone table, derived
  from `PARENT` (`test/parts.test.ts` holds the closure); the masks are
  applied in `Puppets.write`, in the one place, never per pose generator;
  flying parts are instances in the SAME two meshes (a ring pool, zero
  extra draw calls, the key's shadow for free), thrown at `launch + the
  body's knock × the ball's` so a runner's arm sails and a brute's
  drops at its feet, landing flat and fading on the corpse's clock. Every
  roll is `breakSigOf(id, gen)` — pure, so a seed breaks the same way every
  run. A part never touches a rebound. The `bodies` mesh's count stopped
  being a whole number of bodies, so the harnesses read `__zb.bones`.
  THE DEATH ITSELF POPS: the fresh corpse burns white (`KILL_FLASH`), its
  slide rides the row's knock, a blast takes EVERYTHING the body still has,
  fx answers with the type's spray plus a `colors.gore` fan (gore is
  decoration, never information — ICHOR, a cold blue-violet since
  2026-09-18, never `breach`'s red: red read as gore and the game is for
  anyone; the stain on the road is the same ichor as a dark navy multiply),
  and a brute going down shakes the frame.
- **THE FLOOR HAS A BUDGET** (`render.corpseSink`, `render.corpseKeep`,
  `Puppets.presence`, 2026-09-18). A corpse that has faded SINKS into the
  road over `corpseSink` seconds — straight down, eased, the road covering
  it, no shrink — and is drawn no more: its boxes zeroed, its stain gone
  with it (the view's blood decal follows `presence`), a thrown limb the
  same. Never more than `corpseKeep` are drawn at once: past that the
  OLDEST sink early, so a tide's floor is the last two dozen kills and not
  ninety-six bodies in the depth pass. The sim's corpse ring is untouched —
  it is replay state and the hash's — this is the picture's budget alone,
  and `npm run shots`' grounded check skips a body that is sinking. **HOW A
  PART LIES IS DERIVED, IN THREE RULES AND IN THIS ORDER** (`Parts.flatten`):
  a chain with a clearly THIN axis puts that axis DOWN, which lays both its
  long directions on the road; a chain with a clearly LONG axis and no thin
  one lies with its length horizontal; anything else (the head) puts its
  most-downward face flat down. The thin rule is what an ARM needs and a
  forearm never did — the elbow is bent in every pose a living body is in,
  so the chain is an L with no single length, and an L settled by the
  face-down rule stands on its elbow or its hand. Measured, not reasoned,
  over every type walking, reaching, idle and dead, and held by
  `test/parts.test.ts`: move `Posture.elbow` or the arm's proportions far
  enough and the rule stops firing. The length rule still lands the corpse
  press's straightened limbs — the face-down rule alone stood those on end.
- **The murk is stated UP THE LANE, not in view depth** (`render/fog.ts`,
  a ShaderChunk patch so it reaches every material, reinterpreting three's
  `fogNear`/`fogFar` as arena units). Depth fog is wrong under this pitched
  camera — a head is nearer than the feet below it, so it fogged legs and
  left heads clear. It THINS with height (`fog.half`), so it lies in the
  street: the road at the far end goes first, then the crowd on it. It
  CLOSES as `1 − exp(−k·u²)` (`fog.close`) — the square is a flat foot and a
  fast close, which Beer-Lambert cannot give at once. And its edge WANDERS
  (`fog.billow`, `fog.mottle`) — fog of one variable is a horizontal band
  however well the rest is shaped. A second close, the DEEP HAZE
  (`fog.hazeDepth`), has no height term and takes all but `fog.hazeMax` of
  everything by the corridor's end, because the corridor's end is on
  screen now — the few percent left is the silhouette the junction and the
  last pools keep against the sky, while the murk still takes the road
  itself, so a body still appears behind the curtain. Nothing in play is
  ever fogged: you must see what you are hitting.
- **The murk is TWO COLOURS, and that is what stops it drawing a line.**
  `SkyDef.fog` is the air at road level; `SkyDef.haze` is what the far end
  and everything high resolves to, and is what the background is painted.
  One colour cannot be both — match the sky and there is no murk, differ
  from it and the road's far end meets the background at another value, and
  that difference IS a line across the picture (it drew one, on the sill).
  The murk must also sit at or under the ROAD's own value where the fog
  begins, or the leading edge lifts the road and draws the same line the
  other way. The haze rides `Material.prototype.onBeforeCompile`, so every
  material gets it and there is no list; the two hooks that shadow the
  prototype (`cel.ts`, the road's) call `bindHaze` themselves.
- **Portrait.** The arena is 9 wide × 24 deep (20 until the camera came
  down, 2026-09-16: the low camera had a third of a phone's frame on the
  corridor and the sky, so play grew into it); the phone is held upright.
  `arena.h` is the BALL's ceiling — the set continues past it, and that is
  the corridor the horde walks in from. A body spawns `spawn.at` above the
  ceiling whatever the length, so the walk-in is the same; what a longer
  lane adds is the walk from the ceiling to the breach line.
- **THE CAMERA IS PERSPECTIVE, LOW, STRAIGHT UP THE LANE, AND IT SLIDES —
  NEVER TURNS** (`render.camera`, `render/camera.ts`, 2026-09-16). A PITCH
  BY ASPECT (`pitch.phone` 42°, `pitch.wide` 50°, blended between — a tall
  screen hands the frame to the sky as the camera comes down, a wide one
  never shows any) and a CONVERGENCE stated as what you see (`farScale`,
  the sill row's scale against the paddle row's — a field of view is an
  angle, and one angle converged the street to 0.58 on a phone and 0.74 on
  a desktop) are the two numbers; the eye is SOLVED from them and the
  screen's aspect: the bottom edge pinned `marginBottom` below the arena's
  near edge on every screen, the depth to the paddle row fixed by the
  convergence, then the far point on the top edge (a wide window) or the
  lane plus `margin` spanning the width at the paddle's row (every phone) —
  so the far end and the sky are whatever the pitch leaves, never a smaller
  paddle. The fog's close moved up to `spawn.at − jitter` for the same
  reason (everything past it is one colour, and on a phone that band was a
  third of the screen); the spawn line is the sim's and did not move. The
  FOLLOW takes `follow.gain` of the paddle's x, lerped tight (a heavy lerp
  has the world catching up under the paddle after the thumb stops); the
  PUNCH-IN is the one camera move IN PLAY, a dolly toward the bearer along
  the line it already sees him down, on the 900 ms before a result screen,
  never in a rally; the MENU DOLLY (`render.camera.menu`, 2026-09-17)
  slides down-lane under Tonight's tab so what reads through the page's
  scrim is the mid-lane's lamps rather than the fogged corridor (it was
  sized for the hero WINDOW, which went on 2026-09-23), and eases home
  before a serve matters; the shake is a jitter. All of them are
  translations: the paddle stays a horizontal line, and the drag maps
  through the paddle's row (`unitsPerPixel`, `simXFromClient` project that
  row). It was a fixed
  orthographic camera pitched 34° until then, which showed the bearer as a
  helmet and two boots — nothing about a camera makes him BIGGER (his row
  has to fit the width), but a low one shows his back, legs and arms, and
  converges the street. Under a low camera the corridor's END is on screen,
  so the haze has a second close with no height term (`fog.hazeDepth`) and
  the set ends in a BACKDROP painted the haze (`stage.ts`) — the background
  is cleared raw while every fragment is tone-mapped, and the difference
  drew a line across the picture at the corridor's end. Things drawn
  unfogged because they are additive (the mist, the lamps' halos) take the
  same curtain by hand (`hazeAt`). Everything that reads the camera reads it
  LIVE (`stage.camera.position`, its quaternion) — nothing captures a
  direction at boot, because the dev keys re-pitch it and the follow moves
  it.
- **The horde has no formation.** Every body owns its position, pace, drift
  target and breach commit, and carries its own `Prng`. Anything that would
  make them act together is the bug this replaced.
- **A base pose generator clears the array; an overlay adds.** See the note
  in `render/gait.ts` — the alternative is unbounded accumulation in the
  bones no base generator mentions. How a body comes to REST is a table of
  sprawls (`SPRAWLS`), not one generator with scalars on it; on a flattened
  corpse only Z is in the ground plane, so a bent elbow or knee cannot be
  read from above and a Y twist rolls the body up onto a shoulder. The
  shots harness fails a board whose corpses stand too tall.
- **The press clamps a CHAIN, not a joint** (`CORPSE_RISE_CHAIN`). X
  accumulates down a limb, so an arm, a forearm and a finger each inside
  `CORPSE_RISE` stacked to 1.74 radians and propped bodies up on an elbow.
  Per-joint clamping cannot see that. Note what the fix is NOT: capping the
  chain at `CORPSE_RISE` barely moved the worst case, because each bone has
  a base rotation premultiplied at its pivot — a local X is not world-up,
  and an arm's height comes as much from its Z splay and the row's roll.
  0.45 is measured, not reasoned. **And which body draws which sprawl keys
  off the corpse SLOT** (`gaitSigOf(c.id * 7 + c.gen * 13 + j)`), so any
  change that reorders the deaths reshuffles the whole board's poses — a
  gameplay fix elsewhere will surface a latent pose here rather than create
  one.
- **A scene changes the set, never the game.** `CONFIG.scenes` is a row per
  place; an encounter names one; `render/set/` dresses it from the board's
  own `Prng`, into meshes built once at `pools` sizes. The arena, camera,
  paddle, ball, sill and breach line are the same in every scene. Nothing
  dressed may stand where the ball flies or the horde walks — flat things
  only inside the lane, nothing below head height in the corridor
  (`test/dress.test.ts`) — with ONE exception: the BOARD's own hazards,
  which the dresser stands from the same rows the sim collides with
  (`Dressing.hazardFrom`; see the hazards bullet). A face toward the lane
  is near edge-on from a camera looking straight up it, so the walls are a BARRICADE LINE of
  pieces with visible tops laid flush to the lane (the test walks it for
  gaps); and THE STREET ENDS AT A JUNCTION (`crossing` rule, 2026-09-16):
  a row of fronts across the lane at the corridor's end, so the road's far
  edge is under a building, the side facades run into it, and the set is
  never seen ending — the low camera had put the road's end on a phone's
  screen as a straight line. (At the shipped 42° the phone's top edge lands
  eleven units past the ceiling, on the road, so the junction itself sits
  just above the frame; it is what a lower camera sees, and what keeps the
  far road from ever running out.) It stands in the deep haze, which PLATEAUS at
  `fog.hazeMax` so it keeps a silhouette, and the backlight burns behind
  its roofline (its glow in the air well past the fronts, so only the
  roofline cuts it; its light on the road a separate pool short of the
  road's end). The horde is LIT by the hour (`sky.frames[].bodies`, a
  normalised light multiplied into the horde's own colours), never
  repainted for a place.
- **The KEY has a real shadow map; every LAMP still throws a sprite.**
  `render.keyShadow` is one directional light over one ortho box —
  affordable only because the camera slides over a 9 × 24 set of boxes
  and one box holds all of it, which is why it is §3's exception and
  eight lamps are not. The key is not in `set/light.ts` at all: one light,
  one shadow system. THE BALL is the one thing that casts into the map but
  takes no lamp sprite (its own glow would fill one; see `render/ball.ts`).
  **Its darkness and its PENUMBRA are the HOUR'S** (`SkyDef.shadowStrength`,
  `shadowSoft`, 2026-09-16): 0.9 and crisp under the moon, ~0.55 and soft
  at noon, the way BotW's midday shadows are light and blue because the
  sky-fill is strong. At night the map carries nearly the whole picture, so
  its edge quality IS the game's.
  **THE LOW QUALITY WAS THREE'S NOISE AND A WASTED MAP** (the night pass,
  2026-09-22). three r186's PCF rotates five taps per pixel by interleaved
  gradient noise — a sampler built to be averaged by a temporal pass this
  game will never have — so every penumbra was a stipple and every soft
  facade shadow a screen-door grid; and the box was a fixed 56-unit square,
  5.5 cm a texel on a phone's 1024 map, most of it street the phone cannot
  see. The old "radius near 5" floor was the two faults hiding each other.
  Now: `render/shadowmap.ts` patches the PCF lookup with a FIXED two-ring
  pattern that SCOUTS (the centre and the outer eight; where all nine agree,
  that is the answer, and only a penumbra pays for the inner eight — nine
  taps nearly everywhere, seventeen on a thin band, no noise, nothing to
  crawl); the box is FITTED every frame to what the rendering camera sees
  (`keyShadow.fit`, `Stage`'s `fitShadow`, from `scene.onBeforeRender`),
  its up the lane, its side quantised and its centre snapped to whole
  texels so the follow never makes an edge crawl, and bounded up the lane
  where the murk has closed over the road (`fog.far`) — measured 2.4–2.7
  cm a texel on a phone's street and 3.7 on the temple (its void floor is
  six units down, `Stage.shadowFloor`), 1.9–2.3 on a desktop, against 5.5
  and 2.7; and
  `shadowSoft` is a width IN THE WORLD (0.045 under the moon, 0.13 at
  noon), turned into texels through the fit, so every screen draws the
  same edge. A body's shadow reads as a body now — arms reaching down the
  lane toward the player — which is what the stipple had been eating.
  **And a low key may not come ACROSS the canyon** applies to the daytime
  keys too: 08:30 and 15:00 are authored high and nearer the lane's axis
  so a facade's shadow is a strip along one kerb, not the whole road.
- **A sprite shadow goes OUT with the lamps.** Its darkness is the sum of
  the lamps' PROXIMITY, which says nothing about whether any of them is lit,
  so `shadowAt` takes the hour's `lamps` gain and draws nothing at 0. Miss
  that and every body on a daylight board has two shadows — the real one,
  and a sprite thrown by lamps that went off at dawn. The props' baked
  sprites follow through `shadow.rethrow`, whose trigger is the lamps
  dimming (it used to be the key swinging, which now means nothing).
- **A sprite shadow is one piece of maths** (`shadowAt`), baked for the props
  at dress time and re-aimed for the horde each frame. Every caster pulls at
  once so nothing snaps, and its length is per unit of CASTER HEIGHT
  (`maxPerHeight`) — a flat ceiling was reached at every low-sun hour and
  made a brute's shadow the same length as a runner's. Ground order is
  load-bearing for PAINTED light (`LAYER` in `stage.ts`): a painted pool is
  additive, so a shadow under one cannot cut it. A real lamp's pool is in
  the road itself. **A sprite shadow is a colour, never black**: the ground
  MULTIPLIED by the hour's `shadow` (`render/shadow.ts` — blue by day,
  indigo at night), tone mapping and fog off on the material, or every quad
  draws its rectangle. The key's shadow gets that for free — take the key
  away and the hemisphere fill is what is left, and the fill is a colour.
- **The set is painted, not rendered, and the TONE MAP has to agree.**
  Neutral, never filmic: a filmic curve desaturates toward grey, which is
  the opposite of a painted look — the cel material came from the sibling
  kit without the tone map that goes with it, and under ACES every warm hour
  came out brown. It also stops hiding things that are too bright, so the
  backlight's radius and the lamps' ground gain both had to come down with
  it. THE SHADE HAS A HUE (`cel.ts`, 2026-09-17): the toon ramp's dark end
  pulls toward the hour's own shadow colour (`SkyDef.shadow`, hue-only) and
  blends to white at the lit end — warm light, cool shadow, the BotW move,
  on every cel thing at once; and everything cel-lit GROUNDS
  (`set.grounding`): its last half-unit darkens toward that hue, painted
  contact occlusion. The lamp/glow bounce terms keep the scalar band
  (`celBand`) — a lamp shaded through a blue ramp would blue the lamp. A
  rim of sky lights every face edge-on to the camera (`set.rim`); the ground's grain has a hue (`GrainDef.tint`)
  and is the only BLOB mottle on it (drifting cloud cover was a second and is
  gone — tiled at 34 units over a 9-wide street it never passed, it sat there
  reading as dirt); THE ROAD READS AS DRIVEN (the road pass, 2026-09-17):
  a `streak` grain term stretched along the lane, grit and flecks crisped
  (512-texel tiles — 256 magnified to mush in the near field), wheel-track
  and gutter decals dark enough to see (`stains.tracks`, `stains.gutter`),
  and the centre dashes WORN (`PropDef.wear`: some short, some dim, some
  gone, rolled per board) — directional wear is not a second blob, and
  factory-fresh paint on a ruined street was the tell. THE ROAD IS TWO MAPS
  (2026-09-17, `roadMacroTexture`): a composed, non-repeating MACRO layer
  baked once over the whole street — warm/cool washes, pour zones, the
  wheels' worn bands, kerb grime, and a handful of cracks WALKED down the
  lane by a Prng (near-parallel: diagonal cracks read as skids) — times
  the grain tile, which since then carries GRIT ONLY. The macro shares the
  lamp map's rect so the shader reuses `vLampUv`; the glare flatten eats
  both. A tile can carry texture but never COMPOSITION, and the tile alone
  was judged twice and lost twice. Tar hairline props and repaving-patch
  props were both tried on the road and CUT: a cel-lit box on the Lambert
  road cannot hold a near-road value across every hour, and anything on
  the road that reads as a THING fails — the arrows lesson generalises,
  surface never signage. Things move on the wind (`PropBox.flap`),
  and the wind GUSTS (two incommensurate sines, floored — deterministic):
  every twenty-odd seconds the litter, the flaps and the hop chance kick
  together and die back. Bloom, outlines and post remain off the table.
- **The street has a story and every prop serves it.** Halloway Street is an
  evacuation corridor cordoned down the lane: barriers line the route, what
  fled is nosed toward the player (`PropDef.flee`), the checkpoint on the
  apron is the cordon's last line. A prop that does not belong to that does
  not go in — and the road itself stays plain: painted arrows and a crossing
  were tried and read as clutter. Every box the dresser stands has
  a QUATERNION (`Dressing.qx..qw`): a prop can lean (`Tilt`) or lie on its
  side (`PropDef.topple`) and is dropped to the ground; `boxBounds` is how a
  test reads its footprint. Things found together are a `cluster` rule.
- **THE STREET BREATHES, AND ITS LIFE IS GAMEPLAY-BLIND** (`render/set/
  life.ts`, `SceneDef.life`, `set.life`, 2026-09-17). Rats — body, head
  and swishing tail, three boxes — that sit up, then dash with a
  dart-stop-dart hitch along the INNER PAVEMENT EDGE of the far half
  (measured: the gutter is where the barricade stands, so a gutter rat
  played to sandbags, and the phone's converging frame keeps no near
  pavement); a loose flight of bats in the DARK HOURS ONLY (`sky.lamps`
  gates the flights), weaving and BANKING into their own turns, wings
  beating asymmetric — quick down, slow recover — with the body riding
  the beat; steam leaning down-wind off the grates, harder in a gust; two
  windows still lit on the fronts, one television-blue on the flicker and
  one kitchen-warm and steady. Nothing collides or writes back, and
  nothing borrows a drop's motion signature (fast spin, stillness,
  heartbeat are taken). The ONE thing life reads from play is the balls'
  own light (`SceneLight.glows`): a glow landing within `rats.fear` BOLTS
  a rat away, flat out, no hitches — reading, never influencing.
  Decisions roll a Prng off the dresser's seed, so a pinned still is the
  same picture twice. Two draws: one box mesh (cel, casting the key's
  shadow — a noon rat is grounded), one steam quad mesh.
- **THE SET ANSWERS THE BALL, AND ONE ANSWER PLAYS** (`render/set/react.ts`,
  `PropReact`, `Dressing.pieces`, `PROP_VOICES`, `board.hazard.alarm`,
  2026-09-22). A hazard struck is its OWN event (`hazard`, `value` its index
  into the blocks then the bars), not a `wall`. THE WRECK'S ALARM IS THE
  SIM'S: a ball on any of its three circles (`LaneBlockDef.alarm`) wails
  3.5 s unless it went in the last 12, and every UNCOMMITTED body within
  4.5 is drawn to the car and turns its mind to it (`alarmPull`, the Void's
  pull on a point, stopping `stand` off it) — the ones near the line walk
  back, the ones behind the car come on faster, which is the price;
  measured a trade, not a gift (210 reference boards: 14 lives and 210
  through without it, 16 and 229 with), `hashSim` folds it, the preview
  says it. EVERYTHING ELSE IS PRESENTATION and never writes back: the
  dresser records the pieces that answer (every prop with a `react`, the
  lane's line by side and span, the board's hazards by index) and the
  scenery which instance each box became (`slotOf`); `react.ts` reads the
  step's events and the balls' light and answers with a SPRING (the boxes
  turned about the piece's foot, away from the blow), a THROW
  (`vfx.debris`), a LIGHT (a lamp stutters, a torchère flares, a barrier's
  warning lamps race — a multiplier on the glow), a BLINK (the `INDICATOR`
  lenses every car and van carries, amber on the road under the corners,
  the headlights' white while the alarm wails), a RUSTLE, a PULSE (light on
  the temple's marble), a FLUSH (`life.flushRats`/`flushCrows`) and a
  VOICE (`Audio.say`). CROWS perch on the barricade's top and go up at a
  ball's light or a blow near them (`SceneDef.life.crows`); a grate a ball
  passes gouts steam. AND A WALL IS WHAT STANDS THERE: the planner asks the
  set what a wall or hazard contact struck (`Surfaces`, answered off the
  dressing) and plays its material (`PROP_VOICES` — car, dumpster, cases,
  bins, sandbags, plywood, iron, stone, marble; concrete for the rest), and
  `fx.ts` no longer throws grey chips off everything. A reaction is a
  tenth of a second: prove it with a cropped frame sequence, never a still.
  Not built: a gas canister, sprinklers, a tipping brazier, breakable
  luggage, the world answering the rally.
- **A low key may not come ACROSS the canyon.** The set is facades 3.2–6.5
  tall set back 4.6 either side of a 9-wide lane; a key low in the sky at an
  azimuth near 90 or 270 throws the near wall over the whole road, and the
  frame has no sun in it whatever its numbers say. The lower the key, the
  nearer its azimuth runs to the lane's own axis. Sunrise was 7°/96 and
  rendered as a second night the moment shadows were real. **AND THE
  JUNCTION CASTS NOTHING** (`keyShadow.farCast`, `depthCutAt` in
  `render/shadowmap.ts`, 2026-09-22): a key ON the lane's axis from up the
  lane — the moon since the night pass — meets the row of fronts across the
  corridor's end, 6 to 15 units tall, and at 24° a 15-unit front throws 34
  units: the whole street. It did, for as long as the junction stood; the
  dark slab over the lower lane in every midnight still was its shadow,
  unnoticed while the moon was too weak to miss. A set box whose centre is
  past the corridor's end is left out of the depth pass, per instance in the
  vertex shader (three copies an object's clipping planes onto any depth
  material, so a clip plane cannot be the shadow's alone).
- **A lamp is not a GPU light, and the hour is a table.** `set/light.ts` is
  one field with three users: baked into the ground as a lightmap the road
  multiplies itself by, added onto props and bodies as a float per instance
  (`lampLight`, emissive so it lights the shade side), and aimed into every
  shadow. THERE IS NO GPU POINT LIGHT IN THE SCENE, and there will be none:
  three's forward path pays a point light on every pixel of every lit
  surface, eight lamps is eight of those, and it would buy only a direction
  — which is cheaper as an attribute. The BREACH LINE's red was the last one
  (18 at rest, 58 on a pulse, 9 units of reach) until 2026-09-22, and the
  bearer stood inside its reach, so the player's own figure was a maroon
  smear on every board and the Neutral curve pulled his rim DOWN (a red
  channel over the knee drags the others with it). It is painted now
  (`render.breachLight`): a band of light IN the road along the whole line
  (`render/groundlight.ts`), stepped like every pool, and the same red on
  the BODIES within
  reach of it through the balls' per-instance term (`Puppets`, off
  `Stage.breachLight()`) — never on the bearer. `CONFIG.sky.frames` is the
  day as keyframes; an encounter names the hour it opens at and the clock
  runs on at `sky.rate`. A place says what stands where and what colour its
  lamps are; the sky says everything about the light — key, fill, murk,
  haze, cel floor, body tint, how far on the lamps are. The run is authored
  night → dawn → morning.
- **NIGHT IS A COLOUR, NOT DARKNESS, AND THE MOON CARRIES IT** (the night
  pass, `NIGHT_LOOK` in `config/sky.ts`, 2026-09-22). The lane — where the
  eye is the whole game — measured 12 of 255 at midnight and the same at
  sunrise, a third of the temple's 40 with a third of its spread: a
  navy-black road with brown smudges on it and a horde of silhouettes. Now
  the MOON is the street's main light (5.0, a cool blue, the fill lifted to
  0.85 in a bluer sky), so the lane sits at a moonlit mid-dark blue (32)
  with the sodium pools warm against it, and the dark hours read as an arc
  — midnight 32, the small hours 30, predawn 28, sunrise 34, morning 68 —
  measured on `fight`, `night`, `predawn`, `sunrise`, `morning` (the mean
  grey of the lane's crop). The murk at the far end stays black, so bodies
  still walk out of the dark; the dark is the reveal at the ceiling, not
  across the whole lane. The moon came round to the lane's axis (352°, and
  356° in the small hours) because a low key 25° off it laid the facades
  over half the road, and the junction stopped casting (above) because the
  axis is where the junction is. With the moon carrying the night, every
  body throws a long crisp shadow down the lane at the player — the
  creepiest thing in the picture, and free. TWO SPECIALS MOVED WITH IT: the
  BLACKOUT dims the key and the fill by the root of its lamp scale as far as
  it is night (a moonlit street made its line — "the ball is the only light
  you have" — false), back to 8–12; and the BLOOD MOON keeps more of the
  moon's blue and less of its strength, because the old cast over the
  brighter moon turned the road crimson under the line.
  **AND THE DAY IS WARM LIGHT AND BLUE SHADOW, NOT GREY** (the same day):
  every daytime frame measured 11–18 % saturation on the lane, each colour
  a grey with a lean. The morning, noon, 15:00 and 17:00 frames took a
  golden key, a SKY-blue fill, a warm ground bounce, haze that is sky and
  saturated blue shadows — and because the Street's asphalt is a blue-grey
  that pulls warm light back to grey, the SUN carries the frame: a
  stronger, warmer key over a smaller fill and a step more shadow (noon's
  lane 18 → 27 %). The 17:00 frame is golden hour.
- **A LIGHT ON A THING HAS A DIRECTION** (`lampDir`, `glowDir`, 2026-09-16).
  `lampAt` returns where the lamp light comes from — the lamps' heads,
  weighted by how much each lands there — and `glowAt` the same for the
  balls, and the cel material shades each light's term by the face through
  the SAME ramp the key uses, so the kerb side of a barricade and the lamp
  side of a walker light up while the far side keeps the shade floor as the
  bounce. A light that lands on every face alike is paint, and that was the
  larger half of why a pool read as printed on the road. The props take
  their direction once at dress, the horde and the bearer every frame.
- **A POOL IS A SKIRT AND A CORE, AMBER ALL THE WAY IN, THE SKIRT IN FLAT
  TONES** (`set.lamp.skirt`, `set.lamp.core`, `set.lamp.flatten`).
  SINCE THE NIGHT PASS (2026-09-22) the skirt is STEPPED by the ground's
  one rule (`groundBand`, `render.groundLight` — the next bullet), on the
  lightmap's own shapes before the hour and the flicker multiply in, so a
  stuttering lamp dims its steps and never moves them — the particles'
  rule (flat tones, a hard edge) on the one light still drawn as a blur,
  with the falloff left smooth under the first step so the pool melts into
  the road. The CORE stays smooth: stepped as well, a pool drew five rings,
  a row of targets. A PAINTED glow (the backlight, the signal) keeps the
  smooth sprite — banded, the backlight was a bullseye at the far end.
  `groundLight.bands` 0 is every pool smooth. The skirt is a
  peak to the hood's edge; the core is a tight gaussian under the head in a
  colour of its own, the sodium pulled toward a HOTTER SODIUM, never toward
  white — orange-white multiplied into a blue-grey road is pink-grey, which
  is what bleach looks like on asphalt, and that plus the road's grain
  showing through was "the stained white area under the street lights"
  (2026-09-16). The grain FLATTENS where the light is full, because glare on
  lit asphalt does and a lit patch with the dark road's mottle reads as a
  mark on the surface. The pool reaches 2.2 on a road 9 wide, so the dark
  between lamps stays dark, and the head's own halo is the loudest thing.
  The lightmap's four channels carry skirt and core by group; a thing in the
  pool takes the two as one number normalised to 1 under the head. The pool
  is ROUND: the stretch along the lane read as a smear. What the shape
  replaced, in order: the physical `h²/(h²+d²)` (a plateau — it barely
  falls across a 3-unit hood 4.2 up), then one taper over the whole reach (a
  disc with a soft edge), then a squared skirt (dark a unit out), then a
  dome (discs again). A peak with a core is the first shape that reads as a
  source. A cone of light in the air was on the list and was left out: it
  exists to connect a head to a pool drawn below it, and the pool sits
  beside the head here with the halo already spilling into it.
- **A BALL LIGHTS THE SET IT PASSES** (`Scenery.glow`, `set.glow`,
  2026-09-22): every box of the set within a ball's reach takes its light
  through the same per-instance term a body does, shaded by the face, the
  reach measured from the box's footprint so a long barricade piece lights
  when the ball reaches its end — the barricade a ball rattled along had
  been the one thing in the street its light ignored. `set.glow` 0.8
  against a body's 1 (a flat face square to the ball out-lit the body in
  front of it). Run by `main.ts` AFTER the view, because the ball rig
  writes the frame's lights there; only boxes near a ball are written,
  last frame's are put out, and nothing uploads while no ball is near.
  **AND THE HIT RINGS SHOW WHERE THEY ARE READ** (`render.rings`): a ring
  is full within `near` of a ball (the waiting one included) and gone by
  `far`, but full anywhere while it says something (committed, alight,
  chilled, drawn, shocked, staggered) — an alpha of its own per instance,
  since three's instance colour has none.
- **EVERY LIGHT ON THE GROUND IS THE ROAD'S, AND IS STEPPED BY ONE RULE**
  (`render/groundlight.ts`, `render.groundLight`, 2026-09-22). The lamps
  were always IN the road (the lightmap, multiplied by its colour and
  grain); the lights that MOVE were additive quads laid ON it — the ball's
  pool, a pickup's, a burning body's, a lit shield's, the breach's band —
  flat discs of colour with the asphalt painted out under them, stacking
  into lenses where two met: the "solid circles". Now the ground material
  (`lampLit`, road and pavements alike) sums a per-frame list of up to
  `max` moving lights and the breach line into its irradiance, so every
  pool shows the surface it lands on, a stain and a sprite shadow fall over
  it, and two pools that meet MERGE (their falloffs joined, `1 − Π(1 − v)`,
  stepped once). `groundBand` is the only band function in the game: two
  tones, `hard` 0.8, and UNDER THE FIRST STEP THE FALLOFF STAYS SMOOTH, so
  a pool's reach melts into the road and only its inner shape is crisp;
  every step's threshold moves with the surface's grain and a slow wander
  in world space (`edge`), so no pool is a compass line; a moving light
  keeps a smooth HOT CORE under its source (`core`), the lamps' anatomy.
  Writers call `Sprites.light` (the ball rig first, so a ball's pool is
  never the one dropped; a FIRE's leaves `spare` slots for the pickups
  drawn after it), and the BOARD's sprite pool publishes the list once a
  frame under its chrome (`createSprites(stage, { ground: true })` in
  `main.ts` alone). It replaced three instanced meshes of additive quads,
  a breach quad and its texture, and a second copy of the band function
  in JS. A light that is not a lamp shows by `SkyState.night` — the hour's
  lamps BEFORE a board scales them — so a blackout's ball is its light.

- **A POOL SITS UNDER ITS HEAD, HONESTLY — and for one day it did not**
  (`PropGlow.hang`, made and retired 2026-09-16). Under the orthographic
  camera a head 4.2 up drew 2.8 units further up the screen than the ground
  beneath it with nothing to say which of the two it was, so an honest pool
  read as the lamp lighting the wrong patch of road, and the dresser slid
  the pool to where the head was drawn. The perspective camera draws the
  post LEANING from its foot to its head — the cue ortho never had — and
  under it the same rule put a far lamp's pool fourteen units up the lane
  from its post (a shallow ray lands a long way off) while the honest pool
  read right. Measured both ways; the honest one stayed. The arm still
  reaches to the lane's edge and never over it, and the shadows and the lit
  faces still PIVOT ON THE POOL rather than the post (`Casters.x/y`).
- **A SAVE IS NEVER TRUSTED.** `meta/profile.ts`'s `read` takes `unknown` and
  always returns a valid Profile, validating and salvaging FIELD BY FIELD —
  so a corrupt number costs one number, not the collection behind it. It never
  throws and never returns null. `NaN` and `Infinity` both pass
  `typeof v === 'number'` and then poison every sum they reach, so a count
  demands `Number.isFinite` and non-negative. A table that can GROW between
  builds (the hour bands) is rebuilt at today's length, never trusted at
  yesterday's — and a KEYED counter table (`killsBy`, `drops`) is rebuilt
  from TODAY's keys: a stranger key is forgotten, a missing one starts at
  zero, a poisoned count costs one number. The version is for RENAMES, not validation: a field that simply
  appeared gets its default from the salvage pass, and a save from the FUTURE
  falls through it rather than being refused. **AND THE VERSION ITSELF IS NOT
  SALVAGED** (2026-09-18): it was read with `count(…, 0)`, which turns
  anything that is not a finite non-negative number into ZERO — harmless
  while the only migrations were additive, destructive the day v1 → v2 landed,
  because that one REPLACES `cleared` and empties `held`. A `v` of `"2"`,
  `null`, `true` or `-1` then cost the player the Park, every difficulty past
  Easy, every watch the Relief had earned and their lifetime best. Absent is
  v0 (that is what a v0 save looks like), a real count is itself, and
  ANYTHING ELSE is read as this build's version so no migration runs:
  refusing to guess the shape keeps the damage to the one field that was
  actually corrupt. **AND `held` IS NODE IDS, so a reshaped
  campaign invalidates it** (v2 → v3, 2026-09-20): it is the levels of a
  place cleared BY HAND, keyed by node id, and the Street's ten bits would
  come back as eight with every one set — the Relief offering to hold boards
  nobody has held. It falls away exactly as v1's did and is re-earned a
  level at a time. It is the only field keyed by node id; `cleared` is per
  tier and `bests` per (place, tier), and both still mean what they meant.
  **A LADDER IS A PREFIX** — `cleared` is filled down from
  its highest bit on read, because Hard-without-Medium is not a state the
  game can reach and a picker offering Hard with Medium greyed out underneath
  it is the screen contradicting itself. **AND A BITWISE OR YIELDS A SIGNED
  INT**: `held` is masked to the night's nodes on restore and the fold is
  `>>> 0`, or a mask with bit 31 set stores a negative that the next read
  salvages to zero, wiping the watches it was meant to add to. localStorage lives in
  `app/save.ts` alone, so the profile stays headless and testable.
  **AND STARTING OVER TAKES THE LEGACY KEY WITH IT** (`clearAll`,
  Settings → Account → Start over, 2026-09-21). A reset is the one
  irreversible thing in the game and it is a claim about the WHOLE app, so
  it is the app that does it (`startOver` in `main.ts`): the three keys of
  progress go — the profile, the night, AND `zb.best`, because `load()`
  folds that one in when there is no profile and a reset that left it
  behind would hand the "new" player their old best on the very next boot —
  then a fresh profile with today's dailies drawn, every number this module
  derives from the player re-seeded (`shownScrap`, `seenDone`, `unlocked`),
  and a new night made and shown, which unwinds the stack the sheet was
  asked from and lands on Tonight. THE SETTINGS ARE KEPT and the sheet says
  so: they are preferences, not progress. `clearAll` is guarded by
  `sandboxed` like every other write, so `?unlock` may reset its own
  in-memory profile and may never empty the player's disk. Proved by
  `scripts/smoke.mjs`, which is the only thing that can watch a whole app
  and a whole disk at once.
- **SETTINGS ARE A RECORD, SALVAGED LIKE THE PROFILE, AND EVERY SWITCH IS
  REAL — AND THE TAB IS A ROUTER** (`meta/settings.ts`, `zb.settings`,
  2026-09-18; the router 2026-09-21). `readSettings`
  takes `unknown` and answers a valid record field by field; the live
  record sits in `main.ts` and `applySettings()` pushes it to where it is
  read — the stage (`allowShake`, `retier`), the frame loop's cap, `onHidden`
  (`pauseOnLeave`, with the Relief's blur rule inside it), the input's drag
  feel. A setting names a CHOICE and `CONFIG` holds the numbers behind it
  (`input.drag`, `render.perf`); a setting the loop does not read does not
  go on the tab (W21: no dead toggles). THE TAB ITSELF CARRIES NO CONTROLS:
  four navigation rows in two groups — *The game* (Game, How to play) and
  *You* (Account, Stats) — because the five switches on top of those rows
  was five headers, five footnotes and two rows on one scroller. A switch
  thrown on the pushed Game page rebuilds the STACK (`onSettings`'s second
  argument, `onProfile`'s rule on the other record); redrawing the tab
  unwinds the page out from under the thumb that threw it. AND A REBUILD
  KEEPS EACH PAGE'S SCROLL (`Shell.rebuild`, 2026-09-23) where the same
  screen is drawn again at the same depth — a switch at the foot of a page
  jumped it to its top, which read as the switch misfiring. `?quality=`
  outranks the setting, for the harnesses. Proved in `scripts/smoke.mjs`: the pause turned off
  survives a reload and a blur, and throwing the switch writes the record.
- **SCRAP HAS TWO JOBS: PACE, AND UPKEEP** (`CONFIG.economy`, `CONFIG.stash`,
  `night.pay`, `Run.income`, `npm run economy`, 2026-09-21; the upkeep since
  2026-09-24). It buys rows and never power, so what a ROW'S price MEANS is
  nights: a priced row sits on one of three BANDS (500 · 1,000 · 2,000,
  about two, four and eight nights), a future row picks a band and not a
  number (`test/economy.test.ts` holds every priced row to one), and the
  instrument says what the bands mean in days. And it buys BALLS, a ball at
  a time (40–55, `stash.price`: about three and a half boards' pay, a night
  spends two or three) and LOOKS (`CONFIG.wardrobe`), which is what keeps it
  working once the shelf is bought — the shelf was bought out in about
  twenty nights and the balance then sat there. THE NIGHT'S OWN PAY: `board`
  per board survived, landing AS EACH BOARD CLEARS (2026-09-24 — the night's
  scrap is the night's to spend at a trader), `dawn` on top — times the
  difficulty's `pay` (Easy 1, Medium 1.5, Hard 2: a harder night pays more,
  which is a reason to climb and never an advantage), Dread's share a rung,
  a walk's leg bonus, and at `repeat` on a campaign beaten before (never on
  a walk's later leg); the CHOICES (a skip, the hard road, a perk paid once)
  pay in full. The repeat rate is applied BY THE RUN (`Run.again`, set by
  `newNight` off `beaten`), so the ending screen says what the profile
  receives. `Run.income` is the ledger in by source and `Run.traded` the one
  way out (sources less traded is the night's scrap), saved with the run,
  and the endings' *Scrap banked* says it in a line (`incomeLine`). WHAT A
  NIGHT BANKS is `Run.takings()`: all of it at dawn (and everything a walk
  carried), HALF of its own if it ends early — the rest stays on the fallen
  — and a siege whole. The split it targets over a nightly player's first
  month is about 40 / 30 / 30, nights / contracts / dailies. ON SCREEN the
  glyph is a hex nut (`ui/icon.ts`, the kit's `scrap`) worn by every VALUE
  and prose keeps the word; a balance that changed ROLLS in the nav bar;
  BUYING A ROW ASKS FIRST, a sheet with the balance either side of the
  price — a ball and a look do not, being small change whose count moves
  under the button. Not taken: scrap for places or difficulties (a ladder,
  never a purchase), a second currency, selling a row back, money for scrap
  or balls (the purchase is the user's to design — undecided 2026-09-24).
- **SCRAP BUYS PROGRESSION IN THE STORY, AND NEVER ON A RANKED BOARD** (the
  law, restated 2026-09-24). It was "scrap never buys power", written for a
  daily ranked route that no longer exists; the only ranked board is the
  Lodge, played on the day's kit, so the story can have gear that is simply
  better and the leaderboard is untouched. Three things are strength now,
  on purpose: HANDS (below) are the floor every shield climbs from; the
  MARKS are a row's own upgrades; the PACKS carry more. Every shield and
  every ball is still measured a SIDEGRADE of the Cordon and the Standard,
  because a shelf of trades is what makes a pack a plan — the strength is
  in having one at all, and in its marks. Money for any of it is undecided.
- **EVERY PLAYER BEGINS BARE-HANDED, AND A FALL LOSES THE SHIELD**
  (`CONFIG.paddles.hands`, `PaddleDef.pips`, `Profile.lost`, 2026-09-24).
  Hands are a shield row with an EMPTY build: a catch 1.1 wide (half the
  Cordon, measured — at 0.9 the reference that can miss lost two lives on
  the Street's first board), light, and NO PIPS (`pips` 0, a cap the sim
  reads before the perks' `shield`), so every body through costs a life. The
  Cordon is a FIND now, and a SHELTER HANDS A BARE BEARER A SHIELD: a
  shelter's pips would land on nothing, so its pay becomes a find, `Run.find`
  puts the Cordon first for a bare bearer, and `Run.keep` takes it up for
  the rest of the night (the app remembers it) — the Street's second board
  is a shelter, so night one is bare-handed up to it and never past it. A
  NIGHT THAT ENDS EARLY LOSES THE SHIELD TO THE FALLEN (`Profile.lost`,
  `Fallen.paddle`; the fallen wears it on their back): `heldPaddles` is
  unlocked minus lost, `paddleFor` falls back to hands, a lost row's page
  says *With your fallen* or *Lost* and sells a REPLACEMENT at
  `stash.replace` (0.25) of its band — or the next shelter hands the Cordon
  over again — and putting the fallen down takes it back
  (`Run.recovered.paddle`, worn at once if bare). Hands are never lost,
  never in the day's kit, never photographed (the shelf draws two palms),
  and have no marks. A v3 save is handed the Cordon in `owned`. **AND THE
  HANDS ARE STICKY** (the same day, the user's call — "catching the ball
  similar to how the net does"): a bare catch HOLDS the ball and throws it
  again on a tap, the Net's rule in the sim (`sticky`), so a throw is aimed
  and the price is time; the rig brings it up over the head in BOTH hands,
  the throw-in (`render.paddle.shield.hands.hold`), where this camera sees
  it clear of the helmet, and the throw blends from there. `SIM_VERSION` 5.
  Re-measured on the walk: 1.1 still clears the two bare boards with
  nothing lost, and the reference taps a held ball at once, so the hold is
  a thumb's gain the instrument cannot feel — the width stays.
- **THE BEARER CAN CATCH WITH HIS HANDS, AND A HAND IS A ROW WITH NO
  OBJECT** (`render/paddle.ts`, `render.paddle.shield.hands`, 2026-09-24).
  A shield row whose build has no parts draws nothing on the box — no rim,
  no bridge, no caps — and the arms are solved to the box's ends, palms
  out, a catch gathering both toward the ball by the absorb; a row with no
  pips never wears him down, and the helmet takes the survivor's own jacket
  rather than a shield's accent. The hands land where the ball meets the
  box on screen (measured: y 726 against 727 on a phone, the Cordon's
  handle-hands at 728). Ball test on the row: 0.80 vs 1.00 at night, 0.88
  vs 0.96 at noon. **THE FALLEN WEARS YOUR SHIELD ON THEIR BACK**
  (`Puppets.fallen(who, shield)`, `SLUNG_MORPH`, the `back` bone): a 32nd
  bone hung off the back of the collar and never swung carries a slab in
  the row's body colour, and the strap, re-anchored beside it, is the strip
  along its top in the rim's — both rigid on the chest so they never part
  (plumb on two bones drifted a tenth of a unit with the hunch). One size
  for every row, a token and not a measurement, wider than the shoulders
  and proud of the head, hidden through the dismemberment mask when
  nothing was lost. THE BONE TABLE IS AT ITS MASK WORD'S LIMIT: a
  thirty-third bone is a second mask word first. **THE PACK IS THE RIG'S,
  ONE BUILD A TIER** (`render.paddle.packs`, `View.pack`): what the stash
  rides in is drawn on the bearer as a kit of boxes on bones — so the
  tier is read off him, and the blast canisters ride whichever pack is worn
  (`PackBuild.canister`; `bearer.ts` no longer says where they sit). Drawn
  before the shield's parts; a survivor row's own box on the chest's back
  was the pack's place and is gone from the table. **AND THE PACKS ARE
  OBJECTS, BUILT FOR THIS CAMERA** (the second pass, 2026-09-24): a
  MESSENGER BAG behind the right hip (a tapered body, the flap with two
  brass buckles, a pocket, a bottle pocket, the wide strap crossing the
  back to the LEFT shoulder in two pieces because the waist and the chest
  are two bones), the SCHOOL BAG (a bevelled body, the zipped lid, a grab
  handle, a front pocket with its zip, and two shoulder straps over the
  shoulder tops — on the chest inside the shoulder caps, each in two
  pieces since a bar cannot bend), and the FRAME PACK (a tall sack under
  a roll top and a lid, two alloy rails joined by a bar over the top,
  bottle pockets, lid straps, THE BEDROLL strapped under it — the Sentry's
  old bedroll, moved — the straps, and a hip belt that is two side pads and
  a strip because a box round the waist was a slab from above). A box may
  hang on a bone of its own (`PackBox.bone`: the straps, the belt).
  **SO THE BACK IS THE PACK'S, AND A SURVIVOR'S IDENTITY IS OFF IT**: the
  satchel hung over the right half of the Keeper's number and the Sentry's
  reflective band (both on the small of the back), so the number is on her
  SHORTS, low and left of centre, and the band is a DUTY BELT at his hips —
  the pelvis is the one stretch of the trunk no pack reaches; his radio
  moved from the pack's corner to his ribs. The Sentry has a SKIN now
  (0xe2bfa2, a pale man; he was painted his jacket's slate). **AND THE
  PACKS ARE PHOTOGRAPHED** (`studio.frame.pack`, `PaddleRig.packOnly`,
  `portrait('packs', k)`): alone, on the bones a posed bearer would hang
  them from, unturned because the lens already sees a pack's back, in a
  frame sized to the rucksack and aimed past the bearer's own (a pack
  hangs behind his axis and the yaw carries it across; −0.27, measured);
  the satchel is small in it because a satchel is small. The survivors
  are shot with NO PACK (`pack(null)`, which takes the canisters with it),
  so the portrait is the person.
- **THE MARKS ARE A ROW'S OWN UPGRADES** (`CONFIG.marks`, `Profile.marks`,
  `markPrice`/`buyMark`, 2026-09-24): two past the row as written on every
  ball and shield (hands none), each a permanent share of the run's bag
  (`RunMods`, the perks' dials plus three of the shield's — `contact`,
  `charges`, `paddleGain`) folded by `Run.mods` for boards played on that
  row and no other, DEEPENING WHAT THE ROW IS FOR (the Frost's chill, the
  Arc's hops, the Ram's charges) and never a flat stat. Bought in order,
  once the row has cleared `boards` boards (the record per row) and for
  `cost` scrap, so a row you play is the row that grows; `run.marks` is set
  by the app wherever the profile changes and never saved with the run. On
  the row's page as a ladder (*Taken*, a price, *n boards to go*).
  MEASURED (`npm run counters -- --marks --seeds 6`: every row at mark II
  and III against ITSELF as written, on the same 342 boards, on the
  reference that can miss): THE CEILING is every row's — under a third
  cheaper at mark III — and THE FLOOR is a ball's, mark III felt beyond
  two standard errors. Every ball's own verb registered when it was the
  verb that was turned (chill, burn, pull, charge, the Bowling's `vs`, a
  hop; and `drops`, which is the economy's dial and the read on rows with
  no verb the sim feels — the Standard −9/−18 %, the Ember −6/−12, the
  Wildfire −22/−20, the Void −13/−24), and `knock` registered on NOTHING
  (the Bowling at ×2.1 read 0 %), so no mark turns it. A SHIELD'S MARKS
  ARE THE THUMB'S: the reference cannot feel width (×1.32 read −9 % on the
  Blade), rarely spends a pip (a fifth on the Frame, −3 %) and never runs
  out of the Ram's charges or the Blade's gain — so a shield's ladder is a
  tenth of width and a pip, held to the ceiling and to costing nothing,
  and only the Cordon (−10/−11 %) and the Barrier's `contact` (−9/−14 %)
  register. `test/marks.test.ts` holds every dial to the largest the
  instrument measured under the ceiling, in a second, where a probe of two
  dozen human-played boards took 43 s and read the Rift 62 % stronger
  against the instrument's 13 %. AND THE DREAD LADDER IS MEASURED
  (`npm run levels -- --dread all --seeds 6`, docs/levels.md): each rung
  costs the perfect reference more over both places summed, and the top
  still clears half of what Hard itself clears in each place — the first
  table (×1.2, ×0.85, +0.8, …) walled the Park's top at 16 of 66; one
  campaign seed cannot read a rung, since a rung is a few percent and the
  crowd's noise is eight lives either way.
- **THE PACK IS AN OBJECT THE BEARER WEARS** (`CONFIG.stash.packs`,
  `Profile.packKind`, `packSlots`, 2026-09-24): three tiers, each earned
  like a row — the satchel (3) every player begins with, the backpack (4)
  for twelve boards survived, the rucksack (6) for a price — chosen on the
  pack's own page in the collection (a row under the survivor), filled by
  tapping its slots (the PICKER, below), drawn on the bearer's back
  (`View.pack`), and the run keeps the slots it was packed with
  (`Run.slots`).
- **A BALL IS A THING SPENT, AND A LOST NIGHT LEAVES A FALLEN** (the
  roguelike, `CONFIG.stash`, `meta/profile.ts`, `meta/run.ts`,
  `test/stash.test.ts`, 2026-09-24). A ball row is UNLOCKED once, as it always
  was; every one but the Standard is then a COUNT in the stash
  (`Profile.stock`), a row handing over `stash.starter` balls the day it
  becomes yours (`grantStarters`, derived with the contracts, `derive`), bought
  a lot at a time on its own page (`buyBalls`). A night PACKS up to
  `stash.pack` (`packFor`, remembered as `Profile.pack`, packed by tapping
  the pack's slots on the loadout or a page before the night begins and
  never after), and EACH
  BOARD is played on the Standard — free, never running out — or a ball from
  the pack, picked on the board's preview (the map's W6 sheet, the loadout's
  First/Next board row) and SPENT by being played, won or lost; the board
  after goes back to the Standard, because a ball is spent on purpose. THE
  STASH IS SETTLED ONLY WHEN A NIGHT IS BANKED (`recordNight`): the run holds
  what it RESERVED and what is still CARRIED (`Run.reserved`/`carried`), so a
  night that never comes back — a reload, a refused run save, a dev switch —
  costs nothing, and the debit is derived off the board the sim actually
  played (`Run.spendBoard`, at the fold), so a board rebuilt from its log
  spends what it opened on. A board the RELIEF holds is played on the
  Standard (`Run.ledger(relief)`; the watch is decided before the ledger is
  written). A night that ENDS EARLY — overrun, or given up, which is the
  same thing now or giving up would be the way to keep a pack
  (`Run.early`) — banks HALF its scrap (`stash.fallen.keep`) and leaves the
  rest, with every ball still carried, on THE FALLEN (`Profile.fallen`): the
  bearer rises with the horde on the LAYER where they fell, either road —
  one more walker on that board, appended LAST so every other body keeps its
  stream (`WaveDef.fallen`, `Zombie.fallen`, `stash.fallen.hp` × tougher),
  in their own survivor's colours (`Puppets.fallen`), ringed and lighting
  the road in the glow of the ball they carry most of, carded as they walk
  on. Put down — or over the edge, which is down — and it is RECOVERED
  (`Run.recovered`), safe from then whatever happens to the night; through
  the line and it is gone; fall again first and the one before is gone for
  good (one fallen at a time). The Relief never holds the fallen's board.
  Giving up after the fallen is down keeps the recovery (`Run.meetFallen` on
  the way out), and a board already at `board.maxTotal` gives up one body to
  make room (both found in review).
  It is a SIM change (`hashSim` folds it, SIM_VERSION 2 then 3 with the board
  pass) and the Lodge never
  has one. A DAWN CAN WALK ON (`walkTo`, `walkOn`, `WalkLeg`): the next place
  along the chain at the same difficulty, carrying the lives, the pips, the
  perks, the score, what is left of the pack and every scrap the walk has
  earned — taken back OUT of the balance the dawn just banked it into, so
  going home is the only way it is safe, and so the leg is BEGUN the moment
  it is made (written down, Tonight's one card) or backing out of its
  loadout lost it (found in review) — each leg paying `stash.walk.bonus`
  more and never at the repeat rate, a night's own records keeping only its
  own score (`Run.scoreFrom`). An EMPTY FIND is a cache of balls for the pack
  (`Run.cache`), where it paid a flat 30. THE TRADER (node type `trader`,
  before the Street's dawn and halfway down the Park) is a lighter board
  (−0.8, measured) with a stall at its end — balls for the pack, pips, a
  drop — bought out of the night's own scrap (`Run.wares`, `Run.buy`). And
  ONE TAB AT A TIME (`app/save.ts` `claimTab`): the newest tab of the origin
  takes the save and any other stops writing and says so, because a second
  tab still holding yesterday's stash was a way to spend a pack twice.
- **DREAD IS THE LADDER PAST HARD** (`CONFIG.dread`, `dreadOpen`,
  2026-09-24): a place beaten on Hard opens rung one, a dawn at a rung opens
  the next, five in all, CUMULATIVE, each ONE NUMBER OF THE HORDE (budget,
  pace, threat, streaming — `dreadOf`, applied in `nightFor` and `boardFor`,
  the sim never learning a rung exists) and each paying `dread.pay` more a
  night and `dread.score` more a point. Chosen with a stepper in the note
  row under Hard on Tonight's dock (so Play never moves), remembered as
  `Profile.dreadPick`, carried on a walk as far as the next place has it
  open, said on the map, the first board's card and the endings. The Relief
  never holds a board with Dread on it.
- **THE WARDROBE IS ONLY EVER A LOOK** (`CONFIG.wardrobe`, `buyLook`,
  `wearLook`, 2026-09-24): two outfits a survivor (their three palette
  slots) and two paints a shield (its body; the rim stays the row's, no two
  rows sharing one), bought with scrap and worn from the row's own page,
  drawn in the street (`View.wear` of the outfit's def, `View.paint`). The
  sink scrap needs past the shelf; it never touches a number the sim copies.
- **A contract's progress is DERIVED off a counter the profile already keeps**
  (`ContractStat`), never incremented — so a contract added in a later build
  is already as far along as the player's history says, and a row can never
  introduce a new thing to measure. **THE CONTRACTS ARE A HUB, FIFTY ROWS IN
  GROUPS AND CHAINS** (`CONFIG.contracts`, `ui/screens/contracts.ts`,
  2026-09-21): a stat may be QUALIFIED (`ContractOf` — kills of one kind,
  boards cleared on one ball, dawns in one place, nights as one survivor;
  `statOf(p, stat, of)` is the one resolver and every qualifier is a record
  the profile already keeps per row), a row is shown only once the one it
  names in `after` is PAID (Cullers → Reapers → Legion, so the tab reads the
  next step and never the ladder), a place's rows once the place opens, a
  row's rows once the row is yours (`contractShown`). `read()` ends in
  `contractsAfter`, so a contract added in a build is already as far along
  as the save says AT BOOT and not after the next night. A finished one is
  said the board it happens — the cleared card's *Cullers · done*, off a
  PROJECTION of the night as it stands (`recordNight` is pure, `noteDone` in
  `main.ts`), never for a shaped run — and the tab bar wears a DOT while one
  waits. **AND THE DAILIES ARE CONTRACTS, NOT A NIGHT** (`CONFIG.dailies`,
  `meta/dailies.ts`, `Profile.daily`): three a day drawn by the date
  (`daySeed`, the same three for everyone), progress the counter NOW less
  where it stood at the draw (`daily.base`) — still a read, never an
  increment — gone at midnight; a STREAK is days kept in a row (one of the
  three finished) and pays on the first daily taken each day, up to a
  week's worth; `rolloverDaily` is pure and runs at boot and before every
  tab draw, banking yesterday's untaken pay, crediting the streak, drawing
  today's. The pool has no place- or row-scoped asks on purpose: a daily
  drawn for a place you have not opened is a wall. Scrap stays small
  everywhere — it buys rows, never power, and the rows are the prize.
  `test/dailies.test.ts` holds midnight; `test/profile.test.ts` holds the
  resolver, the chains and the copy. **A PLACE OPENS BY BEATING THE ONE
  BEFORE IT, ON EASY** (`CONFIG.unlocks` is `{ after }`, a CHAIN; a place
  with no row is open from the start, which is Halloway Street and nothing
  else). Beating a place on Easy opens TWO things at once — the next place,
  and this place's Medium — and beating Medium opens Hard. Never scrap,
  which keeps scrap meaning "a choice" and makes the map a ladder whose next
  rung you can see. `Profile.cleared` is a bitmask of tiers per place and is
  the whole of progress; the hour cards it replaced counted where you had
  BEEN, and this counts what you have BEATEN. A night on a campaign you have
  already beaten banks scrap at `night.pay.repeat`, because without the
  daily's one-attempt rule the easiest place is otherwise a farm.
- **THE AUTOPILOT DEFENDS THE LINE, and a test may not lean on it being
  bad** (`sim/autopilot.ts`, 2026-09-16). It is the reference player: tests
  prove encounters clearable with it and `scripts/smoke.mjs` plays a whole
  night on it. It aims a catch at the MOST ADVANCED body it can reach
  rather than the one nearest where the ball lands — measured on the merged
  street, every life it lost over a night was a BREACH and not a dropped
  ball, so that myopia was the whole of the gap between it and a player. A
  test that wants to see a body get past the paddle parks the paddle and
  watches; it must never ask the reference to play badly, because the day
  the reference improves the rule it was proving looks broken.
- **A NIGHT IS A PLACE AT A DIFFICULTY, AND ITS LEVELS ARE A TABLE**
  (`CONFIG.campaigns`, `meta/night.ts`, 2026-09-18; `docs/levels.md`). The
  night used to be the DATE's — `dailySeed()` seeded the run, the seed
  scattered seven node types across whatever places were unlocked and
  jittered every threat, and there was one scored attempt a day. That is
  what made the levels feel mixed up: "the Street" was never a thing you
  could beat, only a thing you passed through. A place is a CAMPAIGN now —
  its layers in a table, the same boards every time you walk them, at one
  of three difficulties — and the whole daily went with the seeded route
  (`dailySeed` survives only to seed the start menu's eye field). The SHAPE
  is still a law rather than a lucky seed: layers of one or two, a fork
  opening from one node and closing into one, never two forks adjacent. It
  is a claim about the TABLE now, and `test/night.test.ts` holds every
  campaign to it — including that a fork's two roads are different kinds of
  thing and that a special only ever sits on a hard road or on Dawn. **AND
  THE DEPTH IS THE PLACE'S** (2026-09-20): every night was seven with forks
  at 1/3/5, and the Street and the Park drew as one map with the paint
  changed. The Street is SIX boards (forks at 1 and 3, both specials in the
  dark, a plain horde before Dawn) and the Park EIGHT (forking straight out
  of Start); the test holds a floor of five, a ceiling of eight (the map's
  pitch drops to the 76 its labels allow at eight, `night.ts`), and that no
  two places share a length or a silhouette. THE THREAT CLIMB IS THE
  NIGHT'S, NOT THE BOARD'S: `night.threat.climb` (5.4, the old 0.9 × 6) is
  spread over however many layers there are, so every night opens at the
  same threat and reaches Dawn at the same one — a longer night adds boards,
  never a harder morning. Measured by `npm run levels` and back in band at
  every tier; the Park's Nest moved a layer up to get there (8.1 at depth 4
  of 7 cost the reference three lives on Easy; 7.3 at depth 3 does not). **A DIFFICULTY IS ZOMBIES** (`CONFIG.difficulty`): a threat offset,
  a budget multiplier, a cap on the board at once, whether it streams, and a
  multiplier on every arrival gap — never a wider shield, a faster ball or
  another life. The live pool is 96 and posing them is CPU, so "a crazy
  amount of zombies" can only mean more in TOTAL arriving closer together,
  never more on screen at once; Hard streams, up to `board.maxTotal` (600).
  Easy changes NOTHING (threat 0, budget 1, pace 1, cap `board.maxBodies`),
  so every number the calibration boards were tuned against still means what
  it meant. Medium's budget is ×1.3 since 2026-09-24: the Park's seed drew
  the tide on five Medium levels, and the ladder had inverted there. **ONE ROAD AT A FORK IS CONSIDERABLY HARDER**
  (`CONFIG.night.hardRoad`): +2 threat on top of the node type's own bias —
  more than a Nest's spike — and it pays 1.5× on every point the board
  scores plus 40 scrap for clearing it. The map rings it red, names it, and
  dashes the road into it; W6 leads with what it costs beside what it pays.
  Red is the map's second colour and means only this. **A SPECIAL ROUND IS A
  ROW** (`CONFIG.specials`): it may change the PICTURE without limit — a sky
  cast, a lamp gain, a murk that closes early — and exactly ONE number of the
  horde, which is the place's own one-rule budget applied to a level. It only
  ever sits on a hard road or on Dawn, so it is a thing you walked into with
  your eyes open, and it is said twice before it is played (W6's preview, and
  the board card at the opening). **TUNING IS MEASURED, NEVER REASONED**:
  `npm run levels` plays every level with the reference player and holds each
  tier to a band. The instrument for Hard is DAMAGE, not defeat — the
  reference does not miss balls, so a board that beats it is a board nobody
  could clear; what a hard board does to a PLAYER is put bodies on the line,
  and the reference takes those breaches and loses those lives like anyone.
  The gate for shipping Hard is still a person beating Halloway Street on it.
- **A perk is a row that writes a bag of numbers; the sim never learns its name.**
  `CONFIG.perks` is the pool, `Run.mods()` adds up what is held, and the sim
  reads `RunMods` at `startBoard` like any other tuning — paddle width, pips,
  charges, pierce, drop chance, knock. The combine rule is per FIELD, not per
  perk (widths, rates and shoves multiply, pips and windows take the best,
  charges add), which is what lets P9 pour rows in without touching code; a
  perk whose effect is not a number is paid ONCE on taking it
  (`PerkDef.once`) rather than faking a per-board value. A carried drop FALLS
  at the opening rather than being applied — a multi-ball applied at serve
  launches the ball before the player has touched the screen. **A row names
  a TIER and a FOOTPRINT, and both stop at the meta** (2026-09-16): the tier
  is the draft's odds (`night.tierWeight`, 6:3:1, weighted without
  replacement in `Run.draft`, still seeded per (run, node)) and a chip on
  the screens — never a border, never on a shield or ball row, which are
  sidegrades and would be lied about by a rarity frame. **A PERK FOR ONE
  BALL** (`PerkDef.ball`, 2026-09-24): Kindling, Deep freeze, Conductor,
  Undertow, Slipstream and Hot iron make one ball's own verb stronger (the
  bag's `burn`, `chill`, `arc`, `pull`, `charge`, `vs`, read at `startBoard`
  only by a row that HAS the verb, so a Wildfire perk does nothing on a
  Standard board) and are DEALT only while the pack holds that ball — common,
  for that reason: what was packed decides what the road offers, and a pack
  and a draft make a build between them. Pack rat is one more of every ball
  in the pack. A board log from before a field existed reads it as the row
  as written (`noMods`). The footprint
  (shield · ball · night) is the glyph every surface that names a perk leads
  with. THE VISIBLE-FOOTPRINT RULE: every row must land on something DRAWN —
  a perk the player cannot see working is a number they forget they took.
- **A DROP IS A ROW AND CUTS ITS OWN SILHOUETTE** (`CONFIG.drops.kinds`,
  `render/view.ts`, 2026-09-16). The family says "pickup" with what every
  kind shares — the ground ring, the bob, the glow, one fall speed — and
  WHICH pickup is the row's form and motion, because colour alone fails
  small, fogged and colourblind: multi a CLUSTER of three orbs orbiting
  fast, pierce a LANCE held needle-still, blast a CANISTER beating like a
  heart — the same canister the bearer carries, so the pickup and the
  readout it becomes are one object. The three motion signatures are fast
  spin, stillness, and a heartbeat; stillness is one on purpose. Every
  screen that names a drop draws the same shape (`dropArt`) in the same
  token colour (`--drop-*`), and `npm run shots` keeps a still of all three
  falling abreast (the `drops` case). **The finish is the ball's own**
  (`energyMaterial`, `CONFIG.dropFx`, 2026-09-16): the gems and the lance
  are cut so every facet takes its own band against the key, the canister
  is smooth so its lid reads lit over a shaded tin, the shade side is the
  glow's hue, and the mark on the road is LIGHT IN THE ROAD (`groundPool`,
  since 2026-09-22), never an opaque disc — a pickup glows, the ball SHINES,
  and the halo and pool sizes in `dropFx` are held under the ball's on
  purpose.
- **A TIMED WINDOW OPENS ON THE FIRST BODY, not when the board does**
  (`Sim.grantPierce`, armed; `openPierce`, opened). The horde walks in from
  beyond the ceiling, so first contact is 8.4–14.8 s after a board opens —
  measured, three calibration boards × four seeds, ball served at 0.01 s.
  Lance's six seconds and a carried pierce drop's eight therefore expired
  before a hit was possible on every board: worth nothing, not merely short.
  The contact that opens a window is the first one it pays for, so `moveBall`
  re-asks `piercing()` after the contact instead of reusing the value from the
  top of the pass. Blast never had the bug because a CHARGE waits by nature —
  that is the shape any future timed modifier should copy.
- **THE PHONE IS THE BUDGET, and the levers are fill and refresh**
  (`render.perf`, 2026-09-16). The scene is cheap where phones are strong
  (36 draw calls, 80 k triangles, everything instanced, lamps as
  attributes, the lightmap baked); what a phone feels is pixels per second.
  So: the loop RENDERS AT MOST `perf.fps` (60) — a 120 or 240 Hz display
  runs every Nth frame whole, the sim being fixed-step and indifferent —
  and a QUALITY TIER is chosen at boot by the screen (`phoneUnder`): a
  phone gets a 1024 shadow map, a wide window 2048; both cap the pixel
  ratio at 2. **THE SKIP IS FLOORED, NOT ROUNDED**
  (`app/pace.ts`, 2026-09-20): N is the measured rate over the cap, floored,
  and a skipped frame is skipped whole. The `hz > cap * 1.5 ? round(…) : 1`
  it replaced put a 90 Hz panel exactly on its own threshold, and any jitter
  at all then flipped it frame by frame — ~69 fps of alternating stutter,
  the judder the threshold existed to prevent. The module's header has the
  measurements; `test/pace.test.ts` holds the table.
  **AND NOTHING IS BUILT OR THROWN AWAY MID-PLAY** (2026-09-22, after a
  phone showed freezes, "mostly at the end of the match"). Measured by a
  real-time board on a 4×-throttled CPU with the program list watched and
  the heap sampled. Four findings, four rules. (1) THE LIGHT SETUP NEVER
  CHANGES: three recompiles every lit material when the count of visible
  lights changes, and the breach line's point light was HIDDEN whenever its
  red faded — at the end of every cleared board — which is the end-of-match
  hitch exactly; it is no light now (`render.breachLight`), and nothing may
  toggle a light's visibility. (2) EVERY SHADER IS BUILT AT BOOT
  (`compileAsync` right after the first board is dressed, then one frame
  drawn under the title for the depth programs and the first uploads): the
  first Tonight built thirteen programs and the FIRST FRAME OF PLAY five.
  (3) NO TRANSPARENT DoubleSide: three draws one TWICE a frame and flags it
  `needsUpdate` before each, re-deriving its shader parameters — the hit
  rings' pool did that for the whole game, the largest single source of
  garbage. (4) THE FRAME ALLOCATES AS LITTLE AS IT CAN: steady-state play
  allocated 2.95 MB/s (24 minor GCs in 25 s), 2.01 after (17) — no
  `Math.hypot` in a per-frame path (V8 boxes it), no default parameters on
  a pose writer, no array literal or `for…of` over one per frame, scratch
  objects for what a non-inlined function takes, `…To(out, …)` forms of
  the quaternion helpers. And TWO TAPS THAT FROZE: the AUDIO GRAPH was
  baked inside the first gesture (hundreds of ms of noise and rooms, on
  Play) and is built in idle time at boot now, the context made suspended
  and only resumed by the gesture; and opening a board BAKED THE LAMP MAP
  asking every lamp of every texel — each lamp walks its own reach's texels
  now, byte-identical — and rebuilt the audio bed for the same place.
  `docs/architecture.md` ("Frame hygiene") has the measurements and how.
  **AND A FRAME PAYS FOR WHAT IS SEEN** (the performance pass, 2026-09-23;
  "Rendering budget rules" there has the numbers). UNDER A SCREEN the loop
  draws at most `perf.menuFps` (30) and the key's map is LAZY
  (`Stage.shadowsLive`: redrawn while the camera moves, when a board is
  dressed — `refreshShadows` — and every `menuShadowEvery` s): Tonight was
  the cost of a hard board, spent on a scrim. THE HORDE'S MESH IS PACKED
  (`Puppets.claim`/`release`: a body takes the next slot when it walks on or
  falls, and going dark the LAST slot's block moves into its place whole),
  so `count` is the bodies there are — it drew all 6 120 blocks, ~4 700 of
  them empty, in both passes (391 k → 153 k triangles); the limbs' pool is
  at the FRONT, and a harness asks `__zb.bodyAt(block)`, never
  `block × N`. UPLOAD WHAT IS USED (`uploadFirst`, `uploadSpan`, `Dirty` in
  `render/instanced.ts`): three sends a whole array unless handed a range,
  so a pool sends its live front, the set one range a frame (a whole write
  outranking any range), and an empty pool is not drawn. THE PIXEL RATIO
  FOLLOWS THE FRAMES (`app/governor.ts`, `perf.adapt`): 2 → 1.75 → 1.5 after
  two seconds of play under 90 % of the cap, and only when the frames' own
  work is small — a frame the CPU missed gains nothing from fewer pixels —
  back up after eight clean seconds, the wait doubling each time a step up
  is undone; `auto` quality only, and `?quality=` pins it (and really
  outranks the setting now: `!P.quality !== null` was always true). A phone
  in Low Power Mode, handed 30 frames a second, is drawn at the floor. And
  the posing hands its per-body numbers through ONE scratch record
  (`Puppets.arg`), not as arguments. MEASURE ALLOCATION AFTER A MINUTE OF
  PLAY: at twenty seconds `Puppets.update` read 4 MB/s and at sixty 0.02 —
  a long function deoptimises the first time each rare branch runs and
  allocates every double until it is recompiled (`--trace-deopt`).
- **A LOST WEBGL CONTEXT PAUSES THE BOARD** (`Stage.onContext`,
  `Stage.lost`, 2026-09-20). three heals the PICTURE on its own; it cannot
  know this is a GAME, and an ungated loop goes on walking the horde into a
  breach line nobody can see. So the stage REPORTS the loss and the app
  pauses — whatever `pauseOnLeave` says, because that setting is about a
  player who looked away and this one is still here — and the restore leaves
  it paused. `scripts/smoke.mjs` proves it through `WEBGL_lose_context`;
  only a real browser can. `docs/architecture.md` has the account. No post-processing pass, ever — bloom, SSAO, grading are
  each another full screen read and written, and that is the first thing a
  phone feels. What none of this measures is a battery: `npm run dev` on
  the LAN and the `f` readout on the device is the test.
- **The app is never wider than the widest phone** (`--app-max`, 430). The
  shell's panel and the in-play HUD are capped and centred; the BOARD is not,
  because the diorama already fills a wide window and the lane stays in the
  middle. Below 430 nothing changes, so every phone renders as designed.
- **Two halves of one drawing need ONE coordinate system.** The map's nodes
  are DOM and its roads are an SVG; stated in different spaces they agreed at
  exactly one screen width. Nodes are a percentage of the field and the SVG
  stretches (`preserveAspectRatio="none"`) rather than fitting. And
  `translate: -50% -50%` centres what you put it on — the kit's Node wrapper
  is a circle AND its caption, so the map takes the caption out of flow or a
  labelled node draws 15 px above the point its roads run to.
- **VISIBLE CHROME IS TAPPABLE CHROME** (2026-09-17). A page pushed over a
  tab KEEPS the tab bar live (`PageOpts.tab` — stats under Settings, the
  collection's pages under Collection): the covered layer's bar showed
  through the scrim as dead buttons, which reads as a broken app, not a
  hierarchy. A tab tapped from a pushed page unwinds the stack first
  (`showTab`, `Shell.depth`), so nothing is ever stranded beneath a tab; a
  SHEET risen over a tabbed page pads its foot clear of the bar
  (`sh-layer--overtabs`) — its material showed the bar through itself,
  under the sheet's own button.
- **A REPLACEMENT IS NOT AN ARRIVAL** (`enterOf` in `ui/shell.ts`,
  2026-09-20). A sheet rises, a page pushed over another slides in, a screen
  arriving over the BOARD fades — and a screen that replaces another does
  none of them. The fade is on the whole LAYER and the layer carries the
  ground the scrim is painted on, so fading one in fades its scrim in with
  it and the board comes up to FULL BRIGHTNESS for the animation's 0.18 s
  before going back down. That is the whole screen flashing (and while
  Tonight's hero was a window, fading the panel alone could not have saved
  it: its scrim was inside the card). The rule was written for the tab bar
  in 2026-09-15 and was always the wider one.
  **AND THE SHELL REMEMBERS THE SCREEN THAT JUST LEFT** (`leaving`), for as
  long as "just" means the same turn — cleared on the next microtask, which
  is the end of the turn and before anything paints. `replace` hands the
  outgoing screen to the incoming one; a caller that CLEARS and then mounts
  does the same thing in two steps, and the second step had no idea it was a
  replacement. That is every path that re-dresses the board under a screen it
  is about to put straight back: a place chosen on its own page, the
  endings' *Home* and *Another go*, and *Play* into a fresh night. Tonight's
  deck re-dresses the board WITHOUT touching the stack (`onChoose`), which
  is the rule taken to its end. Measured off the
  compositor, and `scripts/smoke.mjs` holds it — the stills harness holds the
  frame clock and photographs the settled screen, so it is blind to this by
  construction.
- **A covered layer goes INERT, and a scrim is stated against THE BOARD.**
  The stack keeps what is underneath in the DOM on purpose, so `shell.ts`
  makes everything but the top layer inert (a button under another screen is
  still focusable and still the first thing a selector finds), and puts the
  base black behind any PAGE that is not the bottom layer — a scrim over the
  diorama is atmosphere, the same scrim over another page is that page's text
  showing through the gaps. A SHEET never gets the black: it is felt over
  what is beneath, and the node preview exists to show the map above it. A
  screen declares one number; the shell decides what it is stated against.
- **THE TAB BAR FLOATS** (`kit/tabbar.ts`, `--tabbar-*` and the glass tokens,
  2026-09-23). A capsule of glass — 336 × 58 at most, a pill, inset from the
  edges and lifted over the home indicator's strip (`--tabbar-lift`: the
  strip less 12, never under 12) — in place of the stock full-width slab,
  so the live street under every tab's scrim shows at its sides. Two boxes:
  `.k-tabs` is a full-bleed BAND at the panel's foot, never hit-tested,
  carrying a dark fade so text passing under the capsule does not read in
  the gap beneath it; `.k-tabs__bar` is the capsule and the only thing that
  takes a tap. The chosen tab sits in a LENS that SLIDES between tabs — a
  view transition, since the bar is drawn afresh with every tab: the lens is
  named `k-tab-lens` (never on an `[inert]` layer, or two of one name cancel
  the transition), and the root's own cross-fade is off, so the PAGES still
  swap with no animation, which is the shell's rule. A HIDDEN DOCUMENT
  SKIPS THE TRANSITION, and a skipped one's `ready` REJECTS — which the
  error traps took for a crash and put the fatal screen over a working app
  (found 2026-09-23, a tab tapped as the window went to the background); a
  hidden page swaps without one, and `ready`/`finished` are answered. Glyphs are this game's,
  outline until chosen and filled once (a crescent moon with a star, the
  bearer's shield, a clipboard with a tick cut out of the fill, the
  sliders); labels 11 px at 60 % white — the old 32 % was below a label's
  contrast. A page pads its foot by `--tabbar-clear` (`.bt`, `.it`, the
  Tonight card's height) and a sheet over the bar clears the same; the
  scroller no longer takes a negative margin, because the bar is out of
  flow. Items stay the capsule's only children, so a harness's
  `.k-tabs__item:nth-child(N)` still names the Nth tab.
- **CHROME OUTRANKS CONTENT, AND SAYS SO** (2026-09-16). A screen's content
  scrolls UNDER the tab bar on purpose, so the bar's place in the paint
  order is load-bearing and has to be STATED (`.k-tabs`: `z-index: 1`,
  absolute since it floats), never inherited from an effect — for two days
  nothing but `backdrop-filter` incidentally making a stacking context held
  it there, so anywhere the filter does not run (hardware acceleration off,
  reduced transparency, a browser without it) the bar dropped into normal
  flow and the scrolling text painted over the tabs and their labels.
  Hit-testing still said the bar was on top, which is why this reads as a
  paint bug and not a z-order one, and why it was found by LOOKING: turning
  the blur off in the Browser pane put "The horde" on top of "Tonight". The
  other half is `.sh-body`'s `isolation: isolate`, so nothing a screen
  stacks inside the scroller can climb out over the chrome; and a bar whose
  blur cannot run takes `--bg-material-opaque` (also under
  `prefers-reduced-transparency`), because frosted glass with nothing
  blurred behind it is just 12 % of the text showing through.
  **…AND A LAYER CONTAINS ITS OWN PAINT ORDER** (`.sh-layer`'s `isolation:
  isolate`, 2026-09-18): a rank stated inside a screen has to STOP at that
  screen, and the bar's did not — neither a layer nor a panel made a stacking
  context, so the bar's 1 resolved up in `.sh-root` and painted over every
  SIBLING layer, the ones PUSHED ON TOP of it included. Tonight's bar was
  drawn across the loadout's *Into the night* on any screen short enough for
  the button to reach the foot. The covered layer is inert, so the tap still
  landed: a paint bug, and the inverse of visible chrome is tappable chrome —
  a bar you can see and cannot press.
- **The board's chrome hides under a screen.** Paddle, ball, rings, drops and
  the breach line are the game's UI in world space (`View.chrome`,
  `Stage.chrome`); under the map, a draft or a tab the street is scenery. The
  pause sheet is the one exception.
- **TONIGHT IS A DECK, AND A CARD AT REST IS THE CHOICE** (`ui/screens/
  tonight.ts`, `kit/deck.ts`, `kit/poster.ts`, 2026-09-23). The level select
  is a row of tall cards, one per place plus ONE for the places still to
  come, each the place's PHOTOGRAPH (below) with its night's shape and name
  at the top where the far street is dark and its rule at the foot over the
  road; the card that comes to rest in the middle is the choice. Under the
  deck a DOCK acts on that card — the difficulty with its sentence right
  under it and Play, today's kit on a siege, the way in and a *Go to* on a
  shut place, *Unlock the full game* on a purchase-locked one — in rows of
  fixed height, so Play never moves under the thumb as the deck is swiped.
  WHAT IT REPLACED, MEASURED: a hero card that was a WINDOW onto the live
  board (`Screen.window`, `cutWindow` — the shell punched a hole in the page,
  two holes so it could not lag a scroll) with a shelf of small place cards
  under it that began at y 995 on a 393 × 852 with the tab bar at 803, and a
  pick that redrew the page to its top with the chosen card scrolled out of
  sight. The window showed an EMPTY street — a board under a screen does not
  tick and its chrome hides — so a place with its horde in it could only ever
  be a picture, and only one board can be live, so a card for every place
  could only ever be one. The window and its machinery are gone from the
  shell; the street is the ground under Tonight's 0.82 scrim like any tab's.
  A CARD AT REST RE-DRESSES THE BOARD WITHOUT A REDRAW (`Between.onChoose`,
  `chooseNight(…, redraw = false)`, `openBoard(uncover)`): the page, its
  scroll and the deck stay exactly where they were, and the re-dress runs on
  the task after the next frame so the dock paints first (15–25 ms of main
  thread, 58–91 at a 4× throttle); Play and the card's own page land a
  pending choice before they read the run. THE STREET DISSOLVES, IT NEVER
  CUTS (`render/dissolve.ts`, `render.dissolve`, 2026-09-23): the quiet
  choice holds the picture first — one render, one `drawImage` onto a 2D
  canvas laid over the scene — re-dresses under it, and fades the copy off
  the new board over half a second as a Web Animation, off the main thread.
  A copy, because once re-dressed the old place exists only in the pixels.
  FOCUS FOLLOWS THE CARD AT REST (`deck.ts`): a wheel moving the deck under
  a focused card left the orange focus ring on the neighbour at the edge. `Between.run` and `.profile` are
  GETTERS for that reason — a page pushed after a quiet choice reads the run
  as it is. A SHUT card is looked at, never chosen. A place's page opens from
  a tap on the card in the middle (a tap on a neighbour brings it in; so do
  the dots, the arrow keys, focus, and a mouse's drag and hover arrows). The
  deck moves ONE CARD A GESTURE: `scroll-snap-stop` says so and a hard
  enough flick still carried Chromium two cards, so the deck remembers the
  card a finger landed on and walks a longer landing back before reporting
  it. The neighbours step back (scale and dim) on a scroll-driven animation,
  on the compositor, and simply stay full size where there is none. A place
  just opened is brought into the middle ONCE, a beat after Tonight arrives
  (`takeReveal`, set by `bankNight` off `opened`), and wears *New* until its
  first night — derived (`stats.places[k].nights === 0`, once the player has
  any night at all), never stored. A siege writes no difficulty over the
  profile's (swiping past the Lodge used to reset the Street to Easy). No
  outline for a place beaten everywhere: the chip rule on a card — its three
  pips gold and its fact line gold say so. With a night waiting the deck is
  that night's one card, still, over Continue and Give up. `scripts/smoke.mjs`
  proves the quiet choice (the same layer, the same scroll, the dock
  following); `npm run shots` has `tonight-street`, `tonight-shut`,
  `tonight-new` and `waiting`.
- **THE COLLECTION IS A ROSTER, AND EVERY SURVIVOR HOLDS THEIR OWN KIT**
  (`ui/screens/collection.ts`, `Profile.kits`, `SurvivorKit`, `kitOf`,
  `withKit`, `kitForRun`, `Run.takeKit`, 2026-09-24, the user's call —
  "greatly improve how we show our survivor and how we can equip things …
  different characters holding different items"). The tab opens on THE
  SURVIVORS AS A DECK (`kit/deck.ts`, Tonight's), the card in the middle
  drawn LIVE in that survivor's own kit — the hero pass with the row's
  shield drawn over the sim's (`View.shield`, the rig's `shieldOverride`,
  the row's own width) — and A CARD AT REST IS THE SURVIVOR: swiping takes
  them up (`Between.onSurvivor` → `takeSurvivor`: the profile's, and the
  run's WITH THEIR KIT while the night is not begun), no page, no button, a
  shut card looked at and never chosen. The DOCK under it is that survivor's
  kit strip (every slot a picker) over *Play · the place* (or *Continue the
  night*), so the fast path is a swipe, a tap or two and the button; a shut
  survivor's dock is the way in. Then THE SHOP — *For sale* (priced rows not
  yet yours, cheapest first, one-tap buy through the buy sheet, a price in
  quiet ink until it can be met), *Restock* (every ball row that is yours,
  its count, *Buy 5*), *Still to earn* (feat rows with their progress) —
  because three shelves of tiles with one note each could not say where a
  thing is bought. Then the shelves, the catalogue: a shield another
  survivor holds says *On the Keeper*. THE KITS: `Profile.kits` is a
  `SurvivorKit` per row (shield, pack tier, the packed set), replacing the
  profile's `paddle`, `packKind` and `pack` (v4 → v5 hands the one kit to
  every survivor, so nothing changes on the morning of the migration);
  `paddleFor`, `packKindFor`, `packSlots`, `packFor` take a survivor and
  default to the one equipped; `withKit` is the one writer; the stash is
  shared and only the survivor who goes out draws on it; a shield may be
  on several survivors at once (`heldBy`) and a loss takes it from all. The
  loadout's pickers write the run's survivor's kit; a page's slot writes the
  page's survivor's (`equipActions`, `equipPaddle`, `openPackPicker(…, who)`;
  `kitInUse` is the one survivor whose kit is on the road). `test/stash.
  test.ts` holds the kits, the migration, the salvage and `takeKit`.
  THE SHELVES AND PAGES stay as they were (2026-09-17): every table a
  horizontal Shelf (a slider on every pointer: flick, drag, hover arrows,
  wheel); a TILE OPENS THE ROW'S PAGE and equipping and buying live behind
  the page's one button (`PickActions.onOpen` browses, `onPick` picks). A page shows a TRADE, never a rating: paired
  bars against the baseline row, the delta in quiet ink, never green or red,
  because every row is a sidegrade. Bodies have pages too, and their words
  (`ZombieDef.name/role/line/tell/counter/counters`) live on the row, so a
  new body is a row and its page is free. A RECORD PER ROW (`meta/record.ts`,
  `Profile.stats.balls/paddles/survivors/perks`) is tallied PER BOARD off the
  row the sim held at `finish` — a night can swap rows — and is what a future
  feat or upgrade on a row is written against. A change on a pushed page
  redraws the WHOLE STACK under it (`Shell.rebuild`, `stackOf(here)`).
- **A SURVIVOR'S PAGE IS A CHARACTER SHEET, AND ITS PLATE IS THE LIVE
  HERO** (`render/hero.ts`, `Between.onHero`, `View.hero`, `kit/slots.ts`,
  2026-09-24, the user's call — "we want it as a live hero"). The plate is
  a canvas the app draws the RIG into every frame: the row the page is
  about in the look it wears, the pack on its back, the shield in its hands
  and the waiting ball held up, breathing. This is the renderer-in-the-shell
  the portraits exist to avoid, allowed for ONE plate on purpose: a
  portrait cannot show what is EQUIPPED, and a character sheet is for
  seeing your build on your character. HOW: the studio's own lens
  (`CONFIG.studio.frame.body`, `.camera`) on a camera of its own that sees
  ONE LAYER (`HERO_LAYER` 3 — the rig's meshes, the balls' and the scene's
  lights, enabled once by name), rendered into a scissored corner of the
  game's canvas and copied onto the page's 2D canvas IN THE SAME TASK,
  before the frame's own render paints over it (the dissolve's trick: an
  unpreserved drawing buffer is intact until the task ends). Under a pushed
  page the street is not rendered at all (`screens.covered()`), so the pass
  is the frame's whole cost — three draws at the menus' 30 fps. The key's
  shadow FIT is the game camera's alone (`fitShadow` skips any other lens,
  or the hero's frustum would have re-boxed the map for the frame after).
  The chrome is hidden under a screen, so `View.hero(on)` shows the rig and
  the balls for the pass and puts them back. The board under the page WEARS
  THE PAGE'S ROW (`view.wear`) while the plate is in the document —
  `seen`, since a page is built before it is mounted — and goes back to the
  run's when it leaves; the plate is painted the card's own colour, read
  off its computed style, so the hero stands on a portrait's plate, and the
  portrait sits under the canvas for the frames before the first lands. THE
  SHEET: a KIT STRIP first (*Standing in*: the shield with its mark in the
  corner, the pack with its size, the pack's slots holding the packed balls'
  portraits, empty ones dashed — each a way to its page), what they bring,
  looks, the record as a strip of three numerals, contracts, the roster.
  AND THE PACK'S PAGE IS THE INVENTORY: the tier photographed, *In the pack*
  as slots, the stash as rows that lead to the balls' pages, then the tiers
  with their portraits. A pack on the road is shown packed and not repacked.
- **ONE PICKER, AND SLOTS EVERYWHERE** (`ui/screens/picker.ts`, `kit/slots.ts`,
  2026-09-24, the user's call — "easier to select the balls to be in our
  backpack and how selecting our items works … in a consistent way"). A
  SLOT SHOWS A PICTURE, TAPPING A SLOT OPENS THE PICKER, TAPPING A PICTURE
  PICKS IT — the one grammar for a survivor, a shield, the pack and a
  board's ball. THE PICKER (`pickerSheet`) is a sheet of the rows as tiles
  (their portraits, the kit's states, the way in under a locked one), a
  title, a count where one is due, and for the pack THE SLOTS ACROSS THE
  TOP (`packPicker`: a packed ball tapped OUT, a stash tile tapped IN while
  there is room and stock, *Good here* on the ball right for the first
  board, the sheet redrawn in place and the screen under it redrawn when
  it closes). THE LOADOUT IS THE CHARACTER SHEET: the live hero, then the
  strip — Survivor · Shield (its mark chipped) · Pack · the pack's slots —
  every slot a picker, then the first board's ball (picked off what is
  packed, the same picker) and the perk slot, then the one button; on the
  road the survivor's slot says *For the night* and the pack's *What is
  left*, and a siege's strip is the day's kit with nothing to tap. A
  survivor's page (the collection's character sheet) opens the same pickers
  from its strip (`equipActions`: the page's own Equip through the picker;
  `Between.onPackSet` the pack's) and the pack page's slots open the pack
  picker. WHAT WENT: the loadout's four slot rows with dots, the Pack sheet
  of steppers and the pack page's second list of them, and `chooseSheet`
  (the pickers are it). The Stepper is Dread's alone now.
- **A PLACE'S PAGE IS ITS ROUTE, DRAWN ONCE, AND A PLACE KEEPS ITS OWN
  RECORD** (`ui/screens/route.ts`, `level.ts`, `place.ts`,
  `ProfileStats.places`, 2026-09-20). The map's drawing is `routeField`
  now — the field, the lanes, a road stopping at a circle's edge — and the
  map hands it STATE (`spot`, `road`, `label`) rather than owning the
  geometry; the place's page (W19, reachable from Places AND from a tap on
  the card in the middle of Tonight's deck) draws the same route as an ITINERARY with no
  "here": hours down the left, the type under each node, the hard road red,
  a level held by hand at the difficulty shown in the tint ring, and the
  nights that ENDED on a layer as a red count down the right. Every level
  opens a sheet in W6's shape, built from `level.ts` — what a level is, said
  once for both screens, off the generated board. `routeMark` is the same
  lanes at a twelfth of the size: a place's silhouette, which no two places
  may share, on the Places rows and Tonight's cards. The nights themselves
  are `PlaceRecord` (nights, dawns, boards, kills, breaches, ticks, best,
  and `overruns` BY NODE ID) — the row records' shape on a place, folded by
  `addPlaceRecord` because `addRecord` handed an array makes the string
  "0", salvaged at today's levels, and the second field after `held` that a
  reshaped campaign must zero in its migration. NOT a live window: the board
  under the tabs is the chosen run's, so the Park's page over a Street run
  would show the street; and not a still, because a place is the live board.
- **A SURVIVOR IS A ROW, AND EVERY ROW IS A SIDEGRADE** (`CONFIG.survivors`,
  2026-09-18): who stands behind the shield. Three rows — the Sentry the
  game shipped with, THE KEEPER and THE RELIEF — and a survivor changes what
  the PERSON does, never the player's strength, which stays in the perks (a
  strength axis on a character row would make a place's best score unfair
  between players who own different rows). Four readers: the rig DRESSES the row
  (`build`, `gear` hung on named bones, a per-bone `morph`, the `motion`
  tics — the horde's morph rule applied to the bearer, so the Relief's
  piston legs and the Keeper's gloves are numbers in the row and
  `render/paddle.ts` is built once at the widest row's capacity); the sim
  copies its ONE VERB at a board's opening (`Sim.survivor`, the Keeper's
  `dive`); the meta earns it (`Earned`); the collection reads its words.
  THE DIVE (`Sim.moveBall`): a ball whose centre crosses the shield's top
  plane past an end of the box by ≤ `reach`, with the shield moving TOWARD
  it at ≥ `speed`, is caught at the edge by the offset rule and the bearer
  is DOWN for `down` — the paddle frozen (`updatePaddle`) and blocking no
  body (`blockAtPaddle`): a save with a price, auto-triggered off the drag's
  own speed, no new gesture; replay state (`hashSim` folds `diveUntil`).
  THE RELIEF IS INPUT, NEVER SIM: on a board whose LEVEL the
  player has CLEARED BY HAND AT THAT DIFFICULTY (`Profile.held`, a bitmask
  of node ids per place per tier, plus this night's own `Run.held` —
  cleared, not played, and by the thumb, not the unit) the reference player
  holds the shield
  (`reliefHolds`, decided in `main.ts` where a board opens, kept on
  `Run.watch`); on any other it hands over. A BOARD THE RELIEF HELD BANKS
  NOTHING (`Run.finish`): no score, no record, no find, no draft, not a
  board survived — lives and pips come back as the sim left them, and a
  shelter's pips still land. THE HAND OUTRANKS IT (`Input.driving`): a
  finger down or a key held takes the shield for as long as it lasts plus
  `input.reliefGrace`; a MOUSE steers by hovering, so its hand is on while
  it is over the board and has moved within the grace — park it, or take it
  off the board, and the unit has the shield back (found 2026-09-18: a
  clicked-in mouse never "lifted", so the unit never got the shield back).
  THE UNIT KEEPS THE WATCH THROUGH A BLUR (`onHidden` says which): a Relief
  board plays on when the window loses focus, which is what it is for; a
  hidden tab still pauses. The unit waits `input.reliefServe` before serving
  a fresh board so the card is read first. Who has the shield is said three
  ways: the VISOR — the one lit thing on a body, a bar across the head's
  BACK where this camera can see it — the line under the hour (`hud.watch`:
  RELIEF HOLDS · YOURS · RELIEF STANDS DOWN), and a card on the handover
  itself. Hidden until one dawn by hand.
  `?survivor=<row>` and `?held` are the harnesses' way in; a Relief board
  playing itself in real time is `scripts/smoke.mjs`'s to prove, and it
  does. The camera sees the bearer from behind and above, so a row's
  identity lives on the top of its head, its shoulders, its arms and its
  legs — and never on its back, which is the PACK'S since 2026-09-24 — the
  Keeper's cap is worn BACKWARD, her ponytail hangs down the nape and her
  number is on her shorts, the Relief's rams and calf plates are on the
  backs of its legs. The rig's
  motion is a table (`SurvivorMotion`): the base poses take the row's
  stance and breathing, the stride is the row's (a servo's is short and
  quick), each event picks its envelope off the row (a glance or a snap, a
  slump or nothing, a re-grip or a stepped scan), and the dive
  is the one event with a choreography of its own (`bearer.dive`, posed for
  the stills through `View.demo`). A survivor's verbs are two; a third is a
  decision, not a row — the Warden (a whistle at the serve that gathered
  the street) was designed and not taken.
- **A NIGHT CAN BE LEFT FOR NOW, AND IT COMES BACK EXACTLY** (2026-09-17;
  `Run.save/restore`, `sim/replay.ts` `BoardLog`/`rebuild`, `app/save.ts`
  `zb.run`, the policy in `main.ts`; `docs/architecture.md` has the full
  account). Two exits: LEAVE FOR NOW keeps the night — the board stops under
  the tabs, the run is written down, Tonight's deck becomes that night's one
  card over *Continue* — and
  GIVE UP THE NIGHT, behind the one confirm, is the old Leave — and since
  2026-09-24 it is FALLING: half the night's scrap banks and the pack stays
  on the road with the fallen, and the sheet says both. Mid-board the
  save is the ledger the board OPENED with plus the input log and `hashSim`;
  a reload REBUILDS the board from them, and a log that will not replay
  restarts the board as it opened. A board that ended before it was left is
  never settled at boot: Continue uncovers it and the ending lands normally.
  A run is KEPT unless a dev switch shaped it (`shaped()`, `?keep`
  excepted) — there is no daily for it to be nobody's any more. The saved
  run is version 3 and carries its PLACE and TIER where it used to carry a
  day and a list of places; a v1 night has no campaign to come back into, so
  it is dropped rather than migrated, and v3 is the day the CAMPAIGNS WERE
  RESHAPED (2026-09-20) — nothing was renamed, but `node` and `path` are
  node IDS and the Street went from seven layers to six and the Park to
  eight, so an old path still walks a legal route and restores onto
  different levels at a different depth. Every check `restore` makes passes;
  a version is the only thing that can catch a number whose MEANING moved. It is refused whole when an essential
  field is wrong, row names checked as OWN keys, and a place or difficulty
  this build has not got is one of those. ONE RUN AT A TIME: while a night
  waits Tonight's deck is that night alone and its difficulty is shown and
  DISABLED, with the reason under it. A shield swapped mid-night is the NEXT
  board's; a ball is picked off the pack a board at a time (above), and the
  pack itself is the night's, chosen before it begins — the collection never
  equips a ball, and nothing on the road buys anything but the trader's
  stall. Real-time claims are `scripts/smoke.mjs`'s to prove.
- **A BOARD UNDER A SCREEN DOES NOT TICK.** The frame loop's `live` asks
  `screens.current() === null`, because Play opens the board and THEN puts
  Tonight over it — and `ready` is not a waiting phase, so `step` spawns the
  waves and walks the horde in regardless. Ungated, the night's first board
  ran for as long as the player read: thirty-five seconds in the menus and it
  opened with every body already walking, a minute and the shield was gone
  and a life with it (2026-09-15). The shots harness holds the frame clock and
  so is blind to this by construction; the guard is in `scripts/smoke.mjs`,
  which runs in real time. **Anything about time passing has to be proved by a
  real-time harness, never by the stills.**
- **THE TITLE IS THE DOORWAY, AND A FIRST TAP IS A BALL** (`ui/screens/
  start.ts`, `murk.ts`, `onPlay` in `main.ts`, 2026-09-23). Tonight is the
  home, so the start menu carries the logotype (a drawing since the same
  day — Inter Black's outlines, `npm run logo` — with the horde's eyes in its
  O, `logotype(…, { eyes })`), one line, one button and *How to play* — and its
  tap is the gesture a browser wants before sound and fullscreen, which is
  why it is not skipped. Play opens Tonight, except: a waiting night is
  *Continue*, straight back into it (`resume()`), with where it stands over
  the logo; and a NEWCOMER (no night finished, none waiting) goes straight
  into the first board of the first open ROUTE on Easy (`firstPlace()` — the
  Street; none on the free side), unless the URL SHAPED the run
  (`P.shaped()`: a link that names a place lands on Tonight showing it — so
  every harness, which boots shaped, still lands on Tonight, and the smoke
  proves the ball on a plain `/`). Pressing it the horde notices (the field
  lunges) and the screen goes 380 ms later, so `RunActions.onPress` is
  called in the tap for fullscreen and both harnesses wait for the title to
  leave (`fromTitle`) rather than for a fixed pause. The eye field is alive —
  it fills the room above the title (`--foot`), the eyes follow the hand (two
  custom properties written once a frame, the turn worked out in CSS), the
  layers close in over 48 s, a lamp flickers and silhouettes the bodies —
  all of it `translate`/`scale`/`opacity` and off under reduced motion.
- **An ending leads HOME, and copy is the player's.** A dawn that can walk
  on offers the next place first (*Walk on to the Park*) and *Go home and
  bank it* under it (2026-09-24); otherwise the endings' primary
  opens the loadout over Tonight and the plain button is Home; nothing drops
  a player into a board unannounced. Nothing on screen says "row", "config",
  "tuned" or how the game is built — the Figma's amber notes are ours, not
  the player's. One glossary: *Score*, *Best night*, *put down*, the perk
  tiers *Scarce* · *Prized* (a common is unlabelled), the bands Night ·
  The small hours · Morning, and the verdicts *Still standing.* · *The
  shield held.* · *Not one through.* (`CONFIG.score.verdicts`, the sim's
  star rule named). **AND ONE WORD PER THING** (the copy pass, 2026-09-21):
  a night is so many BOARDS deep and the map's nodes are boards too
  ("level" is the code's word, `NightNode`, and never the player's); a row
  is *Equipped* — on the tile, the chip, the page's button and its
  eyebrow — never "in your loadout" or "taken in"; a board is *cleared*,
  never "held by hand" or "by the thumb"; a fork's other side is *The
  other road* on the preview and the level sheet alike. **A ROW HAS A HOOK
  AND A LINE** (`hook`, five words or fewer, on every ball, shield and
  survivor): the hook is what a tile, a slot and a list say under the
  name and never truncates; the line is at most two sentences on the
  row's own page. **AND THE GAME NEVER EXPLAINS ITS OWN DESIGN**: "scrap
  never buys power", "none is stronger", "every row is a trade", "a
  board spends its threat", "the road deals", "shows it working" were on
  six screens and are on none — a footnote is one sentence, at most one a
  screen, and only if it changes what the player does next; a number is
  on a page only where the player acts on it (a body's weight in the
  crowd, how far it wanders and the light a ball throws all went), and a
  trade shows only the rows that DIFFER from the baseline with one line
  for the rest (`trade`'s `baseName`).
- **WINNING HAS A CHOREOGRAPHY, AND ALL OF IT IS PRESENTATION**
  (`CONFIG.render.ceremony`, 2026-09-17; `docs/architecture.md` has the
  full account). Through the punch-in on a CLEARED board — never a loss,
  defeat is quiet — presentation time runs slow so the last kill tumbles
  through the dolly (a corpse's fall runs on whichever clock is further
  along, `Downed.wall`, because the sim's tick stops at resolve and froze
  the final corpse standing); the breach line's red DIES (the threat is
  over — `Stage.update`'s third argument); and the ball FLIES HOME to the
  bearer's hand (the serve blend reversed, finished inside the 900 ms
  because the chrome hides under the screen). Then the tally is PLAYED,
  not printed (`ceremony()` in `ui/screens/run.ts`): cues, a rolling
  score, stars lit one by one, the verdict answering — the button tappable
  from the first frame and a tap landing the whole card, because a
  ceremony is a reward, never a wait; reduced motion gets the finished
  card outright. The dawn ending winds the CLOCK to morning behind its
  scrim (`Scenery.sweep`, to `dawn.to` or `rise` hours past wherever the
  clock stands — a long last board ends past a fixed target). The
  hazard-sight harness leaves the sim owed one pending body, or emptying
  the horde resolves the board and recalls the parked ball. Real-time
  claims are `scripts/smoke.mjs`'s to prove, and it does.
- **THE HIDDEN ATTRIBUTE WINS, AND `styles.css` SAYS SO** (2026-09-21).
  The UA's `[hidden] { display: none }` loses to ANY author `display`
  rule, and the tray's items are `display: flex` — so the pierce lance
  and the Relief's glyph, hidden by attribute, were drawn dim on every
  run in every still since the tray was built, and nobody read them as a
  bug because they were faint. `[hidden] { display: none !important }`
  is stated once in `styles.css`, which paints before any JS, so a
  component may hide with `hidden` whatever display it was given. The
  tray's lives marks are DERIVED (the sheet's lives plus every life a
  perk can add) rather than a written five, which drew no sixth heart
  for a Stitched and a Lifeline in one night; the score is grouped with
  `num` like every other screen's; the board card leads with the name
  and says `2 of 6`, never `2/6`; and on the ROAD the loadout's scrap is
  a nav `detail`, not an action, because tapping it left the night for
  the collection off a counter nobody reads as an exit.
- **The HUD is the board's chrome, so the SHELL takes it away.** The shell
  writes what is on top onto the document (`html[data-screen]`) and one rule
  in `styles.css` reads it. A screen must never have to remember to hide the
  score, because none of them can be trusted to. And there is NO PAUSE BUTTON:
  the top edge is the gesture (`CONFIG.input.topEdge`).
- **An art slot is the live board, not a capture — WHILE IT IS THE BOARD ON
  SCREEN.** W6, W10 and W11 all ask the design for "the place as a capture";
  they sit on the renderer through a scrim instead — the street that overran
  you, the morning you reached. A stored PNG would be a worse picture of the
  same thing and a row in `ASSETS.md`. The cost is a darker scrim, which v3
  already wanted. **THE EXCEPTION IS A PLACE THAT IS NOT THE ONE DRESSED**
  (2026-09-23): Tonight's deck shows every place at once and only one board
  can be live, and the live board under a screen is an empty street besides
  (it does not tick; its chrome hides). So each place has a POSTER, shot in
  the real game by `npm run studio` (`CONFIG.studio.place`) and read by key
  (`portrait('places', k)`) — the row rule below, applied to a place.
- **…BUT A ROW'S ART IS A CAPTURE, AND THE STUDIO IS THE CAMERA**
  (`src/studio/`, `CONFIG.studio`, 2026-09-18). The rule above is about a
  PLACE: the street is live, already being drawn, and a still of it is
  strictly less. A ROW is the other case — it is not on screen while you read
  about it, and drawing one live into a 30 px icon would put a renderer in the
  shell. So a row is PHOTOGRAPHED in the game's own renderer (`createStage` +
  `createView` + a headless `Sim`, so every rig poses itself off the sim as it
  does in the street) and the picture ships: `src/ui/art/`, WebP with alpha
  (lossy, and safe because WEBP KEEPS ALPHA LOSSLESS — the silhouette edge is
  bit-exact at every quality), read by key through one glob (`ui/art.ts`), on
  a plate the UI draws from tokens.
  ONE FRAME PER FAMILY, never fitted per row, because SCALE IS INFORMATION —
  the brute stands at 85 % of its frame and the walker at 63 %, which is the
  claim its page makes in words. Two boxes (`studio.frame`): `body` for the
  horde and the survivors, `energy` for the balls and the drops. Not one for
  everything, because the rule is a row against its own TABLE — nobody needs
  to see that a ball is a tenth of a brute — and a frame MOVES for the whole
  family, so everything in it is re-shot when it does. What never varies is
  the LENS (one yaw, pitch, distance and light), and it is the STAGE's own
  camera RE-AIMED, never a second one beside it: the halo turns to face it and
  the lift rides the ray to it. The background is NOTHING (a transparent clear
  and a preserved buffer, `StageOpts.studio`, the game's only use of either).
  What is in the shot is stated BY MESH NAME — a name the scene lacks throws,
  and `only` walks UP to the scene because visibility is inherited. The
  sitters are a TABLE derived off each family's own config
  (`studio/subjects.ts`), so a new row is a new portrait for the price of the
  command. THE FRAME IS MEASURED — every shot reports its ink and its bounding
  box off the drawing buffer and the harness fails an empty or cropped one.
  Four things only the pictures could say: a body is WALKED onto its mark
  rather than posed (the gait rides distance) and a survivor is POSED rather
  than walked (a brace is what the row is known by); the GROUNDING is off in
  here (it darkens the last half-unit above a road there is none of); the
  camera does not aim at a body's own axis (`frame.aim` — the arms are held
  out FRONT); and a rig's own CLOCK has to be reset (`PaddleRig.reset`,
  `View.reset` — the breath, the sway and a drop's bob ride it, so a
  portrait's phase depended on how many sitters came before it). The slot a
  body stands in is 6, not 0: slot 0 draws 14 % dark and 7 % short.
  A SURVIVOR IS SHOT FROM BEHIND AND THE CAMERA DID NOT MOVE FOR IT — the
  lens is at the near end, so a body walking toward it is met face-on and a
  bearer braced against it shows his back, which is the only side of a
  survivor a player has ever seen. THE SHIELD IS NOT IN THAT PICTURE
  (`PaddleRig.bare`, which nothing in the game turns on): 2.2 wide against a
  1.84 frame, and the same Cordon on all three rows.
  **WHAT IS PHOTOGRAPHED IS WHAT THE CSS WOULD LIE ABOUT** (docs/ui.md has
  the table). The horde, the survivors, the balls, the drops — and, since
  2026-09-22, the SHIELDS, which were NOT while a shield was a panel and a
  rim CSS could draw honestly (what it lied about was width alone), and are
  OBJECTS now (`PaddleDef.build`), shot alone in a frame of their own — and,
  since 2026-09-24, the PACKS (`studio.frame.pack`, `PaddleRig.packOnly`),
  the same case: a messenger bag, a school bag and a frame pack are
  objects, shot alone and UNTURNED (the lens already sees a pack's back),
  hung where a braced bearer would carry them, the satchel small in the
  rucksack's frame because a satchel is small; and the survivors are shot
  with no pack on, so their portrait is the person. PERKS
  are not either: `perkGlyph` is a FOOTPRINT, three glyphs for fifteen rows,
  and a perk writes six floats — there is no object. A ball is shot at a
  CRAWL (`studio.crawl`): its stretch and roll ride speed, and at a dead stop
  the stretch has no direction to be aimed along. AND THE PLACES (2026-09-23),
  whose poster is a whole dressed board and so is shot in the GAME, not the
  studio's room — one lens for all three (behind and above the bearer, lower
  and nearer than play's camera, leaning half way to him), a frame FOUND by
  a photographer playing the board rather than posed, a poster grade on the
  exposure, 900 × 1200 on no alpha, since a poster is the whole picture.
- **The shell is a kit, and a colour lives once — THE BOARD'S CHROME
  INCLUDED.** `src/ui/tokens.css` is every colour, size and weight, 1:1 with
  the Figma "UI v3" collection; `src/styles.css` (the margin, the tray, the
  rail, the pause pill, the fatal screen) used to open with a `:root` of its
  own, and one of the three colours in it was a SECOND `--danger` —
  `#ff3b3b` against the token file's `#ff453a`, on the same selector, with
  six stylesheets reading it and nothing but sheet order deciding which
  painted (2026-09-20). One definition now, and `styles.css` holds no colour
  literal at all: its translucent inks and shadows are tokens too
  (`--ink`, `--ink-dim`, `--ink-track/fill/soft`, `--board-shadow*`,
  `--board-vignette-*`, `--board-pill*`). It `@import`s the token file
  rather than trusting the bundle to have loaded it, because it is linked
  from `index.html` and paints before any JS runs — the fatal screen's whole
  job is to be legible when the bundle did not.
  `src/ui/kit/` is the components every screen is assembled from — eighteen,
  with the Stepper and the Slots of 2026-09-24 (the pack's count, a row's
  detail; what is carried, as a strip of plates),
  with the Deck and the Poster of 2026-09-23 (`docs/ui.md`). No component and no screen names a colour of its own, a
  screen never paints its own chrome (it declares a nav bar, a tab bar, a
  sheet, and `ui/shell.ts` draws them), and a screen's own CSS is LAYOUT
  only — a new LOOK is a new kit variant. The three exceptions are the
  screens that ARE art: the start menu's eye field, the map, the find's halo. `npm run kit`
  photographs the kit page; it is the one part of the app whose correctness is
  its picture.
- **The meta never imports three, and never touches the DOM.** `src/meta/`
  (the night, the run, the profile) is deterministic from (place, tier,
  choices) and tested headless, exactly as `src/sim/` is; it borrows the sim's
  `Prng` rather than carrying a second one. `night.ts` is the campaign
  table read into a route; `board.ts` the generator; `run.ts` the ledger;
  `daily.ts` is all that is left of the daily — a date as a seed, kept
  because the start menu's eye field is drawn from it. The route, the
  difficulties and what opens what are `docs/levels.md`; what a place and a
  board ARE is still `docs/night.md`.
- **The ledger has ONE owner at a time.** The run owns lives, score and shield
  between boards; the sim owns them while one is being played. `Run.board()`
  and `Run.ledger()` hand a board over, `Run.finish(sim)` takes it back, and
  in between neither reaches into the other — the sim has no idea a night
  exists and there is no `Sim.next()`. `Sim.stats` is THIS BOARD's tally and
  is cleared every time one opens; the night's totals are `Run.totals`.
- **A night is a layered DAG, as deep as its place says, layers of one or
  two** (`meta/night.ts`), every node of a layer leading to every node of the next.
  That one constraint is why "every route is the whole night" and "every route
  reaches Dawn" are facts about the SHAPE rather than properties a seed has
  to be lucky enough to have — there is no dead end to generate and none to
  test for. And it gives W6 exactly the one road not taken it wants to show.
- **A FORK IS A DIAMOND, so the wide layers are every other layer.** It opens
  from one node and closes into one. This is a drawing constraint that turned
  out to be a modelling one: a wide layer leading to a wide layer is
  all-to-all, which is four roads that CROSS, and there is no way to draw that
  well because the crossing is in the graph and not in the drawing — a real
  choice at a forked layer whose next layer also forks REQUIRES the lines to
  cross. Alternating the widths removes it at the source. No crossings, and
  every line on the map is one somebody can walk (`test/night.test.ts`
  holds both).
- **AND A BOARD IS WHAT IT IS CALLED** (`board.lean`, `leansOf` in
  `meta/board.ts`, 2026-09-24). A node's `favours` only filtered the shapes,
  so a Nest was 30 % runners and a Brutes board 5 % brutes, and no ball could
  be the right answer to either. Now a SHARE of the budget is spent on the
  favoured kind before the shape spends the rest (`lean.node`: brute 0.5,
  runner 0.55; `lean.special` 0.3, compounding on one kind, never over 0.85
  between them), and the body cap trims the leaned kind LAST: a Brutes board
  is 52 % brute by cost, a blood-moon Nest 59 % runner, every other node what
  it was. NOTHING LEANS TO WALKERS — a walker costs one, so a walker-leaned
  Horde met the cap and the trim took its runners and brutes, and a Horde at
  threat 7 came out cheaper than one at 5. No threat, budget or tree moved:
  `npm run levels` stayed in band at every tier (28 lives / 170 through, from
  37 / 204 without it). **A BALL IS RIGHT FOR SOME BOARDS, AND SAYS WHICH**
  (`BallDef.good`, `goodOn`/`boardKinds`): `brutes · runners · crowd ·
  sparse · dark`, read off the board — the dark for a blackout or the murk and
  nothing else; a Brutes node and a Nest by type; a stream, or 30+ bodies
  under a third runners with fewer than four brutes, a crowd; under 30
  sparse. The per-board picker and W6's Ball row say *Good here*. It is a
  claim `npm run counters` measures and `test/counters.test.ts` holds: on the
  boards it marks, the ball costs the reference that can miss less than the
  Standard. Two verbs joined the table: `chill.burst`, the Frost's SHATTER (a
  kill chills every body within reach, because the hit that kills a runner
  can never chill it) and `arc.vs` (a hop lands its KIND's damage: the Arc's
  kills a runner and flings the rest). FOR THE REFERENCE THAT CAN MISS, PACE
  IS STRENGTH (more contacts a second), never a price: the Ember went back to
  the Standard's pace and pays in drops. THE LANTERN'S CEILING IS THE DARK —
  even infinite light buys 19 % there, because the dark costs lateness, not
  blindness. The Wildfire is worse on nothing and the Rift right for nothing
  (its `good` is empty); both are said, not forced. `SIM_VERSION` 3. A
  blackout or murk board is `the dark` and nothing else on `npm run
  counters`: on the Street the dark IS the Brutes hard road, and until it was
  split out it moved a ball's "small" and "brutes" by thirty points a side.
- **A board is a threat number, spent.** `CONFIG.board.cost` is what a body
  costs and `CONFIG.board.shapes` is the arrangements a budget can be spent
  in; the threat buys the budget and the shape spends it (`meta/board.ts`).
  A new kind of board is a new shape row. A shape is allowed in a threat
  BAND, both ends: a brute opener at threat 1 is the only board there is, and
  a trickle of walkers at threat 7 is not a hard board but a long one, which
  is how a difficulty dial turns into a queue. `CONFIG.run.calibration` is
  the three boards that were the run until 2026-09-15 — now the tuning
  reference the generator is held to (`test/board.test.ts`) and the fixed
  pictures `npm run shots` takes.
- **Assets:** nothing binary ships without a row in `ASSETS.md`. Everything on
  screen is procedural except the collection's PORTRAITS, which are procedural
  one step removed — renders of this repo's own geometry, by this repo's own
  renderer, regenerated by `npm run studio` rather than copied in.

- **THE GAME IS FREE WITH ONE PURCHASE, AND THE PURCHASE IS A SEAM**
  (`CONFIG.economy.free`, `Profile.full`, `app/store.ts`, `ui/screens/
  fullgame.ts`, 2026-09-22). The free game is the free places
  (`homePlace()` is the first, where a new player lands); the full game is
  the rest of the places at their three difficulties, the collection's
  buying and equipping, the contracts and the dailies. `Profile.full` is
  the cached receipt and `main.ts`'s `grant` its only writer; `Store` is
  status / price / purchase / restore and `webStore` the one
  implementation — FULL ON THE WEB (`WEB_FULL`), where nothing is locked,
  free under the dev-only `?free`, which SEALS the profile the way
  `?unlock` does (it wrote `full: false` to the disk for a day). Four gates
  and nothing else decide it: `placeOpen` (entitled, then the chain),
  `tierOpen` (Easy alone on a siege — it is never beaten, and `beatable()`
  is the count of pairs there are to beat), `contractShown`,
  `dailiesReady`; `placeAllowed` (`meta/profile.ts`) is the place a night
  may be made on, and `chooseNight` refuses one that is not open. The locked tabs show the REAL shelves and the chain
  heads under a gate card, since a shelf you can look at is the ad; the
  unlock sheet says the stores are coming where there is no price. Scrap
  counts on the free side and comes with the player. NOT BUILT, on
  purpose: the purchase, a leaderboard, contracts for the free place. A
  store SDK is one more `Store`.
- **A SIEGE IS A BOARD THAT NEVER ENDS, FED A WAVE AT A TIME**
  (`CampaignDef = RouteDef | SiegeDef`, `EncounterDef.feed`, `NIGHT.siege`,
  `siegeBoard`/`siegeWave` in `meta/board.ts`, 2026-09-22). The sim's queue
  is a RING over `board.maxTotal`; waves CHAIN in time from `lastEnter`;
  `spawnDue` feeds the next wave when pending plus queued falls under
  `feedAt`; a fed board never resolves; `onWave` climbs the score
  multiplier and relights the pips every `rest.every`; `wave`/`rest` are
  events; `hashSim` folds it all. THE PACE IS SOLVED FROM A RATE in bodies
  a second, never from a shape's density — three walls at wave 10 were
  measured before that, and the `deluge` shape plus `rate.max` are what
  stop the reference surviving past 45. `npm run levels -- --siege` is the
  instrument and `SIEGE_BAND` the band (nothing lost for 5 waves, put down
  between 12 and 45): 24–29 on the temple. THE BOARD IS THE DAY'S:
  `newNight` seeds a siege from `daySeed`, the same waves for everyone
  today (it was the campaign's seed for a day, while the comments said
  otherwise — found in review). A SIEGE IS A SITTING: never `zb.run`,
  `restore` refuses it, leaving is giving up — and `Run.leave(sim)` FOLDS
  the open board first (`Run.fold`, the tally `finish` takes), because one
  board is the whole run: ended by hand it banked ZERO for a day while the
  phone-killed note was right, found in review and held by a test — and a
  tab closed mid-wave is a NOTE (`meta/siege.ts`, `zb.siege`) folded at
  boot as a run that ended where it stood, which `scripts/smoke.mjs`
  proves across a reload. The record is `Profile.siege` for the day and
  `bests` for ever; `recordNight` skips the hour bands and the overrun
  chart for it. No perks, no draft, no dawn.
- **THE LODGE HAS STANDINGS, AND A SCORE IS ONLY WHAT ITS REPLAY REACHED**
  (`meta/lodge.ts`, `meta/names.ts`, `meta/protocol.ts`, `app/standings.ts`, `api/`,
  `ui/screens/standings.ts`, 2026-09-23; `docs/architecture.md` has the
  account). A second Worker with D1 is the one backend for web and apps. The
  game sends a run's input log and the server REPLAYS it on the game's own
  sim, on `siegeOpts` — the very options `newNight` makes every siege night
  from — through `rebuild`, and ranks the replay's score; a hash it does not
  reach is refused. Every shape the two ends exchange is `meta/protocol.ts`,
  written once. The day is the player's local date, each player's BEST run of it
  stands, ANYONE may post: a player is made silently on first need (a device
  key, `zb.player`, no password), named *Quiet Warden 482* until they choose
  a name — filtered, unique by `nameKey`, hidden after three reports — and a
  player may leave. Never a shaped run, never a sealed session's, never a
  score of nothing, never from another `SIM_VERSION`; an unsent run waits in
  `zb.outbox` and goes when it can. A name is read as the ASCII it looks
  like (`ascii` in `meta/names.ts`), or refused. Off entirely when the
  build names no server (`VITE_STANDINGS`), so the harnesses see no network.
  "Standings" is the player's word — a BOARD is what they play. The Street's
  and the Park's all-time standings wait on a whole night being replayable.
  POSTING IS A SETTING (`Settings.standings`) and LEAVING TURNS IT OFF, or
  the next Lodge run would silently make the player again; Account carries
  the name, the switch and the way out. The Lodge's page shows the top five
  and you, *See all* the whole day (today or yesterday, a hundred deep).
  **AND TONIGHT'S LODGE CARD IS A PODIUM** (`meta/podium.ts`, 2026-09-24):
  once the player has run it, three places on the day where the rule was —
  the top three, or the leader, the one to pass and *You* — over one line
  that leads with the news (*Down 2 places since your run*, counted from
  the rank the server gave the last run, `zb.placed`), then the gap or the
  lead, and before you are on today's, yesterday's result. Under the dock,
  while the Lodge is in the middle, YESTERDAY'S STANDINGS stand where the
  dailies do (half the pool is nothing a siege moves), and the space never
  shrinks as the deck is swiped, or a scrolled page would clamp and jump.
- **THE KIT IS THE DAY'S, AND IT IS THE RUN'S** (`meta/kit.ts`, 2026-09-22).
  `dailyKit(dayIndex())` draws a survivor, a ball and a shield on a stream
  salted off the day's seed (`KIT_SALT` — not the dailies in a hat), the
  same three for everyone and new at midnight; hidden rows and the Relief
  stay out of the pool. `newNight` hands it to the run in place of the
  profile's rows, and NOTHING writes it to what is owned — `equippedRows`
  is what a shelf asks while a siege waits, and the item pages equip to
  `c.run` only off a siege. The loadout shows it as value rows.
- **THE TEMPLE'S FLOOR IS MARBLE, AND IT IS POLISHED** (`GrainDef.marble`,
  `ground.polish`, 2026-09-22): the checker's squares are cut stones —
  sixty-four to a 1024-texel tile (`GrainDef.size`), each its own vein
  direction, frequency and tone, the veins a sine's zero crossings through
  a SLOW warp (fine octaves drew hairs and scribbles), faded in and out by a
  mask with a soft halo, grey through the pale stone and pale through the
  black, a line of grout round each — all baked, free to draw. And a POLISH
  term in the ground's Lambert light (`POLISHED_LAMBERT` in `scenery.ts`):
  the key's half-vector highlight through the `directLight` three has
  already shadowed, riding the diffuse sum (Lambert outputs no specular).
  0.07 at a power of 220; 0.5 at 40 blew the whole floor to white. Zero on
  asphalt and grass.
- **THE PLAYER CALLS IT THE LAST LODGE** (2026-09-22). `illuminati` is the
  code's word — the row key, `?place=`, the saves, these notes — and *The
  Last Lodge* is the player's (`scenes.illuminati.name`), chosen over *The
  Starlit Lodge* and *The Outer Dark*; *The Void* was ruled out because a
  ball already carries the name.
- **THE TEMPLE IS A PLACE IN SPACE, AND IT COST THE ROW THREE FIELDS**
  (`CONFIG.scenes.illuminati`, 2026-09-22): `sky` (a place's own frames and
  rate, `skyAt(hour, out, frames)`, 0 here so the dawn never comes),
  `ground.drop` with `sides: 'both'` and `void` (no pavements drawn, both
  flanks six units down — `groundHeightAt` drops the right side too), and `stars`
  (`render.stars`, `render/stars.ts`: points on a SHELL — the stars and
  their band, a nebula of soft points, a ringed planet, meteors — the
  BACKDROP hidden while they are on; a textured quad was a grey smear and
  a floor of points read as a dozen stars). THE SKY IS LAID OUT FROM THE
  CAMERA (`Stars.place`): the frame is 13° across on a phone and 30° on a
  wide window, so the planet, the band and a meteor's birth are points of
  the FRAME unprojected, never directions (a planet at a direction landed
  three frames off the left edge, measured), and the wheel is 0.0003 rad/s
  because anything faster in a frame that narrow is a pan. THE TORCHÈRES
  BURN (`PropGlow.mode: 'fire'`, `lamp.fire`, `SET.torch`, `FLICKERS`): a
  real fire joins the lightmap's flickering group, which a fire-lamped
  place makes breathe instead of stutter, and the scenery spawns the
  `vfx.fire` rows over its coals from A SPRITE POOL OF ITS OWN — the
  board's pools are chrome and hide under a screen; a torch burns on under
  Tonight's window. A paved walk (`templepaving`) covers the gutter: the
  road plane is lane plus gutters, and the checker ran out past the rail. Its one rule is
  `lane.trip.wall: 'both'` and no gap: `Sim.tripL/tripR`, `bodyOpen(side,
  y)`, and the ball never leaves. The floor is `GrainDef.checker`. THE TABLE
  ORDER IS NOT THE SHELF ORDER: `illuminati` is LAST in `SceneKind` because
  a campaign's seed hashes the index; `placeOrder()` is what a shelf reads.
  The pillars stand ON the platform (x −0.75 / 9.75); at −1.75 they were in
  the void, and they are DORIC (four and a half diameters) because height
  on this camera is screen height and six-unit globes sat under the score.
  NO INLAY ON THE FLOOR: an eye on the apron and a hexagram mid-lane were
  laid and taken up the same evening (the user's call) — the only thing
  that lies in the lane is the flat margin, and a test holds it.
  `test/illuminati.test.ts` holds it.
  **A BODY OVER THE EDGE FALLS AND NEVER LANDS** (`render.abyss`,
  `Puppets.intoTheVoid`, `vfx.derez`, 2026-09-22): the terrace's rule —
  drop the place's `ground.drop.depth` on a smoothstep and lie on what is
  below — put a Lodge body six units down in half a second, lying on a
  floor that is not drawn ("they fall for a little bit and then land in the
  air"). With `drop.void` it goes over the rail at its feet, is shoved clear
  of the walk, then FALLS under gravity, drifting out and tumbling end over
  end about its own middle with its arms flung up, and over its last 40 %
  shrinks away flaring pale while the view sheds it as PIXELS (a square
  atlas cell, `PuffDef.grid`, white to cyan to violet — never white alone,
  which the stars are) and bursts it where it goes. Whole (no limb thrown),
  no stain, no floor budget, `presence` 0; it sounds `fallVoid` (the rail,
  a tone falling away, a glitter up) where the terrace sounds a landing.
  **BEYOND THE PLATFORM: THE LODGE IS THE LAST PLACE THE SIMULATION STILL
  RENDERS** (`SceneDef.beyond`, `render.beyond`, `render/beyond.ts`,
  `sacred.ts`, `penrose.ts`, 2026-09-22). The first pass put six unrelated
  pieces in the void — nested solids, two Penrose islands, a lone Penrose
  triangle, the grid, Metatron's Cube — each its own colour, motion and
  scale, placed by eye; the user loved each and called the whole "a bunch
  of random things floating around". So ONE IDEA, chosen by the user from
  four: past the rail the world comes apart, told as a gradient from the
  lane outward, MIRRORED about the lane, in ONE PALETTE (the lodge's marble
  for what is rendered, one cyan `code` for what is not, the violet kept to
  the sky and the gold to the torches), the lane keeping the strongest
  contrast (the squint test). THE SHELF: the floor continues past the rail
  as a dark lower terrace of Penrose's rhombs — the P3 tiling is EXACTLY
  mirror-symmetric about the lane's axis (held by test), so both sides are
  one floor — solid near the lip, then sunk and flickering, then only cyan
  edges drawn in the fragment, then empty void; a tile's state is its
  render distance against three uniforms, so a SCAN (three neighbouring
  rungs — ribbons of direction 2 are straight lines across the lane — lit
  from the rail outward) pushes the frontier back as it passes, and the
  SIEGE draws it in (`Stage.pressure`, wave 1 to 25). Outlines sink to ONE
  plane or they double into a tangle. THE COLONNADE: a row of columns each
  side, solid marble to where each one's render stops (a cyan ring there),
  faint wire flutes above, a Platonic solid in cyan lines as the capital;
  the LAST PAIR, by the porch, carries Penrose's impossible triangle — the
  order breaking down toward the door. UNDER IT: Metatron's Cube faint, the
  grid far below, rippled where a body goes into the void. THE PLANET is a
  wireframe globe: the one thing in the sky that looked finished. What the
  first pass taught: a fat line's side is eye × dir (dir × eye culls every
  quad); NO MATERIAL MAY NAME A UNIFORM `uHaze` (`fog.ts` binds the shared
  haze over it and the float written to it poisoned the game's haze);
  custom shaders take the deep haze by `hazeLaw`; the triangle's beams
  overlap a hair and never run on under the next, and its darkest face must
  stay lighter than the night or it reads as a chevron. A phone sees none
  of it. `test/beyond.test.ts` holds the geometry.

## Deploying

`npm run deploy` → Cloudflare Workers static assets at `breakout.dhin.dev`
(account `7mears@gmail.com`; GitHub is `0Dhin` — they do not match).
Assets-only: no `main`, no bindings, nothing to run at the edge.

- **THE OLD HOSTNAME IS A SECOND WORKER** (`wrangler.redirect.jsonc`,
  `redirect/worker.js`, `npm run deploy:redirect`, 2026-09-21). The site was
  `runner.dhin.dev` until then; that hostname now belongs to
  `dead-runner-redirect`, ten lines that 301 every request to
  `breakout.dhin.dev` with the path and the QUERY carried over — the game
  reads its options off the query string, so a shared `?place=park&tier=hard`
  link has to survive the move or it arrives at a different night than it
  named. A SECOND CUSTOM DOMAIN ON THIS WORKER WAS THE WRONG SHAPE: two
  hostnames serving the same files is the same site twice, and the canonical
  tag, `sitemap.xml` and `robots.txt` can only name one. A CLOUDFLARE REDIRECT
  RULE, which would cost no invocations at all, needs a proxied DNS record and
  a rule, and this account's wrangler token is `zone (read)` — both are
  dashboard work and neither is in the repo, where a Worker custom domain
  makes its own record and certificate on deploy. It is shipped BY HAND and
  not by the pipeline (it has no reason to change when the game does), which
  is exactly why CI asserts the redirect still answers: nothing else ever
  looks at it. **THE PLAYER'S SAVE DID NOT MOVE WITH THE SITE** and cannot:
  `localStorage` is per-origin, so every profile, night and best written on
  `runner.dhin.dev` is still there and is invisible to `breakout.dhin.dev`.
  Anyone who played before the move starts over unless a migration is built.
- **A CUSTOM DOMAIN DROPPED FROM A CONFIG IS DELETED ON THE NEXT DEPLOY**
  (measured, 2026-09-21). Removing `runner.dhin.dev` from `wrangler.jsonc`
  and deploying did not leave it attached to be reassigned later — it took
  the DNS record with it and the hostname stopped resolving until the
  redirect Worker claimed it. Ship the thing that claims a hostname next,
  immediately; and for about a minute after one changes hands the edge can
  answer a 500 from a node caught mid-handover, so the retry rule below
  covers a moved hostname too.
- **THE STANDINGS' SERVER IS A THIRD WORKER** (`wrangler.api.jsonc`,
  `npm run api:deploy`, live 2026-09-23): `dead-runner-api` at
  `breakout-api.dhin.dev`, with the D1 database `dead-runner` (WNAM,
  migrations in `api/migrations/`), shipped by hand like the redirect. It
  needs the WORKERS PAID PLAN (the account has it — a deploy with
  `limits.cpu_ms` is refused on Free, which allows 10 ms a request, and a
  replay is up to a few seconds). ONE ADDRESS (`workers_dev` and
  `preview_urls` off), its logs kept, Smart Placement beside the database,
  its rate-limit namespaces its own (70501–70504 — a namespace is the
  account's, shared by any Worker naming the same number), plain http
  refused. It KEEPS EVERY RUN (`runs`) and each player's best per BOARD and
  PERIOD (`bests`: 'lodge' and the local day; a place's all-time board is
  rows, never a table), players `seen` and `banned` — moderation is SQL,
  `docs/architecture.md` has it. The game's production build names it in
  `.env.production`; the dev server and every harness do not read that file,
  so they have no standings unless `VITE_STANDINGS` is set by hand. ITS SIM
  MUST BE THE GAME'S: `/v1/health` answers the `SIM_VERSION` it replays on
  and CI fails a main whose game plays another — a bumped version means
  `npm run api:deploy` in the same breath as the push, or every run the new
  game sends is refused. Never point `npm run api:smoke` at it: it makes
  test players (the live check that was run creates one, sends a run and
  deletes it, which takes the run with it).
- **Never claim `dhin.dev` or `www.dhin.dev`.** They are custom domains on a
  different Worker (`web`). This one owns a subdomain and nothing else.
- **Verify by content-type, not status code.** `not_found_handling` is
  `single-page-application`, so every missing path answers 200 `text/html`.
  Check that the built bundle filenames are the served ones.
- **…and RETRY that check, because the edge is eventually consistent.** Two
  requests a second apart can be answered by machines holding different
  versions of the site: the HTML can be current while the asset beside it
  still falls through to the SPA fallback. Anything asserted about the live
  site within a minute of a deploy needs a loop around it, or the pipeline
  reports an outage that is not there (2026-09-15).

## Style

2-space, single quotes, semicolons, ES modules, TypeScript strict. Comments
explain *why* — tuning history, the plan section a rule comes from, a
constraint the code is working around. Don't narrate the obvious.

## Docs are part of a change

`README.md` for players/controls; `docs/architecture.md` when a module or
invariant changes; `docs/brief.md` when a decision changes; `docs/ui.md` and
`docs/night.md` when the v3 design in force does; `docs/levels.md` when the
ROUTE, a difficulty, the hard road or a special does — it is the authority
over `docs/night.md` on those, and `docs/night.md` says so at its top. `plan.md`
§8 is the build order the design docs were worked through in and is history
now, not an authority. No changelogs.
