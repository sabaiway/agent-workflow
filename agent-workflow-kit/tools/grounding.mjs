#!/usr/bin/env node
// grounding.mjs — the grounded-review facts assembler behind `/agent-workflow-kit grounding`
// (AD-038). An ungrounded agy review GUESSES (AD-028); the grounding CONTRACT is mechanized
// (`agy-review --facts @f`, AD-033) but population was a manual chore — this tool emits the two
// mechanical halves of a facts payload so assembly is a command, not hand-copying:
//
//   --constraints        slice the root AGENTS.md `## 🚫 Hard Constraints` section, verbatim
//                        (exactly-one-match — 0 or >1 headings is a loud STOP, never a guess);
//   --rules              append the effective code themes verbatim; never trim them.
//   --plan <path>        extract the plan's three canon sections, verbatim + whole — `## Goal and
//                        boundary`, `## Module ledger`, `## Verification` (the engine planning.md
//                        literal headings; each REQUIRED — a missing or DUPLICATE heading is a STOP).
//   --extra <text|@file> append orchestrator-supplied facts verbatim AFTER the mechanical halves
//                        (repeatable; @file reads are confined to the work tree + the system temp
//                        surface — the merge happens INSIDE the tool, corpus #88/#95).
//
// Byte budget: the output honors the same AGY_MAX_PROMPT_BYTES contract the agy wrapper enforces
// (default 120000; the override may only TIGHTEN — above the OS single-argv ceiling ~131000 is
// rejected, mirroring agy-review.sh), MINUS --reserve-bytes <n> — the artifact share the caller
// expects `agy-review` to add around these facts. Overflow is TRIMMED tail-first with a loud
// in-band marker + stderr report (never a silent cut).
//
// Catalog honesty: this is a WRITER — `--out <path>` writes a file. Invariant: `--out` accepts
// only system-temp destinations or a FRESH gitignored in-repo path and REFUSES a tracked/in-repo
// not-ignored path (a new untracked file would itself move the review fingerprint the facts are
// about to ground). stdout is the default. It never commits and never runs a subscription CLI.
//
// Dependency-free, Node >= 22. No side effects on import (the isDirectRun idiom).

import { readFileSync, writeFileSync, lstatSync, realpathSync } from 'node:fs';
import { resolve, join, relative, isAbsolute, dirname, basename, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { AGENTS_FILE, GIT_DIR } from '../references/scripts/shared/index.mjs';
import { isDirectRun } from './direct-run.mjs';
import { fail } from './orchestration-config.mjs';
import { readRegularFileNoFollow } from './fs-read-nofollow.mjs';
import { resolveGitLocation, stripGitLocationEnv } from './git-env.mjs';
// (f) --autonomy (AD-044 Plan 3): the effective per-project autonomy policy for the facts payload.
// READ core only — never autonomy-write.mjs (the import-split invariant).
import { AUTONOMY_REL, loadAutonomy, resolveAutonomy, isSparseSeedConfig } from './autonomy-config.mjs';
import { PLAN_HEADINGS } from './plan-shape.mjs';
import { CODE_THEMES, themePaths } from './project-rules/index.mjs';
const PLAN_EXECUTION = 'plan-execution';
const RULES_FLAG = '--rules';
const WORK_TREE_LOCATION = 'work-tree';
const NO_REPOSITORY_LOCATION = 'not-a-repository';

// The agy single-argv byte contract (mirrors agy-review.sh — the wrapper is the enforcement home).
export const DEFAULT_MAX_PROMPT_BYTES = 120000;
export const ARGV_HARD_MAX = 131000;

export const CONSTRAINTS_HEADING = /^## .*Hard Constraints$/;
export const PLAN_SECTIONS = PLAN_HEADINGS.slice(0, 3);

// ── pure section slicing (exactly-one-match; the inject-methodology discipline) ────────

// Slice ONE `## `-level section (its heading line through the line before the next `## ` heading),
// verbatim. `heading` is a string (trimmed-line equality) or a RegExp over the trimmed line.
// 0 matches → STOP; >1 matches → STOP (never guess which).
export const sliceSection = (text, heading, { label = 'document' } = {}) => {
  const lines = text.split('\n');
  const matchesAt = [];
  for (let i = 0; i < lines.length; i += 1) {
    const trimmed = lines[i].trim();
    if (typeof heading === 'string' ? trimmed === heading : heading.test(trimmed)) matchesAt.push(i);
  }
  const shown = typeof heading === 'string' ? heading : String(heading);
  if (matchesAt.length === 0) {
    throw fail(1, `${label}: required section "${shown}" not found — STOP (nothing sliced)`);
  }
  if (matchesAt.length > 1) {
    throw fail(1, `${label}: section "${shown}" appears ${matchesAt.length} times — must be exactly one; STOP (never guess which)`);
  }
  const start = matchesAt[0];
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^## /.test(lines[i])) {
      end = i;
      break;
    }
  }
  return lines.slice(start, end).join('\n').replace(/\n+$/, '\n');
};

