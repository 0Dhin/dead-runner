---
kind: log
title: The roster — survivors become people
status: current
updated: 2026-09-25
date: 2026-09-25
source:
  - src/config/people.ts
  - src/config/roles.ts
  - src/config/traits.ts
  - src/meta/people.ts
  - src/meta/look.ts
  - src/ui/screens/people.ts
---

# The roster — survivors become people — 2026-09-25

The user asked for names apart from roles ("The Sentry" as a role, so two
people could share one), then for a roguelike's roster: survivors found and
lost for good, each generated and different, many kinds (male, female,
human, robot, cyborg), robots with features the others lack, "and we want
it to have meaning when we lose a character". After a ranked list of
options they chose the lot — "XCOM was such a fun game" — and asked for the
bloat to go, the survivors' outfit colours first.

**Decided.** [A survivor is a person in a role](../decisions/2026-09-25-a-survivor-is-a-person-in-a-role.md),
[wounds are lives and rest heals them](../decisions/2026-09-25-wounds-are-lives-and-rest-heals-them.md),
[a fallen survivor is missing, then turned](../decisions/2026-09-25-a-fallen-survivor-is-missing-then-turned.md).
The two they replace are superseded.

**Built.**
- `config/survivors.ts` split into ROLES (the verb, the garment, the
  palettes, who may take one), PEOPLE (kinds, bodies, name and face pools,
  and the roster's rules as numbers), TRAITS, and LOOK (the rig's input
  types). The role ids and the Keeper's dive kept their order and numbers,
  so `SIM_VERSION` holds at 5 and the standings replay unchanged.
- `meta/people.ts` draws a person from a seed; `meta/look.ts` draws their
  look off the same seed on its own stream, the face and hair built off the
  head's box as the faces pass left them.
- The profile keeps the roster, the seed, bunks, the day's recruits, who is
  on the road and the memorial (save v6, which gives an old save the crew
  with its rows' kits and records, a machine for an opened Relief, and each
  outfit back as 400 scrap). `recordNight` folds the night into the people;
  the run carries a bearer (id, role, traits), counts wounds, brings the
  missing home and meets a shelter's stranger (run save v5).
- The UI: the Camp's roster with the missing last and the gate, bunks and
  memorial under it; a person's page, a recruit's, the fallen's, the
  memorial and a name on it; the picker, the loadout, Tonight, the map, the
  preview and the endings say who; the endings carry the night's news.
- Portraits are rendered at runtime: the rig sits for a person a frame at a
  time under a screen, and the still is matted off two grounds.

**Removed.** The survivors' outfits and their Camp section, the survivors'
feats, prices and *Others*, their shot portraits, the studio's survivor
sitters and their `ASSETS.md` row, `?survivor=` (now `?role=`).

**What went wrong first.**
- The first stills came back a third dark, then all opaque: the scene's
  background is the hour's haze and paints over any clear, so both grounds
  were the same picture; and on ANGLE a pass now and then comes back as the
  bare clear. The haze is taken away for the still and a bare pass is drawn
  again.
- Two roster traits were pure pluses; each now pays on the board. A trait
  whose plus was a harder shove measured as a cost to the reference and was
  taken out ([the traits](../measurements/traits.md)).
- A rich player had nothing left to buy once the shelf and the looks were
  bought (the grinder idled 37.8 nights' pay before this pass). Measured
  then, the people were the sink: the grinder's idle fell to 13.6 nights'
  pay, spent on recruits, bunks and mending.

**Owed.** `--human` on the traits; the shield measurement is still stale;
how often a real player loses someone is the playtest's to say, not the
model's, which buries far more than a person would.
