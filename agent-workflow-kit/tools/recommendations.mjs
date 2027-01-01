#!/usr/bin/env node
// recommendations.mjs — the read-only upgrade Recommendations advisor behind
// `/agent-workflow-kit recommendations` (AD-044 Plan 4, Phase 3).
//
// A consumer who upgrades the kit never learns their deployment is configured sub-optimally (no
// bridge allowlist, autonomy render drifted, sandbox not provisioned, gates undeclared) — every
// `upgrade` run therefore ends with a mandatory, deterministic Recommendations section: what is
// sub-optimal · the benefit in ONE plain line · the exact consent-gated apply one-liner. The agent
// PRESENTS the section in the user's conversational language — every fact, count and item from
// the tool, nothing added or dropped; commands, paths, hosts and rule strings byte-exact; the raw
// tool block shown on request (the AD-032 report-contract lane). The user picks items in plain
// language; after the per-item consent moment the agent runs EXACTLY the rendered one-liners — no
// improvisation, each writer's own consent semantics intact. An agent's step, in an apply or a skip, has
// no writer: the agent carries it by its own route (spec init-project, part apply-route).
//
// Contract:
//   node recommendations.mjs --cwd <project-root> [--json]
// --cwd is REQUIRED (subdir-proof: the target project is explicit, never inferred from the shell's
// current directory). The section renders PRESENT-EVEN-WHEN-EMPTY (the exact empty-state line
// below) and VERDICT-FIRST (D1): every non-optimal state opens with ONE composed verdict line.
// Registry strings are frozen tool DATA, fact-true, one line under the shape cap (D2); posture/
// risk prose lives in the mode doc at the consent moment (D3). A probe failure is a stated
// skipped-item line — never a crash, never a fabricated item. The consented
// `velocity-profile --bridge-tier` seeds used bridges' allow rules, <wrapper> * exclusions
// (codex-exec * where an execute slot delegates), hosts in sandbox.network.allowedDomains and
// state dirs in sandbox.filesystem.allowWrite; its recipe: line names the missing entries.
//
// Read-only: never writes, never commits, never runs a subscription CLI. The reused probes are all
// exported read-only surfaces of their owning tools (velocity/autonomy/doctor/backends/recipes/
// registry/sandbox-masks); the sandbox-masks, settings, tracked-tree-census and tracked-project-file
// probes may run read-only git queries. Dependency-free, Node >= 22. No side effects on import (the isDirectRun
// idiom).

import { readFileSync, readdirSync, lstatSync, existsSync, statSync } from 'node:fs';
import { homedir, hostname } from 'node:os';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { AGENT_MODEL_HOOK, DOCS_TREE, GATES, LANES, MEMORY_NOTE_HOOK, SOURCE_SIZE, STAGE_GUARD_HOOK } from '../references/scripts/shared/index.mjs';
import {
  preflightVelocityProfile,
  planVelocityProfile,
  checkAutonomyProfile,
  probeSandboxAvailability,
  isExecutableFile,
  readSettingsFile,
  SETTINGS_FILE,
  SETTINGS_LOCAL_FILE,
} from './velocity-profile.mjs';
import { loadAutonomy, isSparseSeedConfig, AUTONOMY_REL } from './autonomy-config.mjs';
import { deriveDoctorPlan, TRUSTED_DIRS } from './autonomy-doctor.mjs';
import { AGENT_STEP, RERUN_ADVISOR, composeInstallerStep, describeUncopyablePath } from './agent-step/index.mjs';
import { LANE_KIT, laneOf, applySlot, consoleArgv } from './write-lanes.mjs';
import { STATE_BLOCK_HOOK_COMMAND, STATE_BLOCK_HOOK_FILE_REL, STATE_BLOCK_HOOK_RUNTIME, isStopHookWired, writeStateBlockHook } from './state-block-hook.mjs';
import { HOOK_FILE_REL, HOOKS_DIR, writeGateHook, describeCoreSeedRecovery, findBlockingRecovery } from './gate-hook.mjs';
import { planCoreSeeds } from './core-seeds/index.mjs';
import { isStageGuardWired, writeStageGuard } from './stage-write-guard/index.mjs';
import { isAgentModelWired, writeAgentModelReport } from './agent-model-report/index.mjs';
import { isMemoryNoteWired, writeMemoryNoteCheck } from './memory-note-check/index.mjs';
import { detectBackends } from './detect-backends.mjs';
import { isDirectRun } from './direct-run.mjs';
import { ACTIVITIES, resolveActivityRecipe, composeReadiness, safeLine } from './recipes.mjs';
import { AUTHOR_ROLE, CARRY_ROLE, slotRole } from './carriers.mjs';
import { surveyFamily, surveyGateHook } from './family-registry.mjs';
import { probeSandboxMasks, needsMasksApply, patternToRel } from './sandbox-masks.mjs';
import { SKIP_REASON_CAP, composeSkip, renderSkip } from './advisor-skip/index.mjs';
import { composeWait, hasTrackedProjectFile, renderWait } from './advisor-waits/index.mjs';
import { shellQuoteArg } from './review-state.mjs';
import { isFinalCapableDeclaration } from './run-gates.mjs';
import { hasLineBreak } from './ci-suite-row/index.mjs';
import { loadDeclaration, canonicalCheckerGates, coverageProducerPrecedes, isKitOwnedCheckerGate, movableEarlierForm } from './gates-declaration.mjs';
// The typed channel's READ-ONLY leaf only — never tools/mcp.mjs, which reaches the write core.
import {
  SERVER_NAME as MCP_SERVER_NAME,
  STATE as MCP_STATE,
  readRegistration,
} from './mcp-registration.mjs';
import { matchesCoverageProducer } from './coverage-producer.mjs';
// How much of the TRACKED tree the changed-line coverage domain can assess at all — the fact that
// turns "the checker certifies" into "the checker certifies the assessable minority".
import { takeCensus, censusFact, CENSUS_VERDICT } from './tracked-tree-census.mjs';
// Read-only surfaces of the fill (buildOffer) and of the source-size practice (its pure core). The
// fill's own WRITER is never called from here — the advisor renders its consent-gated command, it
// does not run it.
import { buildOffer } from './gates-init.mjs';
import { KIT_LINT_BENEFITS, KIT_LINT_GATE_ID, KIT_LINT_WHATS, probeKitLint } from './kit-lint-adopt/index.mjs';
import { SCRIPT_GATE_ID, SCRIPT_GATE_WHATS, SCRIPT_GATE_BENEFITS, probeScriptGate } from './script-gate/index.mjs';
import { CHECKER_CLAIM, SOURCE_SIZE_GATE_ID, classifySourceSizeGate, loadSourceSizeConfig, mintReasonOf, presentHalves, readLayoutSetup, readPileOffer } from './source-size-core.mjs';
// The declared-path resolution + segment containment this item's convergence lane shares with the
// autonomy render's allowWrite degrade — ONE leaf, so the two answers cannot drift.
import { resolveDeclaredDir, dirCovers, isResolvableDeclaredEntry } from './declared-paths.mjs';
import { composeGuardLine, composeLinesToArm, hookCheckAnswers, missingHookCommandFile, plannedRoles, readPreCommitLines, unsafeToolsPath } from './git-hooks.mjs';
export { resolveGitHooksPath, readPreCommitState, canonicalGuardLineRe, INSTALLER_MARKER_RE } from './git-hooks.mjs';
import { loadConfig } from './orchestration-config.mjs';
import { homeRelative } from './bridge-state-dirs.mjs';
import { sandboxEnabled, HOST_HONORS_QUALIFIER } from './bridge-wiring.mjs';
import { assertContainedRealPath } from './fs-safe.mjs';
import { nearestExistingDir, worktreesGrantDir, worktreesGrantHoldsHome } from './worktrees.mjs';
import { readBundledAgents, writeCheapAgents, EXECUTOR_VEHICLE } from './cheap-agents.mjs';
import { ATTRIBUTION_KEY, LEGACY_ATTRIBUTION_KEY, attributionHidesText, effectiveAttribution, readAttributionChoice, wrongTypedKey } from './attribution.mjs';
import { planGlobalRemoval } from './hide-footprint.mjs';
import { readDeployedScripts, INSTALLER_REL, NODE_EVIDENCE, probeNodeEvidence } from './node-evidence.mjs';
// The vehicle READINESS comes from the read-only half — the same survey `recipes` and `status` read.
import { surveyExecutorVehicle, surveyAuthorVehicle, readExecutorPosture, agentsAccepted, readStamp, readFsDeps, AGENTS_DIR, AUTHOR_VEHICLE, WORKFLOW_STAMP, EXPECTED_WORKFLOW_VERSION } from './cheap-agents-read.mjs';
// The ack store's path, keys, lane registry, fingerprint and guarded reader live in their own leaf
// (contract: kit/ack-store) — `status` reads the same store, and a second copy is what drifts.
import {
  ACKS_FILE,
  ACKS_LANE_KEY,
  ACKS_WORKTREES_DIR_KEY,
  ACKS_COVERAGE_DOMAIN_KEY,
  ACKS_SOURCE_SIZE_COPY_KEY,
  ACKS_JEV_CONNECT_KEY,
  ACKS_JEV_SKILL_KEY,
  ACK_LANES,
  factFingerprint,
  readAckValue,
} from './ack-store.mjs';
import { ADOPTION, STORE_DIR_REL as SPEC_STORE_DIR_REL, SPEC_ADOPTION_LANE, declineFingerprint, readDeclineAck, surveySpecAdoption } from './spec-adoption.mjs';
import { ENSURE_OPS } from './ensure-vocabulary.mjs';
import { composeProfileGapScreen } from './profile-gap-screen.mjs';
import { NO_APPLY_LINE, SKILL_PINS, claudeDirOf, keySet, placeOf, printable, skillAccepted, skillLine, skillState, skillTargets } from './jev-facts.mjs';

// The upgrade ensure that seeds the spec store — the not-adopted item's apply; pinned to the vocabulary.
const SPEC_LAYER_ENSURE = ENSURE_OPS.includes('specs') ? 'specs' : null;
const JEV_CONNECT_DECLINED = 'jev-connect:declined';
const JEV_CONNECT_DECLINE = factFingerprint(JEV_CONNECT_DECLINED);
// The skill decline names the pin it declined, so a pin move brings the update offer back once.
const JEV_SKILL_DECLINED = 'jev-skill:declined:';

export { ACKS_FILE, ACKS_LANE_KEY, ACKS_WORKTREES_DIR_KEY, ACKS_COVERAGE_DOMAIN_KEY, ACKS_SOURCE_SIZE_COPY_KEY, ACK_LANES, factFingerprint };

const HERE = dirname(fileURLToPath(import.meta.url));
const toolPath = (rel) => join(HERE, rel);
const q = shellQuoteArg;
// The step of a variant with no writer, the agent's or the user's, as the lane leaf words it.
const composeStep = (variant, root) => applySlot(variant, { toolsDir: HERE, root }).apply;
const formsApply = (variant, root) => consoleArgv(variant, { toolsDir: HERE, root }).apply.map(q).join(' ');
const ABSENT_CODE = 'ENOENT';
const GATES_DECLARATION_KEY = 'gates-declaration';
const GATES_INERT_KEY = 'gates-inert';
const NO_VERIFICATION_VARIANT = 'gates-inert.no-verification';
const NOTE_SEPARATOR = '; ';
const UNDECLARED_CHECK_VARIANT = 'gates-inert.undeclared-check';
const ENFORCEMENT_KIT_ROOT = resolve(HERE, '..');
const ENFORCEMENT_BUNDLE_ROOT = join(ENFORCEMENT_KIT_ROOT, 'references', 'scripts');
const ENFORCEMENT_WHAT = 'the enforcement scripts are not deployed beside docs/ai (no Node evidence) \u2014 the offer copies them and installs the pre-commit hook';
const installerStep = composeInstallerStep(HERE);
const absentInstallerReason = `the hook installer (${INSTALLER_REL}) is not deployed here; ${installerStep}`;
const UNMANAGED_HOOK = 'an UNMANAGED pre-commit hook exists — the installer never overwrites it';
const enforcementUnmanagedReason = `${UNMANAGED_HOOK}: your hook stays as it is and this step adds nothing to it; ${installerStep}`;
const ADD_LINES_STEP = `${AGENT_STEP}add each line below to it where every commit reaches it and a failure of the line stops the commit, and change no other line${RERUN_ADVISOR}`;
const LAYOUT_LINE_WAIT = 'the layout line follows the source-size.layout record — apply that item first';
const HOOK_CHECKS_WAIT = `${LAYOUT_LINE_WAIT}; this item's check line then arms the layout line too`;
const HOOK_CHECKS_COMMAND = "the hook runs the kit's checks by flat paths this upgrade removes — once they are gone every commit stops until this item is applied";
const LAYOUT_RECORD_RECIPE = 'the hook is per clone and the config per branch: a branch or linked worktree with no size config is judged under the kit\'s values and stops on its piles until it takes the record (a hidden deployment\'s linked worktree carries none); one with an older config without layout is not judged on layout; one whose config is schema 1 or unminted stops every commit on that config\'s own stop until it takes the current config';
const REASON_AUTHOR_RECIPE = 'the reason is yours to write, with no question to the user: where you made the growth, say why this size is accepted; where an entry grew before this write (a raise after the schema move, a teammate\'s growth), write that it grew before this write and its cause was not recorded';
const SIZE_CONFIG_ABSENT = 'absent';
const SIZE_CONFIG_FIRST_RECIPE = `the agent first writes ${SOURCE_SIZE} with the project's own folders and file types; the apply, run before that, prints the shape to fill`;
const SOURCE_SIZE_KEPT_WHAT = 'no source-size gate is declared — the size record is kept as it is; declaring the gate adds the size check to the gate matrix';
const LAYOUT_HELD = {
  stops: () => 'the source-size check stops on this tree, so a layout record or layout line not yet in place waits \u2014 answer the size stop first, then re-run',
  'store-root': ({ root }) => `the source-size config declares the root "${root}" at or inside the spec store docs/ai/specs \u2014 the layout record starts once that root is declared outside it`,
};
// ── the section contract tokens (doc-parity-bound in upgrade.md + the mode doc) ────────────────
export const RECOMMENDATIONS_SECTION_HEADER = '## Recommendations (agent-workflow)';
export const RECOMMENDATIONS_EMPTY_LINE = 'no recommendations — flow optimal.';
// The one dual-wording security clause — rides ONLY the items with a real security delta.
export const DUAL_SECURITY_BENEFIT = 'safer — blast radius bounded by the OS sandbox, not human attention';

// ── the verdict-first contract (D1, REC-UX-REWORK) ──────────────────────────────────────────────
// The optimal state (no items, no waits, no skips) renders the frozen empty-state line ALONE — byte-identical
// to the pre-verdict contract. Every other state opens the body with ONE verdict line composed from
// these frozen templates ({X}-style placeholders; the "(s)" invariant form IS the pinned
// pluralization rule — no singular/plural branching). The templates are English tool DATA
// (doc-parity-bound in both mode docs); user-language rendering is the agent's presentation layer.
export const VERDICT_ATTENTION_TEMPLATE = '{K} item(s) need attention';
export const VERDICT_NOTHING_BROKEN = 'nothing is broken';
export const VERDICT_OPTIONAL_TEMPLATE = '{N} optional recommendation(s), apply any you want';
export const VERDICT_WAITS_TEMPLATE = '{W} offer(s) wait until they can run';
export const VERDICT_SKIPS_TEMPLATE = 'optimality NOT attested — {M} probe check(s) skipped';

