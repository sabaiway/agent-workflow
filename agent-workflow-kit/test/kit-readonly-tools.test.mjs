// kit-readonly-tools.test.mjs — drift guards for the opt-in `velocity --kit-tools` tier (AD-040).
//
// Three families:
//   (a) tier ↔ catalog partition: every mode-backed tier tool maps to a catalog mode whose kind is
//       read-only or project-exec — run-gates.mjs the ONLY project-exec member — via a
//       hand-maintained frozen tool→mode map (commands.mjs is mode-keyed; a tool cannot be looked
//       up there directly, so the map is the pinned bridge and goes red on any repartition).
//   (b) the 5 non-mode-backed tools (no catalog entry exists) get a dedicated writes-nothing
//       read-only assertion over their sources instead; a tier tool's OWN source may spawn one
//       declared read-only git query, pinned in its exact form, and any query its imported readers
//       run is DECLARED beside it, never walked.
//   (c) dead-rule prevention (Decision 5): a seeded tier entry equals its documented dispatch line
//       in references/modes/velocity.md with ${CLAUDE_SKILL_DIR} replaced by the resolved skill dir
//       (and ${PROJECT_ROOT} into the run-gates --cwd slot), UNQUOTED — prefix for the wildcard
//       class, equality for the exact class. A spelling mismatch (quoting, relative-vs-absolute)
//       makes a rule silently dead; this test is the mechanism that catches it.
//
// Dev-only repo test (test/ is outside the package `files` whitelist — not shipped in the tarball).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BRIDGE_REVIEW_WRAPPERS,
  KIT_READONLY_TOOLS,
  KIT_RUN_GATES_TOOL,
  KIT_WRITER_PREVIEW_TOOLS,
  deriveKitToolsAllowlist,
} from '../tools/velocity-profile.mjs';
import { kindOf, READ_ONLY, WRITER, PROJECT_EXEC } from '../tools/commands.mjs';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const VELOCITY_MODE = readFileSync(join(kitRoot, 'references', 'modes', 'velocity.md'), 'utf8');
const SKILL_DIR_VAR = '${CLAUDE_SKILL_DIR}';
const PROJECT_ROOT_VAR = '${PROJECT_ROOT}';

