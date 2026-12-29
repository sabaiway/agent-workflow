# How the main agent drives `agy`

`agy` is a **delegated-execution backend**: the main agent stays the orchestrator and hands `agy` a
bounded, self-contained sub-task. `agy` answers from the **subscription** quota, so the goal is
maximum useful output per token of that quota. Treat its output as **advisory** — the main agent owns
edits, verification, and final judgment.

## Delegation checklist

1. Pick the narrowest useful question.
2. Run on the host posture (the user's `AGY_MODEL` setting); only an `agy-run` probe names a one-run model.
3. Include only the relevant excerpts, paths, constraints, and the expected output shape.
4. State permission boundaries in the prompt (no edits, no git writes).
5. Run `agy-run` headlessly.
6. Treat the response as advisory and verify before acting.

## Model selection

Reviews and kept work run on the host posture: `AGY_MODEL` in the bridge settings file, else
`posture.model` in the bridge's `capability.json`; a weaker model is the user's choice in that setting, never a per-call pick.
**`/agent-workflow-kit bridge-settings`** shows the model in effect and the models the installed `agy` offers, and sets that
setting; an `agy-run` probe may name any offered id or display string as its one-run model.

Don't reach for a stronger model by reflex — a lighter one answers most reachability/probe questions for a
fraction of the quota.

## Quota economy

Subscription quota is finite. Prefer:

- A short probe on a lighter model before a large run on a stronger one.
- One sharp question over broad "review everything" prompts.
- Prompt files with trimmed excerpts instead of whole repositories.
- `AGY_TIMEOUT=2m` for probes, longer timeouts only for deep reviews.
- Reusing a conversation with `--continue` when the context is already loaded.

## Continue vs. fresh

```bash
# Continue the most recent conversation (cheaper than re-sending context):
agy-run "Given your previous review, list only the top three risks." -- --continue

# Resume a specific conversation by id:
agy-run "Continue from the prior architecture critique; focus on test gaps." -- --conversation <id>
```

Use conversation state only when it saves quota or preserves useful context. For auditable decisions,
prefer self-contained prompts.

## Review via `agy-review` (grounded second opinion)

For a code / plan / diff review, drive the dedicated **`agy-review`** wrapper rather than hand-rolling a
prompt for `agy-run`. It **mechanizes the grounded-review contract** (see
[`review-prompt.md`](./review-prompt.md)) so grounding is the enforced default, not a per-call effort:

```bash
agy-review code  --facts @facts.md [--decided @decided.md] [--focus "…"] [extra focus…]   # facts REQUIRED — refuses pre-spend
agy-review code  --ungrounded                  # explicit escape: throwaway ungrounded opinion (never attests)
agy-review plan  <plan-file> [--facts @f] [--decided @f] [--focus "…"]   # no facts ⇒ loud warning, proceeds
agy-review diff  <diff-file> [--facts @f] [--decided @f] [--focus "…"]
agy-review --continue          [--decided @f] [--focus "…"]   # round-2 delta — no re-assembly
agy-review --conversation <id> [--decided @f] [--focus "…"]
```

`code` fails CLOSED without a non-empty `--facts` payload — the refusal fires before any run is
spent; the explicit escapes are `--ungrounded` and `AGY_PROBE=1` (a probe never attests).

What it does for you, and what YOU must supply:

- **It** assembles POSTURE + a model/cutoff GUARD + your facts + your already-decided list + your focus
  + the artifact (in `code` mode, the **repo-complete** working-tree change set) + a strict output
  SHAPE, then delegates execution to `agy-run` (so the hard timeout, the subscription invariant, and
  the single-argv byte ceiling apply once).
- **You** supply what a script can't generate: `--facts @file` (the **verified facts** the model must
  review AGAINST — the review passes a rule against its file reads, so without this it guesses), `--decided @file` (the
  **anti-circling** list of things already handled — the round-2 payload), and `--focus`.
- **Anti-circling round 2:** after folding round 1, iterate with `agy-review --continue --decided
  @round1-decisions.md --focus "only the still-open items"`. The continuation sends a small DELTA
  (restated posture + new focus + the output shape + the decided list) and never re-sends the artifact
  — `agy` holds it in the conversation.
- **Oversized `code` review — a CHUNKED FEED, not a refusal.** Past the byte ceiling
  (`AGY_MAX_PROMPT_BYTES`, default 120000) the assembled change set is cut into under-cap parts at
  line boundaries, fed over continuation turns (each turn: reply `OK` only), and reviewed in a final
  turn. **Delivery is proven, not assumed:** the wrapper picks an interior line from each part AFTER
  assembly and asks for it BY ADDRESS in a `### Delivery proof` section that comes FIRST in the
  output; a missing or non-matching echo is a FAILED review — `exit 4`, **no receipt**. The cost is
  stated before it is spent (N parts = N+1 subscription turns) and `AGY_REVIEW_MAX_TOTAL_BYTES`
  (default 240000) refuses an over-large feed BEFORE turn 1. `plan`/`diff` keep refusing over the cap
  — their artifact is an operator-supplied file the operator can split.
  `AGY_REVIEW_ALLOW_ADDDIR` is **RETIRED** (recognized, arms nothing): a review's own run settings carry
  a rule against the model's `read_file`, so the offload it armed could return a confident fabrication with no way to tell.
  The kit never grants that permission — the feed exists so none is needed.