// ── the frozen severity registry (D1; pinned by tests) ─────────────────────────────────────────
// `attention` — the item reports a CONFIGURED declaration that is broken, drifted, degrading or
// invalid (the deployment needs review); `optional` — an offer to enable an unconfigured
// capability. One class per key, frozen registry data; a `<key>.<variant>` entry classes a
// per-site arm whose semantics differ from its base (the invalid-env arm reports an INVALID
// configured value — attention — while the unset arm stays an offer).
export const SEVERITY_ATTENTION = 'attention';
export const SEVERITY_OPTIONAL = 'optional';
export const SEVERITIES = Object.freeze({
  'velocity-core': SEVERITY_OPTIONAL,
  'kit-tools-tier': SEVERITY_OPTIONAL,
  'bridge-tier': SEVERITY_OPTIONAL,
  'autonomy-policy': SEVERITY_OPTIONAL,
  'autonomy-render': SEVERITY_ATTENTION,
  'sandbox-provision': SEVERITY_OPTIONAL,
  'sandbox-provision.installable': SEVERITY_OPTIONAL,
  'review-recipe': SEVERITY_ATTENTION,
  'gates-declaration': SEVERITY_OPTIONAL,
  'core-seeds': SEVERITY_OPTIONAL,
  'gates-inert': SEVERITY_ATTENTION,
  'gates-inert.unfillable': SEVERITY_ATTENTION,
  'gates-inert.no-verification': SEVERITY_ATTENTION,
  'gates-inert.undeclared-check': SEVERITY_ATTENTION,
  // Both third outcomes are attention, and both therefore block the flow-optimal line MECHANICALLY:
  // an added item makes the verdict non-null. One reports a pair that is dead on a tree the closed
  // producer world cannot speak for; the other reports a LIVE pair whose certification reaches only
  // the assessable minority of that tree. Neither changes what a run may certify.
  'gates-inert.producer-unrecognized': SEVERITY_ATTENTION,
  'gates-inert.coverage-domain-narrow': SEVERITY_ATTENTION,
  'source-size': SEVERITY_OPTIONAL,
  // The declared-but-unminted arm reports a CONFIGURED declaration that is broken — a gate certain
  // to refuse on every run — while the base arm stays an offer to enable something unconfigured.
  'source-size.unminted': SEVERITY_ATTENTION,
  // A vendored copy of this checker is a DELIBERATE deployment choice, not a broken declaration —
  // the practice runs, the advisor simply cannot read it through its own tool; the offer is the
  // acknowledgment. An id SQUATTER is the opposite: the id says adopted while nothing measures size.
  'source-size.adopted-elsewhere': SEVERITY_OPTIONAL,
  'source-size.id-squatter': SEVERITY_ATTENTION,
  // A minted schema-1 config is a record the check stops on until the writer moves it.
  'source-size.schema-1': SEVERITY_ATTENTION,
  'source-size.layout': SEVERITY_OPTIONAL,
  'source-size.piles': SEVERITY_OPTIONAL,
  'kit-lint': SEVERITY_OPTIONAL,
  'kit-lint.versions': SEVERITY_OPTIONAL,
  'kit-lint.stale': SEVERITY_ATTENTION,
  'kit-lint.lost': SEVERITY_ATTENTION,
  [SCRIPT_GATE_ID]: SEVERITY_OPTIONAL,
  'gate-hook': SEVERITY_OPTIONAL,
  // A wired hook's kit file absent or differing: its lane is kit, as `agents.not-current`'s.
  'gate-hook.not-current': SEVERITY_OPTIONAL,
  'commit-guard': SEVERITY_OPTIONAL,
  'hook-checks': SEVERITY_OPTIONAL,
  enforcement: SEVERITY_OPTIONAL,
  'read-lane': SEVERITY_OPTIONAL,
  'state-block': SEVERITY_OPTIONAL,
  'state-block.not-current': SEVERITY_OPTIONAL,
  'stage-guard': SEVERITY_OPTIONAL,
  'stage-guard.not-current': SEVERITY_OPTIONAL,
  'agent-model': SEVERITY_OPTIONAL,
  'agent-model.not-current': SEVERITY_OPTIONAL,
  'memory-note': SEVERITY_OPTIONAL,
  'memory-note.not-current': SEVERITY_OPTIONAL,
  'mcp-channel': SEVERITY_OPTIONAL,
  'mcp-channel.differing': SEVERITY_ATTENTION,
  agents: SEVERITY_OPTIONAL,
  // A placed component with a kit agent file not current: its lane is kit, so the agent writes it
  // with no pick and the verdict counts it in neither class.
  'agents.not-current': SEVERITY_OPTIONAL,
  // The `agents` rows above place and write vehicles. This one reports a config that ALREADY
  // names the subagent carrier over a vehicle that cannot carry it — a configured declaration that
  // is broken, which is what attention means.
  'executor-vehicle': SEVERITY_ATTENTION,
  // The AGENTS.md block is a configured choice the harness does not honour.
  attribution: SEVERITY_ATTENTION,
  'footprint-global': SEVERITY_OPTIONAL,
  'family-freshness': SEVERITY_ATTENTION,
  'sandbox-masks': SEVERITY_OPTIONAL,
  'sandbox-masks.unfenced-mount': SEVERITY_ATTENTION,
  'worktrees-dir': SEVERITY_OPTIONAL,
  'worktrees-dir.home': SEVERITY_OPTIONAL,
  // The layer is opt-in, so both arms are OFFERS under the frozen registry (attention is a CONFIGURED
  // declaration that is broken): an absent store offers the seed, a store with no live contract offers
  // the decline. Neither arm can leave the flow-optimal line standing — an offer is still an item.
  'spec-adoption': SEVERITY_OPTIONAL,
  'profile-gap': SEVERITY_OPTIONAL,
  'jev-connect': SEVERITY_OPTIONAL,
  'jev-skill': SEVERITY_OPTIONAL,
  'jev-skill.not-current': SEVERITY_OPTIONAL,
  'spec-adoption.adopting': SEVERITY_OPTIONAL,
});
// The per-item render tags (frozen presentation data, same language contract as the templates).
export const SEVERITY_LABELS = Object.freeze({
  [SEVERITY_ATTENTION]: 'needs attention',
  [SEVERITY_OPTIONAL]: 'optional',
});

// {X}-style template fill (D1/D2): every placeholder must be supplied — a miss is a programming
// error that surfaces through the probe's stated-skip lane, never a rendered "{K}".
const fillTemplate = (template, values) => template.replace(/\{([A-Za-z]+)\}/g, (_, name) => {
  if (!(name in values)) throw new Error(`unfilled template placeholder {${name}}`);
  return String(values[name]);
});

// composeVerdict(counts) → the ONE verdict line, or null for the optimal state (D1 state matrix).
// attention>0 leads; the "nothing is broken" wording renders ONLY when attention==0 AND skipped==0
// (a skipped probe could hide an attention-class problem, so the claim would overreach; it renders
// as the lead-in to the optional offer, or alone where no optional item stands: kit items, which the
// agent applies with no pick, and waits count in neither class); the skips part is appended last.
export const composeVerdict = ({ attention, optional, skipped, kit = 0, waits = 0 }) => {
  if (attention === 0 && optional === 0 && skipped === 0 && kit === 0 && waits === 0) return null;
  const parts = [];
  if (attention > 0) parts.push(fillTemplate(VERDICT_ATTENTION_TEMPLATE, { K: attention }));
  const offer = optional > 0 ? fillTemplate(VERDICT_OPTIONAL_TEMPLATE, { N: optional }) : null;
  if (attention === 0 && skipped === 0) parts.push(offer ? `${VERDICT_NOTHING_BROKEN} — ${offer}` : VERDICT_NOTHING_BROKEN);
  else if (offer) parts.push(offer);
  if (waits > 0) parts.push(fillTemplate(VERDICT_WAITS_TEMPLATE, { W: waits }));
  if (skipped > 0) parts.push(fillTemplate(VERDICT_SKIPS_TEMPLATE, { M: skipped }));
  return parts.join('; ');
};

// ── the frozen WHAT-template registry (D2; pinned by the static shape test) ─────────────────────
// Every static WHAT template lives here — `<key>` is the item key, `<key>.<variant>` a per-site
// variant of the same item — so ALL variants are assertable at build time (single line, char cap,
// banned tokens), never a fixture-coverage gamble. A pure-placeholder template marks a WHAT whose
// content is fully dynamic (capped at composition by truncation-with-count) — except `profile-gap`, whose
// WHAT is never truncated: the leaf's suite pins every composed WHAT under the cap.
const GATES_INERT_WHAT = 'the declared coverage checker ({id}): no gate before it is a producer this kit reads';
const NO_VERIFICATION_WHAT = "all {n} declared gate(s) are the kit's own checkers — the matrix runs no project-verification command";
const NOT_CURRENT_WORDS = 'is absent or differs from the body the kit writes for it — written with that body, with no question';
export const WHATS = Object.freeze({
  'velocity-core': 'auto mode refuses a harness apply, so work cannot stay in auto mode — the apply ask rule is not seeded',
  'kit-tools-tier': "the kit's own read-only tools still prompt — {n} kit-tools tier entr(ies) not seeded",
  'bridge-tier': 'bridge-wrappers tier incomplete — {n} entr(ies) missing (allow rules, exclusions, hosts or state dirs of used bridges)',
  'autonomy-policy': 'no {path} — the computed defaults apply implicitly (red-lines ask/deny; every activity floors at prompt)',
  'autonomy-render': 'the declared autonomy policy is not rendered into .claude/settings.json — drift: {drift}',
  'sandbox-provision': 'the OS sandbox is unavailable: {reason}',
  'sandbox-provision.installable': 'the OS sandbox is unavailable: {reason} — installable via the doctor (consent tuple {tuple})',
  'review-recipe': '{degraded}',
  'gates-declaration': 'no declared gate matrix (docs/ai/gates.json absent or empty) — gates prompt one by one; the apply PREVIEWS its --apply line, writes nothing',
  'gates-inert': GATES_INERT_WHAT,
  'gates-inert.unfillable': GATES_INERT_WHAT,
  'gates-inert.no-verification': NO_VERIFICATION_WHAT,
  'gates-inert.undeclared-check': NO_VERIFICATION_WHAT,
  'gates-inert.producer-unrecognized': 'the coverage checker ({id}) has NO producer declared and none offerable, on a tree the changed-line domain barely reaches',
  'gates-inert.coverage-domain-narrow': 'certification covers the assessable minority only — {ext} dominate(s) the tracked tree, and the changed-line domain excludes them',
  'source-size': 'no source-size gate is declared — the gate matrix runs no size check, so no gate run stops a file beyond its limits',
  'source-size.unminted': 'the source-size gate is declared over an unminted record ({state}) — the check refuses it, or if absent judges layout alone, no line',
  'source-size.schema-1': 'the source-size config is schema 1, which the check stops on — the writer moves it off schema 1 in one write',
  'source-size.layout': 'the layout record is not started — starting it records any directory already beyond the layout limits, so the commit hook can judge layout',
  'source-size.piles': '{n} recorded pile(s) have no queue row planning their cleanup — one row each goes to the end of the queue\'s Later bucket',
  'source-size.adopted-elsewhere': "the source-size gate runs a DIFFERENT copy of this checker ({n} declared) — adopted here, just not through this kit's own tool",
  'source-size.id-squatter': 'a gate carries the source-size id but is not this checker — the gate matrix reads as running the size check while it runs none',
  ...KIT_LINT_WHATS,
  ...SCRIPT_GATE_WHATS,
  'gate-hook': '{n} declared gate(s) prompt per run — the gate-approval hook is not wired',
  'core-seeds': `{n} read-only core entries an earlier kit seeded stand in ${SETTINGS_FILE} — they go with this item`,
  'gate-hook.not-current': `${HOOK_FILE_REL} ${NOT_CURRENT_WORDS}`,
  'commit-guard': 'the gate matrix is final-run-capable but no commit-guard arms the pre-commit hook — a commit needs no green receipt yet',
  'hook-checks': 'the pre-commit hook lacks this kit\'s {checks} — the kit arms each line',
  enforcement: ENFORCEMENT_WHAT,
  'read-lane': 'the gate hook is wired but its opt-in read-only lane is off — the hook approves no pipe or chain of reads through it',
  'state-block': 'nothing checks the closing state block — a turn that ends on «nothing needed from you», or on a promise it never started, passes unseen',
  'state-block.not-current': `${STATE_BLOCK_HOOK_FILE_REL} ${NOT_CURRENT_WORDS}`,
  'stage-guard': 'refuse a code or test write through the edit tools while the recorded stage writes no code',
  'stage-guard.not-current': `${STAGE_GUARD_HOOK} ${NOT_CURRENT_WORDS}`,
  'agent-model': 'show the model Claude Code reports for each agent run, and warn when an exact version was asked and it reports another or none',
  'agent-model.not-current': `${AGENT_MODEL_HOOK} ${NOT_CURRENT_WORDS}`,
  'memory-note': "ask Claude Code's project memory notes to say they concern this person or machine; a private note denied for no such line is saved with it",
  'memory-note.not-current': `${MEMORY_NOTE_HOOK} ${NOT_CURRENT_WORDS}`,
  'mcp-channel': "the kit's read-only MCP server is not registered here — path questions and literal searches stay shell strings",
  'mcp-channel.differing': 'an "{server}" MCP entry is already declared here and DIFFERS from the registration this kit copy would write',
  agents: '{n} bundled subagent vehicle(s) not current (Claude Code) — {ro} read-only, {au} author, {ex} full-tool executor; the apply PREVIEWS first',
  'agents.not-current': '{n} kit agent file(s) in .claude/agents/ not current — each is written with the body the kit writes for it, with no question',
  'executor-vehicle': '{n} slot(s) configured subagent but the executor vehicle is {state}{reason} — every such slot runs solo until it is usable',
  attribution: 'AGENTS.md says attribution off but .claude/settings.json does not hide the harness trailer and PR text',
  'footprint-global': 'legacy kit ignore line(s) sit in {file} — they ignore kit paths in every repository here',
  'family-freshness': '{parts}',
  'sandbox-masks': '{n} sandbox mask(s) clutter git status — the managed exclude block is absent or stale',
  'sandbox-masks.stale-real': '{n} sandbox mask(s) clutter git status — the exclude block is stale; {m} fenced entr(ies) are REAL paths (a fresh apply drops them)',
  'worktrees-dir': 'write access to the worktrees parent dir {dir} is not confirmed — provision may still stop',
  'worktrees-dir.home': 'the worktrees parent dir {dir} is the home or holds it — the kit grants no write surface there',
  'spec-adoption': 'feature-spec store absent (docs/ai/specs) — no feature contract can govern a plan here yet; seed the store, or record the decline',
  'profile-gap': '{what}',
  'jev-connect': 'Jev (TypeSafe) is not connected: TYPESAFE_API_KEY is not in the environment the agent\'s commands run in',
  'jev-skill': 'Jev\'s vendor skill is not installed for every agent here: a skill root the kit fills is absent',
  'jev-skill.not-current': 'Jev\'s vendor skill is absent or behind the kit\'s pin in {n} agent skill root(s) beside a copy at a kit pin — written with no question',
  'spec-adoption.adopting': 'feature-spec store: {n} draft spec(s), no live contract — nothing governs a plan through it yet; land a live contract, or record the decline',
});

// ── the shape contract (D2): registry strings AND composed items stay one line under the cap ────
export const ITEM_LINE_CAP = 140;
export { SKIP_REASON_CAP };

const oneLineOf = (text) => String(text).replace(/\s*[\r\n]+\s*/g, ' ').trim();
// Scalar truncation-with-count — a capped value states what it dropped, never a silent cut.
// GUARANTEED result.length <= cap for every input/budget: when even the count note cannot fit
// the budget, the tail arm hard-slices to a bare ellipsis instead of overflowing.
const truncatedTo = (text, cap) => {
  if (text.length <= cap) return text;
  const note = (dropped) => `… (+${dropped} more chars)`;
  let keep = cap;
  while (keep > 0 && keep + note(text.length - keep).length > cap) keep -= 1;
  if (keep === 0) return cap <= 0 ? '' : `${text.slice(0, cap - 1)}…`;
  return text.slice(0, keep) + note(text.length - keep);
};
// List truncation-with-count: whole leading entries + " (+N more)" for the dropped tail; if even
// the first entry overflows, it is scalar-truncated so the count survives.
const capList = (entries, budget, sep = '; ') => {
  for (let take = entries.length; take >= 1; take -= 1) {
    const joined = entries.slice(0, take).join(sep);
    const tail = take < entries.length ? ` (+${entries.length - take} more)` : '';
    if (joined.length + tail.length <= budget) return joined + tail;
  }
  const tail = entries.length > 1 ? ` (+${entries.length - 1} more)` : '';
  return truncatedTo(entries[0], Math.max(0, budget - tail.length)) + tail;
};
// The char budget a template leaves for its placeholder values.
const templateBudget = (template) => ITEM_LINE_CAP - template.replace(/\{[A-Za-z]+\}/g, '').length;

