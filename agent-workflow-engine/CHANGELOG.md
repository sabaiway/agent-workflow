# Changelog — @sabaiway/agent-workflow-engine

All notable changes to the methodology engine. Versions are this **package's** npm versions;
they are distinct from the **deployment-lineage** stamp written into a project's `docs/ai/`
(which tracks the shared `agent-workflow` lineage, head `5.0.0`).

## 8.11.0 — the text for `AGENTS.md` names a procedures command the agent can run itself (AD-283)

Goes with kit 28.23.0. MINOR: no activity, step, slot or stage changes. Update the kit with it: run `npx @sabaiway/agent-workflow-kit@latest init`, then run
`/agent-workflow-kit upgrade` in the project.

- `references/methodology-slot.md`: the procedures of the named activities are opened with `node <kit>/tools/procedures/cli.mjs <activity>`, and the text says
  what `<kit>` is. It named a slash command that only the user can start.
- The same text sends the reader for the shape of a plan to `planning.md` in this package's `references` folder. It named a "planning skill" that a project may
  not have.

## 8.10.0 — a writer's run is no longer resumed to check its finished change (AD-280)

The planning text follows kit 28.21.0. MINOR: no activity, step, slot or stage is added or removed. Update the kit with it: run
`npx @sabaiway/agent-workflow-kit@latest init`, start a new agent session in the project, then run `/agent-workflow-kit upgrade` and say yes in the chat.

- `references/planning.md`, The task: the paragraph on the check turn of 8.9.0 is gone, and with it what such a turn returns and what its prompt leaves
  out. The read starts when every run of a hand-out has stopped. Each run still checks its finished change once before it returns, and returns each
  break it could not fix.
- The same section: a brief still names the files other writers hold at that moment, so nothing in them is taken as a dependency. A bridge is no longer
  asked to return matches in those files that break nothing.
- The cost of the tests and the code step no longer counts a check turn.
- `references/procedures.md`: the slices of plan-execution step 2 are started and read as The task states. Step 3 of the task activity points to The
  task for what is restored, in place of a shorter rule of its own that could undo a change you had made before the hand-out.
- The opening of `references/procedures.md` now says what the kit reads from it: the slots line, and also part headings, step numbers and indentation.
- What stays: the orchestrator checks its own change before staging it.

## 8.9.0 — a writer's run is resumed once to check its finished change, and the orchestrator checks its own (AD-276)

The planning text follows kit 28.19.0. MINOR: no activity, step, slot or stage is added or removed. Update the kit with it: run
`npx @sabaiway/agent-workflow-kit@latest init`, start a new agent session in the project, then run `/agent-workflow-kit upgrade` and say yes in the chat.

- `references/planning.md`, The task, the check turn: when every run of a hand-out has stopped, and before the orchestrator reads the result, each run
  that wrote a file, was not interrupted, returned no test as wrong, stopped on no red line and can be resumed is resumed once, with the code rules'
  check of a finished change as its one task. The run and its turn are judged as one run. Where a run cannot be resumed nothing is added.
- The same section, what every run returns: the check turn returns the whole result again, with each break it fixed and each it left.
- The same section, what every writer has: a brief names the files other writers hold at that moment, so nothing in them is taken as a dependency.
- `references/procedures.md`: the slices of plan-execution step 2 take the check turn too, the task activity reads a result only after it, and the
  orchestrator makes the same check on its own change before staging it.
- The cost of the tests and the code step counts the turn: one more bridge run for each check turn that reaches a bridge.

## 8.8.0 — every writer gets the project's rules first and returns the breaks it could not fix (AD-272)

The planning text follows kit 28.16.0, whose code rules ask whoever changes a file to check the finished change once before handing it on. MINOR:
no activity, step, slot or stage is added or removed. Update the kit with it: run `npx @sabaiway/agent-workflow-kit@latest init`, start a new agent
session in the project, then run `/agent-workflow-kit upgrade` and say yes in the chat. The upgrade brings the rule itself into the project.

- `references/planning.md`, The task, what every writer has before the first edit: the prompt also lists the rules files that apply, the code
  rules among them for a shipped text too, and a prompt that carries a fix of a review finding quotes the settled findings on the text it changes.
- `references/planning.md`, The task, what every run returns: each break its closing check found and could not fix, with its place, the rule or
  sentence it breaks or the input and the wrong outcome, and the reason. The orchestrator settles each before the stage ends, or before it
  accepts a slice of routine work; one neither fixed nor left with a reason the project's rules allow keeps the stage open.
- `references/planning.md`, The story flow: the tests stage, like the code stage, ends only once the self-review leaves no rule break in a file
  changed for the work itself neither fixed nor reasoned.

## 8.7.0 — a story runs in two sessions, and the second goes from your yes to the release (AD-269)

After the yes on a plan, one session now carries the tests, the code, the diff review and the release, where three did. MINOR: no
activity, step, slot or stage is added or removed. Update the kit with it: run `npx @sabaiway/agent-workflow-kit@latest init`, then
`/agent-workflow-kit upgrade`, which brings the same rule into the project.

- `references/planning.md`, The story flow: the two sessions, and the two conditions on which stages share one. Tests and code do so only where
  different writers write them, code and the diff review only where a member besides the orchestrator reads the diff. A boundary where that
  fails stays a session boundary, as in a Solo project or on a host with no subagent and no bridge.
- `references/planning.md`, The task: a code writer that finds a test wrong returns it and never edits it. Its finished work is copied before
  the restore and laid back for the next hand-out. The test is corrected on a scratch copy of the tree the tests stage recorded, which holds no
  code of the story. The copies of a hand-out lie beside the session record, not in a scratch directory.
- `references/procedures.md`, plan-execution step 5: the lens makes its whole read before the bridges are sent, and they then read one fixed
  tree. The first brief asks every member for the exact replacement text of each finding. The text of the changed tests, before and after, is one diff in a
  file the brief names. A re-check by the lens goes to a fresh run, never to a resumed reader.
- `references/procedures.md`, plan-execution steps 4 and 6: where the code and the diff review share a session, the self-review's whole read is
  that same opening read. Every suite the change touches is green on the tree round 1 reads and on the tree that is committed, and no suite is
  repeated where the record shows that nothing it reads has moved, a mandated gate run, a writer's own runs and the repeat after a rollback staying.
- `references/orchestration.md`: the Solo recipe leaves the number of sessions to The story flow.

## 8.6.0 — the quota retry has its own vehicle, and any dispatch may take a per-call model (AD-264)

The canon follows kit 28.10.0, where every kit agent takes a model family or an exact id from the project's settings. MINOR: no
activity, step or slot is added or removed. Update the kit with it: run `npx @sabaiway/agent-workflow-kit@latest init`, then
`/agent-workflow-kit upgrade`, which places the file the retry needs where the kit's agents are already in use.

- `references/planning.md`, The task: a run of the executor refused for its model's quota is retried once, by the
  `executor-fallback` vehicle, and the session record names the model asked for and the outcome. Where that vehicle's file is not
  current, or the session does not list the vehicle, there is no such retry and the record says why. A second refusal still
  stops the story.
- `references/orchestration.md`, section 4: any dispatch of a vehicle may give a model for that run alone, on the user's word or for a
  reason the orchestrator names; the session record names it. It takes a family name; an exact id is set in the settings file or in a
  review roster member. Sections 1 and 3 say that a vehicle's quota and cost are those of the model that runs it, and section 5
  that the cheap lane's small model and low effort are defaults.
- `references/procedures.md`: the Consult step of a design consult says how Fable's seat is filled, the `review-lens` vehicle with the
  per-call model `fable`, and when it is a stated skip. The Verify step of a task points to The task for the retry.

## 8.5.0 — the spec review and the epic review settle their own findings (AD-263)

No blocker or major left open after the last round of a spec or an epic review goes to the maintainer; the orchestrator settles each
one. MINOR: no activity, step or slot is added or removed, the two rounds stay, and the diff review does not change. The kit's advisor
and session stages say the same from kit 28.9.0: run `npx @sabaiway/agent-workflow-kit@latest init`.

- `references/procedures.md`, plan-authoring step 5: the one next step of every open blocker and major (an answer, a cut, a replaced
  fold, a fold, or a stop that leads to a design consult), who re-reads each fold, and when the review ends. A member who leaves a
  read incomplete is asked once more. The orchestrator reads whatever remains unread, and that substitute read never counts as
  the member's verdict. Before the last round a finding whose fold is refused or unanswered stays open for the next round.
- `references/procedures.md`, epic steps 4 and 5: the same route with the lens as the one member, but once the lens has given any answer over
  the brief, a read it can no longer make or complete is the orchestrator's and stands as the lens's; the degrade weighed at the go holds
  only where no lens gave any answer over the brief.
- `references/procedures.md`, plan-authoring step 6: the essence shown for the yes names every cut made to settle a spec-review finding; Design
  consult step 4: the record is for whatever work waits on it.
- `references/planning.md`: The epic points to the epic's step 5, and the cost of a spec review names the second ask of an incomplete read.

## 8.4.0 — a repair of a released defect is one session in place of four (AD-262)

The canon gains one route: work that makes a released version keep a promise it already makes runs the same stages in one
session, with a short plan and no spec review. MINOR: no activity, step or slot is added or removed, and no other plan
changes its sessions or its reviews. The kit's story-sessions rules theme says the same from kit 28.8.0: run
`npx @sabaiway/agent-workflow-kit@latest init`, then finish `/agent-workflow-kit upgrade`.

- `references/planning.md`, The story flow: three new paragraphs after the split's hold the whole route: what a repair is, how it
  starts beside unfinished work, what its plan names, the test that is red on the released version and on the current commit before the
  fix is written, what the diff may hold, what the user's yes covers, and when the work turns out to be a story or is given up.
- `references/procedures.md`, plan-authoring step 4: a repair's plan and its contract rows skip steps 4 and 5.
- `references/orchestration.md`, the Solo recipe: a recipe says who does the work, never how many sessions it takes.

## 8.3.0 — a diff review reads the whole change once, then only the moves, and ends by itself (AD-261)

The canon states one end for the diff review and drops its limit of two rounds. MINOR: no activity, step or slot is added or
removed. The spec review and the epic review keep their rounds and their routes. The kit's advisor, rules themes and review subagent say
the same from kit 28.7.0: run `npx @sabaiway/agent-workflow-kit@latest init`, then finish `/agent-workflow-kit upgrade`.

- `references/procedures.md`, plan-execution step 5: every member reads the whole staged diff once and is asked for all breaks;
  after every read exactly one of five next steps follows; outside an armed flow chain the fold ask is skipped where every raiser of the findings a
  fold touches has already given or accepted the exact text; a second finding on one fix replaces the fix or takes the part out; a finding
  still disputed is folded where its fold breaks nothing, else settled by the text of the rule or contract, else by the simpler form that keeps every checked behaviour; the review ends when every member has shipped the current tree or carries a
  degrade record the gate admits, with no finding open, none sent to the maintainer, and what the commit gate requires of that tree met.
