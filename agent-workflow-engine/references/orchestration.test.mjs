import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  CARRIER_CLAUSE, EMPTY, LINE_FEED, ORCHESTRATION_FILE, PARAGRAPH_BREAK, SENTENCE_BOUNDARY, SINGLE_OCCURRENCE, SINGLE_SPACE, UTF8, declareClauseGroups, normalize, readLastSection, readNormalizedSection, referencesRoot, splitBullets,
} from './canon-text.test.mjs';

const PACKAGE_DIRECTORY = '..';
const SLOT_FILE = 'orchestration-slot.md';
const SKILL_FILE = 'SKILL.md';
const README_FILE = 'README.md';
const COMMENT_OPEN = '<!--';
const FULL_TOOL = 'full-tool';
const LINK_BULLET_BREAK = /\n(?=- \[)/;
const SUMMARY_LEAD = '- [`references/orchestration.md`]';
const SUBAGENT_ROW_LEAD = '| **Subagent**';
const RECIPE_ROW_PATTERN = /^\| \*\*\w+\*\* \(`(?<id>\w+)`\)/gm;
const RECIPE_IDS = ['solo', 'reviewed', 'council', 'delegated', 'subagent'];
const AGENT_LIST_PATTERN = /\bagent[- ]list\b/i;
const everyAgentListPattern = new RegExp(AGENT_LIST_PATTERN, 'gi');
const MODEL_PATTERN = /\bmodels?\b/iu;
const EVERY_PER_CALL_MODEL_PATTERN = /\bper[- ]call models?\b|\bmodels? per call\b/giu;
const DEGRADATION_HEADING = '4. Graceful degradation (never silent)';
const RECIPES_HEADING = '2. The five recipes';
const RECIPE_CHOICE_HEADING = '3. When / why to reach for each (the decision vocabulary)';
const SOLO_ITEM_PATTERN = /^[ \t]*(?:[-*+]|\d+[.)])\s+\*\*Solo\*\*/mu;
// Only a line that opens as prose is wrapped text; a line of any other form stays a line of its own.
const WRAPPED_LINE_BREAK = /\n {2}(?=[A-Za-z(—]|\[[^^]|\d+(?![\d.)])|\*{1,2}[^\s*]|`[^`])/gu;
const SOLO_LAST_SENTENCE = 'A recipe says who does the work; how many sessions the work takes, [`planning.md`](planning.md), *The story flow*, states.';
const AGENT_LIST_CONDITION = "The author vehicle is a Claude Code lane loaded at session start — dispatch only when this session's agent list shows author with exactly Read, Grep, Glob, Write and Edit; otherwise, a file placed or written during this session included, carry the slice solo and say so; never another subagent.";
const PER_CALL_MODEL_RULE = "Any dispatch of a vehicle may give a per-call model, and an effort where the call takes one, on the user's word or for a reason the orchestrator names. It beats the vehicle's file for that run alone, and the session record names it. It takes a family name; an exact id is set in `docs/ai/vehicles.json` or in a review roster member.";
const SHELL_FORM_RULE = 'the shell form binds only a command an allow rule approves';

const SPEC_REVIEW_CLEAN_ROUND = 'The spec review converges when one round returns **0 blockers + 0 majors** from every member the recipe names, each verdict ship-class.';
const SPEC_REVIEW_CROSSOVER = 'In the spec review **backend divergence** (one backend grounded-ships while another keeps revising mechanics) is the crossover: the loop stops there and the open point is resolved at **altitude**, never by exhausting the strictest backend.';
const SPEC_REVIEW_RUN_RULE = 'In the spec review run both, every round, until one round comes back clean or **backend divergence** marks the crossover (§4).';
const VEHICLE_ROLES_CLAUSE = "the vehicles' roles (the executor for `carry`, the no-shell author vehicle for the `author` role)";
const REVIEW_STOP_PATTERN = /\bcrossover\b|\bdiverg\w*|\bconverge\w*|\bcomes? back clean\b|\bclean round\b|\b0 blockers\b/giu;