// ── the frozen benefit registry (fact-true; pinned by tests) ────────────────────────────────────
const { [KIT_LINT_GATE_ID]: KIT_LINT_ITEM_BENEFIT, ...KIT_LINT_ARM_BENEFITS } = KIT_LINT_BENEFITS;
export const BENEFITS = Object.freeze({
  'velocity-core': 'velocity — all work stays in auto mode while the maintainer is away',
  'kit-tools-tier': "velocity — the kit's own read-only tools run promptless (audited, resolved-absolute tier)",
  'bridge-tier':
    'velocity — used bridges get <wrapper> * exclusions (codex-exec * if delegated), hosts, state dirs (allowWrite); reviews: code-mode allows',
  'autonomy-policy': 'clarity — the per-activity autonomy policy becomes an explicit, versioned declaration instead of implicit computed defaults',
  'autonomy-render': `velocity — confined commands auto-allow per your declared policy; ${DUAL_SECURITY_BENEFIT}`,
  'sandbox-provision': `velocity — confined ad-hoc commands stop prompting; ${DUAL_SECURITY_BENEFIT}`,
  'review-recipe': 'recipe coverage — the review AND execution recipes you configured actually run instead of silently degrading',
  'gates-declaration': 'velocity — your project’s gates run as ONE declared batch with a PASS/FAIL table',
  'gates-inert': 'honest gates — the declared matrix verifies your project instead of reporting green over a check that ran nothing',
  'source-size': 'maintainability — a module you can hold whole stays reviewable, and a justified size becomes a recorded exception with its reason',
  [KIT_LINT_GATE_ID]: KIT_LINT_ITEM_BENEFIT,
  ...SCRIPT_GATE_BENEFITS,
  'gate-hook': 'velocity — your own declared gate commands auto-approve byte-exactly (opt-in PreToolUse hook)',
  'core-seeds': 'control — read-only core commands return to the harness permission flow',
  'commit-guard': 'integrity — commits require the ONE green --final receipt at the exact staged fingerprint (consented pre-commit arm)',
  'hook-checks': 'enforcement — every commit runs the checks armed here, so their findings stop the commit',
  enforcement: 'enforcement — bundled checks and the pre-commit hook keep caps, archives, and the generated index current',
  'read-lane': 'velocity — pipes/chains of read-only commands are approved by the hook (opt-in, conservatively classified)',
  'state-block': 'no silent stalls — a turn ending on «you are not needed», or on work it never started, warns at once instead of waiting to be spotted',
  'stage-guard': 'prevention — a stage that writes no code cannot write it through the edit tools',
  'agent-model': 'visibility — a family name no longer hides the version an agent started on',
  'memory-note': 'prevention — a note without a private declaration prompts a check of where its contents belong',
  'mcp-channel': 'velocity — path facts and literal searches arrive as typed tool calls whose arguments are JSON fields, never a shell string',
  agents: 'cost and quiet — cheap-model mechanical work, no shell on a read-only vehicle or the author; the executor carries slices you verify',
  'executor-vehicle': 'carrier readiness — a slot you configured subagent dispatches the subagent it names instead of silently running solo',
  attribution: 'attribution — the harness adds no Co-Authored-By trailer, PR text or session link, as your AGENTS.md block requires',
  'footprint-global': 'hygiene — the legacy machine-global excludes stop ignoring kit paths in every other repository on this host',
  'family-freshness': 'currency — placed family members carry the latest shipped fixes and features',
  'sandbox-masks': 'zero clutter — a mask git ignores through the block leaves git status; a mount-only one leaves git add -A and the review fingerprint too',
  'worktrees-dir': 'parallel features — the host-specific write allowance or terminal fallback is surfaced before provision',
  'spec-adoption': 'contracts — a plan names the contract it builds to, and a change to a governed slice is visible at review instead of after it',
  'profile-gap': 'full flow — each difference from the reference profile is previewed by its own writer; a declined one returns only at a lineage step',
  'jev-connect': 'decisions — a typed choice with a confidence in under a second for your code and the agent\'s scripts, once for every project here',
  'jev-skill': 'the TypeSafe skill for Claude Code, Codex and Antigravity CLI, one pinned verified copy per agent root, from one command you run',
});
// The arms whose gain differs from their base item's (BENEFITS stays keyed by item key).
const HOOK_CURRENCY_BENEFIT = 'currency — a hook you wired runs the body the kit writes for it today';
export const VARIANT_BENEFITS = Object.freeze({
  'agents.not-current': 'currency — each kit agent file carries the body the kit writes for it today, model and effort where docs/ai/vehicles.json names them',
  'gate-hook.not-current': HOOK_CURRENCY_BENEFIT,
  'state-block.not-current': HOOK_CURRENCY_BENEFIT,
  'stage-guard.not-current': HOOK_CURRENCY_BENEFIT,
  'agent-model.not-current': HOOK_CURRENCY_BENEFIT,
  'memory-note.not-current': HOOK_CURRENCY_BENEFIT,
  'jev-skill.not-current': "currency — every agent skill root the kit fills holds the vendor skill at the kit's pin once a copy is placed",
  'source-size.layout': 'layout — justified piles past the layout limits become recorded exceptions with their reasons, so the commit hook can judge new ones once its layout line is armed',
  'source-size.piles': 'layout — each recorded pile gets a queue row that plans its cleanup, so the debt is ordered work in the queue, not only a record',
  ...KIT_LINT_ARM_BENEFITS,
});

// ── the CLOSED opt-in capability registry (OPT-IN-SHIPS-INVISIBLE) ──────────────────────────────
// 3.14.0 shipped a capability with every surface an AGENT reads and NO advisor entry, so `upgrade`
// told a user their setup was optimal while the thing that had just shipped sat unwired. Every other
// surface of a mode is drift-guarded; the advisor was the one that was not, and it is the only
// surface a user receives PASSIVELY.
//
// Keyed by CAPABILITY, not by mode: a per-mode registry cannot detect a new opt-in added INSIDE an
// already-registered mode (the read-lane belongs to mode `hook`), because the mode set does not move.
// Each id is DECLARED at its point of use in references/modes/<mode>.md and this registry is asserted
// set-equal to those declarations (test/advisor-coverage.test.mjs), mirroring the catalog ⟷ SKILL.md
// ⟷ mode-docs triangle commands.test.mjs already enforces.
//
// Every row carries EXACTLY ONE of `advisorKey` (the offer that observes its unconfigured state) or
// `exempt` (a stated reason it legitimately has none). Adding a capability ADDS a checked row; it
// never widens a blocklist.
export const OPT_IN_CAPABILITIES = Object.freeze([
  { id: 'velocity-core', mode: 'velocity', advisorKey: 'velocity-core' },
  { id: 'kit-tools-tier', mode: 'velocity', advisorKey: 'kit-tools-tier' },
  { id: 'bridge-tier', mode: 'velocity', advisorKey: 'bridge-tier' },
  { id: 'autonomy-render', mode: 'velocity', advisorKey: 'autonomy-render' },
  { id: 'autonomy-policy', mode: 'set-autonomy', advisorKey: 'autonomy-policy' },
  { id: 'sandbox-provision', mode: 'autonomy-doctor', advisorKey: 'sandbox-provision' },
  { id: 'gates-declaration', mode: 'gates', advisorKey: 'gates-declaration' },
  // A DECLARED matrix that verifies nothing is its own capability: the gates-declaration offer
  // converges the moment any gate exists, so it can never observe this state. The advisor key names
  // the state it reports (an inert declaration), the capability names what the user gains.
  { id: 'gates-verification', mode: 'gates', advisorKey: 'gates-inert' },
  // The source-size practice is accepted AS a gate — it needs no mode of its own, and its capability
  // is therefore declared where its declaration lives. It is the DISCOVERY lane for the practice on
  // every deployment, new and existing alike: nothing else tells a project the practice exists.
  { id: 'source-size', mode: 'gates', advisorKey: 'source-size' },
  { id: 'kit-lint', mode: 'gates', advisorKey: 'kit-lint' },
  { id: SCRIPT_GATE_ID, mode: 'gates', advisorKey: SCRIPT_GATE_ID },
  { id: 'gate-hook', mode: 'hook', advisorKey: 'gate-hook' },
  { id: 'core-seeds', mode: 'hook', advisorKey: 'core-seeds' },
  { id: 'read-lane', mode: 'hook', advisorKey: 'read-lane' },
  { id: 'commit-guard', mode: 'commit-guard', advisorKey: 'commit-guard' },
  { id: 'enforcement', mode: 'bootstrap', advisorKey: 'enforcement' },
  { id: 'hook-checks', mode: 'bootstrap', advisorKey: 'hook-checks' },
  { id: 'attribution', mode: 'bootstrap', advisorKey: 'attribution' },
  { id: 'footprint-global', mode: 'bootstrap', advisorKey: 'footprint-global' },
  { id: 'state-block', mode: 'state-block-guard', advisorKey: 'state-block' },
  { id: 'stage-guard', mode: 'hook', advisorKey: 'stage-guard' },
  { id: 'agent-model', mode: 'hook', advisorKey: 'agent-model' },
  { id: 'memory-note', mode: 'hook', advisorKey: 'memory-note' },
  { id: 'sandbox-masks', mode: 'sandbox-masks', advisorKey: 'sandbox-masks' },
  { id: 'mcp-channel', mode: 'mcp', advisorKey: 'mcp-channel' },
  { id: 'worktrees-dir', mode: 'worktrees', advisorKey: 'worktrees-dir' },
  { id: 'family-freshness', mode: 'upgrade', advisorKey: 'family-freshness' },
  // The feature-spec layer is delivered by upgrade's spec-layer ensure (there is no specs mode), so
  // its adoption state is declared where the store is seeded.
  { id: 'spec-adoption', mode: 'upgrade', advisorKey: 'spec-adoption' },
  { id: 'full-flow-profile', mode: 'upgrade', advisorKey: 'profile-gap' },
  { id: 'jev-connect', mode: 'jev', advisorKey: 'jev-connect' },
  { id: 'jev-skill', mode: 'jev', advisorKey: 'jev-skill' },
  { id: 'review-recipe', mode: 'set-recipe', advisorKey: 'review-recipe' },
  // The execute slot is a DISTINCT opt-in from the review slot, and the same probe reports both —
  // which is why the review-recipe benefit is worded for either slot rather than for review alone.
  { id: 'delegated-execution', mode: 'set-recipe', advisorKey: 'review-recipe' },
  { id: 'agents', mode: 'agents', advisorKey: 'agents' },
  // A DISTINCT capability from the offer above: the `agents` key writes a regular executor whose bytes differ,
  // but it never names a configured subagent slot that runs solo — over a component not placed it offers the
  // placement, and over a refusal (a symlinked executor, an unreadable docs/ai/vehicles.json) only its skip.
  { id: 'executor-vehicle', mode: 'agents', advisorKey: 'executor-vehicle' },
  // Exempt, not un-audited. `acceptEdits` auto-applies Edit/Write and auto-runs mkdir/touch/mv/cp:
  // a TRUST-POSTURE change. Velocity presents its full posture at its own consent moment;
  // the bridge tier separately seeds used bridges' allow rules, <wrapper> * exclusions
  // (codex-exec * where delegated), hosts and state dirs (allowWrite).
  {
    id: 'accept-edits',
    mode: 'velocity',
    exempt: 'a trust-posture change (auto-applied edits, auto-run mkdir/touch/mv/cp) — the kit never nudges a user toward weakening their own approval posture; velocity states the full posture at its own consent moment',
  },
  // Exempt for the mirror-image reason: the Fast tier bills at a higher credit rate, so an unprompted
  // offer would be the kit nudging the user to spend money.
  {
    id: 'codex-fast',
    mode: 'bridge-settings',
    exempt: 'a paid SPEND knob (the priority tier bills at a higher credit rate) — the kit never nudges a user toward spending money; bridge-settings surfaces it with its cost caveat when asked',
  },
].map((c) => Object.freeze(c)));

// A typed usage failure (exit 2) — the codebase's typed-error idiom (no classes).
const usageFail = (message) => Object.assign(new Error(message), { exitCode: 2 });

// ── item probes ──────────────────────────────────────────────────────────────────────────────────
// Each probe is independent and wrapped: a throw becomes a stated skipped-item line (never a crash,
// never a fabricated item); returning without adding means "nothing sub-optimal here".

const probeVelocityItems = ({ root, deps, add, skip }) => {
  const applyLine = (extra) => `node ${q(toolPath('velocity-profile.mjs'))} --apply${extra} --cwd ${q(root)}`;
  let preflight;
  try {
    preflight = preflightVelocityProfile({ cwd: root }, deps);
  } catch (err) {
    // One preflight failure (unsafe mode, malformed settings, symlinked .claude) skips all three
    // velocity items with the same stated reason.
    for (const key of ['velocity-core', 'kit-tools-tier', 'bridge-tier']) skip(key, err);
    return;
  }
  // The flagless core plan is pure filters over the successful preflight — it cannot throw, so it
  // deliberately carries NO defensive catch (a dead branch is not honesty; the preflight catch
  // above owns the real failure modes).
  const core = planVelocityProfile(preflight, {});
  if (core.askToAdd.length) {
    add('velocity-core', WHATS['velocity-core'], applyLine(''));
  }
  try {
    const kt = planVelocityProfile(preflight, { kitTools: true });
    if (kt.tierToAdd.length > 0) {
      add('kit-tools-tier', fillTemplate(WHATS['kit-tools-tier'], { n: kt.tierToAdd.length }), applyLine(' --kit-tools'));
    }
  } catch (err) {
    skip('kit-tools-tier', err);
  }
  try {
    const bt = planVelocityProfile(preflight, {
      bridgeTier: true, findWrapper: deps.findWrapper,
      bundleRoot: deps.bundleRoot, readdir: deps.readdir, readFile: deps.readFile,
      detect: deps.detect, env: deps.getenv ?? deps.env, home: deps.home,
    });
    const delta = bt.bridgeToAdd.length + bt.excludedToAdd.length + bt.hostsToAdd.length + bt.dirsToAdd.length;
    if (delta > 0) {
      const entrySeparator = ', ';
      const missing = [
        ['allow rules', bt.bridgeToAdd],
        ['exclusions', bt.excludedToAdd],
        ['hosts', bt.hostsToAdd],
        ['state dirs', bt.dirsToAdd],
      ].filter(([, entries]) => entries.length > 0)
        .map(([kind, entries]) => `${kind}: ${entries.join(entrySeparator)}`).join('; ');
      const executeMissing = [...bt.executeToAdd.excludedCommands, ...bt.executeToAdd.hosts, ...bt.executeToAdd.dirs];
      const executeDetail = executeMissing.length > 0
        ? `; the execution wrapper codex-exec needs: ${executeMissing.join(entrySeparator)}`
        : '';
      const hostCondition = (() => {
        try {
          return sandboxEnabled(preflight.projectSettings.data, preflight.localSettings.data)
            ? ` — once added, wired ${HOST_HONORS_QUALIFIER}`
            : '';
        } catch (err) {
          return ` — host condition unchecked: ${oneLineOf(err?.message ?? String(err))}`;
        }
      })();
      add(
        'bridge-tier',
        fillTemplate(WHATS['bridge-tier'], { n: delta }),
        applyLine(' --bridge-tier'),
        'bridge-tier',
        `missing — ${missing}${executeDetail}${hostCondition}`,
      );
    }
  } catch (err) {
    skip('bridge-tier', err);
  }
};

const probeAutonomyItems = ({ root, deps, add, skip }) => {
  let source = null;
  try {
    let config = null;
    ({ config, source } = loadAutonomy(root, deps.readFile ?? readFileSync, deps.lstat ?? lstatSync));
    // The STRUCTURAL seed (_README-only) declares nothing yet — a render item here would
    // overclaim (codex, Segment B). An EXPLICIT policy declaring the default values is a real
    // declaration: its render check still runs below (codex, Segment B closing).
    if (source !== 'none' && isSparseSeedConfig(config)) return;
    if (source === 'none') {
      add('autonomy-policy', fillTemplate(WHATS['autonomy-policy'], { path: AUTONOMY_REL }), '/agent-workflow-kit set-autonomy (run IN the target project — the conversational writer previews, then writes its docs/ai/autonomy.json)');
    }
  } catch (err) {
    skip('autonomy-policy', err);
    return; // a malformed policy also blocks the render check below — one stated reason is enough
  }
  if (source === 'none') return; // nothing to render-check without a declared policy (not a skip)
  try {
    const check = checkAutonomyProfile({ cwd: root }, deps);
    if (!check.inSync) {
      const drift = capList(check.drift, templateBudget(WHATS['autonomy-render']));
      add('autonomy-render', fillTemplate(WHATS['autonomy-render'], { drift }), `node ${q(toolPath('velocity-profile.mjs'))} --autonomy --apply --cwd ${q(root)}`);
    }
  } catch (err) {
    skip('autonomy-render', err);
  }
};