- The re-check in the same step: a member reads the diff from the tree it last judged and what that diff breaks elsewhere, and a file
  whole again only where its earlier whole read does not cover it.
- Finding scope: a finding quotes the broken rule, contract sentence or promise with the breaking text, or gives an input and the
  wrong outcome.
- `references/planning.md`: the Diff review step ends as step 5 states; Cleanup keeps a real minor that moved nothing, in the debt
  queue where git ignores that file, else in the git-ignored `docs/plans/debt-handoff.md`, which plan-authoring's Research step reads.
- `references/orchestration.md`: the crossover stop and the one clean round belong to the spec review; no review drops a ready backend.
- `references/rules/lens.md`: the Finding scope, Heavy review, Convergence bar, Per-round emission and last bullets say the same.

## 8.2.0 — the contract decides every state, the plan names what exists, and a fix starts from its decision (AD-260)

The canon now gives each decision a home before the first line of code. MINOR: no activity, step or slot is added or removed.
The proof of each kind of test moves out of this canon into the code rules' Tests section (kit 28.6.0), and the texts below
point there. Before the next work session, run `npx @sabaiway/agent-workflow-kit@latest init`, then finish
`/agent-workflow-kit upgrade`, any pending rules merge included, so that the project's Tests section holds those proofs.

- `references/specs.md`: a new bullet. For each read and write a change adds or whose handling it changes, the contract, or
  with no governing spec a Verification bullet, says what must be proven to proceed, the outcome of each difference the user
  sees and one closing outcome for every other state; unreadable is never absence. It also says how a state found late is
  handled. Two stale sentences are corrected: `spec-check` ships, and where the kit's lint check runs, it reports import
  cycles and imports past a module's index in JS and TS files, as far as its checkers see.
- `references/procedures.md`, plan-authoring: Research searches by the call and the literal, never by a name; the author's
  brief lists the reads, the writes and the names found; the review asks on which of them the contract is silent; a fold
  settles the missing or wrong decision first, and its ask lists every place the search found.
- `references/procedures.md`, plan-execution, routine and task: a returned slice is accepted only once every changed code path
  has a check with the outcome the stage requires; the same fold order holds in the diff review; the review brief takes the
  account of each old assertion of a changed or deleted test, and the failing run before each fix that changes checked
  behaviour, from the session record.
- `references/planning.md`: a ledger row names the exported name and module its code takes; *The task* says once what every
  writer has before the first edit; the Code step's check includes the self-review.
- `references/rules/lens.md`: Test-as-spec and Characterize-first point to the Tests section for the proof.

## 8.1.0 — each kind of test shows its own proof, and the gates step holds every rule about runs (AD-256)

The canon no longer asks every test to fail first. It points to the code rules' Tests section (kit 28.3.0), which
sets one order for catching a break: an existing case, unchanged; else a tightened case or a new table row; a new case
only where none does. Each kind of test shows its own proof. MINOR: no step is added or removed.

- `references/rules/lens.md`: Test-as-spec folds a finding into a test found or made in that order, naming its kind;
  Characterize-first says what uncovered means (no existing case goes red on the unintended change) and lets the
  green pin name the change it catches in place of a red run.
- `references/planning.md`: the Tests step asks a test per scenario in that order, the plan naming its kind, and
  lists each kind's proof (a red run for new behaviour; the change it catches for a characterization pin; the
  replaced case's break, still caught, for a contract-keeping rewrite; the passing case and its assertion for a
  marker-only binding); the Code step, the read after a task's hand-out and the un-run syntax trigger say the same.
- `references/procedures.md`: plan-execution step 6 holds every rule about runs: each run a stage mandates keeps its
  receipt, a red gate is never re-run with nothing changed and its fix is proven by that gate alone, and the final run
  starts only when no known red stands. Steps 2 and 4, routine step 4 and task step 3 point to it. Every
  plan-authoring and plan-execution review brief, the self-review's and the re-check's included, carries the procedures tool's rules brief; the diff review asks a red
  run only of a test of new behaviour, and a fold's narrow fix is red first where it changes checked behaviour.

## 8.0.0 — the canon judges a first-level file whole, and the package ships no test (AD-253)

The planning and procedures canon and the lens rule now say what kit 28.0.0's rules say: a file a change edits for
its own work meets every rule whole, and a break of a project rule in it is a review major, never sent to debt.
MAJOR: the rules a plan must meet grow.

- `references/rules/lens.md`: the Finding scope bar counts a break of a project rule in a first-level file; two new
  bullets, "No half-measure without a reason" (three reason forms) and "A project-rule break in a first-level file is
  a major".
- `references/procedures.md`: every review brief, the self-review and the re-check read every first-level file whole;
  such a break is folded unless it carries a reason; a split's brief lists its tests from the base of its diff, and a
  red run is owed only by a test that adds or tightens an assertion.
- `references/planning.md`: a split carries the fixes of its moved files that change no contract, case or printed
  text, and a fix in code no test covers makes the work a story; a broken rule in a first-level file is fixed along its
  seam, and only a named fact that blocks it takes a recorded raise with its debt row, a dependent file pushed past a
  limit by its unavoidable edit taking that route too; the Cleanup check is `find docs/plans` and `git grep` over the tracked and staged
  trees, which can pass.
- **The package ships no test**, and an install from a checkout copies none. The installer stops before any write,
  naming `package.json` and the cause, when its own `package.json` cannot be read or holds no plain `X.Y.Z`
  version; it refuses a `--dir` given twice or with no path after it, and on a failed copy it returns only after every
  copy it started has finished.
- **The never-downgrade gate reads the installed version from the installed `capability.json`**, never from
  `SKILL.md`'s frontmatter, so no formatting of `SKILL.md` can hide it. Any installed `capability.json` it cannot
  use stops the install before any write, `--allow-downgrade` or not, and who owns the file is settled before its
  version. One that names the engine but holds no plain `X.Y.Z` version names the way out: remove it, then run
  `npx @sabaiway/agent-workflow-engine@latest init --dir '<target>'`. One that names another package, whatever its
  version, says the folder holds that package's install and points to the engine's own folder, never advising its
  removal. One whose owner cannot be told (not a regular file, unreadable, unparseable, naming no package) gives
  both ways, each under its condition. Every refusal that prints a command, the downgrade refusal included, prints it
  with the install's own target, quoted for the shell, so an install chosen by `--dir` or
  `AGENT_WORKFLOW_ENGINE_DIR` is fixed in place. With no `capability.json` the install goes ahead and prints
  "installed", also over an old install whose `SKILL.md` carries a version. The package's own `capability.json` must
  be a regular file naming the engine and holding the version of its `package.json`, or the install stops before any
  write; it is written first and alone, through a file beside it renamed over the old one, so a failed write keeps the
  previous manifest whole and changes no other installed file.

## 7.2.0 — the one-plain-pipeline rule covers only commands an allow rule approves (AD-249)

Kit 25.0.0 seeds no read-only allow rule and its gate hook asks on none of those reads, so the canon no longer asks
one plain form of every command. MINOR.

- `references/rules/lens.md`, the prompt-economy clause: a command an allow rule approves is issued as one plain
  pipeline per call; before, every command of the orchestrator was. The routing of read-only work to restricted-tool
  vehicles and the ban on a subagent shelling out for facts it can read stay.
- `references/orchestration.md`, the same clause: the sentence that each chained or env-prefixed call is a prompt goes;
  that such a call never matches a prefix allow rule stays.

## 7.1.1 — republished with no change to the engine

7.1.1 ships the same methodology text and installer logic as 7.1.0; only the version number and this entry move. The
release check refuses a version whose package differs from the published one and whose git paths changed since its
tag, and since 7.1.0 the installer's git mode (100644 to 100755) and the repository's root `package.json` changed,
so the engine takes a new number. PATCH.

## 7.1.0 — the canon says when a story's claim binds, who runs first and each way out (AD-244)

The planning canon now matches kit 24.3.0, where a story binds other plans only while a plan carrying it holds a yes.

