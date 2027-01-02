import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BENEFITS, OPT_IN_CAPABILITIES, RISK_NOTED_KEYS, main as runAdvisor } from '../tools/recommendations.mjs';
import { ACK_LANES } from '../tools/ack-store.mjs';
import * as lanes from '../tools/write-lanes.mjs';
import * as velocityModule from '../tools/velocity-profile.mjs';
import { COMMANDS, kindOf } from '../tools/commands.mjs';
import { main as checkDocParity, readKitDoc } from '../tools/doc-parity.mjs';

const need = (mod, name) => {
  if (!(name in mod)) {
    throw new Error(`${name} is absent`);
  }
  return mod[name];
};

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(resolve(kitRoot, rel), 'utf8');

const MODE_DOC = read('references/modes/recommendations.md');
const UPGRADE_DOC = read('references/modes/upgrade.md');
const BOOTSTRAP_DOC = read('references/modes/bootstrap.md');
const MCP_DOC = read('references/modes/mcp.md');
const VELOCITY_DOC = read('references/modes/velocity.md');
const HOOK_DOC = read('references/modes/hook.md');
const README = read('README.md');
const WORKTREES_DOC = read('references/modes/worktrees.md');
const GATE_HOOK_SOURCE = read('tools/gate-hook.mjs');
const CHEAP_AGENT_TEMPLATES = ['mechanical-sweep', 'gate-triage', 'changelog-skeleton'].map(
  (name) => [`references/agents/${name}.md`, read(`references/agents/${name}.md`)],
);
const TOOL_SOURCE = read('tools/recommendations.mjs');
const TOOL_TEST = read('tools/recommendations.test.mjs');
const PARITY_SOURCE = read('tools/doc-parity.mjs');

// Slice between two anchors (report-contract.test.mjs precedent — a missing anchor is red).
const between = (text, from, to) => {
  const a = text.indexOf(from);
  assert.notEqual(a, -1, `missing anchor: "${from}"`);
  const b = to ? text.indexOf(to, a + from.length) : text.length;
  assert.notEqual(b, -1, `missing anchor: "${to}"`);
  return text.slice(a, b);
};

const POSTURE_NOTE_BOUNDARY = '\n- ';
const collapseWhitespace = (text) => text.replace(/\s+/gu, ' ');
const findReadmeRow = (command) => README.split('\n').find((line) => line.includes(`\`/agent-workflow-kit ${command}\``)) ?? '';
const readPostureNotes = () => between(MODE_DOC, '**Per-item posture notes', '**Sandbox lanes');
const readApplyLane = () => between(MODE_DOC, '3. **The apply-through-agent lane', '**Per-item posture notes');
const readApplyStep = () => between(MODE_DOC, '3. **The apply-through-agent lane', '\n4.');
const readModeInvariants = () => between(MODE_DOC, '**Invariants:**', '\n');
const readModeIntro = () => between(MODE_DOC, 'The **read-only deployment advisor**', '**Live host/session facts');
const readSandboxLanes = () => between(MODE_DOC, '**Sandbox lanes', '**Invariants');
const readWorktreesNote = () => between(readPostureNotes(), '- `worktrees-dir` —', POSTURE_NOTE_BOUNDARY);
const readWorktreesConsent = () => between(WORKTREES_DOC, '**Host-specific consent', '\n\n');
const readExecutorItem = () => between(MODE_DOC, '**The `executor-vehicle` item', '\n\n');
const readExecutorEnsure = () => between(UPGRADE_DOC, '**What the executor ensure does.**', '\n\n');
const readUpgradeExits = () => [between(UPGRADE_DOC, '- **Render the mandatory Recommendations section', '\n'), between(UPGRADE_DOC, '8. Re-stamp', '\n')];
const readInstallRestatements = () => [
  between(README, '### 1.', '### 2.'),
  between(README, 'After `init`,', '> **Optional standalone'),
  between(README, '> **Two kinds of "upgrade":', '\n---'),
  between(README, 'The kit is the member you install', '\n```'),
];
const readHelp = (tool) => {
  const usage = spawnSync(process.execPath, [resolve(kitRoot, tool), '--help'], { encoding: 'utf8' });
  assert.deepEqual([usage.error, usage.status], [undefined, 0], usage.stderr);
  return usage.stdout;
};
const slotFacts = { toolsDir: resolve(kitRoot, 'tools'), root: '/project', home: '/home/example', env: {}, platform: 'linux' };

// The README contract surface is the ONE table row of the recommendations command (line-scoped —
// other rows legitimately keep their own verbatim contracts, e.g. the tool-composed status lines).
const readmeRow = findReadmeRow('recommendations');

const assertModeBudget = async () => {
  const { RECOMMENDATIONS_MODE_BUDGET: recommendationsModeBudget } = await import('./mode-budgets/index.test.mjs');
  const bytes = Buffer.byteLength(MODE_DOC) + Buffer.byteLength(read('SKILL.md'));
  assert.ok(bytes <= recommendationsModeBudget, `router plus recommendations.md: ${bytes} > ${recommendationsModeBudget} bytes`);
};

const AGENT_STEP = /\bagent's steps? on (?:the user's|your) yes\b/u;
const USER_STEP = /\b(?:user's (?:own )?|your own )(?:step|edit)\b|\buser item\b/iu;
const NOT_FOUND = -1;
const BLOCK_BREAK = /\n(?=\s*(?:\n|- |\d+\. ))/u;
const SENTENCE_BREAK = /(?<=[.!?])\s+(?=[A-Z])/u;
const listSentences = (text) => text.split(BLOCK_BREAK)
  .flatMap((block) => collapseWhitespace(block.replace(/[`*]/gu, '')).trim().split(SENTENCE_BREAK));
const matchesEvery = (text, patterns) => patterns.every((pattern) => pattern.test(text));
const assertSentenceStates = (text, patterns) => {
  const sentences = listSentences(text);
  assert.ok(sentences.some((sentence) => matchesEvery(sentence, patterns)), `no one sentence states ${patterns.join(' + ')}:\n${sentences.join('\n')}`);
};

const WAITS_TEMPLATE = '{W} offer(s) wait until they can run';
const LANGUAGE_TOKEN = /in the user's conversational language/i;
const BYTE_EXACT_TOKEN = /byte-exact/;
const RAW_BLOCK_TOKEN = /raw tool block/i;
const ENFORCEMENT_NOTE_START = '- `enforcement` —';
const ENFORCEMENT_NOTE_LITERALS = Object.freeze({
  chatApply: 'the agent applies the item on the chat yes after the check',
  optionalInit: '`init` applies it on the batch terminal yes as the route the user may take instead',
  createOnly: 'The copy is create-only',
  noClobberOrFollow: 'an existing file stands and nothing is written through a link',
  installerRefusal: 'refuses to overwrite a pre-commit hook it did not write',
  rollback: 'removes the scripts this apply copied',
  pending: "the item is offered again with the installer's output shown",
  unmanagedHook: 'over a pre-commit hook the installer did not write the item is not offered',
});
const ENFORCEMENT_RISK_PROFILE_END = /Risk profile: [^\n]+\.$/u;
const WORKTREES_NOTE_LITERALS = Object.freeze([
  'the agent applies the item on the chat yes after the check',
  '`init` applies it on the batch terminal yes as the route the user may take instead',
  "written to this copy's `.claude/settings.local.json` only, never the committed project settings",
  'the parent created when missing',
  'every sibling path under it (other repositories included)',
  'for every later session and every worktree provisioned afterwards',
  'Narrow it BEFORE the first apply: point `docs/ai/worktrees.json` `parentDir` at a dedicated dir',
  'recorded by the `ack-write --lane worktrees-dir` line the `recipe:` line carries',
  'the ack fallback for a host that ignores the key',
  '**resolved probe dir**',
  'Risk profile: a real write-surface widening where honored — scope it deliberately.',
]);
const EARLIER_GRANT_DELETION = Object.freeze([
  /\bearlier (?:one|entry)\b/u, /\bstays until\b.*\bagent\b.*\b(?:deletes|removes) the one the user names\b/u, /\bon the user's yes\b/u,
]);
const WORKTREES_LANE_SENTENCE = "For `worktrees-dir` you apply the grant on the chat yes after its check, like every harness item, with no hand step to wait for; its `recipe:` line's `ack-write` preview is the ack fallback, run only on the user's word that the host ignores the settings key, instead of the grant, and against a trusted host NO no ack renders.";
const WORKTREES_CONSENT_LITERALS = Object.freeze([
  'An unwritable parent prints the `worktrees-dir` check line and the full terminal command',
  'The agent runs that check line and, on the chat yes on its result, its apply line by the consent route',
  "written to this copy's `.claude/settings.local.json` only",
  "When the check refuses, prints nothing to change, or grants a dir that does not hold the command's target, use the printed terminal command for each operation",
  "`worktreesDirAck` in `docs/ai/acks.json`, recorded by the `ack-write` line the item's `recipe:` line carries, the fallback instead of the grant",
  'resolved probe dir',
]);

describe('recommendations language contract — the presentation tokens are PRESENT (D5)', () => {
  it('the mode doc presents in the user language: facts complete, commands byte-exact, raw block on request', () => {
    assert.match(MODE_DOC, LANGUAGE_TOKEN);
    assert.match(MODE_DOC, BYTE_EXACT_TOKEN);
    assert.match(MODE_DOC, RAW_BLOCK_TOKEN);
    assert.match(MODE_DOC, /nothing added or dropped/i, 'the completeness half of the contract is stated');
  });

  it('upgrade.md steps 4 AND 8 carry the presentation contract (both exits)', () => {
    const step4 = between(UPGRADE_DOC, 'Equal-head exit', '5. Show the relevant');
    const step8 = between(UPGRADE_DOC, '8. Re-stamp', '');
    for (const [label, step] of [['step 4', step4], ['step 8', step8]]) {
      assert.match(step, LANGUAGE_TOKEN, `${label} presents in the user's language`);
      assert.match(step, BYTE_EXACT_TOKEN, `${label} keeps commands byte-exact`);
    }
  });

  it('the README row and the tool header carry the presentation contract', () => {
    assert.ok(readmeRow, 'the README recommendations row exists');
    assert.match(readmeRow, LANGUAGE_TOKEN);
    assert.match(readmeRow, BYTE_EXACT_TOKEN);
    assert.match(readmeRow, /spec-adoption decline preview/, 'the row lists the fourth `recipe:` kind');
    assert.match(TOOL_SOURCE, LANGUAGE_TOKEN, 'the tool header states the presentation contract');
  });

  it('the README status row names the feature-spec adoption state it now renders', () => {
    const statusRow = findReadmeRow('status');
    assert.ok(statusRow, 'the README status row exists');
    assert.match(statusRow, /feature-spec adoption state/);
  });
});

describe('recommendations language contract — the retired paste-verbatim phrases are ABSENT (D5)', () => {
  it('the mode doc, tool source, parity source, and tool test carry NO verbatim wording at all', () => {
    for (const [label, text] of [
      ['references/modes/recommendations.md', MODE_DOC],
      ['tools/recommendations.mjs', TOOL_SOURCE],
      ['tools/doc-parity.mjs', PARITY_SOURCE],
      ['tools/recommendations.test.mjs', TOOL_TEST],
    ]) {
      assert.doesNotMatch(text, /verbatim/i, `${label} must not re-introduce a paste-verbatim contract`);
    }
  });

  it('upgrade.md drops the recommendations paste sentence (other tool-composed verbatim contracts stay)', () => {
    assert.doesNotMatch(UPGRADE_DOC, /paste its output VERBATIM/i, 'the retired recommendations paste sentence is gone');
    assert.doesNotMatch(UPGRADE_DOC, /Recommendations[^\n]*VERBATIM/i, 'no recommendations sentence pairs with VERBATIM');
  });

  it('the README recommendations row carries no verbatim wording', () => {
    assert.doesNotMatch(readmeRow, /verbatim/i);
  });
});

describe('recommendations contract — risk lives at the consent moment (D3, closed bidirectional)', () => {
  const notes = readPostureNotes();

  it('risk-marked keys == mode-doc posture-note keys, exactly (a dropped note goes red; the clause of init-project S57)', () => {
    const noteKeys = [...notes.matchAll(/^- `([a-z-]+)`/gmu)].map((m) => m[1]);
    assert.deepEqual([...noteKeys].sort(), [...RISK_NOTED_KEYS].sort());
    for (const key of RISK_NOTED_KEYS) {
      assert.ok(notes.includes(`- \`${key}\` —`), `the ${key} posture note is present`);
    }
  });

  it('the worktrees-dir note pins checked chat consent, local settings, widening, narrowing and the ack fallback', () => {
    const note = collapseWhitespace(readWorktreesNote());
    for (const literal of WORKTREES_NOTE_LITERALS) {
      assert.ok(note.includes(literal), `the worktrees-dir note states: ${literal}`);
    }
    assert.doesNotMatch(note, /settings-native|harness-managed|host\/session|re-run recommendations/iu);
  });

  it('the enforcement note pins checked consent, create-only safety, installer refusal, rollback, and its risk profile', () => {
    const start = notes.indexOf(ENFORCEMENT_NOTE_START);
    assert.notEqual(start, -1, 'the enforcement posture note exists');
    const enforcementNote = notes.slice(start).split(POSTURE_NOTE_BOUNDARY)[0];
    for (const [label, literal] of Object.entries(ENFORCEMENT_NOTE_LITERALS)) {
      assert.ok(enforcementNote.includes(literal), `${label}: ${literal}`);
    }
    assertSentenceStates(enforcementNote, [/\binstaller did not write\b/u, /\bnot offered\b/u, /\bskip\b/u, AGENT_STEP]);
    assert.doesNotMatch(enforcementNote, USER_STEP);
    assert.match(enforcementNote, ENFORCEMENT_RISK_PROFILE_END);
    assert.ok(enforcementNote.endsWith("Risk profile: local tooling and a Git hook are added on the chat yes after the check, or on init's y."));
  });

  it('the consent-sequence is an explicit informed-consent checkpoint (nothing runs before confirmation)', () => {
    assert.match(MODE_DOC, /surface its posture note inline/i);
    assert.match(MODE_DOC, /explicitly confirms/i);
    assert.match(MODE_DOC, /only then/i);
    // The invariant is that NO command runs before confirmation — and the doc must NOT let a
    // no---apply command (e.g. family-freshness's `npx … init`) be treated as a "safe preview" to
    // run before consent. Safety is NOT inferred from the presence/absence of an --apply flag.
    assert.match(MODE_DOC, /no command runs before confirmation/i, 'nothing runs before confirmation');
    assert.match(MODE_DOC, /Do NOT infer safety from the presence or absence of an `--apply` flag/i, 'the --apply heuristic is explicitly rejected');
    assert.match(MODE_DOC, /family-freshness/, 'the no---apply mutation is named as a mutation, never a preview');
    assert.match(MODE_DOC, /dry-run preview/i, 'the genuine preview class is named');
    // Negative pin: the rejected "run the preview BEFORE confirmation" wording must never return —
    // nothing runs before confirmation, and no command is ever declared safe-to-run pre-consent.
    assert.doesNotMatch(MODE_DOC, /FIRST run that rendered preview/i, 'the rejected run-preview-before-confirm wording never returns');
    assert.doesNotMatch(MODE_DOC, /safe to run before confirmation/i, 'no command is declared safe to run before confirmation');
    assert.doesNotMatch(MODE_DOC, /the note INCLUDES the sandbox-lanes ladder/i);
  });

  it('the item-shape contract documents the optional `recipe:` line (mode doc + README; the tool --help is pinned in recommendations.test.mjs)', () => {
    assert.match(MODE_DOC, /optional `recipe:` line/i, 'the mode doc lists the optional `recipe:` line');
    assert.match(README, /optional `recipe:` line/i, 'the README lists the optional `recipe:` line');
  });

  it('recommendations-mode-doc-documents-the-new-detail-kind: the recipe: line is no longer sandbox-lane-only', () => {
    // The `recipe:` detail now carries a SECOND kind — the worktrees-dir hand-apply-first grant
    // advice — so the sandbox-lane-only wording on both surfaces would now be a false contract.
    assert.doesNotMatch(
      MODE_DOC,
      /the `sandbox-lane` live recipe — egress hosts \+ resolved writable dirs — only/,
      'the mode doc drops the sandbox-lane-ONLY wording',
    );
    assert.doesNotMatch(readmeRow, /\(sandbox-lane only\)/, 'the README row drops the sandbox-lane-ONLY wording');
    assert.match(MODE_DOC, /--lane worktrees-dir/, 'the mode doc documents the worktrees-dir ack command');
  });

  it('worktrees-dir-consent-flow-applies-the-grant-after-its-check-with-the-ack-as-fallback', () => {
    assert.doesNotMatch(MODE_DOC, /maintainer territory/i, 'the retired maintainer territory sentence is absent');
    const lane = collapseWhitespace(readApplyLane());
    assert.ok(lane.includes(WORKTREES_LANE_SENTENCE), 'the grant follows its check and the ack is the fallback');
    assert.doesNotMatch(lane, /wait for the maintainer to confirm the grant/iu);
    assert.doesNotMatch(
      MODE_DOC,
      /acknowledgement carried by this item's rendered `recipe:` line/,
      'the retired ack-in-recipe claim is gone',
    );
    const consent = collapseWhitespace(readWorktreesConsent());
    for (const literal of WORKTREES_CONSENT_LITERALS) {
      assert.ok(consent.includes(literal), `worktrees.md consent states: ${literal}`);
    }
    assert.doesNotMatch(consent, /consent-gated apply one-liner records/iu);
    assert.doesNotMatch(
      WORKTREES_DOC,
      /its rendered `recipe:` line records/,
      'worktrees.md drops the retired recipe-line claim',
    );
  });

  it('worktrees-mode-doc-matches-the-advisor: the worktrees mode doc states both convergence lanes', () => {
    assert.doesNotMatch(
      WORKTREES_DOC,
      /treats write access as unverified without a trusted host-capability signal/,
      'the never-converging claim is retired',
    );
    assert.match(WORKTREES_DOC, /allowWrite/, 'the declaration lane is named');
    assert.match(WORKTREES_DOC, /acks\.json/, 'the ack fallback lane is named');
    assert.match(WORKTREES_DOC, /worktreesDirAck/, 'the ack store key is named');
  });

  it('the ack-rebinding claim is bound to the RESOLVED probe dir, never to the configured parentDir', () => {
    // resolveProbeDir climbs to the nearest EXISTING ancestor, so two different ABSENT parentDir
    // values can resolve to the SAME dir and keep the same fingerprint — a doc claiming that any
    // parentDir change re-fires the item would overstate the guarantee.
    for (const [name, doc] of [['the mode doc', MODE_DOC], ['worktrees.md', WORKTREES_DOC]]) {
      assert.doesNotMatch(doc, /changing `parentDir` moves the fingerprint/, `${name} drops the overstated claim`);
      assert.doesNotMatch(doc, /a changed `parentDir` re-fires the item/, `${name} drops the overstated claim`);
      assert.match(doc, /resolved probe dir/i, `${name} binds the fingerprint to the resolved probe dir`);
    }
  });

  it('the sandbox-lanes section explains the recipe per host class', () => {
    const lanes = readSandboxLanes();
    assert.match(lanes, /settings-native/i);
    assert.match(lanes, /harness-managed/i);
  });

  it('the harness-managed lane keeps the harness controls without a kit shape or ack step', () => {
    const lanes = readSandboxLanes();
    const harnessLane = between(lanes, '- **Harness-managed sandbox**', '\n- ');
    assert.match(harnessLane, /scoped/i);
    assert.match(harnessLane, /session/i);
    assert.doesNotMatch(harnessLane, /paste-ready|Record the ack|ack-write/i);
  });
});