const probeSandboxProvision = ({ deps, add, skip, shared }) => {
  try {
    const p = probeSandboxAvailability(deps);
    if (p.available) return;
    const isExec = deps.isExecutable ?? isExecutableFile;
    const plan = deriveDoctorPlan({ probeResult: p, env: deps.env ?? process.env, isExec });
    const installable = plan.tuple !== null && plan.untrusted.length === 0 && !plan.envMissing
      && ((deps.euid ?? (() => process.geteuid?.()))() === 0 || TRUSTED_DIRS.some((dir) => isExec(join(dir, 'sudo'))));
    const variant = installable ? 'sandbox-provision.installable' : 'sandbox-provision';
    const reason = truncatedTo(oneLineOf(p.reason), templateBudget(WHATS[variant]) - (installable ? plan.tuple.length : 0));
    // The slot words the step from this tuple, the one the item's text names.
    shared.sandboxTuple = plan.tuple;
    add('sandbox-provision', fillTemplate(WHATS[variant], { reason, tuple: plan.tuple }), '', variant,
      installable ? null : 'on native Windows Claude Code runs no sandbox: this item takes no effect there',
    );
  } catch (err) {
    skip('sandbox-provision', err);
  }
};

const probeReviewRecipe = ({ root, deps, add, skip }) => {
  try {
    // The VALIDATED reader (Segment B): a schema-invalid config (unknown activity/slot,
    // bad recipe) throws here and becomes a stated skip — raw JSON.parse would silently ignore it.
    const { config } = loadConfig(root, deps.readFile ?? readFileSync, deps.lstat ?? lstatSync);
    const readiness = composeReadiness(root, { ...deps, detect: deps.detect ?? (() => detectBackends(deps)), onDetectError: (err) => { throw err; } });
    const degraded = [];
    for (const [activity, def] of Object.entries(ACTIVITIES)) {
      for (const slot of Object.keys(def.slots)) {
        if (config?.[activity]?.[slot] === 'subagent') continue; // the subagent vehicles have their own probe
        const r = resolveActivityRecipe({ config, readiness, activity, slot });
        if (r.degradedFrom) degraded.push(`${activity}.${slot}: configured ${r.degradedFrom} degrades to ${r.recipe} (${r.reason})`);
      }
    }
    if (degraded.length > 0) {
      add('review-recipe', fillTemplate(WHATS['review-recipe'], { degraded: capList(degraded, templateBudget(WHATS['review-recipe'])) }),
        composeStep('review-recipe', root));
    }
  } catch (err) {
    skip('review-recipe', err);
  }
};

// The kit arm of a WIRED hook (contract: init-project, part hook-writers): the writer's plain dry run,
// the call the danger check makes. A throw is the probe's stated skip; no planned place or replace
// renders nothing; a stale stamp beside one is the upgrade-first skip; otherwise the kit item.
const probeKitHook = ({ key, write, rel, root, deps, add }) => {
  const plan = write({ cwd: root, dryRun: true }, deps);
  if (!plan.placePlanned && !plan.replacePlanned) return;
  if (!plan.stampOk) throw upgradeFirst(plan.stamp);
  const variant = `${key}.not-current`;
  add(key, WHATS[variant], formsApply(variant, root), variant, `writes: ${rel}`);
};

const LOCAL_CORE_CURRENT_REASON = 'the placed hook no longer asks on these entries';

const probeCoreSeeds = ({ root, deps: dependencies, add, skip }) => {
  try {
    const { projectEntries, localEntries, hookWired, hookCurrent, hookChange } = planCoreSeeds({ root }, dependencies);
    if (!projectEntries.length && localEntries.length && hookWired && hookCurrent) {
      return skip('core-seeds', new Error(`${LOCAL_CORE_CURRENT_REASON}; ${describeCoreSeedRecovery({ root, projectEntries, localEntries, hookWired })}`));
    }
    if (!projectEntries.length) return;
    if (localEntries.length && hookChange) return skip('core-seeds', new Error(describeCoreSeedRecovery({ root, projectEntries, localEntries, hookWired })));
    add('core-seeds', fillTemplate(WHATS['core-seeds'], { n: projectEntries.length }), formsApply('core-seeds', root));
  } catch (error) {
    skip('core-seeds', error);
  }
};

// ONE rule for every fill preview the gate items render: name only the entries the fill would ACCEPT.
// An id the declaration already carries is refused as a collision, so an unrestricted preview over a
// declaration that carries a gate the offer also proposes hands the reader a lane that cannot converge.
const fillPreviewFor = (root, ids) =>
  `node ${q(toolPath('gates-init.mjs'))} --cwd ${q(root)}${ids.map((id) => ` --only ${id}`).join('')}`;

// The fill's own notes on the scripts its unit-tests guard withheld: each names the path and its remedy.
const listWithheldNotes = ({ notes, guardWithheld }) =>
  notes.filter((note) => guardWithheld.some(({ id }) => note.startsWith(`script gate ${id} withheld:`)));

const tracksProjectFile = (root, { env, spawn }) => hasTrackedProjectFile(root, { env, spawn });

// Answers whether the fill has an entry to offer; where it has none, records the wait, or the stated
// skip over a withheld script or an offer that cannot be computed.
const settleGatesOffer = ({ root, deps, skip, wait }) => {
  try {
    const offer = buildOffer(root, deps);
    if (offer.entries.length > 0) return true;
    if (offer.guardWithheld.length > 0) throw new Error(listWithheldNotes(offer).join(NOTE_SEPARATOR));
    wait(GATES_DECLARATION_KEY);
  } catch (error) {
    skip(GATES_DECLARATION_KEY, error);
  }
  return false;
};

const probeGates = ({ root, deps, add, skip, wait, shared }) => {
  const sg = surveyGateHook(root, deps);
  if (sg.error) skip('gate-hook', new Error(sg.error));
  try {
    // An ABSENT file and the seeded-EMPTY list are equally undeclared (Segment B); the
    // apply is the consent-gated gates-init PREVIEW (it proposes entries from the project's own
    // scripts and writes only on an explicit yes) — never the runner. gates-init writes ONLY with
    // --apply — the apply field stays a PURE executable command; the two-step preview semantics
    // live in WHAT, never as prose appended to the command.
    const undeclared = sg.error ? (loadDeclaration(root, deps).gates?.length ?? 0) === 0 : sg.declaredGates === 0;
    if (undeclared) {
      shared.gatesDeclarationRendered = settleGatesOffer({ root, deps, skip, wait })
        && add('gates-declaration', fillTemplate(WHATS['gates-declaration'], {}), fillPreviewFor(root, []));
    }
    if (sg.error) return;
    // A wired hook is accepted: its kit file is written current whatever the declaration says (an
    // unreadable one is the gates-inert probe's skip). An unwired one keeps the order of its offer.
    if (sg.wired) return probeKitHook({ key: 'gate-hook', write: writeGateHook, rel: HOOK_FILE_REL, root, deps, add });
    if (sg.declaredGates === null) throw new Error(sg.declarationError ?? 'gates.json present but unreadable');
    if (undeclared) return;
    const recovery = findBlockingRecovery(root, deps);
    if (recovery) return skip('gate-hook', new Error(recovery));
    add('gate-hook', fillTemplate(WHATS['gate-hook'], { n: sg.declaredGates }), `node ${q(toolPath('gate-hook.mjs'))} --apply --cwd ${q(root)}`);
  } catch (err) {
    skip(sg.error ? GATES_DECLARATION_KEY : 'gate-hook', err);
  }
};

// The INERT-DECLARATION item: a gate matrix that is declared, runs green, and verifies nothing.
// Both causes are read off the DECLARATION through the same predicates the runner and the fill
// decide with — the checker side through canonicalCheckerGates, the producer side through the
// closed matchesCoverageProducer — so the advisor can never disagree with what --final accepts.
//
// A declared CHECKER is answered first and alone, in the arms below: the DOMAIN arm when the pair is
// live, the marker arm when no producer exists anywhere on a tree the domain cannot reach, and cause
// A — the dead or mis-ordered pair — otherwise. Its remedy also resolves cause B, because a producer
// gate is not a kit checker. Cause A's apply follows what the FILL can actually do, which the
// D-8 placement rule changed: when the checker is the declaration's LAST gate and the project's own
// scripts yield an offerable producer, the fill now PLACES that producer before the checker, so the
// remedy is the ordinary consent-gated preview. Where no offerable producer exists, or the checker
// is not last, the arm is `gates-inert.unfillable`, the agent's step — the edit has no writer,
// because the fill never reorders entries it did not write.
//
// An ABSENT or EMPTY declaration belongs to the gates-declaration item; a malformed one throws out
// of the validated reader and becomes this probe's stated skip, never a guess.

const recordFillPreview = (shared, { rendered, ids }) => {
  if (rendered) shared.fillPreviewIds = [...(shared.fillPreviewIds ?? []), ...ids];
};

// The census, injectable WHOLE and only whole. Forwarding this probe's `deps` into the leaf would
// hand it whatever `spawn` another probe's fixture happens to inject, so a masks-probe stub would
// silently become this probe's git — the census takes its own default and a test replaces the
// function, never its seams. It THROWS on an unavailable tree; each call site below decides what
// that means there, because the two arms have different honest answers and one global fallback
// would be wrong for one of them.
const readCensus = (root, deps) => (deps.takeCensus ?? takeCensus)(root);

const describeUndeclaredCheck = (takenIds, withheldNotes) => {
  const facts = takenIds.length > 0 ? [`already declared by another gate: ${takenIds.join(', ')}`, ...withheldNotes] : withheldNotes;
  return facts.length > 0 ? facts.join(NOTE_SEPARATOR) : null;
};

// Every declared gate is a kit checker. Only an offered entry that is none resolves the item:
// declaring one more kit checker would fire it again on the next run.
const probeNoVerification = ({ root, deps, add, wait, shared }, gates) => {
  const what = fillTemplate(NO_VERIFICATION_WHAT, { n: gates.length });
  const declaredIds = gates.map(({ id }) => id);
  const offer = buildOffer(root, deps);
  const projectIds = offer.entries.filter((entry) => !isKitOwnedCheckerGate(entry, root)).map(({ id }) => id);
  const selectableIds = projectIds.filter((id) => !declaredIds.includes(id));
  if (selectableIds.length > 0) {
    const rendered = add(GATES_INERT_KEY, what, fillPreviewFor(root, selectableIds), NO_VERIFICATION_VARIANT);
    recordFillPreview(shared, { rendered, ids: selectableIds });
    return;
  }
  const hasProjectCheck = projectIds.length > 0 || offer.guardWithheld.length > 0;
  if (!hasProjectCheck && !tracksProjectFile(root, deps)) {
    wait(NO_VERIFICATION_VARIANT);
    return;
  }
  add(GATES_INERT_KEY, what, composeStep(UNDECLARED_CHECK_VARIANT, root), UNDECLARED_CHECK_VARIANT,
    describeUndeclaredCheck(projectIds, listWithheldNotes(offer)));
};

export const probeGatesInert = ({ root, deps, add, skip, wait, shared = {} }) => {
  try {
    const declaration = loadDeclaration(root, deps);
    if (declaration.outcome === 'missing') return;
    const gates = declaration.gates;
    if (gates.length === 0) return;
    const checkers = canonicalCheckerGates(gates, root);
    if (checkers.length > 0) {
      // ORDER decides, through the declaration's own shared predicate: a producer declared AFTER the
      // checker leaves it just as inert as no producer at all (it reads nothing, or stale bytes), and
      // only --final refuses that shape — a plain run reports every gate PASS.
      if (coverageProducerPrecedes(gates, gates.indexOf(checkers[0]), root)) {
        // The pair is LIVE, and that is exactly where the DOMAIN question becomes the honest one: the
        // checker's changed-line domain is `.mjs/.cjs/.js` by design, so on a tree dominated by what
        // that domain excludes, "certified" means "certified over the assessable minority". An
        // UNAVAILABLE census throws out of here into the stated-skip lane — no census, no optimality
        // claim; this is the ONE arm where nothing else would render, so a silent return would be the
        // false green one layer down.
        const census = readCensus(root, deps);
        if (census.verdict !== CENSUS_VERDICT.NARROW) return; // the domain reaches this tree — converged
        // The ack binds the FACT (verdict + the sorted unsupported extensions), never the counts: a
        // count-bound ack would re-fire on every added file and turn the acknowledgment into a nag.
        const fingerprint = factFingerprint(censusFact(census));
        if (readAckValue(root, deps, ACKS_COVERAGE_DOMAIN_KEY) === fingerprint) return; // acknowledged
        const ext = capList(census.unsupportedExtensions, templateBudget(WHATS['gates-inert.coverage-domain-narrow']), ', ');
        add(
          'gates-inert',
          fillTemplate(WHATS['gates-inert.coverage-domain-narrow'], { ext }),
          `node ${q(toolPath('ack-write.mjs'))} --lane coverage-domain --fingerprint ${fingerprint} --cwd ${q(root)}`,
          'gates-inert.coverage-domain-narrow',
        );
        return;
      }
      // The fill's own answer is needed BEFORE the arms split, because one of them makes a claim
      // about it. The PRODUCER entry is kept, not just its existence: a rendered preview must name it
      // with --only. A whole-offer apply collides by construction — the declaration already carries
      // the checker, and the offer carries it too — so an unrestricted preview would hand the reader
      // a lane that refuses instead of the one entry that resolves what the item just reported.
      // Read once and asked TWO different questions, because the two arms need different ones. The
      // fill's selectable entry is collision-filtered: an id the declaration already carries is
      // refused, so counting it would render a preview that cannot fix what the item just reported.
      // The EXPRESSIBILITY question is not filtered at all — a `node --test` script whose offered id
      // happens to be taken is still a suite the recognized producer set can express, and the narrow
      // arm's sentence would be false over it. An offer computation that throws reaches the probe's
      // stated-skip lane, which is the honest answer to "can the fill help here" when nobody knows.
      const declaredIds = new Set(gates.map((gate) => gate.id));
      const offer = buildOffer(root, deps);
      // A gate an earlier kit wrote that the upgrade moves, anywhere in the declaration, or a `node --test`
      // script the offer withheld on its unit-tests guard: the upgrade is the remedy, in place of the fill
      // preview and of both arms of the agent's step below — it moves the gate with no question, or a line of its report
      // names what stops it; the advisor predicts nothing about the run (spec coverage-producer, the remedy route).
      if (movableEarlierForm(gates) || offer.guardWithheld.length > 0) {
        add('gates-inert', fillTemplate(WHATS['gates-inert'], { id: truncatedTo(oneLineOf(checkers[0].id), templateBudget(WHATS['gates-inert'])) }), '/agent-workflow-kit upgrade');
        return;
      }
      const offered = offer.entries.filter((entry) => matchesCoverageProducer(entry.cmd));
      const producer = offered.find((entry) => !declaredIds.has(entry.id));
      // The dead pair on a tree the recognized producer set cannot speak for. It is deliberately NOT
      // the ordering arm: a producer that EXISTS but sits after the checker is one MOVE away from
      // working, and prescribing the marker there would teach the wrong fix — so this arm requires
      // no producer ANYWHERE in the declaration. The ack lane is closed to it on purpose: a dead pair
      // is broken, not narrow, and removing a producer after an acknowledgment lands right back here.
      //
      // The canonical checker ROWS are excluded from that search, and the exclusion is load-bearing:
      // producer-ness is POSITIONAL everywhere else in this family precisely so a marker on the
      // checker cannot self-pair, and an "anywhere" test without the exclusion re-opens exactly that
      // hole — a checker carrying its own marker would read as its own producer and route a dead pair
      // into the ordering arm.
      //
      // An OFFERED producer also disqualifies this arm, and that is the sharper condition of the
      // two. The census answers how much of the tree the coverage DOMAIN reaches; it says nothing
      // about producers at all. A TS-dominated project whose package.json still carries a
      // `node --test` script has both facts at once, and the arm must not fire over it. The test is
      // the UNFILTERED offer, not the fill's selectable entry: a collision on the offered id blocks
      // the preview without making the producer one bit less real.
      //
      // STATED RESIDUAL, and the reason this arm no longer claims INEXPRESSIBILITY: the fill screens
      // by terminating-class script NAME before it ever looks at a body, so `"ci": "node --test"` is
      // a recognizable producer the offer never carries. The arm therefore says only what it knows —
      // nothing declares one and nothing offers one — and its apply names that gap, because the
      // remedy there is a hand-declared gate rather than the marker.
      if (offered.length === 0 && !coverageProducerPrecedes(gates, gates.length, root)) {
        // An UNAVAILABLE census is NOT a skip here. The dead pair is a defect on any tree, and the
        // arm below states it truthfully — falling through keeps a non-git deployment byte-identical
        // to what it saw before this outcome existed, and still renders an item, so the flow-optimal
        // line stays blocked either way. Only THAT failure is absorbed: the census leaf tags its own
        // unavailability, and a bug reaching here would otherwise be laundered into an ordinary
        // diagnosis instead of surfacing.
        const narrow = (() => {
          try {
            return readCensus(root, deps).verdict === CENSUS_VERDICT.NARROW;
          } catch (err) {
            if (err?.code === 'CENSUS_UNAVAILABLE') return false;
            throw err;
          }
        })();
        if (narrow) {
          const id = truncatedTo(oneLineOf(checkers[0].id), templateBudget(WHATS['gates-inert.producer-unrecognized']));
          add(
            'gates-inert',
            fillTemplate(WHATS['gates-inert.producer-unrecognized'], { id }),
            composeStep('gates-inert.producer-unrecognized', root),
            'gates-inert.producer-unrecognized',
            `${id} has no producer declared and none offerable — the fill offers only terminating-class script names, so a recognized body under another name (a "ci" script running node --test) is declared as its own gate entry, never marked`,
          );
          return;
        }
      }
      const id = truncatedTo(oneLineOf(checkers[0].id), templateBudget(WHATS['gates-inert']));
      // The fill can only help when it would land the producer in the right place: the checker must
      // be LAST (that is the one position the placement rule inserts before) and the offer must
      // actually carry a producer the fill would ACCEPT (computed above).
      const checkerIsLast = checkers[0] === gates[gates.length - 1];
      // THREE ways the fill cannot help, and each needs its own sentence, because each names a
      // different edit for the reader to make. A checker that is not last blocks a placement even
      // when a producer is offerable — that is about POSITION, so it leads. An offered producer whose
      // id is already taken is not an absent one: the suite is expressible and the fill is merely
      // refused on the collision, so naming the conflicting id turns a dead end into a rename. Only
      // with neither of those is "no offerable producer exists here" a true sentence.
      const colliding = producer === undefined ? offered.find((entry) => declaredIds.has(entry.id)) : undefined;
      const blocked = !checkerIsLast
        ? `${id} is not the LAST declared gate, so there is no trailing position to place a producer before, and the fill never reorders entries it did not write`
        : colliding !== undefined
          ? `a producer IS offerable here, but its id "${colliding.id}" is already declared, so the fill refuses it as a collision — rename that gate, or repoint it at the producer form`
          : `no offerable producer exists here, and the fill never reorders entries it did not write`;
      if (checkerIsLast && producer) {
        const rendered = add('gates-inert', fillTemplate(WHATS['gates-inert'], { id }), fillPreviewFor(root, [producer.id]));
        recordFillPreview(shared, { rendered, ids: [producer.id] });
        return;
      }
      add('gates-inert', fillTemplate(WHATS['gates-inert.unfillable'], { id }), composeStep('gates-inert.unfillable', root),
        'gates-inert.unfillable', blocked);
      return;
    }
    // The source-size checker is one of the kit's OWN checkers, and it is deliberately NOT
    // review-dependent (it needs no receipt), so the review-dependent predicate alone cannot see it.
    // Left out, a matrix of nothing but that gate reads as carrying project verification — and a
    // project that just adopted the practice and declared nothing else would be told it is optimal.
    if (gates.every((gate) => isKitOwnedCheckerGate(gate, root))) probeNoVerification({ root, deps, add, wait, shared }, gates);
  } catch (err) {
    skip('gates-inert', err);
  }
};

