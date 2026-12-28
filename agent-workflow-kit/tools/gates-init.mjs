#!/usr/bin/env node
// gates-init.mjs — the consented docs/ai/gates.json FILL preview (D9; the pure derivation carried
// from the retired standalone seeder, AD-042/AD-052 invariants intact). Reached ONLY through
// explicitly-consenting prose (the init/bootstrap flows and the gates.md consent-fill section) —
// it is NOT a routable mode token, it sits OUTSIDE every velocity allowlist tier (a
// consent-per-run writer is never pre-approved), and the shipped gates.json TEMPLATE stays EMPTY
// (AD-021/AD-038): a populated declaration is per-entry maintainer consent recorded through a
// consented writer (this preview among them), never auto-seeding. This preview runs at INIT; at UPGRADE step 3's
// run-list changes entries only through the consented legacy migration and, under `tier`, checker-gates.mjs.
//
// What it offers (the derivation invariants, test-pinned) — CLOSED-WORLD since AD-052: an entry
// is offered only when every axis is proven safe by MEMBERSHIP in a finite, test-guarded set,
// never by absence from a blocklist (Issue-011 killed the blocklist model — one more gap per
// review round, unprovable):
//   • sources: discoverGateCandidates over package.json scripts (velocity-profile.mjs stays
//     read-only; THIS module owns the offer mapping) + the conditional review-state candidate;
//   • NAME screens shape WHICH entries are offered: warn-flagged candidates (release/publish/
//     deploy/push/version/commit/tag, pre*/post*) never enter; only terminating verification
//     class NAMES (test / lint / type-check / build) pass, never dev/start/watch/serve/preview,
//     never a mutating-variant name; a shell-unsafe name is screened first;
//   • the BODY must be a string member of the literal BODY_ALLOWLIST after a pinned ASCII-only
//     normalization — anything else is screened out with a LOUD note (never silently absent);
//   • the cmd is the per-PM HOOK-FREE form `COREPACK_ENABLE_NETWORK=0 <pm> exec -- <allowlisted-body>`
//     (packageManager field, else lockfile probe, else npm): `exec` runs a command, not a named
//     script, so the pre/post lifecycle-hook class dies structurally on npm/pnpm/yarn alike, and
//     the Corepack env prefix blocks a hostile packageManager pin from fetching the PM binary; a
//     family with no verified fail-closed exec contract is WITHHELD with a loud note. The fill NEVER offers
//     `<pm> run <name>` — that re-exposes hooks and lets a later package.json edit change a
//     byte-exact-approved gate;
//   • the safety claim is scoped to the OFFER DERIVATION, not a runtime sandbox: a gate still
//     executes project-controlled tooling (a node_modules/.bin PATH shim intercepts under every
//     form) — the documented residual, disclosed in the preview, bounded by the two consents;
//   • a `node --test` suite body — the ONE allowlist member that produces lcov unaided — is
//     emitted as the stable kit command's unit-tests name (spec coverage-producer), which adds the
//     lcov reporter, so the offered checker has a producer — only while the project's kit folder
//     holds THIS kit's run.mjs and a reporter, else it is withheld naming the upgrade; every
//     other body is emitted verbatim. The coverage-check candidate is WITHHELD (loud note) when
//     neither the offer nor the existing declaration carries a producer, and --apply refuses to
//     WRITE a declaration whose checker has no producer, is not last, or has a canonical twin:
//     the checker READS an lcov, and with nothing writing it the gate passes certifying nothing;
//   • ids derive kebab-case from script names (build:prod → build-prod) and every offered entry
//     passes the runner's validateDeclaration (this module imports the validator — NEVER the
//     reverse: run-gates.mjs stays a runner that writes nothing);
//   • the review-state candidate appears when docs/ai/orchestration.json DECLARES
//     reviewed/council on plan-execution.review OR carries a flow block (the P21 trio — under
//     flow + solo the internal-only arm runs INSIDE review-state), with the resolved, QUOTED
//     tool path (spaces survive; executes from the project root).
//
// Write discipline: preview (dry-run) is the DEFAULT and writes NOTHING — a declined offer leaves
// the file byte-identical. `--apply` writes EXACTLY the consented entries (`--only <id>`
// repeatable) through the shared atomic-write core (tools/atomic-write.mjs — exclusive-create
// tmp+rename, TOCTOU re-check, symlink STOPs): ADD-ONLY (it never modifies, removes or reorders an
// existing entry), refuses id collisions, refuses a malformed declaration (never writes over what it
// cannot parse). WHERE a consented entry lands is a PLACEMENT rule, not a blind append — see
// placeEntries below. Deployment-gated: docs/ai presence (lstat, no-follow) on EVERY run; the
// .workflow-version == lineage-head stamp gate on --apply only (the velocity/gate-hook precedent).
//
// Exit codes: 0 done / dry-run; 1 precondition STOP (no deployment, stamp, symlink, malformed
// declaration, id collision); 2 usage. Dependency-free, Node >= 22. No side effects on import.

import { lstatSync, readFileSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KIT_LINT_SUPPRESSIONS, PACKAGE_JSON, WORKFLOW_STAMP } from '../references/scripts/shared/index.mjs';
import { detectPackageManager } from './package-manager.mjs';
import { isDirectRun } from './direct-run.mjs';
import { isCiSuiteCommand } from './ci-suite-row/index.mjs';
import { discoverGateCandidates, EXPECTED_WORKFLOW_VERSION } from './velocity-profile.mjs';
import { GATES_REL, validateDeclaration } from './run-gates.mjs';
import { canonicalCheckerGates, coverageDeclarationDefects, coverageProducerPrecedes, isKitOwnedCheckerGate, NO_PRODUCER_REMEDY } from './gates-declaration.mjs';
import { COVERAGE_PRODUCER_BODY, guardRemedy, matchesCoverageProducer, unitTestsGuardFailure } from './coverage-producer.mjs';
import { loadConfig } from './orchestration-config.mjs';
import { assertDocsAiDeployment, writeDocsAiFileAtomic, lstatNoFollow } from './atomic-write.mjs';
import { KIT_LINT_BODY, KIT_LINT_GATE_ID, KIT_LINT_TITLE, readKitLintState } from './kit-lint-adopt/index.mjs';
// The source-size practice, through its PURE READ core only (D-18): this module asks whether the
// practice is minted, never how to mint it — the checker's writer half stays outside the read graph.
import {
  SOURCE_SIZE_GATE_ID,
  SOURCE_SIZE_TOOL_PATH,
  escapeForLine,
  isLineUnsafe,
  loadSourceSizeConfig,
  mintReasonOf,
} from './source-size-core.mjs';

