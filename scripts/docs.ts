// THE DOCS' CHECKER, AND THE GENERATED CANVASES (docs/Home.md has the rules).
//
//   node scripts/docs.ts                 check the vault; exit 1 on any problem
//   node scripts/docs.ts --verify <note|folder …>
//                                        re-sign notes after reading them: their
//                                        fingerprint is taken and `updated` set
//   node scripts/docs.ts --canvas        redraw docs/canvases/{game,modules}.canvas
//   node scripts/docs.ts --hook          a Stop hook for a coding agent's session:
//                                        silent unless this change broke the docs
//
// A system, screen or instrument note carries `verified:`, the fingerprint of
// the code its `source:` names with the comments stripped. When that code
// changes the check fails until someone reads the note, fixes what is false
// and verifies it. Frontmatter is read as the small YAML the templates use.

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { codeOf, commentsOf, fingerprint, testTitles } from './fingerprint.ts';
import { canvasJson, overviewCanvas } from './overview.ts';

const ROOT = resolve(import.meta.dirname, '..');
const DOCS = join(ROOT, 'docs');
const args = process.argv.slice(2);

type Kind = 'map' | 'system' | 'decision' | 'screen' | 'instrument' | 'measurement' | 'log' | 'template';
const KINDS: Kind[] = ['map', 'system', 'decision', 'screen', 'instrument', 'measurement', 'log', 'template'];
/** lines a note of each kind may run to before it is two notes */
const CAP: Record<Kind, number> = { map: 200, system: 300, decision: 60, screen: 120, instrument: 100, measurement: 400, log: 200, template: 60 };
/** the kinds that must say which code they describe */
const NEEDS_SOURCE: Kind[] = ['system', 'screen', 'instrument', 'measurement'];
/** the kinds that say what IS: they are verified against their code, and carry no dates */
const PRESENT: Kind[] = ['system', 'screen', 'instrument'];
const CLAUDE_CAP = 400;
const DATE = /\b20\d\d-\d\d-\d\d\b/;
/** code folders the no-history rule reads, and what it skips in them */
const CODE_DIRS = ['src', 'scripts', 'test', 'api', 'redirect'];
const GENERATED = new Set(['src/ui/kit/wordmark.ts']);

interface Note { file: string; rel: string; kind: Kind; front: Record<string, string | string[]>; body: string; lines: number }

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (name.endsWith('.md')) out.push(p);
  }
  return out;
}