// The SOURCE-SIZE offer (baseline-practices Plan 1). This is the practice's ONE discovery lane: the
// checker ships with the kit and, until a project declares its own scope, judges no file's lines, so
// without this item a deployment would never learn the practice exists — the same
// OPT-IN-SHIPS-INVISIBLE failure the capability registry was built for. New and existing deployments
// meet it identically, because the advisor section is mandatory at every upgrade.
//
// The probe asks what each declared cmd CLAIMS about this checker, in the three named outcomes —
// because the boolean it used to ask made a DELIBERATELY VENDORED copy read as "no source-size gate
// at all", and the remedy that false absence rendered (`--adopt`) then collides on the very id
// already in the declaration. A project with no config is exactly the project that needs to hear
// about the practice, so the offer waits over an absent config alone, and only while git tracks no
// project file. A missing declaration is not a skip — there is no source-size gate in it either.
//
// Precedence over a MIXED declaration is pinned and deterministic: any canonical match answers the
// practice question outright; else any tool-elsewhere claim; else the id collision; else the offer.
// A MINTED schema-1 config is asked first, ahead of the gate arms: the check stops on it whatever is
// declared. Its line carries no reason, since a pinned one would launder a raise; an unreadable
// config (null here) keeps today's arms, which report it.
const readSizeConfig = (root, deps) => {
  try {
    return loadSourceSizeConfig(root, deps);
  } catch {
    return null;
  }
};

// The layout setup's answer for the layout arm; its throw is a stated skip, and the other arms still speak.
const layoutSetupOrSkip = (root, deps, skip) => {
  try {
    return readLayoutSetup(root, deps);
  } catch (err) {
    skip('source-size.layout', err);
    return null;
  }
};

// The piles arm: write renders the item, held its stated skip, none nothing; its own throw is a stated skip.
const pilesArm = (root, declaration, deps, add, skip) => {
  try {
    const offer = readPileOffer(root, declaration, deps);
    if (offer.answer === 'write') {
      add('source-size', fillTemplate(WHATS['source-size.piles'], { n: offer.piles.length }),
        `node ${q(toolPath('source-size/piles-cli.mjs'))} --write --cwd ${q(root)}`, 'source-size.piles',
        `piles without a row: ${offer.piles.map(({ key }) => key).join(', ')}`);
    } else if (offer.answer === 'held') skip('source-size.piles', new Error(offer.text));
  } catch (err) {
    skip('source-size.piles', err);
  }
};

const probeSourceSize = ({ root, deps, add, skip, wait, shared }) => {
  try {
    const tool = toolPath('source-size-check.mjs');
    const loaded = readSizeConfig(root, deps);
    const recipe = presentHalves(loaded?.config).length > 0 ? REASON_AUTHOR_RECIPE : null;
    if (loaded?.state === 'minted' && loaded.config.schema === 1) {
      add('source-size', fillTemplate(WHATS['source-size.schema-1'], {}), `node ${q(tool)} --write-baseline --cwd ${q(root)}`, 'source-size.schema-1', REASON_AUTHOR_RECIPE);
      return;
    }
    // The layout arm, additive: the record renders as its own item ahead of the other arms; a held answer
    // no other arm speaks for is a stated skip, so the item's absence is explained in the run it goes.
    const setup = layoutSetupOrSkip(root, deps, skip);
    if (setup?.answer === 'record') {
      shared.layoutRecord = add('source-size', fillTemplate(WHATS['source-size.layout'], {}),
        `node ${q(tool)} ${setup.args.map(q).join(' ')} --cwd ${q(root)}`, 'source-size.layout', LAYOUT_RECORD_RECIPE);
    } else if (setup?.answer === 'held' && Object.hasOwn(LAYOUT_HELD, setup.reason)) skip('source-size.layout', new Error(LAYOUT_HELD[setup.reason](setup)));
    // One declaration read for the piles arm and the gate arms; where it throws, the gate arms rethrow it.
    let loadError = null;
    const declaration = (() => { try { return loadDeclaration(root, deps); } catch (err) { loadError = err; return { outcome: 'error', message: err.message }; } })();
    pilesArm(root, declaration, deps, add, skip);
    if (loadError !== null) throw loadError;
    const gates = declaration.outcome === 'loaded' ? declaration.gates : [];
    const mintReason = mintReasonOf(loaded?.config);
    const adoptLine = `node ${q(tool)} --adopt --reason "${mintReason}" --cwd ${q(root)}`;
    const claims = gates.map((gate) => ({ gate, claim: classifySourceSizeGate(gate.cmd, root) }));
    const canonical = claims.filter((c) => c.claim === CHECKER_CLAIM.CANONICAL);
    const elsewhere = claims.filter((c) => c.claim === CHECKER_CLAIM.ELSEWHERE);
    if (canonical.length > 0 || elsewhere.length > 0) {
      // A DECLARED gate is not the same fact as a working one: the checker refuses an authored
      // record, so a gate declared over one reds the matrix on every run, and over an
      // absent one it judges layout alone and no line. The declaration alone would report that deployment
      // as adopted and say nothing about the one thing wrong with it. The split changes NOTHING here —
      // the outcome, its attention class and its immunity to every ack are the same whichever copy runs.
      const { state } = loaded ?? loadSourceSizeConfig(root, deps);
      if (state !== 'minted') {
        // Only the way OUT differs. With the gate declared through another copy, `--adopt` would
        // mint the record and then be refused by the fill on the id it is already looking at, so the
        // rendered verb is the mint alone: the declaration is not the half that is missing.
        const mintLine = `node ${q(tool)} --write-baseline --reason "${mintReason}" --cwd ${q(root)}`;
        add('source-size', fillTemplate(WHATS['source-size.unminted'], { state }), canonical.length > 0 ? adoptLine : mintLine, 'source-size.unminted', recipe);
        return;
      }
      if (canonical.length > 0) return; // adopted through THIS copy and armed — converged
      // A vendored copy is a deployment CHOICE, not a defect: the practice runs, the realpath anchor
      // simply cannot see it as this advisor's own sibling (and never widens — that anchor is what
      // keeps a lookalike from certifying). So the convergence is an acknowledgment, never `--adopt`.
      // The fingerprint binds the claims as AUTHORED, sorted and de-duplicated — not the resolved
      // realpaths, which are machine-specific and would churn a committed ack between machines.
      const fingerprint = factFingerprint(JSON.stringify([...new Set(elsewhere.map((c) => c.gate.cmd))].sort()));
      if (readAckValue(root, deps, ACKS_SOURCE_SIZE_COPY_KEY) === fingerprint) return; // acknowledged
      add('source-size', fillTemplate(WHATS['source-size.adopted-elsewhere'], { n: elsewhere.length }),
        `node ${q(toolPath('ack-write.mjs'))} --lane source-size-copy --fingerprint ${fingerprint} --cwd ${q(root)}`,
        'source-size.adopted-elsewhere');
      return;
    }
    // The id SQUATTER — the id says the practice is declared, the cmd is not this checker under any
    // reading. `--adopt` here mints the record and is then refused by the fill on the id collision:
    // correct against a squatter, and useless as a RENDERED remedy, so this arm is the
    // agent's step, which names the edits that actually resolve it.
    if (gates.some((gate) => gate.id === SOURCE_SIZE_GATE_ID)) {
      add('source-size', fillTemplate(WHATS['source-size.id-squatter'], {}), composeStep('source-size.id-squatter', root),
        'source-size.id-squatter');
      return;
    }
    const isConfigAbsent = loaded?.state === SIZE_CONFIG_ABSENT;
    if (isConfigAbsent && !tracksProjectFile(root, deps)) {
      wait('source-size');
      return;
    }
    if (loaded?.state === 'minted') add('source-size', SOURCE_SIZE_KEPT_WHAT, `node ${q(tool)} --adopt --cwd ${q(root)}`, 'source-size', recipe);
    else add('source-size', fillTemplate(WHATS['source-size'], {}), adoptLine, 'source-size', isConfigAbsent ? SIZE_CONFIG_FIRST_RECIPE : recipe);
  } catch (err) {
    skip('source-size', err);
  }
};

// The D10 consumer surface: once the declaration is FINAL-capable (the canonical core checks
// present, the checker LAST — the run-gates helper is the one home of that rule), offer the
// consented commit-guard install — for a MANAGED guardless pre-commit hook AND for an absent one
// alike; an UNMANAGED hook is a loud skip naming the agent's step (never an overwrite offer); a
// non-final-capable declaration gets NO offer (an armed guard over a matrix that cannot mint a
// receipt would block every commit).
// The advisor asks git under its own process env; only the commit-guard apply passes the installer's.
const readHookState = (root, deps) => {
  const hook = readPreCommitLines(root, { ...deps, env: undefined });
  if (hook.state === 'unreadable') throw new Error(`${hook.path} is unreadable (${hook.code}) — the pre-commit hook cannot be judged`);
  return hook;
};
const reportAbsentInstaller = ({ key, root, deps, skip, wait }) => {
  if (enforcementAdmits(root, deps)) wait(key);
  else skip(key, new Error(absentInstallerReason));
};
const assertSafeToolsPath = () => {
  const unsafe = unsafeToolsPath(HERE);
  if (unsafe !== null) throw new Error(unsafe);
};
const assertPrintableToolsPath = () => {
  assertSafeToolsPath();
  const uncopyable = describeUncopyablePath(HERE);
  if (uncopyable !== undefined) throw new Error(uncopyable);
};
const describeForeignLines = (lineNumbers) => `line(s) ${lineNumbers.join(', ')} of the hook end on a kit check's comment and are not the kit's line, so the kit counts each as foreign while it stands; whether a foreign line stays, goes or is rewritten is your decision`;
// Over an unmanaged hook: the lines left to add under the agent's step; with none left, the foreign lines alone, or the layout line's wait.
const describeUnmanagedHook = ({ linesToAdd, foreignLineNumbers = [] }) => {
  const foreignNotes = foreignLineNumbers.length > 0 ? [describeForeignLines(foreignLineNumbers)] : [];
  if (linesToAdd.length > 0) return [[UNMANAGED_HOOK, ...foreignNotes, ADD_LINES_STEP].join(NOTE_SEPARATOR), ...linesToAdd].join('\n');
  return [UNMANAGED_HOOK, ...(foreignNotes.length > 0 ? foreignNotes : [LAYOUT_LINE_WAIT])].join(NOTE_SEPARATOR);
};

const probeCommitGuard = ({ root, deps, add, skip, wait }) => {
  try {
    const read = deps.readFile ?? readFileSync;
    const gatesRaw = (() => {
      try {
        return String(read(join(root, GATES), 'utf8'));
      } catch {
        return null;
      }
    })();
    if (gatesRaw === null) return; // undeclared — the gates-declaration item owns that story
    const gates = JSON.parse(gatesRaw).gates;
    if (!isFinalCapableDeclaration(gates, root)) return; // no receipt to guard yet — no offer
    if (!(deps.exists ?? existsSync)(join(root, INSTALLER_REL))) {
      reportAbsentInstaller({ key: 'commit-guard', root, deps, skip, wait });
      return;
    }
    const { state, armed } = readHookState(root, deps);
    if (armed || state === 'no-hooks-dir') return; // armed (managed or not), or not a git tree — converged
    if (state === 'unmanaged') {
      assertPrintableToolsPath();
      throw new Error(describeUnmanagedHook({ linesToAdd: [composeGuardLine(HERE)] }));
    }
    add('commit-guard', fillTemplate(WHATS['commit-guard'], {}), formsApply('commit-guard', root));
  } catch (err) {
    skip('commit-guard', err);
  }
};

