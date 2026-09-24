---
kind: decision
title: A tab bar that collapses to icons on scroll
status: rejected
updated: 2026-09-24
decided: 2026-09-23
supersedes:
superseded-by:
source:
  - src/ui/kit/tabbar.ts
---

# A tab bar that collapses to icons on scroll

**Decision.** Not taken: the capsule shrinking to its glyphs as a long
page scrolls, the way some platform bars do.

**Why.** Fussy for pages this length — the longest is the collection, and
a bar that changes shape under the thumb is a bar the thumb has to find
again. Content already scrolls under the capsule, with a dark fade behind
it so text passing beneath does not read in the gap. A later step if the
Collection ever wants it.

**Consequences.** See [the tab bar floats](2026-09-23-the-tab-bar-floats.md).