- `references/planning.md`, the epic section: a claim binds only while a plan carrying its story holds a yes on its
  current text; the first recorded yes wins; the next step of each refusal (wait for the running plan's Cleanup,
  carry the change in its story, declare a depends-on order, name the story, narrow the claim, claim the path in the
  story's row); the yes is asked again at once after an approved part is edited; a wait note from the named-plan check
  means no yes is asked until it clears; Research lists the running claims over the intended paths. The amendments
  paragraph: an entry that takes the epic row's claim records the plan again from its essence file, with no new ask,
  before any work under it.
- `references/procedures.md`: plan-authoring step 6 asks no yes while a wait note stands and records the plan again
  from its essence file when an amendment changes the story's claims; session recovery writes `waiting-on-approval`
  only when the approval check names recording or a new yes as its step, and otherwise follows the refusal's step.

## 7.0.0 — a session starts by rendering its stage, an approval writes its record, and a plan carries no line counts (AD-241)

The canon now tells each session how it starts and when code may begin; kit 24.0.0 carries the tools it names.
MAJOR: the start of a session, the approval step and the plan's ledger form change for every project, so a plan in
flight under 6.0.3 asks its yes again.

- `references/procedures.md`: a session starts by running the handover's `## Next session` line,
  `node <kit>/tools/stage-render/cli.mjs <slot file>`, or a start prompt's command; the prompt's first line is a label,
  and when the render succeeds no recovery runs. Recovery writes the one slot file from the plan and its approval
  record, never from free text. Plan-authoring's draft writes no code and no test before the approval and judges no
  size; its approval shows the plan's essence in the dialogue language the user set in the kit, saves it in
  `docs/plans/<plan stem>-essence.txt` and, on the chat yes, runs
  `node <kit>/tools/plan-approval/cli.mjs record <plan> --essence-file <file>`; its Definition of Done is the plan,
  its approval record and the next-session line the writer prints. Plan-execution runs
  `node <kit>/tools/plan-structure/cli.mjs <plan>` before a dispatch and before each diff-review or re-check brief,
  whose brief lists every amendment entry, and every dispatch brief carries the `aw-plan-approval` block
  `stage-render/cli.mjs --dispatch <plan>` prints. The epic activity gains its design-consult part, and a split runs
  in two parts under one yes.
- `references/planning.md`: a ledger row holds five fields and the ledger no total line; size is judged at the
  diff, never in a plan; the cap is 100 lines and 45 rows, and a plan past a count that still belongs in one plan
  states why on one `One plan: ` line. A revision of a live contract waits in the plan's revision home
  `docs/plans/<plan stem>.specs/`. A file missed after the approval is an entry under `amendments:` that takes no new
  yes.
- `references/specs.md`: the spec gate of a spec-and-plan session is `spec-check-cli.mjs --plan <plan>`, then
  `--all`; a draft or a revision may name a Module file its own plan creates (pending ground); spec-check reads the
  plans in flight only where a rule needs them.
- `references/orchestration.md` and `references/orchestration-slot.md`: an authoring slot rides the no-shell author
  vehicle, every slot is judged by its role, and without the author vehicle the slot resolves to solo with its
  reason; the executor vehicle no longer authors.
- `references/rules/lens.md` (the lens theme): one definition per setting and location, and every review treats a
  hard-coded or duplicated one as a finding; a fold during authoring names its scenario and its test is written in
  the tests session; execution starts only after the approval record and the next-session line exist.

## 6.0.3 — the package needs Node.js 22.21 or newer (AD-228)

`package.json`'s `engines.node` is `>=22.21`, the floor of the whole family since kit 23.3.0, whose judge bridge
takes a sandbox's proxy through the runtime's own switch. PATCH: no methodology text changes.

## 6.0.2 — the host-diff line names the hosts of a bridge's services (AD-224)

`references/orchestration.md`: the pre-dispatch host-diff diffs the hosts of the services a bridge manifest names
against the live sandbox allow-list; kit 23.0.0 moves those hosts from the manifest into its service fragments.
PATCH: text only.

## 6.0.1 — the texts name the spec reader at its path in the kit folder (AD-220)

`README.md`, `SKILL.md` and `references/specs.md` name memory's deployed spec reader at its new path,
`scripts/agent-workflow/spec-schema/spec-schema.mjs`: memory 10.0.0 and kit 21.0.0 move the kit's scripts out of the
flat `scripts/` folder into the kit folder `scripts/agent-workflow/`. PATCH: text only.

## 6.0.0 — the lens ships as a rules theme, `references/rules/lens.md` (AD-216)

The lens (the planning, review and process-fidelity invariants) moves from `references/agent-rules-lens.md` to
`references/rules/lens.md`, a rules theme with its own frontmatter, title and precedence line; the kit lays it down as
the `lens` theme under a deployed `docs/ai/rules/` instead of a section of `docs/ai/agent_rules.md`. The prior store
`references/agent-rules-lens-priors.md` is deleted: its one reader, the kit's section reconcile, retires with kit
20.0.0. The three fragments keep their files and their text; `SKILL.md` and `README.md` say the kit writes them
into the deployed `AGENTS.md`, naming no per-fragment markers or line cap, and `references/procedures.md` says a
project's own release stages sit outside the kit block.
The deployment-lineage head this CHANGELOG names moves to `5.0.0`. MAJOR: a reader of the old lens path finds nothing.

## 5.13.0 — the spec canon names no children limit; the `fan-out` refusal retires (AD-215)

`references/specs.md`: *Caps and thresholds* says the reader counts no children: where the layout check runs, a
folder's entries are bounded by its entries per directory, and every index stays within its own `maxLines: 80`; a
folder that grows subdivides along feature-slice or subdomain boundaries, as before. The index shape drops `at most
30`, and the refusals table drops the `fan-out` row, so it lists 34 rule ids in the reader's order. The *Scale* budget
and its 30-per-folder test tree are unchanged: that is the shape the probe builds, not a limit. The one-line canon
summary in `SKILL.md` and `README.md` names the promotion threshold only. MINOR: a refusal leaves the contract.

## 5.12.2 — the lens canon says its section is written current on every upgrade and where your own text goes (AD-211)

`references/agent-rules-lens.md`: the intro no longer says a custom edit is preserved verbatim, but flagged. It says the
section is rendered from the canon and written current on every upgrade, and that text of your own goes under a ###
heading of its own, titled unlike the kit's sections. The outgoing body joins `references/agent-rules-lens-priors.md`,
so a deployed copy of it refreshes on upgrade; the store's header, the README and SKILL.md say any other body is
written with the current canon. PATCH: canon text only.

## 5.12.1 — the spec canon hands where code, tests and specs go to the project-layout rules (AD-191)

`references/specs.md`: the bullet **Spec drives modular, feature-sliced architecture** keeps its name, the drill-down
that mirrors the module boundaries and the pure rule / IO shell split; it no longer prescribes slices over technical
layers, and names the project-layout rules (in a kit deployment `docs/ai/rules/effective/project-layout.md`) as where
code, tests and specs go. PATCH: canon text only.

## 5.12.0 — the story flow: seven steps with one checked result each, four sessions, review on the spec with the plan's ledger and on the staged diff, one commit after the diff review (AD-170)

`references/planning.md` gains `## The story flow`: Epic, Spec, Plan, Tests, Code, Diff review and Release and
record, each naming its result, its maker, its one check and its cost, run as four sessions per story (spec and plan,
tests, code, then diff review, release and record). The rows of a plan no longer commit: the story's staged diff is
reviewed whole and committed once, after its diff review. *Cleanup* writes no tracked text after the review, so the
durable outputs are staged before it wherever they are tracked.

- **Review where it catches defects.** `procedures.md` plan-authoring step 4 is the spec review: it reads every
  contract the story creates or revises and the plan's Goal and boundary, ledger and Verification in the same rounds,
  at most two; the plan has no rounds of its own. Step 5 asks each member that raised a finding ONE fold ask per
  round, gives round two the folded artifact, the decided register and each fold's diff, and has a fold of the last
  round re-read by its raiser. plan-execution runs steps 1-4 per row and steps 5-7 once on the story's staged diff,
  every committable output staged first, its brief listing every test changed since the tests session's recorded
  tree with its text before and after, its scenario line and its red run; a staged tree that moves after a
  member's last ship-class verdict is re-checked by every member over the move. The round render, the cap triage and the flow and red-proof instruments
  leave the loop; a code fold is shown red by its test's run.
- **The epic by the lens.** *The epic* and the `epic` procedure: one review-lens read per round of the rendered
  brief, at most two rounds, whatever `epic.review` resolves to; no bridge run is spent on an epic.
- **One prompt per row.** *The task* and the `task` procedure (four steps: Prompt, Execute, Verify, Return): the
  orchestrator writes one prompt file from one ledger row, whatever `task.author` resolves to; a hand-out starts with
  the story's changes staged and the git-excluded paths a run could write copied; the read after the runs restores
  writes outside the Files; the row's tests are the one check. No brief draft, checkpoint, stamp or dispatch record
  wraps a run, and a fold of bridge-written code resumes that run's session, its id read from its exec receipt.
- `references/agent-rules-lens.md`: the Finding scope, Spec-first, Fold minimally and Heavy review bullets name the
  spec review; the outgoing fragment joins `references/agent-rules-lens-priors.md`, so a deployed copy of it
  refreshes on upgrade. `references/specs.md`: a contract change is reviewable at the spec review.
  `references/orchestration.md`: the Subagent recipe's task slice is one prompt the orchestrator wrote.

MINOR: the canon's rules change; no script or template changed. The kit's advisor, carriers and rules templates
follow in kit 14.22.0.

## 5.11.0 — the quality-first rule: every kept or attesting bridge run is on the user's chosen model (AD-169)

`references/orchestration.md`, §5: each bridge runs on its **host posture** — the model the user set in the bridge
settings file, else the bridge's built-in default. A weaker model is the user's choice in that setting, never the
orchestrator's per call; a probe is the one route to a one-off, and its review receipt never attests. The quota
lever left to the orchestrator is the recipe. The "prefer the cheapest model that fits" advice is gone, and the L2
lane and the red lines name the host posture where they named "frontier bridge models". MINOR: the canon's rule
changes; no script or template changed. Published with kit 14.21.0, whose bundled bridges enforce it.

## 5.10.1 — the planning canon's retry test matches the whole retry sentence (AD-161)

`test/planning-canon.test.mjs` now checks the retry sentence of `references/planning.md` clause by clause, in order,
so a weakened sentence (a retry "up to three times", or without "from the task's checkpoint") fails the suite. The
canon, the scripts and the templates are unchanged; the suite is not in the published package. PATCH: the publish
workflow refuses to skip a package whose folder changed without a version bump. Published with kit 14.14.1.

## 5.10.0 — the queue canon names the seeded queue (AD-159)

`references/planning.md`, *The queue*: one sentence is added after the `--require-names` opt-in paragraph — a project
with no queue is offered a seeded one by the kit's full-flow offer, and since the seed states the row shape and holds
no row, its gate line can carry `--require-names` from the first row. The opt-in paragraph is unchanged byte for
byte, so a queue that predates the rule keeps the flag opt-in. Pinned by `test/planning-canon.test.mjs`. MINOR: the
canon gains a rule. Published on this train with kit 14.13.0, which ships the seed.

## 5.9.1 — the CHANGELOG names the deployment-lineage head 4.0.0 (AD-157)

This file's preamble names the shared deployment-lineage head `4.0.0`, moved by kit 14.11.0 and memory 8.1.0.
No canon, script or template changed. PATCH.

## 5.9.0 — the task canon: a configured delegated `task.execute` engages the held-session gate and a resolved one renders the fold lane (AD-148)

`references/procedures.md`, `## task`, step 5: the clause saying the held-session gate and the `plan-execution` fold
lane read `plan-execution.execute`, never `task.execute`, is replaced. A task whose `task.execute` is configured
delegated engages the held-session gate, and one whose `execute` resolves to delegated renders the fold lane, whatever
`plan-execution.execute` is; the gate reads the configuration, never a per-run override; a solo or subagent task holds
none. Pinned by `test/procedures-canon.test.mjs` (spec:carriers/S21); the step numbers, the `Slots:` lines and the
plan-execution step 5 sentence group are unchanged. MINOR: one rule clause changes; no step moves. Published on this
train with kit 14.4.0, which ships the gate and the lane.

## 5.8.0 — the procedures canon gains the `epic` and `task` activities, and a task run checks its dispatch file only when a bridge runs it (AD-147)

`references/procedures.md` gains two sections after `## feedback-triage`. `## epic` (Slots: author, review) has six
steps bound to `planning.md`'s *The epic*: brief, draft, check, review over the rendered brief (never the epic file),
fold through the shape tool, land. `## task` (Slots: author, execute) has five steps bound to *The task*: mint, brief,
execute, verify, return. A task has no commit boundary and no review of its own; a delegated task's fold rides its own
held session, while a solo or subagent task holds none. The section states that the held-session gate and the `plan-execution` fold lane read
`plan-execution.execute`. Plan-execution step 2 gains one sentence: a row carried as tasks hands each brief and each
run to the `task` slots, and keeps its fold, gates and commit. `references/planning.md`, *The task*: a task is
authored in one step and executed in another by the carriers its `task` slots resolve to, never one dispatch (it
said one carrier authors and another executes, in two dispatches); `--dispatch <dispatch-file>` is passed to `task-brief check` only when the run is a bridge dispatch; a solo or
subagent run checks the brief alone. `references/methodology-slot.md` names six activities.
`references/orchestration.md`'s Subagent recipe names the epic draft, the task brief and the task run among its slices.
`README.md` and `SKILL.md` list the six activities. The two sections, the step-2 sentence and the six-activity
fragment are pinned by `test/procedures-canon.test.mjs` (spec:carriers/S17). MINOR: the canon gains two sections and a step sentence, and *The task* follows its slots and
narrows `--dispatch` to a bridge run; no existing step moves. Published on this train with kit
14.3.0, whose `procedures epic` and `procedures task` read these sections.

## 5.7.0 — the canons name the task wave: file-disjoint tasks of one checkpoint on their own codex sessions, the mint before a single task or a wave's first execute, the task restore, and a held session per task chain (AD-146)

`references/planning.md`, `## The task`: the checkpoint is minted before a single task's execute dispatch, or before
the first of a wave's (it was "before every execute dispatch"); a new sentence group lets the file-disjoint tasks of
one checkpoint whose Reads meet no sibling's Files — the orchestrator's precondition — run as a wave, each opened with
`dispatch open --checkpoint <oid> --task <brief>` on its own codex session; a failed task of a wave is undone by
`restore <oid> --nonce <n>`, and the no-concurrent-writer precondition binds the whole-tree restore and any writer
outside every open task's Files. `references/procedures.md`, plan-execution step 5, one sentence after the held-session
group, which stays byte for byte: a task thread's held session is keyed to its task's chain (its brief), an untasked
thread keeps the epoch's one chain. Pinned by `test/task-wave-canon.test.mjs` (spec:task-thread/S11); every existing
canon pin holds unedited. MINOR: additive sentences and one narrowed clause; no step moves. Published on this train
with kit 14.2.0, which ships the mechanism.

## 5.6.0 — the planning canon states the one retry of a quota-refused slice on the fallback model, and the orchestration canon's apply clause re-derives the executor (AD-143)

`references/planning.md`, `## The task`, one sentence: a slice refused for its model's quota is retried ONCE, from the
task's checkpoint, on the fallback model of the resolved vehicle posture — the `fallback` of `docs/ai/vehicles.json`,
the bundled default only when that file is absent — as a recorded dispatch of its own whose rationale states the
model that ran it; a second refusal stops the story. Canon, not mechanism: no dispatch tool, no loop, no model field
on a ledger record. Pinned by `test/planning-canon.test.mjs` (spec:executor-vehicle/S7).
`references/orchestration.md`, the subagent carrier's apply clause: the writer's apply command places a missing
vehicle and re-derives the executor's body from the vehicle settings, replacing a hand edit; a symlinked, non-regular
or unreadable vehicle path is fixed or removed first; an unreadable `docs/ai/vehicles.json` is fixed in that file,
since the writer refuses the whole run until it is valid. The retired "a customized file is kept" clause is asserted
absent by `test/orchestration-canon.test.mjs`. MINOR: one additive sentence and one reworded clause; no procedure step
moves. Published on this train with kit 14.0.0, which ships the derivation.

## 5.5.0 — the planning canon gains the task tier: `## The task`, a briefed slice with a checkpoint before each execute, its tests as its only review, the restore on failure and the prune before the plan is deleted (AD-141)

`references/planning.md`: one fence-free section `## The task` between `## The epic` and `## The queue`. A task is
the tier below the plan — one briefed slice of a story's ledger, authored by one carrier and executed by another,
two dispatches never one; before every execute dispatch the kit mints a checkpoint of the plan's sequence
(`node <kit>/tools/checkpoint.mjs mint --plan <plan>`) and the brief is stamped and checked against that newest
checkpoint (`node <kit>/tools/task-brief.mjs stamp <brief>`, then `check <brief> --dispatch <dispatch-file>`
immediately before the run); the brief is a scratch `TASK-` file under the plans directory, never a plan in flight;
a task's tests are its only review; a failed task is undone by a restore to its checkpoint, which holds only while no
other session writes in scope — the precondition is the orchestrator's to keep; the sequence is forgotten by the
prune before the plan file is deleted, at Cleanup, once every dispatch thread is closed. Pinned by
`test/planning-canon.test.mjs` (the heading and its position, the two tool names, the prune-before-delete and the
no-concurrent-writer sentences, no fence in the section). MINOR: one additive section; no procedure step moves, no
reader rule changes. Published on this train with kit 13.2.0, which ships the two tools.

## 5.4.0 — the planning canon names the story line, runs the verify arm first in Cleanup, and excludes the git dir from the slug grep (AD-139)

`references/planning.md`, two sentences. The Goal-and-boundary bullet: a plan carrying an epic story names it with
exactly one line `Story: S<N> of <ID>` (`<ID>` the epic's file stem under `docs/ai/epics/`); zero such lines is a
storyless plan and stays legal — the grammar the kit's `plan-shape` checker judges from 13.0.0. The Cleanup
paragraph: Cleanup runs `node <kit>/tools/plan-shape-cli.mjs --verify <plan>` FIRST, before anything is migrated or
deleted (a verify after the plan is gone proves nothing), and verifies that `grep -rn "<slug>" . --exclude-dir=.git`
is empty — review receipts under the git dir carry the plan path, so the plain grep never cleared a reviewed plan.
Both pinned by `test/planning-canon.test.mjs`. MINOR: one added sentence in Goal and boundary and one rewritten
Cleanup sentence (no obligation removed); no procedure step moves, no reader rule changes. Published on this train
with kit 13.0.0, which ships the rule.

## 5.3.0 — the planning canon gains the epic tier: `## The epic`, a capped concept file checked and its review brief rendered by the kit (AD-138)

`references/planning.md`: one fence-free section `## The epic` at the section boundary before `## The queue`. An epic
is the tier above the plan — a capped concept file at `docs/ai/epics/<ID>.md` whose id is its file stem and whose
mechanism content (a code fence, a backtick span, a file-line citation) is a refusal; its ledger is one claim relation
so two carriers are never put in one file without an order between them; the rung is runnable —
`node <kit>/tools/epic-shape-cli.mjs --check docs/ai/epics/<ID>.md`, declared as a project gate — and an epic is
reviewed only through the brief the kit renders (`--review-brief`), the findings folded by the same predicate
(`--fold`), the close (`--close`) landing it only when every story has landed, the result line is a date and the
queue row is gone. Pinned by `test/planning-canon.test.mjs` (the heading, the two verb names, no fence in the section).
MINOR: one additive section; no procedure step moves, no reader rule changes. Published on this train with kit
12.4.0, which ships the tool.

## 5.2.0 — the queue canon names the archive rung as runnable: `queue-purge-cli.mjs snapshot` before a purge, `--check` after it (AD-137)

`references/planning.md`, `## The queue`: one sentence after the archive obligation — the rung is runnable, `node
<kit>/tools/queue-purge-cli.mjs snapshot docs/plans/queue.md --section '<bucket heading>' --archive <file>` before
the purge and the same line with `--check` in place of `snapshot` after it — modelled on the checker's sentence that
follows. MINOR: one additive sentence in the canon; no contract line moves, no procedure step moves, no reader rule
changes. Published on this train with kit 12.3.0, which ships the tool.

## 5.1.0 — the queue canon names the rung behind its opening sentence: `--require-names` is an opt-in a project adds once its rows are named (AD-134)

`references/planning.md`, `## The queue`: two sentences after the gate line. The section's row sentence — a row is one plain
sentence saying what the work is and for whom, then its id — has a rung too: append `--require-names` to the declared `queue-audit-cli.mjs --check` line and a
row whose name is not a sentence refuses. It is an OPT-IN a project adds once its rows are named; without the flag a nameless
row is only a note, so a gate line a project wrote before this rule keeps its verdict byte for byte. MINOR: two additive
sentences in the canon, no procedure step moves, no reader rule changes. Landed repo-only in `da196b9` with the kit's name
judge; published on this train with kit 12.1.0.


## 5.0.0 — the canon carries the open-list clause rule, and both activities gain a sentence (AD-133)

`references/specs.md`: the frozen schema gains the **Open-list clause** bullet — the three token lists verbatim, the
matching rule (case-insensitive whole words, the case-sensitive `ONLY`, the word boundary as a byte class), the scope
(spec Contract bullets, every part bullet, never an index or prose), the clause split and its markdown tails, the stated
bound (splitting a verb from its list is not a reader case); the "models no markdown code" sentence is extended by the
backtick-span opacity; the refusals table gains `open-list` after `fence` — a spec valid under 4.x can refuse under
5.0.0, the MAJOR of the AD-117 class. `test/specs-canon.test.mjs` pins every token, the matching sentence, the scope
sentence and the table position; the corpus gains `refuse/open-list/measured-bullet/anchors.md` (the measured rev-1
sentence) and `accept/closed-check/anchors.md` (one clause carrying its own enumeration and closure).

`references/procedures.md`: plan-authoring step 4 — the review brief of EVERY member carries the walk-around lens (for
every check bullet of each governing spec, name the invariant it proves and one state that walks around it; a named
state rewrites the spec BEFORE code, as a `modify` row); plan-execution step 5, after bar 2 — a repeat finding that is a
second case against the same check bullet proposes the REPLACEMENT invariant, never an added case, and its consult
asks for it. To stay under the 1.45 terseness ratio the preamble and step 2 compress restatements that have a home in
`orchestration.md` §6/§7, `planning.md` or `specs.md`; "never re-ask it" and "lead with the result" stay.
`test/procedures-canon.test.mjs` pins both sentences in their owning activity only — the second-case sentence
inside step 5, after bar 2 (466 lines, recorded).

## 4.7.0 — the canon gains `## feedback-triage`, a fourth activity with one review slot (AD-132)

`references/procedures.md` gains `## feedback-triage` — `Slots: review` first, then six steps: Record
(the record grammar, the HEAD stamped), Verify (every claim by code on that HEAD), Check
(`feedback-record-cli --check <record>` exits 0 before any row), review {recipe} (the record is the
artifact: `--excerpts` first, the bridges in plan mode over the record, the excerpts as agy's `--facts`
payload, the round table on the record), Rows (`--rows <record>`, paste, then `queue-audit --check`) and Fold (only a false
statement in shipped copy, red-first; everything else is a row, or an already-queued / declined
disposition that opens none); Definition of Done: a checked record, its rows in the queue, the
ratchet moved by exactly the rows rendered (unmoved when the record opens none). Generic, no project
path. `references/methodology-slot.md`, `SKILL.md` and the README name four activities.
`test/procedures-canon.test.mjs` pins the section (S12 of the kit's feedback-triage spec) and its
procedures/planning terseness ratio moves 1.31 → 1.45 for the measured 1.4498 (the gate compares
String length; the canon clears the bar by two code units). Step numbers of the other sections are
unchanged.

## 4.6.0 — plan-execution runs coverage before every dispatch, and step 5 names the walk and the cap (AD-130)

`references/procedures.md`, `plan-execution`: step 2 runs `robustness-brief --coverage` over the plan
before each dispatch and fixes the tags it names (a tag is fixed only before adoption; the brief is
generated from the tag afterwards); step 5 states that every fold owes a walk — recorded on
`flow-writer internal-attestation <planId> --walk <file>` at the current tree before the next
`round-open` — and that the cap is the round table's own signal (`cap reached` / `crossover`, computed
by `round-open` from the round's landed dispatches), past which a blocking item is disposed `folded`,
`queued` with its `--claim` and proof, `rejected` with its reason or `escalated`, and a lost manifest
is a recorded `custody-lost` disposition, never a tool the orchestrator remembers to run.
`test/procedures-canon.test.mjs` pins the step-2 order (coverage → tags → `plan-shape --check` → the
brief) and the step-5 tokens; its procedures/planning line ratio moves 1.2 → 1.31 for the stated
prose. Step numbers and the `Slots:` line are unchanged.

## 4.5.0 — a fold under Delegated rides the held session, and step 5 of plan-execution says so (AD-127)

`references/procedures.md`, step 5 of `plan-execution`: when `execute` resolved to Delegated, a fold
of a review finding is `codex-exec --resume <held id> --nonce <nonce> <fold-brief>` — the session the
first FOLDED delegated dispatch's exec receipt minted (the first delegated code that entered the tree,
never an earlier failed or unfolded run), held until the row's commit; a nonce-less run mints no
receipt and is invisible to the judge; a fresh session for a fold is a forbidden substitution
`review-state` names (a retry of a failed thread and a recorded execute degrade excepted); the
orchestrator still runs the suites, verifies the returned diff, re-mints the red-proofs and owns the
commit, and folds by hand only what the delegate cannot reach. `test/procedures-canon.test.mjs` pins
the sentence (spec `held-session` S6); the step numbers and the `Slots:` line are unchanged.

## 4.4.0 — the plan cap counts rows, the readers sweep opens self-review, the consult order and the round render are canon (AD-125)

`references/planning.md`: the cap is 100 lines AND ≤25 ledger rows, 200 UTF-8 bytes per row counted
without the path and anchor fields (the 8000-byte cap is deleted); an extension phase rides only
before Cleanup; the two checker commands (`plan-shape-cli.mjs --check` before the first review,
`--verify` at Cleanup) are named at the point of use. `references/procedures.md`: `plan-authoring`
carries `Slots: author, fold, review`; step 3 opens with the readers sweep (one literal search per
changed key, symbol, receipt field or canon sentence — every reader becomes a row, a non-goal or a
pinned "unchanged"); step 5 of BOTH activities carries the consult-before-fold order (ASK the review
member that raised the finding, WAIT, READ, fold only as accepted or corrected; a self-review finding
folds directly); plan-authoring's step 5 additionally names the round render as the source of the
per-round emission's verdict half — the crossover stop is a computed signal, the origin tally the
orchestrator's judgment. The canon tests
pin every sentence (spec `plan-review-loop` S13, S18); the procedures-to-planning size pin is a 1.2
ratio, declared.

## 4.3.0 — the fifth recipe, the third activity, and a carrier that is never the one who commits (AD-124)

`references/orchestration.md` admits the CARRIER wherever it said backend: the orchestrator, a bridge
backend, or a full-tool frontier subagent dispatched from the placed executor vehicle; §2 lists
**Subagent** as the fifth recipe (a bounded, file-disjoint slice; degrades to Solo when the vehicle is
missing or unusable); §5 states the honest limit (a Claude Code lane — readiness is the vehicle FILE,
never the host; it spends no bridge quota but the host model's); §6 now reads "no recipe lets a
carrier commit or perform a git write … the orchestrator alone stages and commits".
`references/procedures.md`: `Slots: author, review` (the author carrier drafts from the orchestrator's
brief), the Subagent branch beside Delegated, and a new `## routine` activity (`Slots: carrier,
parallel`; a read-only slice rides a placed read-only vehicle, a write-capable one the executor; a
read-only chore has no commit boundary). Both injected pointer fragments name the fifth recipe and the
third activity; the prior texts are appended to the kit's known-prior stores, so a deployed slot
refreshes on the next reconcile.

## 4.2.0 — a zero governing-spec citation names the adoption state it relies on (AD-123)

`references/agent-rules-lens.md`'s **Spec-first** bullet, `references/planning.md`'s *Goal and boundary*
and `references/specs.md`'s *Governing specs are plural* said a plan may cite ZERO governing specs
"during adoption" — and nothing defined adoption, so "zero, every plan, forever" read exactly like
adopting. Each now says the same thing at its own point of use: a ZERO names the state it relies on —
`not adopted` (no store, or a recorded decline), `adopting` (a store with no live contract) or
`nothing spec-covered touched` (a store with live contracts) — and a bare zero is never a licence; the
store's own state is what the kit's `status` and upgrade advisor report.

The outgoing lens body is appended to `agent-rules-lens-priors.md` (append-only), so every deployed
`agent_rules.md` on the previous wording refreshes on the next upgrade instead of reading as a custom
edit; `test/lens-fragment.test.mjs` computes the outgoing body by swapping the Spec-first line back and
pins the tokens `adoption state` and `never a licence`.

## 4.1.0 — the queue is a named surface with a checker, not a prose promise

`references/planning.md` gains **`## The queue`**: `docs/plans/queue.md` NAMES work and never holds
the analysis of it — a row is one plain sentence saying what the work is and for whom, then its id,
then a short body, while measurements and `file:line` citations belong to an ADR or the record the
row points at. A row that goes terminal is DELETED in the same change that mints its closing
artifact, and where the queue is gitignored the deleted text is first written to a purge archive,
because there git history is no tombstone. Frozen work with a stated resume condition is not
terminal and stays, in its own bucket; order inside a bucket IS priority.

The canon names its own rung and the command that runs it, because a prose promise to trim later was
measured failing — 62 dead rows had accumulated by the time anybody counted.

`references/procedures.md` points at the new section by named anchor and stays the terse pointer it
is meant to be (its own test asserts it stays smaller than the canon it binds to).

## 4.0.0 — the scenario floor, and five answers the canon now states at its own points of use (AD-117)

Slice 4 wrote the layer's first real specs and came back with six questions the canon had left for
the next reader to rediscover. Five are answered here, IN `references/specs.md`, each at the point
where it is needed — and four of the five answers are a refusal to add a mechanism.

> ### ⚠ BREAKING — a spec written to the 3.3.0 canon can be invalid under this one
>
> `## Scenarios` gains a floor: at least one scenario line, with no empty-marker escape. A document
> the 3.3.0 canon and its reader both accepted now refuses as `scenarios-empty`. Same class as
> **3.0.0**, where deleting a vocabulary from the canon was already called MAJOR. The remedy is one
> line per scenario — `- S<N> <name> :: unbound` while no test pins it.

- **(1) No empty-marker escape on `## Scenarios`.** `*(empty)*` written there refuses as
  `scenario-line`; `unbound` already covers a scenario no test pins yet. An empty exclusion list is a
  claim, an empty scenario list is an absence. The refusal table gains the matching `scenarios-empty`
  row, in the reader's own order.
- **(2) A binding marker is an ORDINARY source line.** It counts toward the source-size practice like
  any other line, and a pinning file already at its cap raises its recorded ratchet to host one. No
  carve-out: the size judge counts bytes and must not learn spec vocabulary.
- **(3) There is NO sidecar binding form.** Retroactive coverage of a PUBLISHED package rides a
  release train, because the marker moves that package's subtree — a cost the family already pays
  deliberately, against a second place a binding could live.
- **(4) No `root` op verb.** The store root is the navigator, never an op target; it is judged as the
  listing parent of its declared child. The canon says so where containment is defined.
- **(5) The promoting event of a RETROACTIVE draft is PLAN APPROVAL.** `live` lands in the SAME slice
  that authors the draft, once every scenario is bound — otherwise a slice whose whole deliverable IS
  the specs has no later landing row, and the store's first contracts stay permanently provisional by
  the canon's own wording.
- `test/specs-canon.test.mjs` pins all five as prose assertions at their point of use, absorbs the
  new rule in the rules-table deep-equal, and gains two refuse fixtures — the empty section and the
  empty marker — each yielding exactly its one rule. The arm was red-proofed against the unchanged
  canon.


## 3.3.0 — the feature-spec canon: `references/specs.md`, the `Spec-first` lens bullet, specs as plan rows (AD-112)

- **`references/specs.md`** (NEW) — the canon of the feature-spec layer in the family's own
  vocabulary: where specs live and how the navigator counts them; the FROZEN schema (kinds,
  statuses and their forward-only transitions, the caps and the numeric fan-out / promotion
  thresholds, the slug pattern, the scenario-binding grammar, the module-root grammar, the
  Out-of-scope rule, the advisory unbound warning); the shape per kind; the 33-row refusal table
  the deployed reader enforces; lifecycle, per-scenario binding and atomic plan approval; the
  complete feature-vs-page precedence table; spec-driven feature-sliced architecture with ONE
  dependency rule and an honestly stated review-level enforcement altitude; spec vs ADR; the
  retroactive onboarding path; the scale budget. `test/specs-canon.test.mjs` pins this file against
  the reader's `SPEC_SCHEMA` — no second source of the numbers — reads the repo-only fixture corpus
  (81 files: every accept case clean, every refuse case exactly its one rule) and reads the two
  rendered templates clean.
- **`references/agent-rules-lens.md`** gains ONE bullet, `Spec-first`: a plan names its governing
  spec(s) — zero, one or many, one per touched slice — each one's Out of scope bounds that slice
  (no global union; a conflict is a spec revision BEFORE approval); a new feature's draft spec
  exists AT plan review, a contract change rides the plan as a proposed revision, and the revision
  lands with the code; page-only coverage governs as an adoption shim. The outgoing body is appended
  to the append-only prior store, so every unmodified deployment converges on the next kit touch.
- **`references/planning.md`** — Goal and boundary names the governing spec(s); a contract change
  is a ledger row present at review (`create` = draft spec, `modify` = revision; the landing row
  moves `draft -> live`, a removal row `live -> retired`). **`references/procedures.md`** —
  plan-authoring step 2 names the governing spec(s) and writes the `create` / `modify` spec rows so
  they exist at review; plan-execution step 3 lands the approved draft or revision WITH the code.
- `provides` stays `["plan"]`; the payload pins (tarball, installer) name the new file.

## 3.2.0 — the state table comes BEFORE the guard: enumerate by proof, never by exclusion (AD-111)

The canon already said a repeat finding in one subarea routes to SUBTRACTION rather than a fourth
patch. That rule fires LATE — by the time it triggers, the review has paid for every miss. This
release adds the early, structural trigger, learned from three consecutive review rounds that each
found one more unenumerated input state in a single function, every miss failing OPEN.

- **`references/agent-rules-lens.md`** gains one clause: where a decision's input has several
  independent state dimensions, write the table FIRST, admit the write with ONE conjunction of proven
  facts, funnel every other cell into a single refusal, and make the table the table-driven test. An
  exclusion list (`if (bad1) return; if (bad2) return;`) fails open on the first state nobody
  enumerated — and "unreadable" is a state, distinct from "absent". The clause also states plainly
  what a reviewer can and cannot do here: it judges the patch in front of it and can name only the
  NEXT missing state, one round at a time, so the enumeration is the author's job.
- The OUTGOING body is appended verbatim to **`references/agent-rules-lens-priors.md`** per the
  [[AD-041]] append-only contract, so every unmodified deployment still normalize-matches and
  converges on first touch, while a customized region stays preserved.

Engine-only content, but it ships with kit 7.2.0 and memory 4.5.4 because both carry the rendered
`agent_rules.md` template.

## 3.1.0 — a finding NAMES the invariant its fix enforces, and the acceptance criteria become a machine-readable list (AD-110)

A review round produces findings, and the canon never said which of them the phase owes. The two
ways of getting that wrong are silent and opposite: work the plan already requires gets deferred into
a queue row nobody reads, and work that was never in scope gets folded in until the round count is
the only thing that converges. `plan-execution` step 5 now carries the **finding-scope rule**.

- **`procedures.md` — the rule, in the plan-execution review step.** Every finding NAMES the
  invariant its fix would enforce, BEFORE the edit, in every round, and where that invariant already
  lives decides the arm. Already an acceptance criterion → **fold here**. It would have to be ADDED →
  the **narrow fix** for the found site ships now (red first) and ONLY the generalization is queued,
  as a row carrying five fields: the invariant, the origin `file:line`, the narrow fix, its proof,
  and a residual exposure declared NOT live. No correct narrow fix → **blocking**: the phase does not
  close, and it is never queued.
- **Two round bars ride along, declared before each round.** A finding counts only if it changes a
  WRITE/REMOVE decision or is a false statement in shipped text; a repeat finding in one subarea
  routes to SUBTRACTION, not a fourth patch.
- **Plan-execution scope only.** Plan-authoring settles boundaries and has no shipped behaviour to
  call a live defect in, so it carries none of the three — pinned in both directions, so neither a
  silent deletion nor a scope-creeping copy survives with tests green.
- **`planning.md` — the acceptance criteria ARE the `- ` bullets under `## Verification`, and they
  are the whole list.** Nothing outside a bullet is one, and a claim matches WITHIN ONE bullet,
  because bullets are reordered, split and deleted independently. A criterion needing two bullets is
  two criteria. A Verification written as prose declares NO criteria and every finding against that
  plan is a new invariant — the closed list fails closed.
- **The agent-rules lens gains the rule as one bullet, and that bullet carries its SCOPE.** The lens
  intro applies every bullet to plan-AUTHORING as well, so an unqualified bullet would have
  contradicted the canon it is rendered from — it opens `Finding scope (plan-execution)` and says
  plan-review carries none of it. The outgoing body is appended to the append-only prior store, so
  every deployed `agent_rules.md` still carrying the previous canonical body converges on first
  touch.

Engine-only release: no migration, no structural change to a deployed `docs/ai/`, and the
deployment-lineage stamp does not move. One thing in a deployment DOES change, stamp-independently —
the `agent_rules.md` lens region itself, which the kit's `lens-region` reconcile refreshes on its
next touch for any deployment still carrying a known canonical body; a customized region is preserved
verbatim and flagged. The checker the rule names ships in **agent-workflow-kit 7.1.0**
(`fold-scope`).

## 3.0.0 — the plan canon becomes a capped index: a module ledger whose rows ARE the steps (AD-104)

A plan is an **index plus constraints**, never a transcript. The executor reads the repository; the
plan says which files to open, what each may become, and how the result is checked. The canon used
to say what a plan CONTAINS and never what it may COST — the last plan written to the old shape ran
690 lines, most of it free prose under `## Approach`, a section with a budget of nothing and no
check on its content.

> ### ⚠ BREAKING — a plan written to any 2.x canon is invalid, and a shipped tool now refuses it
>
> The skeleton is LITERAL and tooling extracts by exact match: the title line `# Plan: <title>`,
> then five `## ` headings — `Goal and boundary`, `Module ledger`, `Verification`, `Phase: Cleanup`,
> `Next steps`. `## Approach` and `## Decisions (locked)` are gone, and the
> Plan → Phase → Step → Substep vocabulary with them. Kit **6.0.0**'s `grounding --plan` requires the
> three canon sections and refuses a MISSING one by name — a plan that exited 0 under every 2.x
> canon now exits 1. That refusal IS the migration signal, and it is why this is a MAJOR: the same
> class as **2.0.0**, where deleting a vocabulary from the canon was already called BREAKING.
> A leftover `## Approach` is not itself the trigger: a section the canon does not name is simply
> never sliced. A settled decision is no longer a section either — it becomes a boundary or non-goal
> in *Goal and boundary*, or a check in *Verification*.
>
> **Migration.** Rewrite the plan to the skeleton above: the old `## Approach` prose becomes a
> `## Goal and boundary` (observable outcome, preserved behaviour, explicit non-goals) plus a
> `## Module ledger` (one row per path, ending in the `total: <before> → <after> lines` budget); its
> Steps become ledger rows. Nothing in a deployed project's `docs/ai/` moves — the deployment-lineage
> stamp is unchanged and no migration file is needed.

- **`planning.md` 152 → 114 lines.** The whole plan file is capped at **100 lines AND 8000 bytes** —
  both, because a line cap alone is paid off with longer lines. Reserves: Goal and boundary 10,
  Module ledger 60, Verification 20, Cleanup plus Next steps 10. A plan that does not fit is not
  under-described: either the TASK splits along independently verifiable boundaries, or it is a sweep.
- **The ledger rows ARE the steps**, so the Plan → Phase → Step → Substep numbering is DELETED. One
  row per path, at most 200 bytes, six fields: `<check-id> | create|modify|delete | <path> |
  <responsibility> | <max lines | n/a> | <anchor>`. Rows execute top to bottom, each is one logical
  commit, and a row may anchor only on a path above it or on existing code. The only surviving phases
  are session boundaries and Cleanup. A `create` row's responsibility names the **exported surface**
  — the one interface contract a plan owes its executor, because it is not in the checkout to derive.
- **A wide mechanical change is ONE row** — a glob path, the invariant every site must satisfy, an
  asserted count. Splitting a sweep into per-file rows costs more prose than the sweep and breaks
  the intermediate states.
- **The budget that decides is the TOTAL.** The ledger ends with `total: <before> → <after> lines`.
  Five files under a 400-line cap can each be legal while the change doubles the codebase. Growth
  takes a stated reason on that line; a refactor that claims to reduce anything and grows is refused
  at plan time.
- **Review asks what to cut, not what is missing.** *What gets cut* deletes any line for which both
  answers are yes — can a zero-context executor still pick the right files without it, and can
  verification still catch a wrong result without it. A line may be ADDED only by naming the specific
  wrong execution it prevents AND deleting at least as many lower-value lines.
- **`procedures.md` 137 → 87 lines, 10427 → 5768 bytes** — back under `planning.md` (5977), as its
  own long-standing assertion requires. Every restated planning rule became a pointer, and the
  pointers name planning sections **by heading**: `planning.md` has no numbered sections, so the old
  `§4/§6/§7/§8/§9` references pointed at moved or deleted text. `procedures-canon.test.mjs` now
  checks that every named anchor is a live `## ` heading and that no `planning.md §N` pointer
  survives.
- `orchestration.md`'s convergence-bar pointer, the agent-rules **lens fragment** (its two per-Step
  clauses are now per-row, the outgoing body appended verbatim to `agent-rules-lens-priors.md` per
  the AD-041 append-only contract), the methodology **slot** blurb, and the SKILL/README/`package.json`
  descriptions all drop the retired vocabulary.
- Unchanged and still binding: right altitude and fold-by-code (AD-027/AD-029), checked-vs-unchecked
  syntax — *Un-run syntax never ships in prose* (AD-036), heavy review at the diff, and the mandatory
  `## Phase: Cleanup`.

## 2.1.0 — the plan names the layout it is about to create (AD-091)

The authoring canon now asks for the layout while the plan is still text: every Step that creates a
file names that file and the single responsibility it carries — and where the project declares a
source-size cap, the planned layout fits it.

- **`procedures.md` plan-authoring, Draft (step 2)** — every Step that CREATES a file names that file
  and the single responsibility it carries, and **where the project declares a source-size cap**, the
  planned layout fits it. The conditional is canon, not decoration: a project that declares no
  practice must never be handed an invented limit.
- **`planning.md` §8 self-review checklist** — the matching line, so the draft is re-checked against
  it before the plan is finalized. The line carries the canon's own rationale for asking at plan
  time: "a gate that refuses an oversized file after it is written only pays for a rewrite".
- The rung lives in **plan-authoring only** — plan-execution grows no rival copy of it. Both canon
  pins are enforced by the existing canon suites, including the conditional form.

## 2.0.0 — strip-the-kit: the planning canon teaches the computed loop (AD-059)

> ### ⚠ BREAKING — the §9 "Computed instrument" canon is rewritten
>
> The review-ledger/fold-completeness vocabulary is gone from the methodology. The loop the canon
> now teaches: red-proof BEFORE a fix (`core-evidence red-proof`) · explicit per-backend degrade
> records · stage → reviews on the STAGED tree → `run-gates --final` (the ONE receipt) →
> `commit-guard --check` at the commit boundary — **no ledger records it**; the round
> tally/classification discipline stays dialogue-level.

- `planning.md` §9 rewritten to the D3 loop; `procedures.md` step 5 mirrors it; the
  `orchestration.md` writer-economy clause reworded (the ledger-triad example died with the
  machinery).
- The agent-rules LENS reworded in its canonical home; the OUTGOING pre-strip body is appended to
  `agent-rules-lens-priors.md` verbatim (the AD-041 vintage contract — priors are append-only
  history).

## 1.17.0 — Prompt-economy canon gains a writer-batch clause + two sandbox-lane sentences (REPORT-FACTS train D5/D6, AD-054)

A **feature** release (ships with kit 1.47.0 / memory 2.3.0 / bridges 2.7.0+2.6.0). The cost-lanes
canon (`references/orchestration.md` §5) and the agent-rules lens gain:
- **Writer economy** — a stage's repeated WRITER commands batch into ONE invocation (the review-ledger
  triad rides one batched write, other stage writers combine via one launcher per stage); never one
  writer call at a time. Rendered on all three prompt-economy surfaces (orchestration §5, the lens
  fragment, the kit cost-lanes advisor), the lens re-rendered into both templates, and the outgoing
  lens body appended to the append-only prior store.
- **Sandbox lanes** — two sentences under the sandbox-lanes block: (i) a **pre-dispatch host-diff**
  (before the first dispatch of each bridge, diff its manifest `networkHosts` against the live sandbox
  allow-list — a missing host is surfaced to the maintainer, never fired into a known prompt); (ii)
  **nested-sandbox honesty** (a backend CLI shipping its own OS sandbox cannot run nested inside a
  harness sandbox — route it outside on the OBSERVED failure, never a preemptive blanket).

## 1.16.0 — Prompt-economy canon: the cost lanes learn autonomy-preserving dispatch (REC-UX-REWORK D7, AD-053)

A **feature** release (ships with kit 1.46.0 / memory 2.2.0). The cost-lanes canon
(`references/orchestration.md` §5) gains the **prompt-economy clause**: (a) read-only fan-out
(research / sweeps / extraction) runs ONLY on restricted-tool vehicles — a full-tool subagent for
read-only work is a forbidden lane downgrade (an invisible prompt-flood plus blast radius, not just
tokens), and a subagent is never instructed to shell out for facts obtainable read-only; (b) the
orchestrator's own shell form is ONE plain pipeline per call (a `;`/`&&` chain or env-prefixed
invocation never matches a prefix allow rule); (c) a fan-out LAUNCHER that gates per call yields to
the agent-spawn lane — **capability-gated**: without restricted-tool vehicles (a host offering only
full-tool agents included), read-only research stays in the orchestrator's own context, never a
vehicle mandate a host cannot satisfy.
The quality/speed guard rides in canon (the clause narrows TOOLS for read-only work only —
judgment, code, synthesis stay at the frontier lane) with the honest limit stated (no deterministic
gate classifies a dispatch — enforcement is canon at the point of use + placed vehicles + the retro
loop). The `agent-rules-lens.md` cost-lanes line carries the same clause (the outgoing body is
appended to the append-only prior store, so unmodified in-the-wild deployments converge on first
touch); one distinctive token per invariant is drift-guarded on all three surfaces (canon · the kit
advisor render · the lens).

