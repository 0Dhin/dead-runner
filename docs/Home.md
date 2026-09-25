---
kind: map
title: Zombie Breakout — the docs
status: current
updated: 2026-09-24
---

# Zombie Breakout — the docs

The vault is the repo: these notes live beside the code, are versioned with
it, and are read by the same tools that read the code. `CLAUDE.md` at the
root is the constitution (the commands, the invariants, one line each) and
points here for everything else.

## Where to look

| You want to know… | Read |
|---|---|
| what a part of the game **is**, today | [systems](systems/) — one note per system, present tense, no history |
| **why** it is that way, and what was tried and not taken | [decisions](decisions/) — one dated ADR per decision |
| what a **screen** shows and does | [screens](screens/) — one per screen, in the Figma's numbering |
| how to **measure** something, and what each harness claims | [instruments](instruments/) |
| the **numbers** as last measured, and the command that made them | [measurements](measurements/) |
| what happened, **when** | [log](log/) — a note per pass, dated |
| the **game at a glance** | [game.canvas](canvases/game.canvas) — the night, the places, the survivors, the horde, every shield and ball with its portrait, scrap in and out, what opens what |
| the **pictures** of the code | [modules.canvas](canvases/modules.canvas) — the layers and what each folder reads · [screen-flow.canvas](canvases/screen-flow.canvas) — the screens and how you get between them |
| every note as a **table** | [Notes.base](Notes.base) — all notes, systems by date, decisions and the rejected ones, the log; the checker's stale report is `node scripts/docs.ts --stale` |

## How a note is written

Six kinds, each with a template in [templates](templates/). Every note
opens with properties the checker reads (`npm run docs:check`):

```yaml
kind: system | decision | screen | instrument | measurement | log
title: …
status: current | draft | superseded      # a decision: accepted | superseded | rejected
updated: 2026-09-24                       # the day the body was last made true
source:                                   # the code it describes; every path must exist
  - src/sim/sim.ts
```

Five rules keep the vault true and small:

1. **A note says what IS; the log says what WAS.** A system note is present
   tense. The story of a pass — what was measured, what failed first, what
   was tried — is a log note, linked from the system note in one line.
2. **A number lives in one measurement note**, with the command that
   produced it, and is *replaced* when re-measured, never appended.
3. **A decision is superseded, never edited.** A change of mind is a new
   ADR with `supersedes:`, and the old one gets `status: superseded` and
   `superseded-by:`. "Not taken" is a line in the decision that chose; a
   rejection earns its own note (`status: rejected`) only when it was a real
   fork with its own reasons.
4. **Link, don't repeat.** A fact has one home; every other note links to
   it with a relative Markdown link (`[the sim](../systems/sim.md)` — never
   a wikilink, so GitHub and the tools resolve it too).
5. **Size is a smell.** A system note over ~300 lines splits; `CLAUDE.md`
   stays under ~400. If a note needs a table of contents, it is two notes.

The checker fails a dead link, a `source` path that no longer exists, a
missing property, a note over its cap, a code comment citing a note that is
gone, and a generated canvas whose words no longer match the code; it
*reports* (never fails) notes whose `source` files changed after `updated`
— stale is a list, not a feeling. `game.canvas` and `modules.canvas` are
drawn from the tables and the imports (`npm run docs:canvas`); move their
cards freely, but change them by changing the code. The screen flow is
drawn by hand.

## Maps

- [systems](systems/) · [decisions](decisions/) · [screens](screens/) ·
  [instruments](instruments/) · [measurements](measurements/) · [log](log/)
- The player's README is [../README.md](../README.md); what ships that is
  not the repo's own is [../ASSETS.md](../ASSETS.md).