// ── assembly ───────────────────────────────────────────────────────────────────────

export const assembleGrounding = ({ constraintsText = null, autonomyText = null, rulesText = null, planText = null, planLabel = 'plan', extraTexts = [] } = {}) => {
  const parts = [];
  if (constraintsText != null) {
    parts.push(sliceSection(constraintsText, CONSTRAINTS_HEADING, { label: 'AGENTS.md' }));
  }
  // The autonomy block is COMPUTED (resolveAutonomy over the policy file), not sliced — it rides
  // between the constraints and the plan sections: the natural read order (what always binds →
  // how autonomous this session is → what this plan decides).
  if (autonomyText != null) parts.push(autonomyText);
  if (rulesText != null) parts.push(rulesText);
  if (planText != null) {
    for (const heading of PLAN_SECTIONS) parts.push(sliceSection(planText, heading, { label: planLabel }));
  }
  // Orchestrator extras ride LAST, verbatim in argv order — live judgment facts read after the
  // mechanical slices, and the merge happens INSIDE the tool (corpus #88/#95: a shell append onto
  // the emitted facts file was the recurring un-covered lane).
  for (const t of extraTexts) parts.push(t);
  return parts.join('\n');
};

// Trim `payload` to `budget` bytes, tail-first, with a loud in-band marker. The budget is a HARD
// ceiling: when it is smaller than the marker itself, the marker is truncated too (the output may
// never exceed `budget` — a facts file over the reserved share would push the final wrapper prompt
// past the argv ceiling). Returns { text, trimmedBytes }. Never a silent cut.
export const trimToBudget = (payload, budget) => {
  const bytes = Buffer.byteLength(payload, 'utf8');
  if (bytes <= budget) return { text: payload, trimmedBytes: 0 };
  const marker = `\n[grounding] TRIMMED: the assembled facts exceeded the byte budget — tail dropped; tighten the sources or raise --reserve-bytes accounting.\n`;
  const keep = Math.max(0, budget - Buffer.byteLength(marker, 'utf8'));
  const joined = Buffer.from(payload, 'utf8').subarray(0, keep).toString('utf8').replace(/�+$/, '') + marker;
  // Hard-cap the final text (covers budget < marker size): byte-slice, then drop any split rune.
  const text = Buffer.from(joined, 'utf8').subarray(0, budget).toString('utf8').replace(/�+$/, '');
  return { text, trimmedBytes: bytes - keep };
};

const gitTop = (cwd) => {
  const r = gitLine(['rev-parse', '--show-toplevel'], cwd);
  return r && r.status === 0 ? r.stdout.replace(/\r?\n$/, '') : cwd;
};

