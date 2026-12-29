# `codex` sandbox, flags & policy (reference)

The source of truth is the live binary: `codex --version`, `codex --help`, `codex exec --help`. The
tables below were captured from **codex-cli 0.142.3**; if the binary disagrees, the binary wins. The
wrapper commands are `codex-exec` and `codex-review`, backed by `bin/codex-exec.sh` /
`bin/codex-review.sh`.

## Sandbox levels — when to use which

| Level | Can write? | Network? | Wrapper that uses it |
|---|---|---|---|
| permissions profile `jev` | exec: the repository, `/tmp` and `$TMPDIR`; review: nothing | the run hosts its service-facts.txt lists | both wrappers on Linux with codex-cli 0.160.0 or newer (conditions below) |
| `read-only` | no | no | `codex-review`, the fallback (codex only reads + emits findings) |
| `workspace-write` | repository, `/tmp` and `$TMPDIR` | off (forced off) | `codex-exec`, the fallback (codex edits the repo) |
| `danger-full-access` | anywhere | yes | never used by this skill |

**A sandbox bounds WRITES, not READS.** Even `read-only` can read any file on disk (it is what kept a
naive review roaming into `~/.claude/**` and producing multi-MB transcripts). Read-scoping is therefore
a **prompt + env** concern, not a sandbox one — see the review read-fence below. Under `read-only` codex
*structurally* cannot edit, create, delete, or git-write; it can only read and report.

## Flags the wrappers always pass

`codex-exec`, on today's flags:

```bash
codex exec --ignore-user-config \
  --sandbox workspace-write \
  -c approval_policy=never \
  -c sandbox_workspace_write.network_access=false \
  -c model_reasoning_effort="$CODEX_EFFORT" \
  -c hide_agent_reasoning=true -c model_reasoning_summary=none \
  --color never -o "$out" --json -m "$CODEX_MODEL" -
```

On Linux with codex-cli 0.160.0 or newer, from a repository outside every temp root and off a codex
version and profile digest recorded as refused, the first two
posture flags (`--sandbox workspace-write` and the `network_access=false` override) give way to the
permissions profile `jev` — four overrides, never beside `--sandbox` or `sandbox_mode` (codex refuses
both together). Here `$run_domains` is the domain table rendered from the run hosts its service-facts.txt lists:

```bash
  -c default_permissions=jev -c permissions.jev.network.enabled=true \
  -c "permissions.jev.network.domains=$run_domains" \
  -c 'permissions.jev.filesystem={":root"="read",":tmpdir"="write",":slash_tmp"="write",":workspace_roots"={"."="write"}}'
```

`codex-review` is the same minus the write/network posture, plus (optionally) `--output-schema`: on
today's flags `--sandbox read-only`, which in v0.142.3 also grants **no network** (the
`sandbox_workspace_write.*` config, `network_access` included, applies **only** to `workspace-write`);
under the profile `jev` the same four overrides with `permissions.jev.filesystem={":root"="read"}` —
no write entry at all, so a review still writes nothing. The banner's `jev=` field names the posture.

### Clean output capture

**ONE capture posture, fresh runs and resumes alike.** `-o`/`--output-last-message` writes ONLY
codex's final message; `--json` streams the structured event stream (incl. `thread.started`, which
carries the session id) into the run trace, with stderr merged into it; `--color never` +
`-c hide_agent_reasoning=true` + `-c model_reasoning_summary=none` strip colour and chain-of-thought.
`codex exec resume` accepts `-o` and `--json` too (live-probed on codex-cli 0.147.0 — though NOT
`--color`, which stays on the fresh lane), so the resume lane is no longer the odd one out: it used
to print its final message straight to stdout with the event stream nowhere, which left the very
mode a nested-sandbox incident fired on without a structured evidence surface. Net effect: the wrapper prints just the final answer. **Reasoning still runs at
the run's effort** — quality is unchanged; only the *noise* is dropped. On success `codex-exec` extracts the
session id from the trace and records it to `${CODEX_SESSION_FILE:-./.codex-last-session}` (so
`--resume-last` can find it) and echoes `session: <id>` to stderr. On a missing/empty final-message
file it falls back to the trace tail (loud, never silent).