// ── (a) the hand-maintained frozen tool→mode partition map ──────────────────
// 10 mode-backed tier tools; the 5 non-mode-backed tools have no catalog entry (checked in (b)).
const MODE_BACKED_TOOL_TO_MODE = Object.freeze({
  'tools/recipes.mjs': 'recipes',
  'tools/procedures/cli.mjs': 'procedures',
  'tools/family-registry.mjs': 'status',
  'tools/detect-backends.mjs': 'backends',
  'tools/commands.mjs': 'help',
  'tools/review-state.mjs': 'review-state',
  'tools/recommendations.mjs': 'recommendations',
  'tools/run-gates.mjs': 'gates',
  'tools/control-bytes.mjs': 'control-bytes',
  'tools/robustness-brief.mjs': 'robustness-brief',
});
// Mode-backed tools whose OWN source needs a purity scan join (b); declared queries stay pinned exactly.
const SCANNED_MODE_BACKED = Object.freeze(['tools/control-bytes.mjs', 'tools/robustness-brief.mjs']);
// Non-mode-backed tier tools: invoked directly, with no `/agent-workflow-kit <mode>` router entry.
// repo-search is here rather than behind a mode BECAUSE of what it is for — a mode doc would tell
// the agent to compose a shell form again, which is the exact reflex the lane exists to remove.
const NON_MODE_BACKED = Object.freeze([
  'tools/manifest/validate.mjs',
  'tools/release-scan.mjs',
  'tools/repo-search.mjs',
  'tools/path-inventory.mjs',
  'tools/review-rounds-cli.mjs',
]);
// The processes a tool's OWN source spawns: read-only git queries, one LIST of argv literals per
// tool, each present exactly once; the transitive set is DECLARED from the import list, not walked.
// The import surface is pinned byte-for-byte; SPAWN_MENTIONS pins the runner-name count (a new mention is a new spawn site).
const READ_ONLY_GIT_QUERY = Object.freeze({
  'tools/review-rounds-cli.mjs': ["run('git', ['rev-parse', '--show-toplevel']"],
  'tools/control-bytes.mjs': [
    "['ls-files', '-s', '-z']",
    "['ls-files', '--others', '--exclude-standard', '-z']",
    "['check-attr', '--stdin', '-z', 'binary', 'diff']",
    "['config', '--type=bool', '--get', 'core.symlinks']",
    "['ls-files', '-v', '-z']",
  ],
});
const TRANSITIVE_GIT_QUERY = Object.freeze({
  'tools/review-rounds-cli.mjs': [['tools/core-evidence-receipts.mjs', "['rev-parse', '--absolute-git-dir']"]],
  'tools/control-bytes.mjs': [['tools/git-env.mjs', "['rev-parse', arg]"]],
});
const SPAWN_MENTIONS = Object.freeze({ 'tools/review-rounds-cli.mjs': 4, 'tools/control-bytes.mjs': 2 });
const ALLOWED_IMPORTS = Object.freeze({
  'tools/review-rounds-cli.mjs': [
    "import { realpathSync } from 'node:fs';",
    "import { isAbsolute, relative, resolve, sep } from 'node:path';",
    "import { spawnSync } from 'node:child_process';",
    "import { isDirectRun } from './direct-run.mjs';",
    "import { uncarriableArtifactByte } from './repo-lex.mjs';",
    "import { readReceipts, resolveReceiptsPath } from './core-evidence.mjs';",
    "import { loadConfig } from './orchestration-config.mjs';",
    "import { ACTIVITIES, composeReadiness, requiredBackendsForConfiguredRecipe } from './recipes.mjs';",
    "import { groupRounds, renderRounds } from './review-rounds.mjs';",
  ],
  'tools/control-bytes.mjs': [
    "import { closeSync, constants as fsConstants, fstatSync, lstatSync, openSync, readSync, readlinkSync, realpathSync, statSync } from 'node:fs';",
    "import { spawnSync } from 'node:child_process';",
    "import { composeUsageRefusal } from '../references/scripts/shared/index.mjs';",
    "import { composeCheckerBlock, runCheckerTail } from './checker-block/index.mjs';",
    "import { isDirectRun } from './direct-run.mjs';",
    "import { probeRegularFileNoFollow, readFileBytesNoFollowCapped } from './fs-read-nofollow.mjs';",
    "import { GIT_MAX_BUFFER, parseIndexEntries, resolveGitLocation, withGitPath } from './git-env.mjs';",
    "import { isRefusedControlByte, renderPathForDisplay } from './repo-lex.mjs';",
  ],
});
// Writer previews are exact BECAUSE these are writers — the map pins that they stay writers.
const PREVIEW_TOOL_TO_MODE = Object.freeze({
  'tools/velocity-profile.mjs': 'velocity',
  'tools/cheap-agents.mjs': 'agents',
  'tools/gate-hook.mjs': 'hook',
});