// The hook-checks offer: the commit-guard probe's shape over the two answers the leaf asks, on disk.
const HOOK_CHECK_NAMES = { rules: 'project-rules check', layout: 'layout check', both: 'project-rules and layout checks' };
const probeHookChecks = ({ root, deps, add, skip, wait, shared }) => {
  try {
    if (!(deps.exists ?? existsSync)(join(root, DOCS_TREE))) return;
    assertSafeToolsPath();
    const hook = readHookState(root, deps);
    if (hook.state === 'no-hooks-dir') return;
    const switchCommand = hook.state === 'managed' && !hook.command;
    const answers = hookCheckAnswers(root, deps);
    const roles = plannedRoles(answers, hook).map(({ key }) => key);
    const waits = shared.layoutRecord === true && !hook.layoutArmed && !roles.includes('layout');
    if (roles.length === 0 && !waits && !switchCommand) return;
    if (hook.state === 'unmanaged') {
      assertPrintableToolsPath();
      throw new Error(describeUnmanagedHook({ linesToAdd: composeLinesToArm(answers, { hook, toolsDirectory: HERE }), foreignLineNumbers: hook.foreignLineNumbers }));
    }
    if (!(deps.exists ?? existsSync)(join(root, INSTALLER_REL))) {
      reportAbsentInstaller({ key: 'hook-checks', root, deps, skip, wait });
      return;
    }
    const missing = switchCommand ? missingHookCommandFile(root, deps) : undefined;
    if (missing) throw new Error(`${missing} is not a regular file — re-run /agent-workflow-kit upgrade, then apply this item again`);
    const keys = [...roles, ...(waits ? ['layout'] : [])];
    const checks = HOOK_CHECK_NAMES[keys.length === 2 ? 'both' : keys[0]];
    add('hook-checks', switchCommand ? HOOK_CHECKS_COMMAND : fillTemplate(WHATS['hook-checks'], { checks }), formsApply('hook-checks', root), 'hook-checks', waits ? HOOK_CHECKS_WAIT : null);
  } catch (err) {
    skip('hook-checks', err);
  }
};

const readEnforcementNode = (path, lstat) => {
  try {
    return lstat(path);
  } catch (err) {
    if (err?.code === ABSENT_CODE) return null;
    throw new Error(`${path}: ${err?.code ?? err?.message ?? err}`);
  }
};

// The enforcement offer's one admission: true when the item renders, false when nothing renders, and
// a throw names the skip.
const enforcementOffer = (root, deps) => {
  const lstat = deps.lstat ?? lstatSync;
  const docsAi = join(root, DOCS_TREE);
  const docsAiNode = readEnforcementNode(docsAi, lstat);
  if (docsAiNode === null) return false;
  if (!docsAiNode.isDirectory()) throw new Error(`${docsAi} is not a plain directory`);
  const evidence = probeNodeEvidence(root, lstat);
  if (evidence.state === NODE_EVIDENCE.PACKAGE_JSON || evidence.state === NODE_EVIDENCE.DEPLOYED_SCRIPTS) return false;
  if (evidence.state === NODE_EVIDENCE.UNREADABLE) throw new Error(`${root}: ${evidence.error}`);
  if (evidence.state !== NODE_EVIDENCE.NONE) throw new Error(`unknown Node-evidence state: ${evidence.state}`);
  if (evidence.wrongKind.length > 0) throw new Error(join(root, evidence.wrongKind[0]));
  const readDir = deps.readdir ?? readdirSync;
  const bundleRoot = deps.scriptsBundleRoot ?? ENFORCEMENT_BUNDLE_ROOT;
  // The bundle is complete when every segment of each deployed path stands in its folder's listing.
  const listings = new Map();
  const inBundle = (path) => path.split('/').every((name, at, parts) => {
    const folder = join(bundleRoot, ...parts.slice(0, at));
    if (!listings.has(folder)) listings.set(folder, readDir(folder));
    return listings.get(folder).includes(name);
  });
  if (!readDeployedScripts().every(({ path }) => inBundle(path))) throw new Error(`${bundleRoot}: a runnable enforcement script is missing`);
  // Evidence none with nothing of the wrong kind already proves the destination clean: every deployed path is a
  // probe, so each is absent and scripts/, the kit folder and each module folder are absent or plain directories.
  if (readHookState(root, deps).state === 'unmanaged') throw new Error(enforcementUnmanagedReason);
  return true;
};

export const enforcementAdmits = (root, deps = {}) => {
  try {
    return enforcementOffer(root, deps);
  } catch {
    return false;
  }
};

export const probeEnforcement = ({ root, deps, add, skip }) => {
  try {
    if (enforcementOffer(root, deps)) add('enforcement', ENFORCEMENT_WHAT, formsApply('enforcement', root));
  } catch (err) {
    skip('enforcement', err);
  }
};

// The read-lane preview follows acceptance of the gate hook; standing core entries beside an
// absent or differing hook block it until the hook can be made current by the kit route.
const probeReadLane = ({ root, deps, add, skip }) => {
  try {
    const sg = surveyGateHook(root, deps);
    if (sg.error) throw new Error(sg.error);
    if (!sg.wired || readReadLaneToggle(root, deps)) return;
    const recovery = findBlockingRecovery(root, deps);
    if (recovery) return skip('read-lane', new Error(recovery));
    add('read-lane', fillTemplate(WHATS['read-lane'], {}), `node ${q(toolPath('gate-hook.mjs'))} --read-lane --cwd ${q(root)}`);
  } catch (err) {
    skip('read-lane', err);
  }
};

// The state-block-guard offer (AD-075 · OPT-IN-SHIPS-INVISIBLE). This item exists because its absence
// fired: 3.14.0 shipped the detector with a mode doc, a catalog row and a README row — and no advisor
// entry — so `upgrade` reported «nothing is broken» to a user who did not have it. Its writer is
// state-block-hook.mjs; acceptance is that leaf's own isStopHookWired over both settings files, and
// a wired hook takes the kit arm.
const probeStateBlockHook = ({ root, deps, add, skip }) => {
  try {
    const project = readSettingsFile(join(root, SETTINGS_FILE), { ...deps, cwd: root });
    const local = readSettingsFile(join(root, SETTINGS_LOCAL_FILE), { ...deps, cwd: root });
    if (isStopHookWired(project.data) || isStopHookWired(local.data)) {
      probeKitHook({ key: 'state-block', write: writeStateBlockHook, rel: STATE_BLOCK_HOOK_FILE_REL, root, deps, add });
    } else {
      add(
        'state-block',
        fillTemplate(WHATS['state-block'], {}),
        `node ${q(toolPath('state-block-hook.mjs'))} --apply --cwd ${q(root)}`,
      );
    }
  } catch (err) {
    skip('state-block', err);
  }
};

const offerKitHook = ({ root, deps: dependencies, add, skip }, { key, write, isWired, hookFile, addOffer }) => {
  try {
    const settingsFiles = [SETTINGS_FILE, SETTINGS_LOCAL_FILE]
      .map((settingsFile) => readSettingsFile(join(root, settingsFile), { ...dependencies, cwd: root }));
    if (settingsFiles.some(({ data: settings }) => isWired(settings))) {
      probeKitHook({ key, write, rel: hookFile, root, deps: dependencies, add });
      return;
    }
    addOffer(WHATS[key], formsApply(key, root));
  } catch (error) {
    skip(key, error);
  }
};

const probeStageGuard = (probeContext) => offerKitHook(probeContext, {
  key: 'stage-guard',
  write: writeStageGuard,
  isWired: isStageGuardWired,
  hookFile: STAGE_GUARD_HOOK,
  addOffer: (what, apply) => probeContext.add('stage-guard', what, apply),
});

const probeAgentModel = (probeContext) => offerKitHook(probeContext, {
  key: 'agent-model',
  write: writeAgentModelReport,
  isWired: isAgentModelWired,
  hookFile: AGENT_MODEL_HOOK,
  addOffer: (what, apply) => probeContext.add('agent-model', what, apply),
});

const probeMemoryNote = (probeContext) => offerKitHook(probeContext, {
  key: 'memory-note',
  write: writeMemoryNoteCheck,
  isWired: isMemoryNoteWired,
  hookFile: MEMORY_NOTE_HOOK,
  addOffer: (what, apply) => probeContext.add('memory-note', what, apply),
});

// The cheap-agents offer (OPT-IN-SHIPS-INVISIBLE). This item exists because the coverage registry
// surfaced its absence: `agents` is the family's SECOND `.claude/` writer, the `help` Tune tail
// advertises it, and the advisor had no entry for it — so a user who never runs `help` never learned
// it existed while the advisor reported the deployment optimal. Found by the guard, not by an incident.
// The key renders by its state table (contract: kit/carriers, part agent-files) over the writer's
// plain dry run, the call the danger check makes: a throw is one stated skip naming the refusal; no
// planned file renders nothing; a stale stamp beside a planned file is the upgrade-first skip; over
// a component not accepted the OFFER to place, over an accepted one `agents.not-current`, kit lane.
const upgradeFirst = (stamp) => new Error(`run /agent-workflow-kit upgrade first (deployment stamp ${stamp ?? 'none'}, expected ${EXPECTED_WORKFLOW_VERSION})`);

const probeCheapAgents = ({ root, deps, add, skip, shared }) => {
  try {
    const result = writeCheapAgents({ cwd: root, dryRun: true }, deps);
    const planned = result.plan.filter((item) => item.action === 'place' || item.action === 're-derive');
    if (planned.length === 0) return; // converged
    if (!result.stampOk) throw upgradeFirst(result.stamp);
    if (agentsAccepted(root, { names: result.plan.map((item) => item.name), deps })) {
      // The detail names every file the apply writes, never truncated; the component is placed and the
      // known-footprint registry lists /.claude/agents/, so no hidden-mode follow-up rides it.
      shared.agentsNotCurrent = add('agents', fillTemplate(WHATS['agents.not-current'], { n: planned.length }),
        formsApply('agents.not-current', root), 'agents.not-current', `writes: ${planned.map((item) => item.rel).join(', ')}`);
      return;
    }
    // The offer counts the BUNDLED templates the plan would place. The writer's contract is «--dry-run
    // first, ALWAYS» (references/modes/agents.md), so the rendered line is the PREVIEW — the
    // dry-run-preview class the mode doc documents for the gates-declaration seeder, where the same
    // confirmation then runs the follow-up the preview prints. The hidden-mode reconcile rides the
    // detail, never the apply line: it is wrong to run on a VISIBLE deployment, and the apply slot
    // must stay one pure executable command.
    const bundled = new Set(readBundledAgents(deps).map((template) => template.name));
    const toPlace = planned.filter((item) => bundled.has(item.name));
    const executors = toPlace.filter((item) => item.name === EXECUTOR_VEHICLE).length;
    const authors = toPlace.filter((item) => item.name === AUTHOR_VEHICLE).length;
    add('agents', fillTemplate(WHATS.agents, { n: toPlace.length, ex: executors, au: authors, ro: toPlace.length - executors - authors }),
      `node ${q(toolPath('cheap-agents.mjs'))} --cwd ${q(root)}`, 'agents',
      `hidden-mode deployments only: after the --apply the preview prints, run node ${q(toolPath('hide-footprint.mjs'))} --dir ${q(root)} --reconcile so the placed .claude/agents/ stays invisible to git status`,
    );
  } catch (err) {
    skip('agents', err);
  }
};

// The subagent carrier's instrument per role (contract: kit/carriers). Neither neighbour can report this
// state: `probeReviewRecipe` skips a slot configured `subagent` by construction, and the `agents` key
// above names files to place or write, never a configured slot that runs solo. It yields to
// `agents.not-current`, whose apply writes the vehicles (the frozen order runs `agents` first).
const VEHICLE_BROKEN_STATES = Object.freeze(['missing', 'unusable']);
const VEHICLES_SOLO_LEAD = 'slot(s) configured subagent run solo — ';

const formatVehicleWhat = (broken) => {
  const count = broken.reduce((total, vehicle) => total + vehicle.count, 0);
  if (broken.every((vehicle) => vehicle.role === CARRY_ROLE)) {
    const { state, reason } = broken[0];
    const room = templateBudget(WHATS['executor-vehicle']) - String(count).length - state.length - 2;
    return fillTemplate(WHATS['executor-vehicle'], {
      n: count,
      state,
      reason: reason && room > 0 ? `: ${truncatedTo(reason, room)}` : '',
    });
  }
  const prefix = `${count} ${VEHICLES_SOLO_LEAD}`;
  const labels = broken.map(({ role, state }) => `${role === AUTHOR_ROLE ? 'author' : 'executor'} vehicle is ${state}`);
  const reasons = broken.filter(({ reason }) => reason).length;
  const room = ITEM_LINE_CAP - prefix.length - labels.join('; ').length - 2 * reasons;
  const reasonBudget = reasons ? Math.floor(room / reasons) : 0;
  return prefix + broken.map(({ reason }, index) =>
    labels[index] + (reason && reasonBudget > 0 ? `: ${truncatedTo(reason, reasonBudget)}` : '')).join('; ');
};

// The writer's plain dry run, the call the `agents` key makes: its refusal is the last precondition.
const writerBlock = (root, deps) => {
  try {
    writeCheapAgents({ cwd: root, dryRun: true }, deps);
    return null;
  } catch (err) {
    return safeLine(err?.message ?? String(err));
  }
};

const HIDDEN_AGENTS_FOLLOW_UP = (root) => `hidden-mode deployments only: after the apply, run node ${q(toolPath('hide-footprint.mjs'))} --dir ${q(root)} --reconcile so the placed .claude/agents/ stays invisible to git status`;

const probeExecutorVehicle = ({ root, deps, add, skip, shared }) => {
  try {
    // The VALIDATED reader, as probeReviewRecipe uses it: a schema-invalid config is a stated skip,
    // never an item computed over a shape nothing accepted.
    const { config } = loadConfig(root, deps.readFile ?? readFileSync, deps.lstat ?? lstatSync);
    const configured = Object.entries(ACTIVITIES).flatMap(([activity, def]) =>
      Object.keys(def.slots).filter((slot) => config?.[activity]?.[slot] === 'subagent').map((slot) => slotRole(activity, slot)));
    if (configured.length === 0 || shared?.agentsNotCurrent) return;
    const broken = [];
    const authorCount = configured.filter((role) => role === AUTHOR_ROLE).length;
    if (authorCount > 0) {
      const survey = (deps.surveyAuthorVehicle ?? surveyAuthorVehicle)(root, deps);
      if (survey.state !== 'placed') broken.push({ role: AUTHOR_ROLE, count: authorCount, state: survey.state, reason: safeLine(survey.reason ?? '') });
    }
    const carryCount = configured.filter((role) => role === CARRY_ROLE).length;
    if (carryCount > 0) {
      const survey = (deps.surveyVehicle ?? surveyExecutorVehicle)(root, deps);
      if (VEHICLE_BROKEN_STATES.includes(survey.state)) broken.push({ role: CARRY_ROLE, count: carryCount, state: survey.state, reason: safeLine(survey.reason ?? '') });
    }
    if (broken.length === 0) return;
    const { posture, reason: settingsReason } = readExecutorPosture(root, deps);
    const stamp = readStamp(join(root, WORKFLOW_STAMP), readFsDeps(deps));
    const preconditions = [
      ...(stamp === EXPECTED_WORKFLOW_VERSION ? [] : [upgradeFirst(stamp).message]),
      ...(posture === null ? [`${safeLine(settingsReason)} — fix that`] : []),
    ];
    // The writer refuses on ANY kit agent path it cannot touch (a linked configured lens blocks a
    // missing executor's placement too), so its plain dry run is the last precondition, skipped when
    // the posture is already unreadable so that reason is named once.
    const blocked = posture === null ? null : writerBlock(root, deps);
    if (blocked) preconditions.push(`${blocked} — fix that`);
    add(
      'executor-vehicle',
      formatVehicleWhat(broken),
      // The writer places a missing vehicle and writes a placed author or executor whose bytes differ from the kit's body (an invalid
      // frontmatter or read-only tools included), so those states need no precondition; every precondition above is a refusal the apply would meet.
      `node ${q(toolPath('cheap-agents.mjs'))} --apply --cwd ${q(root)}`,
      'executor-vehicle',
      `${preconditions.length ? `precondition: ${preconditions.join('; ')}; ` : ''}${HIDDEN_AGENTS_FOLLOW_UP(root)}`,
    );
  } catch (err) {
    skip('executor-vehicle', err);
  }
};

const probeFamilyFreshness = ({ deps, add, skip }) => {
  try {
    const survey = deps.surveyFamily ?? surveyFamily;
    const rows = survey(deps);
    const behind = rows.filter((r) => r.freshness === 'behind');
    const caveated = rows.filter((r) => (r.caveats ?? []).length > 0 && r.freshness !== 'behind');
    // freshness 'unknown' with NO caveat = a compare probe FAILED silently (the memory
    // template-probe lane) — dropping the row would let the flow-optimal claim ride a failed
    // check; it becomes a stated skip. 'not-checked' is a deliberately unprobed surface, not a failure.
    const unknownUncaveated = rows.filter((r) => r.freshness === 'unknown' && (r.caveats ?? []).length === 0);
    if (unknownUncaveated.length > 0) {
      skip('family-freshness', new Error(`freshness unknown for ${unknownUncaveated.map((r) => r.name).join(', ')} — the compare probe failed; npx @sabaiway/agent-workflow-kit@latest init refreshes/repairs the install`));
    }
    if (behind.length === 0 && caveated.length === 0) return;
    const parts = [
      ...behind.map((r) => `${r.name} ${r.version ?? '?'} is behind its bundled copy`),
      // ALL caveats per row — a memory missing BOTH templates must not drop the second (codex).
      ...caveated.map((r) => `${r.name}: ${r.caveats.join('; ')}`),
    ];
    add('family-freshness', fillTemplate(WHATS['family-freshness'], { parts: capList(parts, templateBudget(WHATS['family-freshness'])) }), 'npx @sabaiway/agent-workflow-kit@latest init');
  } catch (err) {
    skip('family-freshness', err);
  }
};

