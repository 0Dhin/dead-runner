// What the docs checker reads of the code: a note's fingerprint (the code it
// describes, comments stripped, so a comment edit never makes a note stale),
// and the comments and test titles the no-history rule reads.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import ts from 'typescript';

const printer = ts.createPrinter({ removeComments: true });
const files = new Map<string, ts.SourceFile>();

const isScript = (file: string): boolean => /\.(ts|mts|js|mjs|cjs)$/.test(file);

function parse(root: string, file: string): ts.SourceFile {
  let sf = files.get(file);
  if (!sf) {
    const kind = /\.(js|mjs|cjs)$/.test(file) ? ts.ScriptKind.JS : ts.ScriptKind.TS;
    sf = ts.createSourceFile(file, readFileSync(join(root, file), 'utf8'), ts.ScriptTarget.Latest, true, kind);
    files.set(file, sf);
  }
  return sf;
}

/** a file's top-level declarations, by name */
function declarations(sf: ts.SourceFile): Map<string, ts.Statement> {
  const out = new Map<string, ts.Statement>();
  for (const s of sf.statements) {
    if ((ts.isFunctionDeclaration(s) || ts.isClassDeclaration(s) || ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s) || ts.isEnumDeclaration(s)) && s.name) out.set(s.name.text, s);
    else if (ts.isVariableStatement(s)) for (const d of s.declarationList.declarations) if (ts.isIdentifier(d.name)) out.set(d.name.text, s);
  }
  return out;
}

/** a declaration, and every top-level declaration of its file it reaches:
 *  a page cited by name brings the helpers it is built from, but not another
 *  page some other note cites by name (`stops`) — linking to a page is not
 *  being it */
function reach(decls: Map<string, ts.Statement>, start: ts.Node, skip: ts.Statement | undefined, stops: Set<string>): ts.Node[] {
  const seen = new Set<ts.Node>([start]);
  const queue: ts.Node[] = [start];
  const visit = (n: ts.Node): void => {
    if (ts.isIdentifier(n) && !stops.has(n.text)) {
      const d = decls.get(n.text);
      if (d && d !== skip && !seen.has(d)) { seen.add(d); queue.push(d); }
    }
    ts.forEachChild(n, visit);
  };
  while (queue.length) visit(queue.pop()!);
  return [...seen].sort((a, b) => a.pos - b.pos);
}

/** the code a source entry names, comments and layout stripped: `path`, or
 *  `path#name` for one top-level declaration, or `path#Class.member`.
 *  `cited` is every `path#name` any note names: each is a boundary. */
export function codeOf(root: string, entry: string, cited: Set<string> = new Set()): string {
  const [file, name] = entry.split('#');
  if (!existsSync(join(root, file))) throw new Error(`source ${file} does not exist`);
  const flat = (s: string): string => s.replace(/\s+/g, ' ').trim();
  if (!isScript(file)) {
    if (name) throw new Error(`source ${entry}: only a script can be cited by name`);
    const text = readFileSync(join(root, file), 'utf8');
    return flat(/\.(css|html)$/.test(file) ? text.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '') : text);
  }
  const sf = parse(root, file);
  if (!name) return flat(printer.printFile(sf));
  const decls = declarations(sf);
  const [top, member] = name.split('.');
  const owner = decls.get(top);
  if (!owner) throw new Error(`source ${entry}: ${file} declares no ${top}`);
  let start: ts.Node = owner;
  if (member) {
    const found = ts.isClassDeclaration(owner) ? owner.members.find((m) => m.name && ts.isIdentifier(m.name) && m.name.text === member) : undefined;
    if (!found) throw new Error(`source ${entry}: ${top} has no member ${member}`);
    start = found;
  }
  const stops = new Set([...cited].filter((c) => c.startsWith(`${file}#`) && c !== `${file}#${top}`).map((c) => c.split('#')[1].split('.')[0]));
  return reach(decls, start, member ? owner : undefined, stops).map((n) => flat(printer.printNode(ts.EmitHint.Unspecified, n, sf))).join(' ');
}

/** a note's fingerprint: its source list and the code each names */
export function fingerprint(root: string, sources: string[], cited: Set<string> = new Set()): string {
  const h = createHash('sha1');
  for (const s of sources) h.update(`${s}\n${codeOf(root, s, cited)}\n\0`);
  return h.digest('hex').slice(0, 10);
}

/** every comment in a code file, with the line it starts on */
export function commentsOf(root: string, file: string): { line: number; text: string }[] {
  const text = readFileSync(join(root, file), 'utf8');
  const lineOf = (pos: number): number => text.slice(0, pos).split('\n').length;
  if (!isScript(file)) return [...text.matchAll(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g)].map((m) => ({ line: lineOf(m.index), text: m[0] }));
  const sf = parse(root, file);
  const seen = new Map<number, string>();
  const take = (ranges: ts.CommentRange[] | undefined): void => { for (const r of ranges ?? []) seen.set(r.pos, text.slice(r.pos, r.end)); };
  const visit = (n: ts.Node): void => {
    take(ts.getLeadingCommentRanges(text, n.pos));
    take(ts.getTrailingCommentRanges(text, n.end));
    ts.forEachChild(n, visit);
  };
  visit(sf);
  take(ts.getLeadingCommentRanges(text, sf.endOfFileToken.pos));
  return [...seen].sort((a, b) => a[0] - b[0]).map(([pos, t]) => ({ line: lineOf(pos), text: t }));
}

/** the titles a test file gives its `describe`s and `it`s */
export function testTitles(root: string, file: string): { line: number; text: string }[] {
  const sf = parse(root, file);
  const out: { line: number; text: string }[] = [];
  const visit = (n: ts.Node): void => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && ['describe', 'it', 'test'].includes(n.expression.text)) {
      const first = n.arguments[0];
      if (first && (ts.isStringLiteral(first) || ts.isNoSubstitutionTemplateLiteral(first))) out.push({ line: sf.getLineAndCharacterOfPosition(first.pos).line + 1, text: first.text });
    }
    ts.forEachChild(n, visit);
  };
  visit(sf);
  return out;
}
