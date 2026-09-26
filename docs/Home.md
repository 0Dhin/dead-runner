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
| every note as a **table** | [Notes.base](Notes.base) — all notes, systems by date, decisions and the rejected ones, the log |

## How a note is written

Six kinds, each with a template in [templates](templates/). Every note
opens with properties the checker reads (`npm run docs:check`):

```yaml
kind: system | decision | screen | instrument | measurement | log
title: …
status: current | draft | superseded      # a decision: accepted | superseded | rejected
updated: 2026-09-24                       # the day the body was last made true
verified: 8b759bdeb4                      # system, screen, instrument: written by --verify
source:                                   # the code the note describes, and only that
  - src/config/balls.ts#BALLS             # `#name`: one declaration and the helpers it uses
  - src/sim/sim.ts#Sim.burn               # `#Class.member`: one method
```

**`source:` names what the note describes**, not what it touches: a screen
names its own page, not `main.ts` that wires it; tests are never sources. A
big file is cited by name (`item.ts#ballPage`), so a change to the shield's
page does not flag the ball's.

Five rules keep the vault true and small:

1. **A note says what IS; the log says what WAS.** A system, screen or
   instrument note is present tense and carries no dates. The story of a
   pass — what was measured, what failed first, what was tried — is a log
   note, linked from the system note in one line. Code comments and test
   titles carry no dates either: they say why, and git says when.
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

**How the vault stays true.** A system, screen or instrument note carries
`verified:`, a fingerprint of the code its `source:` names with the
comments stripped. When that code changes, `npm run docs:check` fails and
names the note; you read it, fix what is false, and sign it again with
`node scripts/docs.ts --verify <note>`. Never sign a note you have not
read. A comment edit changes no fingerprint.

The checker also fails a dead link, a `source` that no longer exists (a
file, or a `#name` the file no longer declares), a missing property, a note
over its cap, a date in a present-tense note, a comment or a test title, a
code comment citing a note that is gone, and a generated canvas whose words
no longer match the code. `game.canvas` and `modules.canvas` are drawn from
the tables and the imports (`npm run docs:canvas`); move their cards
freely, but change them by changing the code. The screen flow is drawn by
hand, and the checker fails a screen note no card on it links: a new
screen is drawn where it opens from. A Stop hook (`.claude/settings.json`) runs the checker when an agent
finishes a turn with changes in the tree, and hands any problem back.

## Maps

- [systems](systems/) · [decisions](decisions/) · [screens](screens/) ·
  [instruments](instruments/) · [measurements](measurements/) · [log](log/)
- The player's README is [../README.md](../README.md); what ships that is
  not the repo's own is [../ASSETS.md](../ASSETS.md).
