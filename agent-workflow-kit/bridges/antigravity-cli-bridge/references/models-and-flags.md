# `agy` models & flags (reference)

The source of truth is the live binary: `agy --version`, `agy --help`, `agy models`. The tables below
were captured from **v1.6.2**; if the binary disagrees, the binary wins. The wrapper command is
`agy-run`, backed by `bin/agy.sh`.

## Headless behaviour

Use `-p`, `--print`, or `--prompt` to run one non-interactive prompt and print the text response.
Both wrappers run headless `-p`, and they differ in **transport**:

- **`agy-run` stays text.** It prints the CLI's text response unchanged. JSON can ride passthrough
  (`agy-run "…" -- --output-format json`) with NO parsing or validation — if you need structure here,
  ask for Markdown, bullets, tables or fenced blocks and validate the text yourself.
- **`agy-review` drives every dispatch in `--output-format json`** and reads the returned envelope
  (`bin/agy-envelope.mjs`), so the answer TEXT and the conversation id come from **named fields**
  instead of a guess at raw stdout. The **review contract stays prose-shaped**: the verdict is still
  parsed out of that text's `### Verdict` section, exactly as before. It also passes
  `--disable-slash-commands`, so a delivered change-set line that begins with a slash command stays
  BODY rather than being expanded by the CLI, and one `--settings` value for that run alone, which denies the
  model's tools file edits, file reads and commands (see [the review contract](#agy-review-contract-review-role)). **On a zero exit** what it PRINTS is the review text,
  never JSON — the envelope is wire format, not output format. When the **single dispatch or the
  FINAL fed turn** exits non-zero the captured stdout is published as-is (the CLI's own failure wins,
  and the envelope is parsed only on a zero exit), so a failing run may print a JSON or partial
  payload. An **intermediate** feed turn is the exception: its output stays private and its failure
  prints only a named error.

`--json-schema` is **not** adopted and was measured and rejected; see the flags table below.

## Wrapper contract

```bash
agy-run <prompt | - | @file> [-- extra agy flags...]
```

Inputs:

- Prompt text: `agy-run "say OK"`.
- Stdin: `echo "say OK" | agy-run -`.
- Prompt file: `agy-run @prompt.md`.
- Extra `agy` flags after `--`: `agy-run @prompt.md -- --add-dir . --continue`. Extra args **without**
  the `--` separator are rejected with a usage error (they are never silently dropped).
- A literal prompt that **begins with `@`** is read as a file path. Pass such prompts via stdin
  instead: `printf '%s' '@handle, review this' | agy-run -`.

Environment:

| Var | Default | Effect |
|---|---|---|
| `AGY_MODEL` | the setting, else `posture.model` in the bridge's `capability.json` | a model's catalog id or display string, checked pre-spend against `agy models` (an unreadable list: a warning, and the run goes on unchecked) and passed on as given; the environment value is a one-run model (a probe's one-off); set empty (`AGY_MODEL=`) to drop `--model` and let `agy` use `settings.json` |
| `AGY_TIMEOUT` | `5m` | value passed to `--print-timeout` |
| `AGY_HARD_TIMEOUT` | `= AGY_TIMEOUT` | hard `timeout(1)` wall-clock cap (a duration string) |
| `AGY_MAX_PROMPT_BYTES` | `120000` | single-argv byte ceiling. `agy` takes the prompt as ONE `-p` argv; past `MAX_ARG_STRLEN` (~131072) `execve` fails with a cryptic `Argument list too long`. The wrapper measures the resolved `-`/`@file` prompt and fails loud over the ceiling. A huge **literal** `agy-run "<huge>"` fails at the wrapper's own `exec`, so route large prompts via `-`/`@file`. |

Subscription invariant: the wrapper prepends `$HOME/.local/bin` to `PATH` and clears `OPENAI_BASE_URL`
and every `*_API_KEY` except the passed variables its service-facts.txt lists before execution; those
variables pass as given, with no permissions widened. Auth comes from the user's cached OAuth token,
never from bundled credentials.

## `agy-review` contract (review role)

For a code / plan / diff review, drive **`agy-review`** (backed by `bin/agy-review.sh`) instead of
hand-rolling an `agy-run` prompt. It mechanizes the **grounded-review contract** (see
[`review-prompt.md`](./review-prompt.md)) and delegates execution to `agy-run`, so the timeout, the
subscription invariant, and the byte ceiling all apply once. The playbook is in
[`driving-agy.md`](./driving-agy.md); the surface:

```bash
agy-review code --facts @f [--decided @f] [--focus "…"]   # facts REQUIRED — refuses pre-spend (escapes: --ungrounded, AGY_PROBE=1)
agy-review plan <file>|diff <file> [--facts @f] [--decided @f] [--focus "…"]
agy-review --continue | --conversation <id>   [--decided @f] [--focus "…"]   # round-2 delta
```

| Var | Default | Effect |
|---|---|---|
| `AGY_MODEL` | the setting, else `posture.model` in the bridge's `capability.json` | the host posture is the `AGY_MODEL` line of the bridge settings file; an environment value off it (an explicitly empty one included) is a one-off, refused pre-spend unless `AGY_PROBE=1` |
| `AGY_PROBE` | `0` | `1` is the one route to a one-off model AND lets `code` run without `--facts` (a probe never attests — its receipt is probe-marked) |
| `AGY_REVIEW_MAX_TOTAL_BYTES` | `240000` | the ceiling on the SUM of all outgoing prompt bytes an oversized `code` review's chunked feed may send; checked BEFORE the first turn is spent |
| `AGY_REVIEW_ALLOW_ADDDIR` | `0` | **RETIRED** — recognized so an existing settings line never warns as unknown, but it arms nothing. An oversized `code` review is a chunked feed with a per-part delivery proof; the `--add-dir` offload it armed could not be verified (a review's own run settings carry a rule against the model's `read_file`) |
| `AGY_HARD_TIMEOUT` | `30m` | the review's hard cap (longer default than a probe — reviews are slower) |
| `AGY_MAX_PROMPT_BYTES` | `120000` | the same single-argv byte ceiling; oversized `code` is DELIVERED as a chunked feed (see above), oversized `plan`/`diff` refuses with trim/split guidance |

`agy-review` is **read-only** and **advisory**: it never edits, commits, or passes a stray `--`
passthrough (it owns the posture). Every dispatch passes `--settings` with `toolPermission: strict` and deny rules for
`write_file(*)`, `read_file(*)` and `command(*)`: on agy 1.6.2, with no allow rule in the user's own agy settings, a
file write, a file edit, a file read and a shell command were each denied and the model still answered. A web
search still ran: other tools are outside those rules. agy itself may still load the context file of the folder it
runs in. After parsing a usable envelope from a zero-exit turn, `agy-review` reports
`denied_actions` when the final response has no recognized verdict or fails its delivery proof, or when an intermediate feed
response is blank. The service can still **stall on large/substantive prompts**
(Issue-001), so keep reviews **focused**; the hard timeout is the guard.

**Host requirements, enforced BEFORE any run is spent.** Because the review reads agy's JSON
envelope in node, `agy-review` needs **Node ≥ 22.21** on `PATH`; and because it passes flags the CLI
must honour, it probes `agy --help` for **`--output-format`**, **`--disable-slash-commands`** and
**`--settings`** first. The installed version must read **1.5.7 or newer**: from there strict permissions win
over agy's automatic mode, so below it the run settings may not hold; `agy update` brings a newer one. A
relative or empty `PATH` entry at or before the one that holds `agy` refuses too, because a review changes folder
and looks `agy` up again. A missing flag, an unreadable `agy --help` or `agy --version`, a missing or too-old
node, or a missing `bin/agy-envelope.mjs` each refuse with a named cause and spend nothing. A failed probe is
never read as "capability present".

## Models

Set a model's **catalog id or display string**, exactly as `agy models` prints it, as `AGY_MODEL` — in the bridge settings file for
the host posture, or in the environment for one run (`--model` after `--` is refused). The built-in
default is `posture.model` in the bridge's `capability.json`. **`/agent-workflow-kit bridge-settings`** shows the model in effect
and the models the installed `agy` offers, in its own order, and sets the host posture after checking it against that list;
an unreadable list leaves the value unchecked, and the command says so.

Examples:

```bash
agy-run "Read AGENTS.md and report one Hard Constraint."             # the host posture
AGY_MODEL="<an offered id>" AGY_TIMEOUT=10m agy-run @review-prompt.md   # a one-run model
```

## Flags (from `agy --help`, v1.6.2)

| Flag | Meaning | Notes |
|---|---|---|
| `-p`, `--print`, `--prompt` | run one headless prompt and print the text response | the wrapper uses `-p` |
| `--print-timeout <dur>` | cap headless wait time | CLI default `0s`, which waits until the turn completes; wrapper default `5m` via `AGY_TIMEOUT` |
| `--model <string>` | select a model | an id or a display string of `agy models`, exactly; the wrappers set it from `AGY_MODEL` and refuse it after `--` |
| `-i`, `--prompt-interactive` | run an initial prompt, then continue interactively | not used by the wrapper |
| `-c`, `--continue` | continue the most recent conversation | pass after the wrapper's `--` |
| `--conversation <id>`, `-r`, `--resume` | resume a specific conversation by id | use only when the user provides/records the id |
| `--add-dir <dir>` | add a directory to the workspace | repeatable; for a directory outside the current folder |
| `--dangerously-skip-permissions` | auto-approve all tool permissions | avoid by default; use only with explicit user approval |
| `--sandbox` | run with terminal restrictions enabled | prefer when delegating a prompt that might trigger tool/terminal work |
| `--settings <json\|path>` | settings for this run only, never saved: a JSON object of `settings.json` keys, inline or as a file path | **ADOPTED by `agy-review`** on every dispatch, to deny its model file edits, file reads and commands. `agy-run` adds none and forwards a caller's own |
| `--log-file <path>` | override the CLI log-file path | keep logs secret-free and out of committed artifacts |
| `--output-format <fmt>` | print-mode output: `text` (default), `json`, `stream-json` | **ADOPTED by `agy-review`** — every dispatch runs `json` and the envelope is parsed (`bin/agy-envelope.mjs`). `agy-run` stays `text`; JSON there rides passthrough, unparsed. `stream-json` is adopted by neither (see below) |
| `--json-schema <s\|path>` | enforce structured output (stream-json final result) | **REJECTED, and the reason is a measurement.** It is not a constrained decode: the model answers in prose and the CLI then spends a **second turn** asking it to restate that answer in schema shape (`num_turns: 2`). Matched control — same prompt, same model, schema off vs on: **16,585 vs 33,446 total tokens**. So a schema does not remove prose parsing; it replaces a free, deterministic, anchored regex with a billed non-deterministic re-read (the structured `reason` came back reworded, not quoted) and adds a failure mode — a run dying between the two turns has prose but no `structured_output` |
| `--effort <none\|low\|medium\|high\|xhigh\|max>` | reasoning effort for the session | the catalog entries already carry an effort tier — the wrapper keeps model selection in ONE place (`AGY_MODEL`) |
| `--mode <m>` | agent execution mode (`accept-edits`, `auto`, `plan`) | not used by the wrapper |
| `--agent` / `--project <id>` / `--new-project` | agent + project selection for the session | not used by the wrapper |
| `--disable-slash-commands` | disable slash command/skill expansion in print mode | **ADOPTED by `agy-review`** on every dispatch — a delivered change-set line beginning with a slash command stays BODY instead of being expanded, so the model reviews the delivered bytes. Not used by `agy-run` |

The wrappers use none of the other flags of v1.6.2: `--hub`, `--hub-port`, `--input-format`, `--no-server`, `--server`,
`--remote-agent`, `--remote-control`.

## Subcommands (v1.6.2)

`acp`, `agent` / `agents`, `agentview`, `changelog`, `conversations`, `help`, `install`, `login`, `logout`, `mcp`,
`mic-serve`, `models`, `plugin` / `plugins`, `remote-control`, `server`, `update`, `usage`.

**Not available in v1.6.2:** any `agy inspect`. On output format the two wrappers differ:
`agy-run` is a **text-by-default passthrough** — it hands back the CLI's stdout unchanged, so
`agy-run "…" -- --output-format json` really does print JSON; `agy-review` prints the review text it
read out of the JSON envelope on a **successful** run. (When its single dispatch or FINAL fed turn
exits non-zero, `agy-review` publishes that captured stdout unchanged — never an intermediate feed
turn's; see the transport bullet above.)

**`--output-format stream-json` is deliberately NOT adopted.** Its two measured gains are queued as
follow-ups rather than built: its `init` event names the **resolved** model (neither the plain `json`
envelope nor the stream's own `result` event carries one), which would let the receipt record what
actually ran; and its live `step_update` events would make a stalled run visible (Issue-001). The
seam built here makes the FLAG easy to switch, but neither gain is free: `bin/agy-envelope.mjs`
parses ONE JSON object and refuses anything else, so NDJSON needs a stream-aware reader, and live
progress needs an event relay rather than a captured file.

## Project-context flags

`agy` reads context from its current working directory:

```text
.antigravity.md > GEMINI.md > AGENTS.md
.agents/skills/
```

Use `--add-dir` for extra directories not already reachable from cwd. Subdirectory `CLAUDE.md` files
are **not** auto-loaded — include those local rules manually in the prompt when they matter.

This is **reachability only**. A plain `agy-run` can also read files of the current folder with no `--add-dir`, but
`agy-review` passes a rule against its model's file reads. So a **review must be self-contained**:
ground it with `agy-review --facts @file` (above), never by relying on `agy` to read the change set.
