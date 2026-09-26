---
kind: decision
title: A survivor is a person in a role, generated from a seed, and yours to lose
status: accepted
updated: 2026-09-25
decided: 2026-09-25
supersedes: 2026-09-18-a-survivor-has-one-verb-and-the-relief-is-input.md
superseded-by:
source:
  - src/config/roles.ts
  - src/config/people.ts
  - src/meta/people.ts
---

# A survivor is a person in a role, generated from a seed, and yours to lose

**Decision.** How a survivor plays is their ROLE, and who they are is the
PERSON, and the two are separate tables.
- **A role** (`CONFIG.roles`: the Sentry, the Keeper, the Relief) carries
  at most one verb the sim copies (the Keeper's dive), its words, its
  motion and the garment it is known by. The Relief is still input: the
  autopilot handed the thumb on a level cleared by hand at that difficulty.
- **A person** is a record on the ROSTER (`Profile.roster`): a seed, a kind
  (human, cyborg, robot), a body, a role, a name you may change, traits, a
  rank, wounds, a record and a kit of their own. The whole look (build,
  skin, face, hair, garment colours, a cyborg's augment, a robot's chassis)
  is derived from the seed, so a save keeps a number and not a model.
- **Kinds and roles.** A human or a cyborg is a Sentry or a Keeper; a robot
  is always the Relief. A cyborg carries one augment, a trait that shows on
  the model.
- **Traits** are sidegrades like every row, a bag of `RunMods` or a rule of
  the roster, each measured.
- **A rank** comes with dawns survived: a title, and a trait slot at
  Veteran and at Legend. A veteran is more, never stronger.
- **What the sim sees.** The role and the traits' numbers, folded where the
  perks' are. It never learns a name. A ranked siege plays the day's
  generated person, the same for everyone, with no traits.

**Why.** The user asked for names and roles apart, so two people could share
a role, and then for a roguelike's roster: many kinds of survivor, found and
recruited, each different, lost for good when they die, and worth keeping
alive ("XCOM was such a fun game"). A fixed row cannot be lost and replaced.
A seed keeps a person exactly the same across saves and builds, and keeps the
save small.

**Consequences.**
- Gone as bloat: the survivors' wardrobe outfits (each person has their
  own), the survivors' unlock feats and prices, and their shot portraits
  (a portrait is rendered for the person, at runtime).
- A contract names a role, never a person; records per person live on
  the roster.

It changes one clause each of [a row's art is a capture](2026-09-18-a-rows-art-is-a-capture.md)
and [the hero faces the lens](2026-09-24-the-hero-faces-the-lens.md): no survivor's portrait is shot.

**Not taken.**
- Stats that differ by gender: presentation is looks, names and pronouns.
- A stronger veteran: it would break the sidegrade law and double the tuning.
- A robot Sentry: the watch is what makes a robot one.
