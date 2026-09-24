---
kind: decision
title: A covered layer goes inert
status: accepted
updated: 2026-09-24
decided: 2026-09-15
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
---

# A covered layer goes inert

**Decision.** After every push and pop, every layer below the top of the
stack is set `inert` (`announce` in `shell.ts`).

**Why.** The stack keeps what is underneath in the DOM on purpose — that is
what lets the map sit behind its own sheet — but a button under another
screen is still focusable, still in the accessibility tree, and still the
first thing a selector finds. Two screens in a row with a primary called
*Into the night* is all it takes, and the loadout over Tonight was exactly
that: the harness pressed the covered one.

**Not taken.** Removing covered layers from the DOM (the sheet's ground
would be gone). Per-screen focus management (a screen must never have to
remember).

**Consequences.** A covered layer's tab bar keeps its element and
`[inert] .k-tabs__lens` has no view-transition name, or two lenses of one
name would cancel the slide ([the tab bar floats](2026-09-23-the-tab-bar-floats.md)).
A harness reads the top layer. Lives in [the shell and the kit](../systems/shell-and-kit.md).
