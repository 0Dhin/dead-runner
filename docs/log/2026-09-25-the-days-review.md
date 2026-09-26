---
kind: log
title: The day's work reviewed — what it got wrong, and what it left behind
status: current
updated: 2026-09-25
date: 2026-09-25
source:
  - src/sim/sim.ts#Sim.swapBall
  - src/meta/run.ts#Run.fold
  - src/main.ts
  - src/ui/screens/loadout.ts
  - src/render/body.ts
  - test/version.test.ts
---

# The day's work reviewed — 2026-09-25

After eight commits in one day (the faces, the sheets, the roster, the
looks, the Brawler and the Scout, the bag), the user asked to "go over
everything to make sure we did it correctly and didn't miss anything",
clean up "anything we no longer need or is redundant", and make the docs
accurate. Seven read-only reviewers took the sim, the meta and save, the UI,
the render, the system docs, the screen docs and the tests; every finding
was checked against the code before it was fixed.

**What was wrong in play.**
- A kit, a person, their wounds or a mark changed before *Into the night*
  never reached board 1: the reopen compared three fields and the ledger
  had grown six. A ball added to the bag was charged as spent without being
  played. The unticked board is now always reopened, and a profile change
  before the night takes the one going out up again (`syncRun`).
- A ball could be switched mid-rally on the Net and bare hands, a sticky
  catch counting as a ball waiting to be served.
- A board's whole record went to whichever ball ended it; a ball's record is
  now what fell to it (`Stats.byBall`). A fire burning on after a switch to
  the Void was drawn as the Void's take.
- The opening ball played under the ledger's mods, not its own kind's.
- A restored night lost its marks; a siege's loadout drew the player's.

`SIM_VERSION` went to 8, and the version test now plays a bag through a
switch and its losses on the Cordon and the Net — before, it played only
sieges, which carry no bag, so none of the bag's rules could trip it.

**What was wrong in the save.** The v5 refund paid 400 scrap for any id
that was not a paint (a forged save minted scrap); the v6 kit opened on a
ball the stash did not hold; a corrupt save met seed 1's crew; a rebuilt
machine kept its ball; a rescue counted as putting the fallen down; the
writers wrote the chosen survivor when handed an unknown id.

**What was wrong on screen.** Focus never came back when a sheet closed (the
opener was still inert); the Camp's shield picker marked the bearer's shield
on anyone's page; price tiles with no buy wired were buttons; the scrap
under a loadout buy went stale; the fallen's *Go to* did nothing with a
night waiting; the standings' sheets popped whatever was on top after an
await; the preview offered a bag on a board the Relief plays on the
Standard; the horde page had lost its styles a pass ago; two Stats rows were
both *Balls lost*; the hard road wore three words; the buy sheet said *Buy*
to a *Take in*. The switch's S key also auditioned a sound on the dev
server, and every key was taken under a screen.

**What was wrong in the rig.** Gear was laid out for the masc body and
floated off every fem chest; a build scaled the parts but not the joints;
the neck and a Brawler's arms were lit as cloth; portraits could catch the
display pose's toss, a dark visor, or a colour off whoever the rig was last
dressed as, and a failed one was never asked for again. A build is now the
rig's frame (stocky limbs are as short as the table says), gear is fitted
to the wearer like a pack, and the fallen wear the bearer's clothes.

**Left behind, and gone.** Studio and rig methods only the removed survivor
sitters called; the style of the ball page's removed lots, and one never used;
a doubled bag-order rule (now `nextInBag`, which the economy calls too);
two copies of a shove, three of the pay rule for a bare bearer's shelter and of
"the bag beside the ball"; four colour helpers; tests that could not fail.

**Measured.** The economy now visits the trader and spends in the sim's
order; the numbers are [economy](../measurements/economy.md).

**Then, `?unlock` on the live site.** The user asked for it "to test
something live". It was compiled out of a deploy; it ships now, because it
was always safe to: the profile is sealed (`sandbox`), the run shaped, and
the standings take no write from a sealed profile, so it writes, banks and
posts nothing. The web is the full game, so it opens no purchase either.
The test done, it went back to being the dev server's alone.