// The third outcomes (feedback-hardening Plan 2). An arm nobody can name is an arm nobody can act
// on: the section renders one composed line per item, and everything about WHY it fired and what the
// convergence costs lives in the notes at the consent moment. A new arm whose identifier never
// reaches the doc is exactly the OPT-IN-SHIPS-INVISIBLE shape one layer down.
describe('recommendations contract — the third-outcome vocabulary reaches the consent moment', () => {
  const notes = readPostureNotes();

  it('every third-outcome arm is named in the posture notes by its own identifier', () => {
    for (const arm of ['producer-unrecognized', 'coverage-domain-narrow', 'adopted-elsewhere', 'id-squatter']) {
      assert.ok(notes.includes(`\`${arm}\``), `the ${arm} arm is named where its consent moment is`);
    }
  });

  it('both new ack lanes name their lane AND their store key — the two halves a reader needs', () => {
    for (const [lane, storeKey] of [['coverage-domain', 'coverageDomainAck'], ['source-size-copy', 'sourceSizeCopyAck']]) {
      assert.ok(notes.includes(lane), `the ${lane} lane is named`);
      assert.ok(notes.includes(storeKey), `and the ${storeKey} it writes`);
    }
  });

  it('the notes state what the acks may NOT silence — the one thing a convergence lane can get wrong', () => {
    // A lane that silenced a broken declaration would re-open the false green through the
    // convergence itself, so the boundary is documented, not merely coded.
    assert.match(notes, /a dead pair is broken, not narrow/i, 'the coverage-domain boundary is stated');
    assert.match(notes, /NO acknowledgement silences it/i, 'and the unminted boundary too');
  });
});

describe('recommendations contract — the retired item key is gone from LIVE surfaces (2.3 rename)', () => {
  it('no live contract surface still names network-allowlist', () => {
    for (const [label, text] of [
      ['references/modes/recommendations.md', MODE_DOC],
      ['references/modes/upgrade.md', UPGRADE_DOC],
      ['references/modes/velocity.md', VELOCITY_DOC],
      ['README.md', README],
      ['tools/recommendations.mjs', TOOL_SOURCE],
      ['tools/recommendations.test.mjs', TOOL_TEST],
    ]) {
      assert.ok(!text.includes('network-allowlist'), `${label} still names the retired network-allowlist key`);
    }
  });

  it('velocity.md routes the bridge surfaces through the bridge-tier item', () => {
    assert.match(VELOCITY_DOC, /bridge-tier/);
    assert.doesNotMatch(VELOCITY_DOC, /sandbox-lane/);
    assert.match(VELOCITY_DOC, /docs\/ai\/acks\.json/);
  });

  it('the read-lane canon is documented (velocity.md mechanism + node -e ban; README lane mention) — AD-055 Part II', () => {
    assert.match(VELOCITY_DOC, /read-lane/, 'velocity.md names the read-lane mechanism for compound reads');
    assert.match(VELOCITY_DOC, /node -e/, 'velocity.md bans the unclassifiable inline node -e probe form');
    assert.match(README, /read-lane/, 'the README hook row mentions the opt-in read-lane');
  });

  it('hook.md frames the read-lane as a standalone grant bounded by the frozen audited core, not the user\'s seeded rules (council B4)', () => {
    assert.match(HOOK_DOC, /bounded by the frozen audited read-only core/i, 'the honest framing is present');
    assert.match(HOOK_DOC, /standalone opt-in grant/i, 'the lane is named a standalone grant');
    assert.doesNotMatch(HOOK_DOC, /never new per-command exposure/i, 'the overstated subset claim is gone');
  });

  it('hook.md scopes consent to an unwired hook and retires the core over-ask and residual sections', () => {
    const consent = collapseWhitespace(between(HOOK_DOC, '\n2. **Ask consent**', '\n**The hook file is the kit\'s.**'));
    const steps = consent.split(/\b3\. /u);
    assert.equal(steps.length, 2);
    for (const step of steps) assert.match(step, /unwired|not (?:yet )?wired/iu);
    assert.doesNotMatch(HOOK_DOC, /honest residual status|the over-ask is open/iu);
  });

  it('the read-lane posture note names the enable preview and the kit item for a stale or absent hook (council R2-minor)', () => {
    const notes = readPostureNotes();
    assert.match(notes, /- `read-lane` —/, 'the read-lane posture note exists');
    const note = between(notes, '- `read-lane` —', POSTURE_NOTE_BOUNDARY);
    assert.match(note, /gate-hook --read-lane/u, 'the note names the enable preview');
    assert.ok(note.includes('`gate-hook.not-current`'), 'a stale or absent hook under the lane is a planned file of the kit item');
    assert.doesNotMatch(note, /reseed|\brm\b/iu);
  });
});

