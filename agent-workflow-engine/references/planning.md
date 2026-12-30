# Planning Workflow

How plans are written, executed and torn down. Overrides the generic `writing-plans` skill — if both
trigger, this one wins.

A plan is an **index plus constraints**, never a transcript. The executor reads the repository; the
plan tells it which files to open, what each one may become, and how the result is checked.

## The story flow

A story goes from idea to release through seven steps, in this order, each giving one checked result;
the check is the only one the step carries. "Bridges" are the bridge members a recipe names (two on a
council), so a council round costs two bridge runs.

- **Epic** — Result: the epic file (*The epic*). Maker: the orchestrator, by the `epic.author` carrier.
  Check: the epic shape gate, a review-lens read of its rendered brief in at most two rounds, and the
  maintainer's go. Cost: once per epic, before its first story; no bridge run.
- **Spec** — Result: every contract the story creates or revises, with scenarios a test can pin, an
  out-of-scope list and a Module. Maker: the orchestrator, by the `plan-authoring.author` carrier.
  Check: the spec gate, then one review that reads them and the plan's ledger in the same rounds, at
  most two, by the `plan-authoring.review` members. Cost: session 1; at most two rounds of bridge runs,
  plus one same-round retry of each bridge read left incomplete, the fold asks and the last-round
  re-reads.
- **Plan** — Result: the ledger, with files, order and the Verification commands. Maker: the
  orchestrator, drafting beside the spec after the readers sweep, before the review's first round, and
  folding it with the spec. Check: the plan-shape gate, the spec review's reading of its ledger and the
  maintainer's approval of the plan with its contracts; no rounds or sessions of its own. Cost: session
  1; no bridge run of its own.
- **Tests** — Result: a test per scenario the story binds (or per acceptance bullet of a plan that
  governs no spec), made in the order the code rules' Tests section sets, the plan naming per scenario
  which kind it is, and every test that asserts what the story retires rewritten.
  Maker: the orchestrator, or the carrier `task.execute` resolves to, in one prompt per row, a bridge
  only for a row whose tests are new. Check: running them; each test the session makes or binds shows
  the proof that section sets for its kind, the other tests pass, and the self-review leaves no rule
  break in a first-level file neither fixed nor reasoned. A file that gains only a scenario's marker
  is first-level, read whole. The session records the staged tree its run judged and copies, beside
  the session record, the git-excluded paths its tests read and those a hand-out copies; the tree and
  the copies are recorded once, before any code of the story stands, and no return to the stage
  replaces them. Cost: session 2; one bridge run per row handed to a bridge, plus every repair run
  that reaches a CLI, and one more for each check turn that does.
- **Code** — Result: code that passes the new tests, the existing suites and the pre-review gates.
  Maker: the orchestrator, or the carrier `task.execute` resolves to, in one prompt per row, a bridge
  only for a row whose code is new. Check: the suites and `run-gates --pre-review` pass, and the
  self-review leaves no rule break in a first-level file neither fixed nor reasoned. A test found wrong
  is changed only back to what its scenario states and, run on a scratch copy of the tree the tests
  session recorded, shows the proof the code rules' Tests section sets for its kind. *The task* states
  who corrects it. The diff review's brief lists it. Cost: session 2; one bridge run per row handed to a
  bridge, plus every repair run that reaches a CLI, and one more for each check turn that does.
- **Diff review** — Result: the review of the staged diff ended as plan-execution step 5 states, every
  committable output of the story (package changelogs, version bumps, release notes, tracked records)
  staged before it; a member the recipe names but cannot run takes the routes step 5 states, never a
  quiet drop. Maker: the `plan-execution.review` members. Check: the diff review has ended as
  plan-execution step 5 states, the review obligations for the current tree satisfied. Cost: session 2;
  one whole read per member, then the move reads, same-tree asks and fold asks plan-execution step 5
  requires.
- **Release and record** — Result: the one commit of the reviewed staged diff, the release where the
  story ships one, the machine-local records (the
  session changelog and the handover where they are not tracked) and the plan's Phase: Cleanup, none of
  them changing what the review judged. Maker: the orchestrator. Check: the final gate matrix, the docs
  caps and, where the story ships a release, the release run's own stages. Cost: session 2; no bridge
  run.