export { detectPackageManager };

const HERE = dirname(fileURLToPath(import.meta.url));
const KIT_ROOT = resolve(HERE, '..');
const TEMPLATE_PATH = join(KIT_ROOT, 'references', 'templates', 'gates.json');
const REVIEW_STATE_TOOL = join(KIT_ROOT, 'tools', 'review-state.mjs');
const COVERAGE_CHECK_TOOL = join(KIT_ROOT, 'tools', 'coverage-check.mjs');
const FLOW_CHECK_TOOL = join(KIT_ROOT, 'tools', 'flow-check.mjs');
const STAMP_REL = join(WORKFLOW_STAMP);

const EXIT_OK = 0;
const EXIT_PRECONDITION = 1;
const EXIT_USAGE = 2;

export const GATES_INIT_STOP = 'GATES_INIT_STOP';
const stop = (message) =>
  Object.assign(new Error(`[agent-workflow-kit] ${message}`), { name: 'GatesInitStop', code: GATES_INIT_STOP, exitCode: EXIT_PRECONDITION });
const usageFail = (message) =>
  Object.assign(new Error(`[agent-workflow-kit] ${message}`), { exitCode: EXIT_USAGE });

// The trust-chain disclosure (AD-042) — printed with EVERY preview, token-pinned by the tests: a
// consent-seeded command becomes auto-approvable only after TWO explicit consents.
export const TRUST_CHAIN_DISCLOSURE =
  'Disclosure: gates.json is a PRIVILEGED file — once the optional approval hook is wired ' +
  '(/agent-workflow-kit hook), it auto-approves byte-exact declared gate commands from the ' +
  'project root — filling (this consent) and hook wiring (its own consent) are two separate ' +
  'yeses. A script gate runs the project\'s own tooling, which executes project-controlled code ' +
  '(this preview does not sandbox it; the two consents bound it).';

const USAGE = `usage: gates-init [--dry-run | --apply] [--only <id>]... [--cwd <dir>] [--help]

The consented FILL preview for the project's own docs/ai/gates.json (D9). Default is --dry-run:
prints the derived { id, title, cmd } entries and writes NOTHING. --apply WRITES exactly the
consented entries (--only <id> selects a subset; add-only — existing entries are never modified,
removed or reordered, an id collision is refused). A consented entry lands at the END, except that
a non-checker entry goes BEFORE a declaration's trailing canonical coverage checker, which must
stay last, and before a gate that asks CI for the suite standing directly before that checker.
The offer is CLOSED-WORLD: only a
terminating-class script name (test / lint / type-check / build — never release/publish/deploy,
never watch/serve, never a write-mode variant) whose BODY is a member of the literal runner
allowlist is offered, as the hook-free \`COREPACK_ENABLE_NETWORK=0 <pm> exec -- <body>\` form for
the detected package manager. A gate-class script whose body is NOT in the allowlist is screened
out with a note naming it (a command you trust can still be declared by hand); non-gate-class
names are excluded silently, as always. A \`node --test\` body runs as ${COVERAGE_PRODUCER_BODY}
while the kit folder holds this kit's command and reporter (else it is withheld, naming
/agent-workflow-kit upgrade); the coverage-check candidate is withheld when nothing would produce the lcov it reads,
and --apply refuses to write a checker with no producer, a checker that is not last, or a second
canonical checker.
${TRUST_CHAIN_DISCLOSURE}`;

// ── candidate classification: the NAME screens (the LOCKED derivation invariants) ──────
// NAME screens shape WHICH safe entries are offered; the danger axis (the BODY) is closed-world
// below (AD-052). The derived cmd is bash-interpolated by the gate runner and can become
// hook-auto-approvable, so only shell-SAFE script names ever enter the offer: a name carrying
// whitespace or any shell metacharacter (`test:ci && echo pwn`) is screened out entirely.
const SAFE_SCRIPT_NAME_PATTERN = /^[A-Za-z0-9:_.-]+$/;
const lintClassNames = Object.freeze(['lint', 'type-check', 'typecheck', 'types']);
export { lintClassNames as LINT_CLASS_NAMES };
const TERMINATING_CLASS_PATTERN = new RegExp(`^(test|${lintClassNames.join('|')}|tsc|build)([:._-]|$)`, 'i');
// Non-terminating NAME screening is TOKEN-set based, position-independent (never an anchored
// regex — the anchored form missed `build:preview`): a non-terminating token in ANY name segment
// disqualifies; `watch` disqualifies as a substring anywhere (watchAll). Conservative on purpose —
// a screened-out script can still be declared by hand.
const NON_TERMINATING_TOKENS = new Set(['dev', 'start', 'serve', 'watch', 'preview']);
const WATCH_ANYWHERE_PATTERN = /watch/i;
const wordOf = (raw) => raw.toLowerCase().replace(/^-+/, '').split('=')[0];
const hasTokenIn = (text, splitter, tokens) =>
  String(text)
    .split(splitter)
    .some((part) => tokens.has(wordOf(part)));
const isNonTerminatingName = (name) =>
  hasTokenIn(name, /[:._-]/, NON_TERMINATING_TOKENS) || WATCH_ANYWHERE_PATTERN.test(name);
// A MUTATING VARIANT NAME of a terminating class never enters the offer (lint:fix, test:update,
// build:write, test:snapshot) — a hook-auto-approvable gate must never be a writer. Write-mode
// BODIES need no screen: the closed-world allowlist simply has no write-mode member.
const MUTATING_VARIANT_NAME_PATTERN = /(^|[:._-])(fix|write|update|snapshot)([:._-]|$)/i;