// ── (f) --autonomy: the effective autonomy policy as a computed facts block (AD-044 Plan 3) ─────
// The ONE shared resolver (resolveAutonomy) renders the FULL effective policy — every red-line and
// every activity resolved, no key undefined — with a stated source line. The policy file resolves
// from the GIT TOP of cwd (the --ledger-summary gitTop precedent): a cwd-relative read from a
// subdir would silently emit computed defaults for a policy-carrying repo, the exact silent failure
// grounding exists to kill. Malformed/unreadable policy fails CLOSED (loadAutonomy throws exit 1);
// an ABSENT file is NOT an error — the computed defaults ARE the effective policy (deliberately
// diverging from `velocity-profile --autonomy`'s refuse-on-absent: that surface WRITES settings and
// demands a declared policy; this one emits informational facts). Enforcement honesty: these facts
// INFORM a review; enforcement stays the OS sandbox + the orchestrator process (AD-044 D1).

export const renderAutonomyFacts = (config, source) => {
  const resolved = resolveAutonomy(config);
  // The STRUCTURAL seed (_README only) reads as computed defaults; an EXPLICIT declared-defaults
  // policy reads as a declared policy (the shared predicate — same contract on every surface).
  const defaultsEquivalent = source !== 'none' && isSparseSeedConfig(config);
  const head =
    source === 'none'
      ? `## Autonomy policy — ${AUTONOMY_REL} absent; the computed defaults ARE the effective policy`
      : defaultsEquivalent
        ? `## Autonomy policy — ${AUTONOMY_REL} present but defaults-equivalent (the sparse seed); the computed defaults ARE the effective policy`
        : `## Autonomy policy — ${AUTONOMY_REL}`;
  const redlines = Object.entries(resolved.redlines).map(([k, v]) => `${k}:${v}`).join(' ');
  const activities = Object.entries(resolved.activities).map(([a, v]) => `${a}:${v.autonomy}`).join(' ');
  return `${head}\n\nred-lines — ${redlines}\nactivities — ${activities}\n`;
};

const resolveAutonomyFacts = ({ cwd }) => {
  const { config, source } = loadAutonomy(gitTop(cwd));
  return renderAutonomyFacts(config, source);
};

const readRuleFacts = (root, theme) => {
  const path = themePaths(theme).effective;
  const full = join(root, path);
  const parent = dirname(full);
  const rootReal = realpathSync(root);
  try {
    const parentReal = realpathSync(parent);
    if (parentReal !== resolve(rootReal, relative(root, parent))) throw new Error('non-local or redirected parent directory');
  } catch (error) {
    if (error.code !== 'ENOENT') throw fail(1, `${RULES_FLAG} '${path}' is unreadable (${error.message}) — STOP`);
  }
  const reading = readRegularFileNoFollow(full);
  if (reading.outcome === 'absent') return { path, text: `${path}: ${theme} rules are not laid in this project — run /agent-workflow-kit upgrade` };
  if (reading.outcome === 'foreign') throw fail(1, `${RULES_FLAG} '${path}' is not a regular file (${reading.className}) — STOP`);
  if (reading.outcome !== 'ok') throw fail(1, `${RULES_FLAG} '${path}' is unreadable (${reading.code}) — STOP`);
  return { path, text: `${path}\n${reading.content}` };
};

const assembleWithRules = (sections, { rules, budget }) => {
  const included = [];
  for (const rule of rules) {
    included.push(rule.text);
    const assembled = assembleGrounding({ ...sections, rulesText: included.join('\n') });
    if (Buffer.byteLength(assembled, 'utf8') > budget) throw fail(1, `${RULES_FLAG} '${rule.path}' does not fit the assembled facts byte budget — STOP`);
  }
  return assembleGrounding({ ...sections, ...(included.length ? { rulesText: included.join('\n') } : {}) });
};

const resolveRulesFacts = (cwd) => {
  const location = resolveGitLocation(cwd);
  if (![WORK_TREE_LOCATION, NO_REPOSITORY_LOCATION].includes(location.state)) throw fail(1, `${RULES_FLAG} cannot resolve the project from ${cwd}: ${location.cause} — STOP`);
  const root = location.top ?? cwd;
  return CODE_THEMES.map((theme) => readRuleFacts(root, theme));
};

