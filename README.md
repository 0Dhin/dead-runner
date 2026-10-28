# Zombie Breakout

**Live at [breakout.dhin.dev](https://breakout.dhin.dev).**
[![Deploy](https://github.com/0Dhin/dead-runner/actions/workflows/deploy.yml/badge.svg)](https://github.com/0Dhin/dead-runner/actions/workflows/deploy.yml)

A touch-first breakout game in a shallow 3D zombie diorama, played with the
phone held upright in one hand. Steer a survivor's riot shield with your thumb, keep a
lethal ball in play, and turn its rebounds against a horde of boxy prim
zombies that lurch toward a breach line. Three.js on WebGL 2, TypeScript,
Vite. No framework.

**Four places, all free.** The horde is boxy prim zombies, 32 shaped
boxes each, a body plan per kind and a look per body, every one walking its
own walk: they shamble in out of the dark beyond the top of the arena,
gather into a loose mass partway down, peel off it one at a time, arc or
march according to what they are, shoulder each other aside by weight,
flinch from a ball that passes too close, and commit to the breach line
individually. A night is a place at a difficulty, played as a branching
route of boards from dusk to dawn, with a map between them.

**Halloway Street** is where you start — an evacuation corridor cordoned
down the middle of the road: barriers of concrete, sandbags and abandoned
cars line the route, a dead patrol car sits where it stopped, and the
sandbag checkpoint below the line is what is left of the cordon. Sodium
lamps overhead, a dead signal blinking at the far corner, litter on the
wind, long blue shadows that swing as the horde walks under each lamp,
something burning further up the street that you never see but that the
horde walks out of, blood where the bodies fall, and the clock turning
from moonlight through the grey before dawn to daylight as the night goes.
**The Park** opens when you beat the Street: a promenade along a terrace
with the sunken garden on one side, where a ball down the steps costs the
rally and not a life, a body shoved into the edging goes over, the horde
comes as a crowd, and the tide streams more bodies than can stand on the
board at once. **The Car Park** opens when you beat the Park: the top deck
of a multi-storey — rows of cars nosed in to the aisle are the walls, two
lamp masts stand in the lane so a straight shot up either side comes back
off one, the city four storeys down past the parapet, the horde coming up
the ramp at the far end — and it brings the fourth body, the **Warden**,
the cordon that fell, behind a riot shield: a ball off its face rings and
chips it, and from the side or behind it lands. **The Last Lodge** is open
from the start and never ends: a temple floating in space — a checkered
floor between two balustrades over nothing, two fluted pillars at the
porch carrying the sun and the moon, torchères burning down both rails, a
colonnade running into the dark, and a sky all round — one board whose
waves climb until you are put down, the day's score the score, the role,
ball and shield the day's kit, the same for everyone. Some levels are
SPECIAL and look like nothing else — a blood moon, a blackout with the
lamps out, the murk down the lane. The day is a table too.

The game is one static build that runs on its own page and inside
[Wavedash](https://wavedash.com)'s frame, where the save lives in the
player's account and the Lodge's best is mirrored to the store page. The
docs are a vault: start at [`docs/Home.md`](docs/Home.md) — what each
system IS, why it is that way, what each screen shows, how each harness
measures, and the log of the passes.

## Play

```
npm install
npm run dev        # http://localhost:5173 — open on a phone on the same network too
```

The app opens on the start menu — the horde already watching out of the
murk, turning to follow your finger, creeping closer the longer you wait. On a
first launch it says how to play in a line and *Play* drops you straight onto
Halloway Street's first board; after that *Play* opens **Tonight**, and a
night you left waiting comes back with *Continue*. *How to play* is five
plain rows on a sheet.

- **Touch (portrait):** drag anywhere to move the shield (it follows your
  thumb's motion, never jumps under it). Tap to launch — on The Net, to serve
  a ball it is holding, and on The Ram, while the ball is up, to shove the
  crowd back. Nothing on screen says so. **The shield-bearer is you, and
  the shield is the HUD:** your shield pips are the lit segments along its
  top rim, blast charges are the canisters on the bag on your back, and a
  drop you are carrying colours the rim. The margin keeps the score and the
  menu glyph and fades back while a ball is in the air; beside the menu,
  when your bag holds a ball of its own, is the ball in play and how many
  of it are left. Your lives and pips sit in the tray under the breach
  line. A run of clean catches counts up as a **rally** under the top edge
  — it climbs in colour as the music climbs, and a lost ball breaks it —
  and three or more bodies from one throw are marked where the last one
  fell. A landscape phone gets a prompt to turn upright; nothing is
  blocked.
- **Mouse:** click once to launch; the shield then tracks the cursor.
- **Keyboard:** ← → or A D move, Space launches, S or ↓ switches the ball
  while it waits on the shield, P / Esc pauses.
- **Pause** is a tap on the **top edge** of the screen, or on the three-bar
  glyph in the top-right corner, which is the same gesture with a label on
  it: nothing up there competes with the ball, and your thumb is never at the
  top of the screen mid-rally. The sheet has three ways on: *Resume*; *Leave for
  now*, which keeps the night exactly where it is — take a contract,
  browse the Camp, close the tab, come back tomorrow, and *Continue*
  on Tonight puts you back on the pause sheet over the same board; or *Give
  up the night*, which asks first — and giving up is falling (below). The
  map's way out is *Tonight*, and it keeps the night too.
- **You start with nothing but your hands.** No shield: the bearer catches
  every ball two-handed on a target half a shield wide, HOLDS it over his
  head, and throws it again when you tap — so every throw is aimed and the
  price is the time the horde keeps walking — and every body that gets past
  him costs a life. The first shelter you reach hands you the
  checkpoint's riot shield. Fall, and it stays on the road with whoever
  fell until you get them back — or buy it back for a quarter of its
  price. Every shield and ball has
  two **marks** to buy on its page once you have cleared enough boards with
  it, each making what that row does stronger. Your **bag** is an object
  too, worn on your back and chosen in the Camp: a satchel to begin, with
  room for one ball beside the one you open with; a backpack for two,
  earned by surviving twelve boards; a rucksack for three, bought.
- **A ball is spent when it is lost, and a lost night leaves your fallen
  behind.** Every ball but the Standard is a count in your STASH: a ball
  comes with three when it becomes yours, and when the stash has none to
  spare, a tap on it in a picker buys one. A survivor carries three things:
  a shield, a bag, and the ball the night opens with. The loadout is your
  character sheet — you, live, over a strip of slots (survivor, shield,
  bag, ball); tap a slot to change it, tap a picture to take it. A ball is
  spent only when a rally is lost with it in play: clear a board with it
  and you keep it. The next serve is another of its kind, then the next
  kind in the bag, then the Standard, which is free and never runs out.
  While the ball waits on the shield to be served, tap the ball beside the
  menu (or S / ↓) to switch to the next, the Standard among them; the
  board's preview on the map says what the bag holds and which of it suits
  what walks in. What is left in the bag comes home at dawn. A night that
  ends early — overrun, or given up — banks half its scrap, and whoever
  went out is left on the road where they fell, carrying the rest, their
  shield and every ball still in the bag. For two nights they
  are MISSING, holding out: clear that board yourself and they come home,
  wounded, with all of it. Leave them, and they TURN — they rise with the
  horde on that board, in their own clothes, ringed and lit in the
  colour of what they carry. Put them down and what they carried is yours
  again, and they are laid to rest; let them through, or fall again first,
  and they are lost. A robot is never turned: when its nights run out it is
  scrapped, and its core can be rebuilt. Everyone lost is remembered at the
  Camp.
- **At dawn you can walk on** to the next place, at the same difficulty,
  with your lives, perks, bag and everything the walk has earned — banked
  only when you choose to go home, and on your fallen if you do not get
  there. Each place further pays more. Past Hard, a place opens **Dread**: a
  ladder of five rungs, each one more thing the horde does, each paying more
  — chosen on Tonight under Hard. A **Trader** stands on every place's
  road, selling balls for the bag, pips and a drop for what the night has
  earned so far. Some perks are for
  one ball (the Wildfire's fire, the Frost's chill) and turn up only while
  your bag holds it. And the Camp sells **paint** for a shield that is
  only ever a look; your survivors wear their own clothes.
- **Loadout between boards:** the map carries a *Loadout* row, and a
  shield changed there is the next board's — every row is a sidegrade, so
  it changes the skill being tested, never your strength. The ball is
  switched on the shield before a serve, and the bag stays as it went out.
  A night is walked as ONE survivor, so what you change at the Camp while a
  night waits — another shield, another survivor — is the next night's; a
  mark bought there is the next board's. The game plays in one tab at a
  time: open it in a second and the first stops and says so.
- **The street answers the ball.** A car it strikes rocks on its springs
  and blinks its indicators, a dumpster bongs and puts out its rats, a lamp
  beside the wall stutters and spits, crows go up off the barricade, the
  park's trees shake loose their leaves, and the Last Lodge's torchères flare as
  a ball goes by. The wreck that sometimes blocks the middle of the street
  still has a working ALARM: hit it and it wails for a few seconds, and the
  horde within earshot turns and walks to the noise — the ones near your
  line walk back, and the ones behind the car come on faster.
- **The Camp** is where you get ready, in three parts. **Survivors** is
  your roster: a deck of cards, the one in the middle drawn live in their
  own kit, turned to face you with the ball in hand and the shield stood
  behind them — every survivor holds their own shield, bag and balls, so
  your Keeper can stand ready with the Net and Frosts while a Sentry holds
  the Ram and Embers — and swiping to a card picks who goes out. Under the
  deck is their kit as slots — shield, bag, ball; tap one to change it —
  and under that, today's recruits at the gate, the bunks, and the names
  remembered. You play from Tonight, not from here. **Gear** is everything
  that is yours — shields, balls, bags — each with its own page showing
  the trade against the baseline, what it does, your record with it, its
  marks and looks; the perks, the horde and the drops are a row each
  beneath. The **Shop** is everything that is not yet: what is for sale,
  and what is still to earn. A ball you own is bought a tap at a time in
  the picker.
- **Shields** are ten things a survivor could have picked up on the street,
  and every one tests a different skill, never a stronger arm: the
  checkpoint's riot shield, a road-works barrier that hurts what leans on
  it, a length of guardrail (narrow, steep, fast), a cargo net that holds
  every catch, the cruiser's door that shoves the crowd back, a folding
  grille that unfolds with the rally, a sash window open in the middle, a
  lit shelter panel the horde walks toward, a front door that bends a
  catch the way you were moving, and a mattress the ball never comes off
  at full pace. Each sounds of what it is made of, and each has a WEIGHT:
  a heavy one (the door, the car door, the mattress) is a beat behind your
  thumb on every reversal and leans into the move; a light one (the
  guardrail, the net) answers at once and runs a little further than your
  thumb did.
- **Survivors** are people, each one drawn for your game alone — a name,
  a face, a build, clothes, and a TRAIT or two — and yours to lose. Some are
  human, some cyborgs with a part replaced (a steel arm, an optic, a core
  in the chest) that is their first trait, and a few are robots. Every one
  holds a ROLE, and every role and trait is a different way to hold the
  line, never a stronger one. They RANK up with the dawns they survive — a
  Veteran earns a second trait and a nickname, a Legend a third — and you
  can rename them. A life lost is a WOUND they come home with: they go out
  next with a life fewer, until a night of rest heals it, or the Camp mends
  it for scrap, so you rotate who goes out. A robot never heals with rest:
  its damage is only repaired, for scrap. Three wait at the gate every
  day for a bunk and a price, and a shelter on the road may hold someone
  who comes home with you at dawn. You begin with three and four bunks, and
  build more. *The Sentry* is nerve alone. *The Keeper* dives for a ball
  about to miss the shield's edge when your thumb is already moving hard
  toward it — a save, and then they are down for half a second with the
  line open. *The Brawler* shoves whatever leans on the shield back up the
  lane, at most every second and a half, and the shield crosses the lane
  slower for the weight behind it. *The Scout* goes ahead: a road says what
  it holds before it is walked — the find, the cache, the trader's wares,
  someone sheltering — and the shield is a little narrower. Humans and
  cyborgs take those four. *The Relief*, always a robot, is a unit that
  takes the watch you have already stood: on a level you have cleared by
  hand at that difficulty it plays itself and banks nothing — no score, no
  finds, no draft — and hands over any board you have not. Your hand outranks it at any
  moment: a finger or a key while it is down and a second after; a mouse
  by clicking in, and for as long as it is over the board and moving —
  park it or take it off the board and the unit has the shield back. The
  line under the hour says who holds it, and a board the unit holds plays
  on when the window loses focus. The map's preview says who will hold
  each road.
- **Sound** is synthesized on the spot — every effect, the air and the
  score, nothing recorded — and the music is three tracks streamed as they
  play ([`ASSETS.md`](ASSETS.md)). Settings → Sound has a level for each of it: the music,
  the effects (the shield, the ball, the horde), the street's air (the
  wind, the horde moaning far off, and the music box and theremin that
  come and go over a board), and the interface, each *Off* · *Quiet* ·
  *Normal* · *Loud*, plus whether the
  music plays under a live board or waits for between boards. It starts on
  your first tap; a hidden tab is silent.
- **The Last Lodge has standings** (when the game is built with a server
  for them): every day's best runs, the same waves and the same kit for
  everyone. Your best run of the day stands; its ending says where it
  landed, the Lodge's card on Tonight says your place, and its page has the
  day. You are given a name (*Quiet Warden 482*) until you choose one —
  on the Lodge's page or Settings → Account — and a name can be reported.
  A score is never taken on the game's word: the run is replayed on the
  server and ranked by what the replay reached.
- **Settings** (the fourth tab) carries the game's switches: *Pause when
  you leave* (off, and a board plays on while you are away — the Relief
  keeps a watch it holds either way), *Screen shake*, the drag's feel
  (Light · Normal · Heavy), the frame rate (60 a second saves the battery;
  the display's own rate is smoother on a 120 Hz phone) and the quality
  (Auto — chosen by the screen, and a touch softer while a slow phone is
  missing frames — or pinned). Every one takes effect the moment it is
  thrown and is kept in this browser.

Under `npm run dev` there are keys for *looking* at the game rather than
playing it — `[` `]` or `1`-`9` to open a board of tonight's night, `,` `.` to
wind the clock an hour (`<` `>` for six), `-` `=` to lower or raise the
camera (`_` `+` to pull the far end in or push it out), and `f` shows what
a frame costs on the device, so any board can be seen in any light from any
angle. They are compiled out of a build.
`?node=1&hour=6.5&pitch=42&far=0.74` does the same from a URL, and
`?paddle=blade` or `?ball=frost` opens on a row whether or not it is earned.

Drops: **cyan** multi-ball, **violet** pierce (the ball passes through
bodies for 8 s, counted from the first body it hits), **orange** blast (the
next zombie contact detonates).

Balls: ten, chosen in the loadout, every one a trade and none stronger. The
**Standard**; **Ember**, which drops a brute in one but is fast and gets
faster; **Frost**, which chills what it hits for two seconds and is slow
itself; **Bowling**, heavy, which ploughs through what it puts down and never
gets fast; **Arc**, whose kills pass a charge to the next body and the next,
slow and leaving nothing behind; **Comet**, which hits harder the further it
has flown since the last body; **Rift**, which leaves through one side wall
and comes back through the other; and three revealed by feats — one by
reaching dawn three times, one by putting four hundred down, and one by
being overrun ten times. A ball is bought with scrap, found on the road, or earned by
a feat — never a stronger player. The bearer holds the waiting ball up in
one hand; a tap throws it.

A walker takes two hits and a brute four; a runner drops in one, which is
why the runner is what your lives go to. A hit that does not kill takes an
arm off, so you can see which bodies are already hurt.

The red line at the bottom is the breach, and **your bearer stands in front
of it**. The shield is solid: bodies walk into it, stop, and slide along it
until they come round an end, so sweeping it across the lane buys you time.
It cannot hold for ever and it cannot hold the whole width — you have to
choose, tick by tick, between blocking the horde and returning the ball.

A zombie that gets close commits: it gathers, its floor ring goes red, and
then it drives at the line — that is your warning. Crossing costs a shield
pip, and at zero pips a life. Losing every ball costs a life too. Three
lives, and the pips do NOT come back between boards — only a Shelter on the
route gives them back.

**A PLACE IS A SET OF LEVELS.** Halloway Street is six boards between
22:00 and dawn, on a branching route — the same six every time, so they
are levels you can learn. The Park is eight and the Car Park seven, each
route its own. Beat a place on Easy and the next place opens, and that
place's *Medium* with it; beat Medium and *Hard* opens. Three difficulties, and
every one of them is ZOMBIES: more of them, heavier, arriving closer
together. Hard is a crowd that does not stop.

**THE LAST LODGE IS ENDLESS.** The first card of the deck, open from the
start: one board that never ends. The
horde comes in waves that never stop — every wave heavier than the last,
every fifth a surge, and a rest after each surge that relights your shield —
and the score climbs with the wave you are on. It ends when you are put
down, and what it leaves is a record: your best today, your best ever, the
wave you reached. You do not choose what you take in: the role, the ball
and the shield are the DAY'S KIT, drawn by the calendar — the same three for
everyone, a new three at midnight, played by someone of the day with no
traits — so a player tries, over the weeks, every shield, every ball
but the hidden ones, and every role that can hold the endless board (the
Relief and the Scout cannot);
and the waves are the day's too, the
same board for everyone today, so the day's best is a fair contest. Its one rule is the void: the balustrade keeps the ball on both
sides, and a body shoved against it goes over. No perks, no draft, no
dawn.

Where you play and how hard is chosen on **Tonight**: swipe the places —
each card a picture of that place in play — and the one that comes to rest
in the middle is where you go; the difficulty and **Play** sit under it, and
tapping the card opens everything about the place. Some layers of a
night are a fork, and the two roads are always different kinds of thing —
pressure against pay — so choosing one is a decision. **One road at a fork
is considerably harder**, and it says so: a red ring on the map, and a
preview that leads with what it costs beside what it pays — far more of
them, for one and a half times the score and scrap on top. Clear the last
board and you reach Dawn.

Between boards you read the **map**: the sky clock across the top, the road
you have walked in amber, and the roads out of where you stand. Tapping one
shows what is down it — the horde, the threat, what it pays, and the road you
would be turning down. Some nodes pay a **draft of three perks** (take one; it
lasts until dawn, and skipping banks scrap), some pay a **cache** (scrap, and
a drop to carry into the next board), and a **shelter** gives shield pips back.
Pips do not refill on their own, so a shelter is worth routing for.

The pale sill across the top is the ball's ceiling. The ball bounces off it;
the horde walks over it, in from the dark beyond.

URL switches for development: `?place=park&tier=hard` (play that campaign
whether or not it is earned), `?special=blood` (pin a special onto every
board), `?seed=N` (a different arrangement of the same levels), `?node=N`
(open the night at that board), `?cal=0..2` (pin one of the three calibration
boards at every node — what the shots harness photographs), `?play=1` (skip
the title), `?auto=1` (the autopilot plays), `?hold=1` (boot with the clock
frozen, so a harness owns every tick), `?free` (dev only: boot on the sleeping
one-purchase seam's free side, with the unlock sheet where it would be —
the profile sealed like `?unlock`'s, so it writes nothing).

## Verify

```
npm run check      # typecheck + tests + production build + the docs' checker
npm test           # the headless sim suite (collision, paddle rebound, speed
                   #   cap, multi-ball, pierce/blast, double-hit, the horde,
                   #   the paddle blocking bodies, ball variants, breach,
                   #   replay, encounters clearable by the autopilot) and the
                   #   set's lane rule (nothing dressed stands where the ball
                   #   flies or the horde walks)
npm run shots      # real-GPU screenshots of pinned moments → ./shots, the same
                   #   moment on six screen sizes among them, and it ASSERTS
                   #   as well as photographs: a run is only clean if the page
                   #   raised no error and every settled corpse is on the
                   #   floor rather than through it or standing in it
npm run studio     # the rows' art: every row photographed in the game's
                   #   own renderer → src/ui/art/ as WebP with alpha, plus a
                   #   contact sheet at shots/studio.png. Also measured — a shot
                   #   that is empty or that the frame crops fails the run
node scripts/smoke.mjs   # real-time: touch tap/drag, keyboard, pause, result flow
npm run levels     # every level of every place at every difficulty, played by
                   #   the reference and held to its band (--siege: the endless
                   #   board's climb; --ball, --paddle, --human, --dread)
npm run counters   # every ball against the Standard on the same boards, on the
                   #   reference that can miss (--marks: a row's upgrades)
npm run economy    # three kinds of player walk nine weeks: what a row costs in
                   #   nights, and whether scrap keeps a job
npm run engines    # node, Bun and JavaScriptCore replay the same runs to the
                   #   same hashes — the standings' whole trust
npm run sounds     # every sound rendered offline, measured, and photographed
npm run docs:check # every note in docs/: links, sources, properties, caps
```

The screenshot and smoke harnesses drive Chromium on the real GPU —
`--headless` keeps it (the new headless runs on the RTX through ANGLE) and
opens no window; run one harness at a time — through `window.__zb`: `__zb.step(n)`,
`__zb.state()`, `__zb.perf()`, `__zb.replay()`. It is the DEV SERVER's
alone — every harness runs `npx vite`, so the handle is behind
`import.meta.env.DEV` and falls out of a deploy build entirely.

## Deploy

Cloudflare Workers static assets, at `breakout.dhin.dev`. There is no Worker —
no `main`, no bindings — because the whole game runs in the player's browser,
and static asset requests on Workers are free.

```
npm run preview    # wrangler dev, serving dist exactly as production will
npm run deploy     # builds, then ships it (needs `npx wrangler login` first)
```

THE STANDINGS' SERVER is a second Worker (`wrangler.api.jsonc`,
`api/`) with a D1 database, shipped on its own:

```
npm run api:dev     # the server on :8787 with a LOCAL database
npm run api:smoke   # empties that database and walks every call against it
npm run api:deploy  # migrations, then the Worker — needs the Paid plan
VITE_STANDINGS=http://localhost:8787 npm run dev   # the game, talking to it
```

It is live at `breakout-api.dhin.dev`; the production build names it in
`.env.production`, and a dev build names nothing, so the dev server and the
harnesses have no standings unless you set `VITE_STANDINGS` yourself. The
site and the Wavedash build talk to this one server, and it follows `main`:
a `SIM_VERSION` bump ships with `npm run api:deploy` when it reaches
`main`, never from `dev`. Until then the test site's runs are refused (409),
which is accepted. CI checks on every push to `dev` and `main` that the
server replays the same sim version as the build it just shipped — on
`main` a mismatch fails the run, on `dev` it only warns.

`dev` is the test branch and `main` the release, both through
`.github/workflows/deploy.yml`. Either one runs `npm run check` — typecheck,
the full test suite, the production build and the docs' checker — and
ships only if that passes. A push to `dev` deploys the site, then asserts
that it is serving the bundle it just built, that `runner.dhin.dev` still
redirects, and warns if the standings' server replays another sim. A
push to `main` never touches the site: it pushes the same `dist/` to
Wavedash as a numbered build, unpublished, and asserts the standings'
server replays its sim. Publishing a build there is a hand step
(`wavedash publish <id> --yes`) that CI never takes, so a push never changes
what players there see. `npm run deploy` remains the manual path to the
site and uses the same wrangler version.

**Wavedash** is the one host the build knows (`src/app/host.ts`, and
nothing else imports its SDK): the host lifts its loading screen when the
title is up, says who is playing with a signed token the standings' server
verifies, keeps the save in its cloud, hears the day's best as the server
scored it, and keeps the player's stats and feats. `npm run wavedash:dev`
serves the build under the CLI's sandbox; `npm run wavedash:setup` makes the
stats and feats on the host from the tables; `npm run wavedash:art` renders
the store page's cover and clip from the game itself.

Every run also posts to Discord as **Zombie Breakout** — what landed on which
branch, who pushed it, and whether it deployed (on `dev`) or which Wavedash
build it pushed and where to playtest it (on `main`) — in the channel the
`DISCORD_WEBHOOK` secret points at. The bot's name is the game's, not the repository's: the repo
is still `dead-runner` and the embed's footer carries that, so a message says
both what it is and where it came from.
It fires on a failed pipeline too, because a broken branch is the thing most
worth hearing about; it stays quiet when a push is superseded by a newer one.
If the secret is absent the step warns and the deploy carries on: a red mark
on a commit should mean the build is broken, not that a chat message missed.

The workflow needs four repository secrets, all of them already set: the
two Cloudflare ones on `dev` alone, `WAVEDASH_TOKEN` on `main` alone.
`CLOUDFLARE_ACCOUNT_ID` is set. `WAVEDASH_TOKEN` is an API key from the
Wavedash Developer Portal; without it the Wavedash step warns and skips.
`CLOUDFLARE_API_TOKEN` must be an "Edit Cloudflare Workers" token, created at
<https://dash.cloudflare.com/profile/api-tokens> — the dashboard is the only
place that can mint one, because the wrangler OAuth token this account uses
carries `user (read)` and is refused (HTTP 403) by the token API.
`DISCORD_WEBHOOK` is a Discord channel webhook URL — a credential in its own
right, since anyone holding it can post to that channel, so it is a secret
rather than a value in this file:

```
gh secret set DISCORD_WEBHOOK -R 0Dhin/dead-runner < the-webhook-file
```

`wrangler.jsonc` owns the hostname through `custom_domain: true`, so a deploy
creates the DNS record and the certificate itself and there is nothing to
click.

The site moved from `runner.dhin.dev` on 2026-09-21. **The old hostname is a
second Worker**, `wrangler.redirect.jsonc` and `redirect/worker.js`, which
owns `runner.dhin.dev` and answers every request to it with a 301 to
`breakout.dhin.dev`, path and query intact. It is shipped by hand and is not
in the pipeline, because it has no reason to change when the game does:

```
npm run deploy:redirect
```

Two things to know if the hostnames are ever rearranged again. A custom domain
dropped from a wrangler config is **deleted on the next deploy**, so the
hostname stops resolving the moment the config stops naming it — ship the
thing that claims it next, immediately. And for the minute after a custom
domain changes hands the edge can answer a 500 from a node caught mid-handover;
it clears on its own, so anything asserted about a freshly moved hostname needs
a loop around it, exactly as the deploy check does.

**Verify a deploy by content-type, never by status code:** unknown
paths serve `index.html` with a 200, so a missing or misnamed bundle looks
exactly like a working one. The honest check is that the filenames the build
emitted are the filenames the site serves, and that they come back as
JavaScript rather than HTML.

```
curl -sI https://breakout.dhin.dev/assets/<the-built-bundle>.js | grep -i content-type
```

## Layout

```
src/config.ts     the one tuning surface, as a barrel: every number lives
                  under src/config/, a module per family, pool sizes
                  included — both halves allocate from the same ones
src/math.ts       clamp / smoothstep / approach, shared by sim and render
src/sim/          headless game: fixed 120 Hz step, swept collision, grid,
                  the horde (entry waves, per-body walking, separation,
                  per-body breach commits), drops, corpses, seeded PRNG,
                  replay, the two reference players, the sim's version
src/meta/         the game around a board: the night's route, the run's
                  ledger, the profile and its salvage, people and roles,
                  the stash, contracts and dailies, the Lodge's rules the
                  server shares, the wire protocol, names
src/render/       Three.js: stage (camera/lights/arena furniture), ball (the
                  rig), view (drops, floor marks), paddle + bearer (the
                  shield-bearer the paddle is drawn as), body (the prim
                  table), shapebox (the shaped box), gait (pose generators),
                  puppet (posed bodies + corpses, two draw calls), cel (the
                  toon ramp), fx (debris + rings), instanced, glow, hero (the
                  live survivor in the shell), set/ (the place a board is
                  played in: prop table, dresser, ground textures, the
                  pooled scenery meshes)
src/audio/        synthesized on the game's own Web Audio graph: the synth,
                  the rows, the beds, the score, the endings, the key, and
                  the music player that streams the three tracks
src/ui/           the shell (layers, sheets, the tab bar), the kit (one
                  component a file, the tokens), the screens, the faces the
                  roster draws at runtime, and art/ — the rows' portraits
                  and the places' posters (`ASSETS.md`)
src/studio/       dev only: the room a row is photographed in, the sound
                  sheet, and the line-up of everyone (/studio.html,
                  /sounds.html, /people.html on the dev server)
src/input/        pointer/keyboard → SimInput
src/app/          the host adapter, the cloud save, the disk, the standings
                  client, the HUD, the URL switches, display niceties, the
                  dev handle, error traps
src/main.ts       boot + the accumulator loop
api/              the standings' server: a Worker on D1 that replays every
                  run, the players, the host's tokens, the migrations
redirect/         the old hostname's Worker, a 301 to the new one
test/             vitest: the sim, the meta, the audio's pure parts, the
                  kit, the params, the tables' shapes, the host adapter
scripts/          the instruments: shots.mjs (stills), smoke.mjs (real time),
                  studio.mjs (the rows' art), levels.ts, counters.ts,
                  economy.ts, engines.mjs (+ engines-probe.ts), sounds.mjs,
                  kit.mjs, lift.mjs, icons.mjs, logo.mjs, api-smoke.ts,
                  wavedash-setup.ts, wavedash-art.mjs, docs.ts (the vault;
                  overview.ts and fingerprint.ts are its halves)
docs/             the vault — Home.md, then systems/, decisions/, screens/,
                  instruments/, measurements/, log/, canvases/
```
