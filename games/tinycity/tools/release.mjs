#!/usr/bin/env node
// Make a TinyCity version. From games/tinycity:  node tools/release.mjs [--push] [--yes]
//
// Prints "Step n/5" (6 with --push) as each step starts; on a terminal the heavy
// tests and previews also show a live line with their progress and the time since
// the start (tools/lib/progress.mjs).
//   1. Checks: on main, no uncommitted changes under games/tinycity, the last tag
//      exists, and CHANGELOG.md has something under "Unreleased". Shows the commits
//      since the last version next to "Unreleased" and asks y/n (--yes skips it),
//      so the changelog can be checked before the wait.
//   2–4. node tools/test.mjs heavy, node tools/previews.mjs, node tools/catalog.mjs;
//      stops at the first failure.
//   5. Bumps src/version.js, turns "Unreleased" into the new version, commits
//      "tinycity: vN" (only its own paths, so other agents' staged work is left
//      alone) and tags tinycity-vN.
//   6. --push: git push origin main --tags.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline/promises';
import { ROOT } from './lib/kinds.mjs';
import { clock } from './lib/progress.mjs';

const args = process.argv.slice(2);
const push = args.includes('--push'), yes = args.includes('--yes');
const unknown = args.filter((a) => !['--push', '--yes'].includes(a));
if (unknown.length) die(`unknown option ${unknown.join(' ')}. Usage: node tools/release.mjs [--push] [--yes]`);

process.chdir(ROOT);
const T0 = Date.now(), STEPS = push ? 6 : 5;
let n = 0;
const stepLine = (label) => console.log(`\nStep ${++n}/${STEPS}: ${label} (${clock(Date.now() - T0)})`);
const git = (...a) => execFileSync('git', a, { encoding: 'utf8' }).trim();
function die(msg) { console.error(`release: ${msg}`); process.exit(1); }
function run(label, short, file, ...a) {
  stepLine(label);
  const env = { ...process.env, TINYCITY_STEP: `${n}/${STEPS} ${short}`, TINYCITY_T0: String(T0) };
  const r = spawnSync(process.execPath, [file, ...a], { stdio: 'inherit', env });
  if (r.status !== 0) die(`${label} failed. Nothing was committed; undo generated files with: git checkout -- CATALOG.md previews && git clean -fd previews`);
}

// ---- 1. checks
stepLine('checks and the changelog');
if (git('rev-parse', '--abbrev-ref', 'HEAD') !== 'main') die('not on main');
if (git('status', '--porcelain', '--', '.')) die('uncommitted changes under games/tinycity: commit or stash them first');

const VERSION_FILE = 'src/version.js', CHANGELOG = 'CHANGELOG.md';
const versionSrc = readFileSync(VERSION_FILE, 'utf8');
const v = +(versionSrc.match(/VERSION = 'v(\d+)'/) || die(`no VERSION in ${VERSION_FILE}`))[1];
const prev = `tinycity-v${v}`, next = `tinycity-v${v + 1}`;
if (!git('tag', '-l', prev)) die(`tag ${prev} not found (src/version.js says v${v})`);
if (git('tag', '-l', next)) die(`tag ${next} already exists`);

const log = readFileSync(CHANGELOG, 'utf8');
const head = log.match(/^## Unreleased.*$/m) || die(`no "## Unreleased" heading in ${CHANGELOG}`);
const bodyStart = head.index + head[0].length;
const rest = log.slice(bodyStart), nextHead = rest.search(/^## /m);
const body = (nextHead < 0 ? rest : rest.slice(0, nextHead)).trim();
if (!body || /^nothing yet\.?$/i.test(body)) die(`"Unreleased" in ${CHANGELOG} is empty: write the player-facing changes first`);

const commits = git('log', '--format=  %h %s', `${prev}..HEAD`, '--', '.');
if (!commits) die(`no commits under games/tinycity since ${prev}`);

// ---- 2. confirm
console.log(`Release v${v + 1} (last: v${v})${push ? ', then push' : ''}\n\nCommits since ${prev}:\n${commits}\n\nUnreleased in ${CHANGELOG}:\n\n${body}\n`);
if (!yes) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  const a = (await rl.question('Does the changelog cover these commits? Run tests and release [y/N] ')).trim().toLowerCase();
  rl.close();
  if (a !== 'y' && a !== 'yes') die('stopped, nothing changed');
}

// ---- 3. tests and generated files
run('running the heavy tests', 'heavy tests', 'tools/test.mjs', 'heavy');
run('drawing the previews', 'previews', 'tools/previews.mjs');
run('writing the catalogue', 'catalog', 'tools/catalog.mjs');

// ---- 4. bump, changelog, commit, tag
stepLine('version, changelog, commit and tag');
const date = new Date().toISOString().slice(0, 10);
writeFileSync(VERSION_FILE, versionSrc.replace(/VERSION = 'v\d+'/, `VERSION = 'v${v + 1}'`));
writeFileSync(CHANGELOG,
  log.slice(0, head.index) +
  `## Unreleased (becomes v${v + 2} at the next push)\n\nNothing yet.\n\n` +
  `## v${v + 1} — ${date}\n\n\`git log ${prev}..${next} -- games/tinycity\`` +
  log.slice(bodyStart));

const PATHS = [VERSION_FILE, CHANGELOG, 'CATALOG.md', 'previews'];
const stray = execFileSync('git', ['status', '--porcelain', '-z', '--', '.'], { encoding: 'utf8' }).split('\0').filter(Boolean)
  .map((l) => l.slice(3)).filter((p) => !PATHS.some((k) => p === `games/tinycity/${k}` || p.startsWith(`games/tinycity/${k}/`) || p === k || p.startsWith(`${k}/`)));
if (stray.length) die(`unexpected changes, not committing:\n  ${stray.join('\n  ')}`);

git('add', '-A', '--', ...PATHS);
const msg = `tinycity: v${v + 1}\n\nSee CHANGELOG.md.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n`;
execFileSync('git', ['commit', '-q', '-F', '-', '--', ...PATHS], { input: msg, stdio: ['pipe', 'inherit', 'inherit'] });
git('tag', next);
console.log(`Committed ${git('log', '-1', '--format=%h %s')}, tagged ${next}`);

// ---- 5. push
if (push) {
  stepLine('git push origin main --tags');
  const r = spawnSync('git', ['push', 'origin', 'main', '--tags'], { stdio: 'inherit' });
  if (r.status !== 0) die('push failed; the commit and tag are kept, push again with: git push origin main --tags');
} else console.log(`Push when ready: git push origin main --tags`);
console.log(`Done in ${clock(Date.now() - T0)}.`);