// The realpath'd system temp surface ($TMPDIR / os.tmpdir() / /tmp) — the shared scratch boundary
// for the --out write guard and the --extra read guard.
const systemTempRoots = () => [...new Set([tmpdir(), process.env.TMPDIR, '/tmp'].filter(Boolean).map((p) => {
  try {
    return realpathSync(p);
  } catch {
    return null;
  }
}).filter(Boolean))];

// ── the --out destination guard (gitignored / out-of-repo scratch ONLY) ────────────────

const gitLine = (args, cwd) => {
  // Ambient GIT_* location vars (GIT_DIR / GIT_WORK_TREE / …) would let rev-parse prove a FOREIGN
  // tree — every location answer must come from cwd alone, for every gitLine consumer. The strip
  // is the git-env leaf's (GIT_* only — never the test fixtures' hermetic pins).
  const r = spawnSync('git', args, { cwd, env: stripGitLocationEnv(process.env), encoding: 'utf8', windowsHide: true });
  return r.error || r.status == null ? null : { status: r.status, stdout: r.stdout ?? '' };
};

// STOP unless `outPath` is a safe scratch destination — the CLOSED surface (this writer is
// bridge-tier auto-allowable): (a) under a SYSTEM TEMP root outside the repo ($TMPDIR /
// os.tmpdir() / /tmp — rewritable), or (b) a FRESH gitignored in-repo path (create-only; an
// EXISTING in-repo file, even gitignored, is a project file — the .env clobber class). Refused:
// tracked paths, in-repo not-ignored paths (a new untracked file would move the fingerprint),
// every other outside-repo destination, symlink and existing non-regular leaves, and any
// unverifiable lstat. The check runs on the REAL destination, never the lexical path:
// the parent directory is realpath-resolved first, so a symlink can never route the write onto a
// tracked/in-repo file. Returns { path, kind: 'temp' | 'repo-fresh' } — a repo-fresh caller MUST
// write with the exclusive flag ('wx'), sealing the guard→write race.
export const assertScratchDestination = (outPath, cwd) => {
  const lexical = isAbsolute(outPath) ? outPath : resolve(cwd, outPath);
  let leaf = null;
  try {
    leaf = lstatSync(lexical);
  } catch (err) {
    // ONLY an absent leaf is a fresh file; any other lstat failure fails CLOSED (this
    // writer is bridge-tier auto-allowable, so an unverifiable leaf must never be written).
    if (err?.code !== 'ENOENT') {
      throw fail(1, `--out cannot inspect the destination (${outPath}: ${err?.code ?? err?.message ?? err}) — refusing to write an unverifiable leaf`);
    }
    leaf = null; // absent → a fresh file; the parent still gets realpath-checked below
  }
  if (leaf?.isSymbolicLink()) {
    throw fail(1, `--out refuses a symlink destination (${outPath}) — the write would follow it onto another file; name the real scratch path`);
  }
  if (leaf != null && !leaf.isFile()) {
    throw fail(1, `--out refuses an existing non-regular destination (${outPath}) — a FIFO/device/directory write would hang or land on a non-file; name a fresh or regular scratch path`);
  }
  let realParent;
  try {
    realParent = realpathSync(dirname(lexical));
  } catch {
    throw fail(1, `--out parent directory does not exist (${dirname(lexical)}) — create the scratch dir first`);
  }
  const full = join(realParent, basename(lexical));
  // An out-of-repo (or no-repo) destination is scratch ONLY under a system temp root: the bridge
  // tier auto-allows this tool with an args wildcard, so "anything outside
  // the repo is scratch" would let an unattended run overwrite e.g. ~/.bashrc promptless.
  // $TMPDIR / os.tmpdir() / /tmp are the scratch surface; everything else refuses loudly.
  const assertTempScratch = () => {
    const tempRoots = systemTempRoots();
    if (!tempRoots.some((t) => full === t || full.startsWith(`${t}${sep}`))) {
      throw fail(1, `--out refuses an outside-repo destination that is not under a system temp root (${full}) — grounding output is scratch: use $TMPDIR//tmp, or a fresh gitignored in-repo path (temp roots checked: ${tempRoots.join(', ')})`);
    }
    return { path: full, kind: 'temp' };
  };
  const top = gitLine(['rev-parse', '--show-toplevel'], cwd);
  if (top == null || top.status !== 0) return { path: assertTempScratch().path, kind: 'temp' }; // no git tree → temp-only scratch
  const root = top.stdout.replace(/\r?\n$/, '');
  const rel = relative(root, full);
  // Segment-safe outside test (the Issue-004 class): an in-repo file literally named
  // `..facts` has rel `..facts` — `startsWith('..')` would misread it as outside and BYPASS the
  // tracked/ignored refusals below. Only `..` exactly or a `..${sep}`-prefixed rel is outside.
  if (rel === '..' || rel.startsWith(`..${sep}`) || isAbsolute(rel)) return { path: assertTempScratch().path, kind: 'temp' };
  const tracked = gitLine(['ls-files', '--error-unmatch', '--', rel], root);
  if (tracked != null && tracked.status === 0) {
    throw fail(1, `--out refuses a TRACKED path (${rel}) — grounding output is scratch; write it to a gitignored path or outside the repo`);
  }
  const ignored = gitLine(['check-ignore', '-q', '--', rel], root);
  if (ignored == null || ignored.status !== 0) {
    throw fail(1, `--out refuses an in-repo path that is not gitignored (${rel}) — a new untracked file would move the review fingerprint; use a gitignored path or a location outside the repo`);
  }
  // An in-repo destination must be a FRESH file: even a gitignored existing file is a
  // project file (.env is the canonical victim) — an auto-allowable writer must never clobber one.
  // The rewritable scratch surface is the system temp; in-repo gitignored writes are create-only —
  // the CALLER must open with the exclusive flag ('wx'): the kind seals the pre-check against the
  // guard→write race.
  if (leaf != null) {
    throw fail(1, `--out refuses to OVERWRITE an existing in-repo file (${rel}) — even gitignored, it is a project file (the .env class); write rewritable scratch under $TMPDIR//tmp, or remove the file first`);
  }
  return { path: full, kind: 'repo-fresh' };
};

