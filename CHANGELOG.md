# Changelog — agent-workflow (monorepo)

Repo-level history for the **agent-workflow** family monorepo. Each published package is
versioned **independently** — see its own changelog for package-level detail:

- `@sabaiway/agent-workflow-kit` → [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md)
- `@sabaiway/agent-workflow-memory` → [agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md)
- `@sabaiway/agent-workflow-engine` → [agent-workflow-engine/CHANGELOG.md](agent-workflow-engine/CHANGELOG.md)

## 2027-01-02 — AD-286: the upgrade names the plans in flight the installed kit stops (kit 28.26.0 MINOR; memory 12.5.0, engine 8.11.0 and the bridges unchanged)

**`tools/plan-approval/cli.mjs`** gains a third command, `report [--cwd <dir>]`: for each plan in flight it prints the lines `check` prints, by the same code, then one count line if the listing succeeded, all on
standard output; it exits 0 once every plan was judged and 2 where one could not be. **`tools/plan-approval/record.mjs`** holds the two count lines, reads a relative record override from the
given directory and is brought to the code rules but for what its debt row names; what `record` and `check` print stays, but the usage line. **`tools/upgrade-runlist.mjs`** ends with a ninth
entry, `plans`, and **`references/modes/upgrade.md`** gains its row, its block and its place in the report. The new suite **`report.test.mjs`** covers the command; `cli.test.mjs` now tells the
two output streams apart. **`docs/debt.md`** gains five rows and brings others up to date. Specs `kit/plan-approval` 5 and `kit/kit-lint-adopt` 7.

## 2027-01-01 — AD-285: a step with no writer is the agent's on the user's yes (kit 28.25.0 MINOR; memory 12.5.0, engine 8.11.0 and the bridges unchanged)

The new module **`tools/agent-step/`** holds the two openings of a step, the step that copies the hook installer and the step over a lost lint record. **`tools/write-lanes.mjs`** moves seven
variants from `user` to `chat` (user 4, chat 28, harness 21, kit 7) and answers an agent's step in the apply slot. **`tools/git-hooks.mjs`** composes each hook line once, for its matcher and
for the report, and lists the lines it counts as foreign. In **`tools/recommendations.mjs`** the skips over a foreign hook, an absent installer, a local attribution override and local core entries
name the agent's step; `velocity-profile.mjs`, `gate-hook.mjs` and `kit-lint-adopt/` follow. **`references/modes/`** `recommendations.md` states the route of an agent's step once; `bootstrap.md`,
`upgrade.md`, `gates.md`, `hook.md` and `velocity.md` follow. The suites take the steps' texts from **`scripts/testing/agent-steps.mjs`**. `tools/gates-declaration.mjs`,
which a mode document now names, refuses a direct run and names the gates command. **`docs/debt.md`** gains nineteen rows, closes one and brings fifteen up to date. Specs `kit/install/init-project` 49, `kit/advisor-waits` 2, `kit/node-evidence` 12, `bridges/velocity-profile` 13 and `kit/kit-lint-adopt` 6.

## 2027-01-01 — AD-284: the advisor offers only what can run now (kit 28.24.0 MINOR; memory 12.5.0, engine 8.11.0 and the bridges unchanged)

The new module **`tools/advisor-waits/`** holds the third kind of entry in the advisor's answer, a wait of exactly `{ key, until }`, its one line, and the question whether git tracks
a project file, asked over the index with the kit's own paths and the document and settings types left out. **`tools/recommendations.mjs`** gives its probes `wait`: `gates-declaration`,
`gates-inert.no-verification`, the base arm of `source-size`, `commit-guard` and `hook-checks` wait where their apply cannot do its work; the answer and `--json` carry `waits`, and
the verdict gains the template `{W} offer(s) wait until they can run`, which **`tools/doc-parity.mjs`** binds to two mode documents. **`tools/write-lanes.mjs`** gains the user variant
`gates-inert.undeclared-check`. **`references/modes/`** `recommendations.md` states the waiting line and the passes after an apply; `upgrade.md`, `bootstrap.md` and `gates.md` follow.
**`docs/debt.md`** gains thirteen rows and brings two up to date. Specs `kit/advisor-waits` 1 (new), `kit/advisor-skip` 3, `kit/node-evidence` 11, `kit/install/init-project` 48 and `kit/tier/checker-gates` 6.

## 2026-12-31 — AD-283: the agent follows the kit's commands itself (kit 28.23.0 MINOR, engine 8.11.0 MINOR; memory 12.5.0 and the bridges unchanged)

The engine's **`references/methodology-slot.md`** names the procedures command by `node` and sends the reader to the engine's own `planning.md`. The kit's
**`tools/inject-methodology.mjs`** gains `KIT_COMMANDS_LINE`, one part of the block right after the private memory line, built from the kit's entry in `FAMILY_MEMBERS`; it reports a temporary
file it could not remove, writes the block into the file's own bytes, so a byte that is no UTF-8 outside the block stays, and prints the move line for a `CLAUDE.md` link such as `AGENTS.md/`; the
file is brought to the code rules but for the three repeats its debt rows name. **`tools/procedures/`**: `kitToolPaths` gains `kitRoot`, `composeLocationLines` composes the one line both
renders open with (`locations` under `--json`), and a relative engine folder or home is resolved once against the working directory. **`references/modes/`** `procedures.md`, `upgrade.md` and
`recommendations.md`, **`references/shared/composition-handoff.md`** and the help of **`tools/recommendations.mjs`** follow. The suites check that every kit command and `<kit>/` path in the
composed block and in all six procedures leads to a mode or a file of the kit. **`docs/debt.md`** closes one row and gains five. Specs `kit/install/entry-pointers` 7 and `kit/procedures` 9.

## 2026-12-31 — AD-281: the judge bridge asks jev-1.16.0 by default (kit 28.22.0 MINOR, typesafe-jev-bridge 1.2.0 MINOR; memory 12.5.0, engine 8.10.0, codex-cli-bridge 7.1.3 and antigravity-cli-bridge 9.1.2 unchanged)

**`typesafe-jev-bridge/capability.json`** moves `posture.model` and the default of `JEV_MODEL` from `jev-1.13.0` to `jev-1.16.0`, the one version the vendor promises to support, at
least to 2028-12-16, and offers `jev-1.16.0`, `jev-1.14.0`, `jev-1.13.0`, in that order; a saved version goes on running as itself. **`SKILL.md`** says that the calibrated mark tells
only whether a run is on the default version and rests on no measurement, and its description loses the inner colon that broke its YAML. The client does not change, and the
wrapper changes only by its version line. **`detect-backends.test.mjs`** expects the new manifest; **`bridge-settings-read.test.mjs`** takes the default from the bridge's own manifest, and the fixture judge of
**`bridge-settings-model.test.mjs`** has a default of its own. Specs `bridges/typesafe-jev-bridge` 5, `kit/jev-judge` 8 and `bridges/bridge-model` 11.

## 2026-12-31 — AD-280: no writer's run is sent back to check its finished change (kit 28.21.0 MINOR, engine 8.10.0 MINOR; memory and the bridges unchanged)

The check turn of AD-276 leaves the flow by the rule set with it: on two stories five turns caught 0 serious breaks and missed 6. The engine's **`references/planning.md`** loses the
paragraph on the turn, what it returns, its place in the cost of the tests and the code step and its words in the prompt rules; **`references/procedures.md`** calls the slices of
plan-execution step 2 a hand-out, started and read as *The task* states, and task step 3 points there for what is restored, in place of a rule of its own that could undo a change made
before the hand-out. The kit's **`references/agents/executor.md`** loses the sentence on a resumed run. Every run's one check before its return, the orchestrator's check of its own change
and the text of the check do not change. **`planning.test.mjs`**, **`procedures.test.mjs`** and **`cheap-agents-executor.test.mjs`** catch a turn told again. **`docs/debt.md`** closes two
rows, corrects six and gains two. Specs `kit/tier/story-flow` 22 and `kit/executor-vehicle` 17.

## 2026-12-31 — AD-279: the Jev guide drops three uses and follows the vendor's pages (kit 28.20.0 MINOR, codex-cli-bridge 7.1.3 PATCH, antigravity-cli-bridge 9.1.2 PATCH; memory, engine and the judge bridge unchanged)

**`agent-workflow-kit/tools/jev-guide.mjs`** prints its fixed text and the two steps and ends there: the section of three workflow prompts and the envelope key `prompts`
are gone, the envelope is schema 2, and the fixed text is twenty strings in place of seventeen, corrected by the vendor's pages of 2026-12-31. Of the three uses, the red
gate log was retired before any trial, since this project's gates now print their cause, and its value for a user's own tools was never tested; repeats among council findings
were closed on a count that found hardly any, never asked of Jev; paragraphs that restate a named rule were closed after a neighbouring question, not this one, was measured
and failed (7 of 10 broken paragraphs found, 15 of 60 sound neighbours flagged). **`tools/commands.mjs`**, **`references/modes/jev.md`** and the README row say what Jev is
good for and name no prompts; the `jev-connect` note of **`references/modes/recommendations.md`** states the same retention terms.
**`jev-guide.test.mjs`** compares the fixed text whole, by equality, in place of one pattern check per string. **`docs/debt.md`** gains eleven rows. Spec `kit/jev-guide` 17.
The two bridges carry the test files that commit `1586321e` changed, so their versions move; no wrapper changes but for its version line.

## 2026-12-30 — AD-278: a read of the Codex model list killed by force is no longer called a timeout (kit 28.19.1 PATCH, codex-cli-bridge 7.1.2 PATCH; memory, engine and the other two bridges unchanged)

The catalog check of **`codex-cli-bridge/bin/codex-exec.sh`** and **`codex-review.sh`** gave exits 124 and 137 one reason, "it exceeded 15s". It now
gives 137 a reason of its own: killed by force, by the read's time limit or by the system, the exit code not telling which. Exit 124 keeps its text, the
warning stays one line and the run goes on. **`codex-model-posture.test.mjs`** gains one row, run on both wrappers. The kit's copies are synced.
**`docs/debt.md`** gains one row, and one row is reworded for the two epics that AD-277 closed. No spec changes.

## 2026-12-30 — AD-276: each writer's run is sent back once to check its finished change (kit 28.19.0 MINOR, engine 8.9.0 MINOR; memory and the bridges unchanged)

The engine's **`references/planning.md`** gains the check turn between how a hand-out starts and its read, what the turn returns, its cost and a brief's word on the
files other writers hold; **`references/procedures.md`** gives it to the slices of plan-execution, starts the task's read after it and has the orchestrator check its own
change before staging it. The kit's **`references/rules/code-rules.md`** words the opening and the five items of *Before the work is handed on* more exactly, its closing
paragraph unchanged, and **`tools/project-rules/rules-priors.mjs`** catalogues the outgoing body, code-rules from 28.16.0, so an upgrade refreshes an untouched copy with no
question. **`references/agents/executor.md`** says what a resumed run returns.
In the engine's suites the pattern that finds a text naming the check lives once, in **`references/canon-text.test.mjs`**.
**`docs/debt.md`** gains three rows, and one row's invariant follows the new wording.
Specs `kit/project-rules` 32, `kit/tier/story-flow` 21, `kit/executor-vehicle` 16.

## 2026-12-29 — AD-275: the line of a pending rules merge says whose frontmatter the merged file takes (kit 28.18.0 MINOR; memory, engine and the three bridges unchanged)

The `merge needed — ` line of the upgrade op `rules` said "the frontmatter is kept" with three files that have one. It now names the theme's kit file by its path, with a higher
`maxLines` where the merged rules need more lines. No other printed word, token or command moves, and `--record` and `--check` stay as they are.
**`agent-workflow-kit/tools/project-rules/rules-ensure-lines.mjs`** is new and holds every text the op composes, pure; **`rules-ensure.mjs`** keeps the survey, the decision per
theme and the ordered writes, and reads no process environment: the direct run of **`ensure-configs.mjs`** hands it over. The op's suite splits by concern into
`rules-ensure.test/`, with new cases for a seed lost to the same bytes, two themes in either order, a failure after an earlier write left its temp file, and the dry runs of a recorded merge.
**`docs/debt.md`** loses four rows and gains one. Spec `kit/project-rules` 31.

## 2026-12-29 — AD-274: a bridge run killed by force is no longer called a run past its time cap (kit 28.17.1 PATCH, codex-cli-bridge 7.1.1 PATCH, antigravity-cli-bridge 9.1.1 PATCH; memory, engine and the judge bridge unchanged)

**`codex-exec.sh`**, **`codex-review.sh`** and **`agy.sh`** took exit 124 and exit 137 for the time cap alike. `timeout(1)` gives 137 both for its own kill of a child that
ignored TERM and for a child killed from outside, so 137 now has a message of its own, a forced kill whose cause the exit code does not tell, with no advice
to raise the cap; 124 keeps its text and advice and names its code. The exit status, the receipts and the schema retry of `codex-review` do not move.
The codex bridge's `SKILL.md`, `references/sandbox-and-flags.md` and `references/driving-codex.md` follow. One new case per wrapper; the shared hard-timeout
check of the codex suites and the main hard-cap case of `agy-run` now compare the whole message.
**`docs/debt.md`** gains five rows. Spec `bridges/bridge-model-report` 2, a corrected value.

## 2026-12-29 — AD-273: each Codex and Antigravity run says which model was asked for and what its CLI reports back (kit 28.17.0 MINOR, codex-cli-bridge 7.1.0 MINOR, antigravity-cli-bridge 9.1.0 MINOR; memory, engine and the judge bridge unchanged)

The new **`codex-cli-bridge/bin/codex-model-report.sh`** holds the scan of one Codex stream and its three report forms; **`codex-exec.sh`** and **`codex-review.sh`**
source it after `--help`, refuse with exit 127 before any run where it is missing, and report once per attempt of the CLI, right after its exit status is taken.
**`antigravity-cli-bridge/bin/agy-catalog.sh`** holds the two agy forms; **`agy.sh`** prints its line before the CLI starts, **`agy-review.sh`** one for the whole
review after its banner. The report changes no exit status, standard output or receipt, and a line that cannot be printed stops no run.
Both manifests, `SKILL.md` files, help texts and driving references, and the kit's registry **`tools/detect-backends.mjs`**, say the posture asked for in place of the
actual one and tell the agent to pass a reported change on to the user; `references/models-and-flags.md` no longer says that agy's `init` event names the resolved model.
No live change of model could be caused: a stub stream in the form Codex 0.180.0 writes proves that branch.
Specs `bridges/bridge-model-report` 1 (new), `bridges/bridge-model` 10, `kit/agent-model-report` 3, `kit/procedures` 8.

## 2026-12-28 — AD-272: whoever changes a file checks the finished change once before handing it on (kit 28.16.0 MINOR, engine 8.8.0 MINOR; memory and the bridges unchanged)

The kit's **`references/rules/code-rules.md`** ends with the section *Before the work is handed on*, the one home of the check, its
`maxLines` rising from 90 to 102 so that a project's merged rules keep the room they had, and
**`references/rules/story-sessions.md`** ends the tests stage on the self-review. **`tools/project-rules/rules-priors.mjs`** catalogues the digests of two
outgoing rule files, code-rules from 28.6.0 and story-sessions from 28.14.0, so an upgrade refreshes an untouched copy with no question. **`tools/stage-render/stages.json`**: the goal and the done of stage
`tests`. **`references/agents/executor.md`**: the return names each break the check found and the run could not fix. The engine's **`references/planning.md`**
lists the applicable rules files for every writer, quotes the settled findings on the text a fold changes, and states what a run returns and who settles it.
**`docs/debt.md`** gains six rows and one sentence in each of two rows.
Specs `kit/project-rules` 30, `kit/tier/story-flow` 20, `kit/stage-render` 12, `kit/executor-vehicle` 15.

## 2026-12-28 — AD-271: a project may let its CI run the whole suite before a commit (kit 28.15.0 MINOR; memory, engine and the bridges unchanged)

The new **`tools/ci-suite/`** is the command a tests gate may be: it proves the tree and the remote before any network, makes a commit of the staged tree with
a fixed message, fixed dates and the project's own git identity, takes a green run that stands or pushes the commit to `aw-ci/<sha>`, waits, puts the one uploaded lcov at `AW_LCOV_FILE` and deletes the branch.
**`tools/ci-suite-row/`** recognises that gate by its text. **`tools/git-process/`** is the bounded process runner, moved from `scripts/release/git-process.mjs`; it takes one
object and starts no child without a handed environment. For declarations valid for `--final`, other runs omit the CI gate. A final run over it is green only with certified coverage. When the CI gate stands directly before the trailing coverage
checker, **`tools/gates-init.mjs`** places new gates other than coverage checkers before the CI gate. The mode texts `gates`, `coverage-check` and `worktrees` follow.
This repository chose it: `ci.yml` runs on `aw-ci/**` and uploads its lcov, the package seal judges every commit in CI, `scripts/testing/package-census.mjs` leaves, and the release run
gains the stage **`await-ci`** (`scripts/release/await-ci.mjs`) between `smoke-candidate` and `live`: the release runner requires a green CI answer for the
commit in its receipt before it starts the live stage.
Specs `kit/ci-suite` 1 (new), `kit/run-gates` 2, `kit/coverage-producer` 7, `kit/coverage-declared` 6, `kit/coverage-check` 5, `testing/suite-list` 2, `testing/fixture-isolation` 5,
`memory/script-family` 22, `memory/kit-command` 11, `release/release-run` 6, `release/shipped-change` 3, `kit/script-priors` 2.

## 2026-12-27 — AD-270: a final run stands only for the commit it was made on (kit 28.14.1 PATCH; memory, engine and the bridges unchanged)

The released guard matched a final run to the tree by the fingerprint alone, a hash of the diff against HEAD, so the same diff over a moved HEAD passed.
**`tools/core-evidence-tree.mjs`** gains `readHeadCommit`, which answers a commit, a branch with no commit or an unreadable HEAD, and **`tools/flow-delta-proof.mjs`**
takes it in place of its own copy. The final record of **`tools/run-gates.mjs`** gains the optional `base`; the schema stays 1 and older records are still read.
**`tools/core-evidence-store-read.mjs`** checks the field and holds `judgeFinalBase`, the one predicate **`tools/commit-guard.mjs`** and
**`tools/core-evidence-summary.mjs`** take. The mode texts `commit-guard`, `core-evidence`, `gates` and `coverage-check` follow.
Specs `kit/review-domain/core-evidence` 3 and `kit/coverage-declared` 5.

## 2026-12-27 — AD-269: a story runs in two sessions, and the second carries it from the yes to the release (kit 28.14.0 MINOR, engine 8.7.0 MINOR; memory and the bridges unchanged)

The engine's **`references/planning.md`** states the two sessions over the four unchanged stages, the two conditions on which two stages share one, what
the second session writes between its stages, and in The task the order of the test and code rows, the copies beside the session record and the
route of a disputed test. **`references/procedures.md`**, plan-execution steps 4 to 6: the lens's opening read before the bridges, exact replacement
texts asked in the first brief, one file with the changed tests' diff, a fresh lens for each re-check, and when a suite runs again.
**`references/orchestration.md`**: the Solo bullet leaves the number of sessions to The story flow. The kit's **`references/rules/story-sessions.md`** carries the new
body with the session record, and **`tools/project-rules/rules-priors.mjs`** gains the outgoing body of 28.8.0 as its twenty-third entry.
**`tools/stage-render/stages.json`**: the `tests` and `code` stages say that between two stages of one session only the slot file is written, and a
missing test returns to the `tests` stage. **`references/agents/executor.md`**: a file in a scratch copy is judged by its path in the repository, and a test
found wrong is returned, never edited. **`tools/tier-guide.mjs`**, **`references/modes/tier.md`**, **`references/modes/agents.md`** and the kit's `README.md` follow.
Specs `kit/tier/story-flow` 19, `kit/stage-render` 11, `kit/plan-structure` 6, `kit/executor-vehicle` 14, `kit/tier/tier-guide` 5, `kit/project-rules` 29.

## 2026-12-26 — AD-268: a note an agent keeps outside the project is checked against the project's own homes (kit 28.13.0 MINOR, memory 12.5.0 MINOR; the engine and the bridges unchanged)

The kit block of `AGENTS.md`, written by **`tools/inject-methodology.mjs`**, gains `PRIVATE_MEMORY_LINE` after the read line: what is about
one person or one machine stays private, everything else has a named home in the project. The kit's new
**`references/hooks/memory-note-check.mjs`** is a `PreToolUse` hook on `Write|Edit|MultiEdit` that denies a note in Claude Code's memory
folder without the line `Private: person` or `Private: machine`; **`tools/memory-note-check/`** is its writer and command. Old notes
stay where they are and are asked about at their next replayable edit that adds nonblank text, a correct new private note written without the line is denied once, and the
user may ask the agent to sort the old notes. **`tools/hook-writer/index.mjs`** exports `describeKitHook`, which holds the write and its report for
three hooks, in place of `describeHookWiring`, and `POST_TOOL_USE_EVENT`. **`tools/recommendations.mjs`**, **`write-lanes.mjs`** and
**`apply-danger-check.mjs`** carry the items `memory-note` and `memory-note.not-current`; **`uninstall.mjs`** names four kit hooks in one
clause, names a settings file it did not read, and keeps the gate hook's file while one mentions it or is unread. The new
**`scripts/sync-mirrors/harness-folders.mjs`** is the one definition of where Claude Code's folders are; the mirror sync writes it into the new
hook and into **`stage-write-guard.mjs`**, where three rare answers change: a link is judged by the real folders on its way, a broken one and one
whose own text goes up through another link included (Node 22 and 24 judged the last by the wrong place), the link of the session's folder too, and a write through a link that goes up from an
absent folder or leads to a name that is no UTF-8 is refused; a `CLAUDE_CONFIG_DIR` that holds `..`
after a link is now read with the `..` taken out first also where the folder that gives is not there yet; and a tool name that is no string is another
tool. Memory's **`shared/locations.mjs`** names `MEMORY_NOTE_HOOK` and **`kit-lint/ignores.mjs`** leaves it out; the kit mirrors
both, and **`tools/script-priors/kit-folder-catalog.mjs`** gains the three shipped bodies. Specs `kit/memory-note-check` 1 (new),
`kit/install/entry-pointers` 6, `kit/stage-write-guard` 3, `kit/hook-writer` 3, `kit/agent-model-report` 2, `kit/install/init-project` 47,
`kit/install/distribution-files` 39, `memory/locations` 9, `memory/kit-lint` 7.

## 2026-12-26 — AD-266: every agent run on Claude Code says which model was asked for and which one the CLI reports (kit 28.12.0 MINOR, memory 12.4.0 MINOR; the engine and the bridges unchanged)

The kit's new **`references/hooks/agent-model-report.mjs`** is a `PostToolUse` hook on the `Agent` tool; **`tools/agent-model-report/`** is
its writer and command. **`tools/hook-writer/index.mjs`** exports `describeHookWiring` and, from the new **`command.mjs`**,
`runHookWriterCommand`, which the stage write guard takes too; its command refuses an empty `--cwd`. **`tools/recommendations.mjs`**,
**`write-lanes.mjs`** and **`apply-danger-check.mjs`** carry the items `agent-model` and `agent-model.not-current`, the last judging
`hooks.PostToolUse` and admitting, for this hook and the stage guard, exactly one new entry and none over a wired hook; **`uninstall.mjs`**
names the hook; **`vehicle-settings.mjs`** takes the optional key `agent-model-report`. Memory's **`shared/locations.mjs`** names
`AGENT_MODEL_HOOK` and **`kit-lint/ignores.mjs`** leaves it out; the kit mirrors both, and **`tools/script-priors/kit-folder-catalog.mjs`**
gains the three shipped bodies. The hook suites' project builder moved to **`scripts/testing/repository-builders/hook-projects.mjs`**. Specs
`kit/agent-model-report` 1 (new), `kit/hook-writer` 2, `kit/vehicle-settings` 9, `kit/install/init-project` 46,
`kit/install/distribution-files` 38, `memory/kit-lint` 6, `memory/locations` 8, `testing/repository-builders` 2.

## 2026-12-25 — AD-265: the final run does not start the tests after a red check (kit 28.11.0 MINOR; every other package unchanged)

The kit's **`tools/run-gates.mjs`** holds a coverage producer back under `--final` once a gate before it was attempted and failed: `runGates`
takes the producers' indexes as `producersAt` and tags each result with its `outcome`, and the gate's own line, the table and the
summary read it. **`tools/gates-declaration.mjs`** exports the per-gate producer question as `isCoverageProducerRow`, which
`coverageProducerPrecedes` now asks too. **`references/modes/gates.md`** states the exception and the offer to move the tests gate later.
**`tools/run-gates.test.mjs`** holds the ten scenarios. Specs `kit/run-gates` 1 (new), `kit/coverage-producer` 6.

## 2026-12-25 — AD-264: a user names a model family or an exact version for every kit agent (kit 28.10.0 MINOR, engine 8.6.0 MINOR; memory and the bridges unchanged)

Update the kit on every host first: an older kit cannot read a `docs/ai/vehicles.json` with the new sections, or with a `fallback` equal to
`model`, and refuses an `orchestration.json` whose lens member names a model with a hyphen.

The kit's **`tools/vehicle-settings.mjs`** takes the optional sections `author` and `cheap` and any `fallback`;
**`tools/cheap-agents-read.mjs`** holds the one table from bundled agent file to section, derives every body from it and composes
**`.claude/agents/executor-fallback.md`**, and the author's survey compares with the derived body; **`tools/cheap-agents.mjs`** plans and
writes them, checks the bundle against that table and prints four posture lines; **`tools/review-roster.mjs`** takes a hyphenated model.
**`references/templates/vehicles.json`** and `references/modes/agents.md` say what a value may be and when a change acts. The engine's
**`references/planning.md`** sends the one quota retry to the new vehicle, **`references/orchestration.md`** lets any dispatch take a per-call
model, and **`references/procedures.md`** gives Fable's seat its form. The suites of the changed modules are rewritten to the code rules. Specs
`kit/vehicle-settings` 8, `kit/executor-vehicle` 13, `kit/review-roster` 20, `kit/carriers` 22, `kit/tier/story-flow` 18,
`kit/stage-render` 10, `kit/install/distribution-files` 37, `kit/install/init-project` 45.

## 2026-12-24 — AD-263: the spec review and the epic review settle their own findings (kit 28.9.0 MINOR, engine 8.5.0 MINOR; memory and the bridges unchanged)

The engine's **`references/procedures.md`** plan-authoring step 5 holds the one next step of every blocker and major open after the last
round, the read left incomplete, the re-read of each fold and the end; epic step 4 defines the degrade, epic step 5
points to plan-authoring step 5, and **`references/planning.md`** points to epic step 5. The kit's
**`tools/procedures/review/review-loop.mjs`** prints the pointer in place of the route to the maintainer, for the spec and the epic
review; **`tools/stage-render/stages.json`** names the same end in the `epic` and `spec-and-plan` stages, offers `design-consult` and
`epic` after a spec session and widens the design consult's goal; **`references/modes/procedures.md`** states the value sets once and
names more of the exit codes' inputs. Specs
`kit/tier/story-flow` 17, `kit/stage-render` 9, `kit/procedures` 7, `kit/plan-review-loop` 26, `kit/review-roster` 19, `kit/carriers` 21.

## 2026-12-24 — AD-262: a repair of a released defect is one session in place of four (kit 28.8.0 MINOR, engine 8.4.0 MINOR; memory and the bridges unchanged)

The engine's **`references/planning.md`** holds the whole route in three paragraphs at the end of The story flow; **`references/procedures.md`**
plan-authoring step 4 and the Solo bullet of **`references/orchestration.md`** gain one sentence each that points there. The kit's
**`references/rules/story-sessions.md`** names the repair as the second exception beside the split, and
**`tools/project-rules/rules-priors.mjs`** gains the 28.7.0 body with its fixture. The engine's suites beside these texts hold the new texts by
equality, take their shared readers from **`references/canon-text.test.mjs`** and name their patterns by the code rules. Specs
`kit/tier/story-flow` 16 with the new part repair, `kit/project-rules` 28.

## 2026-12-24 — AD-261: a diff review reads the whole change once, then only the moves, and ends by itself (kit 28.7.0 MINOR, engine 8.3.0 MINOR; memory and the bridges unchanged)

The engine's **`references/procedures.md`** plan-execution step 5 holds the first read, the one next step after every read, the fold ask with
its one skip, the replacement of a fix that drew a second finding, the settlement of a disputed finding, the end and the re-check;
**`references/planning.md`**, **`references/orchestration.md`** and **`references/rules/lens.md`** point to it and leave the crossover stop and the
clean round to the spec review. The kit's **`tools/procedures/review/review-loop.mjs`** prints the diff review's own lines in place of the
cap, the last-round re-read and the divergence line, and tells an unreadable or malformed flow store from an unarmed one; **`tools/procedures/review/rules-brief.mjs`**
bounds the whole-file read; **`references/agents/review-lens.md`** asks for every break and reads a move as a move;
**`references/rules/story-sessions.md`**, **`references/modes/procedures.md`** and **`tools/stage-render/stages.json`** name the same end;
**`tools/project-rules/rules-priors.mjs`** gains the two 28.6.0 bodies, each with its fixture. The suites of these files are rewritten to the
test rules: the derived cheap-agents suite is split into **`tools/cheap-agents.test/`**, and the engine's orchestration cells stand beside their
text. Specs `kit/tier/story-flow` 15 with the new part diff-review, `kit/project-rules` 27, `kit/review-roster` 18, `kit/procedures` 6,
`kit/plan-review-loop` 25, `kit/carriers` 20, `kit/tier/session-rules` 11, `kit/stage-render` 8.

## 2026-12-23 — AD-260: each decision gets a home before the first line of code (kit 28.6.0 MINOR, engine 8.2.0 MINOR; memory and the bridges unchanged)

The engine's **`references/specs.md`** gains the bullet by which a contract decides the outcome of every state, and loses two
stale sentences on what ships. **`references/procedures.md`** has Research search by the call and the literal, the author's
brief carry the reads, the writes and the names found, a fold settle its decision first, a returned slice be accepted by its
checked paths, and the diff review's brief account for each old assertion. **`references/planning.md`** has a row name what
its code takes and *The task* say once what every writer has before the first edit. The kit's
**`references/rules/code-rules.md`** Tests section grows from seven rules to eleven and is the one definition of a test's
proof; **`planning.md`**, **`procedures.md`**, the engine's **`references/rules/lens.md`**, the kit's
**`references/rules/story-sessions.md`**, **`tools/stage-render/stages.json`** and **`tools/procedures/review/rules-brief.mjs`**
point to it. **`tools/procedures/review/review-loop.mjs`** asks for the decision and every place found;
**`references/agents/executor.md`** keeps the project's rules, runs what its brief names and reports a file with no mapped
suite; **`tools/project-rules/rules-priors.mjs`** gains the three 28.3.0 bodies, each with its fixture. Specs
`kit/tier/story-flow` 14, `kit/project-rules` 26, `kit/stage-render` 7, `kit/executor-vehicle` 12, `kit/review-roster` 17,
`kit/procedures` 5, `kit/carriers` 19.

## 2026-12-23 — AD-259: agy's default is a catalog id again on offer, and a review's run settings carry deny rules for files and commands (antigravity-cli-bridge 9.0.0 MAJOR, codex-cli-bridge 7.0.1 PATCH, kit 28.5.0 MINOR; memory, the engine and the judge bridge unchanged)

The default in the bridge's **`capability.json`** is `gemini-helium-medium`, the old display string being gone from
`agy models`. The new **`bin/agy-catalog.sh`** holds the one catalog check, by id or display string, that **`bin/agy.sh`**
and **`bin/agy-review.sh`** source, with the one check of `AGY_MAX_PROMPT_BYTES`. The probes capture output in a private
regular file, so an inherited output descriptor does not keep a capture pipe open. **`bin/agy-review.sh`** passes one
`--settings` value on every dispatch (the denial is measured on agy 1.6.2 with no allow rule in the user's own agy
settings) and refuses an agy below 1.5.7, one whose version it cannot read, one with no `--settings`, and a relative or empty
`PATH` entry at or before agy. After parsing a usable envelope from a zero-exit turn, `agy-review` reports `denied_actions`
when the final response has no recognized verdict or fails its delivery proof, or when an intermediate feed response is
blank; **`bin/agy-envelope.mjs`** hands them over through `--denied-actions-out`. The kit's **`tools/bridge-catalog.mjs`**
reads both columns, looks in `~/.local/bin` first for agy and settles at the end of its kill grace;
**`tools/bridge-settings.mjs`** shows and accepts both names; **`tools/detect-backends.mjs`** follows the manifest's
review contract. The bridge's references are captured anew from agy 1.6.2. The codex bridge
takes 7.0.1 for its rewritten bundled suites and one line of its **`SKILL.md`**. Specs `bridges/bridge-model` 9,
`bridges/bridge-settings` 5, `bridges/agy-review-boundary` 1 (new), `bridges/jev-every-run` 8,
`bridges/agy-review-verdict` 2.

## 2026-12-12 — AD-258, AD-257: a lint pin holds the versions its rules run on, and npm judges the install the kit offers (kit 28.4.0 MINOR, memory 12.3.0 MINOR; the engine and the bridges unchanged)

S1 of LINT-FITS-THE-VERSIONS-A-PROJECT-HAS, carrying S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE. Memory's
**`references/scripts/kit-lint/pins.json`** moves to schema 2 (`version`, `lowest`, `firstUnsupported`, `reason`);
**`pins.mjs`** answers through `compareVersionToBounds` and `VERSION_ANSWERS`, re-exported by **`index.mjs`**, and
`compareToCaretRange` is gone; the kit mirrors all three. In the kit's **`tools/kit-lint-adopt/`**, which S5 laid out
in its parts `project/`, `state/` and `run/`: **`project/versions.mjs`** holds four version states (missing, fits,
movable, unsupported) and one notice for each of the last two; the new **`run/command.mjs`** is the one child-process
launcher and the new **`run/install-check.mjs`** npm's own check by its six states; **`run/readiness.mjs`** stops on
both notices and on a switched-off flat config; when a preview prints an install line, **`adopt.mjs`**,
**`refresh.mjs`** and **`migrate.mjs`** follow it with the check or the reason it was withheld; **`probe.mjs`** skips
an unsupported version; **`cli.mjs`** refuses an empty `--cwd`. When a preview prints an install line, the consent
clause in **`tools/upgrade-runlist.mjs`** and the **`upgrade.md`** and **`recommendations.md`** modes tell the agent
to keep the files, run the install, and run any printed check only after exit 0. After a failed install or a red
check, the agent restores the kept files. After a successful install with a green or withheld check, the agent runs
the apply line or repeats the migration preview. **`gates.md`** names the install, check and apply.
**`tools/script-priors/kit-folder-catalog.mjs`** gains the five shipped bodies. Memory's **`shared/locations.mjs`**
names the Yarn settings, the Plug'n'Play loader and the lint config entry. Specs `memory/kit-lint` 5,
`kit/kit-lint-adopt` 5 with the new part `lint-install`, `memory/locations` 7.

## 2026-12-11 — AD-256: a test is written only where no existing test catches the break, and every text points to one rule (kit 28.3.0 MINOR, engine 8.1.0 MINOR; memory and the bridges unchanged)

S1 of KIT-WRITES-ONLY-TESTS-THAT-PAY. The kit's **`references/rules/code-rules.md`** Tests section holds seven rules
and the one order a break is caught in; **`references/rules/story-sessions.md`**, the engine's
**`references/rules/lens.md`** (Test-as-spec, Characterize-first), **`references/planning.md`** (the Tests and Code
steps, the read after a hand-out, the un-run syntax trigger) and **`references/procedures.md`** point to it, each kind
of test with its own proof, and procedures' plan-execution step 6 holds every rule about runs. The kit's
**`tools/project-rules/rules-priors.mjs`** gains code-rules 24.6.0, story-sessions 28.0.0 and lens 28.0.0, each with
its fixture under **`tools/project-rules/fixtures/`**; **`tools/coverage-check/block.mjs`** states the uncovered
remedy (delete or assert, never only execute) and **`references/modes/coverage-check.md`** says the same;
**`tools/procedures/review/rules-brief.mjs`** asks which break only each test catches and copies the report's file
times as a signal; **`tools/stage-render/stages.json`** bounds the tests and code stages by kind; the executor vehicle
points a red run to step 6. **`block.test.mjs`** and **`cheap-agents-executor.test.mjs`** meet every code rule whole
save block.test's one reach past checker-verdict's index, which stands as a reasoned settings exception, and their old
suppressions are pruned. Specs `kit/project-rules` 25, `kit/tier/story-flow` 13, `kit/review-roster` 16,
`kit/coverage-check` 4, `kit/stage-render` 6, `kit/executor-vehicle` 11.

## 2026-12-08 — AD-255: one suite list for the gate and CI, a byte-equal mirror run once at its canon (kit 28.2.0 MINOR, memory 12.2.0 MINOR; the engine and the bridges unchanged)

S2 of TEST-SUITE-FITS-FIVE-MINUTES. The new module **`scripts/testing/suite-list/`** holds the list
(**`suites.json`**: the six package folders and `scripts/`), its reader and judge (**`list.mjs`**: closed refusals,
every tracked or untracked-not-ignored test file no suite reaches named, a mirror test copy byte-equal to its canon
left out) and its entry (**`cli.mjs`**, which runs a command once with the files appended); the `unit-tests` gate and
both Node jobs of **`.github/workflows/ci.yml`** run through it, so CI now runs the suites it left out. The kit's
**`coverage-check/mirror-pairs.mjs`** reads `docs/ai/coverage-mirrors.json` and **`coverage.mjs`** judges a byte-equal
mirror at its canon's coverage key; both readers take the new kit module **`tools/strict-configuration/`** (a no-follow,
non-blocking read and a strict parse that refuses a duplicate key). The mirror sync's generated regions read only a
regular file. The mirror sync's **`manifest.mjs`** holds `MIRROR_PAIRS`, the one list of the
pairs, and the new **`coverage-mirrors.mjs`** family writes this repository's pairs file from it and drift-checks it;
`BRIDGE_DIRS`, `MANIFEST_FILE` and `AGY_MANIFEST_REL` become `BRIDGE_DIRECTORIES`, `BRIDGE_MANIFEST_FILE` and
`AGY_MANIFEST_PATH` in every importer. Memory's **`shared/locations.mjs`** names `COVERAGE_MIRRORS` (memory 12.2.0:
nothing in memory reads it, but the file ships in memory's package, so the publish check needs a new version). Specs `testing/suite-list` 1 (new),
`kit/strict-configuration` 1 (new), `testing/fixture-isolation` 2, `kit/coverage-check` 3, `memory/locations` 6, `memory/script-family` 20,
`memory/test-reporter` 5, `memory/kit-command` 10, `kit/coverage-producer` 5, `kit/jev-judge` 6.

## 2026-12-07 — AD-254: a test run is bounded by one bounds file, and coverage is read only in the final run (kit 28.1.0 MINOR, memory 12.1.0 MINOR; the engine and the bridges unchanged)

S1 of TEST-SUITE-FITS-FIVE-MINUTES. Memory's **`run.mjs`** reads `docs/ai/test-bounds.json` (path `TEST_BOUNDS` in
**`shared/locations.mjs`**, re-exported by **`shared/index.mjs`**, rendered into the command by the new
**`scripts/sync-mirrors/kit-command-locations.mjs`** family): the heap cap, a guard over the runner's process group,
signal forwarding, the end of members left after the runner, and the memory-fit admission; coverage only under
`AW_LCOV_FILE`; the report file under `AW_GIT_DIR`; `main` becomes `runCommand`. **`test-reporter/reporter.mjs`**
prints the slowest files and the tail, every file's time under `all-files`, bounds before formatting and the fatal
head first. The kit's **`coverage-check.mjs`** reads no lcov without `AW_LCOV_FILE`, locates the work tree through
`resolveGitLocation` and moves its arms into **`coverage-check/coverage.mjs`**, **`attestation.mjs`** and
**`red-proof.mjs`**, with the suites' fixture **`coverage-check-harness.test.mjs`**; **`run-gates.mjs`** takes the
renamed attestation names from the module's door and **`commit-guard.mjs`** its `resolveLcovPath`. The sync module's **`mirrors.mjs`**, **`mirror-trees.mjs`**
(one canon-folder refusal), **`generated-region.mjs`** (the regular-file read moved from **`posture-defaults.mjs`**)
and **`fixture.mjs`** are brought whole to the rules. The modes **`gates.md`** and **`upgrade.md`** offer the bounds
file. Specs `memory/test-reporter` 4, `memory/kit-command` 9, `memory/locations` 5, `kit/coverage-check` 2,
`kit/coverage-producer` 4, `kit/coverage-declared` 4, `kit/checker-verdict/index` 6.

## 2026-12-05 — AD-253: touched code keeps every rule, in two levels (kit 28.0.0 MAJOR, engine 8.0.0 MAJOR; memory and the bridges unchanged)

S4 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE. The templates **`project-layout.md`** (Old code in two
levels) and **`story-sessions.md`** (the split carries its fixes), the engine's **`rules/lens.md`**, **`planning.md`**
and **`procedures.md`**, the bundled **`review-lens.md`** and the split stages of **`stage-render/stages.json`** say a
first-level file meets every rule whole and a break in it is a review major. **`project-rules/themes.mjs`** exports
`TOUCHED_FILE_THEMES` (layout, core, JS/TS), the index re-exports it in place of `CODE_THEMES`, and
**`rules-priors.mjs`** appends the outgoing three bodies with their fixtures. The new
**`procedures/review/rules-brief.mjs`** composes the rules brief `render.mjs` prints before the review loop;
**`grounding/facts/rules-facts.mjs`** reads `TOUCHED_FILE_THEMES`. **`source-size-report.mjs`** is cleaned whole: its
raise advice changes, it places findings through the **`checker-block`** door, which now re-exports `placeFinding` and
`escapeLineText`, and its functions of more than two parameters take one object. The engine's canon suites move beside their texts
(`references/planning.test.mjs`, `procedures.test.mjs`, `methodology-slot.test.mjs`, `rules/lens.test.mjs`), the
installer's suite to `bin/install.test.mjs` over the exported `runInstaller`, and the installer's never-downgrade
gate reads the installed version from the installed `capability.json` (a damaged one stops the install before any
write, naming its way out), no longer from a hand walk of `SKILL.md`'s frontmatter; the engine's `files` excludes every test;
CI, the publish run, the seal suite and the gate list run the new paths. Specs `kit/project-rules` 24, `kit/procedures`
4, `kit/grounding` 2, `kit/source-size` 15, `kit/checker-block` 2, and the review-roster, plan-review-loop,
stage-render and story-flow parts.

## 2026-12-05 — AD-252: the upgrade knows the kit-folder bodies a release shipped (kit 27.1.0 MINOR; memory, the engine and the bridges unchanged)

**`agent-workflow-kit/tools/script-priors.mjs`** and its suite become the module **`agent-workflow-kit/tools/script-priors/`**:
the door `index.mjs` (seven names), `flat-catalog.mjs` (the 47 flat rows unchanged, read by the flat move alone),
`classify.mjs` (`digestOf` and `classifyDeployedScript({ deployedBytes, path, bundleBytes, catalog })`, a prior only
at its own manifest path) and `kit-folder-catalog.mjs` (`KIT_FOLDER_PRIORS`, 56 `{ path, sha256 }` rows, the
default). The folder `release-check/` (`derive.mjs`, `judge.mjs`, `git-history.mjs`), left out of the package, derives
the set from the first-parent release commits since `2292ebe`, plus the working tree's bodies of each package whose
version there differs from HEAD's; the catalog's suite judges the copy both ways against this repository. The scripts,
specs and index ops pass one object to the classifier; `direct-run.mjs` drops its `script-priors.mjs` key;
`upgrade.md` names the module folder. CI's kit list and the kit's and memory's publish runs take the module's suites;
`scripts/testing/flat-release.mjs` holds a shared definition of the flat fixtures (version, folder, path shape,
readers) that the suites import.
Specs `kit/script-priors` new, `kit/install/distribution-files` 36, `kit/install/init-project` 43,
`memory/docs-navigator` 9, `memory/standalone-scripts` 8.

## 2026-12-04 — AD-251: one names check judges JS and TS alike, and a lint exception can name its file kind (kit 27.0.0 MAJOR, memory 12.0.0 MAJOR; the engine and the bridges unchanged)

S1 of NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK. **`lint-plugin/names-case.mjs`** takes lint-plugin revision 2: V1's
constant (UPPER_CASE only, and only for a constant), a PascalCase function only where its body holds JSX, at most one
per file, classes PascalCase, no ambient exemption. **`kit-lint/rules-table.mjs`** moves names-case to layer `all`,
narrows naming-convention to type-like selectors, adds `@typescript-eslint/no-import-type-side-effects` and exports
`RULE_LEVELS`, `LAYER_NAMES` and the five rule ids other modules name, each its own constant, and `settings.mjs` the three list-option keys the config builder takes; **`opposite-pairs.mjs`** gains two pairs. **`settings.mjs`** reads schema 1 and 2, an
exception's optional `fileKind` at 2, which **`kit-config.mjs`** narrows to the layer's extensions; the strict JSON
checks move from **`pins.mjs`** to the new **`kit-lint/json-document.mjs`**; the suites' shared fixture writer and
deep-freeze check join `test-support/` (script family 80 files). The kit's
`code-rules-js-ts.md` template states the naming rule, the cycle edge, the new TS rule, an id's reach and the least
exception; `rules-priors.mjs` appends its 24.6.0 body; `upgrade.md` re-reads the naming exceptions at schema 2 and
runs the old-code-rules move after the lint step; `recommendations.md` carries the re-reading. The rules-table and
kit-run suites take `makeFixtureGit` of the new `scripts/testing/fixture-git.mjs`. Specs `memory/lint-plugin` 2,
`memory/kit-lint` 3, `kit/project-rules` 22, `kit/kit-lint-adopt` 3, `memory/script-family` 18.

## 2026-12-03 — AD-250: the kit's gate hook asks on no command (kit 26.0.0 MAJOR; memory, engine and the bridges unchanged)

S3 of PROMPTING-COMMAND-REACHES-THE-USER. **`agent-workflow-kit/references/hooks/gate-approve.mjs`** loses the residual
guard on the two scanned kit tools whole (`SCANNED_TOOL_LANES`, the residual scanner and its classes, the hint,
`DECISION_ASK`); its read lane keeps the one word `--output`, in `LANE_REFUSED_FRAGMENTS`. **`tools/velocity-profile.mjs`**
drops `RUNTIME_RESIDUAL_FORMS` and the tier notice's exception, and **`scripts/sync-mirrors.mjs`** renders the hook's
generated region without the forms. The hook, velocity, recommendations and upgrade modes, the shared command-shapes
text, the search tool's header and help and the README follow; the reductions stand once, in the `core-seeds` note. Both
mode budgets that count `recommendations.md` rise to 59392 bytes. Specs `kit/install/init-project` 42 (root, parts
gate-hook-lists and hook-writers) and `kit/core-seeds` 2.

## 2026-12-03 — AD-249: the kit seeds no read-only core and its gate hook asks on none of it (kit 25.0.0 MAJOR, engine 7.2.0 MINOR, agy bridge 8.1.1 PATCH; memory and the codex and judge bridges unchanged)

S1 of PROMPTING-COMMAND-REACHES-THE-USER. The new module **`agent-workflow-kit/tools/core-seeds/`** (index, plan, apply,
run, cli) removes the project settings entries equal to an entry of `UNIVERSAL_READONLY_ALLOWLIST` and, over a wired
hook that is not current, reads both settings files again before it writes the hook body. **`velocity-profile.mjs`**
seeds no core entry and exports `selectCoreSeedEntries`; **`gate-hook.mjs`** stops with `GATE_HOOK_SEEDED` while a core
entry stands; **`references/hooks/gate-approve.mjs`** drops the ask on the core and keeps the ask on the two scanned
tools, its list renamed `READ_LANE_CORE`; **`recommendations.mjs`** and **`write-lanes.mjs`** carry the item and
**`apply-danger-check.mjs`** its scope. The rule texts of the engine, the kit and its vehicles follow. The release is
the first to carry the modules `tools/procedures/` and `tools/grounding/` (NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE
S1 and S2), so the agy bridge, whose hint names the facts command, ships. Specs `kit/core-seeds` (new),
`bridges/velocity-profile` 12, `kit/install/init-project` 41, `kit/project-rules` 21, `kit/procedures` 3,
`kit/carriers` 17.

## 2026-12-01 — AD-248: an old code rule is merged on the upgrade's one yes with no question per rule, and the code themes take three rules strengthened (kit 24.6.0 MINOR; memory, engine and the bridges unchanged)

A storyless plan. **`agent-workflow-kit/references/modes/upgrade.md`**'s Old code
rules paragraph judges each old rule requirement by requirement against every rules theme, with one list, one ask and
one removal condition; **`references/modes/rules.md`**'s change route names a rule moved on the upgrade, written on
its yes. **`references/rules/code-rules.md`** strengthens the duplicated-logic and comment rules and adds the Modules
section's one-concern rule; **`references/rules/code-rules-js-ts.md`**'s class rule names pure functions, closures and
modules. **`tools/project-rules/rules-priors.mjs`** catalogs both code templates' 24.4.0 bodies (fixtures under
`tools/project-rules/fixtures/code-rules*/24.4.0.md`, left out of the package). The upgrade budgets move with
upgrade.md's size: router plus mode 58368, the full read set 86016 bytes. Spec `kit/project-rules` revision 20 (root
and parts code-themes, rules-mode, rules-priors).

## 2026-11-30 — AD-247: a project's own lint or type-check script is declared as a gate on one yes, and an older linter is moved by one shown install line (kit 24.5.0 MINOR; memory, engine and the bridges unchanged)

S5 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED. The new module **`agent-workflow-kit/tools/script-gate/`**
(read, probe, cli, index) names a qualifying lint-class script whose derived id and composed command are absent from
the declared gates and whose id no fill preview rendered in the same advisor run offers, and declares it on the yes as
`COREPACK_ENABLE_NETWORK=0 <pm> run <name>`; **`gates-init.mjs`** exports `passesNameScreens`, the one name predicate
its offer uses, and `LINT_CLASS_NAMES`; **`recommendations.mjs`** adds the `script-gate` probe after `probeKitLint`,
and its two gates-fill probes record in `shared` what their rendered previews offer; **`write-lanes.mjs`** makes
`script-gate` and `kit-lint.versions` chat items, the latter's user step removed. **`kit-lint-adopt/`** gains
`migrate.mjs` (`previewMigrate`, the `--migrate` set of `cli.mjs`); `probe.mjs` exports `judgeProject`, which answers
a named cause in place of `null`; `run.mjs`'s `installLine` takes the state `outside`; `versions.mjs` gives each pin
its declaration's section; `contradictions.mjs` exports `hasFlatConfig`. The mode docs `gates.md` and
`recommendations.md` and `advisor-writers.md` follow; the daily budget moves 35840 to 36864 bytes (measured 35953).
CI and the publish run test `tools/script-gate`; `checkers.json` names `script-gate/cli.mjs` a writer. Specs
`kit/script-gate` revision 1 (new), `kit/kit-lint-adopt` revision 2 (new part migrate), `kit/install/init-project`
revision 39.

## 2026-11-30 — AD-245, AD-246: the code rules ship as two themes, the kit's lint config checks them, and every JS/TS project is offered its gate on one yes (kit 24.4.0 MINOR, memory 11.3.0 MINOR, engine 7.1.1 PATCH; the bridges unchanged)

Three stories of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED ship together. **`package-lock.json`** records all 21
platform builds of `unrs-resolver`'s optional bindings, so `npm ci` installs on every runner; the engine takes
PATCH 7.1.1 with unchanged methodology text and installer logic, because the release check refuses a version whose
package differs from the published one and whose git paths changed since its tag (the installer's git mode,
`agent-workflow-engine/bin/install.mjs` 100644 to 100755 in S3, and the root `package.json`). **S2:**
`agent-workflow-kit/tools/project-rules/themes.mjs` registers the kit-homed themes `code-rules` and
`code-rules-js-ts` (`agent-workflow-kit/references/rules/code-rules*.md`); the agent_rules, AGENTS and deploy-tail
templates point at the two effective files; a record entry of an unknown theme is skipped, named and carried; the
upgrade settles each differing old code rule by the user's answer. **S3:**
`agent-workflow-memory/references/scripts/kit-lint/` (config, table, pins, settings, run files) and `lint-plugin/`
(seven rules), mirrored into the kit and listed in the script family; the five pins are root devDependencies with a
tracked `package-lock.json`. **S4:** the new module `agent-workflow-kit/tools/kit-lint-adopt/` (versions, state, run,
gate, contradictions, adopt, refresh, probe, index, cli and the shipped `empty-suppressions.json`);
**`gates-init.mjs`** offers the kit-keyed `kit-lint` candidate after `source-size`, and `detectPackageManager` moves
unchanged to **`tools/package-manager.mjs`**; **`recommendations.mjs`** and **`write-lanes.mjs`** add the `kit-lint`,
`kit-lint.stale`, `kit-lint.versions` and `kit-lint.lost` items; **`upgrade-runlist.mjs`** adds the `kit-lint`
operation after `gates-migration`; **`grounding.mjs`** takes `--rules` and **`procedures.mjs`** names the code rules in
the review loop; `CODE_THEMES` is exported by the project-rules index; the memory kit-lint index exports what the kit
reads, `readProjectRunFiles` is the one git-bound run reader, a pin's range may be a caret floor, and
`shared/locations.mjs` gains `KIT_LINT_SUPPRESSIONS` and `KIT_LINT_STATE`. The mode docs `gates.md`,
`recommendations.md` and `upgrade.md`, `advisor-writers.md` and the JS/TS theme follow; the router-plus-mode budgets
move one KB step (54272, 56320, the daily set 35840). CI and the publish run test `tools/kit-lint-adopt`. Specs
`kit/kit-lint-adopt` revision 1, `memory/kit-lint` revision 2, `kit/project-rules` revisions 17 and 19,
`kit/review-roster` revision 11, `kit/install/init-project` revision 38, `kit/install/distribution-files` revision 35,
`kit/coverage-producer` revision 3, `kit/carriers` revision 15, `kit/advisor-skip` revision 2, and the new
`memory/lint-plugin` (`memory/kit-lint` is new in S3 and at revision 2 above).

## 2026-11-27 — AD-244: a story binds other plans only while a plan carrying it holds a yes, the first recorded yes runs, and every refusal names its step (kit 24.3.0 MINOR, engine 7.1.0 MINOR; memory and the bridges unchanged)

**`agent-workflow-kit/tools/plan-shape-ownership.mjs`** judges direction A over the stories of held plans only,
exports `checkStoryStart` (a story's claims over held plans' paths, and a second plan of one story) and
`getStoryIdentity`, and names a step in every `story-owns`, `story-shared` and `story-scope` message.
**`plan-shape-facts.mjs`** reads `otherPlans` from the in-flight reader, judged without it and digested by the handed
approval facts, and `judgePlan` returns the plan's own story record, its concrete paths and the other plans;
**`plan-shape.mjs`** exports `getConcretePaths` and carries the story into the structure verdict;
**`plan-shape-cli.mjs`** `--check <plan>` reads the approval facts and prints each wait as a note.
**`plan-approval/entries.mjs`** adds a story plan's sorted owns and shared claims to the approved parts;
**`plan-approval/record.mjs`** adds `readApprovalFacts` (re-exported by the door), judges the relation and the match
of `check` and `record` on one read of the record (a failed read exits 2 before any match or write), judges the
start rule before the twin and inside the append lock, refuses a second plan of one story at `check`, and words
each refusal by its cause.
**`stage-render/cli.mjs`** and **`worktrees.mjs`** say the plan does not pass its approval check, name
`waiting-on-approval` only for a record or a new yes, and provision falls back to MAIN only on a missing entry.
**`agent-workflow-engine/references/planning.md`** (epic section, amendments) and **`procedures.md`** (step 6,
recovery) follow. The ten suites of the plan, `session-close-check.test.mjs` and the checker fault exceptions in
`checker-verdict/checkers.json` follow. Specs `kit/plan-shape-ownership` revision 2, `kit/plan-approval` revision 4,
`kit/plan-structure` revision 4, `kit/plan-review-loop` revision 20, `kit/epic-shape` revision 3 and
`kit/stage-render` revision 3.

## 2026-11-27 — AD-243: the upgrade's rules merge is proved rule by rule, its fates are recorded and shown, and the refusal names the rule (kit 24.2.0 MINOR; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/project-rules/rules-check.mjs`** exports `readRuleUnits` (the paragraphs and list items
of a rules file, labelled `K`, `L`, `E`, and the kit headings `KH`) and `proveMerge` (the kit headings claimed as a
skeleton, each kit unit claimed in order under its heading, each local unit claimed, every effective unit accounted
for, and the agent's fates checked); `parseRecord` reads schemas 1 and 2, and `judgeTheme` adds the states
`not-laid` (a kit-homed theme with no file and no entry) and `unproved-merge` (an entry recorded with its fates whose digests match but whose proof fails, or, with no local
file, whose effective file carries no frontmatter).
**`rules-record.mjs`** writes schema 2 with the proof's fates, carries schema-1 entries unchanged, refuses
`unproved-merge` and `fate-without-local`, and retires `effective-equals-input`. **`rules-cli.mjs`** takes `--fate`
repeated under `--record`, prints the what-changed list and, on `unproved-merge`, the proof's lines. **`rules-ensure.mjs`**
treats a merge as recorded only on an entry recorded with its fates whose proof holds, so for a theme whose template
is supplied a legacy entry with a local file is `pending`. **`references/modes/rules.md`** step 3 and its stop, and **`references/modes/upgrade.md`**'s project-rules
paragraph, name the fates, the rerun on `unproved-merge` and the what-changed list. The project-rules suites, the
harness, `git-hooks.test.mjs` (S60), the language contract's gap-screen pin, the router budget `routerPlusMode`
53248 -> 54272 and its copy in `advisor-skip/skip.test.mjs` follow. Specs `kit/project-rules` revision 16 and
`kit/tier/checker-gates` revision 5. New debt rows RULES-MODE-SIZE-ROUTE-RUNS-THE-RULES-ENSURE-FIRST,
RULES-CHECK-HOLDS-THE-PROOF-AND-THE-VERDICTS-IN-ONE-FILE and PROOF-READER-LINE-STRIPS-THE-SHARED-READER-ADVICE-BY-ITS-WORDING.

## 2026-11-27 — AD-242: the agy bridge runs Gemini 4 Hydrogen (High) by default, set in its manifest, and the wrappers' constants are generated from it (agy bridge 8.1.0 MINOR, kit 24.1.0 MINOR; memory, engine, codex and the judge unchanged)

**`antigravity-cli-bridge/capability.json`** names `Gemini 4 Hydrogen (High)` in `posture.model` and as the
`AGY_MODEL` default, and its `agy-run` guardrail names `posture.model` in place of a model. **`scripts/sync-mirrors.mjs`**
gains the family `posture-defaults` (exported `renderPostureDefaults(row, posture)`, after `stage-guard-locations`): it
writes one marked region in **`bin/agy.sh`** and **`bin/agy-review.sh`**, `DEFAULT_AGY_MODEL='<posture.model>'`
(agy-review's `DEFAULT_AGY_REVIEW_MODEL` renamed), and refuses before any write an invalid value, a region that is not
one assignment of that constant, wrong markers and a wrapper that is not a regular file or has a symbolic link in its
path; the bridge mirror family takes every earlier family's pending write by its path under the canon root, so one run
also carries the regions into `agent-workflow-kit/bridges/antigravity-cli-bridge/`. The wrappers' headers, `SKILL.md`,
`references/driving-agy.md`, `references/models-and-flags.md`, the kit `README.md` and
`references/modes/bridge-settings.md` name the default as `posture.model` and no model id. The agy suites,
`posture-parity.test.mjs`, `recipes.test.mjs`, `bridge-posture.test.mjs` and `bridge-settings-model.test.mjs` read the
default from the manifest; S10 of the last scans the agy texts for any agy model id; `sync-mirrors.test.mjs` and its
fixture gain S19-S21. Specs `bridges/bridge-model` revision 5 and `bridges/bridge-settings` revision 4. New debt row
POSTURE-SETTING-DEFAULT-DERIVES-FROM-THE-POSTURE-BLOCK.

## 2026-11-26 — AD-241: every stage is told by one kit template, code and tests wait for the recorded yes, and on Claude Code a guard refuses code writes in a stage that writes none (kit 24.0.0 MAJOR, engine 7.0.0 MAJOR, codex bridge 7.0.0 MAJOR, memory 11.2.0 MINOR; agy and the judge unchanged)

Ships the twelve commits since `a64860c` (stories S1-S4 of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN, S1-S5 of
EVERY-LOCATION-IS-NAMED-ONCE, S1-S2 of A-PLAN-CARRIES-NO-LINE-COUNTS and the plan row cap 25 -> 45, each landed with no
release) and story S5 of the first epic, which rides this commit.

**S5.** New bundled hook **`agent-workflow-kit/references/hooks/stage-write-guard.mjs`** (self-contained, one generated
region of locations, the record basename, the slot file name, the render line and the stage table's ids, written by the
new sync-mirrors family `stage-guard-locations`), new modules **`tools/stage-write-guard/`** (`index.mjs` exports
`STAGE_GUARD_HOOK_COMMAND`, `STAGE_GUARD_MATCHER`, `buildStageGuardEntry`, `isStageGuardWired`, `writeStageGuard`;
`cli.mjs` `[--apply] --cwd <root>`) and **`tools/hook-writer/`** (`mergeHookEntryInto`, `writeKitHook`,
`formatKitHookResult`), which `state-block-hook.mjs` now runs on with every line unchanged; `gate-hook.mjs` exports
`assertSafeModes` and `assertStampCurrent`. **`tools/stage-render/`**: every render writes `agent-workflow-stage.json`
in the git directory where git answers one (`composeStageRecord`), a no-code rendering carries `GUARD_LINE`, `--write`
prints the start prompt outside a linked work tree (`composeStartPrompt`, the table's new `title`), one slot file `docs/plans/next-session.json` per work tree
(`SLOT_FILE_NAME`), slot kinds `plan`, `queue-row`, `decisions`; the door imports nothing from plan-approval.
**`tools/plan-approval/`**: `entries.mjs` and `record.mjs` are new, `index.mjs` only re-exports the door's set, `cli.mjs`
imports `record.mjs`. `worktrees.mjs` writes the satellite's slot file from `composeSlotText` through its own journaled
write. The advisor gains `stage-guard` and `stage-guard.not-current` (`recommendations.mjs`, `write-lanes.mjs`,
`apply-danger-check.mjs`, `references/advisor-writers.md`, the mode notes); `uninstall.mjs` names a wired guard entry in
either settings file. `locations.mjs` (memory and its kit copy) gains `STAGE_GUARD_HOOK`. `codex-exec.sh --help` and
`capability.json` name the `aw-plan-approval` stop; `detect-backends.mjs` carries the registry mirror. The engine's
`references/procedures.md` start paragraph takes a start prompt's command. Packed lists, the direct-run sweep, the
checker catalog, `package-seal.test.mjs`, `ci.yml` and `_publish-one.yml` gain the new files and folders. Specs
`kit/stage-write-guard` and `kit/hook-writer` revision 1 (new), `kit/stage-render` revision 2, `kit/plan-approval`
revision 3, `kit/install/init-project` revision 37 (hook-writers revision 9), `kit/install/distribution-files`
revision 34. Closes debt rows READING-ENTRY-LIVES-IN-ANOTHER-MODULES-CLI, SLOT-KINDS-NO-STAGE-NAMES,
STATE-BLOCK-HOOK-RESTATES-TWO-GATE-HOOK-REFUSALS, DISPATCH-BLOCK-OF-ANOTHER-PLAN-PASSES-CODEX-EXEC (declared) and
CODEX-EXEC-HELP-OMITS-THE-APPROVAL-STOP; new debt rows STAGE-WRITER-START-PROMPT-WITH-NO-GIT-DIRECTORY and
UNINSTALL-NAMES-NO-KIT-HOOK-BUT-THE-GATE-HOOK.

## 2026-11-19 — AD-240: a skipped check's report keeps its whole reason; the control-byte gate, the release scan and the doc-parity lint open their red output with the failure (kit 23.12.0 MINOR; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/advisor-skip/index.mjs`** (new) exports `SKIP_REASON_CAP`, `composeSkip` and
`renderSkip`, importing only `isLineUnsafe` and `jsonForLine` of `source-size-refusal.mjs`. **`recommendations.mjs`**
builds each skip with `composeSkip`, prints it with `renderSkip` and re-exports `SKIP_REASON_CAP`; its help gains the
clause on the whole reason. **`sandbox-masks.mjs`** prints the leftover refusal and the flagless stale-real warning as
one sentence per group with each path a `jsonForLine` string. Step 2 of `references/modes/recommendations.md` says
the whole reason follows on `|` lines and is relayed. Suites: `tools/advisor-skip/skip.test.mjs` (new),
`recommendations.test.mjs`, `sandbox-masks.test.mjs`, `sandbox-masks-leftover.test.mjs`,
`sandbox-masks-mount.test.mjs`, `test/package-content.test.mjs` (414 packed) and
`scripts/testing/package-seal.test.mjs`; `ci.yml` and `_publish-one.yml` run `tools/advisor-skip`. Specs
`kit/advisor-skip` revision 1 (new), `kit/review-domain/sandbox-masks` revision 3. From commit `6663b6d` (the checker
epic's S16): **`control-bytes.mjs`**, **`release-scan.mjs`** and **`doc-parity.mjs`** open every red run of their text
output with one block on standard output through `composeCheckerBlock`, `runCheckerTail` and `composeUsageRefusal`
(`doc-parity --json` prints its one JSON document unchanged); new `tools/release-scan/index.mjs` (`composeScanBlock`)
and `tools/doc-parity/index.mjs` (`composeDriftBlock`), with the new exports `runScan(argv, cwd)` of
`release-scan.mjs` and `resolveKitDoc` of `advisor-matrix.mjs`; the release
scan takes only ENOENT as an absent target and fails, exit 1, on any other failed status;
`tools/checker-verdict/checkers.json` loses 3 `redExceptions` and 7 `faultExceptions`; steps 1 and 2 of
`references/modes/control-bytes.md` restated; new red-block suites `tools/release-scan/red-block.test.mjs`,
`tools/doc-parity/red-block.test.mjs` and `tools/control-bytes-red-block.test.mjs`. Specs `kit/release-scan` and
`kit/doc-parity` revision 1 (new), `kit/control-bytes` revision 6, `kit/checker-verdict` revision 4. New debt rows
SANDBOX-MASKS-CONTRACT-STANDS-AT-ITS-LINE-CAP, ADVISOR-ITEM-LINES-ADMIT-LINE-UNSAFE-CHARACTERS and
ADVISOR-SKIP-S4-PINS-NO-KEY-WITH-A-LINE-SEPARATOR; from S16, CONTROL-BYTES-SUITE-LEAVES-FIVE-STATES-UNPINNED and
S16-RED-BLOCKS-LEAVE-FIVE-GAPS.

## 2026-11-18 — AD-239: the codex bridge runs gpt-6.2-sol by default, and its suites read the default from the manifest (codex bridge 6.1.0 MINOR, kit 23.11.0 MINOR; memory, engine, agy and the judge unchanged)

**`codex-cli-bridge/capability.json`** names `gpt-6.2-sol` in `posture` and as the `CODEX_MODEL` default, and its
`CODEX_SERVICE_TIER` effect quotes the catalog for `gpt-6.2-sol` (cache fetched 2026-11-18).
**`bin/codex-exec.sh`** and **`bin/codex-review.sh`** set `DEFAULT_CODEX_MODEL="gpt-6.2-sol"` and name it in their
header, help and Fast-tier comment. `SKILL.md`, `references/driving-codex.md`, `references/sandbox-and-flags.md`,
`setup/README.md`, the kit `README.md` and `references/modes/bridge-settings.md` name the new default and quote. The
fake catalogs and default-run banners of `codex-exec.test.mjs`, `codex-review.test.mjs`, `codex-exec-jev.test.mjs`,
`codex-review-jev.test.mjs`, `dispatch-lane.integration.test.mjs` and `recipes.test.mjs` read the manifest's
`posture`; `codex-model-posture.test.mjs`, `posture-parity.test.mjs`, `bridge-settings-model.test.mjs` and
`bridge-posture.test.mjs` pin `gpt-6.2-sol` where the default is their subject. The kit mirror
`agent-workflow-kit/bridges/codex-cli-bridge/` is re-synced. Specs `bridges/bridge-model` and `bridges/bridge-settings`
revision 3. New debt row BRIDGE-SETTINGS-S10-SKIPS-THE-CODEX-SETUP-README.

## 2026-11-14 — AD-238: the per-root line sum leaves the size check and its record, under config schema 3 (kit 23.10.0 MINOR; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/source-size-config.mjs`** writes `SOURCE_SIZE_SCHEMA` 3 and reads schemas 1, 2 and 3;
`MACHINE_KEYS` is `baseline` alone, so the config has three states (absent, authored, minted), and `aggregate` is a
known key of every schema (`RETIRED_SUM_KEY`), judged by nothing; `practiceFacts` loses `aggregateLines`.
**`source-size-judge.mjs`** drops `judgeAggregate` and `rootLines`; a deployed `aggregate` is one `sum-record`
warning, and `hasDroppedRecord` (in place of `hasStoreRecord`) adds the regeneration line for it and for the store's
record; `directoryFindings` reads the projected record by its own key. **`source-size-report.mjs`** holds
`SCHEMA2_TEMPLATE_README` and `EARLIER_TEMPLATE_READMES`, the schema-3 `TEMPLATE_README`, the sum's warning and
`schemaMovedLines` (in place of `schema1MovedLines`), each move or written-at line saying that a kit that predates
the written schema stops by name. **`source-size-runs.mjs`** writes every regeneration through `atSchema` (new in
`tools/source-size/limits.mjs`, through the door and the core), and the verbatim schema-1 move writes schema 2 where
the file holds `aggregate`, else schema 3. `tools/source-size/record.mjs` plans one drop delta per recorded root and
writes no `aggregate`; `pilesOf` answers past schema 1; `reason.mjs`, `setup.mjs` and `help.mjs` lose the sum and the
half-written state. `procedures.mjs`, `now-render.mjs`, `gates-init.mjs`, `recommendations.mjs` and the mode
documents of now, gates, procedures and recommendations no longer state a sum or a half-written record. Specs
`kit/source-size` revision 12, `kit/now` revision 2, `kit/install/init-project` revision 34; scenarios S4 and S6
retire, S68 to S70 are new, in `tools/source-size-aggregate.test.mjs`.

## 2026-11-13 — AD-237: the coverage check's red output opens with its failure, through one kit helper of a checker's block (kit 23.9.0 MINOR; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/checker-block/`** (new: `place.mjs`, `tail.mjs`, the door `index.mjs` exporting
`composeCheckerBlock` and `runCheckerTail`) places each finding against the root, the checker's name and the after
lines (`placeFinding`), escapes line breaks and a leading space (`escapeLineText`), hands the parts to `composeRedBlock`
of the shared scripts, and runs a command line under `guardChecker` with one write on standard output.
**`agent-workflow-kit/tools/coverage-check/`** (new: `block.mjs`, `help.mjs`, the door `index.mjs`) holds the six
classes' finding builders, their verdict and remedy texts, `composeCoverageBlock`, `isRed`, the help and the usage.
`coverage-check.mjs` collects its findings as data, answers a red run with the composed block, refuses usage through
`composeUsageRefusal` and runs `main` under `runCheckerTail`; `coverage-declared/judge.mjs` hands the config failure
as the bare defect and a non-regular entry as its path with its text. `checker-verdict/checkers.json` loses the
check's `redExceptions` entry and its three `faultExceptions` entries; `references/modes/coverage-check.md` states
the red output. Both workflows' kit test lists and the seal suite name the two new folders. New suites
`tools/checker-block/place.test.mjs`, `tools/checker-block/tail.test.mjs` and `tools/coverage-check/block.test.mjs`.
Specs `kit/checker-block` and `kit/coverage-check` revision 1 (new), `kit/coverage-declared` revision 2.

## 2026-11-13 — AD-236: the kit's adoption reason lands only where it is true, every run says what its scope left out, the advisor's size texts say what holds (kit 23.8.0 MINOR; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/source-size/reason.mjs`** (new, the door's seventh file) holds `INITIAL_ADOPTION_REASON`,
`GROWTH_REASON_PLACEHOLDER`, `halfOf`, `presentHalves`, `refusedRaises`, `mintReasonOf` and `commandReasonDefect`;
the door and the read core carry them. **`agent-workflow-kit/tools/source-size-runs.mjs`** (new) takes `runCheck`,
`runWriteBaseline`, `runOverride`, `runAdopt` and `usageFail` from `source-size-check.mjs`, moved verbatim and then
extended; the command line keeps arguments, modes, output and the guard (130 lines), refuses a placeholder reason and
`--override --reason "initial adoption"` as usage (exit 2), and re-exports no run; the read core reaches neither file.
`runWriteBaseline` refuses a raise of `initial adoption` in a half the config holds and writes a minted schema-1
config's move before refusing its raise. `source-size-scope.mjs` asks `git --no-optional-locks status` with each
judgment of the tree for untracked paths, intent-to-add entries and work-tree changes (submodules ignored), hashes
each judged file git reports changed as a blob against its index object id, and counts each `exclude` entry on the index before the kit's own folder is taken away; `source-size-judge.mjs` gains
the `untracked` and `unstaged` warning kinds; `source-size-report.mjs` prints the exclude notes, both warnings, the
kit-sentence refusal, the mint lines by `mintReasonOf` and the hand-record lead. `recommendations.mjs` and
`gates-init.mjs` print their mint lines by `mintReasonOf`; the advisor's no-gate, record-kept and id-squatter texts
and its reason recipe change, its keys, lanes and writers unchanged; `references/modes/recommendations.md` says the
same. New suites `tools/source-size/reason.test.mjs`, `tools/source-size/scope-report.test.mjs`,
`tools/source-size-schema1-move.test.mjs` and `tools/recommendations-source-size-reason.test.mjs`. Closes debt row
SIZE-CHECK-COMMAND-LINE-HAS-NO-ROOM and item (2) of KIT-TOOL-STOPS-OF-THE-JEV-S13-CODE-AND-RELEASE. Spec
`kit/source-size` revision 11 (new part judged-scope; index, judge, record, limits, setup, layout).

## 2026-11-12 — AD-235: the size check's `--check` opens its red output with its failure, and every red output goes to standard output (kit 23.7.0 MINOR; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/source-size-report.mjs`** gains `checkStopBlock`, `schema1StopBlock` (replacing
`schema1StopLines`) and `unmintedStopBlock`, each returning the composer's parts (`failed`, `findings` with their
place, `remedies`, `after`), a finding whose path cannot be a place placed at `.`, and `escapeLeadingSpace`, which
escapes the first character of a text that opens with a space.
`checkReportLines` keeps only the passing order. `source-size-check.mjs` has `runCheck` answer a stop as a `block`,
`main` compose a stop of `--check`, a thrown stop and a usage refusal through `composeRedBlock` or
`composeUsageRefusal` of the shared scripts, a usage refusal told by a `Symbol` mark on its error; `recognizeRecord`
hands `--adopt` the check's composed block for a record the tree outgrew; the writing modes' other rendered refusals
keep their lines; and the new `guardedMain(argv, ctx)` run `main` under `guardChecker`, which composes an unexpected
error (exit 2). The help text moves into **`tools/source-size/help.mjs`**
(`helpText(values)`, importing nothing), re-exported by the door and the read core. `checker-verdict/checkers.json`
loses the check's `redExceptions` entry and its three `faultExceptions` entries. New suites
`tools/source-size/red-block.test.mjs` and its harness `cli-harness.test.mjs`, shared with the layout suite. Specs
`kit/source-size` revision 10 (index, judge, setup, limits).

## 2026-11-12 — AD-234: a project's declared list of changed files the coverage check does not judge, bound by the final run (kit 23.6.0 MINOR; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/coverage-declared/`** (`config.mjs`, `judge.mjs`, the door `index.mjs`) reads, shapes and
judges `docs/ai/coverage-declared.json`: a changed assessable file listed there with no executed line in the lcov read
is not judged and is printed with its reason. `coverage-check.mjs` reads the list once and compares
`AW_FINAL_ATTEST_DECLARED` inside `attestationState`; `ATTEST_ENV_VARS` is exported and is run-gates'
`RESERVED_CAPABILITY_ENV`. `run-gates.mjs --final` resolves its git location in the preflight, reads the list before
the start record (unreadable → exit 8), re-reads it at the end (moved → red receipt) and binds
`evidenceHashes.coverageDeclared`; one green-gate echo table prints the size check's warnings and the list's lines.
`commit-guard.mjs` gains `checkDeclaredBinding` after its lcov arm; `core-evidence-store-read.mjs` validates the field;
`tracked-tree-census.mjs` exports `listGitNamedPaths`; `doc-parity.mjs` binds `coverage-declared-rel`. Specs
`kit/coverage-declared` revision 1 (new), `kit/review-domain/core-evidence` 2.

## 2026-11-12 — AD-233: a rotation run that fails loses no journal entry and no issue; both rotations lead a red block with its failure (memory 11.1.0 and kit 23.5.0 MINOR; engine and the bridges unchanged)

**`agent-workflow-memory/references/scripts/archives/whole-write.mjs`** holds `fsIo` and `writeWhole`, moved unchanged
out of `archive-decisions.mjs`, which imports them; **`archives/rotation-conservation.mjs`** (`node:` imports only)
holds the changelog carry (`CARRY_REL`, `readCarry`, `renderCarry`, `unionEntries`) and the issues skip
(`trimmedLines`, `sectionsToAppend` with a required `bare`). `archive-changelog.mjs` reads the carry as its last source,
writes it whole with every entry before any target, writes every target whole and removes the carry last; `--check`
is red while one stands. `archive-issues.mjs` parses its archive before any write, writes it whole first and appends no
section the archive holds, the canonical closing note compared away on both sides. `archives/rotation-faults.test.mjs`
fails every seam call of a clean run, thrown, partly written and killed. Story S3 (`2baa886`, unreleased until now)
adds `shared/verdict-block.mjs` to the deployed family; story S4 (`f9a6a8d`) has both rotations lead every red block
with it on stdout and read the project's name in the run. Kit mirror by `scripts/sync-mirrors.mjs`. Specs
`memory/rotation-conservation` revision 1 (new), `memory/archive-rotations` 2, `memory/script-family` 12,
`memory/adr-navigator` 9, `kit/install/distribution-files` 29.

## 2026-11-10 — AD-232: a kit checker that cannot read its state fails; no checker file in the kit's tools reads at import (kit 23.4.1 PATCH; memory, engine and the bridges unchanged)

**`agent-workflow-kit/tools/coverage-check.mjs` fails a non-ENOENT status of its lcov path** naming the path and the
code; `review-state-build.mjs` lists `docs/plans` through `readPlanEntries`, so `review-state` (every mode) and
`commit-guard --check` exit 1 on a non-ENOENT listing failure. `node-evidence.mjs` reads the family manifest at the
first call through `readDeployedScripts`, `readNodeEvidenceScripts` and `readNodeEvidenceProbes`; the constants
`DEPLOYED_SCRIPTS`, `NODE_EVIDENCE_SCRIPTS`, `NODE_EVIDENCE_PROBES` and `distribution-files/scripts.mjs`'s
`SEED_NAMES` retire; eight of their nine importers call the readers where they run, and the ninth,
`family-registry.mjs`, composes `ADR_LAYOUT_PATHS.rotator` from `KIT_COMMANDS`. S1 (`221b8e0`, unreleased until now) added `tools/checker-verdict/`: one verdict form, the record
`checkers.json` and a census that runs every kit checker command line red through the gate runner and under a fault
at each read; S2 adds `import-harness.test.mjs` (every checker file of the kit package in the record, imported under each fault
point, leaves no mark; the changelog and issues rotations, the kit's and memory's copies, still read `package.json`
at import),
reads a counted fault run that exits 0 as red even when listed, and drops the two `faultExceptions` entries the
census now reports stale. Specs `kit/checker-verdict` revision 2, `kit/node-evidence` 10,
`kit/review-domain/review-state` 3, and seven contracts where a retired name moved.

## 2026-11-08 — AD-231: the publish judges an already-published package by the bytes it ships (ships kit 23.4.0 with AD-229 and AD-230; codex 6.0.2 and agy 8.0.2 PATCH; memory 11.0.1 and engine 6.0.3 unchanged)

**`.github/workflows/_publish-one.yml` gains the step `judge`**, after `Pack the tarball once` and before both Publish
steps, in the dry run and the live run alike, taken only for an already-published version. It runs the new
`scripts/release/shipped-change.mjs`: equal integrities of the fresh pack and the registry's version give the no-op
when the tag is at another commit, and the Release step's repair when there is no tag or a lightweight tag at this commit;
differing ones give the no-op only when the tag's commit and this one differ in no covered path (the folder and the root's
`.gitattributes`, `.gitignore`, `.npmignore`, `package.json`) and the package declares no `prepack`, `prepare` or
`postpack` script and no bundled dependencies; an annotated tag at this commit, a git failure or an unreadable record
exits 2. The pack step writes npm's JSON to `$RUNNER_TEMP/pack.json` and takes the filename through the script's
`--filename`, which reads npm 11's array and npm 12's keyed form. The Release step's no-op follows `steps.judge.outputs.noop`;
its tag fetch and folder diff are gone, and their pins move from `dispatch-publish.test.mjs` to
`publish-workflow.test.mjs`. New spec `release/shipped-change`. Codex and agy go to 6.0.2 and 8.0.2 (6.0.1 and 8.0.1
were never published) because AD-230 moved their shipped tests after the commit that set kit 23.4.0.

## 2026-11-07 — AD-230: every fixture tree has one owner scope outside the package folders (no release; ships with kit 23.4.0)

**No test writes under a package folder.** The codex profile suites take their roots from the new
`codex-cli-bridge/bin/codex-fixtures-harness.test.mjs` (repositories in the git-ignored `.test-repos/`, a private child
`TMPDIR`); every repository a test makes comes from the new `scripts/testing/fixture-repo.mjs` or its package's own
helper with `maintenance.auto` false, pinned by the census `scripts/testing/fixture-scopes.test.mjs`, whose one control
repository turns maintenance on to prove a commit's trace shows git's maintenance child. CI and the
publish job seal every package folder read-only for the test step (`scripts/testing/package-seal.mjs`, self-checked);
the local unit-tests gate runs under a before/after census (`scripts/testing/package-census.mjs`). New spec
`testing/fixture-isolation`. Debt rows PUBLISH-PACK-RACES-THE-BRIDGE-FIXTURES and JEV-S10-PROFILE-SUITES-UNDER-TMP
close (Issue-034).

## 2026-11-06 — AD-229: the judge's model is a host setting from the versions its manifest offers (kit 23.4.0 MINOR; judge bridge 1.1.0 MINOR; codex 6.0.1 and agy 8.0.1 PATCH; memory and engine unchanged)

**`typesafe-jev-bridge/capability.json` declares `JEV_MODEL`** (kind `posture`, default `posture.model` `jev-1.13.0`,
`offered` `jev-1.13.0`, `jev-1.14.0`); `manifest/validate.mjs` admits `offered` on a posture entry only (non-empty,
unique, valid values, the default among them). `jev-ask.sh` reads the key through `aw_read_posture` and hands
`--model` and `--model-source` to `jev-client.mjs`, which refuses a version `offered` lacks before the request file is
read (exit 2) and writes `source=model:<s>`, `uncalibrated` off the default, and `calibrated` in the output.
`bridge-settings.mjs` reads the judge's catalog from `offered` (no CLI, no bound) and gives it its own shadow line;
`bridge-settings-read.mjs` labels the offered values. Every wrapper's `aw_settings_known` lists `JEV_MODEL`, and its
empty-default warning names the manifest's default. `codex-review.sh` and `agy-review.sh` check Node 22.21 (major and
minor). `scripts/release/version-sync.mjs` lists the judge (alias `jev`), and every `--expect` pass runs the new
`scripts/release/bridge-baseline.mjs`: a bridge whose canon bytes differ from its kit mirror at the commit that set the
kit version HEAD carries, at an equal version, is refused; it walks with `walkFiles`, now exported by
`scripts/sync-mirrors.mjs`. The jev suite's fixtures move to `jev-ask-harness.test.mjs`. Debt row
BRIDGE-BYTES-CHANGE-WITHOUT-A-VERSION-BUMP closes.

## 2026-11-06 — AD-228 amended: the judge prints no runtime warning under a proxy on Node 22 (kit 23.3.1 PATCH, judge bridge 1.0.1; memory, engine, codex and agy bridges unchanged)

**`typesafe-jev-bridge/bin/jev-ask.sh` starts node with `--disable-warning=UNDICI-EHPA`**: CI's floor job ran bridge
S16 red on Node 22.21.0 after kit 23.3.0, the tunnel reached the loopback proxy, but Node 22 printed its
`EnvHttpProxyAgent is experimental` warning (two lines) before the posture line. The bridge goes to 1.0.1 (manifest, `SKILL.md`, the wrapper's
version anchor, the detector suite's exact manifest pin), so a placed 1.0.0 refreshes by its version arrow and no
refresh calls the changed bytes a local edit. The bridge spec takes revision 3 (The route names the switch and what a
runtime below the floor does), jev-judge revision 4 (the version); S11's recording node now sees the flag before the client's path, the key still in none
of its arguments. `agent-workflow-kit/tools/ensure-ops.test.mjs` moves its top-level `await` and the kept-module
helpers above the first `describe`, so Node 22 no longer starts a test before they exist. The unit-tests gate now also
runs the kit mirror's `jev-ask.test.mjs`, so the coverage check sees the mirrored client.

## 2026-11-06 — AD-228: the kit ships the judge bridge, placed only by name, and the family floor is Node 22.21 (kit 23.3.0 MINOR; memory 11.0.1 and engine 6.0.3 PATCH; codex and agy bridges unchanged)

**`typesafe-jev-bridge` 1.0.0 ships inside the kit tarball** (`agent-workflow-kit/bridges/typesafe-jev-bridge/`, with
its generated `service-facts.txt`): `scripts/sync-mirrors.mjs` gains it in `BRIDGE_DIRS`, and its manifest says
`available: true`, so the stub suite retires. The role vocabulary admits `judge` (S1); the bundle's `jev-ask` sends a
choice question to Jev and prints notes, never a key byte (S2). `FAMILY_MEMBERS` gains a sixth member, `DISPLAY_NAMES`
maps it to `jev-bridge`, and the detector's entry reads `node` on PATH and `keySet` over the environment for its
credential, with hints naming Node.js 22.21 and the connect line, then a restart. `setup-backends.mjs` takes the alias
`jev`; a bare run places only the bridges whose roles carry review, and the review-ready count that drives the recipe
offer counts only those; `--refresh-placed` still covers every bridge. `jev-ask.sh` exports `NODE_USE_ENV_PROXY=1`
before starting its client (bridge S16: a loopback CONNECT proxy sees one tunnel). Every `engines.node` is
`>=22.21`, CI's floor job pins `22.21.0`, and the READMEs, the backends and setup mode files and the help line are
true of the judge.

## 2026-11-05 — AD-227: the gate hook's read-only core and residual forms are generated from the velocity profile (kit 23.2.1 PATCH; memory, engine and both bridges unchanged)

**The bundled `agent-workflow-kit/references/hooks/gate-approve.mjs` holds one generated region**, between two exact
marker lines, with `SEEDED_READONLY_CORE` and `RESIDUAL_FORMS` one item per line. `scripts/sync-mirrors.mjs` exports
`renderGateHookLists` and renders the region from `UNIVERSAL_READONLY_ALLOWLIST` and `RUNTIME_RESIDUAL_FORMS` in the
new family `gate-hook-lists`, planned right after `service-facts`; `--check` names drift at exit 1, and a hook with
no admitted region (absent, unreadable, a missing, repeated or misordered marker) is refused before any family
writes. The sync suite's fixture moves to `scripts/sync-mirrors-fixture.mjs`; the parity suite pins the velocity side
and checks that the hook holds the render exactly once and exports the same frozen values. Every ask and allow
decision of the hook is unchanged.

## 2026-11-04 — AD-226: a service the kit does not ship goes into the user's own strict services list (kit 23.2.0 MINOR; memory, engine and both bridges unchanged)

**The user's own `services.json` beside the bridge settings file (`$XDG_CONFIG_HOME/agent-workflow`) adds services to
every placed bridge and to the bridge tier**; the kit only reads it. `loadUserServices` in
`agent-workflow-kit/tools/services/index.mjs` admits it by one conjunction (ENOENT is the empty list; every other
state throws naming the file), refuses a kit id, and both loaders refuse a passed variable equal to a fragment's new
`billingVariables`. Setup's place and every refresh render each placed `service-facts.txt` from the manifest's
services then the user's before any write; the read-only parity judges it against that render; the bridge tier, the
danger check and the autonomy preview seed the user's entries after each used bridge's own. No user service ever
enters the mirrors, the tarball or the canon facts files, and the bridge mirrors and the canon facts files are byte
for byte the previous release's. With no user service every output is the previous release's but two lines: an
equal-version refresh no longer reports the placed `service-facts.txt` as a locally changed file it overwrote, and
the read-only drift sentence says "still differing from what the refresh writes" for every item it names.

## 2026-11-03 — AD-225: every bridge wrapper takes its run hosts and passed variables from its own folder's facts file (codex bridge 6.0.0 and antigravity bridge 8.0.0 MAJOR; kit 23.1.0 MINOR; engine and memory unchanged)

**The four bridge wrappers read the `service-facts.txt` of their bridge folder (beside `bin/`) through one shared
resolver and reader** before `--help` and the key rule; every state but a valid generated file exits 127 naming the
path, the offending line and `/agent-workflow-kit upgrade`. The codex profile domains, both banners, the review fence
directives and the `codex-exec --help` summary render the file's run hosts; the key rule passes its passed variables;
agy-run's limit line names the non-empty ones, and agy-review always runs its sibling `agy.sh`. For the shipped file
the profile overrides and posture banners are byte for byte the previous release's; a profile run's network sentence,
the `codex-exec --help` summary and agy-run's line before dispatch name the run hosts and passed variables in new
words. No bridge text names a host; the detector reads its credential dirs from the service fragments, and the loader
refuses a `*.` host in a run-reachable fragment and `OPENAI_BASE_URL` as a passed variable.

## 2026-11-03 — AD-224: kit service fragments are the one source the kit reads for each bridge's hosts and state dirs (kit 23.0.0 MAJOR; codex bridge 5.1.0 and antigravity bridge 7.1.0 MINOR; engine 6.0.2 PATCH; memory unchanged)

**The kit holds one fragment per service a bridge run reaches** (`agent-workflow-kit/tools/services/`: `codex`,
`antigravity`, `jev`), each a closed five-key JSON object, behind one door `index.mjs`. Both bridge manifests name
their services and carry no host or state dir; the sandbox recipe and the validator derive from the fragments, and
`scripts/sync-mirrors.mjs` generates each bridge folder's `service-facts.txt` before the bridge mirrors, its `--check`
naming drift. The bridge tier's output on a project is unchanged byte for byte. The validator refuses the retired
`networkHosts` and `writableDirs` beside `services` and keeps a manifest with no `services` key valid. No wrapper
reads the facts file yet (story S14). The kit's 22.1.0 entry no longer says `init` writes the import lines: only
`upgrade` reaches the kit-block writer.

## 2026-11-02 — AD-223: a question is answered, not acted on, one bullet of the kit's communication theme (kit 22.2.0 MINOR; memory, engine and both bridges unchanged)

**The kit's communication rules gain one bullet right after `Lead with the result`:** a message that only asks for
information or an opinion changes nothing; a request phrased as a question and work already approved run as before;
a change nobody asked for is undone by the agent in the same turn when it is its own and safely reversible, and
otherwise named plainly. The communication body releases 20.0.0 to 22.1.0 shipped joins the kit's catalog of known
earlier bodies, with its fixture, so the upgrade reports a deployment's communication rules file that holds that
body as refreshed from an earlier release, never as differing from every body the kit shipped.

## 2026-11-02 — AD-222: the kit block imports every session-start rules file; the SessionStart hook AD-038 deferred is dropped (kit 22.1.0 MINOR; memory, engine and both bridges unchanged)

**The kit block of a deployed `AGENTS.md` now carries one `@` import line per session-start file** (the handover,
the agent rules and each effective rules theme, rendered from one list with the rules table) and a fallback sentence
under them: read those files from disk when their content is not in context. Claude Code loads them at every root
start with no dialog, after `/clear` and compaction, and in subagents; a subfolder start loads them after Claude
Code's own one-time external-imports approval, and holds today's pointers plus the fallback sentence before it. The
writer reports, writing nothing, a root `CLAUDE.md` that is not a symlink resolving to `AGENTS.md`, and names an
unclosed code fence running over the import lines. The kit never reads or writes `~/.claude.json`. AD-038's deferred
SessionStart discovery hook is dropped: its trigger could never fire on a session that did not read, and the reads
are now settled by loading the files' content. A live probe of the release candidate (Claude Code 2.1.316) backs
every claim.

## 2026-11-01 — AD-221: a red unit-test gate prints only its failures; the kit writes one gate form and moves every earlier one (memory 11.0.0 MAJOR; kit 22.0.0 MAJOR; engine and both bridges unchanged)

**A kit test reporter, `scripts/agent-workflow/test-reporter/reporter.mjs`, ships in every kit folder with Node
evidence** and reads only the Node test runner's events: a red run prints each failing test's block (file and line,
names, failure type, expected and actual, the code line), one line per diagnostic and per part it cannot render, and
one totals line; it never throws and the exit code stays the runner's. The stable command's sixth name,
`node scripts/agent-workflow/run.mjs unit-tests <paths>`, runs the tests with the lcov reporter and this reporter, and
is the one gate form that reads as a coverage producer. One guard (the kit folder's `run.mjs` byte-equal to the
running kit's, the reporter a regular file) gates every write of it: the fill offers it, and the upgrade's gates
migration switches every gate an earlier kit wrote, under any id, with no question, and extends a plain
`node --test <paths>` unit-tests gate to it (its lcov can turn a declared checker live, so a green run can read red);
the coverage checker alone is added on the user's yes. A retired check's gate leaves only over a target proven absent;
every checker line states one fact and one remedy, and the `no-producer` defect and the advisor name the upgrade
wherever an earlier kit's gate it can move stands. The kit's flag constants
`UNIT_TESTS_COVERAGE_FLAGS` and `KNOWN_COVERAGE_FLAG_SETS` leave. The release run stops checking that an older kit
reads a newer declaration: the cross-version gate, its stage and its receipt preflight leave (seven stages). This
repository's unit-test gate runs the command. Contracts: test-reporter revision 3, kit-command revision 7,
script-family revision 10, coverage-producer revision 1, distribution-files revision 25, release-run revision 5.
Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md),
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-31 — AD-220: the kit's scripts live in one folder, `scripts/agent-workflow/`, run through one stable command (memory 10.0.0 MAJOR; kit 21.0.0 MAJOR; engine 6.0.1 PATCH; both bridges unchanged)

**A deployment's 25 flat kit files in `scripts/` become one folder the kit alone writes, `scripts/agent-workflow/`**,
runtime files only, laid out by meaning from one family manifest (`run.mjs`, `docs-size/`, `spec-schema/`,
`archives/`, `git-hooks/`, `shared/`); no published package carries a kit suite, and the commit hook runs none. One
stable command, `node scripts/agent-workflow/run.mjs <name>`, runs `docs-size`, `archive-changelog`, `archive-issues`,
`archive-decisions` and `install-git-hooks`, refuses any other name with the list, and is the only way the hook, the
migrated gates and the ADR rotator's printed lines run a script of the kit folder. One plain upgrade with its chat yes moves a flat
deployment in one run: the folder placed, the kit's flat files removed (a file that is not the kit's named and left),
the hook and the gates switched, every other old path found by one `git grep` line, and one line to commit the change
together; memory alone places the folder and removes the flat files through one shipped script, prints the hook
switch line for the user's yes and leaves the gates to the kit's upgrade, and memory's installer converges its skill
home.
A declined deployment with a `package.json` gets the caps and index check and the ADR rotator. Stated limits with
their fixes: a no on the hook item, a no on the gates apply, a checkout without the move (the kit entry names each). This repository
moved by the same upgrade. Contracts: script-family revision 7, kit-command revision 6, distribution-files revision 23,
init-project revision 30. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md),
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md),
[agent-workflow-engine/CHANGELOG.md](agent-workflow-engine/CHANGELOG.md).

## 2026-10-28 — AD-219: the project rules check is offered as a gate of every project (kit 20.2.0 MINOR; memory, engine and both bridges unchanged)

**`checker-gates.mjs` and the upgrade's `tier` step offer a fifth kit checker gate, `project-rules`**
(`node "<kit>/tools/project-rules/rules-cli.mjs" --check`), applicable on every deployment; it stops a gate run on a
rules theme it answers `drift` or `record`. Each entry of the kit's checker claim table now carries the tool's path
under the kit's tools directory, so a nested tool renders and claims as a flat one does. A gate with the id
`project-rules` that runs the same check with `--cwd .` makes the candidate `id-taken`; dropping `--cwd .` makes it the
claim. Contracts: checker-gates revision 2,
project-rules revision 11. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-28 — AD-218: the size check leaves the kit's own folder alone (kit 20.1.0 MINOR; memory, engine and both bridges unchanged)

**`source-size-check` takes every tracked entry at or under `scripts/agent-workflow` away before anything is judged**,
by a fixed whole-segment rule with no config key, under every root and on the absent config, and every run that judges
the tree names the folder in one NOTE line. A declared root inside the folder is a config stop; a record under it reads
as gone; a scope matching only inside it is no refusal; the plan-time scope follows the same rule. This clears the way
for the kit's scripts to move into the folder in a later release. Contract: source-size revision 8. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-28 — AD-217: the kit refresh removes the folders it leaves empty (kit 20.0.1 PATCH; memory, engine and both bridges unchanged)

**`init` no longer leaves empty folders in the kit home and asks the user to remove them by hand.** After its file
sweep, `payload-prune.mjs` removes each directory the package does not carry that holds no entry, children first, by a
single `rmdir` behind the same guards; a directory still holding an entry stays, with one `kept` line for the topmost such directory of each tree, and a symlink
stays the owner's. The 20.0.0 refresh had left 70 such folders and 26 lines on every run. Contract: upgrade-delivery
revision 10. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-28 — AD-216: the kit's text lives in kit files and one kit block; one upgrade moves every project once (kit 20.0.0, engine 6.0.0 and memory 9.0.0 MAJOR; both bridges unchanged)

**A project's own `AGENTS.md` and `docs/ai/agent_rules.md` can no longer lose the kit's updates.** The kit writes one
block of `AGENTS.md` between `<!-- workflow:kit:start -->` and `<!-- workflow:kit:end -->`, current on every upgrade
with no question, and ships Communication, Story sessions and the engine's lens as rules themes under
`docs/ai/rules/`; `docs/ai/agent_rules.md` is wholly the project's. The pointer slots, the line cap, the section
reconcile, the insert lane, the row writer and two advisor items retire. The deployment lineage moves `4.0.0` →
`5.0.0` in kit and memory; its one note runs `tools/transition/index.mjs` once, which refuses with nothing removed
while the block, an engine text or the lens theme is missing and otherwise removes the old copies, found by their titles at any level. The
release notes name what the one-time move leaves. Contracts: entry-pointers revision 2, project-rules revision 10,
transition revision 1, rules-regions retired. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md),
[agent-workflow-engine/CHANGELOG.md](agent-workflow-engine/CHANGELOG.md),
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-27 — AD-215: the spec reader counts no children (memory 8.7.0, engine 5.13.0 and kit 19.5.0 MINOR; both bridges unchanged)

**The spec reader no longer refuses an index that lists more than 30 children**, in every copy: the memory canon, the
kit's mirror and each deployment's `scripts/`. The `fan-out` refusal and `SPEC_SCHEMA.fanOutMax` are gone; a folder of
the spec store is bounded by the layout check's entries per directory where it runs, and every index by its own
`maxLines: 80`. The engine canon, its summaries and the store-root template drop the limit. The reader pair memory
8.0.0 to 8.6.3 shipped is a known prior, so one plain upgrade names it and writes the new reader. Contracts:
source-size revision 7, project-rules revision 9. Detail: [agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md),
[agent-workflow-engine/CHANGELOG.md](agent-workflow-engine/CHANGELOG.md),
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-27 — AD-214: each recorded pile is offered a queue row; the layout rules are read at every session start; the spec store drops files per root (kit 19.4.0 MINOR; memory, engine and both bridges unchanged)

**Recommendations now offers, for each pile the size check records with no queue row naming it, one row at the end
of the queue's Later bucket that plans its cleanup**, written on the chat yes by the new
`tools/source-size/piles-cli.mjs --write`; the queue's own declared check, where one is declared, and a readback judge
the rows first, and where they would not pass nothing is written and the item says why. The project-layout theme's Memory Map row now
sends agents to its rules at the start of every session, and the rules say specs live in `docs/ai/specs`; the upgrade
refreshes both, naming the merge for the agent where a local rules file exists. Files per root now judges the declared roots alone: the spec store keeps its other limits, and a
config still recording its file count warns until the next record write drops it. Contracts: project-rules revision
8, source-size revisions 5 and 6, init-project revision 25, distribution-files revision 15. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-26 — AD-213: the orchestration note is written current with no question (kit 19.3.0 MINOR; memory, engine and both bridges unchanged)

**The upgrade now writes the onboarding note of `docs/ai/orchestration.json` current with no question**: a current
note is left, and an absent, earlier or any other note is written, no copy kept, every recipe kept in its order. A
note the kit did not ship prints one line naming the route (a note of your own goes in `AGENTS.md`, outside the two
`<!-- workflow: -->` comment lines around the orchestration pointer). Before, such a note was kept as found
(`customized-preserved`). `set-recipe` and the tier offer still keep a differing note, so the upgrade is the one writer
over it. This is the last story of the distribution-files epic. Contracts: orchestration-note revision 1 (new), distribution-files revision 14, review-roster revision
9. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-26 — AD-212: the entry file's kit pointers and Memory Map rows are written current with no question (kit 19.2.0 MINOR; memory 8.6.3 PATCH; engine and both bridges unchanged)

**The upgrade now writes the three kit pointers of `AGENTS.md` and its Memory Map rows of the rules themes current
with no question**: a current one is left, a known earlier one refreshed, and any other text is written, no copy
kept; each written kind prints one note naming the route (text of your own goes outside the two `<!-- workflow: -->`
comment lines around each pointer; a row of your own goes on a line of its own, its first cell a path of your own).
Before, a pointer the kit did not know was kept as found, with advisory notes, which retire. The engine is now read for
every pointer the run judges, so an all-filled file with no engine stops with the install command. Memory's
pointer-slots gotcha (8.6.3) says the composition root writes the slots current. Contracts: entry-pointers revision 1
(new), project-rules revision 7, distribution-files revision 13, carriers revision 12. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-26 — AD-211: the kit sections of the agent rules file are written current with no question (kit 19.1.0 MINOR; engine 5.12.2 PATCH; memory 8.6.2 PATCH; both bridges unchanged)

**The upgrade now writes the three kit sections of `docs/ai/agent_rules.md` current with no question**:
Communication, Story sessions and the planning/review lens. A current section is left, a known earlier one refreshed,
and any other body is written with the canon at the file's own heading number, no copy kept; its line names the route,
text of your own goes under a ### heading of its own, titled unlike the kit's sections. Before, a body the kit did not
know was preserved verbatim with a note. A section with doubled headings is left as it stands while the other sections
are still reconciled; a link, any other node that is not a regular file and a file that is not valid UTF-8 write
nothing. The engine's lens canon (5.12.2) and the memory template (8.6.2) stop
promising a preserved edit. Contracts: rules-regions revision 9 (part lens-region), distribution-files revision 12,
story-flow revision 5, gap-screen revision 2, session-rules revision 3. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-25 — AD-210: the Jev copy is written current with no question beside a copy at a kit pin; `jev-skill.earlier` retires (kit 19.0.0 MAJOR; memory 8.6.1, engine 5.12.1 and both bridges unchanged)

**Beside a Jev skill copy at a kit pin, the kit now writes every other agent skill root current with no question**:
a root absent or behind the kit's pin is filled by the new kit item `jev-skill.not-current`, whatever the key and
whatever decline was recorded. Before, an earlier copy was replaced only on a yes to `jev-skill.earlier`, and nothing
showed until `TYPESAFE_API_KEY` was set. A copy matching no pin the kit shipped is yours, left untouched and named.
Where no root holds a copy at a kit pin, the `jev-skill` offer and its yes are unchanged. The `jev-skill.earlier` item
is removed, and `apply-danger-check --variant jev-skill.earlier` is a usage refusal (exit 2); the skill command prints
`leftover:` where it printed `kept aside:`. Contracts: jev-guide revision 11 (new part jev-copy), init-project revision
24, distribution-files revision 11. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-25 — AD-209: the kit's two hook files are written current within a hook you wired; `gate-hook --reseed` retires (kit 18.0.0 MAJOR; memory 8.6.1, engine 5.12.1 and both bridges unchanged)

**Within a hook you wired, the kit's hook file is now written current with no question**:
`.claude/hooks/agent-workflow-gates.mjs` and `.claude/hooks/state-block-guard.mjs` are placed when absent and written
with the body the kit writes for them when they differ, in place, no copy kept. Before, a differing gate hook was
preserved unless a reseed item applied on a yes, and a wired state-block hook with its file missing was never offered.
The advisor renders the new kit items `gate-hook.not-current` and `state-block.not-current`; wiring stays opt-in, so an
unwired hook keeps its offer and your yes. A hook of your own goes in `.claude/hooks/<name>.local.mjs`, which you wire.
`gate-hook.mjs --reseed` and the items `gate-hook.marker-stale`, `read-lane.stale` and `read-lane.missing` are removed
(`unknown argument`, exit 2). Contracts: init-project revision 23 (part hook-writers revision 8), distribution-files
revision 10. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-25 — AD-208: every kit agent file is written current with no question; `--executor` retires (kit 17.0.0 MAJOR; memory 8.6.1, engine 5.12.1 and both bridges unchanged)

**Every kit agent file in `.claude/agents/`** (the five the kit bundles and each configured roster-derived lens) **is
now written current with no question**: an absent one placed, a differing one written with the body the kit writes for
it, no copy kept. Before, a differing cheap vehicle or roster-derived lens was preserved forever, and a differing review lens waited for
a yes. Over a placed component
the advisor renders the new kit item `agents.not-current`, whose text names every file its apply writes; a link at a
kit agent path stops the writer naming it, nothing written. A vehicle of your own goes in
`.claude/agents/<name>.local.md`. `cheap-agents.mjs --executor` and the `executor-vehicle.differing` item are removed
(`unknown argument`, exit 2). Contracts: carriers revision 11 (new part agent-files), executor-vehicle revision 8,
review-roster revision 8, distribution-files revision 9, init-project revision 22. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-24 — AD-207: the agent writes a differing executor vehicle with no question (kit 16.1.0 MINOR; memory 8.6.1, engine 5.12.1 and both bridges unchanged)

**A placed `.claude/agents/executor.md` that differs from the body derived from `docs/ai/vehicles.json` is now written
back with no question**, through a fourth advisor lane, `kit`: the agent runs the item's check in the sandbox, shows
the result, then runs its apply once outside the sandbox, where the harness's own dialog is the only ask. Before, the
item waited for a pick and a yes. Its new form `cheap-agents.mjs --executor` writes that one file and no other, and
its line names `docs/ai/vehicles.json` as where the model and effort are set. Contracts: init-project revision 21,
executor-vehicle revision 7, distribution-files revision 8. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-24 — AD-206: the upgrade writes the spec layer current with no question; `--replace-custom` retires (kit 16.0.0 MAJOR; memory 8.6.1, engine 5.12.1 and both bridges unchanged)

**`/agent-workflow-kit upgrade` now writes the four spec-layer files** (`scripts/spec-schema.mjs`,
`scripts/check-docs-size.mjs` and their suites) **like every other kit script**: a body a release shipped refreshed,
any other body replaced in place, an absent file placed, with no question and no copy kept. Before, an edited one was
left, the writes behind it waited, and one yes kept the edit under `.agent-workflow/kept-aside/` before replacing it.
`ensure-configs.mjs --replace-custom` is removed with no alias (`unknown argument`, exit 2), with the replace block and
the upgrade's row 3 yes; no kit tool writes under `.agent-workflow/` any more. Contracts: distribution-files revision 7
(the part replace-set retired), docs-navigator revision 5. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-24 — AD-205: the upgrade writes the kit rules file current with no question (kit 15.1.0 MINOR; memory 8.6.1, engine 5.12.1 and both bridges unchanged)

**`/agent-workflow-kit upgrade` now replaces a kit rules file `docs/ai/rules/<theme>.md` holding any body other than
the template or a body a release shipped** (an edit, an unknown body, a file with no frontmatter) with the bundled
template, with no question and no copy kept, and reports `refreshed`; its line names `docs/ai/rules/local/<theme>.md`
for a rule meant to last. Before, such a file was kept. `/agent-workflow-kit rules`
no longer moves an edit of the kit file into the local file. Contracts: project-rules revision 6, distribution-files
revision 6. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-24 — AD-204: the opt-in ADR migration mode retires; status names the upgrade for an older layout (kit 15.0.0 MAJOR, memory 8.6.1 PATCH; engine 5.12.1 and both bridges unchanged)

**`/agent-workflow-kit migrate-adr-store` is removed, with no alias**, with its tool, its suite and the advisor item
`adr-store-migration`: since kit 14.50.0 the upgrade moves an older ADR layout itself wherever `scripts/` holds the
kit's decisions script. Status's `ADR store` line for an older layout now names `/agent-workflow-kit upgrade`, its
condition and the rotator's refusal; the upgrade's store-run failure detail ends `— the ADR store was not confirmed
current`. Memory's install note names the next upgrade instead of a migration command. Contracts: distribution-files
revision 5, init-project revision 20, adr-navigator revision 4. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md),
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-23 — AD-203: the kit's upgrade moves an older ADR layout itself (kit 14.50.0 MINOR; memory 8.6.0, engine 5.12.1 and both bridges unchanged)

**`/agent-workflow-kit upgrade` no longer holds back the decisions script on an older ADR layout.** It writes every
kit script with its current body whatever the layout, then runs the project's `scripts/archive-decisions.mjs
--ensure-current` with no question, which moves a retired layout into the one-file-per-ADR store, rotates a HOT window
over its cap and rewrites a stale navigator, as needed, or writes nothing when the store is already current; its lines are relayed under `ADR store: `, and a refusal fails the step with
`adr-store-not-current` and stops the upgrade. The token `old-adr-layout-migration-instructed` and the cause
`adr-layout-unverifiable` retire. Contracts: distribution-files revision 4, adr-navigator revision 3, vehicle-settings
revision 5. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-23 — AD-202: the kit's upgrade writes its current scripts and hook installer with no question and no kept-aside copy (kit 14.49.0 MINOR; memory 8.6.0, engine 5.12.1 and both bridges unchanged)

**`/agent-workflow-kit upgrade` now overwrites a differing kit script and places an absent one** with the body it
bundles, the hook installer and its two suites first, with no question and no copy kept; the line of an edited file
names where an edit meant to last goes. It works once a kit script other than the four memory also places on its own
(`archive-decisions.mjs`, its suite, `markdown-blocks.mjs` and `_expect-shim.mjs`) stands in `scripts/`; a project that declined the enforcement offer keeps those copies current and gets no other kit script.
The upgrade's replace yes now names only the spec layer's four files. The guide gains *Reserved names and channels*.
Contracts: distribution-files revision 3, node-evidence revision 7, init-project revision 19. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-23 — AD-201: memory's upgrade keeps every deployed script current with no question, and brings your ADR store current (memory 8.6.0 MINOR; kit 14.48.0, engine 5.12.1 and both bridges unchanged)

**`/agent-workflow-memory upgrade` on its own now overwrites a differing script and places an absent one** with the
body it bundles, with no question and no copy kept, the hook installer first; a declined enforcement offer keeps current
the scripts already standing and places a module they import when it is absent; beyond them, only a missing ADR pair
or spec-reader pair is placed, now with the modules it imports, where the project shows Node evidence. Whenever the decisions script and the
module it imports match the bundled bodies, the upgrade runs its `--ensure-current` mode, which replaces the old
asked-for migration of a retired monolith. The guide names where your
own commit checks, scripts and settings go instead. Contracts: standalone-scripts revision 1, docs-navigator revision
4. Detail: [agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-22 — AD-200: the decisions script brings your ADR store current in one command, and writes nothing when it already is (memory 8.5.0 MINOR, kit 14.48.0 MINOR; engine 5.12.1 and both bridges unchanged)

**`archive-decisions.mjs --ensure-current` judges the ADR store before any write and brings it current**: a retired
monolith migrated, a `decisions.md` over its cap rotated, the navigator written only when it differs. A current store
gets no byte; the last line says `already-current` or `brought-current: <actions>`, and the exit code says whether a
failed run changed a file. Every write the script makes to a project file, in every mode, now replaces that file whole
through a temporary file and a rename. The kit ships the same script, and a copy of its previous body now refreshes on
the upgrade with no question, unless the project is on an older ADR layout, where it stays held back, or its ADR
layout cannot be read. Contracts: adr-navigator revision 2. Detail:
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-22 — AD-199: the `hook-checks` item no longer replaces your hook installer; a hook line it left out names the upgrade (kit 14.47.0 MINOR; memory 8.4.0, engine 5.12.1 and both bridges unchanged)

**Applying `hook-checks` no longer replaces your hook installer.** It runs the project's hook installer as it stands,
which writes the hook as before, with no `refresh:` line and no replace, since the upgrade already keeps every kit
script current. When the installer exits 0 but leaves out a hook line the `commit-guard` or `hook-checks` apply
passed, the apply's line now names `/agent-workflow-kit upgrade` instead of a refresh as your own step. Contracts: init-project revision 18. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-22 — AD-198: every upgrade keeps all the kit's scripts in your `scripts/` current, an edit kept aside and replaced on the one yes (kit 14.46.0 MINOR; memory 8.4.0, engine 5.12.1 and both bridges unchanged)

**A kit script in `scripts/` no longer stays stale or missing forever.** Once a kit script stands in `scripts/`, the
upgrade judges every kit script the bundle ships but the spec-layer pairs: a body an earlier release shipped is refreshed with no question, and
an edited or absent one is named in the one replace block, then kept aside and replaced, or placed, only on the yes.
An edited member of the hook installer set no longer holds back the other two; on an older ADR layout the decisions
files are held back with the migration named; a project with only a `package.json` no longer gets the ADR files
seeded. Contracts: distribution-files revision 2, init-project revision 17, vehicle-settings revision 4,
node-evidence revision 6, docs-navigator revision 3. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-21 — AD-197: the kit's search and plan checks no longer walk into the folder of kept-aside copies (kit 14.45.0 MINOR; memory 8.4.0, engine 5.12.1 and both bridges unchanged)

**A kept-aside copy no longer shows up beside the live file.** The kit's literal search (the MCP `repo_search` tool)
never walks into `.git`, `node_modules` or the reserved `.agent-workflow` folder, at any depth, unless that folder or a
path inside it is named as a target, and the plan-shape checks never walk into them; one list in `tools/repo-lex.mjs`
feeds both. `--help` is now read only at a flag position, so searching for the text `--help` searches. Contracts:
repo-search revision 1 (new), plan-review-loop revision 12. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-21 — AD-196: before the upgrade replaces a spec-layer file you edited, it keeps your edit aside and names it, under one replace block (kit 14.44.0 MINOR; memory 8.4.0, engine 5.12.1 and both bridges unchanged)

**An edited spec-layer script is no longer lost on the upgrade's yes.** The upgrade's configs step prints one replace
block per run when an edited file waits for the yes, naming every file whose write waits for the yes and where its edit will be kept; on the yes each edit
is copied unchanged to `.agent-workflow/kept-aside/<16 hex>/<path>` and proven before anything is replaced.
`.agent-workflow/` is the family's reserved folder, and its own `.gitignore` keeps the copies out of git. Contracts:
distribution-files revision 1 (new), docs-navigator revision 2. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-21 — AD-195: the commit hook runs your own scripts/pre-commit.local first, and the upgrade delivers that installer (kit 14.43.0 MINOR, memory 8.4.0 MINOR; engine 5.12.1 and both bridges unchanged)

**A deployment's own commit checks now go in `scripts/pre-commit.local`.** Every hook the installer writes runs that
file with bash first, right after `set -e`, when it is present; a non-zero exit stops the commit, and the kit never
writes, reads or ships the file. The upgrade replaces an unedited 8.3.0 installer and its two suites with the new
copies; the hook gains the line only when the new installer next runs. Contracts: init-project revision 16 (part git-hooks revision 13). Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md),
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-21 — AD-194: the upgrade refreshes the hook installer with its two suites, so a commit through the hook passes them again (kit 14.42.0 MINOR; memory 8.3.0, engine 5.12.1 and both bridges unchanged)

**A deployment whose hook installer and its two suites carry a body a release shipped (memory 4.0.0 to 8.2.1) gets all
three replaced by the kit's copies at its next upgrade, whatever its ADR layout.** The earlier installer suite spawned
git with the variables the hook inherits, so the hook stopped every commit; after the upgrade a commit from the main
worktree passes both suites. An edited member keeps all three as they stand, and an absent one is never placed.
Contracts: init-project revision 15 (part git-hooks revision 12). Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-20 — AD-193: the commit hook runs the project-rules check and the layout check, set up by the advisor (kit 14.41.0 MINOR, memory 8.3.0 MINOR; engine 5.12.1 and both bridges unchanged)

**Every deployment's pre-commit hook can now run the project-rules check and, once the existing piles are recorded,
the layout check.** The hook installer gains `--rules-check` and `--layout-check`, each line tagged with its role; the
advisor's chat item `source-size.layout` records the piles first, and its harness item `hook-checks` arms the lines,
replacing a hook installer a release shipped unedited with the kit's copy first. A no writes nothing and the item is
offered again, so a hand-deleted layout record is offered again too wherever the tree needs one. Contracts: init-project revision 14 (part
git-hooks revision 11), source-size revision 4, project-rules revision 5, node-evidence revision 5. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md),
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-20 — AD-192: the size check judges every limit with a tolerance and counts layout, from one frozen kit table (kit 14.40.0 MINOR; engine 5.12.1, memory 8.2.1 and both bridges unchanged)

**The kit's five size limits — lines per file, bytes per line, entries per directory, depth and files per root — live
in one frozen table of the new pure module `agent-workflow-kit/tools/source-size/`, each with a tolerance: a value
within its band warns on every run, and, on a present config, a stop is exactly a finding the regeneration would raise.** The config moves
to schema 2 (scope, record, reasoned overrides; schema 1 is still read, stops `--check` and is moved by every write);
`--override` changes one number on the user's yes; layout is counted over every tracked entry and the spec store and
recorded under the machine key `layout`; an absent config is judged on layout alone. This repository records its
existing piles under that ruling. Contracts: source-size revision 3, project-rules revision 4, init-project revision
13. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-19 — AD-191: agents find the project rules from a Memory Map row, and `/agent-workflow-kit rules` changes them (kit 14.39.0 MINOR; engine 5.12.1 and memory 8.2.1 PATCH; both bridges unchanged)

**The kit's reconcile keeps one Memory Map row per rules theme in `AGENTS.md`, linking its effective file, and the new
writer mode `/agent-workflow-kit rules` writes the user's local rules on their yes, moves an edited kit file into
them or drops them, and ends on `--check` current.** The spec canon (engine) and both architecture templates
(memory, kit) point to the project-layout rules instead of a fixed set of layers. This repository's `AGENTS.md` gains
the row. Contracts: project-rules revision 3, jev-guide revision 10, init-project revision 12. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-19 — AD-190: the upgrade lays the project-layout rules into every project through a ninth ensure op (kit 14.38.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**The kit's upgrade gains the ensure op `rules`, after the spec layer and before the navigator, and bootstrap runs it
in step 10: it lays each theme's kit file, keeps the effective file its copy with its record where no local file
exists, and with a local file whose merge is not yet recorded prints the merge an agent does and the exact record
command.** An edited kit file is kept (with no frontmatter, nothing else is written for its theme); the new
append-only prior catalog (`rules-priors.mjs`) ships empty; the record writer now replaces a record whose UTF-8 text
is not JSON of its schema. This repository now carries the project-layout rules, and its `project-rules` gate
answers `current`. Contracts: project-rules revision 2, executor-vehicle revision 6. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-18 — AD-189: project rules in thematic prose files, a record of what each effective file was built from, and a read-only check (kit 14.37.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**The kit ships the new `tools/project-rules/` module — the theme registry, the writer of
`docs/ai/rules/effective/sources.json`, a read-only check and its command line (`--check`, `--record`) — and the
first theme, project layout, as a prose template with no keyed rule lines.** No rules file reaches a project yet: the upgrade op
that lays the theme down is a later story. This repository declares the `project-rules` gate, which answers `absent`.
Contract: project-rules revision 1 (new). Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-17 — AD-188: the review lens's model is a setting, opus/high by default; the task tier offer leaves `delegated` out (kit 14.36.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**The bundled review lens takes its model and effort from an optional `review-lens` section of
`docs/ai/vehicles.json`, opus and high by default; the agents writer derives the placed `review-lens.md` from it and
re-derives a differing copy, and the advisor's `agents` item carries that re-derive to upgrading projects.** The tier
offer proposes `subagent`, then `solo`, for both task slots; a slot already set stays. Contracts: vehicle-settings
revision 3, executor-vehicle revision 5, review-roster revision 7, tier-offer revision 5. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-17 — AD-187: every advisor hand step gets a writer or is named as the user's own step (kit 14.35.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**The `HAND-APPLY` marker leaves the advisor: each item it marked now has a writer the agent runs on the chat yes or is
a user item whose apply line is the user's exact step.** Three `docs/ai/gates.json` arms (the new
`gates-inert.unfillable`, `gates-inert.producer-unrecognized`, `source-size.id-squatter`) and `review-recipe` move to
the user lane; `adr-store-migration` runs its dry run on the first yes and `--apply` only on a second; the decline of
the spec-layer and Jev offers is recorded by the agent; the masked `mcp` report names the `mcp-channel` item instead
of printing text to paste. The new shipped `references/advisor-writers.md` lists every variant's writer or user step,
drift-checked by a suite. Contracts: init-project revision 11 (part advisor-writers, new), jev-guide revision 9,
spec-adoption revision 2, velocity-profile revision 9. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-17 — AD-186: bootstrap and the upgrade stop making five protected writes mid-session (kit 14.34.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**Five writes bootstrap, the upgrade or a migration note made by themselves mid-session are now advisor items the
agent applies on the chat yes after the danger check, or that stay pending.** Two items and one arm are new: `attribution` (the
new `tools/attribution.mjs` sets Claude Code's `attribution` setting when `AGENTS.md` reads off), `footprint-global`
(`hide-footprint --remove-global` is its own mode; the hide never writes the machine-global ignore file) and
`executor-vehicle.differing` (the configs step reports a hand-edited executor `pending` instead of rewriting it). The
existing `commit-guard` item reads the hook back and stays pending over an installer older than its arm. The danger
check's `writes:` line over an existing regular file now carries the digest of the bytes it replaces. Contracts:
init-project revision 10 (part in-session-writes, new), executor-vehicle revision 4, hide-footprint revision 2,
upgrade-delivery revision 7, carriers revision 10. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-16 — AD-185: the worktrees grant gets a writer the agent runs on the chat yes (kit 14.33.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**The upgrade's `worktrees-dir` item is now a harness item the agent applies on the chat yes after the danger check,
where it used to hand the user a settings line to paste.** The new `velocity-profile --worktrees` mode writes one
`sandbox.filesystem.allowWrite` entry, the worktrees parent, into this copy's `.claude/settings.local.json` only, never
the committed project settings, and creates the parent when it is missing; a parent that is the home or holds it is
refused and becomes the user's own step. The acknowledgement stays as the fallback for a host that ignores the key, and
the `worktrees` provision, land and cleanup stops name this route instead of a settings edit. Contract: velocity-profile
revision 8 (part worktrees-grant, new), init-project revision 9. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-16 — AD-184: the upgrade's git-hook items get a writer the agent runs on the chat yes (kit 14.32.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**`enforcement` and `commit-guard` are now harness items the agent applies on the chat yes after the danger check,
where they used to hand the user a shell line.** The new `tools/git-hooks.mjs` copies the bundled enforcement scripts
into `scripts/` create-only and runs the project's own `scripts/install-git-hooks.mjs`, which decides the hook as
before; an install the installer refuses removes the scripts that run created. The check's result shows each script
the kit creates and a new `runs:` line with the installer's bytes, so the yes is bound to what runs. Bootstrap steps 8-9 take the same route. Contract: init-project revision 8 (part git-hooks, new),
node-evidence revision 4. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-15 — AD-183: the upgrade's Claude Code hook items get writers the agent runs on the chat yes (kit 14.31.0 MINOR; memory 8.2.0, engine 5.12.0 and both bridges unchanged)

**`gate-hook.marker-stale`, `read-lane.stale` and `state-block` are now harness items the agent applies on the chat yes
after the danger check, where they used to hand the user a hand step.** A stale gate hook is replaced with the bundled
bytes in place by `gate-hook --apply --reseed` (no more `rm`); the new `tools/state-block-hook.mjs` places the
closing-state-block detector and merges its `Stop` entry into `.claude/settings.json` without duplicating a wiring of
either settings file. A replaced hook file shows the digest of the bytes it replaces in the check's result. The bare
`sandbox-provision` item is worded as the user's own step. Contract: init-project revision 7. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-15 — AD-182: the docs navigator stamps a cap it honours past 80 lines, and the upgrade brings existing installs to it (kit 14.30.0 MINOR, memory 8.2.0 MINOR; engine 5.12.0 and both bridges unchanged)

**The docs checker now stamps `maxLines: 80` into `docs/ai/index.md` while the navigator fits and its own line count
past that, so a project with many docs no longer gets a navigator its own pre-commit hook refuses.** The upgrade
refreshes an unedited older checker; behind an edited spec-layer script it names every edited file under one yes and
replaces them only on it (`ensure-configs.mjs --reconcile --replace-custom <digest>`), then reindexes; and where the
project's deployed checker, or the reader it imports, is not the bundled one, that checker judges the navigator and a write it rejects is put back byte for
byte. Contract: docs-navigator revision 1 (new). Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md),
[agent-workflow-memory/CHANGELOG.md](agent-workflow-memory/CHANGELOG.md).

## 2026-10-14 — AD-181: an upgrade keeps the sandbox-masks block byte for byte (kit 14.29.1 PATCH; memory 8.1.5, engine 5.12.0 and both bridges unchanged)

**On a hidden deployment, the upgrade's footprint step now leaves another kit lane's block in `.git/info/exclude` — today
the sandbox-masks block — byte-identical, and names every non-blank line it takes out outside its own block, one
`[hide-footprint] removed=<line>` line each (`would-remove=` on a dry run).** Before, it could take
`/.claude/skills` out of the masks block and re-encode its line endings while reporting `+0/−0 — the hidden set is unchanged`. A damaged, nested,
stray, crossing, unclosed or repeated marker now stops the step with exit 1 and the file unchanged. The release also
names the apply ask rule by its purpose: it lets all work stay in auto mode. Contract: hide-footprint revision 1 (new).
Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-14 — AD-179, AD-180: in auto mode the chat yes applies a harness item through the harness's own dialog (kit 14.29.0 MINOR; memory 8.1.5, engine 5.12.0 and both bridges unchanged)

**Every `velocity-profile` allowlist apply (flagless, `--kit-tools`, `--bridge-tier`) now seeds one ask rule, `Bash(node *apply-danger-check.mjs*--apply*)`, into the
project `permissions.ask`, so in the harness's auto mode a harness item's apply shows the harness's own dialog instead
of being judged and refused.** The rule allows nothing and removes no prompt. The Recommendations `velocity-core` item
names the rule while it is missing; the danger check admits exactly that one added entry; the consent route runs the
apply once, outside the sandbox at once, applies a velocity pick first, and gives one plain step when auto mode still
refuses (leave auto mode for that one action, or run `init` in a console). Contracts: velocity-profile revision 6,
init-project revision 6. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

Release tooling (AD-180, in no package): `scripts/release/release-run.mjs` keeps the harness sandbox's git proxy
transport records — the `http[.<url>].proxyAuthMethod` values and the empty credential-helper resets for the proxy's
own address — through one confined read of the inherited `-c` channel (the new `scripts/release/git-transport-config.mjs`),
so the plain command the project allow rule matches runs a release inside the sandbox; every other inherited git config
and location variable is still stripped. Contract: release-run revision 4.

## 2026-10-08 — AD-178: `ready` on the status line means wired (kit 14.28.0 MINOR; memory 8.1.5, engine 5.12.0 and both bridges unchanged)

**A ready bridge reads `ready` on the status line only when the project settings cover its sandbox entries, where
they enable the sandbox; otherwise its cell reads `✗ not wired — <n> sandbox entr(ies) missing` (`✗ not wired
(unused) — …` when no slot uses it) or `✗ unchecked — <reason>`, and a ` · sandbox: <condition>` segment says which
meaning `ready` has.** `/agent-workflow-kit recipes` lists each bridge's missing entries and the route, the chat yes of
`/agent-workflow-kit upgrade` (for a bridge no slot uses, once a slot uses it for review), whose `bridge-tier` item now names every missing entry on its `recipe:` line. The
`sandbox-lane` item, which settled on an acknowledgement alone, is retired. The new `tools/bridge-wiring.mjs` is the
one comparison the tier writer and the status line share. Readiness and dispatch are unchanged. Contracts:
velocity-profile revision 5, init-project revision 5. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-08 — AD-177: the bridge tier wires the used bridges (kit 14.27.0 MINOR, codex-cli-bridge 5.0.1 PATCH; memory 8.1.5, engine 5.12.0 and antigravity-cli-bridge 7.0.0 unchanged)

**`velocity-profile --bridge-tier` wires every bridge the project's recipes use: for a review role the wrapper's
`code`-mode allow rule and `<wrapper> *` in `sandbox.excludedCommands`, for an execute slot delegating to codex
`codex-exec *` with no allow rule, and for every used bridge its declared hosts in `sandbox.network.allowedDomains`
and its state dirs in `sandbox.filesystem.allowWrite`, home-relative.** A bare exclusion matches only the command run with no arguments,
and a bridge that cannot write its state dir cannot run; a placed bridge no recipe uses now gets nothing. The tier,
the Recommendations `bridge-tier` item, the danger check and the `--autonomy` preview read one derivation, so a
project wired before is offered the one re-run in the upgrade. codex-cli-bridge 5.0.1: `codex-exec`'s nested-sandbox
hint names the `codex-exec *` entry and the tier that adds it. Contracts: velocity-profile revision 4, init-project
revision 4, jev-every-run revision 3. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-07 — AD-176: the agent applies the harness's own configuration on a chat yes, after a danger check (kit 14.26.0 MINOR; memory 8.1.5, engine 5.12.0 and both bridges unchanged)

**`/agent-workflow-kit upgrade` applies the harness's own configuration on a chat "yes" again; AD-173's
console-only lane is reversed.** Every item carries `lane: chat`, `harness` or `user`. A harness item renders a
`check:` line, run by the new `tools/apply-danger-check.mjs`: it dry-runs the item's writer, prints each settings entry
the change adds, alters or removes with what it widens, refuses anything beyond the item's declared scope with nothing
written, and ends on a digest the `apply:` line must match. After a write the OS refuses on a protected file, the same
apply line runs once more outside the sandbox, so the harness decides. A user item (the Jev key, `init` for
`family-freshness`, a sudo install, the six items that keep their own apply text) is the user's own step. `init` runs
the same check beside each harness preview and stays an optional
console route. Contracts: init-project revision 3, jev-guide revision 8, velocity-profile revision 3. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-07 — AD-175: the gate migration names the `lcovProducer` marker (kit 14.25.2 and memory 8.1.5 PATCH; engine 5.12.0 and both bridges unchanged)

**The four `migrate-gates.mjs` hints that print the paste-ready suite cmd now also name `"lcovProducer": true`,**
the second producer form `gates.md` documents and the only one for a suite cmd that keeps a `shopt -s globstar &&`
prefix. The existing sentences and every migration result are unchanged. Detail:
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-07 — AD-174: `init` reports what it did (kit 14.25.1 PATCH; memory 8.1.4, engine 5.12.0 and both bridges unchanged)

**Two misleading blocks in `init`'s output are fixed.** After the `y` that replaces a differing MCP entry, the report
now labels the old entry as the one it replaced, not as the one standing in `.mcp.json` now. A folder inside one of the kit's own
folders that the package does not carry still prints its `kept` line, but a folder inside it prints none of its own. No project file changes; no
migration note. Detail: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-10-07 — AD-173: `init` applies a project's harness configuration on one terminal "y" (kit 14.25.0 MINOR; memory 8.1.4, engine 5.12.0 and both bridges unchanged)

**`npx @sabaiway/agent-workflow-kit@latest init`, run in a console from a project's folder, now previews every
pending Recommendations item whose writer it runs on the harness's own configuration (the API key's connect command
asks first, on its own line, without a preview) and applies the previewed batch on one terminal `y`;
`/agent-workflow-kit upgrade` then applies the chat items on a chat "yes".** Every advisor item names its lane
(`console` or `chat`) from one leaf, `tools/write-lanes.mjs`; a console item whose writer `init` runs, and
`family-freshness`, carry the `init` route line as their apply slot; the other console items keep their text and
`init` lists them, not applied. The project step skips without a terminal, writes nothing inside an agent session,
binds its consent to the state its previews read (a file changed outside the batch stops the rest, named) and writes
the protected files a sandbox binds one by one (the project settings files, `.mcp.json`) in place; `mcp --replace`
previews a differing entry and replaces it only with `--apply`. The mode docs say the agent never runs a console
line. Contract `docs/ai/specs/kit/install/init-project/index.md`, live; jev-guide revision 7; velocity-profile
revision 2; two debt rows from the diff review.

## 2026-10-06 — AD-172: the bridge tier seeds the placed bridges' declared hosts (kit 14.24.0 MINOR; memory 8.1.4, engine 5.12.0 and both bridges unchanged)

**`velocity-profile --bridge-tier` now also merges the `networkHosts` of every placed bridge into the project
`.claude/settings.json` `sandbox.network.allowedDomains`, so, where the host honours the settings sandbox keys, a
review wrapper a harness keeps sandboxed despite its `excludedCommands` entry is no longer refused its hosts.** This reverses the 2026-07-11 bridge council rule for those
hosts only: the consent states that, where the host honours the settings sandbox keys, every sandboxed command of the
project can reach them, and `allowWrite` stays hand-apply. Dry-run by default, merge without clobbering, a second
apply byte-identical; a wrong-typed network key or an unreadable bundled manifest stops the tier with nothing
written. The Recommendations `bridge-tier` item counts missing hosts, so earlier tier users are offered one re-run.
The manifest reader moved into `tools/bridge-sandbox-recipe.mjs`. Contract `docs/ai/specs/bridges/velocity-profile.md`,
live, S1-S6 bound; jev-every-run revision 2.

## 2026-10-06 — AD-171: a delegated run uses Jev as the user's own run does (codex-cli-bridge 5.0.0 and antigravity-cli-bridge 7.0.0 MAJOR, kit 14.23.0 MINOR; memory 8.1.4 and engine 5.12.0 unchanged)

**Every bridge wrapper passes `TYPESAFE_API_KEY` to its run while every other `*_API_KEY` and `OPENAI_BASE_URL` stay
unset, and on Linux with codex-cli 0.160.0 or newer a `codex-exec` or `codex-review` run carries the permissions
profile `jev`, which reaches `api.typesafe.ai` and `docs.typesafe.ai` and no other host.** A review still writes
nothing. Elsewhere, or for an exec repository under a temp root, the run keeps the earlier flags with network off,
and both codex banners name the posture in a `jev=` field. A codex refusal of the profile exits 72 with no success
receipt; a refused profile key, codex's error item before the first turn, is recorded per codex version and profile
digest when the state file can be written, so the next run of that wrapper on that pair falls back before any
spend, while a `bwrap: execvp` failure records nothing. `codex-review` links the user's Codex skill root into its
fence home. An agy run gets the key and nothing more; `agy-run` prints one line naming the limit, and `agy-review`
makes no Jev request while its model obeys its prompts, which forbid every tool (an advisory prohibition, not a
sandbox). This reverses AD-168's "Jev
requests are the orchestrator's". The kit's sandbox notes now say the bridge tier routes the wrappers outside the
harness sandbox only where the harness honours its `excludedCommands` entry (Claude Code 2.1.291 did not, observed
2026-10-06), name the harness-proxy 403 and point to the hand-apply `allowedDomains` hosts. Contract
`docs/ai/specs/bridges/jev-every-run.md`, live, S1-S24 bound; jev-guide revision 6; three debt rows (the key in
every run's environment, `web_search` included; a sandboxed wrapper still needs the user's settings edit; the S23
sweep's table-cell blind spot).

## 2026-10-04 — AD-170: a story runs in four sessions, each step with one checked result (engine 5.12.0 MINOR, kit 14.22.0 MINOR, memory 8.1.4 PATCH; both bridges unchanged)

**The engine's planning canon gains `## The story flow`: seven steps, each naming its result, maker, one check and
cost, run as four sessions per story — spec and plan, tests, code, then diff review, release and record.** Review
runs on the spec with the plan's ledger in the same rounds, on the story's staged diff with every committable output
staged first, and on the epic by the review lens alone, at most two rounds each: one fold ask per member per round, a
fold of the last round re-read by its raiser, a staged tree that moves after the last verdict re-checked. The story
commits once, after its diff review. A bridge executor gets one prompt per ledger row from the orchestrator, with no
brief draft, checkpoint, stamp or dispatch record around it. The kit's `procedures` advisor renders the same loop
and a one-line fold lane, `task.author` dispatches no slice, and both rules templates carry the new lens and
Story sessions bodies, refreshed on upgrade through their priors. The kit's tier guide walks a story on the same
flow: one prompt per plan row from the seven-key task template, and a landed story's leftover (the staged diff read,
the review state, the one commit, the plan's removal) before any other story is put in hand or any other epic
closes, so the story commits before its epic closes. Contract `docs/ai/specs/kit/tier/story-flow/` revision 4, live, S1-S20 bound; tier-guide revision 3,
tier-walk revision 5, tier-templates revision 2.

## 2026-10-03 — AD-169: the bridge model is one host setting (codex-cli-bridge 4.0.0 and antigravity-cli-bridge 6.0.0 MAJOR, engine 5.11.0 MINOR, kit 14.21.0 MINOR; memory 8.1.3 unchanged)

**Each bridge runs the model the user set in the host bridge settings file (`CODEX_MODEL`, `CODEX_EFFORT`,
`AGY_MODEL`), else its default — codex now `gpt-6.1-sol` at effort `high`, agy `Gemini 3.8 Flash (High)` — checked
before any run against the models the installed CLI offers; `/agent-workflow-kit bridge-settings` shows each bridge's
model, its source and the offered models, and checks a set model against that list before writing it.** A run off the
host posture is a one-off that only a probe may run: `codex-exec`, `codex-review` and `agy-review` refuse any other
before any spend, naming the settings lines that fix it, `codex-exec` and `agy-run` refuse a model flag after `--`, and
every wrapper refuses a model its installed CLI does not offer (the bridges' MAJOR). The manifests declare the keys with a new setting kind `posture`; the new leaf
`tools/bridge-catalog.mjs` reads both catalogs, bounded, with the API keys cleared. The engine's quality-first rule
now reads: every kept or attesting run is on the user's chosen model, the frontier pick being the default. The agy
frontier list, its warning and the 3.5 Flash text are gone; the shipped text names each default and points at the
command. Contracts `docs/ai/specs/bridges/bridge-model.md` (S1–S17) and `bridge-settings.md` (S1–S14), live; twelve
diff-council minors recorded in `docs/debt.md`.

## 2026-10-02 — AD-168: the kit installs the Jev vendor skill (kit 14.20.0 MINOR, codex-cli-bridge 3.8.1 and antigravity-cli-bridge 5.7.1 PATCH; memory 8.1.3 and engine 5.10.1 unchanged)

**The new command `tools/jev-skill.mjs` writes the vendor's Jev skill, pinned at v0.5.7 and digest-checked, as one
verified copy into the Codex, Claude Code and Antigravity CLI skill roots (`~/.agents/skills`, `<claude dir>/skills`,
`~/.gemini/config/skills`); the user runs it with `--apply` after a yes in the chat, and without `--apply` it is a dry
run.** The Recommendations item `jev-skill` offers it once the key is set (one jev item at a time, decline lane
`jev-skill`); the guide's STEP 2 prints the kit route first, the vendor's routes after it, then one mark per target. A
foreign copy is never touched, no link below the home or an outside Claude dir is written through, and nothing updates
the skill silently. The vendor pair ships as `references/vendor/typesafe-ai/{SKILL.md.pinned,LICENSE}`. Each bridge's
`SKILL.md` gains one paragraph: a delegated run reads the skill from the root the kit fills, never inherits
`TYPESAFE_API_KEY`, and leaves Jev requests to the orchestrator. Contract `docs/ai/specs/kit/jev-guide/` revision 5
(S30–S36 bound); three diff-council minors recorded as Issue-027 (39)-(41).

## 2026-10-02 — AD-167: the ADR navigator stamps a cap it honours (memory 8.1.3 PATCH, kit 14.19.1 PATCH; engine 5.10.1 and both bridges unchanged)

**`archive-decisions.mjs --write-navigator` stamps `maxLines` 200 while `docs/ai/adr/log.md` fits and the navigator's
own line count past it.** The navigator grows by one row per governing ADR and nothing rotates a row out, so the fixed
200 made the docs gate refuse the generator's own output past 162 governing ADRs. A navigator under the floor is
written byte for byte as before. An upgrade does not overwrite a deployed `scripts/archive-decisions.mjs`: a project
already on the ADR store copies the pair from the package's `references/scripts/` by hand, then runs
`--write-navigator` once. Contract `docs/ai/specs/memory/adr-navigator.md` revision 1 (S1, S2 bound); Issue-033
closed.

## 2026-10-02 — AD-166: the Jev key the vendor's way (kit 14.19.0 MINOR; memory 8.1.2, engine 5.10.1 and both bridges unchanged)

**`jev-connect` claims no connection: every run that saves every target closes with `saved —`, the one restart step
from `tools/jev-facts.mjs`, and `then ask the agent to check Jev`; the guide's key mark is the proof.** The guide prints
the same restart step and, on a line of its own directly before the connect line, where to run it (`placeOf` in the
facts leaf: Windows, a WSL distro, an SSH host, a container), also as `where` in its JSON; the advisor's recipe line
opens with that place. fish saves to the kit's own file `~/.config/fish/conf.d/typesafe-api-key.fish`, Windows to the
user environment variable through one `powershell.exe` run fed the key on its input. Contract
`docs/ai/specs/kit/jev-guide/` revision 4 (S27–S29 bound); Issue-032 closed.

## 2026-10-01 — AD-165: Jev connects from one command the user runs (kit 14.18.0 MINOR; memory 8.1.2, engine 5.10.1 and both bridges unchanged)

**The `jev-connect` Recommendations item now carries the user to the result: its apply is `HAND-APPLY: node
<kit>/tools/jev-connect.mjs`, a command the user runs in a terminal of their own.** The new command refuses without a
terminal, reads the key with no echo, verifies it with one in-process request (the key in a header, never an argument),
saves it as managed `export` lines in the shell's startup files (zsh `~/.zshrc`, under `ZDOTDIR` when set; bash
`~/.bashrc` plus the login file bash reads; an earlier export line replaced in place; never through a link) and says
to restart the agent; another shell or Windows gets the editor sentence, exit 4. The new leaf `tools/jev-facts.mjs` is
the one source of the key rule, the connect line and the vendor's request facts for the guide, the advisor and the
command. The guide shrinks to two steps and its mode doc loses the walk; the shell key
line and the curl line leave the kit. Contract `docs/ai/specs/kit/jev-guide/` revision 3 (S22–S26 bound; S5, S15, S16
retired); tarball 347 → 349; Issue-027 items 23–26 and 28–30 closed.

## 2026-09-30 — AD-164 revised: the Jev offer and the key-first walk (kit 14.17.0 MINOR; memory 8.1.2, engine 5.10.1 and both bridges unchanged)

**The Recommendations advisor gains one optional item, `jev-connect`, rendered while `TYPESAFE_API_KEY` is not set
and the project has not declined it.** The new `probeJevConnect` sits directly before `probeProfileGaps` and judges the
key through the guide's exported `keySet` over `deps.getenv`; `main` passes `process.env` by default. The ack is read
only when the key is not set; a decline is the lane `jev-connect` of `ack-store.mjs` (`jevConnectAck`), and the item
is registered in `OPT_IN_CAPABILITIES`, `RISK_NOTED_KEYS` and the jev mode doc's line 3, with a posture note in the
recommendations mode doc. `tools/jev-guide.mjs` walks key → vendor skill → first request: a bash or zsh `SHELL` gets a
no-echo line that appends the export to `~/.bashrc` or `~/.zshrc` (`key.profile` in the envelope), and STEP 3 is the
vendor's request as a `curl` line with its check. Two new suites, `key-line` and `offer`; no router budget moves, and
the tarball file list is unchanged. Contract `docs/ai/specs/kit/jev-guide/` (revision 2, live, S15–S21 bound).

## 2026-09-29 — AD-164 the Jev guide (kit 14.16.0 MINOR; memory 8.1.2, engine 5.10.1 and both bridges unchanged)

**`/agent-workflow-kit jev` is a new read-only mode: the kit recommends Jev (TypeSafe) and walks a user to a first
request.** The new leaf `tools/jev-guide.mjs` prints a fixed, vendor-sourced text (what Jev is, why it pays here, what
it is not, dated sources), three steps (the vendor skill with a presence mark over five skill paths, the key with the
`TYPESAFE_API_KEY` presence boolean, the first use with the vendor's smallest documented request quoted) and three
workflow prompts; `--json`
gives the envelope. It imports a closed named list, opens no connection and never prints the key's value. It is
registered after `tier` in the catalog, the router and the kit README, with one sentence on the skill description;
the `daily` router budget rises 31744 to 32768 B and the tarball pin by the two new files. Contract
`docs/ai/specs/kit/jev-guide/` (revision 1, live, S1–S14 bound).

## 2026-09-29 — AD-163 a possible sandbox-mask leftover withholds the verdict (kit 14.15.1 PATCH; memory 8.1.2, engine 5.10.1 and both bridges unchanged)

**A fenced entry that neither mask rule claims and whose lstat is an empty regular file with no write bit now refuses
the `sandbox-masks` probe, exit 1, instead of being called a real path.** While one sandboxed command runs, a second
one sees its masks in exactly that shape, and kit 14.15.0 then offered to clear a working block. The refusal names
every stale-real entry first, then each possible leftover with its three readings; the advisor records a skip.
Within one `probeSandboxMasks` call the derivation and the fence check share one lstat answer per work-tree path, and
`--apply --clear` never judges the fence. The four existing suites now share one fixture module; the new cells live in their
own suite. Contract `docs/ai/specs/kit/review-domain/sandbox-masks.md` (revision 2, S23/S24 bound).

## 2026-09-28 — AD-162 sandbox masks judged by the mount table (kit 14.15.0 MINOR; memory 8.1.2, engine 5.10.1 and both bridges unchanged)

**An untracked path that `/proc/self/mountinfo` shows as a foreign mount target is now a sandbox mask, beside the
device, FIFO and socket classes.** The new read-only module `tools/mount-masks.mjs` parses the table and follows parent
ids to tell a foreign mount from a self bind; `sandbox-masks.mjs` uses one test for its derivation and for the check of
fenced entries, so the probe no longer calls a fenced bind-mount mask a real path and the advisor no longer offers to
clear a working block. Off Linux the mount signal is not read and the probe says so; on Linux an unreadable or
malformed table refuses the probe. The review fingerprint keeps the device class, so the advisor item turns
`attention` when a managed block lacks a mount-only mask. Contract `docs/ai/specs/kit/review-domain/sandbox-masks.md`
(new, live).

## 2026-09-27 — AD-161 the agents writer refuses a symlinked project root (kit 14.14.1 PATCH, engine 5.10.1 PATCH; memory 8.1.2 and both bridges unchanged)

**`cheap-agents.mjs` given a project root that is a symlink — `<link>`, `<link>/` or `<link>/.` — stops with
`CHEAP_AGENTS_SYMLINK`, exit 1, before it reads anything under the root, in a dry-run and an apply alike.** An
`--apply` there used to write through the link, or, with a hand-edited executor, leave `.claude/agents/` half placed. The check is the first step of
`preflightCheapAgents` and `writeCheapAgents`; every other root keeps its 14.14.0 answer. The engine's planning-canon
suite (not shipped) now matches the one retry sentence clause by clause, so a weakened sentence goes red; engine 5.10.1
ships no other change, bumped because the publish workflow refuses a changed folder at an unchanged version. Contract
`docs/ai/specs/kit/executor-vehicle.md` (revision 2, S8 bound).

## 2026-09-27 — AD-160 the Recommendations screen names the gap to the reference profile (kit 14.14.0 MINOR; memory 8.1.2, engine 5.10.0 and both bridges unchanged)

**The Recommendations screen shows the steps of the full flow the kit checks that a project has not taken and not
declined, each with its preview command or a stated skip.** `tools/profile-gaps.mjs` exports the verdict-and-decline judgement the upgrade's `tier` step
kept private, and both that offer and the new read-only module `tools/profile-gap-screen.mjs` call it.
`recommendations.mjs` gains its last probe and one `optional` `profile-gap` item per gap, the entry's own preview
line as the apply; a step the kit cannot judge is a stated skip. The mode doc gains the two-step consent note, and
bootstrap's step 11 now renders the Recommendations section before the footer. The shared fixture runs all six
stories as landed. Story S6, the last, of the epic `CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract
`docs/ai/specs/kit/tier/gap-screen/` (new).

## 2026-09-26 — AD-159 the session rules become canon the consumer reads (kit 14.13.0 MINOR, memory 8.1.2 PATCH, engine 5.10.0 MINOR; both bridges unchanged)

**A kit user's agent closes each session with two blocks for the user, and a project without a queue is offered
one.** The rules template's Communication region gains the bullet `Two blocks for the user` and its Story sessions
region the sentence on one task per carrier session, in the kit and memory copies alike; the outgoing texts become
priors, so the upgrade's `lens` step refreshes an unedited region without an ask. The handover template gains a
`## For the user` section, judged by the new read-only `tools/session-close-check.mjs`, and the changelog template a
`**For the user:**` line. The `tier` registry gains `session-close-rules`, which only reports, and
`named-queue-row-seed`, which the `tier` step previews and, on its one yes, seeds `docs/plans/queue.md` create-only
from the kit's seed; the engine's
queue canon names the seed. Story S5 of the epic `CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract
`docs/ai/specs/kit/tier/session-rules/` (new).

## 2026-09-25 — AD-158 the kit's own checkers get a declare verb the upgrade offers (kit 14.12.0 MINOR, memory 8.1.1 PATCH; engine 5.9.1 and both bridges unchanged)

**The kit's own checkers can be declared as gates of a project on the upgrade's one yes.** The new
`tools/checker-gates.mjs` previews `control-bytes`, `plan-shape`, `spec-check` and `spec-coverage`, each offered only
where its checker runs by design, and on `--apply` adds the offered entries to `docs/ai/gates.json`: existing entries
kept in value and order, placed as `gates-init` places them, validated, written atomically. The `tier` step's
registry gains `checker-gates-declared`, so the upgrade shows the verb's lines before its one ask; no new upgrade
item and no lineage change. `checkerClaimTool` learns an argument tail in its three copies, memory's among them. The
documents stop telling a user to declare `control-bytes` or `doc-parity` by hand. Story S4 of the epic
`CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract `docs/ai/specs/kit/tier/checker-gates/` (new).

## 2026-09-24 — AD-157 lineage step 4.0.0 offers the full flow in the upgrade (kit 14.11.0 MINOR, memory 8.1.0 MINOR, engine 5.9.1 PATCH; both bridges unchanged)

**An upgraded project is offered the epic and task settings and the epic store in one preview, and a no is
remembered.** The deployment-lineage head moves from `3.0.0` to `4.0.0` in every copy, so every project takes the
upgrade route once more. Its step 3 gains the item `tier`: `tools/tier-preview.mjs` prints one line per profile gap
the kit's registry detects, writes on a yes only the absent epic and task settings (each resolved to what this
environment can run, or to solo with the reason, with set-recipe's `_README` refresh) and `docs/ai/epics/.gitkeep`,
and on a no records the decline in `docs/ai/profile-declines.json` against the shipped lineage. A setting already
declared is never changed. The kit ships the note `migrations/4.0.0-full-flow-offer.md`; memory's `LINEAGE_HEAD`
moves with it; the engine's CHANGELOG preamble names the head. Story S3 of the epic
`CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract `docs/ai/specs/kit/tier/tier-offer/` (new).

## 2026-09-23 — AD-156 every place a user first looks names the tier and the guide (kit 14.10.0 MINOR; engine 5.9.0, memory 8.0.2 and both bridges unchanged)

**A kit user meets the epic, story and task tier without running the help.** The skill's description, a read-only
row of the kit README's command table, a paragraph after step 3 of the root README's start section, a fixed welcome-mat
line printed after the help line in every bootstrap and upgrade report footer, a read-only entry of the bootstrap's optional block and a bullet
of the install's `Next —` lines each carry `epic, story and task` and `/agent-workflow-kit tier` on one line. The
welcome-mat line is not a rung, so a user with no backend sees it too; the rungs are unchanged. The walk fixture
checks each installed surface in both of its states and the root README once, from the repository, each region cut
by asserted anchors, with no router budget raised. Story S4 of the epic `KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`, its
last; contract
`docs/ai/specs/kit/tier/tier-discovery.md` (new).

## 2026-09-22 — AD-155 one read-only guide states the tier and names the next step of the walk (kit 14.9.0 MINOR; engine 5.9.0, memory 8.0.2 and both bridges unchanged)

**`/agent-workflow-kit tier` says what an epic, a story and a task are, and what to do next.** The new read-only
guide `tools/tier-guide.mjs` prints a fixed text — the three levels, the five story sessions, both templates by their
installed paths with every key explained — and then, per epic and per story in hand, the stage (E1 to E5, S1 to S8)
and the ordered steps left, each tool step with a command that runs as printed from the project root. An unreadable
plan, a second plan for one story or a refused brief is printed as a state with its reader, file and cause; exit 0 when
anything rendered, 1 outside a git work tree, 2 usage; `--json` carries the same facts. The mode `tier`, one catalog
entry and the `SKILL.md` header make it reachable; `readPlanEntries` moves into `tools/plan-files.mjs`; every tool
step of the walk fixture but its designed refusal cells is a line the guide printed. Story S3 of the epic `KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`; contract
`docs/ai/specs/kit/tier/tier-guide/` (new).

## 2026-09-21 — AD-154 the kit ships an epic template and a task-brief template (kit 14.8.0 MINOR; engine 5.9.0, memory 8.0.2 and both bridges unchanged)

**A first epic and a first task brief can start from a file.** The kit's skill home now carries
`references/authoring/EPIC_TEMPLATE.md` and `references/authoring/TASK_TEMPLATE.md`: the shape of each and a closed
list of `{{KEY}}` placeholders, eleven for the epic and thirteen for the brief, with no guidance prose. With every
placeholder replaced by a value its checker admits and no other byte changed, the epic, placed at
`docs/ai/epics/<EPIC_ID>.md`, passes `epic-shape-cli --check`, and the brief, placed beside a plan carrying the same
Story line and the named row with a checkpoint minted, is stamped by `task-brief stamp` and passes
`task-brief check`; a copy left unedited is refused. The directory sits outside `references/templates/`, so neither
file is deployed into a project, and nothing points at them until a later story's guide. The repository walk fixture
now renders its epic and brief from the installed templates and pins their bytes; its ground helpers move to
`test/tier-walk-harness.test.mjs`. Story S2 of the epic
`KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`; contract `docs/ai/specs/kit/tier/tier-templates.md` (new).

## 2026-09-21 — AD-153 an epic closes in a project with no queue file, every task-brief refusal says what failed, and the missing-section offer runs as printed (kit 14.7.0 MINOR; engine 5.9.0, memory 8.0.2 and both bridges unchanged)

**A project outside this repo can walk one epic, one story and one task to the end, solo.** `epic-shape-cli --close`
now accepts when `docs/plans/queue.md` is proven absent, since a file never written holds no row; a symlink or a
directory at that path, a failed read, or an answer the read does not name still refuses `queue-read`, naming what it
found. Every `task-brief` refusal is one line, `<name>: <detail>`, with a non-empty detail: `shape` names the rule and
the place, `checkpoint-stale` its cause and remedy, and a reason from outside the tool's own names and the three the
checkpoint hands up (`stem`, `sequence`, `no-checkpoint`) prints under the one new name `environment`. The upgrade
reconcile's missing-section note carries the real `rules-insert.mjs` command with the project root, each path one
POSIX shell word, instead of `<kit>` and `<project>` placeholders; a target other than `docs/ai/agent_rules.md` gets
the absent-section line alone. A new repository fixture, `test/tier-walk-e2e.test.mjs`, installs the kit into a
throwaway home and walks the three tiers from a bare and a seeded project. Story S1 of the epic
`KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`; contract `docs/ai/specs/kit/tier-walk.md` (new) with revisions of `epic-shape`
(2), `checkpoint` (5) and `rules-regions` (3).

## 2026-09-20 — AD-152 the story-sessions section has one source and the kit can insert a missing template section (kit 14.6.0 MINOR + memory 8.0.2 PATCH; engine 5.9.0 and both bridges unchanged)

**A section the upgrade could only ask for is now a command.** Both rules templates gain `### 2.7. Story sessions` —
one source, byte-identical twins — saying a story runs as five sessions, each ending at its own review checkpoint.
The new `tools/rules-insert.mjs` inserts a template-owned section a project's `docs/ai/agent_rules.md` does not have,
previewing by default and writing once, atomically, on `--apply`; a section you already have keeps your wording, and
every state it cannot act on names itself and leaves your file byte-for-byte unchanged — target bytes that do not
survive a UTF-8 round trip among them, since the tool reads the file as bytes and proves it can give them back
before it writes, so nothing outside the inserted section is ever rewritten. The upgrade reconcile now judges the
story-sessions section too, and judges it BEFORE the engine-backed lens section, so a missing engine can no longer
hide that verdict; both template-owned absent-section notes carry the preview command, and `--apply` follows an
explicit yes.
Internally the region table, extraction rule and insert judgement move to `tools/rules-regions.mjs` (pure over text),
`tools/lens-region.mjs` shrinks from 393 lines to 271 with every export kept, and `tools/profile-gaps.mjs` holds the
gap registry the Recommendations screen will render. Story S2 of the epic `CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`;
contract `docs/ai/specs/kit/rules-regions/` (revision 2).

## 2026-09-18 — AD-151 an upgrade delivers its migration notes and blocks through two tools, and `init` prunes an existing kit home to the package (kit 14.5.0 MINOR; engine 5.9.0, memory 8.0.1 and both bridges unchanged)

**The upgrade now does what it already promised.** `tools/migration-notes.mjs` tells a project exactly which migration
notes its stamp selects, by path and headline; `tools/migration-blocks.mjs` places the Communication language and
Attribution blocks into `AGENTS.md` from the kit's own template, preview first and one atomic write on `--apply`; and
`init` removes from an existing kit home each file in the kit's folders that the package does not carry, one line
each, so a returning user no longer keeps files older packages left. Before writing anything, `init` refuses an
existing folder that is neither empty nor a kit home. The kit also ships `references/reference-profile.json`, the
named profile `full-flow` the rest of the epic delivers; a repository fixture upgrades an older home once and checks
it. Story S1 of the epic
`CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract `docs/ai/specs/kit/upgrade-delivery/` (revision 1).

## 2026-09-18 — cleanup after the two splits (kit 14.4.3 PATCH; engine 5.9.0, memory 8.0.1 and both bridges unchanged)

**Six small review findings from the review-state and core-evidence splits are fixed; the kit behaves as in 14.4.2.**
`references/modes/commit-guard.md` now names `core-evidence-tree.mjs` as the home of the fingerprint argv, which the
`core-evidence.mjs` facade re-exports. The rest is a misnamed test block, a module entry moved back under the comment
that describes it, dashes in comments and a few whitespace slips.

## 2026-09-17 — AD-150 `core-evidence.mjs` becomes a facade over six leaves (kit 14.4.2 PATCH; engine 5.9.0, memory 8.0.1 and both bridges unchanged)

**The core-evidence writer is split, with no change in what it does.** The 1251-line `tools/core-evidence.mjs` is now
a 143-line facade over six library modules (tree, receipts, store-read, store, red-proof, summary). The facade keeps
its header, its command line and its 49 exported names, so no import site outside the core-evidence suites moves. The
96 existing cases move unchanged: 75 into the module suites, 21 stay in the facade suite; none is added. Story S2 of the epic
`REVIEW-STATE-AND-CORE-EVIDENCE-ARE-MONOLITHS`; contract `docs/ai/specs/kit/core-evidence.md` (revision 1).

## 2026-09-17 — AD-149 `review-state.mjs` becomes a facade over five tested leaves (kit 14.4.1 PATCH; engine 5.9.0, memory 8.0.1 and both bridges unchanged)

**The review-receipt checker is split, with no change in what it does.** The 918-line `tools/review-state.mjs` is now a
218-line facade over five library modules (judge, build, flow, render, await), each with its own suite, plus a layout
suite that pins every exported name to its home and the header to its digest. The facade keeps its 28 exported names,
so no import site outside the leaf suites moves; exit codes, reasons, the `--json` output and the header are unchanged. Story S1 of the epic
`REVIEW-STATE-AND-CORE-EVIDENCE-ARE-MONOLITHS`; contract `docs/ai/specs/kit/review-state.md` (revision 1, all twelve
scenarios bound).

## 2026-09-17 — AD-148 a delegated task engages the held session: `review-state --check` reads a configured `task.execute`, the fold lane follows a resolved one, and `task-brief check` admits a lone suite (kit 14.4.0 MINOR, engine 5.9.0 MINOR; memory 8.0.1 and both bridges unchanged)

**A task set to `delegated` is now gated and advised on its own.** Kit 14.3.0 keyed the held-session gate and the fold
lane only on `plan-execution.execute`. Kit 14.4.0 also reads `task.execute`: the gate arms when either slot is
configured delegated, and the lane renders under `procedures plan-execution` or `procedures task` when a slot that
activity reads resolves to delegated. `task-brief check` now admits a slice whose only file is the co-located test of
its row's path, so a tests-first task can be briefed. Engine 5.9.0's task step 5 states the rule. Under a config
without a delegated `task.execute`, the gate and the lane behave as before, except that
`procedures task --override execute=delegated` now renders the lane when the override resolves to delegated. Contracts `docs/ai/specs/kit/carriers/` revision 7 (S19–S21 bound),
`held-session` revision 4, `checkpoint/` revision 4 (S11 bound).

## 2026-09-16 — AD-147 the activity table gains its tier rows: `epic` (author, review) and `task` (author, execute) are configured, resolved and rendered like every other activity (kit 14.3.0 MINOR, engine 5.8.0 MINOR, memory 8.0.1 PATCH; both bridges unchanged)

**Epics and tasks now have recipe slots.** The kit had an epic file and a task brief, but no slot said who writes an
epic, who reviews it, who writes a task brief or who runs one. Kit 14.3.0 adds the `epic` and `task` rows to the one
activity registry, so `set-recipe`, `procedures`, `recipes`, `status` and the config validator accept them with no
second list; `procedures epic` renders a shorthand agy review in plan mode over the rendered epic brief. Engine 5.8.0 adds the
two canon sections the kit reads, and scopes a task's `--dispatch` check to a bridge run. Memory 8.0.1 ships the
seed's six-activity note. A config without the new rows reads as before; an unedited orchestration note or methodology
pointer refreshes on the next kit write, and a customized pointer without the six-activity token gets an upgrade note. Contract `docs/ai/specs/kit/carriers/` revision 6 (S11–S18 bound).

## 2026-09-15 — AD-146 a task thread is measured over its own files: file-disjoint tasks of one checkpoint run as a wave, `return` and `fold` refuse a change no task on the checkpoint claims, and `checkpoint restore --nonce` undoes one task (kit 14.2.0 MINOR, engine 5.7.0 MINOR; memory 8.0.0 and both bridges unchanged)

**Tasks can now run side by side.** Kit 14.1.0 let a delegation thread name its task, but measured it over the whole
tree, so D10's one-dispatch-at-a-time bar still bound every thread. Kit 14.2.0 measures a task thread over the files its
brief lists: `dispatch open --task` refuses a listed path a task may not claim (`task-files-scope`), `return` and
`fold` refuse a changed path no open or folded task thread since the last commit on the same checkpoint lists
(`out-of-files`), `task-brief check` accepts a checkpoint dirtied only in files its open or folded sibling tasks list
since the last commit, and `checkpoint restore <oid> --nonce <n>` undoes one task closed without a fold, leaving the
others untouched. D10 stays a bar for untasked threads and becomes a
mechanism for task threads. Engine 5.7.0's planning and procedures canons name the wave. Untasked threads measure and
restore exactly as before. Close every task thread before upgrading from 14.1.0. Contract
`docs/ai/specs/kit/task-thread/` is live (S1–S11 bound).

## 2026-09-15 — AD-145 a dispatch names its task: `dispatch open --task` records the brief and its files, the ledger refuses overlapping and mixed task threads, and the held session is kept per task instead of per commit (kit 14.1.0 MINOR; engine 5.6.0, memory 8.0.0 and both bridges unchanged)

**A held session now belongs to a task.** Until 14.0.0 the held-session judge kept one held session per commit, so a
planned fresh session for the next task read as a forbidden substitution. Kit 14.1.0 lets a delegation thread name the
task it carries out: `dispatch open --checkpoint <oid> --task <brief>` records the brief and the files it lists, the
ledger refuses a task thread whose files overlap another live task's (`files-overlap`) and a mix of task and untasked
threads (`mixed-open`) at append time, and each task's threads form their own chain with their own held session —
in the judge, in `review-state`'s `held sessions: <k> chain(s)` line, in `commit-guard` and in the fold lane. A ledger
with no task thread reads, renders and gates exactly as before. Parallel task threads are not part of this release: a
task thread is still measured over the whole tree, so D10's one-dispatch-at-a-time bar still binds; scoping a thread to
its files is the next story. Draft contract `docs/ai/specs/kit/task-thread/` (S1–S4 and S6 bound).

## 2026-09-14 — AD-143 the placed executor's body follows `docs/ai/vehicles.json`: re-derived by the agents writer and an eighth config ensure instead of preserved, and the one retry on the fallback becomes canon (kit 14.0.0 MAJOR · engine 5.6.0 MINOR; memory 8.0.0 and both bridges unchanged)

**13.3.0 gave the executor vehicle a model setting; 14.0.0 makes the placed vehicle follow it.** The body of
`.claude/agents/executor.md` is now derived from `docs/ai/vehicles.json` — the bundled template with its `model:` and
`effort:` lines replaced by the setting, the same substitution the review lenses use — and a placed file that differs
is rewritten, not preserved: by `cheap-agents --apply` (`re-derived`, through the contained atomic write) and by the
upgrade run's new eighth config ensure, `executor`, fifth after `vehicles` (`not-placed` / `already-current` /
`re-derived`, one new cause `vehicle-settings-unreadable`). That withdrawal of the never-clobber rule for the executor
is the kit's MAJOR: a model set by hand-editing the placed file is replaced; set it in the settings file. An unreadable
setting makes the vehicle `unusable` with a reason naming the file, stops the agents writer by name, and turns the
advisor's agents offer into a stated skip. The engine's planning canon states the one retry of a quota-refused slice
on the setting's `fallback`, from the task's checkpoint, as a recorded dispatch — a second refusal stops the story —
and its orchestration canon says the writer re-derives the executor. Contract `docs/ai/specs/kit/executor-vehicle.md`
(live, S1–S7 bound).

## 2026-09-13 — AD-142 the executor vehicle's model becomes a project setting: `docs/ai/vehicles.json` beside the other two, read through one three-state table, seeded by a seventh config ensure (kit 13.3.0 MINOR; engine 5.5.0, memory 8.0.0 and both bridges unchanged)

**The placed executor vehicle carried one model hard-wired in its template, and when that model's quota ran out the
slice died with it.** Kit 13.3.0 ships the first story of the epic that ends that: `tools/vehicle-settings.mjs`
reads `docs/ai/vehicles.json` — an optional `_README`, then exactly one `executor` section of `model`, `effort` and
`fallback` (bare tokens, the fallback differing from the model) — through `readVehicles`, which never throws (lstat
first; ENOENT alone is absent; a directory, a symlink, a bad node kind, a read or parse error and a malformed body
are unreadable with a reason naming the file and, for a malformed body, the offending key), and `loadVehicles`, which raises `fail(1)` on
unreadable; `resolveExecutor` turns a reader answer into `{ posture, reason }` — the file's values, the one frozen
default (`opus` / `high` / `sonnet`), or no posture at all for a broken file. The config ensure gains its seventh
op, `vehicles`, fourth after `autonomy`, seeding the file create-only from the shipped `vehicles.json` and never
reading a present one; `upgrade.md` counts seven ensures and `bootstrap.md` four seeded configs. The second story
derives the placed executor's body from the setting and retries a refused slice on the fallback. The story ran as
the tier's pilot: ten tasks, twenty delegated threads on one held session, all first pass; six plan-council rounds;
fold threads after the diff council's rounds. Contract `docs/ai/specs/kit/vehicle-settings.md` (live, S1–S5 bound).

## 2026-09-12 — AD-141 the task tier lands: a checkpoint is minted, ordered, verified, restored and pruned by the kit, and a brief is bound to the newest one (kit 13.2.0 MINOR · engine 5.5.0 MINOR; memory 8.0.0 and both bridges unchanged)

**Since 13.1.0 the ledger could measure against a checkpoint tree the orchestrator had to compute by hand; now the
kit mints it and everything a task needs around it.** Kit 13.2.0 ships three tools: `checkpoint.mjs` mints a tree
snapshot of a plan's sequence over the 13.1.0 scope through its own temporary index (`docs/ai/` deliverables in, the
brief under `docs/plans/` out, absent and directory leaves as deletions), keeps it under
`refs/agent-workflow/checkpoints/<stem>/<n>` (contiguous from 0, never two equal trees in a row), verifies a tree
CLEAN or DIRTY with both oids, and prunes the sequence unless a ledger thread is still open on one of its trees;
`checkpoint-restore.mjs` restores a tree in three ordered, idempotent, proven steps — materialize, extras, proof —
behind five refusals judged before the first write (a non-tree, a target outside the scope or under a `.git` segment
or a gitlink or a tree no sequence carries, an unreadable ledger, an open thread on the held set, a type conflict in
either direction), removing no directory it did not empty and following no link; `task-brief.mjs` judges a closed
brief grammar, stamps the one binding block (plan and reads digests, the newest checkpoint, HEAD) and refuses every
stale state by one name, `--dispatch` proving the attempt's header names the brief and its current digest. `TASK-`
is a scratch name. Engine 5.5.0 adds the canon section `## The task`. Contract:
`docs/ai/specs/kit/checkpoint/` (live, revision 2, ten scenarios bound); epic story S5 in flight until Cleanup lands
it. The git seam the mint and the restore share is its own leaf, `checkpoint-core.mjs`, since the release gate found
the two importing each other. Executed under the maintainer's ruling that a story's tests are written in a separate session from its code:
seven test rows landed red by four delegated threads on one held session, all first pass; the three modules by three
more threads on the same session; the diff council's three majors folded red-first on that session; 311 of 311 green after the release-gate fold.

## 2026-09-11 — AD-140 the delegation ledger learns a base, and the second task of a story stops opening DIRTY (kit 13.1.0 MINOR · engine 5.4.0, memory 8.0.0 and both bridges unchanged)

**Every ledger measurement was HEAD-relative, so a second task opened over the first task's diff was metric-blind by
construction.** Kit 13.1.0's dispatch record carries an optional `baseline: { kind, treeOid }` (schema stays 1; a
pre-field record reads as head), `open --checkpoint <oid>` records a resolvable tree as the base, and the thread's
clean probe, three fingerprints, returned diff and object enumeration are computed against it over a positive,
index-independent snapshot scope (the new IO leaf `dispatch-baseline.mjs`: its own temporary index, forced-add blobs,
never the real index, never a ref; a head base delegates to `core-evidence` byte for byte; the scope is materialised
by a state table over the lstat class and base membership, an excluded base path is never touched, and a live path in
an ancestor/descendant relation with one is undecidable rather than measured). A checkpoint thread holds the
delegate's session exactly as a dirty one does, its substitution closes only by its own ledger `degrade` (which
withdraws the expectation), and `fold` refuses a substituted checkpoint thread by that thread's own verdict over the
inputs `review-state` uses. Contracts: `docs/ai/specs/kit/dispatch-baseline/` (live, revision 1) beside
`held-session` revision 3; epic story S4 in flight until Cleanup lands it. Executed as eighteen delegated threads on
one held session (four slices, nine folds, five retries after a degrade); the story measured its own motivation —
fifteen of its seventeen returns were `dirty-baseline`. The diff council read the staged tree round after round until
one round returned zero majors from every member: codex and the lens raised the majors that shaped the leaf — the
excluded-base-path domain, a directory standing where a base file stood, and the reverse of
that conflict subtracted to an undecidable measurement — every one folded red-first, every false sentence in the
shipped text fixed, every real minor a queue row. The CI unit-test job and the publish workflow both run the kit's
subdirectory suites now. Eight queue rows record the debt, beside one practice row the later rounds motivated.

## 2026-09-11 — AD-139 a plan proves its own ground, and the S3 plan is the first consumer of the rule it ships (kit 13.0.0 MAJOR · engine 5.4.0 MINOR · memory 8.0.0 and both bridges unchanged)

**The bar "a plan stays inside its story's claims" was prose; it is now a rung that runs before every dispatch.** Kit
13.0.0's `plan-shape` reads a plan's `Story: S<N> of <ID>` line and judges every concrete row path against the claims
of every not-landed story of every open epic under `docs/ai/epics/` other than its own — an `owns` overlap refuses, a `shared` overlap
needs a transitive `depends-on` edge inside the plan's own epic, and a storied plan's in-scope path that no own claim
covers refuses; the rule is STRUCTURAL, so `--check`, `--verify` and the `--in-flight` gate agree, and a storyless
plan stays legal (judged as today plus the collision half). Facts read the store once through the epic sweep's no-follow door, and a store nobody could read
refuses every judged plan rather than reading as "owns nothing". Three leaves carry the shared ground — the claim
relation both tiers import, the store's two doors, the story rules — with no import cycle and no claim primitive
written twice; the epic checker's findings stay byte for byte; the tarball moves 301 → 304. Two spellings walked around a
claim in review (`./x`, then `x/`, the second confirmed live), so the containment rule became ONE positive predicate
over path segments instead of an exclusion list — and that is why the kit bump is MAJOR: a trailing or doubled slash
or a `.` segment in a plan's row or anchor path now refuses `containment` where 12.4.0 accepted it, so a consumer's
declared `--in-flight` gate can turn red with no edit of theirs (the refusal names the row and the rule; the story
relation is the second such break for a consumer already on the epic tier; the class AD-117 and AD-133 called
MAJOR); the pin path's exemption to `duplicate-path` (several `modify` rows
whose own path is the pin) landed with its binding rule and once-per-path totals. Engine 5.4.0's planning canon
names the story line and runs the verify arm first in Cleanup, with a slug grep that skips the git dir. Contract:
`docs/ai/specs/kit/plan-shape-ownership.md` (live, revision 1) beside `plan-review-loop` revision 9; epic story S3
in flight until Cleanup lands it. Executed as six delegated threads on one held session (four slices, two folds); the
diff council folded by consult on that session and on the copy, and the release tree carries its own receipts (the
commit guard admits no other); six debt rows queued.

## 2026-09-10 — AD-138 the epic tier gets its checker, and this repo's own epic is its first consumer (kit 12.4.0 MINOR · engine 5.3.0 MINOR · memory 8.0.0 and both bridges unchanged)

**An altitude bar kept by memory became a tool, and it judged its own author's epic first.** The epic this family works
under was settled after a six-round design consult of 63 findings, none at concept altitude after round two, because the
brief had no bar; within a day the file itself had drifted below it. Kit 12.4.0 ships `epic-shape-cli.mjs`: `--check`
judges a capped concept file — seven frontmatter keys, seven sections in one order, sixty lines frozen, one Queue line,
at most one dated result line, no stored plan path — by ONE altitude predicate (a code fence, a backtick span, a
path-with-line citation) and ONE claim relation over the story ledger (owns × owns overlap refuses, a shared pair needs a
dependency edge inside an epic and is reported across epics, a co-located test is covered by its source), with a sibling
sweep over the store's direct entries through the no-follow door; `--review-brief` renders the deterministic brief whose
guard holds a review at concept altitude; `--fold` folds the findings that come back by the same predicate and names what
it discarded; `--close` lands the epic only under four conditions and rewrites one byte range of one file. Four modules
under the 400-line cap and four suites bind S1–S16 with every changed line covered; the tarball moves 297 → 301. The
engine's planning canon gains `## The epic`. Contract: `docs/ai/specs/kit/epic-shape/` (live, revision 1), epic story
S2 in flight until Cleanup lands it.

Repo-only: the epic `EPICS-STORIES-TASKS-AS-THE-UNIT-OF-WORK` is rewritten to the contract in 58 of its 60 lines — S1
landed, S2 owning the four modules and the epic file, S6 sharing it behind its dependency edge, every claim a path —
and its check line is a declared gate before `coverage-check`.

## 2026-09-10 — AD-137 the purge archive is a tool, and this repo's queue is purged to canon (kit 12.3.0 MINOR · engine 5.2.0 MINOR · memory 8.0.0 and both bridges unchanged)

**A prose obligation kept by hand became a checked rung, and it ran on its own author first.** The canon has demanded
that a purge archive the deleted text where the queue is gitignored; eight dated hand-written archives were the whole
proof, and the backlog had grown to 257 rows / 7020 lines under a gate title that logged every cap raise. Kit 12.3.0
ships `queue-purge-cli.mjs`: `snapshot` writes a section's bytes whole plus a row index under two sha256 seals, framed
by recorded lengths and appended whole or not at all; `--check` reads the archive whole and refuses on exactly six
causes, the removal question asked of `queue-audit`'s own exported predicate `authorisesRemoval(klass)` over the class
the block froze. The sibling's revision 6 exports that predicate and a document-wide `range` parse; its spec became a
folder at its line cap; no deployed gate line changes its verdict. The engine's queue canon names the rung as runnable.
Contract: `docs/ai/specs/kit/queue-purge/` (live, S1–S18 bound), epic story S1 done.

Repo-only, the tool's first live run: the backlog was keyed (8 doubled ids renamed, 120 keyless rows keyed, 8
ambiguous rows settled, no line added or deleted), snapshotted (257 rows, 655095 section bytes), trimmed by bucket in
five delegated slices with every id byte-identical and one terminal row deleted, and checked (accept) at 256 rows /
1717 lines; eight rows the release's own review filed after the check took the count to 264, every row within ten
lines, the gate line at `--max-rows 264 --max-row-lines 10` with no ratchet log.

## 2026-09-09 — AD-136 the agy pin moves to Gemini 3.8 Flash (High) (kit 12.2.0 MINOR · agy bridge 5.7.0 MINOR · engine 5.1.0, memory 8.0.0 and codex bridge 3.8.0 unchanged)

**A pin move on the AD-095 pattern, riding the kit as AD-135's codex move did.** `agy models` on the installed CLI
(1.1.28, 2026-09-09) lists `Gemini 3.8 Flash (Low|Medium|High)` above the 3.7 rows; the maintainer ruled the default
moves. Both agy wrappers now pin `Gemini 3.8 Flash (High)`, the review wrapper's frontier set carries it beside
`Gemini 3.7 Flash (High)` (which stays advisory-silent for a host that pins it), every catalog table gains the three
3.8 rows and every default-binding test — the bridge's, the kit's posture-parity pair and the status-line tail — moves
with the pin, in the canon and in the byte-equal kit mirror. No row is removed and no catalog reader is built: the probe
stays the hand-check lane. The same probe no longer lists the 3.5 Flash family the tables still call served; that is a
queued row, not this release.

## 2026-09-05 — AD-134 a queue row carries a plain name, and `now` shows where the work stands from the evidence (kit 12.1.0 MINOR · engine 5.1.0 MINOR · codex bridge 3.8.0 MINOR · memory 8.0.0 and agy bridge unchanged)

**Two plans, one series, one train.** The maintainer called a status answer unusable twice, both times because the
artifact carried only machine names and the facts behind it were composed by hand. Plan 1 (repo-only, `da196b9`) gives
every backlog row a plain NAME with a judge that refuses a slug, an id restated or a run of status words — advisory until a
gate line adds `--require-names` — and carries each row's line-numbered heading lineage as a field; 165 of this repo's 247
work-carrying backlog rows were renamed with no class cell moved. Plan 2 ships `/agent-workflow-kit now`: four read-only blocks (NOW · STEPS ·
QUEUE · CAMPAIGN) over the readers the kit already has, where a ledger row's status is a function of its (path, verb) pair
and the evidence at the path — the path fact, ONE cached staged diff plus the working state, ONE cached `check-ignore` —
and the plan's own checkbox or marker is printed as a CLAIM beside that status, never as one. A clean, present `modify`
row renders `unjudged` naming the missing fact (a git-excluded path, or the base-motion reader this family lacks), never
`landed`; the queue folds by heading path and prints names, calling position priority only under `## Pending / backlog`;
the command writes nothing, proved by a `.git` content hash under `GIT_OPTIONAL_LOCKS=0`. The engine's queue canon names
the opt-in rung. Contract: `docs/ai/specs/kit/now.md` (live, S1–S10 bound).

**Riding the same train — the codex pin moves (AD-135, codex bridge 3.8.0 MINOR).** Both codex wrappers pin `gpt-6-astra`
at effort `high`, the maintainer's posture rather than the catalog's maximum: the guard stays a pin-integrity guard and
refuses `xhigh` exactly as it refuses `low`, and every shipped sentence that said "max effort" says "the pinned effort".
The Fast tier stays a per-host knob (AD-043) whose copy now carries the catalog's own words for gpt-6-astra ("2x speed,
increased usage"); the sol-era speed and credit-rate figures are retired. The kit bundles the bridge, so the bump rides
kit 12.1.0.

## 2026-09-03 — AD-133 a spec guarantee is an invariant, never an open list (memory 8.0.0 MAJOR · engine 5.0.0 MAJOR · kit 12.0.0 MAJOR · bridges unchanged)

**One reader rule, two procedure sentences, a store revised by its code.** `feedback-triage.md` shipped a guarantee as
a list of three git states and the first live record met a fourth. The reader that defines "well-formed" now refuses
the class at the CLAUSE (a check verb + an enumeration + no closure in the same clause), the lists frozen only after a
probe over the live store: the `, … or` and ` · ` forms kept, `, … and` (36 hits — a closed statement refuses as
readily as an open list) and comma-only (38 hits, every one the kept forms do not already catch a false positive) dropped, `never` removed from the closures (it had immunised
the raising clause). Twenty refused clauses in nine project specs take closing forms written from the code's own
partition — two closures a reviewer proposed verbatim were false of `robustness-brief.mjs` and were rewritten from its
exit sites. Plan-authoring's review brief now walks around every check bullet; plan-execution's fold rule sends a
second case against one check to the replacement invariant; the consult line and the lens vehicle carry both. Measured
on itself: four plan rounds (codex revise 7 → 9, then the crossover stop; agy SHIP every round; the lens 1B+5M → 2B+7M
→ 2B+1M → 0B+0M), the code landed by ONE held codex session in three accounted dispatches with the red-proofs
re-minted by the orchestrator, the delegate's unnamed terseness compression of the procedures canon caught at
self-review and restored where a sentence had no other home.

## 2026-09-03 — AD-132 a field report is triaged through a rendered procedure over a checked record (kit 11.2.0 MINOR · engine 4.7.0 MINOR · memory 7.2.1 PATCH · bridges unchanged)

**A fourth activity, not a skill.** Three consumer field reports were triaged ad hoc; the family's
measured adoption pattern is a rendered procedure plus a record shape a checker can refuse. The kit
gains `feedback-triage` (one `review` slot, no autonomy block), the engine's canon gains its six
steps and Definition of Done, and the record `docs/plans/FEEDBACK-<date>-<slug>.md` has one grammar
(version 1) that `feedback-record-cli --check` proves on the WORKING TREE at the stamped HEAD — every
anchor read no-follow and capped, realpath-contained, and positively tracked: a lexical top-relative
`:(literal)` pathspec must be listed `H` by `ls-files`, clean by `status`, or the anchor refuses by
name (`.git/config`, an untracked file, a symlinked parent, a concealing index bit, a modified file).
`--excerpts` writes the verbatim anchor lines as the agy review's facts under the scratch-destination
guard and a stated budget; `--rows` renders the skeleton queue rows and the ratchet line; the
procedures advisor renders the record-bound review lines per roster member. The seed note states
the defaults honestly instead of seeding a slot (memory's twin follows). Measured on itself: seven
accounted dispatches on ONE held codex session; five diff rounds with the lens beside both bridges —
codex 6M → 3M → 1M → 1M → ship, agy SHIP every round, the lens 1M → 0M; every fold consulted with its
raiser, two consults corrected a proposed test; the maintainer's ruling at round 4 ("no majors means
done, real minors are debt") sent six real minors and nits to the queue.

## 2026-09-02 — AD-131 the bootstrap offers enforcement on every project and the advisor closes the loop (kit 11.1.0 MINOR · memory 7.2.0 MINOR · engine 4.6.0 unchanged · bridges unchanged)

**The first delegated feature under the five rungs, and the series' acceptance metric measured.**
Bootstrap steps 8–9 and the memory substrate decided the enforcement scripts + hook by the step-1
recon; a Python, Go or Rust project was denied the caps gate, the archivers and the hook, and
`upgrade` then reported `skipped-no-node-evidence` on the tree the bootstrap left bare. Now the
offer rides every project, preview-first, keyed on the kit's own node-evidence contract (rev 2: the
bootstrap seeds on `package-json` OR `deployed-node-scripts` OR the fact that the agent host runs the
kit; the only skip condition is that the agent host cannot run them; the committer-node residual is
stated); the Recommendations advisor gains ONE optional `enforcement` item — the exact bootstrap
tail as a shell-quoted `HAND-APPLY` line over a clean `scripts/` destination; silence on Node
evidence or with no `docs/ai`, a stated skip naming the offending path in every other state — and
the commit-guard skip carries its own remedy instead of "run upgrade
first"; a declined offer leaves no false claim anywhere in the family (one conditional per site, one pin
table). The deployed scripts' basename fallback is pinned, no script changed. Measured on itself:
eight delegated dispatches on ONE held session; diff council round 1 codex 0 blockers + 3 majors,
agy 0, lens 0 + 2 majors; CLEAN at round 4 against the 13-round baseline; three fold-induced
findings, every one caught by a test or gate before any receipt attested it.

## 2026-09-02 — AD-130 the per-fold walk is a record, the cap is a refusal, the fingerprint argv has one home (kit 11.0.0 MAJOR · engine 4.6.0 MINOR · codex bridge 3.7.0 · agy bridge 5.6.0 · memory 7.1.2 unchanged)

**The last two rungs of the first-pass-quality series, and the two fingerprint classes plan 1 measured
RED.** Rung 4: "does the tag cover the row" is the generator's second mode (`robustness-brief
--coverage`, bounded literal occurrence in the row file's bytes — the first run over this plan named
an errno the executor would otherwise never have been briefed on) and the adversarial walk a fold
owes is a RECORD (`internal-attestation --walk`) that `round-open` refuses without for every round
after the first. Rung 5: the cap is the round table's OWN signal (`cap reached` / `crossover`), past
which `round-open` refuses unless every blocking item of the latest round is covered by a disposition
at digest equality; `--dispose queued` carries a `--claim` fold-scope accepts and a bound proof, so a
finding with no proven narrow fix is never queued; a lost manifest is a recorded `custody-lost`
disposition, never an exemption. The fingerprint argv has ONE home in `core-evidence.mjs` and carries
`--no-textconv --ignore-submodules=none`, mirrored into both wrappers' bash twins and proven on real
git — Issue-023 and Issue-024 close, `commit-guard`'s content-free lane narrows to a backstop. The
MAJOR: the fingerprint domain moves on textconv / submodule repositories, `--dispose queued` changes
its operands, `round-open` refuses where a justification used to lift, and every post-rung record
form reads under kit >= 11 only — the kit's CHANGELOG carries the BREAKING block and the minimum
bridge versions. Measured on itself: the plan's fourteen delegated dispatches rode ONE held session
(AD-127) and the diff council converged in three rounds — the crossover at round 2, every survivor a
fixable bug folded once, the attestation round ship-class from every member. Memory is unchanged.

## 2026-08-31 — AD-126 + AD-127 the release is one run with one approval, and a fold on delegated code rides the delegate's held session (kit 10.6.0 · engine 4.5.0 MINOR · memory 7.1.2 unchanged)

**Two decisions since 10.5.0, one of them driving this very release.** AD-126 (`2682492`, repo-only
scripts): a family release is ONE run under ONE approval — `scripts/release/release-run.mjs` drives
eight receipted stages (`commit`, `preflight-remote`, `push`, `smoke-candidate`, `cross-version-gate`,
`live`, `verify`, `smoke-init`) from a `--plan` render that IS the approval text and ends with the
fingerprint the run then requires, resumes
at a failed stage from its receipt, and reads npm `@latest` through an isolated `npm view` so no stage
needs the sandbox off. This entry's release is the first one it drives. AD-127 (`300e01f`, the bumps
here): **the delegate that wrote the code is the one who folds the review into it.** Thirteen
diff-review rounds of hand-made folds on the previous feature, with the executor's session id on
disk the whole time, measured the defect; the answer is a kit mechanism, not a rule to remember. The held session is a
value read from the delegation ledger the kit already mints (`held-session.mjs`, the pure judge;
`dispatch-store-read.mjs`, the ledger's read half); `review-state` names it and `--check` refuses a
substitution, so the commit guard inherits it; the advisor renders the fold command `codex-exec
--resume <held id> --nonce <nonce> <fold-brief>` with the id populated; the engine's `procedures.md`
step 5 states the sentence. Proven on itself: seven folds of the feature's own review rode the held
session. Memory and both bridges are unchanged.

**Hotfix the same day (repo-only release tooling):** `npm-view.mjs` passed ONE empty file as both
`--userconfig` and `--globalconfig`, and npm 12 exits 1 before any request ("double-loading config …
as global, previously loaded as user") — so the run's own post-publish verify failed although the
publish had succeeded, and verify + smoke ran by hand. Two distinct empty configs now, pinned by an
offline real-npm test (the `scripts` size record grows by that pin: "npm-view hotfix: two distinct
empty configs (npm 12 refuses one path as both user and global config) and the real-npm offline pin").

## 2026-08-28 — AD-125 the plan-review loop's measured costs are rungs, values and receipt fields (kit 10.5.0 · engine 4.4.0 MINOR · memory 7.1.2 PATCH · codex bridge 3.6.0 · agy bridge 5.5.0)

**Five hours of review, taken apart into checkers and fields.** A plan is refused by SHAPE before its
first review (`plan-shape-cli --check`: the row cap, red-first order, the pin row, budgets, anchors) and
closed by `--verify`; the readers sweep opens self-review and the advisor renders it; consult-before-fold
is a procedure step, not a memory; `plan-authoring` distinguishes the draft carrier from the fold
carrier; every review receipt carries its duration and its blocking count, and a plan or diff receipt
its artifact path, so the
kit's round table (`review-rounds-cli --artifact <plan>`) computes `converged` and `crossover` from
the receipts and the advisor prints that command populated with the plan in flight; `agy-review
plan|diff` forbid the file read themselves. Four plans, each landed as one reviewed commit: plan 1 the
checker (4 rounds: the cap of 2, one round on the cap fold, one narrow round), plan 2 the procedure and
the fold slot (4 rounds: the cap of 2, one narrow round after the cap fold, one round paid for a test
rename), plan 3 the receipt fields and the round table (3 rounds, 4 red-proofs), plan 4 the render and
the release. The next feature of comparable size is the acceptance measure: a spec and a plan in
≤2 rounds each, zero shape findings, zero reader blockers, receipted durations.

## 2026-08-27 — AD-124 who does what is a project setting (kit 10.4.0 · engine 4.3.0 MINOR · memory 7.1.1 PATCH)

**The carrier of a step is a setting, not a memory.** `docs/ai/orchestration.json` now says who
authors a plan, who executes a ledger row and who carries a routine chore — the orchestrator, a bridge,
or a full-tool frontier subagent — with a project default per slot and a per-run override that never
touches the file. The kit ships the executor vehicle beside its four read-only ones, surveys it as a
readiness fact, renders the dispatch form per slot and raises an attention item when a configured
subagent has no usable vehicle; the engine canon names the fifth recipe and the third activity.
Plan 1: two plan-review rounds and twelve diff-review rounds across both configured review
backends, 28 findings folded. Plan 2: three diff-review rounds, 18 findings folded, then an attestation round.

## 2026-08-27 — AD-123 a deployed project is never in an unnamed spec-adoption state (kit 10.3.0 · engine 4.2.0 · memory 7.1.0, all MINOR)

**Two lines stopped being false about the tree they described.** A Bash-only consumer's `upgrade`
printed `specs: skipped-no-node — no package.json at the project root` beside its own deployed Node
scripts, and its advisor said `flow optimal` over a project with no spec store at all. The kit now
PROVES Node — a root `package.json` OR any kit-seeded `scripts/*.mjs` — and the skip that remains
(`skipped-no-node-evidence`) names every probe it checked; a probe it cannot read fails closed
(`node-evidence-unverifiable`) instead of skipping. The advisor's new `spec-adoption` item renders
the seed on an absent store and the decline while a store holds no live contract (both optional —
the layer is opt-in), a stated skip over a store it cannot read, silenced only by a recorded decline (`ack-write --lane spec-adoption`); `status`
prints one `specs` line in every state. The ack store's guarded no-follow read became ONE leaf both
surfaces import.

**The canon names the state instead of licensing the zero.** Engine 4.2.0's Spec-first lens,
`planning.md` and `specs.md` say a ZERO cites `not adopted` / `adopting` / `nothing spec-covered
touched` and is never a licence; the outgoing lens body joins the priors so deployed rules refresh.
Memory 7.1.0's template carries the same words, plus the §2.5 bullet the kit's upgrade doc now enforces
too: a skip line that contradicts the observed tree is a FINDING, never pasted as neutral.

Refused from the brief, with reason: a mechanical refusal of a bare zero once the store exists — no
plan-shape checker exists and the citation has no literal grammar; queued with its entry condition.
Two plan-review rounds and two diff-review rounds converged; every fold was confirmed on the finding's
own axis before it landed.

## 2026-08-26 — AD-122 a review can no longer pass a change it called broken (kit 10.2.0 · antigravity-cli-bridge 5.4.0, both MINOR)

**The receipt stops lying.** A consumer's council round recorded a clean `SHIP WITH NITS` receipt
while the same review body listed a correctness bug and a security violation under `### Blocking`:
the wrapper parsed the verdict line and nothing anywhere read the section its own prompt mandates.
A ship-class verdict beside a numbered Blocking item is now a verdict-body contradiction and takes
the existing failed-review arm — exit 4, NO receipt, both halves named, re-run the review — in the
fresh, fed and continuation lanes alike. The verdict is never rewritten and never downgraded.

Bounded on purpose: the predicate binds the mandated shape, not comprehension; `REWORK` is never
refused; an absent Blocking section is not a contradiction; and exactly one section is judged, so a
repeated heading can never suppress a receipt the first one did not. The codex twin is unchanged —
its contract carries no machine-checkable findings section.

Written to a contract before the code, under the AD-121 ruling, and the bridge's 3224-line test
suite was split while the guard went in: a shared harness file, the wrapper suite at 2893 lines with
its 213 arms green, and a 109-line topic suite carrying the eight scenarios.

## 2026-08-26 — AD-121 no work without a specification (kit 10.1.0 · engine 4.1.0, both MINOR)

**A contract stops being a suggestion.** A shipped tool that no LIVE contract under `docs/ai/specs/`
claims is now a REFUSAL, enforced by `spec-coverage --check` and declared as a gate. Each contract's
own `## Module` list IS the coverage map, so coverage is never declared twice. Measured at adoption
in this repo: **122 tool modules, 14 governed by a contract.**

The other 108 are recorded as debt — and the debt is DERIVED, not stored: `adopted` is the set
measured once and never rewritten, `settled` names the paths whose contract has since been written,
and what is owed is the difference. There is no list a hand can edit into a lie; the one editable
claim, "this was paid", is checked against the contracts on every run. Storing the debt directly was
the first design and a review killed it: nothing obliged anyone to use the safe write path.

The scope file is validated before use (a census of zero REFUSES — a gate that passes because it
looked at nothing is not a pass), exclusions are path-component boundaries, and `draft` / `retired`
contracts cover nothing. Also in this release: `spec-check` counts a scenario marker as a whole
ordinal, so a store reaching ten scenarios no longer refuses a correct binding.

**Engine 4.1.0** carries the other half: `references/planning.md` gains `## The queue` — the backlog
NAMES work and never holds the analysis of it, a terminal row is deleted in the same change that
mints its closing artifact, and where the queue is gitignored the deleted text goes to a purge
archive first. The canon names the runnable checker instead of promising the discipline in prose,
which had been measured failing at 62 dead rows.

## 2026-08-26 — AD-119 a symlinked docs file gets named instead of skipped (kit 10.0.0 · memory 7.0.0, both MAJOR)

**A gate that skips silently is a gate that lies.** The docs cap-validator kept a walk entry only
when `entry.isFile()` — FALSE for a symlink, as is `isDirectory()` — so a symlinked `*.md` under
`docs/ai` fell through both arms and left the walk entirely: no cap check, no missing-frontmatter
error, no navigator row, and not counted in the report's own file total either. Probed live, a tree
with one real over-cap doc and two symlinks reported `1 files inspected  —  1 error(s)`, which is
what turns a gap into a false report. Such a link, and one resolving to a directory, is now a NAMED
error row that is never read.

MAJOR on both because a docs tree that was green can now go RED with no edit of its own. Two scopes,
the second wider than the first: a symlinked docs FILE produces an error row, and `--check-index`
now runs the navigator's containment guard BEFORE it reads — so on a chain the walk can traverse, a
symlink at the project root, `docs`, `docs/ai` or `docs/ai/index.md` exits 2 where the mode used
to compare and pass. That is the guard `--write-index` and `--ensure-index` already ran. A chain the
walk cannot traverse at all still ends the run as it always did, before any guard — unchanged here.

It bites only once the new bytes reach a project's `scripts/`: a fresh bootstrap, a
`migrate-adr-store` refresh, the `specs` ensure's prior-matched lane, or a hand copy — an ordinary
install does not overwrite a deployed `check-docs-size.mjs`. The gate names the path and which case
it is; the remedy is to replace it with a real file or a real directory, whichever it stands for, or
move it out of `docs/ai`. For a symlink on the navigator's own chain, regeneration is itself refused,
so `--write-index` cannot clear the gate — only replacing the link can. Package changelogs carry the
per-package detail, including what this deliberately does NOT move.

## 2026-08-25 — AD-118 a rolling archive stamps a cap it can honour (kit 9.0.0 · memory 6.0.0, both MAJOR)

**The archiver emitted files its own gate refuses.** Each tier's frontmatter `maxLines` was a
LITERAL in the builder that wrote it — WARM 3500, COLD 1500, META 300 — which is a promise about a
corpus nobody has seen yet. When a tier outgrew its number the run produced an over-cap file, the
repair was a hand edit, and the next run stamped the literal straight back over the repair. This
repository was carrying two such workarounds when the work opened: a hand-raised `maxLines: 1800`
on a COLD month against 1750 live lines, and a changelog that could only be rotated with
`--warm-days=21`. Both are gone. `capFor({tier, count})` stamps the tier floor while the file fits
under it, the file's OWN line count once it does not, and REFUSES past a ceiling — in the default
run, `--dry-run` and `--check` alike, which required every cap-bearing output to be built before the
mode branch rather than on the write path. The ceiling is 2x the floor, fixed and never measured
from a corpus, because the refusal rides a standing `--check` gate: a ceiling derived from whatever
happened to be on disk would brick every commit the day the corpus grew past it.

MAJOR on both because a shipped CLI gains a non-zero exit and refuses input it previously accepted.
It bites when the new bytes actually reach a project's `scripts/` — a fresh bootstrap, a
`migrate-adr-store` refresh, or a hand copy; installing the packages does not overwrite an existing
deployed archiver, and delivery to existing deployments stays a filed row rather than part of this
release. Once the bytes land, a deployment whose archive has already outgrown a ceiling turns red
with no edit of its own, and META's floor rises 300 → 1500. The kit's own half is the companion
seed: `archive-caps.mjs` is imported by `archive-changelog.mjs` alone, so the migration's flat seed
list — correct for the one runtime dependency it held — became a way to write a file with no
importer, and an entry can now name the importer it rides.

Four review rounds over the diff, and each of the first three paid. `capFor` returned `undefined`
instead of refusing for an inherited key like `toString`. A gate the plan never anticipated went red
because a new import by a refreshed archiver reopened the exact hole the companion seed closes. And
the per-tier remedy text, added in one round, was found in the next to be advising a file layout the
archiver cannot read back — following the COLD remedy would have dropped those files out of the
corpus, so both COLD and META now state their sharding as not implemented and say why.

## 2026-08-25 — AD-117 the scenario floor and the five canon answers (kit 8.0.0 · memory 5.0.0 · engine 4.0.0, all MAJOR)

**A `kind: spec` document could pin NOTHING and pass everything.** `checkOutOfScope` enforced a
minimum; `checkScenarios` enforced none — so an empty `## Scenarios` section satisfied the reader,
both `spec-check` lanes and the gate row alike. Measured cost, from writing the layer's first real
specs one slice earlier: three stub specs would have cleared every mechanical check and delivered
nothing. The reader now carries one new frozen rule, `scenarios-empty`, in table position between
`scenario-path` and `out-of-scope`. `*(empty)*` is deliberately not an escape there — written under
`## Scenarios` it still refuses as `scenario-line` — because the grammar already has the honest form
for a scenario no test pins yet, `- S<N> <name> :: unbound`, and that form accepts on every status.
The asymmetry with `## Out of scope` is the whole point: an empty exclusion list is a claim, an empty
scenario list is an absence. Nothing that exists refuses — the corpus, the live store and the shipped
templates were all measured before the floor shipped.

MAJOR on all three because the same refusal reaches each package by a different road: the reader
refuses a document it accepted (memory), the kit ships those bytes so a deployment's spec gate turns
red with no edit of its own (kit), and a spec written to the 3.3.0 canon can be invalid under this
one (engine — the class engine 3.0.0 already called MAJOR). The release also discharges
KIT-SUBTREE-CHANGED-WITHOUT-A-BUMP, the obligation slice 4 left when it wrote 19 binding markers into
the kit subtree and shipped no bump. The reader pair's outgoing 4.7.0 bodies join the known-prior
catalog in the same release, so an unmodified deployment converges instead of stranding as `custom`.

The other four frictions slice 4 recorded are answered IN the canon, at their own points of use, and
four of the five answers are a refusal to add a mechanism: a binding marker is an ORDINARY source
line (no carve-out in the size judge — it counts bytes and must not learn spec vocabulary); there is
no sidecar binding form (retroactive coverage of a published package rides a release train, because
the marker moves that package's subtree); there is no `root` op verb (the store root is the
navigator, judged as the listing parent of its declared child); and the promoting event of a
retroactive draft is PLAN APPROVAL, so `live` lands in the slice that authors the draft — otherwise
the store's first contracts stay permanently provisional by the canon's own wording.

Review: the plan took five councils before approval (23 findings, all folded or withdrawn) and a
sixth NARROW round over the two round-5 folds nothing had re-reviewed. That sixth round paid three
times over, all before a line of code: the sequencing sentence claimed a queue row ordered another
plan first when the row names neither this slice nor a successor; the precondition passed three pairs
to a single `version-sync --expect`, which exits 2 — so the check could never have detected the
release order it existed to detect; and the Cleanup re-pin named two of the three version sites in
the sibling plan. Both backends found the third independently. Execution converged in ONE round —
codex `ship` (gpt-5.6-sol, xhigh, priority), agy `SHIP` 0/0 (Gemini 3.7 Flash (High)) — with a narrow
grounded consult finding no new defect.

## 2026-08-25 — AD-115 `spec-check`, the spec store's structural checker (kit 7.6.0 MINOR)

**The spec store is now judged against what the session SAYS it changed — explicitly, never from
git.** A checker that inferred the change set would attest a post-state nobody declared, and a diff
cannot tell "renamed" from "deleted plus added" at all. So a session states its ops in a frozen
grammar with exactly ONE accepted spelling per document (nothing is normalized away; a path holds at
most one role; the store root is never a target), and the checker judges the closure of those ops —
the targets plus each one's listing parent — on their post-state, their reader verdict, their
per-kind cap, their scenario bindings and the containment of every path they name. A `## Module`
path must now also EXIST with the kind it declares, so a contract can no longer name code that is
not there. `--all` judges
the whole store instead and adds the four questions no document can answer about itself: an unlisted
child (distinct from an orphan), acyclicity, store-wide slug uniqueness and module overlap. Nothing
here re-defines "well-formed": every per-document verdict is relayed from the 7.5.0 reader.

The half worth remembering is what "fail-closed" turned out to mean. Not "safe unless proven to
escape": a path whose realpath does not resolve is never read; containment asks the platform's own
path model, because a textual prefix test reads `/repo\outside` as a child of `/repo` on POSIX; every
listed edge is probed before it may enter the reachability graph, or a phantom target gets marked
reached and launders an orphan into a reached document; and the census admits a closed set — plain
directories and regular `.md` files — and states everything else, because a symlinked directory was
the hole through which an edge resolved to documents nothing had ever observed. A census that
observed nothing keeps its own refusal rather than
collapsing into a usage error. Memory 4.7.0 and engine 3.3.0 unchanged.

Review: a codex (gpt-5.6-sol, xhigh, priority) + agy (Gemini 3.7 Flash (High), single run) council
on the staged tree, **5 rounds and 17 findings, all folded** — codex `revise` four times then `ship`,
agy SHIP from round 1 and clean for its last four. Round 2 overturned round 1's own prescription (a
dual-separator overlap comparison, wrong on POSIX where a backslash is an ordinary filename
character). Two defects were caught by this repo's own gates rather than by either backend: a D-scale
regression when platform-native containment made the pairwise overlap sweep 4.5x too slow at
n=1000 (now an index over an injective pair key, 573 ms against a 1500 ms budget), and a raw NUL byte
an edit put into the module, refused by the tarball guard.

## 2026-08-24 — AD-114 the structure verdict + the reader refresh lane (kit 7.5.0 MINOR, memory 4.7.0 MINOR)

**The ONE reader now hands the coming `spec-check` its structural read, and the reader pair itself
becomes refreshable on deployments.** Slice 2b needs `{scenarios, children, parts, module}` out of a
spec document, and the only module allowed to define "malformed" is the reader — so its verdict
gains an additive, deterministically-extracted `structure` field (shape frozen at plan time,
verbatim targets, null only on the early refusals, `## Links` never extracted, the module a
conjunction). And because the bundled reader bytes move, the reader pair joins the AD-113
known-prior refresh lane in the SAME release — the catalog gains the outgoing 4.6.0..4.6.1 bodies,
`ensure-specs` decouples its pair constants (the alias would have double-surveyed) and admits a
reader refresh through the same one-conjunction discipline, directionally: a custom file withholds
its pair's refreshes and everything downstream (create-only reader seeds stay admitted), nothing
above it. A real 4.6.x deployment now upgrades whole under its real hook instead of stranding as
`custom`. Engine unchanged at 3.3.0.

Review: two execution commits + the release commit, each a codex (gpt-5.6-sol, xhigh, priority) +
agy (Gemini 3.7 Flash (High), single run) council on the staged tree — commit 1 closed in 1 round
(codex ship, zero findings; agy degraded LOUDLY on an unreadable envelope, single-run policy),
commit 2 in 4 rounds and the release commit in 3, each to ship/ship; 12 findings folded.

## 2026-08-24 — AD-113 the spec layer reaches existing deployments (kit 7.4.0 MINOR, memory 4.6.1 PATCH)

**An EXISTING deployment at lineage head `3.0.0` gains the AD-112 layer on an equal-head upgrade,
with no lineage bump.** AD-112 delivered the feature-spec layer to fresh bootstraps only; the brief's
delivery invariant (D1) says a new deployed `scripts/` file ships create-only BEFORE any refresh of a
file that imports it. One measured fact shaped the slice: the kit's bundled navigator generator
collapses `docs/ai/specs/` into one counted row while the project's pre-commit hook runs its DEPLOYED
`check-docs-size.mjs` — a store root seeded behind an older checker renders row by row and reds
`--check-index` on the next commit. Hence the two rules this release ships:

- **A deployed script is refreshed only when its bytes are a body a release shipped.** The kit's
  append-only `script-priors` catalog (sha256 of every checker/test body since memory 4.0.0,
  verbatim fixtures held equal both ways, a literal immutable prefix pin) classifies a deployed
  `check-docs-size.mjs` as `current` · `prior` · `custom`; a custom body is preserved verbatim and
  said so, and no other deployed script is refreshed.
- **The store root is seeded ONLY behind a checker pair proven current after the run.** The sixth
  `specs` ensure surveys four scripts and the store root before writing, admits each write through
  ONE conjunction, re-proves a lost create-only race, composes every line from the fate of its
  write, and relays one token (`seeded` > `refreshed` > `customized-preserved` > `already-present`).
  The closed vocabulary gains `refreshed` / `would-refresh`; engine unchanged at 3.3.0.
- **The memory standalone upgrade is the twin with NO catalog:** seed the reader pair if missing,
  seed the store root only when BOTH deployed pairs are regular files byte-equal to the bundle, else
  report the composition root's upgrade as the refresh lane with no store root written.

Review: three execution commits, each a codex (gpt-5.6-sol, xhigh, priority) + agy (Gemini 3.7 Flash
(High), single run) council on the staged tree — 2 + 2 + 4 rounds to ship/ship, 9 findings folded;
one agy degrade recorded (unreadable envelope), loudly, per single-run policy.

## 2026-08-23 — AD-112 the feature-spec layer (memory 4.6.0 + engine 3.3.0 + kit 7.3.0, all MINOR)

**A deployed project gains per-feature contracts with a mandatory Out of scope.** The family had no
durable layer between the whole-project `technical_specification.md` and the plan that dies at
Cleanup; a feature's boundary lived in tests and memory, and scope creep was the measured pain. The
maintainer ordered an adapted spec layer shipped into the family at once, under six binding
constraints (no 1:1 copy; hidden mode from day one with no new machinery; Out of scope as the core
value; spec as an architecture discipline; thousands of specs as a designed scale; order, not chaos).
The design brief settled ten decisions over four council rounds; slice 1a lands the layer and its
fresh-bootstrap delivery.

- **One frozen schema, one reader, one definition of well-formed.** The engine canon
  `references/specs.md` and a repo-only corpus (81 fixtures: 9 accept cases covering every kind, 33
  refuse-rule folders) freeze the schema; the deployed, import-free, text-only reader
  `scripts/spec-schema.mjs` enforces it with exactly one rule id per defect (33 rules), and the
  navigator collapse reads through it today so the slice-2 checker can read through the SAME module.
  Review subtracted the one attempt to model markdown code inside the reader — two fold-induced
  majors in one subarea meant the grammar shrank (a fence refuses) instead of growing a parser.
- **A counted navigator row, visible refusals, a release-gating budget.** The ADR-only collapse in
  the checker became a GROUPS loop; `specs/` is ONE row with live counts; a file the reader refuses
  keeps its own visible row and its schema refusal is advisory (the substrate's own frontmatter and
  cap errors stay blocking, as for every `docs/ai` file). 1000 specs in a 30-per-folder tree: 843 ms for both hook runs against a
  1500 ms budget.
- **Plans bind to specs without a new checkpoint.** Governing specs are plural and per slice, Out of
  scope composes per slice, a draft or revision is a ledger row present at review — the existing
  approval confirms plan and contract atomically. The lens gains `Spec-first`; both `agent_rules.md`
  templates and `AGENTS.md` carry it.
- **Delivery.** Fresh bootstrap only (memory standalone + kit fallback, each E2E-pinned with
  `SPEC_TEMPLATE.md` excluded by NAME and the store root present; the memory E2E runs the real hook
  over a seeded spec). Existing deployments are slice 1b.

Review: three execution commits, each a codex (gpt-5.6-sol, xhigh, priority) + agy (Gemini 3.7
Flash (High), single run) council on the staged tree — 5 + 1 + 4 rounds to ship/ship; 16 findings
folded and two more answered by subtracting a surface, at the originating bridge's call.

## 2026-08-23 — AD-111 a placed file joins the hidden-mode registry in the same change that places it (kit 7.2.0 + engine 3.2.0 MINOR, memory 4.5.4 PATCH)

**The bug was shipped by the release that created the file.** kit 7.0.0 added the MCP registration
writer; `.mcp.json` never entered the hidden-mode footprint registry, so a hidden deployment that
registered the typed channel left it visible to `git status`. The omission had even been *recorded*
as forced — but the recorded reason was about the worktrees consumer, and hidden mode's loss was
written down nowhere. This repository had quietly grown a hand-written exclude line outside the
managed fence to compensate.

Kit seats the path and gives worktrees their own predicate: one frozen never-provisioned set at three
sites (copy set, containment sweep, cleanup ownership) plus a pre-mutation `--include` refusal, and a
settings strip that rewrites only an untracked copy whose bytes are still byte-identical to MAIN (or
to its rebased form) beside a launcher proven absent — every other state keeps its tokens on purpose.
Measured, not assumed:
without the ownership guard, `cleanup` removed a satellite's own registration and exited 0.

Engine adds the canon clause the cycle earned — a guard is admitted by a conjunction of PROVEN facts,
never by a list of exclusions, and the state table is written before the code. Three review rounds
each found one more unenumerated state in one function; every miss failed open. Memory ships the
re-rendered template.

## 2026-08-22 — AD-110 a finding names the invariant its fix enforces, and the fold channel gets a checker (engine 3.1.0 + kit 7.1.0 MINOR, memory 4.5.3 PATCH)

**Memory ships too, and the reason it does is worth recording, because the plan said it would not.**
The engine's contract is that a lens wording change is an **engine-only release**: a deployed
`agent_rules.md` region converges from the live engine read on the next kit touch, so no other
package needs to move for a DEPLOYMENT to be correct. That reasoning was carried into this release
and it was wrong about one thing — it is a statement about deployments, not about PACKAGES. This
package's own bundled template is a shipped artifact, and the publish workflow refuses to no-op a
package whose subtree changed without a version bump: the existing tag still points at exactly the
bytes on npm, and it is the CHANGED subtree that no longer matches them, so a no-op would leave that
change unversioned and unpublished. The live dispatch is what said so, by name,
after engine 3.1.0 had already published — the review had raised exactly this and it was rebutted on
the lens mechanism, which was true and beside the point. Memory 4.5.3 carries the re-rendered
template and nothing else.


A review round produces findings, and until now nothing said which of them the phase owes. Measured
on this repository: 8 rounds where the declared scope closed at round 2, and 15 in the 7.0.0 cycle —
each one re-deciding, per finding and from scratch, whether it belonged to the work in hand.

The rule is one sentence with three arms. Every finding NAMES the invariant its fix would enforce,
BEFORE the edit, and where that invariant already lives decides the arm: already an acceptance
criterion of the phase, fold it here; it would have to be ADDED, ship the narrow fix for the found
site now and queue ONLY the generalization; no correct narrow fix, it is blocking and the phase does
not close. What makes the arms checkable rather than rhetorical is the second half: the acceptance
criteria ARE the `- ` bullets under a plan's `## Verification`, and they are the whole list — so
`fold-scope` can refuse a claim whose reference does not resolve, and refuse a deferral whose queue
row is absent, closed, ambiguous, self-contradictory, or short of one of its five fields.

The slice is deliberately ADVISORY: nothing records that the checker ran. Binding it to a receipt a
gate reads is the next slice, and saying so is the point — a mechanism that cannot yet prove it ran
should not be described as if it could.

Its own execution is the first evidence either way. Eight council rounds on this diff, 22 findings
folded, two rebutted with a live probe, and exactly ONE deferred — as a five-field queue row the
shipped checker itself accepts. The second bar (a repeat in one subarea routes to SUBTRACTION) fired
twice against this change's own code: a hand-rolled markdown grammar was deleted in favour of the
block model the archivers already read through, and a pattern asking two questions at once was split
so it asks one.

## 2026-08-22 — AD-108 the typed channel reaches a deployed project, and a veto check is subtracted after it worked (kit 7.0.0 — MAJOR for an `uninstall` outcome that stopped lying; every other member measured unchanged)

The kit's stdio MCP server shipped in 6.0.0 and no project could see it — a client sees a
project-scoped server only once the project declares it. `/agent-workflow-kit mcp` is that
declaration: the `agent-workflow` entry in `.mcp.json` plus the enable key and two derived allow
rules in `.claude/settings.json`, preview-first, with the exact entry on screen before consent.

The decision worth keeping is the one that removed working code. A `disabledMcpjsonServers` check
was built during review and generated seven findings across three rounds, because honouring that
veto means reading it from every settings scope the client merges and each scope has its own masked,
symlinked, malformed and unreadable states in which a hidden deny still yields a confident answer.
It was **subtracted** and the limit stated by name instead. The same review generalised `uninstall`'s
containment from one named directory to the whole parent chain, and gave an interrupted teardown a
typed outcome that distinguishes a refusal proven pre-mutation from a possibly-partial failure.

**That last change is what makes this a MAJOR.** An interrupted teardown used to return
`{ applied: true }` — a run that had not finished, reported as one that had — and now refuses with a
typed INCOMPLETE stop, with no alias and no deprecation window. This package sized exactly that shape
as MAJOR twice before (4.0.0, 5.0.0) and stayed MINOR once (5.6.0) only because that release kept an
alias. Three independent opinions were taken on the bump; the two that said MINOR gave no reasoning,
the one that said MAJOR cited those precedent lines, and the citations were verified before the call.

## 2026-08-21 — AD-104 the plan canon becomes a capped index, and the grounding tool follows it (engine 3.0.0, kit 6.0.0, memory 4.5.2; codex-cli-bridge 3.5.0 and antigravity-cli-bridge 5.3.0 measured unchanged)

One thing rides this train: the planning canon is rewritten, and every surface that quoted it moves
with it. The canon used to say what a plan CONTAINS and never what it may COST. The measurement that
started this: the last plan written to the old shape ran 690 lines, and most of that was free prose
under `## Approach` — a section with a budget of nothing and no check on its content, which review
could only ever ask to extend.

A plan is now an index plus constraints, capped at 100 lines AND 8000 bytes — both, because a line
cap alone is paid off with longer lines. Its centre is a **Module ledger**: one row per path, six
fields, at most 200 bytes, and those rows ARE the steps. The Plan → Phase → Step → Substep numbering
is deleted; rows execute top to bottom, each is one logical commit, and the only phases left are
session boundaries and Cleanup. A wide mechanical change is ONE row with a glob path and an asserted
count, because splitting a sweep into per-file rows costs more prose than the sweep. The ledger ends
with `total: <before> → <after> lines`, since five files under a 400-line cap can each be legal while
the change doubles the codebase — the per-file budget cannot see that, and the total refuses a
"refactor" that grows at plan time rather than at review.

The review rule is the other half. *What gets cut* deletes any line for which a zero-context executor
still picks the right files and verification still catches a wrong result. A line may be ADDED only
by naming the specific wrong execution it prevents AND deleting at least as many lower-value lines —
so "please add more detail" is refused by the document itself.

The headings are LITERAL, and that is a tool contract rather than a style note: kit **6.0.0**'s
`grounding --plan` extracts by exact match, and it now requires exactly the three canon sections it
grounds. A plan written to the old shape STOPs there — not because `## Approach` is present (a
section the canon does not name is simply never sliced) but because `## Goal and boundary` and
`## Module ledger` are absent, and the refusal names the missing heading. The `optional` arm of the
slicer went with the optional heading: a section the canon does not name cannot be sliced, and one
it does name cannot be absent.

**Both engine and kit take a MAJOR, and the family's own precedents are what decided it.** An input
that exited 0 exits 1 now, with no deprecation window and no alias — the shape kit already sized
MAJOR twice (4.0.0, a receipt no longer accepted; 5.0.0, a `--check` that silently passed and now
refuses), and the converse case is on record too: 5.6.0 stayed a MINOR *because* it kept the old
field as an alias. On the engine side, 2.0.0 had already taken a MAJOR for a documents-only canon
rewrite that deleted a vocabulary, and this rewrite deletes two skeleton headings and the whole
Plan → Phase → Step → Substep vocabulary. The sizing was put to both review backends and to a third
independent reader; all three returned MAJOR / MAJOR / PATCH, and memory stays a PATCH because
nothing in it refuses anything it used to accept.

`procedures.md` went from 137 to 87 lines and from 10427 to 5768 bytes, back under `planning.md` as
its own long-standing assertion requires — every restated planning rule cut to a pointer. Those
pointers now name planning sections by heading, because `planning.md` has no numbered sections and
the old `§4/§6/§7/§8/§9` references had been pointing at moved or deleted text. A test checks that
each named anchor is a live heading and that no `§N` pointer survives, which is the guard that would
have caught the dangling numbers before a reader did.

## 2026-08-20 — AD-103 the record vocabulary becomes a facade over five leaves (kit 5.11.2; memory 4.5.1, engine 2.1.0, codex-cli-bridge 3.5.0 and antigravity-cli-bridge 5.3.0 measured unchanged)

One thing rides this train: tranche 3 of the source-size cleanup campaign. `flow-record.mjs` was the
family's most expensive module to read — 795 lines, 13 measured reads — and it was pure form all the
way down, with eleven of its own section rules already marking where it wanted to be cut. It keeps
its path and its 29 export names, all 30 import sites stay exactly as they were, and it becomes a
55-line re-export facade over `flow-vocabulary.mjs` (96), `flow-record-shape.mjs` (283),
`flow-record-identity.mjs` (115), `flow-legality.mjs` (248) and `flow-finding-manifest.mjs` (70).
Nothing on the public surface moved, which is why a split this large is a PATCH.

Tranche 2 proved its conservation by line multiset. A multiset cannot see a reordering, so this one
proves both: per leaf, the normalised line SEQUENCE must equal the concatenation of its declared
source ranges in declared order, and over the union the multiset must equal the pre-split module.
Across the 587 executable lines both differences came back empty — and because a comparator nobody
tested is a claim about a script rather than about the code, it was run three more times: against the
unsplit module alone, with one leaf omitted, and with one line duplicated, so it is shown able to
report equality, loss and excess before its verdict is believed.

The other decision worth carrying forward inverts tranche 2's. There, shared one-liners were copied
into each leaf. Here the five shared names are the record family's grammars — `isHex64`/`HEX64_RE` IS
the 64-hex digest grammar every consumer takes by reference, and `refuse` IS the shape of a refusal —
so they live once, off-surface on the lowest leaf, with the layout suite pinning that set exactly. A
copy would be the only way two of them could ever drift.

The council converged in one round, and the reason is legible: the plan named the leaves, their
source ranges and the line arithmetic before execution wrote a file, so the review had a claim to
check rather than a design to finish. One backend returned a bare `Verdict: ship` with no citation;
a bare verdict weighs nothing against a grounded one, so it was pushed into a narrow advisory consult
on its own session instead of being counted as a second opinion, and came back with six confirmations
each carrying a `file:line`.

## 2026-08-20 — AD-102 the flow store becomes a facade over five leaves, and the direct-run guard fix finally ships (kit 5.11.1, memory 4.5.1; engine 2.1.0, codex-cli-bridge 3.5.0 and antigravity-cli-bridge 5.3.0 measured unchanged)

Two halves ride this train, and only one of them is new work.

The half that is not new is a bug fix that has been finished and deliberately unpublished for a day. A
tool or script invoked through a symlink used to run nothing and exit 0, because the guard deciding
"was I run directly?" compared `import.meta.url` against `process.argv[1]` — false through a symlink,
so the module took its imported-as-a-library path, did no work, and reported success. Five of the
affected sites are declared gates. The sweep converting all 66 sites to a realpath decision was
complete on 2026-08-19, and the series it was produced by then measured its own delegation lane and
came back FAIL against a pre-registered threshold (AD-101). The named fail lane held the commits back,
which was right: a release that publishes work while the measurement funding it says FAIL is a silent
pass in release clothing. What the fail lane never said was that the bug should stay live on every
deployed host. It ships here, on the next regular train, as the plain bug fix it is — and the wave's
verdict stays FAIL as printed, re-measured by nothing.

The new half is the second tranche of the source-size cleanup campaign. `flow-store.mjs` was 827 lines
carrying seven responsibilities behind one path, and 23 measured reads paid for that every time
someone opened it. It keeps its path, its 29 export names and all 22 of its import sites, and becomes a
50-line re-export facade over five leaves with one responsibility each and one-way edges — the pure
chain-state walk, the pure subset budget, the single write door, the adoption mint and the
bookkeeping-delta custody proof. Nothing on the public surface moved, which is why a split this large
is a PATCH.

The interesting part is what makes that claim checkable. A line-multiset conservation check compares
the pre-split module against the union of the five leaves and expects exactly two lines to have gained
a copy; it was then run twice more — against the unsplit module alone, and with one leaf deliberately
omitted — so a comparator that cannot report loss could not pass for one that does. The three owning
suites stay byte-identical and reproduce 169/169. A new layout suite pins the frozen surface, that
every facade name is the SAME binding as its leaf's export, that the facade carries no logic at all,
the size caps, and the one-way import direction including its negative edges. The recorded debt for
`flow-store.mjs` is gone rather than moved: 827 to none.

One process finding is worth carrying out of this release. The plan prescribed
`git diff --quiet BASE..HEAD -- <dir>` to decide which packages bump — and in this harness that call
returned exit 0 on a directory `git diff --stat` proves carries 47 changed files, while
`merge-base --is-ancestor`'s exit 1 surfaced normally in the same batch. Read literally, the probe
would have published the kit at its old version. The measurement moved to `git diff --name-only`,
whose answer is stdout rather than an exit code. A probe that fails OPEN is worse than one that
refuses.

## 2026-08-19 — AD-100 the fan-out half: routing that advises and never gates, a satellite that starts oriented, and a handoff that comes back delivered (kit 5.11.0; memory 4.5.0, engine 2.1.0, codex-cli-bridge 3.5.0 and antigravity-cli-bridge 5.3.0 unchanged)

The delegation series had already shipped what a delegated thread RECORDS — the sub-task contract, the
ledger, the end-to-end dispatch lane. What it had not shipped were the two questions on either side of
that thread, and both were being answered from memory. Before a sub-task: which vehicle should carry
it, and is that vehicle even present on this machine. After one that ran in a worktree satellite:
nothing composed the prompt the satellite starts from, and its handoff back into MAIN was a convention
with no rung at all — nothing read it, nothing delivered what it held, nothing counted what it bought.

`dispatch advise` now answers the first one at the point of use, and prints the same block as a footer
on any form-valid `dispatch check`. The design constraint that shaped it is that it must never be able
to decide: `check`'s exit code and first line are byte-identical whether the advised vehicle is there
or not, and an invalid contract still shows only its first violated field. Capability is read off the
filesystem: the advisor module itself spawns nothing, and the verb's only subprocesses are read-only
git probes for the repository top-level and the delegation store path — never a vehicle, never a
subscription CLI, never anything that writes. Which means the honest answer is sometimes "I do not
know" — so the agent lane distinguishes *missing* from *unanchored* (no repository root resolved, and a file found
here proves nothing against a nested shadow copy) from *probe-error*, rather than reporting all three
as absence. Recorded history comes through the ledger's existing door over a closed state set, and an
absent or unreadable store degrades to a named line while the advice still prints.

The other half is the satellite's round trip. `worktrees prompt <slug>` composes the cold-start prompt
— and `provision` now ends its report with it — carrying the branch, the seeded plan, where the shared
series index lives, that landing runs from MAIN, and that the handoff is the one channel back. Every
value is derived LIVE rather than replayed out of the provision record, because a moved MAIN would
otherwise put a stale runnable command in front of a fresh session; a recorded value that no longer
matches is named beside the live one. Commands are attributed `MAIN $` or `HERE $`, since the landing
command mutates MAIN — exactly what the satellite is forbidden to do — while a dependency-bearing
checkout's install command runs HERE, and an unattributed `$` line read as an instruction to whoever
held the prompt.

`dispatch handoff-return` closes the loop. It delivers every user-owned fragment of the handoff byte
verbatim with its byte lengths, names the MAIN-owned files that content folds into, and only then
proves the window it is measuring: an unchanged HEAD plus a staged tree equal to the recorded
`prepared-tree`, re-attested immediately before either answer. One fact was not enough — a clean
post-commit index reproduces the committed tree — so `land --prepare` now records MAIN's HEAD as well,
and a record from an earlier kit refuses by name. The observation it appends is recorded wholly or not
at all: the numerator is the attested tree's blob bytes, and a deletion, a rename's absent old side, a
symlink, a submodule, a non-UTF-8 path name or a mode-only change each produce a NAMED non-record at
exit 0. A number that silently dropped the deletions half of a landing would be worse than no number.

Riding along, the fix that had to land before any of it could be committed: evidence minted on a clean
tree binds the empty-payload fingerprint, the one value every clean moment of every repository shares,
and the correlation rung had resolved it to nineteen distinct bases and failed closed forever —
blocking every commit through `commit-guard`. The two rungs that had failed closed — the `#65` red
correlation and the `#64` degrade ordering — now step over content-free records and record the step,
and the guard splits its clean-tree lanes by the INDEX instead of the payload: a dirty index means
staged bytes the fingerprint cannot see and refuses with the git configuration named as the recovery,
while a clean one skips the RECEIPT arms and passes, stating plainly that it attests nothing. That
pass is scoped, not blanket — an unreadable evidence store and a flow refusal still stop the commit
there, which is exactly what they are for.

## 2026-08-17 — AD-098 the agy review reads the CLI's own envelope, and the schema half of the opportunity is measured and refused (kit 5.10.0, antigravity-cli-bridge 5.3.0, memory 4.5.0; engine 2.1.0 and codex-cli-bridge 3.5.0 unchanged)

The queued opportunity said structured output would let the review stop parsing prose for its
verdict. Probing the installed CLI inverted that: the envelope is worth adopting, the schema is worth
refusing. `--output-format json` returns one object carrying the model's Markdown verbatim plus a
first-class `conversation_id`, at one turn. `--json-schema` is not a constrained decode at all — the
model answers in prose and the CLI spends a **second** turn asking it to restate that answer in
schema shape. Measured on the same prompt and the same model, schema off vs on: **16,585 vs 33,446
total tokens**, with the structured reason coming back reworded rather than quoted. A schema would
therefore replace a free, deterministic regex with a billed non-deterministic re-read, and add a
failure mode where a run dies between the two turns.

So the envelope was adopted as **transport** and the review contract left prose-shaped. Every
dispatch — single, resume, each turn of a chunked feed — now runs in JSON and the wrapper reads named
fields, while the delivery-proof echo, the section shape, the receipt and the verdict-less arm keep
their exact semantics and their tests. What that bought is the deletion of a guess: the conversation
id used to come from an awk scrape of the CLI's own run log, a format its own comment called "agy's
own to change", with a silent `--continue` fallback when the scrape failed. Both are gone, and the
id's grammar check is kept and applied to the named field.

Reading JSON in bash is a defect farm, so the parse lives in its own small module — which makes Node
a hard requirement for every review. That cost is paid back by the other half of the work: a
**pre-spend capability door** that probes what `agy --help` actually declares, checks Node, and
refuses before a single subscription turn is spent, naming the capability that is missing and what
its absence would have cost. It is a capability probe, not a version floor: the release that
introduced the flag is not measurable from one installed build, and a guessed floor would refuse
working installs.

Riding along, the shipped half of the English-only sweep: the state-block guard now ships **one**
vocabulary and enumerates no other language — a shipped phrase list is a guess about somebody else's
dialogue — with the resulting silence stated in its contract rather than hidden, and the always-loaded
rules template gains the closing state-block rule in the same shape (labels English so a checker can
find the block; values in the project's own language). Engine and the codex bridge were measured
unchanged and hold their published versions.

## 2026-08-15 — AD-096 the always-loaded navigator becomes something every deploy path actually creates (memory 4.4.0, kit 5.9.0; engine 2.1.0 and both bridges unchanged)

Every fresh deployment of this family shipped broken, quietly. The entry point it writes declares
`docs/ai/index.md` **always-loaded**, but that file is generated rather than templated — and no
bootstrap step ever ran the generator. On a Node project the damage was visible immediately in a
strange place: the pre-commit hook failed its own index check on the very first commit. On a project
without Node nothing complained at all; the entry point simply pointed at a file that would never
exist. The kit's fallback bootstrap carried an identical copy of the gap.

The fix is one idempotent finalizer rather than a seed file. `check-docs-size.mjs --ensure-index`
probes, writes only when the navigator is missing or stale, and closes with a single outcome line;
every deploy and upgrade path — the substrate's own, the kit's fallback, and the delegated
hand-off — runs it at its last `docs/ai` mutation. On upgrade it also becomes the fifth
project-configuration ensure, so a deployment that never had a navigator gains one without a lineage
bump, and the authoritative run is the LATE one, after the reconcile that rewrites `docs/ai`
underneath it.

Two things were hardened on the way, both found by review rather than planned. The navigator's write
now refuses a symlink at any level of its path and publishes through a temp-then-rename, with the
containment check ahead of the freshness read — otherwise a symlink whose target happened to hold
current bytes would be reported "already current" over a file the tool refuses to write through. And
an unreadable subtree stopped counting as an empty one: the finalizer refuses rather than publishing
an index missing whatever it could not see.

Alongside, a leak that predates this work: hidden mode's registry named 14 of the scripts a
deployment copies, and the payload is 21 — so seven were left visible in `git status` on projects
that chose to keep the footprint out of git (six that predate this work, plus the one it adds). The
registry is complete, and a test now derives it from the deploy payload so the gap cannot reopen.

## 2026-08-15 — AD-095 the catalog is whatever the installed binary says, and the facts assembler stops needing a shell (kit 5.8.0, antigravity-cli-bridge 5.2.0; memory 4.3.0, engine 2.1.0 and codex-cli-bridge 3.5.0 unchanged)

Gemini 3.7 Flash shipped, and every model surface of the agy bridge was still describing a catalog
captured from CLI v1.0.13 — while the installed binary had moved to 1.1.13. That is not a stale
paragraph: a display string is matched exactly, so the wrong one refuses a dispatch before it
spends anything. The fix is the discipline rather than the edit — every catalog row and default
pin a user can copy was read off `agy models` on the live binary, which is also how a `Gemini 3.6
Flash` family nobody had announced turned up, and how 3.5 Flash was confirmed still served rather
than assumed retired.

`Gemini 3.7 Flash (High)` becomes the default for both bridge roles and joins the review wrapper's
frontier set — the maintainer's explicit call, because council-review models are a line that only
moves deliberately. The catalog lists each served tier as its own copy-pasteable row. And the
reference stops overclaiming: 1.1.13 adds structured output and an effort flag, the wrapper adopts
neither, so the docs say text-default and name the passthrough that rides without validation.

Riding with it, a queued kit fix that had been overdue four times: `grounding.mjs --extra
<text|@file>`. Appending orchestrator facts to an assembled review payload had been a shell append
on the same pipeline step in four consecutive sessions, which is a missing tool input rather than a
lapse of discipline. Extras now merge inside the tool, byte-verbatim, through a fail-closed read
surface — a proven work tree or the system temp surface, never the git dir, read through a
descriptor that a FIFO cannot block and a symlink cannot redirect.

## 2026-08-14 — AD-092 + AD-093 + AD-094 the feedback-hardening series: emitted things are executed, claims are proven, and a shipping kit is gated against the published one (kit 5.7.0, memory 4.3.0; engine 2.1.0, codex-cli-bridge 3.5.0 and antigravity-cli-bridge 5.1.1 unchanged)

Seven items of feedback from one live upgrade session on a deployed TypeScript project, and every
one was the same defect at a different surface: the kit EMITTED something — a shell command, a
status line, a prescribed operation, an optimality verdict — and nothing downstream ever ran it,
proved it, or performed it. The emitted coverage command wrote its lcov to the filesystem root when
its variable was unset, because every test asserted on the string and none executed it. The
read-only refresh told users the tree "may be PARTIALLY updated" without having checked. Upgrade
step 3 prescribed four state-changing writes as prose done slightly differently every session. And
the advisor attested "flow optimal" over a tree whose primary sources its coverage domain could not
even see.

The series answer, shipped as one release: the emitted command refuses by name
(`"${AW_GIT_DIR:?…}"`) and is a fixture the tests EXECUTE; recognition of previously emitted forms
is append-only, so no deployed gate is reclassified by an upgrade; degrade lines bind clause by
clause to what a re-scan proved; the four ensures are one runnable command with a closed outcome
vocabulary; upgrade step 3 is a registry-owned run-list a structure test holds against the doc; the
optimality verdict gained named third outcomes gated on a tracked-tree census, an `lcovProducer`
marker for runners the closed cmd-world cannot name, and a preserved — not upgrade-stopping — path
for a vendored copy of a core check.

And the release lane itself learned the lesson: a kit-carrying dispatch — dry-run included — now
refuses without TWO HEAD-bound receipts. The candidate smoke proves the packed candidate against a
foreign fixture this repo's own suite cannot represent; the new cross-version gate installs the
PUBLISHED kit and asserts the three Issue-016 axes by name (`schema-accept` / `execution` /
`producer-recognition`), with the marker arm decided against `MARKER_AWARE_SINCE = 5.7.0` — from
this release on, the first marker-aware kit version is a constant, not a memory.

## 2026-08-12 — AD-091 the source-size practice: a declared cap, and a record that is debt rather than permission (kit 5.6.0, engine 2.1.0; memory 4.2.0, codex-cli-bridge 3.5.0 and antigravity-cli-bridge 5.1.1 unchanged)

The kit taught module granularity nowhere and enforced it nowhere, and its own tree was the evidence:
of the 194 `.mjs` files under `agent-workflow-kit/tools` and `agent-workflow-memory` measured on
2026-08-10, 112 sat above 300 lines, 70 above 500 and 39 above 800. This release ships the practice
that answers it — and it ships honestly. The goal is MAINTAINABILITY, not context economy: a split
does not by itself demonstrate a lower session-context cost, and that claim stays unavailable until
somebody measures it.

The checker refuses rather than assumes. Scope is DECLARED — your roots, your extensions, your
exclusions — because a default file-type list would silently exempt every language it forgot. With
no config it prints the exact file to author and a template whose placeholders the validator itself
rejects until replaced, so the starting point can never be pasted into a scope that matches nothing
and passes green. An unmerged index, a filename that is not valid UTF-8, an unreadable file, an empty
declared scope: refusals, every one, because a check that cannot judge the tree must not report that
the tree is fine.

What makes it adoptable on a real codebase is that a recorded size is DEBT, not permission. Adopting
records today's oversized files instead of demanding a refactor nobody planned; from then on the
record may not grow without a written reason, may not sit above what the tree measures, and may not
outlive the violation it records. Each declared root carries the same ratchet over its summed lines,
so splitting one big file into six buys no headroom at all. Every ratchet refusal is one you can
serve yourself: a tighten prints the command exactly as it should be pasted, a growth prints it as a
template with the reason placeholder and states the requirement, and on a path that would not survive
quoting nothing is rendered — the parameters and the manual lane are stated instead.

The cap is the backstop; the knowledge is upstream. The plan-authoring and plan-execution renders now
print the declared caps and the reason they exist, and engine canon asks every Step that creates a
file to name that file and its single responsibility — fitting the declared cap **where one is
declared**, and inventing none where it is not. That is where the canon now asks for the layout, on
its own stated rationale: a gate that refuses an oversized file after it is written only pays for a
rewrite.

**Campaign tranche 1, recorded here because the record is the point.** `flow-check.mjs` became a
254-line facade over two pure decision modules and a git-I/O leaf, behaviour and declared gate
command unchanged. The regeneration that followed carries the verbatim reason
**`tranche 1: flow-check split`**, and the exact old → new delta it recorded:

- `agent-workflow-kit/test/package-content.test.mjs`: lines **453 → 467** (raise)
- `agent-workflow-kit/tools/flow-check.mjs`: lines **842 → none**
- `agent-workflow-kit` aggregate: lines **111102 → 111234** (raise)

A split COSTS lines — four module headers where there was one — and the aggregate is what says so out
loud instead of letting the cost hide. That is the whole argument for budgeting the sum as well as
the file. The remaining violators are a declared campaign, one module per tranche, riding regular
release trains.

## 2026-08-11 — AD-090 delegating a sub-task becomes a record (kit 5.5.0, codex-cli-bridge 3.5.0, antigravity-cli-bridge 5.1.1; memory 4.2.0 and engine 2.0.0 unchanged)

The family could delegate work and could not account for it. A task went out, something came back,
and whether the handoff paid for itself was decided from memory — because nothing wrote it down.
This release closes that: a delegated run now claims an identity BEFORE it spends anything, carries a
deadline the ledger owns rather than the process, and comes back through a door that would rather
refuse than record a number it cannot stand behind.

The split follows what each side can prove. The bridge wrapper is dependency-free bash with no path
to the kit, so it mints the one thing it can prove — a receipt beside the ledger, reserved before the
spend and finished at exit, with the delegate's report published first so anything that arrives has a
complete report behind it. The kit absorbs that through its single existing append door and adds no
second rulebook: four new writer verbs assemble records and pass the store's refusals through
verbatim, and a fifth only waits and reads.

`dispatch await` is the piece that changes how a session behaves. It waits for ONE dispatch to
answer, and when the wait ends without one it exits with its own status, names whether the deadline
or your own bound ended it, and states that no writer slot was released. A timed-out wait had always
been the moment a session quietly decided it could move on; now it is a question with a name.

The numbers are deliberately hard to inflate. The two sides of the ratio are different byte
quantities — the numerator sums the image bytes of the returned objects, the denominator is the
framed bundle of the change set's payload and its report — and what binds them is not one buffer but
one observable change set: the same HEAD→index→worktree domain, bracketed by digests that refuse
when drift is detectable. A dirty starting tree makes the result INELIGIBLE by name rather than
counted; a change set the shared fingerprint cannot follow — a binary, a non-regular path, a
submodule — is refused outright at both doors. `aggregate` refuses to compute over an unfinished
thread, an unregistered wave or a recorded refusal-to-delegate. The instrument ships here; measuring
with it is the next plan's job, and the acceptance wave is deliberately still empty.

Each wrapper that stamps a version into a receipt now declares it on one marked line, and every other
`AW_BRIDGE_VERSION=` or `+=` token in a shipped wrapper is refused by the version-sync verifier —
with the forms it deliberately does not model (an array-element setter, a spaced arithmetic
assignment, an eval-constructed name among them) stated rather than implied. agy's wrapper gains only that marker, hence its
PATCH; codex's gains the dispatch identity. Proven live twice against the real CLI before shipping,
including one run that proved the seam and NOT the work and was closed by a recorded degrade rather
than counted.

## 2026-08-09 — AD-089 a check that certifies nothing now says so (kit 5.4.0, memory 4.2.0, codex-cli-bridge 3.4.1; engine 2.0.0 unchanged)

A field report against 5.3.0 turned out to describe something the kit was building itself. Neither
declaration path ever wired a coverage PRODUCER, yet both declared the coverage CHECKER — so a
project could come out of `init` or `upgrade` with a matrix that prints three `PASS`,
`lcov-sha256=none`, `attested=yes`, `status=ok` and exits 0 while certifying nothing at all. The
honest signal was there, on one inner line, and it reached no surface anyone keys on.

Neither kit-owned path adds one any more. `gates-init` withholds the checker, and refuses at write
time on the declaration that actually gets WRITTEN rather than on the offer — the offer-level check
alone still let `--only coverage-check`, a late-arriving producer and a second checker under another
id through. `migrate-gates` — the memory substrate's own upgrade path, which is why memory ships
4.2.0 here — stops adding one, and reports an already-declared inert pair instead of quietly
removing it. A pair declared by hand stays declared, and `--final` acceptance did not move.
Recognising a producer is a closed set of the command forms the kit itself emits, with a positive
path-shaped tail rule, because `… && rm -f <lcov>` runs the suite and then deletes the file.

The withheld verdict now travels. `attested=` binds to the bytes actually consumed and states that a
verdict was ISSUED — pass or fail — so a handshake over uncovered lines still reads `yes` and still
exits 1. A new closed `coverage=` field rides the machine summary line with one value defined for
every run outcome, the `--final` receipt records it, and `core-evidence summary` renders the
qualifier from that record instead of guessing from a hash that only ever said what a receipt binds.
Nothing gained a state: exit codes, `status=`, the receipt enum, `--final` acceptance and the commit
guard are all untouched, so an optional-coverage project never goes red by surprise.

The advisor reports the inert matrix under two causes with two remedies — the one that needs
reordering stays hand-applied, since the fill is append-only. And every runtime claim the autonomy
render makes about a settings key became conditional on the host honouring it. That was the second
half of the report: three surfaces promised the bridge wrappers run outside the sandbox while this
kit's own mode doc records, from live observation, that honouring is runtime-unknowable. Someone
applied the advisor's own item and lost both review backends.

## 2026-08-08 — AD-088 a check must speak where it is built to speak: the two silent checks (kit 5.3.0, codex-cli-bridge 3.4.0; memory 4.1.0 and engine 2.0.0 unchanged)

Two shipped checks stayed quiet at exactly the point they exist to speak — one a GATE that refuses
and blocks a commit, one a WARNING that never changes an exit status — and they were the same
sentence, so they ship together.

The `flow-check` gate demanded a receipt its own run had not written yet: a red final on the
current base cleared only through a LATER completed retry, while `run-gates` appends the final
receipt only after every gate has run. Each `--final` on an unchanged base therefore minted the
next red, no number of rerun-causes converged, and the only way out was a hook bypass. The rung is
now consumer-aware — the same lane split the flow→final comparison already used one arm away — so
inside a real final run a red is answered by a provable in-progress retry, while a standalone check
on a quiet tree still refuses and the commit boundary keeps its strict demand unchanged.

`codex-exec` had a nested-sandbox detector but ran it only when the run FAILED. A delegated run
that survives the failure — degrades to "I cannot check" and exits 0 — spent a paid run and handed
back an ungrounded answer with nothing saying so. Fresh runs and resumes now share one capture
posture, so the resume lane finally has a structured per-item evidence surface: its stderr was
already captured, but the JSON event stream, where a tool call's own failure is visible, went
nowhere. The scan then runs on every completed run under two honest policies — the failed arm keeps
its loose rule, and the successful arm warns only when the scanner recognises the expected per-item
shape, biased toward under-firing on ambiguous or schema-drifted input. The answer still prints
first and the exit status still stays 0: a heuristic scan must never gain the power to refuse real
work.

## 2026-08-07 — AD-087 the ADR rotation stops orphaning inbound anchors (memory 4.1.0; kit 5.2.0 and engine 2.0.0 unchanged)

The decisions rotator moved ADR blocks out of the HOT window while every `decisions.md#ad-NNN…`
link elsewhere in a deployment's `docs/ai/` kept pointing at the vanished heading — and no mode,
`--check` and `--dry-run` included, ever looked. A deployed project measured 114 inbound anchors
exposed to that break and raised its HOT cap twice so the rotation would never run: the feature
protected itself out of use.

Memory 4.1.0 makes the crossing carry its links. Rotate and migrate rewrite the inbound anchors
to the per-record `adr/` files (fragment preserved for HOT links, monolith-form targets computed
relative to each linking file) under a conservation invariant that verifies the whole rewrite
set before the first write, with the cross-file write order pinned so an interrupted run always
re-runs to completion. `--dry-run` prints the rewrite set, `--check` now fails loudly with
`file:line` on any anchor the store no longer resolves, and links inside the ADR corpus itself
refuse pre-write instead of being rewritten. Kit and engine are untouched; the kit's script
mirror rides its next release.

## 2026-08-06 — AD-086 the N+1 flow wave ships whole, and this repo releases under its own armed flow (kit 5.2.0, codex-bridge 3.3.0, agy-bridge 5.1.0)

Everything the flow-orchestration series built after the tolerance release publishes as one wave:
the flow store and its chain identity, the review-round machinery (`round-open`/`round-land`/
`freeze`/`converged` and their caps), the recorded subset-attempt budget under an armed
`--pre-review`, and the final-record flow binding the commit guard now enforces. Two supporting
moves ride the same wave: the receipts reader stops following symlinks (a flagged security fix —
four consumers now refuse loudly instead of reading through), and both review wrappers gain an
additive `--nonce` flag so a dispatch nonce can travel as a plain argument on hosts whose dispatch
policy has no environment-prefix lane; a nonce-less invocation adds no nonce field and mints no
manifest (the `wrapperVersion` field every receipt carries moves with the release).

The release itself is the proof: a permanent hermetic fixture drives the whole pipeline through
the real CLIs, and this repo was ARMED before publishing — the wave's own release cycle ran as the
first live armed flow, its council rounds nonce-bound in the store and its release `--final`
carrying the flow hash the guard checked at the commit. Cross-version safety was proven against
released bytes, not assumptions: the 5.1.0 validator (from a `4b08ace` worktree) accepts a
flow-bearing final, and the new validator accepts a field-less one.

## 2026-07-29 — AD-085 the flow rollout starts with tolerance, not features (kit 5.1.0)

The converged orchestration-flow design will add a `flow` block to the shared
`docs/ai/orchestration.json`. That file is a wire protocol between kit versions: the validator is
strict, so a kit that has never heard of the key fails the whole config load loudly and every gate
on that collaborator's machine goes red. The safe order is therefore fixed before any feature
ships: first a release every collaborator can upgrade to that tolerates the block, only later the
writer that puts one into a config.

Kit 5.1.0 is that release. It accepts a versioned `"flow"` object (numeric `"schema": 1`),
interprets nothing inside it, and changes no behaviour for any existing config. The one thing it
adds beyond tolerance is honesty about what it does NOT do: it carries no version floor against
older readers, and that admission ships as an exported sentence the doc-parity gate pins into the
mode doc, so the wording cannot drift while the gap is real. Enforcement arms with the `set-flow`
writer in a later release; the floor mechanics it will lean on are characterized green now, and
the characterization already caught a `null >= 0` coercion trap the arming check must guard.

## 2026-07-29 — AD-084 the archivers stop reporting green on files they did not understand (memory 4.0.0, kit 5.0.0)

The rolling-window archivers — the changelog, known-issues and decisions rotators every deployed
project runs as gates — used to fail OPEN: a file they parsed nothing from earned a green `OK`.
One real deployment's changelog gate passed 36 consecutive sessions without parsing a single
entry, and this repo's own issues file sat one line under its cap because the drain had never
once recognised a real resolution marker.

Both packages go MAJOR because the fix is a findings-contract change: a `--check` that silently
passed can now refuse — with `file:line`, the offending text, and the remedy in the message. All
three archivers now read through one shared markdown tokenizer (fences, frontmatter, CRLF, loud
unclosed-fence errors), recognise the resolution-marker shapes real files actually use, refuse
recognisable-but-malformed input instead of guessing, and rewrite files verbatim under a
conservation guard — category headings and the closing footer can no longer be carried into an
archive by a rotation. Engine is untouched and byte-identical.

## 2026-07-28 — AD-083 the ADR-store migration finds the projects that could never hear about it (kit 4.5.0, memory 3.2.0)

The one-file-per-ADR migration has worked since AD-051. It could not be *reached* by an entire class
of projects: the old-layout check keyed on a retired archive file being on disk, so a project whose
decisions file never grew big enough to roll one over was reported as having nothing to do — and the
migration tool greeted it as «a fresh new-scheme tree». Its own pre-commit check agreed, printing
«OK — every tier is within its cap» about a layout that no longer exists.

The check now reads the rotation script the project actually deploys, which either knows about the
store or does not. That is a fact about the tree rather than an inference from filenames, and it
deliberately stays silent for the two groups the obvious heuristic would have accused wrongly. The
migration gained the matching arm and, more importantly, can now be re-run to completion after any
interruption — a store folder on its own is no longer mistaken for a finished job. `upgrade` stops
reporting «flow optimal» to a project sitting on the retired layout, through a recommendation whose
runnable half is the preview and never the migration itself.

Memory ships the piece that makes the preview honest: the rotation can now be asked whether seeding
would succeed, running exactly the checks the real write runs and touching nothing.

## 2026-07-28 — AD-082 the guard stops charging you for answers it already has (kit 4.4.0)

For two months a guard rung that DENIES instead of asking looked like the answer to a growing corpus
of avoidable approval prompts. It was designed, reviewed and withdrawn twice, and the reason is worth
recording: a command substitution embeds an arbitrary command **without any separator byte**, so
`node …/repo-search.mjs --pattern-file $(git commit -am wip >out)` slips past every "is this a single
command" test and a refusal there destroys work it never meant to touch. Both review backends found
that independently, in the same round. The guard still never denies.

**What closed the gap instead was the channel nobody had checked.** Every deny design existed for one
reason: a deny is the only hook outcome that reaches the *agent*. An allow is silent, and an ask is
answered by the human whose dialog the agent never sees. `additionalContext` on `PreToolUse` is that
same channel with no refusal — probed live here with a throwaway hook and a distinct marker per
variant, delivered on `allow`, on no decision, and on `ask`. Both residual rungs now carry it, so an
ask names the promptless lane to the agent that composed the command. A host that ignores the field
degrades to silence, which is precisely the old behaviour: the withdrawn mechanisms had to be RIGHT
about a command's bytes, this one only has to be USEFUL.

**Two lanes ship with it**, because the corpus's own evidence is that the shell gets composed when no
single call answers the question: `path-inventory.mjs` (existence, type, size, `wc -l` lines,
one-level listing, small-file contents for N paths in ONE call — and a missing path is a RESULT, not
an error), and `repo-search.mjs --paths-file` (the TARGET half of the out-of-band lane the pattern
half already had). Promptlessness needs a re-run of `velocity --kit-tools`: allow rules are values
already in your settings, and upgrading the kit does not edit them.

Honest ceiling, stated rather than implied: this makes the promptless path the cheapest path. It does
not make a composed shell impossible.

## 2026-07-27 — AD-081 the coverage gate stops certifying evidence that predates your edit (kit 4.3.0)

`coverage-check --check` read whatever LCOV sat at the fixed path and issued a verdict, with nothing
tying that artifact to the tree it judged. Seen live during the AD-080 release in the harmless
direction — an identical failure list and an identical sha after tests were added — and reproduced
hermetically in the dangerous one: attest three lines, append one the suite never ran, and the
checker prints `PASS`. LCOV has no executability signal, so a line that did not exist at suite time
reads as nothing to cover.

The gap was visible inside a single runner: `review-state` failed loudly on its own staleness while
`coverage-check` passed judgment silently, in the same `--final` run.

**Two designs were built and withdrawn** under a stop rule declared to the reviewers before the round
that met it — a stamp sidecar (killed by the runner's own "writes nothing on a plain run" boundary)
and attestation from a dangling start record (both backends independently produced the same
counterexample: a record about a RUN cannot attest an ARTIFACT). What shipped is smaller than either:
`--final` mints a nonce whose one-way commitment over `{nonce, fingerprint, base}` IS the attempt id
it already recorded, and the checker certifies only when it can recompute it. No new artifact, no
schema change, no migration.

Outside that run the checker reports and states `NO VERDICT`; a context describing another tree is a
refusal. Findings are unchanged — uncovered lines still exit 1, listed `file:line` — so this is a
minor release. Deliberately left open and named: the base commit is persisted nowhere, so
`commit-guard` stays fingerprint-only.

## 2026-07-27 — AD-080 a search whose pattern contains `>` no longer has to ask (kit 4.2.0)

4.1.0 established that the guard cannot be narrowed. This release stops sending the search through
the guard instead. The corpus stood at 31 firings, two of them minutes apart during unrelated
research: one a reflexive `2>/dev/null`, one a `>` sitting inside a quoted search pattern.

**The fix turned out to be small, and the fact enabling it had been in the previous session's
handover the whole time**: the residual scan is gated on seeded-core membership, so a command outside
that core never reaches it. A plain kit tool therefore cannot raise the residual ask, whatever bytes
its arguments carry. Two full design-council rounds went to an MCP-server proposal that was not
needed before a reviewing bridge cited the code.

**Shipped: `tools/repo-search.mjs`**, literal search, two lanes — `--pattern` for ordinary patterns,
`--pattern-file` for byte-carrying ones, whose bytes never enter the command string. The tool's
prefix also joins the hook's scanned list, so a real redirection or substitution on its own
invocation still asks — coverage GAINED, since a non-core command had none. Picking the wrong lane
earns a refusal that names the right one, which is why the rule does not rest on the agent
remembering it.

**Stated residuals:** a bare `grep` still prompts (nothing forces the lane); a literal inline `$(`
stays indistinguishable from an active one, permanently; bytes in search paths still over-ask; and
promptlessness rests on the allow rule, because "no decision" is not "allow".

## 2026-07-27 — AD-079 why the gate hook still over-asks, established rather than assumed (kit 4.1.0)

Twenty-nine times the maintainer approved a command that never needed approving, and for months the
cause was misattributed to the agent that wrote the command. Two live probes settled it: a command
outside the hook's frozen core, wearing the exact decoration from the corpus, ran silently — and so
did the same command redirecting into a real file. The hook cannot fire on a non-core command, so
only the harness decided those calls, and it did not ask. **The prompts were the hook's own.**

**Three mechanisms were BUILT to stop it and none shipped**, each removed on a rule declared before
the round that met it; a fourth direction never got built. Deleting the redirection class outright —
rejected at PLAN review, because the kit's own velocity profile seeds the allowlist that turns a
redirect on `cat` into a silent write, so the guard closes a hole the kit itself opens, and every
pre-existing test would have had to go. A quote-aware reading — one quote in each of two heredoc
bodies opens and later closes a spurious span across the `$(…)` between them, so the walker ends
balanced, never falls back, and the guard goes silent on a nested command. An fd-duplication
exemption — `grep x f >&12file` writes the file `12file` and slipped
through a pattern with no token boundary. A null-device exemption, boundary included — JavaScript's
`\s` counts U+00A0 as a word boundary and bash does not, so a no-break space turns `/dev/null` into
an ordinary filename and the span was deleted anyway. Every counterexample was verified live and
ships as a test.

**The finding is the deliverable:** this hook cannot decide what a redirection byte MEANS — not by
parsing it, and not even by deleting it — because JavaScript's token boundaries and bash's disagree.
On an ASK rung that costs a prompt, which is safe, and it is exactly why the same scan must never
become a DENY. **The deny direction is retired**: a refusal cannot remove a prompt the hook itself
raises. What ships as behaviour is one line — `>(…)` named in the class it belongs to.

## 2026-07-26 — AD-078 a large change set is delivered, and its delivery is proven (agy 5.0.0 · codex 3.2.0 · kit 4.0.0)

An oversized `agy-review code` used to have two honest outcomes and one dishonest one. The dishonest
one shipped findings: two BLOCKING items citing lines 612–767 of a 322-line file and functions that
exist nowhere, delivered as an ordinary REWORK verdict with `file:line` citations. The lane that
produced it pointed the model at a staging file and asked it to read it — and on a headless host that
read is auto-denied, so it could return an invention or an empty SHIP with no way to tell which.

The change set is now **delivered, not fetched**: cut at line boundaries into under-cap parts, fed
over continuation turns, reviewed in a final one. Only the bodies concatenate — byte-for-byte — so
nothing the wrapper adds ever enters the reviewed artifact. And delivery is **proven**: the wrapper
picks one interior line per part after assembly and asks for it *by address only*; the answer must
reproduce each line verbatim in a proof section that comes first, so output truncation cannot drop
it. A missing, duplicated, unrequested or mismatched echo is a failed review — no receipt.

`AGY_REVIEW_ALLOW_ADDDIR` is retired: still recognized so an existing settings line never warns as
unknown, but it arms nothing, and the advisor no longer offers it. Receipts now declare how the code
arrived, so a receipt minted by the old lane stops attesting — **re-run the review**; because that
incompatibility is created by the kit's READER, the kit takes the MAJOR alone.

**The cost model changes too:** an oversized review used to refuse and spend nothing, and now spends
**N+1 subscription turns** — announced on stderr before the first one, and refused outright when the
feed would exceed `AGY_REVIEW_MAX_TOTAL_BYTES` (default 240000). The repo file map — measured at
28,735 bytes in this repository, 24% of the prompt budget, growing with repo size rather than change
size — is now bounded to 8192 bytes for `agy`, degrading to the changed-path subset with a stated
count of what it omitted.

Two live limits are recorded rather than assumed: context retention was probed at 262,967 bytes, and
at ~320,000 the final turn was lost twice to a tool the host denies — which is exactly what the
shipped 240,000-byte ceiling refuses before spending anything.

The kit also ships `review-lens`, a read-only review subagent with **no shell**: a read-only fan-out
on a full-tool vehicle shells out for facts it could have read, and each command is an approval prompt
nobody needed.

A deny rung for the gate hook was built during this release and **removed before it shipped** — and
that is the honest outcome, not a footnote. Six times while building this, an agent's reflexive
`grep … 2>/dev/null` became an approval prompt for the maintainer. The rung would have refused only
reads that provably discard their output, on the argument that such a refusal destroys nothing. The
argument was fine; the byte-level proof was not. Three review rounds found five shell constructs that
slipped through it — an fd dup that routes output back out of `/dev/null`, a quoted literal, a
leading-token-only match that hid `&& npm test`, a bare `&`, and a `#` comment — each of them a false
refusal of real work. On an *ask* rung an incomplete scan just over-asks; on a *deny* rung the same gap
blocks something legitimate, and telling an operator from ordinary text means lexing the shell, which
this hook deliberately does not do. The hook still never denies, the counterexamples are kept as the
spec for a future attempt, and the prompt remains.

## 2026-07-26 — AD-076 a shipped opt-in now advertises itself (kit 3.15.0)

`upgrade` and `recommendations` now offer the closing-block detector that 3.14.0 shipped. They did
not: 3.14.0 added it with a mode doc, a catalog row and a README row — every surface an agent reads —
and no advisor entry, so a user who installed the update was told «nothing is broken — process is
optimal» while the new capability sat unwired and unmentioned.

The item fires when no `Stop` hook runs the detector's runtime and points at the mode doc for the
exact wiring block. Matched on the runtime file name, not an exact command: with no writer every user
pastes their own path.

Why it was invited rather than merely missed: every other surface of a new mode fails a test when
omitted; the advisor is the one with no such guard, and the only one a user receives without asking.
The guard that closes that needs an accurate claim for all 28 modes and is the next slice's first
item.

## 2026-07-26 — AD-075 the closing state block gets a checker (kit 3.14.0)

An opt-in `Stop` hook now reads the turn's final assistant message and warns when the closing state
block lies about the turn that just ended: a «what I need from you» slot answering *nothing* — false
by construction, since a turn that has ended needs a resume — or a first-person promise of imminent
work in a turn that produced none.

The gap was structural, not careless: every mechanised bar in this family gates FILES, and the
closing block is chat output that no file gate can see. One contract recurred five times across
three sessions while every file-level bar held.

It is **detection, never prevention** — a `Stop` hook cannot un-send the message it judges — and the
limit is stated on every surface. The warning rides `systemMessage` on stdout, because at exit 0 a
`Stop` hook's stderr reaches the debug log and nobody else. The absent-block report is opt-in behind
`--require-block`, since this kit does not mandate the block and a hook that runs every turn must
not warn every turn. No writer ships with it; the mode doc carries a check-first wiring block and
names every residual, including the limits of a lexical layer that no further rule would close.

## 2026-07-25 — AD-074 the commit guard proves the INDEX carries the verified tree (kit 3.13.0)

`commit-guard --check` now refuses an index that lags the working tree. The gates and the tree
fingerprint both describe the WORKING tree while `git commit` builds the commit from the INDEX
alone — and against an otherwise-empty index the fingerprint is byte-identical whether a hunk sits
staged or unstaged. So a lagging index passed every gate and every guard arm, and the commit shipped
a strict subset of what was verified. It fired on this repo's own 3.12.0 release commit: a fix
landed without its regression arm, caught only by the publish dispatcher's dirty-tree refusal one
step later. The new arm runs FIRST, before the fingerprint, and names the offending paths (bounded,
safely escaped) with the complete whole-tree recovery; a dirty tracked submodule is named separately
with the only recovery that works there; an undecidable git probe refuses fail-closed. A deliberate
partial commit is now blocked by design — `git commit --no-verify` stays the stated residual and no
opt-out flag was invented. The fingerprint domain is deliberately unchanged; one shared computation
of the index↔worktree split now serves both the new arm and `isTreeClean`. Stated residual: this
makes the COMMIT capture the whole working tree, not the RECEIPT unforgeable — a config-blinded
fingerprint can still be reused after a submodule change, which is a receipt collision rather than
an under-capture, and is tracked as its own class.

## 2026-07-25 — AD-073 the resume verify proves per placed path; session work is out of scope (kit 3.12.0)

The closing slice of the resume-verify design, and the end of that series. `provision --resume`
no longer refuses a satellite you have worked in: instead of asking whether the whole tree is
clean, the verify proves the git lane of every path THIS run placed or kept — a closed, frozen
placement registry (leaf-only, kind-gated, frozen at the verify) — so uncommitted edits, untracked
scratch, renames and hook-created files are out of scope BY CONSTRUCTION rather than by
subtraction. What still refuses, fail-closed: an owned path in the untracked lane and any erroring
lane probe, each naming the exact leaf with a convergent fix (restore the ignore rule; for a
droppable `--include`, one grouped instruction to move the whole destination root out of the
worktree paired with dropping the flag) and never deriving a removal command over content the tool
cannot prove it owns. The lane probes are literal — live-probed on git 2.43, `check-ignore` refuses
pathspec magic and otherwise answers for a name that glob-matches a tracked sibling, so tracked-ness
is decided first by an explicit literal pathspec and the ignore probe runs `--no-index`. The FIRST
provision stays deliberately strict, with its untracked visibility now explicit so repo `status`
config cannot blind it. The contract ships as a live constant printed on every resume-verify STOP
and doc-parity-pinned, and the AD-071 byte-exact dirty-resume pin is retired as the design record
sanctioned.

## 2026-07-23 — AD-072 the record attests only a verified provision; tracked plans-chain paths refuse (kit 3.11.0)

Slice R1 of the converged resume-verify design. The provision record is refreshed LAST — after
the in-flight-plan check and the post-provision verify, in both lanes — so the record attests
only a VERIFIED provision: a first provision failing after the stub write leaves the stub
(identity still binds; a pre-write refusal leaves no handoff at all), a failed resume leaves
the prior record bytes byte-exact, and a refresh failure after a clean verify keeps the
worktree and names the exact re-run command. A TRACKED plans-chain path — the
handoff or the seeded plan — now refuses fail-closed in both lanes (its drift is undeliverable
at land, a manufactured dead end): the fresh lane proves both paths untracked at ONE captured
commit (the same OID the branch is cut from) and re-probes the new worktree's index and branch
HEAD before the first write (post-checkout hooks that force-add or even commit are caught);
`--resume` probes the branch HEAD tree unconditionally plus the live index before reading the
handoff identity. Recovery is surgical and kind-aware — pathspec-literal index removal,
salvage-first with consented abandon only where identity binds, plain-git removal for the
hook-poisoned fresh worktree, and NO recovery command for irregular entries. Resume tolerance
is unchanged this release (the blanket clean-tree verify stays, pinned byte-exact); the
per-owned-path tolerance flip is the next slice.

## 2026-07-23 — AD-071 install advice reads the worktree checkout (kit 3.10.0)

The provision install advice picked its package manager from MAIN's manifest and lockfiles while
its printed command targets the satellite — a dirty MAIN lockfile pushed the advice into
ambiguity or the wrong manager, and a MAIN advanced past the satellite's base steered a
satellite it no longer describes. The manager evidence (the `packageManager` field and the
lockfile scan) now reads the worktree's own live checkout — the same live lane as the
dependency-free proof and the symlink probe — so the evidence tree and the command's target tree
are the same tree. The contract ships as one pinned mode-doc sentence (a named test locks the
wording); the shipped clean-tree `--resume` STOP is pinned byte-exact — no resume tolerance is
smuggled; MAIN state legitimately steers only the node_modules symlink lane, unchanged.

## 2026-07-22 — AD-070 the --include copy door proves what it copies (kit 3.9.0)

The `--include` provision lane carried a preflight→walk gap: a source swapped after preflight
was copied as approved, and the path-based queue guard could not see a node that had become the
shared series index by identity (a hardlink, a swap) rather than by path. Preflight now captures
each include root's {device, inode, kind} before any git mutation (special or unprobeable roots
refuse with no worktree created); a file root is re-verified at the descriptor door, a directory
root at walk start; and every copied include file is proven, with both descriptors open, not to
be the door-time queue — identity read at descriptor-open time, never cached, fail-closed on
anything unprovable. The contract ships as an exported constant, emitted on every
include-identity STOP and doc-parity-pinned into the worktrees mode doc.

## 2026-07-22 — AD-069 cleanup never deletes a node_modules it cannot prove ephemeral (kit 3.8.0)

Routine non-abandon `worktrees cleanup` silently deleted an ignored user-built `node_modules` —
it sat unconditionally in the provision-owned root lists. Ownership is now decided live at
cleanup time from information content, never provenance and never the handoff record: the node is
EPHEMERAL only as a symlink whose raw target bytes equal MAIN's `node_modules` path, crossed with
a tracked-first lane; the single exempt state (the ignored-lane matching link) is re-proven
immediately before the irreversible remove; every other state stops surgically with a lane- and
kind-matched recovery (a tracked `node_modules` never gets an `rm`), and every probe error fails
closed with no removal command. Clean-absent follows the legacy path, so landing a tracked
`node_modules` removal still converges. The contract sentence ships as an exported constant,
emitted on every ownership STOP and doc-parity-pinned into the worktrees mode doc.

## 2026-07-22 — AD-068 the worktrees-dir advisor item can finally converge (kit 3.7.0)

The `recommendations` advisor's `worktrees-dir` item fired forever — its only convergence signal
was a host callback production never supplies. It now converges on a declared
`sandbox.filesystem.allowWrite` entry covering the probed dir (either settings scope,
path-segment-aware, guarded no-follow) or, on hosts that ignore that key, on a neutral dir-bound
`worktreesDirAck` recorded by the consent-gated `ack-write --lane worktrees-dir` into
`docs/ai/acks.json`; a supplied host signal still overrides both, in either direction. Neither
signal claims write CAPABILITY — the provision preflight's real probe stays the runtime truth.
`ack-write` grows a closed-world `--lane` registry (default `sandbox-lane` keeps every existing
invocation byte-identical). Every shipped surface now qualifies the subagent promise honestly:
«where the host fires hooks on subagent Bash». The advisor half of the bare-lane plan, shipped
alone (AD-068); the deny rung stays deliberately queued behind its consent-gated live-host canary.

## 2026-07-22 — AD-067 the dependency-free install posture is a proof, never a default (kit 3.6.0)

On a provably dependency-free project the worktrees provision record and the default-lane report
now state `no install needed — the project declares no dependencies` instead of a generic
`npm install` hint. The proof reads the WORKTREE'S OWN LIVE checkout — exactly HEAD at provision
time, the satellite's own committed state on `--resume`, never MAIN's mutable working tree — and
is granted only on evidence the tool actually read: a `workspaces` field of any shape
(a workspace install materializes links even with zero dependencies), an external workspace
manifest, a malformed manifest or field shape, an install-lifecycle script (dependency-free is
NOT install-free), or a `binding.gyp` all leave the posture UNKNOWN and keep the honest advice.
Composes with the shipped symlink unlink-first arm; a `doc-parity` binding pins the posture
string. Third safe slice of the deferred parallel-track work (AD-063); node_modules ownership and
resume-verify semantics stay separate redesigns.

## 2026-07-21 — AD-065 the provision record orients a fresh satellite session (kit 3.5.0)

The worktrees provision record now carries the three facts a fresh satellite session cannot derive
from its own checkout: the ABSOLUTE path to MAIN's shared `docs/plans/queue.md` with the verbatim
never-copy rule, the landing-runs-FROM-MAIN direction with the runnable command, and the resolved
install posture. The record refuses values it cannot round-trip (control bytes, U+2028/U+2029) and
validates everything BEFORE any git mutation; `--include` can no longer smuggle the shared index
into a satellite. Two `doc-parity` bindings pin the mode doc to the live strings.
Second safe slice of the deferred parallel-track work (AD-063); the dependency-free install
posture is the next slice, node_modules ownership stays a separate redesign.

## 2026-07-21 — AD-064 review-state names a latent arm on a clean-tree PASS (kit 3.4.0)

`review-state --check` under a configured `reviewed` or `council` recipe on a clean tree now NAMES
every plan in flight and states that the gate arms as soon as the tree turns dirty, so a spent boot
prompt left under a bare name is discoverable before it blocks rather than at the worst moment. A
`doc-parity` binding pins the live notice to its mode doc.
This is the safe, converged slice of the deferred parallel-track work (AD-063), shipped alone with no
worktrees-ownership coupling.

## 2026-07-20 — AD-062 version-pin honesty: a runtime harness probe replaces a frozen claim (kit 3.3.0)

`velocity --autonomy` had been telling every user their credentials could not be protected by the
sandbox, naming a harness version frozen in the source and 30 patch releases stale — a false claim
about a security control, not a silent failure. **kit 3.3.0** replaces the literal with a runtime
probe of the INSTALLED build, renders and merges `sandbox.credentials` where it is genuinely
supported, and degrades loudly — naming the version it observed, or stating that it resolved none —
wherever the build is older or its version is unresolvable. An UNREADABLE install or a defect inside
the probe throws instead, deliberately: "cannot confirm" must never read as "confirmed absent". A
new `version-pin` rung in `release-scan` refuses a bare harness version literal
under `tools/` unless a runtime probe sits beside it, so the next frozen pin fails a gate instead of
quietly aging. The rung deliberately proves PRESENCE, not comparison — the stronger claim needs JS
lexing, and the repo's existing lexer is not reachable from a shipped kit tool (queued separately).
Nothing else in the family moved (memory 3.1.0 / engine 2.0.0 / bridges unchanged).

## 2026-07-20 — AD-061 friction cluster: minimum approvals + plain language + posture as code (kit 3.2.0 / memory 3.1.0 / codex bridge 3.1.0 / agy bridge 4.1.0)

A four-item maintainer-flagged friction cluster shipped as mechanism (engine unbumped at 2.0.0):

- **kit 3.2.0** carries the shared `command-shapes.md` promptless-probe contract (bound to the
  probe-instructing modes + a router inline bar), bundles the two updated bridges, and carries the
  plain-language §2.5 bar in its fallback template.
- **memory 3.1.0** adds the plain-language §2.5 Communication bar to the `agent_rules` template
  (byte-identical to the kit's copy; reconciled into existing deployments by the kit's upgrade
  lane — a standalone memory upgrade does not touch the §2.5 region).
- **codex bridge 3.1.0 / agy bridge 4.1.0** ship posture as code on the codex-exec dispatch and
  both review dispatches: the codex-exec D5 exec banner (validated resume id + NUL/control-byte
  screens), a banner-only `timeout` field on the review banners from one shared shadow-proof
  effective-timeout resolver, the quote-the-banner-verbatim duty across every contract surface, and
  the advisor's matching control-byte refusal.
- **This repo's `release-cycle` process** flips to CONSOLIDATED approval asks by default (minimum
  approvals — one message, one reply). This is a machine-local process change for this repository,
  not part of any published package payload.

## 2026-07-19 — memory 3.0.1: bundled reference scripts refreshed (patch rider on kit 3.1.0)

The publish workflow's changed-but-unbumped tooth refused to no-op memory at 3.0.0: two bundled
reference scripts had moved since that tag (the in-process CLI rework of `check-docs-size.mjs`
from the suite speedup + a comment-only neutral-review-ID sweep in `archive-decisions.mjs`). No
behavior change — a PATCH release restores the version/content pairing the workflow enforces.

## 2026-07-19 — kit 3.1.0: parallel feature worktrees v1 — provision · list · land --prepare · cleanup (AD-060)

**Parallel feature development lands as a first-class mode.** `worktrees.mjs` provisions a visible
sibling worktree per feature (registry-derived footprint copy-if-missing, exactly one seeded plan,
a handoff stub, fail-closed `--resume` identity), lists honestly (`handoff: (unreadable)` — never
a silent "no"), prepares a landing (the satellite diff — staged AND unstaged inspected, unstaged
or untracked-not-ignored leftovers refused, `docs/ai` + `docs/plans` excluded — staged onto a
clean main behind a common transient lock, gates run, OIDs reported — the commit stays a dialogue
ask; a second prepare is reset-only; transfer-apply failures attempt a byte-clean rollback while
a red gate that leaves the snapshot unchanged keeps the prepared tree with named recovery lanes,
rollback failures composed without losing the primary error), and removes a LANDED worktree
fail-closed (live verification at exact land-exclusion
parity, typed-EXACT ignored-content ownership; `--abandon` is the one destructive arm). All
content reads/copies go through two no-follow descriptor doors pinned by tripwire tests; parsers
are strict (NUL worktree porcelain — git >= 2.36 floor, any-depth duplicate-key JSON refusal,
section-required provision record). release-scan gains the reviewer-round-identity rung
(`agy`/`codex` R-number references refused; shippable finding IDs move to neutral `review-…`
IDs). Four gated commits, each council-converged on the staged tree.

## 2026-07-17 — MAJOR family: kit 3.0.0 / memory 3.0.0 / engine 2.0.0 / codex bridge 3.0.0 / agy bridge 4.0.0 — strip-the-kit ships the hardened computed core (AD-059)

**The recorded review loop is replaced by a computed one.** The ledger/fold machinery (tools,
modes, stores — ~14.5k lines whose records duplicated what receipts and the tree already prove) is
DELETED; in its place: `core-evidence` (observed-red red-proof custody + explicit degrade records +
the stateless summary), `coverage-check` (changed-line lcov + red-proof verification inside
`run-gates --final`, the one attempt-linked receipt), and `commit-guard` (the pre-commit that binds
a commit to the latest green receipt at the exact tree fingerprint). Both bundled bridges gain
honesty (a verdict-less run exits 4 with NO receipt; exact/structural verdict parses) and dispatch
posture (a banner + `posture{}` on every receipt, validated manifest pins, pre-spend control-byte
refusals) — pre-posture receipts stop attesting, fail-closed. Consumers migrate via the consented
`migrate-gates.mjs` + `gates-init.mjs` and the hook installer's `--commit-guard` arm; the
deployment-lineage head is 3.0.0 (`migrations/3.0.0-hardened-core-loop.md`); Node floor >= 22
family-wide. Five gated code commits across Phases 2–4, each council-converged; the last two passed under
the armed commit-guard itself — the loop shipped by surviving its own teeth.

## 2026-07-16 — kit 2.1.0 + antigravity bridge 3.0.0 (MAJOR): agy code review fails CLOSED pre-spend (AD-058)

**Bridge MAJOR, kit MINOR carrier.** `agy-review code` without a NON-EMPTY `--facts` payload now
refuses at parse time — exit 2, zero subscription runs spent, and the refusal prints the exact
recovery (the installed kit's `grounding.mjs`, resolved from the wrapper's own location and quoted,
plus the `--facts @<file>` re-run line). Previously the wrapper warned and spent the run anyway —
producing a `grounded:false` receipt the review-state gate rejects by design: a guaranteed-wasted
spend. Explicit, honest escapes: `--ungrounded` (throwaway opinion; the receipt records
`grounded:false` and never attests) and `AGY_PROBE=1` (a probe may run ungrounded — its receipt
never attests either way). `plan`/`diff` and continuations unchanged. Every declaration home moved
in lockstep, drift-guarded: `--help` ⟷ `capability.json` (contract + modeCatalog) ⟷ the kit
registry mirror ⟷ SKILL.md ⟷ the reference docs. Scripts calling bare `agy-review code` add
`--facts @f` or `--ungrounded`.

## 2026-07-15 — kit 2.0.0 (BREAKING) + bridges 2.8.0/2.7.0: bridge mode catalog + a review receipt that self-declares (AD-057)

**Kit MAJOR** — the first in the kit's history. A review receipt written before this release **no longer
attests a tree**: the kit now rejects an unmarked receipt, because the pre-marker wrappers already
honoured `CODEX_PROBE`/`AGY_PROBE` and wrote no marker, so an unmarked receipt is indistinguishable from
a probe receipt (a review that ran with the quality guards off). Upgrade with
`npx @sabaiway/agent-workflow-kit@latest init`, which also ATTEMPTS to refresh the placed bridges — then
read its per-bridge outcome: **`skipped-readonly` or `could not refresh` means a compatible writer is not
guaranteed**, so the new kit reader may still be paired with an old bridge writer and every review would
write an unmarked receipt the gate rejects. Re-run the refresh from a writable environment (using the
recovery command if one was printed), then re-run the review. No project files change; the
deployment-lineage head is a separate axis and stays `2.0.0`.

The two bridges stay **MINOR** (2.8.0 / 2.7.0): they only ADD a field to the receipt they write, which is
additive. The incompatibility is created by the kit READER that refuses the old form.

Two independently reviewable contracts, one theme — *what a bridge offers, and what a receipt claims,
must be readable off the artifact itself; never inferred from source, never inferred from silence*:

- **`modeCatalog` — the discovery layer.** A new top-level, additive-optional manifest block (schema
  stays 1), typed-validated like `settings` (absent → valid; present-but-malformed → invalid). Both
  bridges declare their real mode set with a closed taxonomy (`primary`/`continuation`/`env-hook` — an
  env-hook names `parents[]` instead of faking a role), a required per-mode `purpose` + `whenToUse`, and
  — where they apply — `whenNotTo`, typed `operands[]`, structured `guardrails{value, enforcement,
  condition?, source}` and `customHooks[]`. Forms compose **by reference** into the AD-033 driving contract rather than shadowing
  it. Honesty is enforced, not promised: declared slots set-EQUAL the placeholders the rendered forms
  really carry in both directions, `enforced` is claimable only for an OS-/code-enforced fact, and
  `submode`/env-hook declarations are drift-guarded against the wrappers' real parser arms and real
  executable conditions.
- **Probe-receipt honesty — the breaking change above.** Both wrappers wrote receipts unconditionally, so
  a `CODEX_PROBE=1`/`AGY_PROBE=1` review — running with the frontier-model/max-effort guard **off** —
  minted a receipt the review-state gate accepted. Both now write `probe` (`true`/`false`) on **every**
  successful review through the shared byte-identical `write_review_receipt` block: the receipt
  self-declares. The kit rejects a probe-marked receipt and equally rejects an unmarked one — silence is
  not a declaration. What the marker carries is UNTRUSTWORTHINESS, never provenance: receipts are not
  authenticated, so this is self-discipline made legible, not a security boundary.
- **One attesting predicate, three consumers.** The classify/summarize/describe trio lives in the neutral
  `review-ledger-core.mjs`, read by `review-state.mjs`, `receiptCrossCheck` and the round writer — two
  gates disagreeing about what attests is the class AD-050 closed. It also fixes a latent hole: the ledger
  took the LAST receipt line, so a probe landing after a real review became authoritative (a probe SHIP
  could bury a real REWORK and let both gates report convergence). The summary now returns the latest
  **attesting** receipt.

The BRIDGE-MODES-CATALOG plan's **Segment B** (the kit `bridge-modes` read-only mode, its Recommendations
funnel/ack, and the memory `archive-decisions --headroom` lane) is **not** in this release — a maintainer
scope decision both backends independently endorsed. Full record, the mid-execution amendment of the
original probe design, and the stated residuals in AD-057.

## 2026-07-14 — kit 1.49.0 + bridges 2.7.1/2.6.1: honesty/robustness bundle (AD-056)

**Kit MINOR** (carrying codex-cli-bridge 2.7.1 + antigravity-cli-bridge 2.6.1 PATCH in-tarball;
engine 1.17.0 / memory 2.3.0 unchanged; lineage head stays `2.0.0`) **plus a repo-only dispatcher
fix** on the same commit. Three small, live-observed defects, one theme — *a blocked environment must
produce a STATED degrade, never a false red; a real failure stays loud*:

- **kit — refresh under a read-only skills dir.** `--refresh-placed` re-syncs even at the current
  version (repair-on-rerun); under the harness sandbox `~/.claude/skills` is read-only, so that write
  EROFSed into a false *"could not refresh — recover with setup"* (both versions current; `setup` hits
  the same read-only dir). It now reports a new **`skipped-readonly`** outcome (exit 0) naming the
  version, the skipped/incomplete re-sync and the read-only cause — never claiming a re-sync ran. A
  version-behind or non-read-only failure stays loud; the opt-in `setup` lane stays loud.
- **bridges — settings integer parity (Issue-012, Resolved).** The four wrappers' shared
  `aw_settings_valid` integer arms wrapped modulo 2^64 on a 19+ digit string, so the shell accepted a
  value the kit's safe-integer `settingValueValid` rejected. A shared overflow-safe `aw_int_in_range`
  helper (byte-identical across all four wrappers) closes the gap; a leading-zero in-range value still
  passes on both sides — pinned by a behavioral shell↔JS parity test.
- **repo — the publish dispatcher's post-publish verify (`scripts/release/dispatch-publish.mjs`).** A
  network-blocked in-sandbox verify hit two false-red paths (a transport-rejected npm fetch → exit 1
  "fetch failed"; a gh transport failure at the Release lookup → "treating as missing") though the
  publish concluded success. The production adapters now type the transport outcome (keying on the
  response shape, not the exit code), and a transport failure/timeout classifies as **UNREACHABLE — a
  new distinct exit `9`** (inconclusive, not a failed release). A new **`--verify-only`** lane re-runs
  only the verify (zero dispatches) so a degraded in-run verify is recovered outside the sandbox
  without re-dispatching. Every verify lookup carries a bounded transport deadline. Full record in AD-056.

## 2026-07-14 — kit 1.48.0: family-owned neutral ack store + read-prompt-economy hook lane (AD-055, the CLAUDE-CODE-HARNESS-FRICTION cluster)

**Kit-only release** (engine 1.17.0, memory 2.3.0, bridges 2.7.0/2.6.0 unchanged; lineage head stays
`2.0.0`). Two sibling defects where the kit fought the Claude Code host surface, one ADR, two
commit-anchored segments. **Part I:** the `sandbox-lane` recommendation's neutral fingerprint ack
relocates out of `.claude/settings.local.json` (a host that blocks the write twice — the settings
validator rejects the unknown key, the command sandbox EROFS-denies the file) into a family-owned
`docs/ai/acks.json` no host validator guards, written by a new consent-gated ack writer; the legacy
key is read for one deprecation window. **Part II:** the placed gate hook gains an **opt-in read-lane**
(rung c) — with `docs/ai/lanes.json` `{ "readLane": true }` (read live, fail-closed), a command whose
every `;`/`&&`/`|`-split segment is a plain frozen read-only core command with **zero shell
metaprogramming** is auto-approved, killing the read-side compound prompts a prefix allow rule can
never match; `lanes.json` is a separate file so the `gates.json` chain stays byte-untouched. The
residual guard for settings-allowed singles additionally trips bash-5.3 funsub openers, a
backslash-newline line-continuation splice, and a de-spliced `--output` word-construction re-scan.
`gate-hook --read-lane` enables the lane only after a hook currency + wired + stamp check (a pre-1.48
hook never reads `lanes.json`), and the upgrade Recommendations advisor surfaces the read-lane offer
(RISK_NOTED; stale/missing-hook ATTENTION variants). Council: codex+agy across three rounds, agy
SHIP ×3, every fixable fold red-first; the word-construction-on-a-single residual is a documented
inherent-layer-residual (rung b is a trust-posture convenience, not a sandbox). Full record in AD-055.

## 2026-07-13 — memory 2.3.0 · engine 1.17.0 · kit 1.47.0 · bridges 2.7.0/2.6.0: REPORT-FACTS train — live-fact report contract, batched ledger writer, version-sync wrapper lane, sandbox-lanes canon & bridge contract twins (AD-054)

**Family release** (bridges 2.7.0/2.6.0 ship inside the kit tarball; the deployment lineage head
stays `2.0.0`). Three top-of-queue items plus this session's own live prompt-defects, fixed
kit-level for all consumers: a **report-facts contract** binds every report claim about the current
host/session (prompts, sandbox, bypass, network reachability, approvals) to **live tool output from
this session** — no live signal → omitted or marked unverified, a snapshot is context not fact
(single-home clause + point-of-use binding lines + a new contract test); a **`batch` verb** in the
review-ledger writer collapses a records stage's ~13 writer calls into one two-pass invocation
(structural preflight with zero writes, then sequential fail-fast, append-only partial-success);
**version-sync `--bump`** now moves the bridges' `AW_BRIDGE_VERSION` wrapper constant under a closed
one-anchor rule and the verify pass checks it across all four constants (each wrapper + its kit
mirror) — dogfooded on this release; both bridges gain a typed **contract `notes[]`** (codex execute
= the nested-sandbox limit; agy review = the pre-dispatch host-diff) rendered in the advisor and each
wrapper `--help`, and **`codex-exec.sh` detects the nested-sandbox failure class** (a
sandbox-mechanism token AND a permission/read-only failure token together) and states a recovery hint
— route codex-exec outside the harness sandbox ON the observed failure, never a preemptive blanket;
the **prompt-economy canon** gains a writer-batch clause plus two sandbox-lane sentences (pre-dispatch
host-diff, nested-sandbox honesty). The velocity bridge-tier stays REVIEW-wrappers-only — delegated
execution keeps its human prompt. Council on the code: 5 rounds, 14 real codex findings all folded,
agy shipped R2–R5; full record in AD-054.

## 2026-07-12 — memory 2.2.0 · engine 1.16.0 · kit 1.46.0: Recommendations UX rework — verdict-first, in the user's language (REC-UX-REWORK, AD-053)

**Family release** (bridges 2.6.0/2.5.0 ship inside the kit tarball; the deployment lineage head
stays `2.0.0`). The upgrade Recommendations section is reworked end-to-end after its first
consumer-side report: a composed **verdict line now opens every render** (severity-classed items —
`attention` vs `optional` — with `nothing is broken` claimed only when nothing needs attention and
no probe was skipped); every registry string is **shape-capped frozen data** (one line, 140 chars,
banned risk/hedge tokens — a static gate that enumerated and killed 9 prose-wall violators);
posture/risk prose moved to the mode doc's per-item notes at the **informed-consent moment**; the
hedged `network-allowlist` item became the **`sandbox-lane` discoverability item** — the
manifest-declared session-sandbox recipe (`networkHosts` ∪ the new validated **`writableDirs`**
field) converging on a neutral, machine-portable fingerprint acknowledgement, never a security
key; and the paste-verbatim contract is retired for **presentation in the user's conversational
language** (facts complete, commands byte-exact, raw block on request — the AD-032 lane). The
engine canon gains the **prompt-economy clause** (read-only fan-out on restricted-tool vehicles;
one plain pipeline per call; capability-gated launcher guidance; frontier lane guarded; honest
limit stated), rendered by the kit advisor and the §2.6 lens, drift-guarded three ways. Council:
codex revise (6 major + 1 minor, all consult-verified folds) → agy SHIP; full record in AD-053.

## 2026-07-12 — memory 2.1.0 · engine 1.15.0 · kit 1.45.0: the autonomy series closes (AD-044 Plan 4)

**Family release** (bridges 2.4.0 ship inside the kit tarball; the deployment lineage head stays
`2.0.0`). The AD-044 checkpoint-bounded-autonomy series closes with the UX/velocity layer on top of
the Plans 1–3 mechanism: every kit `upgrade` now ends with a mandatory read-only
**Recommendations** section (frozen 12-item registry, exact consent-gated apply one-liners, honest
probe degradation, the HAND-APPLY network item derived from the new manifest `networkHosts`); the
consent-gated **`--bridge-tier`** velocity lane seeds promptless COUNCIL review runs (code mode
only — delegated execution keeps its human prompt) and registers with the audit at all three
points; the sandbox **device-mask fingerprint-divergence class dies by construction**
(never-committable stat classes filtered from the whole review domain across node + both bash
twins) with the GUARDED `sandbox-masks` cosmetic lane on top; autonomy becomes VISIBLE everywhere
(recipes status/active lines, set-recipe echo, procedures per-activity block — malformed-loud on
every paste surface, project-root-resolved, structural seed detection) and SEEDED everywhere
(memory's sparse defaults-equivalent `autonomy.json` template); the engine publish delivers the
`workflow:autonomy` slot to the install base (the Plan-3 D7 residual clears). Per-package detail
in the three package CHANGELOGs.

## 2026-07-11 — kit 1.44.0: autonomy provisioner — the consent-gated sandbox doctor (AD-044 Plan 2)

**agent-workflow-kit 1.44.0** (kit-only feature; memory/engine/bridges unchanged, lineage head
stays `2.0.0`). New routable GUARDED mode **`autonomy-doctor`** — the cross-platform provisioner
that makes the AD-044 checkpoint-bounded-autonomy sandbox actually initializable on consumer hosts
(macOS Seatbelt built-in / Linux + WSL2 `bwrap` + `socat` / native Windows → WSL2 redirect). Three
explicit lanes: a FS-only flagless preview that spawns NOTHING and never claims ready; `--verify`,
the only source of a Linux "ready (verified)" (pinned bwrap user-namespace smoke + `socat -V`);
and the consent-tuple `--apply <pm>:<pkgs>` install that refuses any mismatch with the previewed
plan. The kit's FIRST privileged spawn ships with a closed-world doctrine: absolute trusted-dir
paths for every executed token (including through `env`), a frozen 4-family package-manager map
(apt env-trampoline / dnf / pacman / apk), a scrubbed child env, an enforced no-TTY print-handoff
at the sudo boundary, root-refusal honesty (`root-unproven`), a frozen EXIT/status contract, and
disclosed residuals. Host-proven end-to-end on WSL2: the ad-hoc prompt-delta drops 1 → 0 in a
fresh session while the commit/push/publish red-lines and network egress still prompt. See
[agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-07-10 — kit 1.43.0: closed-world gate seeding — lifecycle hooks die by construction (AD-052)

**agent-workflow-kit 1.43.0** (kit-only feature; memory/engine/bridges unchanged, lineage head stays
`2.0.0`). The consent-gated `gates.json` seeder moves from BLOCKLIST body screening to a
**closed-world** offer derivation — the structural fix for **Issue-011**, whose three residuals the
AD-042 council could only push one gap further each round, never close. Because a declared gate is
hook-auto-approvable, the offer is now conservative BY CONSTRUCTION (worst case = a legit command
not offered, add-by-hand; never a dangerous one offered). The seeded cmd is the uniform hook-free
`COREPACK_ENABLE_NETWORK=0 <pm> exec -- <allowlisted-body>` for the detected package manager — `exec`
runs a command, not a named script, so no `pre`/`post` lifecycle hook fires on **npm, pnpm, or
yarn** (never `<pm> run <name>`); the body must be a member of a 9-entry literal runner allowlist
after a pinned ASCII normalization (an injected `curl | sh` / release alias / env-body is rejected
by non-membership); per-PM hardening keeps a missing runner from fetching (npm `--offline`, the
Corepack env prefix, pnpm/yarn native fail-closed), and an unverifiable package manager is withheld
loudly. A companion `assertDocsAiDeployment` parent-chain preflight refuses a symlinked `docs`
parent across all four write consumers. Safe-by-construction is the OFFER DERIVATION, not a runtime
sandbox — a gate runs the project's own tooling, the disclosed residual bounded by the two-consent
trust chain. See [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-07-10 — memory 2.0.0 (MAJOR) + kit 1.42.0 + engine 1.14.1: one-file-per-ADR store — the 3-tier decisions cascade retired (AD-051)

**agent-workflow-memory 2.0.0 (BREAKING) + agent-workflow-kit 1.42.0 + agent-workflow-engine
1.14.1** (a housekeeping patch — npm-12 tarball-guard compat + the lineage-head preamble; no canon
change; bridges unchanged).
ADRs accumulate monotonically, and the 3-tier cascade (HOT `decisions.md` → WARM archive → one COLD
monolith) turned that O(n) growth into a recurring release cost — the COLD cap was raised
800→1000→1100→1200 across four releases and stood exhausted again. Every ADR now lives as its own
immutable MADR record `docs/ai/adr/AD-NNN-slug.md`; `decisions.md` stays the bounded HOT authoring
window; `archive-decisions.mjs` is repurposed IN PLACE (same path/hook slot/gate id) to explode the
oldest entries beyond the cap into per-file records — a record is O(1) forever, no cap is ever
raised again. Retrieval never routes through an O(n) artifact (filename by id · grep by topic · the
two-way supersession chain by lifecycle); the ONE generated navigator `adr/log.md` lists governing
heads only (supersession computed corpus-wide) and `index.md` carries a single `adr/`
directory-collapse row. Every destructive migrate writes a durable git-dir snapshot first
(`docs/ai` is git-ignored here — git history can NOT recover the monoliths) under a fail-loud
partition-preserving conservation check. **The deployment-lineage head bumps `1.3.0` → `2.0.0`**
(the first structural `docs/ai` migration; `LINEAGE_HEAD` / `EXPECTED_WORKFLOW_VERSION` in
lockstep). **Consumer path is repo-first + OPT-IN:** fresh bootstraps (memory and kit-fallback
alike) seed the new scheme; an existing deployment keeps its old layout + old rotator fully working
until the consent-gated `/agent-workflow-kit migrate-adr-store` (whole-set script refresh →
snapshot → conservation-checked migrate); the kit's `status`/`upgrade` surfaces detect an
old layout and point at the mode, while memory's global installer prints only a generic advisory
(knows-nobody). Dogfooded on this repo: 41 records exploded, both monoliths retired behind a
verified snapshot, all gates green. Design consult + plan council both ran pre-execution (codex
`revise` + agy `REWORK` on the brief; codex `revise` + agy `SHIP-WITH-NITS` on the plan; a
12-finding internal pre-sweep) — every finding folded into 17 locked decisions (AD-051). Dev-infra:
the four `npm pack --json` tarball-guard tests now accept both npm ≤11 (array) and npm ≥12
(name-keyed object) output shapes.

## 2026-07-09 — kit 1.41.0: review-state degraded lane — align the presence gate with the ledger (AD-050)

**agent-workflow-kit 1.41.0** (memory/engine/bridges unchanged). Closes the AD-049 residual: the
family's two read-only review gates **disagreed** on a tree the orchestrator honestly converged
codex-only with agy recorded degraded — `review-ledger --check` (convergence) excused the degraded
backend, but `review-state --check` (presence) had no degraded model and failed on the missing
receipt, blocking a consumer that wires review-state into a pre-commit hook. The fix lands in two
reviewed segments: (1) the validated review-ledger read/schema core is extracted VERBATIM into a
neutral node-built-ins-only `review-ledger-core.mjs` (re-exported for back-compat) so review-state can
read the ledger without the `review-ledger ↔ review-state` import cycle — a pure mechanical move, no
behaviour change; (2) `review-state` gains the SAME degraded exemption, mirroring review-ledger's
`decideStop` (allPresent + a non-degraded present-in-round backend with a current grounded receipt) and
staying **verdict-blind** — presence, not unanimity. Fail-closed is exemption-scoped: a corrupt ledger
denies the exemption but never fails a receipt-satisfied tree. The two gates now agree on a
converged-with-degrade tree (dogfooded live + pinned by a detector-independent two-gate-agreement test
+ a 17-case matrix), and still intentionally differ on a non-converged one. Council-converged both
segments; full suite 2969 green.

## 2026-07-08 — kit 1.40.0 + memory 1.12.0: universal verification profile + session-loop economics (a)–(h) (BUGFREE-3, AD-049)

**agent-workflow-kit 1.40.0 + agent-workflow-memory 1.12.0** (engine/bridges unchanged). BUGFREE-3
closes the AD-046 language-independence residual and folds the BUGFREE-2 retro's eight session-loop
cycle-costs (a)–(h). A new optional `docs/ai/verification-profile.json` (`schema:1`; memory template
+ a kit read-core tool) declares WHERE a suite leaves coverage (V8 or **LCOV**) + the single-test
format (**TAP stdout/file, JUnit-XML**) + an optional SARIF path — so a non-JS/V8 consumer can
finally use the fold-completeness gate (an absent profile reproduces today's behaviour exactly). The
economics: (a) one suite run per fingerprint **credits** the `unit-tests` gate; (b) a `doc-parity`
lint pins mode-contract docs to live code constants; (c) a same-segment re-attest replaces mis-using
`red-proof` for a green-only test append; (d) `review-state --await` blocks on receipts, not a pid;
(e) `grounding --ledger-summary` renders a loop-scoped ledger digest for `--facts`; (f) a
`--preflight` verb; (g) `record --from-receipts`; and (h) an ADR rotation regenerates
`docs/ai/index.md` so it never trips the freshness gate mid-release-matrix (**dogfooded on this very
release**). Stated Option-A residual: the (a) credit rides `NODE_V8_COVERAGE` (bounded, documented,
tested); the Node ≥22 + LCOV-reporter closure is queued.

## 2026-07-07 — kit 1.39.0: fold boundaries — commit-anchored segments, the diff-size cap, the green-baseline receipt, no-repro-no-fold, gate telemetry (AD-048)

**agent-workflow-kit 1.39.0** (engine/memory/bridges unchanged). AD-047's own execution loop
field-proved the gap: the review ledger hard-capped a MULTIPHASE plan at 3 rounds total (11 real
rounds across 4 commit boundaries unrecordable; late fixable-bugs unbindable), and whole-plan
custody forced a waiver for every later-phase edit of an earlier-bound test file. One structural
move fixes both and gives the three most-replicated fold-boundary effects real teeth: **the
SEGMENT** — every record carries `base` = the HEAD commit; round numbering, the caps, every writer
tooth, and both `--check` gates operate per (activity, loop, base); a segment closes ONLY through a
gated commit, so a round-counter reset is earned, never declared. Review-ledger schema **v4**
(kind `gate-run`, override scope `size-cap`, triage class `refuted`) + fold ledger **v3**, each
with the per-version quartet — old ledgers never retroactively malformed. New teeth: the
**diff-size cap** (`AW_REVIEW_DIFF_CAP` 400, one shared changed-surface computation in the new
neutral `tools/changed-surface.mjs`), the **green-baseline receipt** (`run-gates --record` →
`recordGateRun`; a round records only over a gate-run proving every declared NON-process gate green
at the current fingerprint — a subset omitting a declared non-process gate, or a tree-changed run,
never satisfies; red process gates never block), and
**no-repro-no-fold** (a blocking finding never vanishes unclassified; `refuted` is the honest
phantom lane, grounds mandatory). The fold gate's custody obligations now **close with each
commit** (the cross-phase churn class is dead); `review-ledger --telemetry` renders counts-only
gate-efficacy data. Dogfooded live on its own three-segment loop: the cap fired on the plan's own
Phase-1 surface, the D5 tooth consumed a real quality-green receipt at first use, and segment
closure ran end-to-end at every phase commit.

## 2026-07-07 — kit 1.38.0: honest red→green — observed-red receipts, flaky quarantine, content custody, oracle-tamper guard (AD-047)

BUGFREE-1. The fold-completeness gate now demands proof a bound test ever FAILED before its fix —
"fix theater" (a test written green beside the fix) no longer passes. A new `--red` verb observes a
test failing on the real pre-fold tree and mints a custody receipt (fold ledger schema v2); RED and
GREEN are strict N/N verdicts (`AW_FOLD_RERUNS`, per-run `AW_FOLD_PROBE_TIMEOUT_S`) with
mixed/timeout QUARANTINED (no override lane); the gate then requires, per bound test, receipt → order → N/N green →
per-FILE byte-identical custody (the latest custody-eligible receipt on that test file), over an
untampered test surface (hunk-polarity tamper pass;
recorded, auditable `oracle-change` / `red-proof` overrides — review-ledger schema v3, exact
payloads, single-in-flight-loop teeth). Engine/memory/bridges untouched. See
`agent-workflow-kit/CHANGELOG.md`.

## 2026-07-07 — kit 1.37.1: the fold-completeness probe no longer green-vouches a nonexistent testId on Node 18/20

Patch on top of 1.37.0, same day. Node 18/20 emit pattern-filtered tests as `# SKIP` TAP lines and
the probe parser counted them as executed matches — a nomatch `testId` read as resolvable +
baseline-green on exactly the Node versions the kit supports (caught by the CI 18/20 matrix on the
release commit; newer Node omits filtered tests, so local runs were green). `parseProbeOutput` now
ignores SKIP/TODO-directive result lines (a skipped test did not run — fails closed, never open),
with the node-18/20 TAP shape pinned as fixtures. See `agent-workflow-kit/CHANGELOG.md`.

## 2026-07-07 — kit 1.37.0 + engine 1.14.0: fold-safety completion — testId enforcement, the fold-completeness coverage gate, the activity-aware canon pointer (AD-046)

Completes DEBT-TEST-COMPLETENESS (M2 + M3a). The ledger's `fixable-bug` triage now REQUIRES its
red→green `testId` (schema v2; v1 records tolerated on read), and a NEW kit tool pair attests the
loop's folds against the changed code — every changed executable line executed, every bound testId
resolvable with a green baseline: `fold-completeness-run.mjs` (one suite run under
`NODE_V8_COVERAGE` + shell-free testId probes; the record binds the tree fingerprint AND the sorted
testId set) with the fail-closed read-only `fold-completeness.mjs --check`. The engine canon names the
ledger **activity-aware**: the plan-execution review step only, with the triage classification
vocabulary in both activities, drift-guarded in both directions. **Mutation testing (M3b) was
researched and SHELVED** (maintainer decision: bounded local mutation missed the empirical anchor and
is not language-independent) — no mutation testing or mutation evidence ships: records carry only a
reserved EMPTY `mutation` shape (plus inert budget fields), and the checker fails closed on any
record carrying mutation data. Consumer seeding of the new gate is deliberately ON HOLD (JS/V8-only
v1). See the package changelogs.

## 2026-07-06 — kit 1.36.0: review-round ledger — the prose crossover-stop becomes a computed signal (AD-045)

The review-loop crossover-stop (`planning.md` §9 / `procedures.md`) was prose with no checker and
broke under load. Ships as a **mechanism** (DEBT-REVIEW-CAP): `tools/review-ledger.mjs` (read-only —
schema + tolerant reader + the pure `decideStop` truth table `converged > resolved-residual >
triage-required > continue` + the fail-closed `--check` gate) and `tools/review-ledger-write.mjs` (the
sole writer over the `atomic-write` core — `record` / `classify` with the teeth: refuse a round while
triage is required, beyond hard-max 3, or without a grounded receipt; round-sequence integrity). The
read/write split is import-split-test pinned; the ledger lives in the git dir (uncommittable). Adds the
`review-ledger` command + mode + the conditional `seed-gates` candidate. Honest residual (stated): the
ledger attests a review occurred + its ship-class is consistent, not that counts are truthful — a
self-discipline mechanism, not a security boundary. `testId` enforcement + a fold-completeness signal +
the canon-pointer mechanization are the next plan. See `agent-workflow-kit/CHANGELOG.md`.

## 2026-07-05 — kit 1.35.0 (bundling bridges 2.3.0): host-level bridge settings file + the Codex Fast tier as configuration (AD-043)

Bridge knobs now live in ONE host-level file that survives kit upgrades:
`${XDG_CONFIG_HOME:-~/.config}/agent-workflow/bridge-settings.conf` (`KEY=VALUE`, parsed never
sourced — a file line can never execute code; explicit env — even empty — wins over file, file
wins over built-in). All four wrappers read it through a byte-identical reader block: each
applies only its own subset but recognizes the whole registry (another wrapper's key is skipped
silently; only a truly unknown key warns, once per run — a delegating chain never repeats
diagnostics). First shipped knobs: `CODEX_SERVICE_TIER` — the Codex Fast tier (`priority` is the
only server-catalog tier id on the subscription: ~1.5× token speed at a 2.5× credit rate on
gpt-5.5, quality-neutral, default OFF — enabling it is a consented per-host spend act),
`CODEX_HARD_TIMEOUT`, `CODEX_REVIEW_MAX_TOTAL_BYTES`, `AGY_HARD_TIMEOUT`,
`AGY_REVIEW_ALLOW_ADDDIR`. codex itself accepts any `-c service_tier` string silently
(live-probed 2026-07-05), so the wrappers validate every **file** value — and the service-tier env
— against typed constants pinned to each bridge's new `capability.json` `settings` block (an explicit
env override of a non-enum knob stays the operator's documented raw value; manifest-as-source;
`validate.mjs --strict` now fails a malformed block; `--help` Settings sections and the shell
constants are drift-guarded set-equal to it). Model/effort keys are NOT file-settable — the
quality-first guard is byte-untouched.

**kit 1.35.0 machinery.** A `bridge-settings` reader + consent-gated writer (`guarded`) reads/writes
that file on a hardened out-of-tree atomic core (`writeContainedFileAtomic` / `writeHostConfigFileAtomic`,
factored from `atomic-write.mjs` — symlink/parent/TOCTOU-safe, dir created on first use); previews by
default, refuses unknown keys / out-of-range values / a duplicate-carrying file. The bridge **refresh
driver now states what it overwrites**: on an equal-version re-sync it names the locally-changed files
and points to the settings file (D5 — killing the silent-wipe that started this), while a version
upgrade never mislabels the version delta as a local edit. `init` and `upgrade` **reconcile** the
settings file (unknown/retired keys flagged, preserved verbatim). `status`, the `procedures` advisor,
and `recipes --status-line` surface the active knobs and each wrapper's settable knobs — fact-only, no
model claim, via a read-only reader core.

## 2026-07-04 — memory 1.11.1 · kit 1.34.0: onboarding UX — one batched setup prompt, the visible accelerator funnel, the consent-gated gates seeder (AD-042)

First contact now interrupts ONCE: bootstrap asks its three setup questions as one structured
multi-question prompt (recorded individually; nothing written until all are answered), and
upgrade batches its two migration asks when both `AGENTS.md` blocks are missing — collected
before the migrations apply, never re-asked. The installer tells a returning user to restart the
session after a refresh and states the real per-agent invocation matrix (Codex = its `/skills`
menu). The opt-in funnel is visible end-to-end: caveat-aware welcome-mat rungs
(velocity / agents / hook, fed machine-computed from the status envelope), a bootstrap
accelerators block, and a help "Tune" tail. New consent-gated `seed-gates` writer proposes a
project's own terminating verification commands (and the review-state gate when the config
declares reviewed/council on `plan-execution.review`) into `docs/ai/gates.json` — preview-first,
append-only, mutating variants screened out, every preview disclosing the seeding↔hook two-consent
trust chain; its hardened atomic core is extracted into `tools/atomic-write.mjs` (shared with the
orchestration-config writer, API unchanged). Engine unchanged; lineage head stays `1.3.0` (no
migration). AD-042 also records the documented AD-039 re-pin (`routerPlusMode` 28672 → 29696).

## 2026-07-04 — engine 1.13.0 · memory 1.11.0 · kit 1.33.0: lens slot-render — canon wording ships engine-only (AD-041)

The planning/review/process-fidelity lens now has ONE canonical home — the engine's
`agent-rules-lens` fragment plus its append-only prior store — and every other copy is a RENDER
of it: both `agent_rules.md` templates (the provenance intro), and every deployed
`docs/ai/agent_rules.md` via the kit's new heading-anchored `lens-region` reconcile (the 7th
stamp-independent upgrade reconcile + both bootstrap paths; a customized region is preserved
verbatim + flagged; cap-guarded; a too-old engine is a stated soft skip + a `status` caveat).
The 22-token × 4-file drift mesh is replaced by engine-side canon-presence + kit-side
render-parity against the known-canonical set. A future lens wording change is an ENGINE-ONLY
release — the AD-041 measurement clause watches the next ~5 canon changes. The repo release
harness gains `smoke-init --expect-file` (installed-file content assertions). Lineage head stays
`1.3.0` (no migration).

## 2026-07-04 — kit 1.32.0: approval-idle reduction — the opt-in `velocity --kit-tools` tier (AD-040)

Routine read-only kit-tool invocations stop idling on approval prompts, opt-in and honestly
labeled. `velocity --kit-tools` seeds 12 entries resolved from the running skill at seed time
(8 read-only tools wildcard · `run-gates.mjs` as one exact project-root-pinned byte-string,
advertised project-exec · 3 writer dry-run previews); the audited read-only core grows 18 → 31
by the AD-021 empirical probe method (`file` and `git cat-file` failed and stay hand-adds), in
lockstep with the PreToolUse hook; `set-recipe --write` now advises the one-time review-wrapper
hand-adds with quota honesty; the release flow gains a maintainer-chosen consolidated-ask option
(machine-local skill) with a deviation-voids-approvals staleness rule. Dead rules are prevented
by a new drift-guard test that matches every documented dispatch line against the seeded
byte-form. Details: [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md).

## 2026-07-04 — kit 1.31.0: SKILL.md progressive-disclosure split (AD-039)

The kit's 112 KB SKILL.md monolith becomes a ~10 KB router + 16 `references/modes/<key>.md`
verbatim mode bodies + 3 `references/shared/` point-of-use contracts, so every invocation loads
only its own read set (a daily `help` ~10× lighter, the worst path ~2.3×). Byte budgets and the
pointer conventions are pinned by the new `test/router-contract.test.mjs`; 7 content-coupled
guards re-anchored; packaging additive (tarball 96 → 115, exact-count-pinned); deployments
untouched (lineage head stays `1.3.0`, no migration). memory / engine / bridges unchanged — the
`package=all` dispatch of this release is the Issue-007 live proof (the unchanged packages'
Release steps must no-op cleanly).

## 2026-07-03 — engine 1.12.0 · memory 1.10.0 · kit 1.30.0 · bridges 2.2.0: review-recipe enforcement (AD-038)

Origin: a real council-substitution incident (Issue-010) + independent kit-user feedback — the
configured review recipe could be silently skipped, downgraded, or run before later edits, with no
way to detect it after the fact. The release makes the configured recipe impossible to miss, makes
"reviewed ≠ shipped" mechanically detectable, and turns grounding assembly into a command:

- **kit 1.30.0** — the machine-composed CONFIGURED-recipe line (`recipes.mjs --active-line` + the
  `set-recipe` post-write echo + the §1.1/handover template wiring); `/agent-workflow-kit
  review-state` (read-only receipt checker: fresh grounded current-fingerprint receipts per
  recipe-named backend, `--check` gate, never auto-seeded); `/agent-workflow-kit grounding` (facts
  assembler — Hard-Constraints slice + plan decision sections under the agy byte budget; WRITER
  honesty, scratch-only `--out`); the procedures advisor renders a populated grounding pre-step;
  bundled **bridges 2.2.0** append one JSONL receipt per successful review (canonical
  uncommitted-state fingerprint == the review-payload domain; codex literal verdict line; agy
  verbatim verdict + `factsHash`; continuations `fresh:false`, informational-only).
- **engine 1.12.0** — `planning.md` §7 gains the optional `## Decisions (locked)` row (+ a §8
  bullet): review-settled, executor-binding decisions get a canonical, machine-extractable home.
- **memory 1.10.0** — the installer verb-parity fold (the AD-034 cmp-keyed contract +
  never-downgrade gate, inline clone); both templates gain the §1.1 discovery step + the handover
  "Active recipes:" slot, byte-identical with the kit copies (new cross-package region-parity
  guard).

## 2026-07-03 — kit 1.29.0: an opt-in PreToolUse gate-approval hook (velocity scope C; bridges unchanged at 2.1.0)

- **The velocity residual is closed, opt-in.** `/agent-workflow-kit hook` places a self-contained
  PreToolUse hook and wires it into `.claude/settings.json`: a Bash command byte-exact to a gate
  declared in `docs/ai/gates.json` (invoked from the project root) is auto-approved with no prompt,
  and a seeded read-only command carrying a runtime residual (output redirection, command/process
  substitution, an `--output` write flag) now ASKS even where a settings allow rule would have
  silently passed it — proven live on Claude Code 2.1.185, recorded in **AD-037**. Exact matches
  only (never patterns — the rejected [[AD-021]] shape); never `deny`; a broken `gates.json` disables
  only the auto-approval, never the guard. The residual guard reads the whole command as a substring
  so a quoted or escaped form cannot hide it.
- **Kit-only, opt-in, reviewed at the diff.** Never auto-wired by `init`/`upgrade` (the AD-034
  refresh-not-place boundary); `/.claude/hooks/` joins the hidden-mode footprint; `uninstall` reports
  the settings edit and never removes a still-wired or customized hook; `status` gains one hook row.
  Council converged over four grounded rounds (codex + agy) — each round closed a string-scan
  obfuscation class or a TOCTOU/symlink window by code — ending codex **ship** + agy **SHIP**, 0/0.

## 2026-07-02 — engine 1.11.0 · memory 1.9.0 · kit 1.28.0: plans carry only checked syntax (bridges unchanged at 2.1.0)

- **A plan may carry only checked syntax.** The methodology's §9 "No code-mechanics in the plan"
  rule now has a hard boundary: a Step's exact paths + commands stay required and count as
  CHECKED because the plan's own Verification runs them against an explicit expected outcome or
  gate (merely running without asserting checks nothing); the only other syntax a plan may carry
  is a literal fixture/schema fragment a named test copies or validates. **Un-run, logic-bearing
  syntax** — control-flow, a regex, a glob, a grammar, an algorithm body, a mini-DSL — never
  lives in plan prose, however plausible or shell-verified it looks: a fold or draft that wants
  one writes the red→green test-as-spec at Execute instead. Origin: a 2026-07-01 incident where
  invalid bash (`[[ … == --help|-h ]]`) survived a review round inside an ephemeral plan — prose
  has no checker.
- **Four surfaces, one boundary, drift-guarded.** The engine canon (`planning.md` §9 +
  `procedures.md` plan-authoring step 5) and both `agent_rules.md` templates (byte-identical)
  carry the boundary; the two new tokens `checked syntax` + `logic-bearing` are pinned by all
  three guards (kit `lens-mirror`, engine `planning-canon` + `procedures-canon`), each proven
  non-vacuous by an injected red→green.
- **Nothing else moved** — no installer/tool/API change; bridges stay 2.1.0; deployment-lineage
  head stays `1.3.0` (content-only, no migration).

## 2026-07-02 — engine 1.10.0 · memory 1.8.0 · kit 1.27.0: cost-tiered execution (bridges unchanged at 2.1.0)

- **Every project gate is now ONE command.** The kit gained a generic gate runner
  (`/agent-workflow-kit gates` — `tools/run-gates.mjs`) over a per-project, hand-editable
  `docs/ai/gates.json` (seeded by bootstrap, ensured on upgrade, byte-identical template twins in
  kit + memory): a PASS/FAIL table, one machine-readable summary line, exit 0 iff all green,
  verbatim failing output, honest distinct outcomes for a missing/empty/malformed declaration.
  This repo's own matrix (unit tests · manifest validate ×5 · release scan · docs caps/index ·
  3 rotation checks · the release-skill existence gate) runs behind it — 9 gates, one exit code.
- **Mechanical work moved off the frontier lane.** `/agent-workflow-kit agents`
  (`tools/cheap-agents.mjs`) places three cheap-model subagent vehicles (haiku/low, read-only
  tools: mechanical-sweep, changelog-skeleton, gate-triage) on the velocity writer discipline;
  the engine canon (`orchestration.md` §5) now names the four **cost lanes** (L0 script · L1
  cheap subagent · L2 bridge · L3 frontier), the cheapest-adequate-executor rule, the
  no-guardrail-no-move rule, and the red lines that never move down; the `procedures` advisor
  renders the lanes at the point of use (additive `costLanes` in `--json`), drift-guarded on
  both sides.
- **The ADR cascade is a script now.** `agent-workflow-memory` ships
  `archive-decisions.mjs` (+ kit fallback mirror, byte-parity-guarded): the chained
  HOT→WARM→COLD `decisions.md` rotation with conservation checks and fail-LOUD refusals (bad
  heading, disordered ids, COLD exhaustion — always before any write); the deployed pre-commit
  hook now runs its `--check`; an absent `decisions.md` is a stated exit-0 skip.
- **Release mechanics live in the repo, not the kit.** New tracked `scripts/release/`:
  `version-sync.mjs` (all version sources per package compared; `--expect`),
  `dispatch-publish.mjs` (ordered per-package `publish.yml` dispatch via gh REST — ALL dry-runs
  green before the FIRST live dispatch, deterministic run correlation, kit LAST, stale
  `--expect` refused against the local tree, npm `@latest` + Release single-asset verification
  with bounded retry, distinct exit codes), and `smoke-init.mjs` (temp-HOME/`npm_config_*`-
  sanitized installer smoke). Wired into CI (unit glob + release-scan target). The kit ships no
  publish/dispatch/marketing logic — the boundary holds.

## 2026-07-02 — engine 1.9.0 · kit 1.26.0 (bridges bundled unchanged at 2.1.0)

- **A returning user's `init`/`upgrade` now leaves no stale bridge behind (all users).** Bridges are
  placed by the opt-in `/agent-workflow-kit setup`; once placed they were refreshed by NOTHING, so
  every bridge release left placed copies lagging silently — and no read-only surface could tell a
  lagging bridge from a current one. Now: `family-registry` compares placed vs kit-bundled versions
  (local files only — nothing checks npm) and reports behind / unknown / current honestly, with a
  tool-composed checked-scope verdict; `npx … init` and `Mode: upgrade` refresh proven-managed
  placed bridges (never place an absent one, never downgrade a newer one — each a stated line;
  `--no-bridges` opts out); the one-line backend-status comes verbatim from
  `recipes.mjs --status-line` instead of being agent-composed. **Both installers stop contradicting
  themselves:** the final verb states what was observed (installed / updated /
  refreshed-the-already-current) and the same-version note states facts — no more false "npx likely
  served a cached build". Kit `1.26.0` + engine `1.9.0`; memory unchanged; bridges bundled unchanged
  at `2.1.0`. AD-034.

## 2026-07-02 — kit 1.25.0 (bridges 2.1.0, bundled)

- **The bridge driving contract, guaranteed at the point of use (all users).** An agent running a
  recipe no longer re-derives how to drive `codex-review` / `agy-review` / `codex-exec` from wrapper
  source — a path that missed documented levers (agy's `--facts`/`--decided` grounding, the
  `agy-review --continue` round-2 delta) and wasted subscription runs. **Bridges 2.1.0:** each
  manifest's dispatchable role carries a machine-readable `contract` (exact invocation descriptors +
  grounding + continue + codex-exec's tiered guarded passthrough), and **all four wrappers answer
  `--help`/`-h` pre-preflight** (no CLI/login/git needed; first-argument-only, passthrough-safe) —
  the three dispatchable ones print the manifest contract; `agy-run` (probe role, never dispatched)
  ships a lightweight wrapper-authored help with no manifest pivot by design. **Kit 1.25.0:**
  `/agent-workflow-kit procedures` renders the full contract VERBATIM under every dispatched backend
  (council/reviewed AND `execute=delegated`); `--json` adds the additive `slots[*].contracts` field.
  Drift-guarded in both directions for the dispatchable wrappers — registry ⟷ manifest
  deep-equality, advisor ⟷ manifest and `--help` ⟷ manifest set-EQUALITY, plus a **source-level
  reverse guard** pinning each dispatchable wrapper's real parser arms to the manifest, so a wrapper
  change without the surfaced contract fails a test. Bridges ship bundled in the kit tarball — no
  separate publish.

## 2026-07-01 — memory 1.7.0 / kit 1.24.0

- **Humanize the deploy/version report (all users).** `/agent-workflow-kit upgrade|bootstrap` (and the
  memory substrate) stop leaking the internal `docs/ai` **structure-version** number into the happy
  path — it was un-actionable and appeared on every success, including no-ops, reading as smaller than
  the npm/GitHub package version. Now a no-op says **settings already current — no update needed**
  (rendered in the user's language) with **no** structure semver / stamp path / head-lineage wording; a
  fresh bootstrap keeps its "deployed and ready" framing. The number survives only where it is
  actionable — the never-downgrade STOP gate, the kit's explicit `Mode: status`, and (memory) an
  explicit user ask — **named "the `docs/ai` structure version"** (never "lineage head"), with a plain
  on-demand two-axes note. **Report-contract (prose) change only:** no logic, no migration, no
  lineage-head bump (stays `1.3.0`); pinned by new static contract tests in both packages.

## 2026-07-01 — engine 1.8.0 / memory 1.6.0 / kit 1.23.0

- **Mechanize the §9 review-loop discipline (all users).** The methodology canon turns the review-loop
  economics from deletable prose into guarded, point-of-use mechanism, so review loops **converge in ≤2
  rounds with a computed crossover signal** instead of churning. **Engine:** `planning.md` §9 gains a
  *Fold minimally* bullet (a self-consistency read; fold in ONE place); `orchestration.md` §4/§5 adds the
  **backend-divergence stop-signal** (divergence — one backend ships while another keeps revising mechanics
  — IS the crossover; it bounds the *rounds*, never drops a ready backend within one); `procedures.md`
  requires a per-round emission **{round N · finding-origin tally · per-backend verdict}** in both
  activities; and an all-mechanics/CI or prose-only artifact is routed at the right altitude via a *thin
  plan + diff-review* carve-out. **Kit:** `/agent-workflow-kit procedures` now prints the **explicit
  backend set** beside each recipe (`review: council → run every backend every round: codex-review +
  agy-review`) and a **review-loop economics block** for reviewed|council, surfacing the discipline where
  the advisor is invoked. Guarded non-vacuously by region-scoped canon tokens + the kit's two-set
  `lens-mirror` drift test; both `agent_rules.md` lenses (kit §2.5 / memory §2.6) carry the disciplines
  byte-identically. Deployment-lineage head stays `1.3.0` (no `docs/ai` migration).

## 2026-06-30 — engine 1.7.0 / memory 1.5.0 / kit 1.22.0

- **Harden the planning canon — process-fidelity + regression-free editing (all users).** Seven
  methodology invariants land in the kit canon and the deployed always-loaded lens, guarded by an extended
  non-vacuous drift test. **Process-fidelity:** *ExitPlanMode ≠ execute* (`planning.md` §6); *recipe
  fidelity* — Council runs every ready backend every round, dropping a ready one is a forbidden silent
  downgrade (`orchestration.md` §4/§5); and a *convergence bar* — a review loop is clean only at **0
  blockers + 0 majors from every named backend** (folding ≠ convergence). **Regression-free editing**
  (`planning.md` §9): *no code-mechanics in the plan*, *test-as-spec*, *characterize-first*, *heavy review
  at the diff*. Both `agent_rules.md` templates carry all seven in a generalized, byte-identical lens
  block; the kit's `lens-mirror.test.mjs` gains two scoped token sets (cross-all-four + template-scoped),
  proven non-vacuous. **engine → 1.7.0**, **memory → 1.5.0**, **kit → 1.22.0**; lineage head stays
  **`1.3.0`**.

## 2026-06-30 — antigravity-cli-bridge 2.0.0 / engine 1.6.0 / kit 1.21.0

- **Antigravity (`agy`) bridge grounded-review hardening.** A dedicated **`agy-review`** wrapper
  mechanizes the grounded-review contract (POSTURE + a model/cutoff GUARD + `--facts` + `--decided` +
  the artifact + a strict output shape), delegating execution to `agy-run` so the hard timeout, the
  subscription invariant, and a new single-argv byte ceiling (`AGY_MAX_PROMPT_BYTES`) live in one place.
  The bridge goes to **2.0.0** (review role → `agy-review`; two PATH wrappers). The kit (**1.21.0**)
  bundles the byte-identical mirror, probes the EXPECTED wrapper set in readiness (a stale install missing
  `agy-review` surfaces **DEGRADED**), and manages both wrappers in `setup` / `uninstall`. The engine
  (**1.6.0**) loosens the Issue-001 caveat — grounded review is a sound second opinion; the real
  service-stall risk is kept. `memory` is unchanged. Lineage head stays **`1.3.0`**.

## 2026-06-29 — engine 1.5.0 / memory 1.4.0 / kit 1.20.0

- **Right-altitude & code-grounded methodology institutionalized in the canon.** Two planning/review
  disciplines — right altitude (pin intent + invariants + acceptance; leave mechanics to Execute) and
  fold-by-code (read + cite the `file:line` before folding a finding), plus the convergence heuristic —
  now live in the engine canon (`planning.md` §9 + a §8 bullet; a terse §9 review-lens pointer in both
  `procedures.md` activities) and the deployed self-review substrate (a §2.x lens in both `agent_rules.md`
  templates). New guards pin them: a cross-package `lens-mirror` (shared vocabulary across all four files
  + the byte-identical template block, non-vacuous), a new engine `planning-canon`, and an extended
  `procedures-canon`. Lineage head stays `1.3.0`.
  - **`@sabaiway/agent-workflow-engine@1.5.0`** — `planning.md` §9 + §8 bullet; `procedures.md` terse §9
    lens in both activities; `test/planning-canon.test.mjs` + extended `test/procedures-canon.test.mjs`.
  - **`@sabaiway/agent-workflow-memory@1.4.0`** — `agent_rules.md` §2.6 lens (path-neutral; byte-identical
    to the kit block).
  - **`@sabaiway/agent-workflow-kit@1.20.0`** — `agent_rules.md` §2.5 lens; cross-package
    `test/lens-mirror.test.mjs` (region-scoped tokens + byte-identical block).

## 2026-06-29 — kit 1.19.0

- **One-command freshness + capability-adaptive `status`.** `npx @sabaiway/agent-workflow-kit@latest
  init` now refreshes the **memory substrate** and the **methodology engine** alongside the kit, so a
  returning user is no longer left with silently stale memory — a memory miss is a **loud DEGRADED
  success** (warning + exact recovery command + exit 0), `--no-memory` skips it, and bridges are still
  placed by `setup`, not `init`. The direct-CLI `status` view is rebuilt as a capability-adaptive
  `surface → view-model → renderers` pipeline (plain/ansi, `NO_COLOR`/`FORCE_COLOR`, width floor,
  ASCII fallback; `--format=<auto|plain|ansi|json>`, loud-reject parse), and the `--json` envelope
  gains an additive structural `installed[].refresh` `{ behind, recommend }`. Lineage head stays `1.3.0`.
  - **`@sabaiway/agent-workflow-kit@1.19.0`** — memory cascade in `bin/install.mjs` (`installMemory`,
    `--no-memory`, crash-proof degraded warning, drift-guarded cascade derived from `FAMILY_MEMBERS`);
    the status-presenter modules `tools/{labels,presentation,surface,view-model,renderers}.mjs` + the
    pure member-table leaf `tools/family-members.mjs`; `formatStatus`/`formatSettings` replaced by the
    pipeline; `SKILL.md` `Mode: status` reads `refresh` (the shared notes-based footers untouched).
  - **`@sabaiway/agent-workflow-memory`** / **`@sabaiway/agent-workflow-engine`** — unchanged, not
    republished (the kit refreshes the already-published versions).

## 2026-06-29

- **Agent-writable orchestration config + durable session/communication contracts (AD-025).** The
  per-project recipe config is no longer hand-edit-only, `setup` surfaces bridge versions, and the
  methodology canon gains read-at-start + a planning Definition of Done + a communication contract that
  reach the existing base via a canonical-refresh. Three packages bumped (lineage head stays `1.3.0`):
  - **`@sabaiway/agent-workflow-kit@1.18.0`** — new `/agent-workflow-kit set-recipe` writer
    (`tools/{orchestration-config,orchestration-write,set-recipe}.mjs`; previews by default; hardened
    atomic write; `procedures` never imports the writer); `setup` bridge-version surfacing + a re-detect-
    after-apply proactive offer + a `status` pointer; `inject-methodology` canonical-refresh + advisory.
  - **`@sabaiway/agent-workflow-engine@1.4.0`** — `references/procedures.md` read-at-start + plan-authoring
    Definition of Done + communication contract; the two slot fragments gain the matching clauses.
  - **`@sabaiway/agent-workflow-memory@1.3.0`** — agent-writable config note in the seed (seeds-when-missing
    / preserves existing; the in-place note refresh is kit-owned); `agent_rules.md` §2.5 Communication.

## 2026-06-27

- **Activity procedures — recipe-aware, configurable playbooks (AD-019).** A bare activity ("write a
  plan", "execute the plan") now has codified, recipe-aware steps + a per-project, user-configurable
  default recipe, composing over the AD-018 recipes (which stay read-only). Three packages bumped in
  lockstep:
  - **`@sabaiway/agent-workflow-engine@1.3.0`** — new `references/procedures.md` activity canon
    (`plan-authoring`, `plan-execution`; typed recipe slots; generic); the methodology slot fragment
    gained the one-line `/agent-workflow-kit procedures` auto-discovery route.
  - **`@sabaiway/agent-workflow-kit@1.14.0`** — read-only **`/agent-workflow-kit procedures <activity>`**
    advisor (`tools/procedures.mjs`): live engine read + `docs/ai/orchestration.json` validation + the
    resolved recipe per slot (graceful default vs loud override degradation). `status` multi-caveat.
  - **`@sabaiway/agent-workflow-memory@1.2.0`** — seeds the user-editable `docs/ai/orchestration.json`
    config (byte-identical to the kit fallback copy; conservative `solo` default + onboarding note),
    ensured stamp-independently on upgrade.

  The deployment-lineage head stays `1.3.0` (no deployed `docs/ai` structural change; no migration).
  Release tags: `agent-workflow-engine-v1.3.0` / `agent-workflow-kit-v1.14.0` / `agent-workflow-memory-v1.2.0`.
  See the per-package changelogs and AD-019.

## 2026-06-25

- **`@sabaiway/agent-workflow-engine@1.0.0` — first publish.** The canonical home of the
  `agent-workflow` planning methodology is now an installable, `available:true` npm package — no
  longer a declared, content-only stub. It ships its own `bin/install.mjs` (symlink-hardened),
  `capability.json` (`detect.installed` + `install.npm`), README/CHANGELOG/LICENSE, and the
  methodology canon (`references/`). The composition root (`agent-workflow-kit`) still consumes a
  byte-identical, drift-guarded mirror of this canon; the live `kit → engine` read and retiring that
  mirror land in the next slice. **No kit/memory republish**, and the deployment-lineage head stays
  `1.3.0` (packaging changes only the npm axis). Release tag: `agent-workflow-engine-v1.0.0`. See
  [agent-workflow-engine/CHANGELOG.md](agent-workflow-engine/CHANGELOG.md) and AD-015.

## 2026-06-22

- **`agent-workflow-kit@1.6.0` — methodology slot reconciliation + engine becomes the canonical
  methodology home.** `agent-workflow-engine` (still `available:false`) is now the single source of
  truth for the planning methodology; the kit keeps byte-identical mirror copies, pinned by a
  drift-guard test. The kit gains a stamp-independent `reconcile` operation (`ensureSlot` /
  `reconcileSlot`) that ensures the `workflow:methodology` slot exists and is filled on bootstrap +
  every upgrade — reaching legacy `1.3.0` deployments **without** bumping the deployment-lineage
  head. The kit fallback template now ships the empty slot. `agent-workflow-memory` is unchanged (no
  republish). See [agent-workflow-kit/CHANGELOG.md](agent-workflow-kit/CHANGELOG.md) and AD-010.

## 2026-06-21

- **First publish from the monorepo.** Released `@sabaiway/agent-workflow-memory@1.0.0` (initial
  standalone release of the memory substrate) and `@sabaiway/agent-workflow-kit@1.4.0` to npm,
  both with build provenance, in that order (the kit may delegate to memory at deploy time).
  Release tags: `agent-workflow-memory-v1.0.0`, `agent-workflow-kit-v1.4.0`.
- **Root CI workflows added** under `.github/workflows/`:
  - `publish` — manual dispatch for `memory`, `kit`, or `both` (with `dry_run`); runs the
    per-package preflights + provenance publish via the reusable `_publish-one`, always
    memory → kit.
  - `stats` — daily snapshot of per-package npm downloads plus shared repo signals into
    `stats/history.csv`.
  - `unpublish` — guarded admin unpublish with a `memory | kit` selector.

## Earlier

The family was refactored out of the standalone `agent-workflow-kit` project into this monorepo:
the memory substrate was extracted into its own package and the kit became the composition root
(detect-and-delegate, with a bundled fallback). For package history before the monorepo, see the
per-package changelogs linked above.