After the epic a story runs in two sessions: the first is spec and plan and ends on the recorded yes;
the second runs the stages `tests`, `code` and `diff-review` in turn, the last of them being the diff
review, release and record with the plan's Phase: Cleanup. Each stage of the second is written through
the slot writer and rendered, its approval check repeated, and between two stages of one session only
the slot file is written for the next stage's start, with no handover and no start prompt. Where the
slot writer or the renderer refuses, the repeated approval check included, the refusal is settled before
the next stage starts. No code is written before the `tests` stage has ended. A text that says the
tests, the code or the diff review session means that stage, whichever session runs it. A storyless plan
runs the same two sessions. A split (code and its existing cases moved into modules, no new logic, no
new case) is one session in two parts: its Module list is a plan approved and recorded before the first
edit, naming per moved file its recorded violations and the rule breaks a read-only review finds, with
no code and no test; then the split, which carries the fixes of its moved files that change no contract,
case or printed text (any other break makes the work a story; a fix in code no test covers needs a
characterizing case first, which makes the work a story), the diff review, the release, Cleanup. One yes
covers both parts.

Two stages follow each other in one session only on two conditions. `tests` and `code` do so only where
different writers write them: each stage by fresh writer runs, none a resume of the other stage's, or
one of the two, never both, by the orchestrator, its retries and its folds in that stage included.
`code` and `diff-review` do so only where a member besides the orchestrator reads the diff. Laying down
a writer's or a member's exact text is no writing in this sense, and the text of a fix that changes
checked behaviour is laid only after its test has shown red. The orchestrator judges the conditions
after the one retry on the fallback model, where there is one, and no tool judges them. Each boundary is
judged by itself: one that fails adds one session and leaves the next pair to its own condition. Where a
condition fails, as in a Solo project, on a host with no subagent and no bridge, or where only the
orchestrator could still write a retry, the stage it concerns starts, or goes on, in a session of its
own, by the render command the close names for that checkout. A second quota refusal still stops the
story, as *The task* states.

A repair makes a released version, the published version or the deployed commit its users run, keep a
promise that version already makes: a sentence of its contract, its help text or a document it shipped.
The promise does not change; a value the contract quotes may be corrected so that the same promise
holds. A repair is one session from its report to its release, over the same stages: `spec-and-plan`,
`waiting-on-approval`, `tests`, `code` and `diff-review`, each written through the slot writer and
rendered in turn, so a repair broken off resumes at its stage. It starts from a tree that holds no other
uncommitted change and with no held plan claiming a file it edits. Where that is not so, the user is
asked which work goes first, before the repair's first slot file is written or, where a claim shows
later, at once. Where it is the other work, the repair stays a queue row, and one already begun is given
up, to start anew in its turn. Where it is the repair, all that the other work changed or wrote, in git
or out of it, what is staged told apart, is first copied to a folder under the plans directory, checked
against its source and taken out. The report becomes one queue row, which the first slot file names; a
slot file in place that names other work is copied before it. When the repair has ended or is given up,
the work taken out is put back, as a change to the tree as it then stands, never as old files laid over
it, and that slot file after it. No condition on stages of one session, above or in *The task*, binds
it: its test stands red on the released version before the fix.

A repair's plan is short and, its contract rows included, takes no spec review: steps 4 and 5 of
plan-authoring are skipped. Its Goal and boundary quotes the promise and names the released version, the
input and the wrong outcome reported, and each file whose unmoved text and layout are left as they are;
its checks are the plan-shape gate, the spec gate as for any plan, and the user's recorded yes before
any test or code. The smallest test that catches the break, made in the order the code rules' Tests
section sets, is red for the reported reason on scratch copies of the released version and of the commit
the repair starts from; both runs, each with its version and outcome, stand in the session record before
`code` is rendered, and a repair resumed without them goes back to `tests`. Where the test passes on
that commit, the fix already stands there: none is written, and that test is reviewed and released with
it. The diff holds only that test, what turns it green, the unavoidable edits of files that read what
the fix changes (an old assertion that pins the wrong value, a generated copy), a corrected quoted
value, the version and changelog lines and the tracked records; an edit beyond that is taken out, and an
independent defect the released version already has becomes its own queue row. A first-level file the
plan does not name, or another change of a contract that keeps the promise, is written into the
approved part of the plan, the contract change into its revision too. The spec gate and the structure
command the Module ledger names run again; where `node <kit>/tools/plan-approval/cli.mjs check <plan>`
then refuses for anything but the missing yes, that is settled first; the yes is asked and recorded
again, and every member that has read the change reads that too.