const probeMasksItem = ({ root, deps, add, skip }) => {
  try {
    const p = probeSandboxMasks({ cwd: root, ...deps });
    if (p == null) return; // not a git work tree — the lane is N/A, not sub-optimal
    if (!needsMasksApply(p)) return;
    const variant = p.staleReal.length > 0 ? 'sandbox-masks.stale-real' : 'sandbox-masks';
    // A stale-real-only fence (EMPTY derivation over a non-empty block) makes the plain --apply
    // REFUSE — the exact one-liner must carry --clear there (Segment B).
    const apply = p.masks.length === 0 && p.staleReal.length > 0 ? `${p.applyCmd} --clear` : p.applyCmd;
    const unfenced = p.fence.state === 'ok' && p.mountOnly.some((rel) => !p.fence.body.map(patternToRel).includes(rel));
    add('sandbox-masks', fillTemplate(WHATS[variant], { n: p.masks.length, m: p.staleReal.length }), apply, unfenced ? 'sandbox-masks.unfenced-mount' : 'sandbox-masks');
  } catch (err) {
    skip('sandbox-masks', err);
  }
};

// probeAgyAdddir is GONE, not silenced. It offered to arm AGY_REVIEW_ALLOW_ADDDIR with the benefit
// "large reviews — an oversized agy code review offloads to a staging dir instead of refusing".
// Headless agy AUTO-DENIES its own read_file tool, so that lane could return a confident fabrication
// (two BLOCKING findings citing lines of a file that has none, observed) or an empty SHIP, with no
// way to tell — the advisor was recommending the one lane whose failure mode is undetectable. The
// knob is retired in the wrappers (recognized, arms nothing) and an oversized code review is now a
// chunked feed with a per-part delivery proof, so there is nothing left to offer.

// The NEUTRAL recipe fingerprint (D4): a hash over the resolved hosts ∪ dirs data — an
// acknowledgement token, never a security key. Canonical form is HOME-SYMBOLIC: an
// absolute dir under the resolved home canonicalizes BACK to its `~/…` form and tilde forms stay
// symbolic — so `~/.codex` and its absolute expansion acknowledge the SAME recipe AND the default
// recipe's fingerprint is identical across machines/users (a committed project-scope ack never
// churns between them); only a genuinely-outside-home absolute override stays absolute
// (machine-specific by nature). Any change to the recipe re-fires the item.
export const recipeFingerprint = ({ hosts, dirs, home }) => {
  const norm = (dir) => homeRelative(dir, home);
  return factFingerprint(JSON.stringify({ hosts: [...hosts].sort(), dirs: [...new Set(dirs.map(norm))].sort() }));
};

// The ack store (D4; AD-055 Part I) is the kit-owned ack channel. An ack lane exists for a state the
// maintainer can only ANSWER, never converge — a dead checker/producer pair is fixed, not acknowledged,
// so no lane names it. The store's path, keys, lane registry and reader are ack-store.mjs.

// The opt-in read-lane toggle file (AD-055 Part II) — the SAME kit-owned docs/ai/lanes.json the
// placed hook reads live. The read-lane item offers to enable it once the hook is wired.
export const LANES_FILE = LANES;
export const READ_LANE_KEY = 'readLane';

// The state-block-guard wiring the advisor looks for is the writer leaf's own rule (any Stop entry of
// either settings file running the runtime); the two constants are re-exported for their readers.
export { STATE_BLOCK_HOOK_COMMAND, STATE_BLOCK_HOOK_RUNTIME };

// Read the opt-in read-lane toggle for the read-lane item. An ABSENT file (or absent docs/ai) →
// false (the lane is off — offer it). `readLane === true` → enabled (converged). A parse/IO error on
// an EXISTING file, a symlinked ancestor/leaf, an escape, or a non-object root THROWS — the probe
// turns it into a stated skip (a BROKEN toggle the writer would refuse to overwrite is not "off").
// A present-but-non-boolean value is a valid store the writer merges → false (offer), never a skip.
const readReadLaneToggle = (root, deps) => {
  const readFile = deps.readFile ?? readFileSync;
  const lstat = deps.lstat ?? lstatSync;
  const absPath = join(root, LANES_FILE);
  let st;
  try {
    assertContainedRealPath(root, absPath, { lstat }); // symlinked root/ancestor/leaf or escape → throws
    st = lstat(absPath);
  } catch (err) {
    if (err?.code === 'ENOENT') return false; // genuinely absent — the lane is off, offer it
    throw err; // a symlinked ancestor/leaf, an escape, or a real IO error — stated skip
  }
  if (!st.isFile()) {
    throw new Error(`${LANES_FILE} is not a regular file — refusing to read it`);
  }
  const parsed = JSON.parse(readFile(absPath, 'utf8'));
  if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`${LANES_FILE}: expected a JSON object`);
  }
  return parsed[READ_LANE_KEY] === true;
};

// D3: the risk-marked keys — every key here has a per-item posture note in the mode doc, surfaced
// at the consent moment; the static contract test asserts EXACT bidirectional coverage
// (risk-marked keys == mode-doc note keys — a dropped note goes red, not silent).
export const RISK_NOTED_KEYS = Object.freeze(['bridge-tier', 'read-lane', 'worktrees-dir', 'gates-inert', 'source-size', 'kit-lint', 'gate-hook', 'core-seeds', 'stage-guard', 'agent-model', 'memory-note', 'mcp-channel', 'spec-adoption', 'enforcement', 'hook-checks', 'profile-gap', 'jev-connect', 'jev-skill', 'attribution', 'footprint-global']);

// The feature-spec layer's adoption state (contract: kit/spec-adoption). The canon lets a plan cite
// zero governing specs while a project adopts the layer, and nothing ever said whether adoption had
// started — an owner found the store absent only by asking. The survey reads the store through
// spec-check's own census; a recorded decline (the `spec-adoption` ack lane) is the fact that
// silences the item, and an unreadable store is a stated skip so the flow-optimal line never renders
// over it. The not-adopted apply is the spec-layer ensure; the decline preview rides the recipe line.
// The one opening of every offer's decline alternative: a chat write the agent runs on the user's decline.
export const DECLINE_ALTERNATIVE = 'decline alternative (asked apart, before the confirmation; on your decline the agent records it instead of the apply, never after it): ';
export const probeSpecAdoption = ({ root, deps, add, skip }) => {
  try {
    const survey = surveySpecAdoption(root, deps);
    if (survey.state === ADOPTION.UNREADABLE) {
      skip('spec-adoption', new Error(`${survey.reason} — the adoption state under ${SPEC_STORE_DIR_REL} cannot be judged`));
      return;
    }
    if (survey.state === ADOPTION.ADOPTED || readDeclineAck(root, deps)) return;
    const decline = `node ${q(toolPath('ack-write.mjs'))} --lane ${SPEC_ADOPTION_LANE} --fingerprint ${declineFingerprint()} --cwd ${q(root)}`;
    if (survey.state === ADOPTION.NOT_ADOPTED) {
      add(
        'spec-adoption',
        fillTemplate(WHATS['spec-adoption'], {}),
        `node ${q(toolPath('ensure-configs.mjs'))} --reconcile --only ${SPEC_LAYER_ENSURE} --cwd ${q(root)}`,
        'spec-adoption',
        `${DECLINE_ALTERNATIVE}${decline}`,
      );
      return;
    }
    add('spec-adoption', fillTemplate(WHATS['spec-adoption.adopting'], { n: survey.draft }), decline, 'spec-adoption.adopting');
  } catch (err) {
    skip('spec-adoption', err);
  }
};

// D7 lane 1 — the DECLARATION confirmation. A settings entry is not proof of writable CAPABILITY
// (runtime truth stays with the provision preflight's real create+delete probe); it is proof the
// maintainer applied this item's own advice, which is what the item may converge on. Both scopes
// are consulted, as everywhere else here; a malformed store THROWS → the probe's stated skip.
// readSettingsFile only filters ENOENT — it rejects neither a symlink nor a non-regular target, and
// then reads THROUGH the link. A declaration is a CONVERGENCE signal here, so an unguarded read
// would let a store outside the project silence the item (and a FIFO would block the advisor).
// Guard the WHOLE path chain no-follow and require a regular file BEFORE the read; ENOENT stays the
// normal not-declared fall-through, everything else becomes the probe's stated skip.
const readDeclarationScope = (root, rel, deps) => {
  const lstat = deps.lstat ?? lstatSync;
  const absPath = join(root, rel);
  let st;
  try {
    assertContainedRealPath(root, absPath, { lstat });
    st = lstat(absPath);
  } catch (err) {
    if (err?.code === 'ENOENT') return null;
    throw err;
  }
  if (!st.isFile()) throw new Error(`${rel} is not a regular file — refusing to read it`);
  return readSettingsFile(absPath, { ...deps, cwd: root });
};

// Fail-closed shape check BEFORE any coverage test — UNIFORMLY, over the whole array: a declaration
// that suppresses a recommendation is never PARTIALLY trusted, so one bad entry invalidates the
// whole list rather than being filtered away beside a good one. An empty or whitespace-only entry is
// invalid too: it is meaningless to a host, but would resolve to the project root here and silence
// the item for any probe dir inside the repo. An ABSENT allowWrite is simply nothing declared.
const declaredWritableDirs = (scope, rel) => {
  const filesystem = scope?.data?.sandbox?.filesystem;
  if (filesystem === null || typeof filesystem !== 'object' || Array.isArray(filesystem)) return [];
  const { allowWrite } = filesystem;
  if (allowWrite === undefined) return [];
  if (!Array.isArray(allowWrite) || !allowWrite.every(isResolvableDeclaredEntry)) {
    throw new Error(`${rel}: sandbox.filesystem.allowWrite must be an array of non-empty strings`);
  }
  return allowWrite;
};

const declaresWritableDir = (root, probeDir, deps) => {
  const home = deps.home ?? homedir();
  // Both scopes are READ and SHAPE-CHECKED (never short-circuited) so the guards screen each one —
  // a malformed second scope must not hide behind a converging first.
  const declared = [SETTINGS_FILE, SETTINGS_LOCAL_FILE].map((rel) =>
    declaredWritableDirs(readDeclarationScope(root, rel, deps), rel),
  );
  return declared.some((entries) =>
    entries.some((entry) => dirCovers(resolveDeclaredDir(entry, { home, root }), probeDir)),
  );
};

// D7 lane 2 — the ack fallback for a host that ignores the settings key, bound to the PROBED DIR
// through the worktrees-dir fingerprint's home-symbolic canonicalization, so a home-anchored dir
// acks portably. The binding is to the RESOLVED probe dir, so the
// item re-fires only when that resolved dir changes — two ABSENT parentDir values sharing an
// existing ancestor resolve to the same dir and keep the same ack.
export const worktreesDirFingerprint = (probeDir, home) => recipeFingerprint({ hosts: [], dirs: [probeDir], home });

const WORKTREES_ACK_FALLBACK = 'ack fallback, only on your word that this host ignores the settings key, instead of the grant: ';

// The worktrees-dir item, by the table of spec bridges/velocity-profile, part worktrees-grant: the grant
// names the parent itself; the probe dir (its nearest existing ancestor) serves the convergence alone.
const probeWorktreesDir = ({ root, deps, add, skip }) => {
  try {
    const grantDir = worktreesGrantDir(root, deps);
    const probeDir = nearestExistingDir(grantDir, deps);
    const hostSignal = deps.canWriteDir?.(probeDir);
    if (hostSignal === true) return;
    const home = deps.home ?? homedir();
    if (worktreesGrantHoldsHome(grantDir, home, deps)) {
      const dir = truncatedTo(oneLineOf(grantDir), templateBudget(WHATS['worktrees-dir.home']));
      add('worktrees-dir', fillTemplate(WHATS['worktrees-dir.home'], { dir }), '', 'worktrees-dir.home');
      return;
    }
    const fingerprint = worktreesDirFingerprint(probeDir, home);
    if (hostSignal !== false) {
      if (declaresWritableDir(root, probeDir, deps)) return;
      if (readAckValue(root, deps, ACKS_WORKTREES_DIR_KEY) === fingerprint) return;
    }
    const dir = truncatedTo(oneLineOf(grantDir), templateBudget(WHATS['worktrees-dir']));
    const ack = `node ${q(toolPath('ack-write.mjs'))} --lane worktrees-dir --fingerprint ${fingerprint} --cwd ${q(root)}`;
    add('worktrees-dir', fillTemplate(WHATS['worktrees-dir'], { dir }), ack, 'worktrees-dir',
      hostSignal === false ? null : `${WORKTREES_ACK_FALLBACK}${ack}`);
  } catch (err) {
    skip('worktrees-dir', err);
  }
};

// The typed-channel item. It asks the READ-ONLY registration leaf and nothing else — importing the
// writer would pull the atomic-write core into the advisor's graph (read-graph-purity.test.mjs).
const probeMcpChannel = ({ root, deps, add, skip }) => {
  try {
    const registration = readRegistration(root, deps);
    // A target we could not read is never turned into a verdict about what it contains.
    const assertReadable = (target) => {
      if (target.state === MCP_STATE.FOREIGN) throw new Error(`${target.rel} is a ${target.className} — refusing to read through it`);
      if (target.state === MCP_STATE.MALFORMED) throw new Error(`${target.rel} is ${target.reason}`);
      if (target.state === MCP_STATE.UNREADABLE) throw new Error(`${target.rel} cannot be read (${target.reason})`);
    };
    const preview = `node ${q(toolPath('mcp.mjs'))} --cwd ${q(root)}`;
    // ORDER: the `.mcp.json` half is judged and REPORTED on its own before anything about the
    // settings half can end the probe. A differing entry is fully observable, and an unreadable
    // settings file says nothing about it — returning on the settings mask first hid it.
    assertReadable(registration.mcpJson);
    if (registration.mcpJson.differs) {
      add(
        'mcp-channel',
        fillTemplate(WHATS['mcp-channel.differing'], { server: MCP_SERVER_NAME }),
        preview,
        'mcp-channel.differing',
      );
      return;
    }
    assertReadable(registration.settings);
    if (registration.registered) return;
    add('mcp-channel', fillTemplate(WHATS['mcp-channel'], {}), preview);
  } catch (err) {
    skip('mcp-channel', err);
  }
};

// The Jev offer (contract: kit/jev-guide, part jev-offer). The key is judged first, through the facts leaf's one rule over
// the injected environment.
export const probeJevConnect = ({ root, deps, add, skip }) => {
  try {
    const env = deps.getenv ?? {};
    if (deps.keySet === true || keySet(env)) return;
    if (readAckValue(root, deps, ACKS_JEV_CONNECT_KEY) === JEV_CONNECT_DECLINE) return;
    const host = deps.jevHost ?? {};
    const place = placeOf({ env, platform: host.platform, hostname: host.hostname, container: host.container });
    const decline = `node ${q(toolPath('ack-write.mjs'))} --lane jev-connect --fingerprint ${JEV_CONNECT_DECLINE} --cwd ${q(root)}`;
    add('jev-connect', WHATS['jev-connect'], applySlot('jev-connect', { toolsDir: HERE }).apply, 'jev-connect',
      `${place ? `run the apply in ${place}; ` : ''}${DECLINE_ALTERNATIVE}${decline}`);
  } catch (err) {
    skip('jev-connect', err);
  }
};