describe('kit-tools tier ↔ commands.mjs catalog partition', () => {
  it('the tier is exactly the 10 mode-backed tools + the 5 non-mode-backed direct tools (set equality) (spec:robustness-literals/S6)', () => {
    const expected = [...Object.keys(MODE_BACKED_TOOL_TO_MODE), ...NON_MODE_BACKED].sort();
    assert.deepEqual([...KIT_READONLY_TOOLS].sort(), expected);
  });

  it('every mode-backed tier tool maps to a read-only or project-exec catalog mode', () => {
    for (const [tool, mode] of Object.entries(MODE_BACKED_TOOL_TO_MODE)) {
      const kind = kindOf(mode);
      assert.ok(
        kind === READ_ONLY || kind === PROJECT_EXEC,
        `${tool} → mode "${mode}" has kind "${kind}" — a tier tool must be read-only or project-exec`,
      );
    }
  });

  it('run-gates.mjs is the ONLY project-exec member of the tier', () => {
    const projectExec = Object.entries(MODE_BACKED_TOOL_TO_MODE).filter(([, mode]) => kindOf(mode) === PROJECT_EXEC);
    assert.deepEqual(projectExec, [[KIT_RUN_GATES_TOOL, 'gates']]);
  });

  it('every preview tool maps to a WRITER catalog mode (previews are exact because these write)', () => {
    assert.deepEqual([...KIT_WRITER_PREVIEW_TOOLS].sort(), Object.keys(PREVIEW_TOOL_TO_MODE).sort());
    for (const [tool, mode] of Object.entries(PREVIEW_TOOL_TO_MODE)) {
      assert.equal(kindOf(mode), WRITER, `${tool} → mode "${mode}" must be a writer`);
    }
  });
});

