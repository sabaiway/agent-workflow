// carriers.mjs — the activity/slot registry plus the subagent carrier's readiness composition.
// ACTIVITIES + SLOT_RECIPES are the ONE table: recipes.mjs re-exports them, so no importer's path
// moves. The carrier half declares the `subagent` recipe, appends the executor and author vehicles to a
// readiness array as the single providers of their roles, words the degrade an unready
// vehicle causes, and holds the dispatch-form wording every render prints (one source, a
// red line where it is a red line). Governing contract: docs/ai/specs/kit/carriers/index.md.
// Leaf — imports only the direct-run guard (recipes.mjs imports THIS), no fs, nothing on import.
import { refuseDirectRun } from './direct-run.mjs';

export const CARRY_ROLE = 'carry';
export const AUTHOR_ROLE = 'author';

// The slot VALUE is the slot's TYPE; SLOT_RECIPES lists the values each type accepts. A `switch`
// slot is a flag, not a recipe: it resolves outside the recipe lattice and never degrades.
// `policy` marks an activity that is a SESSION with an autonomy level of its own; a routine chore
// runs inside such a session and carries none.
export const ACTIVITIES = {
  'plan-authoring': { slots: { author: 'carrier', fold: 'carrier', review: 'review' }, roles: { author: AUTHOR_ROLE, fold: AUTHOR_ROLE }, policy: true },
  'plan-execution': { slots: { execute: 'execute', review: 'review' }, roles: { execute: CARRY_ROLE }, policy: true },
  routine: { slots: { carrier: 'carrier', parallel: 'switch' }, roles: { carrier: CARRY_ROLE }, policy: false },
  'feedback-triage': { slots: { review: 'review' }, roles: {}, policy: false },
  epic: { slots: { author: 'carrier', review: 'review' }, roles: { author: AUTHOR_ROLE }, policy: false },
  task: { slots: { author: 'execute', execute: 'execute' }, roles: { author: CARRY_ROLE, execute: CARRY_ROLE }, policy: false },
};

export const POLICY_ACTIVITIES = Object.fromEntries(
  Object.entries(ACTIVITIES).filter(([, activity]) => activity.policy),
);

export const SLOT_RECIPES = {
  review: ['solo', 'reviewed', 'council'],
  execute: ['solo', 'delegated', 'subagent'],
  carrier: ['solo', 'subagent'],
  switch: ['on', 'off'],
};

export const SWITCH_SLOT = 'switch';
export const SWITCH_DEFAULT = 'on';

const CODEX = 'codex-cli-bridge';
const AGY = 'antigravity-cli-bridge';

export const DISPLAY_ALIASES = Object.freeze({ [CODEX]: 'codex', [AGY]: 'agy' });
export const BACKEND_PRIORITY = Object.freeze([CODEX, AGY]);
export const REVIEW_CMD_ALIASES = Object.freeze({
  'codex-review': Object.freeze({ backend: CODEX, receiptId: 'codex' }),
  'agy-review': Object.freeze({ backend: AGY, receiptId: 'agy' }),
});
export const receiptIdOfCmd = (cmd) => REVIEW_CMD_ALIASES[cmd]?.receiptId ?? null;
export const LENS_VERDICTS = Object.freeze(['ship', 'ship with nits', 'revise', 'rethink']);

export const isSwitchSlot = (slotType) => slotType === SWITCH_SLOT;

export const EXECUTOR_PROVIDER = 'executor';

export const SUBAGENT_RECIPE = {
  id: 'subagent',
  title: 'Subagent',
  role: CARRY_ROLE,
  minBackends: 1,
  degradesTo: 'solo',
  summary:
    'a full-tool frontier subagent from the placed executor vehicle carries a bounded, file-disjoint slice; the orchestrator verifies it and commits.',
};

export const AUTHOR_SUBAGENT_RECIPE = {
  ...SUBAGENT_RECIPE,
  role: AUTHOR_ROLE,
  summary:
    'a frontier subagent from the placed no-shell author vehicle drafts a bounded authoring slice; the orchestrator reviews the draft as its own and commits.',
};