The yes covers the old rule breaks in the unmoved text and the layout of the files Goal and boundary
names for it: the decided register carries that from the first read, they become one debt row per file,
and none is brought to the user; a break the repair's own change makes is not covered. The diff review's
brief also carries the plan, both runs, and the approved and the landed text of each changed contract,
since a contract outside git is in no diff, and asks whether the quoted promise stands in the released
version and whether the diff changes any other promise or adds behaviour the quoted one does not state.
Where the released version proves to keep its promise, the report is answered and its queue row closed.
Where that version makes no such promise, or the fix needs such a behaviour or a changed promise, the
work is a story, and the queue row stays open for it, to start at `spec-and-plan` in its turn; the slot
writer takes that stage from any other. In both cases, and where a repair is given up, its own changes,
and no other, are taken out of the tree and, by a copy taken before its first edit there, of the
contract store, and its plan takes the Cleanup of an aborted plan, without `--verify`, since its rows
were not delivered.

## Shape

A plan's approved part is capped at **100 lines and at most 45 ledger rows**. While it is drafted
and before the maintainer's approval, run `node <kit>/tools/plan-shape-cli.mjs --check <plan>`. The
headings are LITERAL, copied bare: tooling extracts sections by exact match.

```
# Plan: <title>
## Goal and boundary
## Module ledger
## Verification
## Phase: Cleanup
## Next steps
```

A project-declared `## Phase: <name>` may ride between Verification and Cleanup; its lines count
toward the approved part's lines and it may not reuse the Cleanup name.

When a plan exceeds a count, ask whether every part is needed, whether the work belongs in one plan
and whether the plan is logical and optimal. If so, write one unfenced, unindented reason line
starting with `One plan: ` in Goal and boundary. The checker leaves the reason line out of the counts
and lifts each count past its signal. Otherwise, cut what is not needed or split by task along
independently verifiable boundaries, never to fit the count. The 200-byte cap on a row takes no reason.