export const passesNameScreens = ({ scriptName, warn }) =>
  !warn && SAFE_SCRIPT_NAME_PATTERN.test(scriptName) && TERMINATING_CLASS_PATTERN.test(scriptName)
  && !isNonTerminatingName(scriptName) && !MUTATING_VARIANT_NAME_PATTERN.test(scriptName);

// ── the CLOSED-WORLD body contract (AD-052 — the Issue-011 structural fix) ─────────────
// The body axis is ALLOWLIST MEMBERSHIP, never blocklist screening. The failure direction flips
// by construction: worst case = a legit command not offered (mild, add-by-hand) — never a
// dangerous one offered. Extension contract (edit-safety): adding an entry = adding the literal
// here + classifying its stem in the partition below + its own test case; the self-safety test
// pins every entry against shell metacharacters, write-mode flags, and unrecognized runner stems.
// Deliberately EXCLUDED: `tsc -p .` without --noEmit — it EMITS compiled .js into the tree by
// default, a write side-effect a verification gate must not have.
export const BODY_ALLOWLIST = Object.freeze([
  'node --test',
  'vitest run',
  'jest',
  'jest --ci',
  'eslint .',
  'prettier --check .',
  'tsc --noEmit',
  'tsc -p . --noEmit',
  'vite build',
]);
// The FIXED executable-source partition of the allowlist stems (test-pinned, never a runtime
// probe): a host-runtime stem (`node`) is always on PATH and never a node_modules package — no
// local-bin resolution applies to it; a package-runner stem resolves from the project's own
// node_modules (or Berry .pnp.cjs) via `<pm> exec`, under the per-PM no-network-fetch rule below.
export const HOST_RUNTIME_STEMS = Object.freeze(['node']);
export const PACKAGE_RUNNER_STEMS = Object.freeze(['vitest', 'jest', 'eslint', 'prettier', 'tsc', 'vite']);

// Decision-3 order, test-pinned: (1) string-typed, else not offered; (2) reject ANY char outside
// printable ASCII + space/tab BEFORE trimming — String.trim() strips \n/NBSP/BOM at the EDGES and
// would mask a leading/trailing forbidden char; (3) trim + collapse ASCII space/tab runs to one
// space; (4) literal membership. No case folding, no arg reordering, no separate env/path reject
// axis — `FOO=bar node --test` and `./scripts/x.sh` are already rejected by NON-MEMBERSHIP.
const PRINTABLE_ASCII_BODY_PATTERN = /^[\x20-\x7E\t]*$/;
const allowlistedBodyOf = (body) => {
  if (typeof body !== 'string') return null;
  if (!PRINTABLE_ASCII_BODY_PATTERN.test(body)) return null;
  const normalized = body.replace(/^[ \t]+|[ \t]+$/g, '').replace(/[ \t]+/g, ' ');
  return BODY_ALLOWLIST.includes(normalized) ? normalized : null;
};

// The per-PM HOOK-FREE exec form (Decision 1, host-proven npm 12 / pnpm 10 / yarn 1 + berry 4):
// `exec` runs a COMMAND, not a named script — no pre/post lifecycle exists to fire, uniformly.
// The `--` keeps a body flag (`jest --ci`) from being absorbed by the PM. Per-PM hardening — the
// pinned invariant is NO NETWORK FETCH of an absent runner, not "no user-machine fallback":
//   npm  — `--script-shell /bin/sh` beats a hostile per-project `.npmrc script-shell` (proven the
//          flag wins) and `--offline` refuses an absent runner as a cache miss, never a registry
//          fetch; a hit on a previously-installed real package (the npm cache OR the host's
//          global tree — both user machine state, not project content) is the documented runtime
//          residual (Decision 2 ii / 6), not a separate guard.
//   pnpm — no network fetch; an absent runner fails closed when no project-local or
//          PATH-resolvable runner exists (a user-installed one executing is the same
//          user-machine-state residual). Reads no npm `.npmrc script-shell`.
//   yarn — same contract, uniform for classic + berry (berry resolves via .pnp.cjs; proven).
// The `COREPACK_ENABLE_NETWORK=0` prefix closes ONE more attacker-reachable fetch axis: when the
// PM binary is a Corepack shim, a hostile `packageManager: "<pm>@<uncached-version>"` field makes
// Corepack DOWNLOAD that PM release from the registry BEFORE exec even resolves the runner. The env
// var disables that provisioning (proven: it fails closed "Network access disabled" on an uncached
// pin, and is inert when the PM is a real install or already provisioned) — so the no-network
// contract holds for the PM-provision step too, not just the runner. Applies to all three (Corepack
// can shim npm/pnpm/yarn alike). An UNKNOWN family has no verified fail-closed exec contract → cmd
// null (withheld, loud note) — the mild worst case, never a hole. detectPackageManager can only
// yield npm/pnpm/yarn today (bun collapses to npm — characterized), so this is the builder floor.
export const COREPACK_NO_NETWORK = 'COREPACK_ENABLE_NETWORK=0';
export const execCmdFor = (pm, body) => {
  if (pm === 'npm') return { cmd: `${COREPACK_NO_NETWORK} npm exec --offline --script-shell /bin/sh -- ${body}`, note: null };
  if (pm === 'pnpm') return { cmd: `${COREPACK_NO_NETWORK} pnpm exec -- ${body}`, note: null };
  if (pm === 'yarn') return { cmd: `${COREPACK_NO_NETWORK} yarn exec -- ${body}`, note: null };
  return {
    cmd: null,
    note: `no fail-closed exec form is verified for this package manager (${pm}) — add the gate by hand`,
  };
};

// The coverage PRODUCER wiring (Decision 1 — closed-world here too). `node --test` is the only
// allowlist body that produces lcov with no extra dependency, so it is the only body the offer
// rewrites — into the stable kit command's unit-tests name; every other body is emitted verbatim
// and produces none (an optional-dependency coverage flag set would be speculation about the
// project's own tooling).
const COVERAGE_PRODUCING_BODY = 'node --test';
const emittedBodyOf = (body) => (body === COVERAGE_PRODUCING_BODY ? COVERAGE_PRODUCER_BODY : body);

// The unit-tests guard reads the project's kit folder against THIS kit's bundled run.mjs.
const KIT_RUN = join(HERE, '..', 'references', 'scripts', 'run.mjs');

