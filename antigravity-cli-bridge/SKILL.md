---
name: antigravity-cli-bridge
description: Delegate work to Google's Antigravity CLI (`agy`) — the successor to Gemini CLI — to reach the models `agy models` lists for a Google AI Pro/Ultra subscription from the terminal. Use when the user wants to run a headless `agy` prompt, hand a focused task or second-opinion review to `agy`, install or authenticate Antigravity CLI, check or economise its quota/models, bridge project context into `agy`, set up a second delegated-execution backend beside Codex, or troubleshoot `agy` flags, models, auth, conversations, or its headless behaviour.
metadata:
  version: '9.1.1'
---

# antigravity-cli-bridge

Bridges the main agent to **Antigravity CLI** (`agy`), Google's successor to Gemini CLI. As of
2026-06-18 the old Gemini CLI stopped serving Google AI Pro / Ultra / free tiers; terminal access to
Google's models moved to `agy`. This is a **delegated-execution backend** beside Codex: the main
agent stays the orchestrator — owning decisions, edits, verification, and user-facing claims — and
hands `agy` a bounded, self-contained sub-task answered from the **subscription** quota (no
pay-as-you-go billing). `agy` reaches the models `agy models` lists for that subscription, so it
serves as both a cheap probe engine (a lighter model) and a strong second opinion (a stronger one).

## Overview / when to use

Use this skill when the user wants to:

- Delegate a focused prompt to `agy` in headless mode.
- Use a model that `agy models` lists for a Google AI Pro/Ultra subscription.
- Ask a second model to review a plan, summarise project context, or critique a diff supplied in the
  prompt.
- Install, authenticate, smoke-test, or troubleshoot `agy`, or understand its models/flags/quota.

Do **not** use it to bundle secrets, bypass subscription auth, or hand uncontrolled repository
mutations to `agy`.

## Install

Clean-machine setup is in [`setup/README.md`](setup/README.md). In short: the binary is **`agy`**
(not `antigravity`), installs to `~/.local/bin/agy`, and must be on `PATH`; expose this skill's
wrapper [`bin/agy.sh`](bin/agy.sh) on `PATH` as `agy-run`.

## Auth — subscription only (invariant)

`agy` authenticates with a cached **OAuth token** from a **Google AI Pro/Ultra** sign-in:

```text
~/.gemini/antigravity-cli/antigravity-oauth-token
```

Never read, print, copy, commit, or package that token — it is personal and is **never bundled** with
this skill. The wrapper [`bin/agy.sh`](bin/agy.sh) **unsets `OPENAI_BASE_URL` and every `*_API_KEY` except
the passed variables its service-facts.txt lists** (those variables pass as given) before invoking `agy`,
so a stray key can never silently switch you to pay-as-you-go billing.

**Caveat:** the subscription has a finite quota. Keep probes short (see *How the main agent drives
agy*); the model every review and kept run uses is the host posture below, never a per-call pick.

## Models

The model is **a host setting**: `AGY_MODEL=<catalog id or display string>` in the bridge settings file
`${XDG_CONFIG_HOME:-~/.config}/agent-workflow/bridge-settings.conf` is the host posture, else the
built-in default `posture.model` in the bridge's `capability.json`. An `AGY_MODEL` environment value off the host posture
(an explicitly empty one included) is a one-off, which `agy-run` (the probe role) runs and
`agy-review` refuses pre-spend unless `AGY_PROBE=1`; a `--model`/`--effort` flag after `--` is refused. Before any run the wrappers check the
model against `agy models` (the live list, one id and one display string per model): either spelling is
accepted and passed on exactly as given, and a model in neither column is refused with the offered list
and the settings-file remedy. A list that cannot be read is a warning, and the run goes on with the model unchecked. Prefer the id: the vendor has renamed a display string and kept its id. The
two spellings of one model are still two values, so one in the setting beside the other in the
environment is a one-off. **`/agent-workflow-kit bridge-settings`** shows the model in effect and the models the installed
`agy` offers, in its own order, and sets the host posture (checked against that list before it writes; an unreadable list leaves the value unchecked, and
the command says so).