const orchestration = readFileSync(join(referencesRoot, ORCHESTRATION_FILE), UTF8);
const slot = readFileSync(join(referencesRoot, SLOT_FILE), UTF8).trim();
const readSection = (heading) => readNormalizedSection(orchestration, heading);
const sections = {
  roleVocabulary: readSection('1. The role vocabulary recipes are built over'),
  recipeSection: readSection(RECIPES_HEADING),
  reasonSection: readSection(RECIPE_CHOICE_HEADING),
  degradation: readSection(DEGRADATION_HEADING),
  guard: readSection('5. Quota & health guard (advisory)'),
  commit: readSection('6. The orchestrator always commits'),
  autonomy: readSection('7. Checkpoint-bounded autonomy (the policy every recipe runs under)'),
};
const recipesTable = readLastSection(orchestration, RECIPES_HEADING);
const subagentRow = recipesTable.split(LINE_FEED).find((line) => line.startsWith(SUBAGENT_ROW_LEAD)) ?? EMPTY;
const readSummary = (fileName) => {
  const text = readFileSync(join(referencesRoot, PACKAGE_DIRECTORY, fileName), UTF8);
  return normalize(text.split(LINK_BULLET_BREAK).find((item) => item.startsWith(SUMMARY_LEAD)) ?? EMPTY);
};
const [, openingParagraph] = orchestration.split(PARAGRAPH_BREAK);