- **Goal and boundary** (10 lines) — the observable outcome, what behaviour is preserved, explicit
  non-goals, and the GOVERNING spec(s) ([`specs.md`](specs.md)): zero, one or many — one per touched
  spec-covered slice — a ZERO names the adoption state it relies on (not adopted · adopting — either
  with a recorded decline — · nothing spec-covered touched); a bare zero is never a licence. Each
  cited spec's Out of scope is restated as a non-goal for that slice.
  A plan carrying an epic story names it with exactly one line `Story: S<N> of <ID>` (`<ID>` is the
  epic's file stem under `docs/ai/epics/`); zero such lines is a storyless plan and stays legal.
- **Module ledger** (60 lines) — the single list of paths, and the plan's execution order.
- **Verification** (20 lines) — the acceptance check, plus one command that validates the whole ledger.
- **Phase: Cleanup** and **Next steps** (human-actionable only) share the 10 reserved lines.

When a size limit fires at the diff, ask whether the project's code rules were kept. When the rules
were kept and the size is justified, record the exception with its reason. Never split or compress
code for the number. A broken rule in a first-level file is fixed along its seam; only a named fact that blocks the fix takes a recorded raise with its debt row.
A dependent file that its unavoidable edit pushes past a limit takes that route: its dependent status is the named fact, and its other old breaks keep their place.

## Module ledger

One row per path, five fields. A row is capped at **200 UTF-8 bytes** counted over id, verb and
responsibility after trimming, including their two ` | ` separators.

```
<check-id> | <verb> | <path> | <responsibility> | <anchor>
```

The verb is `create`, `modify` or `delete`. Write the responsibility in one sentence. A `delete`
row carries `—` in its anchor alone.

**The rows ARE the steps.** They execute top to bottom in the tests and code sessions and none of them
commits; a row may only anchor on a path above it or on existing code. The story's staged diff is
reviewed and committed once, after its diff review has ended. There is no separate step/phase numbering —
the only phases are session boundaries in a multi-session plan, and Cleanup.

**A contract change is a row, present at the spec review.** A NEW feature's draft spec is a `create` row
(`docs/ai/specs/<slug>.md`) and a proposed REVISION of a governed contract is a `modify` row — both
written WITH the plan, so approval confirms the plan and every cited draft or revision atomically; the
landing row moves the spec `draft -> live`, a removal row `live -> retired`. A revision of a live
contract, and a new part of a live root, are written in the plan's revision home
`docs/plans/<plan stem>.specs/` at their paths under `docs/ai/specs/` (`docs/ai/specs/billing/index.md`
waits at `docs/plans/<plan stem>.specs/billing/index.md`), never in the store; the spec gate is
`node <kit>/tools/spec-check-cli.mjs --plan docs/plans/<stem>.md`, then
`node <kit>/tools/spec-check-cli.mjs --all` unless `docs/ai/specs` is proven absent.

A `create` row's responsibility names the **exported surface** the module must provide — the names
other rows import. That surface does not exist in the checkout yet, so it cannot be derived from it;
this is the one interface contract a plan owes its executor.

A row whose code takes something that already exists names the exported name and the module it takes.
What does not fit the row's bytes stands as a declared edge of the governing contract or, with no
governing spec, as a line of *Goal and boundary*.

Dropping the size field and the total line from a held plan in the old form that no armed flow has
adopted changes no contract and takes no new approval. A plan that an armed flow already adopted
in the old form is carried to its Cleanup with the kit and engine pair in use at its adoption.
Adoption binds the plan bytes. The current kit's walk and plan check refuse the old form by name.

**A SWEEP is one row.** A wide mechanical change — one edit repeated across N files — is a single row
whose path is a glob, whose responsibility states the invariant every site must satisfy, and whose
count is asserted. Splitting a sweep into per-file rows or into several plans costs more prose than
the sweep, and breaks the intermediate states.

**A ledger-only miss found after the approval is an amendment entry.** A standalone line exactly
`amendments:` below the approved rows opens the entries, which run to the ledger's end. Before its
code, the code session writes there a reader the sweep missed or a missed file, leaving every
approved contract unchanged. An entry takes no new approval and the diff review's brief lists it.
The 45 rows, the 60-line ledger and the 100-line plan measure the approved part only. An entry
repeats no path, including a path in an approved sweep's expansion. A missed reader's existing test
is rewritten to the value the approved contract states and shown red first. A missed reader that needs a
new test returns to the `tests` stage. A path no claim of the story covers takes the epic row's claim
first. An entry that takes the epic row's claim first changes the approved claims, so the plan is
recorded again from its essence file, with no new ask before any work under the amendment; that record
meets the start rule. A path another story owns, a change of an approved contract, a new Module and a
new file under an approved sweep's glob return to the spec review. Mid-flow,
`node <kit>/tools/plan-structure/cli.mjs <plan>` judges the plan's structure and prints every entry.

## Verification

Exact existing commands plus the acceptance check for the goal. The ledger is validated by ONE
command: `node <kit>/tools/plan-shape-cli.mjs --verify <plan>`. It checks for a regular file on
`create` and `modify` rows, absence on `delete` rows, and the count for a sweep. Run it before the
final gates of the story's last session and again first at Cleanup. Per-row assertions in prose are
the repetition this section exists to avoid.

**The acceptance criteria ARE the `- ` bullets.** Every top-level `- ` bullet in this section is one
acceptance criterion, and they are the whole list — nothing outside a bullet is one. That makes the
list machine-readable, so a review can be told mechanically whether a claimed invariant is already
required. A claim matches WITHIN ONE bullet: a literal spanning two is not in scope, because bullets
are reordered, split and deleted independently. A criterion that needs two bullets is two criteria —
write each one self-contained. A Verification written as prose with no bullets therefore declares NO
criteria, and every finding against that plan is a new invariant: the closed list fails closed.

## What gets cut

Delete any line for which both answers are yes: *can a zero-context executor still pick the right
files without it?* and *can verification still catch a wrong result without it?* Specifically, cut:

- prose that restates code reachable from a named anchor — keep the anchor, drop the retelling
- anything already binding from `AGENTS.md`, package scripts or repo convention
- rejected alternatives, discussion history, past incidents that do not change the file map
- edge cases, failure paths, rollback narratives that change neither a boundary nor a check
- implementation walkthroughs and pseudocode — except a `create` row's exported surface, above
- any requirement stated twice, and any dependency or install that is not its own ledger row

**A decision settled during review is not a section.** It becomes a boundary or non-goal in Goal, or a
check in Verification. A settlement expressible as neither is code-level detail for Execute.

**The spec review, reading the plan's ledger in its rounds, asks what to cut, not what is missing.** A line may be ADDED only by naming the specific
wrong execution it prevents AND deleting at least as many lower-value lines. A review comment asking
for "more completeness" is refused by this rule. The outcome of a read or a write the change adds or
whose handling it changes counts as a check, never as a request for more completeness.

## Un-run syntax never ships in prose

A plan carries exact commands its own Verification RUNS against a stated expected outcome, plus
literal fixtures a named test validates. Control flow, regexes, grammars, algorithm bodies — anything
that transforms data or evaluates a condition — never live in plan prose: prose has no checker. A
finding that wants one is the trigger for a test found or made in the order the code rules' Tests
section sets, in the tests session instead.

## Cleanup, and the plan's own life

Plan files are **ephemeral, gitignored, never committed**. If something in a plan is load-bearing,
inline it into a durable doc — `decisions.md`, `changelog.md` — and delete the plan. `git add` of a
plan file, and plan paths inside committed docs, are forbidden.

**Every plan ends with `## Phase: Cleanup`.** Cleanup runs `node <kit>/tools/plan-shape-cli.mjs --verify <plan>`
FIRST, before anything is migrated or deleted, then migrates outputs to the durable docs, updates
`docs/plans/queue.md` for a series, deletes the plan file and its revision home
`docs/plans/<plan stem>.specs/`, and checks with `find docs/plans -name "*<plan stem>*"` that no files of the plan remain,
then with `git grep "<plan stem>"` and `git grep --cached "<plan stem>"` over the tracked and staged trees that
no plan references remain there (kept git-excluded session records may name the plan). The docs cap-validator
must be green. An aborted plan still runs Cleanup — partial outputs land in `known_issues.md`.

**Cleanup writes no tracked text after the review.** Where `docs/ai`, the queue or the debt queue is
tracked, the plan's durable outputs (the decision record, the changelog entry, the epic row's state, the
queue's update, the debt rows the story closes or its spec review opened) are written and staged before
the diff review, and a debt row the diff review opens is staged with that round's folds and shares their
re-check or, where nothing else moves the tree, takes the route of a minor below; Cleanup then
verifies the plan, deletes it and its scratch, and checks the grep and the docs caps. Where they are
excluded from git, Cleanup writes them as above.

Before it deletes the session record, Cleanup writes each real minor that moved nothing to the debt
queue where `git check-ignore` confirms git ignores that file, else to the hand-over file, the git-ignored
`docs/plans/debt-handoff.md`. The next plan's Research reads that file, its change stages the rows, and
its Cleanup deletes from it the rows that plan's commit holds, and the file once it is empty, before it
writes its own minors.

## The epic

An epic is the tier above the plan: a CAPPED concept file at `docs/ai/epics/<ID>.md` — intent, value,
non-goals, acceptance, specs, a stories ledger and its queue row — whose id is its file stem and whose
mechanism content is a refusal: a code fence, a backtick span or a file-line citation anywhere in its
body is below the tier's altitude, and a plan path other than the queue is a dead reference the day the
story lands. The ledger is where an epic says who touches what: one row per story with its depends-on,
owns and shared claims and its state, judged as ONE claim relation so two carriers are never put in one
file without an order between them. The rung is a tool, never a remembered rule —
`node <kit>/tools/epic-shape-cli.mjs --check docs/ai/epics/<ID>.md`, declared as a project gate over the
repo's own epic — and an epic is reviewed by the lens alone, whatever `epic.review` resolves to: one
review-lens read per round, at most two rounds, of the brief the kit renders,
`node <kit>/tools/epic-shape-cli.mjs --review-brief docs/ai/epics/<ID>.md`, whose guard holds the round
at concept altitude, so no bridge run is spent on an epic. The findings that come back are folded
through the fold ask by the same predicate (`--fold`), what is open after the last round is settled as the
epic's step 5 of [`procedures.md`](procedures.md) states, and `--close` lands the epic only when every
story has landed, the result line is a date and the queue row is gone.

A claim binds only while a plan carrying its story holds a yes on its current text; a landed story's
claim is free ground. The first recorded yes wins. For an owns overlap, wait for the running plan's
Cleanup, or carry the change in its story (revise its plan; the yes is asked again). For shared overlap
in one epic, wait for Cleanup or declare a transitive depends-on order between the stories; for a
storyless plan, wait for Cleanup or name the story that carries the file. Shared overlap across epics
does not refuse a story plan. When starting a story whose claim meets a held plan's path, wait for
that plan's Cleanup or narrow the claim if the story does not need the path; for shared overlap in
one epic, the same order route applies. If the story is already held by another plan, carry the
change in that plan (revise it; the yes is asked again). For a path outside the story's claims but
inside the declared practice, claim the path in the story's row. When an approved part is edited,
the yes is asked again at once. A wait note from the named-plan check means the yes is not asked
until the check runs again with no wait. Before a plan is drafted, its Research lists the claims of
running stories over the intended paths and, for a story plan, the held plans whose rows meet its
story's claims, with the same next steps.

## The task

A task is one ledger row handed, in the tests or the code session, to the carrier `task.execute`
resolves to (a bridge executor, the executor vehicle, or the orchestrator itself). Nothing is drafted
around it, and its only record is the facts the orchestrator writes into the session record before the
dispatch, as the Story sessions rule states: the orchestrator's prompt is the brief, the index is the
tree its run starts from, and the row's tests are its one check. The orchestrator writes one prompt file
from one ledger row, whatever `task.author` resolves to, as scratch under the plans directory
(`EXECUTE-PROMPT-<plan stem>-<row id>.md`, deleted with the plan at Cleanup): what every writer has,
stated below, the paths listed there being the prompt's Reads; its Files, the paths the carrier may
write, none ignored or excluded by git; the other commands the carrier must run and those it must not;
and, for a row tagged `robust:`, the generated robustness-literals block. A bridge prompt also carries
one `aw-dispatch-contract` block holding a fresh nonce for every bridge invocation, a retry and a fold
included (`codex-exec --nonce <n> <prompt file>`), beside the `aw-plan-approval` block the stage
renderer prints, and the run leaves its exec receipt; the executor vehicle gets the same file.

**What every writer has before the first edit.** Every Delegated or Subagent execution brief and every
new or resumed task prompt but a check turn's quotes its ledger rows verbatim, their overflow
declarations (the declared edge of the governing contract or the *Goal and boundary* line that holds what
a row could not) and the applicable scenario lines or, where no spec governs, the Verification lines. It
lists the paths of any governing contract, the applicable effective rules files the project's root
`AGENTS.md` names, the code rules among them for a shipped text too, the reused modules, the test
harnesses and every other file it must read, and it names the suites and gates to run for each file the
writer may change, a code file's paired suite where no other is named and one exists. Separately from
Reads, it names the other out rows' Files as exclusions from reuse and gives a bridge the return
instructions of *What every run returns* and *The check turn*, including every match in those Files even
where nothing breaks. A prompt that carries a fold also quotes the settled findings on the text it
changes. Before editing directly, the orchestrator reads those same rows, declarations, lines, files and
findings.

**What every run returns.** Beside its result a run returns each break its closing check, the code
rules' *Before the work is handed on*, found and could not fix, with its `file:line`, the rule or
sentence it breaks or the input and the wrong outcome, and the reason. Its check turn returns the run's
whole result again, with each break it fixed and each it left, its `file:line`, the rule or sentence it
breaks or the input and the wrong outcome and, for one it left, the reason; none is a normal answer. The
orchestrator settles each break left, and each test a run returns as wrong, before the stage ends, or
before it accepts a slice of `routine`, as a finding of its own self-review: a writer the conditions of
*The story flow* permit fixes it, or it is left with a reason the project's rules allow; one neither
fixed nor so left keeps the stage open. Where a text below states a route for a wrong test, that route is
followed in the cases it covers. A changed text that a review member gave or accepted takes the fold ask
again before it is laid.

A hand-out starts with the story's changes staged: the orchestrator stages its own changes in the story's
scope and keeps the listing `git status --porcelain --untracked-files=all` prints; a path that listing
shows unstaged or untracked is not the story's, is never staged, sits in no row's Files, and the read
leaves it as it is. The orchestrator also copies, beside the session record, every git-excluded path a
run could write that the flow keeps there (in a hidden deployment `docs/ai`, the governing contracts
included): the excluded paths' pre-run tree. A copy that cannot be made whole stops the hand-out before
its first dispatch. From the hand-out until its read no other session or person writes a path git lists
or the copy holds, and the orchestrator writes only the Files of a row it carries itself and its records
outside the copied paths, the prompt of a bridge's check turn among them — the orchestrator's
precondition, stated so the choice is owned. The rows of one hand-out have pairwise disjoint Files and
no row's Reads names another out row's Files; hand-outs never overlap, so a row that reads what an out
row writes, and a retry, go out in the next one. Where one session carries both stages, the test rows go
out first, side by side as far as they are independent, then the code rows; no code is written while a
test of the story is being written.

**The check turn.** When every run of a hand-out has stopped, and before the read that follows, each run
that wrote a file, was not interrupted, returned no test as wrong, stopped on no red line and can be
resumed is resumed once, in the same hand-out and inside its own Files, with one task: make the code
rules' check *Before the work is handed on* now, on its finished change as it stands, whatever it checked
before its return. The turn goes on under the run's own brief, its Reads, commands and settled findings
included; its prompt carries only that task and what its carrier needs for an invocation, in place of
what a resumed prompt quotes. A match found in another out row's Files is returned, never taken as a new
dependency. The read starts when these turns have stopped and judges a run and its turn as one run: a
turn that changes nothing is no run without an edit, one that breaks off makes its run an interrupted
one, and one refused before it started counts as a run that cannot be resumed. A test the turn returns as
wrong takes the route of one a run returns. Where a run cannot be resumed nothing is added: its own check
and the stage's self-review stand.

When every run and its check turn have stopped, each path the listing shows outside the union of the out
rows' Files, other than one it showed unstaged or untracked before the hand-out, is restored from the
index (deleted when the index lacks it), each copied path is restored wholesale from its pre-run copy,
entries the copy lacks deleted, and only then does the orchestrator run each row's tests on that tree: in
the tests session each new or rewritten test, a marker-only binding included, shows the proof the code
rules' Tests section sets for its kind, each of the kind the plan names for its scenario; in the code
session they pass. A run whose tests answer otherwise, that fails another check plan-execution step 2
asks for, or that was interrupted or returned no edit, is not accepted: its Files are restored the same
way, and after each such rollback every required check of the remaining runs, their tests included, is
repeated on the restored tree and its outcome recorded. The Files of the remaining runs are staged only
once every one of those runs meets what the stage requires on that tree. A run not accepted is retried by
a new prompt with a fresh nonce, a resume of its session, or the orchestrator's own edit, in the next
hand-out. A run of the executor vehicle refused for its model's quota
is retried once, in the next hand-out, by a new prompt to the `executor-fallback` vehicle, on that file's
model unless the user names another, and the session record names the model asked for and the outcome; a
second refusal stops the story. Where the agents writer's preview does not show
`.claude/agents/executor-fallback.md` already current, or this session's agent list shows no
`executor-fallback`, there is no such retry: the run is handled as any run not accepted, and the session
record names the reason. A fold of code a bridge wrote is a hand-out of one row resumed on that run's
session (`codex-exec --resume <session id> --nonce <n> <prompt file>`), the session id read from the
`sessionId` of the run's exec receipt.

A writer of code that finds a test wrong never edits it: it finishes what that test does not decide,
stops and returns the scenario or contract sentence the test breaks. Every code prompt but a check turn's
says so, and says that writers send each other no message. A run that returns such a test is not
accepted, but its work is kept: before any restore the orchestrator copies the Files of every such run
beside the session record, and where a copy cannot be made, nothing is restored. Once the start of that
row's next code hand-out is recorded, the orchestrator lays the copied Files back into the work tree,
unstaged, for that row alone, and the row's whole change against that start tree is what is judged and,
on acceptance alone, staged; a row whose copy was lost is written anew.

The orchestrator settles the dispute by the contract or, where the contract does not decide it, by the
route for a contract change; a test found right stays, and the next code prompt carries that decision.
A test found wrong is corrected on a scratch copy of the tree the `tests` stage recorded, by a fresh
writer in the test role where one session carries both stages, else by whoever carries the row. Its
prompt names the test's path in the repository as its one File and the copy as the root it writes in;
the approval check runs at the repository's root, and every edit and run is made in the copy. The read
after a hand-out does not judge that run: the orchestrator runs the test's proof in the copy and
accepts the run where it changed that one File alone and the test shows the proof the code rules' Tests
section sets for its kind, else it is retried like any run not accepted. The orchestrator then lays
that one test into the tree, stages it, names its path, its blob and the run in the session record, and
the recorded tests tree never moves. The disputes of one hand-out are settled together, and a test file
several of them name is corrected once, in one run.

Any other test written or corrected after the `tests` stage recorded its tree is proven on the tree
that can show its kind's proof. That is the staged tree for any test a review finding or its fold asks
for. Every other one, one that `code` returns to that stage for included, is made and proven as a test
found wrong is. Each scratch copy holds the tree the `tests` stage recorded, with the saved copy of the
excluded paths and every test added or corrected so far laid in. In that copy a run that reads the
enclosing work tree, by path or through git, is no proof, and where a proof needs an excluded input the
copy lacks and its contents from before the code cannot be shown, the work stops with that input named.
The scratch copy is removed before any suite or gate of the work tree runs, and no code hand-out runs
until the test is laid.

A test for a review finding whose fix changes checked behaviour is shown red on the staged tree before
the fix is handed out or an exact text of it is laid; one that passes there does not catch the finding,
and no fix goes out on it. Where one session carries both stages, a test for any review
finding and its fix have different writers; laying down an exact text is no writing.

## The queue

`docs/plans/queue.md` NAMES work; it never holds the analysis of it. A row is one plain sentence
saying what the work is and for whom, then its id, then a short body — measurements, `file:line`
citations and fix direction belong to an ADR or the record the row points at. A row that goes
terminal is DELETED in the same change that mints its closing artifact — and where the queue is
gitignored, the deleted text is first written to a purge archive beside the history docs, because
there git history is no tombstone. The archive rung is runnable: `node <kit>/tools/queue-purge-cli.mjs
snapshot docs/plans/queue.md --section '<bucket heading>' --archive <file>` before the purge, and the
same line with `--check` in place of `snapshot` after it. In a hidden deployment that archive is
machine-local like the rest of the substrate: its guarantee is the working copy, not git. Frozen work
with a stated resume condition is not terminal and stays, in its own bucket. Order inside a bucket IS
priority.
A prose promise to trim later has been measured failing: a checker over the file is the rung, and it
is runnable — `node <kit>/tools/queue-audit-cli.mjs --check docs/plans/queue.md --section '<bucket
heading>' --max-rows <n> --max-row-lines <n>`, declared as a project gate once the queue has migrated.
The opening sentence has a rung too: append `--require-names` and a row whose name is not a sentence
refuses. It is an OPT-IN a project adds once its rows are named — without the flag a nameless row is
only a note, so the gate line a project wrote before this rule keeps its verdict byte for byte.
A project with no queue is offered a seeded one by the kit's full-flow offer: the seed states the row
shape and holds no row, so its gate line can carry `--require-names` from the first row.

## The plan must read cold

The executing session sees the plan file and the repository, never the authoring conversation.

Review runs on the spec with the plan's ledger, on the staged diff and on the epic by the lens: the spec
review reads the plan's Goal and boundary, ledger and Verification in the same rounds as the contracts,
the plan-shape gate and the maintainer's approval settle boundaries, and the diff review runs against
real code where a gate fails immediately. An all-mechanics artifact — a sweep, CI wiring, prose-only
edits — takes a thin plan plus a diff review.