// ── CLI ────────────────────────────────────────────────────────────────────────────

const HELP = `grounding — grounded-review facts assembler for the agent-workflow family (AD-038).

Usage:
  node grounding.mjs [--constraints] [--autonomy] [--rules] [--plan <path>] [--extra <text|@file>]...
                     [--reserve-bytes <n>] [--out <path>]

  --constraints        slice the root AGENTS.md "Hard Constraints" section verbatim
                       (exactly one matching heading, else a loud STOP)
  --autonomy           append the COMPUTED effective autonomy policy (resolveAutonomy over the
                       git-top docs/ai/autonomy.json): every red-line + per-activity level, with a
                       stated source line; absent file → the computed defaults ARE the policy
                       (exit 0); malformed/unreadable → fail-closed STOP (exit 1); informational —
                       enforcement stays the sandbox + the orchestrator
  --rules             append the effective code themes from the git top, verbatim; missing
                       themes name the upgrade, unreadable or over-budget rules STOP
  --plan <path>        extract the plan's three canon sections verbatim + whole: "## Goal and
                       boundary", "## Module ledger", "## Verification" (each REQUIRED — a
                       missing or duplicate heading is a STOP)
  --extra <text|@file> append orchestrator-supplied extra facts byte-verbatim AFTER the
                       mechanical sections (repeatable, argv order; the agy-review --facts
                       convention: literal text, or @path read whole through a race-free
                       descriptor). An @file must resolve inside the PROVEN git work tree
                       (rev-parse success; the git dir itself refused) or the system temp
                       surface — anything else refuses loudly, as does a missing, empty, or
                       non-regular file. The merge happens INSIDE the tool: no shell append
                       onto the emitted facts file
  --reserve-bytes <n>  the artifact share agy-review will add around these facts — the output
                       budget becomes AGY_MAX_PROMPT_BYTES − n (loud tail-trim on overflow)
  --out <path>         write instead of stdout — system-temp scratch (rewritable), or a FRESH
                       gitignored in-repo path (create-only); everything else refuses
                       (a tracked or in-repo not-ignored path is refused)

Feed the output to the review wrapper: agy-review code --facts @<out>. AGY_MAX_PROMPT_BYTES
honors the wrapper's contract (default ${DEFAULT_MAX_PROMPT_BYTES}; may only tighten — above the
OS argv ceiling it is rejected). Writer honesty: --out writes ONE scratch file; nothing else is
ever written; never commits, never runs a subscription CLI.

Exit codes: 0 success; 2 usage; 1 STOP (missing/duplicate section, unreadable file, refused --out).`;