// The readiness tokens the planner judges on. Mirrored from detect-backends.mjs rather than
// imported: this module is the leaf the planner itself imports.
const READY = 'ready';
const MISSING = 'missing';

const VEHICLE_READY_STATES = ['placed', 'customized'];

// withVehicle(readiness, survey) → a NEW array carrying the executor as the ONE provider of `carry`.
// Every caller that hands readiness to the resolver composes it this way; a role-filtered readiness
// computation is what keeps a placed executor from counting as a ready reviewer.
export const withVehicle = (readiness = [], survey = null) => [
  ...readiness.filter((entry) => entry?.name !== EXECUTOR_PROVIDER),
  {
    name: EXECUTOR_PROVIDER,
    readiness: VEHICLE_READY_STATES.includes(survey?.state) ? READY : MISSING,
    vehicle: survey,
  },
];

export const withAuthorVehicle = (readiness = [], survey = null) => [
  ...readiness.filter((entry) => entry?.name !== AUTHOR_ROLE),
  {
    name: AUTHOR_ROLE,
    readiness: survey?.state === 'placed' ? READY : MISSING,
    vehicle: survey,
  },
];

export const EXECUTOR_APPLY = '/agent-workflow-kit agents';

// A survey reason may quote a file the user wrote; it is collapsed to one safe line before it rides
// the one-line render contracts: no escape sequences, control bytes or line breaks, and none of the
// characters those renders use as cell structure (the separator, parentheses, the equals sign).
export const safeLine = (text) => String(text ?? '')
  .replace(/\x1b\[[0-?]*[ -/]*[@-~]/gu, '')
  .replace(/[·()=]/gu, ' ')
  .replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\s]+/gu, ' ')
  .trim();

export const vehicleDegradeReason = (survey, applyHint = EXECUTOR_APPLY, role = CARRY_ROLE) => {
  const state = survey?.state ?? MISSING;
  const reason = safeLine(survey?.reason);
  const detail = reason ? ` (${reason})` : '';
  if (role === AUTHOR_ROLE) {
    const remedy = state === 'unusable'
      ? `fix or remove ${safeLine(survey?.rel) || '.claude/agents/author.md'}, then place it with: ${applyHint}`
      : state === MISSING ? `place it with: ${applyHint}` : `write it current with: ${applyHint}`;
    return `the author vehicle is ${state}${detail} — ${remedy}`;
  }
  const remedy = state === 'unusable'
    ? `fix or remove ${safeLine(survey?.rel) || '.claude/agents/executor.md'}, then place it with: ${applyHint}`
    : `place it with: ${applyHint}`;
  return `the executor vehicle is ${state}${detail} — ${remedy}`;
};

// ── the dispatch form: the ONE wording source every render prints ───────────────────
// Pure constants. The procedures module prints them for a slot resolved to `subagent`; the wording is a
// red line, so a render composes these strings and never re-words one.

// The slice noun is per SLOT — authoring and folding share an activity but carry different work.
export const SLICE_BY_SLOT = {
  'plan-authoring.author': 'a slice is a brief naming the goal, the governing spec(s) and the ledger constraints; the subagent drafts the plan or the contract from it, and the orchestrator reviews the draft as its own',
  'plan-authoring.fold': "a slice is the round's findings with their dispositions; the subagent edits the plan or the contract in place and returns; the orchestrator runs the self-consistency read itself",
  'plan-execution.execute': 'a slice is a set of file-disjoint ledger rows; wording is copied verbatim where wording is a red line',
  'routine.carrier': "a slice is a bounded mechanical task; a read-only one (a sweep, gate triage) rides its placed read-only vehicle, or is carried solo with a stated reason when that vehicle is absent; a write-capable one (a regeneration, a fixture build) rides the executor; the changelog stays the orchestrator's",
  'epic.author': 'a slice is a brief naming the intent, the value, the non-goals and the stories in order; the subagent drafts the epic file from it, and the orchestrator runs the shape check on the draft as its own',
  'task.author': "no slice the flow dispatches: the orchestrator writes each row's prompt itself, whatever this slot resolves to",
  'task.execute': "a slice is one prompt the orchestrator wrote from one ledger row; the subagent runs it inside the Files the prompt names and reports the paths it changed, and the orchestrator runs the row's tests itself",
};