## 1.15.0 — Canon autonomy prose + the sandbox cost-lane (AD-044 Plan 4)

A **feature** release (ships with kit 1.45.0 / memory 2.1.0). This publish delivers the Plan-3
`autonomy-slot.md` fragment to the install base — the third AGENTS.md `workflow:autonomy` slot
finally fills everywhere, so the kit's `ENGINE_FRAGMENT_CAVEATS` soft-skip residual retires on
refresh. Canon additions, appended without renumbering: orchestration.md trailing **§7
Checkpoint-bounded autonomy** (sandbox-as-floor, red-lines always-ask, informational for delegated
backends — enforcement stays the OS sandbox + the orchestrator); planning.md trailing **§10**
(autonomy at plan/execution checkpoints); procedures.md gains the read-at-start clause beside its
preamble. orchestration.md §5 gains the sandbox cost-lane token (sandbox-safe L0 surfaces ·
genuinely-unsandboxed bridge wrappers · command-shape-dependent npm-cache commands; move only the
failing command out of the sandbox, batch consecutive unsandboxed calls) — parity-pinned on both
the engine and kit sides.

## 1.14.1 — npm 12 tarball-guard compat + the lineage-head preamble correction

A **patch** release (no canon content change; co-released with memory 2.0.0 + kit 1.42.0 — the
one-file-per-ADR store, AD-051). Two housekeeping fixes: the monorepo tarball-guard test now
accepts both `npm pack --json` output shapes (an array on npm ≤11, an object keyed by package name
on npm ≥12 — environment compat, assertions unchanged), and this changelog's standing preamble
tracks the deployment-lineage head bumped by the co-released memory MAJOR (`1.3.0` → `2.0.0`; the
head lives in the family's shared stamps, not in this package's version).