const parseArgs = (argv) => {
  const rules = argv.includes(RULES_FLAG);
  let constraints = false;
  let autonomy = false;
  let plan = null;
  let out = null;
  let reserve = 0;
  const extra = [];
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === RULES_FLAG) continue;
    if (a === '--constraints') constraints = true;
    else if (a === '--autonomy') autonomy = true;
    else if (a === '--extra') {
      const val = argv[i + 1];
      if (val == null || val === '' || val === '@' || val.startsWith('--')) {
        throw fail(2, '--extra requires <text|@file> (repeatable)');
      }
      extra.push(val);
      i += 1;
    } else if (a === '--plan') {
      plan = argv[i + 1];
      if (!plan || plan.startsWith('--')) throw fail(2, '--plan requires a <path>');
      i += 1;
    } else if (a === '--out') {
      out = argv[i + 1];
      if (!out || out.startsWith('--')) throw fail(2, '--out requires a <path>');
      i += 1;
    } else if (a === '--reserve-bytes') {
      const raw = argv[i + 1];
      if (!raw || !/^\d+$/.test(raw)) throw fail(2, '--reserve-bytes requires a non-negative integer');
      reserve = Number(raw);
      i += 1;
    } else throw fail(2, `unknown argument: ${a}`);
  }
  if (!constraints && !autonomy && !rules && plan == null && extra.length === 0) {
    throw fail(2, 'nothing to assemble — pass --constraints, --autonomy, --rules, --plan <path>, and/or --extra <text|@file>');
  }
  return { constraints, autonomy, rules, plan, out, reserve, extra };
};

const resolveBudget = (env, reserve) => {
  const raw = env.AGY_MAX_PROMPT_BYTES ?? String(DEFAULT_MAX_PROMPT_BYTES);
  if (!/^\d+$/.test(raw)) throw fail(2, `AGY_MAX_PROMPT_BYTES='${raw}' is not a non-negative integer`);
  const max = Number(raw);
  if (max > ARGV_HARD_MAX) {
    throw fail(2, `AGY_MAX_PROMPT_BYTES=${max} exceeds the OS single-argv ceiling (~${ARGV_HARD_MAX}) — the override may only tighten (mirrors agy-review)`);
  }
  const budget = max - reserve;
  if (budget <= 0) throw fail(2, `--reserve-bytes ${reserve} leaves no budget under AGY_MAX_PROMPT_BYTES=${max}`);
  return budget;
};