const clauseGroups = [
  {
    name: 'spec:story-flow/S31 sections 4 and 5 bound the crossover stop and the one clean round to the spec review, and no review drops a ready backend',
    rows: [
      { wrongText: '§4 holds the diff review to one clean round', text: sections.degradation, clause: SPEC_REVIEW_CLEAN_ROUND },
      { wrongText: '§4 stops the diff review at a crossover', text: sections.degradation, clause: SPEC_REVIEW_CROSSOVER },
      { wrongText: '§4 leaves the end of the diff review unsaid', text: sections.degradation, clause: 'The diff review ends as `plan-execution` step 5 states.' },
      { wrongText: '§4 lets a round of either review skip a ready backend', text: sections.degradation, clause: 'When the resolved recipe is `council` and BOTH reviewers are `ready`, EVERY review round runs BOTH — skipping a ready backend for quota, convenience, or "the other one already shipped" is a **SILENT downgrade of Council → Reviewed, and is forbidden**.' },
      { wrongText: '§5 runs the diff review to a clean round or a crossover', text: sections.guard, clause: SPEC_REVIEW_RUN_RULE },
      { wrongText: '§5 leaves the end of the diff review unsaid', text: sections.guard, clause: 'The diff review runs until it has ended as `plan-execution` step 5 states.' },
      { wrongText: '§5 reads the quota guard as a licence to drop a ready backend', text: sections.guard, clause: 'This guides *which recipe to choose up front* — it is **never a licence to drop a ready backend mid-Council** (that is the §4 fidelity breach, not a quota saving).' },
    ],
  },
  {
    name: 'spec:carriers/S9 orchestration.md, the two summaries and the slot fragment give each role its vehicle',
    rows: [
      { wrongText: 'the opening sentence names one vehicle for every slot', text: normalize(openingParagraph), clause: "Canonical, on-demand reference for **how an orchestrating agent composes the carriers of a step** — itself, the optional execution-backends (the family's subscription-CLI bridges) and a frontier subagent (the no-shell author vehicle for an author slot, the full-tool executor for every other slot) — into the `plan → execute → review` flow." },
      { wrongText: '§1 names no subagent among the carriers of a step', text: sections.roleVocabulary, clause: "It names **who carries a step** — the **orchestrator** itself (Solo), a **bridge backend** (Reviewed / Council / Delegated), or a **frontier subagent** dispatched from the placed vehicle of the slot's role (Subagent)." },
      { wrongText: '§1 lets another carrier decide, act alone or commit', text: sections.roleVocabulary, clause: 'The orchestrator (the main agent) always owns the decisions, the edits it accepts, verification, and the **single commit** — every other carrier is **advisory or delegated, never autonomous, and never commits**.' },
      { wrongText: '§1 gives a role the other vehicle or another file, or leaves the quota retry on the executor', text: sections.roleVocabulary, clause: "the **no-shell author vehicle** for the `author` role (`plan-authoring.author`, `plan-authoring.fold` and `epic.author`), dispatched from the placed `.claude/agents/author.md`, and the **full-tool executor vehicle** for the `carry` role (every other subagent slot), dispatched from the placed `.claude/agents/executor.md`; the one retry after its model's quota limit goes to the `executor-fallback` vehicle, as *The task* of `planning.md` states." },
      { wrongText: '§2 sends an authoring slice to the executor or takes a draft unread', text: subagentRow, clause: 'The orchestrator hands a **bounded, file-disjoint** slice to a frontier subagent: an authoring slice (a plan, a contract, a fold or an epic) rides the no-shell author vehicle, and the orchestrator reviews the returned draft as its own;' },
      { wrongText: '§2 sends execution to the author vehicle or takes a slice unverified', text: subagentRow, clause: 'execution (including one prompt the orchestrator wrote from one ledger row run inside its Files) or routine work rides the full-tool executor, and the orchestrator verifies the returned slice by running its suites.' },
      { wrongText: '§2 sends a read-only chore to the executor', text: subagentRow, clause: 'A routine slice is classified first: a read-only one rides a placed read-only vehicle (or is carried Solo with a stated reason when that vehicle is absent); a write-capable one rides the executor.' },
      { wrongText: '§2 satisfies a role with the other vehicle', text: subagentRow, clause: "| the slot's `author` or `carry` role | the placed author vehicle for the `author` role, the executor vehicle for the `carry` role |" },
      { wrongText: '§2 hands the folds, the gates, the asks or the commit to a carrier', text: sections.recipeSection, clause: 'The orchestrator keeps the folds, the gates, the release documents, the asks and the **one commit** whatever the recipe resolves to.' },
      { wrongText: "§2 lets a subagent review, stand in for a bridge, commit or ride the other role's vehicle", text: sections.recipeSection, clause: "A subagent is **never a review backend**, **never a bridge substitute**, and is **never told to commit**; it **degrades to Solo** when the vehicle of the slot's role is not ready, never to the other role's vehicle." },
      { wrongText: '§3 names one vehicle for every subagent slot', text: sections.reasonSection, clause: 'An author slot rides the no-shell author vehicle, and every other subagent slot rides the full-tool executor (routine work is classified as in §2).' },
      { wrongText: '§4 judges the executor by other states', text: sections.degradation, clause: 'for `carry`, the **executor vehicle** at `.claude/agents/executor.md` — `placed` or `customized` is dispatchable, `unusable` or `missing` is not, and the state is the human reason' },
      { wrongText: '§4 dispatches an author vehicle that is stale or widened', text: sections.degradation, clause: 'For the `author` role, the **no-shell author vehicle** at `.claude/agents/author.md` is ready only when `placed`; `stale`, `widened`, `unusable` and `missing` are not ready.' },
      { wrongText: '§4 degrades to the other vehicle or without its reason', text: sections.degradation, clause: '- **Subagent → Solo.** The executor vehicle for a `carry` slot is `missing` or `unusable`, or the author vehicle for an `author` slot is `stale`, `widened`, `unusable` or `missing` → Solo, naming the vehicle, its state and reason and the remedy `/agent-workflow-kit agents` (fix or remove an unusable path first), never the other vehicle.' },
      { wrongText: '§5 takes the shell from a command task or gives one to an authoring slice', text: sections.guard, clause: CARRIER_CLAUSE },
      { wrongText: '§5 asks one shell form of a command no allow rule approves, or of none', text: sections.guard, clause: 'A command an allow rule approves is issued as ONE plain pipeline per call — a `;`/`&&` chain or an env-prefixed invocation never matches a prefix allow rule.' },
      { wrongText: '§5 claims the host from the vehicle file', text: sections.guard, clause: "**The Subagent carrier is a Claude Code lane**, exactly like the placed vehicles above: the no-shell author vehicle for an author slot (§4's condition applies), the full-tool executor for every other subagent slot. Its readiness is the vehicle FILE, never the host." },
      { wrongText: '§5 reports a form followed by hand as a dispatch', text: sections.guard, clause: 'On a host that cannot dispatch the vehicle, the rendered dispatch form is an **instruction the orchestrator follows by hand** and reports as such — never reported as a subagent dispatch.' },
      { wrongText: '§6 lets a carrier commit, write to git or edit past its bound', text: sections.commit, clause: 'No recipe lets a carrier commit or perform a git write: a review backend reads and returns findings; a delegated backend edits inside its own sandbox and returns a diff the orchestrator reviews; a subagent edits only the files its brief names — and the orchestrator alone stages and commits.' },
      { wrongText: '§6 names one vehicle for every subagent slot', text: sections.commit, clause: 'The orchestrator executes the chosen recipe through the bridge skills, the no-shell author vehicle for an author slot or the full-tool executor for every other subagent slot,' },
      { wrongText: 'the SKILL.md summary leaves out a role or swaps the vehicles', text: readSummary(SKILL_FILE), clause: VEHICLE_ROLES_CLAUSE },
      { wrongText: 'the README.md summary leaves out a role or swaps the vehicles', text: readSummary(README_FILE), clause: VEHICLE_ROLES_CLAUSE },
      { wrongText: 'the slot fragment names no Subagent recipe or no vehicle of the role', text: slot, clause: "**Subagent** (a frontier subagent from the placed vehicle of the slot's role carries a bounded slice)" },
    ],
  },
  {
    name: "§5 states what the lines of the kit's cost-lane advisor (tools/procedures/session/cost-lanes.mjs) paraphrase",
    rows: [
      { wrongText: 'a step takes the strongest executor', text: sections.guard, clause: 'every step routes to the **cheapest adequate executor**:' },
      { wrongText: 'L0 leaves a check with an exit code to a model', text: sections.guard, clause: '- **L0 — deterministic script.** Anything rule-driven and verifiable by exit code: the batched project gate matrix (the family\'s generic gate runner over a project-declared `docs/ai/gates.json`), the docs cap/index checks, the rotation `--check` scripts (changelog / issues / decisions).' },
      { wrongText: 'L1 is no cheap read-only subagent, or its model and effort are fixed', text: sections.guard, clause: '- **L1 — cheap subagent** (by default a small model at low effort, bounded read-only tools):' },
      { wrongText: 'L2 downgrades a bridge per call', text: sections.guard, clause: "- **L2 — subscription bridge** (`codex` / `agy`): review and bounded delegated execution, governed by the recipes above; every kept or attesting run is on the bridge's host posture" },
      { wrongText: 'L3 gives judgment or real code away', text: sections.guard, clause: '- **L3 — frontier main lane**: judgment — plans, folds, syntheses, ADR / handover / changelog-entry wording, user-facing copy, go/no-go, real code.' },
      { wrongText: 'a step with no guardrail moves down a lane', text: sections.guard, clause: "**A step with no named guardrail does not move down a lane** — a deterministic checker, a pinned test, or a verifying orchestrator must catch a cheaper executor's error, otherwise the step stays where it is." },
      { wrongText: 'a red line, an approval ask included, moves down a lane', text: sections.guard, clause: "the **red lines never move down**: council reviews on the bridges' host posture · real code implementation · ADR / plan / handover / changelog-entry wording · persuasive user-facing copy · go/no-go judgment · the maintainer's approval asks (commit / push / publish — cost tiering never touches approval gates)." },
      { wrongText: 'a full-tool subagent takes read-only work', text: sections.guard, clause: 'handing a full-tool subagent to read-only work is a **forbidden lane downgrade** — an invisible prompt-flood plus blast radius, not just tokens — and a subagent is never instructed to run a shell command for facts obtainable read-only.' },
      { wrongText: 'a host with no restricted-tool vehicle owes one', text: sections.guard, clause: "WITHOUT restricted-tool vehicles — whether or not generic full-tool spawning exists — read-only research stays in the orchestrator's own context — never a vehicle mandate a host cannot satisfy." },
      { wrongText: 'a stage scatters its writer commands', text: sections.guard, clause: 'the remaining stage writers combine via one launcher per stage; never an unbatched writer scatter (each gated write is its own prompt).' },
      { wrongText: 'the tool clause moves judgment off the frontier lane', text: sections.guard, clause: 'The clause narrows TOOLS for read-only work and authoring — judgment, code, and synthesis stay at the frontier lane' },
      { wrongText: 'a gate is said to judge a dispatch', text: sections.guard, clause: '**Honest limit:** no deterministic gate classifies a dispatch — enforcement is this canon at the point of use, the placed vehicles, and the retro loop.' },
      { wrongText: 'a gate or a git read leaves the sandbox', text: sections.guard, clause: 'the L0 surfaces are **sandbox-safe** (gate/state/coverage checks, git reads, plain no-network tests);' },
      { wrongText: 'a bridge wrapper is called sandbox-safe', text: sections.guard, clause: 'the bridge wrappers are **genuinely unsandboxed** (they need network);' },
      { wrongText: 'every npm command leaves the sandbox', text: sections.guard, clause: 'npm-cache-touching commands are **COMMAND-SHAPE dependent** — first try the sandbox-safe shape (cache under `$TMPDIR`, offline/notifier off) before moving anything out.' },
      { wrongText: 'one failure moves its whole class out, one call at a time', text: sections.guard, clause: 'Two driving rules: **move ONLY the failing command out of the sandbox, never its class**, and **BATCH consecutive unsandboxed calls**' },
      { wrongText: 'a bridge is dispatched at a host the sandbox refuses', text: sections.guard, clause: "**Pre-dispatch host-diff:** before the FIRST dispatch of each bridge, diff the hosts of the services its manifest names against the live sandbox's allowed hosts — a missing host is surfaced to the maintainer BEFORE dispatching, never fired into a known prompt." },
      { wrongText: 'a nested sandbox is routed out before it fails', text: sections.guard, clause: '**Nested-sandbox honesty:** a backend CLI that ships its OWN OS sandbox cannot run nested inside a harness sandbox — route it outside (an excluded command / a per-run consented bypass) on the OBSERVED failure, never a preemptive blanket.' },
    ],
  },
  {
    name: '§7 states the autonomy policy the kit block of AGENTS.md names',
    rows: [
      { wrongText: 'a malformed policy is guessed around', text: sections.autonomy, clause: 'a **malformed** file is a loud STOP — never guess around it.' },
      { wrongText: 'an autonomy level lifts the ask of a red-line command', text: sections.autonomy, clause: 'The **sandbox is the floor, not the permission**: red-line commands keep their asks at every level, and cost tiering (§5) never touches an approval gate.' },
    ],
  },
  {
    name: 'orchestration-slot.md routes a deployed project to surfaces it has',
    rows: [
      { wrongText: 'the fragment names no recipes surface', text: slot, clause: 'Pick + plan one for this environment with `/agent-workflow-kit recipes` (read-only);' },
      { wrongText: 'the standing preference is not read at the start of a session', text: slot, clause: 'At the start of a planning/execution session, read your standing recipe preference in `docs/ai/orchestration.json` — set it in plain language with `/agent-workflow-kit set-recipe` (previews first; hand-edit stays supported).' },
    ],
  },
];

