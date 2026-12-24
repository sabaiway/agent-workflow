---
type: rules
lastUpdated: 2026-12-23
scope: permanent
staleAfter: never
owner: kit
maxLines: 30
---

# Story sessions

The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.

A story — one row of an epic's ledger, carried by one plan — runs as four sessions, each step in them giving one checked result: **spec and plan** (every contract the story creates or revises and the plan's ledger beside them, checked by the spec gate, the plan-shape gate and one review of at most two rounds that reads both, then the plan's approval, recorded on the yes; no code, no test, no copy of the tree and no trial suite), **tests** (only tests, made in the order the code rules' Tests section sets, each showing the proof that section sets for its kind; no code and no prototype), **code** (code until the tests and the pre-review gates pass and the self-review leaves no rule break in a first-level file neither fixed nor reasoned; a wrong test is changed only back to what its scenario states), and **diff review, release and record** (every committable output, tracked records included, staged first, the review of the staged diff until the diff review has ended as plan-execution step 5 states, the review obligations for the current tree satisfied, the final gates and the release where the story ships one, then the plan's Phase: Cleanup). Each session starts from its stage's kit template, rendered by the one line under the handover's Next session, or in a linked work tree by its start prompt's command; an epic session and a design consult, like the spec and plan session, write no code and no test, copy no tree and run no trial suite. Tests and code never share a session. A storyless plan runs the same four. **Exception — a split:** moving code and its existing cases into modules, with no new logic and no new case, is one session in two parts: its Module list, approved and recorded like any plan, naming per moved file its recorded violations and the rule breaks a read-only review finds, with no code and no test, then the split, which carries the fixes of its moved files that change no contract, case or printed text (any other break makes the work a story), the diff review, the release, Cleanup. A bridge executor gets a task only when it writes new tests or code, from one prompt of the orchestrator; a file the orchestrator already wrote is laid down by the orchestrator, never relayed through a bridge.
