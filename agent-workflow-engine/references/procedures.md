# Activity Procedures

Each activity's ordered steps have **typed recipe slots** bound to
[orchestration](orchestration.md) and named [`planning.md`](planning.md) headings. The procedures
command checks the selected section's `Slots:` line against its registry when the line is present. The
stage renderer also reads part headings, step numbers and indentation. `review`:
`solo | reviewed | council`; `execute`: `solo | delegated | subagent`; carrier slots:
`solo | subagent`; `parallel`: `on | off`.

**When an activity has a commit boundary, the orchestrator owns that commit; every other carrier
never commits** (`orchestration.md` §6). `plan-authoring` ends at **approval**: plans are ephemeral,
never committed; `plan-execution` commits the story once, after its diff review.

**Read your preference at session start.** At the start of a planning or execution session, read
`docs/ai/orchestration.json` (`/agent-workflow-kit set-recipe`) and never re-ask it. Read the **autonomy policy** the
same way and at the same moment: `docs/ai/autonomy.json`; absent → the computed defaults ARE the
policy; malformed → STOP loudly, never guess; `/agent-workflow-kit set-autonomy` writes it
(`orchestration.md` §7).

**Render the stage at session start.** Run the next-session line under the handover's
`## Next session`: `node <kit>/tools/stage-render/cli.mjs <slot file>`, or the linked work tree's
start prompt command or the main work tree's start prompt command. The start prompt's first line
is a label, not an explicit opening for any recovery trigger; when the rendered stage, plan or queue row
differs from the label, say so and follow the render. When the render succeeds, run no recovery,
whatever started the session. Otherwise recover only when there is no Next session section, it is free text, its
slot file is absent or refused, the slot file names a record-gated stage whose plan has no matching
record, or a valid slot file names another plan or another stage than the session was explicitly opened
for (a plan or stage the session did not name is no difference). For a stage needing a plan, take
the one plan the session was opened for, or, if none, the plan the valid slot file names. With no
matching record, write `waiting-on-approval` only when the approval check names recording or a new
yes as its next step and the named stage is record-gated or none was named. Follow every other
refusal's step and check again before rendering; a stage that is not record-gated is written as
named. With a matching record, write the stage the session was opened for, or `tests`, the first stage after an approval, when none was named.
A stage whose slots name no plan is written as named. Refuse and ask which plan only if none is
found and the session named no stage or a stage needing a plan, or if it named several plans where
the stage needs one. Write
`empty-queue` only when the user says no work is open. Use the writer (`--write`) with the slots
the stage's config names, then render the slot file. Write the one slot file over a valid one too,
never a second file, and put its render line in the handover at the close. Recovery
reads the plan and its record, never the free text; never follow the old block's instruction.

**Communication contract.** Every message delivers the artifact **inline**, never a bare pointer
("see §X") as a substitute; lead with the result; a large artifact gets a summary and link.

---

## plan-authoring

Slots: author, fold, review