## 1.14.0 — The review canon names its computed instrument, activity-aware (AD-046)

A **feature** release (canon content + guards; installer unchanged; deployment-lineage head stays
`1.3.0` — no migration). The kit's review-round ledger (AD-045 / AD-046) is now NAMED by the canon,
at the right activity scope:

- **`references/procedures.md`** — the plan-**execution** review step names the ledger (record ·
  `--status` · `--check` as the loop's gate; the exit contract stays in the tool's own header —
  point, don't restate); the review steps of BOTH activities gain the triage classification
  vocabulary (`fixable-bug / inherent-layer-residual / escalate`; a minor never forces triage);
  plan-**authoring** carries NO tool pointer — the ledger is plan-execution-scoped.
- **`references/planning.md` §9** — a new **"Computed instrument (plan-execution)"** paragraph: the
  stop decision is READ from the ledger, never remembered; stated neutrally that the same per-round
  tally + classification discipline governs plan-authoring review.
- **Drift-guards in BOTH directions** — `test/procedures-canon.test.mjs` pins the pointer INSIDE the
  plan-execution review step (a step extractor, not a whole-section match) and its ABSENCE from
  plan-authoring; `test/planning-canon.test.mjs` pins §9's ledger naming + the exact scope phrase.
  Lens files untouched (the 22 discipline tokens unchanged).

## 1.13.0 — The agent-rules lens gets its ONE canonical home here (slot-render, AD-041)

A **feature** release (canon content + its guard; installer unchanged; deployment-lineage head
stays `1.3.0` — no migration). The planning/review/process-fidelity lens block that used to be
hand-mirrored across the family's `agent_rules.md` templates now lives HERE, once:

- **`references/agent-rules-lens.md`** — the canonical lens block (number-neutral `### 2.x.`
  heading). Its intro now carries the provenance clause (rendered from the canon; refreshed on
  upgrade; a custom edit is preserved verbatim, but flagged). The family kit renders this into a
  deployed `docs/ai/agent_rules.md` region and refreshes it on bootstrap/upgrade.
- **`references/agent-rules-lens-priors.md`** — the **append-only store** of every lens body a
  previous release shipped (all 4 historical vintages harvested from the template git history,
  including the outgoing pre-1.13.0 body). The frozen delimiter format is documented in-file.
  A future canon wording change edits the fragment AND appends the outgoing body — both files
  in THIS package, so it ships as an **engine-only release** (the AD-041 measurement clause).
- **`test/lens-fragment.test.mjs`** — canon-presence guard: the 22 discipline tokens (the single
  token list going forward), heading shape, path-neutrality, priors shape + the computed
  pre-1.13.0 membership, injected non-vacuity; CRLF-tolerant reads.
- `SKILL.md` / `README.md` payload lists name the two new files (slot-fragment counts went
  count-free). Tarball 12 → 14 files, pinned by `package-content.test.mjs`.

## 1.12.0 — Plans carry a home for review-settled decisions (§7 optional `## Decisions (locked)`)

A **feature** release (canon text + its tests; installer unchanged; deployment-lineage head stays
`1.3.0` — no migration). Decisions a plan's review loop SETTLED (fixtures, contracts, boundary
clauses) now have a canonical, machine-extractable home:

- **`references/planning.md` §7** — the plan-document structure gains one optional row after
  `## Approach`: `## Decisions (locked) ← optional: settled, binding decisions the executor must
  not re-litigate`. The heading string is load-bearing: the kit's grounded-review facts assembler
  (`grounding.mjs`, AD-038) extracts the section by exact-heading match.
- **`references/planning.md` §8** — one checklist bullet: decisions the review loop settled live
  under the optional `## Decisions (locked)` heading — binding for the executor, never re-litigated
  at Execute.
- **`test/planning-canon.test.mjs`** — pins the exact §7 row (heading + optional + executor-binding
  wording, positioned after `## Approach`) and the §8 mention.

## 1.11.0 — Plans carry only checked syntax (the §9 checked-vs-unchecked boundary)

A **feature** release (canon text + its tests; installer unchanged). The §9 "No code-mechanics in
the plan" rule now names a hard discriminator for what syntax plan prose may carry:

- **`references/planning.md` §9 (B5)** — **checked syntax**: a Step's exact paths + commands stay
  REQUIRED (§7/§8) and count as checked because the plan's own Verification runs them against an
  explicit expected outcome or gate — merely running without asserting checks nothing; the only
  other syntax a plan may carry is a literal fixture/schema fragment a named test copies or
  validates. **Un-run, logic-bearing syntax** — control-flow, a regex, a glob, a grammar, an
  algorithm body, a mini-DSL, anything that transforms data or evaluates a condition — never lives
  in plan prose, however plausible or shell-verified it looks ("I ran it in my shell" is not a
  checker): a fold or draft that wants one writes the red→green test-as-spec at Execute instead.
