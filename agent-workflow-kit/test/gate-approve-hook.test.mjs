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
//   • a core command gets no decision whatever residual form it carries, and the scanned-tool ask sees every one;
//   • the fail-safe is DECOUPLED: a broken declaration darkens only ladder (a), never the scanned-tool ask;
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
  DECISION_ASK,
  GATES_REL,
  LANES_REL,
  READ_LANE_KEY,
  HOOK_EVENT_NAME,
  RESIDUAL_CLASS_OUTPUT_FLAG,
  RESIDUAL_CLASS_REDIRECTION,
  RESIDUAL_CLASS_SUBSTITUTION,
  RESIDUAL_FORMS,
  decideBashCall,
  detectResidualClasses,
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

const SCANNED_TOOL_PATH = 'agent-workflow-kit/tools/repo-search.mjs';
const scannedToolWithResidual = `node ${SCANNED_TOOL_PATH} --pattern x > out`;
const CORE_WITH_RESIDUAL = 'grep x file > out';
const scannedToolLane = /--pattern-file/u;

// A core command is asked about only where it names a scanned tool, and then in that tool's words.
const assertAskedOnlyWithScannedTool = (command) => {
  assert.equal(runHook(bashPayload(command), hookDeps(undefined)), null);
  const asked = runHook(bashPayload(`${command} ${SCANNED_TOOL_PATH}`), hookDeps(undefined));
  assert.equal(decisionOf(asked), DECISION_ASK);
  assert.match(asked.permissionDecisionReason, scannedToolLane);
};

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
    // The decoupling still holds: the scanned-tool ask keeps running over a darkened declaration, so the
    // failure mode really is "quietly less velocity", never "quietly less safety".
    assert.equal(decisionOf(runHook(bashPayload(scannedToolWithResidual), hookDeps(fromTheFuture))), DECISION_ASK);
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

// ── a core command's residual ─────────────────────────────────────────────────────────

