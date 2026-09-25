---
kind: decision
title: Visible chrome is tappable chrome, and chrome outranks content, and says so
status: accepted
updated: 2026-09-24
decided: 2026-09-17
supersedes:
superseded-by:
source:
  - src/ui/shell.ts
  - src/ui/shell.css
---

# Visible chrome is tappable chrome, and chrome outranks content, and says so

**Decision.** A page pushed over a tab keeps the tab bar live, and a tab
tapped unwinds the stack. The bar's rank is stated, never inherited from an
effect, and each layer contains its own paint order. Lives in [the shell and
the kit](../systems/shell-and-kit.md).

**Why.** A covered layer's bar showed through the scrim as dead buttons, a
broken app. For two days only `backdrop-filter` held the bar above the scroll,
so with the blur off the text painted over the tabs while hit-testing said the
bar was on top — found by looking. Then the bar's rank resolved up in the root
and painted over the layer PUSHED on top of it: a bar you can see and not press.

**Not taken.**
- Relying on an effect for paint order; one global z-index scale.
- Tappable chrome nobody can see (the top-edge pause got a visible glyph).

**Consequences.** Every pushed page names its tab.