- **`references/procedures.md` plan-authoring step 5** — the terse mirror of the same boundary at
  the point of use (the kit advisor prints this section verbatim).
- **Lockstep tests** — `planning-canon.test.mjs` (§9 it-block) and `procedures-canon.test.mjs`
  (Set-1) pin the two new tokens `checked syntax` + `logic-bearing`; non-vacuity proven by an
  injected red→green in both guards.

## 1.10.0 — Cost-lane vocabulary in the orchestration canon (§5)

A **feature** release (canon text + its tests; installer unchanged). Work now has named **cost
lanes**, and the canon states who runs what:

- **`orchestration.md` §5 defines the lanes** — **L0** deterministic script · **L1** cheap
  subagent (small model, low effort, read-only tools) · **L2** subscription bridge · **L3**
  frontier — plus the two routing rules: route every step to the **cheapest adequate executor**,
  and **a step with no named guardrail does not move down** a lane. The **red lines never move
  down**: council review models · real code · ADR/plan/handover/changelog-entry wording ·
  persuasive copy · go/no-go · the maintainer approval asks. Asymmetric pairing (cheap drafts,
  a deterministic tool or the frontier verifies) and the incident-repair default (salvage
  recorded state first, never frontier re-derivation) are canon now.
- **Lockstep tests** — `test/orchestration-canon.test.mjs` pins the four lane tokens, both
  routing rules, the red-line list, and that §5 stays generic (the L0 examples name the family's
  own surfaces — the gate runner over `docs/ai/gates.json`, the rotation checks — never a
  project's publish mechanics); `test/procedures-canon.test.mjs` pins the same canon tokens the
  composition root's advisor paraphrases, so the two cannot silently drift apart.

## 1.9.0 — Honest installer messaging: the verb states what was observed, the note states facts

A **feature** release (installer output contract only; the canon text is unchanged). `bin/install.mjs`
no longer claims "updated the canon to vX" on every run and no longer accuses the npx cache on a
same-version re-run:

- **The final verb is keyed on the OBSERVED version comparison**, never on mere presence: fresh or
  legacy/unstamped → `installed` (no transition claim when the prior version is unknowable); older →
  `updated the canon to vX`; same → `refreshed the already-current canon`; newer → `downgraded the
  canon to vX` (reachable only under the explicit `--allow-downgrade`).
- **The same-version note states observable facts only** — the copy still ran (a re-run repairs
  locally modified or deleted files) — plus a CONDITIONAL hint: *if you expected a newer version*,
  invoke the `@latest` tag explicitly. The "npx likely served a cached build" accusation is gone
  (not observable without a network check).
- The never-downgrade gate, its refusal wording, and the read-before-write ordering are untouched.

## 1.8.0 — Mechanize the §9 review-loop discipline (round cap · crossover · finding-origin)

A **feature** release. The methodology canon institutionalizes the review-loop economics so the round
cap, the crossover stop, and the finding-origin discipline stop being deletable prose:

- **`planning.md` §9** gains a *Fold minimally — a prose plan has no checker* bullet (a self-consistency
  read; fold minimally in ONE place), and the *Heavy review at the diff* bullet now names
  **backend divergence** as the crossover and routes an all-mechanics/CI or prose-only artifact to a
  **thin plan + diff-review**.
- **`orchestration.md` §4/§5** adds the **backend-divergence stop-signal**, reconciled with recipe
  fidelity: divergence bounds the *rounds*, never drops a ready backend within one.
- **`procedures.md`** requires a per-round emission **{round N · finding-origin tally · per-backend
  verdict}** at the loop point of *both* activities.

Guarded non-vacuously: `planning-`/`procedures-`/`orchestration-canon` gain region-scoped tokens; the
kit's `lens-mirror` registers the five review-loop tokens (Set-1) + the M6 `finding-origin` token (Set-2).
Deployment-lineage head stays `1.3.0` (no `docs/ai` migration).

## 1.7.0 — Harden the planning canon: process-fidelity + regression-free editing

A **feature** release. The methodology canon gains **seven invariants** that close recurring
process-fidelity slips and fold-induced churn — each pinned in its natural home and guarded by the engine
canon tests (+ the kit's extended cross-package `lens-mirror.test.mjs`):

- **`references/planning.md` §6 — *ExitPlanMode ≠ execute*.** A harness "approved — start coding" prompt
  authorizes the PLAN only; "continue in-session" is a DELIBERATE transition into `plan-execution` after
  the plan + cold-start prompt exist, never an implicit slide (disambiguates §6 vs the Definition of Done).
- **`references/planning.md` §9 — regression-free editing + the convergence bar.** *No code-mechanics in
  the plan*, *test-as-spec* (fold a code-touching finding into a red→green test, not prose),
  *characterize-first* (pin uncovered behavior before editing), *heavy review at the diff*, and a CLEAN
  loop defined as **0 blockers + 0 majors from every named backend** (folding ≠ convergence).
- **`references/orchestration.md` §4/§5 — *recipe fidelity*.** Council runs every ready backend **every
  round**; quietly dropping a ready backend is a forbidden silent downgrade (the converse of the
  unavailable-backend degrade), and the §5 quota guard is explicitly not a licence to drop one.
- **`references/procedures.md`** — terse pointers weave all of the above into both activity steps.

The deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change, no migration); the npm
package version is a separate axis.

## 1.6.0 — Loosen the agy Issue-001 caveat (grounded review is sound)

A **feature** release. `references/orchestration.md` §5 reframes the `agy` health advisory: the grounded
`agy-review` contract removes agy's stale-model / partial-diff **false positives**, so `agy` is a **sound**
second opinion now — no longer something to merely avoid. The real **service-stall** caveat (Issue-001) is
kept — it is a separate risk that grounding does not remove — as is the codex-before-agy tie-break for
large / latency-sensitive substantive reviews and the `--add-dir` escalation path. The deployment-lineage
head stays **`1.3.0`** (no `docs/ai` structural change).

## 1.5.0 — Right-altitude & code-grounded folds in the canon

A **feature** release. The planning canon (`references/planning.md`, read **live** by the composition
root) gains a `## 9. Right-altitude & code-grounded folds` section + a §8 self-review bullet; the
activity-procedures canon (`references/procedures.md`) weaves a terse §9 review-lens pointer into the
rendered Self-review steps of **both** activities (binding to §9, not restating it). Two guards pin the
disciplines: a new `test/planning-canon.test.mjs` and an extended `test/procedures-canon.test.mjs`. The
deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change); the npm package version is a
separate axis.