// D10 — the subagent promise. Whether a host fires hooks on a SUBAGENT's Bash is host behaviour the
// kit cannot verify from inside; one shipped surface stated the coverage as flat fact while another
// already hedged it. Every surface now carries the SAME qualifier, so the promise cannot drift apart
// again — and the retired flat wordings are pinned absent in both directions.
describe('the subagent promise is qualified on every shipped surface (D10)', () => {
  const SUBAGENT_QUALIFIER = /where the host fires hooks on subagent Bash/;
  const surfaces = [
    ['tools/gate-hook.mjs', GATE_HOOK_SOURCE],
    ['references/modes/recommendations.md', MODE_DOC],
    ...CHEAP_AGENT_TEMPLATES,
  ];

  it('subagent-promise-is-qualified-everywhere: every surface claiming coverage carries the host qualifier', () => {
    for (const [name, text] of surfaces) {
      assert.match(text, /subagent/i, `${name} still speaks about subagents`);
      assert.match(text, SUBAGENT_QUALIFIER, `${name} qualifies the subagent promise`);
    }
  });

  it('subagent-promise-is-qualified-everywhere: the unqualified wordings never return', () => {
    for (const [name, text] of surfaces) {
      assert.doesNotMatch(text, /applies to every future session and to subagents' Bash/, `${name}: the flat claim is gone`);
      assert.doesNotMatch(text, /\(it fires on subagent Bash too\)/, `${name}: the flat parenthetical is gone`);
    }
  });
});

const PROFILE_GAP_NOTE_START = '- `profile-gap` — ';
const PROFILE_GAP_NOTE_LITERALS = Object.freeze([
  'is a PREVIEW that writes nothing',
  'the confirmed pick runs the preview and you relay every line it prints',
  'the same line with ` --apply` appended runs only on a SECOND yes',
  'Items whose apply lines are byte-equal are one writer and take one answer',
  "the tier preview's `--apply` writes the absent slots, the store seed and the queue seed together",
  'A no records nothing',
  'A DECLINE is asked apart from later',
  'runs `node ${CLAUDE_SKILL_DIR}/tools/tier-preview.mjs --decline --cwd <project-root>` only when the user refuses EVERY item the tier preview then reports offered',
  'a declined item leaves the screen until a lineage step changes the profile',
  'An undecidable entry is a stated skip naming its reason',
  'rewrites `docs/ai/orchestration.json` in canonical form with the `_README` note',
  'the PRIVILEGED `docs/ai/gates.json`',
]);

describe('recommendations contract — the profile-gap posture note (spec:gap-screen/S9)', () => {
  const notes = readPostureNotes();
  const note = notes.slice(notes.indexOf(PROFILE_GAP_NOTE_START)).split(POSTURE_NOTE_BOUNDARY)[0];
  it('the intro names the gap; the profile-gap note occurs once, carries every literal and closes on its risk profile', () => {
    assert.match(readModeIntro(), /a difference from the reference profile the project has not declined/);
    assert.equal(notes.split(PROFILE_GAP_NOTE_START).length - 1, 1, 'exactly one profile-gap bullet');
    for (const literal of PROFILE_GAP_NOTE_LITERALS) assert.ok(note.includes(literal), `the profile-gap note states: ${literal}`);
    assert.match(note, ENFORCEMENT_RISK_PROFILE_END);
    for (const [pattern, why] of [[/<kit>/, 'a kit path is written in the ${CLAUDE_SKILL_DIR} form'], [/hand edit|lens preserves/i, 'no remedy says a hand edit or that the lens preserves a region'],
      [/rules-insert|the insert|`lens` reconcile|region|story-sessions-section|communication-absent/, 'no insert of a rules-file region and no lens remedy is named']]) assert.doesNotMatch(note, pattern, why);
  });
});

const STOPPED_KIT_LINT_CLAUSE = /On `stopped`.*?(?=Where the step's preview names both)/u;
const EXIT_CHAT_SLOT = /chat: [^;]*; (?=harness:)/gu;
const PLANS_ROW = /^ {3}9\. `plans` — `node \$\{CLAUDE_SKILL_DIR\}\/tools\/plan-approval\/cli\.mjs report --cwd <project>` → .*\n/mu;
const PLANS_BLOCK = /^\n {3}\*\*`plans` — .*\n\n/mu;
const PLANS_STEP_FOUR_CLAUSE = / the \*\*plans in flight\*\* \(`plans`\) result — [^;\n]*;/u;
const PLANS_STEP_EIGHT_CLAUSE = /, and the \*\*plans in flight\*\* \(`plans`\) result — [^;\n]*?(?= — rather than reciting a version number)/u;

describe('recommendations contract — the full-flow-profile capability (spec:gap-screen/S10)', () => {
  it('upgrade.md declares it beside its two declarations and changes no other byte but the waits template beside the other templates, the stopped kit-lint clause, the chat slot of both exits, the plans text (its row, its block and its clause in steps 4 and 8) and the count of operations', () => {
    const declarations = [...UPGRADE_DOC.matchAll(/^<!-- opt-in-capability: ([a-z-]+) -->$/gmu)].map((match) => match[1]);
    assert.deepEqual(declarations, ['family-freshness', 'spec-adoption', 'full-flow-profile']);
    const prior = UPGRADE_DOC.replace('<!-- opt-in-capability: full-flow-profile -->\n', '').replace(/^.*`core-seeds`.*\n/mu, '').replace(` / \`${WAITS_TEMPLATE}\``, '')
      .replace(STOPPED_KIT_LINT_CLAUSE, '').replaceAll(EXIT_CHAT_SLOT, '')
      .replace(PLANS_ROW, '').replace(PLANS_BLOCK, '').replace(PLANS_STEP_EIGHT_CLAUSE, '').replace(PLANS_STEP_FOUR_CLAUSE, '')
      .replace('**nine operations below in order', '**eight operations below in order');
    assert.deepEqual([Buffer.byteLength(prior), createHash('sha256').update(prior).digest('hex')], [48680, '088bfd900ca927314071f92daafd3420dcdd2a8eb04c4a7b13adac2439de89c1'], 'the bytes carry the approved-plan sentence of the project-rules paragraph and no confirm before the lanes of either exit');
  });
  it('the registry row names mode upgrade and advisor key profile-gap', () => {
    assert.deepEqual(OPT_IN_CAPABILITIES.filter(({ id }) => id === 'full-flow-profile'), [{ id: 'full-flow-profile', mode: 'upgrade', advisorKey: 'profile-gap' }]);
  });
});

const JEV_NOTE_START = '- `jev-connect` — ';
const JEV_SKILL_NOTE_START = '- `jev-skill` — ';
const JEV_SKILL_NOTE_LITERALS = Object.freeze([
  'the agent records', 'the chat yes', 'after the check', 'third-party text', 'pinned', 'verified copy',
  'jev-skill.not-current', 'with no question', 'foreign', 'left untouched', 'BEFORE the confirmation', 'jevSkillAck', 'docs/ai/acks.json',
]);
const JEV_NOTE_LITERALS = Object.freeze([
  'the agent records', "user's own step", 'not consent', 'no echo', 'api.typesafe.ai', "only on the user's own run",
  'plain text', 'typesafe-api-key.fish', 'user environment variable', 'the vendor handles data under its data processing agreement and offers zero data retention on request.', 'BEFORE the confirmation', 'jevConnectAck', 'docs/ai/acks.json',
]);
const PROBE_ORDER = Object.freeze(['probeVelocityItems', 'probeAttribution', 'probeAutonomyItems', 'probeSandboxProvision', 'probeReviewRecipe', 'probeGates', 'probeGatesInert', 'probeSourceSize', 'probeKitLint',
  'probeScriptGate', 'probeCommitGuard', 'probeHookChecks', 'probeEnforcement', 'probeReadLane', 'probeStateBlockHook', 'probeCheapAgents', 'probeExecutorVehicle', 'probeFamilyFreshness',
  'probeMasksItem', 'probeFootprintGlobal', 'probeWorktreesDir', 'probeMcpChannel', 'probeSpecAdoption', 'probeProfileGaps']);

describe('spec:jev-guide/S19 — the jev-connect user step and jev-skill checked apply', () => {
  const notes = readPostureNotes().trimEnd();
  it('the two opt-in rows, the jev.md declarations on lines 3 and 4 and the two RISK_NOTED_KEYS entries', () => {
    assert.deepEqual(OPT_IN_CAPABILITIES.filter(({ mode }) => mode === 'jev'), [{ id: 'jev-connect', mode: 'jev', advisorKey: 'jev-connect' },
      { id: 'jev-skill', mode: 'jev', advisorKey: 'jev-skill' }]);
    assert.deepEqual(read('references/modes/jev.md').split('\n').slice(2, 4), ['<!-- opt-in-capability: jev-connect -->', '<!-- opt-in-capability: jev-skill -->']);
    assert.ok(RISK_NOTED_KEYS.includes('jev-connect') && RISK_NOTED_KEYS.includes('jev-skill'));
  });
  it('the jev-connect note occurs once, carries every literal and closes on its risk profile; the intro list names the offer', () => {
    assert.equal(notes.split(JEV_NOTE_START).length - 1, 1, 'exactly one jev-connect bullet');
    const note = notes.slice(notes.indexOf(JEV_NOTE_START)).split(POSTURE_NOTE_BOUNDARY)[0];
    for (const literal of JEV_NOTE_LITERALS) {
      assert.ok(note.includes(literal), `the jev-connect note states: ${literal}`);
    }
    assert.doesNotMatch(note, /HAND-APPLY/);
    assert.match(note, ENFORCEMENT_RISK_PROFILE_END);
    assert.match(readModeIntro(), /Jev not connected on this host, the Jev skill not installed for every agent/);
  });
  it('the jev-skill note occurs once, carries every literal and closes on its risk profile', () => {
    assert.equal(notes.split(JEV_SKILL_NOTE_START).length - 1, 1, 'exactly one jev-skill bullet');
    const note = notes.slice(notes.indexOf(JEV_SKILL_NOTE_START)).split(POSTURE_NOTE_BOUNDARY)[0];
    for (const literal of JEV_SKILL_NOTE_LITERALS) {
      assert.ok(note.includes(literal), `the jev-skill note states: ${literal}`);
    }
    assert.deepEqual(['HAND-APPLY', 'never updated silently', 'jev-skill.earlier'].filter((retired) => note.includes(retired)), []);
    assert.match(note, ENFORCEMENT_RISK_PROFILE_END);
  });
  it('ACK_LANES maps jev-connect to jevConnectAck and jev-skill to jevSkillAck, and the writer usage names both lanes', () => {
    assert.equal(ACK_LANES['jev-connect'], 'jevConnectAck');
    assert.equal(ACK_LANES['jev-skill'], 'jevSkillAck');
    const help = readHelp('tools/ack-write.mjs');
    assert.match(help, /--lane <[^>]*\bjev-connect\b[^>]*>/);
    assert.match(help, /--lane <[^>]*\bjev-skill\b[^>]*>/);
  });
  it('probeJevConnect and probeJevSkill are declared export const and sit in PROBES directly before probeProfileGaps, every other probe in its order', () => {
    assert.match(TOOL_SOURCE, /^export const probeJevConnect = /m);
    assert.match(TOOL_SOURCE, /^export const probeJevSkill = /m);
    const probes = between(TOOL_SOURCE, 'const PROBES = Object.freeze([', ']);').split('\n').slice(1).map((line) => line.trim().replace(/,$/, ''));
    const expected = [...PROBE_ORDER.slice(0, -1), 'probeJevConnect', 'probeJevSkill', PROBE_ORDER.at(-1)];
    assert.deepEqual(probes.filter((name) => expected.includes(name)), expected);
    assert.deepEqual(probes.filter(Boolean).slice(-3), expected.slice(-3));
  });
});

const SLOT_VARIANTS = Object.freeze([
  'velocity-core', 'core-seeds', 'kit-tools-tier', 'bridge-tier', 'autonomy-render',
  'gate-hook', 'mcp-channel', 'mcp-channel.differing',
  'agents', 'executor-vehicle', 'sandbox-provision.installable', 'jev-skill',
  'jev-skill.not-current', 'jev-connect', 'family-freshness',
  'state-block', 'stage-guard', 'agent-model', 'memory-note', 'sandbox-provision',
  'enforcement', 'commit-guard',
  'gates-inert.unfillable', 'gates-inert.producer-unrecognized',
  'source-size.id-squatter', 'review-recipe', 'gates-inert.undeclared-check',
]);
const KIT_ITEM_BENEFIT = 'currency — a hook you wired runs the body the kit writes for it today';
const HOOK_ITEMS = Object.freeze([
  Object.freeze({
    key: 'stage-guard',
    kitItem: 'stage-guard.not-current',
    offerWhat: 'refuse a code or test write through the edit tools while the recorded stage writes no code',
    offerBenefit: 'prevention — a stage that writes no code cannot write it through the edit tools',
    kitItemWhat: '.claude/hooks/stage-write-guard.mjs is absent or differs from the body the kit writes for it — written with that body, with no question',
  }),
  Object.freeze({
    key: 'agent-model',
    kitItem: 'agent-model.not-current',
    offerWhat: 'show the model Claude Code reports for each agent run, and warn when an exact version was asked and it reports another or none',
    offerBenefit: 'visibility — a family name no longer hides the version an agent started on',
    kitItemWhat: '.claude/hooks/agent-model-report.mjs is absent or differs from the body the kit writes for it — written with that body, with no question',
  }),
  Object.freeze({
    key: 'memory-note',
    kitItem: 'memory-note.not-current',
    offerWhat: "ask Claude Code's project memory notes to say they concern this person or machine; a private note denied for no such line is saved with it",
    offerBenefit: 'prevention — a note without a private declaration prompts a check of where its contents belong',
    kitItemWhat: '.claude/hooks/memory-note-check.mjs is absent or differs from the body the kit writes for it — written with that body, with no question',
  }),
]);
const HARNESS_POSTURE_KEYS = Object.freeze(['bridge-tier', 'gate-hook', 'mcp-channel', 'jev-skill', 'enforcement', 'worktrees-dir', 'core-seeds']);
const RETIRED_LANE_LITERALS = Object.freeze([
  'applies at your next npx', 'upgrade, then init again', 'written ONLY by', 'never runs a console item',
  'lane: console', 'HAND-APPLY item is never run', 'never run by you', 'only `init` applies',
  'agent never runs it', 'never the agent', 'as printed and never run it', 'apply when init runs',
  'console item', 'console lane', 'lane is console', 'route line', 'preview alone',
  'run init from this folder', 'chat items only', 'applies only chat', 'consent-gated chat applies',
  'restart the agent from that console',
]);
const INABILITY_TOKEN = /\b(?:the agent|you|the consent flow)\b[^.;\n]*\b(?:cannot|must not|never)\s+(?:run|runs|apply|applies)\b|\bnever (?:you|the agent)\b|\bnever something the consent flow runs\b|\ban item\b[^.;\n]*\bcannot use that lane\b|\b(?:cannot|must not|never)\s+(?:be\s+)?(?:run|applied)\b[^.;\n]*\b(?:you|the agent|the consent flow)\b/iu;
const CONSENT_ROUTE_LITERALS = Object.freeze([
  'check:', 'in the sandbox and show its result', 'masked:', 'once more outside the sandbox',
  'yes is taken on the outside result', "user's yes on that result", 'apply:', "that result's digest",
  'once, outside the sandbox at once', 'point of action', 'never another line', 'never unseen',
  ". take the picks one at a time: each is checked, confirmed and applied, or left pending, before any other pick's check runs, since an apply can change what a later check shows.",
  '. the first pick is velocity-core, kit-tools-tier or bridge-tier where picked (velocity-core preferred), and its apply seeds the ask rule; `core-seeds` is next.',
  "no other pick's check until the user answers", 'the velocity-core, kit-tools-tier or bridge-tier pick taken first', 'one plain step', 'leave auto mode for this one action', 'shift+tab', 'the mode indicator in an editor',
  'in a terminal of your own', 'the same line once more', 'run the advisor again', 'only what is still pending',
  'a check that refuses', 'unapplied and pending', 'a changed digest', 'asks a new yes',
  'a no, a harness refusal and any other failure', 'leave the item pending with its output shown', 'a `core-seeds` apply stopped after its write', 'take what it renders by its own route',
  'a chat item is never retried outside the sandbox', 'every failure of a chat step is a stop',
  "user's own step", 'handed over as worded',
  'the kit route', 'for no pick', "kit item's `check:` line in the sandbox", 'then at once run', 'with its new digest',
  'still with no question', 'every other outcome', '`lane: kit`',
]);
const RETIRED_ROUTE_LITERALS = Object.freeze([
  'in the sandbox first', 'a write the os refuses on a protected file', 'mcp masked report',
]);
const CHAT_SLOT_OR_CONFIRM = /\bchat: [^;]*|\bchat item's [^,;]*|\bconfirm/giu;
const UNMEASURED_HOSTS = Object.freeze(['Codex', 'Devin', 'agy', 'macOS']);

describe('spec:init-project/S6 — apply slots and posture notes permit the checked consent route', () => {
  it('the apply slots carry no HAND-APPLY, inability or retired line', () => {
    const applySlot = need(lanes, 'applySlot');
    for (const variant of SLOT_VARIANTS) {
      const slot = applySlot(variant, slotFacts);
      assert.ok(slot, `${variant} has a slot`);
      for (const line of [slot.check, slot.apply].filter((value) => value !== null)) {
        assert.doesNotMatch(line, /HAND-APPLY|\bcannot\b|\bmust not\b/, variant);
        assert.doesNotMatch(line, INABILITY_TOKEN, variant);
        for (const literal of RETIRED_LANE_LITERALS) {
          assert.ok(!line.includes(literal), `${variant} retires: ${literal}`);
        }
      }
    }
  });

  it('the lane paragraph and every posture note drop inability sentences; harness notes name the chat yes after the check and optional init', () => {
    const notes = readPostureNotes();
    const lane = readApplyLane();
    assert.doesNotMatch(lane, INABILITY_TOKEN, 'the lane paragraph');
    assert.doesNotMatch(notes, INABILITY_TOKEN, 'all notes, including gates-inert');
    for (const key of HARNESS_POSTURE_KEYS) {
      const start = `- \`${key}\` —`;
      assert.ok(notes.includes(start), `the ${key} posture note exists`);
      const note = notes.slice(notes.indexOf(start)).split(POSTURE_NOTE_BOUNDARY)[0];
      assert.match(note, /\bagent\b[^.]*\bapplies\b[^.]*\bchat yes\b/i, key);
      assert.match(note, /after the check/i, key);
      assert.match(note, /\binit\b[^.]*\b(?:may take|instead)\b/i, key);
    }
    const connect = notes.slice(notes.indexOf(JEV_NOTE_START)).split(POSTURE_NOTE_BOUNDARY)[0];
    assert.ok(connect.includes("user's own step"));
  });
});

describe('spec:init-project/S7 — consent route, doc pointers and optional console init', () => {
  it('recommendations.md states the revised route and the kit route: apply once outside at once, the picks one at a time, a velocity pick first and core-seeds next, the one plain step, no retired arm', () => {
    const doc = collapseWhitespace(MODE_DOC).toLowerCase();
    for (const literal of CONSENT_ROUTE_LITERALS) {
      assert.ok(doc.includes(literal), `recommendations.md states: ${literal}`);
    }
    const verdictFacts = [
      /\bkit item[^.]*\bneither\b[^.]*\bclass/u,
      /\bonly kit items\b[^.]*\bno wait(?:s|ing)?\b[^.]*\bno skip[^.]*`nothing is broken` alone/u,
      /\bno wait(?:s|ing)?\b[^.]*`no recommendations — flow optimal\.`|`no recommendations — flow optimal\.`[^.]*\bno wait(?:s|ing)?\b/u,
    ];
    for (const verdictFact of verdictFacts) assert.match(between(MODE_DOC, '2. **Verdict first', '\n3.'), verdictFact);
    for (const literal of RETIRED_ROUTE_LITERALS) {
      assert.ok(!doc.includes(literal), `recommendations.md retires: ${literal}`);
    }
  });

  it('upgrade and bootstrap point to the consent route, bootstrap closes on pending user steps, and the mutation example is chat', () => {
    for (const [name, doc] of [['upgrade.md', UPGRADE_DOC], ['bootstrap.md', BOOTSTRAP_DOC]]) {
      assert.match(doc, /consent route/i, name);
      assert.ok(doc.includes('${CLAUDE_SKILL_DIR}/references/modes/recommendations.md'), name);
    }
    const report = between(BOOTSTRAP_DOC, '11. **Report & ask.', 'Fill strategy:');
    assert.match(report, /user items[^.]*pending|pending user items/i);
    assert.match(report, /user's own step/i);
    const applyLane = readApplyStep();
    assert.doesNotMatch(applyLane, /family-freshness/);
    assert.match(applyLane, /spec-adoption[^.]*ensure-configs --reconcile --only specs/);
    assert.equal(lanes.laneOf('spec-adoption'), 'chat');
    for (const step of readUpgradeExits()) assert.match(step, /\beach kit item\b[^.]*\bkit route\b[^]*OFFER the consent route/u);
    assert.ok(['chat', 'harness', 'kit', 'user'].every((lane) => between(UPGRADE_DOC, '- **Recommendations lanes', '\n').includes(`\`${lane}\``)));
  });

  for (const [place, readText, expected] of [
    ['the item shape of recommendations.md', () => between(readModeIntro(), 'the apply slot:', '}**'), "chat item's one-liner or agent's step"],
    ...[4, 8].map((step, index) => [`step ${step} of upgrade.md`, () => readUpgradeExits()[index], "chat: the one-liner on the explicit confirm, or the agent's step by its own route"]),
  ]) it(`catches ${place} naming a one-liner alone for a chat item, or a confirm lost from the one-liner or asked outside it`, () => {
    assert.deepEqual(readText().match(CHAT_SLOT_OR_CONFIRM), [expected]);
  });

  it('the mode docs, README and mcp.md retire every never-run, only-init, route and restart sentence', () => {
    for (const [name, doc] of [['recommendations.md', MODE_DOC], ['upgrade.md', UPGRADE_DOC], ['bootstrap.md', BOOTSTRAP_DOC], ['README.md', README], ['mcp.md', MCP_DOC]]) {
      for (const literal of RETIRED_LANE_LITERALS) {
        assert.ok(!doc.toLowerCase().includes(literal.toLowerCase()), `${name} retires: ${literal}`);
      }
    }
  });

  it('README install, upgrade lines and composition paragraph and mcp.md name the agent apply after the check with init optional', () => {
    const surfaces = [...readInstallRestatements(), MCP_DOC];
    for (const text of surfaces) {
      assert.match(text, /\bagent\b[^.]*\bappl(?:y|ies)\b/i);
      assert.match(text, /after the check/i);
      assert.match(text, /\binit\b[^.]*\b(?:optional|may take|instead)\b|\b(?:optional|may take|instead)\b[^.]*\binit\b/i);
      if (text !== MCP_DOC) {
        assert.match(text, /a user item stays your own step/);
        assert.doesNotMatch(text, /HAND-APPLY/);
      }
    }
  });
});

describe('spec:advisor-waits/S10 — the texts of the waiting line, the passes and the verdict template', () => {
  const readGatesDocument = () => read('references/modes/gates.md');
  const readAdvisorHelp = () => runAdvisor(['--help']).stdout;
  const readModeDocument = () => MODE_DOC;
  const rows = [
    ['offers what waits, or never shows its line', readModeDocument, 'A `… waiting item <key> — until <until>` line is an offer held until it can run: relay it, never offer it.'],
    ['gives the waits template no place in the verdict', readModeDocument, `\`${WAITS_TEMPLATE}\` counts the waiting lines, after the attention and optional parts and before the skips part.`],
    ['ends at one round of applies, offers everything again or lets an earlier yes cover a new item', readModeDocument, 'After applies that changed the project, run the advisor again and offer only the items that are new, each by its own route; no earlier yes covers one.'],
    ['calls an item new by its key alone, or holds back one that stood as a waiting line', readModeDocument, 'An item is new when no earlier report of the pass rendered an item of its variant with the same apply, so one that stood as a waiting line is new.'],
    ['offers a declined, failed or pending item again, or drops the two re-runs of the consent route', readModeDocument, "A declined, failed or pending item is not offered again, save in the consent route's two re-runs: after `init`, and after a `core-seeds` apply stopped after its write."],
    ['sends a matrix of kit checkers alone to the item only, or after a failed arm too', readGatesDocument, 'When the `no-verification` arm succeeds, a matrix of kit checkers alone is surfaced by the `gates-inert` item or its waiting line.'],
    ['names no waiting line in --help', readAdvisorHelp, 'A waiting line names an offer that cannot run yet and says until when it waits.'],
  ];
  for (const [wrongText, readSource, sentence] of rows) it(`catches a text that ${wrongText}`, () => {
    assert.ok(collapseWhitespace(readSource()).includes(sentence), `no text states: ${sentence}`);
  });

  const readPasses = () => between(MODE_DOC, '**The passes.**', '\n\n');
  const passRows = [
    ['goes on with the applies after a failed chat step of a writer, or stops them after an agent\'s step', [/\bfailed\b/iu, /\bchat\b/u, /\bwith a writer\b/u, /(?<!\b(?:never|no longer) )\bstops the applies\b/u]],
    ['never ends the passes, or ends them over an unanswered agent\'s step', [/\bpasses end\b/u, /\bshows nothing new or the last round changed nothing\b/u, /\bonce (?:every|each) agent's step the last run still shows\b/u, /\banswered\b/u]],
    ['takes a yes alone for an answer', [/\ba yes, a no and a failure each answer it\b/u]],
    ['waits for an answer to a step that is gone', [/\blater run no longer shows\b/u, /\bneeds no answer\b/u]],
    ['takes a printed agent\'s step for an offered one', [/\bagent's step\b/u, /\bitem\b/u, /\bskip\b/u, /\bnotice\b/u, /\bnot offered by being shown\b/u]],
    ['offers the agent\'s steps in one ask', [/\beach is offered in its turn\b/u]],
    ['offers a step printed twice two times', [/\bsame step\b.*\btwice\b.*\bonce\b/u]],
    ['takes one answer for all hook lines', [/\beach hook line\b.*\bis answered on its own\b/u]],
    ['offers a declined hook line again beside a new one', [/\bdeclined line is not offered again\b/u, /\bnew one\b/u]],
    ['stops the other steps after a failed one', [/\bfail(?:ed|s)\b/u, /\bleaves only itself pending\b/u]],
  ];
  for (const [wrongText, patterns] of passRows) it(`catches a text that ${wrongText}`, () => assertSentenceStates(readPasses(), patterns));

  for (const document of ['references/modes/recommendations.md', 'references/modes/upgrade.md']) it(`catches a doc-parity that stays green over a copy of ${document} without the waits template`, () => {
    const readText = (path) => (path === document ? readKitDoc(path).replaceAll(WAITS_TEMPLATE, '') : readKitDoc(path));
    const parity = checkDocParity(['--check', '--json'], { readText });
    const drifted = JSON.parse(parity.stdout).results.flatMap(({ constant, files }) => files.filter(({ ok }) => !ok).map(({ rel }) => [constant, rel]));
    assert.deepEqual([parity.code, drifted], [1, [['verdict-waits', document]]]);
  });
});

describe('spec:velocity-profile/S24 — the ask rule is named by its purpose: all work stays in auto mode', () => {
  it('velocity.md and the README velocity row name the seeded rule by its purpose', () => {
    const rule = need(velocityModule, 'APPLY_ASK_RULE');
    assert.ok(VELOCITY_DOC.includes(rule));
    const row = findReadmeRow('velocity');
    for (const [name, text] of [['velocity.md', VELOCITY_DOC], ['README velocity row', row]]) {
      const doc = collapseWhitespace(text).toLowerCase();
      for (const phrase of ['so all work can stay in auto mode', 'auto mode refuses a harness', 'the rule allows nothing']) assert.ok(doc.includes(phrase), name);
      assert.doesNotMatch(doc, /ask rule[^.|]*\b(?:removes|silences|stops)\b[^.|]*\bprompt/, name);
    }
  });
  it('no line says the check line is allow-listed or names an argv-order rule', () => {
    need(velocityModule, 'APPLY_ASK_RULE');
    for (const [name, doc] of [['velocity.md', VELOCITY_DOC], ['recommendations.md', MODE_DOC], ['README.md', README]]) {
      for (const line of doc.split('\n')) {
        assert.doesNotMatch(line, /check line[^.]*allow-?list|allow-?list(?:ed)?[^.]*check line|argv[- ]order/i, `${name}: ${line}`);
      }
    }
  });
});

const CORE_SEEDS_NOTE_START = '- `core-seeds` \u2014';
const GATE_HOOK_NOTE_START = '- `gate-hook` \u2014';
const readPostureNote = (start) => {
  const notes = readPostureNotes();
  assert.ok(notes.includes(start), `missing posture note: ${start}`);
  assert.equal(notes.split(start).length - 1, 1, `one posture note: ${start}`);
  return collapseWhitespace(notes.slice(notes.indexOf(start)).split(POSTURE_NOTE_BOUNDARY)[0]);
};
const coreMeasuredFigures = [
  /\b2\.1\.334\b/u,
  /\b11 (?:of|out of) 11\b/u,
  /\b17\b[^.;]*(?:forms|wrote|ran|outside)/iu,
  /\b16\b[^.;]*inside/iu,
];
const corePlainReads = ['git check-ignore', 'npm view', 'npm ls', 'npm outdated'];
const retiredCoreWordings = [
  /configured sub-optimally \(allowlist not seeded/u,
  /routine read-only commands still prompt[^';.]*not seeded/u,
  /routine read-only commands stop prompting (?:while the maintainer is away|\(incl\. the)/u,
  /audited read-only allowlist entr\(ies\) not seeded/u,
  /seeds a fixed, audited \*\*read-only\*\*(?: claude code)? allowlist/u,
  /allowlist mode \(default\): seeds the fixed read-only claude code allowlist/u,
  /seed a read-only command allowlist so routine read-only commands stop prompting/u,
  /fixed, audited read-only allowlist that an onboarding step seeds/u,
  /the velocity allowlist is not yet seeded/u,
  /seed only the read-only allowlist; file edits still prompt/u,
  /is paired with the read-only allowlist/u,
  /residual guard for the seeded core ships/u,
  /seeded-core command however quoted/u,
  /cannot be issued as a seeded-core command without raising the residual ask/u,
  /gate hook keeps those seeded-read-only bash reads promptless/u,
  /asks on seeded-read-only/u,
  /\*\*ask\*\* on a command whose leading tokens match the velocity \*\*seeded read-only core/u,
  /the command's leading tokens match the seeded read-only core and/u,
  /the set velocity seeds/u,
  /audited read-only core velocity seeds/u,
  /compounds\*? of (?:the )?seeded read-only/u,
  /pipes\/chains of seeded reads still prompt/u,
  /pipes\/chains of your seeded read-only commands auto-approve/u,
  /seeded read-only command carrying a runtime residual/u,
  /residual: seeded read-only allow entries are a trust-posture convenience/u,
  /on top of the read-only core, `--kit-tools` seeds/u,
  /the opt-in hook's residual ask-net guards only the seeded read-only core prefixes/u,
  /plain seeded read-only core command/u,
  /compounds\*? \(and singles\) of the seeded read-only core/u,
  /fixed read-only core it would add/u,
  /"core only" remains the default/u,
  /seeded read-only core included/u,
  /neither is in the seeded core/u,
  /its guard ships as the opt-in/u,
  /which of those commands you seeded/u,
  /a read wearing `2>\/dev\/null`, prompts/u,
];
const retiredAskWordings = [
  /scanned[- ](?:kit )?tool/u,
  /residual guard/u,
  /residual ask-net/u,
  /over-ask/u,
  /names no such path/u,
  /ask's reason names the tool's out-of-band lane/u,
  /raises the ask, whose reason names that tool's out-of-band lane/u,
  /\*\*asks\*\*, naming the tool's out-of-band lane/u,
  /in the hook's scanned list/u,
  /tier tools that carry hook residual coverage/u,
  /hook residual coverage as with repo-search/u,
  /two deliberate exceptions, `repo-search\.mjs` and `path-inventory\.mjs`/u,
  /on every other tier entry the opt-in hook asks nothing/u,
  /asks however quoted/u,
  /quoting is not a workaround/u,
  /quote-stripped copy/u,
  /wrong lane earns an ask/u,
  /on this tool's own invocation the gate hook asks/u,
  /the hook covers this tool's invocation/u,
  /raises an ask whose reason names lane 2/u,
];
const normalizeWording = (text) => collapseWhitespace(text.replace(/^\s*\/\/ ?/gmu, '')).toLowerCase();
const findRetiredWordings = (text) => [...retiredCoreWordings, ...retiredAskWordings].filter((pattern) => pattern.test(normalizeWording(text)));

describe('spec:core-seeds/S16 the core-seeds note carries the measured reductions once', () => {
  const readSentences = () => readPostureNote(CORE_SEEDS_NOTE_START).replaceAll('`', '').split(/\.\s/u);
  const systemFolder = /system (?:folder|directory)/iu;
  const ordinaryFolder = /ordinary (?:folder|directory)/iu;
  const keeping = /\b(?:keep|kept|stay|remain|stand)/iu;
  const declining = /declin/iu;
  const readLane = /read[- ]lane/iu;
  const negation = /\b(?:no|not|none|cannot|never)\b/iu;
  const noFollow = /no-follow|O_NOFOLLOW/iu;
  const asking = /\b(?:ask|prompt)/iu;
  const twoToolsPattern = /repo-search\.mjs|path-inventory\.mjs|\bthe two tools\b/iu;
  const diagnostics = [/repo-search\.mjs alone\b/iu, /\btwo diagnostics\b/iu, /\bone run each\b/iu, /\bunder a line authorizing the calls\b/iu];
  const rows = [
    ['the harness version', [coreMeasuredFigures[0]]],
    ['17 listed forms', [/\b17\b/u, /\bforms\b/iu]],
    ['17 wrote outside in an ordinary folder', [/\b17\b/u, /\bwrote\b/iu, ordinaryFolder, /\boutside\b/iu]],
    ['16 inside', [/\b16\b/u, /\binside\b/iu]],
    ['in a system folder the mode refused none', [systemFolder, /\bmode\b/iu, /\brefused none\b|\bnone\b.*\brefused\b/iu]],
    ['in a system folder the operating system refused', [systemFolder, /operating system|\bOS\b/u]],
    ['file-ordered system folder writes refused 11 of 11', [/file-ordered/iu, systemFolder, /refused|denied/iu, coreMeasuredFigures[1]]],
    ['file-ordered ordinary outside writes mostly ran', [/file-ordered/iu, ordinaryFolder, /\boutside\b/iu, /\bmostly\b/iu]],
    ...corePlainReads.map((command) => [`at least ${command}`, [/\bat least\b/iu, new RegExp(command, 'u')]]),
    ['the read lane as the opt-in', [readLane, /opt[- ]in/iu]],
    ['the headless denial', [/headless/iu, /denied|denial|denies|refused/iu]],
    ['accept-edits writes inside a project without a dialog', [/accept[- ]?edits/iu, /project/iu, /\b(?:no|without)\b/iu, /dialog|prompt/iu]],
    ['npm view at the sandbox level', [/npm view/u, /sandbox/iu, /level/iu, /retry|retried|outside/iu]],
    ['a user rule over a core command', [/\bown\b/iu, /\brules?\b/iu, /\bcore\b/iu, /unasked|\b(?:no|without)\b.*\b(?:ask|prompt)/iu]],
    ['the bypass mode loses its ask', [/bypass/iu, asking, /no longer|gone|lost|loses?\b|unasked/iu]],
    ['the automatic mode named in settings', [/\bauto/iu, /settings/iu, /refus|stop|keep/iu]],
    ['no ask on a command that names a path of the two tools and carries a decoration',
      [/repo-search\.mjs/u, /path-inventory\.mjs/u, /asks on no command/iu, /redirect/iu, /substitution/iu, /line continuation/iu, /--output/u]],
    ['plan mode where the classifier judges: most forms may run and write, outside the project too',
      [twoToolsPattern, /\bplan mode\b/iu, /\bclassifier\b/iu, /\bmost forms\b/iu, /redirects?/iu, /substitutions?/iu, /continuations?/iu, /\bmay run and write\b/iu, /outside the project too/iu]],
    ['accept-edits: a redirect inside the project may', [twoToolsPattern, /accept[- ]?edits(?=[^;]*\bmay\b)[^;]*\bredirect\b[^;]*\binside the project\b/iu]],
    ['bypass: everything may', [twoToolsPattern, /\bbypass\b[^;]*\beverything\b[^;]*\bmay\b/iu]],
    ['automatic mode and the prompt and sandbox levels not measured under these rules',
      [twoToolsPattern, /\bautomatic mode\b[^;]*\bprompt\b[^;]*\bsandbox\b[^;]*\blevels?\b[^;]*\bnot measured under these rules\b/iu]],
    ['the human ask over an own or a bridge rule lost', [twoToolsPattern, /\bhuman ask\b[^;]*\bown rule\b[^;]*\bbridge rule\b[^;]*\b(?:lost|gone)\b/iu]],
    ['the hint lost', [twoToolsPattern, /\b(?:lost|gone)\b[^;]*\bhint\b|\bhint\b[^;]*\b(?:lost|gone)\b/iu]],
    ['the confirmation of --output lost', [twoToolsPattern, /\bconfirmation of --output\b[^;]*\b(?:lost|gone)\b/iu]],
    ['the flag writes nothing on the own runs of the two tools', [twoToolsPattern, /\bown runs\b[^;]*\bflag writes nothing\b/iu]],
    ['the rejection by the path inventory stays', [twoToolsPattern, /\bpath[- ]inventory\b[^;]*\brejection\b[^;]*\b(?:remains|stays)\b/iu]],
    ['a diff with --output under an own rule writes with no dialog, outside the project too',
      [twoToolsPattern, /\bgit diff --output=f -- /u, /\bwrites with no dialog\b/iu, /\boutside the project too\b/iu, /\bunder a user's own rule\b/iu]],
    ['the same where an old core entry stands beside the new hook',
      [twoToolsPattern, /\bgit diff --output=f -- /u, /\bwrites with no dialog\b/iu, /\bold core entry stands beside the new hook\b/iu, /\bwriter refuses to place\b/iu, /\blater edit or a checkout makes\b/iu]],
    ["everything else judged by the harness's mode", [twoToolsPattern, /\beverything else\b[^;]*\bharness's mode judges\b|\bharness's mode judges everything else\b/iu]],
    ['a line continuation between two words ran silently in the default mode on 2.1.334',
      [twoToolsPattern, /\bline continuation between two words\b/iu, /\bran silently in the default mode\b/iu, coreMeasuredFigures[0], /\bwrites and runs nothing beyond\b/iu]],
    ['discards on the own runs of the two tools not measured', [twoToolsPattern, /\bdiscards\b[^;]*2>&1[^;]*\bown runs\b[^;]*\bnot measured\b/iu]],
    ['nothing measured lost on 2.1.335 in the default mode and accept-edits outside the project with no sandbox key',
      [twoToolsPattern, /\bdefault mode\b/iu, /accept[- ]?edits outside the project\b/iu, /\bno sandbox key\b/iu, /\blose nothing measured\b/iu, /\b2\.1\.335\b/u]],
    ['the own dialog of the harness stands and the kit cannot remove it',
      [twoToolsPattern, /\bharness's own dialog stands\b/iu, /\bno rule\b/iu, /\bdiff\b/iu, /\bdefault mode\b/iu, /\boutside the project\b/iu, /accept[- ]?edits/iu, /\bkit cannot remove it\b/iu]],
    ['a decline keeps the old hook or pair', [declining, keeping, /old (?:hook|pair)|\bhook\b/iu]],
    ['a decline keeps the entries', [declining, keeping, /seeds|entries|old pair/iu]],
    ['a decline means no later fix of the hook', [/no later fix/iu, /rung|hook/iu]],
    ['a decline means no read lane over the old hook', [readLane, negation, /old hook|over it|\bpair\b/iu]],
    ['no no-follow open flag keeps the seeds and the hook', [noFollow, keeping, /seeds|entries/iu, /\bhook\b/iu]],
    ['no no-follow open flag means no placement', [noFollow, /\bplace/iu, negation]],
    ['a checkout from before the removal stands with the old entries beside the new hook',
      [/settings\.json is tracked/iu, /hooks\/ is not/iu, /checkout/iu, /work tree/iu, /old entries beside the new hook where that hook is placed/iu, /core-seeds item/iu]],
  ];
  for (const [label, patterns] of rows) it(`the note states ${label}`, () => {
    const sentences = readSentences();
    assert.ok(sentences.some((sentence) => patterns.every((pattern) => pattern.test(sentence))), sentences.join('\n'));
  });

  it('the note states the two diagnostics, one run each, and never that nothing is lost', () => {
    const sentences = readSentences();
    assert.ok(sentences.some((sentence) => diagnostics.every((pattern) => pattern.test(sentence))), sentences.join('\n'));
    for (const sentence of sentences) assert.doesNotMatch(sentence, /nothing is lost/iu);
  });

  it('the note makes no promise of a refusal, block or ask in automatic mode', () => {
    const activePromise = /\bauto(?:matic)?(?: mode)?\s+(?:(?:will|always|must|still|also|then)\s+)*(?:refuses?|denies|blocks?|asks?)\b(?!\s+(?:none|nothing|no))/iu;
    const passivePromise = /\b(?:will be|is|are) (?:refused|blocked|asked)\b/iu;
    const automaticMode = /\bauto(?:matic)? mode\b/iu;
    for (const sentence of readSentences()) {
      assert.doesNotMatch(sentence, activePromise);
      if (automaticMode.test(sentence) && !negation.test(sentence)) assert.doesNotMatch(sentence, passivePromise);
    }
  });

  for (const [label, readSurface] of [
    ['gate-hook note', () => readPostureNote(GATE_HOOK_NOTE_START)], ['upgrade.md', () => UPGRADE_DOC], ['hook.md', () => HOOK_DOC],
  ]) it(`${label} does not repeat the measured figures or plain-read list`, () => {
    const surface = collapseWhitespace(readSurface());
    for (const figure of coreMeasuredFigures) assert.doesNotMatch(surface, figure);
    assert.ok(!surface.split(/[.;]\s/u).some((sentence) => corePlainReads.every((command) => sentence.includes(command))));
  });

  it('upgrade names the core-seeds note on one what-changed line', () => {
    const lines = UPGRADE_DOC.split('\n').filter((line) => line.includes('`core-seeds`'));
    assert.equal(lines.length, 1);
    assert.match(lines[0], /recommendations\.md|recommendations mode/iu);
    assert.match(lines[0], /note/iu);
    assert.match(lines[0], /\bwhere the run wrote the hook file\b/iu);
    assert.match(lines[0], /\bguard (?:now )?asks on no command\b/iu);
    assert.match(lines[0], /\bearlier body may have asked on\b.*repo-search\.mjs.*path-inventory\.mjs/iu);
  });
});

describe('no shipped kit text says the kit seeds the read-only core or that its hook asks', () => {
  const referenceFolders = ['references/modes', 'references/shared', 'references/agents'];
  const texts = [
    ...referenceFolders.flatMap((folder) => readdirSync(resolve(kitRoot, folder), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile()).map((entry) => relative(kitRoot, resolve(entry.parentPath, entry.name)))),
    'README.md', 'SKILL.md', 'references/hooks/gate-approve.mjs', 'tools/gate-hook.mjs', 'tools/velocity-profile.mjs',
    'tools/recommendations.mjs', 'tools/commands.mjs', 'tools/repo-search.mjs',
  ].sort();
  for (const path of texts) it(path, () => assert.deepEqual(findRetiredWordings(read(path)).map(String), [], path));

  const truthfulTexts = [
    'seeds no core and no ask rule', 'a seeded ask rule', 'never a seeding of a read-only core',
    'UNIVERSAL_READONLY_ALLOWLIST', 'core-seeds', 'seeds the kit-tools tier', 'seeds the bridge-tier',
    'the core-seeds note names the removal of old core entries',
  ];
  it('truthful non-core and negative wording is not considered retired', () => {
    for (const phrase of truthfulTexts) assert.deepEqual(findRetiredWordings(phrase), [], phrase);
  });

  const keptPhrases = [
    ['references/modes/hook.md', 'bounded by the frozen audited read-only core'],
    ['references/modes/hook.md', 'standalone opt-in grant'],
    ['references/modes/velocity.md', '**never** `node -e'],
    ['references/shared/command-shapes.md', 'no `;`/`&&` compounds, no redirects, no pipes, no command substitution'],
    ...['review-lens', 'changelog-skeleton', 'gate-triage', 'mechanical-sweep'].flatMap((name) => [
      [`references/agents/${name}.md`, '**plain single read-only command**'],
      [`references/agents/${name}.md`, 'never a `;`/`&&`/`|` chain, never `node -e`'],
    ]),
    ['references/shared/report-footer.md', '`/agent-workflow-kit velocity`'],
  ];
  for (const [path, phrase] of keptPhrases) it(`${path} keeps ${phrase}`, () => assert.ok(collapseWhitespace(read(path)).includes(phrase), phrase));
  it('gate-approve.mjs names no seeded core and no core hint', () => {
    assert.doesNotMatch(read('references/hooks/gate-approve.mjs'), /seeded|HINT_CORE/iu);
  });

  it('hook.md states two rungs and no ask', () => {
    const hookMode = collapseWhitespace(HOOK_DOC);
    assert.match(hookMode, /\btwo rungs\b/iu);
    assert.match(hookMode, /\bnever an ask\b|\bnever (?:emits `)?asks?\b|\basks on no command\b/iu);
    assert.doesNotMatch(hookMode, /\*\*Ask\*\* on a command|\bscanned\b|\bask rung\b|\bover-asks?\b/iu);
  });

  const revisedPhrases = [
    ['references/shared/report-footer.md', /--kit-tools|kit-tools tier/iu],
    ['references/modes/recommendations.md', /`core-seeds`/u],
  ];
  for (const [path, pattern] of revisedPhrases) it(`${path} names the retained or new route`, () => assert.match(collapseWhitespace(read(path)), pattern));

  const velocityRow = findReadmeRow('velocity');
  it('the README velocity row names the ask rule and the opt-in tiers', () => {
    for (const phrase of ['permissions.ask', '--kit-tools', '--bridge-tier', '--worktrees']) assert.ok(velocityRow.includes(phrase), phrase);
  });
});

describe('spec:init-project/S19 — native Windows, unmeasured hosts and first-session prompt limits', () => {
  it('the sandbox items say on native Windows that they take no effect there, and the mode doc states the unmeasured hosts and the first-session prompt limit', () => {
    const lines = MODE_DOC.split('\n');
    assert.match(MODE_DOC, /native Windows[^\n]*no effect/);
    assert.ok(lines.some((line) => line.includes('unmeasured') && UNMEASURED_HOSTS.every((host) => line.includes(host))), 'one line names every unmeasured host');
    assert.match(MODE_DOC, /first session[^\n]*prompt/);
  });
});

it('spec:velocity-profile/S10 — every bridge-tier passage names used bridges and seeded sandbox surfaces', () => {
  const help = readHelp('tools/recommendations.mjs');
  assert.ok(readmeRow, 'the README recommendations row exists');
  const surfaces = [
    ['velocity.md bridge tier', between(VELOCITY_DOC, '**The `--bridge-tier`', '**Consented posture')],
    ['recommendations.md posture note', between(MODE_DOC, '- `bridge-tier` —', '\n- ')],
    ['recommendations.md settings-native lane', between(MODE_DOC, '- **Settings-native sandbox**', '\n- ')],
    ['README advisor row', between(readmeRow, '`/agent-workflow-kit recommendations`', '`--cwd` is required')],
    ['schema.md services', between(read('tools/manifest/schema.md'), '## Services', '## Mode catalog')],
    ['recommendations --help bridge tier', between(help, 'Apply lines are cwd-independent', '\n\nRead-only:')],
    ['BENEFITS[bridge-tier]', BENEFITS['bridge-tier']],
  ];
  const forbidden = [
    'stays hand-apply',
    'stay hand-apply',
    'unseeded',
    'never seeds',
    'never writes',
    'placed bridges',
    'as a network weakening',
    'credential dirs',
  ];
  for (const [label, passage] of surfaces) {
    const text = collapseWhitespace(passage.replace(/[`*]/gu, '')).toLowerCase();
    assert.ok(text.includes('used bridge'), `${label} names the used bridges`);
    if (label !== 'BENEFITS[bridge-tier]') {
      assert.ok(passage.includes('codex-exec *'), `${label} names the execution wrapper's * exclusion`);
      assert.ok(passage.includes('allowWrite'), `${label} names the seeded state-dir allowance`);
    }
    for (const literal of forbidden) {
      assert.ok(!text.includes(literal), `${label} retires: ${literal}`);
    }
  }
  const harnessLane = between(MODE_DOC, '- **Harness-managed sandbox**', '\n- ').toLowerCase();
  for (const literal of ['credential dirs', 'were rejected for']) {
    assert.ok(!harnessLane.includes(literal), `recommendations.md harness-managed lane retires: ${literal}`);
  }
  assert.match(BENEFITS['bridge-tier'], /^velocity — /);
  assert.doesNotMatch(BENEFITS['bridge-tier'], /safer|security|blast radius/iu);
});

const S21_PATHS = Object.freeze([
  'README.md', 'references/modes/recommendations.md', 'references/modes/velocity.md',
  'references/modes/recipes.md', 'references/modes/set-recipe.md', 'references/shared/report-footer.md',
  'tools/manifest/schema.md', 'tools/recipes.mjs', 'tools/write-lanes.mjs',
  'tools/manifest/validate.mjs', 'tools/ack-write.mjs', 'tools/velocity-profile.mjs',
]);
const S21_PHRASES = Object.freeze([
  'hand-apply', 'hand-applied', 'hand-add', 'paste-ready', 'by hand',
  'withhold', 'never writes', 'kit never', 'for safety',
]);
const S21_KEYS = Object.freeze([
  'excludedCommands', 'allowedDomains', 'allowWrite', 'networkHosts', 'writableDirs',
  'state dir', 'Bash(codex-review', 'Bash(agy-review',
]);
const S21_LINE_TOKEN = /sandbox-lane|sandboxLaneAck|not yet acknowledged|unacknowledged sandbox|Record the ack/iu;
const S21_ACK_PATH = 'tools/ack-write.mjs';

const splitSentences = (text, markdown) => {
  const paragraphs = text.split('\n').reduce((groups, raw, index) => {
    const comment = raw.match(/^\s*\/\/\s?(.*)$/u);
    const content = comment ? comment[1].trim() : raw.trim();
    const kind = comment ? 'comment' : markdown ? 'markdown' : 'source';
    const prior = groups.at(-1);
    if (!content) groups.push([]);
    else if (!prior?.length || prior[0].kind !== kind || kind === 'source' || /^\s*(?:[-*+] |\d+[.)] |#|\|)/u.test(raw)) {
      groups.push([{ content, kind, line: index + 1 }]);
    } else prior.push({ content, kind, line: index + 1 });
    return groups;
  }, []);
  return paragraphs.filter((paragraph) => paragraph.length).flatMap((paragraph) => {
    const spans = paragraph.map((line, index) => ({
      ...line, start: paragraph.slice(0, index).reduce((total, entry) => total + entry.content.length + 1, 0),
    }));
    const parts = paragraph.map(({ content }) => content).join(' ').split(/[.;] /u);
    return parts.map((sentence, index) => {
      const start = parts.slice(0, index).reduce((total, part) => total + part.length + 2, 0);
      const lines = spans.filter((span) => span.start < start + sentence.length && span.start + span.content.length > start);
      return { text: sentence, first: lines[0]?.line, last: lines.at(-1)?.line };
    }).filter(({ text: sentence }) => sentence.trim());
  });
};

describe('spec:velocity-profile/S21 — shipped bridge keys have no hand-apply advice', () => {
  it('sweeps retired lines and bridge sentences while preserving unrelated hand steps', () => {
    const help = readHelp('tools/recommendations.mjs');
    const surfaces = [
      ...S21_PATHS.map((path) => [path, read(path)]),
      ['tools/recommendations.mjs', TOOL_SOURCE.match(/^#![^\n]*\n(?:\/\/[^\n]*\n)+/u)[0]],
      ['tools/recommendations.mjs --help', help],
    ];
    const hits = surfaces.flatMap(([path, text]) => [
      ...text.split('\n').flatMap((line, index) => {
        const match = line.match(S21_LINE_TOKEN);
        const defaultLane = path === S21_ACK_PATH && /^export const DEFAULT_ACK_LANE = 'sandbox-lane';$/u.test(line);
        return match && !defaultLane ? [`${path}:${index + 1}-${index + 1}: ${match[0]}`] : [];
      }),
      ...splitSentences(text, path.endsWith('.md') || path.endsWith('--help')).flatMap(({ text: sentence, first, last }) => {
        const normalized = sentence.toLowerCase();
        const phrases = S21_PHRASES.filter((phrase) => normalized.includes(phrase));
        const keys = S21_KEYS.filter((key) => normalized.includes(key.toLowerCase()));
        return phrases.flatMap((phrase) => keys.map((key) => `${path}:${first}-${last}: ${phrase} + ${key}`));
      }),
    ]);
    for (const path of ['gates', 'core-evidence', 'upgrade']) {
      assert.match(read(`references/modes/${path}.md`), /paste-ready/iu, path);
    }
    for (const command of ['mcp']) {
      const row = findReadmeRow(command);
      assert.ok(row, `README row: ${command}`);
      assert.match(row, /`mcp-channel`/u, command);
      assert.doesNotMatch(row, /paste-ready/iu, command);
    }
    assert.doesNotMatch(MODE_DOC, /HAND-APPLY/u);
    assert.match(MODE_DOC, /--lane worktrees-dir/u);
    assert.deepEqual(hits, [], `shipped bridge advice hits:\n${hits.join('\n')}`);
    assert.doesNotMatch(VELOCITY_DOC, /opt-in-capability: sandbox-lane/iu);
  });

  it('no worktrees consent surface pairs the grant with a hand step', () => {
    const row = findReadmeRow('worktrees');
    assert.ok(row, 'the README worktrees row exists');
    const surfaces = [
      ['worktrees-dir posture note', readWorktreesNote()],
      ['lane paragraph', readApplyLane()],
      ['invariants', readModeInvariants()],
      ['worktrees.md consent', readWorktreesConsent()],
      ['README worktrees row', row],
    ];
    const hits = surfaces.flatMap(([label, text]) => splitSentences(text, true).flatMap(({ text: sentence, first, last }) =>
      /worktrees/iu.test(sentence) && /hand-apply|by hand|yours to paste|maintainer-pasted/iu.test(sentence)
        ? [`${label}:${first}-${last}: ${sentence}`] : []));
    assert.deepEqual(hits, [], `worktrees hand-step advice hits:\n${hits.join('\n')}`);
  });
});

describe('spec:init-project/S33 shipped text of the hook writers', () => {
  const variants = Object.freeze(['gate-hook', 'state-block', 'gate-hook.not-current', 'state-block.not-current', 'stage-guard', 'stage-guard.not-current', 'agent-model', 'agent-model.not-current', 'memory-note', 'memory-note.not-current']);
  const bannedTokens = /HAND-APPLY|\brm\b|No writer yet|has no writer|yours to paste|by hand/iu;
  const stateBlockDoc = read('references/modes/state-block-guard.md');
  const gatesDoc = read('references/modes/gates.md');
  const skillDoc = read('SKILL.md');
  const OWN_HOOK = '.claude/hooks/<name>.local.mjs';
  // A retired word anywhere, or a clause (split at ; and at a sentence end) that says preserved or by hand of a hook file.
  const retiredHookWords = (text) => [...(text.match(/reseed|never clobbered|placement stays opt-in|never place new ones/giu) ?? []),
    ...text.split(/;|\.\s/u).filter((clause) => /preserved|by hand/iu.test(clause) && /\.mjs|hook file|placed hook/iu.test(clause))];

  it('hook.md, gates.md, state-block-guard.md, recommendations.md and the README hook rows carry no retired hook-file word', () => {
    const surfaces = { 'hook.md': HOOK_DOC, 'gates.md': gatesDoc, 'state-block-guard.md': stateBlockDoc, 'recommendations.md': MODE_DOC,
      'README hook row': findReadmeRow('hook'), 'README state-block-guard row': findReadmeRow('state-block-guard') };
    for (const [name, text] of Object.entries(surfaces)) assert.deepEqual(retiredHookWords(text), [], name);
  });

  it('the hook writers have apply slots with no retired hand-step tokens', () => {
    const applySlot = need(lanes, 'applySlot');
    for (const variant of variants) {
      const slot = applySlot(variant, slotFacts);
      assert.ok(slot, `${variant} has a slot`);
      for (const line of [slot.check, slot.apply].filter((value) => value !== null)) {
        assert.doesNotMatch(line, bannedTokens, variant);
      }
    }
  });

  it('the gate-hook and read-lane notes carry no retired arm, name the kit item and keep the checked chat yes and optional init', () => {
    const notes = readPostureNotes();
    for (const key of ['gate-hook', 'read-lane']) {
      const note = between(notes, `- \`${key}\` —`, POSTURE_NOTE_BOUNDARY);
      assert.doesNotMatch(note, bannedTokens, key);
      assert.doesNotMatch(note, /marker-stale|read-lane\.stale|read-lane\.missing|\*\*stale\*\* arm/u, key);
      assert.ok(note.includes('`gate-hook.not-current`'), `${key} names the kit item`);
      assert.match(note, /\bagent\b[^.]*\bapplies\b[^.]*\bchat yes\b/i, key);
      assert.match(note, /after the check/i, key);
      assert.match(note, /\binit\b[^.]*\b(?:may take|instead)\b/i, key);
    }
    const gateNote = readPostureNote(GATE_HOOK_NOTE_START);
    assert.match(gateNote, /asks on no command/iu);
    assert.match(gateNote, /`core-seeds`[^.]*note|note[^.]*`core-seeds`/iu);
  });

  for (const { key, kitItem } of HOOK_ITEMS) {
    it(`one ${key} posture note names the offer and the kit item`, () => {
      const matching = readPostureNotes().split(POSTURE_NOTE_BOUNDARY).filter((note) => note.startsWith(`\`${key}\` —`));
      assert.equal(matching.length, 1, `${key} posture note`);
      const [note] = matching;
      assert.ok(note.includes(`\`${kitItem}\``), `${key} names the kit item`);
      assert.doesNotMatch(note, bannedTokens);
    });
  }

  for (const { key, kitItem, offerWhat, offerBenefit, kitItemWhat } of HOOK_ITEMS) {
    it(`the ${key} offer and kit item have the specified WHAT and benefit`, async () => {
      const { WHATS, VARIANT_BENEFITS } = await import('../tools/recommendations.mjs');
      assert.deepEqual([WHATS[key], BENEFITS[key], WHATS[kitItem], VARIANT_BENEFITS[kitItem]], [offerWhat, offerBenefit, kitItemWhat, KIT_ITEM_BENEFIT]);
    });
  }

  it('state-block-guard.md names the writer and its offered command, including the --require-block paragraph', () => {
    assert.doesNotMatch(stateBlockDoc, bannedTokens, 'state-block-guard.md');
    const opening = between(stateBlockDoc, '<!-- opt-in-capability:', '**Read this first');
    assert.ok(opening.includes('tools/state-block-hook.mjs'));
    assert.ok(opening.includes('node "$CLAUDE_PROJECT_DIR/.claude/hooks/state-block-guard.mjs"'));
    assert.doesNotMatch(opening, /read-only/iu);
    const requireBlock = between(stateBlockDoc, '**The writer offers that command without', '\n\n');
    assert.match(requireBlock, /\bwriter\b/iu);
    assert.ok(requireBlock.includes('--require-block'));
    assert.ok(stateBlockDoc.includes('`state-block.not-current`'), 'state-block-guard.md names the kit item for a wired runtime absent or differing');
  });

  it('hook.md states the rule, the own hook file and the kit item, and its invariant keeps only the wiring opt-in', () => {
    const otherHook = between(HOOK_DOC, "**The kit's other hook.**", '');
    assert.ok(otherHook.includes('tools/state-block-hook.mjs'));
    assert.doesNotMatch(otherHook, bannedTokens);
    for (const pin of [/\bplaced when (?:it is )?absent\b/iu, /\bwritten with the kit's body\b/iu, /\bno copy (?:is )?kept\b/iu, /\bwith no question\b/iu]) assert.ok(pin.test(HOOK_DOC), `hook.md states: ${pin}`);
    for (const literal of [OWN_HOOK, '`gate-hook.not-current`', 'once the hook is wired',
      "(wiring stays opt-in — the AD-011/AD-034 boundary: the upgrade with no question, and init on its one y, place or refresh the hook file of a hook the user wired, and a hook is wired only on the user's yes to its offer)"]) {
      assert.ok(HOOK_DOC.includes(literal), `hook.md carries: ${literal}`);
    }
    assert.doesNotMatch(HOOK_DOC, /no refresh-only hook lane|placed \*\*and\*\* wired/iu);
  });

  it('gates.md recovers a marker-carrying declaration with gate-hook.not-current, applied with no question', () => {
    const marker = between(gatesDoc, '**A marker-carrying declaration needs a CURRENT placed hook.**', '\n\n');
    assert.ok(marker.includes('`gate-hook.not-current`'));
    assert.match(marker, /\bwith no question\b/iu);
    assert.doesNotMatch(marker, bannedTokens);
  });

  it('the README hook and state-block-guard rows state the rule, the own hook file and the writer', () => {
    const [hookRow, stateBlockRow] = [findReadmeRow('hook'), findReadmeRow('state-block-guard')];
    for (const [name, row] of [['hook', hookRow], ['state-block-guard', stateBlockRow]]) {
      assert.ok(row.includes(OWN_HOOK), `README ${name} row names the own hook file`);
      assert.match(row, /\bwith no question\b/iu, `README ${name} row states the rule`);
    }
    assert.ok(stateBlockRow.includes('tools/state-block-hook.mjs'));
    assert.doesNotMatch(stateBlockRow, /has no writer|yourself/iu);
  });

  it('the state-block-guard catalog kind and SKILL.md router line both say writer', () => {
    assert.equal(kindOf('state-block-guard'), 'writer');
    const mode = between(skillDoc, '### Mode: state-block-guard', '\n### Mode:');
    const line = mode.split('\n').slice(1).find((entry) => entry.trim());
    assert.match(line, /^writer — /u);
  });

  it('the user-item example excludes read-lane.stale and both sandbox passages call the bare item the user\'s own step', () => {
    const lane = readApplyStep();
    const example = between(lane, 'A user item is the user', 'After presenting');
    assert.doesNotMatch(example, /`read-lane\.stale`/u);
    assert.doesNotMatch(example, /enforcement/iu);
    assert.doesNotMatch(example, /worktrees/iu);
    for (const start of ['The sandbox items state:', '**Invariants:**']) {
      const line = between(MODE_DOC, start, '\n');
      assert.match(line, /the bare `sandbox-provision`[^·\n]*user's own step/u, start);
    }
  });

  it('recommendations.md and SKILL.md together stay within the one mode budget (the clause of S33, S37, S44, S57 and carriers S28)', async () => {
    await assertModeBudget();
  });
});

describe('spec:init-project/S37 shipped text of the two git-hook items', () => {
  const notes = readPostureNotes();
  const note = between(notes, ENFORCEMENT_NOTE_START, POSTURE_NOTE_BOUNDARY);
  const lane = readApplyStep();
  const invariants = readModeInvariants();
  const step8 = between(BOOTSTRAP_DOC, '8. **Offer enforcement', '\n9. **');
  const step9 = between(BOOTSTRAP_DOC, '9. **Wire / hide**', '\n   - **visible**');
  const upgrade = between(UPGRADE_DOC, '**What the enforcement-script ensure does.**', '\n\n');
  const bannedTokens = /HAND-APPLY|\bmerge\b|by hand|bootstrap steps? 8|node scripts\/install-git-hooks|copied scripts stay|only when the maintainer applies|\bcp\b|mkdir -p/iu;

  it('the note, bootstrap leads and upgrade paragraph retire hand steps; the example and invariants drop the old exceptions', () => {
    const example = between(lane, 'A user item is the user', 'After presenting');
    for (const [label, text] of [['enforcement note', note], ['bootstrap step 8', step8], ['bootstrap step 9 lead', step9], ['upgrade ensure', upgrade]]) {
      assert.doesNotMatch(text, bannedTokens, label);
    }
    assert.doesNotMatch(example, /`enforcement`/u);
    assert.doesNotMatch(example, /read-lane\.stale|worktrees/iu);
    assert.doesNotMatch(invariants, /no-writer|keep their text/u);
  });

  it('both apply slots and the advisor source retire the installer and hand-copy instructions', () => {
    const applySlot = need(lanes, 'applySlot');
    for (const variant of ['enforcement', 'commit-guard']) {
      const slot = applySlot(variant, slotFacts);
      assert.ok(slot, `${variant} has a slot`);
      for (const line of [slot.check, slot.apply]) {
        assert.doesNotMatch(line, /HAND-APPLY|install-git-hooks|\bcp\b|mkdir -p|by hand/u, variant);
      }
    }
    for (const literal of ['HAND-APPLY: mkdir', 'merge the guard line by hand', 'bootstrap steps 8']) {
      assert.ok(!TOOL_SOURCE.includes(literal), `the advisor retires: ${literal}`);
    }
  });

  it('bootstrap checks enforcement before its one ask, leaves refusals pending and applies commit-guard the same way; upgrade uses that route', () => {
    for (const literal of [
      'node ${CLAUDE_SKILL_DIR}/tools/apply-danger-check.mjs --variant enforcement --cwd <project>',
      'Ask once on that result', 'the copy is create-only', '(exit 1 or 3)', 'exits 6', 'fill the command slots as on a no',
    ]) {
      assert.ok(step8.includes(literal), `bootstrap step 8 states: ${literal}`);
    }
    for (const literal of ["the advisor's `commit-guard` item", 'its check line first', "exits 6 with the installer's output"]) {
      assert.ok(step9.includes(literal), `bootstrap step 9 states: ${literal}`);
    }
    assert.doesNotMatch(step9, /install-git-hooks/u);
    assert.ok(upgrade.includes('the `enforcement` check line and apply, by the consent route'));
    assert.doesNotMatch(upgrade, /node scripts\/install-git-hooks\.mjs/u);
  });
});

describe('spec:velocity-profile/S26 — velocity.md and the README velocity row document the --worktrees mode', () => {
  it('the worktrees paragraph pins the one local entry, created parent, home refusal, widening and narrowing', () => {
    const paragraph = collapseWhitespace(between(VELOCITY_DOC, '**The `--worktrees` grant (own opt-in, its own mode).**', '\n\n'));
    for (const literal of [
      'velocity-profile.mjs --worktrees [--apply] [--cwd <dir>]',
      'It writes ONE `sandbox.filesystem.allowWrite` entry, the worktrees parent itself',
      "into this copy's `.claude/settings.local.json` alone, and creates the parent when it is missing",
      'It never writes `.claude/settings.json`, seeds no core and no ask rule, and cannot be combined with `--autonomy`, `--kit-tools`, `--bridge-tier` or `--accept-edits`',
      'A parent that is the home or holds it is refused (`VELOCITY_WORKTREES_HOME`), nothing written',
      'can then write the whole parent dir, sibling repositories under it included, for every later session',
      'Narrow it BEFORE the first apply: point `parentDir` at a dedicated dir',
    ]) {
      assert.ok(paragraph.includes(literal), `velocity.md worktrees paragraph states: ${literal}`);
    }
    assertSentenceStates(paragraph, [/\bearlier (?:one|entry)\b.*\buntil(?:,? on (?:your|the user's) yes,?)? the agent\b[^;]*\b(?:deletes|removes)\b/u, /\bon (?:your|the user's) yes\b/u]);
  });

  it('the opening and invariants name the worktrees exception to the project settings target', () => {
    const opening = collapseWhitespace(between(VELOCITY_DOC, 'The opt-in onboarding', '\n\n'));
    const invariants = collapseWhitespace(between(VELOCITY_DOC, '**Invariants:**', '\n'));
    assert.ok(opening.includes('its `--worktrees` mode alone writes `.claude/settings.local.json` plus the created parent'));
    assert.ok(invariants.includes('and with `--worktrees` alone `.claude/settings.local.json` plus the created parent'));
  });

  it('every local-file refusal or project-only claim before the autonomy heading names the worktrees exception', () => {
    const seeding = between(VELOCITY_DOC, '### Mode: velocity', '## The `--autonomy` render').replace(/[`*]/gu, '');
    const hits = splitSentences(seeding, true).filter(({ text }) =>
      /never writes settings\.local\.json|writes only \.claude\/settings\.json/iu.test(text) && !text.includes('--worktrees'));
    assert.deepEqual(hits, [], 'settings target claims outside the autonomy render name the --worktrees exception');
  });

  it('the README velocity row names the fourth local opt-in and neither surface denies the grant writer', () => {
    const row = findReadmeRow('velocity');
    assert.ok(row, 'the README velocity row exists');
    assert.ok(collapseWhitespace(row).includes('a fourth opt-in, `--worktrees`, writes the worktrees grant into the local settings, `.claude/settings.local.json`, alone'));
    for (const [label, text] of [['velocity.md', VELOCITY_DOC], ['README velocity row', row]]) {
      assert.doesNotMatch(collapseWhitespace(text), /kit never writes the grant|yours to paste/iu, label);
    }
    assert.doesNotMatch(row, /never writes `settings\.local\.json`/iu, 'README velocity row');
  });

  it('the velocity help limits the apply ask rule to flagless, kit-tools and bridge-tier applies', () => {
    const help = readHelp('tools/velocity-profile.mjs');
    assert.ok(collapseWhitespace(help).includes('Every flagless, --kit-tools and --bridge-tier apply also appends the apply ask rule'));
  });
});

describe("spec:init-project/S44 — the worktrees grant's shipped text", () => {
  const note = collapseWhitespace(readWorktreesNote());
  const lane = collapseWhitespace(readApplyLane());
  const invariants = collapseWhitespace(readModeInvariants());
  const consent = collapseWhitespace(readWorktreesConsent());
  const worktreesRow = findReadmeRow('worktrees');

  it('the recipe list names the ack fallback and the lane applies the checked grant', () => {
    const recipes = collapseWhitespace(readModeIntro());
    assert.ok(recipes.includes('the `worktrees-dir` ack fallback'));
    assert.ok(lane.includes(WORKTREES_LANE_SENTENCE));
  });

  it('the posture note and invariants pin local consent, scope, narrowing, the home step and the recipe ack recorder', () => {
    for (const literal of WORKTREES_NOTE_LITERALS) {
      assert.ok(note.includes(literal), `the worktrees-dir note states: ${literal}`);
    }
    assertSentenceStates(note, EARLIER_GRANT_DELETION);
    assertSentenceStates(note, [/\bworktrees-dir\.home\b/u, AGENT_STEP]);
    assert.doesNotMatch(note, USER_STEP);
    for (const literal of [
      'the worktrees grant is seeded into the local settings by the consented `velocity-profile --worktrees`',
      'recorded by the `ack-write` line its `recipe:` line carries, not by its apply line',
    ]) {
      assert.ok(invariants.includes(literal), `recommendations.md invariants state: ${literal}`);
    }
  });

  it('worktrees consent names the checked chat apply, local target, terminal fallback and recipe ack recorder', () => {
    for (const literal of WORKTREES_CONSENT_LITERALS) {
      assert.ok(consent.includes(literal), `worktrees.md consent states: ${literal}`);
    }
    assert.doesNotMatch(consent, /consent-gated apply one-liner|\.claude\/settings\.json|paste/iu);
  });

  it('the README advisor and worktrees rows name the ack fallback, checked chat apply, local settings and optional init', () => {
    assert.ok(readmeRow, 'the README advisor row exists');
    assert.ok(worktreesRow, 'the README worktrees row exists');
    assert.ok(collapseWhitespace(readmeRow).includes('the worktrees-dir ack fallback for a host that ignores the settings key'));
    assert.ok(collapseWhitespace(worktreesRow).includes("an unwritable parent prints the `worktrees-dir` check line: the agent applies the grant on your chat yes after the check, one entry in this copy's `.claude/settings.local.json`, never the committed project settings (`init` is the route you may take instead, and the ack is the fallback for a host that ignores the key)"));
  });

  it('the shipped grant surfaces retire the hand-apply-first, waiting and paste instructions', () => {
    assert.ok(readmeRow, 'the README advisor row exists');
    assert.ok(worktreesRow, 'the README worktrees row exists');
    for (const [label, text] of [
      ['recommendations.md', MODE_DOC], ['worktrees.md consent', consent],
      ['README advisor row', readmeRow], ['README worktrees row', worktreesRow],
    ]) {
      assert.doesNotMatch(collapseWhitespace(text), /hand-apply-first|wait for the maintainer to confirm the grant|maintainer-pasted commands|The kit does not write this worktrees grant|yours to paste/iu, label);
    }
  });

  it('worktrees acknowledgement sentences name no apply one-liner and worktrees-dir sentences name no grant advice or HAND-APPLY', () => {
    assert.ok(readmeRow, 'the README advisor row exists');
    assert.ok(worktreesRow, 'the README worktrees row exists');
    const surfaces = [
      ['recommendations.md', MODE_DOC], ['worktrees.md consent', consent],
      ['README advisor row', readmeRow], ['README worktrees row', worktreesRow],
    ];
    const hits = surfaces.flatMap(([label, text]) => splitSentences(text, true).flatMap(({ text: sentence, first, last }) => {
      const normalized = collapseWhitespace(sentence.replace(/[`*]/gu, ''));
      const ackHit = /worktreesDirAck|--lane worktrees-dir|the worktrees-dir acknowledgement/iu.test(normalized)
        && /apply one-liner|never by the recipe: line/iu.test(normalized);
      const grantHit = /worktrees-dir/iu.test(normalized) && /grant advice|HAND-APPLY/iu.test(normalized);
      return ackHit || grantHit ? [`${label}:${first}-${last}: ${sentence}`] : [];
    }));
    assert.deepEqual(hits, [], `retired worktrees grant or ack advice:\n${hits.join('\n')}`);
  });
});

const namesAgentsItem = (name, text, flat = collapseWhitespace(text)) => assert.ok(/\bagents`? item\b/u.test(flat) && !/executor-vehicle\.differing|agents\.not-current|\bwith no question\b|\bon consent\b|\byes\b/u.test(flat), `${name}: ${flat}`);
describe('spec:init-project/S50 — shipped text of the five writes', () => {
  it('bootstrap declares both capabilities and routes steps 4 and 9 through their items without hand steps', () => {
    for (const key of ['attribution', 'footprint-global']) {
      assert.ok(BOOTSTRAP_DOC.includes(`<!-- opt-in-capability: ${key} -->`), key);
    }
    const step4 = between(BOOTSTRAP_DOC, '4. **Choose agent attribution', '\n5. **');
    const step9 = between(BOOTSTRAP_DOC, '9. **Wire / hide**', '\n10. **');
    assert.ok(step4.includes("the advisor's `attribution` item of step 11 sets the harness setting"));
    assert.ok(step9.includes("the advisor's `footprint-global` item of step 11 removes it on the user's yes after its check"));
    for (const step of [step4, step9]) {
      assert.doesNotMatch(step, /\b(?:by hand|No Node on the agent host|includeCoAuthoredBy|create it if absent|write the one managed block)\b/iu);
    }
  });

  it('upgrade names footprint-global and the pending differing arm', () => {
    const footprint = between(UPGRADE_DOC, '**`footprint` — hidden-mode footprint reconcile', '\n\n');
    assert.ok(footprint.includes("the advisor's `footprint-global` item removes it"));
    assert.doesNotMatch(footprint, /\bask before `--remove-global`/iu);
    const executor = readExecutorEnsure();
    for (const text of [between(UPGRADE_DOC, '3. `configs` —', '\n'), between(UPGRADE_DOC, '**`configs` —', '\n\n'), executor]) {
      assert.ok(text.includes('`pending`'));
      assert.doesNotMatch(text, /\b(?:re-derived|would-re-derive)\b/u);
    }
    namesAgentsItem('upgrade.md', executor);
    assert.ok(between(read('references/shared/composition-handoff.md'), '- **Delegated**', '- **Fallback**')
      .includes('memory is told to skip its step-4 settings write; the `attribution` item of step 11 sets it'));
  });

  it('migration steps, verification and rollback name their items and retire manual creation, merging and grep verification', () => {
    const attribution = read('migrations/1.2.0-agent-attribution.md');
    const step5 = between(attribution, '5. **Whenever the Attribution block', '\n6.');
    const step4 = between(read('migrations/3.0.0-hardened-core-loop.md'), '4. **Commit guard', '\n5.');
    for (const [key, text] of [
      ['attribution', step5], ['attribution', between(attribution, '## Verification', '## Rollback')],
      ['attribution', between(attribution, '## Rollback', '')], ['commit-guard', step4],
    ]) {
      assert.ok(text.includes(`\`${key}\``), key);
      assert.doesNotMatch(collapseWhitespace(text), /\b(?:create it as|if absent|STOP and merge|by hand|grep|preserves existing scripts|cmp -s|your own step)\b/iu, key);
    }
    assert.ok(collapseWhitespace(step5).includes('"includeCoAuthoredBy": false already converges the item'));
    assert.ok(['makes the apply exit 6 with one line naming the hook and the guard line the installer left out, ending with the upgrade route', '`/agent-workflow-kit upgrade`'].every((phrase) => collapseWhitespace(step4).includes(phrase)));
  });

  it('the trailer gotcha and the attribution and visibility contracts name the advisor items', () => {
    const trailer = between(read('references/shared/deploy-tail.md'), '- **The `Co-Authored-By` trailer', '\n');
    const contracts = read('references/contracts.md');
    const attribution = between(contracts, '- **Two enforcement layers**', '\n');
    const visibility = between(contracts, '- **hidden** (in-tree)', '\n');
    for (const text of [trailer, attribution]) {
      assert.ok(text.includes("the advisor's `attribution` item sets the harness setting"));
    }
    assert.ok(visibility.includes("removal is the advisor's `footprint-global` item, which the agent applies on the user's yes after its check"));
  });

  it('the two posture notes permit checked chat consent and optional init, warn about other repositories and distinguish differing from placed', () => {
    const notes = readPostureNotes();
    for (const key of ['attribution', 'footprint-global']) {
      const note = between(notes, `- \`${key}\` — `, POSTURE_NOTE_BOUNDARY);
      assert.ok(note.includes('the agent applies the item on the chat yes after the check'), key);
      assert.ok(note.includes('`init` applies it on the terminal y as the route the user may take instead'), key);
    }
    assertSentenceStates(between(notes, '- `attribution` — ', POSTURE_NOTE_BOUNDARY), [/\blocal-scope override\b/u, AGENT_STEP]);
    assert.ok(between(notes, '- `footprint-global` — ', POSTURE_NOTE_BOUNDARY).includes("Another of the user's repositories may rely on the same lines"));
    const executor = readExecutorItem();
    const flat = collapseWhitespace(executor);
    assert.ok(/\bkit item\b[^.;]*\bwith no question\b/u.test(flat) && /\byield[^.;]*agents\.not-current/u.test(flat) && !flat.includes('executor-vehicle.differing'), flat);
    assert.ok(executor.includes('**`placed` renders NOTHING**'));
    assert.doesNotMatch(executor, /\bcustomized\b[^.;\n]*\brenders? NOTHING\b/iu);
  });

  it('composition and vehicles name the pending items and ensure-configs help retires re-derive', () => {
    assert.ok(collapseWhitespace(read('references/shared/composition-handoff.md')).includes("(a stale memory's residual global block is the advisor's footprint-global item)"));
    assert.ok(JSON.parse(read('references/templates/vehicles.json'))._README.includes('the upgrade reports a differing body as pending'));
    const help = between(read('tools/ensure-configs.mjs'), 'Usage:', '`;');
    assert.ok(help.includes('is pending'));
    assert.doesNotMatch(help, /\bre-derive(?:d)?\b/iu);
    namesAgentsItem('ensure-configs help', between(help, 'The executor ensure writes nothing', 'A fifth writes too'));
    const lines = read('tools/ensure-executor.mjs').split('\n').filter((line) => line.includes("the advisor's") && !line.trim().startsWith('//'));
    for (const line of lines.length > 0 ? lines : ['(no line names the advisor)']) namesAgentsItem('ensure-executor line', line);
    const agents = read('references/modes/agents.md');
    assert.ok(agents.includes('differs from the body derived from the vehicle settings') && !agents.includes('--executor'));
    assert.ok(readmeRow.includes("; a kit item it applies with no question, its check line first, the harness's own dialog the only ask, or the one plain step where auto mode refuses its check or apply"));
    assert.ok(findReadmeRow('velocity').includes('a harness or kit apply (the `apply:` line of each harness or kit item'));
  });
});

describe('spec:carriers/S28 shipped text of the kit agent files rule', () => {
  const [OWN, RETIRED] = ['.claude/agents/<name>.local.md', /--executor|\bpreserved\b|never overwritten|delete the file to reseed|Only on an explicit yes/iu];
  const EXECUTOR_AUTHORING = /execution\s*[,/]\s*authoring|of execution\s*,\s*of plan\/contract authoring/iu;
  it("agents.md, the writer's --help and the README agents row state the rule and the own-vehicle file with no retired word; agents.md's step 2, the base arm's yield, upgrade.md and ensure-configs", async () => {
    const help = [];
    (await import('../tools/cheap-agents.mjs')).main(['--help'], { log: (line) => help.push(line) });
    const surfaces = { 'agents.md': read('references/modes/agents.md'), '--help': help.join('\n'), 'README agents row': findReadmeRow('agents') };
    const misses = Object.entries(surfaces).flatMap(([name, text]) => {
      const flat = collapseWhitespace(text.replace(/(?:^|\n)\/\/\s*/gu, ' '));
      const sentences = flat.replace(/[`*]/gu, '').split(/\.(?=\s)/u);
      const authorSentences = sentences.filter((sentence) => /(?<![\w.-])author(?![\w.-])/u.test(sentence));
      return [
        !/\bwith no question\b/u.test(flat) && `${name}: no rule`, !flat.includes(OWN) && `${name}: no ${OWN}`, RETIRED.test(flat) && `${name}: ${flat.match(RETIRED)?.[0]}`,
        /\bcustomized\b/iu.test(flat.replace(/`customized`/gu, '')) && `${name}: customized outside its code span`,
        !authorSentences.some((sentence) => sentence.includes('Read, Grep, Glob, Write, Edit')) && `${name}: no author vehicle with five tools`,
        !authorSentences.some((sentence) => /\b(?:no|without)[ -]+(?:a\s+)?(?:shell|Bash)\b/iu.test(sentence)) && `${name}: no no-shell author rule`,
        !/\bone\b[^.;]*\bexecutor\b|\bexecutor\b[^.;]*\bone\b/iu.test(flat) && `${name}: no one executor`,
        EXECUTOR_AUTHORING.test(flat) && `${name}: executor still carries authoring`,
        sentences.some((sentence) => /\bdrafts\b(?:(?!\bfrom\b)[^;])*\bbriefs?\b/u.test(sentence)) && `${name}: the author drafts a brief`].filter(Boolean);
    });
    assert.deepEqual(misses, []);
    const step2 = collapseWhitespace(between(read('references/modes/agents.md'), '\n2. ', '\n3. '));
    assert.ok(['agents.not-current', '--apply'].every((word) => step2.includes(word)) && /\bwith no question\b/u.test(step2) && /\bfirst placement\b[^.]*\byes\b/iu.test(step2), step2);
    assert.match(collapseWhitespace(readExecutorItem()), /\byield[^.;]*agents\.not-current/u);
    namesAgentsItem('upgrade.md', readExecutorEnsure());
    namesAgentsItem('ensure-configs help', between(between(read('tools/ensure-configs.mjs'), 'Usage:', '`;'), 'The executor ensure writes nothing', 'A fifth writes too'));
  });

  it("recipes.md step 2 prints a named slot's plan by its role and both role plans with no slot named", () => {
    const step2 = collapseWhitespace(between(read('references/modes/recipes.md'), '\n2. ', '\n3. ').replace(/[`*]/gu, ''));
    assert.ok(step2.includes('planRecipe(chosenId, detection, slotRole(activity, slot))'), step2);
    assert.match(step2, /\bboth role-specific plans\b/u);
  });

  it('the recipes, set-recipe, status and README role text names the vehicle of the slot role', () => {
    const roleSurfaces = {
      'recipes.md': read('references/modes/recipes.md'),
      'set-recipe.md': read('references/modes/set-recipe.md'),
      'status.md': read('references/modes/status.md'),
      'README recipes row': findReadmeRow('recipes'),
      'root README recipe line': between(read('../README.md'), '**Subagent** (', '\n\n'),
      'recommendations.md executor-vehicle item': readExecutorItem(),
    };
    const misses = Object.entries(roleSurfaces).flatMap(([name, text]) => {
      const flat = collapseWhitespace(text.replace(/[`*]/gu, ''));
      const clauses = flat.split(/;|\.(?=\s)/u);
      const authorSlot = /\bauthor(?:-role|ing)? slots?\b|\bslots? (?:of (?:the )?)?author role\b|plan-authoring\.author/u;
      const carrySlot = /\bcarry(?:-role)? slots?\b|\bslots? (?:of (?:the )?)?carry role\b|\b(?:all|every) other (?:subagent(?:-capable)? )?slots?\b/u;
      return [
        !clauses.some((clause) => authorSlot.test(clause) && /\bauthor vehicle\b/u.test(clause)) && `${name}: author slot does not name the author vehicle`,
        !clauses.some((clause) => carrySlot.test(clause) && /\bexecutor\b/u.test(clause)) && `${name}: carry slot does not name the executor`,
        EXECUTOR_AUTHORING.test(flat) && `${name}: executor still carries authoring`,
      ].filter(Boolean);
    });
    assert.deepEqual(misses, []);
  });
});

describe("spec:init-project/S57 shipped text of revision 11: no apply slot, recipe line, HELP line or rendered line of recommendations.mjs, no sentence of recommendations.md, gates.md's producer paragraph, mcp.md's masked arm or the README's four install, upgrade, upgrade-note and composition restatements carries HAND-APPLY; the lane paragraph names the user's own step with sandbox-provision as its example and no " +
  "maintainer-territory sentence, and its printed-follow-up sentence carries, in the same sentence and alone, the profile-gap second-yes exception and, from revision 38, the kit-lint items' yes over the relayed preview, its install line run once outside the sandbox and a refusal left as the user's own step; recommendations.md line 7 and the README advisor row name the recipe line by class with their pinned examples " +
  "kept; the gates-inert, additional-arms and source-size notes name the agent's step on the user's yes, no adr-store-migration note remains, the spec-adoption, jev-connect and jev-skill notes the decline the agent records on the user's decline, asked apart before the confirmation; the masked-state clause of the README mcp row (README.md:254, its exact-entry-before-consent clause kept) and of the catalog oneLine (commands.mjs:197, " +
  "using none of the words commands.test.mjs:184 bans) names the mcp-channel item and carries no merge, paste or printed-entry promise for the masked state; mcp.md's MASKED arm (line 30) names the mcp-channel item by the consent route and carries no mcpServers, no paste and no hands over (its masked settings.json refusal keeps merge), and mcp.md lines 32 and 44 name the item; upgrade.md line 50 reads the decline the " +
  "agent records and carries no hand-apply; the README's advisor row points to references/advisor-writers.md", () => {
  const readmeSurfaces = readInstallRestatements();

  it('the advisor sources, help and shipped restatements retire HAND-APPLY', () => {
    const help = readHelp('tools/recommendations.mjs');
    const surfaces = [
      ['tools/recommendations.mjs', TOOL_SOURCE],
      ['tools/write-lanes.mjs', read('tools/write-lanes.mjs')],
      ['recommendations --help', help],
      ['recommendations.md', MODE_DOC],
      ['gates.md producer paragraph', between(read('references/modes/gates.md'), '**The coverage PRODUCER', '\n')],
      ['mcp.md MASKED arm', between(MCP_DOC, '- **MASKED**', '\n')],
      ...readmeSurfaces.map((text, index) => [`README restatement ${index + 1}`, text]),
    ];
    for (const [label, text] of surfaces) {
      for (const line of text.split('\n')) {
        assert.doesNotMatch(line, /hand-apply/iu, `${label} retires HAND-APPLY`);
      }
    }
  });

  it('the lane names the user step and keeps the second-yes exception in the printed-follow-up sentence', () => {
    const lane = collapseWhitespace(readApplyStep());
    assert.ok(lane.includes("A user item is the user's own step, handed over as worded"), 'the lane names the user item as the user\'s own step');
    assert.ok(lane.includes('(e.g. `sandbox-provision`)'), 'the lane keeps the user-item example');
    assert.doesNotMatch(lane, /maintainer territory/iu);
    const sentences = lane.split(/(?<=\.)\s+(?=[A-Z])/u);
    const followUps = sentences.filter((part) => part.includes('printed follow-up command'));
    assert.equal(followUps.length, 1);
    const [sentence] = followUps;
    for (const pattern of [/no second ask/, /no improvisation/, /profile-gap.*--apply.*second yes.*relayed preview/i, /kit-lint.*yes.*relayed preview/i, /install line.*once.*outside the sandbox/i, /refus.*user.s own step/i]) assert.match(sentence, pattern);
    assert.doesNotMatch(lane.replace(sentence, ''), /kit-lint|profile-gap/);
  });

  it('the recipe descriptions name user facts and alternatives and the README points to the writers table', () => {
    const recipeShape = "an optional `recipe:` line (an item's own facts or its alternative, such as the `bridge-tier` missing-entries line or the `worktrees-dir` ack fallback)";
    assert.ok(MODE_DOC.split('\n')[6].includes(recipeShape), 'recommendations.md line 7 names the recipe class with its pinned examples');
    assert.ok(readmeRow, 'the README advisor row exists');
    assert.ok(readmeRow.includes("a user item's own facts, the spec-adoption decline preview"), 'the README advisor row names user facts before the decline preview');
    assert.ok(readmeRow.includes('`references/advisor-writers.md`'), 'the README advisor row points to the writers table');
    assert.match(readmeRow.split(';').find((clause) => clause.includes('`references/advisor-writers.md`')), /\bwriter\b.*\bagent step\b.*\buser step\b/u, 'the README names the three forms of the writers table');
    assert.ok(readmeRow.includes('the worktrees-dir ack fallback for a host that ignores the settings key'), 'the README keeps the worktrees ack fallback');
    assert.ok(readmeRow.includes('runs EXACTLY the rendered one-liners and the follow-up commands required by the mode doc, only on the answer authorizing that step — your yes to apply or your explicit decline to record it — with a second yes where the mode doc requires it'),
      'the README advisor row names the follow-up commands, the recorded decline and the second yes');
  });

  it('the posture notes name the agent\'s steps and recorded declines and keep no adr-store-migration note', () => {
    const notes = readPostureNotes();
    const bullets = notes.split(POSTURE_NOTE_BOUNDARY);
    for (const [start, variants] of [
      ['`gates-inert` —', [/gates-inert\.unfillable/u, /gates-inert\.undeclared-check/u]],
      ['ADDITIONAL `gates-inert` arms', [/producer-unrecognized/u]],
      ['`source-size` —', [/id-squatter/u]],
    ]) {
      const note = bullets.find((entry) => entry.startsWith(start));
      assert.ok(note, `${start} note`);
      for (const variant of variants) assertSentenceStates(note, [variant, AGENT_STEP]);
      assert.doesNotMatch(note, USER_STEP, start);
    }
    assertSentenceStates(bullets.find((note) => note.startsWith('`kit-lint` —')), [/\bkit-lint\.lost\b/u, AGENT_STEP]);
    assert.equal(bullets.find((note) => note.startsWith('`adr-store-migration` —')), undefined, 'no adr-store-migration note remains');
    for (const key of ['spec-adoption', 'jev-connect', 'jev-skill']) {
      const note = bullets.find((entry) => entry.startsWith(`\`${key}\` —`));
      assert.ok(note?.includes('the agent records'), `${key} names the decline the agent records`);
      assert.ok(note.includes('BEFORE the confirmation'), `${key} asks apart before the confirmation`);
    }
  });

  it('gates.md closes the cause-A remedy on the agent\'s step where the fill has none', () => {
    const producer = between(read('references/modes/gates.md'), '**The coverage PRODUCER', '\n');
    assert.ok(producer.includes("and the agent's step on your yes otherwise"), producer);
  });

  it('the README and catalog masked clauses name the mcp-channel consent route', () => {
    const row = findReadmeRow('mcp');
    assert.ok(row, 'the README mcp row exists');
    const masked = between(row, 'Where an OS sandbox masks', '. ');
    assert.ok(masked.includes('`mcp-channel`'), 'the README masked sentence names mcp-channel');
    assert.ok(masked.includes('consent route'), 'the README masked sentence names the consent route');
    assert.doesNotMatch(masked, /merge|paste|hands/iu, 'the README masked sentence retires the text handoff');
    assert.ok(row.includes('**exact entry is printed before consent**'), 'the README keeps the preview exact-entry promise');
    const command = COMMANDS.find(({ key }) => key === 'mcp');
    assert.ok(command, 'the mcp catalog entry exists');
    assert.ok(command.oneLine.includes('mcp-channel'), 'the mcp catalog names mcp-channel');
    assert.ok(command.oneLine.includes('consent route'), 'the mcp catalog names the consent route');
    assert.doesNotMatch(command.oneLine, /paste|hands|merge|\b(?:fragment|slot|marker|reconcile)\b/iu, 'the mcp catalog retires handoff text and keeps its vocabulary boundary');
  });

  it('mcp.md routes the masked arm through the item and keeps the settings merge refusal', () => {
    const masked = between(MCP_DOC, '- **MASKED**', '\n');
    assert.ok(masked.includes('`mcp-channel`'), 'the mcp.md MASKED arm names mcp-channel');
    assert.ok(masked.includes('consent route'), 'the mcp.md MASKED arm names the consent route');
    assert.doesNotMatch(masked, /mcpServers|paste|hands over/iu, 'the MASKED arm retires fragments and handoff instructions');
    assert.match(masked, /merge/u, 'the masked settings.json refusal keeps its merge boundary');
    for (const start of ['**Refusals', '**Exit codes:**']) {
      assert.match(between(MCP_DOC, start, '\n'), /`mcp-channel`/u, `${start} names mcp-channel`);
    }
    assert.doesNotMatch(MCP_DOC, /hand-apply|paste|hands over|what it would have/iu, 'mcp.md retires the masked text handoff');
  });

  it('upgrade names the recorded decline', () => {
    assert.ok(UPGRADE_DOC.includes('the decline the agent records'), 'upgrade.md names the decline the agent records');
    assert.doesNotMatch(UPGRADE_DOC, /hand-apply/iu, 'upgrade.md retires hand-apply');
  });
});

const SHOWN_CHANGE = [/\bbefore the yes\b/iu, /\bshows? the exact change\b/u, /\bwhat it takes away\b/u];
const MADE_CHANGE = [/\bon the yes\b/iu, /\bmakes? that change and no other\b/u];
// The route's facts in the order the contract part apply-route states them.
const AGENT_ROUTE_FACTS = [
  ['carries every permitted step without going round a safeguard', [/\bcarr(?:y|ies) every permitted step\b/iu, /\bwithout going round a safeguard\b/u]],
  ['a user step names what the agent cannot supply', [/\bdecision\b/u, /\binteraction\b/u, /\bpermission\b/u, /\b(?:the agent|you) cannot supply\b/u]],
  ['covers an item, a skip and a notice by the opening', [/the agent's step on your yes \u2014/u, /\bitem\b/u, /\bskip\b/u, /\bnotice\b/u]],
  ['reads the named state before the offer', [/\bbefore\b/iu, /\breads? the state the step names\b/u, /\boffers? nothing where that state does not stand\b/u]],
  ['one step at a time', [/\bone step at a time\b/iu, /\badvisor\b/u, /\bbefore the next\b/u]],
  ['shows the change and what it takes away before the yes', SHOWN_CHANGE],
  ['proposes one choice, which is the user\'s', [/\bproposes? one\b/u, /\bchoice is the user's\b/u]],
  ['asks for a fact only the user has', [/\bonly the user has\b/u, /\basks?\b/u]],
  ['makes that change and no other', MADE_CHANGE],
  ['writes only over what was shown', [/\bonly while\b.*\bstill holds what was shown\b/u]],
  ['writes in place, by no rename', [/\bin place\b/u, /\bnever by a rename\b/u]],
  ['writes through no link and edits a linked hook at its target', [/\bthrough no link\b/u, /\btarget's own path\b/u]],
  ['creates a file only on a free plain path', [/\bcreates? a file only where none stands\b/u, /\bfolder\b.*\bplain directory or absent\b/u]],
  ['stops on what it cannot read', [/\bstops? on what (?:it|you) cannot read\b/u]],
  ['keeps the changed bytes until the end', [/\bkeeps? the bytes\b.*\buntil the step has ended\b/u]],
  ['writes a protected path outside the sandbox at once', [/\bsandbox protects\b/u, /\boutside the sandbox at once\b/u, /\bharness asks\b/u]],
  ['goes round no refusal', [/\b(?:refusal of the harness|harness refusal)\b.*\bnever gone round\b/u]],
  ['undoes an unfinished step, a later no included', [/\bcannot be finished\b/u, /\blater no\b/u, /\bis undone\b/u]],
  ['gives a changed file its bytes back', [/\bchanged file\b.*\bkept bytes back\b/u, /\bonly while it holds what the step wrote\b/u]],
  ['removes a file it created', [/\bcreated\b.*\bis removed\b/u, /\bonly while it holds what the step wrote\b/u]],
  ['brings a removed file back to a free path', [/\bfile the step removed comes back\b.*\bwhile nothing stands at its path\b/u]],
  ['names what cannot be undone and leaves the step pending', [/\bcannot be undone is named\b/u, /\bpending\b/u, /\boutput shown\b/u]],
  ['runs the advisor again after a step that was made', [/\bafter a step that was made\b/iu, /\bruns? the advisor again\b/u]],
];
const LOCAL_SETTINGS = /\blocal (?:settings )?file\b|settings\.local\.json/u;
const BARE_ITEM_PASSAGE = /[^;]*\bbare `?sandbox-provision\b.*?(?=;[^;]*\binstallable\b|$)/gu;
const AGENT_ROUTE_START = /\bevery permitted step\b/u;
const listMissingInOrder = (sentences, facts) => facts.reduce(({ from, missing }, [fact, patterns]) => {
  const index = sentences.findIndex((sentence, position) => position >= from && matchesEvery(sentence, patterns));
  return index === NOT_FOUND ? { from, missing: [...missing, fact] } : { from: index, missing };
}, { from: 0, missing: [] }).missing;

describe('spec:init-project/S82 shipped text of the agent\'s step and of a hook the kit did not write', () => {
  const readFinalSteps = () => between(BOOTSTRAP_DOC, '9. **Wire / hide**', 'Fill strategy:');
  const readWireStep = () => between(BOOTSTRAP_DOC, '9. **Wire / hide**', '\n10. **');
  const readOverwriteBullet = () => between(read('references/shared/deploy-tail.md'), '- **Never overwrite an existing entry point or hook.**', '\n');
  const readVisibleContract = () => between(read('references/contracts.md'), '- **visible** — artifacts are committed.', '\n');
  const readHookDocument = () => HOOK_DOC;

  it('catches a route that leaves out a fact or states two of them in the other order', () => {
    assert.deepEqual(listMissingInOrder(listSentences(readApplyStep()), AGENT_ROUTE_FACTS), []);
  });

  it('catches a second statement of the route, or one outside the lane paragraph', () => {
    const starts = [readApplyStep(), MODE_DOC].map((text) => listSentences(text).filter((sentence) => AGENT_ROUTE_START.test(sentence)).length);
    assert.deepEqual(starts, [1, 1]);
    const outsideSentences = listSentences(MODE_DOC.replace(readApplyStep(), ''));
    assert.deepEqual(outsideSentences.filter((sentence) => [SHOWN_CHANGE, MADE_CHANGE].some((patterns) => matchesEvery(sentence, patterns))), []);
  });

  const rows = [
    ['the two chat rules, never outside the sandbox and a STOP on failure, bind an agent\'s step too', readApplyStep, [/\bboth rules hold (?:only )?for a chat item with a writer\b/iu]],
    ['an agent\'s step goes outside the sandbox for more than a protected path, or never', readApplyStep, [/\bagent's steps?\b[^;]*\boutside the sandbox only (?:for|on|where|when)\b[^;]*\b(?:protected path|path is protected|sandbox protects)\b/u]],
    ['bootstrap.md moves a foreign hook', readWireStep, [/\binstaller did not write\b/u, /\bhook stay(?:s|ing) as it is\b/u]],
    ['bootstrap.md offers the installer step before the stamp', readFinalSteps, [/\binstaller step\b/u, /\bonly (?:after|once)\b.*\bstamp\b/u]],
    ['bootstrap.md leaves the command slots as on a no once the scripts stand', readFinalSteps, [/\bcommand slots\b/u, /\bagain\b/u, /\b(?:once|after)\b/iu]],
    ['deploy-tail.md moves a foreign hook', readOverwriteBullet, [/\bnon-marker hook stays as it is\b/u]],
    ['contracts.md wires prepare over a foreign hook', readVisibleContract, [/\bprepare\b/u, /\bonly (?:where|when|if|while)\b.*\bpre-commit hook is (?:the kit's or absent|absent or the kit's)\b/u]],
    ['hook.md hands the entries of the local file to the user at the dry run\'s stop', readHookDocument, [/\bSTOPs\b/u, /\bcore entry\b/u, LOCAL_SETTINGS, AGENT_STEP]],
    ['hook.md hands the entries of the local file to the user at the waiting refresh', readHookDocument, [/\brefresh waits\b/u, LOCAL_SETTINGS, AGENT_STEP]],
    ['the gates-inert note hides what a wired hook does with the declared command', () => between(readPostureNotes(), '- `gates-inert` —', POSTURE_NOTE_BOUNDARY), [/\bwired\b.*\bhook\b.*\bmay approve\b/u, /\bwithout a prompt\b/u]],
    ['the sandbox-provision note sends the user to the doctor for a diagnosis', readSandboxLanes, [/\b(?:the agent|you)(?: (?:first|itself|then))* runs? the doctor\b/iu, /\bdiagnosis\b/u]],
    ['the sandbox-provision note names no reason why the bare item stays the user\'s', readSandboxLanes, [/\bbare sandbox-provision\b/u, /\buser's own step\b/u, /\bchange of (?:the|your|the user's) (?:operating )?system\b|\bOS change (?:that )?the (?:doctor|kit) has no install for\b/u]],
  ];
  for (const [wrongText, readText, patterns] of rows) it(`catches a text where ${wrongText}`, () => assertSentenceStates(readText(), patterns));

  for (const [name, readText] of [['step 9 of bootstrap.md', readWireStep], ['the overwrite bullet of deploy-tail.md', readOverwriteBullet], ['hook.md', readHookDocument]]) it(`catches ${name} handing an agent's step to the user`, () => {
    assert.doesNotMatch(readText(), USER_STEP);
  });

  it('catches a bare sandbox-provision that still names a command for the user to run', () => {
    const passages = [...listSentences(readSandboxLanes()), ...readModeInvariants().split(' \u00b7 ')].flatMap((passage) => passage.match(BARE_ITEM_PASSAGE) ?? []);
    assert.deepEqual(passages.filter((passage) => /\bcd <root>|\bin a terminal\b/u.test(passage)), []);
  });
});

describe('spec:coverage-producer/S14 the upgrade moves an earlier kit\'s gates with no question; the checker add alone asks', () => {
  const ADD_CHECKER = '--apply --add-checker';
  // A line that names a declined, unapplied or consented-only gates migration.
  const ASKED_MIGRATION = [/unapplied/i, /consent not given/i, /a no on the gates apply/i, /declined (?:the )?gates migration/i, /re-run (?:it )?with `--apply`/,
    /apply only on an explicit yes/i, /preview the consented migration/i, /migrat\w*[^.]*\bonly on (?:the user's |an |your )?explicit yes/i];

  it('the gates-migration registry command ends --apply and its consent names the coverage-check add alone, carrying --apply --add-checker; upgrade.md\'s row 4 carries both', async () => {
    const { UPGRADE_RUNLIST } = await import('../tools/upgrade-runlist.mjs');
    const row = UPGRADE_RUNLIST.find(({ id }) => id === 'gates-migration');
    assert.ok(row.command.endsWith(' --apply'), `the step runs the migration with --apply, no question: ${row.command}`);
    assert.ok(typeof row.consent === 'string' && row.consent.includes('coverage-check') && row.consent.includes(ADD_CHECKER), `the consent is the checker add's: ${row.consent}`);
    assert.doesNotMatch(row.consent, /\b(?:switch|extend|remove|legacy|move|preview)\w*/i, 'and names no mechanical row');
    const row4 = between(UPGRADE_DOC, '4. `gates-migration`', '\n');
    for (const part of [row.command, ADD_CHECKER]) assert.ok(row4.includes(part), `row 4 carries ${part}: ${row4}`);
  });

  it('no line of upgrade.md, contracts.md or migrations/3.0.0-hardened-core-loop.md names a declined, unapplied or consented-only gates migration', () => {
    for (const rel of ['references/modes/upgrade.md', 'references/contracts.md', 'migrations/3.0.0-hardened-core-loop.md']) {
      for (const line of read(rel).split('\n')) {
        for (const pattern of ASKED_MIGRATION) assert.doesNotMatch(line, pattern, `${rel}: ${line.slice(0, 200)}`);
      }
    }
  });

  it('upgrade.md says a gate row 4 keeps runs as declared, and every kit path the 3.0.0 note names is shipped', () => {
    assert.ok(UPGRADE_DOC.includes('a gate row 4 keeps is named with its own line and runs as declared until that line is acted on'), 'the residual holds in every state');
    assert.ok(!UPGRADE_DOC.includes('stays failing until that line'), 'a kept gate in an earlier form may pass');
    const named = [...read('migrations/3.0.0-hardened-core-loop.md').matchAll(/<installed-kit>\/(\S+?\.mjs)/g)].map(([, rel]) => rel);
    assert.ok(named.length > 0 && named.every((rel) => existsSync(resolve(kitRoot, rel))), `every command resolves to a shipped file: ${named}`);
  });
});