Where a text says which model or posture a run is on, runs on or uses, the host posture included, it
says what the wrapper hands to the CLI, never which model the vendor then ran.

## Usage

> **The machine-readable mode catalog lives in [`capability.json`](capability.json) `modeCatalog`** —
> every documented mode (`agy-run` raw prompts, the three `agy-review` modes, their continuations,
> the `AGY_PROBE` escape) with its purpose, when to use it (and when not), the exact invocation form
> with its operand slots, and the guardrails that really apply. The catalog tracks **the documented
> wrapper mode set** (never "the CLI's modes"): an upstream Antigravity CLI change reaches it through
> a bridge release, where the source-level drift tests fail loudly until the catalog is updated.
> Nothing probes a live CLI. The prose below stays the human tour.

Drive `agy` only through the wrapper [`bin/agy.sh`](bin/agy.sh) (installed on `PATH` as `agy-run`):

```bash
agy-run "your prompt"                         # prompt as an argument
echo "your prompt" | agy-run -                # prompt from stdin
agy-run @path/to/prompt.md                    # prompt from a file
AGY_MODEL="<id or display string>" agy-run "..."   # a one-run model (a probe's one-off)
AGY_TIMEOUT=10m agy-run "..."                 # agy's soft --print-timeout
AGY_HARD_TIMEOUT=8m agy-run "..."             # hard wall-clock cap via timeout(1)
agy-run "..." -- --add-dir .                  # passthrough agy flags (never a permission widener; --model*/--effort* refuse)
```