The trace is **read before it is discarded**, on every completed run. A `command_execution` item in
the `--json` stream carries `{command, aggregated_output, exit_code, status}`, and `aggregated_output`
is that tool call's combined stdout+stderr — exactly where an absorbed `bwrap` failure lands. The
scan is line-oriented and tolerant of the mixed stream the merge produces: a line that is not a
well-formed item is simply not evidence, never a parse error. See the dual policy in
[`../capability.json`](../capability.json) `roles.execute.contract.notes` — the failed-run arm keeps
its loose whole-trace rule, and the successful-run arm demands both tokens inside ONE item whose
failure is proven.

## Host posture (model & effort)

The wrappers run on the host posture: `CODEX_MODEL` / `CODEX_EFFORT` from the bridge settings file, else
the built-in default `gpt-6.2-sol` / `high`, checked pre-spend against the installed CLI's catalog
(`codex debug models`); `/agent-workflow-kit bridge-settings` shows the models offered and sets one. A model or effort the catalog does not offer, and an environment value off the
host posture (a one-off), are **refused** (exit 2, loud) with the settings-file remedy; a weaker model
is the user's choice in the setting, never a per-call downgrade. (Whether the default is the strongest
selectable model is a hand-checked claim with no automated gate — see SKILL.md.) `CODEX_PROBE=1` is the
one route to a one-off, for a throwaway probe only (echoed loudly; a nonced `codex-exec` probe one-off
is refused), and a probe still runs on the subscription, in the sandbox, with clean capture.

## Passthrough guard (two tiers, after a literal `--`)

`codex-exec` owns the safety + quality policy, so it filters passthrough flags:

- **Tier 1 — ALWAYS rejected, even under `CODEX_PROBE=1`:** anything that would defeat the policy or the
  capture — `-c`/`--config`, `-s`/`--sandbox`, `--full-auto`, `--dangerously-bypass-*`, `--oss`,
  `--local-provider`, `-p`/`--profile`, `-m`/`--model` (the model is the host posture or `CODEX_MODEL`), and the
  capture flags `-o`/`--output-last-message`/`--json`/`--color`/`--output-schema`/`--ephemeral`.
- **Tier 2 — context/discovery knobs, rejected for a real run but allowed under `CODEX_PROBE=1`:**
  `--add-dir`, `-C`/`--cd`, `--skip-git-repo-check`, `--ignore-rules`, `--enable`/`--disable`.

Args passed WITHOUT the `--` separator are rejected (a likely mistake), never silently dropped. Need
more than the wrapper allows? Invoke `codex` directly — outside the subscription/policy guarantees.

Note that `--skip-git-repo-check` (tier 2) only relaxes **codex's own** git-repo check; the wrapper's
preflight still **requires a git work tree and a root `AGENTS.md`** and STOPs first if either is
missing — passing it does not let `codex-exec` run outside a repo.

## Network

A run reaches the run hosts its service-facts.txt lists under the permissions profile `jev`; on today's flags `codex-exec` keeps the network off. Either way **new dependencies and any other
network step are installed by a human**, not by codex: if a task needs a new package, codex must STOP
and report it; the orchestrator installs it, then re-dispatches. The profile runs on Linux with
codex-cli 0.160.0 or newer, off a codex version and profile digest recorded as refused and, for
`codex-exec`, from a repository whose root and git common dir sit outside `/tmp` and `$TMPDIR` (there
the profile would leave `.git` writable); every other run keeps today's flags and its banner says
`jev=unreachable (<reason>)`.