declareClauseGroups(clauseGroups);

const boundStopCases = [
  { place: '§4', text: sections.degradation, boundClauses: [SPEC_REVIEW_CLEAN_ROUND, SPEC_REVIEW_CROSSOVER] },
  { place: '§5', text: sections.guard, boundClauses: [SPEC_REVIEW_RUN_RULE] },
];

describe('orchestration.md: no stop unbound to the spec review stands beside the bound one', () => {
  for (const { place, text, boundClauses } of boundStopCases) {
    it(`catches a ${place} that names a crossover, a divergence, a convergence, a clean round or 0 blockers outside its sentences on the spec review`, () => {
      const unboundText = boundClauses.reduce((remaining, clause) => remaining.replace(clause, EMPTY), text);
      assert.deepEqual(unboundText.match(REVIEW_STOP_PATTERN) ?? [], []);
    });
  }
});

describe('orchestration.md: when to reach for each recipe', () => {
  it('spec:story-flow/S37 catches a Solo bullet that ends on a sentence saying a recipe never bears on the number of sessions or setting that number itself, or sends the reader to The story flow only in another bullet or before its last sentence, or a text added to the bullet after that sentence, a nested bullet included', () => {
    const soloBullets = splitBullets(readLastSection(orchestration, RECIPE_CHOICE_HEADING)).filter((bullet) => SOLO_ITEM_PATTERN.test(bullet));
    const soloLines = soloBullets.flatMap((bullet) => bullet.trimEnd().replace(WRAPPED_LINE_BREAK, SINGLE_SPACE).split(LINE_FEED));
    assert.deepEqual(soloLines.map((line) => normalize(line).trim().split(SENTENCE_BOUNDARY).pop()), [SOLO_LAST_SENTENCE]);
  });
});