export const kebabIdOf = (name) =>
  String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// The script-derived offer: entries + loud honesty notes (a gate-class script screened out on its
// body, or a whole family withheld, is COUNTED and NAMED — never silently absent). Order =
// package.json scripts order (the offer the user reads). `deps.packageManager` injects a family
// token past the detector for the builder-boundary fail-closed proof (T4b).
const deriveScripts = (cwd, deps = {}) => {
  const read = deps.readFile ?? readFileSync;
  const pkg = (() => {
    try {
      return JSON.parse(String(read(join(cwd, PACKAGE_JSON), 'utf8')));
    } catch {
      return null; // no/unreadable package.json → no script candidates (an honest empty offer)
    }
  })();
  const pm = deps.packageManager ?? detectPackageManager(cwd, deps);
  const named = discoverGateCandidates(pkg ?? {}).filter(passesNameScreens);
  const seen = new Set(); // first occurrence of a derived id wins, whatever its outcome (conservative)
  const entries = [];
  const screenedIds = [];
  const withheld = [];
  const guardWithheld = [];
  let guard;
  for (const c of named) {
    const id = kebabIdOf(c.scriptName);
    if (!id || seen.has(id)) continue; // an empty or duplicate derived id never enters the offer
    seen.add(id);
    const body = allowlistedBodyOf(pkg?.scripts?.[c.scriptName]);
    if (body === null) {
      screenedIds.push(id);
      continue;
    }
    const emitted = emittedBodyOf(body);
    if (emitted !== body && (guard === undefined ? (guard = unitTestsGuardFailure(cwd, KIT_RUN, { lstatSync, readFileSync })) : guard) !== null) {
      guardWithheld.push({ id, ...guard });
      continue;
    }
    const { cmd, note } = execCmdFor(pm, emitted);
    if (cmd === null) {
      withheld.push({ id, note });
      continue;
    }
    const coverage = emitted === body ? '' : ' (through the stable kit command, + the lcov reporter the coverage checker reads)';
    entries.push({ id, title: `Project script ${c.scriptName}: ${body}${coverage}`, cmd });
  }
  const notes = [];
  if (screenedIds.length) {
    notes.push(
      `${screenedIds.length} gate-class script(s) screened out — body not in the closed-world ` +
        `allowlist: ${screenedIds.join(', ')} — a command you trust can still be declared by hand in ${GATES_REL}`,
    );
  }
  if (withheld.length) {
    notes.push(`${withheld.length} script gate(s) withheld: ${withheld.map((w) => w.id).join(', ')} — ${withheld[0].note}`);
  }
  for (const { id, path, kind } of guardWithheld) {
    notes.push(`script gate ${id} withheld: its node --test body runs as ${COVERAGE_PRODUCER_BODY}, and ${path} ${guardRemedy(kind, '/agent-workflow-kit upgrade')}`);
  }
  return { entries, notes, guardWithheld: guardWithheld.map(({ id, path }) => ({ id, path })) };
};

export const deriveScriptEntries = (cwd, deps = {}) => deriveScripts(cwd, deps).entries;