**The loud failure.** A run whose codex refuses the profile — a "Permissions profile `jev` …" or
"Configured filesystem path … is not recognized …" error item before the turn starts, or `bwrap: execvp`
in a command item whose failure is proven — exits **72** with the matched message and no success
receipt (a nonced exec run records `transport-failure`; a review writes no receipt). The error-item case
appends `<codex version> <sha256 of the profile overrides>` to
`${XDG_STATE_HOME:-~/.local/state}/agent-workflow/codex-jev-profile-refused`, so the next run on that
version and digest takes today's flags before any spend; if that file cannot be written the wrapper
says so on stderr and the next run tries the profile again.

## Escalation & approvals

There is **no TTY** in `codex exec`, so `approval_policy=never`: codex never pauses for an interactive
approval. Any action that would need escalation (network beyond the run's posture, writes outside the repo, an ambiguous
decision) is **refused and reported**, and the orchestrator handles it by hand.

## Commit prohibition — enforced by a git-write shim

Delegated codex runs do not own repository history. Beyond the prompt contract (no branch/add/commit/
stash/reset/checkout/tag/rewrite), `codex-exec` **physically enforces** the boundary: it writes a `git`
shim into a temp dir and prepends that dir to the codex subprocess's `PATH`. codex spawns `git` via
`execve`, which bypasses exported shell functions, so the boundary must be a real executable file. The
shim:

- passes a **read-only allowlist** through to the real git (`status`, `diff`, `show`, `log`, `ls-files`,
  `rev-parse`, `cat-file`, `for-each-ref`, …);
- treats `git config` as **read-only** — blocked on any write/action flag (`--add`/`--unset`/…) or a
  `<name> <value>` set form (≥2 positionals);
- **blocks every other / unknown verb** (`add`, `commit`, `reset`, `checkout`, `merge`, `push`, `tag`,
  `update-ref`, `symbolic-ref`, `reflog`, …) with exit 13;
- bakes the **real git path into the shim itself** (never exposed as an env var — that would be a
  trivial bypass vector).

This is defence-in-depth beside the prompt contract; the orchestrator still reviews the diff and commits.

## Precomputed review diff (`codex-review code`)

`code` mode does NOT make codex discover the diff. The wrapper assembles the full surface — repo file
map (`git ls-files`), `git status`, staged + unstaged diff, and the **contents** of every untracked
regular file (NUL-safe; binaries noted but skipped, symlinks shown as targets; never-committable
untracked paths — devices/FIFOs/sockets — excluded from the review domain entirely) — into a
git-dir-local temp file (600 perms), then feeds it in. A **clean tree exits 0** before
a run is spent. If the assembled payload exceeds `CODEX_REVIEW_MAX_TOTAL_BYTES` (default `1500000`) it is
passed **by path** (read-fence carve-out) instead of inline — **never truncated**. `-s read-only` is
kept so codex may still read surrounding in-repo files for context.

### Optional structured findings

`CODEX_REVIEW_SCHEMA=1` adds `--output-schema` with a flexible schema (`findings[]` of
`severity`/`location`/`issue`/`suggested_change`/optional `evidence`, plus `verdict` and free-text
`notes`). `--output-schema` *constrains* the output (a probe confirmed it does not silently emit
non-conforming text); a raw-text retry covers a rare validation/run failure. Default OFF.

### Review read-fence (best-effort env hygiene)

`codex-review` runs under a throwaway `HOME` + `XDG_CONFIG_HOME`/`XDG_CACHE_HOME`/`XDG_DATA_HOME` with an
**absolute `CODEX_HOME`** so auth + history still resolve while codex's default config/cache roots point
at an empty dir (trims the roaming noise). When the user's real skill root `$HOME/.agents/skills`
exists, the throwaway home gets `.agents/skills` as a link to it (read-only on every posture), so a
review can load a skill, and the fence directives admit reading it. This is **env hygiene, NOT a security
boundary** — absolute paths anywhere on disk remain readable under `read-only`; the real read-scoping is
the prompt fence ("do not read outside the working tree, except the precomputed-diff temp file" and a
linked skill).

