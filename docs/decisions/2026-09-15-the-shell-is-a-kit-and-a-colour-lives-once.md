---
kind: decision
title: The shell is a kit, a colour lives once, and the app is never wider than the widest phone
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/tokens.css
  - src/ui/kit/index.ts
---

# The shell is a kit, a colour lives once, and the app is never wider than the widest phone

**Decision.** Every screen is built from one kit bound to one set of tokens
(the Figma's UI v3); no screen names a colour, a size or a weight, and its CSS
is layout only. The app is capped at 430 and centred; the board is not. Lives
in [the shell and the kit](../systems/shell-and-kit.md).

**Why.** Twenty screens stay one dialect only if none can say a colour: the
board's own stylesheet carried a second `--danger` on the same selector, and
sheet order decided which painted. It imports the tokens because it paints
before any JS, so the fatal screen is legible when the bundle is not. Every
screen is drawn at 393; stretched, the score sat a thousand pixels from a board
390 wide.

**Not taken.**
- A framework (nothing may diff a tree while the renderer poses a horde).
- A light theme; Apple's blue tint (blue is the sky; amber is the one interactive colour).
- An icon font or sprite sheet (a binary).

**Consequences.** `npm run kit` photographs the kit at 393; the eye field, the
map and the find's halo are the named exceptions.