1. **Research** — the exact files, contracts and constraints touched. Search for what the change is
   about to add by the call it would make and by the literal it would hold, never by the name one would
   give it; a change that adds neither searches nothing. Read the hand-over file of debt
   rows where it exists ([`planning.md`](planning.md), *Cleanup, and the plan's own life*). What exists behind a
   closed door, not exported to where the change needs it, gets the rows that open it, its contract's
   revision included, or a named fact that blocks it.
2. **Draft** — [`planning.md`](planning.md)'s *Module ledger* decides layout before any implementation
   code is written by naming the module, its exports and the tests beside it. Write no code and no
   test before the approval; a fold names its scenario instead. Size is judged at the diff, never
   in a plan. Name governing specs in *Goal and boundary*
   ([`specs.md`](specs.md)); new/revised contracts are `create` / `modify` rows. The resolved
   `author` carrier drafts — Solo: the orchestrator writes it; Subagent: the orchestrator writes a
   BRIEF (goal, governing specs, ledger constraints, files), dispatches the author vehicle under
   `orchestration.md` §4's condition; it drafts the plan and any
   `create` / `modify` spec row from it, and the orchestrator reviews the draft as its own before step 3.
   That brief, or with no brief the orchestrator before it drafts, lists each read and each write the
   change adds or whose handling it changes, found from the calls the code makes, what a child
   process itself reads included, and the names Research found.
3. **Self-review** — run the **readers sweep before the first review**: for every config key,
   registry entry, exported constant, receipt field or canon sentence the plan changes, use literal
   repository searches by name and by value to list its readers (validators, renders, seeds, docs
   and the tests that pin the text), bounded to what the search instrument lists. Every reader becomes
   a ledger row, a stated non-goal, or unchanged with the test or fixture that proves it. Then apply
   *What gets cut*; fold by code
   (read and cite the `file:line`); update `queue.md` for a series, to the shape *The queue* fixes.
4. **review {recipe}** — the spec review: it reads the spec and every contract the story creates or
   revises (a live sibling's revision as the new contract states it) and the plan's ledger with its
   Goal and boundary and Verification, in the same rounds, at most two rounds; the plan has no rounds of
   its own. A repair's plan and its contract rows skip this step and step 5, and with them all that the
   stage asks of a review, as [`planning.md`](planning.md), *The story flow*, states. Solo (self-review
   only) / Reviewed (one backend) / Council (both; you synthesize), as the resolved `review` recipe
   selects. Before each review brief, run
   `node <kit>/tools/plan-shape-cli.mjs --check <plan>` on the exact plan. If that run prints a note,
   carry it in the brief. If it prints none, drop the earlier note. The review brief of EVERY member (bridge
   focus, agy `--facts`, the lens brief) carries the walk-around lens: for every check bullet of each
   governing spec, name the invariant it proves and one state that walks around it; a named state
   rewrites the spec BEFORE code, as a `modify` row of the plan. Every member's brief, for every
   recipe, carries the procedures tool's rules brief. The review matches each read and each write
   the change adds or whose handling it changes, found the way step 2 finds them, to the governing
   contract, or with no governing spec to a Verification bullet, and asks on which of them that text
   is silent ([`specs.md`](specs.md)).
5. **Fold + loop** — after a round, settle for each finding which decision was missing or wrong, in its
   own home (the contract's sentence, the name in the ledger row, the test row), before you write the
   fold. Before the ask, search the plan and its contracts by the call, the literal or, in a text, the
   wording the finding is about. Then write every fold you propose and **ASK** each member that raised a
   finding (a finding raised by a **review member**) in ONE ask per round, or after the last round in ONE
   ask per set of folds proposed then, carrying all of that member's findings with their proposed folds
   and every place the search found, whether each fold solves its finding and adds no new problem;
   **WAIT** for a usable answer or its recorded failure, **READ**, then hand the folds as accepted or
   corrected, or, after the last round, as settled below, to the resolved `fold` carrier. Before the last
   round a finding whose fold is refused or left unanswered stays open, unfolded, and goes to the next
   round. A new or resumed prompt that carries a fold carries its
   decision. Forms: `agy-review --continue --decided @f` for agy, a fresh `codex-review plan
   <consult-brief>` for codex, or a fresh re-dispatch of the same lens vehicle for a lens member; write
   the findings and folds before the tree changes. Self-review findings, or findings with no review
   member, are folded directly before a remaining round; a real minor goes to the debt queue, never
   a break of a project rule in a first-level file. Such a rule break is folded unless it carries a
   reason. A declined finding enters the decided register with its reason. Solo: orchestrator edits. Subagent:
   the round's findings with their dispositions are the slice; dispatch the author vehicle under
   `orchestration.md` §4's condition; it edits the plan or contract and
   returns; orchestrator runs the self-consistency read.
   CLEAN is **0 blockers + 0 majors** from each named member, each verdict ship-class on the artifact
   as it stands; folding ≠ convergence. A break of a project rule in a first-level file counts as a
   major whatever severity, section, verdict or receipt its member gave it. A round holding one
   neither fixed nor reasoned is not clean. A re-read holding such a break is not ship-class.
   Fold code findings **test-as-spec**, with **no code-mechanics**
   in the plan: only **checked syntax** its Verification runs; un-run, **logic-bearing** syntax never
   enters prose (*Un-run syntax never ships in prose*). Council runs every named backend **every
   round** (recipe fidelity, `orchestration.md` §4). Cap architecture review at **≤2 rounds**, with no
   third round: round two gives every member the folded artifact whole, the decided register (each
   round-one finding with its disposition, or that it is still open) and each fold's diff, judges every
   finding still open, one no fold touched included, and re-raises nothing the register settles unless a
   fold made it false. A round is judged once every required read is complete or a stated degrade stands
   for it: a member that leaves its read incomplete is asked once more, and what it still leaves unread
   the orchestrator reads on the same artifact, whole where the unread part cannot be told, the register
   naming the reader and the outcome; what the member did find stays, the round tally gives for each named
   member its usable verdict, one from a completed read, or "no usable verdict", only usable ones count
   toward CLEAN or the crossover, and CLEAN still takes a ship-class verdict from every named member. The
   last round is round two, or an earlier one that is CLEAN or that the crossover stops. After
   each set of folds made after the last round, each member whose findings it folds re-reads the folded
   artifact whole in one run, with every fold diff made after that round and the register. That re-read judges those diffs and what they break
   elsewhere; a break it notices outside them is a finding like any other.
   **Backend divergence** (one ships, one keeps revising mechanics) IS the **crossover**: resolving the
   major at altitude is a fold like any other, never a close of its own or the exhausting of that
   backend. After the last round nothing is folded unread: a new real minor goes to the debt queue, never
   a break of a project rule in a first-level file, and every open blocker and major, a new one included,
   is settled by the orchestrator, none going to the maintainer. Each has one next step, set first by
   whether it is disputed. A finding is disputed where it is held to be wrong, contradicts another, or has
   a fold, a replacement or a cut that its raiser refuses or leaves unanswered; it is answered, and an
   answer that changes a fold made after that round replaces that fold whole, against every finding on it,
   or cuts it. An undisputed one that a cut of a clause or a row the goal does not need settles is cut, to
   a debt row or an open item of a later story, the essence of step 6 naming the cut; any other against a
   fold made after that round has that fold replaced, never patched; every other one is folded. The
   replacement and the answer take the routes plan-execution step 5 states; a cut is a fold like any other
   and breaks no rule. A fold of a finding a member raised takes the fold ask, and every fold takes the
   re-read above, made by one other member the recipe names where its raiser gives no complete answer to
   that read or no member raised the finding, and by the orchestrator where none does. The review ends
   when no blocker or major is open, each closed by a ship-class re-read or by a reasoned decision in the
   register, and a later fold that makes a close false opens it again; a complete answer is ship-class
   exactly when it lists no blocker or major the register does not settle, and an answer that is not
   complete closes nothing. Where no fold holds and no cut keeps the goal, the work stops with the finding
   named in the session record; the design question it leaves, never the finding, goes to a design
   consult, whose outcome comes back as a fold of that finding.
   A **self-consistency** read precedes each re-review; all-mechanics or prose-only takes a thin plan
   + **diff-review** (*The plan must read cold*). Each round MUST emit
   **{round N · finding-origin tally · per-backend verdict}**: the verdicts read from the round's
   receipts and each lens's answer, plus the orchestrator's finding-origin tally.
6. **Present for approval** — finish the plan folded with the spec (the readers sweep of step 3 over
   every name the fold changed). Run `node <kit>/tools/plan-shape-cli.mjs --check <plan>` on the exact
   plan, then present its essence with its contracts in the dialogue language the user set in the kit:
   what the user gets, what changes and where, what is not done, the declared residuals and risks,
   every cut made to settle a spec-review finding, the release and any hand step — short and plain, no internal id and no important detail lost.
   If `--check <plan>` prints a wait note, no yes is asked until the check runs again with no wait.
   Carry any other note that run prints when presenting the plan for approval. If it prints none, drop the
   earlier note. Save the essence shown in `docs/plans/<plan stem>-essence.txt`; on the chat yes run
   `node <kit>/tools/plan-approval/cli.mjs record <plan> --essence-file <file>`. A change the user
   decides anew takes a new yes and a new record; an amendment entry or a robust tag fixed before a
   dispatch takes no new yes or record. If an amendment changes the story's claims, record the plan
   again from its essence file before any work under the amendment, with no new ask. A lost record for
   a plan and contracts still as approved is written again from the essence file, never by asking again.
   Never execute here: a harness "approved — start coding" prompt
   (**ExitPlanMode**) authorizes the PLAN only; `plan-execution` is a deliberate transition once
   the plan's approval record and next-session line exist.

**Definition of Done:** a plan in `docs/plans/` ending with **Phase: Cleanup**, its approval record
and the next-session line the writer prints — all without the user asking.

## plan-execution

Slots: execute, review

Steps 1 to 4 run per row, in the tests and code sessions; steps 5 to 7 run once, on the story's
staged diff, so no row commits before the diff review.

1. **Resolve the recipe per row** — `execute` and `review` from `docs/ai/orchestration.json` +
   readiness (`--override <slot>=<value>` per run).
2. **If `execute` resolved to Delegated, dispatch execution FIRST** — the backend returns a diff
   (codex-exec) *before* you integrate. **If `execute` resolved to Subagent**, split the ledger into
   file-disjoint slices, exact wording where wording is a red line, dispatch each slice to
   the executor vehicle in the background. Otherwise implement directly.
   Before a row's dispatch, and before `flow-writer adoption` on an armed flow, run
   `node <kit>/tools/robustness-brief.mjs --plan <plan> --coverage`, fix the tags, run
   `node <kit>/tools/plan-structure/cli.mjs <plan>`, and only then generate the brief. The dispatch
   brief — Delegated or Subagent — carries the generated robustness-literals block for every tagged row.
   It also carries the `aw-plan-approval` block printed by
   `node <kit>/tools/stage-render/cli.mjs --dispatch <plan>`.
   Before you accept a returned slice, reconcile its changed code paths with the brief's suite map and
   with the return. For either recipe, verify every returned slice by running its suites yourself before
   step 3 (for the runs, see step 6). For every recipe, Solo included, name and run a check for every
   path without a mapped suite, and record the actual outcome of each check. Accept the slice only if every check produces the outcome the current stage requires.
   When a row is carried as tasks, the `task` activity carries each prompt and each run (its section
   below): the orchestrator writes the prompt, whatever `task.author` resolves to, the `task.execute`
   carrier runs it, and the read after the hand-out and the row's tests verify it before it is
   accepted as above; the row's fold and the story's review and gates stay here. Every execution brief and every prompt gives its writer what
   [`planning.md`](planning.md)'s *The task* states. The slices this step's `execute` carrier takes are a
   hand-out, started and read as *The task* states.
3. **Implement / integrate** — your own edits or the reviewed delegated diff; a spec row lands its
   approved draft or revision WITH the code ([`specs.md`](specs.md)). Before you edit directly, read
   what *The task* gives every writer. Before you stage a change of your own, a row you carry, a fold or a
   text you lay down, make the code rules' check *Before the work is handed on* on it as a step of its own.
4. **Self-review** — the change against its [`planning.md`](planning.md) ledger row and the plan's
   Verification, under the project's reuse and clean-code rules; fold by code (cite the
   `file:line`); **characterize-first** and **test-as-spec** follow the order the code rules' Tests
   section sets; atomic, reversible edits. At the end of the `tests` and `code` stages, the self-review
   brief carries the procedures tool's rules brief; the read is per module directory, in parallel where
   restricted-tool vehicles exist, the one exception being the read of `code` that step 5's opening read
   stands for. Where that opening read is made and `diff-review` follows in the same session, the whole
   read of `code`'s self-review is made once, as the opening read, in `diff-review`; `code`'s `done` is
   then met by the orchestrator's own judgement of the change against the ledger and Verification, with
   no rule break it knows of in a first-level file standing neither fixed nor reasoned. Run the test
   files the session's rows touch; for when they run and for a red gate, see step 6.
5. **review {recipe}** — the **heavy review at the diff** (*The plan must read cold*), once, on the
   story's staged diff (from the tree the previous story's diff review judged when stories of one
   release are staged together, else from HEAD), every committable output staged before it: real code
   + full suite. A round is one set of the members' reads of one tree. **One set of bytes** — at the
   lens's opening read and at every round, every reviewable output is staged first, the work tree equals
   the staged tree, and neither they nor the rules and plan amendments the reads are judged by move
   until every read of the round has a complete answer or a recorded failure. Where one moves all the
   same, the round's verdicts count for nothing and no base moves: the findings its reads support are
   kept and checked against the new inputs before a fold, and the reads are made again on one fixed set.
   The opening read is held to the same: where one moves under it, the verdicts of all its parts count
   for nothing, and it is made again before a bridge is sent.

   **The first read** — every member the recipe names reads the whole staged diff once, with every
   first-level file whole, a bridge in one run and never a portion. One read is made by each lens the
   roster names, or by the review lens where no roster names one, the orchestrator making it and saying
   so where that lens cannot run; each such read is split by module directory, the parts in parallel,
   plus one part that reads what joins the modules. The parts of one lens give that lens's one verdict,
   after every part has completed and over all their findings, and the orchestrator completes a failed
   part on the same bytes and says so.

   **The opening read** — the lens, every lens of a roster together, makes its whole read before round 1
   and before any bridge is sent, with `run-gates --pre-review` green and the plan's rows and
   Verification in its brief. The opening read is no round: its findings take the routes of this step,
   with one fold ask of their own or its one skip, all of them are settled before any fold, its outcome
   is reported as a round's is, and every committable output a fold makes untrue is refreshed and
   staged. Round 1 then runs on one fixed tree: each bridge makes its one whole read, and the lens reads
   the move from its recorded base, its opening verdict standing for round 1 where nothing moved. Each
   bridge gets the plan, the contracts and the complete decided register, the lens's dispositions
   included. A Solo with no roster has no opening read. No lens is sent there for the first read either:
   the orchestrator's own reads are its review.

   A member that opens no files gets, at its first read, the bytes of every first-level file it must
   read whole and, at a later read, the move and the callers or contracts the move touches; a required
   read whose bytes could not be given is stated. For agy those bytes are the `--facts` of a fresh
   code-mode run, with the grounding.

   Every brief asks for all breaks, not the worst. Every brief also states what counts as a finding and
   when a verdict is ship-class, as below. The brief of a first read also asks for the exact replacement
   text of each finding, so that the one skip of the fold ask below can apply; a finding given without
   one is a finding all the same and takes the ask. Every member's brief, for every recipe, carries the
   procedures tool's rules brief. It also carries the walk-around lens (plan-authoring step 4) and the
   decided register: every finding this story has settled, the spec review's included, each with its
   disposition. The session record takes the account of every affected old assertion before its test is
   edited or deleted, and the proof once it is obtained. From that record the brief lists, for every
   test path shown by `git diff --cached --no-renames --name-only <base>` (the tree the tests session
   recorded, or for a split the base of the diff), a renamed one under both its names, and for every
   test a fold touched, its text before and after, its scenario line and the proof the code rules' Tests
   section sets for its kind, and it lists the old-assertion accounts of every test changed or deleted
   since the story's base, the tests session's own included. The two texts are one
   `git diff --cached --no-renames <base> -- <those paths>` from that base or, in a re-check, from the
   member's own, written to a git-ignored file whose name holds the plan's stem and which the brief
   names. A member that opens no files also gets that file's contents in its brief. Where a test path
   differs from that base and the file cannot be written or is empty, the brief is not sent; a fold's
   test with no net change is given by its recorded proof and disposition alone.
   Each re-check's brief carries the same evidence for its own changes. The diff-review and re-check
   briefs cite the pre-fix run that failed for the stated reason for every fix they judge that changes
   checked behaviour, including when the test is unchanged. Before each diff-review or re-check brief is
   sent, `node <kit>/tools/plan-structure/cli.mjs <plan>` exits 0 and the brief lists every amendment
   entry it prints; when that list changes after a brief was sent, the brief is refreshed and the
   members read the change before their verdicts are relied on.

   What counts as a finding is the first bar of **Finding scope** below; where a member's answer form
   wants a line, a finding by input and outcome names the line of the code that gives the outcome. A
   break of a project rule in a first-level file counts as a major whatever severity, section, verdict
   or receipt its member gave it; its fix moves the staged tree and makes the old receipts stale. A
   verdict is ship-class (`ship`, `ship with nits`) exactly when it lists no blocker or major the
   decided register does not settle; a settled point is never listed again as blocking. A real minor
   goes to the debt queue and moves nothing by itself: its debt row rides a move another fold makes,
   else the session record marks it closed to debt and Cleanup writes it.

   **After every read, one next step** — a read is a member's read of the tree or its ask on an
   unmoved one.
   (1) No complete answer (silence, a refused run, a required read not given, a ship without the
   receipt the gate requires): it gives no usable verdict and leaves that member's base where it was,
   but a finding it supports by what it did read is settled like any other. A cause that can be
   corrected is named and corrected and the member is asked again; otherwise the failure is recorded,
   and for a lens the orchestrator makes the read and says so, that read standing as the lens's
   verdict.
   (2) Every read of the round answered or its failure recorded: each point is settled by itself,
   whatever the verdict says, and all of them before any fold. A point settled on unchanged evidence
   stays settled; new evidence that disproves its disposition opens it again. An open point a member
   raised moves the tree only through the fold ask, its one skip or the route for a finding still
   held, the rule for a second finding on one fix included; one that no permitted fold and no reason
   resolves stops the work.
   (3) The tree moved, or a rule or plan amendment it is judged by changed: every member reads the
   move from its own base.
   (4) Nothing moved and a member's verdict is not ship-class with no blocker or major of its open: it
   is asked again on the same tree, a bridge by a fresh grounded code-mode run, once where its verdict
   breaks the rule on verdicts, with the inconsistency and the register named, and once for each
   decision or withdrawal no read has given it yet, a fold ask being no such read. The new answer
   replaces the earlier one, and only a ship receipt the gate takes lifts a bridge's veto.
   (5) Nothing moved and nothing is left to ask: where settled points their members still hold are all
   that keeps a needed verdict from ship, they are folded together if no such fold breaks a test,
   rule, contract or other finding, and (3) follows. Otherwise a bridge whose read failed closes with
   a degrade record where the gate admits one and no veto of its stands. Where a verdict the end needs
   is still missing, nothing ships and the work stops.
   The answer to a fold ask is no read here and takes the routes below.

   **The fold ask** — a finding raised by a **review member** takes **ASK**, **WAIT** for a usable
   answer or its recorded failure, **READ**, in ONE ask per member per round (forms: plan-authoring
   step 5), and is folded only as accepted or corrected, or by the route below for a finding still
   held; a self-review finding is folded directly. Outside an armed flow chain the ask is skipped where
   every raiser of the findings a fold touches has already given or accepted that exact text; a yes to
   one text does not cover a changed one. Settle which decision was missing or wrong, in its own home,
   before a fold is made or handed out. Before the ask, search the files the approved plan names by the
   call, the literal or, in a text, the wording the finding is about, and list in the ask every place
   found. The findings of one round are folded together. A fold you make or lay down yourself takes the
   check of step 3 before you stage it. A new or resumed prompt that carries a fold carries its decision,
   beside what *The task* gives every writer. Code that breaks a closing outcome
   the contract states is fixed with the contract unchanged, by the route the bullet of
   [`specs.md`](specs.md) on the outcomes a contract decides gives a state found late; a contract
   sentence that is itself wrong takes the route for a contract change that
   [`planning.md`](planning.md) states. A test a fold adds or changes is found or made in the order the
   code rules' Tests section sets and shows its kind's proof. A fix that changes checked behaviour is
   folded red first, its test run failing on the staged tree before the fix is handed out or laid, the
   run named in the session record. Who writes that test and who its fix, *The task* states.

   **A second finding on one fix**, its patches included and whichever member raises it, never takes
   one more patch: settle the missing decision, state the whole broken invariant rather than the found
   example, and replace the fix so that it holds against every finding raised on it, or take out a part
   the change does not need, its contract kept. A replacement that does not hold against one of those
   findings, or that returns to a form a standing finding or decision of this review took out, is no
   such fix: the part is taken out or the work stops with the finding open.

   **A finding held to be wrong**, or two that contradict each other, is answered by the disproving
   fact, given to the raiser once in the fold ask. A fix that breaks a case judged elsewhere is such a
   contradiction. Where the raiser still holds the finding, refuses the fold or gives no usable answer,
   the finding is folded if its fold breaks no test, rule, contract or other finding; otherwise the
   text of the rule or contract decides, and where none decides, the orchestrator picks the simpler
   form that keeps every checked behaviour. This route holds whether or not others raised the finding
   too, and every member concerned judges the replacement by the decision. The decision enters the
   decided register with its reason, in one of the three reason forms where it concerns a rule, and is
   no finding again while the text it judged stands; an armed chain's own evidence before a fold still
   binds.

   **Where a stop goes** — what is open, a finding or a verdict with no finding behind it, stays named
   in the session record; the design question it leaves, never the finding, goes to the spec session or
   a design consult, by its own procedure.

   **The end** — the review ends when every member the recipe names has shipped the current tree by
   these reads or carries a degrade record the gate admits for it, and no finding is open, with no
   limit of rounds and no finding sent to the maintainer. What the commit gate requires of that tree
   holds beside it, so degrade records alone never close a review that owes a bridge verdict. An armed
   flow chain adds its own evidence, the attestation of an armed Solo included, and keeps its own round
   limit, passed by a written justification. A standing negative receipt blocks even beside a degrade
   record, and a readiness downgrade changes nothing. Before the close the orchestrator goes through
   every finding, verdict and required receipt of the final tree. In Solo with no roster the
   orchestrator's own reads are the review; a roster keeps every lens it names. Each round MUST emit
   **{round N · finding-origin tally · per-backend verdict}**, its verdicts read from the round's
   receipts and each lens's answer; it names a round and limits none.

   **The re-check** — whatever moves the staged tree (a fold, a tracked record, a version) makes the
   old receipts stale, and every member, the lens included, reads the diff from the tree it last judged
   to the staged tree and what that diff breaks elsewhere, with the decided register, one fresh
   grounded code-mode run per bridge. A plan-mode, diff-mode or continuation receipt does not satisfy
   the commit gate. A changed rule outside git or a changed plan amendment is a move of what it governs
   though the tree is the same, and the moves made before one re-check share it. At each read the
   session record names the judged tree (`git write-tree` of the index) and the rules and amendments it
   was judged by, together the base of that member's next read; a base moves only with a complete
   answer, whatever its verdict. The lens's re-check goes to a fresh run of its vehicle over the move
   from its recorded base, never to a resumed reader. An unchanged tree never shows that a member read a
   changed rule. The re-check's brief names the git-ignored file that holds that diff and carries the
   procedures tool's rules brief. A file is read whole again, once each time, only where that member's
   earlier whole read does not cover it: a fold makes it first-level, a fold rewrites it whole, or a
   rule that applies to it changed. A member with no judged tree, one that has given no complete answer
   in this review, reads the whole change as its first read; one that returns after a degrade reads from
   the tree it last judged. A break noticed outside the move is a finding like any other, and its fix is
   read as a move. A move confined to paths no review reads needs no re-check, unless it changes a rule
   that applies to the reviewed files. Those paths are the ignored and the excluded ones.

   Its instruments:
   when `execute` resolved to Delegated, a fold of a review finding in code a bridge wrote is handed
   back to that run's session, `codex-exec --resume <session id> --nonce <n> <prompt file>`, with a new
   prompt and a fresh nonce, the session id read from the `sessionId` of the run's exec receipt; the
   new prompt carries the dispatch part (`node <kit>/tools/stage-render/cli.mjs --dispatch <plan>`). The
   orchestrator may make the fold itself, still runs the suites, verifies the returned diff and owns
   the commit, and folds by hand what the delegate cannot reach.
   `core-evidence degrade` records an unavailable backend; reviews run on the STAGED tree;
   step 6's `run-gates --final` mints the ONE receipt `commit-guard --check` gates the commit against.

   **Finding scope** — every finding NAMES the invariant its fix enforces, BEFORE the edit, every
   round. A project-rule break in a first-level file is never queued without a reason: fold it, or
   name its reason, and only the work that reason leaves goes to a debt row. Already an acceptance criterion (*Verification*'s `- ` bullets) → **fold here**. It would
   have to be ADDED → the **narrow fix** for the found site ships now (red first where it changes checked behaviour) and ONLY the
   generalization is queued, as a row carrying five fields: the invariant, the origin `file:line`,
   the narrow fix, its proof, and a residual exposure declared NOT live. No correct narrow fix →
   **blocking** — the phase does not close, and it is never queued. Two bars, before each round: a
   finding counts only if it quotes the broken rule, contract sentence or promise with the breaking
   text at file:line, or gives the input and the wrong outcome; a second finding on one fix **routes
   to SUBTRACTION** or to a replacement of the fix, never to one more patch.
   When a second finding on one fix is a second case against the same check bullet, the fold proposes
   the REPLACEMENT invariant — the closing clause — never an added case, and its consult asks for it.
6. **Gates** — run the ledger check in *Verification* before the story's final gates, then the final
   run to green before step 7's commit. Every run a
   stage mandates stays with its receipt: the code session's `run-gates --pre-review`, the diff
   review's `run-gates --final`, and every returned slice verified by its suites. A repeat that meets no
   duty of its own does not run.
   Every suite the change touches has a green run on the tree round 1 reads and on the tree that is
   committed, the session record naming the run and the tree it judged; a suite with no such run on one
   of the two is run there, before round 1 or before the commit. No suite is repeated where nothing it
   reads, in git or out of it, has moved since a green run of it, an acceptance run or a gate's
   included. A green run counts only where the record shows that every input it read, in git or out of
   it, is the one of the tree it is counted for; else the suite runs again. The gate runs a stage
   mandates are no such repeat, and a writer's own runs and the repeat after a rollback stay.
   A red gate is never re-run with nothing changed: its cause is fixed, in the tree or outside it,
   and the fix is proven by that gate alone (`--only <id>`, which never attests and never stands in
   for the final run's coverage check). A red only the final run judges is proven by the next final
   run once its cause is fixed.
   The final run starts only when no known red stands: the review's folds and evidence records
   done, and every declared gate but the suite and the checks only the final run judges green on
   that tree, so a fix that moves the tree runs them there again. A red final run whose cause was
   fixed and proven runs once more on the same tree; a fix that moves the reviewed tree, or a rule or
   plan amendment it was judged by, goes back to step 5's re-check first, and a moved tree needs its
   own final run.
7. **Commit boundary** — the orchestrator makes the single commit of the reviewed staged diff once the
   review closes (a release that ships several stories carries their diffs in its one commit); every
   other carrier never commits; the commit-approval policy lives in the project's own rules.
8. **After the last row** — the project-declared release or extra stages (the project's own text,
   outside the `workflow:kit` block; this canon bakes in none) write their committable outputs before step 5, so the diff review
   judges them; `## Phase: Cleanup` (*Cleanup, and the plan's own life*) runs after the commit and
   changes nothing the review judged.

### Split

1. **Module list** — a plan under the plans directory accepted by plan-shape's structure check
   (`node <kit>/tools/plan-structure/cli.mjs <plan>`): its Goal and boundary names the governing spec
   or adoption state and, per moved file, its recorded violations and the read-only lens's rule
   breaks; one ledger row per moved file names where it lands with its tests beside it, and the plan
   carries Verification. No code, no test, no copy of the tree and no trial suite.
2. **Approval** — show its essence and on the yes write its record as plan-authoring step 6 states;
   that one yes covers both parts.
3. **Split** — move existing code and its cases only, after
   `node <kit>/tools/plan-approval/cli.mjs check <plan>` exits 0; no new logic and no new case. The
   split carries the moved files' fixes that change no contract, case or printed text; any other
   break makes the work a story, and a fix in code no test covers needs a characterizing case first,
   which makes the work a story.
4. **Diff review, release and Cleanup** — as steps 5 to 8 above.

## routine

Slots: carrier, parallel

1. **Name the chore and its slices** — gate triage, sweeps, regeneration, fixture builds; never
   the changelog; each slice bounded and file-disjoint.
2. **Resolve the recipe** — `carrier` and `parallel` from `docs/ai/orchestration.json` + readiness
   (`--override <slot>=<value>` per run).
3. **Carry it** — Solo: the orchestrator does it. Subagent classifies each slice: read-only (a
   sweep, gate triage) rides its placed read-only vehicle, or is carried Solo with a stated reason
   when that vehicle is absent; write-capable (a regeneration, a fixture build) rides the executor.
   Dispatch in the background, concurrently when `parallel` is on.
4. **Verify** — every returned slice, by running its suites yourself. For the runs, see
   plan-execution step 6; accept the slice by plan-execution step 2.
5. **The commit boundary is unchanged** — when an accepted slice changed the tree, the orchestrator
   alone commits; a read-only chore has no commit boundary; a carrier never commits.

## feedback-triage

Slots: review

1. **Record** — write the field report as a record in the record grammar: a title, the source,
   the HEAD the claims are verified on, and ONE claims table (claim · evidence · verdict ·
   disposition); stamp the HEAD.
2. **Verify** — every claim by code on that HEAD, `file:line` evidence, a verdict from the closed
   list (confirmed · corrected · refuted · works-as-designed).
3. **Check** — `feedback-record-cli --check <record>` exits 0 before any row is written: the
   shape, every anchor on the checkout, the HEAD.
4. **review {recipe}** over the verdicts — the record is the artifact: `--excerpts` first, then
   the bridges in plan mode over the record, the excerpts as agy's `--facts` payload, the round
   table on the record.
5. **Rows** — `feedback-record-cli --rows <record>` renders the skeleton queue rows and the
   ratchet line; paste and word them, then `queue-audit --check`.
6. **Fold** only a false statement in shipped copy, red-first; everything else is a row, or an
   already-queued / declined disposition that opens none.
   Definition of Done: a checked record, its rows in the queue, the ratchet moved by exactly the rows rendered
   (unmoved when the record opens none).

## epic

Slots: author, review

An epic binds to [`planning.md`](planning.md)'s *The epic*. It has no commit boundary of its own: the file
lives in the memory substrate and is committed, where that substrate is tracked, by the orchestrator.

1. **Brief** — intent, value, non-goals, acceptance, the specs and the stories in order, at concept
   altitude: no mechanism, no file line.
2. **Draft** — the resolved `author` carrier writes the epic file. Solo: the orchestrator writes it;
   Subagent: the orchestrator writes the brief of step 1, dispatches the author vehicle under
   `orchestration.md` §4's condition; it drafts the file from it, and the
   orchestrator runs the shape check on the draft as its own before step 3.
3. **Check** — `epic-shape-cli --check <epic>` accepts the file, or nothing is reviewed.
4. **review {recipe}** — one review-lens read over the RENDERED brief, never the file, whatever
   `epic.review` resolves to: write `epic-shape-cli --review-brief <epic>` to a scratch file and hand it
   to the lens as its artifact, so no bridge run is spent on an epic. Where no lens gives any answer over
   the brief, the review closes with a stated degrade the maintainer weighs at the go.
5. **Fold** — the findings file goes through `epic-shape-cli --fold`; only the entries it keeps are folded,
   through the fold ask (a lens re-dispatch carrying them), by hand, at concept altitude; then step 3
   again. At most two rounds: what is open after the last is settled as plan-authoring step 5 states,
   never taken to the maintainer, each fold of it kept at altitude and re-read by the lens over the brief
   rendered again; the lens is the one member here, whatever `epic.review` resolves to; once it has given
   any answer over the brief, a read it can no longer make or complete is the orchestrator's, never a
   bridge's, and stands as the lens's, and step 4's degrade does not apply; a cut is named when the go is
   asked; a surviving finding at altitude becomes a story or a non-goal, never a mechanism.
6. **Land** — the queue row; each story's ledger row is the go for its plan; `--close` after the last
   story lands, as *The epic* states.

### Design consult

1. **Brief** — the question, the facts by file and line, the options; no code, no test, no copy of
   the tree and no trial suite.
2. **Consult** — the council and Fable answer the brief; save each answer under the plans directory
   on arrival. Fable's seat is the `review-lens` vehicle with the per-call model `fable`; it is a stated
   skip where this session's agent list shows no `review-lens` with read-only tools alone, or the Agent
   call offers no `fable`.
3. **Fold** — one fold ask per member per round, at most two rounds; a fold of the last round is
   re-read by its raiser.
4. **Record** — the design record the waiting work reads; a fork left open goes to the maintainer.

## task

Slots: author, execute

A task binds to *The task* and runs inside its story's tests or code session: no commit boundary and no
review of its own — the row's tests are its one check, and the story commits after its diff review.

1. **Prompt** — the orchestrator writes one prompt file from ONE ledger row, whatever `author` resolves
   to: what every writer has, its Files and the commands, as *The task* states them; a bridge prompt
   adds a fresh nonce in its contract block. The prompt carries the dispatch part, the
   `aw-plan-approval` block the stage renderer prints for the plan, as plan-execution step 2 names it.
2. **Execute** — with the story's changes staged, the excluded paths a run could write copied and no
   other writer, the resolved `execute` carrier runs
   the prompt inside its Files. Delegated: `codex-exec --nonce <n> <prompt file>`; Subagent: the executor
   vehicle with the same file; Solo: the orchestrator edits the Files itself.
3. **Verify** — the read after the hand-out, once every run has stopped: what was written outside the
   out rows' Files is restored as *The task* states, and only then does the orchestrator run the row's
   tests itself (for the runs, see plan-execution step 6) and accept a run by plan-execution step 2; a
   run not accepted is restored as *The task* states too and retried in the next hand-out, and a run of
   the executor vehicle refused for its model's quota is handled as *The task* states.
4. **Return** — an accepted run's Files are staged and are the story's row from plan-execution step 3
   onward; a fold of code a bridge wrote resumes that run's session with `--resume`, its session id read
   from the run's exec receipt.
