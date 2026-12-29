# How the main agent drives `codex`

`codex` is a **delegated-execution backend**: the main agent stays the orchestrator and hands codex a
bounded sub-task answered from the **ChatGPT subscription**. Codex has two modes here — a sandboxed
**executor** (`codex-exec`) and a read-only **reviewer** (`codex-review`). Treat all codex output as
**advisory**: the orchestrator owns the accepted edits, the verification, the commit, and the final
judgment.

## Delegation checklist

1. Decide the mode: `codex-exec` to *do* (edit the repo under the sandbox), `codex-review` to *judge*
   (advisory findings, no edits).
2. Run the wrapper from the **target project root** so codex auto-merges its `AGENTS.md` (the wrappers
   also preflight that a root `AGENTS.md` and a git work tree exist, and fail fast before spending a run).
3. For an ad-hoc instruction, make it self-contained: codex cannot see your conversation — embed the
   goal, the relevant paths, the non-goals, and the expected result. The project's rules come from the
   already-merged `AGENTS.md`.
4. Let codex run; then **review its diff yourself** and re-run the project's gates.
5. **Commit yourself** — codex never commits (a git-write shim enforces it; see below).

## Model & effort: the host posture

Delegated codex work runs on the host posture: `CODEX_MODEL` / `CODEX_EFFORT` from the bridge settings
file, else the built-in default `gpt-6.2-sol` / `high`, checked against the installed CLI's catalog
before any spend. `/agent-workflow-kit bridge-settings` shows the models the installed codex offers and
sets the host posture. An environment value off the host posture is a one-off and is **refused** (exit 2)
with the settings-file remedy unless `CODEX_PROBE=1` — do not "tune down" the model or effort per call;
a weaker model is the user's choice in the setting. Whether the default is the strongest selectable
model is a hand-checked claim with no automated gate and no recorded date — see SKILL.md. Quota is
metered in **messages** (rolling 5h + weekly), so economy comes from removing waste (clean capture, the
precomputed review diff, resume), never from a per-call downgrade. A probe (`CODEX_PROBE=1`, loud) is
the one route to a one-off — never use its output as real work; its review receipt never attests.

## Posture banners — quote them verbatim

Every dispatch states the posture asked for on ONE stderr line: `codex-exec` emits
`exec posture: model=… effort=… tier=… sandbox=jev-profile|workspace-write session=fresh|resume:<id> jev=… source=… timeout=…`
(fresh and resume alike, only after the resume id is resolved and validated), `codex-review` emits
`review posture: model=… effort=… tier=… jev=… source=… timeout=…`. When you label a dispatch for a user or a
record, **quote the posture banner verbatim** — the banner is the machine-stated posture; a prose
re-type drifts; the banner names the model asked for; whenever the agent model report line names a change of
model, tell the user so in plain words, in the message that reports the verdict or the work. The `jev=`
field says what the run reaches: the run hosts its service-facts.txt lists under the permissions profile
`jev`, else `jev=unreachable (<reason>)` on today's flags (`codex-exec`:
`sandbox=workspace-write`, network off; `codex-review`: `--sandbox read-only`); a run whose codex refuses
the profile exits 72. The `jev=`, `source=` (`model:<s>,effort:<s>`, each `default`, `setting` or
`environment`) and `timeout=` fields are **banner-only** (`timeout=` is exactly the duration handed
to `timeout(1)`; on exec `uncapped` when no capping binary is on PATH, while `codex-review` fails
CLOSED pre-spend there) — informational, never part of a receipt or the banner↔receipt parity.

**The agent model report line.** After each run of the CLI, a retry without the schema included, both wrappers
print on stderr what the CLI itself reported about its model, in one of three forms:

- `agent model report: <wrapper>, asked for <model>; the CLI reports a change of model: <its message>`, one
  line per change codex reported;
- `agent model report: <wrapper>, asked for <model>; the CLI reports no model it ran on, and no change of model`;
- `agent model report: <wrapper>, asked for <model>; the run's stream could not be read`.

The second form confirms nothing: codex names a model only when it reports a change, and it can stay silent on
one. The line changes neither the exit status nor the receipt: a review with a reported change still attests.

## Exec vs review

Use **`codex-exec`** when there is a concrete plan or focused instruction to implement, the project
declares Hard Constraints + gates in `AGENTS.md`, the work fits `workspace-write` with no network beyond
the run hosts its service-facts.txt lists, and you can review the resulting diff.

Use **`codex-review plan`** for a cold second opinion on a plan before executing it (risks, missing or
mis-ordered steps, scope creep, missing gates).

Use **`codex-review code`** for advisory, severity-tagged findings on uncommitted changes. The wrapper
**precomputes the whole change set** — repo map, `git status`, staged + unstaged diff, and the
**contents of untracked files** (binaries noted but skipped, symlinks shown as targets;
never-committable untracked paths — devices/FIFOs/sockets — excluded from the review domain
entirely) — and feeds it in, so codex does not burn a run roaming the filesystem to
rediscover it. A clean tree exits 0 *before* a run is spent. An oversized payload (over
`CODEX_REVIEW_MAX_TOTAL_BYTES`, default 1.5 MB) is written to a git-dir temp file and referenced by
path — never silently truncated. Set `CODEX_REVIEW_SCHEMA=1` to get findings back as a validated JSON
object (raw-text fallback on failure).