// The conditional review-state candidate — keyed on the SLOT the checker enforces
// (plan-execution.review, tools/review-state.mjs), read via the shared config reader. Offered when
// the config DECLARES reviewed/council there OR carries a flow block (reviewSlotWantsChecker); a
// plain solo config never sees it. The cmd carries the resolved, QUOTED tool path and passes the
// validator.
// Double-quote-unsafe shell metacharacters: inside `"…"` bash still expands `$`, backticks and
// backslashes, and a `"` breaks the quoting entirely. A candidate cmd is hook-auto-approvable, so a
// path that cannot be safely double-quoted is WITHHELD with a loud note — never offered wrongly.
const DQ_UNSAFE_PATH_PATTERN = /["$`\\\r\n]/;

// Under a flow block the offer covers the full checker TRIO whatever the recipe (P21): with flow +
// a solo recipe the internal-only arm executes INSIDE review-state, so offering flow-check alone
// would arm half the surface.
const reviewSlotWantsChecker = (config) => {
  const declared = config?.['plan-execution']?.review;
  return declared === 'reviewed' || declared === 'council' || config?.flow != null;
};

export const reviewStateCandidate = (cwd, deps = {}) => {
  const toolPath = deps.reviewStateTool ?? REVIEW_STATE_TOOL;
  try {
    const { config } = loadConfig(resolve(cwd), deps.readFile ?? readFileSync, deps.lstat ?? lstatSync);
    if (!reviewSlotWantsChecker(config)) return { candidate: null, note: null };
    if (DQ_UNSAFE_PATH_PATTERN.test(toolPath)) {
      return {
        candidate: null,
        note:
          `the review-state candidate was withheld: the resolved kit path contains shell ` +
          `metacharacters that do not survive double-quoting (${toolPath}) — declare the gate ` +
          `by hand per references/modes/review-state.md step 3`,
      };
    }
    return {
      candidate: {
        id: 'review-state',
        title: 'Review receipts current for the uncommitted tree',
        cmd: `node "${toolPath}" --check`,
      },
      note: null,
    };
  } catch (err) {
    return {
      candidate: null,
      note: `orchestration config unreadable (${err.message}) — the review-state candidate was not evaluated`,
    };
  }
};

// The conditional COVERAGE-CHECK candidate (D3(a)) — the SAME consent + conditional rule as the
// review-state candidate (reviewSlotWantsChecker: reviewed/council OR a flow block), keyed on
// the same slot, path resolved + QUOTED. Together they are the canonical core pair `run-gates
// --final` requires (the checker declared LAST — buildOffer appends it last so a whole-offer
// apply lands final-ready); review-state gates receipt satisfaction, coverage-check verifies the
// consumed lcov + the red-proof declarations.
export const coverageCheckCandidate = (cwd, deps = {}) => {
  const toolPath = deps.coverageCheckTool ?? COVERAGE_CHECK_TOOL;
  try {
    const { config } = loadConfig(resolve(cwd), deps.readFile ?? readFileSync, deps.lstat ?? lstatSync);
    if (!reviewSlotWantsChecker(config)) return { candidate: null, note: null };
    if (DQ_UNSAFE_PATH_PATTERN.test(toolPath)) {
      return {
        candidate: null,
        note:
          `the coverage-check candidate was withheld: the resolved kit path contains shell ` +
          `metacharacters that do not survive double-quoting (${toolPath}) — declare the gate ` +
          `by hand per references/modes/coverage-check.md`,
      };
    }
    return {
      candidate: {
        id: 'coverage-check',
        title: 'Changed-line coverage + red-proof verification (the final-run checker)',
        cmd: `node "${toolPath}" --check`,
      },
      note: null,
    };
  } catch (err) {
    return {
      candidate: null,
      note: `orchestration config unreadable (${err.message}) — the coverage-check candidate was not evaluated`,
    };
  }
};

// The conditional FLOW-CHECK candidate (P21) — offered ONLY when the orchestration config carries
// a `flow` block; the same consent + path-quoting discipline as the pair above.
export const flowCheckCandidate = (cwd, deps = {}) => {
  const toolPath = deps.flowCheckTool ?? FLOW_CHECK_TOOL;
  try {
    const { config } = loadConfig(resolve(cwd), deps.readFile ?? readFileSync, deps.lstat ?? lstatSync);
    if (config?.flow == null) return { candidate: null, note: null };
    if (DQ_UNSAFE_PATH_PATTERN.test(toolPath)) {
      return {
        candidate: null,
        note:
          `the flow-check candidate was withheld: the resolved kit path contains shell ` +
          `metacharacters that do not survive double-quoting (${toolPath}) — declare the gate by hand`,
      };
    }
    return {
      candidate: {
        id: 'flow-check',
        title: 'Flow-store chain state clean for this worktree (flow-orchestration)',
        cmd: `node "${toolPath}" --check`,
      },
      note: null,
    };
  } catch (err) {
    return {
      candidate: null,
      note: `orchestration config unreadable (${err.message}) — the flow-check candidate was not evaluated`,
    };
  }
};

// The conditional SOURCE-SIZE candidate — keyed on the practice's own declaration rather than on a
// recipe: the gate is offered ONLY over a MINTED docs/ai/source-size.json past schema 1. Over an authored
// one the checker REFUSES by design, and a declared gate that refuses is a matrix
// this preview would have reddened on the user's behalf; a minted schema-1 one is withheld naming its
// --write-baseline move. A project that never declared the practice hears nothing here, while one
// that authored it and stopped short hears WHY the gate is not offered yet — the mint is the step it
// is missing.
// A path is unrenderable when EITHER guard fires, and both are asked ONCE, before anything about
// this candidate is printed. They are the same question wearing two coats: double-quoting cannot
// survive a shell-active byte, and a line-unsafe byte cannot be printed at all — U+2028 quotes
// perfectly and still breaks the line, so a surface screening only shell metacharacters lets it walk
// into a declared gate cmd while reading as fully guarded.
const unrenderableToolPath = (text) => isLineUnsafe(text) || DQ_UNSAFE_PATH_PATTERN.test(text);

export const sourceSizeCandidate = (cwd, deps = {}) => {
  const toolPath = deps.sourceSizeTool ?? SOURCE_SIZE_TOOL_PATH;
  try {
    const { state, config } = loadSourceSizeConfig(resolve(cwd), deps);
    if (state === 'absent') return { candidate: null, note: null };
    const schema1 = state === 'minted' && config.schema === 1;
    // Asked BEFORE the state branches: every branch below prints this path, so a check that only one
    // of them performs is a guard the other silently lacks.
    if (unrenderableToolPath(toolPath)) {
      // The withheld path is NAMED, so it crosses the line-safety boundary before it is rendered —
      // escaped rather than dropped, because two different paths must never print as the same one.
      // The advice still follows the STATE: over an unminted record a hand-declared gate is red on
      // every run, so pointing there would hand the reader their next failure as the way out.
      const lane = state === 'minted'
        ? `${schema1 ? 'move the record off schema 1 first — run source-size-check.mjs --write-baseline with the working directory set to this project, then ' : ''}declare the gate by hand`
        : `mint the record first — run source-size-check.mjs --adopt --reason "${mintReasonOf(config)}" with the working directory set to this project, then declare the gate by hand`;
      return {
        candidate: null,
        note:
          `the source-size candidate was withheld: the resolved kit path cannot be rendered into a ` +
          `command — it carries bytes that do not survive double-quoting, or a byte that cannot appear ` +
          `in a printed line at all (${escapeForLine(toolPath)}) — ${lane}`,
      };
    }
    if (state !== 'minted') {
      // The named recovery is the reader's next keystroke, so it is a command they can actually run:
      // the resolved absolute path and an explicit --cwd, carrying the reason the mint's rule gives
      // (recording a value for the first time is a raise, and the bare verb would refuse). The
      // PROJECT path is screened by the same predicate — a rendered command naming a path the shell
      // would read differently could run somewhere other than the project it names.
      const project = resolve(cwd);
      const recovery = unrenderableToolPath(project)
        ? `run source-size-check.mjs --adopt --reason "${mintReasonOf(config)}" yourself, with the working directory set to this project (no command is printed: this project's path cannot be rendered into one)`
        : `run node "${toolPath}" --adopt --reason "${mintReasonOf(config)}" --cwd "${project}"`;
      return {
        candidate: null,
        note:
          `the source-size candidate was withheld: the declared practice is not yet MINTED (${state}) — ` +
          `the checker refuses until it records this tree, so declaring the gate now would red the matrix; ` +
          `${recovery}, then re-run this preview`,
      };
    }
    // A minted schema-1 record stops the check until the writer moves it; the move takes no reason.
    if (schema1) {
      const project = resolve(cwd);
      return {
        candidate: null,
        note: `the source-size candidate was withheld: the declared practice is schema 1, which the check stops on until it is moved — ${unrenderableToolPath(project) ? 'run source-size-check.mjs --write-baseline yourself, with the working directory set to this project (no command is printed: this project\'s path cannot be rendered into one)' : `run node "${toolPath}" --write-baseline --cwd "${project}"`}, then re-run this preview`,
      };
    }
    return {
      candidate: {
        id: SOURCE_SIZE_GATE_ID,
        title: 'Source files within the declared size caps (the recorded ratchet)',
        cmd: `node "${toolPath}" --check`,
      },
      note: null,
    };
  } catch (err) {
    return {
      candidate: null,
      note: `the source-size practice config is unreadable (${err.message}) — the source-size candidate was not evaluated`,
    };
  }
};

const KIT_LINT_ABSENT = 'absent';
const KIT_LINT_LOST = `${KIT_LINT_GATE_ID}.lost`;
const withholdKitLint = (cause) => ({ candidate: null, note: `the ${KIT_LINT_GATE_ID} candidate was withheld: ${cause}` });

export const kitLintCandidate = (cwd, deps = {}) => {
  const root = resolve(cwd);
  try {
    const record = readKitLintState(root, deps);
    if (record.state === KIT_LINT_ABSENT) return { candidate: null, note: null };
    if (record.stop) return withholdKitLint(record.stop);
    if (!lstatNoFollow(join(root, KIT_LINT_SUPPRESSIONS), deps.lstat ?? lstatSync)?.isFile()) {
      return withholdKitLint(`${KIT_LINT_SUPPRESSIONS} does not stand as a regular file — apply the advisor's ${KIT_LINT_LOST} step first`);
    }
    const { cmd, note } = execCmdFor(deps.packageManager ?? detectPackageManager(root, deps), KIT_LINT_BODY);
    if (cmd === null) return { candidate: null, note };
    return { candidate: { id: KIT_LINT_GATE_ID, title: KIT_LINT_TITLE, cmd }, note: null };
  } catch (error) {
    return withholdKitLint(`${KIT_LINT_SUPPRESSIONS} cannot be read (${error.code ?? error.message})`);
  }
};

// Every --only id must name an OFFERED entry — enforced in BOTH paths (dry-run and apply), before
// any empty-offer shortcut, so a typo is a loud usage error, never a silent filter or a silent
// "nothing to offer" success.
const assertOnlyIdsOffered = (offer, onlyIds = []) => {
  const offered = new Set(offer.entries.map((e) => e.id));
  const unknown = onlyIds.filter((id) => !offered.has(id));
  if (unknown.length) {
    // The offer's notes carry WHY a candidate is absent (a withheld checker, a screened body); an
    // id-not-offered error without them reads as a typo the user did not make.
    const why = offer.notes.length ? ` — why: ${offer.notes.join(' | ')}` : '';
    throw usageFail(`--only names ids not in the offer: ${unknown.join(', ')} (offered: ${[...offered].join(', ') || 'none'})${why}`);
  }
};

// The full offer: script entries + the conditional review-state / flow-check / source-size /
// coverage-check candidates (coverage-check LAST — the `run-gates --final` declaration-shape rule
// requires the checker as the last declared gate, so a whole-offer apply is final-ready by
// construction). The pair keys on plan-execution.review reviewed/council OR a flow block (the P21
// trio); flow-check itself appears only under a flow block; source-size only over a minted practice.
export const buildOffer = (cwd, deps = {}) => {
  const scripts = deriveScripts(cwd, deps);
  const rs = reviewStateCandidate(cwd, deps);
  const fc = flowCheckCandidate(cwd, deps);
  const ss = sourceSizeCandidate(cwd, deps);
  const kl = kitLintCandidate(cwd, deps);
  const cc = coverageCheckCandidate(cwd, deps);
  // Decision 3 — the checker is never offered DEAD. The producer may come from this offer or from
  // a declaration the user already wrote by hand, so the rule reads the merged picture; a
  // declaration this preview cannot read degrades to a stated note, never to a silent withhold.
  const existing = declaredGatesBestEffort(cwd, deps);
  // The offered entries carry no marker and no claim, so the closed cmd world screens them; every
  // declared row is asked the ONE row question (readsAsCoverageProducer, through
  // coverageProducerPrecedes over the whole list), so a row claiming the checker never produces.
  const producerPresent =
    scripts.entries.some((entry) => matchesCoverageProducer(entry.cmd)) ||
    coverageProducerPrecedes(existing.gates, existing.gates.length, cwd);
  const withholdCoverage = cc.candidate !== null && !producerPresent;
  const coverageNote = withholdCoverage
    ? `the coverage-check candidate was withheld: no declared gate is a producer this kit reads, and none is offered — ${NO_PRODUCER_REMEDY}`
    : cc.note;
  // ALWAYS stated, not only when it changed the withhold: the preview would otherwise promise an
  // applicable offer over a declaration --apply is certain to refuse.
  const unreadableNote =
    existing.unreadable === null
      ? null
      : `the existing ${GATES_REL} could not be read (${existing.unreadable}) — this preview treated it as EMPTY, and --apply will refuse until it is fixed`;
  // An offer that lists nothing but the kit's own checkers reads like a clean offer; say the
  // consequence out loud (no command bodies are echoed — an unvetted body must never become one
  // keystroke from a declared, hook-auto-approvable gate). The offer-level fact is ALWAYS true; the
  // matrix claim and the advice are only true in ONE of three declaration states, and asserting
  // them in the other two would be the same false report this seam exists to remove:
  //   unreadable          → the empty gates array means UNPARSED, not undeclared: say nothing more;
  //   readable, no gate   → the claim and the advice both hold;
  //   readable, has gate  → a green matrix proves plenty and the user already declared their own.
  const declarationState =
    existing.unreadable !== null ? 'unreadable' : existing.gates.some((gate) => !isKitOwnedCheckerGate(gate, cwd)) ? 'has-gate' : 'no-gate';
  const noVerificationNote =
    scripts.entries.length > 0 || kl.candidate !== null
      ? null
      : `this offer adds no project-verification gate — nothing here runs your suite, linter or build${
          declarationState === 'no-gate'
            ? `, and none is declared either, so a green matrix would prove only that the kit's own checkers ran; declare your own in ${GATES_REL}`
            : ''
        }`;
  const candidates = [rs.candidate, fc.candidate, ss.candidate, kl.candidate, withholdCoverage ? null : cc.candidate].filter(Boolean);
  return {
    entries: [...scripts.entries, ...candidates],
    notes: [...scripts.notes, noVerificationNote, unreadableNote, rs.note, fc.note, ss.note, kl.note, coverageNote].filter(Boolean),
    // The script gates the unit-tests guard withheld, { id, path }: the signal the advisor reads, never the note's text.
    guardWithheld: scripts.guardWithheld,
  };
};

// The RUNNABLE apply invocation for a given project — this tool has no bin and no mode token, so
// the consent step must print the real command, never a bare `gates-init`. Consent integrity: a
// previewed --only subset is carried into the hint VERBATIM (ids are shell-safe by construction —
// kebabIdOf output / the fixed `review-state`), so following the hint can never widen the consent.
// Paths that do not survive double-quoting (the reviewStateCandidate screen, same pattern) make
// this return null — the preview then falls back to a generic, unquoted instruction.
export const applyInvocationFor = (cwd, onlyIds = []) => {
  const ownPath = fileURLToPath(import.meta.url);
  if (DQ_UNSAFE_PATH_PATTERN.test(ownPath) || DQ_UNSAFE_PATH_PATTERN.test(cwd)) return null;
  const only = onlyIds.map((id) => ` --only ${id}`).join('');
  return `node "${ownPath}" --cwd "${cwd}" --apply${only}`;
};

const GENERIC_APPLY_HINT = 're-run this same command with --apply [--only <id>]...';

export const formatPreview = (offer, applyInvocation = null, { explicitOnly = false } = {}) => {
  const lines = ['[agent-workflow-kit] gates fill preview (dry-run — nothing was written):'];
  if (!offer.entries.length) {
    lines.push('  nothing to offer — no seedable terminating verification scripts were found.');
  }
  for (const e of offer.entries) {
    lines.push(`  ${e.id}: ${e.cmd}   (${e.title})`);
  }
  for (const note of offer.notes) lines.push(`  note: ${note}`);
  if (offer.entries.length) {
    const suffix = explicitOnly ? '' : ' [--only <id>]...';
    lines.push(`  apply exactly the entries you consent to: ${applyInvocation ?? GENERIC_APPLY_HINT}${applyInvocation ? suffix : ''}`);
  }
  lines.push(`  ${TRUST_CHAIN_DISCLOSURE}`);
  return lines.join('\n');
};

// ── the existing declaration (the base every placement is computed against) ────────────
export const loadExistingDeclaration = (cwd, deps = {}) => {
  const read = deps.readFile ?? readFileSync;
  const lstat = deps.lstat ?? lstatSync;
  const full = join(cwd, GATES_REL);
  const leaf = lstatNoFollow(full, lstat);
  if (leaf === null) return { outcome: 'missing' };
  // Refuse a symlinked leaf HERE, before any read/parse — the atomic core would refuse it at write
  // time anyway, but the honest STOP names the symlink, not a misleading parse error on its target.
  if (leaf.isSymbolicLink()) {
    throw stop(`${GATES_REL} is a symlink — refusing to touch it (a write would clobber the link target)`);
  }
  const parsed = (() => {
    try {
      return JSON.parse(String(read(full, 'utf8')));
    } catch (err) {
      throw stop(`${GATES_REL}: malformed JSON (${err.message}) — fix it by hand; this preview never writes over a declaration it cannot parse`);
    }
  })();
  const gates = (() => {
    try {
      return validateDeclaration(parsed);
    } catch (err) {
      throw stop(`${err.message} — fix it by hand; this preview never writes over an invalid declaration`);
    }
  })();
  return { outcome: 'loaded', readme: typeof parsed._README === 'string' ? parsed._README : undefined, gates };
};

// The declaration as the OFFER sees it: read-only and non-fatal. The preview must survive a
// declaration --apply would refuse (missing, malformed, symlinked) — it just reports what it could
// not read, so the withhold is never blamed on the wrong cause.
const declaredGatesBestEffort = (cwd, deps = {}) => {
  try {
    const existing = loadExistingDeclaration(cwd, deps);
    return { gates: existing.outcome === 'loaded' ? existing.gates : [], unreadable: null };
  } catch (err) {
    return { gates: [], unreadable: err?.message ?? String(err) };
  }
};

const templateReadme = (deps = {}) => {
  const read = deps.readTemplate ?? readFileSync;
  try {
    const parsed = JSON.parse(String(read(TEMPLATE_PATH, 'utf8')));
    if (typeof parsed._README !== 'string') throw new Error('template has no _README');
    return parsed._README;
  } catch (err) {
    throw stop(`the bundled gates.json template is unreadable (${err.message}) — the kit install is incomplete`);
  }
};

export const readStampValue = (cwd, deps = {}) => {
  const read = deps.readFile ?? readFileSync;
  try {
    const v = String(read(join(cwd, STAMP_REL), 'utf8')).trim();
    return v.length ? v : null;
  } catch {
    return null;
  }
};

// ── the PLACEMENT rule (D-8) ───────────────────────────────────────────────────────────
// WHERE a consented entry lands. A blind append made the fill unusable on exactly the declarations
// it should serve best: the canonical coverage checker must be the LAST gate, so appending any
// other entry after it produced a declaration the written-declaration validator correctly reds —
// and the only way to consent to a new gate on a final-capable declaration was to hand-edit.
//
// The rule is one sentence: a non-checker entry goes BEFORE a trailing canonical checker, and before a
// gate that asks CI standing directly before that checker (spec ci-suite); everything else goes at the
// end. It is ADD-ONLY still — existing entries keep their relative order, none is
// modified or removed; only the insertion point moves. A consented CHECKER stays after the trailing
// one on purpose: two canonical checkers is a duplicate the validator must refuse by name, and
// hiding that shape behind a clever placement would refuse it for the wrong reason.
export const placeEntries = (existingGates, selected, projectDir) => {
  const last = existingGates[existingGates.length - 1];
  const isChecker = (gate) => canonicalCheckerGates([gate], projectDir).length === 1;
  if (last === undefined || !isChecker(last)) return [...existingGates, ...selected];
  const checkerAt = existingGates.length - 1;
  const insertAt = isCiSuiteCommand(existingGates[checkerAt - 1]?.cmd) ? checkerAt - 1 : checkerAt;
  return [
    ...existingGates.slice(0, insertAt),
    ...selected.filter((entry) => !isChecker(entry)),
    ...existingGates.slice(insertAt),
    ...selected.filter(isChecker),
  ];
};

// ── apply (write exactly the consented entries, each at its placement) ─────────────────
export const applyFill = ({ cwd, onlyIds = [] }, deps = {}) => {
  assertDocsAiDeployment(cwd, deps, { stop, noun: 'a gate declaration', rel: GATES_REL });
  const stampValue = readStampValue(cwd, deps);
  if (stampValue !== EXPECTED_WORKFLOW_VERSION) {
    throw stop(
      `--apply is deployment-gated: ${STAMP_REL} is ${stampValue ?? 'absent'} but this kit expects ` +
        `${EXPECTED_WORKFLOW_VERSION} (the preview works on any deployment; run upgrade first)`,
    );
  }
  const offer = buildOffer(cwd, deps);
  assertOnlyIdsOffered(offer, onlyIds); // BEFORE the empty-offer return — a typo is never masked
  if (!offer.entries.length) return { outcome: 'nothing', notes: offer.notes };
  const selected = onlyIds.length ? offer.entries.filter((e) => onlyIds.includes(e.id)) : offer.entries;

  const existing = loadExistingDeclaration(cwd, deps);
  const existingGates = existing.outcome === 'loaded' ? existing.gates : [];
  const existingIds = new Set(existingGates.map((g) => g.id));
  const collisions = selected.filter((e) => existingIds.has(e.id)).map((e) => e.id);
  if (collisions.length) {
    throw stop(
      `id collision — already declared in ${GATES_REL}: ${collisions.join(', ')} (add-only: the ` +
        `fill never modifies or removes an existing entry; pick the others with --only, or edit by hand)`,
    );
  }

  const merged = {
    _README: existing.outcome === 'loaded' && existing.readme !== undefined ? existing.readme : templateReadme(deps),
    gates: placeEntries(existingGates, selected, cwd),
  };
  validateDeclaration(merged); // every written declaration passes the runner's validator, always
  // Decision 4 — the coverage invariant is enforced on the declaration that GETS WRITTEN, not on
  // the offer: --only filters, the merge appends, and each of those still reaches a dead pair, a
  // producer landing after an already-last checker, or a second checker under another id.
  const defects = coverageDeclarationDefects(merged.gates, cwd);
  if (defects.length) throw stop(`${defects[0].message} — nothing was written`);
  const body = `${JSON.stringify(merged, null, 2)}\n`;
  const { writtenPath } = writeDocsAiFileAtomic(cwd, GATES_REL, body, deps, { stop, noun: 'a gate declaration' });
  const placed = selected.map((e) => e.id);
  // `appended` is the DEPRECATED alias of `placed`, carrying the same array: this result is a public
  // tools/ payload, and dropping a field an external consumer reads would make a placement rule a
  // BREAKING change. The name is the only thing that was ever wrong — the value never was.
  return { outcome: 'written', writtenPath, placed, appended: placed, notes: offer.notes };
};

// ── CLI ────────────────────────────────────────────────────────────────────────────────
export const parseArgs = (argv) => {
  const parsed = argv.reduce(
    (acc, a, i) => {
      if (acc.skip) return { ...acc, skip: false };
      if (a === '--help' || a === '-h') return { ...acc, help: true };
      // A consent-gated writer never lets a later flag silently decide whether it mutates:
      // mixed --dry-run/--apply is a usage error, whichever order they arrive in.
      if (a === '--dry-run') {
        if (acc.apply === true) throw usageFail('--dry-run and --apply are mutually exclusive — pick one');
        return { ...acc, apply: false, dryRunExplicit: true };
      }
      if (a === '--apply') {
        if (acc.dryRunExplicit) throw usageFail('--dry-run and --apply are mutually exclusive — pick one');
        return { ...acc, apply: true };
      }
      if (a === '--cwd') {
        const value = argv[i + 1];
        if (value === undefined || value.startsWith('-')) throw usageFail('--cwd needs a value: --cwd <dir>');
        return { ...acc, cwd: value, skip: true };
      }
      if (a === '--only') {
        const value = argv[i + 1];
        if (value === undefined || value.startsWith('-')) throw usageFail('--only needs a gate id');
        return { ...acc, only: [...acc.only, value], skip: true };
      }
      throw usageFail(`unknown argument: ${a}`);
    },
    { help: false, apply: false, dryRunExplicit: false, cwd: undefined, only: [], skip: false },
  );
  return parsed;
};

export const main = (argv = process.argv.slice(2), deps = {}) => {
  const log = deps.log ?? console.log;
  const error = deps.error ?? console.error;
  try {
    const args = parseArgs(argv);
    if (args.help) {
      log(USAGE);
      return EXIT_OK;
    }
    const cwd = resolve(args.cwd ?? process.cwd());
    assertDocsAiDeployment(cwd, deps, { stop, noun: 'a gate declaration', rel: GATES_REL });
    if (!args.apply) {
      const offer = buildOffer(cwd, deps);
      assertOnlyIdsOffered(offer, args.only); // a dry-run --only typo is loud too
      const filtered = args.only.length ? { ...offer, entries: offer.entries.filter((e) => args.only.includes(e.id)) } : offer;
      log(formatPreview(filtered, applyInvocationFor(cwd, args.only), { explicitOnly: args.only.length > 0 }));
      return EXIT_OK;
    }
    const result = applyFill({ cwd, onlyIds: args.only }, deps);
    if (result.outcome === 'nothing') {
      log('[agent-workflow-kit] nothing to offer — no seedable terminating verification scripts were found; wrote nothing.');
      for (const note of result.notes) log(`  note: ${note}`); // the user learns WHY (same note as the preview)
      return EXIT_OK;
    }
    log(`[agent-workflow-kit] declared ${result.placed.length} consented gate(s) in ${GATES_REL}: ${result.placed.join(', ')}`);
    for (const note of result.notes) log(`  note: ${note}`); // a mixed offer never silently omits what was screened
    log(`[agent-workflow-kit] ${TRUST_CHAIN_DISCLOSURE}`);
    return EXIT_OK;
  } catch (err) {
    error(err?.message ?? String(err));
    return err?.exitCode ?? EXIT_PRECONDITION;
  }
};

if (isDirectRun(import.meta.url)) process.exit(main(process.argv.slice(2)));