const RETIRED_CLAUSES = [
  { rule: SHELL_FORM_RULE, clause: 'own shell form' },
  { rule: SHELL_FORM_RULE, clause: 'each such call is a prompt' },
  { rule: 'the bar on commits holds for every carrier, not for a backend alone', clause: 'no recipe makes a backend write to the repo or create a commit' },
  { rule: 'a delegated backend edits inside its sandbox', clause: 'a backend never writes to the repo at all' },
];
describe('orchestration.md keeps no clause its rules retired', () => {
  for (const { rule, clause } of RETIRED_CLAUSES) {
    it(`${rule}: catches a canon that still says "${clause}"`, () => {
      assert.ok(!normalize(orchestration).toLowerCase().includes(clause));
    });
  }
});

const degradationParagraphs = readLastSection(orchestration, DEGRADATION_HEADING).split(PARAGRAPH_BREAK).map((paragraph) => normalize(paragraph).trim());

describe('orchestration.md: the recipes table and the agent-list condition', () => {
  it('catches a table where Subagent is not the fifth recipe', () => {
    assert.deepEqual([...recipesTable.matchAll(RECIPE_ROW_PATTERN)].map((match) => match.groups.id), RECIPE_IDS);
  });

  it('catches a §4 condition with other tools, no session list or another subagent in place of solo', () => {
    const condition = degradationParagraphs.find((paragraph) => AGENT_LIST_PATTERN.test(paragraph));
    assert.equal(condition, AGENT_LIST_CONDITION);
  });
});

