# Orchestration Recipes

Canonical, on-demand reference for **how an orchestrating agent composes the carriers of a step** —
itself, the optional execution-backends (the family's subscription-CLI bridges) and a frontier
subagent (the no-shell author vehicle for an author slot, the full-tool executor for every other slot) — into the `plan → execute → review`
flow. This is the *narrative* source of truth — the **vocabulary** (what each recipe is), the
**when/why** (which to reach for), the **graceful-degradation lattice** (what happens when a carrier
is unavailable), and the **quota/health guard**. The kit (`agent-workflow-kit`) owns the *executable*
dispatch (`tools/recipes.mjs` — `planRecipe` / `recommendRecipe`) and surfaces it read-only as
`/agent-workflow-kit recipes`; the two representations are kept in lockstep by a recipe-name parity
guard. For the plan lifecycle this composes with, see [`planning.md`](planning.md).

---

## 1. The role vocabulary recipes are built over

A recipe is an **orchestration pattern**, not a runnable script. It names **who carries a step** —
the **orchestrator** itself (Solo), a **bridge backend** (Reviewed / Council / Delegated), or a
**frontier subagent** dispatched from the placed vehicle of the slot's role (Subagent). The
orchestrator (the main agent) always owns the decisions, the edits it accepts, verification, and the
**single commit** — every other carrier is **advisory or delegated, never autonomous, and never
commits**.

Each backend declares what it can do in its `capability.json` `provides` / `roles`:

- **`codex-cli-bridge`** (`codex`) — `provides: ["execute", "review"]`. It can run a bounded
  execution sub-task (`codex-exec`, output: a diff) and give an advisory review (`codex-review`,
  modes `plan` / `code`).
- **`antigravity-cli-bridge`** (`agy`) — `provides: ["review", "probe"]`. It gives an advisory,
  grounded review via `agy-review` (modes `code` / `plan` / `diff`) and answers a bounded probe via `agy-run`.

Both are **subscription** backends with a **finite quota** — spend deliberately.

The third carrier rides neither bridge: the **no-shell author vehicle** for the `author` role
(`plan-authoring.author`, `plan-authoring.fold` and `epic.author`), dispatched from the placed
`.claude/agents/author.md`, and the **full-tool executor vehicle** for the `carry` role (every other
subagent slot), dispatched from the placed `.claude/agents/executor.md`; the one retry after its
model's quota limit goes to the `executor-fallback` vehicle, as *The task* of `planning.md` states.
Neither declares a `capability.json`; each spends no bridge quota (its quota and cost are those of the
model that runs it); neither carries `review` or `probe`, and readiness is the vehicle FILE,
not a detector (§4, §5).

## 2. The five recipes

| Recipe (id) | Pattern | Roles needed | Carriers that satisfy it |
|-------------|---------|--------------|--------------------------|
| **Solo** (`solo`) | The orchestrator plans, executes, and self-reviews. No backend. | none | — (always available; the floor) |
| **Reviewed** (`reviewed`) | The orchestrator executes; **one** backend reviews the result (advisory). | ≥1 backend providing `review` | `codex` and/or `agy` |
| **Council** (`council`) | **Both** backends review independently; the orchestrator synthesizes the two opinions. | ≥2 backends providing `review` | `codex` **and** `agy` |
| **Delegated** (`delegated`) | The orchestrator hands a **bounded** execution sub-task to a backend, then reviews the returned diff and commits. | ≥1 backend providing `execute` | `codex` only |
| **Subagent** (`subagent`) | The orchestrator hands a **bounded, file-disjoint** slice to a frontier subagent: an authoring slice (a plan, a contract, a fold or an epic) rides the no-shell author vehicle, and the orchestrator reviews the returned draft as its own; execution (including one prompt the orchestrator wrote from one ledger row run inside its Files) or routine work rides the full-tool executor, and the orchestrator verifies the returned slice by running its suites. A routine slice is classified first: a read-only one rides a placed read-only vehicle (or is carried Solo with a stated reason when that vehicle is absent); a write-capable one rides the executor. | the slot's `author` or `carry` role | the placed author vehicle for the `author` role, the executor vehicle for the `carry` role |

The orchestrator keeps the folds, the gates, the release documents, the asks and the **one commit**
whatever the recipe resolves to. A subagent is **never a review backend**, **never a bridge
substitute**, and is **never told to commit**; it **degrades to Solo** when the vehicle of the slot's
role is not ready, never to the other role's vehicle.

## 3. When / why to reach for each (the decision vocabulary)

- **Solo** — the default for small, self-contained, low-risk work where a second opinion would not
  change the outcome: typos, one-line fixes, mechanical edits, doc tweaks. It is also the **floor**
  every other recipe degrades to; a diff review that owes a bridge verdict still ends only as
  `plan-execution` step 5 states. A recipe says who does the work, never how many sessions it takes,
  which [`planning.md`](planning.md), *The story flow*, states.
- **Reviewed** — the everyday choice when work carries real risk (a bug class, a security surface, a
  non-obvious refactor) and an independent reviewer is worth one backend's quota. When **both**
  backends can review, prefer **`codex`** (deterministic tie-break — `agy` carries a standing health
  caveat, §5).
- **Council** — for high-stakes or genuinely ambiguous decisions where two *diverse* opinions catch
  what one would miss. It spends **two** backends' quota, so reserve it for changes that justify the
  cost.
- **Delegated** — when a bounded, well-specified sub-task can be handed off (parallelism, or to keep
  the orchestrator's own context focused). Only `codex` provides `execute`. The orchestrator still
  reviews the returned diff and owns the commit — delegation never bypasses the review or the gate.
- **Subagent** — when the work is **bounded and file-disjoint** and the orchestrator's own context is
  the scarce resource: execution slices, a plan, a contract or an epic drafted from a brief the
  orchestrator writes, one prompt the orchestrator wrote from one ledger row run inside its Files, or
  routine chores (gate triage, sweeps, doc regeneration, fixture builds). An author slot rides the
  no-shell author vehicle, and every other subagent slot rides the full-tool executor (routine work
  is classified as in §2). Neither spends bridge quota; the quota and cost of each are those
  of the model that runs it. The orchestrator reviews every returned author draft as its
  own, verifies every returned carry slice by running its suites itself, and owns the commit —
  a subagent never stands in for the bridge a `review` recipe names.

## 4. Graceful degradation (never silent)

Availability is **pure file-presence**: a backend is dispatchable **iff its detector `readiness` is
`ready`** — full stop. Every other readiness (`needs-skill` / `needs-cli` / `needs-credentials` /
`degraded`) means *not dispatchable*, and the specific value is the human reason (not installed → run
`/agent-workflow-kit setup`; CLI missing → install the CLI; credentials missing → log in; degraded →
the wrapper is not on `PATH`). This is a claim about **set-up state only** — never about whether a
backend's *service* is actually responsive.

The subagent carrier makes the same kind of claim from the file of the slot's role: for `carry`, the
**executor vehicle** at `.claude/agents/executor.md` — `placed` or `customized` is dispatchable,
`unusable` or `missing` is not, and the state is the human reason (the writer's apply command
places a missing vehicle and re-derives the executor's body from the vehicle settings, replacing a
hand edit; a symlinked, non-regular or unreadable vehicle path must be fixed or removed first, then
placed; an unreadable docs/ai/vehicles.json is fixed in that file — the writer refuses the whole run
until it is valid). For the `author` role, the **no-shell author vehicle** at `.claude/agents/author.md`
is ready only when `placed`; `stale`, `widened`, `unusable` and `missing` are not ready. Readiness is
never a claim about the host that would run the vehicle (§5).

The author vehicle is a Claude Code lane loaded at session start — dispatch only when this session's
agent list shows author with exactly Read, Grep, Glob, Write and Edit; otherwise, a file placed or
written during this session included, carry the slice solo and say so; never another subagent.

Any dispatch of a vehicle may give a per-call model, and an effort where the call takes one, on the
user's word or for a reason the orchestrator names. It beats the vehicle's file for that run alone, and
the session record names it. It takes a family name; an exact id is set in `docs/ai/vehicles.json` or in
a review roster member.

When a recipe's roles can't be satisfied, it **degrades to a weaker recipe with a stated reason** —
always reported, never silently dropped:

- **Council → Reviewed → Solo.** Only one of the two reviewers is `ready` → Reviewed with that one;
  neither is `ready` → Solo.
- **Delegated → Solo.** No backend provides `execute` and is `ready` → Solo, with the reason.
- **Reviewed → Solo.** No backend provides `review` and is `ready` → Solo, with the reason.
- **Subagent → Solo.** The executor vehicle for a `carry` slot is `missing` or `unusable`, or the
  author vehicle for an `author` slot is `stale`, `widened`, `unusable` or `missing` → Solo, naming
  the vehicle, its state and reason and the remedy `/agent-workflow-kit agents` (fix or remove an
  unusable path first), never the other vehicle.

**Recipe fidelity — the converse: every ready backend, every round.** Degradation is the *only*
licence to run fewer backends than the recipe names. When the resolved recipe is `council` and BOTH
reviewers are `ready`, EVERY review round runs BOTH — skipping a ready backend for quota, convenience,
or "the other one already shipped" is a **SILENT downgrade of Council → Reviewed, and is forbidden**.
The distinction is strict: an *unavailable* backend is a LOUD, stated degrade (the lattice above); a
*ready* backend you quietly drop is a fidelity breach, not a degrade. The same holds for any recipe
that names ≥2 backends, in the spec review and in the diff review alike.

**How each review ends — never by dropping a ready backend.** The spec review converges when one round
returns **0 blockers + 0 majors** from every member the recipe names, each verdict ship-class. In the
spec review **backend divergence** (one backend grounded-ships while another keeps revising mechanics)
is the crossover: the loop stops there and the open point is resolved at **altitude**, never by
exhausting the strictest backend. At altitude the surviving major is raised to an explicit acceptance
invariant Execute must meet, or its mechanics are handed to the diff, a fold like any other
([`procedures.md`](procedures.md), plan-authoring step 5). The diff review ends as `plan-execution`
step 5 states.

## 5. Quota & health guard (advisory)

Backends are **subscription** services with **finite** quota. Each bridge runs on its **host
posture** — the model the user set in the bridge settings file, else the bridge's built-in default; a
weaker model is the user's choice in that setting, never the orchestrator's per call (a probe is the
one route to a one-off, and its review receipt never attests). The orchestrator's quota lever is the
recipe: remember that **Council spends two backends' quota** for one decision.

This guides *which recipe to choose up front* — it is
**never a licence to drop a ready backend mid-Council** (that is the §4 fidelity breach, not a quota
saving). Once `council` is the resolved recipe and both backends are `ready`, the two-backend cost is
already accepted. In the spec review run both, every round, until one round comes back clean or
**backend divergence** marks the crossover (§4). The diff review runs until it has ended as
`plan-execution` step 5 states.

### Cost lanes — route every step to the cheapest adequate executor

Model quota is one axis of a wider guard: work has **lanes**, and every step routes to the
**cheapest adequate executor**:

- **L0 — deterministic script.** Anything rule-driven and verifiable by exit code: the batched
  project gate matrix (the family's generic gate runner over a project-declared
  `docs/ai/gates.json`), the docs cap/index checks, the rotation `--check` scripts
  (changelog / issues / decisions). If a step CAN be a script, it IS a script — a model
  re-reading what an exit code already proves is the canonical waste.
- **L1 — cheap subagent** (by default a small model at low effort, bounded read-only tools): mechanical
  extraction at scale — inventories, fact sweeps, changelog fact-skeletons, digesting long
  failing output. Extraction and drafting ONLY; the orchestrator verifies the output against
  sources and owns every conclusion.
- **L2 — subscription bridge** (`codex` / `agy`): review and bounded delegated execution,
  governed by the recipes above; every kept or attesting run is on the bridge's host posture
  (economy on this lane comes from precomputed context, never a per-call downgrade).
- **L3 — frontier main lane**: judgment — plans, folds, syntheses, ADR / handover /
  changelog-entry wording, user-facing copy, go/no-go, real code.

Two rules bound the routing. **A step with no named guardrail does not move down a lane** — a
deterministic checker, a pinned test, or a verifying orchestrator must catch a cheaper executor's
error, otherwise the step stays where it is. And the **red lines never move down**: council
reviews on the bridges' host posture · real code implementation · ADR / plan / handover /
changelog-entry wording · persuasive user-facing copy · go/no-go judgment · the maintainer's
approval asks (commit / push / publish — cost tiering never touches approval gates).

**Asymmetric pairing** is the default composition: the cheap lane drafts, a deterministic tool or
the frontier verifies and signs — never the reverse.

**Prompt economy (autonomy-preserving dispatch).** Under a zero-prompt autonomy bar the lanes also
bound the TOOLS a dispatch may carry: **(a)** read-only fan-out — research, sweeps, extraction —
runs ONLY on **restricted-tool vehicles** (read-only tools, no shell); handing a full-tool
subagent to read-only work is a **forbidden lane downgrade** — an invisible prompt-flood plus
blast radius, not just tokens — and a subagent is never instructed to run a shell command for
facts obtainable read-only. **(b)** A command an allow rule approves is issued as ONE plain pipeline per call
— a `;`/`&&` chain or an env-prefixed invocation never matches a prefix allow rule.
**(c)** A fan-out LAUNCHER tool may itself gate per call — under a
zero-prompt bar prefer the agent-spawn lane with placed vehicles. This clause is
**capability-gated** (route by what the host HAS): on a harness with restricted-tool subagent
vehicles, use them; WITHOUT restricted-tool vehicles — whether or not generic full-tool spawning
exists — read-only research stays in the orchestrator's own context —
never a vehicle mandate a host cannot satisfy. **(d)** a stage that fires repeated WRITER commands
batches them — a stage's evidence declarations (red-proofs, degrades) ride consecutive plain
writer invocations of ONE allow-listed tool, and the remaining stage writers combine via one
launcher per stage; never an unbatched writer scatter (each gated write is its own prompt). The clause narrows
TOOLS for read-only work and authoring — judgment, code, and synthesis stay at the frontier lane, and
a task that needs to run commands keeps a full-tool subagent; an authoring slice rides the no-shell author vehicle. **Honest limit:**
no deterministic gate classifies a dispatch — enforcement is this canon at the point of use,
the placed vehicles, and the retro loop.

**The Subagent carrier is a Claude Code lane**, exactly like the placed vehicles above: the no-shell
author vehicle for an author slot (§4's condition applies), the full-tool executor for every other
subagent slot. Its readiness is the vehicle FILE, never the host. On a host that cannot dispatch the vehicle, the
rendered dispatch form is an **instruction the orchestrator follows by hand** and reports as such —
never reported as a subagent dispatch.

**Sandbox lanes.** Under an OS sandbox the lanes split once more by **surface class**: the L0
surfaces are **sandbox-safe** (gate/state/coverage checks, git reads, plain no-network tests);
the bridge wrappers are **genuinely unsandboxed** (they need network); npm-cache-touching commands
are **COMMAND-SHAPE dependent** — first try the sandbox-safe shape (cache under `$TMPDIR`,
offline/notifier off) before moving anything out. Two driving rules: **move ONLY the failing
command out of the sandbox, never its class**, and **BATCH consecutive unsandboxed calls** — a
blanket unsandbox after one failure is the canonical over-reaction. **Pre-dispatch host-diff:**
before the FIRST dispatch of each bridge, diff the hosts of the services its manifest names against the live
sandbox's allowed hosts — a missing host is surfaced to the maintainer BEFORE dispatching, never
fired into a known prompt. **Nested-sandbox honesty:** a backend CLI that ships its OWN OS sandbox
cannot run nested inside a harness sandbox — route it outside (an excluded command / a per-run
consented bypass) on the OBSERVED failure, never a preemptive blanket.

**Incident repair (your own error) defaults down-lane:** salvage recorded state first (journals,
transcripts, git), replay it deterministically (L0), hand the leftovers to L1 in one batch —
frontier re-derivation of recoverable state is the expensive failure mode, and the maintainer
never pays frontier tokens for the agent's own mistake.

A **standing health advisory** applies to `agy`: the Antigravity service can **stall on substantive
prompts** (a long hang that returns nothing — an external service issue, not a setup problem;
tracked as **Issue-001** in the kit's known issues). It is **invisible to file-presence detection**,
so it is *not* a readiness signal — only a standing caveat. The **grounded** `agy-review` contract
makes `agy` a **sound** second opinion — it removes the stale-model / partial-diff **false positives**
that the old ungrounded, `--add-dir`-roaming reviews produced — so `agy` is no longer something to
merely avoid. But the *service* stall is a **separate, real** risk that grounding does **not** remove,
so keep reviews **focused** (the inherited hard timeout is the guard) and **prefer `codex`** for large
or latency-sensitive substantive reviews (the deterministic Reviewed
tie-break in §3). The recipe machinery **never runs a subscription CLI** to check — detection stays
read-only.

## 6. The orchestrator always commits

No recipe lets a carrier commit or perform a git write: a review backend reads and returns findings;
a delegated backend edits inside its own sandbox and returns a diff the orchestrator reviews; a
subagent edits only the files its brief names — and the orchestrator alone stages and commits. The kit's `recipes` surface is
**read-only** — it lists the recipes, plans one for the current environment, and recommends a
default; it **never executes** a recipe and **never runs a subscription CLI**. The orchestrator
executes the chosen recipe through the bridge skills, the no-shell author vehicle for an author slot
or the full-tool executor for every other subagent slot, accepts or rejects
every returned edit, runs the
verification gate, and makes the **one** commit — exactly as the plan lifecycle (`planning.md`)
requires.

## 7. Checkpoint-bounded autonomy (the policy every recipe runs under)

Autonomy is **checkpoint-bounded**: between human checkpoints the orchestrator runs as autonomously
as the project declares, and the checkpoints themselves never move. The policy is declared per
project in `docs/ai/autonomy.json` — **red-lines** (always in force: `commit`/`push`/`publish` ask;
`network`/`credentials`/`fs_outside_repo` deny) plus a **per-activity autonomy level**: `sandbox`
(the OS sandbox confines and auto-allows confined commands — work runs to the next checkpoint
without per-command prompts) or `prompt` (every non-allowlisted command prompts; the sandbox, where
enabled, still confines). **Read it at session start.** An **absent** file means the computed
defaults ARE the policy (every activity floors at `prompt`); a **malformed** file is a loud STOP —
never guess around it. The **sandbox is the floor, not the permission**: red-line commands keep
their asks at every level, and cost tiering (§5) never touches an approval gate. For **delegated
backends the policy is informational** — enforcement stays the OS sandbox plus the orchestrator
process (a backend never gains autonomy the orchestrator itself does not have). Declare and edit
the policy with `/agent-workflow-kit set-autonomy` (previews first; hand-editing stays supported);
render it into the harness settings with the kit's velocity `--autonomy` mode.
