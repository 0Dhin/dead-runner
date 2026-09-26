// THE GAME AT A GLANCE: docs/canvases/game.canvas, drawn from the game's own
// tables so it cannot drift. `npm run docs:canvas` writes it and
// `npm run docs:check` fails when its words no longer match the tables
// (moving cards around in Obsidian is fine; the check ignores geometry).

import { CONFIG, type Earned } from '../src/config.ts';
import {
  BALL_KINDS, DROP_KINDS, KINDS, PACK_KINDS, PADDLE_KINDS, PERK_IDS, ROLE_KINDS, SPECIAL_KINDS, TIERS, TRAIT_IDS, ZOMBIE_TYPES,
} from '../src/config/rows.ts';

type Side = 'top' | 'right' | 'bottom' | 'left';
type Color = '1' | '2' | '3' | '4' | '5' | '6';
export interface CanvasNode {
  id: string; type: 'text' | 'file' | 'group'; x: number; y: number; width: number; height: number;
  color?: Color; text?: string; file?: string; label?: string;
}
export interface CanvasEdge { id: string; fromNode: string; fromSide: Side; toNode: string; toSide: Side; color?: Color; label?: string }

/** what each colour means, everywhere on the canvas */
const HUE = { horde: '1', scrap: '2', kit: '3', people: '4', places: '5', growth: '6' } as const satisfies Record<string, Color>;

const WIDTH = 2760;
const PAD = 40;
const GAP = 24;
const ART = { w: 180, h: 240 };

const groups: CanvasNode[] = [];
const cards: CanvasNode[] = [];
const edges: CanvasEdge[] = [];

const num = (n: number): string => n.toLocaleString('en-GB');
const pct = (f: number): string => `${Math.round(f * 100)} %`;
const times = (f: number): string => `×${Math.round(f * 100) / 100}`;
const clock = (h: number): string => `${String(h % 24).padStart(2, '0')}:00`;

