// gate-approve-hook.test.mjs — acceptance spec for the PreToolUse gate-approval hook
// (references/hooks/gate-approve.mjs). Hermetic: the ladder is exercised through `runHook` with
// injected env/realpath/readFile; the stdin/stdout/exit contract through REAL child-process
// spawns in a scratch project. Monorepo-only (test/ is not shipped).
//
// The load-bearing claims pinned here:
//   • approval is byte-exact + root-invariant + mode-fenced — the whole AD-021 vulnerability
//     class (append/prepend/normalize/subdir variants) never yields an `allow`;
//   • validation parity with run-gates.mjs in BOTH directions (template + live declaration
//     accepted; the runner's invalid matrix approves nothing);
//   • a command no rung approves gets no decision whatever residual form it carries: the hook never asks;
//   • the fail-safe is DECOUPLED: a broken declaration darkens only ladder (a);
//   • NO anomaly path ever exits 2 (exit 2 is an immediate block).

import { describe, it, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

import { GATES, LANES } from '../../agent-workflow-memory/references/scripts/shared/index.mjs';
import {
  ALLOW_PERMISSION_MODES,
  BASH_TOOL_NAME,
  DECISION_ALLOW,
  GATES_REL,
  LANES_REL,
  READ_LANE_KEY,
  HOOK_EVENT_NAME,
  decideBashCall,
  formatDecision,
  isReadLaneCommand,
  readDeclarationGates,
  readReadLaneEnabled,
  runHook,
  validateDeclarationShape,
} from '../references/hooks/gate-approve.mjs';
import { validateDeclaration as runnerValidateDeclaration } from '../tools/run-gates.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const HOOK_PATH = join(HERE, '..', 'references', 'hooks', 'gate-approve.mjs');
const TEMPLATE_PATH = join(HERE, '..', 'references', 'templates', 'gates.json');

// This repo's live 10-gate declaration, embedded as a FIXTURE (docs/ai is hidden/machine-local
// here — the test must stay green on a checkout without it). Kept verbatim, `_README` included:
// the validation-parity claim covers real declarations, not synthetic minimal ones.
const LIVE_DECLARATION = {
  _README:
    "This repo's gate declaration (machine-local — docs/ai is hidden here). Run all: node agent-workflow-kit/tools/run-gates.mjs (or /agent-workflow-kit gates); one: --only <id>. Each cmd is ONE bash command line (the unit-test matrix needs brace+glob expansion). Declares WHAT to check, never who executes it.",
  gates: [
    {
      id: 'unit-tests',
      title: 'Unit tests — full package matrix (node --test)',
      cmd: 'node --test agent-workflow-memory/{scripts,references/scripts,bin}/*.test.mjs agent-workflow-kit/{tools,tools/manifest,references/scripts,bin}/*.test.mjs agent-workflow-kit/test/*.test.mjs agent-workflow-engine/test/*.test.mjs antigravity-cli-bridge/bin/*.test.mjs codex-cli-bridge/bin/*.test.mjs scripts/release/*.test.mjs scripts/sync-mirrors.test.mjs',
    },
    {
      id: 'manifest-validate',
      title: 'Family manifest validate (--strict, 5 dirs)',
      cmd: 'node agent-workflow-kit/tools/manifest/validate.mjs --strict agent-workflow-memory agent-workflow-kit codex-cli-bridge antigravity-cli-bridge agent-workflow-engine',
    },
    {
      id: 'release-skill-exists',
      title: 'Local release-cycle skill present (release-scan silently skips absent targets)',
      cmd: 'test -f .claude/skills/release-cycle/SKILL.md',
    },
    {
      id: 'release-scan',
      title: 'Release scan — no AI attribution (5 dirs + workflows + root README/CHANGELOG + release scripts + mirror-sync pair + local release skill)',
      cmd: 'node agent-workflow-kit/tools/release-scan.mjs agent-workflow-memory agent-workflow-kit codex-cli-bridge antigravity-cli-bridge agent-workflow-engine .github/workflows README.md CHANGELOG.md scripts/release scripts/sync-mirrors*.mjs .claude/skills/release-cycle',
    },
    { id: 'docs-caps', title: 'Docs frontmatter caps', cmd: 'node scripts/check-docs-size.mjs' },
    { id: 'docs-index', title: 'Docs index freshness', cmd: 'node scripts/check-docs-size.mjs --check-index' },
    { id: 'changelog-rotation', title: 'Changelog rotation headroom (--check)', cmd: 'node scripts/archive-changelog.mjs --check' },
    { id: 'issues-rotation', title: 'Known-issues rotation headroom (--check)', cmd: 'node scripts/archive-issues.mjs --check' },
    { id: 'decisions-rotation', title: 'ADR cascade headroom, 3 tiers (--check)', cmd: 'node scripts/archive-decisions.mjs --check' },
    {
      id: 'review-state',
      title: 'Review receipts current for the uncommitted tree (AD-038)',
      cmd: 'node agent-workflow-kit/tools/review-state.mjs --check',
    },
  ],
};

const ROOT = '/proj';
const SUBDIR = '/proj/sub';
const ENOENT_ERROR = () => Object.assign(new Error('ENOENT'), { code: 'ENOENT' });

// Hermetic deps: identity realpath, an env pinning the project root, a readFile serving exactly
// one declaration (an `undefined` declaration = a missing gates.json).
const hookDeps = (declaration) => ({
  env: { CLAUDE_PROJECT_DIR: ROOT },
  realpath: (path) => path,
  readFile: (path) => {
    if (path === join(ROOT, GATES_REL) && declaration !== undefined) {
      return typeof declaration === 'string' ? declaration : JSON.stringify(declaration);
    }
    throw ENOENT_ERROR();
  },
});

// Like hookDeps, but also serves docs/ai/lanes.json (the opt-in read-lane config). `laneConfig`
// undefined = the file is ABSENT (lane dark, the 1.47.0 characterization); a string is served raw
// (malformed-JSON cases); an object is JSON-stringified.
const hookDepsLane = (declaration, laneConfig) => ({
  env: { CLAUDE_PROJECT_DIR: ROOT },
  realpath: (path) => path,
  readFile: (path) => {
    if (path === join(ROOT, GATES_REL) && declaration !== undefined) {
      return typeof declaration === 'string' ? declaration : JSON.stringify(declaration);
    }
    if (path === join(ROOT, LANES_REL) && laneConfig !== undefined) {
      return typeof laneConfig === 'string' ? laneConfig : JSON.stringify(laneConfig);
    }
    throw ENOENT_ERROR();
  },
});

const bashPayload = (command, over = {}) =>
  JSON.stringify({ tool_name: BASH_TOOL_NAME, tool_input: { command }, cwd: ROOT, permission_mode: 'default', ...over });

const decisionOf = (result) => result?.permissionDecision ?? null;

const SEARCH_TOOL_PATH = 'agent-workflow-kit/tools/repo-search.mjs';
const INVENTORY_TOOL_PATH = 'agent-workflow-kit/tools/path-inventory.mjs';
const searchRunWithRedirect = `node ${SEARCH_TOOL_PATH} --pattern x > out`;
const CORE_WITH_RESIDUAL = 'grep x file > out';

// ── ladder (a): declared-gate exact match ─────────────────────────────────────────────

describe('declared-gate exact match approves (byte-exact, trim-only tolerance)', () => {
  for (const gate of LIVE_DECLARATION.gates) {
    it(`approves the live "${gate.id}" gate cmd byte-exact`, () => {
      const result = runHook(bashPayload(gate.cmd), hookDeps(LIVE_DECLARATION));
      assert.equal(decisionOf(result), DECISION_ALLOW);
      assert.match(result.permissionDecisionReason, new RegExp(`"${gate.id}"`, 'u'));
    });
  }

  it('tolerates leading/trailing whitespace ONLY (trim, no other normalization)', () => {
    const cmd = LIVE_DECLARATION.gates[0].cmd;
    const result = runHook(bashPayload(`  ${cmd}\t`), hookDeps(LIVE_DECLARATION));
    assert.equal(decisionOf(result), DECISION_ALLOW);
  });

  it('an undeclared command gets NO decision', () => {
    assert.equal(runHook(bashPayload('node scripts/undeclared.mjs'), hookDeps(LIVE_DECLARATION)), null);
  });
});

// ── the AD-021 vulnerability class: never an allow ────────────────────────────────────

describe('the vulnerability class is REJECTED — no allow emitted', () => {
  const cmd = 'node --test agent-workflow-kit/test/*.test.mjs';
  const declaration = { gates: [{ id: 'a', title: 'A', cmd }] };
  const variants = [
    ['appended `; rm -rf /`', `${cmd}; rm -rf /`],
    ['appended `> pwned`', `${cmd} > pwned`],
    ['appended `>> pwned`', `${cmd} >> pwned`],
    ['appended `$(evil)`', `${cmd} $(evil)`],
    ['appended backticks', `${cmd} \`evil\``],
    ['appended `&& git push`', `${cmd} && git push`],
    ['prepended `env X=1 `', `env X=1 ${cmd}`],
    ['inner whitespace collapsed', cmd.replace('node --test', 'node  --test')],
    ['case-changed', cmd.replace('node', 'Node')],
  ];
  for (const [name, variant] of variants) {
    it(`${name} → not approved`, () => {
      const result = runHook(bashPayload(variant), hookDeps(declaration));
      assert.notEqual(decisionOf(result), DECISION_ALLOW);
    });
  }

  it('the byte-exact declared cmd from a SUBDIRECTORY of the project root → not approved', () => {
    const result = runHook(bashPayload(cmd, { cwd: SUBDIR }), hookDeps(declaration));
    assert.notEqual(decisionOf(result), DECISION_ALLOW);
  });
});

// ── validation parity with run-gates.mjs, BOTH directions ────────────────────────────

describe('declaration validation parity with run-gates.mjs', () => {
  const shippedTemplate = JSON.parse(readFileSync(TEMPLATE_PATH, 'utf8'));
  const runnerAccepts = (parsed) => {
    try {
      runnerValidateDeclaration(parsed);
      return true;
    } catch {
      return false;
    }
  };

  it('the shipped references/templates/gates.json is VALID (carries _README)', () => {
    assert.equal(typeof shippedTemplate._README, 'string');
    assert.equal(validateDeclarationShape(shippedTemplate).ok, true);
  });

  it("this repo's live 10-gate declaration is VALID (carries _README)", () => {
    const validated = validateDeclarationShape(LIVE_DECLARATION);
    assert.equal(validated.ok, true);
    assert.equal(validated.gates.length, 10);
  });

  // The run-gates.test.mjs invalid-declaration matrix, mirrored: a declaration the runner
  // rejects never auto-approves anything.
  const invalidMatrix = [
    ['a non-object top level', []],
    ['an unknown top-level key', { gates: [], lanes: {} }],
    ['a non-string _README', { _README: 42, gates: [] }],
    ['a missing gates array', { _README: 'x' }],
    ['a non-object gate entry', { gates: ['nope'] }],
    ['an unknown gate key', { gates: [{ id: 'a', title: 'A', cmd: 'x', model: 'haiku' }] }],
    ['a missing cmd', { gates: [{ id: 'a', title: 'A' }] }],
    ['an empty title', { gates: [{ id: 'a', title: '  ', cmd: 'x' }] }],
    ['a non-kebab id', { gates: [{ id: 'Unit_Tests', title: 'A', cmd: 'x' }] }],
    ['an embedded newline in cmd', { gates: [{ id: 'a', title: 'A', cmd: 'echo x\nrm -rf y' }] }],
    ['a duplicate id', { gates: [{ id: 'a', title: 'A', cmd: 'x' }, { id: 'a', title: 'B', cmd: 'y' }] }],
  ];
  for (const [name, parsed] of invalidMatrix) {
    it(`rejects ${name} — and approves nothing from it`, () => {
      assert.equal(validateDeclarationShape(parsed).ok, false);
      assert.notEqual(decisionOf(runHook(bashPayload('x'), hookDeps(parsed))), DECISION_ALLOW);
    });
  }

  // The OPTIONAL lcovProducer marker: the two validators must land on the SAME verdict per row, or
  // a marker-carrying declaration the runner runs happily would silently lose auto-approval here
  // (hook stricter) — or a malformed marker the runner refuses would still approve commands (hook
  // looser). Both directions are the point, so every row asserts both sides.
  const MARKED_CMD = 'pnpm vitest run --coverage';
  const marked = (marker) => ({ gates: [{ id: 'suite', title: 'Suite', cmd: MARKED_CMD, lcovProducer: marker }] });
  const markerMatrix = [
    ['the literal true', marked(true), true],
    ['the literal false', marked(false), true],
    ['a string "true"', marked('true'), false],
    ['a null marker', marked(null), false],
    ['a numeric marker', marked(1), false],
    ['the marker beside an unknown key', { gates: [{ id: 'suite', title: 'Suite', cmd: MARKED_CMD, lcovProducer: true, model: 'haiku' }] }, false],
  ];
  for (const [name, parsed, accepted] of markerMatrix) {
    it(`lcovProducer — ${name}: runner and hook agree (${accepted ? 'accepted' : 'rejected'})`, () => {
      assert.equal(runnerAccepts(parsed), accepted, 'the runner side of the row');
      assert.equal(validateDeclarationShape(parsed).ok, accepted, 'the hook side of the row');
    });
  }

  it('a marker-carrying declaration still AUTO-APPROVES its byte-exact declared cmd', () => {
    // Parity as a boolean is not the whole claim: the accepted declaration must still reach ladder
    // (a) and approve, or the marker would cost the project its velocity tier in practice.
    assert.equal(decisionOf(runHook(bashPayload(MARKED_CMD), hookDeps(marked(true)))), DECISION_ALLOW);
    assert.notEqual(decisionOf(runHook(bashPayload(MARKED_CMD), hookDeps(marked('true')))), DECISION_ALLOW);
  });

  // A placed hook that predates a gate key treats it as unknown and goes DARK: auto-approval off,
  // every gate prompting again, no error anywhere. That silence is why the advisor names a placed
  // hook that is not current.
  it('a key this hook does not know darkens ladder (a) SILENTLY — auto-approval off, exit 0, no crash', () => {
    const fromTheFuture = { gates: [{ id: 'suite', title: 'Suite', cmd: MARKED_CMD, lcovProducerV2: true }] };
    assert.equal(validateDeclarationShape(fromTheFuture).ok, false, 'an unknown gate key is not a shape this hook can honor');
    assert.equal(readDeclarationGates('/anywhere', { readFile: () => JSON.stringify(fromTheFuture) }), null, 'so the declaration reads as none at all');
    // NULL, not a block: the hook emits no decision at all, so the host falls back to its ordinary
    // prompt. A darkened declaration must never become an exit-2 refusal of the user's own command.
    assert.equal(runHook(bashPayload(MARKED_CMD), hookDeps(fromTheFuture)), null, 'the cmd the runner runs happily stops auto-approving');
  });

  it('accepts/rejects EXACTLY where the runner does (shared-fixture cross-check)', () => {
    const fixtures = [
      shippedTemplate,
      LIVE_DECLARATION,
      { gates: [{ id: 'a', title: 'A', cmd: 'x' }] },
      { _README: 'doc', gates: [] },
      ...invalidMatrix.map(([, parsed]) => parsed),
      ...markerMatrix.map(([, parsed]) => parsed),
    ];
    for (const fixture of fixtures) {
      assert.equal(validateDeclarationShape(fixture).ok, runnerAccepts(fixture));
    }
  });
});

// ── no rung, no decision ──────────────────────────────────────────────────────────────

describe('the hook never asks: a command no rung approves gets no decision', () => {
  const noDeclaration = hookDeps(undefined);
  const laneOn = hookDepsLane(undefined, { readLane: true });
  const toolPaths = [SEARCH_TOOL_PATH, INVENTORY_TOOL_PATH];
  const coreCommands = [
    'grep pattern file > out',
    'grep pattern file >> out',
    'grep pattern file 1> out',
    'grep pattern file 2> out',
    'grep pattern file &> out',
    'grep pattern file >| out',
    'cat $(evil) file',
    'cat `evil` file',
    'cat <(touch pwned)',
    'git log --output=stolen',
    'git log --output=stolen.txt',
    'git diff --output f',
    'git diff --output stolen.txt',
    'git diff --output-indicator-new=X',
    'git status && git log --output=f',
    'git log --output=f $(x) > y',
    'git log "--output=out"',
    "git diff '--output' out",
    'git show \\--output=out',
    'grep -n "a>b" file',
    'grep ${ ls; } file',
    'grep ${| ls; } file',
    'grep ${\n ls; } file',
    'grep ${\r ls; } file',
    'git log --outp\\\nut=f',
    'grep ${\\\n ls; } file',
    'git log --out"put"=target',
    "git log --out'put'=target",
    'git log --out\\put=target',
    'git log --outpu[t]=target',
    'git log --out{put}=target',
    'cat $(rm x)',
    'cat `rm x`',
    'cat <(rm x)',
    'cat >(rm x)',
    'git log ${ rm x; }',
    'grep -rn "never deny\\|never \\`deny\\`\\|NEVER emits" agent-workflow-kit --output=f',
    'grep needle file # 2>/dev/null',
    'grep needle file # > out',
    'grep x f >&12file',
    `grep x f >/dev/null${String.fromCodePoint(0x00a0)}sink`,
    ['cat <<A', "'", 'A', '$(touch owned)', 'cat <<B', "'", 'B'].join('\n'),
    'grep -rln "2>/dev/null" agent-workflow-kit',
    'grep -rn "=>" src',
    'grep -rn "x" dirs 2>&1 | head -20',
    'ls 1>&2',
  ];
  const toolRuns = [
    searchRunWithRedirect,
    `node ${SEARCH_TOOL_PATH} --pattern "a>b"`,
    `node ${SEARCH_TOOL_PATH} --pattern "a>b" --path src`,
    `node ${SEARCH_TOOL_PATH} --pattern-file p.txt > out.log`,
    `node ${SEARCH_TOOL_PATH} --pattern-file $(evil) --path src`,
    `node --no-warnings ${SEARCH_TOOL_PATH} --pattern "a>b"`,
    `node ${SEARCH_TOOL_PATH}>out --pattern-file p.txt`,
    `node /opt/x/${SEARCH_TOOL_PATH} --pattern "a>b"`,
    'node C:\\x\\agent-workflow-kit\\tools\\repo-search.mjs --pattern "a>b"',
    `node ${INVENTORY_TOOL_PATH} --path "a>b"`,
    `node ${INVENTORY_TOOL_PATH} --path src > out.log`,
    `node ${INVENTORY_TOOL_PATH} --path $(evil)`,
  ];
  const formerAsks = [...coreCommands.map((command, index) => `${command} ${toolPaths[index % toolPaths.length]}`), ...toolRuns];
  for (const command of formerAsks) {
    it(`an earlier body asked, this one decides nothing (lane ON): ${JSON.stringify(command)}`, () => {
      assert.equal(runHook(bashPayload(command), laneOn), null);
    });
  }

  it('the hook source holds no quoted ask literal and allow is its one exported decision', async () => {
    const hook = await import('../references/hooks/gate-approve.mjs');
    assert.deepEqual(Object.keys(hook).filter((name) => name.startsWith('DECISION_')), ['DECISION_ALLOW']);
    assert.doesNotMatch(readFileSync(HOOK_PATH, 'utf8'), /(["'])ask\1/u);
  });

  const undecided = [
    ['a command that is neither core nor a gate', 'node build.js > out.log'],
    ['another kit tool with a quoted redirect byte', 'node agent-workflow-kit/tools/release-scan.mjs "a>b"'],
    ['a core read without a residual', 'grep -r pattern .'],
    ['a core read of a kit tool file without a residual', `grep -n pattern ${SEARCH_TOOL_PATH}`],
  ];
  for (const [name, command] of undecided) {
    it(`${name} gets no decision`, () => {
      assert.equal(runHook(bashPayload(command), noDeclaration), null);
    });
  }

  it('a declared gate whose cmd runs a kit tool with a redirect is allowed', () => {
    const declaration = { gates: [{ id: 'search-gate', title: 'Search', cmd: searchRunWithRedirect }] };
    assert.equal(decisionOf(runHook(bashPayload(searchRunWithRedirect), hookDeps(declaration))), DECISION_ALLOW);
  });

  const coreMatches = [
    ['grep -r x .', true],
    ['grepx -r x .', false],
    ['git branch --list', true],
    ['git push origin main', false],
  ];
  for (const [command, isCore] of coreMatches) {
    it(`core matching is by word-boundary tokens: ${command}`, () => {
      assert.equal(isReadLaneCommand(command), isCore);
    });
  }
});

// ── mode fencing ──────────────────────────────────────────────────────────────────────

describe('mode fencing — allow only under default/acceptEdits', () => {
  const cmd = LIVE_DECLARATION.gates[0].cmd;

  for (const mode of ['plan', 'bypassPermissions', 'weird-future-mode']) {
    it(`permission_mode "${mode}" → never allow`, () => {
      const result = runHook(bashPayload(cmd, { permission_mode: mode }), hookDeps(LIVE_DECLARATION));
      assert.notEqual(decisionOf(result), DECISION_ALLOW);
    });
  }

  for (const mode of ALLOW_PERMISSION_MODES) {
    it(`permission_mode "${mode}" → allow`, () => {
      const result = runHook(bashPayload(cmd, { permission_mode: mode }), hookDeps(LIVE_DECLARATION));
      assert.equal(decisionOf(result), DECISION_ALLOW);
    });
  }

  it('a kit tool run with a redirect gets no decision under plan', () => {
    assert.equal(runHook(bashPayload(searchRunWithRedirect, { permission_mode: 'plan' }), hookDeps(undefined)), null);
  });
});

// ── fail-safe: decoupled per function ─────────────────────────────────────────────────

describe('fail-safe — a declaration anomaly darkens ONLY ladder (a)', () => {
  const anomalies = [
    ['missing gates.json', undefined],
    ['malformed JSON', '{ nope'],
    ['schema-invalid declaration', { gates: [{ id: 'a', title: 'A', cmd: 'x', model: 'haiku' }] }],
  ];
  for (const [name, declaration] of anomalies) {
    it(`${name}: a declared-looking cmd gets NO decision`, () => {
      assert.equal(runHook(bashPayload('x'), hookDeps(declaration)), null);
    });
  }

  it('readDeclarationGates: no project root → null (no declaration, ladder (a) dark)', () => {
    assert.equal(readDeclarationGates(null, {}), null);
    assert.equal(readDeclarationGates('', {}), null);
  });

  it('input anomalies darken the WHOLE hook: non-Bash tool, missing/blank command, bad shapes', () => {
    assert.equal(runHook(JSON.stringify({ tool_name: 'Read', tool_input: { command: 'x' }, cwd: ROOT }), hookDeps(LIVE_DECLARATION)), null);
    assert.equal(runHook(JSON.stringify({ tool_name: BASH_TOOL_NAME, cwd: ROOT }), hookDeps(LIVE_DECLARATION)), null);
    assert.equal(runHook(bashPayload('   '), hookDeps(LIVE_DECLARATION)), null);
    assert.equal(runHook('not json at all', hookDeps(LIVE_DECLARATION)), null);
    assert.equal(runHook(JSON.stringify(['array']), hookDeps(LIVE_DECLARATION)), null);
  });
});

// ── the stdin/stdout/exit contract (real child-process spawns) ────────────────────────

describe('spawned hook — decision shape, exit codes, never exit 2', () => {
  const scratch = mkdtempSync(join(tmpdir(), 'gate-hook-spec-'));
  const toyGate = { id: 'toy-gate', title: 'Toy', cmd: 'echo gate-ok' };
  mkdirSync(join(scratch, dirname(GATES_REL)), { recursive: true });
  mkdirSync(join(scratch, 'sub'), { recursive: true });
  writeFileSync(join(scratch, GATES_REL), JSON.stringify({ _README: 'toy', gates: [toyGate] }));
  after(() => rmSync(scratch, { recursive: true, force: true }));

  const spawnHook = (input, { env = { CLAUDE_PROJECT_DIR: scratch }, cwd = scratch } = {}) => {
    const cleanEnv = { ...process.env, ...env };
    if (!('CLAUDE_PROJECT_DIR' in env)) delete cleanEnv.CLAUDE_PROJECT_DIR;
    return spawnSync(process.execPath, [HOOK_PATH], { input, cwd, env: cleanEnv, encoding: 'utf8' });
  };

  const payload = (command, over = {}) =>
    JSON.stringify({ tool_name: BASH_TOOL_NAME, tool_input: { command }, cwd: scratch, permission_mode: 'default', ...over });

  it('emits the exact contract JSON for an allow (the decision-shape fixture)', () => {
    const res = spawnHook(payload(toyGate.cmd));
    assert.equal(res.status, 0);
    assert.deepEqual(JSON.parse(res.stdout), {
      hookSpecificOutput: {
        hookEventName: HOOK_EVENT_NAME,
        permissionDecision: DECISION_ALLOW,
        permissionDecisionReason: `agent-workflow gates: byte-exact match of declared gate "${toyGate.id}" (${GATES_REL}), invoked from the project root`,
      },
    });
  });

  it('formatDecision matches the contract fixture shape', () => {
    const parsed = JSON.parse(formatDecision({ permissionDecision: DECISION_ALLOW, permissionDecisionReason: 'r' }));
    assert.deepEqual(Object.keys(parsed), ['hookSpecificOutput']);
    assert.deepEqual(Object.keys(parsed.hookSpecificOutput), ['hookEventName', 'permissionDecision', 'permissionDecisionReason']);
  });

  it('stays silent (exit 0, no output) on a core command with a residual', () => {
    const res = spawnHook(payload(CORE_WITH_RESIDUAL));
    assert.equal(res.status, 0);
    assert.equal(res.stdout, '');
  });

  it('the declared cmd from a subdirectory cwd → silent (the position invariant, live)', () => {
    const res = spawnHook(payload(toyGate.cmd, { cwd: join(scratch, 'sub') }));
    assert.equal(res.status, 0);
    assert.equal(res.stdout, '');
  });

  it('falls back to the stdin cwd as project root when CLAUDE_PROJECT_DIR is absent', () => {
    const res = spawnHook(payload(toyGate.cmd), { env: {} });
    assert.equal(res.status, 0);
    assert.equal(JSON.parse(res.stdout).hookSpecificOutput.permissionDecision, DECISION_ALLOW);
  });

  it('NO anomaly path ever exits 2: garbage stdin, non-Bash tool, broken declaration', () => {
    const broken = mkdtempSync(join(tmpdir(), 'gate-hook-broken-'));
    mkdirSync(join(broken, dirname(GATES_REL)), { recursive: true });
    writeFileSync(join(broken, GATES_REL), '{ nope');
    after(() => rmSync(broken, { recursive: true, force: true }));

    const garbage = spawnHook('not json');
    assert.equal(garbage.status, 0);
    assert.equal(garbage.stdout, '');

    const nonBash = spawnHook(JSON.stringify({ tool_name: 'Read', tool_input: {}, cwd: scratch }));
    assert.equal(nonBash.status, 0);
    assert.equal(nonBash.stdout, '');

    const brokenDeclared = spawnHook(
      JSON.stringify({ tool_name: BASH_TOOL_NAME, tool_input: { command: toyGate.cmd }, cwd: broken, permission_mode: 'default' }),
      { env: { CLAUDE_PROJECT_DIR: broken }, cwd: broken },
    );
    assert.equal(brokenDeclared.status, 0);
    assert.equal(brokenDeclared.stdout, '');
  });
});

// ── ladder (c): the opt-in read-lane (docs/ai/lanes.json) ──────────────────────────────

describe('read-lane config read — live, fail-closed (docs/ai/lanes.json; Decisions 5)', () => {
  it('readLane: true → the lane is enabled', () => {
    assert.equal(readReadLaneEnabled(ROOT, hookDepsLane(undefined, { readLane: true })), true);
  });

  const off = [
    ['absent lanes.json', undefined],
    ['readLane: false', { readLane: false }],
    ['readLane missing (other keys only)', { _README: 'x' }],
    ['readLane the STRING "true" (non-boolean)', { readLane: 'true' }],
    ['readLane the number 1 (non-boolean)', { readLane: 1 }],
    ['malformed JSON', '{ nope'],
    ['a non-object root (array)', ['readLane']],
    ['a non-object root (null literal)', 'null'],
  ];
  for (const [name, config] of off) {
    it(`${name} → lane dark`, () => {
      assert.equal(readReadLaneEnabled(ROOT, hookDepsLane(undefined, config)), false);
    });
  }

  it('no project root → false (never throws)', () => {
    assert.equal(readReadLaneEnabled(null, {}), false);
    assert.equal(readReadLaneEnabled('', {}), false);
  });

  it('the lane lives in a SEPARATE file/key from gates.json — the gates schema is untouched', () => {
    assert.notEqual(LANES_REL, GATES_REL);
    assert.equal(GATES_REL, GATES);
    assert.equal(LANES_REL, LANES);
    assert.equal(READ_LANE_KEY, 'readLane');
    // gates.json validation still REJECTS a lane field (the run-gates-parity schema is unchanged).
    assert.equal(validateDeclarationShape({ gates: [], readLane: true }).ok, false);
  });
});

describe('read-lane rung (c) — approves core-read compounds ONLY when the lane is on', () => {
  const laneOn = hookDepsLane(undefined, { readLane: true });
  const approve = [
    ['&& chain', 'git status && git diff'],
    ['|| chain', 'cat a.txt || cat b.txt'],
    ['; chain', 'grep foo file ; ls -la'],
    ['| pipe of two core reads', 'ls -la | grep foo'],
    ['|& pipe of two core reads', 'grep x file |& cat'],
    ['newline-separated', 'git log\ngit status'],
    ['three segments, mixed separators', 'ls ; grep x f && wc -l f'],
    ['leading/trailing whitespace tolerated', '   git status && git diff\t'],
    ['a single core read (trivially in-lane)', 'grep -rn pattern .'],
    ['multi-token core prefixes', 'git branch --list && git tag --list'],
  ];
  for (const [name, cmd] of approve) {
    it(`${name} → allow`, () => {
      const result = runHook(bashPayload(cmd), laneOn);
      assert.equal(decisionOf(result), DECISION_ALLOW);
      assert.match(result.permissionDecisionReason, /read-lane/u);
    });
  }

  it('a core-read compound from a SUBDIRECTORY cwd → still allow (rung (c) is cwd-agnostic)', () => {
    assert.equal(decisionOf(runHook(bashPayload('git status && git diff', { cwd: SUBDIR }), laneOn)), DECISION_ALLOW);
  });

  it('characterization: with lanes.json ABSENT the hook byte-behaves as 1.47.0 — the same compounds get NO decision', () => {
    for (const [, cmd] of approve) {
      assert.equal(runHook(bashPayload(cmd), hookDepsLane(undefined, undefined)), null);
    }
  });

  it('lane on but mode outside the fence (plan / bypassPermissions) → NO allow', () => {
    for (const mode of ['plan', 'bypassPermissions']) {
      assert.notEqual(decisionOf(runHook(bashPayload('git status && git diff', { permission_mode: mode }), laneOn)), DECISION_ALLOW);
    }
  });

  it('lane readLane:false / malformed → the same compound gets NO allow', () => {
    assert.notEqual(decisionOf(runHook(bashPayload('git status && git diff'), hookDepsLane(undefined, { readLane: false }))), DECISION_ALLOW);
    assert.notEqual(decisionOf(runHook(bashPayload('git status && git diff'), hookDepsLane(undefined, '{ nope'))), DECISION_ALLOW);
  });
});

describe('read-lane rung (c) — the adversarial battery gets no decision (lane ON)', () => {
  const laneOn = hookDepsLane(undefined, { readLane: true });
  // LITERAL named cases (NOT an iteration over the frozen list — an anti-shrink guard). None is in
  // the lane, so each gets NO decision: never an allow or a deny.
  const battery = [
    ['backtick substitution', 'cat `evil` file'],
    ['$(…) substitution', 'cat $(evil) file'],
    ['<(…) process substitution', 'cat <(touch pwned)'],
    ['> redirection', 'grep x file > out'],
    ['>> redirection', 'grep x file >> out'],
    ['--output write flag', 'git log --output=stolen'],
    ['pipe to sh', 'grep x file | sh'],
    ['pipe to tee', 'grep x file | tee out'],
    ['pipe to xargs', 'grep x file | xargs rm'],
    ['pipe to node', 'grep x file | node app.js'],
    ['git push segment', 'git status && git push'],
    ['git commit segment', 'git status && git commit -m x'],
    ['rm segment', 'ls -la && rm -rf /'],
    ['git -c global option (leading-token mismatch)', 'git -c core.pager=cat log'],
    ['git -C global option (leading-token mismatch)', 'git -C /other/repo log'],
    ['quoted argv0 (double)', '"grep" x file'],
    ['quoted argv0 (single)', "'grep' x file"],
    ['absolute-path argv0', '/bin/grep x file'],
    ['quoted separator inside an arg (quote-blind over-split)', 'grep "a;b" file'],
    ['quote-splice reconstructing --output', 'git log --out"put"=x'],
    ['backslash splice', 'cat fi\\le'],
    ['brace expansion', 'grep --{a,b} file'],
    ['glob pathname expansion', 'grep x *.mjs && ls'],
    ['$VAR expansion', 'grep $VAR file'],
    ['${VAR} expansion', 'grep ${VAR} file'],
    ['$((arith))', 'grep $((1+1)) file'],
    ['funsub ${ …; }', 'grep ${ ls; } file'],
    ['funsub ${| …; }', 'grep ${| ls; } file'],
    ['env prefix on a core read', 'PATH=/x grep foo file'],
    ['env prefix on git', 'FOO=bar git log'],
    ['bare & backgrounding', 'ls -la & grep x file'],
    ['trailing empty segment', 'grep x file ; '],
    ['leading empty segment', '; grep x file'],
    ['adjacent empty segments', 'grep x file ;; ls'],
  ];
  for (const [name, cmd] of battery) {
    it(`${name} → no decision`, () => {
      assert.equal(runHook(bashPayload(cmd), laneOn), null);
    });
  }

  it('subset invariant: every segment of a lane-ALLOWED compound is itself a core read', async () => {
    const { READ_LANE_CORE: readLaneCore } = await import('../references/hooks/gate-approve.mjs');
    assert.equal(decisionOf(runHook(bashPayload('git status && grep foo file ; ls -la'), laneOn)), DECISION_ALLOW);
    for (const entry of ['Bash(git status:*)', 'Bash(grep:*)', 'Bash(ls:*)']) assert.ok(readLaneCore.includes(entry), entry);
    // a compound with ONE non-core segment is refused — the lane adds no per-command exposure.
    assert.notEqual(decisionOf(runHook(bashPayload('git status && rm -rf /'), laneOn)), DECISION_ALLOW);
  });
});

describe('read-lane rung (c) — glob brackets close the lane (council B1)', () => {
  const laneOn = hookDepsLane(undefined, { readLane: true });
  it('glob character-class `[`/`]` takes a command OUT of the lane (splice-reconstruction of --output)', () => {
    // `--outpu[t]=target` glob-reconstructs `--output=target` past the raw --output substring scan; if a
    // file so named exists the shell writes. `[`/`]` must be forbidden like `*`/`?`/`{`/`}`.
    assert.notEqual(decisionOf(runHook(bashPayload('git log --outpu[t]=target && git status'), laneOn)), DECISION_ALLOW);
    assert.equal(isReadLaneCommand('git log --outpu[t]=target && git status'), false);
    assert.equal(isReadLaneCommand('grep x [abc].txt'), false);
    assert.equal(isReadLaneCommand('grep x [abc].txt && ls'), false);
  });
});

describe('read-lane rung (c) — a backslash-newline splice closes the lane', () => {
  // bash removes `\<newline>` and splices the words: `--outp\<LF>ut=f` becomes `--output=f`.
  it('a spliced compound is never a lane allow', () => {
    const laneOn = hookDepsLane(undefined, { readLane: true });
    assert.notEqual(decisionOf(runHook(bashPayload('git log --outp\\\nut=f && ls'), laneOn)), DECISION_ALLOW);
  });
});

// ── pure-helper sanity the ladder relies on ───────────────────────────────────────────

describe('decideBashCall — ladder order and invariants as a pure function', () => {
  const gates = [{ id: 'g', title: 'G', cmd: 'echo ok' }];

  it('all three (a)-invariants must hold at once', () => {
    const base = { command: 'echo ok', permissionMode: 'default', cwdIsProjectRoot: true, gates };
    assert.equal(decideBashCall(base).permissionDecision, DECISION_ALLOW);
    assert.equal(decideBashCall({ ...base, cwdIsProjectRoot: false }), null);
    assert.equal(decideBashCall({ ...base, permissionMode: 'plan' }), null);
    assert.equal(decideBashCall({ ...base, gates: null }), null);
  });

  it('rung (c): allows a core compound only with readLaneOn AND a fenced mode; cwd-agnostic', () => {
    const base = { command: 'git status && git diff', permissionMode: 'default', cwdIsProjectRoot: false, gates: null, readLaneOn: true };
    assert.equal(decideBashCall(base).permissionDecision, DECISION_ALLOW); // cwdIsProjectRoot false is OK for (c)
    assert.match(decideBashCall(base).permissionDecisionReason, /read-lane/u);
    assert.equal(decideBashCall({ ...base, readLaneOn: false }), null);
    assert.equal(decideBashCall({ ...base, readLaneOn: undefined }), null); // defaults to off
    assert.equal(decideBashCall({ ...base, permissionMode: 'plan' }), null); // mode-fenced
    assert.equal(decideBashCall({ ...base, command: 'git status && rm -rf /' }), null); // a non-core segment
  });

  it('isReadLaneCommand — the pure classifier', () => {
    assert.equal(isReadLaneCommand('git status && git diff'), true);
    assert.equal(isReadLaneCommand('grep x . | ls'), true);
    assert.equal(isReadLaneCommand('grep -rn pattern .'), true);
    assert.equal(isReadLaneCommand('git status && rm -rf /'), false); // non-core segment
    assert.equal(isReadLaneCommand('grep x > f'), false); // residual
    assert.equal(isReadLaneCommand('grep ${VAR} f'), false); // any $
    assert.equal(isReadLaneCommand('ls -la & grep x'), false); // bare &
    assert.equal(isReadLaneCommand(';'), false); // empty segments
    assert.equal(isReadLaneCommand('   '), false); // empty
  });
});

describe('read-lane rung (c) — a redirection byte still closes the lane (I6 characterization)', () => {
  const laneOn = hookDepsLane(undefined, { [READ_LANE_KEY]: true });
  const outside = [
    ['a discard in the FIRST segment', 'grep x f 2>/dev/null | head'],
    ['a discard in a LATER segment', 'ls | grep x 2>/dev/null'],
    ['an input redirection', 'grep needle < f'],
    ['a write redirection', 'cat a > b'],
  ];
  for (const [name, command] of outside) {
    it(`${name} → never a lane allow`, () => {
      assert.equal(isReadLaneCommand(command), false);
      assert.notEqual(decisionOf(runHook(bashPayload(command), laneOn)), DECISION_ALLOW);
    });
  }
});

// ── the two kit tools outside the read-lane core ──────────────────────────────────────
describe('repo-search — the tool never enters the read lane', () => {
  const TOOL = 'node agent-workflow-kit/tools/repo-search.mjs';

  it('the tool never inherits the rung (c) read-lane allow', () => {
    assert.equal(isReadLaneCommand(`${TOOL} --pattern foo`), false);
  });
});

describe('path-inventory — the tool never enters the read lane', () => {
  const INVENTORY = 'node agent-workflow-kit/tools/path-inventory.mjs';

  it('the tool never inherits the rung (c) read-lane allow', () => {
    assert.equal(isReadLaneCommand(`${INVENTORY} --path src`), false);
  });
});
