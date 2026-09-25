---
kind: decision
title: Settings is a router, and a switch rebuilds the stack
status: accepted
updated: 2026-09-24
decided: 2026-09-21
supersedes:
superseded-by:
source:
  - src/ui/screens/between.ts
  - src/meta/settings.ts
---

# Settings is a router, and a switch rebuilds the stack

**Decision.** The Settings tab is navigation only, each control on its own
page; a switch rebuilds the stack, and a setting exists only if something
reads it live. Lives in [Settings](../screens/settings.md).

**Why.** Five switches over two navigation rows was five headers, five footnotes
and a page nobody could scan; the split gave Account room to grow. Redrawing the
tab on a switch unwound the page from under the thumb that threw it.

**Not taken.**
- Switches on the tab; toggles for things nothing reads.