// ── (b) the non-mode-backed tools: writes-nothing read-only assertion ───────
describe('non-mode-backed tier tools write nothing', () => {
  const WRITE_API_PATTERN =
    /writeFileSync|appendFileSync|mkdirSync|rmSync|renameSync|unlinkSync|createWriteStream|copyFileSync/u;
  const EXEC_API_PATTERN = /node:child_process|execSync|execFileSync|\bexec\(|\bspawn\(/u;

  for (const rel of [...NON_MODE_BACKED, ...SCANNED_MODE_BACKED]) {
    it(`${rel} carries no write API, and no exec API beyond its declared read-only git queries (own, and transitive by declaration)`, () => {
      const source = readFileSync(join(kitRoot, rel), 'utf8');
      assert.doesNotMatch(source, WRITE_API_PATTERN, `${rel} must stay a pure reader`);
      const queries = READ_ONLY_GIT_QUERY[rel];
      if (queries === undefined) {
        assert.doesNotMatch(source, EXEC_API_PATTERN, `${rel} must spawn nothing`);
        return;
      }
      for (const query of queries) {
        assert.equal(source.split(query).length, 2, `${rel} carries its declared read-only git query ${query} exactly once in its own source`);
      }
      assert.deepEqual(source.split('\n').filter((line) => line.startsWith('import ')), ALLOWED_IMPORTS[rel], `${rel}: the import surface is pinned — update ALLOWED_IMPORTS deliberately`);
      assert.doesNotMatch(source, /\bimport\s*\(/u, `${rel}: a dynamic import evades the pinned import surface`);
      for (const [module, argv] of TRANSITIVE_GIT_QUERY[rel]) {
        assert.ok(readFileSync(join(kitRoot, module), 'utf8').includes(argv), `${module} carries the declared transitive query ${argv}`);
      }
      assert.equal(source.split('spawnSync').length, SPAWN_MENTIONS[rel] + 1, `${rel} names spawnSync exactly ${SPAWN_MENTIONS[rel]} times (the import and the injectable defaults) — a new mention is a new spawn site until declared`);
      assert.doesNotMatch(source, /execSync|execFileSync|\bexec\(|\bspawn\(/u, `${rel} spawns nothing else`);
    });
  }
});

// ── (c) dead-rule prevention: documented dispatch line ⇄ seeded byte-form ───
describe('dead-rule prevention — velocity.md tier dispatch lines match the seeded byte-forms', () => {
  const PROJECT_ROOT = '/tmp/kit-readonly-tools-fixture';
  const derived = deriveKitToolsAllowlist({ projectDir: PROJECT_ROOT });

  // The tier subsection is the single checkable documented-invocation source (Decision 5).
  const sectionStart = VELOCITY_MODE.indexOf('--kit-tools` tier');
  assert.notEqual(sectionStart, -1, 'velocity.md must carry the --kit-tools tier subsection');
  const sectionEnd = VELOCITY_MODE.indexOf('**Invariants:**', sectionStart);
  const tierSection = VELOCITY_MODE.slice(sectionStart, sectionEnd === -1 ? VELOCITY_MODE.length : sectionEnd);
  const documentedLines = [...tierSection.matchAll(/`(node \$\{CLAUDE_SKILL_DIR\}[^`]*)`/gu)].map((m) => m[1]);
  const substitute = (line) => line.replaceAll(SKILL_DIR_VAR, kitRoot).replaceAll(PROJECT_ROOT_VAR, PROJECT_ROOT);
  const linesFor = (rel) => documentedLines.filter((line) => line.includes(`/${rel}`));

  it('documents exactly one covered dispatch line per tier tool + per preview tool', () => {
    for (const rel of [...KIT_READONLY_TOOLS, ...KIT_WRITER_PREVIEW_TOOLS]) {
      assert.equal(linesFor(rel).length, 1, `velocity.md tier subsection must document exactly one line for ${rel}`);
    }
  });

  it('each wildcard-class documented line starts with the seeded prefix at a word boundary', () => {
    for (const rel of KIT_READONLY_TOOLS) {
      if (rel === KIT_RUN_GATES_TOOL) continue;
      const prefix = `node ${join(kitRoot, rel)}`;
      assert.equal(derived.includes(`Bash(${prefix}:*)`), true, `seeded wildcard entry for ${rel}`);
      const line = substitute(linesFor(rel)[0]);
      assert.ok(
        line === prefix || (line.startsWith(prefix) && line[prefix.length] === ' '),
        `${rel}: documented "${line}" must start with the seeded prefix "${prefix}"`,
      );
    }
  });

  it('the run-gates documented line equals the seeded exact root-pinned byte-string', () => {
    const line = substitute(linesFor(KIT_RUN_GATES_TOOL)[0]);
    assert.equal(line, `node ${join(kitRoot, KIT_RUN_GATES_TOOL)} --cwd ${PROJECT_ROOT}`);
    assert.equal(derived.includes(`Bash(${line})`), true, 'the exact run-gates entry matches its documented line');
  });

  it('each preview documented line equals its seeded exact byte-string', () => {
    for (const rel of KIT_WRITER_PREVIEW_TOOLS) {
      const line = substitute(linesFor(rel)[0]);
      assert.equal(line, `node ${join(kitRoot, rel)}`, `${rel}: the preview byte-form is the arg-free dry-run`);
      assert.equal(derived.includes(`Bash(${line})`), true, rel);
    }
  });

  it('documented lines are UNQUOTED (a quoted invocation is a different byte string — a dead rule)', () => {
    for (const line of documentedLines) {
      assert.doesNotMatch(line, /["']/u, `quoted spelling in "${line}" would seed a dead rule`);
    }
  });
});

// ── (c2) dead-rule prevention, bridge tier (AD-044 Plan 4): documented byte-form ⇄ seeded form ──
describe('dead-rule prevention — velocity.md bridge-tier byte-forms match the seeded forms', () => {
  const sectionStart = VELOCITY_MODE.indexOf('**The `--bridge-tier`');
  assert.notEqual(sectionStart, -1, 'velocity.md must carry the --bridge-tier subsection');

  it('the bridge subsection sits AFTER the kit-tools Invariants (outside the (c) extraction range)', () => {
    assert.ok(sectionStart > VELOCITY_MODE.indexOf('**Invariants:**'), 'the quoted grounding line must never enter the kit-tools UNQUOTED scan');
  });

  it('documented bridge byte-forms equal the used bridges seeded forms (spec:velocity-profile/S12)', async () => {
    const { usedBridges, bundledSandboxRecipe } = await import('./../tools/bridge-sandbox-recipe.mjs');
    assert.equal(typeof usedBridges, 'function', 'usedBridges is not exported yet (S2-15)');
    const config = { 'plan-execution': { review: 'council', execute: 'delegated' } };
    const readiness = ['antigravity-cli-bridge', 'codex-cli-bridge'].map((name) => ({ name, readiness: 'ready' }));
    const derived = bundledSandboxRecipe(usedBridges(config, readiness), { userServicesFile: join(kitRoot, 'absent-services.json') });
    const listStart = VELOCITY_MODE.indexOf('The seeded byte-forms', sectionStart);
    const listEnd = VELOCITY_MODE.indexOf('\n**Consented posture', listStart);
    assert.ok(listStart > sectionStart && listEnd > listStart, 'the bridge-tier seeded byte-form list is bounded');
    const byteFormList = VELOCITY_MODE.slice(listStart, listEnd);
    const documented = [...byteFormList.matchAll(/`([^`]+)`/gu)].map((match) => match[1]);
    const exclusionLines = byteFormList.split('\n').filter((line) => /excludedCommands|exclusion/iu.test(line));
    const expectedExclusions = [...BRIDGE_REVIEW_WRAPPERS, 'codex-exec'].map((wrapper) => `${wrapper} *`).sort();
    assert.deepEqual([...derived.excludedCommands].sort(), expectedExclusions);
    for (const wrapper of BRIDGE_REVIEW_WRAPPERS) {
      assert.ok(derived.allow.includes(`Bash(${wrapper} code:*)`), `the seeded form matches for ${wrapper}`);
      assert.ok(!derived.allow.includes(`Bash(${wrapper}:*)`), `the BARE prefix (covers plan/diff file args) is never seeded for ${wrapper}`);
      assert.ok(!documented.includes(`Bash(${wrapper}:*)`), `no documented bare prefix for ${wrapper}`);
    }
    assert.ok(derived.allow.includes(`Bash(node "${kitRoot}/tools/grounding/cli.mjs":*)`), 'the seeded grounding rule is present');
    for (const entry of [...derived.allow, ...derived.excludedCommands]) {
      assert.ok(documented.includes(entry.replaceAll(kitRoot, SKILL_DIR_VAR)), `documented seeded byte-form: ${entry}`);
    }
    for (const wrapper of [...BRIDGE_REVIEW_WRAPPERS, 'codex-exec']) {
      assert.ok(exclusionLines.every((line) => !line.includes(`\`${wrapper}\``)), `no documented bare exclusion for ${wrapper}`);
    }
    for (const entry of derived.allow) {
      assert.doesNotMatch(entry, /codex-exec|agy-run/);
    }
  });

  it('both bundled codex-exec runtime hint arms name the wildcard exclusion (spec:velocity-profile/S11)', () => {
    const source = readFileSync(join(kitRoot, 'bridges/codex-cli-bridge/bin/codex-exec.sh'), 'utf8');
    const scan = source.match(/^aw_scan_nested_sandbox\(\) \{[\s\S]*?^\}/mu)?.[0];
    assert.ok(scan, 'the bundled nested-sandbox hint function is present');
    for (const arm of ['hint', 'warning']) {
      const block = scan.match(new RegExp(`echo "${arm}:[\\s\\S]*?return 0`, 'u'))?.[0];
      assert.ok(block, `the ${arm} arm is present`);
      const message = [...block.matchAll(/echo "(.*)" >&2/gu)].map((match) => match[1].trim()).join(' ');
      assert.match(message, /codex-exec \*[^.]*excludedCommands|excludedCommands[^.]*codex-exec \*/u, `${arm}: excludedCommands entry must name codex-exec *`);
      assert.doesNotMatch(message, /add\s+(?:it|[\\"'`]*codex-exec[\\"'`]*)\s+to[^.]*excludedCommands/u, `${arm}: no bare or unnamed excludedCommands entry`);
    }
  });
});