- **Right altitude.** A plan pins intent + architecture + invariants + acceptance criteria; fine
  code-mechanics are resolved at Execute, not spelled out in prose.
- **Fold by code, not prose.** Before folding a code-touching finding, read the cited `file:line` and cite it.
- **Convergence heuristic.** A stable architecture + recurring code-mechanism findings ⇒ raise the
  altitude or hand the mechanics to Execute.
- The procedures lens stays a terse pointer (the terseness invariant holds: `procedures.md` < `planning.md`).

## 1.4.0 — Durable session contracts in the canon: read-at-start, Definition of Done, communication

A **feature** release. The activity-procedures canon (`references/procedures.md`, read **live** by the
composition root) gains three durable-session contracts, and the two bounded slot fragments gain the
matching clauses so the composition root's canonical-refresh can push them to existing deployments:

- **Read-at-start.** The canon tells the agent to read the project's standing recipe preference in
  `docs/ai/orchestration.json` at the start of a planning/execution session (set it with the `set-recipe`
  writer) — no re-asking what is already configured.
- **plan-authoring Definition of Done.** A planning session must produce a self-contained plan **and** a
  cold-start execution prompt for the next session — both **without the user asking**.
- **Communication contract.** User-facing messages deliver the artifact **inline** (never a bare "see
  §X" as a substitute), lead with the result, with a large-artifact carve-out.
- **Slot fragments.** `orchestration-slot.md` gains the read-at-start clause (points at `set-recipe`);
  `methodology-slot.md` gains the communication clause. Both stay one bounded content line, under the
  deployed-`AGENTS.md` cap.

Generic as ever — no project release-publishing bake-in. The deployment-lineage head stays **`1.3.0`**
(stamp-independent reconciles reach the base; the engine **package** version is a separate axis).

## 1.3.0 — Activity procedures: named, recipe-aware playbooks

The engine now also owns the **activity-procedures** canon — *how to perform* a named workflow
activity, as ordered steps with **typed recipe slots** that bind to the orchestration recipes (Solo /
Reviewed / Council / Delegated). Two v1 activities: **`plan-authoring`** (slot: `review`) and
**`plan-execution`** (slots: `execute`, `review`). The canon composes with `planning.md` (it binds to
the §7 structure, §8 self-review, and §4 Cleanup without restating them) and stays **generic** — it
bakes in no single project's stages, deferring any project-declared release/publishing to that
project's `workflow:methodology` slot. The kit reads this canon **live** and surfaces a read-only
`/agent-workflow-kit procedures <activity>` that renders the steps + the resolved effective recipe per
slot (from `docs/ai/orchestration.json` + backend readiness).

### Added
- **`references/procedures.md`** — the canonical activity-procedures canon: `plan-authoring` +
  `plan-execution` as `## <activity>` sections, each opening with a machine-parseable `Slots:` line
  (the only line the kit parses, drift-guarded against its activity table). It carries the
  load-bearing "Delegated → dispatch execution first" rule and restates the commit contract as a
  commit-BOUNDARY rule (when an activity has a commit boundary the orchestrator owns that commit; a
  backend never commits — `plan-authoring` ends at approval with no commit, `plan-execution` commits
  per Step).

The deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change; no migration file). The
npm package version is a separate axis.

## 1.2.0 — Orchestration recipes: a named vocabulary for composing the bridges

The engine now also owns the **orchestration-recipe** canon — the named patterns an agent uses to
compose the optional execution-backends (the `codex` / `agy` bridges) into `plan → execute → review`.
Four recipes, built over the bridges' role vocabulary: **Solo** (no backend — the floor), **Reviewed**
(one backend reviews), **Council** (both review, you synthesize), **Delegated** (a backend executes a
bounded sub-task). The orchestrator always owns the decisions and the single commit; a backend is
advisory or delegated, never autonomous. The kit reads this canon **live** and surfaces a read-only
`/agent-workflow-kit recipes` advisor that plans a recipe for the current environment.

### Added
- **`references/orchestration.md`** — the canonical narrative: the four recipes over the role
  vocabulary, the when/why decision guidance, the graceful-degradation lattice (Council → Reviewed →
  Solo; Delegated → Solo, always with a stated reason), and the quota/health guard.
- **`references/orchestration-slot.md`** — the bounded **one-line** fragment the composition root
  injects into a deployed `AGENTS.md` (between the `workflow:orchestration` markers). It names the four
  recipes and routes to `/agent-workflow-kit recipes` — never to this engine-internal reference.

The deployment-lineage head stays **`1.3.0`** (no `docs/ai` structural change; no migration file). The
npm package version is a separate axis.

## 1.1.0 — Live-read ready: never-downgrade gate + installer hardening

The kit now reads this canon **live from the installed engine** and has retired its bundled mirror
(see the kit's 1.11.0 / **AD-016**). This release hardens the engine's own installer to match — so an
engine placed by `npx … kit init` (or by hand) is safe to refresh.

### Added
- **Never-downgrade gate** (cloned from the kit, AD-012): a bare `npx … init` that npx serves from an
  **older cached build** can no longer overwrite a **newer** installed canon — `init` compares the
  on-disk version (no network) and refuses loudly unless you pass `--allow-downgrade`. A same-version
  re-run prints a cache hint and points at `@latest`. An existing but **unreadable** `SKILL.md` fails
  closed (the gate is never silently bypassed).

### Fixed
- Containment check now accepts a legitimately-contained child literally named `..foo` (it wrongly
  rejected anything starting with `..` before); `tildify` collapses only a **leading** `$HOME`, never
  a mid-path occurrence (**Issue-004**, fixed in lockstep with the memory installer).

### Changed
- The installer is importable without side effects (the `isDirectRun` guard) and exports its
  path/format helpers for in-process tests. The installer's own bare `npx … init` strings now use
  `@latest`.

## 1.0.0

First publish. The canonical home of the `agent-workflow` planning methodology is now an
installable, `available:true` npm package — no longer a declared, content-only stub.

### Added
- Standalone npm package + `bin/install.mjs` installer targeting
  `~/.claude/skills/agent-workflow-engine` (`AGENT_WORKFLOW_ENGINE_DIR`), with a
  symlink-traversal guard — the installer never writes *through* a destination symlink
  (root / intermediate / leaf), and never copies the npm wrapper into the skill dir.
- `capability.json` flipped to `available:true` with `detect.installed` +
  `install.npm` (`@sabaiway/agent-workflow-engine`). It still only `provides: ["plan"]`
  (the methodology text) with no callable command — it mutates nothing.

### Notes
- The canon itself — `references/planning.md` (the full methodology) and
  `references/methodology-slot.md` (the bounded slot fragment) — is unchanged; this release
  packages it for npm.
- The composition root (`agent-workflow-kit`) still consumes a **byte-identical,
  drift-guarded mirror** of this canon bundled inside the kit. The live `kit → engine` read
  and retiring that mirror land in the next slice.
- The deployment-lineage head stays **`1.3.0`** — packaging the engine changes only the npm
  axis, not any deployed project's `docs/ai` structure.