describe('orchestration.md: a per-call model', () => {
  it('spec:story-flow/S38 catches a §4 with no rule on a per-call model, one limited to named places or to the user, one that takes an exact id, outlives its run or goes unrecorded, or another word on a model beside the rule', () => {
    const modelParagraphs = degradationParagraphs.filter((paragraph) => MODEL_PATTERN.test(paragraph));
    assert.deepEqual(modelParagraphs, [PER_CALL_MODEL_RULE]);
  });
});

const singleStatements = [
  { statement: 'the agent-list condition', pattern: everyAgentListPattern },
  { statement: 'the rule on a per-call model (S38)', pattern: EVERY_PER_CALL_MODEL_PATTERN },
];

describe('orchestration.md states a rule once', () => {
  for (const { statement, pattern } of singleStatements) {
    it(`catches a canon that states ${statement} twice`, () => {
      assert.equal([...normalize(orchestration).matchAll(pattern)].length, SINGLE_OCCURRENCE);
    });
  }
});

const FORBIDDEN_SLOT_PARTS = [
  { wrongText: 'slot fragment that claims full tools for every subagent', part: FULL_TOOL },
  { wrongText: 'fragment that carries a marker or a comment of its own', part: COMMENT_OPEN },
  { wrongText: 'fragment that points at the reference a deployed project does not hold', part: ORCHESTRATION_FILE },
];

describe('orchestration-slot.md is one line of the kit block with no part it may not hold', () => {
  it('catches a fragment of several lines', () => {
    assert.deepEqual(slot.split(LINE_FEED), [slot]);
  });

  for (const { wrongText, part } of FORBIDDEN_SLOT_PARTS) {
    it(`catches a ${wrongText}`, () => assert.ok(!slot.includes(part)));
  }
});