export const VEHICLE_STATE_TOKEN = '<state>';

export const DISPATCH_LINES = [
  `dispatch: the executor vehicle (.claude/agents/executor.md — ${VEHICLE_STATE_TOKEN}), in the background`,
  'the orchestrator verifies every returned slice by running its suites itself',
  'the subagent is never told to commit, never a review backend, never a bridge substitute',
  'honest limit: a Claude Code lane — on a host that cannot dispatch the vehicle, follow this form by hand and say so',
];

const AUTHOR_DISPATCH_LINES = [
  `dispatch: the author vehicle (.claude/agents/author.md — ${VEHICLE_STATE_TOKEN}), in the background`,
  'the orchestrator reviews every returned draft as its own',
  DISPATCH_LINES[2],
  "honest limit: a Claude Code lane loaded at session start — dispatch only when this session's agent list shows author with exactly Read, Grep, Glob, Write and Edit; otherwise, a file placed or written during this session included, carry the slice solo and say so; never another subagent",
];

export const PARALLEL_SOLO_NOTE = '(no effect while the carrier is solo)';

export const PARALLEL_LINES = {
  on: 'parallel: on — file-disjoint slices dispatch concurrently',
  off: 'parallel: off — one slice at a time',
};

// The slot TYPES a subagent can carry — computed from the one value table, never a second list.
export const SUBAGENT_SLOT_TYPES = Object.entries(SLOT_RECIPES)
  .filter(([, values]) => values.includes(SUBAGENT_RECIPE.id))
  .map(([slotType]) => slotType);

export const slotRole = (activity, slot, activities = ACTIVITIES) => {
  const definition = activities[activity];
  if (!SUBAGENT_SLOT_TYPES.includes(definition?.slots?.[slot])) return null;
  const role = definition.roles?.[slot];
  if (role !== AUTHOR_ROLE && role !== CARRY_ROLE) throw new Error(`missing or invalid subagent role for ${activity}.${slot}`);
  return role;
};

// dispatchForm({ activity, slot, state }) → the lines a `subagent`-resolved slot renders: the
// slot's slice sentence, then the four shared lines with the surveyed vehicle state filled in.
// A slot type that cannot hold `subagent` (review) and an unknown activity render nothing; a slot
// whose slice the flow never dispatches renders its sentence alone.
const UNDISPATCHED_SLOTS = new Set(['task.author']);
export const dispatchForm = ({ activity, slot, state } = {}) => {
  const slice = SLICE_BY_SLOT[`${activity}.${slot}`];
  const role = slotRole(activity, slot);
  if (!slice || role === null) return [];
  const lines = role === AUTHOR_ROLE ? AUTHOR_DISPATCH_LINES : DISPATCH_LINES;
  return UNDISPATCHED_SLOTS.has(`${activity}.${slot}`) ? [slice] : [slice, ...lines.map((line) => line.replace(VEHICLE_STATE_TOKEN, state ?? MISSING))];
};

// parallelLine({ value, carrier }) → the `routine` switch line. The concurrency claim is TRUE only
// while the effective carrier is `subagent`; under a solo carrier the flag states its own inertness.
export const parallelLine = ({ value, carrier } = {}) => {
  const inert = carrier !== SUBAGENT_RECIPE.id ? ` ${PARALLEL_SOLO_NOTE}` : '';
  if (value === 'on') return inert ? `parallel: on${inert}` : PARALLEL_LINES.on;
  return `${PARALLEL_LINES.off}${inert}`;
};

refuseDirectRun(import.meta.url);