export const main = (argv, ctx = {}) => {
  const cwd = ctx.cwd ?? process.cwd();
  const env = ctx.env ?? process.env;
  try {
    if (argv.includes('--help') || argv.includes('-h')) return { code: 0, stdout: HELP, stderr: '' };
    const { constraints, autonomy, rules, plan, out, reserve, extra } = parseArgs(argv);
    const budget = resolveBudget(env, reserve);

    const readOrStop = (path, label) => {
      try {
        return readFileSync(resolve(cwd, path), 'utf8');
      } catch (err) {
        throw fail(1, `${label} '${path}' is unreadable (${(err && err.code) || err}) — STOP`);
      }
    };
    const constraintsText = constraints ? readOrStop(AGENTS_FILE, 'root AGENTS.md') : null;
    const autonomyText = autonomy ? resolveAutonomyFacts({ cwd }) : null;
    // --plan is CONFINED to the git work tree: the bridge tier auto-allows this tool
    // with an args wildcard, so an unattended invocation could otherwise point --plan at ANY
    // readable file and ship it into the facts payload. Plans are in-repo by contract
    // (docs/plans); an outside-tree path is a loud refusal, never a silent read.
    if (plan != null) {
      const top = gitTop(cwd);
      const planReal = (() => {
        try {
          return realpathSync(resolve(cwd, plan));
        } catch (err) {
          throw fail(1, `plan file '${plan}' is unreadable (${(err && err.code) || err}) — STOP`);
        }
      })();
      const topReal = realpathSync(top);
      if (planReal !== topReal && !planReal.startsWith(`${topReal}${sep}`)) {
        throw fail(1, `--plan '${plan}' resolves outside the git work tree (${planReal}) — plans live in-repo (docs/plans); refusing to read outside-tree content into the facts payload`);
      }
    }
    const planText = plan != null ? readOrStop(plan, 'plan file') : null;

    // --extra @file reads are CONFINED: the bridge tier auto-allows this tool with an args
    // wildcard, so an unconfined @file would let an unattended run ship ANY readable file
    // (~/.ssh, ~/.bashrc) into a prompt payload bound for a subscription CLI. The admitted read
    // surface — computed ONCE per invocation — is the PROVEN git work tree (rev-parse success
    // required; a cwd fallback would collapse the guard when cwd=$HOME) plus the system temp
    // surface, MINUS the git dir(s) — repository internals never enter a facts payload. A non-@
    // value is literal fact text (the agy-review --facts convention).
    const extraReadSurface = () => {
      const tempRoots = systemTempRoots();
      const top = gitLine(['rev-parse', '--show-toplevel'], cwd);
      if (top == null || top.status !== 0) return { tempRoots, topReal: null, gitDirsReal: [] };
      const topReal = realpathSync(top.stdout.replace(/\r?\n$/, ''));
      const gitDirsReal = ['--absolute-git-dir', '--git-common-dir'].map((flag) => {
        const r = gitLine(['rev-parse', flag], cwd);
        if (r == null || r.status !== 0) {
          throw fail(1, `--extra cannot resolve the git dir (git rev-parse ${flag} failed) — refusing @file reads in an unmappable repo`);
        }
        return realpathSync(resolve(cwd, r.stdout.replace(/\r?\n$/, '')));
      });
      // The linked-worktree `.git` is a FILE inside the tree yet outside both answers above —
      // repository metadata all the same.
      gitDirsReal.push(join(topReal, GIT_DIR));
      return { tempRoots, topReal, gitDirsReal };
    };
    const surface = extra.some((v) => v.startsWith('@')) ? extraReadSurface() : null;
    const resolveExtra = (value) => {
      if (!value.startsWith('@')) return value;
      const ref = value.slice(1);
      const real = (() => {
        try {
          // Canonicalize the PARENT only — the leaf stays un-dereferenced so the no-follow open
          // refuses a symlink leaf instead of silently reading its target.
          const lexical = resolve(cwd, ref);
          return join(realpathSync(dirname(lexical)), basename(lexical));
        } catch (err) {
          throw fail(1, `--extra file '${ref}' is unreadable (${(err && err.code) || err}) — STOP`);
        }
      })();
      const within = (root) => real === root || real.startsWith(`${root}${sep}`);
      const inTree = surface.topReal != null && within(surface.topReal);
      if (!inTree && !surface.tempRoots.some(within)) {
        throw fail(1, `--extra '@${ref}' resolves outside the work tree and the system temp surface (${real}) — refusing to read it into the facts payload`);
      }
      if (surface.gitDirsReal.some(within)) {
        throw fail(1, `--extra '@${ref}' resolves inside the git dir (${real}) — repository internals never enter a facts payload`);
      }
      // Descriptor-bound read (the kit's ONE no-follow door): a FIFO cannot block the open, and a
      // leaf swapped after the containment checks cannot change what the fd reads.
      const r = readRegularFileNoFollow(real);
      if (r.outcome === 'absent') throw fail(1, `--extra file '${ref}' is unreadable (ENOENT) — STOP`);
      if (r.outcome === 'foreign') throw fail(1, `--extra file '${ref}' is not a regular file (${r.className}) — refusing; STOP`);
      if (r.outcome !== 'ok') throw fail(1, `--extra file '${ref}' is unreadable (${r.code}) — STOP`);
      if (r.content.trim() === '') throw fail(1, `--extra file '${ref}' is empty — nothing to append; STOP`);
      return r.content; // byte-verbatim — no trailing-newline normalization
    };
    const extraTexts = extra.map(resolveExtra);

    const ruleFacts = rules ? resolveRulesFacts(cwd) : [];
    const payload = assembleWithRules({ constraintsText, autonomyText, planText, planLabel: plan ?? 'plan', extraTexts }, { rules: ruleFacts, budget });
    const { text, trimmedBytes } = trimToBudget(payload, budget);
    const stderr = trimmedBytes > 0
      ? `[grounding] TRIM: assembled ${Buffer.byteLength(payload, 'utf8')} bytes > budget ${budget} (AGY_MAX_PROMPT_BYTES minus --reserve-bytes ${reserve}) — dropped ${trimmedBytes} tail bytes; the cut is marked in-band.`
      : '';

    if (out != null) {
      const dest = assertScratchDestination(out, cwd);
      // repo-fresh writes are EXCLUSIVE ('wx'): the create-only pre-check would otherwise race a
      // file created between the guard and this write; temp scratch stays rewritable.
      // ctx.writeFile is a TEST seam (the EEXIST race arm is not constructible without it).
      const writeFile = ctx.writeFile ?? writeFileSync;
      try {
        writeFile(dest.path, text, dest.kind === 'repo-fresh' ? { flag: 'wx' } : {});
      } catch (err) {
        if (err?.code === 'EEXIST') throw fail(1, `--out lost the create-only race: ${out} appeared between the guard and the write — an in-repo destination is never overwritten; re-run with a fresh path or temp scratch`);
        throw err;
      }
      return { code: 0, stdout: `[grounding] wrote ${Buffer.byteLength(text, 'utf8')} bytes to ${out} — pass it as: agy-review code --facts @${out}`, stderr };
    }
    return { code: 0, stdout: text, stderr };
  } catch (err) {
    return { code: err.exitCode ?? 1, stdout: '', stderr: `grounding: ${err.message}` };
  }
};

if (isDirectRun(import.meta.url)) {
  const r = main(process.argv.slice(2));
  // Exact writes + a natural exit: console.log would append a stray newline to the
  // byte-exact facts payload, and process.exit() can truncate large piped stdout before Node
  // flushes. The payload already ends with '\n' (sliceSection normalizes); only a non-payload
  // message (help / the --out report) gains the terminating newline it lacks.
  if (r.stdout) process.stdout.write(r.stdout.endsWith('\n') ? r.stdout : `${r.stdout}\n`);
  if (r.stderr) process.stderr.write(r.stderr.endsWith('\n') ? r.stderr : `${r.stderr}\n`);
  process.exitCode = r.code;
}