- **Denied tools.** Every dispatch of a review denies the model file edits, file reads and commands, for
  that run alone (measured on agy 1.6.2 with no allow rule in the user's own agy settings); a web search is not
  covered. A review that ends without a verdict or fails its delivery proof names the actions agy denied, and
  a feed turn that was denied and answered nothing stops the feed: `exit 4`, **no receipt**. Re-run the review.
- **Model:** the host posture (the `AGY_MODEL` setting, else `posture.model` in the bridge's `capability.json`), checked once
  per run against `agy models`; an `AGY_MODEL` environment value off it is a one-off, refused pre-spend
  unless `AGY_PROBE=1` (a probe review never attests). The service can still **stall on large/substantive prompts**
  (Issue-001) — keep reviews **focused**; the hard timeout is the guard.
- **Posture banner — quote it verbatim.** Every review states the posture asked for on ONE stderr line
  (`review posture: model=… source=… timeout=…`). When you label a dispatch for a user or a record,
  **quote the posture banner verbatim** — the banner is the machine-stated posture; a prose re-type
  drifts; the banner names the model asked for; whenever the agent model report line names a change of
  model, tell the user so in plain words, in the message that reports the verdict or the work.
  The `source=` field (`model:<s>`, `default`, `setting` or `environment`) and the `timeout=`
  field are **banner-only** (`timeout=` is the duration `agy-run` hands to `timeout(1)`, and for a
  review fed in parts the budget all its turns share;
  without a capping binary `agy-review` fails CLOSED pre-spend, so an uncapped review banner no
  longer exists) — informational, never part of the receipt posture.
- **Model report line — what it says and cannot say.** Right after the banner a review prints one stderr line,
  `agent model report: agy-review, asked for <model>; the CLI reports no model it runs on`, once for all its
  turns; a direct `agy-run` prints the same line under its own name right before the CLI starts. With an
  explicitly empty `AGY_MODEL` the middle reads `no --model flag given (agy's own settings decide)`. `agy`
  never says which model it ran, so the line neither confirms the model asked for nor shows a change of it,
  and a model named inside `--settings` after `--` is not read.

## Escalation policy (edits, network, git)

The wrapper passes no `--add-dir`, no `--dangerously-skip-permissions`, and no `--sandbox`. Treat this
as a **policy boundary you state in the prompt, not an enforced sandbox** — a headless agy 1.6.2 wrote a file into
the current folder with no prompt, and only `agy-review` denies that (measured on agy 1.6.2 with no allow rule in your
own agy settings) — so prompt `agy-run` as a
read-only reviewer, and reach for `-- --sandbox` for anything that might trigger terminal/tool work:

```text
Do not edit files. Do not run git write commands. Do not branch, add, commit, stash, reset, or
rewrite history. Return findings and suggested changes only.
```

- **Repo edits** stay with the orchestrator. If a flow truly needs `agy` to write files, opt in
  explicitly — `agy-run "..." -- --add-dir . --dangerously-skip-permissions` — and review the diff.
- **New dependencies / network installs** are done by hand, not by `agy`.
- **Git writes** (branch/commit) are never delegated — the orchestrator commits after review.
- Prefer `-- --sandbox` for any prompt that might trigger terminal work.

## Project-context prompts

Probe **reachability** from a project root (an `agy-run` probe, so a one-run model is fine) — this is the one place `agy` reading its cwd
context file is the point of the prompt:

```bash
AGY_MODEL="<an offered id>" agy-run \
  "Read the cwd context file and report the dialogue language plus one Hard Constraint."
AGY_MODEL="<an offered id>" agy-run \
  "Without using a file pointer, is there a project-specific planning skill in this repo? Name it and cite its path."
```

**For an actual review, do NOT hand-roll a prompt that tells `agy` to "use the root context file if
reachable"** — that is the documented root cause of guessing (what the model happens to read is not what you
asked it to review). Use **`agy-review`** (above): it makes the review
**self-contained via `--facts`** plus the assembled artifact, so the review never *depends* on `agy`
reading anything. `agy` may still surface the single cwd context file, but the grounded contract does
not rely on it.

## Handling output

`agy` returns plain text. Do not assume it is complete, current, or machine-valid. Before acting:

- Check claims against local files or primary sources available to the main agent.
- Re-run local tests and linters yourself.
- Reject advice that conflicts with user instructions, repository rules, or security boundaries.
- Summarise uncertainty clearly when reporting back to the user.