`agy` is **headless-only** here (`-p`/`--print`). `agy-run` stays **text**: `--output-format json`
can ride passthrough (`-- --output-format json`) but this wrapper adds no parsing/validation, so if
you need structure, ask for Markdown with explicit headings and validate it yourself. (The `review`
role is the one that adopted the JSON envelope — see below.) Wrapper inputs: first argument is the
prompt (`text`, `-` for stdin, or `@file`);
`AGY_MODEL` (default `posture.model` in the bridge's `capability.json`); `AGY_TIMEOUT` → `--print-timeout` (default `5m`);
`AGY_HARD_TIMEOUT` → hard `timeout(1)` wall-clock cap (default = `AGY_TIMEOUT`); extra `agy` flags
after `--`. Full detail: [`references/models-and-flags.md`](references/models-and-flags.md).

## Settings file (host-level, survives kit upgrades)

`${XDG_CONFIG_HOME:-~/.config}/agent-workflow/bridge-settings.conf` holds `KEY=VALUE` lines,
**parsed, never sourced** — a file line can never execute code. Precedence: explicit env (even
empty — `KEY=` disables a knob for one run) > file > built-in default. File-settable keys for this
bridge: `AGY_MODEL` (the host posture — see [§ Models](#models)), `AGY_HARD_TIMEOUT` (duration
string, e.g. `5m`/`30m`) and `AGY_REVIEW_MAX_TOTAL_BYTES`
(integer bytes, default `240000` — the ceiling on the SUM of all outgoing prompt bytes an oversized
`code` review may feed). `AGY_REVIEW_ALLOW_ADDDIR` is **RETIRED**: still recognized so an existing
line never warns as unknown, but it arms nothing — the writer refuses a new `--set` and `--unset`
clears it — exactly the manifest `settings` block (the single source; the wrapper
constants and `--help` are drift-guarded against it, the model key read by the posture reader
instead). The file lives **outside every kit-managed tree**, so a kit refresh/upgrade can never wipe it; edit it
by hand or via `/agent-workflow-kit bridge-settings` (preview-first, consent-gated).

## Review mode (`agy-review`)

For a **code / plan / diff review**, drive the dedicated **`agy-review`** wrapper
([`bin/agy-review.sh`](bin/agy-review.sh)) — the `review` role — instead of hand-rolling an `agy-run`
prompt. Because a review's own run settings carry a rule against file reads and its training predates your codebase, an
*ungrounded* review **guesses** (stale-model and partial-diff false positives). `agy-review` mechanizes the
**grounded contract** (see [`references/review-prompt.md`](references/review-prompt.md)): it assembles
POSTURE + a **model/cutoff GUARD** + your **`--facts`** (the verified facts the model reviews AGAINST)
+ **`--decided`** (the anti-circling list) + **`--focus`** + the artifact + a strict output shape, then
delegates execution to `agy-run` (one home for the timeout, the subscription invariant, and the byte
ceiling). In `code` mode grounding **fails closed**: without a non-empty `--facts` payload the wrapper
refuses **before spending a run** (an ungrounded code receipt records `grounded:false`, which the
review-state gate rejects — the run would attest nothing). The explicit escapes are `--ungrounded`
(a throwaway opinion) and `AGY_PROBE=1` (a probe never attests anyway); `plan`/`diff` keep the loud
warning and proceed.

```bash
agy-review code --facts @facts.md [--decided @decided.md] [--focus "…"]   # the repo-complete diff (facts REQUIRED — fails closed pre-spend)
agy-review code --ungrounded                    # explicit escape: throwaway ungrounded opinion (receipt never attests)
agy-review plan <plan-file> [--facts @f] …      # critique a plan (no facts ⇒ loud warning)
agy-review diff <diff-file> [--facts @f] …      # review a supplied diff
agy-review --continue --decided @round1.md --focus "still-open items"   # round-2 delta, no re-assembly
```

**What a review may touch.** Every review dispatch passes its own `--settings` for that run alone, which
deny the model's tools file edits, file reads and shell commands. This is measured on agy 1.6.2 with no
allow rule in the user's own agy settings, and nothing is claimed beyond that. Other tools,
a web search among them, are outside those rules, and the prompt is advisory. The wrapper writes no agy
settings file, and `agy-run` on its own adds no such settings. When a review yields no verdict or fails its
delivery proof and agy reports denied actions, the failure names them.

**Transport + host requirements (checked before any run is spent).** Every review dispatch also runs
`--output-format json` and `--disable-slash-commands`, and the wrapper reads the returned envelope
in node ([`bin/agy-envelope.mjs`](bin/agy-envelope.mjs)) instead of guessing at raw stdout — a
change-set line beginning with a slash command therefore stays BODY, and the answer TEXT plus the
conversation id arrive as **named fields**. The **review contract stays prose-shaped**: the verdict
is still parsed from that text's `### Verdict` section, unchanged. **On a zero exit** what
`agy-review` prints is the review text, never JSON; when the **single dispatch or the FINAL fed
turn** exits non-zero the captured stdout is published as-is (the CLI's own failure wins and the
envelope is parsed only on a zero exit), so a failing run may print a JSON or partial payload — an
**intermediate** feed turn is the exception, its output stays private (Invariant E) and its failure
prints only a named error. So it **probes before
spending anything**: `agy --help` must advertise those two flags and `--settings`, `agy --version` must read
**1.5.7 or newer** (from there strict permissions win over agy's automatic mode; `agy update` brings it),
no relative or empty `PATH` entry may stand at or before the one that holds `agy`, **Node ≥ 22.21** must be
on `PATH`, and `bin/agy-envelope.mjs` must be present — each refusal names what is missing and its recovery,
and a failed probe is never read as "capability present". `--json-schema` is **rejected on measurement** — it costs a second
billed turn restating the model's own prose (16,585 → 33,446 tokens on a matched control); see
[`references/models-and-flags.md`](references/models-and-flags.md).

**Honesty + posture (D4/D5):** a run with no recognized `### Verdict` section — empty output
included — **exits 4 with NO receipt**: treat it as a *failed review to re-run*, never a fatal
session error. The verdict vocabulary is closed (SHIP / SHIP WITH NITS / REWORK), and a
ship-class verdict arriving beside a numbered `### Blocking` finding is a verdict-body
contradiction: the same exit 4, NO receipt, both halves named. One stderr banner states the posture asked for (`review posture: model=… source=… timeout=…`)
and the receipt records the same `posture {model}`; a one-off model — an `AGY_MODEL` differing from
the host posture, an explicitly empty one included — refuses pre-spend unless `AGY_PROBE=1`, and
control bytes in a model string refuse pre-spend in every mode. The `source=` field (`model:<s>`,
`default`, `setting` or `environment`) and the `timeout=` field are **banner-only** (`timeout=` is
the duration `agy-run` hands to `timeout(1)`, and for a review fed in parts the budget all its turns share; without a capping binary `agy-review` fails
CLOSED pre-spend) — informational, never a receipt field. **Quote the posture banner verbatim** when labeling a
dispatch: the banner names the model asked for; whenever the agent model report line names a change of
model, tell the user so in plain words, in the message that reports the verdict or the work.

**The model report line.** Right after the banner, `agy-review` prints one more stderr line for the whole
review, however many turns feed it. A direct `agy-run`, which has no banner, prints its own right before
the CLI starts:

```text
agent model report: <wrapper>, asked for <model>; the CLI reports no model it runs on
agent model report: <wrapper>, no --model flag given (agy's own settings decide); the CLI reports no model it runs on
```

The second form is for an explicitly empty `AGY_MODEL`. `agy` never says which model it ran, so the line
cannot confirm that the model asked for is the one that answered, nor show that it was changed. It speaks of
the `--model` flag alone: a model named inside `--settings` after `--` is not read.

Every successful review receipt carries integer `durationS` and `blocking`; the wrapper prints
`review duration: <n>s`. A plan or diff receipt also carries `artifactPath`, normalized to a
repo-relative realpath inside the work tree and an absolute realpath otherwise. A double quote,
backslash or control byte in that path refuses pre-spend because the receipt encoder cannot carry
it. Agy counts numbered items in the first `### Blocking` section.

**Flow dispatch nonce (`AW_REVIEW_NONCE`, unset by default):** under the safe grammar
`[A-Za-z0-9._-]{1,64}` (anything else refuses pre-spend), a successful review first mints the
finding MANIFEST `agent-workflow-finding-manifest-agy-<nonce>.json` beside the receipts file —
atomic, no-clobber, ORDERED before the receipt append; a failed mint EXCLUDES the receipt, so a
nonce-supplied dispatch never lands a receipt without its readable manifest. Nonce-less runs add
no nonce field and mint nothing (the `wrapperVersion` field every receipt carries moves with each
release). `agy-review … --nonce <n>` is the plain-argument equivalent
(one seam; flag and a non-empty env must agree, a disagreeing pair refuses pre-spend) — the lane
for hosts whose dispatch policy has no env-prefix form.

The review runs on the host posture (the `AGY_MODEL` setting, else `posture.model` in the bridge's `capability.json`),
checked once per run against `agy models`; `AGY_PROBE=1` is the one route to a one-off model, and a
probe review never attests. An oversized `code` review that fits the wrapper's feed limits
(`AGY_REVIEW_MAX_TOTAL_BYTES` among them; past one it refuses before the first turn) is **DELIVERED, not refused**: the
change set is cut into under-cap parts, fed over continuation turns and reviewed in a final turn, and
the answer must reproduce a line the wrapper picked from each part — a missing or wrong echo is a
FAILED review (`exit 4`, no receipt). `plan`/`diff` still refuse over the cap (their artifact is a
file the operator can split). The service can still **stall on large/substantive prompts** (Issue-001) — keep
reviews **focused**; the inherited hard timeout is the guard. Full playbook:
[`references/driving-agy.md`](references/driving-agy.md).

## Project context (how `agy` sees the repo)

From its **current working directory** `agy` reads one root context file by priority, plus
per-workspace skills:

```text
.antigravity.md > GEMINI.md > AGENTS.md
.agents/skills/
```

So when you run `agy-run` from a project root, `agy` loads the **highest-priority context file that
exists** — in most repos that is `AGENTS.md`, so its Hard Constraints are available — plus the
project's `.agents/skills/`, with no wiring needed. **A `.antigravity.md` or `GEMINI.md`, if present,
shadows `AGENTS.md`** (only the winning file is read), so put cross-cutting rules in whichever file
wins, or include them in the prompt. Probe results in a real repo confirmed `agy` read the root
`AGENTS.md` (returning the dialogue language + a Hard Constraint) and cited
`.agents/skills/<skill>/SKILL.md` by path.

**Honest scope:** these probes prove *reachability* — `agy` surfaces the cwd context file and
per-workspace skills by directory scan. In testing it also **named a project-specific skill without
being pointed at any file** (auto-discovery), but that is `agy`'s own mechanism, not a guaranteed
Claude-style description-dispatch engine; don't promise more than the probe shows in a given repo.
**A review, though, must never *depend* on this** — a plain `agy-run` can read files of the current folder,
but `agy-review` denies its model file reads (see above), so ground a review **self-contained** via
`agy-review --facts` (above) rather than relying on `agy` to read the change set. Re-runnable from a project root (an `agy-run` probe, so a one-run model is fine):

```bash
AGY_MODEL="<an offered id>" agy-run \
  "Read the cwd context file and state the dialogue language plus one Hard Constraint, in two lines."
AGY_MODEL="<an offered id>" agy-run \
  "Without me pointing you at any file, name a project-specific skill under .agents/skills/ here and cite its path."
```

**The Jev skill in a delegated run.** A headless `agy-run` loads the vendor's Jev skill from the user root the kit's
`jev-skill` command fills, `~/.gemini/config/skills` (measured 2026-10-02 on agy 1.2.14: a probe skill under that
root was listed, none under `~/.gemini/antigravity-cli/skills`), and `TYPESAFE_API_KEY` passes the wrappers as given
under the shared key rule: every `*_API_KEY` except the passed variables its service-facts.txt lists is unset;
nothing in agy's permissions is widened and no agy settings file is written. The run hosts its
service-facts.txt lists do not widen those permissions. With a non-empty passed
variable, `agy-run` prints one line naming the non-empty passed variables before dispatch: a headless agy runs a
request that uses them only where the user's agy permissions allow commands, and the first denied command ends the run. `agy-review`'s run
settings deny its model a shell command, and so a Jev request by one, within the bound stated above; what its prompts say of other tools, a web search among them, is advisory, not a sandbox. The documented opt-in `-- --dangerously-skip-permissions`
stays admitted, and such a run carries the key into an agy whose network and file tool are unconfined. Two residuals
stand: the key now sits in every run's environment, and a `web_search` or fetch tool agy is permitted to run may reach
hosts the bridge never names.

## How the main agent drives `agy` efficiently

See [`references/driving-agy.md`](references/driving-agy.md) for the full playbook (delegation
checklist, prompt templates, output handling). Essentials:

- **The model is the host posture.** Reviews and kept runs use the user's `AGY_MODEL` setting (else
  the default), never a per-call pick. An `agy-run` probe may set `AGY_MODEL` for one run — a
  lighter model for reachability, or another engine for a different opinion, all on the same
  subscription (`/agent-workflow-kit bridge-settings` lists the ids and display strings on offer).
- **Hand `agy` a self-contained prompt.** It cannot see your conversation — embed the goal,
  constraints, relevant excerpts, and the expected output shape; nothing more.
- **Continue a thread** with `-- --continue` (most recent) or `-- --conversation <id>` (by id) instead
  of re-sending context.
- **Treat output as advisory** and verify before acting — check claims against local files, re-run
  tests/linters yourself, reject advice that conflicts with user instructions or repo rules.
- **Escalations are done by hand, not by `agy`.** The wrapper passes no `--add-dir`, no
  `--dangerously-skip-permissions`, and no `--sandbox` — but for `agy-run` that is a **policy boundary you state in
  the prompt, not an enforced sandbox**: a headless agy 1.6.2 wrote a file into the current folder with no prompt. Keep repo edits, new dependencies/network installs, and git
  writes (branch/add/commit/stash/reset/rewrite) with the orchestrator, and tell `agy` in the prompt
  to return findings only. Add `-- --sandbox` when delegating anything that could trigger
  terminal/tool work; opt into `-- --add-dir . --dangerously-skip-permissions` only for a flow that
  genuinely needs writes, then review the diff afterwards (such a run also carries the passed variables
  its service-facts.txt lists, as given, into an agy whose network and file tool are unconfined).

## Complementary skills (optional, standalone-first)

`agy-run` works in any directory where `agy` is installed and authenticated. The two skills below are
**not required** to use `agy` — surface them only when they actually help.

- **`agent-workflow-memory`** (family **context provider**) — if the current project has **no**
  `AGENTS.md` + `docs/ai/`, `agy` has no per-workspace context to read. The memory substrate creates
  it. Soft-recommend it (only when the user wants the memory workflow):
  `npx @sabaiway/agent-workflow-memory@latest init`, then `/agent-workflow-memory` in the project — or
  bootstrap the whole family via the **`agent-workflow-kit`** orchestrator
  (`npx @sabaiway/agent-workflow-kit@latest init`), which delegates substrate deployment to memory. Never a
  prerequisite for using `agy`.
- **`codex-cli-bridge`** (sibling backend, OpenAI Codex) — recommend **by actual presence**: if
  `~/.claude/skills/codex-cli-bridge/` exists you have a **second delegated engine** (Codex for
  sandboxed repo edits with gates; `agy` for reasoning on the Google subscription quota). If it is
  **not** installed, treat it as a **planned sibling** — don't assume it exists.

## Known limitations

- Subdirectory `CLAUDE.md` files are **not** auto-loaded by `agy` (only the cwd context file +
  `.agents/skills/`). Put cross-cutting rules in the root context file, or include local rules in the
  prompt when they matter.
- **`agy-run` leaves JSON unparsed** — `--output-format json|stream-json` can ride its passthrough
  with no first-class parsing/validation. (`agy-review` is the exception: it **adopted `json`** and
  parses the envelope; only `stream-json` stays deferred there.) And there is **no `agy inspect`**:
  no machine-readable introspection.
- A model name must match an id or a display string of `agy models` **exactly**.
- **Quota is finite.** Heavy use of the stronger models can exhaust the subscription — weigh that when
  choosing the `AGY_MODEL` setting.
- **A run has a hard cap.** The wrapper caps `agy` with `timeout(1)` or `gtimeout` (`AGY_HARD_TIMEOUT`;
  by default `AGY_TIMEOUT` for `agy-run` and `30m` for `agy-review`); with neither installed, `agy-review` refuses and a direct `agy-run` warns and runs
  uncapped. The cap is there because `agy`'s own `--print-timeout` is **not** a reliable wall-clock
  kill (a run was seen surviving 32 min past a 10m `--print-timeout`). A heavy `--add-dir` agentic
  prompt on a slow model (e.g. a Pro-class one) can run unbounded — prefer a
  **self-contained prompt** (no `--add-dir`); an "exceeded the hard cap" error is the guard firing.
- `agy` output may be incomplete or out of date — treat it as advisory until the main agent verifies
  it. (Its FORMAT is not one thing: see the transport section for which wrapper prints text, when,
  and what a failing run prints instead.)