describe('a core command with a residual gets no decision of its own', () => {
  const noDeclaration = hookDeps(undefined);
  const coreResiduals = [
    ...RESIDUAL_FORMS.writeRedirections.map((form) => `grep pattern file ${form} out`),
    'cat $(evil) file',
    'cat `evil` file',
    'cat <(touch pwned)',
    'git log --output=stolen.txt',
    'git diff --output stolen.txt',
    'git log "--output=out"',
    "git diff '--output' out",
    'git show \\--output=out',
    'grep -n "a>b" file',
  ];
  for (const command of coreResiduals) {
    it(`${command} gets no decision, and the scanned-tool ask with a scanned tool named`, () => {
      assertAskedOnlyWithScannedTool(command);
    });
  }

  const undecided = [
    ['a command that is neither core nor a gate', 'node build.js > out.log'],
    ['a kit tool outside the scanned list', 'node agent-workflow-kit/tools/release-scan.mjs "a>b"'],
    ['a core read without a residual', 'grep -r pattern .'],
    ['a core read of a scanned tool without a residual', `grep -n pattern ${SCANNED_TOOL_PATH}`],
  ];
  for (const [name, command] of undecided) {
    it(`${name} gets no decision`, () => {
      assert.equal(runHook(bashPayload(command), noDeclaration), null);
    });
  }

  it('a declared gate whose cmd carries a residual and a scanned tool is allowed before the scan', () => {
    const declaration = { gates: [{ id: 'search-gate', title: 'Search', cmd: scannedToolWithResidual }] };
    assert.equal(decisionOf(runHook(bashPayload(scannedToolWithResidual), hookDeps(declaration))), DECISION_ALLOW);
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

  it('the scanned-tool ask is NOT mode-fenced (an ask never loosens): asks under plan too', () => {
    const result = runHook(bashPayload(scannedToolWithResidual, { permission_mode: 'plan' }), hookDeps(undefined));
    assert.equal(decisionOf(result), DECISION_ASK);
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
    it(`${name}: a declared-looking cmd gets NO decision, the scanned-tool ask STILL asks`, () => {
      assert.equal(runHook(bashPayload('x'), hookDeps(declaration)), null);
      assert.equal(decisionOf(runHook(bashPayload(scannedToolWithResidual), hookDeps(declaration))), DECISION_ASK);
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
    const parsed = JSON.parse(formatDecision({ permissionDecision: DECISION_ASK, permissionDecisionReason: 'r' }));
    assert.deepEqual(Object.keys(parsed), ['hookSpecificOutput']);
    assert.deepEqual(Object.keys(parsed.hookSpecificOutput), ['hookEventName', 'permissionDecision', 'permissionDecisionReason']);
  });

  it('emits an ask for a residual-carrying scanned tool', () => {
    const res = spawnHook(payload(scannedToolWithResidual));
    assert.equal(res.status, 0);
    assert.equal(JSON.parse(res.stdout).hookSpecificOutput.permissionDecision, DECISION_ASK);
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

    const brokenGuard = spawnHook(
      JSON.stringify({ tool_name: BASH_TOOL_NAME, tool_input: { command: scannedToolWithResidual }, cwd: broken, permission_mode: 'default' }),
      { env: { CLAUDE_PROJECT_DIR: broken }, cwd: broken },
    );
    assert.equal(brokenGuard.status, 0);
    assert.equal(JSON.parse(brokenGuard.stdout).hookSpecificOutput.permissionDecision, DECISION_ASK);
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
  // the lane, and none names a scanned tool, so each gets NO decision: never an allow, an ask or a deny.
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

  // An ask is answered by the HUMAN and its reason never reaches the caller that composed the
  // command; `additionalContext` is delivered to the model on allow, on ask, and on no decision
  // alike. A host that ignores the field degrades to silence.
  describe('the ask teaches the caller, not only the human', () => {
    const noDeclaration = hookDeps(undefined);

    it('a residual on a scanned kit tool names THAT tool\'s out-of-band lane to the caller', () => {
      const result = runHook(bashPayload('node agent-workflow-kit/tools/repo-search.mjs --pattern "a>b"'), noDeclaration);
      assert.equal(decisionOf(result), DECISION_ASK);
      assert.match(result.additionalContext, /--pattern-file/u);
    });

    // A command naming BOTH scanned tools must not be advised about whichever sits earlier in the
    // registry — the residual may belong to the other one.
    it('a command naming two scanned tools is advised about BOTH', () => {
      const cmd = 'node agent-workflow-kit/tools/repo-search.mjs --pattern-file p.txt --path "$(node agent-workflow-kit/tools/path-inventory.mjs --path src)"';
      const result = runHook(bashPayload(cmd), noDeclaration);
      assert.equal(decisionOf(result), DECISION_ASK);
      assert.match(result.additionalContext, /--pattern-file/u);
      assert.match(result.additionalContext, /path-inventory/u);
      assert.match(result.permissionDecisionReason, /repo-search/u);
      assert.match(result.permissionDecisionReason, /path-inventory/u);
    });

    it('an ALLOW carries no hint — a command that is already right has nothing to be taught', () => {
      const laneOn = hookDepsLane(undefined, { readLane: true });
      const allowed = runHook(bashPayload('git status && ls -la'), laneOn);
      assert.equal(decisionOf(allowed), DECISION_ALLOW);
      assert.equal(allowed.additionalContext, undefined);
    });

    it('the hint is carried in the emitted JSON, not merely computed', () => {
      const result = runHook(bashPayload(scannedToolWithResidual), noDeclaration);
      const emitted = JSON.parse(formatDecision(result));
      assert.match(emitted.hookSpecificOutput.additionalContext, scannedToolLane);
      assert.equal(emitted.hookSpecificOutput.hookEventName, HOOK_EVENT_NAME);
    });
  });

  it('anti-shrink: RESIDUAL_FORMS still carries backtick + $( (the residual scan cannot silently thin)', () => {
    assert.ok(RESIDUAL_FORMS.commandSubstitutions.includes('`'));
    assert.ok(RESIDUAL_FORMS.commandSubstitutions.includes('$('));
  });

  it('subset invariant: every segment of a lane-ALLOWED compound is itself a core read', async () => {
    const { READ_LANE_CORE: readLaneCore } = await import('../references/hooks/gate-approve.mjs');
    assert.equal(decisionOf(runHook(bashPayload('git status && grep foo file ; ls -la'), laneOn)), DECISION_ALLOW);
    for (const entry of ['Bash(git status:*)', 'Bash(grep:*)', 'Bash(ls:*)']) assert.ok(readLaneCore.includes(entry), entry);
    // a compound with ONE non-core segment is refused — the lane adds no per-command exposure.
    assert.notEqual(decisionOf(runHook(bashPayload('git status && rm -rf /'), laneOn)), DECISION_ALLOW);
  });
});

describe('the residual scan over a function substitution', () => {
  const substitutions = [
    ['a space blank', 'grep ${ ls; } file'],
    ['a pipe', 'grep ${| ls; } file'],
    ['a newline blank', 'grep ${\n ls; } file'],
    ['a carriage-return blank', 'grep ${\r ls; } file'],
  ];
  for (const [name, command] of substitutions) {
    it(`${name} is a substitution, asked about only with a scanned tool`, () => {
      assert.ok(detectResidualClasses(command).includes(RESIDUAL_CLASS_SUBSTITUTION));
      assertAskedOnlyWithScannedTool(command);
    });
  }
  for (const command of ['grep ${VAR} file', 'grep $VAR file']) {
    it(`an ordinary variable is no residual: ${command}`, () => {
      assert.deepEqual(detectResidualClasses(command), []);
      assert.equal(runHook(bashPayload(`${command} ${SCANNED_TOOL_PATH}`), hookDeps(undefined)), null);
    });
  }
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

describe('residual guard — a backslash-newline splice', () => {
  // bash removes `\<newline>` and splices the words: `--outp\<LF>ut=f` becomes `--output=f`, past the
  // raw --output scan; `${\<LF> ls; }` becomes the function substitution `${ ls; }`.
  for (const command of ['git log --outp\\\nut=f', 'grep ${\\\n ls; } file']) {
    it(`is a residual, asked about only with a scanned tool: ${JSON.stringify(command)}`, () => {
      assert.ok(detectResidualClasses(command).length > 0);
      assertAskedOnlyWithScannedTool(command);
    });
  }
  it('rung (c) also rejects a spliced compound', () => {
    const laneOn = hookDepsLane(undefined, { readLane: true });
    assert.notEqual(decisionOf(runHook(bashPayload('git log --outp\\\nut=f && ls'), laneOn)), DECISION_ALLOW);
  });
});

describe('residual guard — word construction reconstructs --output', () => {
  // The literal --output scan is defeated by quoting/backslash/bracket/brace splicing that Bash
  // collapses back to --output. The de-spliced re-scan must see it.
  const cases = [
    ['quote-splice', 'git log --out"put"=target'],
    ['single-quote splice', "git log --out'put'=target"],
    ['backslash splice', 'git log --out\\put=target'],
    ['glob-bracket splice', 'git log --outpu[t]=target'],
    ['brace splice', 'git log --out{put}=target'],
  ];
  for (const [name, cmd] of cases) {
    it(`${name} is the write flag, asked about only with a scanned tool`, () => {
      assert.ok(detectResidualClasses(cmd).includes(RESIDUAL_CLASS_OUTPUT_FLAG));
      assertAskedOnlyWithScannedTool(cmd);
    });
  }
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

  it('detectResidualClasses names every class present', () => {
    assert.deepEqual(detectResidualClasses('grep x'), []);
    assert.equal(detectResidualClasses('grep x > f').length, 1);
    assert.equal(detectResidualClasses('git log --output=f $(x) > y').length, 3);
  });
});


describe('residual guard — every write or nested command is still seen', () => {
  const residuals = [
    'cat a > b',
    'grep x f >> out',
    'grep x f > "$TARGET"',
    'cat a >| b',
    'git log --output=f',
    'git log --out"put"=f',
    'cat $(rm x)',
    'cat `rm x`',
    'cat <(rm x)',
    'cat >(rm x)',
    'git log ${ rm x; }',
    'grep -rn "never deny\\|never \\`deny\\`\\|NEVER emits" agent-workflow-kit --output=f',
  ];
  for (const command of residuals) {
    it(`is a residual, asked about only with a scanned tool: ${command}`, () => {
      assert.ok(detectResidualClasses(command).length > 0);
      assertAskedOnlyWithScannedTool(command);
    });
  }
});


describe('residual guard — the UNMODELED constructs keep today\'s behaviour (pinned, not wished)', () => {
  it('an expansion-assembled write flag is silent TODAY and stays silent (pre-existing gap, named in the plan)', () => {
    assert.deepEqual(detectResidualClasses('git log "${AW_GUARD_A:---out}${AW_GUARD_B:-put=/tmp/owned}"'), []);
  });

  it('an ANSI-C assembled write flag is silent TODAY and stays silent (pre-existing gap)', () => {
    assert.deepEqual(detectResidualClasses("git log $'--out\\x70ut=/tmp/owned'"), []);
  });

  it('the deliberate write-flag SUBSTRING over-ask survives', () => {
    assert.deepEqual(detectResidualClasses('git diff --output-indicator-new=X'), [RESIDUAL_CLASS_OUTPUT_FLAG]);
  });

  it('a redirect inside a comment over-asks like any other inert byte', () => {
    assert.deepEqual(detectResidualClasses('grep needle file # 2>/dev/null'), [RESIDUAL_CLASS_REDIRECTION]);
    assert.deepEqual(detectResidualClasses('grep needle file # > out'), [RESIDUAL_CLASS_REDIRECTION]);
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

// ── the quote-aware reading that was BUILT and REMOVED (AD-079, diff round 1) ──────────
// A quote/escape-aware active view would have stopped a `>` inside a search pattern being read as
// an operator. It was removed when the council named a construct that defeats it, on a stop rule
// declared before the round. These tests pin BOTH halves of that outcome so neither can drift: the
// counterexample must stay a residual, and the over-ask class it forced us to leave open on a
// scanned tool is recorded here at its real value rather than a wished one.

describe('the three removed mechanisms — each counterexample stays a residual', () => {
  // 2. The fd-DUPLICATION exemption: `>&word` duplicates only when the word is a bare number, so
  //    bash writes the FILE `12file` here. A pattern without a token boundary deleted the prefix.
  it('the fd-duplication counterexample is seen — a removal never hides a real write', () => {
    const command = 'grep x f >&12file';
    assert.deepEqual(detectResidualClasses(command), [RESIDUAL_CLASS_REDIRECTION]);
    assertAskedOnlyWithScannedTool(command);
  });

  // 3. The NULL-DEVICE exemption, boundary and all: JavaScript `\s` counts U+00A0 as a boundary and
  //    bash does not, so the target word here is the FILE `/dev/null sink`.
  it('the no-break-space counterexample is seen — JS and bash disagree on word boundaries', () => {
    const command = `grep x f >/dev/null${String.fromCodePoint(0x00a0)}sink`;
    assert.deepEqual(detectResidualClasses(command), [RESIDUAL_CLASS_REDIRECTION]);
    assertAskedOnlyWithScannedTool(command);
  });

  it('no span-removal helper is exported (a re-introduction needs its own council round)', async () => {
    const hook = await import('../references/hooks/gate-approve.mjs');
    assert.equal(hook.stripNonWritingRedirections, undefined);
  });
});

describe('the quote-aware reading is ABSENT — its counterexample is the reason', () => {
  // A heredoc body is not shell code. Two quotes inside two bodies flip a quote-state walker twice,
  // so it never unbalances and never falls back — and the `$(…)` between them reads as quoted text
  // while bash runs it.
  const heredocCounterexample = ["cat <<A", "'", 'A', '$(touch owned)', 'cat <<B', "'", 'B'].join('\n');

  it('the heredoc counterexample is seen — a nested command is never read as quoted text', () => {
    assert.deepEqual(detectResidualClasses(heredocCounterexample), [RESIDUAL_CLASS_SUBSTITUTION]);
    assertAskedOnlyWithScannedTool(heredocCounterexample);
  });

  it('no quote-aware reading is exported (a re-introduction must come with its own council round)', async () => {
    const hook = await import('../references/hooks/gate-approve.mjs');
    assert.equal(hook.buildActiveCommandView, undefined);
  });
});

describe('KNOWN OPEN — the over-ask class a scanned tool keeps (recorded, not fixed)', () => {
  const inertResiduals = [
    ['a redirection byte inside a quoted search PATTERN (corpus firing 29)', 'grep -rln "2>/dev/null" agent-workflow-kit'],
    ['the JavaScript arrow token as a search pattern', 'grep -rn "=>" src'],
    ['an fd duplication (corpus firings 27 and 28)', 'grep -rn "x" dirs 2>&1 | head -20'],
    ['an fd duplication on its own', 'ls 1>&2'],
  ];
  for (const [name, command] of inertResiduals) {
    it(`no decision on a core command, an ask with a scanned tool: ${name}`, () => {
      assert.deepEqual(detectResidualClasses(command), [RESIDUAL_CLASS_REDIRECTION]);
      assertAskedOnlyWithScannedTool(command);
    });
  }

  it('`>(…)` is reported as a SUBSTITUTION, not only as a redirection', () => {
    assert.ok(detectResidualClasses('cat >(rm x)').includes(RESIDUAL_CLASS_SUBSTITUTION));
    assert.ok(RESIDUAL_FORMS.commandSubstitutions.includes('>('));
  });
});

// ── the repo-search lane's scanned prefix ─────────────────────────────────────────────
// The search tool is deliberately NOT in the read-lane core (so it never inherits the rung (c)
// read-lane allow), but its path is in a SEPARATE scanned list whose residual asks: a real
// substitution or redirection ON THE INVOCATION asks, while the pattern itself travels by file and
// never reaches the command string at all.
describe('repo-search scanned prefix — the residual scan covers the tool without coring it', () => {
  const noDeclaration = hookDeps(undefined);
  const TOOL = 'node agent-workflow-kit/tools/repo-search.mjs';

  it('an inline pattern carrying a residual byte ASKS, and the reason names the file lane', () => {
    const result = runHook(bashPayload(`${TOOL} --pattern "a>b" --path src`), noDeclaration);
    assert.equal(decisionOf(result), DECISION_ASK);
    assert.match(result.permissionDecisionReason, /--pattern-file/u);
  });

  it('the same search through the file lane gets NO decision (the bytes never enter the command)', () => {
    assert.equal(runHook(bashPayload(`${TOOL} --pattern-file .aw-search-7f3a.txt --path src`), noDeclaration), null);
  });

  it('a REAL write redirection on the tool invocation still ASKS', () => {
    assert.equal(decisionOf(runHook(bashPayload(`${TOOL} --pattern-file p.txt > out.log`), noDeclaration)), DECISION_ASK);
  });

  it('a REAL command substitution on the tool invocation still ASKS', () => {
    assert.equal(decisionOf(runHook(bashPayload(`${TOOL} --pattern-file $(evil) --path src`), noDeclaration)), DECISION_ASK);
  });

  it('the tool never inherits the rung (c) read-lane allow', () => {
    assert.equal(isReadLaneCommand(`${TOOL} --pattern foo`), false);
  });

  // Both reviewers found the first matcher under-inclusive in different ways. An invocation the
  // matcher misses is WORSE than one it over-matches: a miss silently restores the unscanned
  // behaviour on exactly the surface this change exists to cover.
  it('node FLAGS before the script do not hide the invocation from the scan', () => {
    const cmd = `node --no-warnings agent-workflow-kit/tools/repo-search.mjs --pattern "a>b"`;
    assert.equal(decisionOf(runHook(bashPayload(cmd), noDeclaration)), DECISION_ASK);
  });

  it('a residual operator ATTACHED to the script path does not hide the invocation', () => {
    const cmd = `node agent-workflow-kit/tools/repo-search.mjs>out --pattern-file p.txt`;
    assert.equal(decisionOf(runHook(bashPayload(cmd), noDeclaration)), DECISION_ASK);
  });

  it('an ABSOLUTE and a Windows-separated path both match', () => {
    const abs = `node /opt/x/agent-workflow-kit/tools/repo-search.mjs --pattern "a>b"`;
    const win = `node C:\\x\\agent-workflow-kit\\tools\\repo-search.mjs --pattern "a>b"`;
    assert.equal(decisionOf(runHook(bashPayload(abs), noDeclaration)), DECISION_ASK);
    assert.equal(decisionOf(runHook(bashPayload(win), noDeclaration)), DECISION_ASK);
  });

  // Matching on the BASENAME alone would pull an unrelated script of the same name into rung (b),
  // turning a pre-existing NO decision into an ASK — a change to someone else's decision path that
  // this release has no business making. The match is on the kit-qualified suffix.
  it('a FOREIGN script that merely shares the basename keeps its previous NO decision', () => {
    const cmd = `node /somewhere/else/repo-search.mjs --pattern "a>b"`;
    assert.equal(runHook(bashPayload(cmd), noDeclaration), null);
  });

  // The recovery the reason names is the rung's whole value. It was written as the literal string
  // `--pattern-file` when repo-search was the only scanned tool, which made it wrong twice the moment
  // a second tool joined: wrong for a tool that has no such flag, and incomplete for repo-search
  // itself once its TARGET half got a lane. The reason is derived per tool, so it cannot drift.
  it('the recovery reason names the lanes of the tool that was actually matched', () => {
    const search = runHook(bashPayload(`${TOOL} --pattern "a>b"`), noDeclaration);
    assert.match(search.permissionDecisionReason, /--pattern-file/u);
    assert.match(search.permissionDecisionReason, /--paths-file/u);
  });
});

describe('path-inventory scanned prefix — the inventory lane carries the same residual coverage', () => {
  const noDeclaration = hookDeps(undefined);
  const INVENTORY = 'node agent-workflow-kit/tools/path-inventory.mjs';

  it('a target carrying a residual byte ASKS, and the reason names the file lane it does have', () => {
    const result = runHook(bashPayload(`${INVENTORY} --path "a>b"`), noDeclaration);
    assert.equal(decisionOf(result), DECISION_ASK);
    assert.match(result.permissionDecisionReason, /--paths-file/u);
    assert.doesNotMatch(result.permissionDecisionReason, /--pattern-file/u,
      'advising a flag this tool does not have is worse than not advising at all');
  });

  it('a clean invocation still takes NO decision — the settings allow rule is what approves it', () => {
    assert.equal(runHook(bashPayload(`${INVENTORY} --paths-file t.lst --json`), noDeclaration), null);
  });

  it('a REAL write redirection on the invocation ASKS', () => {
    assert.equal(decisionOf(runHook(bashPayload(`${INVENTORY} --path src > out.log`), noDeclaration)), DECISION_ASK);
  });

  it('the tool never inherits the rung (c) read-lane allow', () => {
    assert.equal(isReadLaneCommand(`${INVENTORY} --path src`), false);
  });

  it('a FOREIGN script sharing the basename keeps its previous NO decision', () => {
    assert.equal(runHook(bashPayload(`node /somewhere/else/path-inventory.mjs --path "a>b"`), noDeclaration), null);
  });
});
