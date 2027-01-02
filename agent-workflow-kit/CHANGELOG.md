# Changelog — agent-workflow-kit

Semantically versioned ([semver](https://semver.org)), newest first. The `version:` in `SKILL.md`
is the current release. `upgrade` mode reads a project's `docs/ai/.workflow-version` and applies
every `migrations/<version>-<slug>.md` newer than it, in semver order.

## 28.26.0 — the upgrade report names each of your plans the new kit would stop, and how to get it going again (AD-286)

A new kit version can ask more of a plan than the version you wrote it under. Until now you learned that in the middle of the work, when the plan was refused
at its tests or code. Now the upgrade report tells you at once.

- **Each stopped plan is named.** The report says which plan in `docs/plans` would be stopped now, what stops it and what to do about it.
- **A plan without your yes gets both ways on.** If the text you approved still stands, the approval is recorded again from its saved summary. Otherwise the
  agent asks for a new yes first. The report does not guess which case is yours: a plan you are still writing looks the same.
- **Nothing is changed for you.** This part of the upgrade edits no plan and records no yes. If it cannot read something, it says what, and the upgrade goes on.
- **No plans, one line.** With no plan in flight the report says so and continues.
- **You can ask at any time.** Run in your project's root folder, `node ~/.claude/skills/agent-workflow-kit/tools/plan-approval/cli.mjs report` prints the same list;
  `--cwd <dir>` names another project's root folder. It exits 0 when every plan was judged, stopped ones included, and 2 when a plan could not be judged or
  the list of plans could not be read.

The report covers the plans of the folder you upgrade, not those of other git worktrees, and it does not say whether the upgrade caused a stop.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade` in your project. No migration.

## 28.25.0 — the upgrade report stops handing you work your agent can do (AD-285)

The upgrade report called many edits "your own step", though your agent could make them: renaming a gate, adding a line to a hook, fixing a setting. If you
had your own pre-commit hook, it even told you to move that hook aside before the kit's scripts could be placed.

- **The agent carries the edit on your yes.** Such a line now reads `the agent's step on your yes`. The agent is told to show you the exact change first, to
  make that change and no other, and to run the report again.
- **Seven items moved to the agent:** setting up the backend a review recipe names, three repairs of the gate list, a gate that took the size check's name, a
  lost lint record, and a worktrees folder that points at your home.
- **Your own pre-commit hook stays yours.** The kit does not move, rename or replace it. The agent can place the kit's scripts beside it. To connect the
  kit's checks, the report prints the exact lines, and the agent adds only those you agree to.
- **Skipped checks say what to do as well.** A missing hook installer, a local attribution setting and old local permission entries now name the agent's
  step.
- **What stays yours has its reason.** Four items are left: two changes to your system for the sandbox, a new kit version, and connecting Jev with your key.

These are instructions to the agent. The kit does not check that it showed you the change; the next report shows whether the problem is gone.

For tools that read `recommendations.mjs --json`: the seven items have the lane `chat` instead of `user`, and their apply line opens with
`the agent's step on your yes`.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade` in your project. No migration.

## 28.24.0 — on a new project the upgrade report offers only what can run now and says what the rest waits for (AD-284)

On an empty or fresh project the upgrade report offered steps that could not do their work yet: a gate list with nothing to put in it and a size check
with no code to measure. They failed or changed nothing. The commit hook's checks, whose installer was not there yet, were listed as skipped checks, and
the report read like a breakdown.

- **An offer that cannot run yet is one waiting line.** It says what it waits for, for example until git tracks a source file. It is no offer, "apply
  all" never takes it, and the count of things that need attention leaves it out.
- **Nothing to remember or switch on.** Every run checks again. A waiting line can become an offer, disappear, or give way to a skipped check that
  explains your next step.
- **Five offers can wait:** the gate list, the gates that run no check of your project, the size check, the commit guard and the hook checks.
- **The verdict counts them apart.** A new project with nothing wrong now reads, for example, `nothing is broken — 16 optional
  recommendation(s), apply any you want; 3 offer(s) wait until they can run`.
- **After an apply the agent looks again.** After a change the agent checks again and presents only new items. Each new offer that needs your approval gets a
  fresh question. This continues until nothing changes or no new items appear.
- **A step that can be done.** For example, if Git tracks `src/main.py`, your only gate is the kit's size check and the kit finds no project check to add,
  the report asks you to declare your test, lint or build command. It used to offer a preview with nothing in it.
- **A test script held back says why.** When no gates are declared and a missing or outdated kit command leaves the preview empty by blocking your
  `node --test` script, the report names the file and how to fix it.
- **The size check says what to write first.** When the report offers to add the size check and there is no size config, it tells the agent to write one with
  your folders and file types first.

For tools that read `recommendations.mjs --json`: the answer has a new list, `waits`, always present, each entry `{ key, until }`. Exit codes are the same.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade` in your project. No migration.

## 28.23.0 — your agent opens the kit's procedures itself instead of stopping at a command only you can type (AD-283)

The kit's text in `AGENTS.md` sent your agent to `/agent-workflow-kit procedures`. Claude Code lets only you start that command, so an agent could stop in
the middle of work you had already approved, or advise you to change the skill's settings.

- **The agent opens a procedure itself.** `AGENTS.md` now names a plain `node` command for it. The skill's setting that keeps agents from starting it
  stays, and the text tells the agent never to advise changing it.
- **Other kit commands work the same way.** One new line in `AGENTS.md` says where the kit lies and tells the agent to follow a `/agent-workflow-kit`
  command by the kit's own files when a step needs it.
- **Your yes comes first.** Before such a command changes a project file, a setting or an installed tool, the agent is told to name every change and wait
  for your yes, unless you already asked for those very changes. This is an instruction to the agent; the kit cannot enforce it.
- **Each procedure says where its files are.** `procedures <activity>` opens with one line naming the folders of the kit and of the methodology files.
  Under `--json` it is the new key `locations`.
- **A leftover file is no longer silent.** If writing `AGENTS.md` fails and its temporary file cannot be removed either, the error names both failures and
  the file.
- **Your own text keeps its bytes.** In an `AGENTS.md` that is not saved as UTF-8, an update of the kit's part used to damage the letters around it. Now
  every byte outside the kit's part stays as it was.
- **A broken `CLAUDE.md` link is named.** A link written as `AGENTS.md/` leads nowhere, and the check now says so.

You can still type every command yourself, as before.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, which brings engine 8.11.0 too, then run `/agent-workflow-kit upgrade` in your project: it
rewrites the kit's part of `AGENTS.md` and leaves your own text alone. No migration.

## 28.22.0 — the Jev judge asks Jev 1.16 by default, the one version its vendor promises to keep (AD-281)

If you use the Jev judge (`jev-ask`) and never chose a version, it has been asking `jev-1.13.0`. Its vendor promises support for one version only,
`jev-1.16.0`, at least to 2028-12-16. That is now the default.

- **No version set: you move to `jev-1.16.0`.** Answers and their probabilities can shift between versions, so check any threshold you tuned on the old one.
- **A saved version stays.** The upgrade does not touch your `JEV_MODEL`. The judge offers `jev-1.16.0`, `jev-1.14.0` and `jev-1.13.0`.
- **To keep the old default,** set `JEV_MODEL=jev-1.13.0` through `/agent-workflow-kit bridge-settings`.
- **To follow the default,** unset `JEV_MODEL` there. The judge then moves to `jev-1.16.0` now and to each later default with its release.
- **If `JEV_MODEL` stands in your environment,** it beats the saved setting, even when it is empty: unset it there first, or neither change takes effect.
- **The mark `calibrated` moves with the default.** It says only that a run is on the default version; no measurement stands behind it, and the judge's own
  text now says so. A saved `jev-1.13.0`, marked calibrated until now, is marked uncalibrated.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`: it refreshes a judge bridge you already have, to 1.2.0, and places none you do not. No
migration.

## 28.21.0 — agents that wrote code are no longer sent back to check their own finished work: it caught nothing serious (AD-280)

Starting with 28.19.0, the main agent sent eligible agents back for one more run to check their finished code or tests a second time. We said we would
count whether that pays and take it out if it does not. It did not: on our next two stories five such runs caught no serious break, and later reviews
found six they had missed.

- **No extra run for a second check.** When the agents your main agent sent out have stopped, it reads their work at once. The way of
  working comes with engine 8.10.0, which the install command below brings too.
- **The check itself stays.** Each agent still checks its finished change once before it returns, by the same text, and returns each break it could not
  fix. Your main agent still checks its own change before staging it. The reviews stay as they are.
- **Your earlier edits are safer.** The short instruction for reading an agent's work had a restore rule of its own, which could undo a change you had
  made to a file before the agents started. It now points to the full rule, which leaves such files alone.

What it does not do: nothing new takes the place of the extra run.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, start a new agent session, then run `/agent-workflow-kit upgrade` in your project and say
yes in the chat: the upgrade rewrites the two executor agent files. This release changes no code rule, so it asks for no merge of its own; a project
with code rules of its own that comes from before 28.19.0 is still asked for that version's one merge. No migration.

## 28.20.0 — the Jev guide no longer advises three uses we dropped, and says about Jev what its vendor says today (AD-279)

`/agent-workflow-kit jev` ended with three prompts "where it pays". We had dropped all three uses ourselves, so the guide sent you to try what we do not
use. Some of its facts about Jev were wrong too.

- **The three prompts are gone, each for its own reason.** Finding the first real error in a red gate log was retired before any trial, because this
  project's gates now print their cause; its value for your own tools was never tested. Finding repeats among review findings was closed on a count that
  found hardly any; we never asked Jev. Finding paragraphs that restate a named rule was closed after a neighbouring question, not this one, was measured
  and failed: 7 of 10 broken paragraphs found, 15 of 60 sound neighbours flagged.
- **The facts follow the vendor's pages as read on 2026-12-31.** A choice or a score carries a confidence, a noul does not. The guide now says only
  that zero data retention is offered on request: the vendor's own pages differ on who may ask for it. The `jev-connect` note of the recommendations says
  the same. The price is named as the standard one, and most calls take about 100 ms.
- **The weaknesses are the nine the vendor lists**, tied to no model version. Two are new: instructions and criteria that ask for different things can
  confuse it, and it can lean toward the option that comes first. That questions in one request do not see each other's answers now stands apart.
- **The guide says plainly** that every text you put into a request is sent to the vendor.

If a script of yours reads `--json`: the envelope is now `"schema": 2`, and its key `prompts` is gone. Every other key keeps its name and place.
The `text` array grows from 17 to 20 strings. Update any code that relies on their positions.

What stays: the two steps, the connect command, the vendor skill and the judge bridge. The Codex and Antigravity bridges move to 7.1.3 and 9.1.2 because
their own test files changed; they work as before. To get it, run `npx @sabaiway/agent-workflow-kit@latest init`. No new command or setting, and no
migration.

## 28.19.1 — when the read of Codex's model list is killed by force, the warning no longer says it ran out of time (AD-278)

Before each run the Codex bridge reads the list of models your Codex offers. When that read was killed, for example because memory ran out, the
warning said "it exceeded 15s", and you could go looking for a slow network that was never the cause.

- **Exit 137 of that read is now called what it is.** The warning says that the read was killed by force, by its time limit or by the system, and that
  the exit code does not tell which. `codex-exec` and `codex-review` say the same.
- **A read that did run out of time** (exit 124) keeps its old text.

What it does not do: it does not find out who killed the read. It is still one warning line, and the run still goes on without the check of the model.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`: it refreshes the Codex bridge you have placed to 7.1.2. No new command or setting, and
no migration.

## 28.19.0 — each agent that wrote code is sent back once to check its own finished work (AD-276)

Since 28.16.0 the code rules ask whoever writes a change to check it once before handing it on. We read the eleven runs made since then: the rule was
in front of each of them, yet after the first draft all eleven together made at most three searches for something they had just added. So the check
now gets a moment of its own, and its text says more exactly what to look for.

- **Each writer goes back once.** When the agents your main agent sent out have stopped, each one that finished its change and can be resumed is
  resumed with a single task: check your finished change and fix what is broken. The way of working comes with engine 8.9.0, which the install command
  below brings too.
- **The check is sharper.** For each new function, constant, literal, fixture and case, the writer searches the change first and then the project.
  Case names, empty values, 0 and 1 need no search. For each new or changed check in a test the agent takes away what it guards and names what then
  fails. Each promise is tried with every kind of input it names.
- **The executor returns its whole result again** after that check, with what it fixed, what it left and why.

What it costs: at most one more short run per writer. What it does not do: it adds no tool, no gate and no list of what was checked, and the reviews
stay as they are. An agent that cannot be resumed, for example when its quota has run out, is judged as before. Whether it catches enough is
not proven yet: we count it on our next two stories that have such a run, and the extra run goes if it does not pay.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, start a new agent session, then run `/agent-workflow-kit upgrade` in your project and say
yes in the chat. If your project has code rules of its own in `docs/ai/rules/local/code-rules.md`, the upgrade asks your agent to merge them once
with the new text. No migration.

## 28.18.0 — a rules merge says which file's header to keep, so an upgrade done as the line says no longer ends in stopped commits (AD-275)

If your project has rules of its own, an upgrade asks your agent to merge them with the kit's new rules. The line that asks for it said "the
frontmatter is kept", but three files have a frontmatter, the header at the top. An agent that kept the one of your old merged file kept its old
line limit too. The rules check passed, and later the check of the documents' sizes could stop your commits.

- **The line now names the file.** For the code rules it reads: "the merged file takes the frontmatter of docs/ai/rules/code-rules.md, with a
  higher maxLines where the merged rules need more lines". Each theme names its own kit file.

What it does not do: no check compares the merged file's header with the kit's, the agent does the merge as before. A merge you have already
recorded is not changed: if it carries an old limit, you hear of it when the file outgrows that limit, or you replace it at the next merge.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade` in your project. No new command or setting, and
no migration.

## 28.17.1 — a Codex or Antigravity run killed by force is no longer blamed on the time cap (AD-274)

When the system killed a Codex or Antigravity run, for example because memory ran out, the bridge said that the run had "exceeded the hard cap".
For Codex it also told you to raise that cap, which does not help and lets the next run go on longer.

- **Exit 137 is now called what it is.** The message says that the run was killed by force, by the time cap or by the system, for example for lack of
  memory, and that the exit code does not tell which. It gives no advice to raise the cap.
- **Exit 124 stays the time cap**, with the same advice as before. The message now names the exit code too.
- **The Codex bridge's documents say the same**, and its troubleshooting list has an entry for the new message.

What it does not do: it does not find out who killed the run, and it sets no memory limit. Exit codes, receipts and retries are unchanged.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`: it refreshes the bridges you have placed, codex-cli-bridge 7.1.1 and
antigravity-cli-bridge 9.1.1. No new command or setting, and no migration.

## 28.17.0 — each Codex and Antigravity run says which model was asked for and what its CLI reports back (AD-273)

OpenAI can move a Codex request to another model while it runs. Codex says so in its own output, but the bridge passed nothing on, and its texts
called the model you had asked for the "actual" one. Now every run of the two bridges says on standard error which model was asked for and what its
CLI reports back, so a change of model that Codex names is no longer silent.

- **Codex, after every run of its CLI.** `agent model report: codex-review, asked for gpt-6.2-sol; the CLI reports a change of model: …` when
  Codex names a change, one line for each. Otherwise the line says that the CLI reports no model it ran on and no change of model, or that the
  run's output could not be read.
- **Antigravity, once before the run starts.** Its CLI never says which model it ran, and the line says exactly that beside the model asked for.
- **You hear of a change in the chat.** The texts the agent works from now tell it to say so in plain words, in the message that brings you the
  verdict or the work.
- **No text claims more than is known.** The posture banner and the receipts are now described as the posture asked for, not the actual one.

What it does not do: it does not prove that the model you asked for is the one that answered, since both CLIs can stay silent about that. It
stops no run, and a review whose model was changed still counts as a review. Agents that Codex or Antigravity start themselves get no line. We
could not cause a real change of model, so that case is proved by a test that replays the message in the form Codex 0.180.0 writes it.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`: it refreshes the bridges you have placed, codex-cli-bridge 7.1.0 and
antigravity-cli-bridge 9.1.0. No new command or setting, and no migration.

## 28.16.0 — whoever writes the code checks the finished change before handing it on (AD-272)

Mistakes the writer could have seen still reached the review: a second copy of a helper the project already had, a promise that breaks on one
input, a text elsewhere that kept the old name. Now the agent that makes a change reads it once more before handing it on, and fixes what is
really broken. The aim is fewer serious findings at the review. The review itself stays, and a smaller number of review rounds is not promised.

- **Five concrete questions, asked once.** The project's code rules gain a section, *Before the work is handed on*: does the project already
  have this function, constant or check; which input would break each promise; who still relies on the old name or text; does every file
  changed for the work itself keep the project's rules; does a fix hold the whole rule it restores.
- **Only a real break counts.** It names the rule or promise it breaks, or the input and the wrong outcome. Finding none is a normal end, and
  no list of what was checked is written.
- **What the writer may not fix is not lost.** The kit's executor agent returns it with its place and the reason, and the agent that leads the
  work settles it.
- **The tests stage of a story ends, like the code stage, only once no broken project rule is left there without a reason.**

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, start a new agent session in the project, then run `/agent-workflow-kit upgrade`
and say yes in the chat. The upgrade brings the new rules and, where the kit's agents are in use, the executor's new text. If your project has its own
rules for either theme, in `docs/ai/rules/local/code-rules.md` or `docs/ai/rules/local/story-sessions.md`, the upgrade reports that merge as pending:
have the agent merge your rules with the new text and record it. The merged file takes the frontmatter of the refreshed kit file, with a higher
`maxLines` where your merged rules need more lines; for the code rules the kit's number is 102. Your local files stay as they are. No new command or
setting, and no migration.

## 28.15.0 — your CI may run the whole test suite, and the commit guard accepts its answer (AD-271)

Before a commit the kit runs your project's whole test suite on your machine. Where that takes half an hour, you wait half an hour for every
commit, or go past the guard by hand. Now a project may let GitHub Actions run the suite instead, on exactly the files you are about to commit.

- **One setting.** The tests gate in `docs/ai/gates.json` becomes a kit command that names your workflow and the artifact it uploads. The agent
  writes both, the workflow's part and the gate, after your yes in the chat. A project that does not choose this meets no change.
- **What a final run then does.** `/agent-workflow-kit gates --final` makes a commit of your staged files, pushes it to a temporary branch
  `aw-ci/<commit>`, waits for the workflow, brings its coverage file back and deletes the branch. Your own branch and your files are not touched.
  A run already green for the same files on the same commit is taken as it is while GitHub keeps its artifact, so asking again then costs nothing.
- **What stays on your machine.** The check that the changed lines are covered and that every recorded proof of a fix still holds, over the file
  CI wrote. The commit guard then accepts the commit as it did after a local run.
- **Your other runs stay local and quick.** With a declaration valid for `--final`, a plain run and the run before a review omit
  the CI gate and say so in one line.
- **A red answer stops the commit** and gives the link to the run. A run with no answer, a sign-in that fails or a missing coverage file is never read as green.

To choose it, install the release with `npx @sabaiway/agent-workflow-kit@latest init`, then run `/agent-workflow-kit gates` and
ask for CI to run the tests gate. Before your yes the agent tells you what the choice costs. The main point: your code reaches the server before you approve the commit, readable by everyone who can read the
repository, and deleting the branch does not take it back. Every run also spends the minutes of all the jobs that the push starts.

What it does not do: it works with GitHub Actions on github.com alone, over `gh` with you signed in. It does not run a red job again by itself, and it judges
your suite only on the systems your workflow names. The kit never proposes this choice on its own. No migration.

## 28.14.1 — the commit guard no longer accepts a final run made on another commit (AD-270)

The commit guard promises that what you commit is exactly what the final gate run checked. It did not hold in one case. The run was green,
then your branch moved to another commit (a pull, a rebase, a commit of something else), and the same changes were still staged. The guard
let them through, although nobody had checked them together with the new commit.

- **The final run now records the commit it ran on.** If your branch is on another commit when you commit, the guard refuses, names both
  commits and gives the command for a new final run.
- **A damaged repository is not taken for an empty one.** Where git cannot say which commit you are on, the final run stops before its
  first gate and records nothing, and the guard refuses.
- **`core-evidence summary` and `/agent-workflow-kit now` show a final run only for the commit you are on.** The summary says why it shows none.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`. A final run recorded by an earlier kit does not name its commit, so the first commit
after the update needs one new final run. No project file changes and there is no migration.

What it does not do: a move to a commit with exactly the same files is refused too, and one more final run settles it.

## 28.14.0 — you start a story twice, not four times: after your yes one session goes all the way to the release (AD-269)

A story used to take four sessions, and you started each by hand: spec and plan, tests, code, then the diff review with the release.
Now there are two. The first ends when you say yes to the plan. The second writes the tests, then the code, has the change reviewed, and
finishes with the release and the cleanup.

- **Tests are still written apart from the code.** Tests and code share a session only where different writers write them, and no code is
  written before the tests are done. A code writer that finds a test wrong sends it back and does not edit it.
- **Where that cannot hold, you keep the extra session.** The same goes for the diff review: it follows the code in one session only where
  someone besides the main agent reads the change. A Solo project, or a program with no subagents and no review bridge, still starts these
  stages by hand.
- **A broken-off session picks up where it stopped.** The agent keeps one record file beside the plan and writes each fact there as it
  happens: what was handed out, which tests failed before the code existed, what each reviewer said. After a restart or a compacted
  conversation it reads that file and checks it against your files before it goes on.
- **Fewer repeated reads and runs.** The kit's own reviewer reads the change first, its findings are settled, and only then do the review
  bridges read it. A test suite that was green gets no extra run when the record shows that nothing it reads
  has changed; the gate runs each stage requires, a writer's own runs and the repeat after a rollback stay.
- **`/agent-workflow-kit tier`** explains the two sessions, and the executor agent's instructions say what to do with a wrong test.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade`. The upgrade replaces the kit's rule on
story sessions in your project with no question, an edit you made in that kit file included. Where you keep your own rule in
`docs/ai/rules/local/story-sessions.md`, the agent merges the two and shows you what changed. Where the kit's agents are in use, it also writes
the executor's two files anew, with no question. No project migration. Works together with engine 8.7.0, which `init` installs.

What it does not do: it does not promise lower usage, only fewer starts by hand. No code checks that the writers were different or
that the record was kept: the agent follows the rule, and the diff review reads the result.

## 28.13.0 — what your agent learns about the project is saved in the project, not in its private memory (AD-268)

Claude Code keeps notes of its own for each project in a folder outside it. Your decisions and the project's rules landed there,
where nobody else on the project sees them, no review reads them, and another machine does not have them. Now the kit says what
belongs where, and on Claude Code a small hook asks before such a note is saved.

- **One new rule in the kit block of `AGENTS.md`:** a note about this person or this machine alone stays in the agent's own memory.
  Everything else, and anything in doubt, is saved in the project: a code rule or a change to a kit rule in its file under
  `docs/ai/rules/local/`, another rule on how to work in `docs/ai/agent_rules.md`, another ruling of yours in `docs/ai/decisions.md`,
  and the rest in the file the Memory Map names. Every program that reads `AGENTS.md` gets the rule; the next upgrade writes it with
  no question.
- **A check on Claude Code:** a note in that memory folder is saved only when it holds the line `Private: person` or
  `Private: machine`. Without it the write is denied, and the agent reads where the knowledge goes or which line to add. It is a
  check, not a ban: a correct new private note written without the line is denied once, and goes through with it.
  In a trial on small projects the rule alone put a project ruling or rule in its right file, and out of private memory, in 7 runs of 12; with
  the check it was 12 of 12, and 12 of 12 again in projects where private notes stood already, and with neither 1 of 12. Notes about the person or the machine stayed private in every run.
- **Your old notes stay where they are.** Nothing scans or moves them; each is asked about at its next replayable edit that adds
  nonblank text. If you want them sorted now, ask your agent to do it.
- **How it is installed:** `/agent-workflow-kit upgrade` offers it as `memory-note` and writes it on your yes in the chat; `init`, run in
  a terminal from the folder of a project whose deployment is current, lists it with its other offers. Either way it writes the hook file
  `.claude/hooks/memory-note-check.mjs` and one entry in `.claude/settings.json`. The hook reads the write and, for an edit, the note
  itself. It approves nothing, writes nothing and makes no network call.
- **`memory-note-check.mjs` is now a kit file name** in `.claude/hooks/`: once the hook is wired, an upgrade writes its file over.
- **`/agent-workflow-kit uninstall` is safer with your settings.** For the gate hook, the stage write guard, the agent model report and
  the new hook it now gives one step per settings file: take out the commands that run them, and keep an entry that also runs a hook
  of your own. A settings file it could not read, such as a link, is named. The gate hook's file stays while a settings file still
  holds its file name or could not be read, however the path before the name is written, in a file with comments too.
- **The stage write guard** takes the place of Claude Code's folders from the same definition as the new hook, and three rare
  answers change. A link, that of the session's own folder included, is judged by the real folders on its way, a broken one too: on Node 22
  and 24 a link whose text goes up through another link was judged by the wrong place, so a code write could pass. A link whose text goes up
  from a folder that is not there leads nowhere, and a write through it is refused; so is one through a link to a name that is no UTF-8. A `CLAUDE_CONFIG_DIR` that holds `..` after a link is
  now read with the `..` taken out first also where the folder that gives is not there yet. A tool name that is no string is another tool.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade`. No project migration. If your project
uses the kit's lint and it can be refreshed, the upgrade offers that refresh until you take it, because the shared list of ignored
files changed. On your yes it records the old violations of each changed check again, those in uncommitted files too, so read the
files the preview names before you say yes. Works together with memory 12.5.0.

What it does not do: the hook makes the agent declare a choice and cannot tell whether the choice is right. It does not see a note
written by a shell command, a memory folder moved by `autoMemoryDirectory`, a `projects` folder, a project's folder in it or its `memory`
folder that is itself a link to a place that is no memory folder there, other private places such as your own `CLAUDE.md`, or a fact
written straight into the index `MEMORY.md`. An edit it cannot replay goes through. In programs other than Claude Code only the rule in
`AGENTS.md` works.

## 28.12.0 — after each agent run you can see which model it started on (AD-266)

You name a model for an agent, but nothing told you which one the run got. A family name such as `opus` leaves the version open,
and Claude Code's own settings can replace an exact version without a word. Now a small hook for Claude Code reports it
after each agent run, for your own agents, a plugin's and the built-in ones alike.

- **The main agent gets one line after every run:** the model that was asked for and the model Claude Code reports.
- **You get a warning when it matters:** an exact version was asked, such as `claude-opus-5-6`, and Claude Code reports another
  model, for the start or for a later part of the run, or no model for the start. A family name is never compared, so no warning
  comes even when another family ran; `every-run` below shows you that run.
- **To see every run yourself,** set `"agent-model-report": "every-run"` in `docs/ai/vehicles.json`; `differences` is the default. It
  acts from the next agent run. Update the kit on every host first: an older kit refuses the file with this key.
- **How it is installed:** `/agent-workflow-kit upgrade` offers it as `agent-model` and writes it on your yes in the chat; `init`, run in
  a terminal from the folder of a project whose deployment is current, lists it with its other offers and writes them on one yes; a
  project of an earlier deployment it sends to the upgrade. Either way it writes the hook file
  `.claude/hooks/agent-model-report.mjs` where it is absent or differs, and one entry in `.claude/settings.json`. The hook reads the payload of the run, that agent's
  file and `docs/ai/vehicles.json`. It blocks nothing, writes nothing and makes no network call.
- **`agent-model-report.mjs` is now a kit file name** in `.claude/hooks/`: once the hook is wired, an upgrade writes its file over.
- **`/agent-workflow-kit uninstall`** names the hook in each settings file that mentions it, with the edit to make by hand.
- **The stage write guard's own command** now refuses an empty `--cwd`; before, it took the current folder.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade`. No project migration. If your project
uses the kit's lint and it can be refreshed, the upgrade offers that refresh until you take it, because the shared list of ignored
files changed. On your yes it records the old violations of each changed check again, those in uncommitted files too, so read the
files the preview names before you say yes. Works together with memory 12.4.0.

What it does not do: it repeats what Claude Code reports and checks nothing itself, and it neither chooses nor corrects a model. A
background run is reported at its start, so a later change of model is not seen, and a resumed agent gets no line. The
asked model is unknown when the call names none and the project's `.claude/agents/` has no `<name>.md` or `<name>.local.md` of
that agent. If a managed agent definition, or one given with `--agents`, wins over the project's file, the hook does not see it:
when the call names no model, the asked model it reports, and so a warning, can be wrong. On another model provider the reported
name can have another form, and the warning then appears though the model is right. Where the line of a run started inside a
subagent arrives, and how the VS Code panel shows your line, were not measured. Codex, Antigravity and other programs are not covered.

## 28.11.0 — the final run no longer starts your tests after a check has already failed (AD-265)

When a check failed in `run-gates --final`, the run was already lost, but the kit still ran the whole test suite after it. On a
project with long tests you waited for the full suite to learn about a failure found in the first minute. Now the final run
does not start a tests gate once a gate before it has failed.

- **What counts as a tests gate:** the kit's own command `node scripts/agent-workflow/run.mjs unit-tests`, bare or behind the
  package-manager prefix the kit writes, with nothing after it but your test paths. Mark any other suite with `"lcovProducer": true` in
  `docs/ai/gates.json`, one that adds a flag or another command included. The coverage checker and every other gate still run after
  a failure, so one run still shows all the other checks that are red.
- **What you see:** the tests gate prints `NOT RUN (red before it: <ids>)` and its table row says `NOT RUN`. The summary line counts it
  neither as passed nor as failed. The run is red and exits as it did before, and its receipt does not let a commit through.
- **How to gain more:** only the checks that stand before the tests in `docs/ai/gates.json` can save you the wait. After a final run
  that ran the tests while a later gate other than the coverage checker failed, the agent offers once in the session to move the tests
  gate past the last such gate, only where it is sure that no gate's answer depends on the order. It edits the file only on your yes.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade`. There is nothing to set and no
project migration.

What it does not do: the kit never repeats only the tests that were red. A tests gate that starts runs its whole command, and no result
is carried over from an earlier run. The runner keeps the order you declared. A plain run, `--only` and `--pre-review` work as before.

## 28.10.0 — you choose the model of every kit agent, as a family or as an exact version (AD-264)

**Update the kit on every host that works on the project before you use this.** An older kit refuses the new `author` and `cheap`
sections, and a `fallback` equal to `model`, so it cannot read `docs/ai/vehicles.json` at all. It also refuses the whole
`docs/ai/orchestration.json` when a review lens in it names a model with a hyphen.

Until now only the executor and the bundled review lens took their model from `docs/ai/vehicles.json`; the author and the
three agents for mechanical work had theirs fixed. Now that one file sets the model and effort of all six bundled agents.
If you change nothing, every one of them keeps the model it has today.

- **Two new optional sections:** `author`, and `cheap`, one setting shared by `mechanical-sweep`, `changelog-skeleton` and
  `gate-triage`. Each takes `model` and `effort`. Without them the author stays on opus at high effort and the other three on
  haiku at low effort.
- **A model is a family name or an exact id.** A family, such as `opus`, is the version Claude Code gives, which is the session's
  own version when the session runs that family, and it moves with Claude Code. An exact id, such as `claude-opus-5-6`, stays
  until it retires, and you then name another.
- **A review lens you add to a review slot takes an exact id too:** `review-lens:claude-opus-5-6:high`. A model with a dot or a
  capital letter is still refused, and the refusal now says why: the name becomes a file name.
- **`fallback` is any model now,** an exact id or the same one as `model` included. The kit writes it into a new agent file,
  `.claude/agents/executor-fallback.md`: the same executor, for the one retry after its model's quota limit.
- **`executor-fallback.md` is now a kit file name.** The upgrade writes over a file of your own with that name; the preview names it
  first. Keep an agent of your own in `.claude/agents/<name>.local.md`, with a `name:` of its own.
- **The `agents` report** prints the model, the effort and their source for the executor, the review lens, the author and the
  cheap agents. The writer now stops, naming the cause and writing nothing, when it cannot read the project folder or when the
  kit's own set of agent files is not whole.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade`, which places
`executor-fallback.md` where the kit's agents are already in use. To set a model, edit `docs/ai/vehicles.json` by hand and run
`/agent-workflow-kit upgrade`. Claude Code picks a written agent file up within seconds; a session that does not watch the
folder picks it up at its next start. No project migration. Works together with engine 8.6.0.

What it does not do: the kit does not check that an id exists or that the model takes the effort, and it does not yet tell you which
model a run used. An existing `docs/ai/vehicles.json` is not rewritten, so its note keeps the old words; `/agent-workflow-kit agents`
describes the new sections.

## 28.9.0 — the review of a plan no longer hands its open findings to you (AD-263)

When the review of a spec and its plan, or of an epic, ended with a finding still open, the agent brought that finding to you,
and you had to judge a mistake in the agent's own text. Now the agent settles it. You decide the goals: your yes on the
plan and your go on the epic. It works together with engine 8.5.0 and adds no command, no gate and no setting.

- **Every blocker and major still open after the last round has one next step:** it is answered where it is disputed, cut where the
  goal does not need it, or fixed. A genuine minor goes to the debt queue. A project-rule break in a first-level file counts
  as a major.
- **No fix goes in unread.** If a reviewer raised the finding, that reviewer is asked about the fix. In a spec and plan review, the
  reviewer who raised it re-reads the result. If that reviewer gives no complete re-read or no reviewer raised the finding, another
  reviewer named by your recipe re-reads it. If none does, the agent re-reads it. In an epic review, the sole reviewer re-reads the
  revised brief. Once that reviewer has given any answer on the brief, the agent takes over any read the reviewer can no longer
  make or complete.
- **You see what was cut:** the summary you approve a plan by names each cut, and so does the ask for your go on an epic.
- **Where nothing holds, the work stops,** and the design question behind the finding goes to a design consult. The spec and plan
  session now offers a design consult and an epic session among its next stages.
- **What still comes to you from a review:** an epic over which no reviewer gave any answer, and a choice that a design
  consult leaves open.
- **The `procedures` mode page** now names the list of reviewers a review slot accepts in the config file, and the inputs that end
  in exit code 1 or 2.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`. This release requires no project migration.

What it does not promise: the route rests on the text the agent reads and on the reviewers; no code enforces it. There is no
limit on how many times a fix is asked about and read again after the last round.

## 28.8.0 — a ready fix of a released defect can ship the same day (AD-262)

A fix that was ready still had to pass four sessions, a review of its plan among them, before your users could get it. Now a
repair is one session: a short plan you approve, a test that fails on the released version, the fix, the full review of the change and
the release. It works together with engine 8.4.0 and adds no command, no gate and no setting.

- **What counts as a repair:** a released version breaks something it already promises in its contract, its help text or a
  document it shipped, and the fix makes it keep that promise. New behaviour or a changed promise is ordinary work and
  still takes the four sessions.
- **What you approve:** a short plan that quotes the promise and names the released version, the input and the wrong outcome. No
  test and no code is written before your yes. That yes also leaves the old rule breaks in the text the fix does not move, and
  the layout, of the files the plan names for it as they are; they are written down as debt.
- **The test comes first.** It has to fail for the reported reason on the released version and on the current commit, and
  both runs are recorded before the fix is written. Where it passes on the current commit, the fix is already there, and
  the test ships with it.
- **The change stays small.** It holds the test, the fix, the edits the fix makes unavoidable, a corrected quoted value, the version
  and changelog lines and the tracked records. Another defect the released version already had becomes its own queue row.
- **Every reviewer your recipe names still reads the whole change,** and is asked whether it adds behaviour or changes a promise.
- **Unfinished work in the way:** you are asked which goes first. Work set aside is copied and checked, and put back after the repair.
- **An unedited copy of the story-sessions rules theme from 28.7.0 is recognized,** so the upgrade replaces it and does not
  report it as your edit.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade` and say yes in the chat. If it
reports a rules merge as pending, have the agent complete the merge and record it.

What it does not promise: the order "test first, then the fix" rests on the rule text and the reviewers; no code enforces it. How
much time a repair saves is not measured.

## 28.7.0 — a review of your changes ends by itself (AD-261)

A finished fix could wait for hours, because a new round of review read the whole change again and found
something else in the old text. Now each reviewer reads the whole change once and is asked for every break it can find; after
that it reads only what moved. The review ends when no known finding remains open, every reviewer your recipe names has
approved the current version or has an unavailability record the commit check accepts for that version, and the version meets every
requirement of the commit check. Its findings are settled by the agent and the reviewers, not handed to you. It works together with engine 8.3.0 and adds no command, no gate and no setting.

- **One whole read, then the moves.** Every reviewer gets the whole staged change once. A later read covers the difference
  from the version that reviewer last judged, and what that difference breaks elsewhere. A file is read whole again only
  where the first read does not cover it.
- **A finding has to show its break:** the broken rule or promise beside the text that breaks it, or an input and the wrong
  outcome. The review subagent now reports every break, the minor ones too, and its verdict follows from what it lists.
- **A fix that fails twice is replaced, not patched.** A second finding on one fix makes the agent settle the missing
  decision and replace the fix, or take out a part the change does not need.
- **No limit of rounds, and no finding of this review sent to you.** Where no fix holds, nothing ships and the work stops
  with the finding named; the design question goes to a spec session or a design consult. A small real defect goes to the
  debt list and does not start another read.
- **One question fewer.** The question put to a reviewer before a fix is skipped when every reviewer who raised any finding the fix addresses has already given or accepted that exact text and no
  flow chain is armed. A project with an armed chain, or with a flow store that cannot tell, keeps the question; an armed chain keeps its own round limit too.
- **`procedures plan-execution` reads the flow store even where your config has no flow block,** since an adopted flow chain binds the
  question before a fix by itself. An unreadable or malformed store is named with its file and the cause: in the chain line where a flow block is set, in
  one warning otherwise.
- **An unedited copy of the lens or story-sessions rules theme from 28.6.0 is recognized,** so a later upgrade replaces it and
  does not report it as your edit.

To get it, run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade` and say yes in the chat: the
upgrade brings the two rules themes and the review subagent's new text. If it reports a rules merge as pending, have the agent
complete the merge and record it.

What it does not promise: that no break is left. A break every reviewer missed at the first read ships until its file is
edited again. The codex bridge still receives the whole change and is held to the moved part by its instructions alone. That a
failed fix is replaced rests on the agent; no code enforces it. The review of a spec and the review of an epic keep their two rounds.

## 28.6.0 — the rules ask for the decisions before the first line of code (AD-260)

Much of what a review finds at the end was never decided at the start: what happens when a read fails, which existing
helper to take, which wrong code a test is there to catch. This release asks for each of these before the code is
written, in a place the workflow already has. It adds no command, no gate, no setting and no new file for you to keep, and no rule
gets softer. It works together with engine 8.2.0.

- **The code rules' Tests section has four new rules.** A case starts from the nearest wrong code it must catch and compares
  the whole expected value; an expected value never comes from the module under test; each kind of test shows its own proof;
  and before a test is changed or deleted, each old assertion is matched with the one that now catches the same break, or
  with the approved contract change that retires it. The story-sessions theme now points to that section.
- **The code session ends on the rules, not only on green tests.** The code stage's prompt says to write by the project's
  rules, and its done line asks that the self-review leave no rule break in a first-level file neither fixed nor reasoned.
- **The executor subagent keeps your project's rules.** It reads them before its first edit, runs only the suites and gate
  commands its brief names, and reports each code file it touched with no mapped suite as unchecked. It also takes your
  project's own attribution rule from `AGENTS.md` instead of carrying one.
- **The review brief asks about a changed or deleted test one old assertion at a time,** never with one answer for the whole test, and the
  question put to a reviewer before a fix now carries the decision the fix settles and every place the search found.
- **An unedited copy of the three rules themes is recognized.** The bodies of code-rules, story-sessions and lens that
  28.3.0 shipped are in the kit's catalog, so an upgrade replaces them and does not report them as your edits.

To get it, before your next work session run `npx @sabaiway/agent-workflow-kit@latest init`, then `/agent-workflow-kit upgrade`
and say yes in the chat: the upgrade brings the new rules themes and the executor's new text. If it reports a rules merge as
pending, have the agent complete the merge and record it, so that your project's Tests section holds the proofs this release points to.

What it does not promise: a state nobody thought of, a race between two calls or wrong arithmetic can still get through, and
no text makes breaking a rule impossible. The reviews and gates of today all stay.

## 28.5.0 — agy defaults to Gemini Helium (Medium) and review runs set tool deny rules (AD-259)

If you have no model override and your `agy models` catalog lists `gemini-helium-medium`, the bridge selects Gemini Helium
(Medium) by default. Before, the shipped default used a name agy has since dropped, so every `agy-run` and `agy-review` of a
user who had set no model was refused before it started, wherever agy's model list could be read and no longer held that
name. This release carries antigravity-cli-bridge 9.0.0; `npx @sabaiway/agent-workflow-kit@latest init` refreshes a placed
bridge and keeps your `AGY_MODEL`.

- **The default is now another model,** Gemini Helium (Medium), by its id `gemini-helium-medium`; before it was Gemini 4
  Hydrogen (High), which agy now lists under another display string. To keep it, set `gemini-4-hydrogen-high` with
  `/agent-workflow-kit bridge-settings`, where your agy offers it.
- **A model has two names, and either works:** the id or the display string of one line of `agy models`.
  `/agent-workflow-kit bridge-settings` shows both for every model agy offers and sets either one. In `--json` an agy
  entry's `model` is now the id; the display string it used to hold is in the new `display`.
- **A review's own run settings carry deny rules for file edits, file reads and shell commands.** Before, only the prompt
  asked for that. The denial is measured on agy 1.6.2 with no allow rule in your own agy settings; other tools, a web
  search among them, are outside these rules. `agy-run` on its own adds no such settings.
- **MAJOR for the bridge: `agy-review` needs agy 1.5.7 or newer.** When it names your version as too old or unreadable, or
  says agy has no `--settings`, run `agy update`. It also refuses a relative or empty `PATH` entry at or before the one
  that holds agy, and names the entry to fix.
- **A denied tool is named.** A review that fails without a verdict or without its delivery proof prints the actions agy
  denied; a large review stops at the first denied part that came back empty, before it spends the next turn.
- **A process agy leaves behind no longer hangs the model list by holding its output open:** the wrappers do not wait for
  it, and `bridge-settings` gives up at its time limit and says the list is unreadable. `agy-review`'s version and flag
  checks now have a time limit too. A direct `agy-run` limits its model-list read only where `timeout` or `gtimeout` is on `PATH`.
- **`bridge-settings` now also finds an agy that stands only in `~/.local/bin`,** as the wrappers do.
- **codex-cli-bridge 7.0.1** changes no command and no setting: its bundled tests were rewritten, and its guide no longer
  names model vendors agy may not offer.
- **`AGY_MAX_PROMPT_BYTES` written with leading zeros** is read as a decimal number, so its cap holds.

What you may need to do with a saved model:

- A saved name that agy has renamed is refused with the list of offered models; set it again with
  `/agent-workflow-kit bridge-settings`. The kit never guesses the new name.
- If you set `AGY_MODEL` only because an earlier refusal told you to, you can unset it and take the default.
- A display string in the settings file beside the id of the same model in the environment counts as a one-off model, and
  `agy-review` refuses it as before; use one spelling in both.

## 28.4.0 — the kit's lint fits the versions a project already has, and npm's own check stands beside the install line it prints (AD-257, AD-258)

**Exact releases of TypeScript 5 and of ESLint 9 from 9.24.0 fit the kit's lint version bounds.** Before, the kit's
lint asked for the very versions the kit itself was tested with, so a project whose packages take TypeScript 5 only
was offered TypeScript 6.0.3: the install warned and exited 0, and the next clean install failed. Now each pinned
package carries the range the lint really runs on, with its reason, and npm's own check judges the install the kit
prints. MINOR: no file, command or setting of yours changes form, and a project the kit stopped on over one of these
versions now fits.

- **What fits:** TypeScript from 4.8.4 up to, not including, 6.1.0, the versions the pinned typescript-eslint declares;
  ESLint from 9.24.0 up to, not including, 11.0.0. The other three packages keep their lowest versions: older ones are
  not tested. ESLint 9 does not report a component used in JSX above its declaration in a JS file.
- **Which versions the kit's install line asks for:** never a TypeScript installed at the project root, and never a
  package above its supported range. Adopt and refresh stop when a needed installed package falls outside the supported
  exact releases and report the bounds and reason. Only a needed package other than TypeScript at an exact release below
  its minimum can be offered a move. If the project has TypeScript files and TypeScript is neither installed at the root
  nor declared in its `dependencies` or `devDependencies`, the kit can offer its tested version, 6.0.3.
- **npm's check beside the install line:** on an exact npm release from 10.6.0 up, with a readable regular
  `package-lock.json`, a preview that prints an install line first runs `npm ci --dry-run --offline --ignore-scripts`.
  Where that is green, the preview prints the same check for after the install. On your one yes the agent keeps
  `package.json` and the lockfiles, runs the install and runs any printed check only if the install exits 0. After a
  failed install or a red check it puts the kept files back and the item stays pending; after a red check, once every
  kept file is back and compared byte for byte, it also runs your own `npm ci` and relays what npm printed. Where the
  check is already red before the install, or cannot be made (pnpm, Yarn 1, an older npm), the preview says why and
  nothing is blocked. The answer is npm's under your npm settings: with `legacy-peer-deps` on, npm lets a conflict
  through.
- **At an npm workspace root the install line carries `--workspaces=false`:** where your npm settings select a
  workspace, npm refuses before it writes, and no member's `package.json` changes.
- **`ESLINT_USE_FLAT_CONFIG=false` under ESLint 9** stops the adopt and the refresh by name, since ESLint then cannot
  read the kit's config.
- **An empty `--cwd`** of `kit-lint-adopt/cli.mjs` is a usage refusal, exit 2; before, it ran over the current folder.
- **Clearer stops:** an unreadable `--cwd` exits 2 naming its cause, a failed keep or a failed read of the kit's own
  lint files names the file, and a preview says what is true of it, that the kit itself writes nothing.
- **The first refresh after this upgrade names every lint check as changed, once:** the kit's shared lint files moved.
  On your yes it records the old violations of each check again, those in uncommitted files too, so read the files the
  preview names before you say yes.
- **Inside the kit:** `tools/kit-lint-adopt/` is split into its parts `project/`, `state/` and `run/`.

## 28.3.0 — a test is written only where no existing test already catches the break, and every text points to one rule (AD-256)

**The agent stops writing tests that check nothing new.** Before, the kit's texts told the agent that every scenario
gets a new test that fails first, so a story added a case even where an existing one already caught the break, and a
coverage miss was fixed by a test that only ran the line. Now the code rules' Tests section is the one place that
says what a test must be, and it sets one order: a break is caught by an existing case, unchanged; else by a
tightened case or a new row of the table that owns the behaviour; by a new case only where none does. Every other
text points to that section, and each kind of test shows its own proof. MINOR: the upgrade refreshes the changed
rules, and a theme with your own local rules is merged as before.

- **`references/rules/code-rules.md`, the Tests section** holds seven rules: one table per kind of case; no
  network beyond loopback, no clock, and no case waits real time where an injected outcome serves; a fixture several
  cases share is built once; only this project's code is tested, and the words of a doc or help text are pinned only
  where a contract or a consumer depends on them; a case asserts an outcome, and a check another case already makes is
  a duplicate; a child process runs only for an entry file's wiring, once per exit class and stream the entry maps,
  one run passing an argument whose loss changes the outcome; and the order above.
- **`references/rules/story-sessions.md`**: the tests session makes its tests in that order, and each shows the proof
  of its kind: a test of new behaviour fails for its scenario's reason; a characterization pin names the unintended
  change it catches; a rewrite that keeps the checked contract names the break of the case it replaces, still caught;
  a scenario an existing case already catches adds only its marker, naming that case and its assertion.
- **The upgrade knows the bodies it replaces.** The rules catalog gains code-rules 24.6.0, story-sessions 28.0.0 and
  lens 28.0.0, so a copy the previous release laid down is refreshed, never reported as edited by you.
- **`coverage-check`'s remedy** for an uncovered line now says: delete a line no input reaches, and assert any other
  in a case made in that order; a case that only executes the line is no remedy. A changed file nothing ran is
  reached by its suite or named in the declared list; a fail-closed refusal branch is reached by an injected failure
  whose case asserts the refusal. `references/modes/coverage-check.md` says the same.
- **The review brief** (`procedures` rules brief) asks, for every test a story adds, changes or deletes, which break
  only it catches and whether it is the cheapest form the Tests section allows; a deleted test names the case that
  still catches its break. Each touched test file's time is copied from the last test report as a signal to read the
  file, never a finding alone.
- **The tests and code session templates** say the same: the tests stage asks for the proof of each test's kind; the
  code stage forbids a branch no test of the plan asks for, whose test goes back to a tests session.
- **The executor vehicle** (`references/agents/executor.md`) points a failing suite or gate to the engine's
  plan-execution gates step, which now holds every rule about runs.

## 28.2.0 — the coverage check judges a copy of a file at its original while the two are byte-equal (AD-255)

**A project that keeps byte-equal copies of its files can run their tests once and still pass the coverage
check.** Before, `coverage-check` judged a changed copy (a mirror) only by its own lines in the lcov, so a project had
to run the copy's tests a second time, at the copy's path, or the copy read as never executed. Now a project may name
its pairs in `docs/ai/coverage-mirrors.json`, `{ "schema": 1, "pairs": [{ "canon": "<repo path>", "mirror": "<repo
path>" }] }` (a folder pair ends both paths in `/`, a file pair neither), and a changed mirror is judged at its
canon's lines while both are regular files reached through real folders and their bytes are equal; a mirror that
differs, or whose canon is gone, is judged as itself. Without the file nothing changes. MINOR.

- **Strict, like the declared list.** An unreadable, malformed (a duplicate key included) or link pairs file, an
  unknown or missing key, schema other than 1, an unclean path, a pair mixing a file end with a folder end and a
  mirror that equals or overlaps its own canon or another pair's end each fail a run that reads an lcov (exit 1)
  naming `docs/ai/coverage-mirrors.json` and the defect.
  The file is read without following a link and without blocking on a FIFO. The declared list
  (`coverage-declared.json`) judges a mirror by the same canon lines.
- **Stated residuals.** A mirror or canon larger than 64 MiB is not compared, so its mirror is judged as itself. The
  pairs file is not bound to the final run's receipt, and a canon git ignores lies outside the tree fingerprint, so a
  change of either between the coverage run and the check is not seen.
- **`--help` and `references/modes/coverage-check.md`** name the pairs file and the compare cap, and say what is true of the machine
  lines: `lcov-sha256=` and `attested=` ride only a run that composes a verdict block.
- The kit's copy of memory's shared locations follows memory's: `COVERAGE_MIRRORS` names the pairs file.

## 28.1.0 — the unit-tests run takes its bounds from one file you fill, and coverage is read only in the final run (AD-254)

**A unit-tests run now caps each test process's heap and ends a run that outlives its guard.** Before, the `unit-tests` run had no memory cap and no time
limit, so a runaway test file could exhaust the host's memory, and every run collected coverage. Now the kit asks you
two values once and writes them to `docs/ai/test-bounds.json` (schema 1, `heapMiB`, `hangGuardSeconds`; proposed 1024
MiB and 1800 seconds): each test process's heap is capped, a run that outlives the guard is ended with all its
processes, and the number of files run at once is lowered to what free memory holds. Without the file a run is
unbounded, as before; no gate's cmd is edited. MINOR.

- **The bounds offer.** The init fill and the upgrade's `gates-migration` step offer the file while it is absent, the
  gate runs the kit command and the deployed command is this kit's (`references/modes/gates.md`, `upgrade.md`); a
  value out of range is named with its range and asked again; a no writes nothing, and the upgrade report says which.
- **Coverage only in `run-gates --final`.** The `unit-tests` lcov reporter rides only the final run, which exports
  `AW_LCOV_FILE`; `coverage-check` reads no lcov without it and says so in one note line, so a stale lcov another
  tree left yields no finding. Inside the gate matrix the run's full report, every file's time included, goes to
  `<git dir>/agent-workflow-test-report.txt`.
- **`coverage-check` fails a git query that could not run** (exit 1) instead of passing it as "not a git work tree";
  only git's own not-a-repository answer stays green. Its coverage arm, attestation handshake and red-proof arm live
  in the module `tools/coverage-check/` beside their suites; the module's door names the attestation variables in full
  words (`ATTESTATION_VARIABLES`, `composeCommitment`, `removeAttestationVariables`, `judgeAttestation`).
- **`coverage-check` names what it could not read.** A changed file whose real path cannot be read for a reason other
  than a vanished file now ends as the unexpected error, never as a skipped file. An unmet red-proof obligation names
  an unreadable bound test file as unreadable (never deleted, never a hash mismatch), and names runs that timed out,
  did not start, met a process error after starting, failed before any test or ended by a signal for what they are,
  never as a red fix.
- The kit's copies of memory's scripts follow memory 12.1.0: the command's bounds, guard and admission, and the
  reporter's slowest files and tail after the last file.

## 28.0.0 — a file a change edits for its own work meets every rule whole, and every review reads it whole (AD-253)

**Touched code keeps every rule, in two levels.** Before, the layout rule said only "new and touched code follows
these rules", so a review could pass a file that a change edited for its own work while its old breaks stood, and a
grown old file was sent to a debt row. Now the rule defines touched once: a **first-level** file, one the change edits
for its own work, meets every layout and code rule whole; a **dependent** file, edited only because a first-level file
changed a name or path it reads, takes exactly that edit. No part of a first-level file is left undone without a
reason in one of three forms: the rule does not apply, a named fact blocks it, or you decided it at the plan's
approval. MAJOR: the rules your plans must meet grow.

- **Reviews read first-level files whole.** A break of a project rule in a first-level file is a review major, folded
  unless it carries a reason and never sent to debt, whatever severity a reviewer gives it. The bundled review lens
  says so and reads every first-level file whole; so do the self-review and the re-check of a moved tree.
- **`procedures` prints a rules brief** for plan-authoring and plan-execution under every recipe, solo and degraded
  included, right before the review loop; `--json` carries it as `rulesBrief`.
- **`grounding --rules` hands the layout theme too**, before the two code themes, so a reviewer with no file access
  gets every rule a touched file meets.
- **The size report no longer advises a debt row for a broken old file**: a raise holds only a size the rules justify,
  or a broken rule whose fix a named fact blocks; its raise line says "for that entry", since a raise can be a root's
  or a directory's.
- **A split carries its moved files' fixes** that change no contract, case or printed text; its module list names
  each moved file's recorded violations and rule breaks.
- **The upgrade tells you what an earlier plan owes.** Where it refreshes or merges a rules theme, its report says a
  plan approved before the upgrade brings each first-level file whole to every rule, or names each part left undone
  with a reason, which asks its approval again.
- Every rules body an earlier release shipped (layout 24.4.0, story-sessions 24.0.0, lens 25.0.0 included) still
  refreshes on upgrade.

## 27.1.0 — the upgrade knows the bodies it shipped into scripts/agent-workflow/ and no longer calls them edited (AD-252)

**An unchanged kit file reads as unchanged.** Before, every file of the kit folder `scripts/agent-workflow/` that held
an earlier release's body, other than the bundled one, read `differs from every body this kit knows it shipped` on
upgrade and named a place for a lasting edit, as if you had edited it. Now such a file reads `matches a body an
earlier release shipped — refreshed to the bundled one`. What the upgrade writes is unchanged: either way the file gets
the bundled body and the run's outcome is the same; only the line is now true. A file holding the bundled body still
reads as current.

- **Which bodies count:** every body a kit or memory release from kit 21.0.0 and memory 10.0.0 on shipped at that very
  path of the kit folder. A body that no release shipped at that path (one shipped only under another path or an old
  flat name included) still reads edited.
- **Stated limit:** a visible deployment checked out with CRLF line ends (`core.autocrlf`) still reads edited over a
  shipped body; the write is the same.
- Inside the kit, the file `tools/script-priors.mjs` is now the module folder `tools/script-priors/`; nothing you run
  changes.

## 27.0.0 — one naming answer for JS and TS, a constant takes UPPER_CASE only, and the rules say what the checks see (AD-251)

**One names check, one answer.** Before, the JS and TS rules theme stated one naming rule, but JS files were judged by
the kit's `names-case` and TS files by `@typescript-eslint/naming-convention`, with different answers. Now `names-case`
judges every JS and TS file and naming-convention only the names of types, interfaces, enums and type parameters. A
constant always takes UPPER_CASE and UPPER_CASE is only for a constant; a PascalCase function is only a component, at
most one per file. MAJOR: the kit's lint gate reports names it passed before.

- **What a constant is** is written out in the theme: a module-level `const` bound to one name whose whole value is
  written in place from literals, other UPPER_CASE names, spreads and arithmetic, bitwise, comparison, logical or
  conditional operators, `Object.freeze` around such a value and, in TS files, `as const` and `satisfies`. So
  `const MAX_BYTES = 1024 * 1024` is a constant and `const VALUE = new Set(['a'])` is not.
- **Newly reported:** a constant not in UPPER_CASE (`const Value = 1`, `const value = 1`), a PascalCase function with no
  JSX in its body, a second component in one file, a camelCase class, and on TS files a `$` or non-ASCII name and a
  one-word all-caps class. Declaration files are judged like any other; a module-level `const` with no value may be
  UPPER_CASE. On your next refresh each such name is recorded as an old violation, so no commit turns red on old code.
- **The cycle rule says what is an edge:** an `import type` statement and an `import()` in a type position are none, and
  the theme names the cycles the check does not see, which review judges. A new TS rule refuses an import whose every
  name is marked `type` (`@typescript-eslint/no-import-type-side-effects`); where your own ESLint config asks for inline
  type imports (`consistent-type-specifier-style` with `prefer-inline`), the gate's preview names the conflict for you
  to decide.
- **The head says what a check proves:** a green check is no proof that a rule is kept; review judges every rule whole.
  A local rule that replaces a kit rule takes the least exception that lets it pass, in `docs/ai/kit-lint.json`.
- **A lint exception can name its file kind:** an exception takes an optional `"fileKind": "js"` or `"ts"`, in a
  settings file at `"schema": 2`; a schema 1 file is still read. When the refresh names both naming checks changed,
  prints no install line and your settings file still says schema 1, the upgrade rewrites your naming exceptions so each keeps its reach: a names-case exception takes `"fileKind": "js"`,
  and beside a naming-convention exception that answered a variable, function, parameter or class name it writes a
  names-case `off` at `"fileKind": "ts"`, its `files` copied as they stand. Each entry is shown in the what-changed list.
- **The old-code-rules move runs after the lint refresh** and, where the lint gate is declared, waits for a refresh that
  answered `current` or `refreshed`, so its prune runs over a current suppressions file. An exception it writes may now be
  `error` with the check's options, or a change of the file's `options`, where that says what the local rule allows.
- **Your code-rules file refreshes with no question** where it is the unchanged 24.6.0 to 26.0.0 body (the prior catalog
  gains it). A shared lint file changed, so every check's record moves once: the refresh records every check's
  violations in the uncommitted files its preview names.

## 26.0.0 — the kit's guard asks on no command (AD-250)

**No ask from the kit's guard.** Before, the gate hook still asked on a command that named the path of
`repo-search.mjs` or `path-inventory.mjs` and carried a redirect, a substitution, a line continuation or `--output`, so
a plain `git diff … > file` over one of these files stopped for you. Now the hook approves a declared gate and, opted
in, a read-lane command, and on everything else decides nothing: Claude Code itself decides. MAJOR: the ask that 25.0.0
kept on the two tools is withdrawn.

- **What you give up** is listed once, each with its direction, in the `core-seeds` note of
  `references/modes/recommendations.md`. Claude Code's own dialog stays where it has no rule; the kit cannot remove it.
- **How it reaches you.** Over a wired hook with no core entry standing, the upgrade's `gate-hook.not-current` writes
  the new file with no question, and the report says in one line that the guard now asks on no command. Where core
  entries stand in `.claude/settings.json` alone, the new file of a wired hook that is not current rides the
  `core-seeds` item's one yes; a local core entry over such a hook is your own edit first. A project that declined the
  item, or where a stop of the hook writer holds, keeps the hook state it has.
- **The read lane is no wider.** It refuses `--output` itself now, in any command that holds the word.
- **Unchanged.** Declared gates, the opt-in read lane, the allow rules of the kit-tools tier (the two tools' own
  included), and the ask rules on commit, push and publish. The hook never denies.
- **The rule texts follow:** the hook, velocity and recommendations modes, the shared command-shapes text, the search
  tool's help and the README no longer say that the hook asks; the upgrade's what-changed line says it stopped.
- **The moved rules, walked** against 25.0.0 in a throwaway project that uses agy and holds the old rules of the
  `procedures` and `grounding` commands: the upgrade offered `kit-tools-tier` and `bridge-tier`, each preview listing
  exactly the current rule of its moved command; the two consented applies added those two rules and left every older
  settings line as it was, the two old rules included; the second render offered neither item.

## 25.0.0 — the kit no longer seeds read permissions, and its guard no longer asks about reads (AD-249)

**Fewer pointless approvals.** Before, the kit added allow rules for common read commands (`grep`, `git diff`,
`cat` and others) to your project, and its gate hook then asked you about the same commands when one carried a
redirect, a substitution or an output option, even a discarded error stream. Now the kit adds no such rule, takes
back the ones an earlier kit added on your one yes, and the hook asks on none of these commands, save one that names
a scanned kit tool's path: Claude Code itself decides. MAJOR.

- **One item, one yes.** The upgrade offers `core-seeds` where a core entry stands in `.claude/settings.json`, but for
  the local-entry case below. Its preview lists each entry it removes and says that an entry equal to the kit's may be one you wrote, which the change
  takes away too. It removes the entries and, over a wired hook that is not current, reads the settings again and only
  then writes the new hook body. It never changes the wiring, and over an unwired hook it only removes the entries.
  `init` makes the same change on its one y.
- **Nothing loosens before your yes.** `gate-hook --apply` places, replaces or wires the hook only while neither
  settings file holds a core entry; otherwise it stops and names the step. A no, or an entry you keep in
  `.claude/settings.local.json` over a hook that is not current, keeps the old entries and the old hook together.
- **What you give up** is listed once, with the measured counts, in the `core-seeds` note of
  `references/modes/recommendations.md`, which the agent shows before the yes: a bypass session loses the hook's ask, in
  automatic mode the classifier decides instead of you, and at the prompt level some plain reads prompt.
- **Unchanged.** Declared gates are approved as before, the hook still asks on the two scanned kit tools
  (`repo-search.mjs`, `path-inventory.mjs`), the read lane stays an opt-in, and commit, push and publish keep their
  ask rules.
- **The rule texts follow.** The kit's texts, its agent vehicles and, in engine 7.2.0, the lens no longer demand one
  plain form of every command; the form of a command an allow rule approves, one plain pipeline per call, stays.
- **Two commands moved, with no alias.** `tools/procedures.mjs` is now `tools/procedures/cli.mjs`, and
  `tools/grounding.mjs` is now `tools/grounding/cli.mjs`. The upgrade's `kit-tools-tier` and `bridge-tier` items
  offer the new allow rules; the old ones no longer match, and you may remove them by hand.
- **Both commands stop or say more.** `procedures` takes only a real activity name, names a plans listing or a bridge
  settings registry that failed to load instead of reading it as empty, and prints no unsafe plan name as an operand.
  `grounding` stops, naming the flag and the cause, where git cannot say which project this is, and refuses a `--out`
  path inside a git dir or with a segment named `.git`, and a destination whose state it cannot read.

The package carries the agy bridge 8.1.1, whose missing-facts hint names the moved `grounding` command.

## 24.6.0 — the upgrade merges your old code rules on its one yes, with no question per rule, and the code rules are stronger (AD-248)

**Your old code rules no longer cost you a keep-or-take answer each.** Before, where `docs/ai/agent_rules.md` still
held a Clean Code or Strict Compliance section (or code rules in item 4 of its 1.2), the upgrade showed every rule
that differed from the kit's code rules and asked you, rule by rule, whether to keep it or take the kit's. Now the
agent merges them for you and shows the result once. MINOR.

- **How each old rule is merged.** Each is judged requirement by requirement against the effective rules of every
  theme, your local rules included. What an effective rule already says is removed, even where the old rule is silent
  on an exception, narrower or looser, and what a local file already holds is not written again. Only what it
  explicitly asks beyond them is written, alone, into the local rules file of the theme it adds to. What it
  explicitly allows against a kit rule moves as it stands into that theme's local file and wins the merge, and each
  checker id it replaces gets its lint exception with a reason; one against a rule of your existing local file is not
  written, your rule stays. A rule no theme speaks to moves as it stands.
- **One list, one yes.** You see every old rule, what happens to each requirement, the whole text of every local file
  the agent will write (its existing rules kept) and every lint exception; on the upgrade's one yes the agent writes
  them, prunes the lint suppressions where the kit's lint gate is declared, never in a visible deployment's linked work
  tree (and stops unless that answers `pruned`),
  runs the rules ensure, merge, record and check, and only then removes each rule from `docs/ai/agent_rules.md`. A
  rule leaves only once every requirement is covered, written, or set aside because it contradicts a rule of your
  existing local file, every exception stands, and every theme it touches
  answers `current`; an emptied section goes with its heading.
- **Stronger code rules.** No duplicated logic now means one definition every user takes, through an import where the
  language has one; a comment's explanation lives in the spec, the decision record or the changelog, with at most a
  one-line pointer in the code; the core Modules section adds one concern per file (a file grown past one is split
  along its own seams with its tests; a size alarm asks whether the rules were kept, never for a split by the number;
  a file kept past a limit is a recorded exception with its reason); the JS and TS class rule says behaviour lives in
  pure functions, closures and modules, its checker id unchanged.
- **Your unchanged code templates refresh with no question.** The 24.4.0 bodies of `code-rules` and
  `code-rules-js-ts` (shipped unchanged through 24.5.0) join the catalog of earlier bodies, so the upgrade replaces
  them with the new text; a local rules file of yours is kept as before.

## 24.5.0 — your project's own lint or type-check script becomes a gate on one yes, and an older ESLint or TypeScript is moved by one shown line (AD-247)

**Your own lint now runs in the gate matrix, and an older linter no longer leaves you without the kit's rules.**
Before, the gates fill offered a lint script only when its body was one the kit knows, so a real lint such as
`eslint --flag unstable_native_nodejs_ts_config` ran in no gate; and where ESLint, TypeScript or typescript-eslint
was installed outside the kit's range, the `kit-lint.versions` item told you to move it by hand. Now both are one chat
yes over a preview. MINOR.

- **The `script-gate` item.** A script named `lint`, `type-check`, `typecheck` or `types`, alone or with a `:`, `.`,
  `_` or `-` suffix, that passes the fill's name screens (so not `lint:fix` or `lint:watch`), has a non-empty string
  body, is the first qualifying script for its derived id, and has neither its id nor its composed command in the
  declared gates, is named by the advisor unless a fill preview rendered in the same advisor run offers that id. Its
  preview (`node <kit>/tools/script-gate/cli.mjs --cwd <project> --declare <script>`) writes nothing and shows each
  entry, the script's body and its `pre` and `post` bodies; on your yes its printed `--apply` line declares the gate
  `COREPACK_ENABLE_NETWORK=0 <pm> run <script>` (npm with `--if-present=false`), add-only, placed before a trailing
  coverage checker. The gate runs the script by its name, so a later edit of the script changes what the gate runs,
  and the change shows in `package.json`'s diff. A script you decline is left off the line. No script is named by both
  this item and the fill's preview.
- **The `kit-lint.versions` item is a chat item now.** Its apply is the new preview `kit-lint-adopt/cli.mjs --migrate
  --cwd <project>`, which writes nothing and prints one install line moving each needed pinned package installed
  outside its range to its exact version, with what the line writes and its risk: your own linter and TypeScript
  versions change, so your own lint, type-check and tests may go red. On your yes the agent runs that line (the kit
  installs nothing), then the preview once more, which names the adopt or the refresh that follows on its own yes.
- **Stops, each named, no line printed:** a needed package declared under `dependencies` (the line would move it into
  the development dependencies); an eslintrc config with no flat config (ESLint 10 cannot read it; the move to a
  flat config is made only on your word, and `@eslint/migrate-config` is named as one way, with its limit); a
  project whose own install has not run; a linked work tree.
- The fill's own offer is unchanged byte for byte; `gates-init.mjs` now exports its one name predicate and the lint
  class it shares with the new module.

## 24.4.0 — your JS or TS project gets the kit's code rules as a lint gate on one yes, and every review reads them (AD-245, AD-246)

**The kit's code rules now run in your project instead of only being read.** Before, the rules for JS and TS code
were prose an agent could skip, and nothing checked them. Now they ship as two rules themes, a lint config and plugin
check every rule a linter can, and every project with a `package.json` and JS or TS files where the kit's scripts
stand is offered that check as a gate on one chat yes, whatever linter it already runs. Where the project declined
the kit's scripts, the item is a stated skip naming that step as yours. Old code is recorded once and never blocks you; new code meets
the rules. MINOR. **Every host upgrades:** kit 24.3.0 or earlier reads a rules record that holds a code theme as
unreadable.

- **Two code rules themes.** `code-rules` (the rules true in every language) and `code-rules-js-ts` (the rules of
  JS and TS files, each checkable rule naming the lint checks that bind it) are laid, merged, recorded and checked like
  every other theme, under `docs/ai/rules/effective/`, and read before any code change. One local sentence drops a
  whole theme. Each rule lives once: `docs/ai/agent_rules.md`, the AGENTS table and the deploy tail point at the two
  files instead of copying bullets.
- **Your old code rules are settled on the upgrade, rule by rule.** Each rule of an older `agent_rules.md` Clean Code
  or Strict Compliance section that differs in meaning from the new themes is shown beside the rule it differs from;
  you keep it (it moves into the theme's local file) or take the kit's rule. A rule that says what a kit rule says is
  removed on your yes, so no copy stays. A differing rule that is missed or left unsettled loses to the effective
  rules and meets the lint gate, whose refusal the agent brings to you.
- **The kit's lint config and plugin** (`scripts/agent-workflow/kit-lint/`, `scripts/agent-workflow/lint-plugin/`)
  check every JS and TS rule a linter can, kept in step with the theme in both directions. They never load your own
  lint config, so your config, ignores or a same-named plugin cannot change what the kit checks. A local rule that
  replaces a checked kit rule records its exception, with its reason, in `docs/ai/kit-lint.json`.
- **The `kit-lint` item: one yes over its preview.** Picking the item runs the adopt's preview, which writes nothing
  and shows the violation count per check (where the pinned packages stand installed), the guarantee and its limits,
  the one install line of the missing pinned packages, the tracked JS or TS files the run leaves out, your
  uncommitted files and what declaring a gate means. On your yes over that preview the agent runs that install line
  (the kit itself installs nothing; if the sandbox refuses it, it is your one hand step), and the kit records old
  code's violations once in `docs/ai/kit-lint-suppressions.json`, runs the gate, writes `docs/ai/kit-lint-state.json`
  and declares the `kit-lint` gate only after that run passes. A failure midway puts back what it changed. Where an
  installed version is outside a pin's range, or a file does not parse, the item says the rules are not yet applied
  there and why, and declares nothing.
- **The guarantee you say yes to.** Where the kit's commit guard is armed, no commit raises a file's count of
  violations of one kit check; only a suppress step does, and the diff review reads the suppressions file's change.
  Within one change a fix can offset a new violation of the same check in the same file, which the review reads for.
  Where the guard is not armed, the gate runs whenever the gate matrix runs. Two limits, stated in the offer: in a
  hidden deployment the suppressions file is not tracked, so no review sees a grown count; a commit from a host
  without the kit can raise a count that turns the next kit-host commit red on code it did not write.
- **Your own config's differences are listed, never resolved for you.** Where the project has a flat ESLint config,
  a read-only probe asks your ESLint for its printed config and lists each kit check it sets differently, and each
  pair of opposite settings, on the yes and after every upgrade; you decide. The probe compares printed configs on the
  first run file of each extension in path order; directory-specific settings may be missed. An eslintrc, Biome or
  oxlint config gets no comparison, and a TypeScript config file (`eslint.config.ts`) is read only where ESLint can
  load it (with `jiti` installed); otherwise the probe says it failed and why.
- **The upgrade keeps it current.** Its new run-list operation `kit-lint` compares each check's recorded fingerprint
  with the kit's table and the installed versions; on your yes it prunes, records old violations only for the checks
  the kit added or changed (a pinned package's version bump counts as a change of every check it carries), and runs
  the gate. A pin the upgrade newly needs comes in through the shown install line on the same yes. A stopped answer is
  relayed as your step and never halts the upgrade.
- **Every review brief names the effective code rules files,** and `tools/grounding.mjs --rules` hands their content
  to a reviewer with no file access.
- **What it costs.** The kit's pass is a second lint pass and, for TS, a second type program. Measured on a 75-file
  TypeScript service: its own lint 7.2 to 8.1 s, the kit's pass 6.2 to 7.0 s (about 600 MB each), so a gate matrix
  running both spends about twice the lint time.
- **Stated limits.** Yarn 2 or later, Plug'n'Play, bun, and a lint that must live in a workspace package other than
  the root are stated stops. ESLint counts by path, so a file of old code moved to a new path is fixed in the move or
  listed in the settings' ignores. Where the gate is declared, the agent runs `tools/kit-lint-adopt/cli.mjs --prune`
  in the same change as a fix of old code, which only lowers counts. The kit's gate does not run in a
  hidden deployment's CI; a visible deployment is shown the gate line as an optional CI step.

## 24.3.0 — a story nobody has started never blocks your yes, and every refusal names its next step (AD-244)

**A story written ahead in an epic no longer locks you out of your own plan.** Before, a planned story's owns claim
refused every other plan touching its paths, naming no way out, and since 24.0.0 that refusal also made the owner's
yes unrecordable, so the tests and code stages never started. Now a story's claims bind other plans only while a plan
carrying that story holds a recorded yes on its current text; a draft, an epic written ahead or a story waiting its
turn binds nothing.

- **Of two plans on one ground, the one whose yes is recorded first runs.** The second plan's
  `plan-approval record` refuses, naming the first plan and the way out: wait for its Cleanup, carry the change in
  its story, narrow the claim, or declare a depends-on order. When conflicting records race, both may be written;
  while the conflicting claim remains binding, or both plans name the same story, at most one passes its next
  `plan-approval check`. Once the first plan's Cleanup removes it, the second records. Owned and shared claims follow the same rule; today's exemptions are unchanged.
- **`plan-shape-cli.mjs --check <plan>` prints a wait as a note** (`plan-shape: NOTE — wait: …`), so you are not
  asked for a yes that the record would then refuse. `--check --in-flight` judges no relation between plans, so a
  waiting draft never turns your project gate red or blocks the commits of the plan it waits on.
- **One story is held by one plan.** `plan-approval check` refuses a second plan holding a yes for the same story,
  naming the plan to carry the change in.
- **A story plan's yes now covers its story row's owns and shared claims.** Widening them after the yes voids it; the
  plan is recorded again from its essence file with no new ask, and narrowing them back matches again. An amendment
  that takes the epic row's claim re-records the same way, before any work under it.
- **After this upgrade, a story plan approved under an earlier kit no longer matches its record: the agent records it
  again from its essence file (`docs/plans/<plan stem>-essence.txt`) with no new ask, before any other record.**
  Until then that story binds nothing. A storyless plan's record still matches.
- **Every refusal names its step.** The approval's refused line no longer repeats the record command after a
  structure or contract refusal, a changed contract reads apart from a missing record, and the stage render and
  `worktrees.mjs provision` say the plan does not pass its approval check, sending you to `waiting-on-approval` only
  when a record or a new yes is the step. Provision uses MAIN's record only when the work tree has no entry for the
  plan's current text. `story-scope` names the story row to claim the path in.
- **`plan-approval check` and `record` now read every plan in flight;** an unreadable plan or plans folder stops them
  with an error, as it already stops the sweep.

## 24.2.0 — the upgrade's rules merge is proved rule by rule, and you see what it changed (AD-243)

**When `/agent-workflow-kit upgrade` merges a kit rules file with your local rules file, no rule can be lost or
reworded unseen any more.** Before, the merged file was recorded by its digests alone, so a merge that dropped a kit
rule recorded and passed every check. Now `rules-cli.mjs --record` proves the merge: every kit rule (a paragraph or a
list item) stands word for word under its kit heading and in the kit's order, every local rule stands word for word,
and every rule of the merged file is accounted for.

- **A rule the merge changes carries its fate.** The agent adds one `--fate` per kit rule the merged file does not
  hold word for word under its kit heading and in the kit's order, and per local rule it does not hold word for word as
  a rule of its own: `K<n> replaced-by L<m>`, `K<n> rewritten-as E<m> because-of L<k>` or
  `L<n> folded-into E<m>`. On success the command prints the what-changed list, and the agent shows it to you.
- **When the proof fails, the record command refuses the merge as `unproved-merge`,** with the rule that failed and the numbered rules of the
  three files, and nothing is written; the agent fixes the merge or its fates and runs the command again.
- **Once after this upgrade, every rules theme with a local file and a supplied template answers `pending`** (for
  the engine's `lens`, once an installed engine supplies it), because its record was written
  by an earlier kit: the agent redoes that merge and records it with its fates. Until then your existing record still
  passes `--check` and the commit hook. The record moves to schema 2, which a kit earlier than 24.2.0 refuses, so
  upgrade every machine of a project together.
- **`--check` reruns the proof on every merge recorded with its fates whose digests still match** (a merge an
  earlier kit recorded is judged by its digests until the agent records it again), and a rules theme the kit itself lays (every theme but the engine's
  `lens`) with no file and no record entry now answers `record (not-laid)` instead of `absent`: run the upgrade to lay
  it. The verdict words and what each exit code means are unchanged.

## 24.1.0 — agy runs Gemini 4 Hydrogen (High) by default, set in its manifest (AD-242)

**After `/agent-workflow-kit upgrade` (or `init`), a host that sets no agy model runs `agy-run` and `agy-review` on
`Gemini 4 Hydrogen (High)`.** Before, the bridge ran `Gemini 3.8 Flash (High)`. The agy bridge goes to 8.1.0, and your
next `init` or upgrade refreshes it where you placed it.

- **A model you set in the bridge settings file still wins.** An `AGY_MODEL` in the environment that differs from the
  host posture is a one-off: `agy-run` runs it, and `agy-review` refuses it before anything is spent unless
  `AGY_PROBE=1`; if you exported `AGY_MODEL=Gemini 3.8 Flash (High)` with no settings line, every `agy-review` that is
  not a probe is now refused. Keep that model with
  `/agent-workflow-kit bridge-settings --set "AGY_MODEL=Gemini 3.8 Flash (High)" --apply`, then unset `AGY_MODEL` in
  your shell.
- **If your installed agy lists its models without `Gemini 4 Hydrogen (High)`**, a run is refused before anything is
  spent (exit 2), with the models it offers and a remedy naming one of them. Update the agy CLI to get the new model,
  or set a model it offers: `/agent-workflow-kit bridge-settings --set "AGY_MODEL=<model>" --apply`. Where the catalog
  cannot be read, the run skips this check with one warning, and agy itself refuses a model it does not serve.
- **The default lives in the bridge's `capability.json`**, as `posture.model`, beside its twin
  `settings[AGY_MODEL].default`, which a test holds equal; both wrappers' constants are generated from it. The kit README,
  `/agent-workflow-kit bridge-settings`'s mode document and the bridge's own texts name it there and no longer repeat
  the model; `/agent-workflow-kit bridge-settings` shows the model in effect and the models your agy offers. The
  catalog check, the one-off rule and the remedy text are unchanged.

## 24.0.0 — every session starts from its stage's template, code and tests wait for your recorded yes, and on Claude Code a guard refuses code writes in a stage that writes none (AD-241)

**After `npx @sabaiway/agent-workflow-kit@latest init` and then `/agent-workflow-kit upgrade` in a new session, each
session starts by rendering one kit template for its stage, and the tests, code, diff review and split edits of a
plan start only after your yes on that plan is recorded.** Before, the next session's instruction was free text the
agent wrote at the close, and nothing in the kit stopped an agent from writing a story's code in the session meant for
its spec and plan. MAJOR: a plan in flight asks its yes again under this kit, a render or a dispatch of tests or code
refuses without that yes, and a plan in the old row form is refused by name.

- **One template per stage.** `node <kit>/tools/stage-render/cli.mjs docs/plans/next-session.json` renders the stage
  the slot file names (eleven stages: epic, design consult, spec and plan, waiting on approval, tests, code, diff
  review, split modules, split edits, pause, empty queue), its steps read from the installed engine, its plan or
  queue row from the slot file. A work tree has one slot file, `docs/plans/next-session.json`. The handover's
  `## Next session` holds the one render line; the session's close writes the next stage through
  `--write docs/plans/next-session.json --stage <id>`.
- **The close gives you a start prompt.** Outside a linked work tree `--write` prints two lines to paste into the next
  session: the session's name with its plan or queue row, then ``To start: run `<the render command>` and follow the
  stage it prints.`` A linked work tree prints none; `worktrees provision` writes its slot file itself and prints its
  own command.
- **Your yes is recorded and checked.** At a plan's approval the agent shows you the plan's essence in your dialogue
  language and records your yes with `node <kit>/tools/plan-approval/cli.mjs record <plan> --essence-file <file>` in
  the git directory (`agent-workflow-plan-approvals.jsonl`); `check <plan>` reads it. The render of a tests, code,
  diff-review or split-edits stage, the executor vehicle, `codex-exec` with a dispatch nonce (through the
  `aw-plan-approval` block `stage-render/cli.mjs --dispatch <plan>` prints) and `worktrees provision` each refuse a plan
  with no matching record, naming the record command. A change to the plan's approved part or to the text of its
  contracts asks the yes again; amendment entries, robustness tags and a contract's status, revision, date and
  scenario bindings do not change what the yes covers. A provisioned work tree matches its plan digest alone.
- **On Claude Code, a stage that writes no code cannot write code through the edit tools.** The upgrade offers
  `stage-guard`; on your chat yes, after its danger check prints the hook file and the settings entry, it places
  `.claude/hooks/stage-write-guard.mjs` and adds one `hooks.PreToolUse` entry for `Write|Edit|MultiEdit|NotebookEdit`
  to `.claude/settings.json`. Every render records its stage in the work tree's git directory
  (`agent-workflow-stage.json`) where git answers one; while that stage writes no code, a write outside the authoring
  documents is refused with a reason naming the stage and the render line, never a prompt. The authoring documents
  are `.md` and `.json` files under `docs/ai/`, `.md` and `.txt` files under `docs/plans/`, the slot file, the debt
  queue and convergence summary your orchestration config names when each is a `.md` file under `docs/`, and `.md`
  files directly in Claude Code's memory and default plan-mode directories. The guard never allows or asks anything.
  It does not bind the shell or another host. When neither the session's work tree nor the target's holds a record
  and the path and git checks succeed, it makes no decision. A deliberate breach remains bound by the template's text
  alone. A later kit refreshes the hook file as
  `stage-guard.not-current`, with no question. `/agent-workflow-kit uninstall` names the guard's settings entry in
  the edit it prints, since a wired guard keeps refusing after the kit is gone.
- **Authoring rides a no-shell author agent.** `/agent-workflow-kit agents` places `.claude/agents/author.md`; plan
  authoring and an epic's author slot ride it, each slot is judged by its role, and without it the author slot
  resolves to solo with its reason stated. The executor vehicle no longer authors.
- **A spec session's gates judge its contracts before any code exists.** `spec-check-cli.mjs --plan <plan>` judges
  the plan's drafts and revisions, a revision of a live contract waits in the plan's revision home
  `docs/plans/<plan stem>.specs/`, and the plan gate reads its facts on demand.
- **A plan carries no line counts.** A ledger row holds five fields and the ledger no total line; the plan gate
  judges no size and refuses the old six-field row (`retired-size-field`) and a total line (`retired-total-line`) by
  name. The row cap is 45; a plan past a count that still belongs in one plan states why on one `One plan: ` line. A
  file missed after the approval is an entry under `amendments:` with no new yes, and
  `node <kit>/tools/plan-structure/cli.mjs <plan>` re-runs the plan's structure mid-flow.
- **A size limit that fires asks whether the code rules were kept.** Each recorded raise takes its own reason.
- The kit's tools read the project's locations from one definition (memory 11.2.0), and the state-block hook's
  writer runs on the kit's one hook writer, every line it prints unchanged.
- The codex bridge goes to 7.0.0: `codex-exec --help` names the `aw-plan-approval` stop; your next `init` or upgrade
  refreshes it where you placed it.

## 23.12.0 — a skipped check keeps its whole reason in the upgrade report; three checkers open red output with the failure (AD-240)

**After `npx @sabaiway/agent-workflow-kit@latest init` and then `/agent-workflow-kit upgrade` in a new session, a
skipped check in the Recommendations report keeps its whole reason.** Before,
the advisor folded every skip reason into one line and cut it at 200 characters, in the text report and in `--json`,
so a remedy past the cut never reached you: the masks check's refusal of empty read-only files a sandbox left kept
only the first remedy of the first path.

- **The skip line stays one line.** When it loses anything, several lines folded into one or a cut, it ends with
  `(the whole reason follows)` or `… (+N more chars; the whole reason follows)`, and the whole reason follows under
  it, one `      | <line>` per line; `--json` carries the same lines as `whole`, an array of strings, beside `reason`.
  A reason of one line that fits within the cap after escaping carries no `whole`, and one that holds no control
  character, line or paragraph separator, or lone surrogate prints exactly as before. Every such character kept shows
  as its JSON escape, so no line of a reason can pass for a line of the report.
- **The masks check states each remedy once.** Its refusal of fenced entries that are empty read-only files, and its
  warning about fenced entries that became real paths, print one sentence per group with each path under it as a
  quoted JSON string, so the remedy for litter a sandbox left (remove the file outside the sandbox and keep its line)
  always reaches the report, with the exact path.
- The upgrade's Recommendations step tells the agent to relay every `|` line.
- **The release scan now fails, with exit 1 and its error block on standard output, on a target it cannot read (a
  status that fails with anything but ENOENT), where it used to report that target as missing or skip it as an
  unmatched glob.**
- **The control-byte gate, the release scan and the doc-parity lint open every red run of their text output with one
  block on standard output**: the verdict line naming each class, each finding at its place, then its remedy lines
  (one per class; the lint's one remedy line covers both its classes); nothing goes to standard error, and a usage mistake exits 2 with the usage. A green run prints what it printed before, and
  `doc-parity --json` prints its one JSON document unchanged.
- Nothing to apply by hand: what changes is what the reports say. `init` still shows no skipped check; verdicts and
  exit codes are unchanged but for the release scan's unreadable target.

## 23.11.0 — codex runs the newest model, gpt-6.2-sol, by default (AD-239)

**After `/agent-workflow-kit upgrade` (or `init`), a host that sets neither a codex model nor an effort runs
`codex-exec` and `codex-review` on `gpt-6.2-sol` at effort `high`.** Before, the bridge ran `gpt-6.1-sol`, which
codex now calls the previous generation. The codex bridge goes to 6.1.0, and your next `init` or upgrade refreshes it where you placed it.

- **A model you set in the bridge settings file still wins.** A `CODEX_MODEL` in the environment that differs from
  the host posture is a one-off, and only a probe (`CODEX_PROBE=1`, never a nonced `codex-exec` dispatch) runs one.
  If you exported `CODEX_MODEL=gpt-6.1-sol` with no settings line, every run that is not a probe is now refused
  before anything is spent (exit 2). Keep that model with
  `/agent-workflow-kit bridge-settings --set CODEX_MODEL=gpt-6.1-sol --apply`, then unset `CODEX_MODEL` in your shell.
- **If a run uses `gpt-6.2-sol` and your installed codex lists its models without it**, the run is refused before
  anything is spent (exit 2), with the models it offers and a remedy naming one of them. Update the codex CLI to get
  the new model, or set a model it offers: `/agent-workflow-kit bridge-settings --set CODEX_MODEL=<model> --apply`.
  Where the catalog cannot be read, the run skips this check with one warning; the one-off rule still applies, and
  codex itself refuses a model it does not serve.
- **The Fast tier's description** ("2x speed, increased usage", `CODEX_SERVICE_TIER=priority`) is quoted again from
  the codex catalog for `gpt-6.2-sol`, as read on 2026-11-18; it is still off unless you turn it on.
- `/agent-workflow-kit bridge-settings`, the kit README, the posture line and the bridge's own texts name
  `gpt-6.2-sol` as the codex default. Effort, the Fast tier, the catalog check and the one-off rule are unchanged.

## 23.10.0 — a line added inside a file's limits no longer stops the size check (AD-238)

**After `/agent-workflow-kit upgrade`, the size check no longer sums the lines of each declared root.** Before, a
regeneration recorded each root's line sum under `aggregate`, and one line added to any file, however far within its
limits, stopped the check and asked a reason for growth no single file shows.

- **No per-root line sum is judged or recorded.** A file within its limits is no finding, however the root grows;
  every per-file and layout record keeps its ratchet, and files per root still stops a growing root where layout is
  recorded.
- **An existing record keeps working.** A minted config that still holds `aggregate` gets one warning about it on
  every check that judges it, with the paste-ready `--write-baseline` line, which needs no reason where nothing else
  rises. That regeneration drops the sum, printing one `<root>: aggregate lines <n> → none` line per root.
- **Every regeneration writes config schema 3**, which is schema 2 with no `aggregate`. The reader takes schemas 1,
  2 and 3. A write that changes the file's schema prints `moved from schema <from> to schema <to> in this write`, and
  the first write of an absent config prints `written at schema 3 in this write`; each adds that a kit that predates
  that schema stops by name until that copy is upgraded.
- **A clone or a vendored copy on kit 23.9.0 or earlier stops by name** on a config written at schema 3
  (`"schema" must be 1 or 2, got 3`, exit 2) until that copy is upgraded. Before the write, the kit says so only in
  the deployed sum's warning; after it, in the line above.
- **A config with a file record and no sum is judged**, where it stopped before as half-written: a config is absent,
  authored (no `baseline`) or minted (`baseline` present).
- **The verbatim move of a minted schema-1 config** (by `--adopt`, or by a `--write-baseline` that refuses a raise)
  writes schema 2 where the file holds `aggregate`, which it carries as it is, and schema 3 where it holds none; an
  admitted regeneration of a schema-1 config lands on schema 3.
- **Fixed:** a directory named `constructor` no longer stops the size check where layout is judged.
- The green practice line, the procedures block, the `now` CAMPAIGN line, `--help` and the advisor's texts no longer
  state a sum or a half-written record.

## 23.9.0 — a failed coverage check shows what failed and the fix first (AD-237)

**After `/agent-workflow-kit upgrade`, a red `coverage-check.mjs --check` run opens with its failure, and so do a
usage mistake and an unexpected error.** Before, a red run printed its machine lines and notes first and its failures
after them in indented groups, a refused attestation context as a `REFUSED` line; a usage mistake and an unexpected
error went to standard error.

- **A red run prints one block on standard output:** `coverage-check: FAIL — <what failed>`, naming each class it
  meets in a fixed order (the declared list, the lcov file, changed Node lines or files uncovered with their count,
  red-proof obligations unmet with their count, the evidence store, the attestation context refused); then each
  finding at column one starting with its place (`file:line`, a file, or `.` with the path leading its text when the
  path cannot stand as a place); then one `coverage-check: REMEDY — …` line per class; then the lines a green run
  prints, in their old order.
- **A usage mistake** prints the verdict line and the `Usage:` lines (exit 2); **an unexpected error** prints the
  verdict line naming it, a REMEDY line and the stack, with no machine line (exit 1). Standard error stays empty.
- **What stays:** every exit code, everything the check judges, both machine lines (`lcov-sha256=` and `attested=`)
  in count and content, and every run that exits 0, byte for byte. Two stated exceptions: `--help` says
  "attestation context refused" where it said `REFUSED`; and in a red run with no attestation context
  the `NO VERDICT` line says the findings stand above it.
- **A new kit module, `tools/checker-block/`,** places each finding and makes the verdict text, each finding's
  text, the remedies and the after lines safe before the shared composer; the later checkers of the kit's tools will
  use it too.

## 23.8.0 — the size record's reasons stay honest, and every run says what its scope left out (AD-236)

**After `/agent-workflow-kit upgrade`, the kit writes its own reason `initial adoption` only into record entries the
write itself creates, and every size check, regeneration and override says what its declared scope did not judge.**
Before, the recovery line of a half-written size record printed `--reason "initial adoption"`, and run as printed it
replaced a reason a person had written on a grown entry; an `exclude` entry that matched nothing, and a new file git
did not know yet, were said by no line.

- **`initial adoption` is accepted only for a part of the record the config does not hold yet.** A regeneration that
  raises an entry in a part that already exists refuses it by name and prints the whole change it would write;
  `--override` never takes it.
- **Every line the kit prints to mint or recover a record carries the placeholder `<why this size is accepted>`**
  wherever the kit's sentence would be refused, and the command line refuses a placeholder as a reason (exit 2,
  `--reason still carries the placeholder …`). The reason is the agent's to write, with no question to the user.
- **A minted schema-1 config whose tree grew moves to schema 2 even when the regeneration is refused:** the move is written
  and said first, then the raise is refused.
- **One note per `exclude` entry** on every check, regeneration and override: how many tracked paths under the
  declared roots it left out, or that it left out nothing and why (no tracked path carries it, or the paths that do
  lie outside every declared root). An entry is a literal path prefix, never a pattern.
- **Two warnings, echoed by `run-gates`:** paths the run would judge that are untracked and not ignored, so the
  index-based scope did not include them, and judged files whose work-tree bytes differ from the index, which the check measures as they stand on
  disk. Each names the first few paths. A refused regeneration or override prints them ahead of its refusal.
- **The advisor's size item says what holds:** with no gate declared it says so, and never that sizes go unmeasured;
  over a minted record it says the record is kept, and its `--adopt` line carries no reason.
- **Stated limits:** `--adopt` prints no note and no warning when its check is green; a placeholder already in a
  config, or pasted by hand from the check's hand-record entries, keeps reading; the spec store's layout is counted
  from disk; a judged file differs only where git reports a work-tree change and its bytes differ from the index, so
  a change of file mode alone or a line-ending conversion is no differing file.

## 23.7.0 — a failed size check shows what failed and the fix first (AD-235)

**After `/agent-workflow-kit upgrade`, a red `source-size-check.mjs --check` run opens with its failure, and so do, in
every mode, a tree the check cannot judge, a config error, a usage refusal and an unexpected error.** Before, a `--check`
that stopped printed the five limit lines, the notes and the warnings first, and the findings came last, indented under
a FAIL line; a refusal of the tree, the config or the command line went to standard error, apart from everything else.

- **A stop leads with three parts:** `source-size: FAIL — <what failed>`, each finding at column one starting with its
  file or folder, and `source-size: REMEDY — <the command that fixes it>` (where the command cannot be printed safely,
  the way to run it by hand). The limits, the not-judged notes, the warnings and the hand-record lines follow, in
  their old order.
- **Every red output goes to standard output**, standard error stays empty: a file past its cap, a schema-1 or
  unminted config, a tree the check cannot judge, a config error and a usage refusal of any mode.
- **The refusals the writing modes print themselves keep their lines**, as before — among them `--write-baseline`
  raising a record without `--reason`, `--override` on a record the tree outgrew, and `--adopt` or `--override` on an
  absent config. `--adopt` on a record the tree outgrew prints the check's new block, after any schema-1 move it wrote,
  then that the gate was not declared.
- **An unexpected error exits 2** (it exited 1) and prints `source-size: FAIL — unexpected error: <its message>`, a
  REMEDY line and the stack.
- **`--help`** states the new order and the new exit code. Every other run that exits 0 prints what it printed
  before, and every other exit code is unchanged.

## 23.6.0 — a changed file that a test runs elsewhere can be committed through the final run (AD-234)

**After `/agent-workflow-kit upgrade`, a project can list in `docs/ai/coverage-declared.json` the changed files that
nothing runs at their own path** — a fixture a test copies out and runs in a temporary folder, for example — each with
a reason. Before, such a file had no executed line in the coverage data, so `coverage-check` failed it on every
`run-gates --final` and the commit could not pass the guard.

- **The list is written by hand**, one exact path per entry:
  `{ "schema": 1, "entries": [{ "path": "tools/fixture.mjs", "reason": "copied out and run by fixture.test.mjs" }] }`.
- **An entry can remove a coverage failure**: a listed changed file with no executed line in the coverage data is
  not judged and is printed with its reason; a listed file that the run does execute is judged as any other file.
  An entry naming a path git knows that is not a regular file (a link, a folder) fails the check, changed or not.
- **Every run prints the list's lines** (`coverage-check: declared list — …`), and `run-gates` echoes them under a
  green coverage gate, so nothing is skipped silently.
- **The final run binds the list**: `run-gates --final` records its hash in the receipt, and `commit-guard` refuses a
  list edited, created or deleted after that run. A list that is not valid fails the check with one line naming the
  defect.
- **Without the file nothing changes.** One exception: `run-gates --final` now stops before it starts unless git
  names one work tree for the project (a git environment pointing elsewhere included, which the commit guard
  already refused), and its refusal names the git location it found and why.

## 23.5.0 — a rotation run that fails no longer loses journal entries or resolved issues (AD-233)

**After `/agent-workflow-kit upgrade`, `run.mjs archive-changelog` and `run.mjs archive-issues` keep every entry and
every issue when a run stops halfway** (a full disk, a read-only file, a crash, a killed process); the next run
finishes the job. Before, a stop between two writes could lose the entries being moved.

- **Every file is written whole**, beside its target and swapped in with one rename, so an interrupted write leaves the
  old file intact.
- **The changelog rotation keeps a carry**, `docs/ai/history/changelog.carry`, written before any other file and
  removed last; the next run takes its entries back and prints one `restored from` line for each entry no other file
  held. While a carry stands, `archive-changelog --check` is red and names the command that finishes the rotation.
- **The issues rotation writes the archive first and never adds an issue twice**, so a rerun after a failure adds
  nothing twice.
- **A red run of either rotation opens with its failure**: one red block on standard output, first the failure, then
  the places it names and the fix; a `package.json` that exists and cannot be read is now a red block that names it,
  where the run used the folder's name before (a missing one, or one that is not valid JSON, still gives the folder's
  name).
- The upgrade places three new script files in `scripts/agent-workflow/` (`shared/verdict-block.mjs`,
  `archives/whole-write.mjs`, `archives/rotation-conservation.mjs`) before the rotations that use them; nothing to do
  by hand. Memory 11.1.0 carries the same scripts.

## 23.4.1 — a check that cannot read its input fails instead of passing (AD-232)

**`coverage-check --check` now fails when it cannot read the status of its lcov file, and `review-state --check`,
`review-state --await` and `commit-guard --check` now fail when they cannot list `docs/plans`.** Before, a permission
error or a disk error there read as "no lcov file" or "no plan in flight", and the check passed while it had seen
nothing. Each failure names the path and the error code and exits 1. A file or folder that does not exist means
what it meant before: nothing to check.

- **Plain `review-state` and `review-state --json` also exit 1** when `docs/plans` cannot be listed, and the help
  text of `review-state` and `coverage-check` says so.
- **No check in the kit's `tools/` reads a file when it is loaded.** The kit's list of its own scripts is read when a
  check first needs it, so a failed read reaches the check as its own failure, never as a crash on start. The changelog
  and known-issues rotations still read `package.json` when they load.
- **The kit's own tests now run every check command against a failure at each kind of read**, and a check that
  passes under one is a failing test. It found three of the four cases above; `commit-guard --check` shares
  review-state's listing of `docs/plans`.

## 23.4.0 — the judge's model is a setting you choose once (AD-229)

**You now pick the Jev version the judge asks in `/agent-workflow-kit bridge-settings`, from the versions the bridge
offers, and every `jev-ask` run uses it.** The setting is `JEV_MODEL`; with none set, the judge runs its default
version, as before. A version the bridge does not offer is turned away before anything is sent, with a line naming
the offered versions and how to set one.

- **Notes from another version say so.** The default version is the calibrated one. On any other offered version the
  posture line carries `uncalibrated` and the output's new `calibrated` field is `false`; on the default it is `true`.
- **An environment `JEV_MODEL` sets that run's version**, turned away like a set one when the bridge does not offer
  it; an empty `JEV_MODEL=` selects the default. A `bridge-settings` change warns when the environment also sets the key.
- **`codex-review` and `agy-review` now refuse a Node older than 22.21**, the family floor, by name before any run is
  spent; Node 22.0 to 22.20 used to pass their check.
- **The bridges refresh by version:** the judge goes to 1.1.0, codex to 6.0.2 and agy to 8.0.2, and your next `init` or
  `/agent-workflow-kit upgrade` refreshes each one you placed.

## 23.3.1 — the judge prints no runtime warning under a proxy on Node 22 (AD-228)

**On Node 22, a `jev-ask` run under a proxy no longer prints Node's experimental-feature warning for its proxy agent,
so its stderr again holds only the bridge's own lines: the posture line once the request is sent, and one line on a failure.** Node 22 prints that warning (code `UNDICI-EHPA`) at
start whenever its proxy switch meets a set `HTTPS_PROXY`, as inside a sandbox; Node 24 does not. The wrapper now
starts node with `--disable-warning=UNDICI-EHPA`, which turns off exactly that warning; every other warning stays. A
placed judge refreshes from 1.0.0 to 1.0.1 on your next `init` or `/agent-workflow-kit upgrade`.

## 23.3.0 — the kit ships the judge bridge, placed when you name it, and needs Node.js 22.21 (AD-228)

**An agent can now ask Jev a choice question through `jev-ask`: the kit carries the judge bridge
`typesafe-jev-bridge`, and `/agent-workflow-kit setup jev` places it.** The bridge sends the question with your
`TYPESAFE_API_KEY` and prints Jev's notes, never a byte of the key. A bare `/agent-workflow-kit setup` still places
only the two review bridges, so the judge reaches your machine only when you ask for it.

- **`/agent-workflow-kit backends` and `status` show the judge.** Once placed, it is ready with `node` and `jev-ask` on
  `PATH` and the key set; the key's value is never printed. Otherwise the report names the next step, such as
  Node.js 22.21 or newer, or the kit's connect command in a terminal of your own, then a restart of the agent.
- **Once placed, `init` and `/agent-workflow-kit upgrade` refresh it** from the kit's bundled copy, as they do the
  other bridges. A ready judge alone makes no recipe offer: it is not a reviewer.
- **The request goes through a sandbox's proxy.** The wrapper switches on Node's own proxy support, so a run under a
  sandbox that sets `HTTPS_PROXY` sends its request through that proxy.
- **Node.js 22.21 or newer is now required** (the release that carries that proxy support): the `engines` field of
  every package, the READMEs and the CI floor job say so.
- **The role vocabulary admits `judge`**, and a bridge manifest can declare it.

## 23.2.1 — the gate hook's read-only list is written from the kit's own list (AD-227)

**The gate hook's list of read-only commands and its list of residual shell forms are now written from the kit's own
lists, so the two can no longer drift apart.** The hook decides every gate run exactly as before. The hook file in
the kit changes, so where you wired the gate hook your next `/agent-workflow-kit upgrade` refreshes
`.claude/hooks/agent-workflow-gates.mjs` through its usual item, with no question, and `init` refreshes it on its one
y.

## 23.2.0 — a service the kit does not ship goes into your own services list (AD-226)

**A bridge run can now reach a service the kit does not ship: you list it once in your own
`~/.config/agent-workflow/services.json`, and the kit adds it to every placed bridge and to the project's sandbox
settings.** The kit only reads that file, never writes it. Each entry maps a new service id to the same six keys as a
kit service file (`hosts`, `writableDirs`, `excludedCommands`, `passedVariables`, `billingVariables`,
`runReachesHosts`); Mode: setup describes it. With no such file every output is what it was, but for the two lines
below.

- **Placement and every refresh write your services into each bridge's facts file.** `/agent-workflow-kit setup`,
  `init` and `/agent-workflow-kit upgrade` write each placed bridge's `service-facts.txt` from the bridge's own
  services, then yours, so the bridge wrappers reach your hosts and pass your variables.
- **The bridge tier adds your hosts, state folders and excluded commands** to `.claude/settings.json` for every bridge
  the project uses: the dry-run, the apply, the Recommendations item, the danger check and the autonomy preview read
  the same list.
- **A broken list stops the step before it writes anything**, naming the file: fix or remove it, then run the same
  step again (`/agent-workflow-kit setup` after a stopped place, `/agent-workflow-kit upgrade` after a refresh that
  could not run).
- **No list can hand a billing key to a run.** Every service now names its billing variables (codex `OPENAI_API_KEY`,
  `CODEX_API_KEY`, `OPENAI_BASE_URL`; antigravity `GEMINI_API_KEY`), and a passed variable equal to one is refused.
- **A service you remove leaves the facts files at the next refresh**; the sandbox entries the tier already added stay,
  and you remove them from `.claude/settings.json` yourself.
- **Two changed lines:** an equal-version refresh no longer reports the placed `service-facts.txt` as a local edit,
  since every refresh writes it anew; and a read-only refresh that cannot repair a file now says it still differs
  "from what the refresh writes", where it said "from the bundled copy".

## 23.1.0 — every bridge wrapper reads its hosts and passed keys from the file in its own folder (AD-225)

**The bridge wrappers no longer carry their own copy of the Jev hosts and key: each reads them from the
`service-facts.txt` the kit writes into its bridge folder.** A host or key change is now one edit to the kit's service
files; the wrappers, their `--help` and their banners follow it. For the facts the kit ships today a run reaches the
same hosts, passes the same key and prints the same posture banners; a profile run's network instruction now reads
`the reachable host list is …`, and agy-run's line before dispatch now opens `passed variables: TYPESAFE_API_KEY;` in
place of `jev: TYPESAFE_API_KEY passed;`. This kit carries codex bridge 6.0.0 and antigravity bridge 8.0.0; your next
`/agent-workflow-kit upgrade` (or `init`) refreshes the bridges you placed, with no question.

- **A broken or missing facts file stops the run.** `codex-exec`, `codex-review`, `agy-run` and `agy-review` check the
  file before `--help` and before any CLI starts. A missing, unreadable or malformed file exits 127 with one line
  naming the file, the bad line and `/agent-workflow-kit upgrade`, which writes it again.
- **Your own `HOST` still reaches the CLI.** The wrappers keep what they read under their own names, so a `HOST`
  variable you exported is passed on as before.
- **agy-review runs the agy wrapper from its own folder**, never an `agy-run` found first on your PATH, so both read the
  same facts.
- **The bridge pages name no host and no key** outside the two Jev paragraphs: they say the run reaches the hosts its
  `service-facts.txt` lists.
- **The setup check takes the sign-in folders from the service files.** When it cannot use one, the credentials read as
  `unknown` and the reason is printed instead of a sign-in hint.
- **The service files refuse two unsafe shapes:** a `*.` host in a service the run itself reaches, and
  `OPENAI_BASE_URL` as a passed variable.

## 23.0.0 — the kit reads each bridge's hosts and state folders from a separate file for each service (AD-224)

**The network hosts and state folders the kit sets up for a bridge now come from a separate kit file for each service
the bridge uses: codex, antigravity and Jev.**
`tools/services/` holds `codex.json`, `antigravity.json` and `jev.json`; a bridge manifest names the services it uses
(`"services": ["codex", "jev"]`) instead of listing hosts and folders itself. The bridge tier, the danger check, the
autonomy preview and the Recommendations advisor read the hosts and folders from those files, so for the kit a host
change is one edit in one place; the bridge wrappers still have their own copies, held to the files by a drift
check, until a later release. What `/agent-workflow-kit velocity-profile --bridge-tier` writes into your project's
sandbox settings is byte for byte what it wrote before. Your next `/agent-workflow-kit upgrade` (or `init`)
refreshes the bridges you placed, with no question.

- **One reader, one door.** `tools/services/index.mjs` loads the files, merges the ones a manifest names in its order,
  and renders each bridge folder's generated `service-facts.txt`. If one of these files cannot be read or is
  malformed, the kit stops and says which file is broken and, for a wrong field, which field; it never works from
  part of the set.
- **The validator.** A manifest naming `services` is judged against the fragments the kit ships; `networkHosts` or
  `writableDirs` beside `services` is invalid. A manifest with no `services` key, the shape bridges shipped before this
  release, stays valid, so a placed older bridge keeps working until the upgrade refreshes it.
- **Docs.** The manifest schema page gains a Services section; the README, `velocity.md`, `recommendations.md` and the
  agy host-diff note name the hosts of the services a manifest names.
- **MAJOR:** `tools/manifest/validate.mjs` no longer exports `NETWORK_HOST_RE` and refuses the two retired fields
  beside `services`.

## 22.2.0 — a question is answered, not acted on: one new bullet in your communication rules (AD-223)

**Your communication rules now say that a message which only asks changes nothing.** A message asking for information
or an opinion is answered, with a change proposed if one is needed; a request phrased as a question ("can you fix
it?") and work you already approved run as before. A change nobody asked for is a miss: the agent undoes it in the
same turn when it is its own and safely reversible, and otherwise says plainly what was changed, never handing it
back to you as a decision or a cleanup. Once `npx @sabaiway/agent-workflow-kit@latest init` has installed this kit,
your next `/agent-workflow-kit upgrade` brings the bullet with no question; `init` alone leaves your project's rules
files as they are.

- **Where it sits.** `references/rules/communication.md` gains the bullet right after `Lead with the result`; every
  other bullet is unchanged and `Two blocks for the user` stays last.
- **A quiet refresh.** The body releases 20.0.0 to 22.1.0 shipped is now a known earlier body
  (`tools/project-rules/rules-priors.mjs`), so the upgrade reports a `docs/ai/rules/communication.md` holding it as
  refreshed from an earlier release, never as differing from every body the kit shipped. A file holding any other body is replaced by the template as before, with the line
  naming `docs/ai/rules/local/communication.md` as the place for a rule of your own.
- Nothing is removed and no export changes (MINOR).

## 22.1.0 — the kit block loads your session-start files into Claude Code before its first word (AD-222)

**A Claude Code session started at your project root now holds your handover, your agent rules and every rules theme
in context from the start.** The kit block of `AGENTS.md` gains one `@` import line per session-start file
(`docs/ai/handover.md`, `docs/ai/agent_rules.md` and each `docs/ai/rules/effective/<theme>.md` the rules table lists)
and, under them, a fallback sentence telling an agent to read those files from disk when their content is not in its
context. Your next `/agent-workflow-kit upgrade` writes them with no question; a second run writes nothing.

- **Where they load.** A start at the project root loads every listed file with no dialog, whatever an earlier dialog
  answered, and again after `/clear` and after compaction, read fresh from disk; a subagent that loads project
  instructions holds them too. A start in a subfolder loads them once Claude Code's own one-time external-imports
  approval for that repository was answered Yes in an interactive session; before that answer (every `-p` start
  included) or after No, it holds `AGENTS.md` with its pointer lines and the fallback sentence, as before. A listed
  file you deleted is skipped with no error.
- **One list.** The import lines and the rules table come from one list in the kit, in the same order; a rules theme
  your engine does not supply has neither its row nor its import line. The pointer lines stay for agents without
  imports.
- **The CLAUDE.md check.** Claude Code reads `AGENTS.md` by itself only where the folder has no `CLAUDE.md`, so the
  writer prints one line, writing nothing, when the root `CLAUDE.md` is not a symlink resolving to `AGENTS.md`:
  absent → make it the link; a file of its own or a link elsewhere → move its text into `AGENTS.md` outside the kit
  block, then make it the link.
- **The open-fence note.** A code fence opened above the import lines and never closed makes Claude Code read them as
  code; the writer names that fence's line.
- `tools/inject-methodology.mjs` exports `MEMORY_IMPORTS` and `FALLBACK_LINE`; nothing is removed (MINOR).

## 22.0.0 — a red unit-test gate prints only its failures, through one gate form the upgrade moves you to (AD-221)

**A failing unit-test gate now prints a few lines per failing test instead of the whole test log.** The kit's
unit-test gate runs through the stable command, `node scripts/agent-workflow/run.mjs unit-tests <your test paths>`,
and its new test reporter prints, for each failing test only, the file and line, the test's names, why it failed,
the expected and actual values and the code line, then one totals line. Your next `/agent-workflow-kit upgrade` moves
a gate an earlier kit wrote with no question; the one thing that step asks is whether to add the coverage check.

- **The kit test reporter.** `scripts/agent-workflow/test-reporter/reporter.mjs` reads only the Node test runner's
  events: a passing test, a suite heading and the coverage table print nothing; a file that failed to load prints its
  error line; on a red run, each diagnostic prints one line, so a red run never reads green; a part it cannot render
  prints one line and the run goes on. It never throws, and the gate's exit code stays the runner's. The upgrade's
  `configs` step places it with `run.mjs` on every deployment with Node evidence, even after a no to the enforcement
  scripts.
- **One gate form.** The command's sixth name, `unit-tests`, runs `node --test` with the lcov reporter under
  `AW_GIT_DIR` and the kit reporter on stdout, every argument handed to the runner; it refuses an unset or empty
  `AW_GIT_DIR` by name. It is the one form that reads as a coverage producer, bare or behind the verified per-PM
  `exec` wrapper; `lcovProducer: true` is still the other way.
- **The move, with no question.** The upgrade's `gates-migration` step now runs the migration with `--apply`: it
  switches every gate an earlier kit wrote (`node --test` with its reporter flags, under any id, marked or not) to the
  command with the same test paths, and extends the unmarked `unit-tests` gate written as `node --test <paths>`, the
  kit's or your own, to it; every gate it moves or removes prints with its `was:`, and a second run writes nothing. A gate whose
  tail carries a flag is reported CUSTOMIZED with the command's line as its recovery; a gate the kit never wrote is
  never touched. The extended gate writes an lcov, so a coverage checker you declared over no producer reads it: a
  plain run that read green can read red after the move.
- **The coverage check stays optional.** Where a gate produces the lcov and no checker is declared, the step adds
  nothing and prints one `OFFER coverage-check` line with its own `--apply --add-checker` command, which the agent runs
  only on your explicit yes; the offer comes back on each upgrade until then. A row of yours already holding the id
  `coverage-check` withholds only that add, with one line, and stops no move.
- **A retired check leaves only when its file is gone.** A `review-ledger` or `fold-completeness` gate is removed only
  when its target is proven absent; a target that is a file, a directory or a link, or a `~` or `$` token, keeps the
  gate CUSTOMIZED.
- **One guard on every write.** The fill and the migration write the form only while
  `scripts/agent-workflow/run.mjs` is byte-equal to the running kit's and the reporter is a regular file; otherwise the
  fill withholds its `node --test` script and the migration keeps the gate, each with one line naming the path and the
  upgrade (a directory or a link there is cleared by hand first).
- **A kept earlier gate is named, not silent.** It still runs, with the full runner log, but no longer reads as a
  producer. Every coverage-checker line, in the migration, the fill, the `no-producer` defect and the advisor's
  `gates-inert` item, states one fact (`no gate before it is a producer this kit reads`; the lines that withhold the
  checker: `no declared gate is a producer this kit reads`) and one remedy; why a gate was
  kept rides that gate's own line, and the line of a gate the guard keeps ends that once its cause is resolved, the
  upgrade moves it with no question.
  Where an earlier kit's gate the upgrade can move stands, the defect and the advisor name `/agent-workflow-kit upgrade`.
- **Breaking, for tools reading the kit's exports.** `coverage-producer.mjs` drops `UNIT_TESTS_COVERAGE_FLAGS` and
  `KNOWN_COVERAGE_FLAG_SETS`; `COVERAGE_PRODUCER_BODY` is now the command body.

## 21.0.0 — the kit's scripts live in one folder, `scripts/agent-workflow/`, run through one stable command (AD-220)

**Your project's `scripts/` stops being a pile of kit files.** Every kit script now lives in one folder the kit alone
writes, `scripts/agent-workflow/`, and your hook, gates and docs name one command that will not move again:
`node scripts/agent-workflow/run.mjs <name>`. One plain `/agent-workflow-kit upgrade` with your chat yes moves a
project that holds the 25 flat kit files.

- **The kit folder.** It holds runtime files only, laid out by meaning: `run.mjs`, `docs-size/`, `spec-schema/`,
  `archives/` and `git-hooks/`, plus `shared/`. No kit test suite is deployed, and no published package carries one;
  your commit hook no longer runs the kit's tests. Your size check already leaves the folder alone (20.1.0).
- **The stable command.** `node scripts/agent-workflow/run.mjs <name> [arguments...]` runs `docs-size`,
  `archive-changelog`, `archive-issues`, `archive-decisions` or `install-git-hooks` with every argument unchanged; any
  other name exits 2 with the list of known names. The names are a public contract every later release answers.
- **The move, in one upgrade run.** The `configs` step places the kit folder and, once
  `scripts/agent-workflow/run.mjs` stands, removes each flat kit file whose replacement stands or that has none, printing `scripts/<name>: removed — the kit's scripts live in
  scripts/agent-workflow/`; a file whose bytes are not the kit's, a link, a directory or an unreadable file is named
  and left; a file whose replacement is not placed yet is kept and waits for the next run.
- **Your consumers switch in the same upgrade.** The `gates-migration` step switches each flat gate to the command on
  your yes; the `hook-checks` item rewrites a managed commit hook to the command (an unmanaged hook stays yours); the
  agent edits the documented `package.json` scripts. After the removal the upgrade names each `scripts/*.test.mjs` of
  your own with the line that keeps it on every commit (`scripts/pre-commit.local`), prints one `git grep` line that
  finds every other file naming an old path, and, in a visible deployment, one line to commit the change together and
  merge it into every branch you still commit on.
- **After a no.** On a project with a `package.json`, an upgrade places the caps and index check and the ADR rotator
  even after a no to the enforcement offer; the changelog and issue rotators and the hook still wait for a yes. The kit's
  texts and the ADR rotator's own printed lines run a script of the kit folder only through the command.
- **Stated limits, each with its fix.** A no on the hook item stops every commit at Node's error naming a removed file
  until you apply the item or run `node scripts/agent-workflow/run.mjs install-git-hooks`. A no on the gates apply
  leaves those gates failing until you apply it. A checkout that does not carry the move yet (a branch forked earlier)
  commits with the kit's checks skipped, under one line naming the fix, and its old installer refuses the new hook,
  until you merge the move into it. In a project named `agent-workflow` the new hook carries the old installer's
  marker, so that installer rewrites the hook to the old paths instead, and every commit in a moved checkout stops at
  Node's error naming a removed file until `node scripts/agent-workflow/run.mjs install-git-hooks`, run in a moved
  checkout, writes it back.

MAJOR: every deployed kit script changes path, the upgrade removes the flat files, and the package no longer carries
the suites. Contracts: script-family revision 7, kit-command revision 6, distribution-files revision 23, init-project
revision 30.

## 20.2.0 — the project rules check is offered as a gate of every project (AD-219)

**Your project's rules can now stop a red gate run, not only a commit.** The check that each rules theme's effective
file still matches the record it was built from, `project-rules/rules-cli.mjs --check`, joins the kit checkers that
`checker-gates.mjs` and the upgrade's `tier` step offer as gates of your project:

- `node <kit>/tools/checker-gates.mjs --cwd <project>` previews a fifth line, `project-rules`, after `spec-coverage`,
  offered on every deployment, one with no rules theme laid yet included; an offered line is followed by its entry,
  `node "<kit>/tools/project-rules/rules-cli.mjs" --check`, and `--apply` (or the `tier` yes) writes it add-only, as
  for the other four.
- The gate passes over a theme the check answers `current` or `absent` and stops on one it answers `drift` or `record`,
  naming the remedy `/agent-workflow-kit upgrade`; unlike the commit hook's rules line, it waits for no theme to be
  `current` first.
- A decline of `checker-gates-declared` you recorded earlier stays current and covers the new candidate; the preview
  above and `--apply --only project-rules` still reach it.
- If your `docs/ai/gates.json` already declares a `project-rules` gate with `--cwd .` (the form `/agent-workflow-kit
  rules` runs), the preview prints `project-rules: id-taken` and, once no other candidate is offered, every upgrade reads its
  `checker-gates-declared` item as undecidable. Drop `--cwd`
  and its value from that gate's cmd: the gate runner already runs every cmd from the project root, and the preview
  then prints `project-rules: declared`.

Contracts: checker-gates revision 2, project-rules revision 11.

## 20.1.0 — the size check leaves the kit's own folder `scripts/agent-workflow` alone (AD-218)

**A coming kit release can move its scripts into one folder of your project without stopping a single commit.** The
kit's scripts will live in `scripts/agent-workflow`, and the kit's own repository already judges their size. Before
they move, `source-size-check` stops judging that folder in your project:

- Every tracked entry at or under `scripts/agent-workflow` is taken away before anything is judged, under every
  declared root, the root `.` and an absent `docs/ai/source-size.json` included: no line, byte, layout entry, files-per-root
  count or aggregate line counts it, and its own name is counted by nothing in `scripts`. The comparison is by whole
  path segment, so `scripts/agent-workflow-x/a.mjs` and `scripts/agent-workflowx.mjs` stay judged.
- Every `--check`, `--write-baseline` and `--override` run that judges the tree prints, as the last of its not-judged
  lines: `source-size: NOTE — scripts/agent-workflow is the kit's own folder, so nothing in it is judged here; the
  kit's own repository judges its files`. `--help` names the folder in its scope and layout sentences.
- A declared root at or inside the folder is a config stop, exit 2, naming the root; the roots `scripts` and `.` stay
  valid, and so does an `exclude` entry inside the folder.
- A recorded `baseline` or `layout.directories` key under the folder reads as gone: it warns, exit 0, and your next
  `--write-baseline` removes it with no reason.
- A declared scope whose only matches lie inside the folder judges no file on lines or bytes and is not refused as
  empty; its empty-root note says the root matches nothing outside the kit's own folder.
- The plan-shape check's source scope takes the folder away by the same rule.

No project holds the folder yet, so the changes you see today are the new NOTE line and the `--help` text that names
the folder. Contract: source-size revision 8.

## 20.0.1 — `init` removes the folders it leaves empty in the kit home (AD-217)

**A refresh no longer asks you to delete folders by hand.** `init` removes from an existing kit home every file in
the kit's folders that the package does not carry, but it kept the folders themselves and printed `kept <folder> (a
directory the package does not carry — yours to remove by hand)` for the topmost such folder of each tree, on every
run. Moving to 20.0.0, which ships no test suites, left 70 empty folders and 26 such lines. Now:

- After removing the files, `init` removes each folder the package does not carry that is left empty, children first,
  with one `removed <folder> (not in the package)` line for the topmost folder of each removed tree. The next run over
  the same home prints nothing for it.
- A folder that still holds something stays, with one `kept <folder> (a directory the package does not carry that
  still holds an entry)` line for the topmost such folder of each tree. A symlink the package does not carry stays the owner's, unchanged.
- The removal is a single non-recursive `rmdir` behind the same guards as the file removal; a failure is reported by
  folder and cause and fails the install, like a file that cannot be removed.

Your next `npx @sabaiway/agent-workflow-kit@latest init` removes the empty folders earlier refreshes left. Contract:
upgrade-delivery revision 10.

## 20.0.0 — the kit's text lives in kit files and one kit block; one upgrade moves your project once (AD-216)

**Your project's own files can no longer lose the kit's updates.** Until now the kit kept its standing text inside
files your project owns, three pointers and theme rows in `AGENTS.md` and three sections in `docs/ai/agent_rules.md`,
and found them by headings and anchor sentences. A project that moved a section to another heading stopped getting
its updates, and nothing said so. Now:

- **One kit block in `AGENTS.md`.** The upgrade writes one block between `<!-- workflow:kit:start -->` and
  `<!-- workflow:kit:end -->`, at the start of the file when there is none: a line saying the block is the kit's and
  governs over any copy of kit text elsewhere, a line to read `docs/ai/index.md` after the entry file and
  `docs/ai/agent_rules.md` before any code change, the methodology, orchestration and autonomy texts from the installed
  engine, and one row per rules theme. It is written current with no question and no copy kept. Text of your own
  goes outside the two comment lines. Marker lines that are not exactly one start before one end stop the upgrade
  with their line numbers. No line cap is judged on `AGENTS.md` any more.
- **The rules texts are rules themes.** Communication, Story sessions and the lens now ship as rules themes beside
  project-layout: `docs/ai/rules/<theme>.md` (the kit's), `docs/ai/rules/local/<theme>.md` (yours, which wins) and
  `docs/ai/rules/effective/<theme>.md` (what agents read before any code change). The lens theme comes from the
  installed engine. `docs/ai/agent_rules.md` is now yours: the kit lays it only where it is absent, and apart from the
  one-time step below never reads or writes it.
- **What retires.** `tools/rules-regions.mjs`, `tools/lens-region.mjs`, `tools/rules-insert.mjs` and
  `tools/project-rules/memory-map-row.mjs`; the three pointer pairs and the line cap; the advisor items
  `story-sessions-section` and `session-close-rules`. Every decline you recorded for the full-flow offer stays current.

**One upgrade moves your project once.** The deployment structure moves to `5.0.0`, and its note
`migrations/5.0.0-kit-text-in-kit-files.md` runs `node <kit>/tools/transition/index.mjs --cwd <project>` once, after
the upgrade wrote the block and the themes. It first checks that they are in place: the block, each engine text and
the lens theme. If one is missing, it refuses `replacement-missing`, removes nothing and names the fix (the upgrade
again, or `npx @sabaiway/agent-workflow-engine@latest init` and then the upgrade). Otherwise it removes, each whole with
any text written inside it, the three old pointer pairs, the old theme rows and the old line-cap footer from
`AGENTS.md`, and the Communication, Planning-review-and-process-fidelity and Story sessions sections from
`docs/ai/agent_rules.md`, found by their titles at any heading level, and prints one `removed:` line for each. A second
run prints only `unchanged:` lines. The kit keeps no copy: your version control is the rollback.

**What the one-time move leaves, by design:**

- a line of your own that points at a removed pointer (for example "the `workflow:methodology` slot") stays, pointing
  at nothing;
- a deployment that reaches this kit without passing the `5.0.0` step (an old memory-only seed adopted later) keeps
  its old copies;
- between updating the kit and running the upgrade, tools that check the structure version refuse;
- an older `agent-workflow-memory` refuses its own upgrade on a project this kit stamped `5.0.0`, and a bootstrap
  with an older memory keeps the copies its templates laid;
- a memory-only deployment gets no kit rules.

MAJOR: four modules, two advisor items and the engine's lens file path retire, and an older kit or memory refuses a
project at `5.0.0`. Contracts: entry-pointers revision 2, project-rules revision 10, transition revision 1 (new),
rules-regions retired, gap-screen revision 3, session-rules revision 4, tier-offer revision 7, upgrade-delivery
revision 9.

## 19.5.0 — the spec reader counts no children, and one plain upgrade brings it to every deployment (AD-215)

**The spec reader your project runs no longer refuses an index of more than 30 children.** The kit carries memory
8.7.0's reader pair and store-root template: the `fan-out` refusal is gone, so a folder of the spec store is bounded
by the layout check's entries per directory where it runs, and every index by its own `maxLines: 80`. A child listed twice and a
line that is not a child link still refuse.

**One plain upgrade writes the new reader.** The reader pair memory 8.0.0 to 8.6.3 shipped, one body throughout, is
now a known prior, so your upgrade names it and writes the bundled bodies, with no question and no copy kept:

`scripts/spec-schema.mjs: matches a body an earlier release shipped — refreshed to the bundled one`

and the same line for `scripts/spec-schema.test.mjs`. A store root you already have keeps its `(at most 30)` sentence:
it is your file, seeded once, and no reader judges that prose. Contracts: source-size revision 7, project-rules revision 9.

## 19.4.0 — each recorded pile is offered a queue row; the layout rules are read at every session start; the spec store drops files per root (AD-214)

**Recommendations now offers a queue row that plans the cleanup of each pile the size check records.** A pile is a
directory the layout record of `docs/ai/source-size.json` holds beyond its entries band: with the kit's limit of 20 at
10%, a record of 23 entries or more. For each pile no queue row names, the new chat item `source-size.piles` offers one
row at the end of the Later bucket of `docs/plans/queue.md`. On your yes the agent runs
`node <kit>/tools/source-size/piles-cli.mjs --write --cwd <project>`, which prints one `queued: <id> — <key>` line per
row, and the next run shows nothing. A no writes nothing, and the item comes back. Each row reads:

    - Plan the cleanup of the directory `<key>`, whose <n> entries the size check records over the limit of <v>, so its files are laid out by meaning — id PILE-<the key upper-cased, each run of other characters one dash>-<8 hex digits>
      - recorded in docs/ai/source-size.json under "layout"."directories"; a regeneration lowers the record as the directory shrinks

- **Your queue's own check decides.** The rows are judged by each `queue-audit-cli.mjs` gate of `docs/ai/gates.json`
  that checks this queue (with no such gate, by the readback alone), then read back, before anything is written.
  Where a write would not pass, nothing is written and the item is a stated skip naming why: a pile key a row cannot
  carry; a queue that cannot take the rows (absent, a link, unreadable, not a regular UTF-8 file within 8 MiB, CR line
  endings, a text the queue audit refuses, already failing its own check, or rows that would not read back in its
  Later bucket); not exactly one heading reading `Later` or opening with `Later `; a `docs/ai/gates.json` or a gate
  the advisor cannot read, or whose check cannot judge the queue; or the check refusing the queue with the rows added (a row cap, for one).
- **A pile a row already names is offered no more**, whatever the row's bucket or state.
- **No tree is walked**: the piles come from the record alone, so the offer follows the record, not the tree.

**The project-layout rules are read at the start of every session.** The theme's Memory Map row in `AGENTS.md` now
reads `**Start of every session**` where it read `Creating, moving or naming a file, a module or a spec`, and *The
spec mirrors the module* opens with `Specs live in docs/ai/specs.` Your upgrade writes both current: the earlier row
answers `refreshed`, and with no local rules file the earlier rules text answers `refreshed` and the effective file is
rebuilt from the new text; with one, the kit file is still refreshed, the op answers `pending` and names the merge for
the agent to make, as for any change of the kit's rules.

**Files per root no longer judges the spec store.** `docs/ai/specs` keeps its limits on entries per directory and depth,
but its file count is no longer recorded or judged, so a store recorded at one spec takes its third with no stop, while
a declared code root beyond its band still stops. A config that still records `docs/ai/specs` in `"layout"."roots"` is
read with no stop and warns on every check until the next record write drops it:

`source-size: WARNING — docs/ai/specs: recorded in "layout"."roots", but files per root no longer judges the spec store — the regeneration removes it`

A check with no stop prints the paste-ready regeneration line beside that warning. The limit line and the root lines
now say *declared root* where they said *judged root*.

## 19.3.0 — the orchestration note is written current with no question; a differing one is named with its route (AD-213)

**Your upgrade now writes the onboarding note of `docs/ai/orchestration.json` current, with no question and no copy
kept.** Before, the orchestration ensure wrote the note (its `_README` key) only when it was absent or matched a note
the kit had shipped; any other note was kept as found (`customized-preserved`), so an edited note stayed on old wording for good.
Now a current note is left (`already-current`), and an absent, earlier or any other note is written current
(`note-refreshed`, dry `would-refresh-note`), the note first and every activity, slot and key after it kept with its
value and in its order. A note the kit did not ship prints this line:

`docs/ai/orchestration.json: the current onboarding note was written over a different one (every recipe you set is kept); a note of your own goes in AGENTS.md, outside the two <!-- workflow: --> comment lines around the orchestration pointer`

- **An absent note says so**: `the onboarding note was absent and is now written (every recipe you set is kept)`.
- **`set-recipe` and the tier offer's slot write still keep a differing note**: the upgrade is the one writer over
  one, so every such write is named by its line.
- **Nothing else moves.** The seed, a config that appears while the seed runs (now judged by the same rule), a
  malformed config (`malformed-preserved`), a link or other node (`wrong-node-kind`) and a vanishing config
  (`race-unresolved`) behave as before; `customized-preserved` stays for the navigator index, and no token or cause is
  added.
- **The texts say the same.** `upgrade.md` (the orchestration token arm and paragraph), the `ensure-configs.mjs` header
  and `--help`, and the guide's *Reserved names and channels*, which names the note as the kit's and points at the
  ninth channel.

## 19.2.0 — the entry file's kit pointers and Memory Map rows are written current with no question; a differing one is named with its route (AD-212)

**Your upgrade now writes the kit's three pointers in `AGENTS.md` current, with no question and no copy kept.**
Before, the reconcile filled an empty pointer and refreshed one that matched text the kit had shipped; any other text
between a pointer's two `<!-- workflow: -->` comment lines was kept as found, with an advisory note, so an edited
pointer stayed on old wording for good. Now a current pointer is left, a known earlier one refreshed, and any other
text is written with the installed engine's fragment, every byte outside the two comment lines unchanged and a CRLF
file staying CRLF. Its clause in the reconcile line reads `wrote the current <name> pointer over a different one`, and
one note line names where your own text goes:

`[inject-methodology] note: text of your own goes outside the two <!-- workflow: --> comment lines around each pointer.`

- **The Memory Map rows of the rules themes follow the same rule.** A theme's row with other text is written with the
  current row (`the <theme> Memory Map row written with the current text`), and its note reads `a row of your own goes
  on a line of its own, its first cell a path of your own`. A theme with more than one row, or a row that does not
  close its cells on one line, is left as it stands with its reason.
- **The engine is read for every pointer the run judges.** A filled pointer cannot be judged without its fragment, so
  a file whose three pointers are all filled now stops with the install command when the engine is absent, where it
  was a zero-diff exit 0. The kit's own route always installs the engine; the No-Node walk reports that no pointer was
  brought current and continues the upgrade.
- **The line cap still guards every write**: a differing pointer whose write would pass the 100-line cap takes the
  same lane as a fill, and the chained soft skips are unchanged.
- **The advisory notes retire**: the procedures hint and the per-pointer upgrade advice no longer print.
- **The texts say the same.** `upgrade.md` (the pointers row and block, the No-Node walk, the step-4 and step-8
  relays), the run-list's pointers outcomes (`written over a different one`), `composition-handoff.md`, the procedures
  guide's cap-soft-skip paragraph and the guide's *Reserved names and channels*, which names the pointers and the
  rules-theme rows as the kit's and gains the ninth channel.

## 19.1.0 — the kit sections of the agent rules file are written current with no question; a differing body is named with its route (AD-211)

**Your upgrade now writes the kit's three sections of `docs/ai/agent_rules.md` current, with no question and no copy
kept.** Before, the `lens` step refreshed Communication (user-facing messages), Story sessions and the planning/review
lens only when a section matched a body the kit had shipped; any other body was preserved verbatim with a note, so an
edited section stayed on old wording for good. Now a current section is left, a known earlier one refreshed, and any
other body is written with the canon at the file's own heading number, in the file's own newline form, its trailing
blank lines kept and every byte outside the section unchanged. Its line names where your own text goes:

`[lens-region] the planning/review lens section differed from the current canon — written with it; text of your own goes under a ### heading of its own, titled unlike the kit's sections.`

From engine 5.12.2 on, the lens section's own intro says it is written current; with an earlier engine that ships the
lens canon, the step writes that engine's canon, whose intro still says a custom edit is preserved.

- **A `### 2.<N>.` heading that opens with a section's title words is that section.** Alone, `### 2.6. Planning,
  review & process-fidelity invariants: my additions` is written over too; beside the kit's own heading the two are
  doubled and neither is changed. A section of your own needs a title of its own.
- **A section with doubled headings is left.** With more than one heading for a section, the step prints `none of them
  was changed` for it, still reconciles the other sections, and asks you to retitle every heading but one, then re-run.
- **A target the step cannot rewrite safely is left alone.** A link or any other node that is not a regular file at
  the target, or a file that is not valid UTF-8, prints one line and nothing is written.
- **The line cap still guards every write where the file declares `maxLines`**: a section whose write would pass it
  is refused and left as it stands, exit 0; a file with no `maxLines` skips the guard with a note.
- **The texts say the same.** `upgrade.md` (the `lens` row, its relay and the report), `composition-handoff.md`, the
  run-list's `lens` outcome `differing body written` in place of `custom edit preserved`, the Recommendations remedy
  (a prior or any other body → the upgrade's `lens` reconcile), the rules template, and the guide's *Reserved names and
  channels*, which names the three sections as the kit's and gains the eighth channel: text of your own under a `###`
  heading of its own, titled unlike the kit's sections.

## 19.0.0 — the Jev copy is written current with no question beside a copy at a kit pin; `jev-skill.earlier` retires (AD-210)

**MAJOR: the advisor's `jev-skill.earlier` item is gone, and `apply-danger-check --variant jev-skill.earlier` is a
usage refusal, exit 2.** Before, the vendor's Jev skill copy in the agent skill roots was never updated silently: a copy
at an earlier pin was replaced only on your yes to `jev-skill.earlier`, and an absent root was filled only on your yes
to the `jev-skill` offer, both shown only once `TYPESAFE_API_KEY` was set. Now a copy whose two files match a pin the
kit shipped is the kit's, and beside one such copy in any of the three roots (`~/.agents/skills`, the Claude Code skills
dir, `~/.gemini/config/skills`) every root absent or behind the kit's pin is written with no question. A copy matching
no pin, a link or any other node there is yours: left untouched and named.

- **A new kit item, `jev-skill.not-current`.** Beside a copy at a kit pin the advisor renders this `lane: kit` item,
  which the agent applies with no question by the kit route, whatever the key and whatever decline you recorded. Its
  text reads `Jev's vendor skill is absent or behind the kit's pin in {n} agent skill root(s) beside a copy at a kit
  pin — written with no question`, and its `recipe:` line names every root its apply writes and each foreign copy it
  leaves.
- **The offer is for a first install only.** Where no root holds a copy at a kit pin, the `jev-skill` offer is
  unchanged — the key gate, the decline, your yes — and its text now reads `a skill root the kit fills is absent`.
- **The danger check** for the kit item admits the skill roots only while it judges the component accepted itself;
  over a home with no copy at a kit pin it admits nothing, so each planned write prints `refused:`, exit 1, and the
  no-question apply installs nothing there. A copy at a kit pin removed between the check and the writer's own read is
  not seen: the writer still fills every root it plans. A copy the vendor's `skills` CLI wrote with the same bytes
  counts as a copy at a kit pin.
- **The skill command's line.** `jev-skill.mjs --apply` prints `leftover: <path> — <cause>` where it printed
  `kept aside:`; its plan, argv and exit codes are unchanged. A script that read `kept aside:` reads `leftover:`.
- **The texts say the same.** The skill command's header, which now names the four routes that apply it; the jev and
  recommendations modes; `references/advisor-writers.md`; the guide's *Reserved names and channels*, which names the
  vendor skill copy at a kit pin as the kit's.

## 18.0.0 — the kit's two hook files are written current within a hook you wired; `gate-hook --reseed` and three advisor items retire (AD-209)

**MAJOR: `gate-hook.mjs --reseed` is removed, and the advisor's `gate-hook.marker-stale`, `read-lane.stale` and
`read-lane.missing` items are gone.** Before, a placed gate hook that differed from the kit's was preserved by
`gate-hook --apply`; the advisor offered the reseed route, on your yes, in two states only: a declaration carrying
`lcovProducer`, and an enabled read-lane. A wired gate hook whose file was missing got `read-lane.missing`, whose apply
was `gate-hook --apply`; a wired state-block hook whose file was missing was never offered at all. Now one rule covers
both kit hook files, `.claude/hooks/agent-workflow-gates.mjs` and `.claude/hooks/state-block-guard.mjs`: within a hook
you wired (for the gate hook, a `PreToolUse` `Bash` entry running its command; for the state-block hook, a `Stop` entry
whose command names `state-block-guard.mjs`, whichever copy it runs — in `.claude/settings.json` or
`.claude/settings.local.json`), an absent file is placed and one whose bytes
differ is written with the body the kit writes for it, in place, with no question and no copy kept. Wiring stays
yours: an unwired hook keeps its `gate-hook` or `state-block` offer and your yes.

- **Two new kit items, `gate-hook.not-current` and `state-block.not-current`.** Over a wired hook whose file is absent
  or differs, the advisor renders this `lane: kit` item, which the agent applies with no question by the kit route. Its
  text reads `<the hook file> is absent or differs from the body the kit writes for it — written with that body, with
  no question`, and its detail names the one file its apply writes. A stale stamp beside it is the upgrade-first skip.
- **`gate-hook --apply` writes a differing file.** It places an absent hook file, writes a differing one with the
  bundled body in place, leaves a current one, and wires the entry only while it is wired in neither settings file —
  so over a wired hook it writes the file alone. A differing file under an unwired hook is no longer refused: your yes
  to the offer writes and wires it.
- **The line.** A differing kit hook file reads `differs from the body the kit writes for it — written with that body;
  a hook of your own goes in .claude/hooks/<name>.local.mjs` (on a dry run, `would be written with that body`), from
  both hook writers. No line says preserved or reseed.
- **The danger check** for a kit hook item admits only that hook file and its folders, and only while it judges the
  hook wired; over an unwired hook it admits nothing (`refused:`, exit 1), so the no-question apply never wires a hook.
- **`read-lane` is the enable offer alone.** It renders while the hook is wired and the lane is off; a stale or absent
  hook under it is written by `gate-hook.not-current` first. The `--read-lane` currency refusal now names
  `gate-hook --apply`.
- **`--reseed` is gone, with no alias.** `gate-hook.mjs --reseed` now stops with `unknown argument: --reseed`, exit 2.
  No migration note is owed: every line that printed it — the retired items `gate-hook.marker-stale` and
  `read-lane.stale`, the writer's refusals, its diverged line and `--help` — is gone or now names `gate-hook --apply`,
  and a script that ran `--apply --reseed` runs `gate-hook.mjs --apply`.
- **The texts say the same.** The writer's header and `--help`; the hook, gates, state-block-guard and recommendations
  modes; `references/advisor-writers.md`; the README's hook and state-block-guard rows; the guide's *Reserved names and
  channels*, which names the two hook files and gains a seventh channel, `.claude/hooks/<name>.local.mjs`, for a hook
  of your own, which you wire.

## 17.0.0 — every kit agent file is written current with no question; `--executor` and `executor-vehicle.differing` retire (AD-208)

**MAJOR: `cheap-agents.mjs --executor` is removed, and the advisor's `executor-vehicle.differing` item is gone.** Before,
a placed cheap vehicle or roster-derived lens whose bytes differed from the kit's was `customized — preserved` forever,
a differing bundled `review-lens.md` was re-derived only on your yes to the `agents` item, and only the executor had a
no-question route. Now one rule covers every kit agent file — the five names the
kit bundles for `.claude/agents/` (`changelog-skeleton.md`, `executor.md`, `gate-triage.md`, `mechanical-sweep.md`,
`review-lens.md`) and each configured `review-lens-<model>-<effort>.md`: an absent one is placed, one whose bytes
differ is written with the body the kit writes for it, a current one is left, with no question and no copy kept.
Every other file under `.claude/agents/` is yours, and no kit tool writes it.

- **A new kit item, `agents.not-current`.** Over a placed component (a kit agent path holds a regular file) the
  advisor's `agents` key renders this `lane: kit` item, which the agent applies with no question by the kit route. Its
  text reads `{n} kit agent file(s) in .claude/agents/ not current — each is written with the body the kit writes for
  it, with no question`, and its `recipe:` line names every file the apply writes. Over a component not placed the
  `agents` offer is unchanged, and your yes to it is what places the component.
- **The lines.** A differing executor keeps, and a differing bundled `review-lens.md` now takes, `differs from the body
  derived from the vehicle settings — written with that body; its model and effort are set in docs/ai/vehicles.json`. Every other kit agent file
  reads `differs from the body the kit writes for it — written with that body; a vehicle of your own goes in
  .claude/agents/<name>.local.md with a name: of its own`. No line says customized or preserved.
- **A link stops the run.** A link, another non-regular node or an unreadable file at a kit agent path stops the writer
  naming it, in a dry run too, with nothing written; the advisor states that refusal as a skip. Every write is contained
  and atomic.
- **The danger check** for `agents.not-current` admits only the kit agent paths, and over a tree with no placed kit
  agent file it admits none (`refused:`, exit 1), so the no-question apply never places a component you never accepted.
- **The base `executor-vehicle` item yields** to `agents.not-current`, whose apply writes the executor: the two never
  render for one tree.
- **`--executor` is gone, with no alias.** `cheap-agents.mjs --executor` now stops with `unknown argument: --executor`,
  exit 2. No migration note is owed: its printed caller, the advisor's `executor-vehicle.differing` item, retires with
  it, and the `agents` item now writes the executor; a script that ran `--executor --apply` runs `cheap-agents.mjs
  --apply`, which writes every kit agent file that is not current.
- **The texts say the same.** The executor ensure's `pending` and `not-placed` lines and the `ensure-configs.mjs` help
  name the advisor's `agents` item; the writer's header and `--help`; the agents, upgrade and recommendations modes;
  `references/advisor-writers.md`; the README's agents row; the guide's *Reserved names and channels*, which names the
  kit agent files and gains a sixth channel, `.claude/agents/<name>.local.md`, for a vehicle of your own.

## 16.1.0 — the agent writes a differing executor vehicle with no question: a new advisor lane `kit` (AD-207)

**A placed `.claude/agents/executor.md` that differs from the body derived from `docs/ai/vehicles.json` is now
written back with no question.** Before, the advisor's `executor-vehicle.differing` item waited for your pick and
your yes, and its apply ran the whole agents writer. Now it is the first item of a fourth lane, `lane: kit`: the agent
runs its check line in the sandbox, shows the result, and at once runs its apply line once outside the sandbox. The
harness's own dialog there is the only ask. The item reads `the placed executor vehicle differs from the body derived
from docs/ai/vehicles.json — the derived body is written with no question`.

- **One file, one form.** The item's form is the new `cheap-agents.mjs --executor`: it plans the executor alone and
  reads no orchestration config, so its `--apply` writes `.claude/agents/executor.md` and no other file. The advisor,
  the danger check and the apply judge the same dry run, and the check admits only that file. The other vehicles are
  left byte for byte.
- **The executor's line names where to change it:** `.claude/agents/executor.md: differs from the body derived from the
  vehicle settings — written with that body; its model and effort are set in docs/ai/vehicles.json` (on a dry run,
  `would be written with that body`).
- **The verdict line counts a kit item in neither class.** With only kit items and no skipped check, it reads
  `nothing is broken`.
- **`init` checks and applies the item on its one y**, as it does a harness item.
- **The texts say the same:** the executor ensure's `pending` line and the `ensure-configs.mjs` help, the advisor's
  help, `references/advisor-writers.md`, the recommendations, upgrade and agents modes, and the README's
  recommendations and velocity rows.

## 16.0.0 — the upgrade writes the spec layer current with no question; `--replace-custom` and the kept-aside copy retire (AD-206)

**MAJOR: the `--replace-custom` flag is removed, and the upgrade no longer asks a yes before it writes a spec-layer
file.** Before, an edited `scripts/spec-schema.mjs`, `scripts/check-docs-size.mjs` or one of their suites was left as
it stood, the writes that depended on it waited, and the upgrade asked one yes before it kept the edit under
`.agent-workflow/kept-aside/` and replaced it. Now the four files follow the rule every other kit script follows: on
every plain run a body an earlier release shipped is refreshed, any other body is replaced in place and an absent file
is placed, with no question and no copy kept. An edited file's line reads `differs from every body this kit knows it
shipped — replaced by the bundled body; an edit meant to last goes in a script or suite of your own under its own name
in scripts/, or a config the script reads`.

- **The order stays.** The reader pair, then the checker pair, then the spec store root `docs/ai/specs/index.md`,
  seeded create-only. A write that fails stops every later one, and the step names the files already written.
- **Nothing waits behind an edit.** The checker pair and the store root no longer wait for a current reader pair or
  checker. The step never reports `customized-preserved`.
- **One closing line** after a run that wrote a file: `if a commit hook runs the files written above, they may stop
  the next commit`.
- **`--replace-custom` is gone, with no alias.** `ensure-configs.mjs --reconcile --replace-custom …` now stops with
  `unknown argument`, exit 2, nothing run. The replace block, its command and the upgrade's row 3 yes are gone with it.
  No migration note is owed: the flag only ever ran as the line the kit printed.
- **`.agent-workflow/` stays reserved.** No kit tool writes there any more; copies an earlier release kept there are
  yours, and nothing deletes them.
- **The texts say the same.** The upgrade mode's spec-layer paragraph and `specs` token list, the `spec-adoption` notes
  in `references/modes/recommendations.md`, the guide's *Reserved names and channels* (the four spec-layer files now
  among the files written over), and the header and `--help` of `tools/ensure-configs.mjs`. When the navigator ensure
  puts back a navigator the project's own checker rejected, its route now reads `the spec layer's write of the bundled
  modules the project's hook loads, then this step again`.

## 15.1.0 — the upgrade writes the kit rules file current with no question; the rules mode no longer moves an edit (AD-205)

**`/agent-workflow-kit upgrade` now puts the kit's rules file back to the kit's template, whatever it holds.** Before,
a `docs/ai/rules/<theme>.md` that differed from every body a release shipped was kept byte for byte and the kit's
updates to that file waited; a file with no frontmatter was kept and nothing else was written for its theme. Now any
such body (an edit, a body this kit does not know, a file with no frontmatter) is replaced by the bundled template
with no question and no copy kept, and the step reports `refreshed`.
Its line reads `differs from every body this kit knows it shipped — replaced by the bundled template; a rule meant to
last goes in docs/ai/rules/local/<theme>.md, where it wins`.

- **Your own rules live in the local file.** `docs/ai/rules/local/<theme>.md` is never written by the upgrade, and its
  rules win over the kit's. If you edited the kit file, move the edit there before you upgrade.
- **With a local file, the record is judged against the template.** When the record already holds the merge built
  from the template, replacing an edited kit file writes only that file; otherwise the step reports `pending`, and the
  record command it prints carries the template's digest.
- **`/agent-workflow-kit rules` offers three routes:** change a rule, drop your local rules, or change a number. The
  route that moved an edit of the kit file into the local file is gone, with the README row's clause about it.
- **The texts say the same.** The upgrade mode's project-rules paragraph and its `rules` token list (no
  `customized-preserved`), the header and `--help` of `tools/ensure-configs.mjs`, and the guide's *Reserved names and
  channels*, which now names the kit rules files among the files the next upgrade writes over.

## 15.0.0 — the opt-in ADR migration mode retires; status names the upgrade for an older ADR layout (AD-204)

**MAJOR: `/agent-workflow-kit migrate-adr-store` is gone, with no alias.** Since 14.50.0 the upgrade moves an older
ADR layout itself wherever `scripts/` holds the kit's decisions script, so the opt-in mode had nothing left to do
there. The mode, `tools/migrate-adr-store.mjs` and its suite are deleted, with the mode's catalog entry and its
`SKILL.md` section; the invocation now falls to `help`, like any unknown mode. No migration note is owed.

- **The advisor stops offering `adr-store-migration`.** The item is retired with no replacement, with its lane, its
  row in `references/advisor-writers.md` and its posture note in `references/modes/recommendations.md`. The writers
  table holds sixteen chat variants.
- **Status names the upgrade.** For a project on an older ADR layout (a retired archive file on disk, or a decisions
  script older than the store), the `ADR store` line now reads `old layout — /agent-workflow-kit upgrade moves it where
  scripts/ holds the kit's decisions rotator, or prints the rotator's refusal`, and the status mode's note carries the
  same text.
- **The store run's failure says what it knows.** When the upgrade's run of `scripts/archive-decisions.mjs
  --ensure-current` fails, its detail now ends `— the ADR store was not confirmed current` instead of `— the ADR store
  is not current`; the cause `adr-store-not-current` is unchanged.

Where `scripts/` holds no kit script, nothing in the kit moves an older layout any more.

## 14.50.0 — the upgrade moves an older ADR layout itself, with no question (AD-203)

**`/agent-workflow-kit upgrade` now brings your ADR store current in the same run.** Before, on a project still on the
retired three-tier ADR layout (a `docs/ai/history/decisions-archive*.md` monolith, or a decisions script older than the
one-file-per-ADR store), the upgrade held back `archive-decisions.mjs`, its suite and `archiver-structure.test.mjs`,
reported `old-adr-layout-migration-instructed` and named the opt-in `/agent-workflow-kit migrate-adr-store`. Now:

- **Every kit script follows the one rule, whatever the layout.** The decisions script and its two suites are
  refreshed, replaced or placed like every other kit script; the `scripts` step reads no ADR layout.
- **Then the store run.** After the last write, the step runs your project's `scripts/archive-decisions.mjs
  --ensure-current` with no question. It moves a retired monolith into `docs/ai/adr/` records, rotates a HOT window over
  its cap and writes the navigator, as needed, or writes nothing when the store is already current. When it brought
  the store current, its lines follow the step's other lines, each under `ADR store: ` (for example `ADR store:
  brought-current: migrated, navigator written`), and the step reports `refreshed`, or `seeded` when it also placed a
  kit script. It runs wherever the step judged
  the decisions script: always where you took the kit's scripts, and on a project that declined the enforcement offer
  when that script or its suite stands in `scripts/`. It never runs after a write that failed.
- **A refusal stops the upgrade.** When the decisions script ends with an error, a signal or a non-zero exit, the step
  reports `failed` with the cause `adr-store-not-current`, relays the script's own lines under `ADR store: `, and the
  upgrade stops; the kit scripts written before it stay as written.
- **A dry run** spawns nothing and, where it judged the decisions script, ends with one line saying the store run
  would follow the writes.
- **Retired:** the token `old-adr-layout-migration-instructed` and the cause `adr-layout-unverifiable`. The step's
  tokens are `seeded`, `refreshed`, `already-present`, `not-placed` and `skipped-no-node-evidence`.
- **The opt-in `migrate-adr-store` mode** has nothing left to do after an upgrade where `scripts/` holds the decisions
  script; it stays for a project whose `scripts/` holds no kit script.

MINOR: the upgrade gains the store run and one failure cause.

## 14.49.0 — the upgrade writes the kit's current scripts and hook installer with no question and no kept-aside copy (AD-202)

**`/agent-workflow-kit upgrade` no longer asks about its own scripts.** Before, an edited or absent kit script in
`scripts/` waited for the upgrade's one yes, and an edit was kept aside under `.agent-workflow/kept-aside/` first. Now
the upgrade's `scripts` step writes every kit script that is not the bundled body, the hook installer and its two
suites first, with no question and no copy kept:

- **Each file by proof.** A body an earlier release shipped is refreshed, an edited body replaced in place, an absent
  file placed; the current body is left. The line of an edited file names where an edit meant to last goes:
  `scripts/pre-commit.local` for the installer, a script or suite of your own under its own name in `scripts/`, or a
  config the script reads, for the rest. One closing line says the commit hook runs the files written, so they may
  stop the next commit.
- **Only where you took the kit's scripts.** The step works once a kit script other than the four that memory also
  places on its own (`archive-decisions.mjs`, its suite, and the `markdown-blocks.mjs` and `_expect-shim.mjs` that
  memory's copied files import) stands in `scripts/`. A
  project that declined the enforcement offer keeps those standing copies current, with an absent one they import
  placed, gets no other kit script, and one line says so.
- **The one yes is the spec layer's alone.** The replace block and its yes now name only the four spec-layer files,
  whose edit is still kept aside first. The `--only scripts` run no longer surveys the spec layer, and the step's
  tokens are `seeded`, `refreshed`, `already-present`, `not-placed`, `old-adr-layout-migration-instructed` and
  `skipped-no-node-evidence` (a dry run: `would-seed`, `would-refresh`); it never prints `pending`.
- **The hook line names the plain upgrade.** When the `commit-guard` or `hook-checks` apply finds a hook line the
  installer left out, its line says the upgrade writes the kit's current installer over any other body with no
  question; migration note 3.0.0 step 4 says the same.
- **The guide names the reserved names.** `references/contracts.md` gains *Reserved names and channels*: the names
  the kit writes over are its own, a declaration seeded once is yours, five places hold your own checks, scripts,
  settings, rules and an agent's model, and no path the kit bundles and places as its own has a dot-separated part
  exactly `local`, so a name like `scripts/pre-commit.local` is yours (the section names its two exceptions).
- **Unchanged:** the hold-back of the decisions files on an older ADR layout, the unreadable layout keeping the
  installer set current, and the upgrade never running the installer.

MINOR: no question for the kit's scripts, and a new guide section.

## 14.48.0 — the kit's decisions script brings an ADR store current in one command; a copy of its previous body is now a known earlier body (AD-200)

**`references/scripts/archive-decisions.mjs` is memory 8.5.0's script, byte for byte.** Its new `--ensure-current`
mode judges the ADR store before any write and brings it current (migrate, rotate, the navigator only when it
differs), writing nothing when it already is; every write it makes to a project file, in every mode, replaces that
file whole through a temporary file and a rename. Detail: memory's CHANGELOG, 8.5.0.

- **The previous body is now a known earlier body.** A `scripts/archive-decisions.mjs` as memory 8.1.3 to 8.4.0
  shipped it is refreshed by the upgrade's `scripts` step with no question, unless the project is on an older ADR
  layout, where the decisions files stay held back, or its ADR layout cannot be read. Without this row the new bundled
  body would make that copy read as an edit, named in the replace block and kept aside on the yes.
- **Unchanged until a later release:** the upgrade does not run the new mode yet; its text, the `migrate-adr-store`
  mode and the hold-back of the decisions files on an older ADR layout stay as they are.

MINOR: the mirrored mode and one catalog row.

## 14.47.0 — the `hook-checks` item no longer replaces your hook installer; a hook line it left out names the upgrade (AD-199)

**Applying `hook-checks` no longer replaces your hook installer.** Before, its apply first replaced a
`scripts/install-git-hooks.mjs` an earlier release shipped with the kit's current one, and could put it in place
beside older installer tests. Since 14.46.0 the upgrade keeps every kit script current, so that replace only repeated
the upgrade's work, and it is gone:

- **`hook-checks` runs your installer as it stands.** Its preview prints no `refresh:` line, the apply itself writes
  and restores no file (the installer still writes the hook), and the check before the apply refuses any write for
  this item. Its note in the Recommendations mode no longer warns that the replace may grow a recorded size.
- **A hook line the installer left out names the upgrade.** When the installer exits 0 but the hook lacks a line the
  `commit-guard` or `hook-checks` apply passed, the apply still exits 6, and its line now ends by naming
  `/agent-workflow-kit upgrade`, which brings the installer to the kit's current body (a body a release shipped
  refreshed with no question, any other kept aside and replaced on its one yes), then says to apply the item again. Before, the line called a refresh from the kit's copy your own step.
- Migration note 3.0.0 step 4 says the same.

## 14.46.0 — every upgrade keeps all the kit's scripts in your `scripts/` current, an edit kept aside and replaced on the one yes (AD-198)

**A kit script in `scripts/` no longer stays stale or missing forever.** Before, the upgrade's `scripts` step
refreshed only the hook installer and its two suites, seeded the four ADR files once and then never touched them, and
left every other kit script outside the spec layer as it was deployed. Now the upgrade's `scripts` step judges every kit script the bundle ships (all of
`references/scripts/*.mjs` but the spec-layer files, which the `specs` step keeps), each by proof:

- **A body an earlier release shipped is refreshed** to the bundled one with no question; the current body is left.
- **An edited or an absent file waits for the upgrade's one yes.** It is named in the one replace block, each line
  adding that the commit hook runs it, so it may stop the next commit; on the yes an edit is first kept aside under
  `.agent-workflow/kept-aside/`, then replaced, and an absent file is placed. On a no nothing edited is replaced and
  nothing absent is placed; the next upgrade asks again. An edit to the hook installer belongs in
  `scripts/pre-commit.local`; any other in a script or suite of your own under its own name in `scripts/`, or in a
  config the script reads.
- **Only where you took the kit's scripts.** The step works once at least one kit script stands in `scripts/`;
  otherwise it places nothing and reports `not-placed`. A project with only a `package.json` no longer gets the four
  ADR files seeded.
- **No file waits on another.** An edited member of the installer set no longer holds back the other two; the
  installer and its two suites are still written first.
- **On an older ADR layout** `archive-decisions.mjs`, `archive-decisions.test.mjs` and `archiver-structure.test.mjs`
  are held back, with the opt-in `/agent-workflow-kit migrate-adr-store` named; a layout that cannot be read keeps the
  installer set current and fails the step.
- **The step's outcomes:** `refreshed`, `pending` (a file waits for the yes), `already-present`, `not-placed`,
  `old-adr-layout-migration-instructed`, `skipped-no-node-evidence`, and `seeded` on the replace run;
  `customized-preserved` no longer comes from this step.
- **The replace run** (`ensure-configs --reconcile --replace-custom <digest>`) keeps every edit aside, then runs the
  kit scripts, then the spec layer, then the navigator when nothing failed. A step whose survey was refused takes no
  part, and each step runs under the replace even when nothing was edited, so a file edited after the block printed is
  reported, not replaced. An `--only scripts` or `--only specs` run also surveys the other step, without a write, so
  its block names every file waiting for the yes.
- `references/modes/upgrade.md` says where a refresh or a placement may grow a recorded size and that the size check
  names its own reasoned `--write-baseline`.
- Stated limit: an older body of a script the kit has no record of reads as edited, so it costs one kept-aside copy.
- Contracts: distribution-files revision 2 (parts scripts and replace-set), init-project revision 17 (git-hooks 14),
  vehicle-settings revision 4, node-evidence revision 6, docs-navigator revision 3.

## 14.45.0 — the kit's search and plan checks no longer walk into the folder of kept-aside copies (AD-197)

**A kept-aside copy no longer shows up beside the live file.** Since 14.44.0 the upgrade keeps a replaced edit at
`.agent-workflow/kept-aside/<16 hex>/<path>`. The kit's literal search (`tools/repo-search.mjs`, the MCP `repo_search`
tool) walked into that folder, so a project-wide search returned the stale copy next to the live file and an agent
could read or edit the wrong one; the plan-shape check walked into it too, so a short anchor such as
`check-docs-size.mjs` could match the copy as well as the live `scripts/check-docs-size.mjs`.

- **The search's walk never enters `.git`, `node_modules` or `.agent-workflow`, at any depth**, unless that folder or a
  path inside it is named as a target (`--path`, `--paths-file`, the MCP `paths` field); below a named target the rule
  applies again. A regular file with one of those names is still searched, and a symlink the walk meets is still a
  counted skip. `--help` and the MCP `repo_search` `paths` description name the three folders.
- **The plan-shape checks never walk into those folders either**, for anchor candidates, the pin search and sweep
  expansion; they have no named exemption.
- **One list.** `tools/repo-lex.mjs` exports `RESERVED_DIR` and `NEVER_WALKED`; the search and the plan-shape walk
  import `NEVER_WALKED`, and the kept-aside writer imports `RESERVED_DIR`.
- **`--help` and `-h` are read only at a flag position.** Before, they were read anywhere in the arguments, so MCP
  `repo_search {"pattern": "--help"}` answered with the help text and searched nothing; a pattern or a target spelled
  `--help` is now searched. An unknown argument beside `--help` is a usage error.
- Contracts: repo-search revision 1 (new; the search had none), plan-review-loop revision 12.

## 14.44.0 — before the upgrade replaces a spec-layer file you edited, it keeps your edit aside and names it, under one replace block (AD-196)

**An edited spec-layer script is no longer lost on the upgrade's yes.** Before the bundled body replaces it, the
upgrade copies the edit, unchanged, to `.agent-workflow/kept-aside/<16 hex>/<path>`, reads the copy back and proves its
sha256; the replace block names that path before the ask, so the yes is given over the exact copy.

- **One replace block per run.** `ensure-configs.mjs --reconcile` prints ONE block, when any file's write waits for
  the yes, after every op's lines and before the failure footer, on a plain run, a `--dry-run` and an `--only` run alike: one line per file whose write waits for
  the yes, naming its kept-aside path and where an edit meant to last belongs (for the spec layer: a script or suite of
  your own under its own name in `scripts/`, or a config the script reads), then one command line. The specs op no
  longer prints a replace line of its own. Over the files the specs op names the digest is the one it printed before,
  so a digest an earlier release printed stays valid.
- **The yes run** (`--replace-custom <digest>`) surveys first and writes nothing when files are still edited but
  the set or its bytes changed since the block printed (`race-unresolved`, with a fresh block); otherwise it keeps every edit aside, proven, before
  the first replace, then replaces, then regenerates the navigator only when nothing failed. Each bound file is
  checked against its bound bytes again right before its own write. No token or cause is added.
- **`.agent-workflow/` is the family's reserved folder** (`references/contracts.md`). Its own `.gitignore`, holding
  exactly `*` and a line feed, keeps git from seeing a copy in either visibility mode, with no edit of your `.gitignore` or git's
  exclude: it is written when absent and proven before the first copy, and one holding other bytes stops the run with
  nothing copied or replaced. A link or a non-directory on the way, or a copy already there with other bytes, stops
  the run too. The kit never overwrites or deletes a kept-aside copy.
- The upgrade's row 3 and the `configs` run-list entry ask one yes naming every file the block names, each edit's
  kept-aside copy and that the bundled body replaces it.
- Recorded debt (`docs/debt.md`): REPLACE-RUN-EMPTY-UNION-MISSES-A-NEW-EDIT — when a replace run's survey finds no
  edited spec-layer file, a file that turns edited before the op's own survey is reported `customized-preserved` with
  no ask; the next plain run asks.

Contracts: distribution-files revision 1 (new, under kit/install), docs-navigator revision 2.

## 14.43.0 — the commit hook runs your own scripts/pre-commit.local first, and the upgrade delivers that installer (AD-195)

**A deployment's own commit checks now go in `scripts/pre-commit.local`, with no edit of a kit file.** The bundled hook
installer (memory 8.4.0) writes, right after `set -e`, a comment line naming that file and
`if [ -f scripts/pre-commit.local ]; then bash scripts/pre-commit.local; fi`; the file runs with bash before the
kit's lines, and a non-zero exit stops the commit. The kit never writes, reads or ships it.

- **Delivered by the upgrade.** `script-priors.mjs` appends one 8.3.0 row per member of `INSTALLER_SET`, so the
  enforcement-script ensure (op `scripts`) replaces an unedited 8.3.0 installer and its two suites with this kit's
  copies, as it already did for 4.0.0-8.2.1. No ensure op, token or cause changes.
- **The hook itself gains the line only when the new installer next runs**: a visible deployment's `prepare`, or the
  apply of the `enforcement`, `commit-guard` or `hook-checks` item (`hook-checks` refreshes a known-prior installer
  first; the other two run the installer in place). The upgrade replaces the installer file, not the hook.
- Stated limit: where the 8.3.0 `install-git-hooks.test.mjs` stays beside the new installer — `hook-checks`
  refreshing the installer alone (before the next upgrade, or while an edited member withholds the set), or a set
  refresh stopped after the installer — that suite fails inside the hook and every commit stops: an unedited set or a
  stopped refresh until the next upgrade refreshes the set, a withheld set until its edit is replaced.

Contracts: init-project revision 16 (part git-hooks revision 13).

## 14.42.0 — the upgrade refreshes the hook installer with its two suites, so a commit through the hook passes them again (AD-194)

**Where the hook installer and its two suites carry a body a release shipped (memory 4.0.0 to 8.2.1), the upgrade now
replaces all three with this kit's copies.** The earlier `install-git-hooks.test.mjs` spawned git with the variables
the hook inherits, so under a real `git commit` its linked-worktree test failed and the hook stopped every commit; after
one upgrade a commit from the main worktree passes both suites.

- **One set, one rule.** The enforcement-script ensure (`ensure-configs.mjs --reconcile`, op `scripts`) refreshes
  `install-git-hooks.mjs`, `install-git-hooks.test.mjs` and `install-git-hooks-repo-exec.test.mjs` together on every
  Node deployment, whatever its ADR layout, the installer first. An edited member keeps all three as they stand
  (`customized-preserved`); an absent one is never placed; each member gets its own outcome line. A symlink, a
  directory or an unreadable bundled member stops the op before any write; a write refused partway names the members
  already replaced, none rolled back.
- **The two ADR outcomes that seed nothing** — an older ADR layout and a layout the op cannot read — still refresh the
  set, and their line now says the ADR files were not seeded instead of that nothing was written.
- **The known-prior catalog.** `script-priors.mjs` exports `INSTALLER_SET` and appends three rows for the suites'
  shipped bodies: `install-git-hooks.test.mjs` 4.0.0-7.1.2 and 7.2.0-8.2.1, `install-git-hooks-repo-exec.test.mjs`
  4.0.0-8.2.1.
- `hook-checks` is unchanged: it still refreshes the installer alone, and the next upgrade refreshes the suites beside it.
- Stated limit: a commit from a linked worktree of a deployment still stops in the hook (debt row
  LINKED-WORKTREE-COMMIT-STOPS-IN-THE-HOOK).

Contracts: init-project revision 15 (part git-hooks revision 12).

## 14.41.0 — the commit hook runs the project-rules check and the layout check, set up by two advisor items on your yes (AD-193)

**Two new advisor items set the checks up: `source-size.layout` records the directories already beyond the layout
limits, and `hook-checks` adds the project-rules line and, once layout can be judged, the layout line to your
pre-commit hook.** The agent applies each on your chat yes; a no writes nothing, and the item is offered again on the
next run.

- **`hook-checks` (harness lane).** `git-hooks.mjs --hook-checks` plans a line while it is missing and its check can
  pass (every project-rules theme current; the layout setup answering `armable`), and whenever a line of its role runs
  another path than this kit's tool. A hook installer a release shipped unedited (memory 4.0.0 to 8.2.1) is replaced
  with this kit's copy first; the check shows that replace with both digests. After the installer runs, the hook is
  read again: an outcome with a passed line unarmed (or the installer failing) exits 1, and the earlier installer
  comes back exactly when the hook still holds the bytes it held before the run. Over a clone with no pre-commit hook,
  the installer writes its whole hook, whose docs, archive and `scripts/` test lines then run at every commit too.
- **`source-size.layout` (chat lane).** Offered when the piles already there must be recorded first: with no size
  config, `source-size-check.mjs --write-baseline --reason "initial adoption"`; on a minted config without layout,
  `--write-baseline --layout --reason "initial adoption"`. Its recipe line says how a branch or linked worktree without
  the record is judged. Where the size check stops on a minted config, or a declared root sits inside `docs/ai/specs`,
  the item is not offered and a skip line says why; on a schema-1 or unminted config that config's own item speaks.
- **`--write-baseline --layout`** on a minted config without layout now raises the layout record alone: growth since
  the last record refuses, exit 1, writing nothing, and names the plain `--write-baseline --reason` it needs first.
- **One setup rule.** `tools/source-size/setup.mjs` states what a `--check` run judges and answers `armable`, `record`
  or `held`; the advisor and the leaf both ask it, of the tree on disk, through the read core's `readLayoutSetup`.

**Upgrade note.** Say yes to `source-size.layout`, when it is offered, before `hook-checks`. Where your size config
measures `scripts/`, the installer replace can grow that root past its record: the next size check, the hook's layout
line or a declared source-size gate, then stops and names the reasoned `--write-baseline`; run it once. The new hook
lines carry this kit copy's absolute tool paths, so a moved or removed kit stops every commit until `hook-checks` is
applied again from the kit in place.

## 14.40.0 — the size check judges every limit with a tolerance, counts entries per directory, depth and files per root, and changes a kit number only through `--override` (AD-192)

**`source-size-check.mjs` now judges five limits from one frozen kit table, each with a tolerance: a value over its
limit but within its band, ceil(value × tolerance / 100), warns on every run and still exits 0, and only a value
beyond the band stops, unless a record holds it.** The table: lines per file 400 (10%), bytes per line 1000 (0%), entries per directory 20 (10%), depth 5 (0%),
files per root the recorded count (10%). On a present config, a finding stops exactly when `--write-baseline` would raise a record; a record
above the tree, or one whose file is gone, now warns until the regeneration lowers or removes it.

- **Layout.** Entries per directory, depth and files per root are counted over every tracked entry under each declared
  root, and over `docs/ai/specs` walked from disk as one more root. Start it with
  `source-size-check.mjs --write-baseline --layout --reason "<text>"`: the record goes under the new machine key
  `layout`. Until then every run prints one line saying layout is not judged.
- **No config.** `--check` on a project with no `docs/ai/source-size.json` judges layout alone under the kit's values,
  says so, and writes nothing; `--write-baseline --reason "<text>"` writes the whole config in one write.
- **Config schema 2.** `docs/ai/source-size.json` holds the scope, the record and reasoned overrides; the numbers live
  in the kit. `--override <id> [--value <n>] [--tolerance <p>] --reason "<text>"` changes one limit and regenerates
  the record in the same write; `--override <id> --kit-default --reason "<text>"` returns it to the kit's (files per
  root takes a tolerance only). `/agent-workflow-kit rules` routes "change
  a number" to that command and runs it on your yes. The root `.` covers the whole tree; a config declaring no
  extension judges no file's lines and says so.
- **Schema 1.** An old config is still read. `--check` stops on it and names the move; `--write-baseline` and
  `--adopt` move it to schema 2 in their one write, keeping your scope and records. The advisor offers the move as
  `source-size.schema-1`, and the gate fill does not offer the source-size gate over it.
- **Everywhere it is read.** The gate matrix prints a green source-size check's warning lines under its row; the
  practice block of every `procedures` render names the five limits with their tolerances, whether layout is
  recorded and, on a schema-1 config, the move.

**Upgrade note.** A deployment whose `docs/ai/source-size.json` is schema 1 has one step: the check stops on it, so
say yes when the advisor shows `source-size.schema-1`, and it runs `--write-baseline` once to move the config (a raise
riding the move asks for `--reason`). Every other deployment needs no step. A file of 401 to 440 lines now warns instead of stopping, and its record
warns as obsolete until the next `--write-baseline` removes it. To judge layout, run
`source-size-check.mjs --write-baseline --layout --reason "<text>"` once.

## 14.39.0 — agents find the project rules from a row in the entry file's Memory Map, and you change them through one command, `/agent-workflow-kit rules` (AD-191)

**Every upgrade now keeps a Memory Map row in `AGENTS.md` that links `docs/ai/rules/effective/project-layout.md`, so an
agent reads the layout rules before it creates, moves or names a file.** The new `/agent-workflow-kit rules` changes
your own rules: it shows the exact text and writes `docs/ai/rules/local/<theme>.md` only on your yes, then rebuilds and
checks the file agents read.

- **The Memory Map row.** `inject-methodology.mjs reconcile` adds one row per rules theme on the line after the
  `docs/ai/agent_rules.md` row, in the same one write as the three pointers, whether or not the effective file exists
  yet. A row already there is kept byte for byte, also when you edited it; a row with a text an earlier release
  shipped is refreshed (none yet). Where it cannot be placed (no `docs/ai/agent_rules.md` row, that row on two lines,
  or the 100-line limit) the row is skipped with its reason and nothing stops. The reconcile's line names the row's
  outcome beside the pointers, the zero-diff line included; a run that adds a row is no longer zero-diff.
- **`/agent-workflow-kit rules`, a Configure writer.** It starts with the rules ensure, then does one of three things you
  ask: change a rule in your local file; move an edit you made to the kit file `docs/ai/rules/<theme>.md` (its ensure
  line says it carries your edit) into your local file and delete the kit file, which the next ensure seeds again; or
  drop your local file. On `pending` it does the merge, shows what changed and records it. It stops on a refusal, ends
  on `rules-cli.mjs --check` answering `current`, and never writes the effective file by hand.
- **The upgrade offers the mode** on a kit-file line that says it carries your edit, and its step-4 and step-8 reports
  relay the Memory Map row's outcome.
- **The architecture template points to the layout rules.** `references/templates/architecture.md` drops the Layers and
  Module Boundaries sections for one section naming `docs/ai/rules/effective/project-layout.md`; a deployed
  `docs/ai/architecture.md` is yours and is not changed.
- The router budget for a mode read with the router is 53248 B (was 52224 B); the router stays within 12288 B.

**Upgrade note.** No step: the next upgrade adds the row to `AGENTS.md`. To change a layout rule, run
`/agent-workflow-kit rules` and say what to change.

## 14.38.0 — the upgrade and bootstrap lay the project-layout rules into your project and keep the file agents read current; with your own local rules the agent does the merge (AD-190)

**`/agent-workflow-kit upgrade` and bootstrap now write the project-layout rules into `docs/ai/rules/`, keep
`docs/ai/rules/effective/project-layout.md` a copy of them, and record what it was built from, so
`rules-cli.mjs --check` answers `current`.** Where you keep your own rules in `docs/ai/rules/local/`, no code merges
them: the upgrade prints the merge the agent does and the command that records it.

- **A ninth upgrade ensure, `rules`,** runs after the spec layer and before the navigator, so the navigator lists the
  files it lays. Its outcome is one of `seeded`, `refreshed`, `regenerated`, `pending`, `customized-preserved` or
  `already-current`, or `failed` with its cause; `--dry-run` answers the `would-` form and writes nothing. Bootstrap
  runs it as `ensure-configs.mjs --reconcile --only rules` in step 10, before the navigator re-run.
- **The kit file `docs/ai/rules/<theme>.md`** is created when absent, kept when it is the bundled template, refreshed
  when it holds a body an earlier release shipped, and kept byte for byte when you edited it: the line then says your
  own rules belong in `docs/ai/rules/local/<theme>.md`, where they win. The catalog of earlier bodies ships empty, so
  nothing is refreshed yet.
- **With no local file** the effective file is rebuilt as the kit file's copy and its record entry is written; an
  edited kit file with no frontmatter is kept and nothing else is written for that theme.
- **With a local file** nothing is written to the effective file or the record; until the merge is recorded, the line
  starts `merge needed — `, states how to merge (by meaning, the local file winning a conflict, the frontmatter kept,
  the user shown what changed) and prints the exact `rules-cli.mjs --record` command to run after it.
- **A `docs/ai/rules/effective/sources.json` that reads as UTF-8 text but is not JSON of the record's schema** is now
  replaced by the record writer instead of stopping it, in `--record` and in the upgrade alike; a directory or a
  symlink on its path still stops it, writing nothing.

**Upgrade note.** No step: the next upgrade lays the theme. If it prints `merge needed`, the agent merges, shows you
what changed and runs the printed command.

## 14.37.0 — the first project rules theme, project layout, ships with the writer of a record of what each effective rules file was built from and a read-only check; nothing is laid into a project yet (AD-189)

**The kit now carries default project rules as thematic prose files, starting with project layout, and a command
line that checks the file agents read still stands for its sources.** This release ships the files' shape, the theme
registry, the record's writer and the check; the upgrade op that lays the theme into your project comes in a later release,
so this one writes no rules file into your project.

- **Four files per theme.** `docs/ai/rules/<theme>.md` is the kit's rules, `docs/ai/rules/local/<theme>.md` is
  yours and wins, `docs/ai/rules/effective/<theme>.md` is what agents read, and
  `docs/ai/rules/effective/sources.json` records, per theme, the sha256 of the kit, local (or `absent`) and effective
  files. Rules are plain prose with no keys; with no local file the effective file equals the kit file, with one an
  agent merges the two by meaning once. No code merges two texts.
- **The project-layout template** (`references/rules/project-layout.md`): a module is a directory holding its code,
  tests, mocks, fixtures and command-line entry; its index exports only what is used outside; no README repeats its
  spec; modules nest by meaning, never by technical layer; a spec's path mirrors its module's; old code keeps its
  place as a recorded exception.
- **`node tools/project-rules/rules-cli.mjs --check [--cwd <project>]`** prints one line per theme — `absent`,
  `current`, `drift` naming every moved file, or `record` with its state — and writes nothing. It exits 0 when every
  theme is `current` or `absent`, 1 otherwise, every stop line saying `run /agent-workflow-kit upgrade`; 2 is usage.
  It judges only against the record, never against the bundled template.
- **`--record --theme <name> --kit <sha256> --local <sha256|absent> --effective <sha256>`** is the merging agent's
  call: it writes the theme's entry only when the files still hash to the passed digests and the effective file fits
  the merge, and otherwise exits 1 naming the failed condition, writing nothing.

**Upgrade note.** No step: the module ships, and no rules file reaches a project until the later upgrade op.

## 14.36.0 — the review lens runs on opus/high by default and its model is a setting; the task tier offer proposes the executor, not codex (AD-188)

**The bundled review lens now takes its model and effort from `docs/ai/vehicles.json`, opus and high unless you set
otherwise, and the agents writer keeps the placed `review-lens.md` in step with that setting.** Before, the lens was
pinned to sonnet in its bundled file, and a project that wanted another model edited the placed copy by hand.

- **One setting.** `docs/ai/vehicles.json` takes an optional `review-lens` section of exactly `model` and `effort`
  (bare tokens, checked like the executor's). Without the section the lens runs opus/high; a malformed section makes
  the file unreadable, and the agents writer stops with `CHEAP_AGENTS_VEHICLES` and places nothing. New projects get
  the section in the seed; an existing file is never rewritten and needs no section.
- **The placed lens is derived.** `/agent-workflow-kit agents` builds `review-lens.md` from the bundled body with
  exactly its `model:` and `effort:` lines set from the posture, and re-derives a placed copy that differs on
  `--apply` (`would re-derive` in the preview). The report prints
  `review-lens posture: model=… effort=… (source: file|default) — set in docs/ai/vehicles.json`. The cheap-lane
  vehicles and the lenses a review roster derives stay preserved when you customize them.
- **The upgrade reaches it through the `agents` item.** When the placed lens differs from its derived body, the
  advisor's `agents` item says so beside any vehicles still to place; the agent applies it on your yes after its
  check.
- **The tier offer proposes `subagent`, then `solo`, for `task.author` and `task.execute`.** `delegated` is no
  longer offered, so a ready codex changes no offered task value. A recorded decline of the offer stays current.

**Upgrade note.** Run `/agent-workflow-kit upgrade` and answer yes to the `agents` item: the placed review lens moves
to opus/high. To keep another posture, set it in the `review-lens` section of `docs/ai/vehicles.json` first, for
example `"review-lens": { "model": "sonnet", "effort": "high" }`. A task slot an earlier tier offer set to
`delegated` stays as it is; `/agent-workflow-kit set-recipe --set task.execute=subagent` (and `task.author`) moves it.

## 14.35.0 — every advisor item that only said "do it by hand" now names the kit tool the agent runs on your yes, or plainly says it is your own step; a shipped table lists each item's writer (AD-187)

**The `HAND-APPLY` marker is gone from the advisor, its mode docs and the README: each item it marked either has a
writer the agent runs on the chat yes or is a user item whose apply line is your exact step.** Before, those advisor
lines and the masked `mcp` report carried `HAND-APPLY`, which left the step to you even where a kit tool could make
the write.

- **Three `docs/ai/gates.json` arms and `review-recipe` are user items.** The fill only adds gates, so a coverage
  checker with no producer it can place, a checker with no producer it can recognise, and a gate squatting the
  `source-size` id are your own edits: the new variant `gates-inert.unfillable` and the moved
  `gates-inert.producer-unrecognized` and `source-size.id-squatter` render `your own step — in docs/ai/gates.json …,
  then run /agent-workflow-kit recommendations`, with the item's own facts on the `recipe:` line of the two
  `gates-inert` arms (the squatter's message states its fact). The squatter's step
  prints the `node "<tools>/source-size-check.mjs" --check` repoint only when that path is safe to print in a gate cmd,
  else the rename alone. `review-recipe` names `/agent-workflow-kit setup` or `set-recipe` as your step;
  `/agent-workflow-kit backends` is a report, not a writer. `init` lists each as `listed, not applied here` and applies
  nothing. Lanes: nine user, fifteen chat, twenty-one harness.
- **The ADR store migration keeps its writer, under two yeses.** `adr-store-migration`'s apply is the bare
  `migrate-adr-store.mjs --dry-run` line: on your first yes the agent runs it and shows the whole plan; the same line
  with `--apply` in place of `--dry-run` runs only on a second yes given over that plan.
- **A declined offer is recorded by the agent.** `spec-adoption`, `jev-connect`, `jev-skill` and `jev-skill.earlier`
  carry a `decline alternative` on their `recipe:` line: on your decline the agent runs the `ack-write.mjs` line and
  its printed `--apply` instead of the apply, and the item stays away (a Jev skill decline lasts until the kit pins a
  newer skill). Seed, connect or install keep their route.
- **The masked `mcp` report names the route.** Where a sandbox hides `.mcp.json`, `mcp` writes nothing, exits 0 and
  names the advisor's `mcp-channel` item with its check and apply lines (the `mcp-channel.differing` arm's under
  `--replace`); it no longer prints an entry or a settings body to paste.
  `mcp --help`, the README `mcp` row, the catalog line and `mcp.md` say the same; `renderFragments` and the masked
  result's `fragments` field are removed.
- **`references/advisor-writers.md`, a new shipped table.** One row per advisor variant (forty-five): its lane and its
  writer — the harness form's file, the chat apply's tools or writer mode — or `user step`. A suite fails on a
  missing, extra or duplicated row, a wrong lane or writer, and a chat apply naming a tool its row does not list.
- **Fix.** Over a schema-invalid `docs/ai/orchestration.json` the `executor-vehicle` probe reports one stated skip
  and no longer also renders the `executor-vehicle.differing` item.
- **Stated limits.** The three `gates.json` edits have no writer by design (the fill only adds gates: it never edits,
  removes, reorders or renames an existing entry). Under `init`, the `footprint-global` probe and its check can judge different global ignore files when the
  console env sets `GIT_DIR` or `GIT_CONFIG_GLOBAL` (debt row FOOTPRINT-GLOBAL-ONE-GIT-ENV).

## 14.34.0 — bootstrap and the upgrade stop making five protected writes mid-session: attribution, the legacy global ignore block, a hand-edited executor and the commit guard are applied on the chat yes (AD-186)

**Five writes that bootstrap, the upgrade or a migration note made by themselves mid-session are now advisor items the
agent applies on the chat yes, after the danger check, or that stay pending.** Before, under the sandbox each one met a
refused write with no route: bootstrap and note 1.2.0 set `includeCoAuthoredBy` in `.claude/settings.json`; bootstrap
and the hide removed the legacy machine-global ignore block with `--remove-global` after an ask; note 3.0.0 migrated
the commit guard; and the configs step rewrote a hand-edited `.claude/agents/executor.md`.

- **`attribution`, a new item and its writer.** When `AGENTS.md` reads `Agent attribution: off` and the effective
  project and local settings do not hide the harness's Co-Authored-By trailer and PR text,
  `node <kit>/tools/attribution.mjs --cwd <root>` previews and `--apply` sets `attribution` to
  `{"commit":"","pr":"","sessionUrl":false}` in the project `.claude/settings.json`, in place, keeping every other key.
  An existing `"includeCoAuthoredBy": false` already counts unless an `attribution` object carries a `commit` or `pr`
  field. A wrong-typed key in the project file refuses (`ATTRIBUTION_MALFORMED`); one in the local file is a stated
  skip, and a local-scope override is your own edit. With
  `agent-workflow-memory` installed, bootstrap tells memory to skip its own settings write; this item sets it.
- **`footprint-global`, a new item.** A legacy kit block in the machine-global ignore file (`core.excludesFile`) is
  removed only by this item: `hide-footprint.mjs --remove-global` is now its own mode, which removes each recognised
  legacy line, keeps every other byte, prints the removed lines as a backup, and needs at least one kit-specific line
  before it removes anything. The hide, `--reconcile` and `--unhide` never write that file; the hide and `--unhide`
  report the block kept, as `--reconcile` does on a hidden deployment.
  `--keep-global` is removed (it was the default). A refused write stops with `cannot write the global excludes …`.
- **`executor-vehicle.differing`, a new arm.** The configs step no longer rewrites a placed executor whose body differs
  from the one `docs/ai/vehicles.json` derives: it reports `pending` (the tokens `would-re-derive` and `re-derived` are
  gone), and the optional item re-derives it through the agents writer on your yes.
- **`commit-guard` verifies the arm.** After the project's installer exits 0, the apply reads the pre-commit hook back;
  an installer older than the arm ignores `--commit-guard`, so the apply exits 1 with one line naming the hook (the
  danger check's apply line reports 6) and the item returns at the next run. Refreshing that installer from the kit's
  `references/scripts/` copy is your own step.
- **The danger check binds what a file write replaces.** Every `writes:` line over an existing regular file now ends with
  `— replaces sha256:<the bytes there now>`, so a file edited after the check moves the digest and needs a new yes.
  `init` runs each check under the same environment it launches the apply with.
- **Shipped text.** Bootstrap steps 4 and 9, the upgrade's configs and footprint paragraphs, notes 1.2.0 and 3.0.0,
  `deploy-tail.md`, `composition-handoff.md`, `contracts.md` and `recommendations.md` name the items, and the
  `vehicles.json` seed note says the upgrade reports a differing body as pending; none keeps a "No Node" branch for
  these writes.
- **Stated limits.** `status` and `uninstall` still read only `includeCoAuthoredBy`; a pre-arm installer is refreshed
  by you; a declined `footprint-global` returns at the next run.

## 14.33.0 — the worktrees grant gets a writer: the agent writes it into this copy's local settings on the chat yes, and the worktrees stops name that route (AD-185)

**The `worktrees-dir` upgrade item, which used to hand the user a settings line to paste, is now a harness item the
agent applies on the chat yes, after the danger check.** Before, the item printed `HAND-APPLY FIRST:` advice to add the
dir to `sandbox.filesystem.allowWrite` in `.claude/settings.json`, and a sandboxed `worktrees` provision, land or
cleanup that could not write the parent stopped with `.claude/settings.json → sandbox.filesystem.allowWrite += "<dir>"`
for you to paste.

- **`velocity-profile --worktrees`, the writer.** `node <kit>/tools/velocity-profile.mjs --worktrees --cwd <root>`
  previews; `--apply` writes. It adds ONE `sandbox.filesystem.allowWrite` entry, the worktrees parent
  (`docs/ai/worktrees.json` `parentDir`, else the repository's own parent; `~/…` under the home), to this copy's
  `.claude/settings.local.json` only, never the committed `.claude/settings.json`, merging with what is there. It
  creates the parent and each missing ancestor first (`would create: <dir>` per dir), whether or not an entry already
  covers it, and writes no settings byte when one does. It seeds no read-only core and no ask rule. A parent that is the home or holds it is refused
  (`VELOCITY_WORKTREES_HOME`); so is a malformed `sandbox` key in the local file and a linked or non-regular local file;
  the flag beside `--autonomy`, `--kit-tools`, `--bridge-tier` or `--accept-edits` is a usage error (exit 2). Every run
  prints what the entry widens: every sandboxed command of this copy, and of every worktree provisioned from it, can
  write the whole parent dir, sibling repositories under it included. Choose a dedicated `parentDir` before the first
  apply: no apply removes an entry.
- **The advisor item.** `worktrees-dir` now carries the danger check line (`apply-danger-check.mjs --variant
  worktrees-dir --cwd <root>`) and its apply; its message names the parent itself, where it used to name the nearest
  existing ancestor. The acknowledgement stays as the `recipe:` line's fallback, run only on your word that this host
  ignores the settings key, instead of the grant. A parent that is the home or holds it renders the new
  `worktrees-dir.home` arm instead: your own step, pointing `parentDir` at a dedicated directory. `init` previews the
  grant with its check and applies it on its y before the other items, running the check again just before: when the
  result is no longer the one shown (a link planted on the parent's path, say), the grant and every later item are not
  applied and `init` exits 1.
- **The danger check covers it.** Variant `worktrees-dir` shows the one local entry, `writes: <dir>/ created` for each
  dir the apply makes, and judges the local settings file; the yes is bound to that result.
- **The worktrees stops name the route.** The provision, land and cleanup writability stops keep their first line and
  their plain-terminal fallback; in place of the settings line to paste they print one line: the kit's `worktrees-dir`
  item grants the configured parent on your yes, the agent runs its check line, then the apply, then the command again,
  and the terminal fallback applies when that check refuses, prints nothing to change, or grants a dir that does not
  hold the command's target.
- **Shipped text.** `recommendations.md` names the writer, the local file and the ack fallback; `worktrees.md` the
  check line, the local file and the ack fallback; `velocity.md` and the README's velocity row document the
  `--worktrees` writer and the local file; the README's worktrees row names the chat yes after the check, the local
  file and the ack fallback, and its advisor row the ack fallback. No line of the item says `HAND-APPLY`.
- **Stated limits.** A session under `permissions.blockReadsOutsideWorkingDirectories` or an admin-required sandbox
  ignores the local `allowWrite`, and a host that ignores the key gains nothing: the ack and the terminal fallback cover
  both. A root reached through a symlink re-offers an existing acknowledgement once.

## 14.32.0 — the git-hook items get a writer: the enforcement scripts and the commit guard are applied on the chat yes, and the project's own installer decides the hook (AD-184)

**Two `/agent-workflow-kit upgrade` items that used to hand the user a shell line are now harness items the agent
applies on the chat yes, after the danger check: `enforcement` (the bundled scripts and their pre-commit hook) and
`commit-guard` (the guard line in that hook).** Before, `enforcement` printed `HAND-APPLY: mkdir -p <root>/scripts &&
cp <kit>/references/scripts/*.mjs <root>/scripts/ && node <root>/scripts/install-git-hooks.mjs`, and `commit-guard` was
the user's own step, its skips saying "merge the guard line by hand" or pointing at "bootstrap steps 8–9".

- **`tools/git-hooks.mjs`, the writer.** `node <kit>/tools/git-hooks.mjs --enforcement --cwd <root>` (or
  `--commit-guard`) previews; `--apply` writes. For `enforcement`, where no runnable enforcement script is deployed
  yet, it copies the 25 bundled `references/scripts/*.mjs` (their tests included) into `scripts/` create-only — a file
  already there is kept, nothing is written through a link — then runs the project's `scripts/install-git-hooks.mjs`;
  once one is deployed, and for `commit-guard`, it copies nothing and runs that installer (`commit-guard` with
  `--commit-guard <kit>/tools/commit-guard.mjs`). The installer is unchanged and decides the hook, as before. When the
  installer exits non-zero, the writer removes the files this run created (naming any it finds it cannot) and exits 1
  after the installer's output; when a copy finds a file standing at its path, that file is kept, the earlier copies
  are removed, nothing runs, and it exits 1. Exits: 0 the preview, `--help` or a completed apply, 1 the apply
  did not complete, 2 usage, 3 refused by the dry run (no installer where nothing places one, another node kind at
  `scripts/`, a copy path or the installer, or a path it cannot read).
- **The danger check covers the two.** Its result lists `writes: scripts/<name> sha256:<hex>` for each script the kit
  creates (`writes: scripts/ created` when the folder is new) and a new line form, `runs: node
  scripts/install-git-hooks.mjs sha256:<hex>` (for `commit-guard`, `--commit-guard <kit>/tools/commit-guard.mjs` before
  the digest), naming the installer it will run and that installer's bytes. The yes is bound to both, so an installer
  edited after the yes stops the apply. The check reads no settings key, runs no git and names no hook: what the
  installer writes is shown in its own output at the apply. `init` previews and applies the two on its y.
- **One reader of the pre-commit hook.** Over a pre-commit hook carrying no installer marker, neither item is offered;
  where either would otherwise be offered, its skip names your own step: moving the hook aside (`enforcement`) or
  adding the guard line to it (`commit-guard`). Where `commit-guard` finds no installer, its skip names the
  `enforcement` item when that item is offered in the same run, and your own step otherwise.
- **Bootstrap steps 8-9 take the same route.** Step 8 runs the `enforcement` check line, asks once on its result and
  applies it; step 9 no longer runs the installer or asks you to merge a hook by hand, and in visible mode wires the
  `package.json` scripts only when step 8's apply exited 0. The `--commit-guard` arm is the advisor's `commit-guard`
  item, applied the same way.
- **Shipped text.** The `enforcement` note of `recommendations.md` and `upgrade.md`'s hook-refresh sentence name the
  new route; the lane paragraph's `HAND-APPLY` example is now `source-size.id-squatter`; `contracts.md` wires the
  `package.json` scripts only when the enforcement scripts are in place; `deploy-tail.md` leaves a non-marker hook to
  the user; no apply slot of the two says `HAND-APPLY`.

## 14.31.0 — the upgrade's Claude Code hook items get writers: a stale gate hook is reseeded in place and the state-block Stop hook is placed and wired, each on the chat yes (AD-183)

**Three `/agent-workflow-kit upgrade` items that used to hand the user a hook to fix by hand are now harness items the
agent applies on the chat yes, after the danger check: `gate-hook.marker-stale`, `read-lane.stale` and `state-block`.**
Before, the two stale-hook arms printed `HAND-APPLY: rm <hook>, then gate-hook --apply` (the writer never overwrote a
placed hook), and `state-block` pointed at a JSON block to paste into `.claude/settings.json` by three merge cases.

- **`gate-hook --reseed`.** `node <kit>/tools/gate-hook.mjs --reseed --cwd <root>` previews; `--apply --reseed --cwd
  <root>` writes the bundled hook over a placed hook whose bytes differ, in place, and wires the `PreToolUse` entry only
  while neither settings file has it. A current hook wired in either file prints `nothing to change: the placed hook is
  current` (exit 0); a current unwired one is only wired. It refuses an absent hook (`--apply` places it) and a
  symlinked or non-regular one, and `--reseed` with `--read-lane` is a usage error (exit 2). The read-lane currency
  refusal, the diverged-and-unwired refusal, the report's diverged line, `--help`, `hook.md`, `gates.md` and the README's
  hook row now name this route; none of these recoveries says `rm` any more.
- **`tools/state-block-hook.mjs`, the Stop-hook writer.** A preview by default, `--apply` writes: it places
  `.claude/hooks/state-block-guard.mjs` from the bundle (created when absent, kept when byte-equal, replaced in place
  when it differs) and merges one `Stop` entry running `node "$CLAUDE_PROJECT_DIR/.claude/hooks/state-block-guard.mjs"`
  (timeout 10, no `--require-block`) into `.claude/settings.json`: a new `hooks` key, a `Stop` key beside other hooks,
  or one element appended to an existing `hooks.Stop` array, every foreign entry kept. The entry is merged only while no
  `Stop` entry of either settings file runs the runtime, so a wiring you made yourself is never duplicated. A
  `hooks.Stop` that is not an array refuses with nothing written; the writer's symlink, target and settings-shape checks
  are `gate-hook.mjs`'s own, imported, and its unsafe-mode and stamp refusals use gate-hook's error codes.
  `state-block-guard.md`'s "No writer yet" section and its two hand steps
  are gone; the catalog lists the mode as a writer.
- **A hook file swapped for a symlink is never written through.** Both writers create the hook file exclusively and
  replace it with a no-follow open, so a hook file itself swapped for a symlink after the preview refuses with nothing
  written through it. Where Node
  exposes no no-follow open flag (native Windows), replacing a placed hook refuses instead (`fail closed`); placing an
  absent one still works.
- **The danger check covers the three.** `hooks.Stop` joins the keys it judges; each variant's scope admits only its
  hook file, its one settings entry and the `.claude/` and `.claude/hooks/` directories. A hook file the apply replaces
  prints `writes: <path> sha256:<new> — replaces sha256:<old>`, so the yes is bound to the bytes it overwrites. `init`
  previews and applies the three by its existing rule.
- **The bare `sandbox-provision` item is the user's own step,** worded as such: the doctor has no install it can run
  for you there, so you run `cd <root> && node <kit>/tools/autonomy-doctor.mjs` in a terminal of your own.

The git hooks (`enforcement`, `commit-guard`) keep their current apply texts; their writers come in a later release.

## 14.30.0 — the upgrade brings the docs navigator back to green past 80 lines: one yes replaces every edited spec-layer script, and a navigator write the project's own checker rejects is put back (AD-182)

**`/agent-workflow-kit upgrade` now leaves a project with more docs than the navigator's old cap on a navigator its
own docs check accepts — behind an edited spec-layer file, once the user says yes to replacing it.** Before, the bundled checker stamped `maxLines: 80` into `docs/ai/index.md` whatever its
length, the navigator step wrote it whatever checker the project's hook runs, and the spec-layer step told the user to
copy the scripts by hand when one was edited.

- **The bundled checker stamps a cap it honours.** `references/scripts/check-docs-size.mjs` is byte-identical to memory
  8.2.0's: `maxLines: 80` while the navigator fits, its own line count past that.
- **An unedited older checker refreshes.** The prior catalog gains the memory 7.0.0–8.1.5 checker body, so the
  spec-layer step refreshes a deployed checker still on it (`refreshed`, or `seeded` when the run also seeds), unless
  an edited file of either pair holds it back until the replace run.
- **One yes replaces every edited file.** While a file of the reader or checker pair carries a body this kit did not
  ship, the spec-layer step names each such file, the store-root line names them as the reason it waits, and ONE line
  states its condition and prints the command: `node <kit>/tools/ensure-configs.mjs --reconcile --replace-custom
  <digest> --cwd <project>`, both paths shell-quoted. The digest binds the set of edited files and their bytes. The
  upgrade asks one yes naming those files and saying their edits are overwritten, even on a non-zero exit.
- **The replace run overwrites no edited file the yes did not name.** `--replace-custom <digest>` re-surveys first:
  while an edited file remains, another set or other bytes is `failed` / `race-unresolved` with nothing written and a
  fresh replace line; with no edited file left it runs the ordinary step, so a second run of the same line changes
  nothing. On a match it rewrites each
  edited file to the bundled body (`carried an edited body — replaced by the bundled one on the user's yes`), refreshes
  and seeds as the step always does, then runs the navigator step, only after a spec-layer step that did not fail;
  otherwise its line ends `the navigator step did not run: …`. It is a usage error (exit 2, nothing run) with `--only`,
  with `--dry-run`, with an empty value or passed twice. No backup copy is written.
- **The project's own checker judges the navigator.** Where the project deploys `scripts/check-docs-size.mjs` and it,
  or the `scripts/spec-schema.mjs` it imports, is not the bundled body, the navigator step runs that checker's
  `--check-index` (30 s, then killed): accepted means exit 0 and a navigator within the `maxLines` it stamps. A
  navigator accepted as found is `already-current` with nothing written. Otherwise the bundled generator writes and the
  checker judges again: accepted is `regenerated`; rejected puts the navigator back byte for byte (removed again if it
  was absent) and reports `customized-preserved`, the run still exiting 0, its line naming the checker's exit and
  output and the route. A later failure puts back first and keeps its own cause; a put-back that fails is `failed` /
  `write-refused`, saying a navigator the project's checker rejects may stand; a checker that cannot start or does not
  answer in time is `failed` / `index-probe-failed`. The dry run runs no project code and says that, unless the
  spec-layer step first refreshes every such module, the real run judges by the project's checker. With no
  `scripts/check-docs-size.mjs`, or both modules on the bundled body, the step is unchanged; where it exists, a hook
  module that is not a regular file is `failed` / `wrong-node-kind` and one that cannot be read `failed` /
  `unexpected-error`, nothing written.
- **No shipped instruction says to copy an edited spec-layer script over by hand; past CHANGELOG entries are history.**
  `upgrade.md` row 3 carries the consent sentence and the `configs` block's STOP waits for that ask; the navigator
  token list gains `customized-preserved`; the `spec-adoption` example names the replace line's own yes, and its risk
  text the prior refresh and that yes; the help and header of `ensure-configs.mjs` and
  the comments of the ensure modules say the same. No outcome token or failure cause is added.
- Known limits: rules a custom checker's default run adds beyond the cap are outside the judgement; after the yes the
  upgrade report still relays the first spec-layer line (queued as `UPGRADE-REPORT-RELAYS-THE-PRE-REPLACE-SPECS-LINE`).

## 14.29.1 — an upgrade keeps the sandbox-masks block byte for byte and names every non-blank line it takes out (AD-181)

**On a hidden deployment, the footprint step of `/agent-workflow-kit upgrade` (`hide-footprint --reconcile`) now leaves
the sandbox-masks block in `.git/info/exclude` byte-identical.** Before, the step read every line outside its own
managed block as its own: it could take `/.claude/skills` out of the masks block and re-encode the block's line
endings while it reported `+0/−0 — the hidden set is unchanged`, and the masks lane then read its block as drifted.

- **Another kit lane's block is kept whole.** A block opened by a `# >>> agent-workflow…` line and closed by its own
  lane's `# <<< agent-workflow… <<<` line keeps every line, its order and its own line endings, a last line with no
  line ending included; none of its lines is folded into the hidden-mode block. A hidden-mode block the run creates
  goes at the end of the file, or right before such a block when that block ends the file with no line ending.
- **A malformed marker stops the step with nothing written.** A damaged hidden-mode marker, a block opened inside
  another, a closer with no open block, a closer of another block, a block never closed or a repeated marker refuse
  with exit 1 and `refusing to edit a malformed managed block in <file>: …`, naming the line at fault; the exclude
  file is unchanged, on a dry run and under `--unhide` alike.
- **Every non-blank line taken out is named.** The report lists each non-blank line the run takes out outside the hidden-mode block,
  verbatim and in file order, one per line: `[hide-footprint] removed=<line>` after an apply,
  `[hide-footprint] would-remove=<line>` on a dry run. A run that takes out nothing prints none.
- **The apply ask rule is named by its purpose.** The velocity help, `references/modes/velocity.md`, the README
  velocity row and the advisor's `velocity-core` texts now say why the rule exists: so all work can stay in auto mode.
  Without it auto mode refuses a harness apply and you must leave auto mode for it; with it the harness shows its
  usual dialog. The rule and what it seeds are unchanged.
- Known limits: the file is read and written as UTF-8, so a byte that is not UTF-8 is not kept, as before; a stop
  after the file has changed can leave a removed line unreported.

## 14.29.0 — in auto mode the chat yes applies a harness item through the harness's own dialog: one seeded ask rule (AD-179)

**In a session the harness runs in its auto mode, once the apply ask rule is seeded (every velocity-core, kit-tools-tier or bridge-tier apply seeds it), the
chat yes of `/agent-workflow-kit upgrade` reaches a harness item's apply through the harness's own permission dialog
instead of a classifier refusal.** Before, auto mode's classifier judged the
outside-sandbox apply of a harness item and could refuse it, so the item stayed pending with no way forward in the chat.

- **One ask rule.** Every `velocity-profile` apply (flagless, `--kit-tools`, `--bridge-tier`) appends
  `Bash(node *apply-danger-check.mjs*--apply*)` to `permissions.ask` in `.claude/settings.json` once, beside any ask
  entries already there. The harness then asks before every harness apply (the `apply:` line of each harness item the
  advisor renders). The rule is a
  question added: it allows nothing and removes no prompt. `--autonomy` leaves it in place. The dry run lists it after
  the read-only core: `would add permissions.ask entries: N`, the entry, `already present (ask): M`.
- **The advisor names it.** The `velocity-core` item now fires while the read-only core or the rule is missing, with a
  text for each case: `in auto mode a harness apply is judged instead of asked — the apply ask rule is not seeded` when
  only the rule is missing, both clauses when both are.
- **The danger check admits exactly it.** For `velocity-core`, `kit-tools-tier` and `bridge-tier` the check's planned
  change carries the rule under `permissions.ask` and admits that one added entry as `nothing widened`; any other added,
  removed or altered `permissions.ask` entry from those items refuses, naming the key.
- **The route** (`references/modes/recommendations.md`): the apply line runs once, outside the sandbox at once, so the
  harness asks at the point of action; a velocity pick is checked and applied before any other, so it seeds the rule
  first; when auto mode still refuses the check or the apply, the agent gives one plain step — leave auto mode for that
  one action (Shift+Tab in the terminal, the mode indicator in an editor), or run
  `npx @sabaiway/agent-workflow-kit@latest init` in a terminal of your own — then runs the same line once more, or the
  advisor again after `init`.
- This release seeds no new allow entry anywhere (none for the check line); console `init` is unchanged except that its
  velocity preview lists the rule, and its one `y` seeds it. Known limit: a project whose settings carry `permissions.defaultMode: "auto"` still stops the velocity
  preflight, so it gets no rule and takes the plain step (recorded debt).

## 14.28.0 — `ready` means wired: the status line and `/agent-workflow-kit recipes` say when the project sandbox settings lack a bridge's entries (AD-178)

**A bridge reads `ready` on the status line only when the project settings cover its sandbox entries, where they
enable the sandbox.** Before, `ready` meant only that the bridge was installed and signed in, so a bridge whose
`<wrapper> *` exclusion, host or state dir was missing from `.claude/settings.json` read `ready` and then failed or
prompted under the sandbox; and the Recommendations `sandbox-lane` item settled once you acknowledged it, whether or
not any entry was written.

- **The status line.** A ready bridge whose entries are missing reads `✗ not wired — <n> sandbox entr(ies) missing`
  (`✗ not wired (unused) — …` when no slot uses it); one that cannot be judged (an unreadable settings file or config,
  a missing bridge manifest, a settings state the bridge tier refuses) reads `✗ unchecked — <reason>`. A new
  ` · sandbox: <condition>` segment says whether `ready` means wired (the sandbox enabled, where the host honors the
  settings sandbox keys) or installed (not enabled), or reads `unchecked — <reason>` when it cannot be judged. A
  failed load of the kit's own wiring module fails the `recipes` run with its error. The recommended recipe is unchanged; its clause adds each ready
  bridge whose review entries are missing, with the route, or cannot be judged. Readiness, dispatch and every roster
  read as before.
- **`/agent-workflow-kit recipes`** lists, per bridge that is not wired, the missing `excludedCommands`,
  `allowedDomains` and `allowWrite` entries, the condition and the route: the chat yes of
  `/agent-workflow-kit upgrade` (for a bridge no slot uses, once a slot uses it for review). The welcome mat of the
  upgrade and bootstrap reports points a `✗ not wired —` or `✗ unchecked` cell there, never a `✗ not wired (unused)`
  one.
- **The Recommendations `bridge-tier` item** keeps its text and count and gains a `recipe:` line naming each missing
  entry (allow rules, exclusions, hosts, state dirs), what `codex-exec` needs where an execute slot delegates to it,
  and, where the project settings enable the sandbox, that the bridge is wired once they are added.
- **The `sandbox-lane` item is retired**: `bridge-tier` already offers the writer for the same entries. An
  acknowledgement already in `docs/ai/acks.json` or a settings file stays where it is and is no longer read.
- **One comparison.** The new `tools/bridge-wiring.mjs` compares the bridge surfaces against the project `.claude/settings.json`
  (entries only in `settings.local.json` do not count);
  `velocity-profile --bridge-tier` takes what it adds from the same function, so the tier and the status line agree.
- No shipped text tells you to add a bridge's sandbox keys by hand or says the kit never writes them: the
  `recommendations`, `velocity` and `set-recipe` mode docs, the README advisor row, the manifest schema page and the
  comments of `tools/manifest/validate.mjs` and `tools/ack-write.mjs` were corrected.
  `/agent-workflow-kit set-recipe`'s advisory after a reviewed, council or delegated write says the upgrade's
  `bridge-tier` item wires the used bridges on its chat yes.

## 14.27.0 — the bridge tier wires the bridges your recipes use: `<wrapper> *` exclusions, their hosts and their state dirs (AD-177)

**`velocity-profile --bridge-tier` now wires every used bridge's exclusions, hosts and state dirs.** Before, it
seeded each bridge whose review wrapper was placed on PATH, wrote the bare review wrapper name into
`sandbox.excludedCommands`, gave `codex-exec` no entry, and left the bridges' state dirs for you to add by hand. A bare
name matches only the command run with no arguments, so a real `codex-review code` call did not match it; and a bridge
that cannot write its state dir cannot run.

- **The used bridges.** The tier reads `docs/ai/orchestration.json` and the host's readiness and takes every bridge a
  review or execute slot resolves to (the computed default when the file is absent). A placed bridge no slot uses gets
  nothing.
- **Per used bridge:** for a review role, the wrapper's `code`-mode allow rule (and the quoted grounding rule with
  `agy-review`) and `<wrapper> *` in `sandbox.excludedCommands`; for every used bridge, the manifest's `networkHosts`
  in `sandbox.network.allowedDomains` and its `writableDirs` in `sandbox.filesystem.allowWrite`, home-relative
  (`~/.codex`, `~/.gemini/antigravity-cli`), an env override honoured. Where an execute slot delegates to codex,
  `codex-exec *` is excluded, with no allow rule: a delegated run keeps its prompt, as the review `plan` and `diff`
  modes keep theirs.
- **Safe by construction.** Foreign entries and sibling keys stay, a second apply writes the same bytes, an entry an
  earlier version wrote stays, and an entry already covering a dir (`~/.gemini` covers `~/.gemini/antigravity-cli`)
  counts as present. A malformed `sandbox.filesystem` or `allowWrite` stops the run with nothing written, as does a
  state dir that resolves to `/`, your home or an ancestor of your home or the project (the message names the env
  variable, or the declared default, to fix).
- **One derivation everywhere.** The new `tools/bridge-state-dirs.mjs` resolves and spells the dirs; the tier, the
  Recommendations `bridge-tier` item, the danger check and the `--autonomy` preview read the same list. The item now
  counts missing `*` exclusions and state dirs, so a project wired before 14.27.0 is offered the one re-run in
  `/agent-workflow-kit upgrade`. The danger check admits only this list, additions only. The `--autonomy` preview
  names each entry the tier derives for a used bridge's role whose consent rule is in the project file (a review role's
  `code`-mode allow rule, or `codex-exec *` for a delegated codex) as part of your bridge consent and what it widens, instead of asking
  you to remove it.
- The `velocity` and `recommendations` mode docs, the README advisor row and the manifest schema page say so, and
  none of them says the state dirs stay hand-apply or that the kit withholds the grant for safety; two tool comments
  (`tools/manifest/validate.mjs`, `tools/ack-write.mjs`) still say the kit never seeds filesystem allowances and are
  queued as debt.

## 14.26.0 — the agent applies the harness's own configuration on your chat "yes" again, after a danger check of the concrete change (AD-176)

**`/agent-workflow-kit upgrade` applies the harness's own configuration again.** In 14.25.0 an item that writes
`.claude/settings.json`, `.claude/agents/`, `.claude/hooks/`, `.mcp.json` or the Jev agent skill copies was a
`console` item that only `init` applied, and the mode docs told the agent never to run it. Now the agent applies it on
your chat "yes", after a danger check that shows what the change widens. `npx @sabaiway/agent-workflow-kit@latest
init` stays a console route you may take instead.

- **Three lanes.** Every item carries `lane: chat`, `lane: harness` or `lane: user` (`lane: console` is gone). A
  harness item renders a `check:` line and an `apply:` line, the same command plus `--apply --expect <digest>`. A user
  item is your own step: the Jev key's connect command (the key never reaches the agent or the chat), `init` for
  `family-freshness`, the sudo install of `sandbox-provision.installable`, and the six items that keep their own apply text (`commit-guard`, `enforcement`, `state-block`,
  `gate-hook.marker-stale`, `read-lane.stale`, the bare `sandbox-provision`).
- **The danger check, `tools/apply-danger-check.mjs`.** It runs the item's writer as a dry run and prints every
  settings entry the change adds, alters or removes with its class: `hosts reachable`, `paths writable`, `commands
  outside the sandbox`, `prompts removed`, `commands the harness runs` or `nothing widened`; then every other file it would write with its sha256 (a Jev skill copy as one digest over its files), and every
  directory it would create. An entry
  outside the item's declared scope, an unknown key, a wrong-typed value or a removed or altered credentials entry
  refuses the item with nothing written (exit 1). The last line is the result's
  digest; the apply runs the writer only when the digest is still the same (else exit 5 and a new yes).
- **The consent route.** The agent runs the check, shows its result, takes your yes and runs the apply line in its
  sandbox. When the check prints a `masked:` line, or the OS refuses the write on a protected file, the agent runs the
  same line once more outside the sandbox, so the harness decides (after a `masked:` line your yes is taken on that
  outside result); a refusal there leaves the item pending, shown, and the agent continues.
- **`init` runs the same check** after each harness preview: a variant the check refuses is named `not applied` and
  leaves the batch; the others apply on the one terminal `y` (a sudo install asks once more). Outside a project, and on a stamp behind the kit, `init`
  now points to `/agent-workflow-kit upgrade` in your agent.
- The README, the `upgrade`, `bootstrap`, `recommendations`, `mcp` and `jev` mode docs say so; no shipped text says the
  agent never runs an item or that only `init` writes the harness configuration.

## 14.25.2 — the gate migration names `"lcovProducer": true` in the four hints that print the paste-ready suite cmd (AD-175)

- **A suite cmd the migration cannot recognise is no longer told only to rewrite itself.** When the upgrade's
  `gates-migration` step (`references/scripts/migrate-gates.mjs`) finds no gate it recognises as the lcov producer, for
  example a suite cmd that starts with `shopt -s globstar &&`, it asked only for the canonical `node --test` form. It
  now also says: `or, if your suite cmd already writes that lcov in a form this check cannot recognise, add
  "lcovProducer": true to that gate in docs/ai/gates.json`. The marker is the second producer form `gates.md` already
  documents, and for a suite cmd that keeps a `shopt -s globstar &&` prefix the only one that works. The line rides the customized `unit-tests`
  recovery, the INERT row of a vendored checker, and both coverage-check warnings; every existing sentence is unchanged
  and no migration result changes.

## 14.25.1 — `init` reports what it did: a replaced MCP entry is labelled replaced, and a folder inside a kept folder prints no line of its own (AD-174)

- **The MCP apply report no longer shows the old entry as the current one.** After the `y` that replaces a differing
  `agent-workflow` entry, `init` printed the old entry under `the entry standing in .mcp.json now:` while the file
  already held the new one. It now prints `the entry this run replaced in .mcp.json:` and `the entry now in
  .mcp.json`. The preview before the `y` is unchanged.
- **A folder inside a kept folder prints no line of its own.** A folder inside one of the kit's own folders
  (`tools/`, `references/` and the like) that the package does not carry is still kept and reported as yours to
  remove by hand, but the folders inside it no longer print a line each:
  a home that kept an emptied `tools/manifest/fixtures/` printed 18 lines on every run and now prints one. A stray
  file inside such a folder is still removed with its own line.

## 14.25.0 — `init`, run in a console from a project's folder, applies that project's harness configuration on one "y" (AD-173)

**`npx @sabaiway/agent-workflow-kit@latest init` gains a project step.** Run in your own console from a project's
folder, it previews every pending Recommendations item whose writer it runs on the harness's own configuration
(`.claude/settings.json`, `.claude/agents/`, `.claude/hooks/agent-workflow-gates.mjs`, `.mcp.json`, the Jev agent
skill copies) and applies the previewed batch on one terminal `y`; a console item it has no writer for yet
(`commit-guard`, `enforcement`, `state-block`, `gate-hook.marker-stale`, `read-lane.stale`, the bare
`sandbox-provision`) is listed with its text, not applied. The route is now: `init` in a console, then
`/agent-workflow-kit upgrade` in a session, which applies the chat items on your chat "yes".

- **Every item names its lane.** The Recommendations screen and `--json` carry `lane: console` or `lane: chat` per
  item, from one new leaf, `tools/write-lanes.mjs`. A console item `init` runs, and `family-freshness`, has the apply
  slot `applies at your next npx @sabaiway/agent-workflow-kit@latest init, run from this project's folder`, an
  env-dependent one with `; if init reports it not pending, restart the agent from that console` appended; the other
  console items keep their apply text; a chat item's apply text is unchanged.
- **Where the step runs, and where it does not.** Without a terminal (a piped `init`) it prints `project step
  skipped: no terminal — run init in a console from the project's folder`. Inside an agent session it writes nothing
  and says `you are inside an agent; run this in your own terminal`. Outside any project it offers only the API key
  and its agent skill. A project whose stamp is behind the kit lists no project item and says `run
  /agent-workflow-kit upgrade, then init again`.
- **Consent covers what you saw.** The key line comes first (Enter skips). Then each preview prints, with its posture
  note where its item has one, and one `y` applies them all (a sudo install asks once more). A file changed outside the batch after the
  previews stops that item and every later one, named; a failed apply stops the batch and `init` exits non-zero. A
  second pass asks once more only for items the batch unlocked.
- **Files a sandbox binds stay in place.** An existing `.mcp.json` or `.claude/settings.json` keeps its inode.
  `/agent-workflow-kit mcp --replace` previews the standing `agent-workflow` entry and the one it would write, and
  replaces it only with `--apply`; without `--replace` a differing entry still stops unwritten.
- **The agent never runs a console line.** The upgrade, bootstrap and recommendations mode docs say so; the agent
  continues past every console item, and a failed chat step stays a stop. The tarball holds 362 files.

## 14.24.0 — the bridge tier also writes the placed bridges' hosts into the project sandbox, so where the host honours the settings sandbox keys a review the harness keeps sandboxed is not refused them (AD-172)

**`velocity-profile --bridge-tier` now merges the declared hosts of every placed bridge (each bundled manifest's
`networkHosts`) into the project `.claude/settings.json` `sandbox.network.allowedDomains`.** Before, the tier wrote
only its allow rules (the review wrappers' code mode and, with agy-review placed, the grounding pre-step) and the
wrappers' `sandbox.excludedCommands` entries, and a harness that kept a wrapper
sandboxed anyway (Claude Code 2.1.291, observed 2026-10-06) refused its hosts until the user added them by hand.

- **What the consent covers.** Where the host honours the settings sandbox keys, every sandboxed command of the
  project can then reach those hosts, not only the wrappers. The printed tier notice, `--help`, the velocity and
  recommendations mode docs and a new `bridge-tier` posture note say so; the `--autonomy` preview keeps reporting the
  hosts as a network weakening. `sandbox.filesystem.allowWrite` stays unseeded: the bridges' writable state dirs stay
  hand-apply.
- **Same writer rules as the other surfaces.** Dry-run by default; foreign hosts and other `sandbox.network` keys
  kept; a host already present left where it is; a second `--apply` changes no byte. The dry-run prints
  `would add sandbox.network.allowedDomains entries: N`, the hosts and `already present (allowedDomains): M`.
- **Stops with nothing written.** A non-object `sandbox.network` or a non-array `allowedDomains` in the project file
  ends a `--bridge-tier` run as `VELOCITY_MALFORMED` naming the key; an unreadable or unparsable bundled manifest ends
  it naming the manifest. The flagless, `--kit-tools` and `--autonomy` runs read those keys as before.
- **The advisor offers the re-run.** The Recommendations `bridge-tier` item now also counts missing declared hosts,
  so a project that ran the tier before this release is offered the one re-run at its next upgrade:
  `bridge-wrappers tier incomplete — {n} entr(ies) missing (allow rules, sandbox exclusions or declared hosts of placed bridges)`.
- **One reader.** The manifest reader moved unchanged into `tools/bridge-sandbox-recipe.mjs`; the tier and the
  sandbox-lane recipe both read it. The tarball holds 359 files.

## 14.23.0 — a delegated codex or agy run uses Jev as your own run does; ships codex-cli-bridge 5.0.0 and antigravity-cli-bridge 7.0.0 (AD-171)

**Every bridge wrapper now passes `TYPESAFE_API_KEY` to the run, and on Linux with codex-cli 0.160.0 or newer a
`codex-exec` or `codex-review` run reaches `api.typesafe.ai` and `docs.typesafe.ai` and no other host.** The other
`*_API_KEY` values and `OPENAI_BASE_URL` stay unset. Where the codex permissions profile is not proven, the run keeps
the earlier flags with network off and its banner says why. An agy run gets the key and nothing more: no flag, no
setting.

- **One key rule in every wrapper.** The shared block of `codex-exec.sh`, `codex-review.sh`, `agy.sh` and
  `agy-review.sh` gains `aw_scrub_billing_keys`, called before the first CLI spawn (login status, version, catalog,
  run). `test/settings-reader-parity.test.mjs` finds the wrappers from the bridge manifests and
  `test/jev-every-run.test.mjs` proves that discovery on fixture trees, so a wrapper added later is held to the same
  block without a test edit.
- **codex: the permissions profile `jev`.** On Linux (WSL2 included) with codex-cli 0.160.0 or newer, fresh runs,
  resumes and reviews carry the profile: network to the two Jev hosts only; `codex-exec` writes the repository, `/tmp`
  and `$TMPDIR`; `codex-review` writes nothing. Not Linux, an older or unreadable codex version, an exec repository
  or its git common dir under `/tmp` or `$TMPDIR`, or a version and profile recorded as refused: the run takes the
  earlier flags with network off.
- **The banner says what the run reaches.** Both codex banners gain `jev=api.typesafe.ai,docs.typesafe.ai` or
  `jev=unreachable (<reason>)` before `source=`; the exec banner's sandbox field reads `sandbox=jev-profile` or
  `sandbox=workspace-write`. Receipt schemas are unchanged.
- **A refused profile stops loudly.** When codex rejects the profile before its first turn, or bwrap fails inside a
  failed command, the run exits 72 with no success receipt. A rejected profile key records the codex version and
  profile digest in `${XDG_STATE_HOME:-~/.local/state}/agent-workflow/codex-jev-profile-refused` when that file can
  be written (otherwise one warning names it), and that wrapper's next run on that pair takes the earlier flags
  before any spend; a `bwrap: execvp` failure records nothing.
- **`codex-review` sees the skill.** Its fence home links `.agents/skills` to your real Codex skill root when it
  exists; the review directives allow reading it and name the two hosts on a profile run only.
- **Probe passthrough under the profile.** With `CODEX_PROBE=1`, `--add-dir`, `-C`, `--cd`, `--enable` and `--disable`
  are refused before any spend (exit 2) while the profile is on; under the fallback they stay admitted.
- **agy.** With the key set, `agy-run` prints one line before dispatch: `jev: TYPESAFE_API_KEY passed; a headless agy
  runs the Jev request only where your agy permissions allow commands — the first denied command ends the run`.
  `agy-review` makes no Jev request while its model obeys its prompts, which forbid every tool (an advisory
  prohibition, not a sandbox).
- **Manifests.** Both bridges' `networkHosts` gain `api.typesafe.ai` and `docs.typesafe.ai`, so the sandbox
  Recommendations item shows once more on a project that acknowledged it. Guardrails and banner notes are rewritten,
  and `tools/detect-backends.mjs`'s role-contract copy follows them.
- **The sandbox notes no longer promise the tier routes wrappers outside.** On 2026-10-06 Claude Code 2.1.291 ran
  an agent's plain `codex-review` inside its sandbox although the project excluded it; a sandboxed run's Jev request
  gets `Tunnel connection failed: 403` from the harness proxy (observed 2026-10-05). `references/modes/recommendations.md`
  now says the tier routes the wrappers outside only where the harness honours that entry, names the refusal, and
  points to the hand-apply `allowedDomains` shape with the recipe's hosts, which the kit never writes for you;
  `references/modes/velocity.md` and the manifest schema's `networkHosts` note say the same.
- **Stated residuals.** Both bridge `SKILL.md` paragraphs say the key sits in every run's environment; the codex one
  names codex's server-side `web_search`, which reaches pages outside the profile, the agy one a `web_search` or
  fetch tool agy is permitted to run. A codex release that stops recognizing a profile key
  costs one run per version and profile digest before the recorded fallback takes over.
- The tarball pin rises 355 → 358 (the mirrored bridge suites `codex-exec-jev`, `codex-review-jev`, `agy-jev`).

## 14.22.0 — a story runs in four sessions, each step with one checked result; the advisor renders the new review loop (AD-170)

**Your project's rules now state the story flow the engine's canon (5.12.0) defines: four sessions — spec and plan,
tests, code, then diff review, release and record — with review on the spec with the plan's ledger and on the staged
diff.** The canon adds the epic's review by the review lens alone and the one commit after the diff review;
`/agent-workflow-kit procedures` renders both. Both rules templates' §2.6 (the lens) and §2.7
(Story sessions) carry the new bodies; the outgoing ones are priors, so an upgrade refreshes an unedited region and
keeps a custom edit, flagged.

- **`/agent-workflow-kit procedures` renders the loop the canon states.** One fold ask per member per round, carrying
  all of its findings; round two with the folded artifact, the decided register and the fold diffs; a fold of the
  last round re-read by its raiser; for `plan-execution`, the re-check of a staged tree that moves after a member's
  last ship-class verdict. The round render, the cap triage and the red-proof instrument are gone from the
  plan-authoring and plan-execution renders; `feedback-triage` keeps its round table. plan-authoring's agy review
  reads the spec review file, and the unarmed flow line names no arming command. On a project that armed the flow
  chain itself, `plan-execution` still renders the armed pre-fold line, a stated residual.
- **The epic by the lens.** `procedures epic` renders the lens review and, whatever `epic.review` resolves to, no
  bridge wrapper, driving contract or grounding pre-step; the slot keys and the Slots line are unchanged.
  `references/modes/agents.md` and the README say the lens is the whole review of an epic and never replaces the
  review recipe of a plan or a diff; the `agents` report and `dispatch advise` say it never replaces a plan or diff
  review recipe.
- **Cleanup after the commit.** The rules template's §1.3 Task Completion asks before committing first and runs the
  plan's Phase: Cleanup after the commit.
- **One fold line.** Under a delegated execute slot the fold lane is one line: resume the run's session with
  `codex-exec --resume <session id> --nonce <n> <prompt file>`, the id read from the run's exec receipt. The advisor
  no longer reads the delegation ledger; `tools/held-session.mjs` drops `foldLaneLines`, which nothing else read.
- **`task.author` dispatches no slice.** `tools/carriers.mjs`: the orchestrator writes each row's prompt, so under
  `subagent` `dispatchForm` prints the slot's sentence alone, without the executor dispatch lines; under `delegated`
  the slot still renders `codex-exec` and its driving contract, which no step reads (display only, recorded debt).
  `task.execute`'s slice is one prompt the orchestrator wrote from one ledger row; `references/modes/{agents,recipes,
  set-recipe,procedures}.md` say the same.
- `tools/tier-guide.mjs`, `references/modes/tier.md` and the reference profile say four story sessions;
  `references/templates/SPEC_TEMPLATE.md` says a draft exists at the spec review.
- Recorded debt (`docs/debt.md`): `recipes --active-line` (`→ codex-review`), the orchestration README default
  sentence, the tier offer and `status` still render `epic.review` as a bridge review (`reviewed`), and `recipes
  --active-line`, `procedures task` and the tier offer still name `codex-exec` for a delegated `task.author`; no
  step reads either slot; display only.
- **The tier guide walks a story on this flow.** `tools/tier-guide.mjs` says a task is one plan row handed out in
  one prompt from the task template, and the story commits once, after its diff review.
  `references/authoring/TASK_TEMPLATE.md` is that prompt's form: Row, Files, Reads, Run and Do not run, seven keys;
  a bridge prompt adds the contract block with a fresh nonce that the engine's *The task* names. The
  guide's story stages are S1-S4: it reads each row's prompt at its canonical name, and a landed story's leftover
  (read the staged diff, check the review state, the one commit, remove the plan) holds every other story and
  every other epic's close until it is done, so the story commits before its epic closes. The guide no longer judges the plan, mints a checkpoint, stamps
  or checks a brief, or commits per task; it prints `plan-shape-cli --check` as a step.

## 14.21.0 — the bridge model is one host setting: your choice, else the default, checked against the installed CLI before any run (AD-169)

**Each bridge now runs the model you set, and `/agent-workflow-kit bridge-settings` shows and sets it.** The read-out
names, per bridge, the model (codex: and effort), where it comes from (`default`, `setting` or `environment`) and the
models the installed CLI offers, in text and `--json`. `--set CODEX_MODEL|CODEX_EFFORT|AGY_MODEL=…` is checked
against that list before anything is written, on the preview and `--apply` alike; the choice lives in the host file
`${XDG_CONFIG_HOME:-~/.config}/agent-workflow/bridge-settings.conf`, holds for every later run on that host and
survives a kit upgrade. A new vendor model needs no kit release.

> ### ⚠ BREAKING — inherited from codex-cli-bridge 4.0.0 and antigravity-cli-bridge 6.0.0
>
> `codex-exec`, `codex-review` and `agy-review` refuse before any spend (exit 2) a run off the host posture — an
> environment `CODEX_MODEL`, `CODEX_EFFORT` or `AGY_MODEL` that differs from your setting, else the default — unless
> it is a probe (`CODEX_PROBE=1`, `AGY_PROBE=1`), whose review receipt never attests; `codex-exec` also refuses a
> probe one-off that carries a dispatch nonce. The refusal names the settings lines that make the model your posture.
> All four wrappers, `agy-run` included, refuse (exit 2) a model the installed CLI's catalog does not offer, the
> default included; an unreadable catalog never refuses. A model or effort flag after `--` is refused by `codex-exec`
> and `agy-run`. To keep a model you used to pass through the environment, set it once with
> `bridge-settings --set … --apply`.

- **New codex default.** codex runs `gpt-6.1-sol` at effort `high`; agy keeps `Gemini 3.8 Flash (High)`.
- **Checked before any run.** Each wrapper checks the effective model (codex: and effort) against the installed CLI's
  catalog (`codex debug models`, `agy models`) with every `*_API_KEY` cleared (codex: `OPENAI_BASE_URL` too); a
  model the CLI does not offer is refused with the offered list and one remedy. An unreadable catalog is stated and
  never refuses.
- **The banners say where the model came from.** Every receipt still names what was handed to the CLI (codex: model,
  effort and tier; agy: model); the posture banners of `codex-exec`, `codex-review` and `agy-review` now name where
  the model and, for codex, the effort came from.
- **The command runs no model.** It runs only the two catalog commands, concurrently and bounded as the wrappers are
  (codex 15 s, agy 30 s), through the new leaf `tools/bridge-catalog.mjs`; a missing, failing or hung CLI is one line,
  and a set then proceeds stating the value was not checked. The status line and the recipes renders show a set model
  with its source and read no catalog.
- **The manifests declare the keys.** A new setting kind `posture` in `tools/manifest/validate.mjs` (a non-empty
  string, no control byte, no edge whitespace); `--reconcile` reports the three keys current.
- **The text names the default only.** The bridges' skill files, references and wrapper headers name each default and
  point at the command; the agy frontier list, its off-frontier warning, its probe advice and the retired 3.5 Flash
  text are gone. The recipes quota note gives no per-call cheapest-model advice.
- Recorded debt (`docs/debt.md`, twelve rows): among them the posture kind admits line separators and the settings
  reader misses a NUL, the agy catalog lookup ignores `~/.local/bin`, a catalog read whose detached child holds its
  output never settles, and the posture render folds whitespace.

## 14.20.0 — the kit installs the Jev vendor skill: pinned, one verified copy per agent skill root, by one command you run (AD-168)

**Once `TYPESAFE_API_KEY` is set, the Recommendations item `jev-skill` offers the vendor's Jev skill for every agent the
family drives.** Its apply is `HAND-APPLY: node <kit>/tools/jev-skill.mjs --apply --claude-dir <dir>`: after your yes
in the chat the agent hands the line over and you run it in a terminal of your own. It writes a verified copy of the
skill into the three agent skill roots: Codex `~/.agents/skills`, Claude Code `<claude dir>/skills`
(`CLAUDE_CONFIG_DIR` when absolute, else `~/.claude`; the line always names the dir the agent resolved) and
Antigravity CLI `~/.gemini/config/skills`. Then restart the agent from a new terminal.

- **Pinned, never updated silently.** The kit ships the vendor's `SKILL.md` and MIT `LICENSE` at v0.5.7 (commit
  65a39f39) under `references/vendor/typesafe-ai/`, the skill text as `SKILL.md.pinned` so no agent loads the kit's own
  copy; the command checks both digests before any write and downloads nothing. A copy at an earlier pin is replaced
  only by your own `--apply`.
- **Your files stay yours.** Each target is judged by content: `current`, `earlier`, `absent` or `foreign`. A foreign
  copy, a link, an extra file or another digest is left untouched and named. The command writes through no link below
  your home or below a Claude dir outside it, makes its temp and aside directories beside a root, never inside one,
  re-checks each target before its rename, and lists a leftover from an interrupted run instead of removing it.
- **A dry run first.** Without `--apply` the command writes nothing and prints the plan, the leftovers and, when
  something is to install or replace, the apply line; the agent runs only this form, and only when you ask to see the
  plan.
- **One jev item at a time.** `jev-connect` while the key is not set, `jev-skill` after. A decline is recorded per
  project as `jevSkillAck` in `docs/ai/acks.json` (`ack-write --lane jev-skill`).
- **The guide.** `/agent-workflow-kit jev` STEP 2 prints the kit route first; the vendor's own routes follow as
  alternatives, then one mark per target.
- **Delegated runs.** The bundled codex and agy bridge docs say a delegated run reads the skill from its root, never
  inherits the key, and leaves Jev requests to the orchestrator.
- Recorded debt (Issue-027 (39)-(41)): a cleanup removal that fails after a refused rename ends the run with an
  exception; a home or Claude dir that is not normalized (`/x/claude/.`) is walked at a wrong path; on POSIX a
  backslash in a Claude dir name is split as a separator.

## 14.19.1 — the ADR navigator stamps a cap it honours (AD-167)

`references/scripts/archive-decisions.mjs` and its test: byte-identical to memory 8.1.3. `--write-navigator` stamps
`maxLines` 200 while `docs/ai/adr/log.md` fits and the navigator's own line count past it, so a navigator past 200
lines no longer fails the docs gate. An upgrade keeps a project's deployed `scripts/archive-decisions.mjs` byte for
byte: a project already on the ADR store copies `archive-decisions.mjs` and `archive-decisions.test.mjs` from the
kit's `references/scripts/` into its `scripts/`, then runs `--write-navigator` once. Nothing else in the kit changed.

## 14.19.0 — the Jev key the vendor's way: `jev-connect` claims no connection, names one restart step and saves for fish and Windows; the guide and the Recommendations item say where to run it (AD-166)

**`jev-connect` no longer prints `connected`.** A saved key reaches the agent only once the agent's environment is read
again, which the command cannot see; the guide's key mark is the proof. A run that saves every target now closes with
`saved — restart the agent so it reads the key: in VS Code or a VS Code fork, quit the editor completely (every window)
and open it again; in a terminal, open a new terminal and start the agent there; then ask the agent to check Jev`,
exit 0. The key still reaches the agent only through `TYPESAFE_API_KEY`: the kit takes it from no file, and nothing is
pasted into the chat.

- **One restart step.** The command's all-saved line and the guide's STEP 1 print the same step from
  `tools/jev-facts.mjs`. When targets are named and none is saved, the command's last line says to fix the cause on the
  line above and run the command again (exit 4); `saved in part` gives the same remedy. Only a run with no target — off
  Windows, a shell the command does not save for or an empty home — keeps the editor sentence.
- **Where to run it.** The guide prints `Run it in <place>:` directly before the connect line and carries `where` in
  its JSON: `a PowerShell terminal` on Windows, `the WSL distro <name> terminal`, `a terminal on SSH host <host>`, or
  `a terminal inside this container`; nothing when none applies. The Recommendations item's recipe line opens with
  `run the apply in <place>;`. The connect line and the apply stay pure commands; on Windows the line is quoted for
  PowerShell.
- **fish and Windows save.** fish: the kit's own file `~/.config/fish/conf.d/typesafe-api-key.fish` (under an absolute
  `XDG_CONFIG_HOME` when set), written whole, its missing directories created 0700, a new file 0600, never through a
  link. Windows: the user environment variable `TYPESAFE_API_KEY`, set by one `powershell.exe` run that reads the key
  from its input, never from an argument; a failure names its cause on a `not saved:` line.
- **The guide's not-set mark asks no hand edit.** After the restart it says to run the connect line again and follow
  its last line; the guide's help names the place facts it reads.
- Closes Issue-032. Unproven on the release host and stated: a live Windows run (a stub proves the route) and the fish
  readback.

## 14.18.0 — Jev connects from ONE command you run: the Recommendations item hands it over, the guide prints it, and one leaf names it (AD-165)

**While `TYPESAFE_API_KEY` is not in the environment the agent's commands run in, the Recommendations item `jev-connect`
now carries you to the result.** Its apply is `HAND-APPLY: node <kit>/tools/jev-connect.mjs` — a command YOU run in a
terminal of your own; the agent hands it over and never runs it. In 14.17.0 the apply ran the read-only guide, which
sets nothing: a user who ran it believed Jev was connected. The rule now: a recommendation reaches the result.

- **`jev-connect`, the one command.** It refuses without a terminal (exit 3), asks for the key with no echo, verifies
  it with one request to api.typesafe.ai (the vendor's sample body, the key in a header from an in-process fetch —
  never an argument, never a shell trace; the four documented error codes print the vendor's meanings), and saves it
  as managed `export` lines in your shell's startup files: zsh → `~/.zshrc` (under `ZDOTDIR` when set); bash →
  `~/.bashrc` and the login file bash reads (`.bash_profile`, `.bash_login` or `.profile`, the first that exists;
  `.bash_profile` created when none; written even when it sources `.bashrc`). Then: `connected — quit the agent and
  start it again from a new terminal`, exit 0. Every earlier line that starts `export TYPESAFE_API_KEY=` is replaced in
  place by the managed line, so no `if` branch is emptied; a linked file or directory is never written through, nor a
  file outside your home; a new file is created 0600.
  Another shell, or Windows: the key is verified but not saved, the last line says what to set by hand, exit 4. A key
  the vendor refuses: `nothing written`, exit 1. `--unverified` saves without the request. The key's value never
  appears in any output.
- **The guide shrinks to two steps.** `/agent-workflow-kit jev` prints the key mark and the connect line, then the
  optional vendor skill with its own restart line and first prompt. The shell key line, the curl line, the response
  and the error meanings left the guide; its mode doc lost the walk — no command the guide prints is run by the agent.
- **One leaf, no restatement.** `tools/jev-facts.mjs` holds the key rule, the connect line and the vendor's request
  facts; the guide, the advisor and the command import it. The advisor's WHAT now names the environment the agent's
  commands run in, never "this host".
- Closes items 23–26 and 28–30 of Issue-027 (the unguarded `homedir()`, the missing restart after the skill install,
  the key in curl's argv, `ZDOTDIR`, the `&& unset k`, the WHAT, the login bash that never reads `~/.bashrc`).

## 14.17.0 — the Recommendations screen offers the Jev walk while `TYPESAFE_API_KEY` is not set, and the walk starts with the key (AD-164 revised)

**While `TYPESAFE_API_KEY` is not in the environment the agent's commands run in, the Recommendations screen now
carries one optional item, `jev-connect`.** Its apply runs the read-only `/agent-workflow-kit jev` guide. Its
`recipe:` line is the decline: a preview of the ack writer that prints its `--apply` form; applied, it records
`jevConnectAck` in `docs/ai/acks.json`, and the item no longer shows for that project. With the key in the agent's
environment, no project shows it, and the key's value appears in no item, skip line or `--json` field.

- **The key comes first.** The walk now runs the key, the vendor skill, the first request. When `SHELL` is bash or
  zsh, STEP 1 prints one line you run in a terminal of your own, outside the agent: it reads the key with no echo and
  appends `export TYPESAFE_API_KEY=…` to `~/.bashrc` or `~/.zshrc`, so the key never passes through the agent or its
  transcript. Any other shell gets a sentence to set it in an editor. Then restart the agent from a new terminal; if
  the mark still reads `not set`, the mark's own text says to export the key in the file the agent's launcher reads,
  then restart. `--json` gains `key.profile`.
- **The first request is one `curl` line.** STEP 3 prints the vendor's smallest documented request as a `curl`
  command that reads the key from the environment, with its check (HTTP 200 and a department choice with a
  confidence), then the three-ticket prompt. The mode doc tells the agent to run it only on your explicit yes in the
  chat, since it sends the sample text to api.typesafe.ai, and never with a flag that prints request headers.
- **The guide itself is unchanged in kind:** it writes nothing, opens no connection and never prints the key's value.

## 14.16.0 — `/agent-workflow-kit jev` walks you to a first Jev request: what it is, what it is not, three steps and three prompts where it pays (AD-164)

**A new read-only command, `/agent-workflow-kit jev`, recommends Jev (TypeSafe), a decision model that returns a typed
answer with probabilities and a confidence.** It says what Jev is, why it pays in this workflow, and what it is not,
quoting the vendor's own sentence that it is not a drop-in replacement for the LLM behind Claude Code, Cursor, opencode
or Copilot, then the jagged edges of jev-1.13, the confidence caveat and the retention terms as the vendor states them,
and its sources, each with the date it was read.

- **Three steps to a first request.** The vendor skill: both install forms, Claude Code's and the other agents', in a
  fixed order, and a mark: `found` names each of five skill paths that holds a `typesafe-ai/SKILL.md`, `not seen`
  says a plugin install is not visible to a file check and names the checks that do see it. The key: where to get it,
  `TYPESAFE_API_KEY` exported before the agent starts, never pasted into the chat, and a `set` / `not set` mark. The
  first use: a prompt routing three tickets, then the vendor's smallest documented request and response with the
  field and error meanings, quoted.
- **Three prompts where it pays here:** the first real error in a red gate log, the decided-register entry a council
  finding repeats, a paragraph that restates a named rule. Each tells the agent to keep every request within the vendor
  limits (255 options, 64k tokens, 32k for the state plus the longest question), and each answer is a hint the agent
  checks, never a gate; every candidate text goes to the vendor.
- **Safe to run anywhere.** The guide writes nothing, opens no connection and never prints the key's value; `--json`
  gives the same content as an envelope. The command appears in the command list, the skill description and the
  README's Use table.

## 14.15.1 — a fenced empty read-only file no rule calls a mask stops the probe, so a concurrent sandboxed command no longer turns its masks into real paths (AD-163)

**`/agent-workflow-kit sandbox-masks` now withholds its verdict on a possible leftover.** While one sandboxed
command runs, a second one sees that command's masks as empty read-only regular files; until 14.15.1 the probe called
each of those fenced masks a real path, and the Recommendations screen offered `--apply --clear`, which would
remove a working block.

- **The refusal.** A fenced entry that neither rule calls a mask, and whose lstat is an empty regular file with a
  numeric mode and no write bit, stops the probe with exit 1; the Recommendations screen records a skip. The message
  lists every fenced entry that became a real path first, then each such file with its three readings: a
  running sandbox's mask (re-run once no other sandboxed command runs), litter a sandbox left (remove the file outside
  the sandbox, keep its line), or a real file (delete its line). No `--clear` is offered and no plain `--apply` drops
  its line.
- **What stays.** An unfenced file of that shape is not a mask, a fenced foreign mount target of that shape stays a
  mask, a stat without a numeric mode proves nothing, and `--apply --clear` still removes the block without judging
  it. The derivation and the check of fenced entries share one lstat answer per work-tree path within a probe.

## 14.15.0 — a sandbox mask made by a bind mount counts as a mask, so the advisor no longer offers to clear a working exclude block (AD-162)

**`/agent-workflow-kit sandbox-masks` now reads the Linux mount table.** Until 14.15.0 a mask was only a device, a
FIFO or a socket. When the sandbox masked paths with bind mounts of empty files, the probe found no mask, called the
fenced entries real paths, and the Recommendations screen offered `--apply --clear`, which removed a working block.

- **One test for a mask.** An untracked path is a mask when it is a device, FIFO or socket, or when
  `/proc/self/mountinfo` shows it as a mount target brought from elsewhere (a foreign mount, usually the sandbox's). The
  derivation and the check of fenced entries use the same test, so a fenced mount mask is never called a real path.
  A path bound onto itself is not a mask. The probe's `--json` gains `mountOnly` and `mountSignal`.
- **No guessing.** Off Linux the probe says the mount signal is not read and judges devices alone. On Linux a mount
  table it cannot read, or one it cannot parse, stops the probe with exit 1, and the Recommendations screen records a
  skip. `--apply --clear` never reads the table.
- **A mount-only mask matters to reviews.** Reviews still ignore device masks only. A mask that is a mount of an
  ordinary file stays in `git add -A` and the review fingerprint while git does not ignore it, so the Recommendations
  item is `attention` when a managed block exists but lacks such a mask. The mode doc, the command list, the README
  row and the item's text now say this instead of calling every mask a device.
- **New file.** `tools/mount-masks.mjs`, a read-only module with no command of its own.

## 14.14.1 — the agents writer stops on a project folder given as a symlink, before it reads or writes anything (AD-161)

**`cheap-agents.mjs --cwd <dir>` now refuses a `<dir>` that is itself a symlink.** Until 14.14.1 an `--apply` there
wrote the vehicles through the link. With a hand-edited executor it placed `changelog-skeleton.md` and then failed on
the executor with an uncoded error, leaving `.claude/agents/` half placed; with a trailing `/` even that executor was
rewritten through the link.

- **The refusal.** `<link>`, `<link>/` and `<link>/.` stop with `CHEAP_AGENTS_SYMLINK`, exit 1, and a message naming
  the project root as a symlink the writer refuses to write through. It is the first step of `--dry-run` and
  `--apply` alike and of a direct `preflightCheapAgents` call: nothing under the root is read, nothing is written.
- **What stays.** A real directory, a regular file, an absent path and a project reached through a linked parent
  directory get the same answers as in 14.14.0, and so does the default, the current directory. The mode doc's
  symlink-safe line and the tool header name the project root.

## 14.14.0 — the Recommendations screen lists each step of the reference setup you have not taken or declined, with its preview command or the reason it has none (AD-160)

**`/agent-workflow-kit recommendations` now shows what your project still lacks of the full flow.** Until 14.14.0
only the upgrade's `tier` step judged the reference profile: the Recommendations screen, run on its own or at the end
of an upgrade, read no profile, and a fresh bootstrap was never shown the offer. 14.14.0 puts each remaining difference
the kit can detect on that screen, and bootstrap now shows the screen too. Story S6 of the epic
`CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`, its last; contract `docs/ai/specs/kit/tier/gap-screen/` (new).

- **One optional item per gap.** For every entry of the profile-gap registry that your project lacks, has not
  declined at the current lineage and can close with a command, the screen shows a `profile-gap` item: the step's id
  and the profile's own sentence for it, and as its apply the same preview line the upgrade's `tier` step prints. A present step, or one you declined, shows
  no item. A step the screen cannot close with a command — the session-close rules in an older wording, which the
  upgrade's `lens` step refreshes, or a rules region you customized — is a stated skip with its reason, so the
  screen does not claim `flow optimal` while it stands.
- **Consent takes two steps.** The mode doc gains one posture note: the confirmed pick runs the preview and your
  agent relays its lines; the same line with `--apply` runs only on a second yes. Items whose apply lines are equal
  share one writer and one answer. A decline runs `tier-preview.mjs --decline` only when you refuse every item the tier
  preview then reports offered, and a declined item stays off the screen until a lineage step changes the profile.
- **Bootstrap renders the screen.** Step 11 of bootstrap runs the advisor and presents its section before the report
  footer, as the upgrade does, so a new project is offered the same steps through the same writers. The accelerators
  block after the footer keeps its entries; the gates bullet now points at the screen's `gates-declaration` item.
- **The offer and the screen judge the same way.** `tools/profile-gaps.mjs` now exports the judgement the `tier`
  step used privately, and both the offer and the new read-only module `tools/profile-gap-screen.mjs` call it, so the
  two cannot disagree. Every line the `tier` step prints is unchanged. The `4.0.0` migration note now says an item
  left `offered` stays on the Recommendations section that ends the upgrade, rather than waiting for the next one.


## 14.13.0 — every session close tells you what was done and what comes next, and a project without a work queue is offered one (AD-159)

**Your agent now ends a session with two short blocks written for you, and the handover keeps them.** Until 14.13.0
the rules file did not ask for these two blocks, no memory template had a place for them, and a
project with no `docs/plans/queue.md` had to write one by hand. 14.13.0 adds the rule, the slot, a checker for the
slot, and a queue seed on the upgrade's existing one yes. Story S5 of the epic `CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`;
contract `docs/ai/specs/kit/tier/session-rules/` (new).

- **Two rules in the rules template.** §2.5 Communication gains the bullet `Two blocks for the user`: at a plan's
  approval, at a release and at every session close the message body carries *What was done, and for what* and
  *What is next, and why*, in the dialogue language, with no internal ids and no review-round tallies. §2.7 Story
  sessions gains one sentence: inside the tests and code sessions each task runs as its own carrier session. The
  upgrade's `lens` step refreshes a region still equal to the text an earlier kit shipped, without an ask; a region
  you edited is kept and flagged, as before.
- **A `For the user` slot.** The handover template gains a `## For the user` section with the two labels, and the
  changelog template's entry a `**For the user:**` line after its Goal. A project bootstrapped from now on starts with
  them.
- **`tools/session-close-check.mjs --check [--cwd <project>]`.** Read-only: it judges the `## For the user` section of
  `docs/ai/handover.md`. Exit 0 prints one accept line; 1 prints every refusal found, one per line, each by its name; 2 is a usage error or a state it cannot judge,
  named. It checks that both labels carry text, never what language the text is in or what it says. It is not
  offered as a gate: a session close is not a commit.
- **The upgrade offers a work queue.** The `tier` step's registry gains two entries after `checker-gates-declared`.
  `named-queue-row-seed` offers to seed a missing `docs/plans/queue.md`; on the same one yes,
  `tools/tier-preview.mjs --apply` writes it, create-only, from the kit's `references/authoring/QUEUE_TEMPLATE.md`:
  the named-row rule, the purge archive, priority order and the check line, and four empty buckets. An existing queue
  is never touched, and `queue-audit-cli`'s `--require-names` stays opt-in. `session-close-rules` only reports whether
  both rules are current in your rules file; it never offers a write.

## 14.12.0 — the upgrade offers the kit's own checkers as gates of your project, each only where it can run (AD-158)

**The kit's own checkers can now be declared as gates of your project without a hand edit.** Until 14.12.0 no
preview offered `control-bytes`, `plan-shape`, `spec-check` or `spec-coverage`, and the `control-bytes` document
told a user to paste its entry into `docs/ai/gates.json` by hand. 14.12.0 adds a declare verb that previews them, and the
upgrade's `tier` step now shows them as a fourth entry, `checker-gates-declared`, and writes them on the same one yes.
No new upgrade item, no migration note and no lineage change: a project already at lineage `4.0.0` is offered them on
its next upgrade. Story S4 of the epic `CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract
`docs/ai/specs/kit/tier/checker-gates/` (new).

- **`tools/checker-gates.mjs --cwd <project> [--apply] [--only <id>]…`.** Without a flag it writes nothing and
  prints one line per checker: `declared`, `id-taken` (a gate with that id runs something else), `probe-unreadable`,
  `not-applicable`, `offered` or `withheld`, with a detail where one applies; under an offered checker, its paste-ready
  `entry:` line. The gates-file disclosure is printed once whenever a checker is offered or written. `--apply`
  writes the offered entries; `--only <id>` (repeatable) narrows the write, and an id that is not offered is a usage
  error. Exit 0 done, 1 one named refusal on stderr, 2 usage. A second `--apply` writes nothing.
- **Each checker is offered only where it runs by design.** `control-bytes --check` needs a `.git` directory or
  gitfile at the project root; `plan-shape --check --in-flight` is offered on any deployment; `spec-check --all`
  needs a regular `docs/ai/specs/index.md`; `spec-coverage --check` needs a regular `docs/ai/spec-coverage.json`
  and that store root. The command names the installed tool by its absolute, double-quoted path; a kit path that
  cannot be written into a command withholds every checker that would be offered, by name, and writes nothing.
- **Your declaration is only added to.** The write keeps every existing entry's value and order and the `_README`,
  places each new entry as `gates-init` does (before a trailing coverage checker), must pass the declaration's
  validation, and is atomic. A checker already declared in the form the verb writes, under any id, reads
  `declared`. A missing, symlinked, non-regular, unreadable, unparseable or
  invalid `docs/ai/gates.json`, or one whose coverage checker is already inert, misplaced or declared twice, is
  reported by one name and nothing is written. The verb never removes an entry: an entry it wrote is removed by hand.
- **The upgrade relays the preview before the ask.** While `checker-gates-declared` is offered, the `tier` step shows
  the verb's lines, the disclosure and each `entry:` line included, before its one question.
- **A matrix of only the kit's checkers is not project verification.** These four now count as kit-owned checkers,
  so the kit's recommendations report a `docs/ai/gates.json` holding nothing else as carrying no
  project-verification gate, as they already did for a lone `source-size` gate.
- **The documents stop saying "declare it by hand".** `references/modes/gates.md` gains the checkers' paragraph,
  `references/modes/control-bytes.md` step 3 names `--only control-bytes` beside its paste-ready line, and
  `doc-parity` is no longer described as a project gate: it checks only the kit's own package. `epic-shape` and
  `queue-audit` take a project operand, so they are not offered.

## 14.11.0 — the upgrade offers the epic and task settings and the epic store in one preview, and remembers a no (AD-157)

**An upgraded project is now offered the epic tier's settings and store instead of being left to find them.** Up to
14.10.0 an upgrade seeded no epic or task setting in `docs/ai/orchestration.json` and no epic store, so a project
reached the epic, story and task tier only by hand. 14.11.0 moves the deployment-lineage head from `3.0.0` to
`4.0.0`: every project stamped below it takes the upgrade route once more, and the upgrade's step 3 gains the item
`tier`, which shows every profile gap the kit can detect — the Story sessions section, the epic and task settings
and the epic store — in one preview and asks once. Story S3 of the epic `CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`;
contract `docs/ai/specs/kit/tier/tier-offer/` (new).

- **`tools/tier-preview.mjs --cwd <project> [--apply | --decline]`.** Without a flag it writes nothing and prints
  one line per profile gap the kit knows — `present`, `offered`, `declined` with the lineage it was declined at, or
  `undecidable` with its reason — and under each offered gap the preview command that closes it when re-run with
  `--apply`. Under an offered epic and task settings gap it prints one line per setting: `present`, or the value it
  would write, with the reason for every better value it skipped. With `--apply` it writes only its own two items:
  the settings that are absent (with the `_README` note refresh `set-recipe --write` also makes), and
  `docs/ai/epics/.gitkeep`. With `--decline` it records every offered gap as declined. Exit 0 done, 1 one named
  refusal on stderr, 2 usage, raised before anything is read.
- **The value written is the best one this environment can run.** `epic.author` tries subagent then solo,
  `epic.review` reviewed then solo, `task.author` and `task.execute` delegated, subagent, then solo; the first one
  the kit's own recipe check does not degrade wins, and each skipped one is shown with the kit's own reason (a
  missing executor names `/agent-workflow-kit agents`). A setting you already have, whatever its value, is reported
  present and never changed; the file is written by the same chain as `set-recipe --set … --write`, so the bytes are
  the ones that command would write.
- **A no is remembered.** `--decline` writes `docs/ai/profile-declines.json`, each gap with the shipped profile's
  lineage (`4.0.0`). Later runs report it `declined` and do not offer it again until a later lineage step changes
  the shipped profile's lineage. A record the tool cannot read or parse is refused by name — never overwritten and
  never ignored. In a hidden deployment the record is local to this machine, like the rest of `docs/ai/`.
- **Nothing is guessed about a broken config.** The config is checked without following a symlink before it is
  loaded; a missing, symlinked, unreadable, unparseable or invalid file is reported by one name, and nothing is
  written to it. The epic store is judged by itself: a regular file or a symlink at `docs/ai/epics` is reported,
  never replaced.
- **The offer asks once.** The new `tier` item runs after the agent-rules lens item. The ask is put only when a
  gap is `offered`; a yes runs the offer and every other offered command with `--apply`, a no runs `--decline`. The
  lens step's own ask for the Story sessions section folds into it while that section is offered; a Communication
  section missing while the Story sessions section is present or declined keeps its own ask, shown with the insert's
  full preview, since one insert adds every missing section. A refusal, or a failed command the ask runs, stops the
  upgrade before the re-stamp.
- **The note.** `migrations/4.0.0-full-flow-offer.md` says why the step exists, how to check its outcome and how to
  undo it, and tells a project that came from kit 14.1.0 to close its open task threads before opening a new one.
  `migrations/README.md` now says a note's version is the lineage step, not a kit release.
- **Two new gaps in the registry.** `tools/profile-gaps.mjs` gains `epic-task-slots` and `epic-store-seeded`, each
  answering present, absent or undecidable from the project's own files, never from a recorded no; the new read-only
  `tools/reference-profile.mjs` reads the shipped profile and the decline record.

## 14.10.0 — every place a user first looks names the epic, story and task tier and the guide that explains it (AD-156)

**A kit user now meets the tier without running the help.** Until 14.10.0 only the help named the tier and its
guide. Six more places now carry the phrase `epic, story and task` and the command `/agent-workflow-kit tier` on one
line, each in its own words: the skill's description, a read-only row of the kit README's command table directly after
`now`, a short paragraph after step 3 of the root README's start section, a fixed line of the welcome mat in the
bootstrap and upgrade report footer, a read-only entry of the bootstrap's optional block, and a bullet of the install's `Next —` lines.
Story S4 of the epic `KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`, its last; contract
`docs/ai/specs/kit/tier/tier-discovery.md` (new).

- **The welcome mat.** The tier line is printed right after the help line, in every footer, whichever rung fires or
  none; it is not a rung, since a rung prints only when every rung above it is silent and a user with no backend
  ready would never reach it. The six rungs and their order are unchanged; with no rung, the two lines stand alone.
- **The bootstrap block.** The lead-in now says every writer previews first, since the new tier entry writes
  nothing; every other entry is unchanged.
- **Proof on the installed copies.** The repository walk fixture `test/tier-walk-e2e.test.mjs` checks each
  installed surface in both of its states — the installer's recorded output, the installed files and the help
  rendered from the installed `tools/commands.mjs` — and the root README once, from the repository. Each region
  is cut by asserted anchors (a missing one fails naming the surface and the anchor, from the new test helper
  `test/doc-region-harness.test.mjs`), and cells that remove, move or case-change a token assert the surface is named.
- **No budget raised.** The router byte budgets hold unedited; `bin/install.mjs` grows by its one bullet line, a
  recorded raise to 585 lines. The help's own text, which the 14.9.0 entry expected with this story, stays as it is:
  its rendered `tier` line already names the tier and the guide. The command catalog, the rungs and `upgrade.md` are
  unchanged.

## 14.9.0 — one read-only guide says what an epic, a story and a task are, and names the next step of the walk (AD-155)

**`/agent-workflow-kit tier` answers "what is this tier, and what do I do next?" from the disk alone.** Until 14.9.0
every tool of the epic, story and task tier worked, but nothing said what the tier is or which step comes next, and
two refusals of a solo walk had their remedy only in a contract. The new guide prints a fixed text — an epic, a story
and a task in one sentence each, the five story sessions, both templates by their installed paths, every key of both
templates with one sentence each, and the Recommendations command — then, per epic, its stage and the ordered steps
left, the first being the next one. Each step that runs a tool prints its command on its own line, ready to run from
the project root; an authoring step (copy a template, fill it, edit a row) is named in words. Story S3 of the epic
`KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`; contract `docs/ai/specs/kit/tier/tier-guide/` (new), with
`docs/ai/specs/kit/tier/tier-walk.md` at revision 3.

- **The stages.** Per epic: E1 no epic yet, E2 the epic to fix, E3 open with a story in hand, E4 every story landed
  and the epic to close, E5 landed. Per story in hand: S1 no plan, S2 a plan and no checkpoint, S3 a checkpoint and
  no brief, S4 a brief with no binding, S5 a brief bound to an older checkpoint, S6 the task in hand, S7 the brief
  done, S8 the checkpoints pruned and the story to land. A plan left over from a landed story is named as its
  Cleanup: the checkpoint prune where one exists, then the removal of the plan and its briefs.
- **Nothing is guessed.** An unreadable epic file or plan, a plan that does not parse, a second plan for one story, a
  brief the grammar refuses, a malformed binding block, a checkpoint the reader refuses: each is printed as a state
  with its reader, file and cause, and the guide still exits 0; an epic its check refuses is stage E2, with the
  check command. A `{{KEY}}` placeholder left in an accepted epic or a
  stamped brief is named with its file before the stage's steps. Several epics or stories in hand each render.
- **Read-only, like `now`.** `node tools/tier-guide.mjs [--dir <project>] [--json]`; `--help` only as the whole
  invocation. Exit 0 anything rendered, 1 the directory is not a git work tree, 2 usage. `--json` prints the same
  facts as an envelope `{ schema, command, dir, tier, states, entries, skipped }`, each step carrying its text, its
  kind (`run`, `write` or `fact`) and its command or null. It writes no file and no git state.
- **Where to find it.** The mode `tier` (mode doc `references/modes/tier.md`), one Inspect entry in the command
  catalog (so `/agent-workflow-kit help` lists it) and the `### Mode: tier` header in `SKILL.md`. The other places
  that should mention it (the help's own text, the readmes, the welcome screen, the install's closing lines) come
  with the epic's next story.
- **Internals.** `readPlanEntries` moves from `tools/plan-shape-cli.mjs` into `tools/plan-files.mjs`;
  `plan-shape-cli` and the guide's facts module import it. The repository walk fixture `test/tier-walk-e2e.test.mjs`
  now reads the guide at every stage, and every tool step but the designed refusal cells is a line the guide
  printed, run through `/bin/sh` unchanged. The package-content pin names the two tools and the mode doc, and the
  tarball holds 336 files. The guide's suites do not ship.

## 14.8.0 — the kit ships an epic template and a task-brief template, each accepted by its checker once filled in (AD-154)

**A first epic and a first task brief can start from a file instead of from a checker's refusal.** Until 14.8.0 the
two shapes lived only in the planning reference and in what `epic-shape-cli` and `task-brief` refuse. The kit now
ships `references/authoring/EPIC_TEMPLATE.md` and `references/authoring/TASK_TEMPLATE.md` in its skill home. Copy one
from there into your project, replace every `{{KEY}}` placeholder with a value its checker admits and change no
other byte: the epic, placed at `docs/ai/epics/<EPIC_ID>.md`, passes `epic-shape-cli --check`; the brief, placed at
`docs/plans/TASK-<stem>-T<n>.md` beside a plan that carries the same Story line and the named row, with a checkpoint
minted, is stamped by `task-brief stamp` and passes `task-brief check`. A template copied and left unedited is
refused: the epic by the check, the brief by the stamp.
Story S2 of the epic `KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`; contract `docs/ai/specs/kit/tier/tier-templates.md`
(new), with `docs/ai/specs/kit/tier/tier-walk.md` at revision 2.

- **Two templates, one placeholder form, a closed key list each.** The epic template carries eleven keys (`DATE`,
  `EPIC_TITLE`, `INTENT`, `VALUE`, `NON_GOALS`, `ACCEPTANCE`, `SPECS`, `STORY_NAME`, `OWNED_PATHS`, `EPIC_ID`,
  `QUEUE_BUCKET`) and one story row; the brief template carries thirteen keys and one task with one test file and one
  module. Neither carries guidance prose: a template is the shape and its placeholders only. Where a grammar leaves a
  choice, the template makes it: the epic opens `state: open` with `S1` planned, `depends-on: none` and
  `shared: none`; the brief groups `test, impl` and reads the plan alone. For more stories, files or cases, repeat
  the line in the form its checker takes: the next story id, and a `## Budget` line for each added file.
- **Not deployed into a project.** The directory sits outside `references/templates/`, so neither `bootstrap` nor
  `upgrade` copies anything from it into `docs/ai/`; `init` places it in the kit's skill home only. Nothing in the
  kit points at the templates yet; the guide that explains each key comes with a later story of the same epic.
- **Internals.** The repository walk fixture `test/tier-walk-e2e.test.mjs` now renders its epic and brief from the
  installed templates, pins each template's bytes to a literal text, and checks that an unedited copy is refused; its
  ground helpers move to `test/tier-walk-harness.test.mjs`. The package-content pin names both files, and the tarball
  holds 333 files. Neither test file ships.

## 14.7.0 — an epic closes in a project with no queue file, every task-brief refusal says what failed, and the missing-section offer is a command you can run (AD-153)

**A project outside this repo can now walk one epic, one story and one task to the end, solo.** A walk through the
three tiers on a fresh project, with no backend, stopped twice before 14.7.0: the epic close demanded a queue file the
project never had, and a malformed task brief was refused with `shape: ` and nothing after it. The offer to insert a
missing rules section printed `<kit>` and `<project>` placeholders, so it could not run as printed. Story S1 of the epic
`KIT-USERS-LEARN-THE-TIER-AND-WALK-IT`; contracts `docs/ai/specs/kit/tier-walk.md` (new),
`docs/ai/specs/kit/epic-shape/` (revision 2), `docs/ai/specs/kit/checkpoint/` (revision 5),
`docs/ai/specs/kit/rules-regions/` (revision 3).

- **`epic-shape-cli.mjs --close` accepts a project with no queue file.** When `docs/plans/queue.md` is proven absent,
  no queue row can stand, so the close goes ahead once the other three conditions hold. Only a proven absence counts:
  a symlink or a directory at that path, a failed read, or any other answer the read did not name refuses
  `queue-read`, and the refusal names what the read returned, never "absent".
- **Every `task-brief` refusal is one line, `<name>: <detail>`, and the detail is never empty.** A `shape` refusal
  names the grammar rule that failed and where: the offending line, or the heading, section, field or path that is
  absent, foreign or repeated. `checkpoint-stale` names the cause and the remedy: mint a fresh checkpoint, then stamp
  the brief again. A refusal from outside the tool's own names and the three the checkpoint hands up (`stem`,
  `sequence`, `no-checkpoint`), such as git's `fatal: not a git repository` sentence, a thrown error or a failed
  write, prints as `environment: <the whole reason>`. `environment` is the one new name; the other names, the exit
  codes and the digest line are unchanged. A line break inside a detail is printed escaped, so the refusal stays on
  one line.
- **The missing-section offer runs as printed.** When the upgrade reconcile (`tools/lens-region.mjs reconcile`) finds
  no Communication or Story sessions section in `docs/ai/agent_rules.md`, its note now carries the real command:
  `node`, the running kit's own `rules-insert.mjs` path, `--cwd` and your project root. A path with a space or a
  shell-active byte is single-quoted, so the command pasted into a POSIX shell gets exactly those arguments; a plain
  path prints unquoted. For a target that is not `docs/ai/agent_rules.md`, or a path holding a control byte or a
  backtick, the reconcile prints the absent-section line alone, with no command. The gap entry
  `story-sessions-section` builds its preview line with the same builder, so the two offers cannot drift apart.
- **Internals.** `tools/rules-regions.mjs` exports `buildInsertPreview`, the one builder of the insert preview line;
  `tools/task-brief.mjs` exports its `NAMES` map. A new repository fixture, `test/tier-walk-e2e.test.mjs`, installs
  the kit into a throwaway home and walks one epic, one story and one task solo, from a bare project and from a
  seeded one, every tool spawned from the installed copy. It ships in no package.

## 14.6.0 — your rules file gains a Story sessions section, and the kit can now put a missing template section there for you (AD-152)

**A section you were told to add by hand is now one command.** Up to 14.5.0 a project's
`docs/ai/agent_rules.md` said nothing about how a story splits into sessions, so where the split belonged was
nobody's written rule; and when the upgrade found a template-owned section missing from your file, it said "add it
from the current template" and left you to copy it. 14.6.0 adds the section to the bundled template and adds the
tool that inserts a missing one — after naming, section by section, what it would add and what it would leave alone.
Story S2 of the epic `CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract `docs/ai/specs/kit/rules-regions/` (revision 2).

- **The new section.** `references/templates/agent_rules.md` (and its memory twin, byte-identical) gains
  `### 2.7. Story sessions`, after §2.6 and before the `---` that closes §2: a story runs as five sessions — spec,
  plan, tests, code, and diff review + release + record — each ending at its own review checkpoint, with tests and
  code never sharing a session and a spec never sharing one with its plan. A split — moving code and its existing
  cases into modules, with no new logic and no new case — is one session.
- **`tools/rules-insert.mjs --cwd <project> [--apply]`**. Inserts a template-owned section your rules file does not
  have — Communication or Story sessions — after the last `### 2.<N>.` section, numbered after your highest one, with
  the template's own bytes and your file's newline form. Without `--apply` it previews and writes nothing: one line
  per section, `present` or `planned`. With `--apply` it writes in one atomic replacement, whole or nothing, and a
  second `--apply` changes no byte. A section you already have keeps your wording, whatever it says. Every state it
  cannot act on names itself on stderr and leaves your file byte-for-byte unchanged: the file absent, a symlink,
  unreadable — bytes that do not survive a UTF-8 round trip included, since the tool reads your file as bytes and
  proves it can give them back before it writes anything, so nothing outside the inserted section is ever rewritten
  — the bundled template unusable, a heading occurring more than once, no numbered section to insert after, a
  result over your file's own `maxLines`, or a failed write. A leading byte-order mark is not a refusal: it is
  kept, and the section is inserted as in any other file. Exit 0 for a preview or an apply, 1 for a
  refusal, 2 for a usage error — raised before anything is read.
- **The upgrade reconcile now judges three sections, not two.** `tools/lens-region.mjs reconcile <path>` reports the
  Story sessions section from the same outcome set as Communication, and reports it BEFORE the engine-backed lens
  section, so a missing or too-old engine can no longer hide that verdict. In 14.6.0 the section has no earlier
  canon to recognise, so what you will actually see is *already current* when your body matches the template,
  *custom edit preserved + note* whenever it does not — your wording is never overwritten — or *section absent*;
  the refresh outcomes join once a first prior wording ships. Both "section absent"
  notes now carry the preview command; an upgrade relays it as an offer and runs `--apply` only on your explicit yes.
  A heading occurring more than once in a template-owned section is preserved with a note and nothing written.
- **Internals.** The region table, the one extraction rule and the insert judgement move to `tools/rules-regions.mjs`
  (pure over text, reads no file, imports no writer); `tools/lens-region.mjs` keeps every export it had and shrinks
  from 393 lines to 271. `tools/profile-gaps.mjs` holds the frozen registry of gap entries the Recommendations screen
  will render, with the first entry, `story-sessions-section`.


## 14.5.0 — an upgrade delivers its migration notes and entry-point blocks through two new tools, and `init` removes the files the package does not carry from an existing kit home (AD-151)

**Three things the upgrade already promised now run as code.** Up to 14.4.3 the upgrade mode asked the agent to pick
the migration notes newer than the project's stamp by itself and to paste two entry-point blocks by hand, and `init`
only added files, so a kit home kept every file a later package stopped shipping (except two paths the installer named
by hand). 14.5.0 adds two command-line tools and one library the installer calls. Story S1 of the epic
`CONSUMERS-MOVE-ONTO-THE-FULL-FLOW`; contract `docs/ai/specs/kit/upgrade-delivery/` (revision 1).

- **`tools/migration-notes.mjs --cwd <project>`** (read-only). Lists each note under `migrations/` whose version is
  newer than the project's `docs/ai/.workflow-version` and not newer than the deployment-lineage head, in ascending
  order, one stdout line each: `note <version> <path> :: <headline>`. A refusal is one stderr line that opens with its
  name; a usage error exits 2 before anything is read.
- **`tools/migration-blocks.mjs --cwd <project> [--language <text>] [--attribution on|off] [--apply]`**. Places the
  Communication language and Attribution blocks into the project's `AGENTS.md` from the kit's
  `references/templates/AGENTS.md`, now the kit's only copy of their text. Without `--apply` it previews and writes
  nothing; with `--apply` it writes every missing block in one atomic write, writes nothing when both blocks are
  already present, and writes nothing when it refuses, naming the refusal in one stderr line.
- **`tools/payload-prune.mjs`** (library). After its copy, `init` compares each of the five folders it installs
  (`references/`, `tools/`, `migrations/`, `launchers/`, `bridges/`) with the same folder in the kit home. A regular file the package does not carry is removed with one `removed` line, a file
  you placed there yourself included; a directory or symlink the package does not carry is kept with a `kept` line
  (the files inside such a directory are removed all the same). `init` now refuses an existing folder that is
  neither empty nor a kit home (a `SKILL.md` whose frontmatter names `agent-workflow-kit`): it exits 1 before
  writing anything. A kind mismatch or a failed enumeration
  stops the prune before it removes anything; a failed removal is reported by path and the other files still go. When
  the prune reports a failure, `init` prints a non-convergence line in place of the line that names the installed
  version, still runs its launcher, bridge, memory and engine steps, and exits 1. The hand-kept `RETIRED_PATHS` list
  is gone.
- **Upgrade mode.** Steps 6 and 7 of `references/modes/upgrade.md` run the notes tool and the blocks writer, relay
  their lines and act on their exits: `stamp-absent` returns to step 1, `answer-missing` asks for the named answers
  and re-runs once, any other refusal stops the upgrade before the stamp.
- **Notes and docs.** Notes 1.1.0 and 1.2.0 no longer carry block text; they name the writer. The
  `.claude/settings.json` step of 1.2.0 stays a hand step, taken whenever the Attribution block reads `off`. The
  migrations README names the notes tool as the only selection. The README and `init --help` no longer say `init` is
  additive: it never deletes project settings, and in an existing kit home it removes each file in the kit's folders
  that the package does not carry, one line each.
- **Reference profile.** `references/reference-profile.json` names the profile `full-flow`: ten items, each keyed to
  the story that delivers it. `test/upgrade-full-flow.test.mjs` seeds an older kit home and project, upgrades them
  once with the real tools and checks each landed story's items; S1's three items pass, and every story not yet landed
  is asserted to show a gap.
- **Tests.** Suites for the three new modules; `test/package-content.test.mjs` pins 328 packed files and names the
  four new ones; the legacy-path case and the two symlink cases of `bin/install.test.mjs` seed the kit's `SKILL.md`
  their existing homes stand for.

**Upgrade criterion.** Nothing to do by hand, unless you keep a file of your own in the kit home's `references/`,
`tools/`, `migrations/`, `launchers/` or `bridges/` folders: move it out first. The first `init` of 14.5.0 over an
existing kit home (`~/.claude/skills/agent-workflow-kit/` by default) removes every file in those five folders that
the package does not carry, one `removed` line each; that is the intended cleanup. A home that an `init` before 1.15.2
wrote, or one copied by hand from the source tree, also loses the test files and fixtures under `tools/` that the
package does not ship, and the folders they leave empty are reported as `kept` on every run until you remove them. A
folder an earlier `init` wrote the kit's `SKILL.md` into counts as a kit home, a project folder included: if you once
pointed `--dir` at a project, delete the kit's `SKILL.md` there before you run `init` into it again, or the project's
own files in those five folders are removed. A `--dir` or `AGENT_WORKFLOW_KIT_DIR` that names an
existing folder which is neither empty nor a kit home is now refused; point it at a new or empty folder instead.

## 14.4.3 — cleanup after the two splits: one false doc pointer, a test title, a list order, comments and whitespace; nothing the kit decides, prints or records changes

**Six small review findings from the review-state and core-evidence splits are fixed.** The only shipped doc change is in
`references/modes/commit-guard.md`: it now says the fingerprint argv lives in `core-evidence-tree.mjs` and that the
`core-evidence.mjs` facade re-exports it. The earlier text named the facade as its home. Everything else is one
test title, one list order, comments and whitespace.

- **Tests.** In `tools/review-state.test.mjs`, the block that runs `--check` and proves a later ungrounded receipt
  outranks an earlier grounded SHIP no longer carries the name `backendReceiptStatus`. In
  `test/package-content.test.mjs`, `tools/grounding.mjs` sits under the AD-038 pair comment again, and two comments
  use a real em dash instead of the literal `\u2014` escape. The `cleanState` helper in `tools/review-state-judge.test.mjs`
  loses a stray indent, and a blank line before a closing brace in `tools/core-evidence-tree.test.mjs` is gone.
- **Sources.** The first-line comments of `review-state-build.mjs`, `review-state-flow.mjs` and `review-state-render.mjs`
  use the em dash the other modules use, and `core-evidence-store-read.mjs` loses a doubled blank line.

## 14.4.2 — `core-evidence.mjs` becomes a facade over six leaves; nothing the tool decides, prints or records changes (AD-150)

**The core-evidence writer is now six small modules behind its old entry point.** `tools/core-evidence.mjs` was one
1251-line file. 14.4.2 moves its code into six library modules and keeps a 143-line facade with the unchanged header,
the command line and the same 49 exported names, so no import site outside the core-evidence suites moves. Exit codes,
messages, records and the tree fingerprint are the same as in 14.4.1. Story S2 of the epic
`REVIEW-STATE-AND-CORE-EVIDENCE-ARE-MONOLITHS`; contract `docs/ai/specs/kit/core-evidence.md` (revision 1).

- **The leaves.** `core-evidence-tree.mjs` (git queries, base, tree fingerprint, working state),
  `core-evidence-receipts.mjs` (receipt path and reader, verdict vocabulary, receipt classes),
  `core-evidence-store-read.mjs` (testId format, store path, record schema, reader, keys), `core-evidence-store.mjs`
  (the one append and the `red-proof` and `degrade` verbs), `core-evidence-red-proof.mjs` (the test-file safeguards
  and the repeated test runs) and `core-evidence-summary.mjs` (the `summary` state and render). The summary module does not
  import the append module. None of the six imports the facade or runs as a script; each is under the 400-line cap, and
  the size records of the old module and its suite are gone.
- **Tests.** The 96 cases of `core-evidence.test.mjs` move unchanged: 75 into five module suites, 21 stay in the
  facade suite, with shared fixtures in `core-evidence-harness.test.mjs`; no case is added or removed. `core-evidence-hostile.test.mjs` imports the
  modules it calls. `test/kit-readonly-tools.test.mjs` now looks for the `--absolute-git-dir` query in the receipts
  module, and `test/package-content.test.mjs` names the six modules and pins 324 packed files. A comment in `tools/exec-producer.mjs`
  that pointed at a line range of the old module now names `flaggedIndexLag` in the tree module.

## 14.4.1 — `review-state.mjs` becomes a facade over five tested leaves; nothing the tool decides, prints or records changes (AD-149)

**The review-receipt checker is now five small modules behind its old entry point.** `tools/review-state.mjs` was one
918-line file. 14.4.1 moves its bodies into five library modules and keeps a 218-line facade that parses the command
line, composes them and keeps its 28 exported names, so no import site outside the leaf suites moves. Exit codes, reasons, the `--json`
output and the tool header are the same as in 14.4.0. Story S1 of the epic `REVIEW-STATE-AND-CORE-EVIDENCE-ARE-MONOLITHS`;
contract `docs/ai/specs/kit/review-state.md` (revision 1).

- **The leaves.** `review-state-judge.mjs` (receipt status, the degrade escape, the held-session arm, the check
  decision), `review-state-build.mjs` (the read-only git queries and the state build; the only one that imports
  `node:child_process`), `review-state-flow.mjs` (plan-adoption coverage and the armed-flow arms), `review-state-render.mjs` (the
  human report and the mask advisory line) and `review-state-await.mjs` (the `--await` timeout grammar and poll loop).
  No leaf imports the facade or runs as a script; each is under the 400-line cap, and the facade's size record is gone.
- **Tests.** Nine unit cases move from `review-state.test.mjs` (116 stay) into four new leaf suites, which add five
  written cases; `review-state-await.test.mjs` imports its leaf; `review-state-harness.test.mjs` holds the shared
  fixtures. `test/review-state-layout.test.mjs` (new) pins each exported name to its home module, the header's digest,
  the import directions and the `--json` key order. `test/package-content.test.mjs` names the five leaves and pins 318
  packed files.

## 14.4.0 — a delegated task engages the held session: `review-state --check` reads a configured `task.execute`, the fold lane follows a resolved one, and `task-brief check` admits a lone suite (AD-148)

**A task set to `delegated` is now gated and advised on its own.** In 14.3.0 the held-session gate and the fold lane
keyed only on `plan-execution.execute`, so a delegated task was covered only when the rows not carried as tasks were
delegated as well. 14.4.0 reads the task's own slot. Under a config that leaves `task.execute` unset or not
delegated, the gate and the lane behave exactly as before, except that `procedures task --override execute=delegated`
now renders the lane when the override resolves to delegated. Story S10 of the epic `EPICS-STORIES-TASKS-AS-THE-UNIT-OF-WORK`; contracts
`docs/ai/specs/kit/carriers/` revision 7, `held-session` revision 4, `checkpoint/` revision 4.

- **The gate (`tools/review-state.mjs`).** `--check` audits the delegation ledger when the configured
  `plan-execution.execute` or the configured `task.execute` is `delegated`, each read on its own: a solo or subagent
  value in one slot never masks the other. It reads the configuration, never a degraded recipe or a per-run override.
  The judge, the refusal and the report line are unchanged. The tool header, `--help` and `modes/review-state.md` say so.
- **The fold lane (`tools/procedures.mjs`).** `procedures plan-execution` renders the lane once when its own `execute`
  or `task.execute` resolves to delegated; a per-run `--override` moves only the rendered activity's own slot.
  `procedures task` renders it when `task.execute` resolves to delegated. `task.author` never counts, and `foldLane`
  stays `[]` for every other activity. The lane's lines and caveats are unchanged; `modes/procedures.md` says so.
- **A lone suite is briefable (`tools/task-brief.mjs`).** A slice with no `impl` line may carry the co-located test of
  the row's path or of one of its sweep expansions. A slice with `impl` lines still admits only tests of its own `impl`
  paths, and a test of any other path still refuses `row`.
- **Tests.** `review-state-task-execute.test.mjs` (new; carriers S19), `procedures-fold-lane.test.mjs` (S20) and
  `task-brief.test.mjs` (checkpoint S11). The pinned cells of `review-state-held-session.test.mjs` pass unedited.

Published with engine 5.9.0, whose `task` step 5 states the same rule.

## 14.3.0 — the activity table gains its tier rows: `epic` (author, review) and `task` (author, execute) are configured, resolved and rendered like every other activity (AD-147)

**Epics and tasks now have recipe slots.** Until 14.2.0 the kit had an epic file and a task brief, but no slot said who
writes an epic, who reviews it, who writes a task brief or who runs one. 14.3.0 adds two activity rows to the one
registry, so `set-recipe`, `procedures`, `recipes`, `status` and the config validator all accept them with no second
list. A config without the new rows reads and resolves exactly as before. Story S7 of the epic
`EPICS-STORIES-TASKS-AS-THE-UNIT-OF-WORK`; contract `docs/ai/specs/kit/carriers/` revision 6 (part `activity-tiers`).

- **Two registry rows (`tools/carriers.mjs`).** `epic` has `author` (`solo | subagent`) and `review`
  (`solo | reviewed | council`); `task` has `author` and `execute`, both `solo | delegated | subagent`. Neither row
  carries an autonomy policy. A silent `epic.review` is reviewed as soon as a review backend is ready (solo until then);
  the other three slots default to solo. `SLICE_BY_SLOT` gains the subagent slice sentence of `epic.author`,
  `task.author` and `task.execute`.
- **The epic render (`tools/procedures.mjs`).** When `epic.review` is a shorthand recipe that dispatches agy, the
  grounding pre-step carries no `--plan` and the review line is `agy-review plan <brief-file>`: plan mode over the
  rendered epic brief, never the code form.
- **The orchestration note refreshes (`tools/orchestration-readme.mjs`).** The `_README` that 14.2.0 wrote is now a
  known prior, and the current note names six activities and the new slots' values and defaults, so a deployed
  `docs/ai/orchestration.json` that still carries that note refreshes on its next write. Both seed templates carry the new note.
- **The methodology pointer (`tools/inject-methodology.mjs`).** The four-activity fragment is a known prior and
  refreshes to six. A customized fragment kept as is gets an upgrade note naming the current canon unless it carries
  the six-activity token `feedback-triage, epic, task`.
- **Copy.** Every restatement of the activity list and of the subagent-capable slots names the two rows: the README,
  and the `agents`, `procedures`, `recipes`, `recommendations`, `set-recipe` and `status` mode docs.
- **Tests.** Scenario cases S11–S18 of the carriers contract in `carriers.test.mjs`, `orchestration-config.test.mjs`,
  `set-recipe.test.mjs`, `family-registry.test.mjs`, `recipes-shorthand.test.mjs`, `procedures-roster.test.mjs` and
  `inject-methodology.test.mjs` (S17 is in the engine's canon test).
- **Stated limit.** The held-session gate of `review-state` and the fold lane of `procedures` still key on
  `plan-execution.execute`, so they cover a delegated task only when that slot is delegated as well; the engine canon
  says so.

Needs engine 5.8.0: `procedures epic` and `procedures task` exit 1 against an engine without the two sections.

## 14.2.0 — a task thread is measured over its own files: file-disjoint tasks of one checkpoint run as a wave, `open` refuses `task-files-scope`, `return` and `fold` refuse `out-of-files`, and `checkpoint restore <oid> --nonce <n>` undoes one task (AD-146)

**Tasks can now run side by side.** In 14.1.0 a delegation thread could name its task, but it was still measured over
the whole tree, so a second task's edits spoiled the first one's fingerprints and only one exec dispatch could run at a
time. From 14.2.0 a task thread is measured over the files its brief lists, so tasks whose files do not overlap can run
on one checkpoint at once, each on its own codex session. Untasked threads measure and restore exactly as in 14.1.0.
Story S9 of the epic `EPICS-STORIES-TASKS-AS-THE-UNIT-OF-WORK`; the contract `docs/ai/specs/kit/task-thread/` is now
live.

**Before you upgrade:** close every task thread opened under 14.1.0. A thread opened there is measured under two rules
and is not guaranteed to refuse. To undo a stray change: inside the files of a task thread closed without a fold, run
that thread's task restore on its own checkpoint; otherwise close every thread and run the whole-tree `restore <oid>`.

- **The files scope (`tools/dispatch-baseline.mjs`, `tools/dispatch-store.mjs`, `tools/exec-producer.mjs`).** The
  base-relative diff, payload, fingerprint and clean probe take the thread's file list; the store fingerprint, the
  returned-object enumeration and the returned diff pass it. Without a list every value is byte-identical to 14.1.0.
- **`dispatch open --task` refuses `task-files-scope`** for a listed path a task may not claim, naming the path and
  its kind.
- **`dispatch return` and `fold` refuse `out-of-files`** for a task thread, naming every changed path that no open or
  folded task thread on the same checkpoint lists (since the last commit); they fail closed on an undecidable domain or
  an unreadable ledger.
- **`task-brief check` tolerates a wave.** A checkpoint dirtied only in files that other open or folded task threads on
  it list (since the last commit) still passes; dirt in the brief's own files or in a path no such thread lists refuses
  `checkpoint-stale`, and an unreadable ledger refuses with its reason.
- **`checkpoint restore <oid> --nonce <n>`** (`tools/checkpoint-restore.mjs` exports `restoreTaskThread`) restores
  exactly one closed task thread's files and leaves every other path alone; it refuses `open-thread`, `task-folded` and
  `task-target` in the contract's states, proves the result with git's own diff (external diff helpers and textconv off)
  and prints `checkpoint restore <oid> task <n> proof clean`. The whole-tree `restore <oid>` is unchanged.
- **Copy.** `DISPATCH_CONTRACT` and the dispatch mode doc gain the task clause; D10 is stated as a bar for untasked
  threads and a mechanism for task threads in the mode doc, the module comment and HELP, and `await`'s no-slot message
  no longer restates it; the README's dispatch row names both refusals.
- **Tests.** New suites `dispatch-baseline.test/files-scope.test.mjs`, `dispatch.test/task-scope.test.mjs`,
  `dispatch.test/task-wave.test.mjs` (two tasks, two sessions, no degrade) and `checkpoint.test/task-restore.test.mjs`;
  six wave cases in `task-brief.test.mjs`.

## 14.1.0 — a dispatch names its task: `dispatch open --task <brief>` records the brief and its files, the ledger refuses overlapping and mixed task threads (`files-overlap`, `mixed-open`), and the held-session judge holds one session per task instead of one per commit (AD-145)

**A held session now belongs to a task.** Until 14.0.0 the held-session judge kept ONE held session per commit, so a
planned fresh session for the next task read as a forbidden substitution. From 14.1.0 a delegation thread can name the
task it carries out, and each task's threads form their own chain with their own held session. Every ledger a 14.x kit
wrote reads unchanged; a ledger holding a task record needs this kit to read it. Story S8 of the epic
`EPICS-STORIES-TASKS-AS-THE-UNIT-OF-WORK`; the contract is the draft `docs/ai/specs/kit/task-thread/` (S1–S4 and S6
bound), the live `docs/ai/specs/kit/held-session.md` revised. Parallel task threads are NOT part of this release: a
task thread is still measured over the whole tree, so D10's one-dispatch-at-a-time bar still binds every thread.

- **The task key (`tools/task-thread.mjs`, new, 70 lines).** A `dispatch` record may carry `task: { brief, files }`,
  the dispatch kind's second optional key at schema 1: `brief` is `docs/plans/TASK-<stem>-T<n>.md`, `files` a
  non-empty list of distinct normalized repo-relative paths in UTF-8 byte order, none a path prefix of another. Three
  refusals by name — `task-brief`, `task-files`, `task-base` (a task on a head base) — beside the closed nested keys.
  The pure leaf also exports `readsTask` (a record minted before the field reads `null`), `readsInsideEpoch` (moved
  from `held-session.mjs`), `claimedPaths`, `epochClaims` and `byteOrder`; it imports nothing from the ledger modules.
- **`dispatch open --checkpoint <oid> --task <brief>`.** Reads the brief at the git top-level through the no-follow
  reader, parses it with `task-brief`'s own parser and records its `Files:` paths in byte order. `--task` without
  `--checkpoint` refuses `task-base`; a brief the parser refuses keeps the parser's name; nothing is written on a
  refusal. A retry must record its origin's task. An open without `--task` on a ledger with no task record is unchanged.
- **Two refusals at append time (`tools/dispatch-store-read.mjs`, `tools/dispatch-store.mjs`).** Since the last
  commit, `files-overlap` refuses a task thread whose files overlap by path prefix an open task thread's or a folded
  thread's of another brief; `mixed-open` refuses an untasked open beside an open task thread, an untasked `code` open
  of backend `codex` after a task fold, and a task open beside an open untasked thread. Both are judged under the store
  lock against a HEAD read taken there, and the read audit never replays them, so moving HEAD back keeps the ledger
  readable. An open without `--task` on a ledger with no task record takes no extra git read.
- **One held session per task chain (`tools/held-session.mjs`).** The chain key is the brief; threads without a task
  keep the one commit-epoch chain. With a task `code` thread of backend `codex` in the epoch the judge reports `chains`
  and a per-thread `chainKey`, keeps `heldId`, `folds` and `open` on the untasked chain while `substitution` and
  `threads` span every chain; `review-state` prints `held sessions: <k> chain(s) — <label>: <id> (<n>) · …`,
  `commit-guard --check` inherits its refusal verbatim, and `procedures plan-execution` prints one fold run line or
  caveat per chain, a task chain's marked `(task <brief>)`. Without a task thread
  the report, the line and the fold lane are byte-identical to 14.0.0.
- **Copy.** The dispatch mode doc and the README name `--task` and both refusals; the review-state mode doc names the
  chain line; D10 stays a bar for every thread, the two refusals adding to it.
- **Tests.** Five new suites — `task-thread.test.mjs`, `dispatch.test/task.test.mjs`, `dispatch.test/task-overlap.test.mjs`,
  `held-session-chain.test.mjs`, `review-state-task-chain.test.mjs` — and the record and tarball pins (313 files).

## 14.0.0 — the placed executor's body is derived from `docs/ai/vehicles.json`: the agents writer and a new eighth config ensure, `executor`, re-derive it instead of preserving a hand edit, the readiness survey reports an unreadable setting as an unusable vehicle, and the advisor reads the posture (AD-143)

**MAJOR: the never-clobber rule for the placed executor is withdrawn.** Until 13.3.0 the agents writer reported a
`.claude/agents/executor.md` whose bytes differed from the bundle as `customized — preserved` and never touched it;
from 14.0.0 its body is DERIVED from the executor section of `docs/ai/vehicles.json`, and a differing file is
REWRITTEN — by `cheap-agents --apply` and by the consent-free configs step of every upgrade run. A model you set by
editing the placed file is replaced; set it in `docs/ai/vehicles.json` instead (`model`, `effort`, `fallback`), and
every later upgrade keeps it. No migration file is owed and the lineage stamp does not move. Every other vehicle —
the four read-only ones and the derived review lenses — keeps `customized — preserved`. Story S2 of the epic
`EXECUTOR-VEHICLE-PINS-ONE-MODEL-AND-DIES-ON-ITS-QUOTA`; the contract is `docs/ai/specs/kit/executor-vehicle.md`
(live, revision 1, S1–S7 bound).

- **The derived body (`tools/cheap-agents-read.mjs`, 268 lines).** `readExecutorPosture(cwd, deps)` resolves the
  setting through the never-throwing reader into `{ posture, reason }`; `executorVehicleSpec`, `deriveExecutorBody`
  and `executorTemplate` build the body as the bundled `references/agents/executor.md` with exactly its `model:` and
  `effort:` lines replaced — the same `deriveLensTemplate` substitution the review lenses use, never a second copy.
  With the setting absent the derived body IS the bundled bytes; `fallback` never appears in a placed file.
- **The readiness survey reads the setting.** `surveyExecutorVehicle` runs the `.claude` and `.claude/agents` STOPs,
  then the setting, then the bytes: `placed` now means bytes equal to the DERIVED body, and an unreadable
  `docs/ai/vehicles.json` answers `unusable` with the reader's reason and `rel` naming that file — never `missing`,
  `customized` or a healthy default, so `status`, the advisor and the recipe resolver name the file to fix.
- **The agents writer (`tools/cheap-agents.mjs`, 278 lines).** A differing executor takes the new action
  `re-derive`: `--apply` replaces it through the shared contained atomic write (a temp sibling and a rename, so a
  hard-linked file elsewhere is never written through) and reports `re-derived — a hand edit was replaced; set the
  model in docs/ai/vehicles.json`; the preview says `would re-derive`. An unreadable setting STOPs the whole run by the
  new code `CHEAP_AGENTS_VEHICLES`, exit 1, nothing placed, in a dry-run and an apply alike. The report gains one line,
  `executor posture: model=… effort=… fallback=… (source: file|default)`.
- **The eighth config ensure, `executor`, fifth in the fixed order after `vehicles` (`tools/ensure-executor.mjs`, new,
  87 lines).** Composed into the op table by `tools/ensure-configs.mjs`, which now runs and documents eight. It never
  places the vehicle: no entry at the path is `not-placed` (checked BEFORE the setting is read, so a project without a
  placed executor is never failed by a broken setting); bytes equal to the derived body are `already-current`;
  differing bytes are `re-derived` through the contained atomic write, `would-re-derive` under `--dry-run`. A failure
  opens with one cause: `wrong-node-kind` (a symlinked or non-directory ancestor, a non-regular node at the path), the
  NEW `vehicle-settings-unreadable`, `bundle-unreadable` or `write-refused`; any other lstat or read error reaches the
  catch-all `unexpected-error`, and the write is the last step. `tools/ensure-vocabulary.mjs` gains the op, the
  `re-derived` / `would-re-derive` pair, `not-placed` and the cause; `tools/upgrade-runlist.mjs`'s copy of the relayed
  tokens gains `re-derived` and `not-placed`.
- **The advisor (`tools/recommendations.mjs`).** The `agents` offer reads the posture and is a stated skip with the
  reader's reason on an unreadable setting; the `executor-vehicle` item's `HAND-APPLY:` precondition names the setting
  and each writer refusal the advisor observes.
- **The docs.** `references/modes/upgrade.md` counts eight ensures and relays the tokens and cause;
  `references/modes/agents.md`, `bootstrap.md`, `recommendations.md` and the README's agents row name the executor
  exception; the seed `references/templates/vehicles.json` says the placed body follows the setting and `fallback`
  names the model of the one retry (a present settings file keeps its earlier note, create-only).
- **Tests.** Two new suites, `tools/cheap-agents-executor.test.mjs` (S1–S4) and `tools/ensure-executor.test.mjs` (S5,
  one case per state-table cell); `ensure-configs.test.mjs` pins eight ops with `executor` fifth (S6);
  `package-content.test.mjs` names `tools/ensure-executor.mjs` and pins 312 packed files.

## 13.3.0 — the executor vehicle's model becomes a project setting: `vehicle-settings.mjs` reads `docs/ai/vehicles.json` through two readers over one three-state table and resolves it to one posture, the seed `vehicles.json` ships, and the config ensure gains a seventh op, `vehicles`, fourth in the fixed order (AD-142)

**MINOR: one new tool, one new seed template, one new ensure op; no existing verb, token, cause or order of the six
prior ops moves.** The placed executor vehicle carried one model hard-wired in the bundled template — a project that
wanted another edited the placed file, which the placer then reported as a customization it never refreshed, and
when that model's quota ran out the slice died with it. This release ships the setting and its readers (story S1 of
the epic `EXECUTOR-VEHICLE-PINS-ONE-MODEL-AND-DIES-ON-ITS-QUOTA`); deriving the placed body from it and retrying a
refused slice on the fallback are the epic's second story. The contract is `docs/ai/specs/kit/vehicle-settings.md`
(live, revision 1, S1–S5 bound).

- **`tools/vehicle-settings.mjs` (127 lines, imports only `node:fs` and `node:path`).** The setting is ONE
  strict-JSON file, `docs/ai/vehicles.json`, beside `orchestration.json` and `autonomy.json` — never a key of
  `orchestration.json`. Its shape is closed: an optional `_README` string, then exactly one `executor` section of
  exactly three non-empty bare-token string keys `model`, `effort` and `fallback` (`fallback` differing from `model`,
  since an equal fallback retries into the same quota); every other form is MALFORMED, the reason naming the rel
  path and the offending key or value. `readVehicles(cwd, readFile, lstat)` probes with lstat FIRST and never throws:
  ENOENT alone answers `{ state: 'absent' }`; a directory, a symlink dangling or not, any other node kind, a
  permission or read error, a parse error and a malformed body answer `{ state: 'unreadable', reason }` — the door
  the read-only surfaces walk through; a well-formed regular file answers `{ state: 'present', settings }`.
  `loadVehicles` is the same table with `unreadable` raised as the module-local `fail(1, reason)` (the
  orchestration-config idiom, defined locally as every sibling reader does, so the module stays a leaf the read-only
  surfaces can import). `resolveExecutor(answer)` is pure and answers `{ posture, reason }`: `present` the file's
  three values with `source: 'file'`; `absent` the ONE frozen `EXECUTOR_DEFAULTS` — `model: 'opus'`, `effort: 'high'`,
  `fallback: 'sonnet'` — with `source: 'default'`; `unreadable` a `null` posture and the reader's reason, so a broken
  file is never mistaken for a healthy default. Exactly six exports: `VEHICLES_REL`, `EXECUTOR_DEFAULTS`,
  `validateVehicles`, `readVehicles`, `loadVehicles`, `resolveExecutor`; no side effects on import.
- **`references/templates/vehicles.json` (new).** The seed: a `_README` sentence, then `executor` at the three
  defaults; the suite pins its parsed `executor` equal to `EXECUTOR_DEFAULTS`, so no second hand-copy exists.
- **The seventh config ensure, `vehicles`, fourth in the fixed order after `autonomy`.** `ENSURE_OPS` in
  `tools/ensure-vocabulary.mjs` reads `orchestration, gates, autonomy, vehicles, scripts, specs, index`;
  `ensureVehicles` in `tools/ensure-ops.mjs` rides the existing `seedFromTemplate` door — create-only from the
  bundled template, a present file preserved byte for byte and never read (a malformed present file is preserved,
  not repaired: the readers are what name it), `wrong-node-kind` loud, `would-seed` under `--dry-run`, the outcome
  tokens the seed family already had. `tools/ensure-configs.mjs` composes the table as before and says seven; the
  op counts and banner ordinals inside `ensure-ops.mjs` were removed rather than renumbered, so the order lives in
  `ENSURE_OPS` alone.
- **The mode docs count what runs.** `references/modes/upgrade.md`'s `configs` step performs all seven ensures and
  names the vehicles declaration after the autonomy declaration with the shared `seeded` / `already-present` tokens
  (both report clauses say seven); `references/modes/bootstrap.md` step 6 names the fourth seeded strict-JSON
  config, `docs/ai/vehicles.json`, which the template loop now deploys on a fresh kit-path deployment. A deployment
  on the memory package's own templates gets the file at its first upgrade run's ensure.
- **Tests.** `tools/vehicle-settings.test.mjs` (315 lines): one case per scenario S1–S5, the module and the ensure op
  imported dynamically with throwing fallbacks so the suite loaded red on the tree before either existed; S3 walks
  the whole malformed-form table, S4 six node kinds and IO errors with the lstat/readFile call order recorded, S5
  the ensure's six outcomes plus the registry and the order. `ensure-configs.test.mjs`'s three outcome sequences
  carry `vehicles: seeded` fourth; `composed-lines-ux.test.mjs`'s slot count reads `ENSURE_OPS.length`; the shipped
  tarball pin is 311 (309 + the tool + the seed).
- **How it was built.** The story ran on the task tier as the pilot's measurement: ten ledger rows became ten
  briefed tasks on wave `p1` — an author dispatch wrote each `TASK-` brief (kit-stamped against a fresh checkpoint),
  an execute dispatch landed it — twenty codex-exec threads on one held session, every one folded first pass; the
  diff council's findings were folded before the release; the plan council took six rounds. Figures:
  `docs/ai/history/pilot-measure-2026-09-13.md`.

## 13.2.0 — the task tier lands: `checkpoint.mjs` mints, orders, verifies and prunes tree snapshots of a plan's sequence, `checkpoint-restore.mjs` restores one in three proven steps, `task-brief.mjs` stamps and checks a brief against the newest checkpoint, and `TASK-` is a scratch name (AD-141)

**MINOR: three new tools and one added arm of the scratch-name predicate; no existing verb, record, transition or
metric moves.** Since 13.1.0 the delegation ledger could measure a thread against a `checkpoint` base — a tree the
orchestrator had to compute by hand. Now the kit mints it, keeps it in a sequence, restores to it and binds the
task's brief to it. The contract is `docs/ai/specs/kit/checkpoint/index.md` with its parts `restore.md` and
`task-brief.md` (live, revision 2, S1–S10 bound).

- **`tools/checkpoint.mjs` (146 lines).** `mint --plan docs/plans/<stem>.md` writes ONE tree over the snapshot
  scope of 13.1.0 (`snapshotScope`, the newest checkpoint as the base tree) through its own temporary index — a
  forced add of every present regular file or symlink, one `write-tree`, the index removed before every return —
  so `docs/ai/` deliverables are in the snapshot and the brief under `docs/plans/` never is; an absent leaf and a
  directory at a former file leaf are deletions; a present non-regular path refuses by name and writes nothing;
  the real index, the work tree and every other ref are untouched. The plan must be a readable regular file that is
  a DIRECT child of `docs/plans/`, not a scratch name, with a stem `git check-ref-format` admits, else `stem`. The
  ref of checkpoint `n` is `refs/agent-workflow/checkpoints/<stem>/<n>` and points at the TREE (reachable across
  `gc`, never a branch, a fetch or a push); numbers run contiguously from 0; a mint whose tree equals the newest
  ref's writes nothing and prints the newest's line; the line is `checkpoint <stem>/<n> <oid>`. `newest --plan`
  prints the greatest or refuses `no-checkpoint`; `verify <oid>` recomputes with the target as base and prints
  CLEAN (exit 0) or DIRTY (exit 1) with both oids, a lost snapshot path counted as dirt; `prune --plan` deletes the
  plan's refs (an empty sequence exits 0) and refuses `open-thread`, deleting nothing, while any delegation-ledger
  thread whose dispatch base is one of those trees is OPEN — judged by base oid alone, so another sequence's thread
  holds the ref exactly when the two share the tree, and an unfolded success return still holds it; a malformed
  ledger refuses. A non-tree id refuses through 13.1.0's `resolveTreeObject` wording. Exactly three exit codes:
  0 accept or CLEAN, 1 refuse or DIRTY, 2 usage; `main(argv, deps)` returns and never exits; git runs through the
  same guarded runner discipline as the 13.1.0 leaf (a thrown runner is a failed spawn).
- **`tools/checkpoint-core.mjs` (118 lines).** The git seam the two halves share — the guarded runner, the
  repository resolution, the sequence-ref reader (a listing line that is not `<ref> <oid>` refuses `sequence`),
  the temporary-index discipline, the scope lstat and the snapshot write — so `checkpoint.mjs` and
  `checkpoint-restore.mjs` both import the leaf; `checkpoint.mjs` still imports the restore module, which no longer
  imports `checkpoint.mjs`. The pair had imported each other;
  the tools graph's acyclic pin (`read-graph-purity`) caught it at the release gate, after the council.
- **`tools/checkpoint-restore.mjs` (126 lines) and the `restore <oid>` verb.** Whole-tree over the snapshot scope,
  ORDERED, idempotent and proven. Refused BEFORE the first write on exactly five states: a non-tree target;
  `target-scope` — a target leaf outside the domain (an excluded path such as `docs/plans/x`), under a `.git`
  segment, with a gitlink mode, or a tree no sequence ref carries; `ledger` — an unreadable or malformed ledger
  (an absent one holds no thread); `open-thread` — an OPEN thread whose base oid is in the HELD SET, the target
  plus every tree of every sequence carrying it (a disjoint sequence and a head base proceed); `type-conflict` — a
  directory (empty or not) where the target holds a blob or a symlink, or a file or symlink at a parent segment
  where the target needs a directory. Then MATERIALIZE (`read-tree` + `checkout-index -a -f` under a temporary
  index: a blob lands as a file, a symlink entry as a symlink), EXTRAS (every domain path the target does not hold
  is unlinked at its own lstat-ed leaf, never through a link; a parent emptied by that deletion is removed, never
  the repository top, never a directory that still holds anything), PROOF (the scope tree recomputed as `verify`
  computes it; equal → `checkpoint restore <oid> proof <oid>`, exit 0; unequal → exit 1 naming both oids, never a
  restore claimed). Each step is a pure function of the target and the tree, so a re-run after an interruption at
  any step converges; a restored ignore file that UNCOVERS a path the first domain did not hold surfaces as a
  proof mismatch; re-running the restore converges. The real index is never a domain nor written (a staged change survives; the work tree under it is the
  snapshot's); `docs/plans/`, the three settings files, the footprint and `node_modules` are never read, written or
  deleted; earlier checkpoints stay; a restore to an older checkpoint is legal and undoes every task after it.
- **`tools/task-brief.mjs` (270 lines).** A brief is `docs/plans/TASK-<stem>-T<n>.md`, its execute attempt's
  dispatch file `TASK-<stem>-T<n>-a<attempt>.md` beside it — both scratch, both outside the scope. The grammar is
  closed: `# Task: <name>`, the story line byte-equal to the plan's, `## Slice` (`Plan:`, `Row:`, `Grouping:`,
  `Files:` of `- <path> :: <tag>`), `## Reads`, `## Acceptance` (`- <command> :: <expected>`), `## Negative cases`,
  `## Budget` (`- <path> :: <max lines>`, one per file), at most one `aw-task-binding` block. Exactly seven states
  refuse `shape`; a tag outside test/impl/pin, a `Grouping:` not equal to the present tags in that order, or the
  pin rule broken (exactly one pin line naming the package-content path on that row, none elsewhere) refuse
  `grouping`; a `Row:` naming no row, an impl path that is not the row's path or a sweep expansion (the anchor is
  never a ground), or a test path not co-located refuse `row`; the story line absent or unequal refuses `story`.
  `stamp <brief>` judges the grammar, then writes the ONE block `{ schema: 1, plan: { path, sha256 }, reads: [{
  path, sha256 }], checkpoint: <newest tree oid>, head: <commit oid> }` over zero or one existing block and prints
  `task-brief digest sha256:<hex>` of the whole stamped file; a plan or read that is not a readable regular file
  inside the repository refuses `reads` (the descriptor-bound no-follow door), an empty sequence `no-checkpoint`,
  an unresolvable HEAD `head`. `check <brief> [--dispatch <file>]` recomputes everything and refuses each stale
  state by one name: `binding`, `no-checkpoint`, `reads`, `binding-plan`, `binding-read`, `binding-checkpoint`,
  `checkpoint-stale` (the tree DIRTY against the bound checkpoint — mint again, stamp again), `binding-head`, and
  with `--dispatch` `dispatch-inputs` when the attempt's `aw-dispatch-contract` header does not carry the brief
  path and the current digest literal. Checkpoint facts are read through `checkpoint.mjs`'s own exports.
- **`tools/plan-files.mjs`.** `TASK-` joins `isScratchPlanName`, so a brief or a dispatch file is never an
  in-flight plan and neither `plan-shape --in-flight` nor `review-state` judges it; the review-state mode document
  and header name the prefix.
- **Tarball 305 → 309.** The four modules are pinned by name. Suites: `tools/checkpoint.test/mint.test.mjs`
  (50), `tools/checkpoint.test/restore.test.mjs` (42), `tools/task-brief.test.mjs` (69), `tools/plan-files.test.mjs`
  (2): every case of the first session written before the code existed and red, the three cases of the diff
  review's fold red on the pre-fold code, then green; the release gate's coverage checker named the uncovered
  sites and five cases closed them (each CLI run as a process, the malformed listing for both verbs, the
  non-numeric suffix) — 311 of 311 across the seven files the story touches.
- **Stated limits.** A present non-regular scope path refuses the restore at the proof step, after the writes; the
  extras of a restore are judged under the ignore rules the tree carries BEFORE step (1), so a restored ignore file
  that RE-COVERS a path (the task had un-ignored a build directory the snapshot never held) deletes that path as an
  extra with a matching proof — a task that edits an ignore file is restored under the rules it left behind; a
  retry of a terminal failure opens on the same base BEFORE Cleanup's prune, because after the prune no sequence
  ref carries the base and the restore the retry needs refuses `target-scope` (the tree object itself is not
  deleted, only unreachable by name); the precondition of a restore is no concurrent in-scope writer — a parallel session's `docs/ai/` write
  during the task is restored away with a matching proof, so holding it is the orchestrator's; the process-group
  stop of a running wrapper stays the bridge's contract, the kit's door is the OPEN-thread refusal; no parallel
  tasks over one plan and no satellite worktrees; the `task` and `epic` rows of the activity table are story S7's.

## 13.1.0 — the delegation ledger learns a base: a dispatch records `head` or `checkpoint`, every measurement of a checkpoint thread is base-relative over the snapshot scope, and a checkpoint thread holds the delegate's session (AD-140)

**MINOR: one optional key on the dispatch record, one new flag on `open`, one new IO leaf; every record minted
before the field reads as today, every head-base thread measures as today, byte for byte.** Until now every
ledger measurement was HEAD-relative, so the second task of a story — opened over the first task's uncommitted
diff — recorded a DIRTY baseline and a `dirty-baseline` return, and the metric could not attribute its bytes
(measured on this very story: fifteen of its seventeen returns). The epic's task tier keeps a checkpoint snapshot per
task; the ledger can now measure against one. The contract is `docs/ai/specs/kit/dispatch-baseline/index.md` with
its part `scope.md` (live, revision 1, S1–S6 bound) beside `held-session.md` revision 3 (S8–S9 bound).

- **The record carries its base; the schema stays 1.** A `dispatch` record carries `baseline: { kind, treeOid }` —
  `head` with `null`, or `checkpoint` with a git object id of exactly 40 or 64 lowercase hex characters; an
  unknown kind, a malformed id, a head with an id and a checkpoint without one each refuse by name over the nested
  closed-key rule (`validateBaseline`). `baseline` is the ONE optional key of the dispatch kind (`OPTIONAL_FIELDS`):
  a record without it reads as head through the one reader `readsBaseline(dispatch)`, an unknown extra key still
  refuses, and the writer always mints the key. `BASELINE_KINDS`, `HEAD_BASELINE`, `isTreeOid` are exported.
- **`tools/dispatch-baseline.mjs`, the IO leaf (172 lines).** `snapshotScope` states the scope positively and
  index-independently: every work-tree path not ignored by git's standard excludes, judged under an EMPTY temporary
  index so the real index never decides membership, plus every present `KIT_OWN_PATHS` entry, plus every path HEAD's
  tree or the base tree names, minus `docs/plans/`, the three settings files, every `KNOWN_FOOTPRINT` pattern and
  `node_modules`; the comparison domain is the scope alone — an excluded base path is never touched and stays at
  its base bytes, a scope path the base holds and the tree lost is measured as a deletion. The walk that materialises
  the scope is a state table over the lstat class and base membership: absent → removed; a regular file or a
  symlink → present; a never-committable class at a base path → refuse; elsewhere → skip; a directory at a base
  path → removed (the file is gone, its own not-ignored children are scope paths of their own, its excluded
  children never enter the index); elsewhere → skip; and a present path in an ancestor/descendant relation with an
  excluded base path makes the measurement undecidable before the index is touched — git's own directory/file
  conflict would otherwise drop the excluded entry into the payload. `computeBasePayload` delegates to
  `core-evidence.mjs` byte for byte under `head` and, under `checkpoint`, reads the base tree into its OWN temporary
  index, forces the live scope in and answers ONE `git diff --cached <treeOid>`, the index directory removed before
  every return; `computeBaseFingerprint` is the sha256 of that payload; `isCleanAgainstBase` delegates to
  `isTreeClean` under a head base and under a checkpoint base is "the payload is empty"; `runBaseDiff` serves the
  producer's walks; `resolveTreeObject` is the type proof (a commit, a blob, a tag
  and an unknown id refuse by name). A thrown runner, a failed git read, an unreadable path, an uncreatable index,
  a non-tree base and the undecidable conflict each answer null — never clean. `core-evidence.mjs`, the review
  wrappers and their bash twins are untouched (`review-fingerprint-parity` green unchanged).
- **The producer and the store read the base, never a flag.** `enumerateReturnedObjects` and `computeReturnedDiff`
  take `io.base`: a head base walks exactly as today; a checkpoint base walks ONE layer over the base→live diff
  (the base blob as pre-image, the forced-add blob as post-image, the binary markers from a numstat over the same
  base→live diff, no untracked section), and both checkpoint walks force `--ignore-submodules=none` exactly as the
  checkpoint payload does.
  `uncommittedStateFingerprint(cwd, fsx, base)` routes by base. The preflight refuses a retry whose base differs in
  either field from its origin's, both read through `readsBaseline` (a pre-field origin admits its head retry).
- **`open --checkpoint <oid>`; `return` and `fold` read the base from the record.** The grammar first, then the
  tree-type proof, nothing written on a refusal; the clean probe, `preTreeDigest`, the return's bracketing
  fingerprint and diff, the fold's fingerprint and enumeration are all base-relative, so no half-routed pair drifts.
  The CLEAN line of a checkpoint open names the base; the DIRTY wording is unchanged. `baselineClean` keeps its
  name and now means clean against the recorded base: two cycles on one tree with no commit are both CLEAN and both
  metric-eligible, and a head-based open on the same dirty tree is still DIRTY.
- **A checkpoint base is never a fresh start for the held session (`held-session` revision 3).** A `code` dispatch
  on a checkpoint base expects HELD exactly as `baselineClean:false` does; its substitution is resolved by ONE record,
  the thread's own ledger `degrade`, which also withdraws the expectation (HELD is cleared, the next fold establishes
  it — retryCap 0 with a dead session heals in one step; the report's "held session: none" reason names both
  states); a terminal return records no substitution; no evidence-store degrade is consulted for a checkpoint thread
  at either site (its fingerprint is HEAD-relative, the return's is base-relative). The judge's verdict is per thread
  (`threadVerdict`, `baseKind`, `substituted`), so the `fold` VERB refuses a substituted checkpoint `code` thread by
  its own verdict — judged over the SAME inputs `review-state` gives the judge, the execute-degrade records through
  `review-state`'s exported reader — naming the held session the thread was opened against and the ledger degrade as
  the recovery, and fails closed on an error epoch or an unreadable ledger; `review-state`'s recovery hint names the
  ledger degrade, then a retry or a new thread.
- **Stated where they bite.** `DISPATCH_CONTRACT` carries the base clause and `references/modes/dispatch.md` carries it
  verbatim (doc-parity); the header, HELP and the mode doc's Invariants name TWO git-write exceptions (handoff-return's
  write-tree; the checkpoint measurement's own temporary index and forced-add blobs — never a ref, never the real
  index); every head-only premise — "staging moves the tree", the frozen payload's residuals, the concealing-tree
  guard's digest-blindness rationale in the fold's comment, HELP and mode doc, and the same guard's claim that a
  deleted skip-worktree file is invisible to every probe (its comment, its refusal message, HELP and the mode doc) —
  is qualified to a head base; `review-state`'s header (the single home of its exit contract), `review-state.md` and
  `core-evidence.md` qualify the accepted-replacement escape to a head base and state that a checkpoint substitution
  closes only by its ledger degrade (the HELP's restatement of that rule is subtracted); the producer's payload
  comments and the return guard's rationale name the base they hold for, the producer's own prohibition on forcing
  the submodule domain is SUBTRACTED where its walks now force it, and the non-UTF-8 symlink-target and binary
  content-blind refusals name the head payload their reason is about and state that they hold under either base —
  BOTH say outright that they refuse CONSERVATIVELY, each reason holding for an UNTRACKED object alone, since a
  tracked binary's diff carries its blob ids and a tracked link's target rides the diff body raw; the content-blind
  refusal's own envelope says the same rather than generalising one kind's blindness over the class, and the two
  assertions that pinned its old opening were realigned to the new one.
  Tarball pin 304 → 305; the publish workflow's kit test line and `ci.yml`'s unit-test step both gain
  `tools/*.test/*.test.mjs` — **nineteen** suites live in the kit's `tools/*.test/` subdirectories, and neither workflow
  reached ANY of them: the two this story adds and seventeen that four earlier stories left running only in the local
  gate matrix, which has always used the recursive glob. Recorded sizes raised by six writes carrying the plan's and
  the folds' reasons, then TIGHTENED by a seventh as the review rounds subtracted prose and raised again by an
  eighth where a refusal had to say what it conservatively covers (`dispatch.mjs` 1883 lines,
  its contract line 1597 bytes; `exec-producer.mjs` 503; `review-state.mjs` 918; `test/package-content.test.mjs` 799;
  the record pair of the dispatch grammar; the kit aggregate); four spec-coverage debts paid (107 → 103).
- **Recorded debt.** Eight queue rows on this change, beside one PRACTICE row its later rounds motivated (one
  rationale gets one home, so a sentence cannot drift on five surfaces at once). Five on the shipped code: the leaf hands the whole domain to `git add -f` on
  argv (a Windows argument-length limit; `--pathspec-from-file` is the fix); the scope's set arithmetic is
  exact-string, so a `core.ignorecase` index can fold a live path onto an excluded base entry; three guards — the
  concealing-tree probe, the non-UTF-8 symlink-target refusal and the binary arm of the content-blind refusal —
  refuse a checkpoint thread for a blindness its payload does not have (one row); the fold's error-epoch arm is
  unreachable through real git; the binary and non-UTF-8-symlink refusals are wider than their own reasons, since a
  TRACKED binary's diff carries both blob ids and a TRACKED link's target rides the diff raw, while the reasons hold
  only for an untracked one (one row). Two from the execution itself: a delegate's brief must pre-authorise the fixture
  edits its change implies, and a drift guard must hold the publish workflow's test globs to the tree. One on
  ADJACENT modules the review reached but this change does not touch: `core-evidence.mjs` and `commit-guard.mjs`
  still name a submodule-ignore setting as staged content the payload cannot see, which the payload's own flags
  closed. Three STATED
  LIMITS of the contract itself, not rows: the checkpoint enumeration inherits the unborn-branch refusal, the frozen
  payload keeps its unframed/no-mode residuals, and the concealing-tree probe reads the real index by design under
  both bases.

## 13.0.0 — a plan proves its own ground: `plan-shape` judges a plan's rows against its epic story's claims in both arms and `--in-flight`, the claim relation lives in one leaf, and the containment rule is one positive predicate (AD-139)

**MAJOR: the containment rule refuses a row or anchor path spelling 12.4.0 accepted — a trailing or doubled slash, a
`.` segment — so a consumer's declared `--in-flight` gate can turn red with no edit of theirs (the refusal names the
row and the rule; no migration note, as for every kit MAJOR since 4.0.0 — the class AD-117 and AD-133 called MAJOR),
and the story relation joins the structural set, so a consumer already on the 12.4.0 epic tier can go red the same
way with no edit of theirs (each code's reach is stated in the bullets below); three new shipped leaves, one new
structural rule set, no deployed gate line's TEXT changes.** The epic
tier (12.4.0) gave a story a ledger of claims; the bar "a plan stays inside its story's claims" lived in prose, and
the last bar this epic wrote down drifted inside a day. The rung is now a tool, enforced where a dispatch is spent: `--in-flight` is already the gate
this family runs before every dispatch. The contract is `docs/ai/specs/kit/plan-shape-ownership.md` (live, revision 1,
S1–S11 bound) beside `plan-review-loop` revision 9.

- **The story line.** A plan carrying an epic story names it with exactly one line `Story: S<N> of <ID>` inside
  `## Goal and boundary`, `<ID>` the epic's file stem under `docs/ai/epics/`. Two lines refuse `story-line`; an
  unknown epic or story id refuses `story-unknown` by name; a landed epic refuses `story-epic-landed`. Zero lines is
  a storyless plan and stays legal — judged as today plus the collision half. The plan's own story is looked up in
  the full record list, landed rows included; its `state:` is never read.
- **ONE relation, in the STRUCTURAL set.** Over every concrete row path after glob expansion, against every
  not-landed story of every open epic minus the plan's own: an `owns` overlap refuses `story-owns`; a `shared`
  overlap inside the plan's own epic refuses `story-shared` unless a transitive `depends-on` edge orders the two
  in either direction; a storyless plan against a `shared` claim refuses the same way (name the story); a
  cross-epic `shared` overlap is not judged (the epic tier prints it). For a storied plan, an in-scope row path —
  the declared source-size practice's roots, extensions and exclusions — that no own claim covers refuses
  `story-scope`; the package-content pin path is covered by the shipped `create` or `delete` row it pins and is
  never claimed by a story. `checkPlan`, `verifyPlan` and `checkPlanStructure` all carry it, so `--check`,
  `--verify` and `--check --in-flight` agree.
- **Facts.** `openRepo` reads `docs/ai/epics/` once per run through the epic sweep's own no-follow door, and
  `buildFacts` hands the judge `stories` (one record per valid story row of every open epic: `{ path, id, line, state, claims,
  reachable }`), `landedEpics` (the file stems the sweep read as landed) and `storeRefusal`. Only ENOENT reads as
  an absent store; a symlinked root, a regular file, ENOTDIR, any other error, a failed read, an unreadable `.md`
  entry, a frontmatter the header reader refuses, an open epic the shape check refuses or a state outside the
  closed set refuse EVERY judged plan `story-store`. A facts object with no `stories` field (the bare callers)
  leaves the relation unjudged.
- **The pin exemption (`plan-review-loop` revision 9, S34).** Several `modify` rows whose OWN path is one
  package-content pin path may own it — the ONE exemption to `duplicate-path`: a single pin row owes nothing; with
  two or more, every one binds in ledger order the nearest untaken shipped `create` or `delete` row above it whose
  package pin is that path, and a row that finds none refuses `pin-unbound`. A sweep expansion never rides it; the
  `before`/`after` totals count each concrete path once; a judge with no `pathFacts` admits repeated `modify` pin
  rows unjudged; a duplicate involving a `create` or `delete` still refuses.
- **Containment enumerated by proof.** A row or anchor path is admitted only when it has no backslash and every
  `/`-separated segment is non-empty and neither `.` nor `..` — one predicate instead of an exclusion list, after
  `./x` (plan review) and `x/` (diff review, confirmed live) each walked around a claim; a leading slash was
  already refused by 12.4.0's own predicate.
- **Three leaves, no cycle, no claim primitive written twice.** `tools/claim-relation.mjs` (`expandClaim`,
  `hasPathOverlap`, `findReachable`, `listStories`, `unique` — `plan-shape.mjs` re-exports `unique` so every import
  site stands), `tools/epic-store.mjs` (`EPICS_REL`, `readEpicEntries` — the epic CLI's door, unchanged — and
  `readEpicStore`, the facts half's no-follow probe), `tools/plan-shape-ownership.mjs` (`readStoryLine`,
  `checkStoryOwnership`, `PIN_FILE`, `PIN_VERBS`). `epic-shape-ledger.mjs` and `epic-shape-cli.mjs` keep their
  findings and counts byte for byte under their unchanged suites; the sweep result gains `landedEpics` beside
  `counts`. Tarball pin 301 → 304. Every touched shipped module stays under the 400-line cap (`plan-shape.mjs` 384);
  the kit's recorded aggregate rises by the three leaves and their suites, the reason recorded in the ratchet.
- **Recorded debt (queue).** `openRepo` walks the repository before the store probe, so an EACCES directory
  anywhere exits 2 before `story-store` can be named (refuse-direction, pre-existing); the robustness coverage
  table reads a filesystem errno as a process-launch outcome; a delegate read its own sandbox's spawn limit as a
  reason to stop a slice; a near-miss story line (`- Story: …`, the bullet marker the canon's own sentence sits
  under) reads as a storyless plan instead of refusing; the one-line read describer is written twice by the store
  extraction (`describeRead` in the epic CLI and in the store leaf); a storied plan whose only pin-path row ships
  no `create` or `delete` above it refuses `story-scope` with no repair inside the rule.

## 12.4.0 — the epic tier gets its checker: `epic-shape` judges a capped concept file by one altitude predicate and one claim relation, renders its review brief, folds the findings by the same predicate, and closes it by rewriting one byte range (AD-138)

**MINOR: one new tool, four verbs, four shipped modules; no deployed gate line changes its verdict.** The epic this
family works under was settled after a six-round design consult whose brief had no altitude bar, and the file drifted
within a day — a backticked hash in a state field, ground named in prose, an id paragraph above the first section. A
prose bar has been measured failing under load here, so the rung is a tool. The contract is
`docs/ai/specs/kit/epic-shape/` (index + `ledger.md` + `brief.md`, live, revision 1, S1–S16 bound).

- **`tools/epic-shape-cli.mjs --check <epic>`** reads `docs/ai/epics/<ID>.md` through the no-follow door — the id is
  the file stem — and refuses on: a frontmatter key set other than the substrate six plus `state: open | landed`,
  `maxLines` other than 60, a file over 60 lines, a title other than `# Epic: <title>`, any heading outside the seven
  sections in their order (Intent, Value, Non-goals, Acceptance, Specs, Stories ledger, Queue), a non-blank line
  above Intent, a `## Queue` line outside `Row <ID> in <bucket>`, a second or non-date `Result line:`, a
  `docs/plans/<name>.md` token other than the queue, and — the ALTITUDE BAR, one predicate over every body line
  outside the two claim fields — a code fence line, a backtick span or a path-with-line citation (`something.ext:123`,
  `dir/file:123`, backticked or bare); a mechanism written as plain prose passes, a stated residual, no word list.
  The story ledger is six ` | ` fields per row (`S<N>`, name, `depends-on:`, `owns:`, `shared:`, `state:`), ids
  contiguous from S1, at most 200 bytes counted OUTSIDE `owns:` and `shared:`; a claim is a repo-relative path in one
  canonical spelling (a closed byte set — no whitespace, backtick, parenthesis, wildcard, pipe, colon or hash — no
  `.`/`..` segment, no leading slash, an optional trailing slash as a directory prefix), never a file the checker
  opens; a co-located test path (`foo.test.mjs`, `foo.test/`) is covered by `foo.mjs`. ONE claim relation between
  distinct not-landed stories identified by (epic path, id): overlap is equality or a slash-boundary prefix;
  owns × owns refuses inside and across epics; a pair with a shared side needs a transitive `depends-on` edge inside
  one epic and is REPORTED (exit 0) across epics; the graph is closed and acyclic, a cycle named by its stories. The
  sibling sweep reads the DIRECT entries of the store into an entry list — a symlinked or unreadable `.md` refuses
  naming it, a `type: epic` file with a state outside `open | landed` refuses, an OPEN sibling is judged whole by
  the same shape check and a refusal names the file (unknown never reads as "owns nothing"), a LANDED sibling is
  its header only and contributes no story and no finding whatever its body holds, another type or a subdirectory
  is skipped and counted — and prints `epic-shape: sweep <root>: epics read <n>; entries skipped <n>`, the handed
  epic counted among the read.
- **`--review-brief <epic>`** prints, for an epic `--check` accepts and for no other file, a deterministic brief: the
  id and state, the guard verbatim ("Judge intent, value, boundaries, ownership and story order. A finding that names
  a mechanism, a file line or an implementation choice is below this tier's altitude and is NOT counted."), the
  seven sections, five questions one per line. The same render serves a design consult over a draft.
- **`--fold <findings-file>`** reads entries by its own reader (column-0 `-`, `*`, `<n>.` with indented and blank
  continuation), excises each entry's first citation (with its backticks only when the span is exactly the token),
  judges the remainder by the same predicate and prints three named lists with counts — kept, discarded with a
  reason each, lines outside entries; a zero-entry file refuses.
- **`--close <epic>`** runs the check, then four conditions — every story `landed <date>`, a result-line date, the
  header not already landed, the queue row not standing by parsed id or whole-token display title over
  `queue-audit`'s parser of `<root>/docs/plans/queue.md` read whole (absent or unparseable refuses) — and on accept
  rewrites ONLY the header `state` bytes through the one descriptor it read; a second hard link refuses without a
  write; an epic outside a `docs/ai/epics/` store refuses.
- **Grammar and exits.** `--help` alone, or exactly one verb and exactly one positional; a positional opening with
  `-`, a second verb, a repeated positional and an empty invocation are usage. Exit 0 accept · 1 refuse · 2 usage.
  Findings render as `epic-shape: <path>:<line>: <code>: <message>`. Nothing reads git.
- **Modules and suites.** `tools/epic-shape.mjs` (232 lines — `EPIC_SECTIONS`, `parseEpic`, `parseStoryRow`,
  `judgeAltitude`, `checkEpic`), `tools/epic-shape-ledger.mjs` (180 — `checkClaims`, `sweepSiblings`, `judgeClose`),
  `tools/epic-shape-brief.mjs` (75 — `BRIEF_GUARD`, `renderBrief`, `readEntries`, `foldFindings`),
  `tools/epic-shape-cli.mjs` (153 — argv and fs only, `main(argv, io)`); four suites under `tools/epic-shape.test/`
  bind S1–S16 with every changed line covered. The tarball gains the four modules by name (301 files, from 297).

Repo-only: this repo's own epic is rewritten to the contract inside its 60 lines (58) and its `--check` line is a
declared gate before `coverage-check`; the engine canon gains `## The epic` (engine 5.3.0).

## 12.3.0 — the purge archive is a tool: `queue-purge` snapshots a section's bytes and vouches for what leaves, and `queue-audit` exports the two surfaces it reads (AD-137)

**MINOR: one new tool, two verbs, and the sibling's revision 6; no deployed gate line changes its verdict.** The canon has
demanded a purge archive since the row grammar was written, as prose kept by hand — eight dated archives sat under
`docs/ai/history/` tied by no checked fact to the queue they came out of. The rung is now a tool, and the contract is
`docs/ai/specs/kit/queue-purge/` (live, revision 2, S1–S18 bound).

- **`tools/queue-purge-cli.mjs snapshot <queue> --section <heading> --archive <file>`** writes the section's
  heading line and range VERBATIM from the file's own bytes — every row, the preamble, the bucket headings — plus one
  index entry per row (archived line, class, key, the title's first 80 characters) under a header that records the
  date, the canonical section, the queue path, both byte lengths, the section sha256, the block sha256 (sealing every
  other header field and the whole body) and the row count. A block is FRAMED by its recorded lengths, never found by
  scanning backward; the archive grows by appended blocks, whole or not at all; a second snapshot of an unmoved
  section refuses; a keyless row is archived and marked, with the count on stderr. `--check` reads the archive whole,
  judges it intact, selects the last block for the section and refuses on exactly six causes — a key defect, not
  intact, not moved, an addition, an unauthorised absence, a keyless entry — collected, each naming its row or offset.
  The key of a row is its id and nothing else; a doubled id anywhere in the document refuses both verbs naming both
  lines. Exit 0 accept · 1 refuse · 2 usage; `--archive` and `--section` are both required, every option and
  positional at most once, `--help` only whole, an archive that resolves to the queue (path, symlink or hard link)
  is usage, and the eight hand-written dated archives are foreign grammar (exit 2 naming line 1). Neither verb reads
  a cap or judges a length or a name; the queue is byte-identical after both. Three modules under the 400-line cap —
  `queue-purge-archive.mjs` (the grammar, the digests, the append-whole writer), `queue-purge.mjs` (the two verbs
  over ONE document-wide parse), `queue-purge-cli.mjs` — and four suites under `tools/queue-purge.test/`.
- **`queue-audit` revision 6 (`docs/ai/specs/kit/queue-audit/`, now a folder: index + `argv.md`).**
  `authorisesRemoval(klass)` is exported from the row leaf — true for `terminal` and `record` only, false for every
  other value, an unknown class included — and `checkQueue`'s still-listed refusal reads it, as the purge check does
  over the class an archive block froze: two callers, one list. `auditQueue(text, { range })` — exclusive with
  `section` — keeps the rows, counts, total and the unread-item refusal DOCUMENT-WIDE and adds
  `range: { headingLine, from, to }` in file lines (half-open, an empty section included); a `section` call is
  byte-identical to before, so a deployed gate line keeps its verdict. Scenarios S21 and S22 bind in
  `queue-audit.test/check-queue.test.mjs`.
- **The tarball** gains the three modules by name (297 files, from 294); the suites stay out of it.

Repo-only, the tool's first live run: this repo's `## Pending / backlog` went from 257 rows / 7020 lines to 256 / 1717
in the order the spec names — 8 doubled ids renamed, 120 keyless rows keyed, 8 ambiguous rows settled with no line
added or deleted, one snapshot (257 rows, 655095 section bytes, no keyless note), five trim slices by bucket with
every id byte-identical and one terminal row deleted, `--check` accepting at 256 rows; eight rows this release's own
review filed after the check took the count to 264, so the gate line reads `--max-rows 264 --max-row-lines 10` under
a one-sentence title with no ratchet log.

## 12.2.0 — the bundled agy bridge defaults to Gemini 3.8 Flash (High) (AD-136; antigravity-cli-bridge 5.7.0)

**MINOR: a default moved, nothing was removed.** The kit bundles the agy bridge mirror, so the bridge's pin move rides
this release; no kit tool changed behaviour.

- **`Gemini 3.8 Flash (High)` is the bridge default for both roles** — `agy-run` and `agy-review` — and joins the review
  wrapper's frontier set. The string is what `agy models` on the installed CLI (1.1.28, probed 2026-09-09) prints; a model
  display string is matched exactly, so a stale default is a dispatch that refuses before it spends anything (AD-095).
  `Gemini 3.7 Flash (High)` stays in the frontier set: a host that pins it explicitly keeps an advisory-silent council
  review. Any model remains selectable through `AGY_MODEL`; the sub-frontier advisory is still a warning, never a gate.
- **The catalog tables gain the three 3.8 rows**, enumerated individually, in the skill, the model reference and the
  driving playbook; the wrapper's header inventory names the 3.8 family. No row is removed.
- **The posture render follows the pin.** The status line and the D5 posture footer read the bundled manifest, so they
  now print `agy model=Gemini 3.8 Flash (High)`; the posture-parity test pins the pair.

## 12.1.0 — a queue row carries a plain name a person can read, and `now` renders where the work stands from the evidence, never from the plan's own text (AD-134)

**MINOR: two additive surfaces, one series, one new refusal.** The name judge is advisory until a gate line opts in, and `now` is
a new read-only command beside `status`. The one behaviour a deployed `queue-audit --check` line can see change: a heading a row
swallows (an ATX line indented one to three spaces inside a row's body) now refuses with exit 2 and both one-keystroke corrections,
where the audit used to scope around it silently and misjudge the rows after it — a document the corpus never writes.

**The name judge (plan 1 of the series, landed repo-only in `da196b9`).** `tools/queue-row-name.mjs` cuts a row's display
title at the id the row PRESENTS as one and judges the rest as a sentence: three or more words, one of the first three carrying
a lower-case letter, a letter somewhere, never the id restated, never a run of the row's own status segments. `titleOf` returns
`{ text, name, id, judged, endLine }` from ONE parse and every `auditQueue` row now carries `name`, `id`, `nameFindings` and
`buckets` — the full line-numbered heading LINEAGE above the row, computed once inside the one parser.
`queue-audit-cli --check --require-names` is the opt-in that turns a name finding into exit 1; without it every finding is a
note and a gate line written before this release keeps its verdict byte for byte. A heading a row swallows — an ATX line
indented one to three spaces inside a row's body — is REFUSED with its line and both one-keystroke corrections, because the
document and the row scan read that line two ways and the corpus writes none. Two classifier defects fixed red-first: a live
marker counts at a segment head or wherever dated, and a record prefix owes an adjacent date at every segment head but the title's; `feedback-record`'s
row writer puts the claim sentence ahead of the id so the kit passes the gate it offers. Measured over this repo's queue: the
shipped judge reports findings on 165 of the 247 work-carrying rows of `## Pending / backlog` before the migration, and the migration moved no class cell.

**`now` (plan 2).** `/agent-workflow-kit now` — `node tools/now-cli.mjs --dir <project> [--format plain|ansi|json | --json]` —
renders four blocks: **NOW** (every plan `plansInFlight` returns, its derived phase, the current and the next step, the tree
fingerprint, the per-backend review verdict, the final receipt and the red-proof currency from `buildSummaryState`), **STEPS**
(the ledger rows of each plan, one status each), **QUEUE** (every work-carrying row of `docs/plans/queue.md` folded under the heading PATH it
carries, per-bucket per-class counts over all five classes, names never ids — an unnamed row prints `unnamed (line N)`; position is called priority
ONLY in a bucket whose path passes through `## Pending / backlog`, every other bucket is archive), **CAMPAIGN** (the source-size
practice's figures and config state; an absent opt-in config is a rendered state). The contract is `docs/ai/specs/kit/now.md`
(live, S1–S10 bound). Its red line: a status is a function of the row's (path, verb) pair and the evidence at that path — the
path fact, the changed set (ONE cached `diff --cached --name-only -z --no-renames`, both sides of a rename listed, then
`computeWorkingState`'s unstaged and untracked
sets, then the path fact; a path in both staged and unstaged is the named disagreement), and the exclusion fact (ONE cached
`check-ignore -z --stdin`) — and the row's prose moves none: a checked box or a terminal marker outside quotation is a CLAIM
printed beside the evidence-derived status wherever the two disagree. Four statuses, a closed set (`landed`, `in progress`, `pending`, `unjudged`); three
annotations (claim, over-budget anomaly, a red-proof bound to the row's path at the current base). A present, clean `modify`
row is `unjudged` and the render names WHICH fact is missing — `excluded from git here, no changed-set evidence` or `no
base-motion reader` — never `landed`. A sweep row (`dir/**`, `modify` only) is judged as a SET: present when its expansion on disk is non-empty, changed when
its pattern matches any path of a changed set (a deleted member included), excluded only when every member is. A git-dir
store the summary cannot trust (a malformed receipts or evidence line) withholds the tree line with the store's own cause
while every plan still renders; the final-run line names the receipt's verdict and gate count before its coverage token.
Every status line carries its evidence source. The command writes nothing in any state:
every git query it adds runs under `GIT_OPTIONAL_LOCKS=0`, and the suite proves a recursive content hash of `.git` identical
before and after a run. Exit 0 whenever anything rendered (a WITHHELD block with its cause included), 1 when nothing did (a
`--dir` that is not a git work tree), 2 for usage. Five modules — `now-status.mjs` (pure rules), `now-plan-facts.mjs`,
`now-facts.mjs` (the IO shell), `now-render.mjs`, `now-cli.mjs` — registered in the catalog (Inspect, read-only), `SKILL.md`,
`references/modes/now.md` and the README; the tarball pin counts 294. Stated residual: no reader in this family tells a
tracked, unmodified file a plan already rewrote from one it never touched, so STEPS is complete when the base-motion reader
lands; the write-nothing claim is proved dynamically, the structural read-graph proof waits on the core-evidence decomposition.

**Bundled codex bridge 3.8.0 — the pin moves to `gpt-6-astra` at effort `high` (AD-135).** Both wrappers pin the model
and the effort the maintainer chose; the quality-first guard stays a pin-integrity guard and now refuses `xhigh` exactly as it
refuses `low` — every shipped sentence that called the pin "the maximum effort" says "the pinned effort", in the wrappers,
the manifest `posture`, the bridge docs and the kit surfaces composed from the manifest (`recipes --status-line`,
`bridge-settings`, `procedures`). The Fast tier stays a consented per-host knob (AD-043); its copy carries the codex
catalog's own words for gpt-6-astra ("2x speed, increased usage", cache fetched 2026-09-05, no credit-rate figure stated)
and the sol-era figures (~1.5x speed, 2.5x credit rate, probed 2026-07-05) are retired from every reader. The tier caveat
still rides every render (`SPEND KNOB`). Version anchors: `capability.json`, `SKILL.md`, both `AW_BRIDGE_VERSION`
lines; the kit mirror is byte-equal to the canon. A host that arms `CODEX_SERVICE_TIER=priority` runs gpt-6-astra /
high / priority.

## 12.0.0 — the reader mirror refuses an open-list clause, the outgoing reader becomes a prior, the consult line names the second case and the lens walks around every check (AD-133)

**MAJOR by the AD-117 class.** `references/scripts/spec-schema.mjs` and its test are the memory 8.0.0 bodies
byte-identically — `spec-check` relays the new `open-list` rule unchanged, so a consumer store valid under the old canon
can refuse under this kit; the remedy is the closing clause, never a fourth case. `tools/script-priors.mjs` and
`FROZEN_PRIORS` gain the outgoing reader pair as `5.0.0`..`7.2.1` with its fixture bodies under
`test/fixtures/script-priors/5.0.0/`, so a deployed 5.0.0–7.2.1 reader classifies `prior`, never `custom`.

**The consult clause and the lens bullet.** `tools/procedures.mjs` `CONSULT_LINE` — two source literals joined into
ONE rendered line, each under the 1000-byte cap — renders inside the agy `--focus` payload "If this finding is the
second case against the same check, reply with the replacement invariant, not an added case."; the codex consult-brief
and the lens re-dispatch forms say "with the same payload"; `tools/procedures.test.mjs` pins the payload order for both
activities. `references/agents/review-lens.md` gains the "How to review" bullet **When the artifact is a plan, walk
around every check** (the S12 arm in `cheap-agents-derived.test.mjs`; the placed copy takes the same line on refresh).
`tools/spec-coverage.test/cli.test.mjs` characterizes the S6 exit partition (`--help` / `-h` as the sole argument, an
unreadable store, a stray `--reason` beside `--check`, the debt-write failure as an exception).

## 11.2.0 — a field report is triaged through a rendered procedure over a checked record (AD-132)

Three consumer field reports were triaged ad hoc — verify each claim on HEAD, record the verdict,
queue with a hand ratchet bump — with no record shape, no anchor check and nothing rendering the
steps. The answer is not a skill: a fourth activity, a record grammar a checker can refuse, and a
procedure the advisor renders. Contract: `docs/ai/specs/kit/feedback-triage.md` (live, S1–S15 bound).

**The fourth activity.** `ACTIVITIES` in `tools/carriers.mjs` gains `feedback-triage` with ONE slot,
`review`, and `policy: false` — a chore inside a session like `routine`; no `carrier` slot, no
autonomy block. `procedures feedback-triage` renders the engine's canon section verbatim (Record ·
Verify · Check · review {recipe} · Rows · Fold; Definition of Done: a checked record, its rows in the
queue, the ratchet moved by exactly the rows rendered). Every activity list names it (four mode docs name
it and `recommendations.md` carries the count, both READMEs, the engine SKILL and README, the methodology slot — the outgoing three-activity
fragment joins `KNOWN_PRIOR_METHODOLOGY_SLOT`); `set-recipe`, `recipes`, `status` and the registry
survey take the slot; the golden active-recipes line carries `feedback-triage.review = reviewed`
(computed default); the tarball pin counts 287.

**The record and its checker.** `docs/plans/FEEDBACK-<date>-<slug>.md` — scratch by the in-flight-plan
prefix — is one grammar, version 1: `# Feedback:` title, `Source:`, `Head: <object id>`, `## Claims`
and ONE pipe table (`#` · claim · backticked `path:line[-line]` anchors · `confirmed` / `corrected` /
`refuted` / `works-as-designed` · `queue <ROW-ID>` / `already-queued <ROW-ID>` / `declined: <reason>` /
`folded: <reason>`), optional `## Notes`. `tools/feedback-record.mjs` (the pure half: parse, judge,
render rows, render excerpts, the ratchet line — imports nothing) and `tools/feedback-record-cli.mjs`
(`--check <record>`, `--check <record> --excerpts <out>`, `--rows <record>`; `main(argv, deps)` never
exits). `--check` reads the record and every anchor no-follow and capped, realpath-contained under
the cwd, decodes fatally, compares `Head:` to `git rev-parse HEAD` under the git-location leaf with
`GIT_OPTIONAL_LOCKS=0`, then proves tracking POSITIVELY: each anchor's LEXICAL git-top-relative path
rides ONE `git status --porcelain -z` and ONE `git ls-files -v -z` as the pathspec `:(literal)<rel>`
— a rel the index does not list is `anchor-dirty` "not tracked at the stamped HEAD" (`.git/config`,
an untracked file, a path through a symlinked parent), a tag other than `H` is `anchor-dirty` behind
a concealing index bit, `H` with a status entry "differs", `H` and clean is proof. Every defect has
one name from a closed set (`title` · `source` · `head` · `table` · `row-cells` · `claim-id` ·
`anchor-grammar` · `anchor-path` · `verdict` · `disposition` · `anchor-absent` · `anchor-unreadable`
· `anchor-line` · `anchor-dirty` · `git-location` · `head-mismatch` · `excerpts-destination` ·
`excerpts-budget` · `excerpts-write` · `EEXIST`): a structural defect (title, source, head, table)
ends the read with its name, a row defect is listed per row and an anchor finding per anchor —
never the first only. Exit 0 accept · 1 findings · 2 usage. `--excerpts` writes the verbatim anchor lines — the `--facts` payload of
the record's agy review — under `grounding.mjs`'s scratch-destination guard with an exclusive create,
budgeted at `DEFAULT_MAX_PROMPT_BYTES` minus the record minus `EXCERPTS_FRAMING_RESERVE_BYTES` (4096),
each text split once, the walk stopped at the budget, tail-trimmed through `trimToBudget`; a text
that would not begin with an excerpt line is `excerpts-budget`, nothing written. `--rows` prints one
skeleton queue row per distinct `queue <ROW-ID>` and the `--max-rows` ratchet line read from the git
top's `docs/ai/gates.json`. Suites: `feedback-record.test.mjs`, `feedback-record-cli.test.mjs`,
`feedback-record-cli-anchors.test.mjs` (the S9 state table) over the shared
`feedback-record-cli-harness.test.mjs`.

**The advisor renders the record as the review artifact.** For `feedback-triage` the procedures
advisor suppresses the driving contracts and the grounding pre-step and renders, after the slot's
reason, the check line with `--excerpts`, then one line per review member — `codex-review plan
<record>`, `agy-review plan <record> --facts @<facts>`, a ready lens's brief over the record plus the
excerpts, a skipped line for a not-ready member — and `review-rounds-cli --artifact <record>
--activity feedback-triage` followed by the persisted-obligation fact whenever the slot carries a
bridge obligation (a lens-only roster gets the no-receipt fact); `<record>` and `<facts>` stay
literal. The JSON key is `feedbackTriage`; the lens survey seam is `ctx.surveyLens ?? ((spec) => …)`.

**The seed note.** The canonical `_README` names four activities and states the defaults honestly —
the seed keeps its two-activity shape, so `feedback-triage.review` is silent and "reviewed as soon as
a review backend is ready (solo until then)"; the outgoing four-activity note joins
`KNOWN_PRIOR_README` and both seed twins carry the canonical byte for byte.

**Recorded tech debt (queue).** The note's "every slot seeded below" clause is a claim about the file;
the plain-`solo` render of the activity; the status flags decide nothing after the positive proof;
the registry suite walks one direction only; the import-boundary pin's grammar; S1's wording; a
submodule anchor reads "not tracked"; `status` / Recommendations drop `r.roster`; the `--kit-tools`
tier cannot take the checker.

## 11.1.0 — the bootstrap offers enforcement on every project, and the advisor closes the loop (AD-131)

Bootstrap steps 8–9 (the enforcement scripts + the pre-commit hook) used to decide by the step-1
recon — a Python, Go or Rust project was denied the caps gate, the archivers and the hook for no
proven reason, then `upgrade` reported `skipped-no-node-evidence` on the very tree the bootstrap left
bare. The scripts are dependency-free Node the agent host already runs for step 7's navigator.
Contract: `node-evidence.md` rev 2 (S8–S10 bound).

**The offer, on every project.** `references/modes/bootstrap.md` steps 8–9 offer the scripts and the
hook preview-first with a one-line why: the bootstrap seeds on `package-json` OR
`deployed-node-scripts` OR the fact that the agent host is running the kit; the only skip condition
is that the agent host cannot run them; the residual is stated (the hook runs `node scripts/<x>.mjs`,
so a committer without `node` on PATH gets the hook's own loud failure). `deploy-tail.md` carries the
same sentence once; the Windsurf launcher's step list names the offer once and copies nothing
unconditionally; the by-hand "Non-Node projects follow the policy by hand" claims left the READMEs.
The step-1 recon is a stack fact, never the criterion.

**The advisor's `enforcement` item.** On a `docs/ai` tree whose node evidence answers `none` and
whose `scripts/` is absent or holds no basename of the kit's own bundle (listed at run time through
the probe's own `scriptsBundleRoot` seam, never a hardcoded list), Recommendations renders ONE
optional offer: the exact bootstrap tail as a `HAND-APPLY:` line with both paths shell-quoted.
Every other cell is silence or a stated skip naming the path — `package-json` /
`deployed-node-scripts` render nothing and never list the bundle; a wrong-kind path, an unreadable
probe (`<root>: <code> on <rel>`), an existing, linked or unreadable destination each skip by name;
no `docs/ai` renders nothing. The probe spawns no git; the installer's refusal over a hook it did not
write is stated in the posture note (pinned). The commit-guard item's installer-absent skip carries
its own 155-char remedy (deploy the scripts, bootstrap steps 8–9, install the hook, re-run) on ANY
evidence — never "run upgrade first".

**A declined offer leaves no false claim.** Every install claim in the family is conditional on
the yes — `installed on a yes` in the READMEs and the seeded `changelog.md` / `decisions.md`
templates, `where installed` in the seeded `agent_rules.md`, `and the enforcement offer was
accepted` in both visibility contracts — pinned by one (file, literal, count) table in
`test/enforcement-offer-docs.test.mjs`; the visible wiring of `package.json` scripts is conditional
on an existing `package.json` AND an accepted offer; on a no the docs command slots of
`env_commands.md` and `AGENTS.md` carry a note (the caps + index gate run from the agent's own skill
copy; the archive rotations need the scripts deployed) and never the skill's absolute path.

**Pins, unchanged scripts.** The deployed scripts' basename fallback (no or a malformed
`package.json` → the directory basename) was already there — `install-git-hooks.test.mjs` and
`archiver-structure.test.mjs` pin it with a package.json-named control; no script changed.

**Measured on itself (the first-pass-quality series' acceptance metric).** Executed delegated on ONE
held codex session, eight accounted dispatches, every fold through it. Diff council: round 1 codex
revise 0 blockers + 3 majors, agy SHIP, lens 0 + 2 majors; rounds 2–3 resolved the decline-path
subarea at altitude; round 4 CLEAN from all three — four rounds against the 13-round baseline
(AD-130). Three fold-induced findings, each caught by a test or gate before a receipt attested it.

## 11.0.0 — the per-fold walk is a record, the cap is a refusal at the round table's own signal, and the fingerprint argv has one home (AD-130)

Plan 2's two attestation rounds on CONVERGED bytes each found one member of the kit's own robustness
list that the executor never received: the tagged sweep row got its brief, the untagged suite and
generator rows did not. Nothing asked "does the tag cover the row" before the dispatch, nothing
recorded the adversarial walk a fold owes, and past the round table's `cap reached` / `crossover`
signal nothing refused the next round — on the release-run feature the table printed CROSSOVER from
round 2 for eleven rounds and nothing acted on it. Rungs 4 and 5 of the first-pass-quality series
close that, and the two fingerprint classes plan 1 measured RED (Issue-023 / Issue-024) close with
them. Contracts: `robustness-literals.md` rev 2 (S10–S11 bound), `plan-review-loop/index.md` rev 6
(S30–S33 bound), `release-run/index.md` rev 2.

**Coverage is the generator's second mode.** `robustness-brief.mjs --plan <plan> --coverage` judges
every `create`/`modify` row except a document (`.md`, `.txt`) or the shipped list itself: a class is
PRESENT when the row file's BYTES carry a member literal of kind env/flag/ref/syscall/errno/argv as a
BOUNDED token (a comment counts, `state` members are never searched), `uncovered` = present minus
tagged, a `delete` row and an absent file are LISTED, a sweep row is judged over every path the facts
leaf expands (`expandSweepPaths`, one home in `plan-shape-facts.mjs`); exit 0 covered / 1 naming each
`row:class:literal` / 2 on a row file the 1 MiB no-follow read cannot deliver. Measured on itself: the
first run over this very plan named `R01:spawn-outcome:ENOENT` and the tag grew before the next
dispatch. `references/modes/robustness-brief.md` states the mode, its read surface and the bounds.

**Every fold owes a walk, recorded.** `flow-writer internal-attestation <planId> --walk <file>` reads a
closed JSON walk (`{ listVersion, rows: [{ id, class, checked }] }`) relative to the git COMMON dir,
derives the obligation from the ADOPTED plan (every judged row, every class in TAGGED ∪ PRESENT needs a
non-empty `checked`), records `uncovered` and never refuses on it; `round-open` for every round after
the first refuses without an authoritative walk-carrying attestation at round N's coordinates, and
`--justification` lifts that refusal as an echoed INPUT whose durable trail is the attestation's
absence. A plan with no judgeable row owes no walk; a plan that lost adoption coverage fails closed
by name (`resolveAdoptedPlan`, one home).

**The cap is the round table's own signal, and terminal is digest equality.** The new pure leaf
`tools/flow-round-gates.mjs` (`blockingItems`, `roundsForSignal`, `capIssue`, `walkIssue`,
`escalationIssue`, `validateWalk`; `signalFor` imported from `review-rounds.mjs`, never modified)
builds one round per authoritative head from its LANDED dispatches; on `cap reached` or `crossover`
only, `round-open` refuses unless every blocking ITEM of every landed receipt of the latest head is
covered by a disposition whose `findingDigest` equals `sha256(itemText)` — text mode the wrapper's own
line, schema mode the `issue` field verbatim — and prints every uncovered item beside its digest. An
enumeration failure on a readable manifest falls back to the `>= 1` floor with an ADVISORY; the
checks run cap → walk → floor in the lock-free pass and again on the locked snapshot.

**A finding with no proven narrow fix is never queued; a lost manifest is a record.** `round-land
--dispose queued --finding <quote> --claim <invariant> --proof-kind consult-attestation|red-proof
--proof-digest <d>` mints only on `decideFoldScope` ACCEPT `new-invariant`, with `debtId`/`debtDigest`
DERIVED from the ONE resolved queue row `fold-scope` now returns (`normalize` exported, one home); a
consult-attestation proof binds through `proposedFixDigest === sha256(itemDigest + "\n" + claim)`, a
red-proof through the head's `base`, the tree `round-land` runs on and the row's `proof` field. The
fourth arm `escalated --finding <quote> --override-digest <d>` resolves a `maintainer-override` of THIS round's vetoing
receipt; the FIFTH arm `custody-lost --receipt <receiptDigest>` mints only on a REAL loss (`absent |
foreign | error | malformed | foreign-identity | swapped`), covers every item of that receipt for the
cap and is recordable whenever the loss is real. `flow-record-shape.mjs` admits `walk`, the queued
trio (all-or-none), `escalated` and `custody-lost`; `FLOW_SCHEMA_VERSION` does not move.

**The fingerprint argv has one home.** `core-evidence.mjs` exports `FINGERPRINT_CACHED_DIFF_ARGV` /
`FINGERPRINT_UNSTAGED_DIFF_ARGV` carrying `--no-ext-diff --no-textconv --ignore-submodules=none`;
`flow-delta-proof.mjs` imports them; both wrappers' bash twins (`emit_fingerprint_payload`,
`assemble_code_diff`, the no-diff preflight) carry the flags, mirrored into `bridges/`, and
`test/review-fingerprint-parity.test.mjs` EXTRACTS the preflight line and proves it on real git with a
gitlink under `diff.ignoreSubmodules=all`. Issue-023 and Issue-024 close; `commit-guard`'s
content-free refusal 2 narrows to a fail-closed backstop with a generic message that names no flag
and no config key (`references/modes/commit-guard.md`).

**Tests and records.** New suite `flow-round-gates.test.mjs`; the touched suites (`robustness-brief`,
`flow-record`, `flow-writer`, `flow-dogfood.integration`, `core-evidence-hostile`,
`commit-guard-content-free`, `review-fingerprint-parity`, `package-content` — the tarball pin 284 →
285 — and `fold-scope`) green with real git; thirteen red-proof cases (34 `core-evidence red-proof`
re-observations on the parked pre-fix trees); the source-size baseline re-recorded under one stated reason. Every fold of the three diff
rounds rode the delegate's held session (AD-127): fourteen accounted dispatches, one session.

### BREAKING

- **Minimum bridge versions: codex-cli-bridge 3.7.0, antigravity-cli-bridge 5.6.0.** The fingerprint
  domain moves on a repository configuring `textconv` (neutralised by `--no-textconv`) or
  `diff.ignoreSubmodules` / `submodule.<name>.ignore` in `.git/config` or `.gitmodules` (both overridden
  by `--ignore-submodules=none`): a kit-11 receipt and a pre-3.7.0 / pre-5.6.0 wrapper receipt hash the
  same tree differently. `init` and `upgrade`
  refresh a placed bridge (`bin/install.mjs`); a bridge never placed is never placed by them.
- **`round-land --dispose queued` changes its operands:** `--debt-id` / `--debt-digest` are gone;
  `--claim`, `--proof-kind` and `--proof-digest` are required together with `--finding`.
- **`round-open` refuses where `--justification` used to lift:** past the round table's signal the
  cap is never lifted by a justification; a missing walk is.
- **The one-way door:** a flow store carrying any post-rung record form — an `internal-attestation`
  with `walk`, a `queued` disposition with `claim`/`proofKind`/`proofDigest`, an `escalated` or a
  `custody-lost` disposition — reads under kit >= 11 only. A pre-rung store still reads.

## 10.6.0 — a fold on delegated code rides the delegate's held session, judged from the ledger the kit already mints (AD-127)

The 2026-08-30 `release-run` execution took thirteen diff-review rounds, and every fold was made by
the orchestrator by hand while the executor's session id sat on disk the whole time. The delegate that
wrote the code knows what it wrote; a fold made elsewhere does not. The held session is now a VALUE the
kit reads from the delegation ledger it already mints — no new record kind, no new receipt field, no
new contract-header field — a line two renders carry, and a refusal at the commit gate. Contract
`docs/ai/specs/kit/held-session.md` (live, rev 1, S1-S7, each bound once).

**Two new leaves.** `tools/dispatch-store-read.mjs` is the read half of the delegation ledger — path,
parser, reader, thread state and the semantic audit — split out of `dispatch-store.mjs` (the facade
re-exports it, so no caller changes, and the advisor's read graph never reaches the append lane).
`tools/held-session.mjs` is the pure judge: over the ledger records in file order, inside the commit
EPOCH (the `code` threads dispatched strictly after HEAD's committer second — the same second counts
BEFORE the commit, so the wrong direction is "holds nothing"; an unborn branch admits every thread; a
git error fails closed), HELD is the `sessionId` of the FIRST folded delegated thread; a later thread
is CONTINUED when its return carries that id or when it is a `retryOf` dispatch, SUBSTITUTED when it
carries another, OPEN without a return, FAILED when its return identifies no session (the failed-run
lane — never a substitution).
Every unresolved substitution is kept by nonce; a fold clears only its own retry chain's; otherwise
only the existing `core-evidence degrade` record for the execute wrapper `codex-exec` at that return's
own `postTreeDigest` lifts one, standing after later folds move the tree. The judge is wall-clock and
worktree-blind — both stated residuals, neither a schema change.

**`review-state` names it, `--check` refuses it, the guard inherits.** The plain run prints
`held session: <id> — <n> fold(s) rode it` / `none` / the substitution line; under the CONFIGURED
`plan-execution.execute = delegated` (the raw config, never a per-run override) with a plan in flight
and a dirty tree, `--check` audits the ledger BEFORE the review-recipe early return and refuses a
substituted held session; an absent ledger is inert, while an unreadable, malformed, foreign or
audit-refused ledger and a failed HEAD read fail closed with their own reason; `--await` ends on the
refusal at once. `commit-guard` strips `AW_DELEGATION_STORE` beside its three seams.
`references/modes/core-evidence.md` states the backend name's second reading: `codex-exec` is the
accepted-replacement escape the arm honours; the review receipt id `codex` never grants it.

**The fold lane in the advisor.** `procedures plan-execution` renders, right after a delegated
execute slot's driving contract, `codex-exec --resume <held id> --nonce <nonce> <fold-brief>` with the
held id populated from the audited ledger (shell-quoted); one `caveat:` line replaces the id in each
no-id case — no ledger, no folded code session in the epoch, a recorded substitution, an
unresolvable / unreadable / malformed / audit-refused ledger, a failed HEAD read, an id a one-line
render cannot carry; `foldLane` carries the same lines under `--json` and is `[]` outside
`plan-execution` or when execute resolves to Solo or Subagent. The sidecar `.codex-last-session` is
never read.

**Measured on itself.** Executed DELEGATED: the first dispatch executed nothing inside a nested
sandbox and was degrade-closed; the retry returned every row; seven folds rode the held session by
`codex-exec --resume`; the live report reads `8 fold(s) rode it`. Council 2 rounds + five attestation runs.

Tarball pin 275 -> 277 (the delegation read leaf and the pure held-session judge). Five new test files
(`held-session.test.mjs`, `procedures-fold-lane.test.mjs`, `review-state-held-session.test.mjs`,
`commit-guard-held-session.test.mjs`, `delegation-harness.test.mjs`). Source-size recorded on four
files under one reason: "held-session: the review-state arm, the fold-lane render, the S6 pin and the two payload pins"
(`review-state.mjs` 826 -> 905, `procedures.mjs` 753 -> 782, the engine's `procedures-canon.test.mjs`
410 -> 429, `package-content.test.mjs` 755 -> 759).

## 10.5.0 — the plan-review loop's measured costs are rungs, values and receipt fields (AD-125)

One feature cost five hours of review by the kit's own defaults: plan findings that were plan SHAPE
no tool checked, round-1 blockers that were READERS of a changed value nobody enumerated, a
consult-before-fold rule living in an agent's memory, folds riding the executor vehicle, no run
duration anywhere, and a crossover stop that had to be remembered. Each of those is now a checker,
a procedure step, a slot or a receipt field — advisory by contract (`docs/ai/specs/kit/plan-review-loop/`,
S1–S28): no new gate by default, the commit gate stays on the bridges, a lens never becomes a receipt.

**The plan-shape checker** (`tools/plan-shape.mjs` the rules, `plan-shape-facts.mjs` one repository
snapshot, `plan-shape-cli.mjs`): `--check <plan>` refuses a plan by shape BEFORE its first review — the
five headings in order, the row cap (100 lines AND ≤25 ledger rows, 200 UTF-8 bytes per row counted
without the path and anchor fields; the 8000-byte cap is gone), red-first row order, a
`package-content` pin row for every shipped `create` (from the package `files`), budgets under the cap
and the recorded size, anchors that resolve to exactly one candidate; `--verify <plan>` closes a
ledger after execution; `--in-flight` judges every titled plan by shape. Exit 0 / 1 / 2, every refusal
naming the line, the rule and the fix. `grounding` and `fold-scope` import the headings from it.

**The round table** (`tools/review-rounds.mjs`, `review-rounds-cli.mjs --artifact <plan>
[--activity …]`): receipts grouped by fingerprint into rounds, latest per backend, complete by the
configured slot's obligation; ONE of six signals in order — `converged` is a complete round (every listed backend under a
per-backend obligation, at least the obligation's minimum otherwise) whose every present backend
reports blocking 0 with a ship-class verdict, `crossover` needs a negative — with the receipted duration per round and
cumulative, the pathless and malformed receipts counted. `procedures plan-authoring` prints that
command populated with the plan in flight, beside the grounding pre-step, as the verdict half of the
per-round emission; the finding-origin tally stays the orchestrator's. Beneath the command one fact
line holds for every source: the table judges the obligation `review-rounds-cli` resolves from the config
(S27) — never a run's `--override` or a recipe the advisor degraded — and reads receipts only (a backend
that did not run shows as missing; its degrade record is `review-state`'s and `core-evidence summary`'s);
a requested review recipe renders the command even when every bridge is unavailable here (a degradation
removes no configured obligation); a roster with no bridge gets, in the command's place, the fact that no
receipt can exist; a mixed roster adds the lens reminder. The `--kit-tools` tier gains
`tools/review-rounds-cli.mjs` (read-only: the receipts store plus read-only `git rev-parse` queries —
`--show-toplevel` here and `--absolute-git-dir` through the receipts-path resolver; the advisor
names it every round, so it renders BARE in the tier's byte-form). The plan operand of every rendered
command — the round table, the grounding pre-step, `agy-review plan` — rides `shellQuoteArg` (bare when
safe, single-quoted otherwise); a plan name a one-line render cannot carry (a control or line-breaking
character) falls back to the placeholder on every command, and a name the receipt encoder refuses (a
double quote, a backslash, a control byte — the S21 set) falls back on the commands that mint or match
a receipt (`agy-review plan`, the round table) while the file-reading `grounding --plan` stays
populated; the caveat names the plan escaped and the operand(s) that fell back.

**The procedure and the config.** `plan-authoring` gains the `fold` carrier slot (`solo | subagent`,
default `solo` even beside `author = subagent`; resolved, validated, previewed, written and unset like
every carrier slot; the slice wording keyed by slot). The advisor renders the readers sweep for
plan-authoring — the typed `repo_search` line when the MCP registration is complete on disk and ALWAYS
the command line in the tier's seedable byte-form — and the consult-before-fold order in the review-loop
block (agy `--continue --decided @f --focus …`, codex a fresh `codex-review plan <consult-brief>`, a
placed lens a re-dispatch; on an armed flow the bridge `consult-attestation` sequence). A `Slots:`
line an installed engine renders differently from the kit's registry is said in `warnings`.
`requiredBackendsForConfiguredRecipe` takes an `activity`; the shell lexing predicate
`isSeedablePathToken` lives in the pure leaf `repo-lex.mjs`. Bundled bridges: codex-cli-bridge
3.6.0 and antigravity-cli-bridge 5.5.0 (the receipt fields, the node preflight, the no-file-read
prepend, the single schema parse — see each bridge's SKILL.md). `package-content` pins 275 files.

## 10.4.0 — who does what is a project setting, and a subagent is a first-class carrier of every kind of work (AD-124)

The rule "design, then hand execution to a frontier subagent" lived in an agent's memory and in a
prose bullet of one project's `agent_rules.md`. It is now a VALUE in `docs/ai/orchestration.json`,
resolved and rendered by the surfaces that already resolve and render every recipe.

**One registry** (`tools/carriers.mjs`, contract `docs/ai/specs/kit/carriers.md`, re-exported by
`recipes.mjs` so no importer moves): three activities — `plan-authoring` (`author`, `review`),
`plan-execution` (`execute`, `review`) and the new `routine` (`carrier`, `parallel`); the fifth recipe
`subagent` (a full-tool frontier subagent carries a bounded, file-disjoint slice; the orchestrator
verifies it and commits); `parallel` is a switch (`on | off`) resolved outside the recipe lattice.
Computed defaults stay `solo` (placing the vehicle never flips one); the seed config keeps its
two-activity shape, so an older kit accepts it; `routine` carries no autonomy level of its own.

**The executor vehicle.** `references/agents/executor.md` — model opus, all tools, the dispatch form in
its prompt, never a git write, the project's own language rules — is the fifth bundled vehicle the
`agents` writer places beside the four read-only ones. `tools/cheap-agents-read.mjs` (the writer's
read core, so the read-only advisors never import a writer) surveys it as `placed | customized |
unusable | missing` through a stated YAML subset; `composeReadiness` surveys the vehicle first and
hands a bridge-detector failure to `onDetectError`, so neither axis masks the other; a review-role
computation never counts the executor.

**Every surface speaks the carrier.** `set-recipe` writes every slot (value-neutral diagnostics);
`procedures` renders the dispatch form per `subagent` slot and the `parallel × carrier` cells;
`status` shows the resolved carrier per slot and the executor state; the advisor raises ONE
`attention` item for a configured `subagent` whose vehicle is missing or unusable; the catalog and
every mode doc name five recipes and three activities. A routine chore is classified first:
read-only rides a placed read-only vehicle (or is carried solo, stated), write-capable rides the
executor.

## 10.3.0 — a deployed project is never in an unnamed spec-adoption state, and a skip names a fact the tree can check (AD-123)

A consumer's `upgrade` printed `specs: skipped-no-node — no package.json at the project root` beside
its own deployed `scripts/check-docs-size.mjs`; the same project's advisor said `no recommendations —
flow optimal.` over a tree with no `docs/ai/specs/` at all. Both lines were false about the tree they
described, and nothing in the kit could say so.

**Node is PROVEN, never proxied.** `tools/node-evidence.mjs` (contract `docs/ai/specs/kit/node-evidence.md`)
answers `package-json` · `deployed-node-scripts` (any kit-seeded `scripts/*.mjs`, the list pinned
against the bundle) · `none` · `unreadable`. The enforcement-script and spec-layer ensures seed on either
evidence, skip ONLY on `none` with the new token `skipped-no-node-evidence` — a line naming every probe
and every wrong-kind path — and fail closed on `unreadable` with the new cause
`node-evidence-unverifiable`. `skipped-no-node` is retired: a skip whose reason the tool could itself
disprove may not exist. `upgrade.md` and `deploy-tail.md` add the agent-facing half — a skip line that
contradicts the observed tree is raised as a finding in the report, never pasted as neutral.

**The adoption state is a surface.** `tools/spec-adoption.mjs` (contract `kit/spec-adoption`) reads the
store through `spec-check`'s now-exported census and read (`kit/spec-check` rev 2) and answers
`not-adopted` · `adopting` · `adopted` · `unreadable`. The advisor's 18th probe renders `spec-adoption`:
the seed on an absent store (apply: the spec-layer ensure one-liner; recipe line: the decline
preview as a named hand-apply alternative), the decline while a store holds no live contract — both
OPTIONAL, the frozen registry keeping attention for a broken configured declaration — and a stated
skip over a store it cannot read;
so `flow optimal` cannot render over a store nobody observed. `status` prints one `specs` line in every
state, with ` — declined` once the `spec-adoption` ack lane (`specAdoptionAck`) records the choice, and
its own `(decline ack unreadable: …)` when that read fails.

**The ack store has one reader.** `tools/ack-store.mjs` (contract `kit/ack-store`) now owns the store
path, the keys, the closed lane registry, `factFingerprint` and `readAckValue`; the advisor re-exports
them and `recipeFingerprint` derives through the same leaf. The leaf read moved from a path-based
`readFile` after `lstat` to the descriptor-bound no-follow door.

Docs: `status.md` documents the line and doc-parity binds the four state tokens into it; the
`recommendations.md` posture note names both arms and the lane; both `agent_rules.md` templates carry
the re-rendered Spec-first lens, the zero-state wording in §1.2 and the contradicted-skip bullet in
§2.5 (`COMMS_PRIORS` gains the outgoing state-block canon so a deployed §2.5 refreshes instead of
reading as a custom edit). Tarball pin 259 → 262.

Not shipped, with reason: the brief's mechanical refusal of a bare "zero governing specs" once the
store exists — no plan-shape checker exists and the citation has no literal grammar; queued with its
entry condition.

## 10.2.0 — a review can no longer pass a change it called broken (AD-122)

Ships antigravity-cli-bridge **5.4.0** in the bundled bridge tree. A consumer recorded a clean
`SHIP WITH NITS` receipt over a review body that named a correctness bug and a security violation
under `### Blocking` — the wrapper read the verdict line and nothing read the section. Now a
ship-class verdict beside a numbered Blocking item is a verdict-body contradiction and takes the
existing failed-review arm: exit 4, no receipt, both halves named, re-run the review. `REWORK` is
never refused — a veto needs no corroboration, only a pass does — an absent Blocking section is not
a contradiction, and a repeated heading terminates the scan, so exactly one section is ever judged.

The guard was written to a contract first (`docs/ai/specs/bridges/agy-review-verdict.md`, eight
scenarios), and the bridge's test suite was split in the same change: the shared fixture surface
moved to `bin/agy-review-harness.test.mjs`, the wrapper suite shrank to 2893 lines with all 213
existing arms green, and the new contract got its own topic file. Both new files ship with the
bridge tree, so the tarball count pin moves 257 → 259.

## 10.1.0 — no work without a specification, and a ratchet that does not trust its own file (AD-121)

A shipped tool that no LIVE contract claims is now a REFUSAL, not a preference. `tools/spec-coverage.mjs`
(the rule) and `tools/spec-coverage-cli.mjs` (argv, fs and the one write) read each contract's own
`## Module` list as the coverage map — coverage is never declared twice — and a project declares the
check as a gate. Measured at adoption in this repo: 122 tool modules, 14 governed by a contract.

The other 108 are owed, and what is owed is never STORED — it is a subtraction. `adopted` is the set
measured once at adoption and never rewritten; `settled` names the adopted paths whose contract has
since been written; the debt is the difference. So there is no list a hand can edit into a lie: the
only editable claim is "this one was paid", and every run checks that claim against the contracts
themselves — a settled path no live contract covers refuses, and refuses twice, because the tool is
uncovered again. A stored debt list was the first design and a review killed it: `--write-debt`
refusing to add a path guaranteed nothing while nobody was obliged to use it.

The scope file is validated before it is used: a wrong schema, an empty `roots` or `extensions`, a
non-string entry, or a census of ZERO files all refuse — a gate that passes because it looked at
nothing is not a pass. Exclusions are path-component boundaries, so excluding `x/fixtures` never also
hides `x/fixtures-escape.mjs`. `draft` and `retired` contracts cover nothing.

Also in this release: `tools/spec-check.mjs` counts a scenario marker as a WHOLE ordinal, so a store
reaching ten scenarios no longer refuses a correct binding while naming the wrong scenario
(`spec:x/S1` used to occur twice the moment `spec:x/S11` was written beside it).

## 10.0.0 — a symlinked docs file gets named instead of skipped (AD-119)

Mirrors the memory canon: `references/scripts/check-docs-size.mjs` no longer lets a symlinked docs
file leave the walk in silence. The predicate `entry.isFile()` is FALSE for a symlink and so is
`isDirectory()`, so a symlinked `*.md` under `docs/ai` fell through both arms of the walk and was not
even counted in the report's file total.

> ### ⚠ BREAKING — a docs tree that was green can now go RED
>
> A symlink under `docs/ai` named `*.md`, or resolving to a directory, is a NAMED error row and is
> never read.
>
> `--check-index` additionally runs the navigator's containment guard BEFORE it reads. On a chain
> the walk can TRAVERSE, that guard rejects a symlink at the project root, `docs`, `docs/ai` or
> `docs/ai/index.md` and exits 2 — where the mode used to compare and pass; it is the same guard
> `--write-index` and `--ensure-index` already applied. (A chain the walk cannot traverse at all
> still ends the run as it always did, before any guard — unchanged by this release.) It matters
> because `buildIndex` drops the navigator's own row, so a symlinked `index.md` whose target held
> the current bytes compared EQUAL and reported it fresh.
>
> **When it bites.** Only a deployment that actually has such a symlink, and only once these bytes
> reach its `scripts/`. `init` does NOT overwrite an existing deployed `check-docs-size.mjs`; the
> paths that do land it are a fresh bootstrap, a `migrate-adr-store` refresh, and the `specs` ensure's
> prior-matched refresh lane — which is what the catalog row below is for.
>
> **Remedy.** Replace it with a real file or a real directory, whichever it stands for, or move it out
> of `docs/ai`. The gate names the path and which case it is. For a symlink on the NAVIGATOR's own
> chain, note that regeneration is itself refused — `--write-index` cannot clear it, only replacing
> the link can.

**Deployments on the previous body stay upgradeable.** The prior catalog gains
`check-docs-size.mjs` `4.6.0..6.0.0`, so a project still carrying that body classifies `prior`
and remains inside the refresh lane instead of stranding as `custom` — which is what would otherwise
withhold every write that lane gates.

**Preserved, each pinned by its own arm.** A symlinked NON-`.md` regular file is still skipped; a
tree with no symlink under `docs/ai` writes a byte-identical navigator; an over-cap REAL `adr/`
record still collapses into the aggregate row, because the guard keys on the refusal and never on
`errors.length`; and `walkMarkdownFiles` keeps its exact historical one-argument signature, which is
why the parity-frozen spec file needed no edit.

**Only `ENOENT` and `ENOTDIR` mean absence.** Every other `stat` code — `EACCES`, `EIO`, `ELOOP` from
a symlink cycle — leaves the kind UNKNOWN and yields a named refusal carrying the code. Treating an
unclassifiable link as a skip is exactly how the subtree behind it escapes again.

## 9.0.0 — the archiver's cap table ships, and the migration seeds it behind its importer (AD-118)

Memory **6.0.0** replaces the changelog archiver's fixed cap literals with a stamp it can honour,
and this kit ships those bytes. One kit-owned behaviour moved with them, and it is the interesting
half: a new import by a refreshed archiver reopens a hole the companion seed exists to close.

> ### ⚠ BREAKING — inherited from memory 6.0.0
>
> The archiver REFUSES once a tier's line count goes past its ceiling, in every mode including
> `--check`, and META's floor rises 300 → 1500.
>
> **When it bites.** The new bytes reach a project's `scripts/` on a FRESH bootstrap, a
> `migrate-adr-store` refresh, or a hand copy — installing this kit does NOT overwrite an existing
> deployed `archive-changelog.mjs`. Once they land, a project whose archive has already outgrown a
> ceiling sees its `changelog-rotation` gate turn red with no edit of its own.

- **`references/scripts/archive-caps{,.test}.mjs`** — new, mirrored byte-identical from the memory
  canon; `references/scripts/archive-changelog{,.test}.mjs` refreshed to the 6.0.0 bodies.
  `sync-mirrors --check` green over all three copies.
- **`tools/migrate-adr-store.mjs` — `COMPANION_SEEDS` gains a per-entry condition.** The list exists
  so a refreshed archiver never crashes on a missing runtime import, and it was flat: every entry
  seeded on every migration. That was correct for what it held — the ONE runtime dependency
  `markdown-blocks.mjs`, which all three archivers import, plus its deploy-payload test riding along
  with it. `archive-caps.mjs` is imported by `archive-changelog.mjs` ALONE, so seeding it
  unconditionally would write a file with no importer during a plain ADR migration — the directional
  "never ADD a basename the consumer lacks" rule broken, and a log line saying something untrue. An
  entry may now NAME the importer it rides: the markdown pair stays unconditional, the `archive-caps`
  pair rides `archive-changelog.mjs`, and two arms pin both cases — importer present, importer absent.
- **`tools/known-footprint.mjs`** — `KIT_OWN_PATHS` gains both new script paths (30 → 32), so a
  HIDDEN deployment does not leave them visible in `git status`.
- Tarball sentinels move with the payload on their documented ladders: kit 250 → 252, memory 59 → 61.

## 8.0.0 — the bundled reader gets the scenario floor, and the refresh lane carries it out (AD-117)

Memory **5.0.0** gives the spec reader one new refusal — a `## Scenarios` section carrying no
scenario line — and this kit ships those bytes. Nothing in the kit's own logic changed shape; what
changed is what the deployed reader says about a document, and therefore what a project's spec gate
says about its store.

> ### ⚠ BREAKING — inherited from memory 5.0.0
>
> `spec-check` (both lanes) and the `spec-check` gate row relay the reader's verdict, so a spec that
> pins NOTHING now turns a deployment red with no edit of its own. The remedy is one line per
> scenario — `- S<N> <name> :: unbound` while no test pins it. The refusal is the migration signal:
> a contract that pins nothing is the one shape the layer exists to refuse.

- **`references/scripts/spec-schema{,.test}.mjs`** — refreshed to the 5.0.0 bodies; the four mirrored
  copies stay byte-identical, `sync-mirrors --check` green.
- **`tools/script-priors.mjs`** — the catalog gains the two OUTGOING `4.7.0..4.7.0` reader rows
  (`spec-schema.mjs`, `spec-schema.test.mjs`), read from the released bytes, so an unmodified 4.7.0
  deployment is recognised as unmodified and converges on the next kit touch instead of stranding as
  `custom`. The independent `FROZEN_PRIORS` pin in the test moves with it — 8 catalog rows, none
  equal to the bundled body.
- **Obligation discharged: KIT-SUBTREE-CHANGED-WITHOUT-A-BUMP.** Slice 4 wrote 19 spec-binding
  markers into this package's subtree and shipped no bump. This release carries them.


## 7.6.0 — `spec-check`: the spec store judged against what the session SAYS it changed (AD-115)

The feature-spec layer gets its structural checker. The change source is EXPLICIT and never git — a
session states what it did, and the checker decides whether the store on disk says the same thing.
"Well-formed" keeps its ONE definition: every per-document verdict is RELAYED from the shipped
reader's 7.5.0 `structure` extraction, and this release adds no second parser.

- **`tools/spec-check-ops.mjs` — one accepted spelling per document.** Four verbs
  (`add` | `modify` | `remove` | `rename=<old>:<new>`) over POSIX repo-relative `.md` paths inside
  `docs/ai/specs/` whose every segment is D-schema shaped. Nothing is normalized away: `./x.md`,
  `a//b.md`, `a/../b.md`, a backslash, a drive letter, an absolute path and a trailing-slash
  directory all REFUSE rather than resolving to some other path — so a dedup can be an equality, and
  because no accepted target can carry a `:` the rename separator is unambiguous. A path holds at
  most ONE role (self-rename, fan-out, fan-in, chain and any two-role clash refuse); the store root
  is never a target; any error empties the whole op list.
- **`tools/spec-check.mjs` — the judge, with no filesystem of its own.** `{read, probe, realpath,
  list}` are injected and an uninjected one throws. The SESSION lane judges the closure of the
  declared ops (targets plus each one's listing parent) on the post-state, the reader verdict, the
  per-kind line cap, the scenario bindings (the marker must occur EXACTLY once in the file the
  scenario names) and the containment of every path each document names. A `## Module` path must
  also EXIST with the kind it declares — a `dir/` root resolving to a directory, a file-list entry
  to a regular file — so a contract can no longer name code that is not there. `--all` judges the
  whole store instead and adds the four questions no document can answer about itself: an unlisted
  child (DISTINCT from an orphan), acyclicity, store-wide slug uniqueness and module overlap.
- **Fail-closed means PROVEN contained.** A path whose realpath does not resolve is never read.
  Containment asks the platform's own path model, because a textual prefix test reads
  `/repo\outside` as a child of `/repo` on POSIX and mis-reads a filesystem root in both directions.
  Every listed edge is resolved, contained and probed before it may enter the reachability graph — a
  phantom target would otherwise be marked reached and launder an orphan into a reached document.
  The census admits a CLOSED set — plain directories and regular `.md` files — and states everything
  else: an unlistable directory, one that resolves outside the root, any non-regular entry, and a
  regular file that is not a spec document. A census that observed nothing keeps its own refusal
  instead of collapsing into a usage error. The leaf read is descriptor-bound and no-follow.
- **`tools/spec-check-cli.mjs` — the IO shell.** `--op` (repeatable) unions `--ops-file`, `--all` is
  exclusive of both, `--root` defaults to the cwd. The register is never defaulted: guessing which
  file states the change set would attest a post-state nobody declared. Blank and `#` lines parse
  away, CRLF reads like LF, and every other line is passed on UNTRIMMED so both op sources accept
  exactly the same strings. Exit 0 clean, 1 findings, 2 usage.
- **`tools/procedures.mjs` — the advisor names it.** A `plan-execution` render now carries the
  populated `spec-check` commands for both lanes and the session register they read, plus the
  additive `specCheck` `--json` key. Advisory, like the finding-scope block beside it: nothing
  records that it ran.
- **Proof.** Every suite authored RED first and observed failing before its module existed; the
  D-scale gate measures the checker's OWN median (573 ms) beside the unchanged hook median against
  the 1500 ms budget, so a slower checker can never pass by sitting inside the hook's headroom.
  Tarball count 247 -> 250.

## 7.5.0 — the reader pair joins the known-prior refresh lane; the mirrored reader gains the structure verdict (AD-114)

Slice 2b's `spec-check` will need a structural read of a spec document, and the reader is the ONE
definition of well-formed — so the memory canon's reader (mirrored here byte-identically) now
returns an additive `structure` field. Because the bundled reader bytes move, the reader pair joins
the AD-113 known-prior refresh lane in the SAME release: without catalog rows for the outgoing
bodies, every 4.6.x deployment would classify `custom` against the new bundle and be stranded out of
the store seed forever.

- **`tools/script-priors.mjs` — the catalog spans both pairs.** `PRIOR_FILES` is now the FULL
  refreshable catalog (checker pair + reader pair); `SCRIPT_PRIORS` appends the outgoing
  4.6.0..4.6.1 reader-pair bodies (rows 4 -> 6, fixtures under `4.6.0/`, the literal frozen prefix
  extended with its first four rows byte-identical). The maintenance rule generalizes with it: a
  release that changes ANY catalog member appends the outgoing body's row.
- **`tools/ensure-specs.mjs` — the pairs decoupled, the reader refreshes.** `CHECKER_PAIR` was an
  alias of `PRIOR_FILES`, so the widened catalog would have double-surveyed the readers: the op now
  owns exported `READER_PAIR`/`CHECKER_PAIR` (the suite pins pairs-union === catalog domain), and
  `decideWrites` admits a reader REFRESH — reader seeds stay unconditional create-only (a custom
  neighbour never blocks them); a refresh runs only inside a pair whose every file is
  current | prior | absent; one custom file withholds its pair's REFRESHES and every downstream
  write, DIRECTIONALLY (a prior reader still refreshes beside a custom checker, which holds back
  only its own pair and the store). Order reader -> checker -> store unchanged; lines and tokens
  unchanged (`refreshed` now covers either pair).
- **Prose caught up at every live surface** — `references/modes/upgrade.md` (the configs summary
  and the spec-layer paragraph), the `ensure-configs` header + help, the vocabulary comment, the
  package-content ledger, and the memory twin's refresh-lane sentence all name BOTH pairs.
- **Proof.** The state table gains the reader-prior rows, the directional-withhold pin and dry-run
  rows; the E2E upgrades a real 4.6.x deployment (reader on the 4.6.0 bodies, checker current)
  whole under the real installed pre-commit hook, and the whole-chain prior+prior cell stays
  table-covered. Red-first throughout — three red-proofs minted on frozen test bytes against the
  pre-fix modules. Tarball count unchanged at 247.

## 7.4.0 — the spec layer reaches existing deployments: known-prior refresh, seed-behind-checker, the `specs` ensure (AD-113)

7.3.0 made a FRESH bootstrap deliver the feature-spec layer whole; this release gives every EXISTING
deployment the same layer on an equal-head upgrade, with no lineage bump. The shaping fact: the kit's
`index` ensure drives the BUNDLED navigator generator, which collapses `docs/ai/specs/` into one
counted row, while the project's pre-commit hook runs ITS deployed `check-docs-size.mjs` — a store
root seeded behind an older checker renders row by row and reds `--check-index` on the next commit.

- **`tools/script-priors.mjs` — a deployed script is refreshed only when its bytes are a body a
  release shipped.** An append-only catalog of sha256 digests of every `check-docs-size.mjs` body
  since memory 4.0.0 (three checker bodies + the one test body); `classifyDeployedScript` answers
  `current` · `prior` · `custom`. The fixtures are the shipped bytes verbatim
  (`test/fixtures/script-priors/<firstShipped>/<file>.txt`, outside the test glob, the source-size
  scope and `files[]`); the test holds catalog and fixtures equal BOTH ways and pins the rows as a
  literal immutable prefix — a count alone would let a row and its fixture be replaced together,
  turning a shipped body into `custom` on every deployment that carries it. No other deployed script
  is refreshed; a custom body is preserved verbatim and said so.
- **`tools/ensure-specs.mjs` — the sixth ensure op, and the store root seeds ONLY behind a checker
  pair proven current after the run.** `specs` sits after `scripts` and before `index`. It surveys
  the four script files and the store root into current | prior | custom | absent | wrong-kind
  BEFORE writing and admits each write through ONE conjunction: an absent reader file seeds
  create-only (nothing depends on it); the checker pair refreshes or seeds only when BOTH reader
  files are current after the seed and NEITHER checker file is custom; the store root only when the
  checker pair is then current. A custom file preserves itself AND withholds every dependent write,
  and the line names the remedy (copy the pair from `references/scripts/` by hand, re-run). A seed
  that loses the create-only race is re-PROVEN — the appeared file must classify `current`, else
  `race-unresolved` and nothing further; every line composes from the FATE of its write (written ·
  stood · would · withheld · stopped); the run token follows one precedence — `seeded` >
  `refreshed` > `customized-preserved` > `already-present`. The no-Node skip stays; there is NO
  legacy-ADR early return (the store has no ADR-layout dependency).
- **Vocabulary + wiring.** The closed vocabulary gains the relayed pair `refreshed` /
  `would-refresh` (doc-parity binds the `upgrade.md` step-3 line, the run-list registry mirrors the
  op, the composed-lines guard witnesses the tokens); `ENSURE_IMPLEMENTATIONS` moved from
  `ensure-ops.mjs` to `ensure-configs.mjs`, its only consumer, keeping the tools graph acyclic;
  `--only specs` works and the CLI counts 6 slots.
- **Proof.** The state table runs as a table-driven test over every cell with injected fs
  (`--dry-run` emits only `would-*`); the integration E2E upgrades a 4.5.4-byte deployment with
  `--reconcile` and the real installed hook — seeded/refreshed on the plain and legacy-ADR layouts,
  and the custom-checker variant keeps the checker verbatim, seeds NO store root and prints
  `customized-preserved`. Package-content pins 245 -> 247.

## 7.3.0 — the spec layer's delivery half: hidden from day one, mirrored, bootstrapped (AD-112)

The memory substrate ships the feature-spec layer in 4.6.0 and the engine its canon in 3.3.0; this
release is what makes a FRESH kit bootstrap deliver it whole and hidden.

- **Hidden mode, no new machinery.** `KIT_OWN_PATHS` gains `/scripts/spec-schema.mjs` and
  `/scripts/spec-schema.test.mjs` (sentinel 28 -> 30) — the reader the navigator checker now imports
  and its deployed test; `/docs/ai/` already subsumes the store. The integration suite proves it on a
  bootstrapped layout with real `git check-ignore` on both files and on `docs/ai/specs/x.md`: nothing
  of the layer is visible to git.
- **Mirrors.** `references/scripts/` carries the reader pair and the GROUPS-collapse checker
  byte-identical to the memory canon; `references/templates/` carries `specs/index.md` and
  `SPEC_TEMPLATE.md` (the mirror manifest names both; template-parity reverse-pins them). The kit's
  own fallback bootstrap excludes `SPEC_TEMPLATE.md` by NAME in its prose AND its E2E copy loop, and
  the finalized navigator carries ONE counted `specs/` row.
- **Templates.** `agent_rules.md` §1.2/§1.3 reworded (governing specs, adoption shim, the revision
  lands with the code) and its lens region re-rendered with the engine's `Spec-first` bullet;
  `AGENTS.md` routes `technical_specification.md` readers to the contracts under `docs/ai/specs/`.
- Package-content pins: 241 -> 245 (the reader pair + the two templates), each by NAME.

## 7.2.0 — `.mcp.json` joins the hidden-mode footprint, and a worktree never owns it (AD-111)

7.0.0 taught the kit to register its MCP server. It did not teach hidden mode about the file that
registration writes — so a hidden deployment that ran `/agent-workflow-kit mcp` left `.mcp.json`
sitting in `git status`, one `git add -A` away from a commit. That is exactly the leak the footprint
registry exists to prevent, and it shipped anyway.

- **`/.mcp.json` is in `KIT_OWN_PATHS`.** It joins `/.claude/settings.json` as a SHARED container the
  kit merges into rather than owns, on the same terms: the tracked→ASK arm means a project that
  already commits its own registration is asked, never silently un-tracked. Candidacy is
  unconditional on purpose — the path is CONSIDERED before a later `mcp --apply` writes the file
  rather than only after it appears, and is then hidden, dropped as already covered by a tracked
  `.gitignore`, or surfaced as an ASK. That is what removes the follow-up reconcile the bug depended
  on. The `contracts.md` prose mirror names it.
- **A worktree is never HANDED one, and never owns one.** The scope is the untracked lanes this tool
  drives — the registry copy set and `--include`; a TRACKED `.mcp.json` still arrives with
  `git worktree add`, because that is the checkout, not a copy. One frozen never-provisioned set,
  read at three sites because each needs it for a different reason: the copy set would hand a
  satellite a launcher pinned to a path consented for the MAIN checkout; the containment sweep would
  STOP the whole provision on an escaping symlink at that path (a device-node mask realpaths inside
  the repo and reaches the later special-file refusal instead); and `registryRoots` decides what
  `cleanup` may REMOVE. That third one was measured — without the guard, `cleanup` on a landed
  worktree carrying a satellite's own `.mcp.json` exited 0 and took the file with it. `--include` is
  refused pre-mutation for the same paths: it is the one door that bypasses the copy set, and it
  would have recorded the launcher as ours.
- **A settings copy this tool wrote never enables a server the worktree cannot declare.** The
  guarantee is exactly that narrow. `.claude/settings.json` rides `REBASE_TARGETS` into a worktree
  carrying `enabledMcpjsonServers`, which `mcp.md` itself calls a client error on every startup. An
  untracked copy still equal to MAIN loses our enable and our two derived allow rules — and ONLY
  those; every foreign server, rule and key survives, as do the file's EOL and the order of its
  non-index keys (`withoutRegistration`, the token-removal complement of `mergeSettings`, not its
  exact inverse — a JSON round-trip still hoists integer-like keys, as JS object semantics require).
  **Where a rewrite would LOSE something the kit does not own, it is refused whole and says why.**
  Three ways, each detected before anything is written: a number past double precision comes back a
  different value; a duplicate key at any depth collapses to the last one (both found on the source
  TEXT, because after the parse the evidence is gone); and invalid UTF-8 would become U+FFFD, so both
  rewriting lanes — the pin rebase and the token strip — decode with FATAL UTF-8 and refuse
  separately. The MAIN-equality proof compares BYTES, with the BOM preserved through the decode, so
  a BOM-carrying original and a BOM-less copy can never pass for the same file.
  The rewrite is admitted by ONE positive conjunction — untracked, bytes still MAIN's or their
  rebased form, and a launcher proven ABSENT — so a tracked or user-modified settings file keeps its
  registration tokens on purpose, as does one standing beside a launcher that is present or that
  cannot be read. Those states get a neutral line naming the tokens; orphanhood is only CLAIMED where
  it is proven.
- **All three output arms name the reconcile.** Applied, masked hand-off, and already-registered —
  the last one matters most, because a deployment registered under 7.0.0 learns about the reconcile
  on its next run. A settings write that fails after the entry landed carries the note too: that
  path never reaches the report, and it strands a standing registration.

**Known residual, stated:** a VISIBLE deployment still commits a launcher carrying an absolute
machine path. The fix is not symmetric with hidden mode — a visible `.mcp.json` may legitimately hold
a team's own committable servers — so it is its own queued decision, not a line in this release.

## 7.1.0 — `fold-scope`: the fold channel gets a checker that refuses a claim whose reference does not resolve (AD-110)

The engine canon now asks every finding to NAME the invariant its fix enforces before the edit
(engine **3.1.0**). Prose cannot check that a named invariant is really where you say it is.

- **`tools/fold-scope.mjs` + `tools/fold-scope-cli.mjs`** — the pure rule and its CLI half:
  `--class in-scope|new-invariant|blocking`, `--claim "<the invariant>"`, `--plan <plan-file>`,
  `--queue <queue-file>`. Exit 0 for every ACCEPT, non-zero for every REFUSE, one case per arm.
- **`--plan` and `--queue` are REQUIRED and never defaulted.** A project can have two registers that
  both look like "the queue" — the planning lifecycle's `docs/plans/queue.md` and a declared
  `flow.debtQueue` — and a checker that guessed would attest a deferral against the wrong file.
- **What it refuses**, each naming the lane out of it: an `in-scope` claim matching no acceptance
  bullet; a `new-invariant` whose invariant IS an acceptance bullet (route to fold); a deferral with
  no queue row, with several, whose row title carries `DONE`/`CLOSED`, that repeats a field label,
  that is missing a field (named, including an `origin` that is not a `file:line`), whose claim is
  not inside the row's `invariant` field, or whose residual exposure is declared live (route to
  blocking) or declares neither.
- **`/agent-workflow-kit procedures plan-execution` renders the populated command** — under solo,
  reviewed AND council, because the rule routes every finding and a Solo project must see the checker
  too — and NAMES which of the two registers it chose for `--queue`. Every PATH operand goes through
  the family's shell quoter (bare when the value is already safe, single-quoted when it is not), and
  the two placeholders are single-quoted literals so their angle brackets and pipe are inert — the
  line is safe to paste as rendered. `--json` gains an additive `foldScope` array.
- **Markdown is read through `references/scripts/markdown-blocks.mjs`**, the block model the
  archivers already use, so fenced examples, heading levels and CRLF are solved once for the family;
  a document that model refuses is a loud refusal, never a silent empty read.

**Advisory by design:** nothing records that the checker ran, so a skipped or late call is
indistinguishable from a pre-edit declaration. A fingerprint-bound receipt a gate reads is the next
slice. Additive throughout — no existing command, flag, output field or exit code changed.

## 7.0.0 — `/agent-workflow-kit mcp` registers the typed channel in ONE project, and `uninstall` stops reporting an interrupted teardown as a success (AD-108)

> ### ⚠ BREAKING — an `uninstall` run that silently passed can now refuse, and its plan reports more
>
> **The outcome flips for the same filesystem situation.** When a mutable surface changed between the
> preflight and its own removal, `executePlan` passed over it and returned `{ applied: true }` — a
> teardown that had not finished, reported as one that had. It now raises a typed `UNINSTALL_STOP`
> whose message opens `the teardown is INCOMPLETE` and lists, separately, what was refused before it
> was touched, what may be **partially** removed, and what had already been applied. There is no
> alias and no deprecation window, which is the same shape this package twice sized as MAJOR —
> **4.0.0** (a receipt that used to be accepted is refused) and **5.0.0** (a `--check` that silently
> passed can now refuse); **5.6.0** stayed MINOR only because it kept the old field as an alias.
>
> **And it is not only the race.** `uninstall` previously read *through* a symlinked `.claude`, a
> symlinked `settings.json` and a non-regular pre-commit hook without saying so; each is now a
> REPORT_ONLY item read no further. For a project in any of those states the printed plan contains
> **more items than before** — and for a CLI the report is public surface.
>
> **Upgrading:** nothing to change in a normal teardown, which is unaffected. `uninstall` is complete
> **only on exit 0** — an `INCOMPLETE` stop is never a finished run. If you script it, branch on the
> two lists rather than on the word, because they call for opposite actions:
>
> - **left untouched** — the removal was refused *before* it touched anything (containment, or a
>   surface that stopped being provably ours). Nothing was changed by it: settle the tree and re-run.
> - **may be partially removed** — a removal failed *part way* and the tool cannot tell what survived.
>   **Do not re-run blind and do not proceed to a next step.** Inspect the named path by hand, decide
>   what is left, and only then continue. The run stops at the first of these on purpose, so anything
>   after it in the plan was not attempted either.

**The server shipped, and no project could see it.** 6.0.0 bundled a stdio MCP server exposing the
two promptless readers — `path_inventory` and `repo_search` — as typed tools whose arguments are
named JSON fields rather than a string handed to a shell. Shipping it did nothing on its own: a
client sees a project-scoped server only once the project **declares** it. This release is that
declaration.

`/agent-workflow-kit mcp` (guarded, preview-first) writes exactly two files: the `agent-workflow`
stdio entry in **`.mcp.json`** at the project root, and `enabledMcpjsonServers` plus the two allow
rules **derived from the server's own name and tool list** in `.claude/settings.json`. The exact
entry is printed **before** consent is asked — registering a server means your client will run that
command — and `--apply` writes `.mcp.json` first, then settings, merge-don't-clobber with each
file's EOL kept. Where an OS sandbox masks `.mcp.json` with a device node it writes nothing and
hands over **the entry alone** to merge, keeping every server it cannot see through the mask; a
whole-file body would have deleted them. An existing `agent-workflow` entry that **structurally
differs** (key order ignored) is refused unwritten.

**A veto check was built, worked, and then subtracted.** `disabledMcpjsonServers` rejects a server
in every mode, so a project can hold the entry, the enable and both rules and still have a dark
channel. Honouring it means reading that key from every settings scope the client merges, and each
scope has its own masked, symlinked, malformed and unreadable states in which a hidden deny still
yields a confident answer — three review rounds each closed one such hole and opened the next. **A
check that is wrong in states it cannot enumerate is worse than a stated limit**, so the limit is
now stated by name in the mode contract and pinned by tests: `registered` means *what this mode
writes is in place*, never *the client will load it*.

**`uninstall` learned that containment is the whole parent chain.** Guarding one named container is
a ladder with no top — close `.claude` and the next symlink moves to `.claude/hooks`, then to
`.git` — so the teardown now walks from the project root before every read and every removal, with
the project as the containment root. A surface that changes after the preflight is no longer passed
over under a successful report: a removal **refused before it touched anything** reads *left
untouched*, one that **failed part way** reads *possibly partially removed* and stops the run, and
both are fields of one typed INCOMPLETE outcome.

Also: the promptless-lane hint the gate hook delivers now names the typed tools before the CLI
lanes; `uninstall` reports both MCP seams as KEEP with the exact edit; and `doc-parity` binds the
registration's five public strings into both the mode contract and the uninstall KEEP list.

Source-size raises accepted for: the typed channel gains its registration half — the guarded mcp
writer, its read-only leaf, and the registry rows every drift guard keeps. The uninstall growth is a
15-round diff council: whole-chain containment, a typed incomplete-teardown lane, per-cause
classification.

## 6.0.0 — `grounding --plan` follows the canon it grounds: the three literal headings (AD-104; ships with engine 3.0.0 / memory 4.5.2)

**The tool required a heading the canon had deleted.** `grounding --plan` demanded `## Approach` —
the unbudgeted free-prose section engine **3.0.0** removes — so a plan written to the new capped
shape STOPped at the grounding step, and the author was pushed back into re-adding the very section
that grew the last plan to 690 lines.

> ### ⚠ BREAKING — an input that exited 0 now exits 1, and two exported symbols changed shape
>
> `grounding --plan <file>` on a plan written to any earlier canon now STOPs with exit 1, naming the
> missing heading. There is no deprecation window and no compatibility shim, which is the same shape
> this package twice sized as MAJOR — **4.0.0** (a receipt that used to be accepted is refused) and
> **5.0.0** (a `--check` that silently passed can now refuse). **5.6.0** is the converse precedent:
> it stayed a MINOR precisely because it kept the old result field as an alias, and nothing here
> keeps an alias. The incompatibility is created by the reader, so the kit takes a MAJOR for it in
> its own right — engine **3.0.0** takes one for the canon it rewrote, and the two are independent.
>
> For a programmatic consumer of `tools/grounding.mjs`: exported `PLAN_SECTIONS` changed from
> `[{ heading, optional }, …]` to a plain `string[]`, and `sliceSection(text, heading, { optional,
> label })` is now `sliceSection(text, heading, { label })`. Read the array as headings, and drop
> the `optional` option — there is no third state left for it to express.

- **`tools/grounding.mjs` — `PLAN_SECTIONS` is now the canon's three literal headings:**
  `## Goal and boundary`, `## Module ledger`, `## Verification`. Each is REQUIRED; a missing or
  duplicate heading is a loud STOP naming the heading it wanted. `## Approach` and
  `## Decisions (locked)` are gone with the canon that named them.
- **`sliceSection`'s `optional` arm went with the optional heading.** A section the canon does not
  name cannot be sliced, and one it does name cannot be absent — so the third state had no caller
  left. `sliceSection(text, heading, { label })` is the whole signature.
- Red-first: `tools/grounding.test.mjs` was rewritten to a canon-shaped fixture and a
  `core-evidence red-proof` was minted on the pre-fix tree for
  `grounding.test.mjs#extracts Goal and boundary` before the fix landed.
- The module header, `--help`, `references/modes/grounding.md` and the README row now say the same
  thing — one contract, four surfaces, each updated with the code.
- **`tools/procedures.mjs`** — the advisor's review-loop header pointed at `planning.md §9`, a
  numbered section that no longer exists; it now names the `procedures.md` *Fold + loop* anchor. The
  plan-time line "every Step that CREATES a file…" is DELETED with the Step vocabulary it belonged
  to — the declared source-size practice still rides every named-activity render, and the plan's
  *Module ledger* is where the layout is now cut to it.
- **`tools/inject-methodology.mjs`** — the outgoing methodology-slot text is appended to
  `KNOWN_PRIOR_METHODOLOGY_SLOT`, so an `AGENTS.md` still carrying the pre-rewrite pointer is
  recognised and refreshed instead of being flagged as a custom edit.
- **`references/templates/agent_rules.md`** — the lens fragment re-rendered through
  `reconcileLensText`: two per-Step clauses became per-row, and the session-continuity sentence went
  with the heuristic the canon dropped.

## 5.11.2 — the record vocabulary becomes a facade over five leaves (AD-103)

**Nothing you import changes, and that is the whole claim — now certified rather than asserted.**
`tools/flow-record.mjs` was the kit's most expensive module to read: 795 lines holding eleven of its
own section seams, from the closed record vocabulary through the field shapes, the identity family,
the two legality walks and the wrapper finding manifest. It keeps its path and its 29 export names,
and becomes a 55-line re-export facade over five single-responsibility leaves.

- **`tools/flow-record.mjs` keeps its path, its 29 export names and every one of its 30 import
  sites.** The internals moved verbatim into `flow-vocabulary.mjs` (96, the lowest leaf: the closed
  kinds, purposes, terminal lanes, seed assignment and transition table) · `flow-record-shape.mjs`
  (283, the closed per-kind field shapes and `validateFlowRecord`) · `flow-record-identity.mjs` (115,
  every answer to "what identifies this record or this set" — keys, tree identity, the canonical
  digest, the owner-scoped projection) · `flow-legality.mjs` (248, the two raw-order legality walks)
  · `flow-finding-manifest.mjs` (70). The edges run one way and the family is acyclic by
  construction; no leaf reaches a write module, so "pure form" is a structural pin instead of a
  header sentence.
- **Conservation is certified by ORDER as well as by count.** A comparator normalises both sides
  identically and then checks, per leaf, that its line SEQUENCE equals the concatenation of its
  declared source ranges in declared order — a reordering is caught, not just a loss — AND that the
  multiset over the union of the five leaves equals the pre-split module. Over the 587 executable
  lines: five sequences EQUAL, the difference EMPTY in both directions. It was then run three more
  times — against the unsplit module alone, with one leaf omitted, and with one line duplicated — so
  a comparator that could not report loss or excess could not pass for one that does.
- **The five shared grammars live in exactly one place.** `HEX64_RE`, `isHex64`, `isPlainObject`,
  `isNonEmptyString` and `refuse` are exported off-surface from the lowest leaf and used by the
  others. They are the record family's named grammars — `isHex64` IS the 64-hex digest grammar every
  consumer takes by reference — and a per-leaf copy is the only way two of them could ever drift.
  The layout suite pins that off-surface set exactly, so it cannot widen unnoticed.
- **The owning suite never moved.** `tools/flow-record.test.mjs` is BYTE-IDENTICAL and reproduces
  58/58; the fifteen named suites show an empty `git diff --name-only` in the worktree and under
  `--cached`. `test/flow-record-layout.test.mjs` (not shipped) pins the frozen 29-name surface, the
  facade-declared owner of every name, that the facade carries no logic at all, the size caps, and
  the one-way edges including their negative direction — four of its five cases were red-proofed on
  the unsplit tree before the split existed.
- **`test/package-content.test.mjs` moves its payload pin from 227 to 232 files** and names the five
  leaves: the facade imports all five, so a leaf falling out of the published tarball would break
  every flow read at load, and the pin is what says so.
- **One consumer line changed in the whole tree, and it is a comment.** `dispatch-record.mjs:15`
  cited the fail-closed rule by line number (`flow-record.mjs:22-24`); the split falsified that
  reference, so it now names the rule semantically.

Recorded size effect, reason `tranche 3: flow-record split`:

```text
  agent-workflow-kit/test/package-content.test.mjs: lines 600 → 617 (raise)
  agent-workflow-kit/tools/flow-record.mjs: lines 795 → none
  agent-workflow-kit: aggregate lines 125315 → 125669 (raise)
```

## 5.11.1 — the flow store becomes a facade over five leaves, and the direct-run guard fix finally reaches you (AD-102)

**A tool invoked through a symlink used to run nothing and exit 0 — and five of the affected tools are
declared gates.** That fix has been sitting in-repo, unpublished, since the delegation series' own
measurement came back FAIL and the fix was correctly held back from a release it should not have
justified (AD-101). It ships here, on a regular train, because it is a bug fix and every deployed
host still carries the broken form. Beside it, the flow store stops being one 827-line module.

- **The direct-run entry guard now decides by REAL PATH, in all 66 frozen sites.** The lexical form
  compared `import.meta.url` against `process.argv[1]`, which is false when the entry point is a
  symlink — so the tool did nothing, said nothing, and exited 0. Every one of the 39 kit tools now
  decides through the shipped `isDirectRun(import.meta.url)` leaf; the seven mirrored
  `references/scripts` and `references/hooks` payload scripts, which cannot reach that leaf from a
  deployed project, inline the same fail-closed realpath guard. `velocity-profile.mjs` also drops a
  vestigial exported predicate with no importer. The new `test/direct-run-sweep.test.mjs` pins list
  completeness, in-process import of all 39, the absence of the lexical byte pattern, and a SPAWNED
  symlink smoke — observed red 3/3 before the fix, so the silent-pass class is proven dead rather than
  believed dead.
- **`tools/flow-store.mjs` keeps its path, its 29 export names and every one of its 22 import sites,
  and becomes a 50-line re-export facade.** The flow-specific write side moved verbatim into five
  leaves with one responsibility each and one-way edges: `flow-chain-state.mjs` (91, the pure chain
  walk and the prior-terminal reference validator) · `flow-subset-budget.mjs` (81, the pure
  Decision-7/8 counting-context budget) · `flow-append.mjs` (309, the store's ONE write door, keeping
  the locked subset-attempt factory beside the lane it is the only sanctioned entrance to) ·
  `flow-adoption-mint.mjs` (70) · `flow-delta-proof.mjs` (307, the bookkeeping-delta custody proof).
  Nothing about the public surface moved, so nothing you import changes.
- **The split is proven, not asserted.** A line-multiset conservation check compares the pre-split
  module against the union of the five leaves and expects exactly two lines to have gained a copy —
  and it was run twice more, against the unsplit module alone and with one leaf omitted, so that a
  comparator which cannot report loss could not pass for one that does. The three owning suites are
  BYTE-IDENTICAL and reproduce 169/169; the ten named suites show an empty `git diff --name-only`.
  `test/flow-store-layout.test.mjs` (not shipped) now pins the frozen surface, that every facade name
  is the SAME binding as its leaf's export, that the facade carries no logic at all, the size caps,
  and the one-way import direction including its negative edges.
- **`test/package-content.test.mjs` moves its payload pin from 222 to 227 files** and names the five
  leaves: the facade imports all five, so a leaf falling out of the published tarball would break
  every append at load, and the pin is what says so.

Recorded size effect, reason `tranche 2: flow-store split`:

```text
  agent-workflow-kit/test/package-content.test.mjs: lines 583 -> 600 (raise)
  agent-workflow-kit/tools/flow-store.mjs: lines 827 -> none
  agent-workflow-kit: aggregate lines 124960 -> 125315 (raise)
```

Recorded size effect of the direct-run sweep that ships with it (reason: a standalone deployed script
cannot reach the kit's shared direct-run leaf, so it inlines the realpath guard — one lexical line
becomes an 11-line fail-closed IIFE; the 39 converted tool guards themselves only shrink):

```text
  agent-workflow-kit/references/hooks/gate-approve.mjs: lines 559 -> 570 (raise)
  agent-workflow-kit/references/hooks/state-block-guard.mjs: lines 425 -> 437 (raise)
  agent-workflow-kit/references/scripts/archive-changelog.mjs: lines 546 -> 557 (raise)
  agent-workflow-kit/references/scripts/archive-decisions.mjs: lines 1199 -> 1210 (raise)
  agent-workflow-kit/references/scripts/archive-issues.mjs: lines 415 -> 426 (raise)
  agent-workflow-kit/references/scripts/check-docs-size.mjs: lines 580 -> 591 (raise)
  agent-workflow-kit/references/scripts/migrate-gates.mjs: lines 722 -> 733 (raise)
  agent-workflow-kit: aggregate lines 124726 -> 124805 -> 124925 -> 124960 (raise)
```

## 5.11.0 — the fan-out half: which vehicle carries a sub-task, what a satellite is told, and what its handoff brings back (AD-100)

**A delegated thread could be recorded end to end, and the two questions around it still had no
mechanism.** The one BEFORE it — which vehicle carries this step class, and is that vehicle even
present on this host — lived in canon prose and in a remembered rule. The one AFTER it, one level up:
`worktrees` provisions a satellite and lands its diff, but nothing composed the prompt that satellite
starts from, and the handoff coming back was a convention with no rung — nothing read it, nothing
delivered what it held, nothing counted what it bought. Three new verbs close both.

- **`dispatch advise --step-class <c>`, and the same block as a footer on a form-VALID `dispatch
  check`.** It answers which vehicle carries the class on THIS host, what the ledger has recorded for
  it, and what the fallback is — and it can never decide. `check`'s exit code and FIRST line are
  byte-identical whether the advised vehicle is present or absent, and a form-INVALID contract still
  prints only its first violated field, so the advice cannot mask a refusal. Where the advice differs
  from `vehicle.selected`, it NOTEs the divergence — never a refusal — and names `vehicle.requested`
  only where that in turn differs from what the contract selected.
- **Capability is read off the filesystem, and each kind of ignorance keeps its own name.** The
  advisor module itself writes nothing and spawns nothing, and the verb's only subprocesses are
  read-only git probes: the repository top-level the cheap vehicles are anchored at, and the
  delegation store path unless `AW_DELEGATION_STORE` names it outright. It never runs a vehicle, a
  subscription CLI, or anything that writes. The execute backend resolves through the existing
  detector, the cheap vehicles through the
  presence of `.claude/agents/<name>.md` anchored at the repository top-level. That lane is
  FOUR-valued — present, missing, `unanchored` (no root resolved, so a file found here proves nothing
  against a nested shadow copy) and `probe-error` — because folding either ignorance into "missing"
  asserts something about a root the module does not know. The bundled vehicles are portable rows;
  `doc-research` renders HOST-LOCAL and names the solo fallback when absent; the harness-subagent lane
  renders ASSUMED/manual with no availability verdict at all.
- **Recorded history arrives through the ledger's existing single door**, over the closed state set
  `folded · failure-terminal · degrade-closed · open` — `open` counted separately, never as a closed
  thread. An absent store prints `history: no recorded history`; an unreadable one answers
  `history: unavailable — ` and then the store's own reason, verbatim. The advice prints either way,
  and the advisor never refuses.
- **`worktrees prompt <slug>` — the satellite's cold-start prompt, read-only — and `provision` now
  ends its report with the same composed text.** It carries the worktree path and branch, the seeded
  plan, where the shared series index lives, that landing runs from MAIN, and that the handoff is the
  one channel back. Every value is derived LIVE: the record freezes MAIN's paths at provision time, so
  a moved MAIN or a hand-edited field would otherwise put a stale RUNNABLE command in front of a
  satellite — a recorded value that no longer matches is NAMED beside the live one, and the install
  posture, which is probed on the satellite itself, carries its own cause rather than borrowing
  "MAIN moved". Commands are attributed: `MAIN $ …` / `HERE $ …`, because the landing command mutates
  MAIN — exactly what the satellite is forbidden to do — while a dependency-bearing checkout's install
  command runs HERE, and an unattributed `$` line read as an instruction to whoever held the prompt.
- **`dispatch handoff-return` — deliver, prove, then count.** It prints every user-owned fragment of
  the handoff — the content before and after `## Provision record` alike — BYTE VERBATIM, each
  fragment's OPENING boundary carrying its byte length so a fragment that itself imitates a boundary
  line cannot hide where it really ends, and names the MAIN-owned destinations that content folds into;
  the fold stays yours and the rung claims nothing about it. Its window is bound by TWO facts, because
  one cannot close it: a clean post-commit index reproduces the committed tree, so `prepared-tree`
  equality survives the commit. `land --prepare` now also records `prepared-head`, and the rung
  requires an UNCHANGED HEAD and a staged write-tree equal to `prepared-tree`, re-attesting both
  immediately before either answer. A record written by an earlier kit, carrying no `prepared-head`,
  refuses by name and names `land --prepare` as the fix. It is MAIN-side by construction and refuses
  from inside a satellite, where the shared common dir would let it measure the wrong tree.
- **One observation, recorded WHOLLY or not at all.** The `worktree-stream` numerator is the ATTESTED
  tree's blob bytes read through a fail-closed `cat-file` — never off disk, so an edit made after the
  prepare cannot move it — with component identity the canonical path. Anything unrepresentable is a
  NAMED `observation: NOT RECORDED` at exit 0: a deletion, a rename's absent old side, a symlink, a
  submodule, a non-UTF-8 path name, and a mode-only change, which has no measurable byte change at all
  and gets its own rule. A regular BINARY file is inside the domain. A number that silently omitted
  the deletions half of a landing would be worse than a named non-record.
- **A fold that lands AFTER the gates leaves those gates stale, and the fix is a printed command.**
  The rung and `references/modes/worktrees.md` carry one order: fold, re-stage, the configured review,
  `run-gates --final` over the current staged tree, `commit-guard --check`, the commit ask. "One
  writer per worktree" is stated at both points of use and in the composed prompt as the BAR it is —
  nothing new refuses a second writer.
- **Content-free evidence stops deciding commits on the two rungs where it had failed closed.**
  A degrade minted on a CLEAN tree binds the empty-payload fingerprint — the one value every clean
  moment of every repository shares — and the `#65` correlation resolved it to 19 distinct bases and
  failed closed forever, blocking every commit through `commit-guard`. The `#65` red rung and the `#64` ordering rung now
  step over content-free records and RECORD the step in the advisory channel, and `commit-guard`
  splits its content-free lanes by the INDEX rather than the payload: a dirty index means staged bytes
  the fingerprint cannot see and REFUSES, naming the `submodule.<name>.ignore` /
  `diff.ignoreSubmodules` configuration as the recovery; a clean one SKIPS the RECEIPT arms and PASSES
  while stating it attests NOTHING. That pass is scoped, never blanket — store HEALTH is deliberately
  not waived, and a flow refusal still refuses there, because neither is a correlation. The tree-bound
  correlations drop out only where the CALLER declares `treeCarriesBytes: false` — a routine
  clean-tree check still wants those rungs.
- **Seven new modules, and every moved name is re-exported.** `dispatch-advisor.mjs`,
  `advisor-matrix.mjs`, `worktrees-record.mjs`, `satellite-locator.mjs`, `worktree-prompt.mjs`,
  `worktree-handoff-return.mjs`, and `observation-builder.mjs` — the last extracted so `observe` and
  the rung build the identical record by ONE path. `worktrees.mjs` re-exports everything the leaves
  took, and the characterization claim held literally: no existing assertion or fixture in the
  worktrees suites changed.

**Known limitation, accepted.** The `observation` record's key set is closed and carries no artifact
digest, so the handoff digest and the two attested OIDs are the rung's PRINTED proof rather than
ledger fields — a later reader of the ledger alone cannot re-derive which handoff bytes and which tree
an observation was taken over. Widening a closed key set is a schema change with its own migration; it
is tracked as a follow-up.

## 5.10.0 — the bundled agy review reads the CLI's own envelope, and refuses a host that cannot honour the dispatch (AD-098; antigravity-cli-bridge 5.3.0, memory 4.5.0)

**A review used to read whatever the CLI happened to print, and recover the conversation id by
scraping the CLI's run log with a pattern its own comment called "agy's own to change".** Antigravity
CLI 1.1.13 answers `--output-format json` with one object whose `response` carries the model's
Markdown verbatim and whose `conversation_id` is a first-class field. The bundled bridge now drives
every dispatch that way and reads named fields instead of guessing — and the guess that used to rot
silently is deleted rather than hardened.

- **The envelope is transport, not contract.** The model is asked for exactly what it was asked for
  before, so the delivery-proof echo, the mandated section shape, the receipt and the "no recognized
  verdict" arm keep their semantics. On a successful run the wrapper still PRINTS the review text,
  never JSON. An unreadable envelope on a zero exit is its own loud failure (exit 5) with no receipt,
  distinct from a verdict-less answer (exit 4); a non-zero CLI exit keeps the CLI's own code and
  message, because the envelope is parsed only on a zero exit.
- **A pre-spend capability door, not a version floor.** Before anything is spent, the wrapper probes
  the DECLARED option tokens of `agy --help` for `--output-format` and `--disable-slash-commands`,
  requires `node >= 22` and the reader module, and refuses with the cost of the capability that is
  actually missing, the installed `agy` version and the recovery command. A `--help` that itself
  fails is never read as "capability present". A guessed version floor would have refused working
  installs — the release that introduced the flag is not measurable from one build.
- **The conversation id comes from the envelope; the log scrape and its `--continue` fallback are
  gone.** The UUID grammar the scrape validated is kept and applied to the field, so a missing,
  wrong-typed or malformed id stops the run before the next turn is spent instead of routing it at
  an arbitrary conversation.
- **`--disable-slash-commands` on every review dispatch.** A change-set line that begins with a slash
  command stays BODY, so the model reviews the delivered bytes rather than an expansion of them.
- **`--json-schema` was measured and REFUSED, and the reference says why.** It is not a constrained
  decode: the model answers in prose and the CLI spends a second turn asking it to restate that
  answer in schema shape. Matched control, same prompt and model, schema off vs on: 16,585 vs 33,446
  total tokens, with the structured reason coming back reworded rather than quoted. `stream-json`
  stays unadopted, with its two real gains named in the reference.
- **Node is now required for the review role** (the JSON parse lives in `bin/agy-envelope.mjs`, not
  in bash); `SKILL.md`, `setup/README.md` and the flags reference carry the requirement and the
  probed capability list in place of the old "1.1.13 or newer" line.
- **The state-block guard ships ONE vocabulary — English — and enumerates no other language.** A
  shipped phrase list is a guess about somebody else's dialogue and it never stops growing; a
  deployment whose dialogue language differs extends its own placed copy, and the mode contract
  states that silence instead of hiding it. The always-loaded rules template gains the closing
  state-block rule in the same shape: the slot LABELS stay English, because they are what lets a
  checker find the block at all, while everything written into a slot is in the project's dialogue
  language.
- **Two smaller consequences of that sweep, both load-bearing.** `lens-region.mjs` now recognizes the
  intermediate communications canon that shipped between the plain-language bullet and the
  state-block rule, so a deployment sitting on it is still detected as canon rather than flagged as a
  custom edit; and the index reader behind the size practice carries each entry's object id, so a
  consumer can read what the index HOLDS instead of what the worktree happens to show.

## 5.9.0 — the always-loaded navigator becomes something every deploy path actually creates (AD-096; memory 4.4.0)

**A fresh deployment's entry point declared `docs/ai/index.md` always-loaded, and no step ever
created it.** The navigator is generated, not templated, and nothing in bootstrap ran the generator:
a Node project was born with a pre-commit hook failing its own index check, and a project without
Node stayed quietly broken, its entry point pointing at a file nothing writes. The kit's own
fallback bootstrap carried the same gap. Every deploy and upgrade path now finishes by materializing
it, and two new guards make "the entry point only points at things a deploy creates" a test rather
than an intention.

- **A fifth project-configuration ensure: `index`.** `ensure-configs --reconcile` now regenerates
  `docs/ai/index.md` whenever it is missing or stale, so an existing deployment gains its navigator
  without a lineage bump — exactly like the config seeds. It never skips a No-Node project: the
  generator runs from the kit's own bundled copy, not the project's `scripts/`.
- **The LATE run is the authoritative one.** The agent-rules lens rewrites `docs/ai` after the
  step-3 reconcile, so `upgrade.md` documents a late `--reconcile --only index` rung at BOTH exits —
  after the lens block on the equal-head exit, at the end of step 7 on the migrated one — and the
  step-4/8 reports relay THAT line.
- **`ensure-configs --only <op>`** runs exactly one ensure. An unknown, missing or repeated
  selector is a usage error with zero writes: a run that cannot be narrowed as asked must not widen.
- **Failure says how far it got.** The index op classifies `generator-unlaunchable` (nothing ran),
  `generator-failed`, `index-probe-failed` and `index-stale-after-write`; every cause that can only
  arise after the generator ran DISCLOSES that a write may already have landed, and a claimed
  regeneration is verified by a re-probe that must ANSWER — an exit code alone would turn a failed
  probe into a false "still stale". Every relayed cause is now doc-parity-bound into `upgrade.md`.
- **The bundled generator's write is contained and atomic** (mirrored from the memory canon): a
  symlink at any level of `docs/ai/index.md` refuses, the body is published through an
  exclusive-create temp + rename, and the containment guard runs BEFORE the freshness read — a
  symlink whose target happens to hold current bytes is refused, not reported "already current".
- **Hidden mode now names the whole payload.** `KIT_OWN_PATHS` listed 14 of the 21 files a deploy
  copies into `scripts/`, so six shipped scripts besides the new one stayed visible in a hidden
  project's `git status`. The registry is complete (20 → 27) and a new test derives the expected set
  from the deploy payload itself. Known residual: a registered path is still hidden by NAME rather
  than proven ownership (`known_issues.md` → Issue-018).

## 5.8.0 — the bundled agy bridge speaks the catalog the installed CLI actually serves, and grounding stops needing a shell (AD-095; antigravity-cli-bridge 5.2.0)

**A model display string is matched exactly, so a stale one is not a documentation bug — it is a
dispatch that refuses before it spends anything.** The bundled agy bridge had been describing a
catalog captured from CLI v1.0.13 while the installed binary moved to 1.1.13. The user-facing
catalog tables and every default pin now carry bytes read off `agy models` on the live binary,
which also turned up a `Gemini 3.6 Flash` family no announcement mentioned and confirmed 3.5 Flash
is still served. (The wrapper's own header comment stays a compact family inventory and now says
so, pointing at `agy models` for the exact strings.)

- **`Gemini 3.7 Flash (High)` is the bridge default for both roles** — `agy-run` and `agy-review` —
  and joins the review wrapper's frontier set, so a council review on it stays advisory-silent.
  Asserting frontier grade for the review lane was the maintainer's explicit call, not a default
  that drifted. Any model remains selectable through `AGY_MODEL`; the sub-frontier advisory is
  still a silenceable warning, never a gate.
- **The catalog lists every served row individually.** The 3.6 and 3.5 families are enumerated
  Low/Medium/High rather than collapsed into `(Low|Medium|High)` — a collapsed row reads as a
  display string that does not exist, and pasting it fails.
- **The reference stops overclaiming the wrapper's output.** v1.1.13 adds `--output-format
  json|stream-json`, `--json-schema`, `--effort` and `--mode`; the wrapper adopts none of them, so
  the docs now say text-DEFAULT and state plainly that raw passthrough JSON rides without
  first-class parsing or validation. The old "no JSON output mode" sentence had become false.
- **`grounding.mjs --extra <text|@file>` merges orchestrator facts inside the tool.** Appending
  live judgment facts to an emitted facts payload had been a shell append four times running; it is
  now an input. Extras append byte-verbatim after the mechanical sections. The read surface is
  deliberately narrow and fail-closed: an `@file` must sit inside a PROVEN work tree (a successful
  `git rev-parse --show-toplevel` — never a `cwd` fallback) or the system temp surface, never
  inside the git dir including a linked worktree's `.git` gitfile, and it is read through the kit's
  no-follow descriptor door so a FIFO cannot block the assembler and a symlink leaf cannot
  substitute its target. Git location variables (`GIT_DIR`, `GIT_WORK_TREE`, …) are scrubbed before
  every git query, so an ambient override cannot prove a foreign tree.

## 5.7.0 — what the kit emits is now something a test executed, a claim it proved, or a command you can run (AD-092 + AD-093 + AD-094; memory 4.3.0)

**Three feedback plans, one release.** A live upgrade session on a deployed TypeScript project
returned seven items of feedback, and every one reduced to the same shape: the kit EMITTED something
— a shell command, a status line, a prescribed operation, an optimality verdict — and nothing
downstream ever ran it, proved it, or performed it. This release closes that shape end to end, and
closes it for future releases too: a kit candidate can no longer be dispatched without proving
itself against the kit that is ALREADY published.

- **The canonical coverage destination refuses by name instead of writing to the filesystem root.**
  The emitted cmd becomes `"${AW_GIT_DIR:?exported by run-gates}/agent-workflow-lcov.info"`:
  byte-identical where the runner injects the variable, a loud named bash refusal where a human
  pastes it into a bare shell — the old form expanded an unset variable to empty and sent the lcov
  to `/`. Recognition is APPEND-ONLY (`KNOWN_COVERAGE_FLAG_SETS`): every form the kit ever emitted
  stays recognized, so a deployed old-form gate is never reclassified as customized. `run-gates` now
  reads `${VAR:?…}` as a producer reference and refuses before spawning uninjected. And the emitted
  command is a FIXTURE the tests execute — asserted by running it, unset and injected both, never by
  admiring the string.
- **"Flow optimal" became a claim the advisor must be able to SEE.** Binary probes gained NAMED third
  outcomes: `gates-inert.producer-unrecognized` (a checker no recognized producer feeds, where the
  tracked-tree census says most of the tree is outside the assessable domain — the remedy is "mark
  the real producer or drop the checker", never a `node --test` prescription) and
  `gates-inert.coverage-domain-narrow` (a live producer certifying an assessable minority — converges
  only on an explicit acknowledgment, fingerprint-bound to the fact, re-firing when the fact
  changes). The census is the predicate: no census, no optimality claim. A vendored copy of a core
  check no longer stops the upgrade: the migration preserves it as a zero-diff `keep` row plus
  separately rendered verify metadata, and only a genuine id collision on the canonical checker id
  still hard-stops. On the advisor side, the source-size tool copy gets its own named outcomes —
  `source-size.adopted-elsewhere` (optional) and `source-size.id-squatter` (attention, a
  hand-apply recovery, never a stop).
- **The `lcovProducer` marker lets a declaration CLAIM a producer the closed cmd-world cannot name**
  — vitest, pnpm wrappers, any runner that writes the lcov. Only the literal `true` counts, the
  marker never widens what a RUN may certify (a marker-claimed producer that writes no lcov still
  ends `skipped-no-lcov`), and it is FORWARD-ONLY by decision: the published 5.6.0 kit rejects a
  marker-carrying `gates.json` loudly at validation (exit 5, naming the key) rather than degrading
  to a false advisory — upgrade the kit before marking (Issue-016 states all three cross-version
  axes).
- **Upgrade step 3 is a registry-owned run-list, not prose.** `tools/upgrade-runlist.mjs` owns the
  seven operation identities (`pointers` · `footprint` · `configs` · `gates-migration` · `bridges` ·
  `lens` · `bridge-settings`); the checklist in `references/modes/upgrade.md` renders from it, a
  structure test holds doc ↔ registry in both directions, and the four config "ensures" the doc used
  to prescribe as prose are ONE runnable command — `ensure-configs.mjs --reconcile [--dry-run]`,
  fixed order, create-only seeds, a CLOSED outcome vocabulary that throws on any token outside it.
  A library module invoked as a command now says so and exits 2 instead of silently exiting 0.
- **A tool-composed line a user reads is user-grade language.** Machine tokens and tool self-labels
  ride machine lines (`[tool] key=value`); alarm words render only under a DETECTED abnormal
  condition; the read-only refresh degrade states only what its re-scan PROVED (one scanner, closed
  `clean-parity`/`drifted`/`unverifiable` vocabulary) instead of an unconditional "may be PARTIALLY
  updated". The guard test enumerates every composer's outcome variants from its own closed branch
  set — a new line joins the contract by construction. The hide-footprint report now states its
  delta against the current managed block: `+N added` / `−N removed`, sets listed, `+0/−0` explicit.
- **A kit-carrying dispatch needs TWO receipts, dry-run included.** Beside the candidate smoke
  (packs the candidate, installs it into a foreign fixture, asserts the advisor sees what this
  repo's own suite cannot show), `scripts/release/cross-version-gate.mjs` installs the PUBLISHED kit
  `@latest` and asserts the three Issue-016 axes BY NAME — `schema-accept` / `execution` /
  `producer-recognition` — with the conditional arms decided by comparing the probed published
  version against `MARKER_AWARE_SINCE` (fixed forever at `5.7.0`, the first marker-aware kit), never
  inferred from the accept itself. Both receipts are HEAD-bound and field-validated; an unreachable
  registry refuses loudly with no receipt.

## 5.6.0 — a source-size practice your project declares, and a record that is debt rather than permission (AD-091; engine 2.1.0)

**A big module is expensive long before anyone calls it a problem, and nothing in the kit ever said
so.** This release adds the practice: a checker your project declares scope for, a cap it can hold
you to, and — for the files already over it — a recorded baseline that can shrink for free but can
only GROW with a written reason. Nothing is guessed and nothing is imposed: a project that declares
no scope gets no cap, and the one manual step is a scope file you author from the starter template
the tool prints — its `roots`/`extensions` placeholders are deliberately invalid until you replace
them. With a valid, judgeable scope, `--adopt` then mints the record and attempts the gate
declaration, reporting the second half if it is refused.

- **`source-size-check.mjs` — the checker, and it refuses rather than assumes.** In scope is what
  you DECLARE: git-tracked files under your roots, with your extensions, minus your excluded
  prefixes. New files stay within 400 lines and 1000 bytes per line by default (both overridable,
  because a multi-KB single line hides from a line count). There is no default root list, no default
  file-type list and no content sniffing — a fixed extension list would silently exempt every
  language it forgot. Run it with no config and it tells you the exact path to author and prints a
  template; the placeholders in that template are rejected by the validator until you replace them,
  so the printed starting point can never be pasted into a scope that matches nothing and passes.
- **A recorded size is DEBT, not permission — that is the whole design.** Adopting on a real
  codebase records today's oversized files instead of demanding a refactor you did not plan. From
  then on the record only moves under rules: it may not grow without `--reason "<text>"` (recorded
  verbatim in the entry it raised), it may not sit ABOVE what the tree now measures (a stale record
  is headroom nobody earned, so the checker tells you to tighten it), and it disappears when the
  file finally comes back under the cap. A record whose file is GONE is an error — that is what
  makes a split or a rename visible rather than silent. **Every declared root also carries a line
  budget**, so splitting 3000 lines across six modules buys exactly zero headroom.
- **Every ratchet refusal hands you the next step, and it is a step this build can actually
  perform.** Shrunk below the record? You get the regenerator command exactly as it should be pasted
  — no reason asked, because shrinking is progress. Growing something? You get the same command as a
  template with the reason placeholder and a plain statement that it is required: the tool cannot
  invent your reason. On a project path that would not survive quoting, no command is printed at all
  — the file, the actual, the allowed and the manual lane are stated instead, because a rendered
  command that runs somewhere else is worse than none. Inputs the checker cannot judge at all — a
  malformed config, a failed git enumeration — exit 2 stating what is unusable, with no rendered
  recovery command.
- **Adoption is one consented line.** `--adopt --reason "<text>"` records the baseline AND declares
  the gate in `docs/ai/gates.json` in a single step, is idempotent once adopted, and reports exactly
  what it did and did not do if the declaration is refused. Existing projects meet it as a
  Recommendations item at upgrade; new ones meet it the same way on their first upgrade.
- **The practice arrives BEFORE the code, not after it.** The plan-authoring and plan-execution
  procedure renders now print your declared caps, your recorded debt and the reason the caps exist;
  the checker's green line says the same thing on the enforced path. The point is a layout decided
  while a plan is written, with the gate as the backstop rather than the teacher. A project that
  declares no practice gets no invented
  limits: the render's declared-practice block stays empty and `gates-init` offers no candidate. The
  canon rule it does still print is conditional by construction — no declared cap, no limit to
  state.
- **The gate declaration learned where to place things.** A consented non-checker gate is now written
  BEFORE a trailing canonical coverage checker instead of after it, which is what makes adopting on a
  final-capable declaration work at all; entries you already declared are never reordered. The fill's
  result gained `placed`, and `appended` remains as an alias of it.
- **Scope, counting and the gate matcher live in a pure read core**, so the surfaces that ask about
  the practice — the advisor, the gate declaration, the procedure render — never reach the writer.
  Counting is pinned by literal fixtures: LF, and the CR of a CRLF, never count; a file with no final
  newline still counts its last line.
- **Housekeeping shipped alongside:** `flow-check.mjs` became a 254-line facade over two pure
  decision modules and a git-I/O leaf (the decision cores and the evidence rungs, plus the git lane
  that is deliberately the only one allowed to spawn `git`) with its behaviour and its declared gate
  command unchanged — the first tranche of the cleanup this practice arms, and the first proof that
  the record notices a split.

## 5.5.0 — delegating a sub-task stops being a feeling and becomes a record (AD-090; codex-cli-bridge 3.5.0, antigravity-cli-bridge 5.1.1)

**"How much does handing this off actually buy?" had no answer, because nothing wrote the answer
down.** A delegated task went out, something came back, and whether it was worth it was a judgement
made from memory. This release gives the handoff an **identity**, a **deadline** and an
**accounting**: the wrapper that runs your delegate now claims its work before spending anything and
publishes what it can prove afterwards, and the kit absorbs that into an append-only ledger you can
read back per task class. The number it reports is deliberately hard to fake and easy to refuse — it
would rather print INELIGIBLE with a reason than a figure it cannot stand behind.

- **A delegated run now has a name, and the name is claimed BEFORE the money is spent.** Pass
  `codex-exec --nonce <n>` and the wrapper writes a reservation beside the ledger, atomically and
  no-clobber, before it starts the CLI: a second dispatch on the same nonce refuses while it is still
  free to refuse. At exit the reservation is replaced by the finished receipt, and the ORDER is the
  guarantee — the delegate's report is published first, the receipt last, so anything that has
  arrived always has a complete report behind it. A run that cannot publish exits nonzero and says
  the tree is dirtied rather than leaving you to discover it. **An invocation without `--nonce` is
  byte-for-byte what it always was**: no reservation, no receipt, no extra process.
- **Five new verbs on `dispatch` — four that write, one that only reads — and none of them invents a
  second rulebook.** `open` puts a thread on the record with every mint-time field copied from the
  task brief's own header; `await` waits for that one dispatch to answer; `return` absorbs the
  wrapper's receipt; `fold` is the acceptance; and `degrade` closes a thread that never earned one,
  on the record and with its reason. The ledger's
  existing preflight stays the single legality door — the four WRITER verbs assemble a record and
  pass its refusals through in the store's own words, while `await` writes nothing at all.
- **`dispatch await` waits, and a wait that ends without an answer authorizes nothing.** Only the
  FINISHED receipt satisfies it; a run still holding the nonce means keep waiting; an artifact from a
  neighbouring feature refuses rather than pretending to answer. The bound is the deadline recorded
  when the thread opened — not a fresh timer per wait — so `--timeout` defaults to the time actually
  remaining, and while nothing has arrived and the dispatch is still inside its deadline one reaching
  past it is refused rather than quietly shortened; a terminal receipt already on disk returns
  ARRIVED before any bound is evaluated at all. An unanswered wait exits **3**, names which bound
  ended it, and says in as many words that **no writer slot was released**: it is a question for you,
  never permission to dispatch again.
- **The metric refuses rather than flatters.** The two sides of the ratio are different byte
  quantities — the numerator sums the image bytes of the returned objects, the denominator is the
  framed bundle of the change set's payload and its report — bound not by one buffer but by one
  observable change set: the same HEAD→index→worktree domain, bracketed by digests that refuse when
  drift is detectable. Start from a dirty tree and the result is recorded INELIGIBLE by name instead
  of counted. A change set carrying a binary, a non-regular path or a submodule is REFUSED outright
  at `return` and `fold`, because the shared fingerprint carries no content for those and their bytes
  could move underneath it. Gate output is not accounted at all in this version, and the mode doc
  says so rather than leaving you to find out.
- **`aggregate` reports one wave and refuses to guess.** Per task class it prints the finished
  threads with the inclusion rules applied — a folded success with provable bytes contributes its
  ratio, one whose bytes are unprovable is excluded from the mean but still counts in the first-pass
  rate, and a failed, degrade-closed or acceptance-failed thread counts as a real zero. Below the
  registered minimum nothing is computed. No pre-registration, an unfinished thread, a recorded
  refusal-to-delegate, an ambiguous wave: each stops the computation by name.
- **Both bridges ship a version anchor.** Every wrapper that stamps a version into a receipt now
  declares it on one marked line — at least one per bridge, at most one per file, and the requirement
  follows the USE, so a wrapper that never reads the constant is not asked for one. Every scalar
  `AW_BRIDGE_VERSION=` or `+=` occurrence anywhere else in a shipped `bin/*.sh` — comment, help text
  and heredoc body included — is refused by the version-sync verifier. What it deliberately does not
  model is stated rather than implied: a form that sets the name WITHOUT that literal token — an
  array-element setter, a spaced arithmetic assignment, an eval-constructed name — is out of scope,
  so this closes the drift that actually happened, not every drift imaginable.
  agy's wrapper gains only that marker — hence the PATCH — while codex's gains the whole dispatch
  identity.

Honest limits, all stated where they bite rather than in a footnote: a receipt is forgeable exactly
like every record in this family, so what these doors defend against is a buggy or interrupted
producer and never a hostile one; the fold's binding is equality of the visible canonical payload,
which is a change detector rather than a cryptographic identity of the tree; and at most ONE in-tree
delegated dispatch at a time remains a bar you keep, not a mechanism that enforces it.



## 5.4.0 — a check that certifies nothing now says so, and the render stops promising what no host guarantees (AD-089)

**A gate matrix could run green while verifying nothing, and the kit itself was what built it.**
Neither declaration path ever wired a coverage PRODUCER, yet both declared the coverage CHECKER — so
a fresh `gates-init` and an `upgrade` alike could leave a project whose `--final` prints three
`PASS`, `lcov-sha256=none`, `attested=yes`, `status=ok`, exit 0. The honest signal existed on one
inner line; it reached no surface a consumer keys on. This release stops both kit-owned declaration
paths from ever ADDING a producer-less pair, makes the withheld verdict travel, and stops the
autonomy render asserting host behaviour it cannot know. A pair you declare by hand stays yours —
the kit reports it, it never removes it. Nothing gains a state: exit codes, the `status=` token, the
receipt `status` enum, `--final` acceptance and the commit-guard disposition are untouched, so an
optional-coverage project never goes red by surprise.

- **Neither kit-owned declaration path ADDS a coverage checker without a producer.**
  `gates-init` wires the lcov reporter flags onto the one allowlist suite body that produces
  coverage unaided, WITHHOLDS the `coverage-check` candidate with a named reason when neither the
  offer nor the existing declaration carries a producer, and — this path alone — refuses at WRITE
  time on the MERGED declaration, because an offer-level check alone still let
  `--apply --only coverage-check` write a dead checker, still let a producer land after an
  already-last checker, and still let a SECOND canonical checker in under a different id. The
  ordering refusal names ORDERING as the cause, so you reorder instead of concluding the producer
  was rejected. `migrate-gates` stops adding the checker into a producer-less declaration and
  reports an already-declared one as INERT — loudly, with the remedy, and removing nothing for you.
- **One CLOSED producer predicate, shared by every consumer.** Recognition covers the full command
  forms the kit itself emits — never a substring probe, because `echo "$AW_GIT_DIR/…"` or a
  half-written flag set would pass one. The tail rule is a POSITIVE path-shaped grammar rather than
  an operator blocklist: `node --test <flags> && rm -f <lcov>` runs the suite and then deletes the
  file, so an open-ended tail would certify a producer that leaves nothing behind. The residual is
  stated in the source rather than papered over — the screen judges source bytes, so the claim is
  "configured with the reporters", never "the lcov survives the command"; a run that produces none
  is still caught honestly at runtime as `skipped-no-lcov`.
- **`attested=` binds to the BYTES consumed.** A run that read nothing never certifies, however
  valid its final-run context. The field states that a VERDICT WAS ISSUED — not that coverage
  passed — so a valid handshake over uncovered lines still reads `yes` and still exits 1.
- **The summary line carries a new closed `coverage=` field** — `certified` / `not-run` / `none` /
  `unknown`, one value defined for every run outcome — and the checker's table row names a withheld
  verdict. Both are derived by CROSS-READING the checker's two anchored machine lines, so a missing,
  duplicated or self-contradicting pair reads `unknown` rather than `certified`. The `--final`
  receipt records the run's own token, and `core-evidence summary` renders the qualifier FROM it
  instead of guessing from `lcovSha256` — which says what a receipt binds and never whether a
  verdict was issued. A pre-5.4.0 receipt is named as a legacy receipt, never as a claim about what
  it read.
- **New advisor item `gates-inert`** for a declaration that runs green and certifies nothing, with
  two causes and two remedies. Cause A — a canonical `coverage-check` with no producer BEFORE it
  (none at all, or one declared after it, which writes the lcov too late and lets stale bytes be
  certified) — is HAND-APPLY, since the append-only fill cannot reorder an existing declaration.
  Cause B — every declared gate is one of the kit's own checkers — renders the consent-gated
  `gates-init` preview. Cause A decides through the SAME producer-before-checker rule the
  `gates-init` fill enforces at write time — one home, so the advisor and the fill cannot drift
  apart; cause B is advisor-only, with no refusal path behind it. `--final` acceptance is unchanged
  either way: it still requires exactly one canonical coverage checker declared last, and it never
  inspects producers. `flow optimal` no longer renders over either cause.
- **Every settings-derived RUNTIME claim in the autonomy render is now host-conditional.** Not only
  the bridge-tier exclusion: `allowWrite`, `allowedDomains` and foreign exclusions are all claims
  about what a HOST does with a settings key, and whether a host honours them is runtime-unknowable
  — this kit's own mode doc has recorded that from live observation, while three separate surfaces
  went on promising the bridge wrappers run outside the sandbox. The classification is unchanged;
  only the unconditional promise is gone. The `allowWrite` degrade now resolves its entries
  (tilde, relative and absolute, on segment-aware containment shared with the advisor's
  worktrees-dir lane) and NAMES the external survivors instead of counting them — an entry pointing
  inside the repo or `$TMPDIR` is no longer reported as an `fs_outside_repo` weakening at all, and
  an unreadable value is its own UNVERIFIABLE class that asserts no weakening.
- **The bundled `codex-cli-bridge` mirror moves to 3.4.1** — a bundled-only bump carrying the fixed
  `codex exec resume` argv, so the changed bridge bytes in this tarball ship under a version of
  their own instead of silently.

Upgrading an existing project: nothing breaks and nothing is rewritten for you. If your declaration
already carries the dead pair, `status`/`upgrade` now say so and hand you the remedy — the reorder
case deliberately stays hand-applied.

## 5.3.0 — a check must speak where it is built to speak: the two silent checks (AD-088)

**Two shipped checks stayed SILENT at exactly the point they exist to speak** — one a GATE that
refuses and blocks a commit, one a WARNING that never changes an exit status. They were one
sentence, so they ship together.

- **The `flow-check` gate stops demanding the receipt its own run will write.** A red final on the
  current base was cleared only through a LATER completed retry — but `run-gates` appends the final
  receipt only after every gate has run, so the in-matrix `flow-check` could never see the receipt
  its OWN run would write, and each `--final` on an unchanged base minted red N+1. No number of
  rerun-causes converged; the only exit was a hook bypass. The `#65` rung is now consumer-aware, the
  same lane split the flow→final comparison already applies one arm away: on the `gate` lane a
  current-base red is
  ALSO answered by a provable IN-PROGRESS retry — an authoritative `rerun-cause` naming its attempt
  and binding the current fingerprint, a `final-start` at that fingerprint ordered strictly after
  that red whose attempt has no completed final, and that fingerprint correlating to exactly ONE
  base, the current one. Inside a real final run the conjunction holds by construction; a standalone
  check on a quiet tree still refuses.
- **`commit-guard` is unchanged.** It keeps the strict completed-retry demand, so the commit
  boundary still sees a real receipt. The rung's own `consumer` defaults to that strict lane, the
  relaxation is opt-in by EXACT match, and a tree whose fingerprint is unresolvable or ambiguously
  base-correlated never relaxes.
- **The interrupted-run residual is stated, not papered over.** An interrupted final run leaves the
  same record shape with no live run behind it, so a standalone `flow-check --check` reads PASS in
  that window. It authorizes nothing — the commit boundary refuses that shape twice over,
  independently — and the rung's own source comment says so, pinned end to end by a fixture that
  asserts all three conditions at once.
- **The bundled `codex-cli-bridge` mirror moves to 3.4.0** — its nested-sandbox scan now runs on
  every completed run, not only a failed one, so a delegated run that SURVIVES the failure and exits
  0 is no longer silent about it. On a successful run, it warns when the scanner recognises the
  expected per-item shape — both tokens inside the `aggregated_output` of ONE `command_execution`
  with a proven failure. The heuristic is biased toward under-firing on ambiguous or schema-drifted
  input: field reordering stops the match, and only the first matching item on a line is judged.
  The exit status deliberately stays 0 there — a heuristic scan must never gain the power to refuse
  real work.

Evidence: an end-to-end fixture drives a caused red at the current tree through ONE real
`run-gates --final` to a GREEN newest-authoritative final and a passing `commit-guard --check` — the
test that would have failed before this release.

## 5.2.0 — the flow machinery ships whole: recorded subset budgets, flow-bound finals, the round arms, and the dogfooded pipeline (AD-086)

**Everything the flow series built after 5.1.0 lands as one wave** — the record vocabulary, the
fd-custody store, chain identity + `flow-check`, `set-flow` arming, receipt-deadline + wrapper
finding manifests, and this release's closing moves. The flow schema (`schema: 1`) was never
published before, so every schema move below arrives migration-free.

- **`--pre-review` under an ARMED flow is a RECORDED lane** (new store-global `subset-attempt`
  kind): every subset run appends an attempt with a lock-computed monotone `attemptIndex`; the
  run producing the SECOND red at a key completes, records it, and exits red printing the
  diagnosis rule; a third attempt requires a recorded, byte-distinct `--diagnosis`; past three
  reds only a recorded fresh-eyes consult verdict reopens the key — every stop is self-servable,
  never a wait-for-a-human. A `pregateExclude` change opens a fresh counting context (new
  `subsetDigest`), and an unarmed repo's `--pre-review` stays byte-unchanged (characterized).
- **`run-gates --final` binds the flow store to the release decision** (AD-086 D10): the minted
  `final` carries an OPTIONAL `evidenceHashes.flow` — the owner-scoped projection hash — with
  projection movement under the run an `integrityFailure`; `commit-guard` (its lane only, after
  the dead-green selection) refuses a green final whose hash no longer matches the live
  projection, and an armed flow whose latest green final LACKS the field fails closed naming the
  fresh-`--final` remedy. No `EVIDENCE_SCHEMA_VERSION` bump: the released 5.1.0 validator accepts
  a flow-bearing final (proven against `4b08ace` worktree bytes, both directions).
- **The writer's round machinery arms**: `round-open` (pre-dispatch mint — per-backend watermark
  + fresh nonce, printed as pasteable dispatch + `receipt-deadline` lines) · `round-land`
  (arrival binding — receipt/manifest digests computed FROM the files; foreign, ambiguous,
  malformed, or symlinked artifacts refuse) · per-finding `--dispose` ledgers ·
  `freeze`/`unfreeze`/`converged` with completeness walks · `internal-attestation` refusing
  while any in-flight plan lacks an adopted chain. Caps (3 rounds/cycle, 1 unfreeze, the
  redesign valve) enforce at the arms; an over-cap mint requires a recorded `--justification`.
- **SECURITY — the receipts reader no longer follows symlinks** (new `fs-read-nofollow` leaf): a
  symlinked/FIFO/directory receipts path surfaces as a loud `readError` through all four
  consumers (review-state, core-evidence summary, flow-writer, flow-check) instead of content or
  an empty success. The 5.1.0 reader read straight through a symlink — this is the one behavior
  change for a conceivable existing loop, and the documented `AW_REVIEW_RECEIPTS` regular-file
  lane is untouched (suite-pinned), so it ships as a flagged security fix, not an API break.
- **Bridge bumps ride the kit mirrors** — codex-cli-bridge **3.3.0** · antigravity-cli-bridge
  **5.1.0**: an additive `--nonce <n>` flag on both review wrappers — the plain-argument lane
  onto the existing `AW_REVIEW_NONCE` seam for hosts whose dispatch policy has no env-prefix
  form (one seam: a disagreeing flag+env pair refuses pre-spend; a nonce-less run adds no nonce
  field and mints no manifest — the `wrapperVersion` field every receipt carries moves with the
  release), and a manifest-mint FAILURE whose temp unlink also fails now names the orphan
  path on both failure codes.
- **Smaller rungs**: the veteran-store arming fence (#65 — arming a store with pre-flow red
  finals no longer bricks `flow-check`; reds scope to the earliest own adoption instant,
  fail-closed edges) · mixed declared+undeclared delta forks name the undeclared path ·
  `velocity-profile` credential floor null-guards an unparseable harness version (was
  fail-open via `null >= 0`) · `set-flow` empty/duplicate `pregateExclude` ids exit 2 at parse
  time · the read surface's import closure is pinned write-free and acyclic
  (`read-graph-purity.test.mjs`) · suite file-URL paths go through `fileURLToPath` (Windows).
- **The pipeline is dogfooded end to end**: a permanent hermetic tracked-`docs/ai` fixture
  (`flow-dogfood.integration.test.mjs`) drives the REAL CLIs through set-flow → adoption →
  subset-attempts → two nonce-bound rounds → bookkeeping-delta + refresh → freeze/converged →
  `--final` with `evidenceHashes.flow` → guard PASS → the D10 post-final-append refusal — plus
  the second-red stop pair and the foreign-worktree advisory lane. This repo itself released
  under the armed flow.

## 5.1.0 — the config learns to carry the flow block before anything writes one (AD-085)

**Upgrade this before any flow feature arrives — that ordering IS the release.** The shared
`docs/ai/orchestration.json` is read by every collaborator's kit, and the validator is strict on
purpose: an unknown top-level key fails the config load loudly (exit 1) and reddens that machine's
entire gate matrix. The upcoming orchestration-flow feature adds a `flow` block to that file, so
the fleet has to tolerate the block before the first writer exists. This release is that
tolerance, shipped first and alone.

- `orchestration.json` may now carry a reserved `"flow"` object whose `"schema"` is the NUMBER
  `1` (`FLOW_SCHEMA_VERSION`, exported — flow-aware releases import it, never re-type it). Every
  other byte of the block is deliberately uninterpreted: nothing in 5.1.0 reads it, nothing
  writes it (the writer arrives with the flow store).
- Refusals stay loud and name the contract: a non-object `flow`, an absent or unknown `schema`,
  and the STRING form `"1"` each fail with the accepted version in the message; every other
  unknown top-level key refuses exactly as before.
- No writer change was needed for safety: `set-recipe` runs and the `_README` refresh carry a
  present `flow` block through JSON-value-equal (content-preserving, not byte-preserving —
  characterized for no-op runs, real slot changes, and all three README-refresh arms).
- Honest limit, doc-parity-bound so it cannot be reworded away: this release enforces NO version
  floor against a pre-flow reader — a kit older than 5.1.0 that meets a `flow` block still fails
  loudly. Tolerate-first ordering is the only mitigation until enforcement arms on the
  `set-flow` path (a later release); `references/modes/procedures.md` states both halves on its
  contract lines, pinned by two new doc-parity bindings.
- Groundwork pinned green: the floor mechanics the rollout leans on (the four `semver-lite`
  consumers, including the installer's never-downgrade lane) are characterized, and the
  characterization surfaced a `null >= 0` coercion trap the future arming floor must guard —
  queued, with the guarded comparison shape documented in the test.

## 5.0.0 — the deployed rotation gates fail closed (memory 4.0.0 mirrored; AD-084)

> ### ⚠ BREAKING — inherited from memory 4.0.0
>
> The kit deploys the archive scripts into every consumer's `scripts/`, so it inherits the memory
> 4.0.0 findings-contract change: a rotation `--check` that silently passed over unparseable
> content now refuses with `file:line` and a remedy. The refusal IS the fix arriving — see the
> memory 4.0.0 changelog for the full contract and the upgrade notes.

- `references/scripts/` mirrors memory 4.0.0 byte-for-byte: the shared `markdown-blocks.mjs`
  tokenizer (NEW file — deployed alongside the archivers on every path, including
  `migrate-adr-store --apply` companion-seeding), the fail-closed `archive-changelog.mjs` /
  `archive-issues.mjs` / `archive-decisions.mjs`, and their suites.
- `references/templates/changelog.md` + `known_issues.md` fallback copies follow: ISO taught on
  both `{{DATE}}` consumers; the known-issues resolved shape taught inside a fenced sample in the
  file preamble with a line-leading ISO-dated `**Resolved:**` field; the exact pre-5.0.0 template
  example section is recognised as an inert blank, so a legacy deployment's gate stays green.
- The deployed pre-commit template-seed test gains a stated deployed-context skip (a consumer has
  no `../templates`), so a consumer's pre-commit can never ENOENT on it.

## 4.5.0 — the ADR-store migration finds the projects that could never hear about it (AD-083)

**If your project still keeps its decisions in one big archive file, this release is the first thing
that will actually tell you so.** A whole class of projects was invisible to the old check.

**1. The old-layout check stopped guessing from filenames.** It used to say «old layout» only when a
retired `docs/ai/history/decisions-archive*.md` file was on disk. A project that never grew one — its
decisions file simply never got big enough to roll over — was reported as having nothing to do, and
running the migration greeted it with *«a fresh new-scheme tree»*. Its own pre-commit check agreed:
«OK — every tier is within its cap», forever, describing a retired layout as healthy. The check now
looks at the rotation script your project actually deploys: the current one knows about the
`docs/ai/adr/` store, the older one does not. That is a fact about your tree, not a guess — and it
deliberately stays quiet for two groups it would otherwise nag wrongly: projects whose current script
already reds their own commit with an actionable fix, and projects that run no Node at all.

**2. `migrate-adr-store` now finishes the job on those projects, and can always be re-run.** On a
project with no archive file to explode it snapshots, refreshes the enforcement scripts and seeds the
store (`docs/ai/adr/` + the navigator + a regenerated `docs/ai/index.md`). Interrupt it anywhere and
run it again: a store folder alone is no longer mistaken for «done» (the navigator has to exist and
your own check has to pass), the script refresh is re-planned in full each run, and a failed index
regeneration now fails the run loudly instead of reporting success. The preview earns its go-ahead —
it runs exactly the checks the real run does and writes nothing.

**3. `upgrade` stops saying «flow optimal» to a project on the old layout.** The recommendations
section now carries the migration as an item. It is HAND-APPLY on purpose: the one-liner it hands you
is the **preview**, and the real migration is a separate step you run only after seeing the plan and
agreeing to it — this crossing overwrites and deletes files your project already has, which is why it
never rides the ordinary one-click apply. Honest limit, stated plainly:
this reaches you through `status` and `upgrade`, so it mechanizes a door you already walk through — it
is not a new one for someone who never runs either.

## 4.4.0 — the guard stops charging you for answers it already has (AD-082)

**If the agent keeps asking you to approve its own `2>/dev/null`, this release is for you.** Two
things changed, and neither refuses anything.

**1. The ask now talks to the AGENT, not only to you.** Until now, when the guard stopped a read
carrying a redirection it explained itself in *your* approval dialog — and the agent that composed the
command never heard a word of it. So it composed the same shape again next turn. The ask now also
carries a hint back to the agent naming the lane that would not have prompted at all. Nothing is
blocked and nothing new is approved; if your host does not support the field, you get exactly the old
behaviour. **You should see the same class of prompt arrive less often, not disappear** — the honest
claim, stated because the alternative would be a promise this cannot keep.

**2. Two lanes so several small questions stop becoming one composed shell.**

- **`path-inventory.mjs` (new).** Does this exist, what type is it, how big, how many lines, what is
  in that directory, what does this small config say — for any number of paths, in ONE call, promptless.
  **A path that does not exist is a normal answer** (`exists:false`, exit 0), because "does either of
  these exist" is a question whose interesting answer is "no", and a tool that errors on it sends you
  straight back to writing a shell one-liner. Symlinks are reported by type and never followed;
  binaries are reported, never decoded; every bound names itself instead of truncating quietly.
- **`repo-search.mjs --paths-file`.** The pattern half already had a file lane; the TARGET half did
  not, so a path containing a backtick or `$(` could not be searched without a prompt however you
  quoted it. Now it can. Both lane files are excluded from the search itself, by real path.

**What you must do to get the promptless part.** Re-run `/agent-workflow-kit velocity --kit-tools`.
Allow rules are values already written into your `.claude/settings.json`; upgrading the kit does not
edit them. The advisor now tells you exactly which entries you are missing.

**Also in this release:** the guard's recovery advice is derived per tool (it used to name
`--pattern-file` for every scanned tool, which was wrong the moment a second one existed), and it now
names both possibilities — pass the byte out of band if it is part of an argument, drop it if it is a
real redirect — because the guard cannot tell those apart and should not pretend to.

**One consequence worth knowing about.** The guard's scanned-tool match is a substring match across
the command, deliberately inclusive because an over-match only ever costs an extra prompt. Adding a
second tool extends that: a command that merely MENTIONS `path-inventory.mjs` and carries a
redirection now asks where it previously got no decision at all. That is the same licensed over-ask
`repo-search.mjs` has had since 4.2.0, on one more path string.

**One rule worth knowing if you pass paths to either tool.** A target must name exactly one thing:
no empty value, no NUL byte, no `..` component (Node collapses it before the filesystem is consulted,
so the tool could answer about a different file than you named). A trailing `/` or `/.` is not
rejected — it asserts "this is a directory", exactly as it does to your shell. Awkward names are
still supported: spaces at the edges, backticks, control bytes — that is what the file lanes carry.

**Not in this release, deliberately.** A guard rung that DENIES instead of asking was designed,
reviewed and withdrawn — for the second time — because a command substitution can embed an arbitrary
command with no separator byte, so any such refusal can destroy work it never meant to touch. The
guard still never denies.

## 4.3.0 — the coverage gate no longer certifies evidence it cannot bind to your tree (AD-081)

**Read this if you have ever run `coverage-check --check` on its own.** Until now it read whatever
LCOV happened to be at the fixed path and gave you a verdict. Nothing tied that file to the tree it
was judging.

**The harmless direction is the one you may have already seen:** you add tests, re-run the checker
alone, and it prints the *identical* failure list and the *identical* `lcov-sha256` — because the
LCOV is produced by your `unit-tests` gate and nothing regenerated it.

**The same mechanism prints a false PASS,** and that is why this shipped as a fix. Run the suite,
append one executable line, re-run the checker alone: it certifies "every changed Node line is
covered". LCOV carries no executability signal, so a line that did not exist when the suite ran has
no `DA` entry and reads as *non-executable* — nothing to cover.

**What changed: a coverage VERDICT is now an outcome of `run-gates --final`, and nowhere else.**
That run already owns the artifact end to end — it deletes the LCOV before any gate starts, so inside
it "this came from this tree" is a fact rather than a hope. It now mints a random nonce and records
the attempt as a one-way commitment over `{nonce, tree fingerprint, base}`; the checker recomputes
that commitment and refuses to certify without it. The commitment is also the only place your base
commit is bound, so an identical dirty diff at a moved `HEAD` no longer looks like the same tree.

**Three outcomes replace two — and your findings are unchanged:**

- inside `--final` → the verdict, exactly as before;
- anywhere else → `attested=no` and `NO VERDICT`, exit 0, with **every finding still printed**;
- a context describing a different tree, or matching no recorded attempt → `REFUSED`, exit 1.

**Uncovered lines still exit 1 and are still listed `file:line`.** Nothing that was red turns green;
only the *attestation* is withdrawn where it was never earned — which is why this is a minor release.

**Two more places where a green could hide:** the runner no longer trusts the checker's exit status,
because that code is 0 both when it certifies and when it withholds — it now reads one anchored
`attested=` line, so **a run that actually consumed an LCOV can no longer mint a green receipt
without certifying it**. (A run that produced no LCOV at all still records a green receipt with
`lcovSha256: null` and a loud `skipped-no-lcov`, exactly as before — that path is unchanged.) And a
plain run prints the withheld verdict aloud instead of leaving a PASS row standing over a claim
nobody made.

**Stated honestly — what this does NOT cover.** Whoever runs both processes can still forge the store
or the code; that is the same self-discipline posture the receipts have always had. And "the run owns
the artifact" is exclusive **by convention over a fixed path, not enforced**: if something else writes
that path while a `--final` is in flight — a second `run-gates`, a hand-run `--only unit-tests`, an
orphaned test process — the verdict can still land on evidence this run did not produce. Closing that
needs a per-attempt artifact path, which means your `unit-tests` gate cmd would have to reference
`$AW_LCOV_FILE`; it is queued rather than rushed into a release, because this is verification code.
Your base commit is likewise persisted nowhere, so `commit-guard` stays fingerprint-only.

**What IS gone** is the false green that needs no second process and nobody trying: evidence that
simply predates your edit. That is the case that was observed live, and it is pinned by a regression
test that was watched failing before the fix existed.


## 4.2.0 — a search whose pattern contains `>` no longer has to ask (AD-080)

**Read this if you have ever approved `grep -rn "=>" src`.** 4.1.0 explained why that prompt cannot
be fixed inside the guard. This release stops routing the search through the guard at all.

**New: `tools/repo-search.mjs`** — a literal, read-only repository search with two lanes.

- `--pattern <literal>` for an ordinary pattern.
- `--pattern-file <path>` for a pattern containing `>`, `` ` `` or `$(` — the bytes the residual scan
  actually matches (`|` and `&&` do not trip it; they only take a command off the compound
  read-lane). Write the pattern with your host's file-write tool and pass the plain path. **The
  pattern's bytes never enter the command string**, so the scan has nothing to scan. That is not
  obfuscation — encoding would disguise bytes that stay on the shell surface where bash can still run
  them; these leave the surface entirely.

**You do not have to remember which lane to use.** The tool's invocation prefix is now in the hook's
scanned list, so picking the inline lane for a byte-carrying pattern earns a refusal that NAMES
`--pattern-file`. A wrong choice costs one guiding prompt; it never costs silence.

**The hook gained coverage, it did not lose any.** A non-core command never reached the residual scan
before — that is exactly why a plain kit tool is promptless — so a real redirection or command
substitution on this tool's own invocation would have gone unexamined. It is examined now, by the
UNCHANGED scan run over one more prefix. Nothing about what a byte MEANS was re-litigated; AD-079
stands, and the tool is deliberately NOT in the seeded read-only core, so it inherits no compound
read-lane allow.

**Scope, kept narrow on purpose.** Literal search only — an arbitrary synchronous regex cannot be
bounded by checks between work units, so the class is removed rather than mitigated. Only regular
files are read (a FIFO or device read hangs and defeats every bound). Any bound that fires returns a
structured `incomplete` naming which bound it was — never a silent empty result. The pattern file is
excluded from its own search by resolved path, so an exotic query cannot match itself.

**Honest residual.** Nothing forces the lane on a caller who ignores it: a bare `grep` prompts exactly
as before. A literal inline `$(` is still indistinguishable from an active one, permanently — use the
file lane. Bytes in search PATHS still over-ask. And promptlessness rests on your settings honouring
the tool's allow rule: the hook returning "no decision" is not the same as an allow.

## 4.1.0 — why the gate hook still over-asks, established rather than assumed (AD-079)

**Read this if the hook has ever made you approve `grep -rn "=>" src` or a plain read wearing
`2>/dev/null`.** Those prompts are still here. What changed is that the reason is now measured,
written down at the point of use, and pinned by tests — and one whole fix direction is formally
retired instead of being re-proposed every few releases.

**One behaviour change.** `>(…)` is now named in the command-substitution class, where it belongs: it
RUNS a nested command, and it must not depend on the redirection scan to catch it as a side effect.

**Three mechanisms were BUILT to stop the over-asking, and all three were REMOVED in review** — each
on a stop rule declared before the round that met it, each counterexample verified live and kept as
a regression test. (A fourth direction, deleting the redirection class outright, was rejected at plan
review before it was built: the velocity profile seeds the allowlist that turns a redirect on `cat`
into a silent write, so the guard closes a hole the kit itself opens.)

1. **A quote/escape-aware reading of the command**, so a `>` inside a search pattern would stop being
   read as an operator. Defeated by HEREDOCS: their bodies are not shell code, and one quote in each
   of two bodies opens a spurious quoted span and later closes it, with a genuinely active `$(…)`
   sitting between them — the walker ends balanced, so it never falls back, and the guard goes
   silent on a nested command.
2. **An fd-duplication exemption** (`2>&1` creates no file). Defeated by a missing token boundary:
   `>&word` duplicates only when the word is a bare number, and `grep x f >&12file` writes the FILE
   `12file`.
3. **A null-device exemption** (a redirect into `/dev/null` writes nothing), boundary included.
   Defeated by U+00A0: JavaScript's `\s` counts a no-break space as a word boundary and bash does
   not, so `grep x f >/dev/null` + U+00A0 + `sink` names a FILE and the span was deleted anyway.

**The transferable finding, now in the hook's own header:** this hook cannot decide what a
redirection byte MEANS — not by parsing it, and not even by deleting it — because JavaScript's notion
of a token boundary and bash's do not agree. On an ASK rung that costs an extra prompt, which is
safe. It is also exactly why the same scan must never become a DENY.

**What did NOT change.** Every guard the hook had, it still has, and every pre-existing acceptance
test is green and unmodified.

**The deny direction is retired.** A rung that REFUSED decorated reads was built for 4.0.0 and
withdrawn after five shell constructs defeated its proof. It is not coming back.

**Re-place the hook to get this.** The placed copy at `.claude/hooks/agent-workflow-gates.mjs` is a
self-contained snapshot: `rm .claude/hooks/agent-workflow-gates.mjs` then re-run
`/agent-workflow-kit hook --apply`.

## 4.0.0 — a review receipt must say HOW the code reached the reviewer (AD-078)

**BREAKING, and it costs money to ignore — read the two callouts before upgrading.**

An `agy` code review that never received your change set can no longer produce a receipt that says it
did — and a read-only review finally has a subagent vehicle that cannot flood you with approval
prompts.

> **Breaking 1 — existing `agy` code receipts stop attesting.** The reader now requires an `agy` code
> receipt to declare `delivery`. Receipts written by any earlier bridge lack the field, so
> `review-state --check` turns RED on a tree that was green before. **Migration: re-run the review.**
> Nothing else is needed and no receipt file needs editing. This is the same call as kit 2.0.0
> ([[AD-057]]): the incompatibility is created by the kit READER, so the kit takes the MAJOR alone.
>
> **Breaking 2 — the bundled `agy` bridge (5.0.0) changes what an OVERSIZED review COSTS.** It used
> to refuse and spend nothing. It now DELIVERS the change set as a chunked feed, which spends **N+1
> subscription turns** instead of one. The count is printed on stderr before the first turn is spent,
> and `AGY_REVIEW_MAX_TOTAL_BYTES` (default **240000**) refuses the whole run pre-spend when the feed
> would be larger than that. `AGY_REVIEW_ALLOW_ADDDIR` is retired: still recognized so an existing
> settings line never warns as unknown, but it arms nothing — clear it with
> `bridge-settings --unset AGY_REVIEW_ALLOW_ADDDIR --apply`. The bundled `codex` bridge (3.2.0) bounds
> its repo file map by the same shared helper; for any realistic repo its assembled payload is
> byte-unchanged.

**Why this exists.** An oversized `agy` review once returned two BLOCKING findings citing lines
612–767 of a 322-line file, naming functions that exist nowhere in the repository. It arrived as an
ordinary REWORK verdict with `file:line` citations — indistinguishable, to anyone trusting the
receipt, from a real review. The old escape hatch pointed the model at a staging file and asked it to
read it; on a headless host that read is auto-denied, so the lane could return a confident invention
or an empty SHIP with **no way to tell which**.

**What changed here.** The receipt classifier now requires an `agy` code receipt to declare `delivery`
— how the change set reached the model. Any well-formed declaration is accepted (the bridge emits
`inline` or `fed`); what is rejected is SILENCE, because the classifier deliberately ignores wrapper
versions and an old receipt at an unchanged fingerprint would otherwise still read as attesting.
**Existing agy code receipts therefore stop satisfying the review-state gate — re-run the review.**
The check runs after the verdict and grounding arms, so every other receipt class is byte-identical
to before and a later bad receipt still vetoes an earlier ship.

**The settings surface learned the word "retired".** A manifest entry can now carry a stated
`retired` reason (validated, never a bare flag): the key stays RECOGNIZED so an existing line never
starts warning as unknown, the writer refuses a new `--set` while `--unset` still clears it, and the
reader, `--json`, the status line and the init/upgrade survival check all render it as retired rather
than current. `AGY_REVIEW_ALLOW_ADDDIR` is the first such key, and the advisor item that used to
recommend arming it is gone — a checked deletion, since the coverage guard fails on an offer no
capability claims.

**A read-only review now has a vehicle.** `/agent-workflow-kit agents` places a fourth subagent,
`review-lens`: an additional independent read-only opinion on code your configured backends have
already seen. The point is what it lacks — **no `Bash`**. A read-only fan-out sent to a full-tool
subagent shells out for facts it could have read, and every shelled command is an approval prompt you
never needed to see; three such floods in one session traced to this one gap, because the cheap
vehicles are scoped away from review and a review-capable vehicle was always full-tool. The no-shell
property is now asserted across the whole vehicle set, not one member. The lens never replaces your
configured review recipe, and it is advisory like every review.

**A deny rung was built for the gate hook, and REMOVED before release — the removal is the result.**
The hook has exactly one answer for an agent's reflexive `grep … 2>/dev/null`: ask you. So the
maintainer pays an approval for a decoration, over and over. The fix looked clean: refuse only a
seeded read-only command that PROVABLY discards its output, since the shell was throwing that output
away and a refusal could not destroy anything anyone wanted. The argument holds. The byte-level PROOF
of "this command discards" does not, and could not be made to here — three council rounds produced
five shell constructs that defeated it: `1<&2` (an fd dup routes stdout back out of `/dev/null` AFTER
the approved `>`), a quoted literal `>/dev/null ` sitting in an argument, leading-token-only segment
matching (`… && npm test` runs real work behind the read), a bare `&` (backgrounds the read, runs the
rest), and a `#` comment (bash never executes that redirect at all). Every one was a FALSE REFUSAL.

The general lesson, now written into the hook's own header: **on an ASK rung an incomplete scan merely
over-asks, which is safe; on a DENY rung the identical incompleteness refuses real work.** Deciding
whether a `>` is an operator or text requires lexing the shell, which this dependency-free hook
deliberately does not do — so a deny rung needs a justification that does not rest on parsing command
bytes. The hook therefore still **never emits `deny`**, the five counterexamples are kept as the
specification for whoever attempts it next, and the prompt this was meant to remove is still there.
Stating that plainly is worth more than shipping a refusal we cannot certify.

## 3.15.0 — a shipped opt-in now advertises itself (AD-076)

`/agent-workflow-kit upgrade` and `recommendations` now offer the closing-block detector that 3.14.0
shipped.

They did not, and that was the whole defect. 3.14.0 added the detector with a mode doc, a catalog row
and a README row — every surface an agent reads — and no advisor entry. So a user who installed the
update and ran `upgrade` was told «nothing is broken — process is optimal» while the capability from
that very version sat unwired and unmentioned. Both statements were true alone. Together they meant
the only route to the new feature was reading this file or interrogating the agent.

The new item fires when no `Stop` hook runs the detector's runtime, states what goes unseen without
it, and carries a hand-apply pointer to the mode doc — there is still no writer for this hook, and the
doc carries the exact block plus the three merge cases. It matches on the runtime FILE NAME rather
than an exact command, because with no writer every user pastes their own path: an exact comparison
would keep nagging someone who already wired it.

The reason this was structurally invited is worth stating. Every other surface of a new mode is
drift-guarded — omit the `SKILL.md` row, the catalog entry or the mode doc and a test fails. The
advisor is the one surface with no such guard, and the only one a user receives without asking. The
guard that would close it needs an accurate claim for all 28 modes, so it is the next slice's first
item rather than a hurried addition here.

## 3.14.0 — the closing state block gets a checker (AD-075)

A new opt-in `Stop` hook reads the turn's final assistant message and warns when the closing state
block lies about the turn that just ended.

Every mechanised bar in this kit gates FILES — the gate declaration, release-scan, doc-parity, the
commit guard. The closing state block is CHAT output, which no file gate can see, and that is the
structural reason one contract recurred five times across three sessions while every file-level bar
held. This closes the gap for two shapes that a `Stop` hook can judge as FALSE rather than merely
discouraged, because at Stop time the turn is over: a «what I need from you» slot answering
*nothing* — a turn that has ended always needs a resume, so the slot must name it — and a
first-person promise of imminent work in a turn that produced none.

**It is detection, never prevention, and that is stated on every surface.** A `Stop` hook cannot
un-send the message it judges. What it buys is that a recurrence stops being silent.

The warning rides `systemMessage` on stdout at exit 0, because a `Stop` hook's stderr at exit 0
reaches the debug log and nobody else — a guard warning down an invisible channel would be
decoration. It never emits a blocking field and exits 0 on every path, including every failure path;
a guard that cannot see the turn says so rather than going quiet.

The absent-block report is opt-in behind `--require-block`: this kit does not mandate the
three-part block, and a hook that runs on every turn must not warn on every turn. An unrecognised
argument refuses the turn loudly instead of silently running weaker than you asked for.

`references/modes/state-block-guard.md` carries the check-first wiring block, the trust posture, and
every residual by name — including the ones that are limits of a lexical layer rather than bugs
awaiting a fix. There is **no writer** yet, and the reason is in that doc rather than hidden: a
second placement path through the gate-approval writer would grow a flag matrix on the component
that wires command auto-approval, and a dedicated second writer would duplicate hardened placement
logic.

## 3.13.0 — the commit guard proves the INDEX carries the verified tree (AD-074)

`commit-guard --check` now refuses an index that lags the working tree, so «verified» and «about to
be committed» are the same bytes by construction instead of by operator discipline.

The gap it closes was real and it fired: the gates and the tree fingerprint both describe the
WORKING tree, while `git commit` builds the commit from the INDEX alone — and against an
otherwise-empty index the fingerprint is byte-identical whether a hunk sits staged or unstaged. A
lagging index therefore passed every gate and every guard arm, and the commit shipped a strict
subset of what was verified. The kit's own 3.12.0 release commit did exactly that: a fix landed
without its regression arm, and only the publish dispatcher's dirty-tree refusal caught it, one step
later.

- **A new FIRST refusal, ahead of the fingerprint.** It fires on tracked paths differing
  index↔worktree or on reviewable untracked-not-ignored paths — the same never-committable stat
  filter the fingerprint applies, so ignored paths and device/FIFO/socket nodes never refuse. It runs
  first because its recovery re-stages the tree and re-mints the receipt, which re-decides every arm
  below it.
- **The message is actionable and bounded.** Offending paths are named up to a cap with the
  remainder stated, each rendered through the same escaper the review-state report uses, so no
  filename can break or forge an output line. The recovery is the complete whole-tree sequence
  (`git add -A`, re-run `--final`, commit the whole tree) — a truncated list cannot serve as a
  complete `git add -- <paths>` argument.
- **The probes cannot be blinded by configuration or index bits.** Entries carrying `skip-worktree`
  or `assume-unchanged` are invisible to `git diff`, so they are compared directly against the
  worktree — type, symlink target, executable bit where `core.fileMode` applies, and the blob oid
  through git's own clean filters. A de-materialised skip-worktree path is an ordinary sparse
  checkout and never refuses; a missing assume-unchanged path does. The submodule probe forces
  `--ignore-submodules=none`, so `diff.ignoreSubmodules` cannot erase a dirty submodule either.
- **A tracked submodule the index cannot prove current is named separately, with its own recovery**
  (commit or clean inside the submodule, then stage the gitlink): a root-level `git add -A` cannot
  reach a submodule's own worktree, so offering it there would be a recovery known in advance to
  fail. A submodule whose gitlink itself carries one of those index bits is not probed at all — it
  lags by construction. That reduction is deliberate: three review rounds each found a new way for a
  nested probe to answer "clean" wrongly, so the guard stops asking rather than accumulate patches.
  It stays a converging refusal (clear the bit and the guard falls silent), and an unflagged
  submodule is judged exactly as before.
- **Fail-closed.** An undecidable git probe refuses with its own named cause. The guard's claim is
  that the committed bytes ARE the verified bytes; it cannot make that claim about a tree it failed
  to read.

**Behaviour change worth knowing:** a deliberate partial commit is now blocked. `git commit --only
<path>` hands the hook a temporary index carrying less than the verified tree — precisely the
blindness this closes — so it refuses. No opt-out flag exists, deliberately: a flag that suspends
the arm would suspend the guard's whole claim. `git commit --no-verify` remains the stated residual.
`git commit -a` is unaffected when it captures the whole verified tree, and refuses when a reviewable
untracked path would be left behind.

The tree fingerprint itself is unchanged — making it stage-sensitive would have closed the same gap
at the cost of the lockstep with the wrappers' bash twin. Internally, one new computation of the
index↔worktree split now serves both this arm and `isTreeClean`, so the two can never disagree.

**Stated residual.** This makes the COMMIT capture the whole current working tree; it does not make
the RECEIPT unforgeable. The fingerprint payload still runs its diffs without
`--ignore-submodules=none`, so under `diff.ignoreSubmodules=all` a submodule can be changed and its
gitlink staged after a green final run while the fingerprint stays put, and the stale receipt is
reused. That is a receipt collision, not an under-capture — no commit ships less than the working
tree because of it — and closing it means moving the node payload and both bash twins in one
release. Tracked as its own class, deliberately not folded here.

## 3.12.0 — `--resume` tolerates the session's work: the verify proves per placed path (AD-073)

`provision --resume` no longer refuses a satellite you have worked in. The closing slice of the
resume-verify design: the post-provision verify stopped asking "is the whole tree clean?" and now
asks "is every path THIS run placed or kept in a git lane provision can prove?" — so your
uncommitted edits, untracked scratch and hook-created files are out of scope BY CONSTRUCTION.

- **What `--resume` now tolerates:** uncommitted tracked edits (including a dirty `package.json`,
  whose live state steers the refreshed install posture in both directions), untracked scratch at
  any depth, renamed tracked files, hook-created content, and every ignored file. A worktree wedged
  by a `post-checkout` hook that dirtied its fresh checkout now completes on `--resume` — previously
  both lanes refused at the same verify and the only way out was deleting the hook's files by hand.
- **What still refuses, fail-closed:** a path provision itself placed or kept whose lane is
  UNTRACKED, and any lane probe that errors. The STOP names the exact leaf — never a directory, never
  a session path — and carries the convergent fix first: restore the ignore rule (the only
  convergent fix for copy-set leaves, the `node_modules` link and `.vscode/settings.json`, since the
  next resume simply re-places a removed node). A droppable `--include` gets ONE instruction for its
  whole destination ROOT — dropping the flag orphans every copy under it — namely: move the root OUT
  of the worktree and drop `--include <root>` together. No removal command is ever derived (the tool
  cannot see what else you put inside that directory), and leaving it in place is not offered either
  (an orphan is what blocks landing). A node this attempt did not create is never advised away, and
  an unprovable probe carries no recovery command at all.
- **The proof set is a closed, frozen registry** (`PLACEMENT_REGISTRY`): the handoff stub, the seeded
  plan, copy-set leaves, include leaves, the `node_modules` link, `.vscode/settings.json`,
  pin-rebase targets, and the record refresh. It is leaf-only and kind-gated — a real `node_modules`
  directory where the tool places a symlink is YOUR content, never probed and never touched — and it
  freezes at the verify, so the record refresh can only write at the path the stub already
  journaled. The kind gate applies to KEPT nodes only: anything the run itself created stays proven.
- **The lane probes are literal.** Live-probed on git 2.43: `check-ignore` refuses pathspec magic and
  otherwise answers for a name that glob-matches a TRACKED sibling, so a file literally named
  `feature-[a].md` would read "not ignored" merely because `feature-a.md` is tracked. Tracked-ness is
  decided first by an explicit literal pathspec whose output must match the path BYTE-EXACTLY (a
  pathspec naming a directory lists its descendants, which prove nothing about the path itself), and
  the ignore probe runs `--no-index`. A `.vscode/settings.json` an earlier run placed is proven even
  when the current run's door skips writing it, so a lost ignore rule can no longer hide behind a
  successful resume.
- **The FIRST provision stays deliberately strict** — any dirt still refuses — and its untracked
  visibility is now explicit, so a repo's `status.showUntrackedFiles=no` can no longer turn that
  check into a silent no-op. Default behavior is unchanged.
- **The contract ships as a live constant** (`RESUME_VERIFY_RULE`) printed on every resume-verify
  STOP and pinned into the mode doc by the doc-parity gate. The record's fields are documented for
  what they are: `slug`, `branch` and the seeded plan name authorize a resume; `include`,
  `node_modules` and `vscode-settings` are recorded facts that never do.

## 3.11.0 — the record attests only a verified provision; tracked plans-chain paths refuse (AD-072)

Two provision honesty fixes from the converged resume-verify design (its slice R1; the
tolerance flip is the next slice):

- **The provision record is refreshed LAST — after the in-flight-plan check and the
  post-provision verify, in BOTH lanes.** The record now attests only a VERIFIED provision: a
  first provision that fails after the stub write leaves the STUB (identity still binds from
  it — `--resume` completes as before; a pre-write refusal leaves no handoff at all), and a
  failed resume leaves the PRIOR record bytes byte-exact. Previously a failed
  run left a freshly refreshed record (the 3.6.0 stated residual — now eliminated). A refresh
  failure after a clean verify keeps the worktree and names the exact re-run command in both
  lanes, preserving the original failure cause.
- **A TRACKED plans-chain path — the handoff or the seeded plan — refuses fail-closed in both
  lanes.** Its drift is undeliverable (`land` categorically refuses docs/plans, and satellite
  commits are not a lane), so tolerating it would strand the worktree. A fresh provision proves
  both paths untracked at ONE captured commit — the same OID the branch is cut from — and
  re-probes the new worktree's index and branch HEAD before the first write, catching
  post-checkout hooks that force-add or even COMMIT them (a committed add leaves the tree
  clean, invisible to the clean-tree verify). `--resume` probes the branch HEAD tree
  unconditionally plus the live index before reading the handoff identity.
- **Recovery is surgical and honest.** An index-only entry names a pathspec-LITERAL
  `git rm --cached` (a magic-shaped seed name never touches a pattern-matching neighbor) plus
  the ignore-rule restoration when the worktree's live rules lost it; a branch-HEAD-tracked
  file names salvage FIRST, then consented `cleanup --abandon` ONLY where the record identity
  binds (a malformed record routes to the shipped record recovery — abandon is never promised);
  the post-add hook STOP names inspect/salvage, then plain-git removal (never `cleanup
  --abandon` — no handoff identity exists yet); an irregular entry (tree / symlink / gitlink)
  fails closed with NO recovery command. Recovery never routes through the landing lane.
- **The mode doc states both contracts verbatim** (the corrected verify-then-refresh order and
  the plans-chain refusal), each pinned by a named test. Resume tolerance is UNCHANGED this
  release: the blanket clean-tree verify stays, pinned byte-exact.

## 3.10.0 — install advice reads the worktree checkout (AD-071)

The install advice picked its package manager from MAIN's `package.json` and lockfiles while the
printed command targets the SATELLITE (`cd <worktree> && <manager> install`) — so a dirty MAIN
lockfile could push the advice into ambiguity or the wrong manager, and a MAIN advanced past the
satellite's base steered a satellite it no longer describes. The evidence and the target are now
the SAME tree:

- **Manager evidence reads the worktree's own live checkout** — the `packageManager` field and
  the lockfile scan, the same live lane the dependency-free proof (3.6.0) and the node_modules
  symlink probe already use. MAIN's mutable working tree never steers manager selection; MAIN
  state legitimately steers only the symlink lane (the shared-cache link and its unlink-first
  posture), unchanged.
- **The contract ships in the worktrees mode doc as one pinned sentence** (a named test locks
  the exact wording): all manifest/lockfile install evidence is read from the worktree's own
  live files at the moment the posture is resolved — deliberately NOT «exactly HEAD», because a
  `post-checkout` hook can shape the checkout before the posture is resolved.
- **No resume-tolerance smuggling.** The shipped clean-tree `--resume` STOP is pinned byte-exact
  by a real-git test; dirty-resume semantics remain a queued redesign. A satellite behind an
  advanced MAIN now gets advice about ITSELF — pinned by a real-git test where MAIN's lockfile
  advance does not re-steer the satellite's refreshed record.
- **Honest residual:** a manager signal living only in MAIN's working tree (e.g. an ignored,
  uncommitted lockfile) no longer steers the advice — the checkout is the truth even when that
  yields the npm default.

## 3.9.0 — the --include copy door proves what it copies (AD-070)

Nothing bound the node the provision copy walk read to the node `--include` preflight approved:
a source swapped after preflight was copied as approved, and the path-based queue guard could not
see a node that had become the shared series index by identity (a hardlink, a swap) rather than
by path. The gap is closed at the existing descriptor door:

- **Preflight identity, captured before any git mutation.** The `--include` loop records each
  root's {device, inode, kind} from the canonical node. A root that is neither a regular file
  nor a directory — or an erroring identity probe — refuses BEFORE `git worktree add`: no
  worktree is left behind.
- **Three tiers at the walk.** A file root is verified at the door — the open descriptor must
  match the preflight identity, and a node that is no longer a plain regular file stops before
  any destination exists. A directory root gets a walk-start recheck (a recheck, not a binding).
  Child files keep the existing same-call lstat↔open identity; the child walk stays path-based
  (a stated residual).
- **The door-time queue refusal, every copied include file.** With the source descriptor open,
  the door opens the lexical queue path (following links, non-blocking — a FIFO-shaped queue
  classifies non-regular and stops), fstats the open descriptor, and compares identities with
  both descriptors open: never copy the node that IS the door-time queue. Queue identity is
  established at descriptor-open time and never cached across crossings — absence is not cached
  either. A truly absent queue keeps the lexical guard alone; a dangling, unreadable, or
  non-regular queue is unprovable and stops the copy. The queue descriptor closes exactly once;
  a close error surfaces without destination residue.
- **The contract ships as an exported constant** (`INCLUDE_IDENTITY_RULE`), emitted on every
  include-identity STOP and doc-parity-pinned into the worktrees mode doc.

## 3.8.0 — cleanup never deletes a node_modules it cannot prove ephemeral (AD-069)

Routine non-abandon `worktrees cleanup` used to delete an ignored user-built `node_modules`
silently: `node_modules` sat unconditionally in the provision-owned root lists, so real user data
was treated as removable provision footprint. The ownership call is now made LIVE, at cleanup
time, from what deleting the node would destroy — never from who created it, and never from the
handoff record:

- **The gate** classifies the worktree's `node_modules` with one no-follow lstat and (for a
  symlink) one buffer-form readlink: EPHEMERAL exactly when the raw target bytes equal MAIN's
  `node_modules` path — a relative or re-encoded target that merely resolves to main stays
  foreign, and the target's kind is irrelevant. Everything else — directory, file, special node —
  is FOREIGN. The lane is tracked-first: a tracked path or tracked descendant wins over any
  ignore rule, and an absent node with a live index entry is never clean-absent.
- **The one exemption** is the ignored-lane matching symlink (exactly what provision creates):
  the ignored inventory skips it and plain `git worktree remove` unlinks it — after the gate's
  verdict is RE-PROVEN, same class same lane, immediately before the irreversible remove. Any
  change in between, or any probe error at any point, is a fail-closed STOP with no remove call.
- **Every other state stops surgically**, and the recovery matches the lane and kind: ignored/
  untracked symlink, file, or special node → the exact single-node `rm`; directory → the
  recursive form; then re-run cleanup (`--abandon` always named second). A TRACKED
  `node_modules` never gets an `rm` — land its removal from MAIN instead. Probe errors offer no
  removal command at all. A clean-absent verdict follows the legacy path unchanged, so landing a
  tracked `node_modules` removal still converges. `--abandon` behavior is unchanged.
- The contract sentence ships as the exported `CLEANUP_OWNERSHIP_RULE`, emitted on every
  ownership STOP and pinned into `references/modes/worktrees.md` by a new doc-parity binding.

Honest residuals, stated in the mode doc: the revalidation→remove window stays open (git performs
the removal; no door there, deliberately); content that git cannot see — or that appears after
the inventories inside a reset-restored tracked directory — remains a pre-existing generic
worktree-removal residual, no longer masked by a false ownership claim; on Windows a strict-bytes
mismatch degrades to the surgical STOP, never a deletion.

## 3.7.0 — the worktrees-dir advisor item can finally converge (AD-068)

The `recommendations` advisor's `worktrees-dir` item used to fire forever: its only convergence
signal was a host write-capability callback that production never supplies, so the item kept
re-rendering even once its own advice had been applied. It now converges on either of two
maintainer-visible signals — while a genuinely supplied host signal still overrides both, in
EITHER direction (a trusted no keeps the item firing however the project is configured):

- **a declared grant** — a `sandbox.filesystem.allowWrite` entry covering the probed worktrees
  parent dir, in either settings scope; `~`/`~/…` resolve against home, and coverage is
  path-segment-aware (a grant on a sibling or on a child never counts). A declaration is proof the
  maintainer applied THIS item's advice, never proof of write capability — the provision
  preflight's real create+delete probe stays the runtime truth. The declaration read is guarded
  no-follow end to end (an out-of-project store reached through a symlink cannot silence the item;
  a non-regular target is a stated skip), and the `allowWrite` shape check is fail-closed over the
  whole array — one malformed entry invalidates the list rather than hiding beside a good one;
- **a dir-bound ack** — for hosts that ignore the settings key: the item's consent-gated APPLY
  one-liner is `ack-write --lane worktrees-dir` (a dry-run preview that prints the exact `--apply`
  which records the ack), while the HAND-APPLY grant advice rides the `recipe:` line as the
  labeled first step — the consent flow waits for the grant (or the terminal-fallback choice)
  before the ack runs, because the ack RECORDS a choice, never makes one. The recorded
  `worktreesDirAck` fingerprint lives in the family-owned `docs/ai/acks.json` and binds to the
  RESOLVED probe dir, so the item re-fires exactly when that resolved dir changes — never on a
  no-op re-render, never a security key. Against a trusted host NO the apply stays the HAND-APPLY
  grant advice and no ack surfaces (it could never converge there).

`ack-write` accordingly grows a closed-world `--lane` registry (`sandbox-lane` — the default, so
every existing invocation and rendered one-liner stays byte-identical — and `worktrees-dir`); one
lane sets exactly ONE store key, merge-preserving the rest, and an unknown lane is a usage refusal
at the writer, never an invented key in the shared store.

Honesty fix riding along: every shipped surface that promised the read-lane hook «fires on
subagent Bash too» now says «where the host fires hooks on subagent Bash» — that behavior has
never been measured, and a shipped surface must not assert it.

## 3.6.0 — the dependency-free install posture: a proof, never a default (AD-067)

On a provably dependency-free project the provision record and the default-lane report no longer
print a generic `npm install` hint: both state
`no install needed — the project declares no dependencies` (recorded node_modules mode
`no-dependencies`), and a `doc-parity` binding pins the posture string to the mode doc.

The verdict is a PROOF granted only on evidence the tool actually read — the WORKTREE'S OWN LIVE
checkout: what an install run there would actually read, exactly HEAD at provision time and the
satellite's own committed state on `--resume`, never MAIN's mutable working tree (which can
diverge from what the satellite actually holds; real-git tests pin both refresh directions).
Everything the tool cannot vouch for leaves the posture UNKNOWN with the honest advice kept — the
fail-safe direction, because a false "nothing to install" is worse than a redundant hint:

- a `workspaces` field of ANY shape, outright — a workspace install materializes member links and
  `.bin` shims even with zero dependencies, so a workspace tree is never provably install-free;
- an external workspace manifest beside the root (`pnpm-workspace.yaml`/`.yml`, `lerna.json`);
- a malformed manifest, dependency field, or `scripts` shape (three-valued verdicts — malformed is
  `unknown`, never "none"; a lifecycle key with a non-string value fails closed);
- an install-lifecycle script — dependency-free is NOT install-free: the CLOSED, test-pinned set
  is the npm lifecycle (including the deprecated `prepublish`) plus `pnpm:devPreinstall`; a
  native-addon manifest (`binding.gyp`) is a mandatory install too.

The posture COMPOSES with the shipped record contract, and LIVE STATE WINS: a node already at the
worktree — a directory, or a symlink left by an earlier provision, even dangling — records
`present` before any MAIN-state early return, the AD-065 symlink unlink-first arm is untouched for
every non-proven project, and `--install` remains an explicit request that is always answered with
the isolated-install command while the record still states the posture.

Third safe slice of the deferred parallel-track work (AD-063); node_modules ownership and
resume-verify semantics stay separate redesigns.

## 3.5.0 — the provision record orients a fresh satellite session (AD-065)

The worktrees provision record was an identity stub; a fresh satellite session could not derive
three facts from its own checkout. The record now carries all three, and the mode doc is pinned to
the live constants:

- **`shared-queue`** — the ABSOLUTE path to MAIN's `docs/plans/queue.md`, followed by the verbatim
  rule: the series index is SHARED, read it at that path, never copy it (a machine-local copy
  silently diverges); findings ride the handoff record and main appends them to the index. The rule
  ships only WITH the path — a record from an earlier kit carries neither. `--include` refuses to
  copy the index (or any directory containing it) into the worktree, at preflight AND re-asserted
  at the point of copy on the canonical pair resolved before `git worktree add`.
- **`landing`** — landing runs FROM MAIN, never from the worktree, with the runnable
  `… land <slug> --prepare` command already `cd`-ing back to main.
- **`install`** — the resolved install posture: the runnable isolated-install command, or the
  honest by-hand advice when the package manager is ambiguous.

The record is line-oriented and parsed back for IDENTITY, so it now REFUSES any value it cannot
round-trip: control bytes (an injected newline forges a field line or an `## …` heading that
truncates the section) and U+2028/U+2029 (which write fine and are then silently DROPPED on read —
a lost field with no error) are a typed STOP, never sanitized. Every value the record will carry is
validated BEFORE any git mutation — a refusal at compose time would strand a created worktree with
no handoff, which neither `--resume` nor `cleanup --abandon` can recover. Optional fields are
omitted when absent, never rendered as `null`, so a record written by an earlier kit survives a
refresh. Two new `doc-parity` bindings (`queue-shared-rule`, `landing-from-main`) pin
`references/modes/worktrees.md` to the emitted strings.

Second safe slice extracted from the deferred parallel-track work (AD-063) — no
node_modules-ownership coupling; the provable dependency-free install posture is the next slice.

## 3.4.0 — review-state names a latent arm on a clean-tree PASS (AD-064)

`review-state --check` under a configured `reviewed` or `council` recipe on a clean tree no longer
returns a bare `PASS — nothing to review`. It now NAMES every plan still in flight and states the
forward consequence — `this gate arms as soon as the
tree is dirty` — so a spent boot prompt left under a bare name is discoverable BEFORE it blocks,
instead of surfacing at the worst moment: a pending commit, or the landing of a feature worktree when
main first turns dirty. The quiet case (configured `solo`, no plan in flight, a non-git cwd) still
passes silently through the earlier-returning arms; dirty-tree behaviour is unchanged. A `doc-parity`
binding pins the
live notice to `references/modes/review-state.md`, so a reworded doc that drops it fails the gate — a
prose-only bar becomes a mechanism. This is the safe, converged slice of the deferred parallel-track
work (AD-063), shipped on its own with no worktrees-ownership coupling.

## 3.3.0 — version-pin honesty: the profile stops claiming a limit it never observed (AD-062)

`velocity --autonomy` told every user their credentials could not be protected by the sandbox —
naming a harness version frozen in the source, 30 patch releases stale, while a comment three lines
above recorded when the capability had actually arrived. A user who declared
`redlines.credentials=deny` got no `sandbox.credentials` key and a confident explanation that the
platform could not enforce it. Not a silent failure: a false claim about a security control.

Nobody can guarantee a vendor's version format, install layout or settings schema stays put, so the
fix is not "read the right version" — it is **never state what was not observed**. A pin goes stale
silently; a probe goes stale loudly, and that direction is the whole point.

- **`probeHarnessVersion`** reads the INSTALLED harness at render time — read-only PATH resolution,
  never a spawn. Two layouts matched exactly (`claude/versions/<version>` and the
  `@anthropic-ai/claude-code` package.json); a third-party wrapper whose name merely contains
  "claude", a decorated version segment, and a prerelease all resolve to a STATED unknown. A
  programming defect inside the walk is rethrown rather than reported as an unknown layout, and an
  unreadable package.json surfaces instead of folding into "not found".
- **A supported build now gets the protection.** `sandbox.credentials` is rendered, MERGED into
  settings (hand-declared `files` and foreign entries survive), drift-checked and local-mask-checked
  — the render owns exactly the entries for the env vars it protects, nothing more.
- **Every honest limit is a loud degrade, not a note.** Coverage is stated PARTIAL (env vars only;
  file credentials are NOT rendered, because that entry shape was never verified against an
  installed build). `credentials=ask` degrades rather than being quietly upgraded to deny. An older
  build, or one whose version cannot be RESOLVED from a recognised layout, degrades naming what was
  observed or stating that nothing was — and a PASSING `--check` prints the degrades too, because
  "in sync" only means the file matches the render. An UNREADABLE install (a permission error) or a
  defect inside the probe is a different outcome on purpose: it throws loudly rather than degrading,
  because "cannot confirm" must never read as "confirmed absent".
- **New `version-pin` rung in `release-scan`.** A harness version literal under `tools/` fails the
  scan unless a runtime probe sits beside it in the same JS file. The harness series is discovered
  from the scanned file, never hardcoded — a scanner carrying its own pin would be an instance of the
  class it catches, and a self-refusal test enforces that. Prose earns nothing: a `#` comment in a
  shell script or a line of Markdown cannot hold a probe, so those files stay scanned.
  **Stated residual, argued in the source:** the rung proves a probe is PRESENT, not that its result
  is compared with the literal. Proving the latter is JS lexing; an approximation of it was tried and
  withdrawn, because each increment of precision opened a new hole without buying the guarantee.

## 3.2.0 — plain language + posture as code: the friction cluster shipped as mechanism (AD-061)

Carrier release for a friction cluster (kit 3.2.0 bundles the bridges + shared contract + the
plain-language template bar; memory 3.1.0, codex bridge 3.1.0, agy bridge 4.1.0 ride alongside;
engine unbumped). The packaged fixes below ship as MECHANISM for every user, never as one agent's
discipline.

- **Shared command-shapes contract.** New `references/shared/command-shapes.md` states the
  promptless bar for improvised reads/probes — the host's file-read tool, else ONE plain
  undecorated command (no compounds, redirects, pipes, or command substitution; improvised writes
  use the host's file-edit tools). Bound via the existing `Requires:` mechanism to exactly the
  probe-instructing modes (bootstrap / upgrade / velocity, closed-world pinned) + a one-sentence
  inline bar on the SKILL.md router stamp-read. The honest residual is stated (a decorated form is
  host/config-dependent) — never a false "always prompts" guarantee.
- **Plain-language §2.5 Communication bar** in BOTH deployed `agent_rules` templates,
  byte-identically (the kit fallback deploy path communicates under the same bar): user-facing
  narration is short and plain in the dialogue language; transliterated jargon is banned; an
  English term survives only as the NAME of a thing (flag / command / file / test), glossed.
  `lens-region.mjs` now reconciles a SECOND region (Communication, canon from the kit's own bundled
  template) so EXISTING deployments gain the bar on `upgrade`, not only new bootstraps.
- **Posture as code on the codex-exec dispatch and both review dispatches** (bridges bundled here).
  `codex-exec` gains a D5 exec posture banner (fresh + resume, resolved post-validation values, a
  validated resume-id grammar + raw-byte NUL screen, control-byte refusal on every field). Both
  review banners gain a BANNER-ONLY `timeout` field — outside D5 banner↔receipt parity — from ONE
  shared effective-timeout resolver (byte-identical across the four wrappers) that closes the old
  env-validation bypass and resolves the timeout binary shadow-proof; no capping binary →
  `timeout=uncapped`, never fabricated. (The raw `agy-run` probe lane keeps no posture banner —
  out of scope this release.) The quote-the-banner-verbatim duty rides both bridges' driving
  contracts, capability notes, and the kit registry mirror, drift-guarded by a new cross-file test;
  the threat-model boundary is stated on the codex execute capability and `codex-exec --help`
  surfaces, including the kit mirror. The read-only `bridge-settings` advisor mirrors the wrapper's
  control-byte refusal semantics with escaped output.

## 3.1.0 — parallel feature worktrees v1: provision · list · land --prepare · cleanup (AD-060)

New `worktrees` mode + `tools/worktrees.mjs` — several features implemented simultaneously in
DIFFERENT agent sessions on one machine/repo, zero interference on working-tree files (the ONE
exception: the default `node_modules` symlink is a shared MUTABLE dependency cache — the printed
isolated install is the isolation lane), unambiguous ownership. One thin dependency-free tool over git: every verification datum is recomputed live
from git, never read from stored metadata (the ONE exception: the PREPARED OID in the handoff,
read back only for recovery). Git >= 2.36 floor (NUL-terminated worktree porcelain); typed STOPs,
never a guess.

- **`provision <slug> --plan <path>`** — visible sibling worktree + `aw/<slug>` branch: the
  registry-derived footprint copy-if-missing (a tracked file is NEVER overwritten), exactly one
  seeded feature plan, the `handoff-<slug>.md` stub, shared-`node_modules` symlink advice
  (`--install` only PRINTS the isolated install — zero spawn, zero write). `--resume` completes a
  half-done provision behind fail-closed identity: at most one handoff, slug AND branch must
  match, the section-required `## Provision record` (a duplicated field or section is a STOP,
  never last-wins), user content preserved byte-exact.
- **`list`** — read-only and honest: any read failure renders `handoff: (unreadable)` — a silent
  "no" never appears.
- **`land <slug> --prepare`** — the transient common-git-dir lock (shared with cleanup),
  dirty-main / graph-divergence / docs-ai-drift / red-review-state refusals, the satellite
  working-tree diff versus its base — staged AND unstaged inspected, every unstaged or
  untracked-not-ignored leftover listed and refused (ignored content is outside observation by
  design) — binary-safe transfer excluding exactly `docs/ai` + `docs/plans`, the optional
  porcelain-visible sync adapter, the main gate matrix, and an OID report (main HEAD · TRANSFER ·
  PREPARED · sync delta). The commit is NEVER run by the tool — it stays a dialogue ask. A second
  prepare is reset-only against the recorded PREPARED OID; transfer-apply and post-launch sync
  failures attempt a byte-clean rollback (rollback failures are composed without losing the
  primary error), while a red gate matrix that leaves the snapshot unchanged intentionally KEEPS
  the prepared tree and names both recovery lanes.
- **`cleanup <slug>`** — live landed-verification against main HEAD (exact land-exclusion
  parity), typed-EXACT ownership of ignored content (file/glob roots own only files), literal
  pathspecs, branch `-d`, prune; foreign content stops it. `--abandon` is the ONE destructive arm
  (`-D`; requires the handoff identity).
- **Hardening:** every content read and regular-file copy goes through two no-follow descriptor
  doors (identity-bound source · exclusive destination · descriptor-mode update), pinned as the
  only paths by tripwire tests; strict parsers everywhere (NUL porcelain fields,
  scan-before-parse JSON with any-depth duplicate-key refusal, atomic section surgery).
- **release-scan:** the reviewer-round-identity rung — an `agy` or `codex` name followed by an
  R-number reference is refused; shippable finding IDs use neutral
  `review-<scope>-rNN-<severity>-NN` IDs; the clean line now reads "no AI attribution or
  reviewer-round identity found".
- **recommendations:** the worktrees parent-dir item — write access stays "not confirmed" without
  a trusted host-capability signal; HAND-APPLY lines are host-qualified.
- **Docs:** the `references/modes/worktrees.md` contract — the MAIN/SATELLITE ownership matrix
  (shared git state included), satellite forbidden verbs (the v1 docs-only bar), the
  host-specific consent lane, and the other-harnesses PROVEN/ASSUMED split.

## 3.0.0 — strip-the-kit: the hardened computed core replaces the ledger machinery (AD-059)

> ### ⚠ BREAKING — the review loop is now computed, not recorded
>
> The review-ledger / fold-completeness / verification-profile / sarif / seed-gates tools, their
> modes, and their git-dir stores are **DELETED**. `run-gates --record` is a usage error (exit 7
> retired); the loop's ONE receipt is `run-gates --final`. Review receipts without a self-declared
> `posture` field (any pre-3.0.0/4.0.0 bridge wrapper) **stop satisfying** the review-state gate —
> fail-closed, like the AD-057 probe marker; re-run the reviews on the refreshed bridges. Node
> floor is **>= 22** family-wide. The consented `migrate-gates.mjs` migrates an existing
> `docs/ai/gates.json` (see `migrations/3.0.0-hardened-core-loop.md`).

The MAJOR family release (memory **3.0.0** / engine **2.0.0** / bundled codex bridge **3.0.0** /
bundled antigravity bridge **4.0.0**; deployment-lineage head **3.0.0**). One theme: **every claim
the loop makes is computed from artifacts it can re-verify — never remembered, never recorded prose.**

- **The hardened core (new tools):** `core-evidence.mjs` — the ONE git-dir evidence writer
  (red-proof records with observed-red 3/3 custody + content hashes; explicit per-backend degrade
  records; the stateless end-of-loop `summary`) · `coverage-check.mjs` — the D3(d) final-run
  checker (changed-line lcov coverage + red-proof verification + the `lcov-sha256=` machine line) ·
  `commit-guard.mjs` — the D10 read-only pre-commit (binds a commit to the LATEST green final
  receipt at the exact tree fingerprint; `--no-verify` stays a stated residual).
- **`run-gates --final`:** canonical realpath-anchored core checks (review-state + coverage-check,
  checker LAST), evidence-store drift teeth, the checker-bound lcov sha with an end re-hash, ONE
  attempt-linked receipt (green/red DERIVED, integrity failures explicit), `AW_GIT_DIR` exported
  to every gate child on every run.
- **`review-state` D3(b):** ship-class-only on the latest NORMAL receipt; a recognized negative is
  an authoritative VETO; unknown verdicts, probe-marked, unmarked, posture-less, and malformed
  receipts never attest (each with its stated recovery); explicit degrade records are the only
  escape and never all backends.
- **Consumer lanes:** `gates-init.mjs` (D9 consented fill preview; the coverage-check candidate
  appended LAST so a whole-offer apply is final-run-ready) · `migrate-gates.mjs` (D8, mirrored
  from the memory canon: canonical-anchor matching with move/collision semantics, the full lcov
  reporter flag set, retired-store cleanup, symlink/control-byte STOPs) · the hook installer's
  explicit `--commit-guard <path>` arm with strict carry-forward · a `commit-guard`
  Recommendations item gated on final-run-capability.
- **Bundled bridges (D4/D5):** a verdict-less review run exits 4 with NO receipt (exact agy
  `### Verdict` parse; structural top-level JSON verdict in codex schema mode); one stderr banner
  states the ACTUAL dispatch posture and every receipt records the same `posture{}`; control-byte
  and unknowable-model postures refuse pre-spend. Manifests carry VALIDATED posture pins; the kit
  renders the CONFIGURED posture (pins + the bridge-settings tier overlay) in the backend status
  line, drift-guarded end to end (`posture-parity`).
- **Suite economics note:** the supervisory ledger cluster (~98% of the old 94s unit matrix) is
  gone with its machinery; the dedicated speedup pass (plan Phase 5) follows post-release.

## 2.1.0 — agy code review fails CLOSED pre-spend: grounded facts required, `--ungrounded` is the explicit escape (AD-058)

> ### ⚠ the bundled antigravity bridge takes MAJOR 3.0.0 — bare `agy-review code` now refuses
>
> `agy-review code` without a NON-EMPTY `--facts` payload exits 2 **before spending a run**
> (previously: a loud warning, then a spent subscription run whose `grounded:false` receipt the
> review-state gate rejects — a guaranteed-wasted spend). Scripts calling bare `agy-review code`
> must add `--facts @f` (grounded) or `--ungrounded` (explicit throwaway opinion; the receipt still
> records `grounded:false` and never attests). `plan`/`diff` modes and continuations are unchanged.
> The kit itself is a MINOR carrier — the incompatibility is created, and declared, by the bridge.

A **fail-closed** release (kit MINOR carrying antigravity-cli-bridge **3.0.0** MAJOR in-tarball;
codex-cli-bridge 2.8.0 / engine 1.17.0 / memory 2.3.0 unchanged; the deployment-lineage head stays
`2.0.0`). One theme: **a run that cannot produce a usable result refuses before the money is spent.**

- **The refusal prints the recovery:** the exact `grounding.mjs` invocation — resolved from the
  wrapper's own location across the three real install layouts (monorepo canon / deployed skills
  sibling / kit-bundled mirror), quoted so an install path with spaces still yields a runnable
  command — plus the `agy-review code --facts @<file>` re-run line.
- **Escapes, both honest:** `--ungrounded` (code-mode only, contradicts `--facts`, refused on a
  continuation) and `AGY_PROBE=1` (a probe may now run ungrounded — a probe receipt never attests
  either way; its `modeCatalog` descriptor now marks the facts file optional).
- **Every declaration home moves in lockstep** (drift-guarded both directions): `--help` ⟷
  `capability.json` (`roles.review.contract` + `modeCatalog` `review.code` operands/guardrails +
  the `AGY_PROBE` env-hook) ⟷ the kit registry mirror (`tools/detect-backends.mjs`) ⟷ `SKILL.md` ⟷
  `references/driving-agy.md` / `models-and-flags.md` / `review-prompt.md`.
- **Receipt contract scoped honestly:** in `code` mode an absent/empty facts payload now means NO
  run and NO receipt; the `grounded:false`-on-empty clause applies to `plan`/`diff` only.

## 2.0.0 — Bridge mode catalog (manifest-as-source) + a review receipt that SELF-DECLARES (AD-057)

> ### ⚠ BREAKING — a review receipt written before this release no longer attests a tree
>
> The kit now **rejects an unmarked receipt**: a receipt must self-declare whether it came from a
> probe run, and silence is not a declaration. Every receipt on disk from kit ≤ 1.49.0 / bridges
> ≤ 2.7.1 / ≤ 2.6.1 predates the marker, so `review-state --check` and `review-ledger --check` will
> RED on it where they previously passed.
>
> **How to upgrade:** `npx @sabaiway/agent-workflow-kit@latest init`, which also ATTEMPTS to refresh
> the placed bridges — then read its per-bridge outcome. **`skipped-readonly` or `could not refresh`
> means a compatible writer is not guaranteed:** the new reader may still be paired with an old bridge
> writer, whose reviews write unmarked receipts this gate now rejects. Re-run the refresh from a
> writable environment (using the recovery command if one was printed), then **re-run the review** on
> the tree you are working on. That is the whole migration; no project file changes, and the
> deployment-lineage stamp is untouched.
>
> **Why it is not opt-in.** The pre-marker wrappers already honoured `CODEX_PROBE` / `AGY_PROBE` and
> wrote no marker, so an unmarked receipt is **indistinguishable from a probe receipt** — a review
> that ran with the frontier-model/max-effort guard switched off. Any transitional window that keeps
> accepting unmarked receipts keeps the hole fully open for exactly the receipts it targets: it would
> not defer the break, it would cancel the fix.

A **breaking + feature** release (kit MAJOR carrying codex-cli-bridge **2.8.0** + antigravity-cli-bridge
**2.7.0** MINOR in-tarball — the bridges only ADD a field to the receipt they write, which is additive;
the incompatibility is created by the kit READER that now refuses the old form. engine 1.17.0 / memory
2.3.0 unchanged; the deployment-lineage head is a separate axis and stays `2.0.0`). Two independent
contracts, one theme: **what a bridge offers, and what a receipt claims, must both be readable off the
artifact itself — never inferred from source or from silence.**

- **`modeCatalog` — a machine-readable answer to "what modes does this bridge offer, and why?"** A new
  **top-level, additive-optional** manifest block (schema stays 1), typed-validated exactly like
  `settings`: absent → valid (a bridge predating it keeps validating), present-but-malformed → invalid.
  Both bridges now declare their real mode set — codex `{exec, exec.resume-last, exec.resume,
  review.plan, review.code, CODEX_PROBE}`, agy `{review.code/plan/diff, review.continue,
  review.conversation, run, AGY_PROBE}` — each entry carrying a closed taxonomy (`primary` /
  `continuation` / `env-hook`, where an env-hook names `parents[]` rather than faking a role), a
  required one-line `purpose` + `whenToUse`, and — declared only where they apply — `whenNotTo`, typed
  `operands[]`, structured `guardrails` `{value, enforcement, condition?, source}` and `customHooks[]`
  (`exec.resume` carries no `guardrails`; a mode with no operands omits `operands`). Invocation forms compose **by
  reference** (`invocationRefs[]`) into the existing AD-033 driving contract — the catalog is the
  user-facing DISCOVERY layer and never shadows it.
- **Descriptor honesty is enforced, not promised.** Declared operand slots must set-EQUAL the
  placeholders the referenced forms really carry, in **both** directions over the deduplicated union of
  an entry's forms: an undeclared placeholder is as dishonest as an invented slot, since either way the
  render shows a form as ready-to-run that the reader cannot actually fill. `enforced` is claimable only
  for an OS- or code-enforced fact; a runtime bound rides in `condition`; anything a prompt merely asks
  for renders `advisory`. Catalog `submode` values are drift-guarded against the wrappers' real parser
  arms, and every declared env-hook must be a real EXECUTABLE condition (heredocs and comments excluded,
  so a name-grep cannot stay green after the logic is deleted).
- **A probe review can no longer attest a tree — and the receipt says so itself.** Both wrappers wrote
  receipts unconditionally, so a `CODEX_PROBE=1` / `AGY_PROBE=1` review — which runs with the
  frontier-model/max-effort guard **off** — minted a `fresh:true`/`grounded:true` receipt the
  review-state gate accepted. Both wrappers now write `probe` on **every** successful review, `true` or
  `false`, through the shared byte-identical `write_review_receipt` block: a receipt self-declares and
  nothing has to infer it. The kit rejects a probe-marked receipt (a probe never attests) and **equally
  rejects an unmarked one — silence is not a declaration**.
- **One attesting predicate, three consumers.** `classifyReviewReceiptForTree` /
  `summarizeReviewReceiptsForTree` / `describeMissingReviewAttestation` live in the neutral
  `review-ledger-core.mjs` and are read by `review-state.mjs`, `receiptCrossCheck` and the round writer
  — two gates disagreeing about what attests is precisely the class AD-050 closed, and a second copy
  would re-open it. The shared summary also fixes a latent hole: the ledger took `own[own.length - 1]`,
  so a probe landing **after** a real review became the authoritative verdict — a probe SHIP could bury
  a real REWORK and let both gates report convergence. The summary now returns the latest **attesting**
  receipt, never the last line.
- **Scope of the claim.** What a marker carries is UNTRUSTWORTHINESS, never provenance — receipts are
  not authenticated, and a forger could write `probe:false` as easily as any other field. This is
  self-discipline made legible, not a security boundary. See the BREAKING callout above for the upgrade
  path; full record, including the mid-execution amendment of the original design and the stated
  residuals, in AD-057.

## 1.49.0 — Honesty/robustness bundle: refresh EROFS stated skip · settings integer-overflow parity (AD-056)

A small **honesty/robustness** release (kit MINOR carrying the two bridge PATCH bumps in-tarball —
codex-cli-bridge 2.7.1 + antigravity-cli-bridge 2.6.1; engine 1.17.0 / memory 2.3.0 unchanged; lineage
head stays `2.0.0`). Two kit/bridge fixes ship here (a third, repo-only dispatcher fix, rides the same
commit); all three share one theme: **a blocked environment must produce a STATED degrade, never a
false red — and a real failure stays loud.**

- **Refresh under a read-only skills dir is a stated skip, not a false failure.** Under the harness
  session sandbox `~/.claude/skills` is read-only, yet `--refresh-placed` re-syncs even at the current
  version (repair-on-rerun). That write EROFSed into the generic catch → *"could not refresh — … recover
  with setup"*, though both versions were already current AND `setup` hits the same read-only dir. It now
  reports a new **`skipped-readonly`** outcome (exit 0): it names the current version, states the re-sync
  was skipped/incomplete, and names the read-only cause — never claiming a re-sync ran or file integrity
  (a partial copy may precede the block). Only a read-only-class write failure at the copy-write boundary,
  at an equal version, degrades; a read-side / source-side / `linkWrappers` / real-I/O failure, or a
  version-**behind** refresh, stays a loud *could not refresh* (its recovery pointing at a writable
  rerun). The opt-in `setup` placement lane keeps its loud failure. Any drift persists until a writable
  rerun (converge-on-re-run).
- **Settings integer validation is now shell↔JS exact (Issue-012, Resolved).** The four bridge wrappers'
  shared `aw_settings_valid` integer arms did `(( 10#$v … ))`, which wraps modulo 2^64 on a 19+ digit
  string — the shell **accepted** `18446744073709551916` (2^64+300) while the kit's `settingValueValid`
  (safe-integer) **rejected** it. A shared overflow-safe `aw_int_in_range` helper (byte-identical across
  all four wrappers) strips leading zeros then rejects on a digit count exceeding the max's — never
  running arithmetic on a huge string. A leading-zero **in-range** value (e.g. `000…086400`) still
  passes on both sides; the value is pinned by a new behavioral shell↔JS parity test.

## 1.48.0 — Family-owned neutral ack store + read-prompt-economy hook lane (AD-055, the CLAUDE-CODE-HARNESS-FRICTION cluster)

A **feature** release (kit-only — engine 1.17.0, memory 2.3.0, bridges 2.7.0/2.6.0 unchanged) that
closes two sibling defects where the kit fought the Claude Code host surface. Both land under one ADR
(AD-055), two commit-anchored segments.

- **Part I — the neutral ack store relocates off the host settings schema.** The `sandbox-lane`
  upgrade recommendation converged by writing `agentWorkflow.sandboxLaneAck` into
  `.claude/settings.local.json` — an advertised apply path a Claude Code host blocks twice (the
  Edit-tool settings validator rejects the unknown key; the command sandbox EROFS-denies
  `.claude/settings*.json`). The neutral fingerprint acknowledgement now lives in a **family-owned
  `docs/ai/acks.json`** no host validator guards, written by a new consent-gated **ack writer**
  (`tools/ack-write.mjs`); the legacy settings-scope key is still read for one deprecation window
  (until the next MAJOR). The recommendation's apply line is an executable writer one-liner again.
- **Part II — the read-prompt-economy hook lane kills read-side Bash prompts at the source.** A
  Claude Code prefix allow rule can never match a `;`/`&&`/`|` COMPOUND even when every segment is
  seeded, so routine read compounds still prompt. The placed gate hook gains an **opt-in read-lane**
  (rung c): with `docs/ai/lanes.json` set to `{ "readLane": true }` (read live per call, fail-closed),
  a command whose every separator-split segment is a plain frozen read-only core command with **zero
  shell metaprogramming** is auto-approved — a conservative closed-world allow bounded by the audited
  core (a standalone opt-in grant). `lanes.json` is a **separate** kit-owned file — `gates.json`, its
  validators and the byte-mirrored template stay untouched. The residual guard (settings-allowed
  singles) additionally trips the bash-5.3 funsub openers, a backslash-newline line-continuation
  splice, and a de-spliced re-scan of quote/backslash/bracket/brace `--output` reconstruction.
- **`gate-hook --read-lane`** is the consent-gated writer for `lanes.json`: it verifies the placed
  hook is byte-current **and** wired **and** at the deployment stamp head before enabling (a pre-1.48
  hook never reads `lanes.json`), refusing a stale/unwired hook with the delete-to-reseed recovery
  (absolute paths). The upgrade Recommendations advisor surfaces the **read-lane offer** once the hook
  is placed+wired (RISK_NOTED, with a consent-moment posture note; ATTENTION variants when the placed
  hook is stale or missing — no silent dark lane).
- **Canon honesty.** `velocity.md` (read-side invocation shape), `hook.md` (rung c + `lanes.json` +
  the currency check + delete-to-reseed), the three cheap-agent templates (they grant no Bash — a
  missing `Grep`/`Glob` falls back to the Read tool; a harness-forced Bash read stays plain-single),
  and the README hook row.

Reviewed by the codex + agy council across three rounds (agy SHIP ×3; every fixable fold red-first);
the surviving word-construction-on-a-single major is a documented inherent-layer-residual — a
string-based residual guard cannot close every shell reconstruction of a write flag without a full
shell parser or an over-ASK that would defeat the read-prompt-economy goal (rung b is a trust-posture
convenience, not a sandbox). Dogfooded live on this host: the read-lane currency guard passed on the
re-placed 1.48 hook and wrote `lanes.json`.

## 1.47.0 — REPORT-FACTS train: live-fact report contract · batched ledger writer · version-sync wrapper lane · sandbox-lanes canon & bridge contract twins (AD-054)

A **feature** release (ships with engine 1.17.0, memory 2.3.0, bridges 2.7.0/2.6.0 bundled) that
bundles three top-of-queue items plus this session's own live prompt-defects into one train, all
fixed kit-level:

- **Report-facts contract (D1/D2).** A binding clause at the point of use: any claim a report makes
  about the CURRENT host or session state — prompts fired, sandbox scope, whether a bypass was
  needed, network reachability, approval counts — must trace to **live tool output** run **this
  session**; with no live signal the claim is **omitted or explicitly marked unverified**; a
  memory/handover snapshot is **context, never report facts**. The full clause lives in
  `references/shared/report-footer.md` (single home); upgrade steps 4/8 and the recommendations
  advisor carry one binding line each, pinned by the new `report-facts-contract.test.mjs`.
- **Batched ledger writer (D3).** `review-ledger-write.mjs` gains a `batch` verb — one invocation
  applies an ordered record/classify/override list through the SAME single-verb code paths (no forked
  validator). Two passes: the whole envelope is validated structurally first with ZERO writes, then
  ops apply sequentially and fail-fast on the first typed STOP with an honest partial-success report
  (prior ops stay recorded, append-only). One writer call for a records stage instead of ~13.
- **version-sync wrapper lane (D4).** `version-sync --bump` for a bridge now also rewrites the
  line-anchored `AW_BRIDGE_VERSION` in `bin/*.sh` (closed one-anchor rule — every assignment counted,
  so a shadowing malformed line is caught; a non-canonical anchor or a downgrade is refused with zero
  writes), and the no-flag verify checks it across all four constants (each wrapper + its kit mirror).
  The bridge version constant is now first-class — dogfooded on this very release.
- **Bridge contract twins + codex-exec detection (D7).** Both bridge manifests gain a typed `notes[]`
  (codex execute = the nested-sandbox limit; agy review = the pre-dispatch host-diff), rendered in the
  `procedures` advisor and each wrapper `--help`, bidirectionally drift-guarded. `codex-exec.sh` now
  detects the nested-sandbox failure class (a sandbox-mechanism token AND a permission/read-only
  failure token together) and emits a stated recovery hint — route codex-exec OUTSIDE the harness
  sandbox ON the observed failure, never a preemptive blanket. The velocity bridge-tier stays
  REVIEW-wrappers-only; delegated execution keeps its human prompt.
- **Canon twins (D5/D6).** The prompt-economy canon gains a writer-batch clause and two sandbox-lane
  sentences (pre-dispatch host-diff + nested-sandbox honesty), rendered across `orchestration.md` §5,
  the agent-rules lens (re-rendered into both templates), and the kit cost-lanes advisor.

## 1.46.0 — Recommendations UX rework: verdict-first, shape-capped, user-language; sandbox-lane discoverability (REC-UX-REWORK, AD-053)

A **feature** release (ships with engine 1.16.0, memory 2.2.0, bridges 2.6.0/2.5.0 bundled)
reworking the upgrade Recommendations section after its first consumer-side report drew a
readability verdict — the section now LEADS with an answer instead of a wall of caveats:

- **Verdict-first render (D1).** Items carry a frozen two-class severity (`attention` — a
  configured declaration broken/drifted/degrading/invalid; `optional` — an offer to enable an
  unconfigured capability). The optimal state stays the byte-identical empty-state line; every
  other state opens with ONE composed verdict line from frozen, doc-parity-bound templates
  (`{K} item(s) need attention` / `nothing is broken` ONLY when nothing needs attention AND no
  probe was skipped / `{N} optional recommendation(s), apply any you want` / `optimality NOT
  attested — {M} probe check(s) skipped`). Items render attention-first with severity tags.
- **Shape is contract (D2).** Every benefit string and static WHAT template lives in frozen
  exported registries (`BENEFITS` + the new `WHATS`, per-site variants included) pinned by a
  static gate: one line, 140-char cap, banned tokens (RISK/CAVEAT/IF-hedges/dates); dynamic parts
  cap by truncation-with-count; `add()` backstops composed items into the stated-skip lane; skip
  reasons normalize to one capped line. The first RED run enumerated 9 violators — all rewritten.
- **Risk moved to the consent moment (D3).** Posture/risk prose lives in the mode doc's per-item
  notes (closed, bidirectionally test-pinned via `RISK_NOTED_KEYS`); the apply lane is an explicit
  informed-consent checkpoint: select → posture note inline → explicit confirm → run EXACTLY the
  rendered one-liner.
- **`network-allowlist` → `sandbox-lane` (D4, merges REC-SANDBOX-LANE).** The unknowable-condition
  hedge is gone: the item surfaces the manifest-declared observed session-sandbox recipe
  (`networkHosts` ∪ resolved `writableDirs`) for wired review wrappers and converges on a NEUTRAL
  fingerprint acknowledgement (`agentWorkflow.sandboxLaneAck`, either settings scope; home-symbolic
  normalization keeps a committed ack machine-portable; a changed recipe re-fires). Security keys
  are never read as an ack and never recommended as a fix; the mode doc's sandbox-lanes section
  routes per host class by a narrowest-scope ladder.
- **User-language presentation (D5).** The paste-verbatim contract is retired: the agent PRESENTS
  the section in the user's conversational language — every fact and count, nothing added or
  dropped; commands/paths/hosts byte-exact; raw tool block on request (the AD-032 lane). A static
  language-contract test pins the new tokens present and the retired phrases absent on every live
  surface (both mode docs, README row, tool header, doc-parity comments).
- **Manifests: `writableDirs` (D6).** New optional validated field — `{env, default}` entries
  (validate `--strict`, fixtures ×4, kit mirrors re-synced); the advisor resolves at run time
  mirroring the wrapper byte-semantics (non-empty env wins; empty ≡ unset; only `~`, `~/…`,
  absolute forms ride as-given — anything else anchors to the project root).
- **Prompt-economy render (D7).** The cost-lanes advisory (`procedures.mjs`) gains the
  prompt-economy clause rendered from the engine canon (read-only fan-out on restricted-tool
  vehicles only; one plain pipeline per call; capability-gated launcher guidance; the
  quality/speed guard + honest limit), drift-guarded by one distinctive token per invariant on all
  three surfaces.

Bundled bridges: **codex-cli-bridge 2.6.0**, **antigravity-cli-bridge 2.5.0** — each manifest
gains its `writableDirs` declaration (codex `{CODEX_HOME, ~/.codex}`; agy
`{null, ~/.gemini/antigravity-cli}`); wrapper behavior unchanged.

## 1.45.1 — codex frontier pin moves to gpt-5.6-sol (bridge 2.5.0)

A **patch** release (the kit surface is unchanged; the bundled `codex-cli-bridge` moves 2.4.0 →
**2.5.0**). Both codex wrappers' quality-first pin advances to the new frontier:
`DEFAULT_CODEX_MODEL` `gpt-5.5` → **`gpt-5.6-sol`** ("Latest frontier agentic coding model",
catalog priority 1 — verified against the codex CLI's own server model catalog on 2026-07-12),
effort stays **`xhigh`** (supported: low…ultra), the service tier stays STANDARD by default (the
`priority`/Fast spend knob is unchanged: consented, never a default). The refuse-on-non-default
guard, `CODEX_PROBE=1` escape, and every other wrapper contract are untouched; SKILL/references
prose follows the pin in lockstep.

## 1.45.0 — Autonomy series close: upgrade Recommendations, bridge-wrappers tier, review-domain mask fix (AD-044 Plan 4)

A **feature** release closing the AD-044 autonomy series (ships with memory 2.1.0, engine 1.15.0,
bridges 2.4.0; the deployment lineage head stays `2.0.0` — the new seed is ensure-if-missing,
stamp-independent). Three maintainer pains land as product:

- **`recommendations` mode — the mandatory upgrade advisor.** Read-only `recommendations.mjs`
  renders a frozen 12-item registry as `{what is sub-optimal · one-line fact-true benefit · exact
  apply one-liner}`; every `upgrade` run now ENDS with the section on BOTH exits (equal-head and
  re-stamp), present-even-when-empty ("no recommendations — flow optimal."), BEFORE the report
  footer and commit ask. Apply lines are PURE executable commands, cwd-independent (absolute
  paths, pinned `--cwd`); probes degrade to stated skipped-item lines — an unreadable bundled
  manifest or an uncaveated unknown-freshness row is a stated skip, a stray bundle-root file is
  ignored, a duplicate-carrying bridge-settings file renders fix-duplicates-first instead of the
  writer command it would refuse. The network-allowlist item is HAND-APPLY by design: the kit
  never seeds `sandbox.network.allowedDomains`; hosts derive from the bridges' manifest
  `networkHosts`, the paste value is PROJECT scope ∪ missing (a local-scope allowance counts
  toward coverage but never widens into the committed file), and the item renders only on the
  full two-surface tier proof. Autonomy facts resolve from the PROJECT ROOT on every paste
  surface, and seed detection is STRUCTURAL via the shared `isSparseSeedConfig` predicate on all
  four surfaces (an explicit declared-defaults policy still gets its render nudge — the red-line
  ask rules ride the render).
- **`--bridge-tier` velocity lane — unattended council runs.** A frozen tier seeds, behind its own
  consent flag, BOTH surfaces a promptless review run needs: `permissions.allow` prefix rules for
  the review wrappers' CODE mode only (`Bash(codex-review code:*)`, `Bash(agy-review code:*)` —
  plan/diff modes and the exec wrappers keep their human prompt) + the wrapper names in
  `sandbox.excludedCommands` (the harness runs those outside the sandbox — no agent-side bypass).
  The grounding pre-step rule seeds in the EXACT double-quoted byte-form the procedures advisor
  renders (byte-parity pinned; derives only when agy-review is placed). Tier entries register at
  all three audit points — the audit never flags an entry the tier itself seeded. The
  exfiltration posture is INFORMED CONSENT, notice-pinned; the invocation-shape contract is
  stated (prefix rules match only PLAIN invocations). `grounding --out` hardened: temp-only
  outside-repo, create-only + exclusive fresh in-repo, non-regular-leaf refusals.
- **Review-domain device-mask fix + `sandbox-masks` lane.** Never-committable stat classes
  (char/block devices, FIFOs, sockets) are filtered out of the ENTIRE review domain in lockstep —
  node fingerprint/isTreeClean + both bash twins' payload, diff assembly and preflights + parity —
  so the sandbox-mask fingerprint-divergence class is dead BY CONSTRUCTION (untracked symlinks and
  directories/gitlinks stay in the domain). The GUARDED `sandbox-masks` tool adds the cosmetic
  lane: read-only probe (derives/revalidates, refuses every non-mask class) + consent-gated
  `--apply` full-block REPLACE of its own fence in `git-path info/exclude` (a stale-real-only
  fence renders the `--clear` form on every surface); `review-state --check` advises the exact
  one-liner when masks are visible. Honest residual: REGULAR fake-file injection is a new design
  round if it appears.
- **Autonomy surfacing + seeds.** `recipes --status-line/--json/--active-line`, `set-recipe` echo
  and `procedures` gained autonomy segments rendered from `resolveAutonomy` (MALFORMED-loud on
  every paste surface; `procedures` also exits 1 on a malformed policy while still rendering);
  the sparse defaults-equivalent `autonomy.json` template mirrors from memory; bootstrap seeds it,
  upgrade ensures-if-missing. Manifests gained consult-locked `networkHosts` (observed-minimal
  INCLUDING apex domains; validated by `--strict`; synthetic examples in schema.md); velocity.md
  carries the honesty matrix (settings sandbox keys are INERT under harness-managed sandboxes —
  live-observed). Tarball sentinel 145→150; router/read-set budgets took documented KB bumps.

## 1.44.0 — Autonomy provisioner: the consent-gated sandbox doctor (AD-044 Plan 2)

A **feature** release (kit-only; memory/engine/bridges unchanged, lineage head stays `2.0.0`). New
routable GUARDED mode **`autonomy-doctor`** — the cross-platform system provisioner that makes the
AD-044 sandbox actually initializable on consumer hosts: detect → consent-gated install → verify →
loud degrade, over the locked matrix (macOS Seatbelt built-in / Linux + WSL2 `bwrap` + `socat` /
native Windows → WSL2 redirect). This is the kit's FIRST tool that can run a privileged command,
so the consent and honesty contract is the release:

- **Three explicit lanes.** Flagless = FS-only preview (ZERO subprocesses): the diagnosis, the
  exact install command it WOULD run, and the exact `--apply <pm>:<pkg,…>` consent line — never a
  "ready" claim (Linux flagless is `present-unverified`, exit 3, by design). `--verify` = the only
  source of a Linux "ready (verified)": a pinned bwrap user-namespace smoke + `socat -V`.
  `--apply <pm>:<pkgs>` = consent bound to the previewed tuple — any mismatch vs the re-derived
  plan refuses (exit 2) and runs nothing; a successful install auto-verifies.
- **Privileged execution, closed world.** Every executed token — package manager, sudo, and the
  binary `env` execs — resolves to an ABSOLUTE path inside the fixed trusted-dir allowlist
  `/usr/bin:/bin:/usr/sbin:/sbin` (`/usr/local/bin` deliberately excluded); a PATH-shadowed
  binary triggers a loud advisory, never execution. Frozen 4-family map: apt via the
  env-trampoline (`sudo /usr/bin/env DEBIAN_FRONTEND=noninteractive apt-get install -y …`, so
  non-interactivity survives sudo `env_reset`) · dnf `-y` · pacman `--needed --noconfirm` ·
  apk `add`; package names come from a frozen internal map — no repo/config/user input ever
  enters the command line. Unknown PM or untrusted location → stated degrade (exit 6), never a
  guess.
- **Sudo boundary, honestly.** `sudo -n true` preflight; passwordless success is LOUDLY stated;
  no TTY + a password required → the ENFORCED print-handoff (the doctor runs NOTHING and prints
  the exact command to run in your own terminal) — the designed primary path under an agent
  harness. Root callers (`euid 0` / `SUDO_UID`) are refused a "verified" claim — a green smoke
  under root can't prove unprivileged user namespaces (`root-unproven`, exit 5).
- **Frozen output contract.** Exported EXIT/status table (Linux exit 0 ONLY via the verify
  oracle) + a machine-parseable summary LAST line in every diagnosis outcome (`--help` prints the
  help text alone); `doc-parity` bindings pin the contract to the mode doc. The docs/ai
  deployment gate runs after arg parsing, ahead of every diagnosis/verify/apply lane; the
  `.workflow-version` stamp gate is a stated EXEMPTION (the doctor mutates the OS, never
  lineage-bound repo content).
- **Host-proven where it counts.** The bwrap smoke fixture and the apt env-trampoline descriptor
  are host-proven (the trampoline crossed a real sudo boundary with zero apt prompts); a fresh
  Claude Code session on the newly-ready host shows the series payoff — an ad-hoc command's
  prompt-delta drops 1 → 0 while the commit/push/publish red-lines still ask (content-scoped
  `ask` rules pierce `autoAllowBashIfSandboxed`; the render's exact rule form is load-bearing)
  and network egress still prompts. The sandbox is picked up at session START — the doctor's
  success output always states the restart step.
- **Registration + guards.** The GUARDED legend now reads "consent-gated destructive/privileged
  actions (dry-run-first)"; the velocity render's sandbox-unavailable degrade message points at
  the doctor; the doctor stays OUTSIDE every velocity auto-approve tier; tarball sentinel
  143 → 145 (`tools/autonomy-doctor.mjs` + `references/modes/autonomy-doctor.md`).

## 1.43.0 — Closed-world gate seeding: lifecycle hooks die by construction (AD-052)

A **feature** release (kit-only; memory/engine/bridges unchanged, lineage head stays `2.0.0`). The
consent-gated `gates.json` seeder (`seed-gates.mjs`) moves from BLOCKLIST screening to a
**closed-world** offer derivation — the structural fix for **Issue-011**, whose three residuals the
AD-042 council could only ever push one gap further, never close. Since a declared gate is
hook-auto-approvable, the offer is now conservative BY CONSTRUCTION: the worst case is a legit
command not offered (add it by hand), never a dangerous one offered.

- **Uniform hook-free exec form.** The seeded cmd is
  `COREPACK_ENABLE_NETWORK=0 <pm> exec -- <allowlisted-body>` for the detected package manager.
  `exec` runs a command, not a named script, so no `pre<name>`/`post<name>` lifecycle hook can fire
  — structurally and uniformly across **npm, pnpm, and yarn** (classic + berry). Never `<pm> run
  <name>`, which would re-expose hooks and let a later `package.json` edit change what a byte-exact
  approved gate runs.
- **Body allowlist, not blocklist.** The script body must be a string member of a 9-entry literal
  runner allowlist (`node --test`, `vitest run`, `jest`, `jest --ci`, `eslint .`,
  `prettier --check .`, `tsc --noEmit`, `tsc -p . --noEmit`, `vite build`) after a pinned
  ASCII-only normalization; anything else — an injected `curl … | sh`, a `release:npm` alias, an
  env/path body — is not offered, by non-membership. Editing the allowlist ADDS a test-guarded
  entry; it can never weaken a filter.
- **Per-PM fail-closed floor.** npm is pinned `--offline --script-shell /bin/sh` (no registry fetch
  of a missing runner; a hostile `.npmrc script-shell` loses); the `COREPACK_ENABLE_NETWORK=0`
  prefix blocks a Corepack-shimmed PM from fetching a hostile `packageManager` pin before exec;
  pnpm/yarn fail closed natively; a package manager whose exec contract cannot be verified is
  WITHHELD with a loud note. Screened-out gate-class scripts are counted and named — never silently
  absent (preview and apply alike).
- **Preflight parent-chain guard.** `assertDocsAiDeployment` (`atomic-write.mjs`) now walks the
  `docs` parent chain (refusing a symlinked `docs` parent or cwd root) before any read, closing the
  seeder's preview-path escape; all four write consumers inherit it. ENOENT-safe — a brand-new
  project still gets the normal no-deployment stop.
- **Scoped safety claim.** Safe-by-construction is the OFFER DERIVATION, not a runtime sandbox: a
  script gate runs the project's own tooling (project-controlled code), the disclosed residual
  bounded by the two-consent trust chain. The preview discloses it.

## 1.42.0 — Opt-in ADR-store migration mode + old-layout detection (AD-051)

A **feature** release, co-released with **memory 2.0.0 (MAJOR)** — the one-file-per-ADR store that
retires the 3-tier decisions cascade (engine 1.14.1 rides along as a housekeeping patch; bridges
unchanged). The deployment-lineage head bumps
`1.3.0` → `2.0.0` in lockstep (`EXPECTED_WORKFLOW_VERSION`; the cross-package drift guard pins it
to memory's `LINEAGE_HEAD`) — the first structural `docs/ai` migration in the lineage.

- **`/agent-workflow-kit migrate-adr-store`** — the consent-gated, opt-in crossing for an EXISTING
  deployment (`references/modes/migrate-adr-store.md` + `tools/migrate-adr-store.mjs`; dry-run →
  apply, the velocity/seed-gates writer pattern). It force-refreshes the WHOLE consumer
  `references/scripts` enforcement set atomically (`archive-decisions.mjs` + `check-docs-size.mjs`
  + their tests — so the consumer's own docs-cap gate can't red against the new scheme), writes
  the durable git-dir snapshot FIRST (docs + the pre-refresh scripts; a PROVEN out-of-tree
  fallback; a locally-EDITED enforcement script is snapshotted or the apply refuses — never
  silently clobbered), then runs the idempotent, conservation-checked `--migrate --apply` and
  regenerates navigator + index. Previews first; never commits.
- **Old-layout detection lives in the kit's project-aware surfaces** (the memory installer is a
  global, knows-nobody skill installer): `status` gains the `adrLayout` axis (old / migrated /
  none) via `family-registry`'s project survey; `upgrade` DETECTS a legacy
  `docs/ai/history/decisions-archive*.md` monolith and LOUDLY instructs the migration mode
  INSTEAD of seeding the new-scheme rotator into an un-migrated tree — an un-migrated consumer
  keeps their old rotator + old layout fully working until they opt in.
- **Kit fallback templates retargeted in lockstep** with memory's (`references/templates/` —
  `decisions.md` HOT-window seed + the seed `adr/log.md`): a kit-fallback fresh bootstrap seeds
  the new scheme, never the old; pinned by `template-parity` + the scripts-mirror guard.

## 1.41.0 — review-state degraded lane: align the presence gate with the review-ledger (AD-050)

A **feature** release (kit-only; deployment-lineage head stays `1.3.0` — no migration;
memory/engine/bridges untouched). Closes the AD-049 residual: the family shipped two read-only review
gates that **disagreed** on the same tree when a ready backend genuinely can't review a diff.
`review-ledger --check` (convergence) already excused a recorded-degraded backend; `review-state
--check` (presence) had no degraded model, so a legitimately degraded agy (stalled → no receipt) read
missing/stale → exit 1. On BUGFREE-3 S2 the loop converged codex-only with agy recorded degraded, yet
review-ledger PASSED and review-state FAILED — a consumer wiring review-state into a pre-commit hook
was blocked on an honest degrade.

- **A neutral read-core (`review-ledger-core.mjs`)** — the validated review-ledger read/schema core
  (path/base resolvers, `validateRecord` + its validators + schema constants, loop/segment filters)
  moves VERBATIM into a new node-built-ins-only module both read-only checkers import; `review-ledger.mjs`
  re-exports every symbol for back-compat. It breaks the `review-ledger ↔ review-state` import cycle so
  review-state can read the ledger without a back-import (the `changed-surface.mjs` precedent). Pure
  mechanical move — no behaviour change, pinned by the full pre-existing suite + import-split pins.
- **The `review-state` degraded exemption** — `review-state --check` now exempts a recipe-named backend
  without a current grounded receipt when the in-flight segment's LATEST review-ledger round records it
  `degraded:true` at the current tree fingerprint, with ≥1 non-degraded recipe-named backend present in
  that round and grounded, the loop unambiguous, and the ledger clean. It **mirrors review-ledger's
  `decideStop`** exactly (allPresent + presence) and stays **verdict-blind** — presence, not unanimity:
  the two gates now AGREE on an honestly-converged-with-degrade tree, and still intentionally differ on
  a non-converged one. `--await` inherits the exemption.
- **Fail-closed, exemption-scoped** — an unreadable/malformed ledger DENIES the exemption but never
  fails a tree whose receipts independently satisfy the gate (all-current stays exit 0, the ledger issue
  surfaced). More than one plan in flight suppresses the exemption without adding a fail-closed arm.

Contract surfaces moved in lockstep (the tool header, `--help`, the human render, the `--await`
comment, `references/modes/review-state.md`). Council-converged both segments (S1 codex + agy SHIP; S2
review round 1 revise → allPresent fold → review round 2 both SHIP), the two-gate agreement dogfooded live + pinned by a
detector-independent `two-gate-agreement.test.mjs` + a 17-case matrix; full suite 2969 green.

## 1.40.0 — Universal verification profile + session-loop economics (a)–(h) (BUGFREE-3, AD-049)

A **feature** release (deployment-lineage head stays `1.3.0` — no migration; co-released with
`@sabaiway/agent-workflow-memory` 1.12.0; engine/bridges untouched). BUGFREE-3 closes two residuals
AD-046/AD-048 left open: the fold-completeness signal was **JS/V8-only** (coverage read solely from
`NODE_V8_COVERAGE`, the single-test probe parsed node:test TAP from stdout — no consumer on another
runner could use the gate), and the BUGFREE-2 retro left **eight kit-level cycle-costs** unfolded.

- **Verification profile** — a new, optional, versionable `docs/ai/verification-profile.json`
  (`schema:1`; memory-canon template + kit mirror + a read-core kit tool) declares WHERE the suite
  leaves coverage (`coverage.kind ∈ {v8,lcov}` + `lcovPath`), the single-test template
  (`resultFormat ∈ {tap-stdout,tap-file,junit-xml}`), and an optional SARIF findings path. Env knobs
  override; an **absent profile reproduces today's V8 + node:test behaviour exactly**. Every declared
  path is realpath-guarded gitignored/out-of-tree. LCOV branches at `readCoverage` (the V8 path is
  byte-unchanged); the single-test strategy preserves `resolvable = matched>0` across every format;
  SARIF is advisory, never on the blocking path.
- **(a) one suite run per fingerprint** — fold RESULT schema v3→v4 carries suite-execution evidence,
  and `run-gates --record` **credits** the `unit-tests` gate from it instead of re-spawning (strictly
  fingerprint-bound + tree-unchanged + command-identity + exit-0; no "recent enough" cache).
  **(c) same-segment re-attest** — a recorded `reattest` receipt anchors custody at a new file hash
  for a green-only test append without fabricating a red-observe (the honest replacement for
  mis-using `red-proof`). **(f) `--preflight`** — the cheap set only, actions routed by kind, no
  suite/probe spawn.
- **(b) doc-parity** — a new read-only lint + mode: a closed, live-imported registry pins each
  mode-contract doc token to its code constant (caps, schema versions, the ledger vocabulary),
  fail-closed on drift. **(d) `review-state --await`** — block until every recipe-named backend has
  a fresh grounded receipt for the current tree (receipts-not-pgrep; deadline-first, bounded sleep).
  **(e) `grounding --ledger-summary`** — a loop/base-scoped review-ledger digest for `--facts`,
  fail-closed on an unreadable/malformed ledger. **(g) `record --from-receipts`** — draft
  `backends[]` from the current-fingerprint receipts; an explicit non-degraded row is a loud STOP.
- **(h) a rotation regenerates `docs/ai/index.md`** (the memory-canon `archive-decisions.mjs` reuses
  the root-parameterized `check-docs-size.mjs --write-index --report`) — so an ADR rotation never
  leaves the index stale mid-release-matrix; **dogfooded on this very release** (AD-049's rotation
  regenerated the index automatically, zero mid-matrix trip).

**Stated residual (Option A).** The (a) credit rides `NODE_V8_COVERAGE`, an observable env var — a
test reading it could flip; bounded (fails-under-coverage caught by exit-0), documented, and tested.
The clean closure (Node ≥22 + `--test-reporter=lcov`) is queued.

## 1.39.0 — Fold boundaries: commit-anchored segments, the diff-size cap, the green-baseline receipt, no-repro-no-fold, and gate telemetry (AD-048)

A **feature** release (deployment-lineage head stays `1.3.0` — no migration; engine/memory/bridges
untouched). AD-047's own execution loop field-proved the next gap twice: the ledger hard-capped a
MULTIPHASE plan at 3 rounds total (11 real council rounds across 4 commit boundaries went
unrecordable, their late fixable-bugs unbindable), and custody obligations spanning the whole plan
forced a waiver for every later-phase edit of an earlier-bound test file (4 of 5 recorded
overrides). One structural move fixes both and gives the three most-replicated fold-boundary
effects in the review literature real teeth: **the SEGMENT**.

- **The segment (review-ledger schema v4)** — every new record carries `base` = the commit the
  dirty tree sits on (`git rev-parse HEAD`; null on an unborn branch); a segment = (activity,
  loop, base). Round numbering, `REVIEW_CAP`/`HARD_MAX` (values unchanged — scope corrected),
  every writer tooth, and `--check` operate **per segment**; a segment closes ONLY through a
  gated commit, so a round-counter reset is **earned, never declared**. The field-proven
  11-round/4-base shape records completely while round 4 within one segment stays refused.
  `--status` groups rounds by segment; v1..v3 records stay readable and never enter one (the
  failure reason names the schema upgrade).
- **The diff-size cap (D4, writer tooth)** — `recordRound` refuses a round whose changed source
  surface exceeds `AW_REVIEW_DIFF_CAP` (default 400 new-side lines; fail-closed parser) without a
  recorded segment-scoped **`size-cap`** override carrying the EXACT sanctioned magnitude (it dies
  at the next commit — a grown surface needs a fresh recorded sanction). Counted classes are
  pinned: assessable + unsupported SOURCE lines count (excluding TS would gift a bypass); tests
  and out-of-domain never count; pure deletions are free. The computation lives in the NEW
  NEUTRAL `tools/changed-surface.mjs` — one home shared with the coverage domain (the runner and
  the writer can never drift; the writer never imports the runner).
- **The green-baseline receipt (D5)** — `run-gates --record` mints a v4 **`gate-run`** record via
  the ledger's NEW sole-writer API `recordGateRun` (the runner never opens the ledger itself):
  the FULL declaration + exactly what ran + the tree fingerprint BEFORE and AFTER the run; a red
  run records honestly; a failed record is its own loud **exit 7**. `recordRound` then refuses
  without a **quality-green** gate-run at the current fingerprint — gates-before-review is
  computed, not remembered: a subset that omits a declared non-process gate (any `--only` run
  short of the full quality set) or a tree-changed run never satisfies, while the kit's own
  `--check` loop gates (a CLOSED whole-command classification — compound lines and suffix-named
  tools never match) legitimately fail mid-loop and never block — omitting THOSE is fine. The velocity tier
  auto-approves only the exact no-`--record` form. Revert-first beyond this ships as protocol +
  telemetry visibility — stated plainly, never pretend-teeth.
- **No-repro-no-fold (D6)** — a blocking finding of the previous segment round may not VANISH
  unclassified: present means present-AS-BLOCKING (a severity downgrade does not survive), a
  pending `escalate` never clears, and the new v4 triage class **`refuted`** is the honest
  phantom lane (mandatory grounds in `note`; it also resolves in `decideStop` — additive rows
  beside the untouched truth table — so an honestly refuted phantom minted at the hard-max round
  can never wedge a segment). Minors stay exempt. Every fixable-bug fold therefore binds its
  red→green `testId` at the round it folded — late binding on multiphase plans restored.
- **Segment-scoped fold custody (D7, fold ledger v3)** — run and observed-red records carry
  `base`; bound testIds, receipts, custody chains, and tamper all filter to the current segment.
  A committed phase's custody obligations **close with its commit** — the cross-phase churn class
  that forced 4 of BUGFREE-1's 5 overrides is dead (regression-pinned); a receipt never crosses a
  commit boundary, so a cross-segment fold still takes the recorded `red-proof` lane (the stated
  residual).
- **Gate telemetry (D8)** — `review-ledger --telemetry`: read-only COUNTS across all loops and
  both ledgers (rounds/segments, finding origins, classification distribution incl. `refuted`,
  per-backend verdicts + divergence rounds, override usage by scope, gate-run quality-green and
  red-results-by-gate, fold runs, observed-red receipts, quarantined probes). Counts only —
  which gates earn their keep stays the maintainer's judgment. Never combined with `--check`.
- Bound-test probes now pass the pattern in the `=`-joined `--test-name-pattern=` form — a test
  name beginning with `-`/`--` no longer parses as a node option and silently selects no test
  (the pattern-half sibling of AD-047's dash-spawn fix; found live by this release's own `--red`
  loop).
- Surfaces in lockstep: both mode-refs + `gates.md` (the runner's claim is now "writes nothing
  BY DEFAULT"), README rows, catalog one-liners, the procedures advisor (run `run-gates --record`
  BEFORE recording a round; per-segment wording), velocity notes; the surface test pins every
  token.

Dogfooded live on its own three-segment execution loop (the AD-047 precedent): the cap fired on
the plan's own 792-line Phase-1 surface (exact re-sanctions recorded), the quality-green receipt
was consumed by the D5 tooth at the very first segment-2 round, and segment closure was exercised
end-to-end at each phase commit.

## 1.38.0 — Honest red→green: observed-red receipts, flaky quarantine, content custody, and the oracle-tamper guard (AD-047)

A **feature** release (deployment-lineage head stays `1.3.0` — no migration; engine/memory/bridges
untouched). AD-046 verified each bound test is resolvable and green — this release closes its one
named hole: **nothing proved the test ever FAILED before the fix**. A test written green beside the
fix ("fix theater") passed every shipped check. Now the gate demands the whole honest sequence:
red observed → fix folded → green observed — with the test's bytes in custody in between.

- **Observed-red receipts** — a new runner verb, `fold-completeness-run.mjs --red "<testId>"`,
  observes a test on the REAL pre-fold tree: failing on N/N runs → it mints a receipt (testId,
  rerun counts, the test file's sha-256, fingerprint) into the fold ledger (schema **v2**: records
  carry a kind, `run` | `red-probe`; v1 records stay readable, a v1 record as the loop's latest run
  fails with a re-run reason). Observed-green / unresolvable / mixed / timed-out are DISTINGUISHED
  refusals — nothing is written. A test that cannot even load pre-fold is authored with a dynamic
  `import()` (the refusal says so).
- **The N/N verdict algebra** — every probe side runs `AW_FOLD_RERUNS` times (default 3): RED and
  GREEN are strict N/N verdicts; anything mixed or timed out is **QUARANTINE** — never converted,
  no override lane (a flaky pin proves nothing — replace the test). Probes gain the kit's first
  spawn timeout (`AW_FOLD_PROBE_TIMEOUT_S`, default 120, per RUN, probes only); both knobs go
  through one fail-closed positive-integer parser.
- **Content custody** — the gate requires, per bound testId: the receipt, the receipt PRECEDING the
  loop's latest run (a post-hoc red proves nothing), N/N-green probes, and that the green test is
  **byte-identical** to the test seen failing (per-FILE hash custody; appending the next fold's red
  test re-attests its file without ceremony). Probes always spawn the safe resolver's canonical
  absolute path — a leading-dash or OS-resolved traversal path would execute a different file than
  the hashed one.
- **Oracle-tamper guard + recorded overrides** — the runner records a tamper surface over the
  tracked diff (test-classified paths + bound-testId file halves at HEAD, by hunk old-side
  polarity; pure additions and new test files never trip it; parsing is config/platform-proof).
  The gate fails closed on a tampered file without a recorded **`oracle-change`** override; a
  **`red-proof`** override waives receipt+custody for exactly one testId (the loud escape for a
  genuinely unestablishable red). Overrides are a new review-ledger record kind (schema **v3**;
  v1/v2 records stay valid; exact per-scope payloads), written only by
  `review-ledger-write override --json '…'` with the standard teeth plus a strict
  single-in-flight-loop rule. **Never silent: every waiver is a durable, auditable ledger entry.**
- **Honest limits (stated):** insertion-only weakening inside a pre-existing test body,
  expectation artifacts outside test files (snapshots/goldens), and weakening an already-green
  test behind a newer same-file receipt (characterization-pinned) remain in the stated
  self-discipline residual class; ledgers stay forgeable — this is a self-discipline mechanism,
  not a security boundary. No mutation testing ships (still shelved); the checker still fails
  closed on any mutation data.
- Dogfooded live on its own development loop: ten pre-fix receipts, six council-found bugs folded
  strictly red→fix→green, and the guard's own refusals caught one premature fix mid-plan.

## 1.37.1 — Fix: the fold-completeness probe on Node 18/20 counted pattern-filtered SKIP lines as executed tests

A **patch** release (one product fix + its pinned fixtures; no other change). On Node 18/20 —
versions the kit supports — `node --test --test-name-pattern` EMITS every non-matching test as
`ok N - <name> # SKIP test name does not match pattern` (newer Node omits them), so the 1.37.0
probe parser counted those lines as real matches: a `testId` whose pattern matches NOTHING was
reported **resolvable with a green baseline**, and the fold-completeness gate green-vouched a test
that never ran — defeating the gate's purpose on exactly those Node versions. Caught by the CI
matrix (node 18 + 20) on the 1.37.0 release commit; invisible on newer local Node.

- `parseProbeOutput` now ignores any TAP result line carrying a **SKIP/TODO directive** — a skipped
  test was not executed, on any Node version; a real test name containing a literal `# skip` would
  only fail CLOSED (unresolvable), never open.
- New pinned fixtures: the node-18/20 pattern-filter TAP shape (nomatch → unresolvable; a matched
  test among skipped ones still resolves), a lowercase `# skip`, and a `# TODO` directive.

## 1.37.0 — Fold-safety completion: a fixable-bug requires its test, and a coverage gate attests the fold against the changed code (AD-046)

A **feature** release (deployment-lineage head stays `1.3.0` — no migration). AD-045's ledger computed
WHEN a review loop stops; this release mechanizes **"a fold carries no new bug"** — M2 + M3a of
DEBT-TEST-COMPLETENESS. **No mutation testing ships** — that half was researched and shelved (see the
honest-limits note below).

- **M2 — testId enforcement (ledger schema v2).** A `fixable-bug` triage classification now REQUIRES a
  `testId` (`<test-file>#<test-name-pattern>` — a `#` separator with both halves non-empty; the writer
  validates FORMAT only, staying hermetic). Schema 1→2 with per-version validation: historical v1
  records stay valid on read, a mixed ledger reads back clean; the writer emits v2 only; `decideStop`
  is untouched.
- **M3a — the fold-completeness tool pair (read/run split, mirroring the ledger's read/write split).**
  `tools/fold-completeness-run.mjs` — the SOLE tree-toucher + result writer: ONE suite run under
  `NODE_V8_COVERAGE` (the coverage dir lives OUTSIDE the work tree), the changed surface classified by
  a CLOSED extension rule (assessable JS · unsupported TS/JSX fails the gate closed · out-of-domain
  docs/config listed loudly, never blocking), every bound testId probed shell-free for resolvability +
  a GREEN baseline, and ONE machine-only record bound to BOTH the tree fingerprint AND the sorted
  fixable-bug testId set — either moving makes the record stale. `tools/fold-completeness.mjs` — the
  read-only `--status` / `--check` gate (fail-closed; the normative exit contract lives in its header,
  the single home) that never imports the runner (import-split test).
- **Command surface** — the `fold-completeness` catalog entry (a writer) + `### Mode: fold-completeness`
  + its mode reference. **Consumer seeding is deliberately ON HOLD**: the signal is JS/V8-only in v1,
  so the consent-gated seeder does not offer this gate yet — wire it by hand (the mode-ref carries the
  candidate `gates.json` line and the hold's reason).
- **Activity-aware canon pointer (with engine 1.14.0)** — the procedures advisor renders the ledger
  pointer (record / `--status` / `--check`) for `plan-execution` ONLY, plus an unconditional
  triage-classification bullet (`fixable-bug / inherent-layer-residual / escalate`) for every
  review-backed activity.
- **Honest limits (stated in the tool headers, like `review-state`'s):** coverage proves EXECUTION, not
  assertion — the per-fold proof remains the red→green test discipline (M2), the coverage run is the
  whole-surface prefilter; records/testIds are forgeable (a self-discipline mechanism, not a security
  boundary); line-entry granularity (same-line branch gaps are out of scope without an AST).
  **Mutation (M3b) was researched and SHELVED** — bounded local-boundary mutation did not catch the
  motivating interaction bug and is not language-independent; records carry a reserved EMPTY `mutation`
  shape and the checker fails CLOSED on any record carrying mutation data.

## 1.36.0 — Review-round ledger: the prose crossover-stop becomes a computed signal (AD-045)

A **feature** release (deployment-lineage head stays `1.3.0` — no migration). The review-loop
crossover-stop that `planning.md` §9 and `procedures.md` describe in prose — "cap ≤2 rounds", the
crossover, "fold-at-altitude vs residual", "{round N · finding-origin tally · per-backend verdict} …
a computed signal, not a remembered rule" — was **prose with no checker** and broke under load. This
ships it as a **mechanism** (DEBT-REVIEW-CAP): a review-round **LEDGER** that protects every consumer
project's `plan-execution` review loop.

- **`tools/review-ledger.mjs`** (read-only) — the record schema (two kinds, `round` / `triage`,
  internally-consistency-validated), a tolerant reader (malformed lines counted + surfaced, never
  dropped), the pure **`decideStop`** truth table returning exactly one state under a fixed precedence
  (**converged > resolved-residual > triage-required > continue**) from machine fields only, the
  integrity receipt cross-check, and the **`--check`** gate — **fail-CLOSED** on every unknown state
  (detector failure · unreadable / malformed ledger · a corrupt round sequence · more than one plan
  in flight).
- **`tools/review-ledger-write.mjs`** (the sole writer, over the hardened `atomic-write` core) —
  `record` / `classify` with **the teeth**: it refuses a round while triage is required, beyond the
  hard-max ceiling of 3, or without a grounded review receipt, and enforces round-sequence integrity +
  round-bound classifications. The read/write split is pinned by an import-split test; the ledger lives
  in the git dir (uncommittable by construction, mirroring the receipts precedent).
- **Command surface** — a `review-ledger` catalog entry + `### Mode: review-ledger` + its mode
  reference; the conditional `seed-gates` candidate (offered only when `plan-execution.review` is
  reviewed / council).
- **Honest residual** (stated in the tool header, like `review-state`'s): the ledger attests a review
  occurred and its ship-class is consistent; it does not prove the recorded counts are truthful nor
  that a self-reported `degraded` is real — a self-discipline mechanism, not a security boundary.

Self-arming dogfood: this release's own review loop was recorded through the ledger it builds
(`--check` exits 0 via the `converged` branch). The optional per-fold `testId` slot exists but stays
**unenforced** — enforcement + a fold-completeness signal + the canon-pointer mechanization are the
next plan (DEBT-TEST-COMPLETENESS).

## 1.35.0 — Host-level bridge settings surface + Codex Fast tier as configuration (AD-043)

A **feature** release (deployment-lineage head stays `1.3.0` — no migration). Bridge knobs like the
Codex Fast tier are now enabled **through a host-level settings file that survives kit upgrades**,
never re-researched and re-patched per host; the kit surfaces, reconciles, and honestly refreshes
that surface. Ships **bridges 2.3.0** inside the tarball (the four wrappers' shared settings-reader
block + the `CODEX_SERVICE_TIER` knob + the typed `settings` manifest schema, Phase 1). The kit
machinery (Phase 2):

- **`bridge-settings` mode — the host-config reader + consent-gated writer.** New
  `tools/bridge-settings.mjs` (+ its read-only core `tools/bridge-settings-read.mjs`) reads/writes
  `${XDG_CONFIG_HOME:-~/.config}/agent-workflow/bridge-settings.conf` — a `KEY=VALUE` file **outside
  every kit tree** (D2, upgrade-survival is structural). Previews by default, `--apply` writes via a
  hardened out-of-tree atomic core (`writeContainedFileAtomic` / `writeHostConfigFileAtomic`,
  factored from `atomic-write.mjs` — symlink/parent/TOCTOU-safe, dir created on first use). The
  allowlist + typed validation come from the **bundled bridge manifests** (`settings` blocks,
  manifest-as-source / D6 — `settingValueValid` is now the single shared predicate). It refuses an
  unknown key, an out-of-range/invalid value, and — loudly, naming the key — a duplicate-carrying
  file; model/effort stay unsettable (the quality guard is untouched, D4). Routed in `SKILL.md`
  (`guarded` kind) with `references/modes/bridge-settings.md`.
- **Refresh overwrite honesty (D5).** `tools/setup-backends.mjs` now byte-compares a placed bridge
  against the bundle on an equal-version re-sync and **states** the local edits it overwrote (file
  list + the settings-file pointer), instead of the old silent wipe; a version upgrade never cries
  wolf about the version delta, an unreadable placed file degrades honestly, a placed-only extra is
  preserved and never claimed as loss.
- **Init/upgrade reconcile.** `init` (`bin/install.mjs`) and `Mode: upgrade` run
  `bridge-settings --reconcile` after the bridge refresh: every settings-file key is validated
  against the new bundled manifests; an unknown/retired key is a loud flag, **preserved verbatim**
  (never edited — the lens-region posture).
- **Status + advisor surfaces (fact-only).** `status`' execution-backends block, the `procedures`
  driving-contract render, and `recipes --status-line` now surface the active knobs (env>file>default)
  and each wrapper's settable knobs — fact-only, no model claim, localized-on-error; the status line
  stays byte-identical unless a knob is active.
- Parity + budgets: new `test/settings-reader-parity.test.mjs` pins the reader block byte-identical
  across the four wrappers; the always-loaded router stays `≤ 10240 B` (the equal-head reconcile
  enumeration was trimmed to its step-3 pointer to make room for the new mode); the `routerPlusMode`
  budget is re-pinned `29696 → 30720` (documented) for the reconcile paragraph added to `upgrade.md`.

## 1.34.0 — Onboarding UX: one batched setup prompt, honest installer messaging, the visible accelerator funnel, and the consent-gated gates seeder (AD-042)

A **feature** release (first-contact flow + a new consent-gated writer; deployment-lineage head
stays `1.3.0` — no migration). First contact now interrupts once instead of three times, the
opt-in accelerators are discoverable from every happy path, and a project's own verification
commands can be seeded into `docs/ai/gates.json` behind an explicit per-entry yes:

- **F11 — ONE batched setup prompt.** Bootstrap asks the three setup questions (visibility /
  conversational language / attribution) as one structured multi-question prompt where supported
  (`AskUserQuestion`, up to 4 questions per call), records each answer individually, and writes
  nothing until all are answered (`references/modes/bootstrap.md` preamble + steps 2–4;
  `references/contracts.md` · `references/shared/deploy-tail.md` · `launchers/windsurf-workflow.md`
  reworded to match). Upgrade batches its two migration asks the same way ONLY when BOTH
  `AGENTS.md` blocks are missing (a pre-1.1.0 deployment), collects them in step 6 BEFORE the
  migrations apply, and never re-asks a collected answer (`references/modes/upgrade.md`); the four
  migration files are untouched — their own ask stays the standalone fallback. New
  `test/ask-contract.test.mjs` pins the wording across all 7 files and holds the kit↔memory
  `references/contracts.md` ask paragraph byte-identical (a hand-lockstep pair, deliberately not a
  sync-mirrors family).
- **F12 — the installer says what a returning user needs.** `bin/install.mjs` prints a restart
  hint on every run over a PRE-existing install ("restart the session so the agent reloads the
  refreshed kit files") — on the verb path, at most once per run, surviving even the fatal
  engine-install abort — and replaces the false "Claude Code / Codex / Devin Desktop all use the
  same /agent-workflow-kit" claim with the real per-agent matrix (Codex invokes via its `/skills`
  menu and may auto-trigger) in `--help` AND the final next-steps block. Pinned in
  `bin/install.test.mjs`.
- **F10a — the opt-in funnel is visible.** The welcome-mat ladder
  (`references/shared/report-footer.md`) gains caveat-aware rungs: velocity when the allowlist is
  unseeded, `agents` when no cheap-lane vehicle is placed, `hook` when gates are DECLARED
  (non-empty — file presence alone would misfire on the empty seed) but the hook is unwired; the
  two new signals ride the existing status envelope (`tools/family-registry.mjs`
  `surveyCheapAgents` + `surveyGateHook.declaredGates` → `tools/view-model.mjs` →
  `tools/renderers.mjs` — no new helper call). Bootstrap step 11 ends on a compact
  optional-accelerators block (velocity · agents · gates seeding + hook · set-recipe;
  preview-first, nothing runs without a yes), and `help` output gains a matching "Tune" tail
  (`tools/commands.mjs` — no new mode, no new kind; the router SKILL.md is untouched). New
  `test/report-footer-rotation.test.mjs` pins one shorthand ladder literal across
  upgrade + bootstrap; the `gate-approve-hook` fixture is refreshed to the live 10-gate shape.
- **F10b — the consent-gated `gates.json` seeder (the seeding↔hook trust chain).** New
  `tools/seed-gates.mjs`: dry-run by default (prints the derived `{ id, title, cmd }` entries,
  writes NOTHING; declining leaves the file byte-identical); `--apply [--only <id>]…` appends
  exactly the consented entries — append-only (never modifies or removes an existing entry),
  id-collision refusal, validator-checked (it imports the runner's `validateDeclaration`; the
  runner never imports it), stamp-gated apply, and OUTSIDE every velocity tier (a consent-per-run
  writer is never pre-approved). Offered candidates are terminating verification classes only
  (test / lint / type-check / build) — release/publish/deploy scripts, watch/serve modes, and
  MUTATING variants (`lint:fix`, `test:update`, bodies carrying `--fix`/`--write`/`-w`/`-u`)
  never enter the offer; commands are package-manager-aware (npm/pnpm/yarn). The review-state
  candidate is included ONLY when `docs/ai/orchestration.json` declares reviewed/council on
  `plan-execution.review` (the slot the checker enforces), with the resolved QUOTED path. Every
  preview prints the trust-chain disclosure: the hook auto-approves byte-exact declared commands —
  seeding and hook wiring are two separate consents. The hardened atomic write core is extracted
  into `tools/atomic-write.mjs` (exclusive-create tmp+rename, TOCTOU re-check, symlink STOPs) and
  shared with `tools/orchestration-write.mjs` (public API unchanged). The consent-seed protocol
  lives in `references/modes/gates.md`; `references/modes/review-state.md` step 3 now names the
  seeder path ("by hand OR the explicit-consent seeder — never without consent").
- **AD-039 amendment (documented, AD-042):** `test/router-contract.test.mjs` `routerPlusMode`
  28672 → 29696 — the F11 upgrade batching caveat is +422 B of new contract text against 154 B of
  headroom; the router itself is byte-identical. Tarball 116 → 118 files
  (`test/package-content.test.mjs` count + payload pins for the seeder pair).

## 1.33.0 — The agent-rules lens region: render + reconcile from the engine canon (AD-041)

A **feature** release (new shipped tool + wiring; deployment-lineage head stays `1.3.0` — the
refresh is stamp-independent, no migration). The deployed `docs/ai/agent_rules.md` lens section
is now a RENDER of the engine's canonical fragment, kept current by the kit:

- **New `tools/lens-region.mjs`** — the lens reconcile: heading-anchored region (no markers; a
  renamed heading is a natural preserve+advise), render with the file's OWN section number,
  refresh IFF the body matches the engine fragment or a known-prior body (fragment + prior store
  read LIVE from the installed engine — no kit-side prior constants), a customized region
  preserved verbatim + a one-line advisory, cap-guard from the target's frontmatter `maxLines`
  (loud non-fatal refusal; no frontmatter → stated skip), atomic write, document EOL preserved.
  Lazy + fail-loud: an absent/invalid engine is a STOP with the install command; a valid engine
  older than 1.13.0 (no lens pair) is a stated soft skip. CLI:
  `node tools/lens-region.mjs reconcile <path/to/agent_rules.md>`; invariants pinned by
  `tools/lens-region.test.mjs` incl. the canon-change simulation (v1 deploy + v2 engine →
  refreshed; re-run → zero-diff).
- **`Mode: upgrade` step 3** gains the SEVENTH stamp-independent reconcile (plain-language
  outcomes: refreshed / already current / custom preserved + note / file absent / engine too
  old / over the line cap), reported in both the step-4 and step-8 exit reports; the stale
  "other three reconciles" phrasing went count-free.
  `references/shared/composition-handoff.md` runs the same reconcile in BOTH bootstrap paths
  (its own precondition: after `docs/ai/agent_rules.md` exists) — this is what converges a
  stale-memory seed; `handoffPlan` names the lens region in `kitWrites` for both paths.
- **`family-registry`**: a distinct plain-language `status` caveat for an engine that does not
  ship the lens canon — keyed on the PAIR (fragment + prior store), so a half-shipped engine
  never reports healthy.
- **`test/lens-mirror.test.mjs` REWRITTEN** to render-parity vs the known-canonical set (each
  template lens block byte-equals a render of the engine fragment or a prior-store entry; the
  checkout additionally pins the CURRENT render; injected non-vacuity). The 22-token × 4-file
  vocabulary mesh is deleted — token presence now lives in the ENGINE's own lens-fragment guard,
  so a future lens wording change is an engine-only release (no forced kit/memory diffs).
- `references/templates/agent_rules.md` §2.5 intro carries the provenance clause (the render);
  `tools/engine-source.mjs` exports `LENS_FRAGMENT_REL` + `LENS_PRIORS_REL`. Tarball 115 → 116
  (`lens-region.mjs` reverse-pinned). AD-039 byte budgets hold unchanged.
- Repo-local release harness: `scripts/release/smoke-init.mjs` gains repeatable
  `--expect-file <sandbox-HOME-relative path>=<substring>` (installed-file content assertions;
  both path dialects fenced to the sandbox HOME).

## 1.32.0 — Approval-idle reduction: the opt-in `velocity --kit-tools` tier, an audited core extension, and the standing-consent advisory (AD-040)

A **feature** release; packaging-only for deployments (lineage stays `1.3.0` — no `docs/ai`
structure change, no migration). Routine read-only kit-tool invocations — the session-start
discovery line, the procedures advisor, the status/backends/gates checks — stop idling on
approval prompts, opt-in and honestly labeled; nothing that writes, commits, or publishes gets
any quieter.

- **`velocity --kit-tools` (opt-in tier).** On top of the read-only core, seeds 12 entries derived
  from the RUNNING skill's own location at seed time: 8 read-only kit tools as resolved-absolute
  script path + args wildcard (`recipes` / `procedures` / `family-registry` / `detect-backends` /
  `commands` / `review-state` / `manifest/validate` / `release-scan`), `run-gates.mjs` as ONE
  exact byte-string pinned `--cwd <resolved project root>` and advertised **project-exec, never
  "read-only"** (a wildcard would be broader than the AD-037 hook boundary), and the three
  default-dry-run writers' exact arg-free preview byte-strings (`velocity-profile`,
  `cheap-agents`, `gate-hook`) — every `--apply`/`--write`/`--yes` still prompts. Fail-safe by
  construction: a moved skill or stale path simply prompts again; non-POSIX / space- /
  quote-carrying paths are refused up front with a typed error (hand-add fallback). Flagless
  `velocity` behavior is unchanged (validates core-only, never depends on skill paths).
- **Dead-rule prevention as a test.** The `velocity.md` tier subsection lists the covered dispatch
  line per tool (the documented-invocation source); the new `test/kit-readonly-tools.test.mjs`
  substitutes the resolved skill dir (+ project root for run-gates) into each line and asserts the
  seeded byte-form matches (prefix for wildcard, equality for exact) — plus the tier ↔
  `commands.mjs` catalog-partition guard (run-gates the only project-exec member; the two
  non-mode-backed validators get a writes-nothing source assertion).
- **Audited read-only core 18 → 31 (the AD-021 empirical method, probe record in AD-040).**
  Survivors: `diff`, `stat`, `du`, `basename`, `dirname`, `realpath`, `git rev-parse`,
  `git blame`, `git shortlog`, `git describe`, and the FIXED forms `git tag --list`,
  `git stash list`, `git worktree list` (their bare forms mutate — probe-proven). FAILED and
  excluded: `file` (`-C -m` compiles a magic FILE WRITE) and `git cat-file` (`--textconv`/
  `--filters` run configured filters; `git show` already covers the reads). The PreToolUse hook's
  `SEEDED_READONLY_CORE` extends in LOCKSTEP (order-sensitive parity guard); an already-placed
  hook keeps the OLD core (a strict subset) until a delete-to-reseed refresh.
- **Sharper pre-existing advisory.** `node …`-shaped allow entries OUTSIDE the derived tier
  (foreign script path, foreign `run-gates --cwd` root) are now flagged for hand review — the
  tier's shape can never hide arbitrary local JS.
- **`set-recipe` standing-consent advisory (wording-only).** After a `--write` that names a
  reviewed/council recipe, the mode file now advises the one-time HAND-adds
  (`codex-review` / `agy-review` / `grounding.mjs`) to `settings.local.json` — stating plainly
  that auto-approval spends subscription quota without a per-run prompt, the kit never writes
  that file, and the entry must match the invocation byte-form including quoting. Solo recipes
  get no advisory; the tool echo is untouched.
- **Honesty floor, twinned.** The velocity residual notice + its `velocity.md` prose mirror now
  both carry the approval floor: every writer apply-class flag still prompts, clobber-protection
  STOPs still stop, the three release asks (commit/push/publish) stay maintainer-owned.

## 1.31.0 — Progressive disclosure: SKILL.md becomes a thin router over references/modes + references/shared (AD-039)

A **feature** release; packaging-only for deployments (the deployment lineage stays `1.3.0` — no
`docs/ai` structure change, no migration). The 112,106 B / 680-line SKILL.md monolith — loaded
whole on EVERY invocation — becomes a **10,139 B router** plus per-mode files, so an invocation
reads only what it needs:

- **The router** keeps the always-needed core: the composition-root decision (detect → delegate /
  fallback + the init refresh-cascade), the safe-routing rule + version-status routing note, and
  16 bare `### Mode:` headers each carrying ONE line — the catalog `kind` EXACTLY + ``read
  `${CLAUDE_SKILL_DIR}/references/modes/<mode>.md` before acting.``
- **`references/modes/<key>.md` ×16** — the mode bodies, moved verbatim (set-equality-guarded
  against the `tools/commands.mjs` catalog). **`references/shared/`** — the point-of-use
  contracts: `report-footer.md` (backend-status line · version block + welcome mat · version
  disclosure), `composition-handoff.md` (hand-off + bounded pointer reconciliation),
  `deploy-tail.md` (Gotchas · Setup contracts · System principles · Hard-Constraints template).
  Each mode file opens with one `Requires:` line naming its shared reads (bootstrap/upgrade → all
  three; status → the report footer; the daily modes none).
- **Byte budgets are acceptance, not vibes** — the new `test/router-contract.test.mjs` asserts,
  over the real files: router ≤ 10,240 B · router + any mode ≤ 28,672 · every full read set
  ≤ 53,248 · the daily no-shared modes ≤ 16,384 (realized: 10,139 · 27,392 · 48,419 · 14,121 —
  a daily `help` run is ~10× lighter, the worst path (`upgrade`) ~2.3×). It also pins the D4
  pointer audits permanently: every `Requires:` resolves, zero italic/plain cross-mode refs, zero
  bare kit-relative links, moved shared-section references carry their pointer.
- **Nothing else moved:** runtime routing untouched (`routeInvocation` never reads SKILL.md);
  packaging additive (`references/` already rides `files[]`; the npx installer copies it
  recursively; tarball 96 → 115 files, exact-count-pinned); frontmatter byte-compatible with the
  twin version readers; 7 content-coupled guards re-anchored to the new files.

## 1.30.0 — Review-recipe enforcement: the configured recipe is impossible to miss, "reviewed ≠ shipped" is detectable, grounding is a command (AD-038)

A **feature** release (ships the bundled bridges refreshed to **2.2.0**). Origin: a real
council-substitution incident + independent kit-user feedback — the configured review recipe could
be silently skipped, downgraded, or run before later edits, and nothing could detect it. Three
mechanisms, each self-firing at its point of use:

- **The discovery line** — `tools/recipes.mjs --active-line` (`Mode: recipes`): exactly ONE
  machine-composed line rendering the **CONFIGURED** recipe of every activity/slot from
  `docs/ai/orchestration.json` + live readiness — source labeled, degradation stated, wrapper set
  named, explicitly contrasted with the readiness recommendation (which is informational). Wired
  where a session already reads: the deployed `agent_rules.md` §1.1 gains step 2 (read the
  orchestration config BEFORE picking a task; a silent recipe downgrade is a forbidden
  substitution) and `handover.md` gains a standing **"Active recipes:"** slot — both template
  regions byte-identical with the memory copies (new `test/template-region-parity.test.mjs`,
  injected-divergence non-vacuous); `set-recipe` now ECHOES the freshly composed line + a
  handover-slot reminder after every successful `--write` (additive `activeLine` field in
  `--json`). New `test/active-recipe-line.test.mjs` proves the line derives from the CONFIG, not
  the recommendation.
- **`/agent-workflow-kit review-state`** (`tools/review-state.mjs`, read-only + colocated tests) —
  makes "reviewed ≠ shipped" mechanically detectable. The 2.2.0 review wrappers append one JSONL
  receipt per SUCCESSFUL review to `<git dir>/agent-workflow-review-receipts.jsonl`
  (`AW_REVIEW_RECEIPTS` overrides; never committable by construction); the checker resolves the
  effective `plan-execution.review` recipe, recomputes the canonical **uncommitted-state
  fingerprint** (sha256 over staged diff + unstaged diff + untracked-not-ignored contents — exactly
  the review-payload domain), and `--check` exits 0 only when every recipe-named backend holds a
  **fresh, grounded, current-fingerprint** receipt (**presence, not unanimity** — verdicts stay
  orchestrator judgment). Any later edit stales the receipts; plan/diff receipts and continuations
  (`fresh:false`) are informational-only — after a fold, only a fresh grounded re-run restores
  green. Normative exit contract in the tool header; plan-in-flight detector keyed on the
  documented `docs/plans` naming convention; honest residual stated (`--no-verify`, receipt-file
  deletion — discipline, not a sandbox). The gate line is **never auto-seeded** ([[AD-021]]): the
  template `gates.json` stays empty; the candidate line lives in `Mode: review-state`/`Mode: gates`
  prose. New `test/review-fingerprint-parity.test.mjs` proves bash (both wrappers, byte-identical
  block) ↔ node fingerprint parity — hash, serialization, AND behavioral domain equality.
- **`/agent-workflow-kit grounding`** (`tools/grounding.mjs` + colocated tests) — the
  grounded-review facts assembler, catalogued honestly as a **WRITER**: `--constraints` slices the
  root `AGENTS.md` Hard-Constraints section verbatim (exactly-one-match, else a loud STOP);
  `--plan <path>` extracts the decision-bearing sections (`## Approach` + `## Verification`
  required, `## Decisions (locked)` when present; duplicates STOP); output honors the wrapper's
  `AGY_MAX_PROMPT_BYTES` budget minus `--reserve-bytes` with a loud tail-trim; `--out` accepts only
  gitignored / out-of-repo scratch (a tracked or in-repo not-ignored path is refused — a new
  untracked file would move the fingerprint it grounds). `procedures.mjs` renders the invocation as
  a POPULATED pre-step whenever agy is dispatched (exactly one plan in flight → its path; else a
  placeholder + discovery caveat; additive `groundingPreStep` in `--json`).
- **Bundled bridges 2.2.0** (mirrors byte-refreshed): `codex-review.sh` mandates + parses ONE
  literal `Verdict: ship|revise|rethink` line (schema mode reads the JSON field); `agy-review.sh`
  records the `### Verdict` token verbatim (SHIP / SHIP WITH NITS / REWORK), `grounded` +
  `factsHash` from `--facts` (an empty payload is visible), and marks continuations `fresh:false`
  with a one-line fresh-run notice; a receipt write failure warns and never fails the review. The
  review-role `capability.json` contracts gain the `receipt` block (the fingerprint definition
  home) — three-way lockstep wrapper `--help` ↔ manifest ↔ `detect-backends.mjs` registry,
  drift-guarded.
- **Catalog/report wiring:** two new SKILL modes + README rows; the bootstrap/upgrade report
  footers paste the active-recipe line beside the backend-status line; `package-content` pin
  94 → 96 (the two new tools).

## 1.29.0 — Velocity scope C: an opt-in PreToolUse gate-approval hook

A **feature** release (ships the bundled bridges unchanged at **2.1.0**). The shipped, probe-proven
closure of the velocity trust-posture residual ([[AD-021]] scope C, recorded in **AD-037**) — a
new opt-in `.claude/` writer, the family's third:

- **`/agent-workflow-kit hook`** (`tools/gate-hook.mjs`) — places a **self-contained** hook runtime
  (`references/hooks/gate-approve.mjs` → `.claude/hooks/agent-workflow-gates.mjs`; no kit imports, so
  the placed copy survives an uninstall) and wires ONE `PreToolUse` "Bash" entry into
  `.claude/settings.json`. Velocity writer discipline verbatim: `--dry-run` default, deployment-gated
  `--apply`, symlink-safe, refuses unsafe modes in either settings file, merge-don't-clobber,
  idempotent, never `settings.local.json`, never commits. Place-file-FIRST-then-wire; a malformed
  existing `hooks` shape or a diverged-and-unwired target file is a STOP with zero writes (it refuses
  to wire an unknown script as a hook); the target is re-verified no-follow immediately before wiring.
- **The hook's decision ladder**, read against `docs/ai/gates.json` LIVE per call (one declaration,
  two consumers with *Mode: gates* — editing gates.json never needs re-wiring): **(a)** a command
  BYTE-EXACT to a declared gate `cmd` (trim-only; never a pattern — the rejected AD-021 shape),
  invoked from the project root, under `default`/`acceptEdits` → `allow`; **(b)** a seeded-read-only
  command carrying a documented runtime residual (output redirection, command/process substitution
  `$(…)`/`` ` ``/`<(…)`, or the `--output` write-flag family — matched as a whole-command substring so
  a quoted/escaped form can't hide it) → `ask`, overriding a settings allow rule (**proven live** on
  Claude Code 2.1.185); **(c)** else no decision. Never `deny`. Fail-safe is **decoupled**: a broken
  `gates.json` disables only (a), the guard keeps running; every anomaly exits 0, never 2. Validation
  parity with the runner (`_README` included) — an invalid declaration approves nothing.
- **Integration.** `/.claude/hooks/` joins the hidden-mode footprint registry; `uninstall` gains the
  hook seam (reports the settings edit + preserves a still-wired or non-bundle file, removes only a
  byte-identical unwired one and cleans an emptied `.claude/hooks/`, all lstat-no-follow + AD-011
  preflight; the wired-probe reads DECODED settings JSON so an escaped `\/` path still counts as
  wired); `status` gains one row (wired / file placed / declaration present) through the full
  surface→view-model→renderers pipeline; the velocity residual notice + SKILL/README point at the
  shipped hook instead of a "deferred" one. Kit-only; the runtime + writer ride the tarball.
- **Review.** Council at the diff converged over four rounds (codex + agy, grounded): every finding
  closed one obfuscation-of-a-string-scan class (process substitution, quoted/escaped `--output`,
  JSON-escaped `\/`) or a TOCTOU/symlink window — folded by code with red→green regressions; the
  final round was codex **ship** + agy **SHIP**, 0 blockers / 0 majors.

## 1.28.0 — Lens-mirror guards the checked-vs-unchecked plan boundary

A **feature** release (template + test only; ships the bundled bridges unchanged at **2.1.0**).
The kit's half of the §9 sharpening:

- **`references/templates/agent_rules.md` (B5)** — the byte-identical sharpened lens bullet (see
  the memory 1.9.0 entry): a plan carries only checked syntax plus literal fixture/schema
  fragments a named test validates; un-run, logic-bearing syntax never lives in plan prose.
- **`test/lens-mirror.test.mjs`** — Set-1 gains the two new tokens `checked syntax` +
  `logic-bearing`, pinned inside the lens region of all four files (engine planning §9, engine
  procedures, both templates); template byte-identity unchanged; non-vacuity proven by an
  injected red→green (a broken token fails the guard twice over — region + byte-identity).

## 1.27.0 — Cost-tiered execution: the `gates` runner + the `agents` cheap-lane writer

A **feature** release (ships the bundled bridges unchanged at **2.1.0**). Two new modes move
mechanical work off the frontier lane — one batches every project gate into a single exit code,
the other places cheap-model subagents for extraction work:

- **`/agent-workflow-kit gates`** (`tools/run-gates.mjs`) — the **generic project gate runner**:
  reads the project-declared `docs/ai/gates.json` (`{ id, title, cmd }`, strict schema, unknown
  keys rejected — the declaration names WHAT to check, never who executes it), runs each `cmd`
  as ONE bash line from the project root, prints a per-gate PASS/FAIL table + one
  machine-readable summary line, exits 0 iff all green. A failing gate's own output is preserved
  verbatim; `--only <id>` re-runs a subset; **honest distinct outcomes** for a missing (exit 3,
  recovery named), empty (4), or malformed (5) declaration and a bash-less host (6) — never a
  silent green. Trust posture stated: it executes the project's OWN declared commands — a
  batching convenience, not a sandbox. 33 hermetic tests + one real-spawn brace-glob fixture.
- **`/agent-workflow-kit agents`** (`tools/cheap-agents.mjs`) — the opt-in **cheap-lane subagent
  writer** (the second `.claude/` writer, on the velocity discipline: dry-run default,
  deployment-gated `--apply`, symlink STOPs, never `settings*.json`, never commits). Places
  three bundled vehicles (`references/agents/`): `mechanical-sweep`, `changelog-skeleton`,
  `gate-triage` — each pinned `model: haiku` + `effort: low` + read-only tools (content-tested).
  A diverged existing file is **preserved and reported, never overwritten**. Claude-Code-specific,
  like velocity.
- **`gates.json` seeded everywhere** — `references/templates/gates.json` ships byte-identical in
  kit + memory (template-parity guard); bootstrap seeds it; upgrade **ensures-if-missing from
  the kit's OWN twin** (a stale memory never silently loses the feature) and preserves an
  existing declaration byte-for-byte. Also new on upgrade: a stamp-independent
  **enforcement-script ensure** seeds a missing `archive-decisions.mjs` pair into deployed
  projects (the kit's byte-identical fallback mirror of the memory canon — pinned by the new
  `test/scripts-mirror.test.mjs` across ALL shared reference scripts).
- **The advisor now routes by cost** — `procedures.mjs` renders an unconditional **cost-lanes**
  block (L0 script · L1 cheap subagent · L2 bridge · L3 frontier; cheapest adequate executor; no
  guardrail → no down-move; the red lines) + an additive `costLanes` field in `--json`,
  drift-guarded against the engine canon on both sides. One byte-identical cost-lane bullet
  joined both `agent_rules.md` templates (lens-mirror tokens + an injected red→green non-vacuity
  proof).
- **Footprint registries** — `KNOWN_FOOTPRINT` += `/.claude/agents/` (the vehicles stay
  invisible in a hidden deployment); `KIT_OWN_PATHS` += the two deployed decisions copies;
  snapshots + the `contracts.md` mirror row updated in lockstep. Tarball re-pinned (92 files,
  reverse pins for every new asset).

## 1.26.0 — Deterministic bridge freshness & delivery; machine-composed status line; honest installer messaging

A **feature** release (ships the bundled bridges unchanged at **2.1.0**). One architecture across
four fixes: **the registry computes, the tools speak, the agent pastes** — no factual line on these
surfaces is agent-composed anymore.

- **Bridge freshness is now visible.** `family-registry` compares each placed bridge against the
  kit-bundled mirror (both local files — nothing checks npm): behind → a plain caveat + the runnable
  `/agent-workflow-kit setup` recommend + `refresh.behind:true` in `--json`, reaching the
  bootstrap/upgrade footers and the welcome mat (priority 1 is now caveat-generic and quotes the
  firing note's OWN recovery verbatim); uncheckable → an explicit unknown note (never "current",
  never "behind"); zero-behind → the TOOL prints a checked-scope verdict (`all N checked members are
  current` — any unknown blocks the all-current claim). New dependency-free `tools/semver-lite.mjs`.
- **Placed bridges refresh on `init` and `upgrade`.** A refresh-only driver in `setup-backends.mjs`
  (`--refresh-placed`) refreshes proven-managed placed bridges and NEVER places an absent one —
  placement stays opt-in via `/agent-workflow-kit setup`. `npx … init` calls it best-effort (a miss
  is a loud warning + a recovery command composed from the resolved install target + exit 0;
  `--no-bridges` opts out; win32 is a stated skip); `Mode: upgrade` runs it as a fourth
  stamp-independent reconcile and pastes the output verbatim. **Never-downgrade:** a placed bridge
  NEWER than the bundle is a stated keep + "update the kit", enforced at both the plan and the write
  boundary (TOCTOU re-inspect at apply); an unparseable version is treated as legacy repair, stated.
- **The one-line backend status is machine-composed.** `tools/recipes.mjs --status-line` emits the
  exact line (deterministic order, one alias table; additive `statusLine` in `--json`; strict argv —
  an unknown flag exits loudly instead of masquerading as the human render); SKILL.md now says run
  the tool and paste its line verbatim — the realistic example that once got echoed as fact is
  replaced by an explicitly-placeholder template.
- **The installer speaks facts.** The final verb is keyed on the OBSERVED version comparison
  (installed / updated / refreshed-the-already-current / downgraded-under-`--allow-downgrade`); the
  same-version note states that the copy ran (a re-run repairs locally modified files) + a
  CONDITIONAL `@latest` hint; the false "npx likely served a cached build" accusation is gone. One
  message contract with the engine installer (engine `1.9.0`).
- Lens sync everywhere — "placed by `setup` (opt-in), refreshed by `init`/`upgrade` once placed" —
  across SKILL.md, both READMEs and `family-members.mjs`, guarded by the new region+token
  `test/init-refresh-lens.test.mjs` (non-vacuous, injected red→green proven).

## 1.25.0 — The bridge driving contract at the point of use (advisor render + wrapper `--help`)

A **feature** release (additive; ships the bundled bridges at **2.1.0**). An agent told to run a
bridge no longer re-derives the invocation from wrapper source — where it missed documented levers
(agy's `--facts`/`--decided` grounding, the `agy-review --continue` round-2 delta) and wasted
subscription runs on ungrounded reviews. The contract is now **delivered at the moment a recipe
dispatches a backend**, from ONE machine-readable source:

- **Manifest as source.** Each bridge `capability.json` dispatchable role (`review`, `execute`) now
  carries a structured `contract`: exact copy-pasteable **invocation descriptors** (operands and
  alternatives included), the **grounding** note, the closed **flag** set (agy-review), the
  **round-2 / resume** descriptors, and codex-exec's **tiered guarded passthrough**
  (always-blocked vs `CODEX_PROBE=1`-relaxable). Documented in `tools/manifest/schema.md`.
- **Advisor renders it at the point of use.** `/agent-workflow-kit procedures <activity>` prints,
  under every dispatched backend of every slot (review recipes AND `execute=delegated`), the full
  driving contract VERBATIM — e.g. council shows `agy-review code [--facts @f] [--decided @f] …`
  plus the `agy-review --continue` delta beside `codex-review plan|code`. `--json` carries the same
  in an **additive** `slots[*].contracts` field (`backends: string[]` unchanged).
- **Every wrapper answers `--help`/`-h`** — pre-preflight (no CLI, no login, no git tree, no
  AGENTS.md needed); keyed on the FIRST argument only, so an open wrapper's passthrough payload
  (`codex-exec - -- --help`) is never intercepted. The three **dispatchable** wrappers
  (`codex-review`, `agy-review`, `codex-exec`) print the manifest contract; `agy-run` (probe role —
  never dispatched by a recipe slot) ships a lightweight wrapper-authored help, pinned for
  pre-preflight reachability only, with no manifest pivot by design.
- **Drift-guarded in both directions (test-as-spec), for the dispatchable wrappers.** The kit
  registry mirror (`wrapperContractFor`) deep-equals each manifest; the advisor's rendered
  descriptor set set-EQUALS the manifest (a missing AND a stale-extra descriptor both fail); each
  dispatchable wrapper's `--help` set-EQUALS the manifest; and a **source-level reverse guard**
  extracts each dispatchable wrapper's real parser arms (mode/flag/resume/passthrough-tier `case`
  arms, heredocs excluded) and pins them to the manifest — adding a wrapper mode or flag without
  updating the surfaced contract fails a test.
- Stale "unguarded codex flags" wording in the codex bridge docs corrected to the real **guarded**
  passthrough contract.

## 1.24.0 — Humanize the deploy/version report: hide the internal structure number in the happy path

A **feature** release (report-contract only — no logic, migration, or lineage change; the
deployment-lineage head stays `1.3.0`).

The bootstrap/upgrade report no longer leads with the internal `docs/ai` **structure version**
(`deploymentHead`) — an un-actionable number that leaked into **every** successful report, including
zero-diff no-ops, and read as "smaller than the version on npm/GitHub".

- **Happy path is now plain.** A zero-diff no-op `upgrade` says **settings already current — no update
  needed** (rendered in the user's language); a fresh `bootstrap` keeps its "deployed and ready"
  framing. Neither surfaces the structure semver, the stamp filename, or any head/lineage vocabulary.
- **The number survives only where it is actionable** — the never-downgrade STOP gate and the explicit
  `Mode: status` view — now **named "the `docs/ai` structure version"** (never "lineage head"), paired
  with a plain, on-demand two-axes note (*Version disclosure*). A migration that ran is described in
  **human terms**; the raw number is omitted, never recited on a successful report.
- **The version-status check is framed as internal routing**, not a line printed on every invocation.
- Pinned by a new static contract test (`test/report-contract.test.mjs`, invariants A1–A6).

## 1.23.0 — Surface the review-loop economics + the resolved backend set in the procedures advisor

A **feature** release. `/agent-workflow-kit procedures <activity>` now makes the review-loop discipline
mechanical at the point of use:

- **Backend-set aid.** Each resolved recipe prints its EXPLICIT wrapper set beside the recipe name
  (`review: council → run every backend every round: codex-review + agy-review`; `reviewed → codex-review`;
  `delegated → codex-exec`; solo prints none), so recipe fidelity is visible where the advisor is invoked.
  Sourced from `planRecipe().dispatch` + a new role-keyed `detect-backends.wrapperCmdFor` (reading
  `KNOWN_BACKENDS[].roleCmds`, now the source of truth; the deduped `wrapperCmds` readiness list is derived
  from it). Drift-guarded against each bridge manifest `roles[role].cmd`.
- **Review-loop economics block.** For a review slot resolving reviewed|council (omitted for solo) the
  advisor prints the ≤2-round cap, the bar-met-by-raising-a-major rule, the backend-divergence crossover
  stop, the thin-plan/diff-review carve-out, a self-consistency read, and the required per-round emission
  {round N · finding-origin · per-backend verdict}. `--json` carries per-slot `backends` + a top-level
  `reviewLoop`.
- The fallback `agent_rules.md` **§2.5** lens mirror gains the same review-loop disciplines (byte-identical
  to memory's §2.6).

Read-only; no resolution behaviour change. Deployment-lineage head stays `1.3.0`.

## 1.22.0 — Harden the planning canon: two-set lens drift guard + the deployed lens

A **feature** release. The kit's fallback `agent_rules.md` **§2.5** lens is generalized from *Right-altitude
& code-grounded* to **Planning, review & process-fidelity invariants** (byte-identical to memory's §2.6
block) and now carries all **seven** methodology invariants. The cross-package **`test/lens-mirror.test.mjs`**
is extended to **two scoped, non-vacuous token sets**:

- **Set 1 (cross-all-four)** pins the §9-native review/fold + convergence disciplines in EVERY region —
  planning §9, procedures (`## plan-authoring` onward), and both template lens blocks: `0 blockers + 0
  majors`, `test-as-spec`, `no code-mechanics`, `at the diff`, `characterize-first` (alongside the
  existing `fold by code` / `file:line` / `altitude`).
- **Set 2 (template-scoped)** pins the process-fidelity invariants A1/A2 (`ExitPlanMode`, recipe-fidelity
  `every round`) PRESENT in both template lens blocks — closing the gap the byte-identical check alone
  cannot (it only proves the two templates AGREE, so both could drop A1/A2 and stay green).

The lens heading + the `extractLensBlock` regex move in lockstep. The deployment-lineage head stays
**`1.3.0`** (no `docs/ai` structural change, no migration); the kit **package** version is a separate axis.

## 1.21.0 — Ships the antigravity-cli-bridge 2.0.0 mirror (grounded agy-review)

A **feature** release. The kit now bundles the **antigravity-cli-bridge 2.0.0** byte-identical mirror —
a grounded `agy-review` review wrapper beside the `agy-run` probe. The two-wrapper ripple lands kit-side:
`detect-backends` readiness probes the **EXPECTED** bundled wrapper set (a stale install missing
`agy-review` now reports **DEGRADED**, not a false "ready 1/1"), `setup` / `uninstall` manage **both**
wrappers, `release-scan` allowlists `agy-review`, and the recipes ↔ engine Issue-001 caveat is loosened
(grounded review is a sound second opinion; the service-stall risk is kept). The deployment-lineage head
stays **`1.3.0`** (no `docs/ai` structural change, no migration); the kit **package** version is a
separate axis.

## 1.20.0 — Fallback-template lens + the cross-package lens-mirror guard (kit)

A **feature** release. The kit's fallback `agent_rules.md` template gains the **§2.5 Right-altitude &
code-grounded** lens (byte-identical to memory's §2.6 block), and a new cross-package
`test/lens-mirror.test.mjs` ties the shared lens vocabulary across the engine canon (`planning.md` +
`procedures.md`) AND both `agent_rules.md` templates: each distinctive token must survive in every file's
lens **region**, and the two template blocks must stay byte-identical apart from the heading number. The
deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change, no migration); the kit
**package** version is a separate axis.

- **Non-vacuous guard.** Deleting the lens block (or a distinctive token) from any of the four files
  fails the guard — proven by an injected-divergence dry-run.

## 1.19.0 — One-command freshness: `init` refreshes memory too, and a capability-adaptive `status` (kit)

A **feature** release that closes the returning-user gap and modernizes the status surface. The
deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change, no migration); the kit
**package** version is a separate axis.

- **`init` now leaves no stale core member.** After installing/refreshing the kit, `npx
  @sabaiway/agent-workflow-kit@latest init` also refreshes the **memory substrate** and the
  **methodology engine** over npm — so a returning user is no longer left with silently stale memory.
  The memory refresh is **best-effort: a miss is a loud DEGRADED success** — a warning with the exact
  recovery command (and the on-disk version) plus **exit 0**, never a silent skip and never the engine's
  hard STOP. New **`--no-memory`** flag skips it for air-gapped/scripted installs. The cascade
  membership is derived from the one family registry and drift-guarded; bridges are still placed by
  `setup`, never by `init`.
- **Capability-adaptive `status` output.** The direct-CLI status view (`node tools/family-registry.mjs`)
  is rebuilt as a `surface → view-model → renderers` pipeline: it auto-detects the terminal (plain vs
  ANSI, color via `NO_COLOR`/`FORCE_COLOR`, width with a 40-col floor, ASCII-glyph fallback) and renders
  all four blocks (members · bridges · project deploy/visibility · settings). `--format=<auto|plain|ansi|json>`
  (with `--json` as sugar) selects the surface; unknown flags and a missing `--dir` value now **reject
  loudly** instead of being silently ignored.
- **Additive `--json` freshness signal.** Each `installed[]` entry gains a structural `refresh`
  `{ behind, recommend }` object (derived from the registry, never parsed from a caveat). The
  agent-mediated `/agent-workflow-kit status` reads it to show a localized "needs refresh" label + the
  exact command **once**; every existing envelope field is unchanged.
- **Docs.** Install help + READMEs document the memory/engine refresh, `--no-memory`, the degraded-success
  recovery, and that bridges are not installed by `init`. Tarball **75 → 81** (the pure member-table leaf
  + five status-presenter modules).

## 1.18.0 — Agent-writable orchestration config (`set-recipe`), version-aware setup, durable session contracts (kit)

A **feature** release. The per-project recipe config (`docs/ai/orchestration.json`) is no longer
hand-edit-only: a new **`set-recipe`** writer turns plain-language intent into a validated, previewed,
atomic write — and `setup` now surfaces bridge versions and proactively offers to set the review recipe
when a backend becomes ready. The deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural
change, no migration); the kit **package** version is a separate axis.

- **`/agent-workflow-kit set-recipe` (new WRITER).** The agent maps plain language → explicit
  `--set <activity>.<slot>=<recipe>` / `--unset <activity>.<slot>` ops; the kit validates → merges →
  **previews by default** → writes only on `--write`. Split modules: `tools/orchestration-config.mjs`
  (schema/read/pure — the shared slot-recipe validity table + `parseOp` / `applySetOps` /
  `serializeConfig` / the canonical-refresh helpers) and `tools/orchestration-write.mjs` (the **only**
  fs-writer — deployment gate, exclusive-create temp + rename, symlink/TOCTOU-safe, last-writer-wins).
  `procedures` never imports the writer → the read-only invariant is **structural**. Renamed from the
  planned `orchestrate` (it never *runs* a recipe). Hand-editing the file stays fully supported.
- **Setup surfaces versions + closes the loop.** Each skill line shows the bridge version (`(vX)` for a
  fresh place / equal refresh, `(vOld → vNew)` on a bump, never `vnull → …`); a closing pointer at
  `/agent-workflow-kit status`; and — re-detecting AFTER apply — a proactive `set-recipe` offer for
  **both** `plan-authoring.review` and `plan-execution.review` when a review backend just became ready.
- **Canonical-refresh reaches the filled base.** `inject-methodology` refreshes a filled pointer slot to
  the current engine canon when its content matches a known-prior fragment (a customization is preserved
  + advised); the `_README` refresh reuses the same `refreshIfCanonical` helper, and the upgrade
  config-ensure is now seed-**or-refresh**.
- **Docs.** New `### Mode: set-recipe`; `procedures` / `velocity` / README no longer say the config is
  "never written for you". Tarball **72 → 75** (three new `tools/*.mjs`).

## 1.17.0 — Hardened Codex bridge: quality-first delegation, clean capture, enforced git-write boundary (kit)

A **feature** release. The bundled `codex-cli-bridge` (`bridges/codex-cli-bridge/`) is overhauled to
make delegating to the OpenAI Codex CLI faster, quieter, and safer **without lowering output quality** —
economy comes only from quality-neutral waste removal, never a model/effort downgrade. The bridge's own
contract bumps to **`2.0.0`** (MAJOR — the hardened wrappers now *refuse* inputs the `1.0.0` wrappers
silently accepted). The kit's own modes/CLI are unchanged, so the kit is a MINOR bump; the
deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change, no migration). The kit
**package** version is a separate axis.

- **Quality-first — no silent downgrade.** Both wrappers pin frontier `gpt-5.5` @ `xhigh` and **refuse
  with a loud error** if `CODEX_MODEL`/`CODEX_EFFORT` resolves to a non-default, unless the explicit
  throwaway `CODEX_PROBE=1` mode is set (echoed loudly). Outside that probe mode the passthrough guard
  now blocks **every** model/context/policy-affecting flag (`-m/--model`, `--add-dir`, `-C/--cd`,
  `-p/--profile`, `--oss`, …), not just the previous subset.
- **Clean output capture.** `-o` (final message only) + a `--json` event trace +
  `hide_agent_reasoning=true` + `--color never` replace the streamed reasoning transcript; the session id
  is persisted to a sidecar (`CODEX_SESSION_FILE`) for resume; on failure the trace tail is surfaced to
  stderr (no silent failure). Reasoning still runs at `xhigh` — quality unchanged.
- **Hard timeout.** New `CODEX_HARD_TIMEOUT` (`timeout`/`gtimeout`, generous `xhigh`-sized defaults —
  exec `3600` s / review `1800` s, `--kill-after=15s`); a hard kill (124/137) reports `codex exceeded
  hard timeout`. A host with no `timeout` warns and runs uncapped (no silent skip).
- **Precomputed-diff review.** `review code` now assembles the diff itself (`git status` + cached/unstaged
  `git diff` + untracked file **contents**, binary-skipped; a payload above the
  `CODEX_REVIEW_MAX_TOTAL_BYTES` threshold goes via a repo-local temp file, never truncated) and feeds it
  to `codex exec` — killing the agentic
  discovery roaming that read unrelated files (incl. `~/.claude`). Reads stay `read-only` for
  surrounding-file context; a no-change preflight exits before spending a run. Optional structured
  findings via `CODEX_REVIEW_SCHEMA=1` (default off, raw-text fallback).
- **Invariant-preserving resume + enforced git-write boundary.** A dedicated `--resume-last` /
  `--resume <id>` entrypoint re-establishes every wrapper invariant (`--ignore-user-config`, the pin,
  posture restated via `-c`). A **physical `git` shim** (a real executable on a temp `PATH`, since
  `execve` bypasses bash functions) enforces a strict read allowlist and blocks every write verb by
  default — defence beyond the prompt contract.
- **First hermetic bridge tests + tarball `70 → 72` files.** `bridges/codex-cli-bridge/bin/{codex-exec,codex-review}.test.mjs`
  ship as byte-identical mirror payload (matching `agy.test.mjs`); `npm pack --dry-run --json`
  re-verified. The byte-identical bridge mirror + `capability.json` stay valid.

## 1.16.0 — Onboarding & discoverability: `help`, honest versioning, an enriched `status` (kit)

A **feature** release (additive, backward-compatible). Makes the kit self-explanatory: a discoverable
command surface, honest installed-on-this-machine version legibility, and one `status` that answers
"versions + deployment + settings + bridges". The deployment-lineage head stays **`1.3.0`** — nothing
in the deployed `docs/ai` *structure* changed, so there is **no migration**. The kit **package**
version is a separate axis from that head.

- **`/agent-workflow-kit help` + safe unknown-invocation routing.** New `tools/commands.mjs`: a frozen
  command catalog (grouped Inspect / Configure / Orchestrate / Lifecycle, each tagged read-only /
  writer / guarded) + a pure `routeInvocation` router. A discoverable index, and the read-only landing
  spot for any unrecognized invocation — **no unrecognized/garbage token ever reaches a writer/guarded
  mode** (only an explicit known token, or the acknowledged bare-bootstrap exception). Drift-guarded
  against the `### Mode:` headers.
- **Honest version legibility.** `tools/family-registry.mjs` gains a no-leak `--json` envelope (user-safe
  field names only — never the internal manifest/stamp terms) feeding a shared **version block**:
  deployment-structure head · installed package versions per member · the two-axes disambiguation when
  the numbers coincide. An **offline caveat** flags a memory install too old to ship the current
  orchestration template ("installed on this machine", no network). Bootstrap/upgrade now print a
  **welcome mat** (success → version block → backend line → one caveat-aware next step) and bootstrap
  opens with a one-line first-contact orientation.
- **Settings & bridges in `status`.** `status` is now the single answer to "versions + deployment +
  settings + bridges": orchestration recipes (effective per slot), attribution
  (`includeCoAuthoredBy`), velocity (`defaultMode`), the bridges (readiness + wrapper PATH presence,
  no model claim), and **visibility** (visible / hidden / unclear, via `inferVisibility`) — each in
  plain language, **localized-on-error** (a malformed file surfaces its own error, the rest still
  renders). `loadConfig` is shared with the procedures advisor (one strict-JSON reader).
- **Surgical delegation gate.** `references/templates/orchestration.json` joins the memory
  required-asset set: a memory too old to seed `docs/ai/orchestration.json` now **falls back** to the
  kit's bundled substrate (which seeds it) instead of being delegate-classified — closing the
  stale-memory trap the read-only note only informs about.
- **Tarball guard `69 → 70`** (the new shipped `tools/commands.mjs`); `npm pack --dry-run --json`
  re-verified. No `docs/ai` structural change → lineage head unchanged.

## 1.15.2 — Strip the package's own tests + fixtures from the npm tarball (kit)

Packaging only — no API/behaviour change; removed the package's own colocated tests + fixtures from
the published tarball, deploy/mirror payload tests retained. The deployment-lineage head stays
**`1.3.0`** (no `docs/ai` structural change, no migration file). The kit **package** version is a
separate axis.

- **`files[]` scoped negation.** Appended `!bin/*.test.mjs`, `!tools/**/*.test.mjs`, and
  `!tools/manifest/fixtures/**` to the package allowlist (npm ignores a root `.npmignore` when
  `files[]` is present, so negation entries in `files[]` are the mechanism). Tarball **115 → 69
  files**: 18 of the package's own colocated tests + 28 manifest fixtures no longer ship.
- **Deploy/mirror payload tests retained.** `references/scripts/*.test.mjs` (deployed into a
  consumer repo's `scripts/` with the docs-rotation scripts) and
  `bridges/antigravity-cli-bridge/bin/agy.test.mjs` (part of the byte-identical bridge mirror the
  installed kit links from) still ship — a blanket `!**/*.test.mjs` would have silently broken
  installs, so the negation is deliberately scoped. **Never broaden it to `!references/**` or
  `!bridges/**`.**
- **New tarball guard.** `test/package-content.test.mjs` (dev-only; outside `files[]`, never ships)
  pins the exact shape via `npm pack --dry-run --json`: no own-test/fixture leak, payload tests +
  runtime files present, exact file count `=== 69`.
- Test files stay on disk; the gate + publish CI run them from the checkout, unchanged. This is a
  tarball-only exclusion.

## 1.15.1 — Version-axis clarity, hidden-mode invariant, lineage-head drift guard (kit)

Patch: documentation + a regression guard; no behaviour change to shipped tooling, and the
deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change, no migration file). The
kit **package** version is a separate axis.

- **`upgrade` now names the version axis in its report.** Steps 4 (equal-head exit) and 8 (re-stamp)
  state that a project's stamp tracks the **deployment-lineage head** (`1.3.0`) — a separate axis from
  the kit **package** version on npm/GitHub — so an equal-head report is no longer mistaken for a
  stale deployment when GitHub shows a higher package number. A packaging-only release bumps the
  package without moving the head; the head advances only when the deployed `docs/ai` structure does.
- **Hidden-mode maintenance invariant made explicit (Visibility contract).** Hidden mode changes only
  what *git* sees — never the agent's duty to read/maintain `docs/ai`. "Git-ignored / `git status`
  clean" is **not** "optional to update"; those updates simply live on disk and never enter a commit.
- **New cross-package drift guard** (`test/lineage-head-drift.test.mjs`): asserts the kit's
  `EXPECTED_WORKFLOW_VERSION` equals the canonical `LINEAGE_HEAD` in `agent-workflow-memory`, so a
  future head bump can't silently desync the two duplicated literals (which would make
  `velocity --apply` reject a correctly-upgraded project). Runs in the gate; lives outside the package
  `files` whitelist, so it is never shipped.

## 1.15.0 — Velocity-profile onboarding (kit)

An opt-in **`/agent-workflow-kit velocity`** mode seeds a fixed, audited **read-only** Claude Code
allowlist into `.claude/settings.json` so an agent stops idling on approval prompts for routine
read-only commands while the maintainer is away. It never allowlists `commit`/`push`/`publish`, so a
direct invocation still ASKs — the only caveat is the trust-posture residual (below), closed by a
deferred hook.

### Added
- **`tools/velocity-profile.mjs`** — the pure core (a frozen 18-entry `UNIVERSAL_READONLY_ALLOWLIST`,
  the `screenAllowlistEntry` read-only screen, the read-only `discoverGateCandidates` gate advisor, and
  the `validateProfile` drift guard) **plus** the programmatic settings writer + CLI
  (`[--dry-run | --apply] [--accept-edits] [--cwd <dir>]`). Strict **preflight-then-mutate**:
  merge-don't-clobber, opt-in `acceptEdits`; refuses an unsafe `permissions.defaultMode`
  (`bypassPermissions` / any non-`{default,acceptEdits,plan}` mode present in **either** settings file),
  a symlinked `.claude`, malformed settings JSON, or a non-current deployment stamp on `--apply`. Writes
  **only** `.claude/settings.json`, never `settings.local.json`.
- A **`### Mode: velocity`** section + a `## Modes` dispatch entry + a one-line opt-in bootstrap offer
  in `SKILL.md`.
- The guarded **`uninstall`** now also reports `permissions.defaultMode`/`permissions.allow` in
  `.claude/settings.json` **non-committally** (REPORT_ONLY, never auto-removed — the writer stores no
  ownership marker).

### Honesty
- This is the family's **first programmatic `.claude/settings.json` writer** — a new writer subsystem
  with its own tests and teardown reporting, **not** merely an extension of the attribution prose seam.
- The audited core is **read-only by intent — verified, not assumed** (no mutating command, no inline
  code execution): build-time probes proved `git grep` (`--open-files-in-pager`) and `sort`
  (`--compress-program`) give inline code execution; both were dropped (the core is 18, not 20).
  `git diff`/`log`/`show` are kept with a documented bounded-write (`--output`) residual.
- A seeded read-only allow entry is a **trust posture, not a sandbox**: Claude Code's settings-level
  allow rules do not inspect output redirection (`cmd > file`) nor command substitution (`cmd $(…)`),
  so that residual is surfaced honestly in the consent copy, bounded by `acceptEdits` staying opt-in,
  and **fully closed only by a deferred PreToolUse hook** (a recorded follow-up). `commit`/`push`/
  `publish` are never added as allow rules.

Lineage head stays **1.3.0** (no `docs/ai` structural change; no migration). See AD-021.

## 1.14.0 — Activity procedures: recipe-aware, configurable playbooks

A new read-only **`/agent-workflow-kit procedures <activity>`** advisor turns a bare command like
"write a plan" into a codified, recipe-aware procedure. It reads the named activity's ordered steps
**live** from the installed engine (`references/procedures.md`) and prints them verbatim, then resolves
the **effective recipe per slot** from a new per-project, hand-edited config and the read-only backend
detector. Two v1 activities: **`plan-authoring`** (slot: `review`) and **`plan-execution`** (slots:
`execute`, `review`). It composes with the AD-018 recipes; **`recipes` stays read-only** (the config is
hand-edited, never written by the kit).

### Added
- **`tools/procedures.mjs`** — the read-only CLI: live engine read + per-activity section extraction,
  config IO + validation, and the resolved recipe per slot (default = Reviewed when a backend is ready,
  Council on request, slot-aware incl. Delegated). A repeatable `--override <slot>=<recipe>` adjusts one
  slot per run. Exit codes: `0` success (an unsatisfiable override degrades **loudly** but still `0`),
  `2` usage (unknown activity / bad `--override`), `1` config or engine error (loud `path: reason`).
- **`docs/ai/orchestration.json`** — the per-project, strict-JSON config (`{ activity: { slot: recipe } }`;
  all slots optional; an optional `"_README"` is allowed + ignored). Hand-edited; kit-validated.
- **`resolveActivityRecipe` / `ACTIVITIES` / `SLOT_RECIPES`** in `tools/recipes.mjs` — the pure resolver
  (graceful default vs loud override degradation), drift-guarded against the engine canon's `Slots:`
  lines. `planRecipe` / `recommendRecipe` are unchanged.
- A **`workflow:methodology`** pointer clause routing to `/agent-workflow-kit procedures <activity>`
  (the feature's only auto-discovery route — both engine + kit are `disable-model-invocation`).

The deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change; no migration file). See
**AD-019**.

## 1.13.0 — Orchestration recipes: a named way to compose the bridges

The kit now knows **how to put the optional execution-backends to work**, not just whether they're set
up. A new read-only **`/agent-workflow-kit recipes`** advisor presents four named recipes — **Solo**
(no backend), **Reviewed** (one backend reviews), **Council** (both review, you synthesize), and
**Delegated** (a backend executes a bounded sub-task) — plans the right one for your environment, and
**degrades gracefully with a stated reason** when a backend isn't ready (Council → Reviewed → Solo;
Delegated → Solo). It offers the choice (a multiple-choice prompt where your agent supports it) and
prints exactly what running it entails, including advisory quota/health notes. It is **read-only**:
the orchestrator runs the chosen recipe through the bridge skills and always makes the single commit —
the kit never executes a recipe and never runs a subscription CLI.

Every deployed `AGENTS.md` now also carries a one-line **orchestration-recipes pointer** (right under
the methodology pointer), reconciled live from the engine on bootstrap + upgrade. And the read-only
backend-status line that bootstrap/upgrade already print gains an **actionable tail** — e.g.
*"recipes: Reviewed available (via codex) — see /agent-workflow-kit recipes"* — so you're nudged
toward the recipe that fits, never left guessing.

Both entry-point templates were trimmed for headroom so both pointers fit inside the 100-line cap; if
an entry point is already at the limit, the orchestration pointer is **skipped and reported** (never
silently) while the methodology pointer still lands. The deployment-lineage head stays **`1.3.0`** (no
`docs/ai` structural change; no migration file). See **AD-018**.

## 1.12.0 — See the whole family, and uninstall it cleanly

Two new in-agent modes, built on a single **unified family registry**. `/agent-workflow-kit status`
shows — read-only — which family members (kit / memory / engine / the two bridges) are installed, at
what version, and (in a project) what is deployed (`docs/ai`, the version stamps, the hidden-mode
fence). `/agent-workflow-kit uninstall` is the **guarded teardown**: it reverses what `init` and
`setup` placed — installed skill dirs + bridge wrappers, and in a project the hidden-mode fence + the
marker pre-commit hook — but it **never deletes user-authored content** (`docs/ai`, `AGENTS.md`, your
`.claude/settings.json`); for those it prints the exact commands and lets you run them. It removes only
what is **provably ours** (a valid manifest, name + kind match; a wrapper symlink that points at our
source) — anything else is left untouched — and it **previews with `--dry-run` and preflights before
it touches anything**, so a conflict makes zero changes. The deployment-lineage head stays **`1.3.0`**
(no `docs/ai` structural change; no migration file). See **AD-017**.

### Added
- `tools/family-registry.mjs` — the unified, kit-owned registry over every family member (the
  `KNOWN_BACKENDS` precedent, generalized to all five). Resolves each member's `detect.installed`,
  manifest health, and installed version; powers `/agent-workflow-kit status`. A drift-guard test pins
  it to the five in-repo `capability.json` files.
- `tools/uninstall.mjs` — the guarded uninstaller behind `/agent-workflow-kit uninstall`: a pure
  classifier (`buildPlan`) + a preflight-then-mutate executor (`executePlan`). Four surface classes —
  safe-remove (provably-ours skill dirs), managed-marker (wrapper symlinks / the hidden-mode fence /
  the marker hook), report-only (never-deleted user content), and stop (present-but-not-ours).
- `tools/fs-safe.mjs` gains `removeTreeManaged` + `unlinkManaged` — the symlink-safe inverses of
  `copyTreeRefresh` / `linkManaged` (refuse to delete through a symlink or outside the root; remove
  only a symlink whose target is ours).

### Changed
- `tools/manifest/validate.mjs` exports `readAuthoritativeVersion` so the registry reports an installed
  member's version from the same authoritative source the validator checks.
- The kit's own `capability.json` now declares `uninstall.removeResolved` (uniform with memory +
  engine); the guarded uninstaller's behavior matches it — it removes exactly the resolved
  `detect.installed` dir, so the long-declared teardown is now realized, not just documented.

The bounded methodology fragment the kit writes into a project's `AGENTS.md` is now read **live from
the installed `@sabaiway/agent-workflow-engine`** — the family's single source of truth. The kit's old
bundled mirror of that text (and its drift-guard) is **retired**: there is exactly one copy now, in the
engine. `npx @sabaiway/agent-workflow-kit@latest init` installs the engine as a **core** part of the
kit (it is core methodology, not an optional backend — deliberately diverging from AD-011 §5), so the
slot can always be filled. The read is **lazy + fail-loud**: the engine is consulted only when a slot
actually needs filling — a deployment whose slot is already filled upgrades to a **zero-diff no-op even
without the engine** — and when a fill *is* needed but the engine is absent/invalid the reconcile
**STOPs** with the exact install command, never a silent fallback. The deployment-lineage head stays
**`1.3.0`** (no `docs/ai` structural change; no migration file). See **AD-016**.

### Added
- `tools/engine-source.mjs` — resolves the installed engine via the family `detect.installed` pattern
  (env `AGENT_WORKFLOW_ENGINE_DIR` → `~/.claude/skills/agent-workflow-engine`, **not** an npm
  dependency), validates it with the kit's own manifest validator, and reads the live fragment —
  throwing a loud, actionable error (with the install command) when the engine is needed but absent.
- `npx … init` now installs the engine after placing the kit. `--no-engine` opts out (the live read
  then STOPs until the engine is installed by hand). An install failure **retries once**, then fails
  loudly with concrete recovery steps and a non-zero exit (the kit itself is already on disk).

### Changed
- `tools/inject-methodology.mjs` sources the fragment live from the engine (a lazy `slotNeedsFill`
  guard), not a bundled file. `SKILL.md` / `README.md` rewired to the live-read reality; the
  `init-command-uses-latest` drift-guard now also covers the engine's `init` command.

### Removed
- The bundled mirror (`references/planning.md` + `tools/methodology-slot.md`) and its drift-guard
  `test/methodology-mirror.test.mjs` — retired in favor of the live read.

### Honesty
- `init` now contacts a server (it fetches the engine over npm) and the kit gains a **runtime
  dependency on the installed engine**; the "nothing contacts a server" / "no new dependency" notes
  were scoped accordingly. The stale-version gate stays no-network, and there is still no telemetry.

## 1.10.0 — Hidden mode covers the full AI/agent footprint, project-local

Hidden visibility now hides the **full AI/agent footprint** — the kit's own artifacts **and** every
known foreign tool's files (Claude skills, Cursor, Windsurf, Gemini, Copilot, Aider, Continue, …) — in
**one managed block in the project-local `.git/info/exclude`**, never the machine-global
`core.excludesFile` (which leaked the same rules to every repo on the host). **AD-014** amends
**AD-006** and generalizes the `.claude/skills/` one-off (AD-013). The deployment-lineage head stays
**`1.3.0`** — this is a stamp-independent reconcile wired into bootstrap + the upgrade flow (the AD-010
methodology-slot precedent), so there is **no migration file**.

### Added
- `tools/known-footprint.mjs` — the `KIT_OWN_PATHS` + `KNOWN_FOOTPRINT` registry (+ `patternToProbe` /
  `expandGlob` / `matchesKnownGlob`), guarded by a frozen-snapshot + count-sentinel drift test.
- `tools/hide-footprint.mjs` — the single hide-writer. Classifies each path (tracked → **ASK** with the
  printed `git rm --cached`; present generic-name → **ASK**; else **hide**), writes one re-derived
  managed fence (a clean re-run is byte-identical / zero-diff), `migrateFromGlobal` (detect + report the
  residual machine-global block by default; `--remove-global` removes it with a printed backup),
  `--reconcile` (upgrade-time visibility inference: visible → zero bytes, ambiguous → ASK),
  `--unhide`, `--include`. Unit + real-`git` integration tests (worktree, precedence, delegated memory).

### Changed
- `references/contracts.md` Visibility contract rewritten (project-local; full footprint table);
  `SKILL.md` bootstrap step 9 + the upgrade reconcile now drive the tool; root + kit READMEs corrected.
- A **tracked** file is never silently un-tracked — the tool prints the `git rm --cached` it will not run.

## 1.9.1 — Front-door value framing for the optional bridges; kit flow-pointer

The optional execution-backends (the `codex` / `agy` bridges) were **listed** but never **sold**: a
reader couldn't tell what they add to the workflow or why they'd want them. Promoted per **AD-009**
altitude — value lives at the **family front door**, the per-package page stays a manual.

- **Root README** — the existing `## 🔌 Optional delegated execution (the bridges)` section now
  frames what the bridges add to **plan → execute → review**: an *independent reviewer* (a second
  opinion in the **review** phase) and a *delegated executor / parallel hand* (a bounded task to
  `codex exec` in the **execute** phase), under your own subscription (no pay-as-you-go billing,
  subject to each provider's quotas). The honesty caveats are unchanged (`init` bundles but never
  places a bridge; link-only `setup`; third-party services; context-file priority).
- **Kit README** — one manual-altitude flow-pointer in the composition-root bridge bullet: the
  bridges plug into the **execute** and **review** phases, routing **up** to the front door for the
  *why*. No value pitch duplicated into the manual (AD-009 anti-drift).

Documentation change only — no code, detector, or `init`/npx behaviour change, no `docs/ai`
structural change, deployment-lineage head stays **`1.3.0`**, `agent-workflow-memory` untouched, no
migration. The **kit** README + metadata ship in the kit tarball (the root README is the GitHub
family front door, outside the package), so the kit README edit rides a patch bump — three version
sources in sync.

## 1.9.0 — `upgrade` surfaces the optional backends at every successful exit

`/agent-workflow-kit upgrade` said **nothing** about the optional execution-backends (the `codex` /
`agy` bridges). A maintainer running `upgrade` on a fresh machine got a full report with **zero**
bridge mention — because when a deployment is **already current** (by far the most common case),
`upgrade` stopped *before* its final report. Bootstrap already prints a read-only one-line backend
summary; `upgrade` never adopted it.

- **The already-current exit is now a real success report**, not a silent stop: it states in plain
  language whether the workflow-methodology pointer was added, was already present, or was skipped
  because the entry point is over its line limit; prints the **one-line backend-status line**; and
  asks before committing when anything changed (otherwise it says "already up to date" and still
  prints the read-only line).
- **The full-migration exit** prints the **same** one-line backend-status line before the commit
  gate — so **every** successful `upgrade` exit now surfaces what's set up vs missing, mirroring
  bootstrap's summary verbatim
  (`backends: codex ✓ ready · antigravity ✗ needs-credentials — run /agent-workflow-kit backends`).
  Both exits share one definition in `SKILL.md`, so the line stays identical everywhere.
- **Detection-only, honesty-safe.** The line is **read-only · never blocks the commit gate · never
  runs a subscription CLI · the pointer is the in-agent `backends` mode, never a network fetch ·
  `init`/npx is unaffected (it still never places a bridge).** If the **agent host** can't run the
  detector (no `node` on its PATH, or the detector errors), the line is skipped with a
  plain-language reason — never a silent skip (Hard Constraint).
- **README "Use" table:** the `upgrade` row notes the read-only backend-status line (never installs
  a bridge — set one up with `/agent-workflow-kit setup`).

Agent-procedure / documentation change only — no detector or `init`/npx behaviour change, no
`docs/ai` structural change, deployment-lineage head stays **`1.3.0`**, `agent-workflow-memory`
untouched, no migration.

## 1.8.2 — Upgrade DX: graceful, plain-language handling when the methodology slot can't fit the cap

On a real `upgrade`, a project whose `AGENTS.md` was already over its 100-line cap hit the
methodology-slot `reconcile`'s **cap refusal** (adding the bounded pointer would push the file to 109
lines). The tool behaved correctly — it refused and left the file byte-for-byte unchanged — but the
upgrade procedure had **no instruction for this exit path**, so the agent improvised: it surfaced a
confusing, kit-internal multiple-choice prompt to the user (ADR ids, tool / operation names, marker
terminology) that a third-party user has no vocabulary to answer.

- **Defined the cap-refusal path in `SKILL.md` (upgrade step 3):** a cap-exceeded `reconcile` refusal
  is now a **soft, explicitly-reported skip — not a STOP** (a malformed slot / missing-or-duplicate
  anchor still STOPs, unchanged). The upgrade continues without the slot; the skip is reported in
  plain language in the final report — the methodology is already documented in
  `docs/ai/agent_rules.md`, and trimming the entry point then re-running adds the pointer. It is
  **not** silent (Hard Constraint — no silent failures). The reported line count is the file's
  **current** size, not the tool's would-be post-injection number, and any remaining mandatory
  `AGENTS.md` edit must keep the file ≤100 lines rather than bust the cap to land a migration.
- **No-Node manual path:** count the lines before pasting the slot by hand — skip + report if it
  would take the file over the cap.
- **New Gotcha — communication firewall:** never surface ADR ids, tool / function / operation names,
  marker / slot / fragment / anchor terminology, or verbatim tool stderr to the user; translate every
  tool outcome into plain language.

Agent-procedure / documentation change only — no `inject-methodology.mjs` behavior change (the tool
was already correct), no `docs/ai` structural change, deployment-lineage head stays **`1.3.0`**, no
migration.

## 1.8.1 — Fix: `npx … init` ran nothing (the installer's own run-guard mis-fired under npx)

1.8.0 set out to fix "`npx <pkg> init` quietly did nothing" — and shipped a *second*, unrelated
silent no-op in the same spot. The reported symptom: `npx @sabaiway/agent-workflow-kit@latest init`
installs the package, prints the npx "Ok to proceed?" line, and then **prints nothing and does
nothing** — none of 1.8.0's new DX messaging, no install, exit 0.

Root cause: the bottom-of-file run-guard that gates `main()` so importing the module has no side
effects:

```js
const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
```

npx never runs `bin/install.mjs` by its real path — it runs the `node_modules/.bin/agent-workflow-kit`
**symlink** to it. Node resolves `import.meta.url` to the real file but leaves `process.argv[1]` as the
symlink path, so the string compare is always false, `main()` never runs, and the process exits 0
without a word. (Running `node bin/install.mjs` directly — as the test suite did — has no symlink, which
is why every test passed while real `npx` was broken.)

- **Fix:** the guard now compares **real paths** (`realpathSync` on both sides), which collapses the
  `.bin` symlink so direct and npx invocations both register as a direct run; it also holds under
  `--preserve-symlinks`. Import-with-no-`argv[1]` and a missing file still fall through to `false`, so
  importing the module continues to run nothing.
- **Regression test:** a new case invokes the installer **through a symlink** (the exact `.bin` shim
  npx uses) and asserts it both prints and writes the payload — the previous suite never exercised a
  symlinked invocation, so the bug slipped through.

Installer bugfix only — no `docs/ai` structural change, deployment-lineage head stays **`1.3.0`**, no
migration.

## 1.8.0 — Stale-version DX: `@latest` everywhere + a no-network never-downgrade gate

A returning user ran the headline `npx @sabaiway/agent-workflow-kit init` and it quietly did nothing:
a bare `npx <pkg> init` (no `@latest`) reuses the npx cache and re-runs an **older cached build** of
the installer, which exits 0 and reports it "updated" — to the same stale version. This release makes
that mistake hard to miss while **the installer itself stays 100% network-free** — the only thing
that ever contacts npm is npx resolving `@latest`, exactly as it already does (the no-phone-home
principle is preserved; see AD-012):

- **`@latest` is the documented default everywhere.** Every prescribing surface (both READMEs, the
  bridge `SKILL.md` files + their bundled mirrors, the installer `--help` / header) now shows
  `npx @sabaiway/agent-workflow-kit@latest init`. A new drift guard
  (`test/init-command-uses-latest.test.mjs`) fails the build if a bare form sneaks back in (historical
  contexts — CHANGELOG / `releases/` / `migrations/` — are exempt).
- **Never-downgrade gate (no network).** `init` reads the installed skill's version from
  `SKILL.md` **before** writing; if the installed kit is **newer** than the version you ran (the exact
  stale-cache signature), it **refuses** (nonzero) and points at `@latest`, rather than silently
  overwriting a newer install with old code. `--force` overrides. A legacy install with no version
  stamp still upgrades cleanly.
- **No-op re-run hint.** When `init` refreshes the skill with the *same* version it already had, it
  says so and points at `@latest` — the no-network signal that catches the reported scenario.
- **In-agent skill** (`SKILL.md`): surfaces a one-line version status (project `docs/ai/.workflow-version`
  vs the lineage head) + routes (bootstrap / upgrade / current), spells out the **two independent
  version axes** (project deployment vs kit freshness — the latter is the npx installer's job, never
  this skill's), and tells you to **restart the session** after refreshing the kit so the new skill
  files load.

New users are unaffected (an empty npx cache already fetches `latest`); this targets the returning-user
trap. No `docs/ai` structural change → the deployment-lineage head stays **`1.3.0`**; no migration.

## 1.7.0 — Link-only backend auto-setup; bridges bundled in the tarball

The optional execution-backend bridges (`codex-cli-bridge` → `codex`, `antigravity-cli-bridge` →
`agy`) can now be set up from the kit itself, via a new **opt-in, in-agent** mode —
**`/agent-workflow-kit setup [backend]`** (`tools/setup-backends.mjs`). It owns only the two
**deterministic, secret-free** steps and **guides** the rest (AD-011):

- **Bridges are bundled in the kit's npm tarball** under `bridges/<name>/` — a **byte-identical
  mirror** of the repo-root bridges, pinned by `test/bridges-mirror.test.mjs` (the same drift-guard
  pattern as the methodology mirror). So `setup` places a bridge from local files, with **no network
  fetch**. `init` (npx) bundles them but still **does not place** them — that stays the opt-in
  `setup` job (preserving the honest `init` ≠ deploy claim).
- **`setup` places/refreshes the bundled bridge skill**, but only into a dir that is **absent /
  empty / proven-managed** (valid manifest, matching `name`+`kind`); a stub/foreign/invalid/
  unsupported manifest, a marker fs-error, a non-empty unknown dir, or a symlinked dir → **STOP**,
  never overwritten. Refresh re-runs on a managed dir so re-running `setup` delivers bundled fixes.
- **It links the wrappers** (`codex-exec` / `codex-review`; `agy-run`) onto `PATH` (`~/.local/bin`,
  override with `--bindir`) via **managed symlinks** — replacing only a symlink already pointing at
  our source. It **preflights every target first**, so a conflict on one wrapper makes **zero**
  changes; a non-symlink or a foreign symlink → STOP. Wrapper presence is judged **per-bindir**, not
  PATH-wide. `--dry-run` prints the plan and changes nothing.
- **The binary install + the interactive subscription login stay manual** — `setup` prints the exact
  commands (the detector's axis-aware `guideFor`), never runs a subscription CLI, never commits. On
  **Windows** it reports *unsupported — use WSL* and mutates nothing (the wrappers are POSIX `.sh`).
- Internal: the symlink-traversal-safe copy/link primitives are now shared in `tools/fs-safe.mjs`
  (the npx installer consumes them and gained an `isDirectRun` guard so importing it runs nothing).
  The per-package publish workflow now gates the kit on its **whole** test suite, not just the
  shipped enforcement scripts.

No `docs/ai` structural change → the deployment-lineage head stays **`1.3.0`**; no migration.

## 1.6.0 — Methodology slot reconciliation; engine becomes the canonical methodology home

The workflow methodology now has a **single canonical home** in `agent-workflow-engine`
(`available:false` — content only, not yet published or wired live), and the kit keeps
**byte-identical mirror copies** so the existing injection + fallback keep working with **no new
runtime dependency**. A drift-guard test (`tools/methodology-mirror.test.mjs`) pins the mirrors to
the engine canon: `references/planning.md` and `tools/methodology-slot.md` must equal their engine
counterparts byte-for-byte.

The user-facing win is **stamp-independent slot reconciliation**. A single atomic, idempotent kit
operation now **ensures the `workflow:methodology` slot exists and is filled** in a deployed
`AGENTS.md`, on **bootstrap** and on **every upgrade**:

- **`tools/inject-methodology.mjs`** gains `METHODOLOGY_ANCHOR`, `EMPTY_SLOT`, `ensureSlot`, and
  `reconcileSlot` (reusing the existing `findSlot` / `injectMethodology` / `extractSlot` marker
  parser — no second parser). `reconcileSlot` = **ensure the slot exists** (insert an empty marker
  pair right after the Session-Protocols anchor when a legacy entry point lacks one) → **inject the
  bounded fragment ONLY IF the slot is empty** (a filled / user-customized slot is preserved
  verbatim) → **cap-check** (`AGENTS.md` ≤ 100 lines). On a malformed slot or a missing / duplicate
  anchor it **STOPs with an error and never edits** — the file is left byte-for-byte unchanged.
- A new CLI mode — `inject-methodology.mjs reconcile <AGENTS.md>` — runs that policy as **one
  atomic write** (temp + rename); there is no partial state where markers exist but the fill failed.
- The kit **fallback** entry-point template (`references/templates/AGENTS.md`) now ships the **empty
  methodology slot** (matching memory's template) instead of an inline methodology line, so a fresh
  fallback bootstrap gets a slot the kit fills. A new test (`test/fallback-template-cap.test.mjs`)
  pins that template — empty and filled — under the 100-line cap.
- **Bootstrap** and **upgrade** (`SKILL.md`) now run `reconcile`. On upgrade it runs
  **before** the lineage short-circuit, so the slot is reconciled on every upgrade — reaching even
  legacy **`1.3.0`** deployments — **without bumping the deployment-lineage head**.

The deployment-lineage head **stays `1.3.0`** and `agent-workflow-memory` is **untouched** (no code,
version, or migration change): reconciliation is stamp-independent, so it needs no head bump (which
would have forced a memory republish, since the head is hard-coded in memory's stamp module).
Additive — no user-facing break. The engine's npm packaging, `available:true`, and the live
`kit → engine` read selector are deferred to the next plan.

## 1.5.2 — README uplift to front-door grade (docs)

Docs-only patch. The npm-facing `README.md` is uplifted to match the GitHub family front door's
pitch and voice while staying the kit's **manual**: a stronger hero, a compact "Part of the
agent-workflow family" callout, a new **composition-root** section (the kit delegates to the memory
substrate, injects the methodology, and detects the optional `codex` / `agy` bridges — all on the
in-repo deploy, never on `npx … init`), a two-tier cross-agent note, and links **up** to the family
front door instead of re-telling the whole-family story (AD-009). Accuracy passes hold: `init` ≠
project deploy, the scoped `dependency-free` / `no telemetry` claims, bridges-as-skills, the
`available:false` engine stub, and the bridge context-file priority. A new dev-only test
(`test/readme-structure.test.mjs`) enforces fenced-ASCII width ≤ 78, in-page anchor resolution, and
local-link existence across the published READMEs. No code, schema, or deployed-payload change; the
deployment-lineage head stays `1.3.0` (no migration).

## 1.5.1 — README hero fix (docs)

Docs-only patch. The hero showed a hardcoded `v1.4.0` chip while the kit was 1.5.0; the chip is
removed (the shields.io npm-version badge already shows the live version). A repo test
(`test/readme-no-stale-version.test.mjs`, dev-only — not shipped) now asserts no published README
hero carries a pinned `vX.Y.Z` chip, so the drift can't recur. No code, schema, or deployed-payload
change; the deployment-lineage head stays `1.3.0` (no migration).

## 1.5.0 — Backend detection (detect + guide)

The kit's onboarding can now **see the optional execution-backends** — the thin bridges to
subscription CLIs (`codex-cli-bridge` → `codex`, `antigravity-cli-bridge` → `agy`) — instead of
being blind to everything but the memory substrate. **Additive and read-only**: no `capability.json`
schema change, no validator change, no auto-install. Since nothing in the deployed `docs/ai/`
structure changes, **no migration is needed** and the deployment-lineage head stays `1.3.0`
(`upgrade` reconciles and re-stamps with nothing to apply).

- **`tools/detect-backends.mjs` — the read-only detector.** Pure, dependency-injectable,
  dependency-free (Node ≥ 18), and already shipped (it lives under `tools/`, which is in the
  package `files` + the installer `PAYLOAD`). It reports two **decoupled** axes so a healthy
  manifest is never confused with a usable backend: `manifestState` (health of the bridge *skill*:
  `not-installed | unsupported-schema | invalid-manifest | foreign | stub | ok`) and the readiness
  signals `cli` / `credentials` / `wrappers`, probed **independently** for every registry entry even
  when the skill is absent — so "the `codex` CLI is installed and signed in, but the bridge skill
  isn't" reads as `needs-skill`, with the setup pointer. Every fs probe is wrapped → an explicit
  `unknown` + reason, never a throw and never a nameless failure.
- **Detection is read-only — it never runs a subscription CLI.** "credentials present/missing" is
  the existence of the credential-marker **file**, never a live `codex login status` / `agy` check
  (which would spawn a paid, slow, networked CLI). The report deliberately never says
  "authenticated" (a unit test asserts the word's absence).
- **Kit-owned registry (`KNOWN_BACKENDS`), not a schema change.** A missing bridge has no manifest
  on disk and no `setup/README.md` in the kit tarball, so the per-backend facts (`bin`, credential
  marker, stable setup URL) must live in the detector. A **drift-guard** test keeps the registry in
  lockstep with the in-repo manifests (set equality with every `kind:execution-backend` dir, unique
  names, `detect.installed` match, `setup/README.md` exists).
- **Two surfaces.** A new **`/agent-workflow-kit backends`** mode presents the table and, for any
  backend that is not `ready`, points to its setup (local `setup/README.md` when installed, else the
  setup URL). Bootstrap **step 11** also prints a one-line backends summary — read-only, and it
  **never blocks the commit gate**. Honest about Windows: detection works, but the bridges' POSIX
  `.sh` wrappers are not promised to run there.

## 1.4.0 — Delegation-aware composition root (agent-workflow family, Plan 1)

The kit becomes the **composition root** of the new `agent-workflow` family. **Additive** — the
kit keeps its entire bundled substrate as a fallback, so the existing one-command install is
unchanged and **no migration is needed** (`upgrade` reconciles and re-stamps; the deployment
lineage head stays `1.3.0`). Published from the new `agent-workflow` monorepo.

- **Memory extracted to `@sabaiway/agent-workflow-memory`** — the memory substrate (`docs/ai/`,
  the entry point, caps / archive / index, the three setup contracts) now also ships as its own
  package. The kit **delegates** substrate deployment to it when a **kit-owned detector** finds it
  valid, and otherwise uses its own bundled copy. Detection runs the kit's **own shipped**
  `tools/manifest/validate.mjs` (never a validator shipped by the candidate) and requires
  `kind: memory-substrate` **valid** plus all required assets present; unsupported / invalid /
  unavailable / wrong-family / wrong-name → bundled fallback. The fallback decision is made
  **before** any project write.
- **Family manifest contract** — every member ships a `capability.json` (`schema 1`, JSON,
  dependency-free). The kit **owns and ships** the schema + validator at `tools/manifest/`
  (in the tarball + installer `PAYLOAD`, so an installed kit can run the detector; root CI invokes
  the same file). The kit's own manifest is `kind: composition-root`.
- **Methodology slot injection** — memory ships an **empty** delimited `workflow:methodology` slot
  in `AGENTS.md`; the kit is its **only** writer, injecting a **bounded** summary + pointer
  (`tools/inject-methodology.mjs` + `tools/methodology-slot.md`) that keeps `AGENTS.md` under its
  ≤100-line cap. Marker contract: exactly one ordered pair → replace between; absent → no-op;
  malformed → no-op with an error.
- **Two-stamp delegation hand-off** — delegated mode: memory writes `.memory-version`, the kit
  injects + writes the fallback `.workflow-version` (→ both stamps); fallback mode: `.workflow-version`
  only. Exactly **one** composition-level commit gate, owned by the kit, after injection. The
  decision + hand-off matrix is codified and unit-tested in `tools/delegation.mjs`
  (`detectMemory` + `handoffPlan`), so it does not depend on agent interpretation.
- **Release gate — attribution-off** — `tools/release-scan.mjs` fails on AI/reviewer attribution
  (co-author trailers, "Generated with <AI>" footers) anywhere in the release tree, so no agent
  attribution can ship by accident.
- **Hardened installer** — `copyRecursive` never writes *through* a destination symlink
  (root / intermediate / leaf). `capability.json` + `tools/` added to `files` and the installer
  `PAYLOAD`. `repository`/`homepage`/`bugs` repointed to the `agent-workflow` monorepo.

## 1.3.0 — Skill authoring aligned with Anthropic's Skills guidance

Internal refinements to how the kernel itself is written — no change to what gets deployed into a
project, so **no migration is needed** (`upgrade` reconciles and re-stamps to `1.3.0` with nothing
to apply). Drawn from [*Lessons from building Claude Code: how we use Skills*](https://claude.com/blog/lessons-from-building-claude-code-how-we-use-skills).

- **Consolidated Gotchas section in `SKILL.md`** — the blog calls the Gotchas section "the highest-signal content in any skill". The non-obvious traps that were scattered through the procedure (harness-added `Co-Authored-By` vs prose, hidden mode never touching `package.json`, `CLAUDE.md` as a symlink not a copy, source-vs-target dir, no-Node → skip enforcement, never overwrite an existing entry point/hook) are now also a single scannable list.
- **Setup contracts moved to `references/contracts.md`** — progressive disclosure: `SKILL.md` keeps a lean *Setup contracts* pointer (with one-line defaults), and the full Visibility / Communication / Attribution rules load only when needed. Trims the always-loaded `SKILL.md` by ~40 lines without losing any rule.
- **Setup questions use structured prompts where supported** — the three bootstrap questions (visibility, language, attribution) and the equivalent `upgrade` migration questions now call for a structured multiple-choice prompt (`AskUserQuestion` in Claude Code) where the agent supports it, falling back to prose elsewhere — keeping cross-agent portability (Codex / Cursor / Devin) intact.

## 1.2.0 — Agent attribution is opt-in

**Attribution question at setup**

- **Bootstrap now asks whether the agent may attribute work to itself / AI** — a new step 4 in `/agent-workflow-kit`, alongside the visibility and language questions. The answer is recorded in a new *Attribution* block in the project's `AGENTS.md`, so every agent that reads the entry point honours it.
- **Default is `off`** — people are routinely surprised to find an AI listed as a repo contributor (a single `Co-Authored-By` trailer is enough to do it, and GitHub keeps it via permanent PR refs). So attribution is **opt-in**, never opt-out.
- **`off` means nowhere** — no `Co-Authored-By` trailers, no "Generated with …" footers, and no AI/agent/model mentions in code, comments, commit messages, PR titles/bodies, branch names, or docs. The work reads as the human author's.
- **Two enforcement layers** — the *Attribution* block binds everything an agent writes by hand; the automatic `Co-Authored-By` trailer is added by the **harness**, so for **Claude Code** the kit also sets `"includeCoAuthoredBy": false` in the project's `.claude/settings.json` (a doc directive alone can't stop a harness-added trailer). See the *Attribution contract* in `SKILL.md`.
- **Existing deployments are covered** — `/agent-workflow-kit upgrade` backfills the block on a pre-1.2.0 project, asking (and defaulting to `off`). See `migrations/1.2.0-agent-attribution.md` (idempotent, additive).

**Devin Desktop rebrand (formerly Windsurf)**

- Cognition rebranded Windsurf → **Devin Desktop** (and Cascade → **Devin Local**) on 2026-06-02. Docs, install messages, and labels now say "Devin Desktop"; `windsurf`/`devin` are both kept as keywords. The launcher is unchanged functionally — the `~/.codeium/windsurf/global_workflows/` paths persist, and detection now also recognises a `devin` binary.

## 1.1.0 — Conversational language + unambiguous install guidance

**Conversational language (dialogue only)**

- **Bootstrap now asks the conversational language** — a new step 3 in `/agent-workflow-kit`, alongside the visibility question. The agent records the answer in a new *Communication language* block in the project's `AGENTS.md`, so every agent that reads the entry point talks to the user in that language and stops drifting between languages mid-session.
- **Dialogue-only scope, by design** — the choice governs what the agent writes *for the user to read* (questions, explanations, summaries, status). Code, identifiers, file paths, shell commands, log output, and abbreviations stay in their source language; the deployed `docs/ai/` files and `AGENTS.md` are not translated either (the conversational choice governs the chat, not the artifacts). See the *Communication contract* in `SKILL.md`.
- **Existing deployments are covered** — `/agent-workflow-kit upgrade` backfills the block on a pre-1.1.0 project, asking the user their language. See `migrations/1.1.0-communication-language.md` (idempotent, additive).

**Clearer install / upgrade guidance**

- **`init` now distinguishes a fresh kit install from a refresh** — prints `installed v…` the first time and `updated the kit to v…` on re-run, so it's obvious the command targets the *kit*, not a project.
- **The "Next" message is unambiguous about which path to take** — it spells out *first time in a project* (`/agent-workflow-kit`) vs *project already has the kit* (`/agent-workflow-kit upgrade`), and reminds that re-running `npx … init` updates the kit's own files. `--help` and the README install table say the same. Resolves the prior single-line hint that read the same for first-timers and upgraders.

## 1.0.0 — Initial public release

First public release of `@sabaiway/agent-workflow-kit`. The kernel — distilled from a battle-tested, multi-year-verified reference implementation — ships on npm + GitHub so it installs (and self-upgrades) in one command. Adoption is countable from the registry's public per-version download numbers — no telemetry, no phone-home.

**The kernel — a portable AI-agent memory & workflow system**

- **Entry point** — `AGENTS.md` (cross-agent open standard: Codex / Cursor / Windsurf / Copilot read it natively) + `CLAUDE.md` symlink for Claude Code; concise Memory Map, protocols delegated to `agent_rules.md`.
- **`docs/ai/` structure** — `handover`, `active_plan`, `current_state`, `technical_specification`, `architecture`, `known_issues`, `decisions`, `changelog`, `env_commands`, `tech_reference`, `agent_rules` + `pages/` (`index`, `shared-patterns`, `PAGE_TEMPLATE`). Layered lazy-loading: always-loaded / on-demand / hierarchical subdir `AGENTS.md` / archive.
- **Frontmatter caps** — every file declares `maxLines` + `staleAfter`; the validator errors over cap, warns when stale.
- **Index-freshness gate** — `check-docs-size.mjs --check-index` regenerates the navigator in memory and diffs it against the on-disk `index.md`, using the on-disk header date so a day-rollover is not a false positive.
- **3-tier rolling archive** — `archive-changelog.mjs` (HOT changelog → WARM `recent.md` → COLD `YYYY-MM.md`) + condensed-index META; `archive-issues.mjs` for resolved issues.
- **Pre-commit hook** — `install-git-hooks.mjs` wires caps + index freshness + archive checks + the `scripts/` test suite; package-manager-agnostic (`node` directly).
- **Tests** — rotation/cap pure functions covered by `*.test.mjs`, runnable under `node --test` via a zero-dependency `expect` shim.
- **Planning** — `references/planning.md`: Plan→Phase→Step→Substep, ephemeral plan lifecycle, `queue.md` series-index, mandatory Cleanup, plan-then-execute split + session-continuity heuristic.
- **Two modes** — `/agent-workflow-kit` (new) and `/agent-workflow-kit upgrade` (existing).
- **Cross-agent invocation** — `launchers/`: `SKILL.md` is a native Codex skill (same cross-agent standard); a Windsurf workflow launcher + `install-launchers.sh` let Codex/Windsurf users run the bootstrapper too, not just Claude Code.
- **Visibility** — `visible` (committed) and `hidden` (in-tree, hidden via `~/.gitignore_global`).

**Distribution & install**

- **`npx @sabaiway/agent-workflow-kit init`** — `bin/install.mjs` (dependency-free, Node ≥ 18) copies the kit into `~/.claude/skills/agent-workflow-kit/` and runs `launchers/install-launchers.sh` (auto-detects Codex / Windsurf). `--dir` / `AGENT_WORKFLOW_KIT_DIR` override the target; `--no-launchers` skips the wiring.
- **Self-upgrade** — `npx @sabaiway/agent-workflow-kit@latest init` refreshes the kit's own files; distinct from `/agent-workflow-kit upgrade`, which migrates a project's `docs/ai/` deployment.
- **Manual install still supported** — `git clone` + `install-launchers.sh`; only the npx path is reflected in install stats.
- **Additive & safe** — the installer writes only the kit's own namespaced slots and never deletes your settings. A pre-existing non-kit Codex link or Windsurf workflow is left untouched unless you pass `--force`, which backs it up to `*.bak.<timestamp>` and prints a restore command first. Windsurf launcher files carry an `agent-workflow-kit:managed` marker so the installer can tell its own file from yours.

**Known limitation** — condensed-index grows O(total archived entries); shard per-year on a multi-year horizon (noted in `archive-changelog.mjs`). Fully-external hidden mode is deferred to a later release.