## `resume` — resets posture, restated via `-c`

`codex exec resume` re-dispatches an existing session without re-sending context. Its accepted flag
set is **NARROWER than `codex exec`'s** and must be read off `codex exec resume --help`, never
assumed from the parent command: it **rejects the posture flags** `-s`/`--add-dir`/`-C`, **resets**
the sandbox/approval/network posture, and — probed on codex-cli 0.147.0 — accepts
`-c`/`-m`/`--last`/`-o`/`--json` but **NOT `--color`**. Sending an unaccepted flag exits 2 before the
run starts, so the failure is loud and costs no quota; the wrapper's own test pins the accepted set
(`RESUME_ACCEPTED_FLAGS`) precisely because the hermetic fake CLI accepts any argv and cannot answer
this question. The `codex-exec --resume`/`--resume-last` entrypoint handles the reset: it restates
the entire policy via `-c` (`approval_policy=never` and the posture it chooses afresh for this run —
the profile `jev`'s four overrides, or `sandbox_mode=workspace-write` with
`sandbox_workspace_write.network_access=false`) plus the host posture's `-m`/effort and
`--ignore-user-config`, reads the session id from the sidecar (or an argument), and applies the same
EVIDENCE posture as a fresh run — `-o` for the final message, `--json` into the trace. Only a *raw*
`codex exec resume` outside the wrapper loses the posture.

## Hard timeout

A backgrounded/hung run survives otherwise, so both wrappers wrap codex in `timeout`/`gtimeout`
(`--kill-after=15s`): `CODEX_HARD_TIMEOUT` defaults to **3600s (exec)** / **1800s (review)**, sized for a
slow run at the host posture's effort. Exit 124 ⇒ "exceeded the hard cap" (raise the cap or narrow the task).
Exit 137 ⇒ "killed by force": by the cap, where the run had one, or by the system, for example for lack of
memory; the exit code does not tell which. If neither
`timeout` nor `gtimeout` is on `PATH`, `codex-exec` **warns loudly and runs uncapped** — never a silent
no-op — while `codex-review` **refuses pre-spend** (the fail-closed hard-timeout preflight).

## Subscription / config invariant

Both wrappers, before invoking codex:

- **unset** `OPENAI_BASE_URL` and every `*_API_KEY` except the passed variables its service-facts.txt lists,
  so a stray key can't switch to paid api-key billing; those variables pass as given (empty stays empty, unset stays unset) and change no flag;
- pass **`--ignore-user-config`** so a personal `~/.codex/config.toml` cannot change behaviour. Auth
  still works: codex reads the cached login from `CODEX_HOME` (`~/.codex`) regardless of that flag;
- preflight `codex login status` and refuse unless it contains `Logged in using ChatGPT`;
- preflight a git work tree and a root `AGENTS.md`, failing fast (before a run is spent) if missing.

## Native `codex review` is out of scope (why)

`codex review` is the CLI's built-in review subcommand, but this skill does **not** ship it. Its flag
surface (0.142.3) is `-c`/`--strict-config`/`--enable`/`--disable`/`--uncommitted`/`--base`/`--commit`/
`--title` — crucially it **rejects** `--ignore-user-config`, `-s`, `-m`, `-o`, `--json`,
`--output-schema`. Without `--ignore-user-config` a
personal `~/.codex/config.toml` loads (a live run forced `sandbox: workspace-write`), which breaks the
subscription/config-isolation invariant, and it has no clean-capture flag. `codex-review` runs `codex
exec` over the precomputed diff instead, keeping every invariant intact.

## Verified commands & flags (v0.142.3)

