---
kind: decision
title: Read a row's totals, never its bands
status: accepted
updated: 2026-09-24
decided: 2026-09-20
supersedes: 
superseded-by: 
source:
  - scripts/levels.ts
---

# Read a row's totals, never its bands

**Decision.** A ball or shield row played through [levels](../instruments/levels.md)
(`--ball`, `--paddle`) is read by the TOTALS on its last line — lives lost
and bodies through over every level played — as a BAND around the
baseline's totals (the Standard's, the Cordon's), never by the tier bands
and never at a number.

**Why.** The instrument's noise is about eight lives either way: a single
edge board (the Park's streaming Dawn, a Nest) flips between cleared and
lost on any change that reseeds the crowd's decisions, and it flipped a
different one on each of five tuning passes. The same row re-run lands a
different edge board, so one band failing on a row (the Arc's Park Medium
Cache) is an edge board, not a verdict, and the tier bands — written for
the difficulty — say nothing about whether a row is a sidegrade. Measured
on the Mattress: its ceiling read 45, 32 and 40 at three settings a
twentieth apart.

**Not taken.** More seeds until the bands settle (the campaign's seed is
the route's; what moves is the crowd's decisions, and eight lives is the
floor of that); a row held to the tier bands (the Arc would have failed
on one edge board).

**Consequences.** `levels.ts` prints the totals on its last line for a
row; a row is measured by a wrapper that mutates `CONFIG.<table>.<row>`
before importing the script, since the tables are plain objects; parity
is later measured on [the reference that can
miss](2026-09-24-a-reference-that-can-miss.md) by `counters`, which
prices what the autopilot cannot feel.