## Usage

```bash
codex-exec docs/plans/<slug>.md                  # drive a plan file
echo "apply review fix: tighten the guard in X, keep tests green" | codex-exec -
codex-exec <file|-> -- <extra codex flags>       # GUARDED passthrough AFTER `--` (policy/model/capture flags rejected; some relaxed only under CODEX_PROBE=1)

codex-exec --resume-last docs/plans/<slug>.md    # continue the last session, no re-send
echo "now do step 2" | codex-exec --resume <id> -

codex-review plan docs/plans/<slug>.md            # critique a plan before executing it
codex-review code                                 # review the current working-tree diff (precomputed)
codex-review code "focus on the reducer and its tests"
```

`codex-exec` prepends an **orchestrator execution contract**: work in the current tree, never
git-write, *obey* the already-merged `AGENTS.md` (Hard Constraints + declared gates), self-review the
diff (incl. untracked files), run the project's declared gates (STOP if none are declared), don't
commit, report blockers. It captures only codex's **final message** (`-o`) and, on a **non-resume**
run, records the session id to `${CODEX_SESSION_FILE:-./.codex-last-session}`. The JSON event stream
+ reasoning go to a run trace that is **read before it is discarded** — fresh runs and resumes share
ONE capture posture, and the wrapper scans that trace on every completed run for a nested-sandbox
failure the run SURVIVED (see [`sandbox-and-flags.md`](sandbox-and-flags.md#clean-output-capture)).

## Resume — iterate without re-sending context

```bash
codex-exec --resume-last <plan-file|->     # session id read from the sidecar
codex-exec --resume <session-id> <file|->  # explicit session id
```

Resume continues the SAME codex session, so you avoid re-sending the original context. It runs through
the wrapper, which **re-establishes every invariant** (the subscription-only key rule — unset every
`*_API_KEY` except the passed variables its service-facts.txt lists — `--ignore-user-config`, the host
posture's model/effort) and **restates the full posture via `-c`** — because `codex exec resume` resets the sandbox/approval/network posture and
rejects `-s`/`--add-dir`/`-C`, the wrapper passes `-c approval_policy=never` and the posture it chooses
afresh for this run: the profile `jev`'s four overrides, or `-c sandbox_mode=workspace-write -c
sandbox_workspace_write.network_access=false`. A resume takes no passthrough flags and an
empty resumed instruction is rejected. Prefer resume over re-dispatching a fresh run when you are
iterating on the same task; start a fresh `codex-exec` when the task changes.

## The commit boundary & the git-write shim

- **Repo edits** are codex's job *inside* `codex-exec`'s workspace-write sandbox — but you **review the
  diff** before accepting/committing it. `codex-review` makes no edits at all (read-only sandbox).
- **Git writes** (branch/add/commit/stash/reset/checkout/tag/rewrite) are never delegated. Beyond the
  prompt contract, `codex-exec` prepends a physical **git-write shim** to the codex subprocess's
  `PATH`: a `git` wrapper file that passes read-only verbs through to the real git and **blocks every
  write/unknown verb** (codex spawns `git` via `execve`, which bypasses shell functions, so the
  boundary must be a real executable; the real git path is baked into the shim, not exposed as an env
  var). `git config` is read-only too (blocked on a write flag or a `<name> <value>` set form). The
  orchestrator commits after review.
- **New dependencies / network installs** are done by hand (exec reaches only the run hosts its service-facts.txt lists), then codex is re-dispatched.
- **A hung run**: at `CODEX_HARD_TIMEOUT` (exec 3600s / review 1800s), `timeout` sends TERM. Exit 124
  is reported as "exceeded the hard cap". Raise the cap for a known-healthy slow run. A run that ignores
  TERM can be killed by force 15 seconds later (exit 137). Exit 137, "killed by force", does not tell
  its cause: the cap, where the run had one, or the system, for example for lack of memory.

## Prompt shapes (for ad-hoc `codex-exec -` instructions)

```text
Implement the change below from the current project root.
Obey root AGENTS.md (already in your context), especially its Hard Constraints and declared gates.
Do not run git write commands. Do not commit.
If a dependency install, a network call to a host the execution contract does not name as reachable, a missing gate set, or an out-of-repo write is needed, STOP and report.

<the focused instruction + relevant paths>
```

The review prompt shapes are built into `codex-review` itself — you only pass `plan <file>` or
`code [focus]`; the wrapper supplies the assembled diff + the severity-tagged-findings + verdict
directive (or the JSON-schema directive when `CODEX_REVIEW_SCHEMA=1`).

## Handling output

codex output is advisory. Before acting:

- Re-run the project's gates yourself; don't trust a "green" claim you didn't see.
- Inspect the diff yourself; check edits against the project's `AGENTS.md` rules.
- Reject advice that conflicts with user instructions, repository rules, or security boundaries.
- Report uncertainty clearly, and summarise only verified claims back to the user.