| Command / flag | Verified behaviour |
|---|---|
| `codex exec` | non-interactive run from stdin / a prompt arg (headless, no TTY) |
| `codex exec resume --last` / `resume <id>` | resume a session; **resets posture & rejects the `-s`/`--add-dir`/`-C` posture flags** (accepts `-c`/`-m`/`--last`/`-o`/`--json`) — restate posture via `-c` |
| `codex review` | built-in review subcommand — **NOT used** (rejects `--ignore-user-config`; see above) |
| `codex login` / `codex login status` | subscription auth flow + status check |
| `-c key=value` | override a config value (dotted, TOML-parsed) — how policy is set deterministically |
| `--sandbox <mode>` | `read-only` \| `workspace-write` \| `danger-full-access` (this skill uses the first two) |
| `-c approval_policy=never` | never pause for interactive approval (required: exec has no TTY) |
| `-c sandbox_workspace_write.network_access=false` | network off under workspace-write (exec on today's flags) |
| `-c default_permissions=jev` + `-c permissions.jev.*` | the permissions profile `jev`: its filesystem part and a network limited to the listed domains (probed on 0.160.0; never beside `--sandbox`/`sandbox_mode`) |
| `-c hide_agent_reasoning=true` / `-c model_reasoning_summary=none` | drop chain-of-thought from output (reasoning still runs) |
| `-o, --output-last-message <f>` | write ONLY the final message (clean capture) |
| `--json` | structured event stream (`thread.started` ⇒ session id) |
| `--output-schema <f>` | constrain output to a JSON schema (`CODEX_REVIEW_SCHEMA=1`) |
| `-m <model>` | model (the host posture: the `CODEX_MODEL` setting, else `gpt-6.2-sol`) |
| `-c model_reasoning_effort=<effort>` | reasoning effort (the host posture: the `CODEX_EFFORT` setting, else `high`) |
| `codex debug models` | the model catalog as JSON `models[]` (`slug`, `visibility`, `priority`, `supported_reasoning_levels`, `default_reasoning_level`) — the wrappers' pre-spend check; reads no stdin (probed on 0.160.0) |
| `--ignore-user-config` | do NOT load `$CODEX_HOME/config.toml`; auth still uses `CODEX_HOME` |
| `--color never` | disable ANSI colour in output |

## Environment variables

`CODEX_MODEL`, `CODEX_EFFORT`, `CODEX_HARD_TIMEOUT`, `CODEX_SESSION_FILE`, `CODEX_REVIEW_MAX_TOTAL_BYTES`,
`CODEX_REVIEW_SCHEMA`, `CODEX_PROBE` — see the knob table in [`../SKILL.md`](../SKILL.md#environment-knobs).

## Troubleshooting

- **`could not find bubblewrap on PATH`** (Linux): codex falls back to a bundled bubblewrap. Install
  `bubblewrap` (`sudo apt install bubblewrap` or equivalent) to silence the warning; it is only a
  blocker if sandbox startup actually fails.
- **`not on a ChatGPT subscription`** (wrapper preflight): run `codex login`; confirm with
  `codex login status` → `Logged in using ChatGPT`.
- **`must run inside a git working tree` / `no root AGENTS.md`** (wrapper preflight): run the wrapper
  from the target project root.
- **`exceeded the hard cap`** (exit 124): the run hit `CODEX_HARD_TIMEOUT` — raise it for a
  known-healthy slow run, or narrow the task, then re-dispatch.
- **`killed by force`** (exit 137): the time cap, where the run had one, or the system, for example for
  lack of memory, killed the run; the exit code does not tell which.
- **codex wants to install a dependency**: it can't (exec reaches only the run hosts its service-facts.txt lists) — install it by hand, then re-dispatch.
- **exit 72**: codex refused the permissions profile `jev` (the message is on stderr). A refused profile
  key, codex's error item before the first turn, is recorded for that wrapper's profile digest when the
  state file can be written (otherwise the wrapper prints one warning naming the file), so that wrapper's
  next run on that codex version takes today's flags — re-dispatch; a `bwrap: execvp` failure records
  nothing and recurs on every run until its cause is fixed.