// The Jev skill (contract: kit/jev-guide, parts jev-offer and jev-copy). The targets are judged whatever the key; a
// component a copy at a kit pin accepts renders the kit item, written with no question, and reads no key and no ack;
// otherwise the offer, only once the key is set, so the offer and jev-connect never show together. The apply is the lane leaf's checked slot.
export const probeJevSkill = ({ root, deps, add, skip }) => {
  try {
    const env = deps.getenv ?? {};
    const host = deps.jevHost ?? {};
    if (typeof host.home !== 'string' || host.home === '') return;
    const pins = deps.jevPins ?? SKILL_PINS;
    const { dir, note } = claudeDirOf(env, host.home, host.platform);
    const io = { lstat: deps.lstat ?? lstatSync, readdir: deps.readdir ?? readdirSync, readFile: deps.readFile ?? readFileSync, pins };
    const judged = skillTargets({ home: host.home, claudeDir: dir }).map((target) => ({ ...target, ...skillState(target, io) }));
    const accepted = skillAccepted(judged);
    const planned = judged.filter(({ state }) => state === 'absent' || state === 'earlier');
    if (planned.length === 0) return;
    let decline = null;
    if (!accepted) {
      if (deps.keySet !== true && !keySet(env)) return;
      decline = factFingerprint(`${JEV_SKILL_DECLINED}${pins[0].tag}`);
      if (readAckValue(root, deps, ACKS_JEV_SKILL_KEY) === decline) return;
    }
    const line = skillLine(HERE, host.platform, dir);
    if (line === '') {
      skip('jev-skill', new Error(NO_APPLY_LINE));
      return;
    }
    const foreign = judged.filter(({ state }) => state === 'foreign');
    if (accepted) {
      const recipe = [`writes: ${planned.map(({ path }) => printable(path)).join(', ')}`,
        ...foreign.map(({ path, reason }) => `left untouched: ${printable(path)} — ${printable(reason)}`), ...(note ? [note] : [])];
      add('jev-skill', fillTemplate(WHATS['jev-skill.not-current'], { n: planned.length }), line, 'jev-skill.not-current', recipe.join('; '));
      return;
    }
    const place = placeOf({ env, platform: host.platform, hostname: host.hostname, container: host.container });
    const untouched = foreign.map(({ path, reason }) => `left untouched: ${printable(path)} — ${printable(reason)}; `).join('');
    const record = `node ${q(toolPath('ack-write.mjs'))} --lane jev-skill --fingerprint ${decline} --cwd ${q(root)}`;
    add('jev-skill', WHATS['jev-skill'], line, 'jev-skill',
      `${place ? `run the apply in ${place}; ` : ''}${untouched}${note ? `${note}; ` : ''}${DECLINE_ALTERNATIVE}${record}`);
  } catch (err) {
    skip('jev-skill', err);
  }
};

export const probeProfileGaps = ({ root, deps, add, skip }) => {
  try {
    const { gaps, skips } = composeProfileGapScreen({ root, deps });
    for (const { what, apply } of gaps) add('profile-gap', what, apply);
    for (const reason of skips) skip('profile-gap', new Error(reason));
  } catch (err) {
    skip('profile-gap', err);
  }
};

// The attribution item by its table (spec init-project, part in-session-writes): a choice of off the
// effective settings do not honour; the writer's preflight runs before it renders, so no rendered check always exits 3.
const probeAttribution = ({ root, deps, add, skip }) => {
  try {
    if (readAttributionChoice(root, deps) !== 'off') return;
    const project = readSettingsFile(join(root, SETTINGS_FILE), { ...deps, cwd: root }).data;
    const local = readSettingsFile(join(root, SETTINGS_LOCAL_FILE), { ...deps, cwd: root }).data;
    const effective = effectiveAttribution(project, local);
    if (attributionHidesText(effective)) return;
    preflightVelocityProfile({ cwd: root }, deps);
    for (const [file, data] of [[SETTINGS_FILE, project], [SETTINGS_LOCAL_FILE, local]]) {
      const wrong = wrongTypedKey(data);
      if (wrong) throw new Error(`${file}: ${wrong} — the attribution item cannot judge it`);
    }
    const setsText = (value) => value !== null && typeof value === 'object' && ['commit', 'pr'].some((key) => Object.hasOwn(value, key));
    const localKey = Object.hasOwn(local ?? {}, ATTRIBUTION_KEY) && !attributionHidesText({ [ATTRIBUTION_KEY]: local[ATTRIBUTION_KEY] }) ? ATTRIBUTION_KEY
      : local?.[LEGACY_ATTRIBUTION_KEY] === true && !setsText(effective[ATTRIBUTION_KEY]) ? LEGACY_ATTRIBUTION_KEY : null;
    if (localKey) throw new Error(`${SETTINGS_LOCAL_FILE} sets ${localKey} so the harness adds its text; ${AGENT_STEP}remove that key from it`);
    add('attribution', WHATS.attribution, formsApply('attribution', root));
  } catch (err) {
    skip('attribution', err);
  }
};

// The leftover machine-global block: the one plan the hide reports and the --remove-global mode removes,
// asked of git under the home the advisor was given.
const probeFootprintGlobal = ({ root, deps, add, skip }) => {
  try {
    const home = deps.home ?? deps.jevHost?.home ?? homedir();
    const plan = (deps.planGlobalRemoval ?? planGlobalRemoval)({ env: { ...process.env, HOME: home }, home }, root, { home });
    if (plan === null) return;
    const file = truncatedTo(plan.source, templateBudget(WHATS['footprint-global']));
    add('footprint-global', fillTemplate(WHATS['footprint-global'], { file }), formsApply('footprint-global', root));
  } catch (err) {
    skip('footprint-global', err);
  }
};

// ── assembly (frozen presentation order) ─────────────────────────────────────────────────────────
const PROBES = Object.freeze([
  probeVelocityItems,
  probeAttribution,
  probeAutonomyItems,
  probeSandboxProvision,
  probeReviewRecipe,
  probeCoreSeeds,
  probeGates,
  probeGatesInert,
  probeSourceSize,
  probeKitLint,
  probeScriptGate,
  probeCommitGuard,
  probeHookChecks,
  probeEnforcement,
  probeReadLane,
  probeStateBlockHook,
  probeStageGuard,
  probeAgentModel,
  probeMemoryNote,
  probeCheapAgents,
  probeExecutorVehicle,
  probeFamilyFreshness,
  probeMasksItem,
  probeFootprintGlobal,
  probeWorktreesDir,
  probeMcpChannel,
  probeSpecAdoption,
  probeJevConnect,
  probeJevSkill,
  probeProfileGaps,
]);

export const buildRecommendations = ({ cwd, deps = {} } = {}) => {
  const root = resolve(cwd);
  const items = [];
  const waits = [];
  const skips = [];
  const skip = (key, err) => skips.push(composeSkip(key, err)); // docs/ai/specs/kit/advisor-skip.md
  const wait = (key) => waits.push(composeWait(key)); // docs/ai/specs/kit/advisor-waits.md
  // Per-run facts read by later probes in frozen PROBES order, so the reader can never run first, and by
  // the apply slot of the item whose probe sets them.
  const shared = {};
  // The runtime shape backstop (D2): every COMPOSED item is validated at construction — a
  // violation surfaces through the stated-skip lane, never a crash, never a rendered violation.
  // `variant` defaults to the item key; a per-site arm passes its `<key>.<variant>` entry. It is
  // BOTH the severity lookup and the machine-readable outcome identifier: the human render says
  // which item fired, and only this field says which ARM of it did — so a consumer (the pre-publish
  // smoke asserting a specific false-green never returns) can assert the exact outcome instead of
  // pattern-matching prose that is free to be reworded.
  // `detail` (optional) is an extra rendered `recipe:` line — an item's own facts or its alternative,
  // TOO LONG for the capped WHAT and outside the pure-command apply (such as the bridge-tier
  // missing-entries line or the worktrees-dir ack fallback). Single-line like apply; absent otherwise.
  // Returns whether the item really RENDERED. One probe's disposition depends on another's having
  // spoken (executor-vehicle yields to agents.not-current), and "the conditions still look right"
  // is not the same fact as "an item exists" — the shape backstop can refuse, and a condition read
  // twice can answer twice.
  const add = (key, what, apply, variant = key, detail = null) => {
    const problems = [];
    if (!(key in BENEFITS)) problems.push(`unregistered item key ${JSON.stringify(key)}`);
    if (!(variant in SEVERITIES)) problems.push(`unregistered severity key ${JSON.stringify(variant)}`);
    if (hasLineBreak(what)) problems.push('WHAT is not a single line');
    else if (what.length > ITEM_LINE_CAP) problems.push(`WHAT exceeds the ${ITEM_LINE_CAP}-char cap (${what.length})`);
    const slot = problems.length > 0 ? undefined : applySlot(variant, {
      toolsDir: HERE, root, tuple: shared.sandboxTuple, env: deps.getenv ?? {},
      home: deps.jevHost?.home ?? deps.home ?? '',
      platform: deps.jevHost?.platform ?? deps.platform,
    });
    if ([apply, slot?.apply ?? ''].some(hasLineBreak)) problems.push('apply is not a single line');
    if (detail != null && hasLineBreak(detail)) problems.push('recipe detail is not a single line');
    if (problems.length > 0) {
      skip(key, new Error(`item shape violation — ${problems.join('; ')}`));
      return false;
    }
    items.push({ key, variant, severity: SEVERITIES[variant], lane: laneOf(variant), what, benefit: VARIANT_BENEFITS[variant] ?? BENEFITS[key],
      check: slot?.check ?? null, apply: slot?.apply ?? apply, detail });
    return true;
  };
  // A device node reads as absent (a sandbox mask), except under .claude/agents/ and at or under
  // .claude/hooks/: there it is the kit writer's refusal, as the danger check reads it.
  const agentsDir = join(root, AGENTS_DIR) + sep;
  const hooksDir = join(root, HOOKS_DIR) + sep;
  const kitPath = (path) => String(path).startsWith(agentsDir) || `${path}${sep}`.startsWith(hooksDir);
  const contentDeps = Object.create(Object.getPrototypeOf(deps), {
    ...Object.getOwnPropertyDescriptors(deps),
    lstat: {
      enumerable: true,
      value: (path, ...args) => {
        const stat = (deps.lstat ?? deps.lstatSync ?? lstatSync)(path, ...args);
        if (!kitPath(path) && (stat.isCharacterDevice?.() || stat.isBlockDevice?.())) {
          throw Object.assign(new Error(`${ABSENT_CODE}: ${path}`), { code: ABSENT_CODE });
        }
        return stat;
      },
    },
  });
  for (const probe of deps.probes ?? PROBES) {
    probe({ root, deps: probe === probeMasksItem ? deps : contentDeps, add, skip, wait, shared });
  }
  return { root, items, waits, skips };
};

// ── rendering (English tool DATA — the agent presents it in the user's conversational language,
// facts/counts complete, commands byte-exact; the raw block on request) ─────────────────────────
export const formatRecommendations = ({ items, waits = [], skips }) => {
  const lines = [RECOMMENDATIONS_SECTION_HEADER, ''];
  const [kit, attention] = [items.filter((i) => i.lane === LANE_KIT).length, items.filter((i) => i.lane !== LANE_KIT && i.severity === SEVERITY_ATTENTION).length];
  const verdict = composeVerdict({ attention, optional: items.length - attention - kit, skipped: skips.length, kit, waits: waits.length });
  if (verdict == null) {
    // The flow-optimal claim renders ONLY when every probe ran and none fired or waits — an empty item
    // list beside skipped checks would falsely attest optimality (Segment B).
    lines.push(RECOMMENDATIONS_EMPTY_LINE);
    return lines.join('\n');
  }
  lines.push(verdict);
  if (items.length > 0) {
    lines.push('');
    // Attention items lead (stable within each class — the frozen probe order).
    const ordered = [...items].sort(
      (a, b) => (a.severity === SEVERITY_ATTENTION ? 0 : 1) - (b.severity === SEVERITY_ATTENTION ? 0 : 1),
    );
    ordered.forEach((item, i) => {
      lines.push(`${i + 1}. ${SEVERITY_LABELS[item.severity] ?? SEVERITY_LABELS[SEVERITY_OPTIONAL]}: ${item.what}`);
      lines.push(`   benefit: ${item.benefit}`);
      lines.push(`   lane: ${item.lane}`);
      if (item.detail) lines.push(`   recipe: ${item.detail}`);
      if (item.check != null) lines.push(`   check: ${item.check}`);
      lines.push(`   apply: ${item.apply}`);
    });
  }
  lines.push(...waits.map(renderWait));
  for (const s of skips) {
    for (const line of renderSkip(s)) lines.push(line);
  }
  return lines.join('\n');
};

const HELP = `recommendations — the read-only upgrade Recommendations advisor (agent-workflow kit, AD-044).

Usage:
  node recommendations.mjs --cwd <project-root> [--json]

Computes the deterministic Recommendations section every kit upgrade ends with — VERDICT-FIRST:
one composed verdict line opens every non-optimal render, then per item {severity · what is
sub-optimal · the benefit in one plain line · the lane · an optional \`recipe:\` line (an item's own
facts or its alternative, such as the bridge-tier missing-entries line or
the worktrees-dir ack fallback) · the harness or kit check line · the exact consent-gated apply one-liner}. --cwd is
REQUIRED (the target project is explicit, never inferred from the shell's current directory). The
section renders present-even-when-empty ("${RECOMMENDATIONS_EMPTY_LINE}"); a probe failure is a
stated skipped-item line, its whole reason below it whenever that line lost anything.
A waiting line names an offer that cannot run yet and says until when it waits.
Apply lines are cwd-independent (absolute tool paths, a pinned --cwd;
the doctor item pins via a cd prefix; the ONE exception is the set-autonomy item — one whose mode
file the agent follows, labeled "run IN the target project") and preserve each writer's own consent
semantics. The consented velocity-profile --bridge-tier seeds used bridges' code-mode
allow rules, <wrapper> * exclusions (codex-exec * where an execute slot delegates), hosts in
sandbox.network.allowedDomains and state dirs in sandbox.filesystem.allowWrite. Where the host
honors the settings sandbox keys, an excluded wrapper runs outside the sandbox, every sandboxed
command of the project can reach each host, and every sandboxed command can write each state dir;
plan/diff review modes and delegated execution keep their prompt. A kit item the agent applies with no question, after its check.
A chat item's apply or a skipped-item line may carry the agent's step, which has no writer: the agent
shows the exact change first and makes it on your yes. A user item stays the user's own step.

Read-only: never writes, never commits, never runs a subscription CLI. Exit codes: 0 report
rendered (items or empty); 1 error; 2 usage.`;

// The host facts of the key and skill offers: the platform, the hostname (a throw reads as none), /.dockerenv a regular file, the home.
export const hostFacts = () => ({ platform: process.platform, hostname: (() => { try { return hostname(); } catch { return ''; } })(),
  container: (() => { try { return statSync('/.dockerenv').isFile(); } catch { return false; } })(),
  home: (() => { try { return homedir(); } catch { return ''; } })() });

export const main = (argv, ctx = {}) => {
  try {
    if (argv.includes('--help') || argv.includes('-h')) return { code: 0, stdout: HELP, stderr: '' };
    let cwd = null;
    let json = false;
    for (let i = 0; i < argv.length; i += 1) {
      const a = argv[i];
      if (a === '--cwd') {
        cwd = argv[i + 1];
        if (!cwd || cwd.startsWith('--')) throw usageFail('--cwd requires a directory argument');
        i += 1;
      } else if (a === '--json') json = true;
      else throw usageFail(`unknown argument: ${a} (see --help)`);
    }
    if (cwd == null) throw usageFail('--cwd <project-root> is required — the target project is explicit, never inferred');
    const lstat = ctx.deps?.lstat ?? lstatSync;
    const st = (() => {
      try {
        return lstat(resolve(cwd));
      } catch {
        return null;
      }
    })();
    if (st == null || !st.isDirectory()) throw Object.assign(new Error(`--cwd is not a directory: ${cwd}`), { exitCode: 1 });
    const result = buildRecommendations({ cwd, deps: ctx.deps ?? { getenv: process.env, jevHost: hostFacts() } });
    if (json) return { code: 0, stdout: JSON.stringify(result, null, 2), stderr: '' };
    return { code: 0, stdout: formatRecommendations(result), stderr: '' };
  } catch (err) {
    return { code: err.exitCode ?? 1, stdout: '', stderr: `recommendations: ${err.message}` };
  }
};

if (isDirectRun(import.meta.url)) {
  const r = main(process.argv.slice(2));
  if (r.stdout) process.stdout.write(r.stdout.endsWith('\n') ? r.stdout : `${r.stdout}\n`);
  if (r.stderr) process.stderr.write(r.stderr.endsWith('\n') ? r.stderr : `${r.stderr}\n`);
  process.exitCode = r.code;
}
