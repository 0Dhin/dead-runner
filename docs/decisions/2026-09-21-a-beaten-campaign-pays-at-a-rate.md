---
kind: decision
title: A campaign already beaten pays its own scrap at a rate
status: accepted
updated: 2026-09-24
decided: 2026-09-18
source:
  - src/config/night.ts
  - src/meta/run.ts
---

# A campaign already beaten pays its own scrap at a rate

**Decision.** A night on a (place, difficulty) already beaten banks
`night.pay.repeat` (0.5) of the night's OWN pay — the board and the dawn,
after the difficulty's rate — applied by the run at its ending
(`Run.again`, decided by the app where the night is made), so the ending
screen says what lands. Score, finds, perks and the choices' pay (a skip,
a duplicate, the hard road) are untouched. Since 2026-09-21 the night's
own pay is a board as it clears plus the dawn on top; a walk's leg is
never at the repeat rate.

**Why.** Without the daily's one-attempt rule the easiest place is a scrap
farm, and scrap has to keep meaning "a choice". It is the currency that
thins out, never the run.

**Not taken.** Paying only on a scored attempt (the daily is gone);
Practice's pays-zero rule covering a repeat (Practice is gone); an attempt
limit.

**Consequences.** `recordNight` reads `again` before setting the `cleared`
bit, so only a first dawn opens anything; `test/profile.test.ts` and
`test/economy.test.ts` hold the rate to the night's own pay and nothing
else. The rate is still an economy number — 0.5 is what `npm run economy`
was run against.