/** a text card's height, estimated from its markdown at Obsidian's default size */
function fit(md: string, w: number): number {
  const perLine = Math.floor((w - 44) / 8.4);
  let h = 60;
  for (const line of md.split('\n')) {
    if (line.trim() === '') { h += 10; continue; }
    const plain = line.replace(/[*_`#[\]]|\(\.\.\/[^)]*\)/g, '');
    if (/^#{1,2} /.test(line)) h += 44 * Math.ceil(plain.length / (perLine * 0.55));
    else if (/^#{3,6} /.test(line)) h += 32 * Math.ceil(plain.length / (perLine * 0.8));
    else h += 25 * Math.max(1, Math.ceil(plain.length / perLine));
  }
  return Math.ceil(h / 10) * 10;
}

function text(id: string, x: number, y: number, w: number, md: string, color?: Color, h?: number): CanvasNode {
  const node: CanvasNode = { id, type: 'text', x, y, width: w, height: h ?? fit(md, w), text: md, ...(color ? { color } : {}) };
  cards.push(node);
  return node;
}

function art(id: string, x: number, y: number, file: string, w = ART.w, h = ART.h): CanvasNode {
  const node: CanvasNode = { id, type: 'file', x, y, width: w, height: h, file };
  cards.push(node);
  return node;
}

function edge(from: string, fromSide: Side, to: string, toSide: Side, label?: string, color?: Color): void {
  edges.push({ id: `${from}->${to}`, fromNode: from, fromSide, toNode: to, toSide, ...(label ? { label } : {}), ...(color ? { color } : {}) });
}

/** a group around the cards whose ids start with `prefix`, padded */
function wrap(id: string, label: string, color: Color, prefix: string, above = 0): CanvasNode {
  const mine = cards.filter((c) => c.id.startsWith(prefix));
  const x0 = Math.min(...mine.map((c) => c.x)) - PAD;
  const y0 = Math.min(...mine.map((c) => c.y)) - PAD - above;
  const x1 = Math.max(...mine.map((c) => c.x + c.width)) + PAD;
  const y1 = Math.max(...mine.map((c) => c.y + c.height)) + PAD;
  const node: CanvasNode = { id, type: 'group', x: x0, y: y0, width: x1 - x0, height: y1 - y0, color, label };
  groups.push(node);
  return node;
}

/** a row of portraits with a card of words under each, the cards one height */
function shelf(prefix: string, x: number, y: number, cols: number, rows: { key: string; file: string | null; md: string }[], w = ART.w): number {
  const ah = Math.round((w * ART.h) / ART.w);
  const h = Math.max(...rows.map((r) => fit(r.md, w)));
  rows.forEach((r, i) => {
    const cx = x + (i % cols) * (w + GAP);
    const cy = y + Math.floor(i / cols) * (ah + 8 + h + GAP);
    if (r.file) art(`${prefix}${r.key}-art`, cx, cy, r.file, w, ah);
    else text(`${prefix}${r.key}-art`, cx, cy, w, '', undefined, ah);
    text(`${prefix}${r.key}`, cx, cy + ah + 8, w, r.md, undefined, h);
  });
  const lines = Math.ceil(rows.length / cols);
  return y + lines * (ah + 8 + h + GAP) - GAP;
}

/** how a row becomes yours, in the words its page uses */
function earned(r: Earned, start: string): string {
  const how = r.cost ? `${num(r.cost)} scrap` : r.unlock ? r.unlock.line : r.find ? 'Found on the road' : start;
  return r.hidden ? `${how} · hidden until then` : how;
}

const GOOD: Record<string, string> = { brutes: 'brutes', runners: 'runners', crowd: 'a crowd', sparse: 'a thin crowd', dark: 'the dark', hazard: 'a board with hazards' };

export function overview(): { nodes: CanvasNode[]; edges: CanvasEdge[] } {
  groups.length = 0; cards.length = 0; edges.length = 0;
  const C = CONFIG;
  const pay = C.night.pay;
  const lives = C.run.lives;
  const pips = C.breach.shield;
  let y = 0;

  // ── the title ───────────────────────────────────────────────────────────
  text('title', 0, y, WIDTH, [
    '# Zombie Breakout — the game at a glance',
    'A touch-first breakout against a zombie horde. A survivor holds a shield at the bottom of the lane; the ball comes off it into the crowd walking down; a body that crosses the line under the shield costs a pip, and with none left a life. Survive the night.',
    '',
    `**Colours:** red the horde · orange scrap · yellow the kit · green the survivors · cyan places and modes · purple getting further. Drawn from the game's tables by \`npm run docs:canvas\` — rearrange freely; regenerating redraws it. The rules behind every card are in [the vault](../Home.md).`,
  ].join('\n'));
  y += cards[cards.length - 1].height + 320;

  // ── how a night goes ────────────────────────────────────────────────────
  const loopW = 300;
  const loopX = (i: number): number => PAD + i * (loopW + 60);
  const loop: [string, string, Color | undefined][] = [
    ['tonight', `### Tonight\nPick a place and a difficulty. A night is that place's boards, the same every time you walk them; the Last Lodge is one board that never ends.`, HUE.places],
    ['loadout', `### Loadout\nPick a survivor. Each carries a kit of their own — a shield, a bag, and the ball the night opens with — filled before the night begins.`, HUE.people],
    ['board', `### A board\nThe ball comes off the shield into the horde; while it waits to be served it can be switched for another in the bag. A body over the line costs one of ${pips} shield pips; with none left, one of ${lives} lives.`, HUE.horde],
    ['cleared', `### Cleared\n${pay.board} scrap a board, times the difficulty. The board's kind pays too: a perk to take, a find, pips, or the trader's stall.`, HUE.scrap],
    ['map', `### The map\nChoose the next board. At a fork one road is the hard road: +${C.night.hardRoad.threat} threat, ${times(C.night.hardRoad.score)} score, +${C.night.hardRoad.scrap} scrap.`, HUE.places],
    ['dawn', `### Dawn\nThe night banks: +${pay.dawn} scrap and everything carried. Or walk on to the next place, +${pct(C.stash.walk.bonus)} pay a leg, and nothing is safe until you go home.`, HUE.growth],
    ['banked', `### Banked\nWhat is left in the bag goes back in the stash (a ball lost is gone), scrap and records settle, and the next difficulty or place opens.`, HUE.growth],
  ];
  loop.forEach(([id, md, color], i) => text(`loop-${id}`, loopX(i), y, loopW, md, color, 210));
  const lossY = y + 210 + 90;
  text('loop-overrun', loopX(2), lossY, loopW, `### Overrun, or given up\nThe night banks ${pct(C.stash.fallen.keep)} of its scrap. The rest, every ball still in the bag and the shield stay with the fallen.`, HUE.horde, 190);
  text('loop-fallen', loopX(1), lossY, loopW, `### The fallen\nRises with the horde on the board where you fell, ${C.stash.fallen.hp}× as hard to put down. Put them down on a later night to take it all back.`, HUE.horde, 190);
  for (let i = 0; i < loop.length - 1; i++) edge(`loop-${loop[i][0]}`, 'right', `loop-${loop[i + 1][0]}`, 'left');
  edge('loop-map', 'top', 'loop-board', 'top');
  edge('loop-dawn', 'top', 'loop-loadout', 'top', 'walk on');
  edge('loop-board', 'bottom', 'loop-overrun', 'top', 'the last life');
  edge('loop-overrun', 'left', 'loop-fallen', 'right', 'the rest');
  edge('loop-overrun', 'right', 'loop-banked', 'bottom', 'half the scrap');
  edge('loop-fallen', 'top', 'loop-tonight', 'bottom', 'met on a later night');
  wrap('g-loop', 'How a night goes', HUE.growth, 'loop-', 230);
  y = lossY + 190 + 120;

  // ── places and modes ────────────────────────────────────────────────────
  const posterW = 300;
  const posterH = 400;
  const order = ['street', 'park', 'illuminati'] as const;
  const column = { street: 0, park: 1, illuminati: 3 } as const;
  let placesBottom = y;
  order.forEach((k) => {
    const x = PAD + column[k] * (posterW + 40);
    const scene = C.scenes[k];
    const camp = C.campaigns[k];
    art(`place-${k}-art`, x, y, `src/ui/art/places/${k}.webp`, posterW, posterH);
    const lines = [`### ${scene.name}`];
    if (camp.kind === 'route') {
      lines.push(`**A route** · ${camp.layers.length} boards · ${clock(camp.from)}–${clock(camp.from + camp.span)}`);
      const road = camp.layers.map((l) => {
        const a = C.night.types[l.type].label;
        if (!l.hard) return l.shape === 'tide' ? `${a} (the tide)` : a;
        const special = l.special ? ` (${C.specials[l.special].name})` : '';
        return `${a} or **${C.night.types[l.hard].label}**${special}`;
      });
      lines.push('', road.join(' → '));
    } else {
      lines.push(`**The daily siege** · one board, the waves never stop · the day's survivor, shield and ball for everyone · ranked standings`);
    }
    lines.push('', scene.rule);
    const after = C.unlocks[k as keyof typeof C.unlocks]?.after;
    const free = C.economy.free.includes(k);
    lines.push('', after ? `*Opens when you beat ${C.scenes[after].name} on Easy.*` : free ? '*Free, and open from the start.*' : '*Open from the start.*');
    const card = text(`place-${k}`, x, y + posterH + 8, posterW, lines.join('\n'));
    placesBottom = Math.max(placesBottom, card.y + card.height);
  });
  edge('place-street', 'right', 'place-park', 'left');
  const comingX = PAD + 2 * (posterW + 40);
  text('place-coming', comingX, y, posterW, ['### Still to come', ...C.night.coming.map((c) => `**${c.name}** — ${c.rule}`)].join('\n\n'));
  edge('place-park', 'right', 'place-coming', 'left');

  // the difficulty ladder, then the board kinds and the specials
  const ladderX = PAD + 4 * (posterW + 40) + 40;
  const stepW = 250;
  const stepGap = 84;
  TIERS.forEach((t, i) => {
    const d = C.difficulty[t];
    text(`place-tier-${t}`, ladderX + i * (stepW + stepGap), y, stepW, `### ${d.name}\n${d.line}\n\nPays ${times(d.pay)}${d.stream ? ' · the crowd streams' : ''}`, HUE.growth, 200);
    if (i > 0) edge(`place-tier-${TIERS[i - 1]}`, 'right', `place-tier-${t}`, 'left', 'beat it');
  });
  const dread = C.dread;
  text(`place-tier-dread`, ladderX + TIERS.length * (stepW + stepGap), y, stepW, [
    `### Dread I–${['I', 'II', 'III', 'IV', 'V'][dread.rungs.length - 1]}`,
    'Past Hard, one rung at a time, each adding to the last:',
    ...dread.rungs.map((r, i) => `${i + 1}. **${r.name}** — ${r.line}`),
    '', `+${pct(dread.pay)} pay and +${pct(dread.score)} score a rung.`,
  ].join('\n'), HUE.horde);
  edge(`place-tier-${TIERS[TIERS.length - 1]}`, 'right', 'place-tier-dread', 'left', 'beat it');
  const kindsY = Math.max(...cards.filter((c) => c.id.startsWith('place-tier-')).map((c) => c.y + c.height)) + 50;
  const pays: Record<string, string> = { none: '', perk: 'pays a perk', find: 'pays a find', shield: `gives back ${pay.shield} pips (a shield if you have none)`, trade: 'opens the trader’s stall' };
  const kinds = Object.entries(C.night.types).filter(([k]) => k !== 'siege').map(([, t]) => {
    const weight = t.threat < -0.1 ? 'lighter' : t.threat > 0.1 ? 'heavier' : 'even';
    const favours = t.favours ? `, mostly ${t.favours}s` : '';
    return `**${t.label}** — ${weight}${favours}${pays[t.pays] ? `; ${pays[t.pays]}` : ''}`;
  });
  const laddersW = (TIERS.length + 1) * stepW + TIERS.length * stepGap;
  const kindsW = 600;
  text('place-kinds', ladderX, kindsY, kindsW, ['### The kinds of board', ...kinds].join('\n'), HUE.places);
  text('place-specials', ladderX + kindsW + 36, kindsY, laddersW - kindsW - 36, [
    '### Special boards', 'Only on a hard road or at Dawn, and said before you walk into one.',
    ...SPECIAL_KINDS.map((s) => `**${C.specials[s].name}** — ${C.specials[s].line}`),
  ].join('\n'), HUE.places);
  placesBottom = Math.max(placesBottom, ...cards.filter((c) => c.id.startsWith('place-')).map((c) => c.y + c.height));
  wrap('g-places', 'Places, modes and difficulty', HUE.places, 'place-');
  y = placesBottom + 120;

  // ── who stands the line, and what comes at them ─────────────────────────
  const shelfW = 3 * ART.w + 2 * GAP;
  const colX = (i: number): number => PAD + i * (shelfW + 2 * PAD + 40);
  const castBottom = Math.max(
    shelf('surv-', colX(0), y, 3, ROLE_KINDS.map((k) => {
      const s = C.roles[k];
      const verb = s.ability ? `**${s.ability.name}** — ${s.ability.line}` : 'No trick: the shield, the ball and nerve.';
      // a person has no portrait: they are drawn from a seed at runtime
      return { key: k, file: null, md: `#### ${s.name}\n${verb}\n\n*${s.kinds.map((x) => C.people.kinds[x].name).join(' or ')}*` };
    })),
    shelf('pack-', colX(1), y, 3, PACK_KINDS.map((k) => {
      const p = C.stash.packs[k];
      // the hook says the size as the game does: balls beside the one you open with
      return { key: k, file: `src/ui/art/packs/${k}.webp`, md: `#### ${p.name}\n${p.hook}\n\n*${earned(p, 'Everyone starts with one')}*` };
    })),
    shelf('horde-', colX(2), y, 3, ZOMBIE_TYPES.map((k) => {
      const z = C.zombies[k];
      return { key: k, file: `src/ui/art/horde/${k}.webp`, md: `#### ${z.name}\n${z.role}\n\n${z.hp} ${z.hp === 1 ? 'hit' : 'hits'} · costs ${C.board.cost[k]} of a board's budget\n\n${z.line.split('. ')[0].replace(/\.$/, '')}.` };
    })),
    shelf('drop-', colX(3), y, 3, DROP_KINDS.map((k) => {
      const d = C.drops.kinds[k];
      return { key: k, file: `src/ui/art/drops/${k}.webp`, md: `#### ${d.name}\n${d.line}` };
    })),
  );
  const P = C.people;
  const ranks = P.ranks.map((r) => `${r.name} ${r.dawns}`).join(' · ');
  const people = text('surv-people', colX(0), castBottom + 36, shelfW, [
    '### A survivor is a person in a role',
    `Drawn from a seed: ${KINDS.map((k) => `${P.kinds[k].name.toLowerCase()} ${P.kinds[k].weight}`).join(', ')} in ${KINDS.reduce((n, k) => n + P.kinds[k].weight, 0)}; a face, a build and a kit of their own. ${TRAIT_IDS.length} traits, each a sidegrade; a cyborg's first is its augment.`,
    '', `**Ranks** by dawns — ${ranks}; a trait at ${P.ranks.filter((r, i) => i > 0 && r.traits > P.ranks[i - 1].traits).map((r) => r.name).join(' and ')}.`,
    '', `**Wounds** — a life lost is one, never past ${P.wounds}; rest heals one a night another goes out, or the Camp mends one for ${KINDS.filter((k) => P.kinds[k].heals).map((k) => P.kinds[k].mend).filter((v, i, a) => a.indexOf(v) === i).join('–')}. A machine never rests: repaired, ${KINDS.filter((k) => !P.kinds[k].heals).map((k) => P.kinds[k].mend).join('–')} a wound.`,
    '', `**The road** — a night that ends early leaves them holding out ${P.missing} nights, then turned; a machine is scrapped, its core rebuilt for ${num(P.rebuild)}.`,
  ].join('\n'), HUE.people);
  wrap('g-surv', 'The survivors', HUE.people, 'surv-');
  wrap('g-pack', 'The bags', HUE.kit, 'pack-');
  wrap('g-horde', 'The horde', HUE.horde, 'horde-');
  wrap('g-drop', `Drops — ${pct(C.drops.chance)} of kills leave one`, HUE.kit, 'drop-');
  y = people.y + people.height + 120;

  // ── the kit ─────────────────────────────────────────────────────────────
  // a row's own page line says its verb and its trade; the card adds only
  // what the line does not: a shield's weight and width, what a ball is for
  const kitW = 200;
  const shields = [...PADDLE_KINDS.filter((k) => k === 'hands'), ...PADDLE_KINDS.filter((k) => k !== 'hands')].map((k) => {
    const p = C.paddles[k];
    const weight = p.weight > 1.05 ? 'Heavy · ' : p.weight < 0.95 ? 'Light · ' : '';
    return {
      key: k,
      file: k === 'hands' ? null : `src/ui/art/shields/${k}.webp`,
      md: `#### ${p.name}\n${p.line}\n\n${weight}${p.w} wide\n\n*${earned(p, 'Everyone starts bare-handed')}*`,
    };
  });
  const balls = BALL_KINDS.map((k) => {
    const b = C.balls[k];
    const good = b.good.length ? `Good on ${b.good.map((g) => GOOD[g] ?? g).join(', ')}` : 'Good on anything';
    const price = C.stash.price[k] ? ` · ${C.stash.price[k]} scrap a ball` : ' · free, never runs out';
    return { key: k, file: `src/ui/art/balls/${k}.webp`, md: `#### ${b.name}\n${b.line}\n\n${good}\n\n*${earned(b, 'Yours from the start')}${price}*` };
  });
  const sixW = 6 * kitW + 5 * GAP;
  const kitBottom = Math.max(shelf('shield-', PAD, y, 6, shields, kitW), shelf('ball-', PAD + sixW + 3 * PAD, y, 5, balls, kitW));
  wrap('g-shield', 'Shields — every one a trade against the Cordon, none stronger', HUE.kit, 'shield-');
  wrap('g-ball', 'Balls — every one a trade against the Standard; the right ball for a board is the plan', HUE.kit, 'ball-');
  const hands = cards.find((c) => c.id === 'shield-hands-art');
  if (hands) hands.text = '#### ✋ ✋\nNo object and no portrait. Every player begins here.';
  y = kitBottom + 120;

  // ── scrap ───────────────────────────────────────────────────────────────
  const tierPays = TIERS.map((t) => `${C.difficulty[t].name} ${times(C.difficulty[t].pay)}`).join(', ');
  const contracts = Object.values(C.contracts);
  const dailies = Object.values(C.dailies);
  const ballPrices = Object.values(C.stash.price).filter((p) => p > 0);
  const priced = [
    ...PADDLE_KINDS.filter((k) => C.paddles[k].cost).map((k) => `${C.paddles[k].name} ${num(C.paddles[k].cost!)}`),
    ...BALL_KINDS.filter((k) => C.balls[k].cost).map((k) => `${C.balls[k].name} ${num(C.balls[k].cost!)}`),
    ...PACK_KINDS.filter((k) => C.stash.packs[k].cost).map((k) => `${C.stash.packs[k].name} ${num(C.stash.packs[k].cost!)}`),
  ];
  const mark = C.marks.standard;
  const paints = Object.values(C.wardrobe.paints);
  const trade = C.stash.trade;
  const sources: [string, string][] = [
    ['boards', `**Every board survived** — ${pay.board} scrap as it clears; ${tierPays}; +${pct(C.dread.pay)} a Dread rung`],
    ['dawn', `**Dawn** — +${pay.dawn}, and the whole night banks; a walk's legs pay +${pct(C.stash.walk.bonus)}`],
    ['hard', `**The hard road** — +${C.night.hardRoad.scrap} for clearing it`],
    ['choices', `**Choices on the road** — skip a perk +${pay.skip}; a find you already own +${pay.duplicate}`],
    ['contracts', `**Contracts** — ${contracts.length} of them, ${num(contracts.reduce((a, r) => a + r.pay, 0))} scrap in all`],
    ['dailies', `**Dailies** — ${C.daily.pick} a day from a pool of ${dailies.length}; a streak pays up to ${C.daily.bonusCap} days' worth`],
    ['repeat', `**A night already beaten** — pays at ${pct(pay.repeat)}`],
  ];
  const sinks: [string, string][] = [
    ['rows', `**Rows** — priced at ${C.economy.bands.map(num).join(' · ')}: ${priced.join(', ')}`],
    ['balls', `**Balls for the bag** — ${Math.min(...ballPrices)}–${Math.max(...ballPrices)} a ball, bought into the bag; one is gone when it is lost; a new row brings ${C.stash.starter}`],
    ['marks', `**Marks** — two per ball and shield, ${num(mark[0].cost)} and ${num(mark[1].cost)}, after ${mark[0].boards} and ${mark[1].boards} boards on it`],
    ['replace', `**A lost shield** — replaced at ${pct(C.stash.replace)} of its price`],
    ['people', `**People** — a recruit ${KINDS.map((k) => `${C.people.kinds[k].price}`).join(' · ')} by kind; bunks past ${C.people.bunks[0]} at ${C.people.bunkPrice.slice(1).map(num).join(' · ')}; a wound mended; a machine's rebuild`],
    ['looks', `**Paint** — ${paints.length} shield paints at ${paints[0].price}; never a number the game plays`],
    ['trader', `**The trader** — mid-night, out of the night's own scrap: balls, ${trade.pips.n} pips for ${trade.pips.price}, a drop for ${trade.drop}`],
  ];
  const srcW = 560;
  sources.forEach(([id, md], i) => text(`scrap-in-${id}`, PAD, y + i * 110, srcW, md, undefined, 90));
  const hubX = PAD + srcW + 220;
  const hubY = y + ((sources.length - 1) * 110) / 2 - 90;
  text('scrap-hub', hubX, hubY, 420, [
    '## Scrap', 'The one currency. It buys progression in the story and never on a ranked board: the Lodge is played on the day’s kit.',
    '', `A night that ends early banks ${pct(C.stash.fallen.keep)}; the rest rides with the fallen.`,
  ].join('\n'), HUE.scrap, 270);
  const sinkX = hubX + 420 + 220;
  sinks.forEach(([id, md], i) => text(`scrap-out-${id}`, sinkX, y + i * 128, srcW + 60, md, undefined, 108));
  for (const [id] of sources) edge(`scrap-in-${id}`, 'right', 'scrap-hub', 'left', undefined, HUE.scrap);
  for (const [id] of sinks) edge('scrap-hub', 'right', `scrap-out-${id}`, 'left', undefined, HUE.scrap);
  const stashX = sinkX + srcW + 60 + 80;
  text('scrap-stash', stashX, y, WIDTH - stashX - PAD, [
    '### The stash',
    'Every ball but the Standard is a count you own. A survivor carries some in their bag beside the ball the night opens with. A ball is spent when a rally is lost with it in play, never by being played; the next is another of its kind, then the next in the bag, then the Standard, which is free and never runs out.',
    '', 'An empty find is a cache of balls. The stash is settled only when the night banks.',
  ].join('\n'), HUE.kit);
  wrap('g-scrap', 'Scrap — where it comes from and where it goes', HUE.scrap, 'scrap-');
  y = Math.max(...cards.filter((c) => c.id.startsWith('scrap-')).map((c) => c.y + c.height)) + 120;

  // ── getting further, and stronger ───────────────────────────────────────
  const perksBy = (tier: string): string => PERK_IDS.filter((id) => C.perks[id].tier === tier)
    .map((id) => (C.perks[id].ball ? `${C.perks[id].name} (${C.balls[C.perks[id].ball!].name})` : C.perks[id].name)).join(', ');
  const groupsOf: Record<string, number> = {};
  for (const c of contracts) groupsOf[c.group] = (groupsOf[c.group] ?? 0) + 1;
  const growth: [string, string][] = [
    ['unlocks', ['### What opens what', `**${C.scenes.street.name}** is open from the start, and **${C.scenes.illuminati.name}** is free.`, `Beating a place on Easy opens the next place and that place's Medium; Medium opens Hard; Hard opens Dread. Never bought with scrap.`, '', `A row is earned three ways: a **feat** (a count the game already keeps), a **find** on the road, or a **price**.`].join('\n')],
    ['perks', ['### Perks — for one night', `A board that pays a perk offers ${C.night.draft} to take one; they last until dawn.`, '', `**Common:** ${perksBy('common')}`, '', `**Scarce:** ${perksBy('scarce')}`, '', `**Prized:** ${perksBy('prized')}`, '', 'A perk for one ball is dealt only while that ball is carried.'].join('\n')],
    ['marks', ['### Marks — for good', 'Two upgrades on every ball and shield, bought in order once the row has cleared enough boards on it. Each deepens what the row is for (the Frost chills longer, the Arc hops further) and never adds a flat stat.'].join('\n')],
    ['contracts', ['### Contracts and dailies', `${contracts.length} contracts in ${Object.keys(groupsOf).length} groups — ${Object.entries(groupsOf).map(([g, n]) => `${g} ${n}`).join(', ')} — each shown once the one before it is paid.`, '', `${C.daily.pick} dailies a day, the same three for everyone, gone at midnight.`].join('\n')],
    ['free', ['### Free, with one purchase', `The free game is ${C.economy.free.map((k) => C.scenes[k].name).join(' and ')}. The full game is the other places at every difficulty, the Camp's buying, the contracts and the dailies. On the web, everything is open.`].join('\n')],
  ];
  const gw = (WIDTH - 2 * PAD - 4 * GAP * 2) / 5;
  const gh = Math.max(...growth.map(([, md]) => fit(md, gw)));
  growth.forEach(([id, md], i) => text(`grow-${id}`, PAD + i * (gw + 2 * GAP), y, gw, md, undefined, gh));
  wrap('g-grow', 'Getting further, and stronger', HUE.growth, 'grow-');

  return { nodes: [...groups, ...cards], edges };
}

/** the canvas as it is written to disk */
export function overviewCanvas(): string {
  return canvasJson(overview());
}

/** A canvas as Obsidian writes one — tab-indented, a card a line, geometry
 *  in whole units, the groups first and the largest first (so a smaller one
 *  draws over a larger), no newline at the end — so opening it in Obsidian
 *  and letting it save changes nothing. Every generated canvas is written so. */
export function canvasJson(doc: { nodes: object[]; edges: object[] }): string {
  const whole = (o: object): object => Object.fromEntries(Object.entries(o).map(([k, v]) =>
    [k, typeof v === 'number' && (k === 'x' || k === 'y' || k === 'width' || k === 'height') ? Math.round(v) : v]));
  const list = (xs: object[]): string => xs.map((x) => `\t\t${JSON.stringify(whole(x))}`).join(',\n');
  type Box = { type?: string; width?: number; height?: number };
  const area = (n: Box): number => (n.width ?? 0) * (n.height ?? 0);
  const groups = (doc.nodes as Box[]).filter((n) => n.type === 'group').sort((a, b) => area(b) - area(a));
  const nodes = [...groups, ...(doc.nodes as Box[]).filter((n) => n.type !== 'group')];
  return `{\n\t"nodes":[\n${list(nodes)}\n\t],\n\t"edges":[\n${list(doc.edges)}\n\t]\n}`;
}