/** the small YAML the templates use: `key: value`, and `key:` over `- item` lines */
function frontmatter(text: string): { front: Record<string, string | string[]>; body: string } | null {
  if (!text.startsWith('---\n')) return null;
  const end = text.indexOf('\n---', 4);
  if (end < 0) return null;
  const front: Record<string, string | string[]> = {};
  let list: string | null = null;
  for (const raw of text.slice(4, end).split('\n')) {
    const item = raw.match(/^\s+-\s*(.*)$/);
    if (item && list) { (front[list] as string[]).push(item[1].trim().replace(/^['"]|['"]$/g, '')); continue; }
    const kv = raw.match(/^([A-Za-z_-]+):\s*(.*)$/);
    if (!kv) continue;
    const [, key, value] = kv;
    if (value === '') { front[key] = []; list = key; } else { front[key] = value.trim().replace(/^['"]|['"]$/g, ''); list = null; }
  }
  return { front, body: text.slice(end + 4) };
}

function read(file: string): Note | null {
  const text = readFileSync(file, 'utf8');
  const fm = frontmatter(text);
  if (!fm) return null;
  const kind = fm.front.kind as Kind;
  return { file, rel: relative(ROOT, file), kind, front: fm.front, body: fm.body, lines: text.split('\n').length };
}

const sourcesOf = (note: Note): string[] => (Array.isArray(note.front.source) ? note.front.source.filter(Boolean) : []);

/** a body with its code and its links taken out — a link to a dated log is a
 *  pointer to history, not a claim — leaving what a reader reads as prose */
const prose = (body: string): string => body.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '').replace(/\[[^\]]*\]\([^)]*\)/g, '');

/** every relative markdown link in a body, resolved against the file */
function links(note: { file: string; body: string }): { target: string; text: string }[] {
  const out: { target: string; text: string }[] = [];
  const re = /\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  // a link quoted as an example, in a code span or a fenced block, is not a link
  const text = note.body.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const target = m[2];
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    out.push({ target: resolve(dirname(note.file), target.split('#')[0]), text: m[1] });
  }
  return out;
}

/** every `path#name` a present-tense note cites: the boundaries of a fingerprint */
let citedNames: Set<string> | null = null;
function cited(): Set<string> {
  if (!citedNames) {
    citedNames = new Set();
    for (const file of walk(DOCS)) {
      const note = read(file);
      if (note && PRESENT.includes(note.kind)) for (const s of sourcesOf(note)) if (s.includes('#')) citedNames.add(s);
    }
  }
  return citedNames;
}

/** a note's fingerprint, or why it cannot be taken */
function printOf(note: Note): { print?: string; error?: string } {
  try { return { print: fingerprint(ROOT, sourcesOf(note), cited()) }; } catch (e) { return { error: (e as Error).message }; }
}

function codeFiles(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (!['node_modules', 'art', 'music', 'migrations'].includes(name)) codeFiles(p, out); continue; }
    if (/\.(ts|mjs|js|css|html)$/.test(name) && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

function audit(): { fails: string[]; notes: number } {
  const files = walk(DOCS).filter((f) => !f.includes(`${sep}templates${sep}`));
  const fails: string[] = [];
  let notes = 0;
  const screens: string[] = [];
  for (const file of files) {
    const note = read(file);
    const rel = relative(ROOT, file);
    if (!note) { fails.push(`${rel}: no frontmatter`); continue; }
    notes++;
    if (note.kind === 'screen') screens.push(relative(DOCS, file).split(sep).join('/'));
    if (!KINDS.includes(note.kind)) fails.push(`${rel}: kind "${String(note.kind)}" is not one of ${KINDS.join(', ')}`);
    for (const key of ['title', 'status', 'updated']) if (!note.front[key]) fails.push(`${rel}: no ${key}`);
    const updated = String(note.front.updated ?? '');
    if (updated && !/^\d{4}-\d{2}-\d{2}$/.test(updated)) fails.push(`${rel}: updated "${updated}" is not YYYY-MM-DD`);
    const source = sourcesOf(note);
    if (NEEDS_SOURCE.includes(note.kind) && source.length === 0) fails.push(`${rel}: a ${note.kind} note names the code it describes (source:)`);
    for (const s of source) { try { codeOf(ROOT, s); } catch (e) { fails.push(`${rel}: ${(e as Error).message}`); } }
    const cap = CAP[note.kind] ?? 300;
    if (note.lines > cap) fails.push(`${rel}: ${note.lines} lines, over the ${note.kind} cap of ${cap} — split it`);
    for (const l of links(note)) if (!existsSync(l.target)) fails.push(`${rel}: dead link [${l.text}](${relative(ROOT, l.target)})`);
    if (note.kind === 'decision') {
      const st = String(note.front.status);
      if (!['accepted', 'superseded', 'rejected'].includes(st)) fails.push(`${rel}: a decision's status is accepted, superseded or rejected`);
      if (st === 'superseded' && !note.front['superseded-by']) fails.push(`${rel}: superseded by what?`);
    }
    if (PRESENT.includes(note.kind)) {
      // what IS, verified against the code it describes, and never its history
      const { print, error } = printOf(note);
      const signed = typeof note.front.verified === 'string' ? note.front.verified : '';
      if (!error && print !== signed) {
        fails.push(signed
          ? `${rel}: its code changed (${source.join(', ')}) — read the note, fix what is false, then \`node scripts/docs.ts --verify ${rel}\``
          : `${rel}: not verified — read it against its code, then \`node scripts/docs.ts --verify ${rel}\``);
      }
      const date = prose(note.body).match(DATE);
      if (date) fails.push(`${rel}: a date in a note that says what is (${date[0]}) — history belongs in docs/log/`);
    }
  }
  // the canvases: every link in a text card resolves from the canvas's folder
  const canvasDir = join(DOCS, 'canvases');
  if (existsSync(canvasDir)) {
    for (const name of readdirSync(canvasDir).filter((n) => n.endsWith('.canvas'))) {
      const file = join(canvasDir, name);
      const rel = relative(ROOT, file);
      let doc: { nodes?: { type?: string; text?: string; file?: string }[] };
      try { doc = JSON.parse(readFileSync(file, 'utf8')); } catch { fails.push(`${rel}: not JSON`); continue; }
      for (const n of doc.nodes ?? []) {
        if (n.type === 'file' && n.file && !existsSync(join(ROOT, n.file))) fails.push(`${rel}: file card ${n.file} does not exist`);
        if (n.type === 'text' && n.text) for (const l of links({ file, body: n.text })) if (!existsSync(l.target)) fails.push(`${rel}: dead link [${l.text}](${relative(ROOT, l.target)})`);
      }
    }
    // the screen flow is drawn by hand, so a screen is checked onto it
    const flow = join(canvasDir, 'screen-flow.canvas');
    if (existsSync(flow)) {
      const text = readFileSync(flow, 'utf8');
      for (const s of screens) if (!text.includes(`../${s}`)) fails.push(`docs/canvases/screen-flow.canvas: no card links ${s} — draw where it opens from`);
    }
  }
  // the constitution and the readme: links and the cap, no frontmatter
  for (const [name, cap] of [['CLAUDE.md', CLAUDE_CAP], ['README.md', Infinity], ['ASSETS.md', Infinity]] as const) {
    const file = join(ROOT, name);
    if (!existsSync(file)) continue;
    const body = readFileSync(file, 'utf8');
    const n = body.split('\n').length;
    if (n > cap) fails.push(`${name}: ${n} lines, over its cap of ${cap}`);
    for (const l of links({ file, body })) if (!existsSync(l.target)) fails.push(`${name}: dead link [${l.text}](${relative(ROOT, l.target)})`);
  }
  // the generated canvases say what the code and the tables say
  for (const [rel, make] of CANVASES) {
    const file = join(ROOT, rel);
    let stale = !existsSync(file);
    if (!stale) { try { stale = content(readFileSync(file, 'utf8')) !== content(make()); } catch { stale = true; } }
    if (stale) fails.push(`${rel}: out of date with the code — run \`npm run docs:canvas\``);
  }
  // the code: a comment that names a note names one that exists, and no
  // comment or test title carries a date — history is the log's and git's
  const cited = new Map<string, string>();
  for (const dir of CODE_DIRS) {
    for (const path of codeFiles(join(ROOT, dir))) {
      const rel = relative(ROOT, path).split(sep).join('/');
      for (const m of readFileSync(path, 'utf8').matchAll(/docs\/[a-z0-9/_.-]+\.md/g)) if (!cited.has(m[0])) cited.set(m[0], rel);
      if (GENERATED.has(rel)) continue;
      for (const c of commentsOf(ROOT, rel)) {
        const d = c.text.match(DATE);
        if (d) fails.push(`${rel}:${c.line}: a date in a comment (${d[0]}) — say why, not when; the history is the log's`);
      }
      if (rel.startsWith('test/') && rel.endsWith('.ts')) {
        for (const t of testTitles(ROOT, rel)) if (DATE.test(t.text)) fails.push(`${rel}:${t.line}: a date in a test title — name what it holds`);
      }
    }
  }
  for (const [note, by] of cited) if (!existsSync(join(ROOT, note))) fails.push(`${by}: cites ${note}, which does not exist`);
  return { fails, notes };
}

function check(): number {
  const { fails, notes } = audit();
  for (const f of fails) console.log(`\x1b[31mFAIL\x1b[0m  ${f}`);
  console.log(fails.length ? `\n\x1b[31m${fails.length} problems in ${notes} notes.\x1b[0m` : `\n\x1b[32m${notes} notes, every link live, every source real, every note verified.\x1b[0m`);
  return fails.length ? 1 : 0;
}

/** sign each present-tense note named (or in a folder named) against its code as it stands */
function verify(targets: string[]): number {
  if (!targets.length) { console.log('usage: node scripts/docs.ts --verify <note|folder …> — only notes you have read'); return 1; }
  const d = new Date();
  const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  let bad = 0;
  for (const t of targets) {
    const path = resolve(ROOT, t);
    const list = existsSync(path) && statSync(path).isDirectory() ? walk(path) : [path];
    for (const file of list) {
      const note = existsSync(file) ? read(file) : null;
      if (!note || !PRESENT.includes(note.kind)) continue;
      const { print, error } = printOf(note);
      if (error || !print) { console.log(`\x1b[31mnot verified\x1b[0m  ${note.rel}: ${error}`); bad++; continue; }
      let text = readFileSync(file, 'utf8');
      const end = text.indexOf('\n---', 4);
      let front = text.slice(0, end);
      front = /\nverified:.*/.test(front) ? front.replace(/\nverified:.*/, `\nverified: ${print}`) : front.replace(/\nupdated:.*/, (m) => `${m}\nverified: ${print}`);
      front = front.replace(/\nupdated:.*/, `\nupdated: ${today}`);
      text = front + text.slice(end);
      writeFileSync(file, text);
      console.log(`verified  ${note.rel}  ${print}`);
    }
  }
  return bad ? 1 : 0;
}

/** the Stop hook: when this working tree touches code or docs and the vault
 *  no longer checks, hand the problems back to the agent before it stops */
function hook(): number {
  let input = '';
  if (!process.stdin.isTTY) { try { input = readFileSync(0, 'utf8'); } catch { /* no input */ } }
  try { if ((JSON.parse(input || '{}') as { stop_hook_active?: boolean }).stop_hook_active) return 0; } catch { /* not JSON */ }
  let dirty = '';
  try { dirty = execFileSync('git', ['status', '--porcelain', '--', ...CODE_DIRS, 'docs', 'CLAUDE.md', 'README.md', 'ASSETS.md'], { cwd: ROOT, encoding: 'utf8' }); } catch { return 0; }
  if (!dirty.trim()) return 0;
  const { fails } = audit();
  if (!fails.length) return 0;
  process.stderr.write(`The docs checker found ${fails.length} problem(s) in this change. Fix them before you finish (CLAUDE.md, "Docs are part of a change"):\n${fails.map((f) => `  - ${f}`).join('\n')}\n`);
  return 2;
}

// ── the module canvas ────────────────────────────────────────────────────

/** a source folder as the canvas draws it: where it sits, and which system
 *  note it opens. The layers are the game's own: config feeds the sim and
 *  the meta, which feed the renderer and the sound, which the shell and
 *  the app assemble. A folder not named here is drawn in the last row. */
const MODULES: { dir: string; note?: string; row: number }[] = [
  { dir: 'src/config', note: 'docs/systems/sim.md', row: 0 },
  { dir: 'src/sim', note: 'docs/systems/sim.md', row: 1 },
  { dir: 'src/meta', note: 'docs/systems/run.md', row: 1 },
  { dir: 'src/render', note: 'docs/systems/render-stage-and-camera.md', row: 2 },
  { dir: 'src/render/set', note: 'docs/systems/render-set.md', row: 2 },
  { dir: 'src/audio', note: 'docs/systems/audio.md', row: 2 },
  { dir: 'src/studio', note: 'docs/systems/studio-and-art.md', row: 2 },
  { dir: 'src/ui/kit', note: 'docs/systems/shell-and-kit.md', row: 3 },
  { dir: 'src/ui', note: 'docs/systems/shell-and-kit.md', row: 3 },
  { dir: 'src/ui/screens', note: 'docs/screens', row: 3 },
  { dir: 'src/app', note: 'docs/systems/params-and-dev.md', row: 4 },
  { dir: 'src/input', note: 'docs/systems/sim.md', row: 4 },
  { dir: 'api', note: 'docs/systems/standings.md', row: 4 },
];

/** files that live in `src/` itself, by the layer they belong to */
const LOOSE: Record<string, string> = { 'src/config.ts': 'src/config', 'src/math.ts': 'src/config', 'src/main.ts': 'src/app' };

function moduleOf(file: string): string {
  const rel = relative(ROOT, file).split(sep).join('/').replace(/(\.ts)?$/, '.ts');
  if (LOOSE[rel]) return LOOSE[rel];
  const dir = dirname(rel);
  // the deepest named folder wins, so src/ui/kit is not src/ui
  const named = MODULES.map((m) => m.dir).filter((d) => dir === d || dir.startsWith(`${d}/`)).sort((a, b) => b.length - a.length);
  return named[0] ?? dir;
}

function moduleCanvas(): string {
  const files = [...walkTs(join(ROOT, 'src')), ...walkTs(join(ROOT, 'api'))];
  const edges = new Map<string, number>();
  const sizes = new Map<string, number>();
  for (const file of files) {
    const from = moduleOf(file);
    sizes.set(from, (sizes.get(from) ?? 0) + 1);
    const text = readFileSync(file, 'utf8');
    const re = /from\s+'(\.[^']*)'|import\s+'(\.[^']*)'/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const target = resolve(dirname(file), m[1] ?? m[2]);
      const to = moduleOf(target);
      // everything reads the tables; the config card says so instead
      if (to === from || to === 'src/config') continue;
      const key = `${from}→${to}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }
  }
  const W = 300;
  const H = 150;
  const rows = new Map<number, string[]>();
  const known = new Set<string>();
  for (const m of MODULES) { known.add(m.dir); if (sizes.has(m.dir)) rows.set(m.row, [...(rows.get(m.row) ?? []), m.dir]); }
  for (const dir of sizes.keys()) if (!known.has(dir)) rows.set(5, [...(rows.get(5) ?? []), dir]);
  const nodes: object[] = [];
  const pos = new Map<string, { x: number; y: number }>();
  for (const [row, dirs] of [...rows.entries()].sort((a, b) => a[0] - b[0])) {
    dirs.forEach((dir, i) => {
      const x = i * (W + 60) - ((dirs.length - 1) * (W + 60)) / 2;
      const y = row * (H + 120);
      pos.set(dir, { x, y });
      const note = MODULES.find((m) => m.dir === dir)?.note;
      const link = note ? `\n\n[${note.replace('docs/', '')}](../../${note})` : '';
      const reads = [...edges.keys()].filter((k) => k.startsWith(`${dir}→`)).map((k) => k.split('→')[1].replace(/^src\//, '')).sort();
      const says = dir === 'src/config' ? 'the tables, and `math.ts` — read by every module' : reads.length ? `reads ${reads.join(', ')}` : 'reads only the tables';
      nodes.push({ id: dir, type: 'text', x, y, width: W, height: H, text: `**${dir}/**\n${says}${link}` });
    });
  }
  const out = {
    nodes,
    // the layers read downward (a row reads the rows above it) and a row's
    // folders read each other; only an import that reaches UP a layer is drawn
    edges: [...edges.keys()].filter((k) => k.split('→').every((d) => pos.has(d))).filter((k) => {
      const [from, to] = k.split('→');
      return pos.get(to)!.y > pos.get(from)!.y;
    }).sort().map((key) => {
      const [from, to] = key.split('→');
      return { id: key, fromNode: from, toNode: to, fromSide: 'bottom', toSide: 'top', color: '1', label: 'reads up' };
    }),
  };
  return canvasJson(out);
}

/** the generated canvases, by the file each is written to */
const CANVASES: [string, () => string][] = [
  ['docs/canvases/modules.canvas', moduleCanvas],
  ['docs/canvases/game.canvas', overviewCanvas],
];

function canvas(): void {
  for (const [rel, make] of CANVASES) {
    writeFileSync(join(ROOT, rel), make());
    console.log(`wrote ${rel}`);
  }
}

/** a canvas's words and wiring, without its geometry: moving a card in
 *  Obsidian is not a change, a card whose text no longer matches is */
function content(json: string): string {
  const d = JSON.parse(json) as { nodes?: Record<string, unknown>[]; edges?: Record<string, unknown>[] };
  const nodes = (d.nodes ?? []).map((n) => [n.id, n.type, n.text ?? '', n.file ?? '', n.label ?? ''].join('\u0001')).sort();
  const links = (d.edges ?? []).map((e) => [e.fromNode, e.toNode, e.label ?? ''].join('\u0001')).sort();
  return JSON.stringify([nodes, links]);
}

function walkTs(dir: string, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== 'node_modules') walkTs(p, out); }
    else if (name.endsWith('.ts') && !name.endsWith('.d.ts')) out.push(p);
  }
  return out;
}

if (args.includes('--canvas')) canvas();
else if (args.includes('--verify')) process.exitCode = verify(args.filter((a) => a !== '--verify'));
else if (args.includes('--hook')) process.exitCode = hook();
else process.exitCode = check();
