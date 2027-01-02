# Debt queue

Rows queued out of a review round instead of folded. Each carries a stable id the flow store's
`queued` disposition binds to. A row leaves this file only when the work lands.

- **KIT-SUITES-COPY-THE-BRIDGE-SOURCE-EXTRACTOR** — invariant: no duplicated logic; reading a definition from a
  wrapper's source has one definition every suite takes. Origin: S3 of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-14) gave
  the codex bridge one fail-closed extractor, `codex-cli-bridge/bin/codex-source-extract.test.mjs`, while kit suites
  keep their own copies: `agent-workflow-kit/tools/bridge-settings-model.test.mjs:90`,
  `agent-workflow-kit/tools/review-rounds-cli.test.mjs:15`, `agent-workflow-kit/test/settings-reader-parity.test.mjs:39`,
  `agent-workflow-kit/test/settings-valid-parity.test.mjs:30` and
  `agent-workflow-kit/test/review-fingerprint-parity.test.mjs:27`. Left by S3 with a named fact: those files are other
  stories' whole-file rewrites, S4's (`bridge-settings-model.test.mjs`) and S13's (`review-rounds-cli.test.mjs`); the
  three parity suites' copies have no owner since their story was dropped (2026-12-15) and stay open after the epic.
  Narrow fix: none. Direction: one extractor every suite
  takes, its home settled where the kit tarball can import it. Residual not live: every copy reads the real wrapper
  source, so a changed definition the copy extracts turns its suite red; a copy that takes the first of two
  same-named definitions reads it silently, and no wrapper defines one twice today. Proof: the five suites run in the
  unit-test gate before every commit, each over the live wrapper.
- **CI-AND-PUBLISH-TEST-JOBS-HAVE-NO-HANG-BOUND** — invariant: a blocked test run ends red within the bound the project
  sets. Origin: the local gate (`run.mjs`) ends a run past `hangGuardSeconds` (1800) of `docs/ai/test-bounds.json`,
  while `.github/workflows/ci.yml:48` and `.github/workflows/_publish-one.yml:189-193` run `node --test` with no bound. Left
  by S3 of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-14) with a named fact: no workflow file is that story's, and its codex
  suites dropped every fixed per-run timeout (epic D4), never a retry or a longer timeout. Narrow fix: none. Direction:
  both jobs take the hang bound from the one definition the local gate reads. Residual not live: a blocked run there
  ends red at the job's platform limit, never green. Proof: the local gate runs the same suites under the bound before
  every commit, so a hang shows there first.
- **PACK-LISTING-HAS-SIX-COPIES** — invariant: no duplicated logic; the files a package packs have one definition every
  test takes. Origin: S3 of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15) gave this repository's tests one pack listing,
  `scripts/testing/packed-files/` (spec docs/ai/specs/testing/packed-files.md), while six suites keep their own
  `npm pack --dry-run --json` call: `agent-workflow-kit/test/package-content.test.mjs:33`,
  `agent-workflow-memory/scripts/package-content.test.mjs:100`, `agent-workflow-engine/test/package-content.test.mjs:43`,
  `scripts/testing/kit-texts.test.mjs:83`, `agent-workflow-kit/tools/jev-guide.test/surface.test.mjs:95` and
  `agent-workflow-kit/bin/install.test.mjs:722`. Left by S3 with a named fact: those files are other stories' (the
  epic's R4 leaves kit-texts alone). Narrow fix: none. Direction: each suite takes the module when the story that owns
  it rewrites it whole. Residual not live: every copy runs npm's own listing,
  so none can disagree with npm; they differ only in their options and their reading of the answer. Proof: the six
  suites run in the unit-test gate before every commit, and a refused or unreadable npm answer turns each red.
- **PACKED-FILE-IMPORTS-ONLY-PACKED-FILES** — invariant: a file a package packs imports only files that package packs,
  so an installed package loads. Origin: docs/ai/specs/memory/script-family.md revision 21 (S3 of
  TEST-SUITE-FITS-FIVE-MINUTES, 2026-12-15) judges, through each workspace's pack listing, only that no packed file
  imports `test-support/` (`scripts/testing/script-family.test.mjs:145`, `spec:script-family/S11`), and leaves the
  wider rule to this row. Left by S3 with a named fact: the revision settled what S11's clause meant and no more.
  Narrow fix: none. Direction: the same listings feed one more judgment, every relative import of a packed file
  resolving to a packed file of its package. Exposure: inside the reference-script trees S4 holds it for a deployed
  file importing a file of its own tree (`agent-workflow-kit/references/scripts/family.test.mjs:309-316`), a
  skill-home file's imports are judged only for `test-support/`, and an import leaving its tree is unjudged; for the kit,
  `scripts/release/smoke-candidate.mjs` installs the packed candidate and runs its advisor before each kit release, so
  an unpacked import on the advisor's import graph fails the release; the memory and engine packages and kit files off
  that graph are unjudged. Proof: S4 runs on the real tree in the unit-test gate before every commit, and the
  installed advisor runs in each kit release.
- **ARCHIVE-DECISIONS-ENSURE-HOOK-HAS-NO-CALLER** — invariant: no dead code; a suite's switch has a caller.
  Origin: `agent-workflow-memory/scripts/archive-decisions-ensure.test.mjs:20-24`, `:464-465` read `AW_ARCHIVE_DECISIONS`
  to run the suite against a mirror copy; its one caller, the nested ensure run of
  `agent-workflow-kit/test/scripts-mirror.test.mjs`, left with S3 of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15), since
  the suite list runs a byte-equal mirror once at its canon (docs/ai/specs/kit/coverage-check.md revision 3). Left by
  S3 with a named fact: the file is memory's and no S3 row names it. Narrow fix: none. Direction: the story that
  rewrites the file whole drops the switch and reads the canon. Residual not live: unset, the suite reads its canon,
  as every run now does. Proof: the suite runs unset in the unit-test gate before every commit.
- **IMPORT-SPECIFIER-READER-HAS-TWO-COPIES** — invariant: no duplicated logic; reading the import specifiers of a
  source text has one definition. Origin: `scripts/testing/script-family.test.mjs:22-27` and
  `agent-workflow-memory/scripts/archive-decisions-ensure.test.mjs:471` each hold the patterns. Left by S3 of
  TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15) with a named fact: the file is memory's and no S3 row names it (as
  ARCHIVE-DECISIONS-ENSURE-HOOK-HAS-NO-CALLER). Narrow fix: none. Direction: the story that rewrites it whole reads
  specifiers through one definition. Residual not live: the memory copy reads no `require` and no spaced `import (`,
  and judges only the deployed rotator's imports, which use neither. Proof: its S14 case runs in the unit-test gate.
- **IMPORT-THROUGH-A-LINK-JUDGED-BY-ITS-WRITTEN-PATH** — invariant: an import is judged by the file it loads. Origin:
  `scripts/testing/script-family.test.mjs:113` resolves a specifier by its written path, so an import written
  through a link of the checkout into a tree is judged by the link's path. S3 of TEST-SUITE-FITS-FIVE-MINUTES
  (2026-12-15) refuses a workspace entry that is a link (`:90`, `spec:script-family/S11`), so no workspace directory or
  packed path goes through one. Narrow fix: that refusal. Direction: the judgment resolves each import target's real
  path. Residual not live: the tree tracks no link (`git ls-files -s` lists no mode 120000). Proof: S11's real-tree
  case runs in the unit-test gate before every commit.
- **CONTAINMENT-CHECK-HAS-TWO-COPIES** — invariant: no duplicated logic; the segment-safe "is within" test has one
  definition. Origin: `scripts/testing/packed-files/packed-files.mjs:78-81` repeats `isWithin` of
  `agent-workflow-kit/tools/grounding/location/containment.mjs:4`. Left by S3 of TEST-SUITE-FITS-FIVE-MINUTES
  (2026-12-15) with a named fact: the kit's lint takes a crossing import only through the outermost door, and the
  grounding door's contract (docs/ai/specs/kit/grounding/index.md, "The door exports exactly") does not name it, a
  kit contract S3's plan does not revise. Narrow fix: none. Direction: one story gives the helper a shared door (the
  grounding door's revision or a shared layer) and both take it. Residual not live: both copies hold the same three
  conditions. Proof: packed-files S2's filesystem-root row and grounding S18 run in the unit-test gate.
- **SOURCE-EXTRACT-COUNTS-A-DECLARATION-INSIDE-A-TEST** — invariant: the extractor judges a wrapper as bash parses
  it. Origin: `codex-cli-bridge/bin/codex-source-extract.test.mjs:11` takes `|` inside `[[ … =~ … ]]` for a command
  separator, so a line `[[ text =~ x|sample() ]]` counts a second `sample` and the extraction is refused. Left by S3 of
  TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15) with a named fact: the extractor is a pattern reader, and telling a
  conditional's operators from separators needs a bash parser, a new state for each construct. Narrow fix: none; the
  failure is a loud refusal naming the count, never a wrong extraction. Direction: the extractor reads only lines the
  wrapper marks as extractable. Residual not live: no line of `codex-exec.sh` or `codex-review.sh` holds `|<name>()`.
  Proof: the codex suites extract from both wrappers in the unit-test gate before every commit.
- **FIXTURE-REPO-BUILDER-NAME-ABBREVIATES** — invariant: a name is made of full words. Origin: `makeFixtureRepo` is
  one exported name of three modules, `scripts/testing/fixture-repo.mjs`,
  `antigravity-cli-bridge/bin/agy-review-harness.test.mjs:170` and `codex-cli-bridge/bin/codex-fixtures-harness.test.mjs:97`,
  and `scripts/testing/fixture-scopes.test.mjs:251` reads it by that one name from all three. Left by S3 of
  TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15), its plan's approved Goal keeping the codex harness's call, since renaming
  one module's export splits the shared name; the suites S5 rewrote take the export under the full-word alias
  `makeFixtureRepository` (`scripts/release/shipped-change.test.mjs:8`,
  `scripts/testing/repository-builders/git-repositories.mjs:7`). The same holds for `QUIET_INIT_ARGUMENTS`
  (`scripts/testing/repository-builders/git-repositories.mjs:45`, re-exported by its `index.mjs`), which files outside
  S5 import (`agent-workflow-kit/tools/coverage-check.test.mjs:21`, `scripts/testing/hostile-git/repositories.mjs:12`,
  `scripts/testing/hostile-git/fixtures.mjs:10`, `scripts/testing/repository-builders/repository-template.mjs:6`), kept
  by the approved S5 Goal ("the exporters' names kept"). Narrow fix: none. Direction: one story renames
  `makeFixtureRepo` to `makeFixtureRepository` in all three and `QUIET_INIT_ARGUMENTS` to
  `QUIET_INITIALIZATION_ARGUMENTS`, with their importers together. Residual not live: a name only; no behaviour
  depends on it. Proof: `scripts/testing/fixture-scopes.test.mjs:251` reads the export of all three in the unit-test
  gate before every commit.
- **MIRROR-GUARD-POINTERS-NAME-A-REMOVED-SUITE** — invariant: a pointer names a file that exists. Origin:
  `agent-workflow-kit/test/checker-claim.test.mjs:27`, `agent-workflow-kit/tools/coverage-producer.test.mjs:37` and
  `docs/ai/specs/kit/tier/checker-gates/checker-claim-tail.md:35` name `test/scripts-mirror.test.mjs` as the guard
  holding the kit's reference-scripts mirror equal to the memory canon; S3 of TEST-SUITE-FITS-FIVE-MINUTES
  (2026-12-15) removed that suite, and the guard is now the real-tree `--check` case of
  `scripts/sync-mirrors/cli.test.mjs` (`spec:script-family/S5`). Left by S3 with a named fact: `coverage-producer.test.mjs`
  is S10's whole-file rewrite; the `checker-claim.test.mjs` pointer and the spec part have no owner since their story
  was dropped (2026-12-15) and stay open after the epic. Narrow fix: none. Direction: each pointer names
  the new holder when its owner rewrites it. Residual not live: the pointers are comments and prose; the guard runs.
  Proof: the real-tree `--check` case runs in the unit-test gate before every commit.
- **KIT-LINT-GATE-ENTRY-COMPOSED-TWICE** — invariant: a value has one definition every user takes. Origin:
  `agent-workflow-kit/tools/kit-lint-adopt/adopt.mjs` `composeEntry` and `agent-workflow-kit/tools/gates-init.mjs`
  (its kit-lint candidate) each compose the gate entry `{ id, title, cmd }` from `KIT_LINT_GATE_ID`, `KIT_LINT_TITLE`
  and `execCmdFor(…, KIT_LINT_BODY)`. Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE with a named
  fact: one composer needs an edit of `gates-init.mjs` (the exec form lives there, and the adoption door must not reach
  it), whose whole-file cleanup is that epic's S6. Direction: S6 makes one composer both take. Residual, not live: both
  compose the same three values today.
- **PACKAGE-MANAGER-FIELD-PARSED-TWICE** — invariant: external data is checked once where it enters. Origin:
  `agent-workflow-kit/tools/kit-lint-adopt/project/layout.mjs` parses `package.json`'s `packageManager` for its stops,
  and `agent-workflow-kit/tools/package-manager.mjs` (the detection `readLayout` calls) reads `package.json` a second
  time and parses the field again. Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE with a named fact:
  one parse needs an edit of `package-manager.mjs`, whose own breaks change what contracts coverage-producer and
  script-gate read; the S6 story that edits `gates-init.mjs` is its owner. Direction: the detection takes the checked
  manifest. Residual, not live: a stopped manifest stops the layout before the detection runs.
- **GATES-INIT-LOADED-OUTCOME-HAS-NO-CONSTANT** — invariant: no magic literal; a value two modules compare has one
  definition. Origin: `agent-workflow-kit/tools/gates-init.mjs` `loadExistingDeclaration` answers the outcome
  `'loaded'` (`:662`) and `'missing'` (`:642`) with no constant, and
  `agent-workflow-kit/tools/kit-lint-adopt/adopt.mjs` compares them through its own `LOADED` and
  `MISSING_DECLARATION`. Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE with a named fact: exporting one is a
  first-level edit of `gates-init.mjs`, whose whole-file cleanup is S6's. Direction: S6 exports the outcome and adopt
  takes it. Residual, not live: a renamed outcome turns adopt's suite red.
- **GIT-HOOKS-STATES-HAVE-NO-NAMES** — invariant: no magic literal; a value two modules compare has one definition.
  Origin: `agent-workflow-kit/tools/git-hooks.mjs` `readPreCommitState` answers its states (`'no-hooks-dir'`,
  `'absent'`, `'unreadable'`, `'managed'`, `'unmanaged'`, `:105-115`) with no constant, and
  `agent-workflow-kit/tools/kit-lint-adopt/adopt.mjs` compares `'unreadable'` through its own `HOOK_UNREADABLE`. Left by
  S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE, the user decided it at the plan approval: exporting the state
  makes `git-hooks.mjs` a first-level file of that story, its own state literals and nested conditionals
  (`:271-272`) with it. Direction: a story that edits `git-hooks.mjs` exports its states and adopt takes the one.
  Residual, not live: a renamed state turns adopt's suite red (its unreadable-hook row).
- **KIT-MESSAGE-PREFIX-HAS-NO-SHARED-HOME** — invariant: a value has one definition every user takes. Origin: the
  kit's `[agent-workflow-kit] ` message prefix is written in about twenty kit files;
  `agent-workflow-kit/tools/kit-lint-adopt/adopt.mjs` keeps one private definition (`KIT_PREFIX`). Left by S5 of
  NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE on the user's decision: the approved epic's non-goals exclude a
  kit-wide mass cleanup. Direction: one exported prefix every kit file takes, in a story of its own. Residual, not
  live: text only.
- **PLAIN-OBJECT-CHECK-HAS-MANY-COPIES** — invariant: a helper a second place needs has one definition every user
  imports. Origin: about twenty-five kit modules define their own plain-object check;
  `agent-workflow-kit/tools/kit-lint-adopt/project/manifest.mjs` `isPlainObject` is the adoption module's one copy,
  every file of the module taking it. Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE with a named
  fact: the one exported home, `agent-workflow-kit/tools/flow-vocabulary.mjs` `isPlainObject`, imports the
  orchestration config and the recipes, which would join the adoption closure. Direction: a dependency-free shared
  home every kit module takes. Residual, not live: the copies agree today.
- **KIT-IMPORT-GRAPH-READER-HAS-MANY-COPIES** — invariant: a helper a second place needs has one definition every
  user imports. Origin: `agent-workflow-kit/tools/kit-lint-adopt/index.test.mjs` `readKitGraph` beside its copies in
  `agent-workflow-kit/tools/script-gate/index.test.mjs`, `agent-workflow-kit/tools/core-seeds/plan.test.mjs` and
  `agent-workflow-kit/test/read-graph-purity.test.mjs`. Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE
  on the user's decision: the approved epic's non-goals exclude a kit-wide mass cleanup. Direction: one test helper
  every closure suite takes. Residual, not live: test code only.
- **PROBES-ORDER-READ-FROM-SOURCE-IN-THREE-SUITES** — invariant: a test checks this project's code through its
  exports, never by parsing its source. Origin: `agent-workflow-kit/tools/recommendations-kit-lint.test.mjs`
  `readProbeOrder` reads the `PROBES` order from the text of `agent-workflow-kit/tools/recommendations.mjs`, as two
  other suites do. Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE on the user's decision: part
  advisor keeps `recommendations.mjs` unchanged and the suite's imports to three files. Direction: `recommendations.mjs`
  exports its probe order and the three suites take it. Residual, not live: a reshaped `PROBES` line turns the suites
  red, never green.
- **LOAD-JUDGE-HAS-TWO-COPIES** — invariant: a helper a second place needs has one definition every user imports.
  Origin: the judge that a source loads no other module stands in
  `agent-workflow-memory/references/scripts/shared/locations.test.mjs` (`findLoadProblem`) and, weaker, in
  `agent-workflow-memory/references/scripts/kit-lint/rules-table.test.mjs` (its S1 case's two source patterns), each
  mirrored byte-equal into the kit. Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE. Direction: the
  judge moves into `agent-workflow-memory/references/scripts/test-support/`, which both suites reach by
  `../test-support/index.mjs` in both package trees and which the one mirror pair of `references/scripts/` already
  carries. Residual, not live: test code only.
- **GIT-LOCATION-STATES-HAVE-NO-NAMES** — invariant: a value has one definition every user takes. Origin:
  `agent-workflow-kit/tools/git-env.mjs:11` exports `GIT_LOCATION_STATES` as a bare list, so
  `agent-workflow-kit/tools/kit-lint-adopt/run/work-tree.mjs` (`WORK_TREE`, `NOT_A_REPOSITORY`) and about fifteen other
  kit modules spell `'work-tree'` and `'not-a-repository'` themselves. Left by S5 of
  NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE because the user decided it: the approved epic's non-goals exclude a
  kit-wide mass cleanup. Direction: git-env exports a named frozen record and every reader takes it. Residual, not
  live: the spellings agree today.
- **DIRECTORY-SYNC-HAS-THREE-COPIES** — invariant: a helper a second place needs has one definition every user
  imports. Origin: the directory fsync after a durable write stands in
  `agent-workflow-kit/tools/kit-lint-adopt/state/record.mjs` `syncDirectory`,
  `agent-workflow-kit/references/scripts/archives/whole-write.mjs:36,61` and `scripts/release/release-run.mjs:111,126`.
  Their lists of the error codes that mean "unsupported" differ (`EPERM` and `EISDIR` are missing from the first).
  Left by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE because the user decided it: the copies span three
  package trees, and the approved epic's non-goals exclude a kit-wide mass cleanup. The module's narrower list is the
  base's (`3e84151`), kept because the plan preserves its behaviour: a wider list turns a failed step into a note, a
  choice for the one helper. Direction: one exported helper with one list, which every durable writer takes. Residual, not live: the copies are separate code paths.
- **WORK-TREE-MAIN-READ-AS-COMMON-DIR-PARENT** — invariant: a printed instruction names a real place. Origin:
  `agent-workflow-kit/tools/kit-lint-adopt/run/work-tree.mjs` `readWorkTree` takes the main work tree as
  `dirname(commonDir)`. That holds only when the common dir is `<main>/.git`; it is wrong for a bare repository with
  linked work trees, for a main work tree with a separate git dir and for a submodule. There the linked-tree stop, and
  the prune's line, name a directory that is not the main work tree. The behaviour predates the module's move, and S5
  of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE keeps it as part of its Preserved behaviour. Narrow fix: read the
  main work tree from git (the first entry of `git worktree list --porcelain`, which flags a bare main), red first.
  Residual, not live: the instruction is printed text; no write follows it.

- **RESTORE-FAILURE-LINE-PRINTS-AN-ERROR-CODE** — invariant: an error names what failed and its cause. Origin:
  `agent-workflow-kit/tools/kit-lint-adopt/state/restore.mjs` `restoreFile`'s failure line and
  `describeCannotBeRead` (`project/manifest.mjs`), which `keepFile` uses, print `error.code ?? error.message`; for a
  stop of the atomic write door the code is `ATOMIC_WRITE_STOP`, so the line names the door's class and not its cause
  (a symlink, a raced leaf). The behaviour and its bytes predate the module's move, and S5 of
  NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE keeps them as part of its Preserved printed bytes. Narrow fix: print
  the message where the code is the door's own class, red first with a door stop injected into a restore. Residual,
  not live: the file is named and the run stops; only the cause's words are lost.
- **INSTALL-CHECK-WAITS-ON-A-SHRINKWRAP-THAT-IS-NO-FILE** — invariant: a preview ends by itself. Origin:
  `agent-workflow-kit/tools/kit-lint-adopt/run/install-check.mjs:36` checks `package-lock.json` alone before it runs npm,
  and npm waits without end on a FIFO that stands as `npm-shrinkwrap.json` beside it. Left by S1 of
  LINT-FITS-THE-VERSIONS-A-PROJECT-HAS. The contract
  (part lint-install, state 1) names `package-lock.json` alone, nothing is written while it waits, and npm waits on
  the same path in that project's own `npm ci`. Narrow fix: where the shrinkwrap stands and is no regular file, the
  check is withheld naming it, by a revision of that state, with one S25 row. Residual: such a preview is stopped by hand.
- **RUN-LIST-REPEATS-THE-REFRESH-OUTCOMES** — invariant: a value has one definition every user takes. Origin:
  `agent-workflow-kit/tools/upgrade-runlist.mjs:40` spells the six outcomes that
  `agent-workflow-kit/tools/kit-lint-adopt/refresh.mjs:10` exports as `REFRESH_OUTCOMES`, and, from AD-286 (kit 28.26.0)
  on, at :73 the four of `plans`, which `OUTCOME_LINES` of `agent-workflow-kit/tools/plan-approval/record.mjs` prints and whose file reaches a
  writer through its append lane; the other entries but `configs`, which takes `RELAYED_ENSURE_TOKENS` from
  `ensure-vocabulary.mjs`, spell theirs beside their printers in the same way. Left by S1 of
  LINT-FITS-THE-VERSIONS-A-PROJECT-HAS with a named fact: the run list imports vocabulary files alone, so that a
  read-only consumer never reaches a writer, and the contract (part refresh) places the export in `refresh.mjs`.
  Direction: the outcomes move to a file with no imports by a revision of part refresh, and both take them from it.
  Residual, not live: the spellings agree, and `upgrade-runlist.test.mjs:455–460` and `:493–498` pin the run list's six and four.
- **SURVEY-ANSWERS-FOUR-SHAPES-WITH-NO-TAG** — invariant: variants are one union tagged by a discriminant field.
  Origin: `agent-workflow-kit/tools/kit-lint-adopt/project/survey.mjs` `surveyProject` answers four shapes that a
  reader tells apart by the state of their `manifest` and `run` members. Left by S1 of
  LINT-FITS-THE-VERSIONS-A-PROJECT-HAS because the user decided it: the approved part project describes exactly these
  answers. Direction: the part's next revision gives the survey a state of its own, and `run/readiness.mjs` and
  `probe.mjs` switch on it. Residual, not live: every reader checks the members in the order the part states.
- **ADOPTION-MESSAGES-CLAIM-MORE-THAN-THEY-CHECK** — invariant: a printed line claims only what the run established.
  Origin: the diff review of S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE, narrowed in kit 28.4.0 by S1 of
  LINT-FITS-THE-VERSIONS-A-PROJECT-HAS, which corrected the readiness stop, the previews' "nothing is written", the
  uncommitted files' line and the migration's words. Each item below is checked against the code by the story that
  takes this row. Paths under `agent-workflow-kit/tools/kit-lint-adopt/`:
  1. `state/restore.mjs:14` "what this run changed stands as it did before it": a restore brings back a file's bytes,
     and the atomic write makes a new file under the process's umask, so the file's mode can change.
  2. `prune.mjs:29`, `refresh.mjs:129` "pruned", "are rewritten": a writing run that exits 2 is accepted
     (`run/eslint.mjs:108`, spec part run, decision L5), and only the gate run after it judges, so a write that was
     refused over an already current file still reads as done.
  3. `adopt.mjs:24` "the kit's rules are not yet applied", `probe.mjs:15` "run nowhere here": said where a
     precondition stops the adopt or no record stands, though a gate declared by hand may run.
  4. `adopt.mjs:85` "a record stands": said of any node at the record's path, a directory included.
  5. `refresh.mjs:14` "the advisor's kit-lint item offers the adopt": a project with no `package.json` gets no offer.
  6. `adopt.mjs:25` omits fixing the parse error, and `refresh.mjs:17` overlooks that ESLint can suppress an uncommitted
     violation when the current count for the same file and check fits the recorded count.
  7. `project/survey.mjs:9` blames the ignores or the kit's folders where the only tracked file is deleted from disk.
  8. `refresh.mjs:16` "the record matches every check": an edited exception in the settings can leave the fingerprints
     equal; `:73` "whose entries the prune removes": an entry of an ignored file that still exists can survive.
  9. `probe.mjs:18`, `:25`: a link to a valid suppressions file reads as lost, though ESLint follows it and the gate runs;
      the refresh and the prune stop there too (`refresh.mjs:28`).
  10. `prune.mjs:17` calls the suppressions file tracked where `git check-ignore` only says it is not ignored;
      `migrate.mjs:19` advises restoring it from git in a visible deployment, checking neither that nor its tracking.
  11. `run/install-line.mjs:15` says the install writes the lockfile, which npm may be set not to write, and that its
      change is tracked where the project uses git, though git may ignore the file.
  12. `run/eslint.mjs:45` can report "ESLint exit <status>" when the package manager failed before ESLint started, and
      `contradictions.mjs:23` labels blank stdout after a successful `--print-config` run as "(ignored file)" without
      establishing the cause.
  Direction: one story over the module's messages, each true item corrected with its contract. Residual: each
  item names its own condition and effect.
- **COMMIT-GUARD-READ-AS-ARMED-WITHOUT-ITS-EXECUTE-BIT** — invariant: the guard is called armed only where git would run
  it. Origin: `agent-workflow-kit/tools/git-hooks.mjs:115` `readPreCommitState` answers `armed` from the hook's text and
  never reads its execute bit, and git skips a hook that is not executable. The advisor then makes no offer
  (`agent-workflow-kit/tools/recommendations.mjs:1049`) and the adopt says a commit needs the green receipt
  (`agent-workflow-kit/tools/kit-lint-adopt/adopt.mjs:32`), while no commit is checked. Found in the diff review of S5 of
  NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE, which the user's decision keeps out of `git-hooks.mjs`
  (GIT-HOOKS-STATES-HAVE-NO-NAMES). Narrow fix, both parts together: the reader answers armed only over an executable
  hook, and the installer sets the bit over unchanged content too, since it now returns before its `chmod` where the hook
  is already up to date (`agent-workflow-memory/references/scripts/git-hooks/install-git-hooks.mjs:198-205`); red first
  with a hook of mode 0644 that the offered installer must make executable. Residual: the installer sets the bit when it
  writes the hook, so this is reached by a bit taken away afterwards, and by a hook the kit did not write that holds the
  guard line and was never executable, where the advisor refuses to install (`recommendations.mjs:1050-1052`).

- **FAULT-HARNESS-REACHED-PAST-CHECKER-VERDICT-INDEX** — invariant: a file outside a module takes its names only
  through the module's index. Origin: `agent-workflow-kit/tools/coverage-check/block.test.mjs:10` and
  `agent-workflow-kit/tools/release-scan/red-block.test.mjs:10` import `faultEnvironment`, `faultPhrase` and
  `readFaultMarks` from `agent-workflow-kit/tools/checker-verdict/fault-harness.test.mjs`, which reads the module's
  own `./record.mjs` `FAULT_POINTS` (:4), while `checker-verdict/index.mjs:1` exports only `form.mjs`'s names; a
  shared door needs a revision of the checker-verdict contract, which the approved plan of story S1 of
  KIT-WRITES-ONLY-TESTS-THAT-PAY does not carry. Narrow fix: the reach in `block.test.mjs` stands as a settings
  exception in `docs/ai/kit-lint.json` (`agent-workflow/import-through-index`, `off`, that one file) with this row
  named in its reason, its suppression pruned. Direction: a checker-verdict revision exports the fault harness (or
  its fault points) through the index; both suites import it there and the exception goes. Residual exposure, NOT
  live: test code only; the exception turns import-through-index off for the whole of block.test.mjs, so a second
  reach past an index there is not seen until the move.
- **COVERAGE-CHECK-SPAWNS-A-CHILD-PER-ROW** — invariant: a child process runs only for an entry file's wiring, once per
  exit class and stream the entry maps (code rules, Tests). Origin: spec `docs/ai/specs/kit/coverage-check.md` S4
  (:117) and S6 (:119) state their runs "through the spawned command line", so
  `agent-workflow-kit/tools/coverage-check/block.test.mjs` S4 spawns one child per usage row and S6 one per green
  run, where `runCommandLine` in-process would carry every row but one per exit class. Narrow fix: none in a diff
  review (moving the rows in-process changes what S4 and S6 state, an unapproved contract change). Direction: a
  coverage-check revision states S4 and S6 in-process with one spawned run per exit class and stream; its tests
  session moves the rows (or the TEST-SUITE story that rewrites this file carries it). Proof: the suite stays green
  with fewer children, each remaining spawn naming the exit class it wires. Residual exposure, NOT live: test time
  only; every row still asserts its outcome.
- **COVERAGE-CHECK-SUITE-KEEPS-ITS-OWN-FILESYSTEM-PATCH** — invariant: a helper or fixture constant a second place
  needs has one definition every user imports. Origin: `agent-workflow-kit/tools/coverage-check.test.mjs:239-252`
  (`runWithLcovPatch`) patches one filesystem method for one path, the same work as
  `patchFilesystemPath` in `agent-workflow-kit/tools/coverage-check-harness.test.mjs`, which story S1 of
  KIT-WRITES-ONLY-TESTS-THAT-PAY laid for `block.test.mjs`. The suite also keeps its own `SOURCE` and
  `SOURCE_LINES` (:49, :51, equal to the harness's, `UNCOVERED_LINE` being 2 at :50), which the harness exports
  (`coverage-check-harness.test.mjs:65-66`). Narrow fix: none (old code; `coverage-check.test.mjs` is not touched
  by that story). Direction: the suite takes the harness's helper and fixture constants when a story edits it
  first-level.
  Residual exposure, NOT live: test code only; a change of the patch-and-restore order is made twice.
- **STAGE-TEMPLATES-POINT-AT-A-STEP-THEY-DO-NOT-RENDER** — invariant: every pointer in a rendered stage template
  resolves inside the template or names a command that prints it. Origin:
  `agent-workflow-kit/tools/stage-render/stages.json:47,57` render plan-execution steps 1-4 only for the tests and
  the code stages, while steps 2 and 4 they render point at step 6
  (`agent-workflow-engine/references/procedures.md:145,164`), the gates step that story S1 of
  KIT-WRITES-ONLY-TESTS-THAT-PAY made the one home of every rule about runs, so the rendered stage shows a bare
  pointer. Narrow fix: none in a diff review (a stage-render contract change). Direction: a second `steps` entry for
  step 6 in both stages, its spec revised. Residual exposure, NOT live: step 6 stands in the procedures canon, which
  `node agent-workflow-kit/tools/procedures/cli.mjs plan-execution` prints whole; only the rendered page is short.

- **PROBE-LOOP-HAS-TWO-COPIES** — invariant: a helper a second place needs has one definition every user imports.
  Origin: `agent-workflow-kit/tools/coverage-check/red-proof.mjs` (`runBoundProbes`, `classifyProbeRun`,
  `resolveBoundFile`) copies the probe loop of `agent-workflow-kit/tools/core-evidence-red-proof.mjs:98-125`
  (`probeBound`), which the facade does not export; the live spec `kit/review-domain/core-evidence.md` forbids new
  facade exports (Out of scope, :61), and a revision of it belongs to a spec-and-plan session, so TEST-SUITE S1 fixed
  only the coverage arm's copy. Narrow fix: the coverage arm reads a missing bound file by its lstat code, an
  unreadable one as unreadable, and names a timed-out, unstarted or failed run for what it is, a file that fails
  before any test included (its suite
  `coverage-check/red-proof.test.mjs`). Direction: revision 4 of core-evidence exports one probe loop answering tagged
  outcomes, a resolver that tells a missing file by its code (the leaf reads every lstat failure as "does not exist",
  :69-70), a spawn failure kept with its cause (:116 parses it as test output) and a selected test's failure told
  apart from a non-zero exit after it passed (`parseProbeOutput`, :30-47, answers only `baselineGreen`, so both read
  as red in either arm); the coverage arm then imports it. Residual not live: `core-evidence red-proof` prints the
  leaf's old texts, unchanged from before S1, and a run whose selected test passed before a non-zero exit is refused
  as red where it should be refused as failed: the gate refuses either way, only its reason reads wrong.
- **MIRROR-WRITE-FOLLOWS-A-LINKED-PARENT-FOLDER** — invariant: a mirror write lands only inside the repository's
  own real folders. Origin: `scripts/sync-mirrors/mirror-trees.mjs` `readTargetStatus` does not follow a link at a
  target's last part, but the system follows a link among the folders above it, and no walk reads the folders above
  a listed target (`planTemplatesSync`, `planFileSync`) or above a mirror root, so `mirrors.mjs` writes, and under a
  linked mirror root deletes (`isPresent` and `walkFiles` follow the root, `rmSync` deletes through it), through such
  a link in a folder outside the repository. Narrow fix (TEST-SUITE S1): a target that is a link, or stands under a
  path that is no folder, is refused by name before any write, and `walkFiles` refuses every entry of a tree that is
  neither a folder nor a regular file, a link included, on the canon and the mirror side (cells
  `mirror-trees.test.mjs:62-68`, `kit-command-locations.test.mjs:66-69`; a stray mirror link with no canon file takes
  the same `walkFiles` refusal of the mirror root's walk and has no cell of its own). Direction: the mirror families check every
  folder of a target's path the way `generated-region.mjs` `readRegularFile` does, one reader both import.
  Residual not live: the repository tracks no link at all (`git ls-files -s` shows no mode 120000), so no folder
  at or above any mirror target is a link in a checkout.
- **REGEXP-ESCAPE-HAS-THREE-COPIES** — invariant: a helper a second place needs has one definition every user imports.
  Origin: `escapeRegExp` stands in `agent-workflow-kit/tools/repo-lex.mjs:25`, in memory's
  `kit-lint/ignores.mjs:64` and, from TEST-SUITE-FITS-FIVE-MINUTES S1, in memory's
  `test-reporter/reporter.test.mjs:9-11`. A named fact blocks the one definition here: memory may not import the kit
  (`agent-workflow-memory/scripts/package-content.test.mjs:60`), so the one place all three can import is a new
  deployed seed file of memory's shared layer, which moves spec script-family (the tree and its seeds) and spec
  distribution-files (S19's write order, the seed set), and the approved plan of S1 keeps script-family unmoved; so
  the copy stays. Narrow fix:
  none. Direction: a story adds `shared/regexp.mjs` with its suite, the two specs' revisions and the three imports,
  bringing `ignores.mjs` (its environment read at :247) and `repo-lex.mjs` to every rule. Residual not live: the three
  copies escape the same characters but `/`, which only `repo-lex.mjs` escapes, harmless in a `RegExp` source.
- **REPORTER-FATAL-LINE-PAST-THE-KEPT-STDERR-HEAD** — invariant: a heap overflow names itself first in the report.
  Origin: `agent-workflow-memory/references/scripts/test-reporter/reporter.mjs:26,220` keeps the first 4096
  characters of a file's stderr (spec test-reporter:67) and `:171` looks for the `FATAL ERROR: ` line only there, so a
  file that writes more than 4096 characters to stderr before its heap overflow shows its first error head, never the
  fatal line. Narrow fix: none (the spec's head cap is the promise kept). Direction: the reporter keeps the first
  `FATAL ERROR: ` line it meets apart from the capped head. Residual not live: the file still fails and its exit and
  head print; only the cause line is missing.

- **SIZE-REPORT-EXPORTED-NAMES-BREAK-THE-NAMES-RULE** — invariant: every name of a first-level file meets the names
  rule (a function's name starts with a verb). Origin: `agent-workflow-kit/tools/source-size-report.mjs` keeps five
  noun-named exports, `schema1StopBlock`, `unmintedStopBlock`, `schemaMovedLines`, `checkStopBlock` and
  `checkReportLines`, which specs `kit/source-size/judge.md:60`, `index.md:73` (S39) and `record.md:25` name. Kit
  28.0.0 renamed the file's other exports and keys; the maintainer decided on 2026-12-05 that these five stay until a
  task of their own revises the three specs (the third reason form). Narrow fix: none. Direction: a story revises the
  three specs and renames the five with their readers. Residual not live: the names read wrong, every output is
  unchanged.
- **KIT-PACKAGE-SHIPS-ITS-BRIDGES-TEST-FILES** — invariant: a published package ships no test file. Origin:
  `agent-workflow-kit/package.json:52-61` lists `bridges/` and excludes `bin/`, `tools/` and `references/scripts/`
  test files, but no `bridges/**/*.test.mjs`, so the kit's tarball carries the mirrored bridge suites (agy, the
  TEST-SUITE-FITS-FIVE-MINUTES design consult of 2026-12-06, ruled outside that epic's run). Narrow fix: none (a
  package-content change is a release). Direction: the next kit release that edits `files` excludes the bridge test
  files and the package pin suite follows. Residual not live: the shipped tests are inert files a user never runs.
- **KIT-PACKAGE-CONTENT-SUITE-HOLDS-EVERY-PACKAGE-PIN** — invariant: a file holds one concern and a module's tests
  live beside it. Origin: `agent-workflow-kit/test/package-content.test.mjs` (1013 lines, a recorded size in
  `docs/ai/source-size.json`) pins the packed files of every kit module from `test/`; kit 28.0.0 edited it only as a
  dependent file (the tarball names `tools/procedures/review/rules-brief.mjs` and its count line), one line past its
  record. Narrow fix: none (a dependent file keeps its other old breaks). Direction: each module's pins move beside
  the module. Residual not live: the suite runs in CI and the gates, and every pin holds.
- **LENS-READS-WORKTREE-BYTES-NOT-THE-STAGED-TREE** — invariant: every council member judges the staged tree a
  receipt binds. Origin: spec `kit/review-roster/renders.md:23-26`: the read-only review lens reads files from the
  working tree, while the bridges' receipts and the commit guard bind the staged tree, so an unstaged edit can stand
  between what the lens read and what commits (the S4 spec review, codex, declined there as a contract S4 does not
  change). Narrow fix: none. Direction: the lens brief names the staged tree and the orchestrator states that the
  work tree holds no unstaged change before it dispatches. Residual not live: `run-gates --final` and the commit
  guard bind the staged tree, and the stage templates stage every output before the review.
- **PLAN-GATE-CANNOT-MOVE-A-PIN-SUITE** — invariant: a plan can move a suite the plan gate finds by name. Origin:
  `agent-workflow-kit/tools/plan-shape.mjs:305-310` and `agent-workflow-kit/tools/plan-shape-facts.mjs:217-221` ask a
  `modify` row on the package pin suite at its current path, while a move puts a `delete` row there, which no
  `modify` row may share, and judge the created test paths as shipped from today's `files`. So kit 28.0.0 left
  `agent-workflow-engine/test/package-content.test.mjs` in `test/` (its plan's named blocking fact). Narrow fix:
  none. Direction: the gate takes the pin suite at its new path from a `create` row and judges `files` from the
  plan's post-state; the suite moves with that fix. Residual not live: the suite runs at its old path in CI and the
  gates.

- **LOAD-SENSITIVE-BRIDGE-AND-SPAWN-CELLS** — invariant: a suite's verdict does not depend on the host's load. Origin:
  under a host load of about 11-16 the unit-tests gate went red on cells of untouched suites, each green when run
  alone at a quiet host: `antigravity-cli-bridge/bin/agy-review.test.mjs:929,968,1000,1024` (a fed run exits 1);
  measured at the S3 landing of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE (2026-12-04) and again at the kit
  27.1.0 `--final` (2026-12-05). Narrow fix: none; the release runs `--final` at a quiet host. Direction: find each
  cell's fixed timeout or race and make it load-free. Residual not live: a red verdict stops a commit; it never passes
  a defect. The row stays open after TEST-SUITE-FITS-FIVE-MINUTES, whose agy story was dropped (2026-12-15). Its codex
  cells left with S3 of that epic (2026-12-14): the codex suites run every wrapper with no wall-clock timeout; one
  CPU-time bound (`codex-cli-bridge/bin/codex-nested-sandbox.test.mjs:116`). Its release and fixture-scope cells left
  with S5 (2026-12-15): the shipped-change, census and fixture-scope suites hold no test timeout, the shipped-change
  suite's exit-0 and exit-1 children keeping the script's own 30 s git deadline (`PROCESS_DEADLINE_MS` of `agent-workflow-kit/tools/git-process/git-process.mjs`),
  the plan's stated limit; Issue-039's `git-process` cells wait on readiness and exit events, never on a deadline.
- **DIGEST-HELPER-HAS-FOUR-COPIES** — invariant: the kit's sha256-of-bytes helper has one definition every reader
  imports. Origin: `agent-workflow-kit/tools/script-priors/classify.mjs:10` defines `digestOf`, and copies stand at
  `agent-workflow-kit/tools/project-rules/rules-check.mjs:243`, `agent-workflow-kit/tools/jev-facts.mjs:112` and
  `agent-workflow-kit/tools/jev-skill.mjs:58`, files the kit 27.1.0 change did not touch (its plan's named undone
  part). Narrow fix: none; the four bodies compute the same sha256 hex digest. Direction: one shared helper, each copy
  replaced by its import with the next edit of its file. Residual not live: every copy computes the same digest.
- **HISTORY-READER-TAKES-ANY-PATH-STRING** — invariant: a manifest path the release-check reader takes is in the family
  grammar. Origin: `agent-workflow-kit/tools/script-priors/release-check/git-history.mjs:82` checks only that a path is
  a string, so a path such as `./run.mjs` passes and drops out where today's manifest lacks it, while the grammar
  lives unexported in `agent-workflow-kit/references/scripts/family.mjs:21-22,28` (codex, the kit 27.1.0 diff review).
  Narrow fix: none; exporting the check changes a deployed body (new catalog rows, a memory release). Direction:
  `family.mjs` exports its path check with its next body change, the reader takes it and S9 of spec `kit/script-priors`
  gains its cells. Residual not live: `readFamily` refuses such a path, and the family suites, older than the start
  commit `2292ebe`, run it in every commit's gates and CI, so no release commit holds one.
- **FLAT-FIXTURE-PATHS-BUILT-BY-HAND** — invariant: the flat fixtures' folder and path shape have one definition every
  suite imports. Origin: `scripts/testing/flat-release.mjs:10,17` holds them, yet suites still build the path by hand:
  `agent-workflow-kit/test/upgrade-spec-layer.integration.test.mjs:31,45`,
  `agent-workflow-kit/tools/git-hooks.test.mjs:524,576`, `agent-workflow-kit/tools/apply-danger-check.test.mjs:1437,1477`,
  `agent-workflow-kit/tools/recommendations.test.mjs:3207`, `agent-workflow-kit/tools/family-registry.test.mjs:404`
  (the lens, the kit 27.1.0 diff review; those files were dependent or untouched there). Narrow fix: none. Direction:
  each site takes `fixtureRoot` and `readPriorBody` with its next first-level edit. Residual not live: the fixtures do
  not move, so every hand-built path still resolves.
- **METADATA-VERSION-HAND-WALK-HIDES-THE-VERSION** — invariant: no formatting of a member's `SKILL.md` hides the
  installed version a never-downgrade gate or a version reader decides on. Origin: `agent-workflow-kit/bin/install.mjs:98`
  and `agent-workflow-memory/bin/install.mjs:114` walk the frontmatter by hand and read a blank line or a column-0
  comment after `metadata:` as no version, so the gate lets an older runner overwrite a newer install;
  `agent-workflow-kit/tools/manifest/validate.mjs:110-127` (the kit's `status` reads an installed member's version
  through it) and `scripts/release/version-sync.mjs:100-116` skip blank lines but end the block at a column-0 comment
  and read no flow-style or quoted-key `metadata` (codex C15, C16, C20 and the consult, the kit 28.0.0 diff review). Narrow fix: the engine's installer reads its
  installed `capability.json` (`agent-workflow-engine/bin/install.mjs`, `readInstalledVersion`; cells "reads the
  installed version from capability.json" in `bin/install.test.mjs`). Direction: the kit and memory installers read
  their installed `capability.json` the same way; the validator and version-sync stop walking YAML by hand. Residual
  not live: the packages write their own `SKILL.md` with neither a blank line nor a comment there, so only a hand edit
  reaches it.
- **ENGINE-HELP-SYMLINK-PROMISE-IS-WIDER-THAN-ITS-CHECK** — invariant: the installer's help and README promise only
  what its symlink guard checks. Origin: `agent-workflow-engine/bin/install.mjs:207` (help) and
  `agent-workflow-engine/README.md` say init "never writes through a symlink", while `assertContainedRealPath` checks
  the target folder and what lies below it, never the target's parent folders (codex C27, the kit 28.0.0 diff review,
  minor; the sentence predates this story). Narrow fix: none here (README is not a file of this story). Direction:
  both texts say "never writes through a symlink at or below the target folder". Residual not live: a parent folder
  that is a symlink is the user's own layout, and the write lands where that layout points.
- **KIT-FOLDER-CRLF-COPY-READS-EDITED** — invariant: a kit-folder file holding a shipped body reads "matches a body an
  earlier release shipped" whatever line ends its checkout gave it. Origin:
  `agent-workflow-kit/tools/script-priors/classify.mjs:12-16` digests raw bytes, so a visible deployment checked out
  under `core.autocrlf` holding a shipped body with CRLF line ends reads `custom` (spec `kit/script-priors`, its stated
  limit). Narrow fix: none; the write and the token equal a prior's, only the line's head differs. Direction: decide
  with a design consult whether the classifier reads a CRLF copy, as the flat move does (`retired.mjs:11`). Residual not
  live as a wrong write: the file is refreshed to the bundled body either way.
- **DISTRIBUTION-FILES-SUITES-NOT-IN-CI** — invariant: the publish job runs every kit suite the gate matrix runs.
  Origin: `.github/workflows/_publish-one.yml:189` lists no `tools/distribution-files/*.test.mjs`, a gap that
  predates kit 27.1.0, while the gate matrix runs them before every commit. The CI half closed in kit 28.2.0: CI's
  test step runs the suite list (`scripts/testing/suite-list/`), which refuses an unreached tracked test file.
  Narrow fix: none (the publish step keeps its globs by spec `testing/suite-list`, Out of scope). Direction: the
  publish list takes the folder. Residual not live: no commit lands without the gate matrix's run.
- **PACKAGE-FILES-PINNED-BY-HAND-IN-MOUNT-MASKS** — invariant: what the package ships is proven from the packed list in
  one suite; no suite pins a copy of `package.json` `files`. Origin: `agent-workflow-kit/tools/mount-masks.test.mjs:144`
  (S15 of spec `kit/review-domain/sandbox-masks`) pins the exact `!tools/` negations, a third hand copy of the files
  fact (earlier: `docs/ai/history/2026-10.md:724`, `docs/ai/history/recent.md:4369`); the kit 27.1.0 plan's readers
  sweep missed it and its plan was amended for it. Narrow fix shipped in kit 27.1.0: the pin and the title take `!tools/script-priors/release-check/**`. Proof: S15 red before the fix on the staged
  `package.json`, green after; `package-content.test.mjs:963` counts the packed list without the leaf. Direction: a
  sandbox-masks revision of S15 moves its "the package ships it" clause to the packed list, the cell removed, the suite
  then first-level. Residual not live: the next `!tools/` exclusion turns the cell red again, before any commit.
- **SHARED-LINT-FAMILY-EDIT-MOVES-EVERY-ID** — invariant: a release moves the recorded state only of the checks whose
  rules it changes. Origin: `agent-workflow-kit/tools/kit-lint-adopt/state/fingerprint.mjs` `hashSharedFiles` hashes the shared lint family
  files into every id's fingerprint, so a change of `settings.mjs` or `kit-config.mjs` (S1 of
  NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK) marks every id changed and the refresh records every id's violations in
  the uncommitted files its preview names, though only three ids changed their rules. Narrow fix: none; the kit's
  27.0.0 changelog and AD-251 say so. Direction: a fingerprint over what an id's rules read, never the whole family.
  Residual not live: the refresh names those files before its yes, and a violation it records is the user's own,
  already standing.
- **ERROR-ALONE-PASSES-THE-SETTINGS-READER** — invariant: an exception's setting replaces a kit check's options with
  options, or turns it off. Origin: `agent-workflow-memory/references/scripts/kit-lint/settings.mjs:68` admits any array
  opening with `error`, so `["error"]` passes and replaces the kit's options with the check's defaults, which a reader
  takes for no change (V11 of the NAME-AND-CYCLE design). Narrow fix: none; the theme and the upgrade text name `off`
  or `error` followed by all of the check's options. Direction: the reader refuses an `error` with no option for a check
  whose kit setting carries options. Residual not live: no kit text writes the form.
- **FIND-README-ROW-MATCHES-BY-INCLUDES** — invariant: a suite's README row finder takes the row the command opens.
  Origin: `agent-workflow-kit/test/recommendations-language-contract.test.mjs:52` finds a row by `includes`, where the
  `agents` and `recipes` rows were anchored by `startsWith`, so a row that only mentions a command can be taken (codex,
  the re-check of S3 of PROMPTING-COMMAND-REACHES-THE-USER). Narrow fix: none; the file was a dependent one in S1 of
  NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK. Direction: anchor the match on the row's opening cell, with the next edit
  of that suite. Residual not live: today each command's first matching row is its own.
- **KIT-LINT-IGNORES-SUITE-KEEPS-A-THIRD-GIT-ENV** — invariant: a fixture git environment has one definition. Origin:
  `agent-workflow-memory/references/scripts/kit-lint/ignores.test.mjs:21-25` builds its own hermetic git env and
  checked run beside `makeFixtureGit` of `scripts/testing/fixture-git.mjs`, which S1 of
  NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK gave the rules-table and kit-run suites; the suite was untouched there.
  Direction: the suite takes `makeFixtureGit` with its next edit. Residual not live: a test helper, each copy hermetic.
- **ATOMIC-WRITE-FAILURE-LEAVES-AN-UNNAMED-TEMP-FILE** — invariant: a failed contained write names the temporary file it
  left, or leaves none. Origin: `agent-workflow-kit/tools/atomic-write.mjs` (`writeContainedFileAtomic`): the `wx` write of
  the temporary file stands outside the `try`, so a write that breaks off part way throws with the file left and unnamed,
  and the `catch` runs `rm(tmp)` unguarded, so a failing removal replaces the first error and leaves the file too; only a
  published `createOnly` write answers `tmpLeftBehind`. Narrow fix (the contract of `core-seeds`, story S1 of
  PROMPTING-COMMAND-REACHES-THE-USER): its failure line says such a file may stand beside the hook and promises no name.
  Direction: the typed stop carries the path, the first error kept as its cause. Residual not live: the target stays
  whole; the leftover is an inert file beside it. Named by codex in the spec review's second round, 2026-12-03.
- **SETTINGS-WRITE-NEVER-DETECTS-A-CONCURRENT-EDIT** — invariant: a settings write of the kit loses no edit made between its
  read and its write. Origin: `agent-workflow-kit/tools/core-seeds/apply.mjs` (`removeEntries`) composes the file from the
  plan's snapshot and writes it in place, as every harness writer does (`agent-workflow-kit/tools/gate-hook.mjs`,
  `agent-workflow-kit/tools/velocity-profile.mjs`, the hook writer), and none locks the file or compares it first. Narrow
  fix: the contract of `core-seeds` declares it. Direction: one guarded write shared by all of them, or none; a compare
  before the write only narrows the window. Residual not live: it takes another program's edit inside one run's few
  milliseconds. Raised by codex in the diff review of S1 of PROMPTING-COMMAND-REACHES-THE-USER, 2026-12-03.
- **WRITERS-READ-AN-EMPTY-CWD-AS-THE-CURRENT-PROJECT** — invariant: a command given an empty `--cwd` value is a usage error, never
  a run over the current folder. Origin: `agent-workflow-kit/tools/gate-hook.mjs:610`, `cheap-agents.mjs:228`, `ack-write.mjs:182`,
  `state-block-hook.mjs:132`, `gates-init.mjs:784`, `commit-guard.mjs:377`, `coverage-check.mjs:327` and
  `run-gates.mjs:364` refuse an absent value only (`ensure-configs.mjs:58` refuses an empty one). Narrow fix: `core-seeds` refuses
  it (S13). Direction: one directory argument reader. Residual not live: the kit's own lines always name the folder; an empty value
  comes from an unset shell variable, and gate-hook, cheap-agents, ack-write, state-block-hook and gates-init preview by default. Raised by codex, diff review of S1 of PROMPTING-COMMAND-REACHES-THE-USER, 2026-12-03.
- **CHECKOUT-FROM-BEFORE-THE-REMOVAL-HOLDS-THE-OLD-ENTRIES** — invariant: no tree stands with the core entries beside a
  hook that no longer asks on them without its user having chosen it. Origin: where `.claude/settings.json` is tracked and
  `.claude/hooks/` is not, a checkout of a commit from before the removal, and a work tree `worktrees provision`
  (`agent-workflow-kit/tools/worktrees.mjs`) makes from one, take the old entries from git and the new hook from the main
  tree. Narrow fix: the `core-seeds` note and contract declare it, and the item offers the removal in that tree. Direction:
  provision reports it at creation. Residual: in that tree an entry approves what the hook no longer asks on, until the
  item is taken. Raised by the lens in the diff review of S1 of PROMPTING-COMMAND-REACHES-THE-USER, 2026-12-03.
- **GATE-HOOK-MESSAGES-DOUBLE-THE-KIT-PREFIX** — invariant: one message carries the kit's prefix once. Origin:
  `makeGateHookError` (`agent-workflow-kit/tools/gate-hook.mjs`) prefixes every message, and
  `agent-workflow-kit/tools/core-seeds/apply.mjs` composes new errors from such messages, so a stop after the first write
  can show `[agent-workflow-kit]` twice. Narrow fix: none, cosmetic. Direction: the prefix is added where the line is
  printed. Residual not live: text only. Raised by the lens in the diff review of S1 of PROMPTING-COMMAND-REACHES-THE-USER,
  2026-12-03.
- **SPEC-CHECK-PLAN-REFUSAL-HIDES-THE-NAME-CAUSE** — invariant: a refusal names the fact that caused it. Origin:
  `agent-workflow-kit/tools/spec-check-cli.mjs --plan` answers only "is not an in-flight plan" for a plan whose NAME holds
  `PROMPT`, `prompt` or `handoff`, which `agent-workflow-kit/tools/plan-files.mjs:25-35` counts as scratch; a queue row
  named PROMPTING-* led straight into it (2026-12-02). Narrow fix: none, the plan was named otherwise. Direction: the
  refusal says the name marks the file as scratch and which word did. Residual not live: the gate refuses, never passes.
- **MIGRATION-ESLINTRC-CUT-READS-ONLY-A-REGULAR-FILE** — invariant: the eslintrc cut of the kit's migration fails
  closed: any entry by an eslintrc name that lstat finds, a symlink included, counts as an eslintrc config. Origin:
  `agent-workflow-kit/tools/kit-lint-adopt/migrate.mjs` (`readLegacyConfigs` through `isRegularFile`,
  `project/survey.mjs`, lstat with no follow), as contract `docs/ai/specs/kit/kit-lint-adopt/migrate.md` states ("a regular
  file"); a symlinked `.eslintrc.json` (a shared monorepo config) with no flat config passes the cut, the preview
  prints the install line, and after the move ESLint 10 cannot read the config an older ESLint followed. Narrow fix:
  `lstatNoFollow(...) !== null` for the legacy names, the contract's sentence with it. Proof: a `migrate.test.mjs`
  cell over a symlinked `.eslintrc.json` and no flat config, red before the fix (the install line printed), green
  after (the eslintrc stop). Residual not live: no user is known to symlink an eslintrc; the preview prints, before the
  yes, that the move may turn the project's own lint red (`migrate.mjs:23`), so the breakage is disclosed, and the
  project's own lint run shows it after the install.
- **LOCKFILE-WRITTEN-FROM-AN-INSTALLED-TREE** — invariant: the tracked `package-lock.json` installs with `npm ci`
  under the runners' npm. Origin: story S3 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED wrote the lock from this
  host's installed tree, so it held only the `linux-x64-gnu` entry of the 21 `@unrs/resolver-binding-*` optional
  dependencies of `unrs-resolver` (which `eslint-import-resolver-typescript` and `eslint-plugin-import-x` depend on);
  the local `npm ci` passed, and the first runner to see it, the kit 24.4.0 publish run (npm 11.19.1), refused it at
  "Install the root devDependencies" ("Missing: … from lock file") before any publish. Narrow fix: the lock
  regenerated with `npm install --package-lock-only --ignore-scripts` in a copy with no `node_modules` (the 20 missing
  entries added), proved by `npx npm@11.19.1 ci --ignore-scripts` red on the old lock and green on the new. Direction:
  a gate that runs `npm ci --dry-run` under the runners' npm (the publish workflow installs `npm@^11.5.1`) over a copy
  with no `node_modules`, before a release. Residual: not live after the fix; a later lock edit from an installed
  tree can drop entries again, caught by CI after the push.
- **ROUTER-BUDGET-NUMBERS-ARE-COPIED-INTO-CELLS-AND-SCENARIOS** — invariant: a setting lives once, in its one
  definition. Origin: the two router-plus-mode budgets live once in `agent-workflow-kit/test/mode-budgets/index.test.mjs`
  and every cell imports them (S1 of PROMPTING-COMMAND-REACHES-THE-USER, 2026-12-03); the history sentences of
  advisor-skip still copy them; story S4 of
  CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED found the copies only in the full matrix and moved each by hand. The
  revision-1 sentence of `docs/ai/specs/kit/advisor-skip.md:83` now reads "the 52224-byte budget of that time ...
  (54272 from revision 2)", a history line patched rather than named. Direction: scenarios name the budget by its constant,
  never its number. Residual: not live; no test reads a copied number, so a stale one misleads only a reader of the
  contract.
- **KIT-LINT-GATE-HAS-NO-CHANGED-LINES-CHECK** — invariant: a change cannot add a violation of a kit check that a fix
  in the same file offsets unseen. Origin: decision L5 of `docs/plans/CODE-RULES-design-decisions.md`; the kit's lint
  gate (`agent-workflow-kit/tools/kit-lint-adopt/gate.mjs`, `KIT_LINT_BODY`) counts violations per file and per check
  through ESLint's suppressions, so within one change a fix can offset a new violation of the same check in the same
  file, and the suppressions file then does not change at all. Narrow fix in S4: the guarantee states the case, and
  the diff review reads the code change for it (spec kit-lint-adopt, the guarantee). Direction: a changed-lines check (a second run without suppressions over a
  diff base, a kit checker over ESLint's JSON). Residual: live only as the stated case; a review reads for it.
- **KIT-LINT-EMPTIED-RUN-SET-LEAVES-SUPPRESSIONS-ENTRIES** — invariant: the suppressions file holds entries only for
  files the gate runs on. Origin: spec kit-lint-adopt Out of scope ("an emptied run file set over a suppressions file
  that still holds entries"); an empty run file set stops the adopt and the refresh at the survey (`surveyReadiness`
  in `agent-workflow-kit/tools/kit-lint-adopt/run/readiness.mjs`), so no refresh prunes the entries left, while
  `applyPrune` (`agent-workflow-kit/tools/kit-lint-adopt/prune.mjs`) has no such check and starts ESLint over no file.
  Direction: the prune and the refresh state the empty run set and remove its entries. Residual: inferred, not run:
  the declared gate's own run over no file most likely exits 2, so the gate turns red, loudly, until a run file
  stands again or the user removes the gate.
- **KIT-LINT-PREVIEW-OFFERS-AN-APPLY-OVER-AN-UNPARSED-FILE** — invariant: a preview ends with its apply line only
  where the apply can go on. Origin: `agent-workflow-kit/tools/kit-lint-adopt/adopt.mjs` `describePreview` lists the
  files that do not parse and still ends with the `--apply` line at exit 0, as part adopt states, while `runSteps`
  stops on them at the count step; `cli.mjs`'s help reads exit 0 as a preview that can go on. Direction: a file that
  does not parse becomes a precondition of the preview, each listed with the sentence that the kit's rules stay
  unapplied for it until it is listed in the settings' ignores, no apply line, exit 1 (part adopt and S10 revised).
  Residual: not live; the preview lists each such file, and the apply stops before any write, naming it.
- **KIT-LINT-PRUNE-STOPS-BEYOND-ITS-SCENARIO** — invariant: every outcome a mode answers is named by its contract.
  Origin: after an adopt whose project then removes its `package.json`, the advisor renders nothing while the gate
  stays declared, the refresh answers `stopped` at the survey's package.json stop (`surveyReadiness` in
  `agent-workflow-kit/tools/kit-lint-adopt/run/readiness.mjs`), and the prune (`applyPrune` in
  `agent-workflow-kit/tools/kit-lint-adopt/prune.mjs`) reads the absent manifest as no layout stop and runs ESLint;
  no scenario names that case. Narrowed by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE: S15 of spec
  kit-lint-adopt (revision 4) names every stop the prune answers, `prune.test.mjs` binding it. Direction: part
  refresh names the removed-manifest case with a scenario. Residual: not live; each stop prints its cause line and
  writes nothing.

- **LINKED-WORK-TREE-GETS-NO-ROOT-DEVDEPENDENCIES** — invariant: a linked work tree of this repository runs every
  suite its main tree runs. Origin: story S3 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED made the root
  `package.json` hold devDependencies (the packages `kit-lint/pins.json` pins) that the kit-lint and lint-plugin
  suites import, and the work-tree provision lays no `node_modules`, so in a fresh linked tree those suites fail on a
  missing package. Direction: the provision runs `npm ci --offline` at the tree's root once its `package-lock.json`
  stands, and names the step it ran. Residual: live in a fresh linked work tree of this repository: its kit-lint and
  lint-plugin suites fail on the missing package until `npm ci --offline` runs at that tree's root, loudly, by the
  package's name; every other suite needs no package.

- **NO-DEFAULT-EXPORT-FILES-MATCH-UNLIKE-THE-OTHER-SETTINGS-PATTERNS** — invariant: every path or pattern of the kit
  lint settings means one thing. Origin: `agent-workflow-memory/references/scripts/lint-plugin/no-default-export.mjs:19`
  matches `options.defaultExportFiles` with raw `matchesGlob`, while `exceptions[].files` and `ignores` go through
  `matchesFilePattern` of `kit-lint/ignores.mjs` (escapes, dot segments), so `app/\[slug\]/page.tsx`, and
  `**/main.ts` against `.storybook/main.ts`, exempt nothing (the lens, the diff review of CODE-RULES S3). Direction:
  `makePluginOptions` resolves the option against the run's files through `matchesFilePattern`, and the rule compares
  exact paths; spec lint-plugin's `no-default-export` bullet is revised from "paths or patterns" to exact paths in the
  same change, with S8 cells for a bracketed path and a dot-folder file. Residual: none live; S3 ships no release and
  no project runs the kit's lint before story S4.

- **ARROW-FUNCTIONS-MISSES-A-DEFAULT-EXPORTED-OVERLOAD-SET** — invariant: an overload set's implementation is never
  reported by `agent-workflow/arrow-functions`. Origin:
  `agent-workflow-memory/references/scripts/lint-plugin/arrow-functions.mjs:17-22` unwraps only
  `ExportNamedDeclaration`, so the implementation of an `export default function f` overload set, in a file the
  `no-default-export` option exempts, is reported (agy, the diff review of CODE-RULES S3). Direction: unwrap
  `ExportDefaultDeclaration` too, match a nameless declaration only beside nameless default overloads, with an S3
  cell. Residual: none live; S3 ships no release.

- **HOOK-LINE-SAYS-THE-HOOK-RUNS-EVERY-PLACED-FILE** — invariant: a placement report states only what the hook does.
  Origin: `agent-workflow-kit/tools/distribution-files/scripts.mjs:104` `hookLine` tells an upgrade that placed only
  the kit-lint and lint-plugin files that the commit hook runs them, which story S3 of
  CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED does not wire (codex, its diff review). Direction: S4 corrects the
  hook-run wording and its contract (`distribution-files`, part scripts) before its release. Residual: not live in a
  published release, since S3 ships nothing. S4 must correct the hook-run wording and its contract before release,
  with tests for a project where the lint gate is not declared.

- **KIT-LINT-SETTINGS-REFUSE-A-PATTERN-OPENING-WITH-AN-ESCAPE** — invariant: the settings reader refuses as absolute
  only an absolute path. Origin: `agent-workflow-memory/references/scripts/kit-lint/settings.mjs:21` refuses every text
  for which `win32.isAbsolute` holds, so a correct relative pattern opening directly with an escape (`\!x.js`,
  `\[id\].ts`) is refused as absolute, while its `./` form (`./\!x.js`) passes (found while folding the escaped-`!`
  fix of the diff review of CODE-RULES S3). Direction: refuse a drive or UNC root and a leading `/`, read a leading
  backslash as an escape, with S4 cells. Residual: none live; S3 ships no release, and the `./` form names such a file.

- **RULES-GATE-NAMES-THE-INSTALLED-HOME-TWICE** — invariant: a location lives once, in its one definition. Origin:
  this repository's `project-rules` gate in `docs/ai/gates.json` and the commit hook's rules line in
  `.git/hooks/pre-commit` both type the installed kit's home `/home/user/.claude/skills/agent-workflow-kit` (story S2
  of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED moved the gate there, so the gate and the hook judge the deployed
  rules with the deployed kit while a story adds a theme the installed kit does not yet know). Direction: the gate
  takes the installed home from the one place the hook installer reads it, or returns to the repository's own tool
  once S4 ships the code themes and this host upgrades. Residual: none live; a move of the installed home breaks both
  lines at once, loudly, and the installer rewrites the hook line.

- **APPEND-APPROVAL-ACCEPTS-A-START-GROUND-WITH-NO-STORIES** — invariant: an approval entry is appended only with
  its whole start ground. Origin: `agent-workflow-kit/tools/plan-approval/record.mjs` `appendApproval`'s usage guard
  checks `start.own` and `start.otherPlans` for an approval entry but not `start.stories`, and `checkStoryStart`
  (`agent-workflow-kit/tools/plan-shape-ownership.mjs`) defaults it to `[]`, so a direct caller that omits it reads a
  cross-epic shared overlap as a wait (codex and agy, the diff review of PLANNED-CLAIM S1). Direction: the guard
  also requires `Array.isArray(start.stories)`, with a cell beside the S12 door cells of
  `plan-approval/cli.test.mjs`. Residual: none live; the one approval-origin caller, `recordApproval`, passes the
  verdict's stories.

- **RULES-MODE-SIZE-ROUTE-RUNS-THE-RULES-ENSURE-FIRST** — invariant: a request that only changes a size limit writes
  no rules file and no rules record. Origin: `agent-workflow-kit/references/modes/rules.md:9` (step 1 runs the
  `--only rules` ensure before any route) against `:16` (the size route ends with no merge or record), so a kit file
  the opening ensure refreshes beside a local file leaves a merge pending that the route never finishes. Pre-existing
  since the size route was added; story S1 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED makes it no worse (a
  pending theme writes no record). Direction: the mode picks the size route before the opening ensure. Residual: the
  opening ensure replaces any differing kit body, so the size route can leave a merge pending even without a new
  release; the next upgrade's rules ensure answers pending for it, and the check stops on it only where a digest
  moved.

- **RULES-CHECK-HOLDS-THE-PROOF-AND-THE-VERDICTS-IN-ONE-FILE** — invariant: one concern per file, its suite beside
  it. Origin: `agent-workflow-kit/tools/project-rules/rules-check.mjs` holds the record reader and the verdicts and,
  from revision 16 of the project-rules contract, the rule-unit reader and the merge proof; its paired
  `rules-check.test.mjs` stands at 575 lines, a recorded size exception (CODE-RULES S1). Direction: the unit reader
  and the proof move to a module of their own behind `rules-check.mjs`'s exports, their S41-S43 cells with them; a
  new module is a contract change, so it rides the spec review of a later story of
  CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED. Residual: none live; the size record holds the file at 575.

- **PROOF-READER-LINE-STRIPS-THE-SHARED-READER-ADVICE-BY-ITS-WORDING** — invariant: the merge proof's refusal
  carries no advice, and no module copies another's message text. Origin:
  `agent-workflow-kit/tools/project-rules/rules-check.mjs:171` cuts the reason of `tokenizeMarkdown`
  (`agent-workflow-kit/references/scripts/shared/markdown-blocks.mjs:85`, `:129`) at its literal ` Separate them:`
  and ` Close it with`, so a rewording there leaks the reader's advice into the `reader` line, and the S43 cell's
  no-advice pattern names neither word. Direction: the shared reader states its fact and its remedy apart (a field
  of the error it throws), and the proof names the fact only. Residual: none live; today's two messages are cut.

- **POSTURE-SETTING-DEFAULT-DERIVES-FROM-THE-POSTURE-BLOCK** — invariant: a bridge's posture default is written once
  in its manifest. Origin: `antigravity-cli-bridge/capability.json:8` (`posture.model`) and `:214`
  (`settings[AGY_MODEL].default`) hold the same value, as do the codex and judge manifests. Narrow fix, shipped with
  AGY-DEFAULT-IS-GEMINI-4-HYDROGEN-HIGH S1: their equality is held by S6 of spec `bridges/bridge-settings`
  (`agent-workflow-kit/tools/bridge-settings-model.test.mjs`) and the judge's `jev-ask.test.mjs`. Generalization: a
  posture-kind setting derives its default from the posture block, a family schema change landed with the next real
  codex and judge release (a changed bridge file forces a bump, `scripts/release/bridge-baseline.mjs:81-82`, and a
  release that changes nothing for a user is not shipped, by the story-sessions rule).
  Residual, NOT live: a move that edits one field turns S6 red before any release. Raised by the S1 design consult
  (codex), 2026-11-26.

- **STAGE-WRITER-START-PROMPT-WITH-NO-GIT-DIRECTORY** — invariant: the stage writer and its contract name the same
  trees for the start prompt. Origin: `agent-workflow-kit/tools/stage-render/cli.mjs:93` (`isMainTree(null)` holds, so
  `--write` where git answers no git directory prints the start prompt) against stage-render's next-session part ("in
  a main tree (its git directory equal to its common directory) alone"). Resolved at the next stage-render revision:
  the contract reads "outside a linked work tree" (the lens) or the code requires a git directory (codex, agy); story S5
  diff review of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN. Residual, NOT live: a project with no git directory has
  no linked work tree, and the prompt it prints renders.

- **UNINSTALL-NAMES-NO-KIT-HOOK-BUT-THE-GATE-HOOK** — invariant: every kit hook that can be wired is named in
  uninstall's settings edit. Origin: `agent-workflow-kit/tools/uninstall.mjs`, `REPORTED_HOOKS`, which holds the gate hook,
  since story S5's diff review the stage write guard, since kit 28.12.0 the agent model report and since kit 28.13.0 the
  memory note check; the state-block `Stop` hook (`.claude/hooks/state-block-guard.mjs`) is not named, nor is any kit hook
  file removed but the gate hook's. Narrow fix shipped: each settings file, the project's or the local one, that mentions one
  of the four is reported with one hand edit for all of them (`uninstall.test.mjs`, `spec:agent-model-report/S12` and
  `spec:memory-note-check/S15`). Residual, NOT live: after an uninstall the state-block hook keeps warning on closing blocks
  until its entry is removed by hand; it never blocks.

- **WORKTREES-SUITES-EACH-BUILD-THEIR-OWN-REPO** — invariant: the work-tree suites build their fixture repository and
  run the CLI through one test-support module. Origin: a `makeRepo` of its own in 21 `agent-workflow-kit/tools/worktrees-*.test.mjs`
  suites besides `worktrees.test.mjs:47`, each a near copy (`worktrees-record.test.mjs:70`, `worktrees-landing.test.mjs:31`);
  so story S3's provision cells (plan-approval S9, stage-render S7) stay in `worktrees.test.mjs` beside its provision
  helpers rather than one more copy. The same three-line `sh` change (`stripGitLocationEnv` and `delete
  env.NODE_TEST_CONTEXT`) is copied into about 23 of those suites (the lens, S3 diff review). Residual, NOT live: a
  fixture change is made in each copy by hand.

- **APPROVAL-RECORD-FOLLOWS-THE-RECEIPTS-OVERRIDE** — invariant: the plan approval record is a guard input and lives
  in the checkout's git directory, never at a path a seam names, as commit-guard already reads its own stores
  (`agent-workflow-kit/tools/commit-guard.mjs:326`). Origin: `plan-approval/record.mjs:82-85` resolves the record beside
  the receipts the resolver answers, which honours `AW_REVIEW_RECEIPTS` (`core-evidence-receipts.mjs:10`). Narrow fix
  shipped by story S3 of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN: `worktrees provision` refuses before its first
  write while the variable is set (plan-approval S9). Residual, NOT live: a satellite session run with the variable set
  reads the shared file and refuses a plan with a contract row (fail-closed); with the variable set the record can lie
  outside the git directory. The generalization needs a record-location parameter through `readApproval`,
  `appendApproval` and the append lane (the Fable seat, S3 diff review design consult).

- **ROLLBACK-OWNERSHIP-IS-PROVEN-BY-PATH-AND-KIND** — invariant: the enforcement rollback removes only a file this apply
  published, never one another writer put at its path. Origin: `agent-workflow-kit/tools/git-hooks.mjs:243` (`intact(rel)
  && isFile(...)`), `atomic-write.mjs:211-212` (the write returns no identity); a device and inode can be reused, so an
  identity needs its bytes too (the lens, S4 spec review). Residual, NOT live: a created file replaced by another regular
  file before the rollback is removed, and a file the rollback leaves can stand beside a removed dependency, each left
  file named: a refused unlink of the installer goes on to remove `shared/index.mjs`, leaving an installer that cannot
  load and hiding the enforcement re-offer (codex, the re-read of the last round; `git-hooks.test.mjs:250-262`,
  `recommendations.mjs:1055`); the repair is the upgrade's next run. Raised in the S4 spec review (codex, the lens);
  folding it bred new states, so it was subtracted to this row, and the maintainer ruled on 2026-11-23 to keep the
  rollback as it is. `git-hooks.md:41` "removes exactly the files this run created" overstates the same check.

- **ROLLBACK-TEXTS-PROMISE-A-WHOLE-ROLLBACK** — invariant: a shipped rollback text names each file the rollback leaves.
  Origin: `agent-workflow-kit/references/modes/recommendations.md:42` ("an install it refuses removes the scripts this
  apply copied"), `agent-workflow-kit/references/modes/bootstrap.md:29` (exit 6 "leaves no script"), pinned by S37
  (`agent-workflow-kit/test/recommendations-language-contract.test.mjs:91`), the git-hooks part's Shipped text bullet and
  its sentences at `git-hooks.md:21` ("all or nothing") and `:45` ("leaves the tree as the advisor read it").
  Pre-existing since revision 17 (an unremovable file is left and named). Residual, NOT live: a rollback that fails
  partway is described as whole, and a left file can hide the enforcement re-offer.

- **TEST-DEPLOYED-ORDER-HELPERS-COPIED** — invariant: the suites read the deployed scripts' write order and the
  installer's import closure from one test-support module whose order is computed apart from the writers' own.
  Origin: story S4 of EVERY-LOCATION-IS-NAMED-ONCE moved the two suites it grew (`git-hooks.test.mjs`,
  `apply-danger-check.test.mjs`) onto `agent-workflow-kit/tools/git-hooks-harness.test.mjs`; copies of the order loop
  stand in `agent-workflow-kit/tools/distribution-files/scripts.test.mjs:43-50`, `scripts-component.test.mjs:37-44`,
  `scripts-adr-store.test.mjs:65-67` and `agent-workflow-kit/test/composed-lines-ux.test.mjs:259-261`, each adding the
  installer → `shared/index.mjs` edge by hand, now dead; three under the false comment "Revision 31 gives the installer
  its shared index import before the bundled body carries it" (`scripts-component.test.mjs:30`,
  `scripts-adr-store.test.mjs:65`, `composed-lines-ux.test.mjs:259`). Narrow fix: those suites import the harness, the hand-added
  edge and the comment removed; memory's `agent-workflow-memory/scripts/kit-folder.test.mjs:170` keeps its own copy
  (memory imports nothing from the kit). Proof: the suites green, the harness's order not the writers' function.
  Residual exposure, NOT live: a copy can drift from the writers' order and stay green on its own. Raised in the S4
  diff review, round 1 (the lens; codex on the independent order; agy's nits on the dead edge).

- **COVERAGE-PRODUCER-REGION-AUTHORED-TWICE** — invariant: the unit-tests guard's vocabulary is written once. Origin:
  `agent-workflow-kit/tools/coverage-producer.mjs:11-141` and its twin in
  `agent-workflow-memory/references/scripts/gates/migrate-gates.mjs`, held equal by a text drift guard; since story 3 the
  kit's tools import the shared index, so the kit could re-export the memory copy. Residual: a checked copy.

- **IMPORT-REGEX-HAS-THREE-COPIES** — invariant: one reader of a family file's relative imports. Origin:
  `agent-workflow-kit/tools/ensure-ops.mjs:260`, `agent-workflow-memory/scripts/kit-folder.mjs:20`,
  `agent-workflow-memory/references/scripts/gates/kit-command-gates.mjs:80`.

- **KIT-FOLDER-COPIES-ISMANAGED** — invariant: one predicate reads a hook as the installer's. Origin:
  `agent-workflow-memory/scripts/kit-folder.mjs:22-23` copies the installer's `isManaged`.

- **HOOK-SWITCH-NEVER-PROVES-ITS-TARGETS-LOAD** — invariant: the hook switch proves each target the hook runs loads.
  Origin: `agent-workflow-kit/tools/git-hooks.mjs:119-123`, `agent-workflow-memory/scripts/kit-folder.mjs:188-190` prove
  the named entry files only; the targets import the shared index (`check-docs-size.mjs:32-33`). Pre-existing; a failing
  target stops the commit with Node's own error.

- **STOP-HOOK-HEADER-PROMISES-A-LOCAL-EDIT** — invariant: shipped text is true. Origin:
  `agent-workflow-kit/references/hooks/state-block-guard.mjs:24-26` promises a locally edited placed copy while the writer
  replaces a differing file (`docs/ai/specs/kit/install/init-project/hook-writers.md:33`); since 2026-11-23 no kit hook
  needs to work without the kit (the maintainer), so its "machines without the kit" wording (`:31`) is no requirement.

- **INSTALL-MJS-CALLS-FAMILY-MEMBERS-THE-DATA-LEAF** — invariant: a comment is true. Origin:
  `agent-workflow-kit/bin/install.mjs:45` calls `family-members.mjs` "the data leaf"; since story 3 it imports the shared
  index (`tools/family-members.mjs`). Fix: one word, with the next change of that file.

- **REGEX-ESCAPER-COPIES-OUTSIDE-THE-LEXICAL-HELPER** — invariant: a regular expression built from a value escapes
  it through the one escaping function of the kit's lexical helpers (`agent-workflow-kit/tools/repo-lex.mjs:25`,
  `escapeRegExp`). Origin: story 3 of EVERY-LOCATION-IS-NAMED-ONCE moved only the copies in files its rows hold
  (epic-shape-ledger, worktrees, known-footprint), story 4 the one in `agent-workflow-kit/tools/git-hooks.mjs`; local
  copies stand in `agent-workflow-kit/tools/checker-claim.mjs:56` and `:66-67` with their twins
  `references/scripts/gates/migrate-gates.mjs:235` and `:245-246` in both script trees, the placed hook
  `agent-workflow-kit/references/hooks/state-block-guard.mjs:198` and `scripts/release/version-sync.mjs:366`.
  `agent-workflow-kit/tools/plan-shape-facts.mjs:144-148` compiles scope globs and keeps `*`, `**` and braces as
  glob syntax, a partial set by design, and stays. Narrow fix: each copy gives way to `escapeRegExp` with the next
  change of its file, a shipped script or placed hook only where its own import graph allows the import. Proof:
  the file's suites stay green; `agent-workflow-kit/tools/repo-lex.test.mjs` pins the function. Residual exposure,
  not live: every copy escapes the same metacharacters for `new RegExp`, where a slash needs no escape. Raised in the
  spec review of that story, round 1, by the lens and Fable (2026-11-22).

- **LOCATIONS-AND-FAMILY-SCENARIO-WALK-AROUNDS** — invariant: each scenario of the locations and script-family
  contracts is held by a cell for the forms that walk around it, not by the review alone. Origin, none changed by
  story 3 of EVERY-LOCATION-IS-NAMED-ONCE: locations S1's syntax limit (a dynamic import inside a template text);
  locations S2 has no positive cell for a colon past the first segment, nor for the lowercase drive form
  `c:relative`; script-family S4 (a namespace import, a computed specifier), S5 (an extra symbolic link in the
  mirror), S11 (a computed specifier; a kit tool importing the memory canon's index passes but cannot load from the
  packed kit); jev-guide S7 (the suite's statement reader,
  `agent-workflow-kit/tools/jev-guide.test/surface.test.mjs:55-58`, still misses a comment between `import` and its
  specifier and any form a line pattern cannot read). Narrow fix: a cell per form with the next change of its suite;
  for the jev-guide point, read the graph with a parser or the loader, one fix for the forms together. Proof: each new
  cell red on a body that walks around its scenario. Residual exposure, not live: no shipped file takes any of these
  forms today, and each diff review reads the importers. Raised in the spec review of that story, round 1, by codex
  and the lens, the drive form in round 2 by codex (2026-11-22); the jev-guide point rewritten by story 5 of that epic
  (2026-11-24).

- **HIDE-FOOTPRINT-GITIGNORE-FALLBACK-SPELLS-A-ROOT-PATH** — invariant: every fixed path the hide tool resolves
  against the project root takes the definition's name. Origin: `agent-workflow-kit/tools/hide-footprint.mjs:200`
  hands `git ls-files` the fallback `'.gitignore'`, a path relative to the root, while the definition holds
  `GITIGNORE` (`agent-workflow-memory/references/scripts/shared/locations.mjs:11`); the plan of story 3 of
  EVERY-LOCATION-IS-NAMED-ONCE moves only the file's two visibility anchors (`:227`). Narrow fix: the fallback takes
  `GITIGNORE` through the shared index; the basename comparison at `:197` stays. Proof: the hide tool's existing
  suites stay green. Residual exposure, not live: the fallback is reached only when the source resolves to the
  project root itself, and its value equals the definition's. Raised by codex's re-read of the last round of that
  story's spec review (2026-11-22).

- **PLAN-AUTHORING-HAS-NO-CHECK-FOR-CODE-IN-ANOTHER-WORK-TREE** — invariant: before a plan's approval no registered
  work tree other than the main tree and the tree the check runs in holds a change to a path the plan claims.
  Origin: `agent-workflow-kit/tools/plan-shape-cli.mjs:33-41` (`runExplicit`) judges its own tree only, and spec
  `kit/spec-layer/spec-check` (revision 3) puts proving that no code exists before its plan, and a revision home in
  another work tree, out of scope. Narrow fix: the check the epic's rethink consult converged on, in the authoring
  arm of `plan-shape-cli --check <plan>` only: per registered tree T other than M and the current tree, against
  merge-base(T HEAD, M HEAD), a claimed path is a hit when T's index or working file differs from that base and from
  M's index, identity proven per tree under the kit's git environment. Proof: a cell with a second work tree holding
  a claimed file reads a hit naming that tree. Residual exposure, not live: the maintainer refused detection as the
  answer (2026-11-19); the epic A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN removes the reason and the means to
  write code before the approval, and the check returns only as a named safety net he reviews. Raised by that
  epic's rethink consult (2026-11-19).

- **PLAN-SHAPE-FACTS-WALK-ENTERS-A-NESTED-LINKED-TREE** — invariant: plan-shape's listings list only the
  repository's own files, never those of a work tree or repository nested under it. Origin:
  `agent-workflow-kit/tools/plan-shape-facts.mjs:57-65` (`walkRegularFiles`, the listing every fact read on demand
  takes) skips only the `NEVER_WALKED` names, so a linked work tree checked out under the repository joins the
  anchor fallback's candidates, the pin search and a sweep expansion whose listing reaches it. Narrow fix: the
  listing skips a directory below the root that holds a `.git` entry. Proof: a cell with a nested directory holding
  a `.git` file reads no anchor candidate, pin or sweep path from it. Residual exposure,
  not live: a nested tree's copy of a file only adds candidates, so an anchor that resolves by suffix refuses as
  ambiguous and an exact path still resolves to the repository's own file. Raised by the
  A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN rethink consult (2026-11-19).

- **CONTRACT-LINE-CITATIONS-MOVED-BY-THE-SPEC-GATE-STORY** — invariant: a contract's `file:line` citation names the
  line it describes. Origin: story S1 of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN moved the lines of
  `plan-shape-facts.mjs`, `plan-shape-cli.mjs` and `spec-check.mjs`, which other contracts cite by line:
  `docs/ai/specs/kit/tier/checker-gates/index.md:122` (`plan-shape-facts.mjs:71-90`),
  `docs/ai/specs/kit/tier/checker-gates/checker-gates-read.md:66-69` and `:95` (`plan-shape-cli.mjs:80-82`,
  `plan-shape-facts.mjs:71-90`, `spec-check.mjs:378-379`, `plan-shape-facts.mjs:31`) and
  `docs/ai/specs/kit/checker-verdict/index.md:53` (`plan-shape-cli.mjs:67-68`); and the claim of
  `checker-gates-read.md:66-67` and `checker-gates/index.md:122` that a malformed `docs/ai/source-size.json` makes
  the checker exit 2 at run, which since the facts are read on demand holds only where a rule reads the
  declaration. Narrow fix: each citation is re-pointed at its line, or replaced by the function name, and the claim
  narrowed to the runs whose rules read the declaration, in its contract's next revision. Proof: a read of each
  cited line and claim against the code. Residual exposure, not live: the citations are prose pointers no check
  reads, and a run that reads the declaration still exits 2 on it. Raised by the story's spec review (2026-11-20).

- **SPECS-SCALE-PROBE-RUNS-WITH-NO-PLAN-IN-FLIGHT** — invariant: the D-scale budget is measured as the gate runs,
  plans in flight included. Origin: `scripts/testing/specs-scale-probe.mjs:115-127` times `spec-check --all` over a
  generated tree with no `docs/plans` and no draft, while from spec-check revision 4 a run that reads the plans in
  flight (the plan lane, or pending ground at a draft's admissible absent Module) judges each as
  `plan-shape-cli --check --in-flight` does, reading the facts its structural rules request on demand
  (`agent-workflow-kit/tools/plan-shape-facts.mjs:311`, `judgePlan`). Narrow fix: the probe adds a trial whose tree
  holds one plan in flight and a draft with a pending Module that plan creates, and judges that median against the
  same budget. Proof: the probe's line names that trial and exits 0 within 1500 ms. Residual exposure, not live: a
  plan's structural reads are bounded by its own rows, and `agent-workflow-engine/references/specs.md` (Scale)
  states that cost. Raised by the story's spec review (2026-11-20).

- **SPEC-CHECK-STORE-FIXTURE-ROOT-SPELLED-TWICE** — invariant: the store-ok fixture root is defined once, in the
  spec-check harness. Origin: `agent-workflow-kit/tools/spec-check-plans.test.mjs:40` (`STORE_FIXTURE`) repeats
  `join(FIXTURES, 'store-ok')` of `agent-workflow-kit/tools/spec-check-cli.test.mjs:25` (also `:28`, `:219`,
  `:229`). Narrow fix: `spec-check-harness.test.mjs` exports the root
  and both suites import it. Proof: one definition, both suites green. Residual exposure, not live: both copies name
  the same tracked fixture, so a move of it turns both suites red at once. Raised by the story S2 diff review of
  EVERY-LOCATION-IS-NAMED-ONCE (2026-11-21).

- **NOW-PLAN-FACTS-READS-EVERY-FACT** — invariant: `now` reads only the plan facts its view shows. Origin:
  `agent-workflow-kit/tools/now-plan-facts.mjs:114` calls `buildFacts(cwd, { paths: ledgerPaths })`, which
  materializes every field, the whole-root listing, the size declaration, the shipped list and the epic store
  included (`agent-workflow-kit/tools/plan-shape-facts.mjs:371-380`), while the view reads only `pathFacts` and
  `expansions`. Narrow fix: `now` takes the facts read on demand that `judgePlan` uses and reads only the fields it
  shows. Proof: a cell with an unreadable directory no ledger path reaches gathers the plans' facts with no
  refusal. Residual exposure, not live: `now` is read-only advice, its refusal names its cause, and spec
  `kit/plan-review-loop` (revision 14) keeps `buildFacts`' output and refusals for this reader as before. Raised by
  the story's spec-review amendment (2026-11-20).

- **EXACT-ANCHOR-SKIPS-A-REGULAR-FILE-NAMED-LIKE-A-NEVER-WALKED-DIRECTORY** — invariant: an anchor's exact path wins
  when it is a regular file reached through plain directories none of which is `NEVER_WALKED` (spec
  `kit/plan-review-loop`, shape part, anchor resolution). Origin: `agent-workflow-kit/tools/plan-shape-facts.mjs:83`
  refuses a `NEVER_WALKED` name on every segment, the leaf included, so `.git:1` in a linked work tree holding a
  `.git` file and a `submodule/.git` file gets two candidates and refuses `anchor`. Narrow fix: the leaf of the exact
  probe may carry that name when it is a regular file; a listing start keeps refusing it. Proof: a facts cell with
  both `.git` files resolves `.git` to one candidate. Residual exposure, not live: no plan anchors on `.git`, and the
  state ends loud (exit 1). Raised in the S1 diff review of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN (2026-11-20).

- **DEBT-ROW-ORIGINS-NAME-THEIR-REVIEWER** — invariant: a tracked record says in which review a finding was raised
  (the story, the session, the date), never which review member raised it (AGENTS.md, Attribution). Origin: the
  origin sentences of open and closed rows of this file, among them lines 171, 269, 600, 690 and 722; the release scan reads neither
  this file (`docs/ai/gates.json:23`) nor this form in markdown prose (`agent-workflow-kit/tools/release-scan.mjs:44-50`).
  Narrow fix: one pass over the file, each line read (a bridge named as a product stays), in the same pass as the
  open rows below `## Closed`. Proof: no origin sentence of the file names a review member. Residual exposure, not
  live: the file ships in no package; whether the scan gains this form or reads this file is the row's open question.
  Raised in the S1 diff review of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN (2026-11-20).

- **SANDBOX-MASKS-CONTRACT-STANDS-AT-ITS-LINE-CAP** — invariant: the masks contract has room under its docs cap for
  its next revision. Origin: `docs/ai/specs/kit/review-domain/sandbox-masks.md` stands at 150 lines of its
  `maxLines: 150` after revision 3. Narrow fix: before a revision adds a line, split the contract by meaning (the
  leftover refusal and its renders into a child contract, the parent naming it). Proof: `docs-size` green with the
  revision's lines in. Residual exposure, not live: revision 3 fits, and the docs cap refuses any growth, so no clause
  is lost unseen. Raised by the A-SKIPPED-CHECK-LOSES-ITS-REMEDY-ON-THE-WAY-TO-THE-REPORT S1 spec review (2026-11-19).

- **ADVISOR-ITEM-LINES-ADMIT-LINE-UNSAFE-CHARACTERS** — invariant: an advisor item's what, apply and detail lines hold
  no character the kit's line rule (`isLineUnsafe`) refuses. Origin: `agent-workflow-kit/tools/recommendations.mjs:1651-1654`,
  the item shape backstop, refuses only CR and LF, so a U+2028 or a control character in a composed line renders.
  Narrow fix: the backstop tests each line with `isLineUnsafe` in place of the CR/LF pattern. Proof: a cell that adds
  an item whose what holds U+2028 reads the stated skip. Residual exposure, not live: item texts are registry strings
  and the kit's quoted paths, and no known project root holds such a character; the skip lines are governed by spec
  `kit/advisor-skip`. Raised by the A-SKIPPED-CHECK-LOSES-ITS-REMEDY-ON-THE-WAY-TO-THE-REPORT S1 plan re-read (2026-11-19).

- **ADVISOR-SKIP-S4-PINS-NO-KEY-WITH-A-LINE-SEPARATOR** — invariant: the report's line guarantees are pinned for a
  skip key that holds a line-unsafe character other than LF before a report line's text. Origin:
  `agent-workflow-kit/tools/advisor-skip/skip.test.mjs:26`, the S4 key holds LF and ESC only. Narrow fix: S4 gains a
  key holding U+2028 followed by the report's header text, read for one header in the text report and the original key
  in `--json`. Proof: the cell turns red when the key bypasses the line rule. Residual exposure, not live: the key
  goes through the same rule as the reason, which S4 pins with U+2028 (`skip.test.mjs:49`). Raised by the
  A-SKIPPED-CHECK-LOSES-ITS-REMEDY-ON-THE-WAY-TO-THE-REPORT S1 plan re-read (2026-11-19).

- **BRIDGE-SETTINGS-S10-SKIPS-THE-CODEX-SETUP-README** — invariant: every shipped bridge text that names a codex
  default is read by the S10 scan of spec `bridges/bridge-settings`. Origin:
  `agent-workflow-kit/tools/bridge-settings-model.test.mjs:280`: `NAMING` lists the codex `SKILL.md` and both
  references but not `codex-cli-bridge/setup/README.md`, whose line 77 names the default. Narrow fix: the README
  joins the scan of vendor models beside the two manifests (it names no `/agent-workflow-kit bridge-settings`, so it
  stays out of the command and unsettable cells, or gains the command first). Proof: a cell that reads the README
  red on a second model name. Residual exposure, not live: line 77 names only `gpt-6.2-sol`, set by row c4 of the
  codex default story and read in its diff review; the agy setup README names no model. Raised by the
  THE-CODEX-BRIDGE-RUNS-THE-NEWEST-MODEL-BY-DEFAULT S1 spec review (2026-11-18).

- **PLACEHOLDER-SHAPE-HAS-TWO-HOMES** — invariant: the command line and the validator refuse one placeholder shape
  from one home. Origin: `agent-workflow-kit/tools/source-size/reason.mjs:13` and
  `agent-workflow-kit/tools/source-size-config.mjs:45` each write `/^<.*>$/`. Narrow fix: `reason.mjs` owns the shape
  and the config validator imports it through the door (S14's pinned names grow by one). Proof: a cell that the
  door's shape is the one both refusals use. Residual exposure, not live: the two copies are byte-equal today; S62
  pins the command line's refusal (`source-size/reason.test.mjs:142`) and `source-size-config.test.mjs:76` the
  validator's. Raised by the SIZE-PRACTICE S1 diff review (2026-11-13).

- **EMPTY-SCOPE-REFUSAL-NEVER-NAMES-THE-EXCLUDE-THAT-EMPTIED-IT** — invariant: a refusal for an empty scope names every
  declared key that emptied it. Origin: `agent-workflow-kit/tools/source-size-scope.mjs:169`: with roots `["src"]`
  and exclude `["src"]` the refusal tells the reader to widen roots or extensions and never names `exclude`. Narrow
  fix: the refusal names `"exclude"` beside roots and extensions when an entry's count equals the tracked matches of
  the scope. Proof: a cell with that config reads the entry's name in the refusal. Residual exposure, not live: the
  text predates revision 11 of the size contract and no rule of it depends on it. Raised by the SIZE-PRACTICE S1 spec
  review (2026-11-13).

- **SIZE-CHECK-S61-CELL-THROWS-BEFORE-THE-MODE** — invariant: each mode of the size check is invoked with valid
  arguments and a deployed cwd, and an injected error with no exit code inside its run reaches `guardChecker`. Origin:
  `agent-workflow-kit/tools/source-size/red-block.test.mjs:289-299`; its `ctx.cwd = 42` throws at
  `source-size-check.mjs:69` before the mode is read (`:73-76`), so the four modes run one line, and a bare
  `--override` stops as a usage refusal before any run (`:77`, through `takeOption` `:27`). Narrow fix: run `--check`,
  `--write-baseline`, `--adopt` and `--override depth --value 6 --reason fixture` on a deployed fixture with
  `deps: { get readFile() { throw new Error('x') } }`, read at `source-size-config.mjs:273`. Proof: a run that catches
  such an error and returns exit 1 turns the cell red. Residual exposure, not live: the injected getter error escapes
  all four runs today; `--adopt`'s gate declaration failures keep their partial-report contract, exit 1
  (`source-size-runs.mjs:218-225`, `:234-241`). Raised by the KIT-CHECKER S5 diff review (2026-11-12).

- **CHANGED-SURFACE-CALLS-A-LINKED-SOURCE-FAIL-CLOSED** — invariant: a comment of the changed surface states what the
  checker does with a linked or non-regular changed source. Origin: `agent-workflow-kit/tools/changed-surface.mjs:137`,
  `:154` and `:176` say such a leaf "fails closed", while it is routed to `unsupported` and the coverage check only
  prints it in its unsupported note (exit unchanged). Narrow fix: the three comments say "routed to unsupported, a
  note, never followed". Proof: none needed (comments only). Residual exposure, not live: the behaviour is the one the
  coverage-declared contract keeps as a quieter exit. Raised by the COVERAGE-DECLARED S1 plan (2026-11-12).

- **CHANGED-SURFACE-KEYS-NON-UTF8-NAMES-BY-REPLACEMENT-CHARACTERS** — invariant: a changed path git names is keyed by
  its exact bytes. Origin: `agent-workflow-kit/tools/changed-surface.mjs:69` decodes an unquoted name as UTF-8 and
  `:121` reads git's output as UTF-8, so a name that is not valid UTF-8 is keyed by U+FFFD and two such names can
  collide. Narrow fix: read git's output as bytes and key by them, as `listGitNamedPaths` in
  `tracked-tree-census.mjs` now does. Proof: a fixture with two names differing only in an invalid byte yields two
  keys. Residual exposure, not live: no known project tracks such a name. Raised by the COVERAGE-DECLARED S1 plan (2026-11-12).

- **DECLARED-LIST-GUARD-REFUSAL-WORDING-UNPINNED** — invariant: the guard's refusal line for a declared coverage list
  names the state it found (`absent`, `another list`, `not readable`) and the receipt's binding, pinned whole per
  state. Origin: `agent-workflow-kit/tools/coverage-declared/config.mjs:180-185`; `final-run.test.mjs:111-116`
  asserts only the line's prefix, and the guard's unreadable-after-a-green-final cell never runs. Narrow fix: one
  table cell per guard state asserting the whole line. Proof: a swap of `absent` and `another list` goes red. Residual
  exposure, not live: the refuse/pass decision is pinned (`config.test.mjs:217-237`, S13, S15); only the wording can
  drift. Raised by the lens, round 1 of the COVERAGE-DECLARED S1 diff review (2026-11-12).

- **FINAL-PREFLIGHT-JOINS-AN-UNPROVEN-GIT-DIR** — invariant: the `--final` preflight removes the stale lcov under the
  git dir its location proof answered. Origin: `agent-workflow-kit/tools/run-gates.mjs:618` joins the `gitDir` of a
  separate `git rev-parse --absolute-git-dir` (`:594`) after `:616` proved a work tree; a git answer that differs
  between the two probes in one directory and environment throws a TypeError, caught as exit 1 with the fail summary
  and no start record. Narrow fix: none needed now (it fails closed). Generalization: one git-dir source for the run;
  `finalLocation.gitDir` is a resolved real path, so `AW_GIT_DIR` bytes change and the move is a design step.
  Residual exposure, not live: unreachable from the command line, where both probes run alike. Raised by codex and
  agy, round 1 of the COVERAGE-DECLARED S1 diff review (2026-11-12).

- **DECLARED-LIST-MODULE-HAS-TWO-ESCAPERS** — invariant: the coverage-declared module renders unsafe text in one form.
  Origin: `agent-workflow-kit/tools/coverage-declared/config.mjs:56` (`renderSafeText`, `\uXXXX` for unsafe
  characters) and `judge.mjs:26` (`renderAsciiLine`, `\u{XXXX}` for every non-ASCII character, used only for a lister
  error message). Narrow fix: `judge.mjs` imports the one helper from `config.mjs`. Proof: the config-failure cell of a
  throwing lister keeps its line one safe line. Residual exposure, not live: both forms give one safe line; no test
  pins either form. Raised by the code session, the lens and agy, round 1 of the COVERAGE-DECLARED S1 diff review
  (2026-11-12).

- **PROJECT-NAME-READ-STANDS-IN-THREE-FILES** — invariant: the project's name is read by one function of the script
  family's shared module, so its state table (absent, unreadable, readable and nameless, named) is written once.
  Origin: `agent-workflow-memory/references/scripts/archives/archive-changelog.mjs:23-35`,
  `agent-workflow-memory/references/scripts/archives/archive-issues.mjs:19-31` and
  `agent-workflow-memory/references/scripts/docs-size/check-docs-size.mjs:89-109`. Narrow fix, shipped by S4 of
  KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE: the two rotations' copies change alike and one table over both files
  pins them (`docs/ai/specs/memory/archive-rotations.md`, scenario S5). Generalization: one `readProjectName` in
  `shared/project-root.mjs` behind the shared index, taken by the two rotations and the docs checker; it moves the
  shared index's export list and the contracts that state it (`docs/ai/specs/memory/verdict-block.md`,
  `docs/ai/specs/memory/script-family.md`). Proof: the table of S5 over the one function, and the three callers'
  suites. Residual exposure, not live: the copies can drift only by an edit the S5 table turns red for the rotations;
  the docs checker's copy is pinned by its own suite. Bound to no story of that epic (its Specs paragraph, 2026-11-11).
  Raised in the spec session of S4 (2026-11-11); the epic's lens ruled the binding.

- **FLOW-CHECK-READS-A-FAILED-GIT-SPAWN-AS-AN-UNBORN-HEAD** — invariant: the flow check's rungs skip on an unborn HEAD
  only when git itself answers so; a git query that fails to run is a failure, never an absence. Origin: `gitBuf`
  (`agent-workflow-kit/tools/core-evidence-tree.mjs:13-17`) answers null on a spawn error as on a non-zero status, so
  `resolveBase` (`:25`) is null, `currentBase` at `agent-workflow-kit/tools/flow-check.mjs:96` is null, and the rung at
  `agent-workflow-kit/tools/flow-check-rungs.mjs:222` (`bases[0] !== currentBase`) skips its refusal without a word.
  Seen once and unproven: on 2026-11-11, in the S3 diff review, `run-gates --pre-review` went red on one test,
  `agent-workflow-kit/tools/flow-dogfood.integration.test.mjs:443` (no #65 refusal recorded), 14 496 of 14 497 green,
  with 716 MB of swap in use; the case alone, its file whole and the following `--final` were green. Narrow fix: none
  shipped; the cause is a hypothesis by code. The second red came on 2026-12-25 (TEST-SUITE S12); the council and Fable
  judged it. Probable cause: the host clock stepped back in the window of the run, so the seeded red stood before the
  arming and the rung skipped it (`flow-check-rungs.mjs:208`): the mechanism is reproduced, the size and the instant of
  that step are not shown, and the failed git query stays possible for both reds. The suite now dates the red by the
  arming itself, so a third red with an empty refusal list points at the git query. Generalization: `gitBuf` tells a failed spawn from git's own answer,
  and every caller that reads null as absence states which it means. Residual exposure, declared: under memory
  pressure a flow-check rung may pass a tree it should refuse; the commit guard's other arms and the final gate matrix
  still judge that tree.

- **ROTATIONS-READ-AN-UNREADABLE-STATUS-AS-ABSENCE** — invariant: a rotation reads a file as absent only on a proven
  absence (`ENOENT`); a status it cannot read fails the run. Origin: `existsSync` answers false on any error, at
  `agent-workflow-memory/references/scripts/archives/archive-changelog.mjs:415,426,431,436` and
  `agent-workflow-memory/references/scripts/archives/archive-issues.mjs:294,363`, so a source whose status cannot be
  read is reported as not found, and a legacy, WARM or history file in that state is left out of the corpus. The
  census cannot see it: its fault replaces `existsSync` with a throw
  (`agent-workflow-kit/tools/checker-verdict/fault-harness.test.mjs:28,42-47`). Narrow fix: none in S4, which applies
  the `ENOENT` rule to `package.json` alone (`docs/ai/specs/memory/archive-rotations.md`, Out of scope;
  `docs/ai/specs/kit/checker-verdict/index.md`, the reads revision 2 leaves). Generalization: each of those status
  reads becomes a read or a status that tells `ENOENT` from every other failure, red first on a directory whose
  entries cannot be listed. Residual exposure, declared: an unreadable source still exits 1 (as not found); a
  `--check` run that leaves a WARM file out builds a smaller tier and can miss its ceiling refusal; a default run whose
  history folder cannot be searched fails at its first read inside that folder and ends red before any write; a
  `docs/ai/history/recent.md` that links to a file the run cannot reach is read as absent and, when the run has WARM
  entries, replaced by a new file, the link's target keeping its entries. Raised by the lens, round 1 of the S4 spec review of
  KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-11).

- **ROTATION-LEGACY-COPY-WINS-THE-DEDUPE** — invariant: when two sources of the changelog rotation hold one entry
  (one `date|title`), the copy a run keeps is the newest text. Origin:
  `agent-workflow-memory/references/scripts/archives/archive-changelog.mjs:449` unions HOT, the legacy
  `docs/ai/changelog-archive.md`, WARM, COLD and the carry, first copy kept; the legacy file is never rewritten, so its
  copy wins over a later edit of the same entry in `docs/ai/history/recent.md` or a month file. Narrow fix: none in
  story S1 of ROTATION-RUN-LOSES-ENTRIES-ON-A-REFUSED-WRITE, which keeps today's source order (spec
  rotation-conservation, Out of scope). Residual exposure, declared: an edit of an entry the legacy file also holds is
  dropped; text only, never an entry; only a project that still holds the legacy file. Raised by codex at the design
  consult of that story (2026-11-11), confirmed in its spec review.

- **READ-GRAPH-PURITY-WALK-STOPS-AT-THE-TOOLS-BOUNDARY** — invariant: the read roots' transitive import graph reaches
  no module that writes, whatever package folder the module lives in. Origin:
  `agent-workflow-kit/test/read-graph-purity.test.mjs:36-47` collects import edges only for files under `tools/`, and
  `edges.get(file) ?? []` at `:66` ends the walk at any import outside it, such as
  `references/scripts/shared/index.mjs`, which 19 kit tools import; `WRITE_MODULES` at `:35` names `tools/` files only.
  So the first placement of the whole-file write behind the shared index was seen by a reviewer, not by this suite.
  Narrow fix: none needed now: the write lives in `archives/whole-write.mjs`, which no read root imports. Residual
  exposure, declared not live: a writer placed behind the shared index would pass the suite; the shared module holds
  no writer today. Raised by Fable at the placement consult of story S1 of ROTATION-RUN-LOSES-ENTRIES-ON-A-REFUSED-WRITE
  (2026-11-11).

- **READ-GRAPH-PURITY-LINE-CITATIONS-GO-STALE** — invariant: a contract, test comment or debt row that points into
  `agent-workflow-kit/test/read-graph-purity.test.mjs` names the test case or code symbol, never a line. Origin:
  contracts under `docs/ai/specs` (`docs/ai/specs/kit/tier/gap-screen/index.md:51` among them), two kit tests
  (`agent-workflow-kit/test/flow-record-layout.test.mjs:24`, `agent-workflow-kit/test/flow-store-layout.test.mjs:24`)
  and rows of this file cite that test by line: with the file name before the line number, or, in
  READ-GRAPH-PURITY-WALK-STOPS-AT-THE-TOOLS-BOUNDARY, by bare line numbers after the file was named once. Several
  were off their target before story 5 of EVERY-LOCATION-IS-NAMED-ONCE, which shortened a three-line comment above
  `WRITE_MODULES` to one line and so moved `WRITE_MODULES` and every line below it two lines up. Narrow fix: as each
  contract, test comment or debt row is next edited, replace every line reference to the test, with or without the
  file name, with the name of the test case or code symbol. Proof:
  `rg --no-ignore -n 'read-graph-purity\.test\.mjs:[0-9]' docs/ai/specs agent-workflow-kit/test docs/debt.md`
  exits 1 with no matches, and READ-GRAPH-PURITY-WALK-STOPS-AT-THE-TOOLS-BOUNDARY holds no bare line number of the
  test. Residual exposure, not live: no tool reads these line numbers; a stale citation can point a reader to the
  wrong code or leave out part of the intended test. Raised in the spec review of that story (2026-11-24); shortened
  in its diff review.

- **ISSUES-SKIP-SUITE-NEVER-BUILDS-A-NOTE-INSIDE-AN-ARCHIVED-SECTION** — invariant: the S9 suite of spec
  rotation-conservation fails when the issues skip stops removing a terminal `---` and canonical closing note from an
  archived section the parser keeps mid-file. Origin:
  `agent-workflow-memory/references/scripts/archives/rotation-faults.test.mjs:351` archives A alone (`.slice(0, 1)`),
  so the note always ends the archive and the parser splits it off; no cell holds a section after A, and keying the
  archive side without `bare` at `rotation-conservation.mjs:43` passes the suite. Narrow fix: none in story S1 of
  ROTATION-RUN-LOSES-ENTRIES-ON-A-REFUSED-WRITE (a minor below its diff review's bar); the fix archives the open
  section after A in the `archive note` and `both notes` cells (`.slice(0, 2)`), red first on that mutation. Residual
  exposure, declared not live: the shipped code removes the note on both sides; only a later change to the skip could
  regress unseen. Raised by the lens, round 2 of the diff review of that story (2026-11-12).

- **PLAN-LISTING-READS-EVERY-FAILURE-AS-NO-PLANS-FOR-ITS-OTHER-CALLERS** — invariant: a caller that decides on the
  plans in flight tells an absent `docs/plans` from one it could not read. Origin:
  `agent-workflow-kit/tools/plan-files.mjs:36-42` answers an empty list for every listing failure; S2 of
  KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE fixes the review-state build leaf at its call site only, and the
  epic's Non-goals keep the meaning for tools that are no checkers: `flow-writer.mjs:402` and `:1028` and
  `worktrees.mjs:1025` and `:2373` (writers), `now-plan-facts.mjs:110` (an advisor; the procedures render lists through `readPlanEntries` since story S1 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE). Narrow fix: each of those call sites lists through
  `readPlanEntries`, as `plan-shape-cli.mjs:67-68` and `tier-guide-facts.mjs:142-143` do, and names the failure in
  its own refusal or note. Proof: one cell per caller with a listing that fails with EACCES. Residual exposure, not
  live: found by reading at the same spec session (2026-11-10), no run observed.

- **PLAN-LISTING-READS-A-DANGLING-LINK-AS-NO-PLANS** — invariant: absence of `docs/plans` is ENOENT from a status
  that does not follow a link, taken of `docs` and then of `docs/plans`, every status before it answering a real
  directory; a link at either lists only when its target lists, and any other answer fails the run. Origin:
  `agent-workflow-kit/tools/plan-files.mjs:14-19` lists through the link, so a `docs/plans` or a `docs` that is a
  link to a missing target answers ENOENT and reads as no plan in flight; the review-state build leaf takes that
  reading from S2 of KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE on, and
  `agent-workflow-kit/references/modes/worktrees.md:120-122` already treats a linked `docs/plans` or ancestor as
  unreadable. Narrow fix: a no-follow status of `docs`, then of `docs/plans`, at the build leaf's call site before
  the listing. Proof: two cells of the build leaf's suite, a `docs/plans` link and a `docs` link, each to a missing
  target. Residual exposure, not live: raised by the lens at round 2 of the S2 spec review (2026-11-10) by reading;
  it needs the plans directory or its parent to be a link whose target is gone.

- **KIT-TOOLS-TIER-KEEPS-A-MOVED-TOOL-RULE** — invariant: when a kit tool's path moves, a project's seeded tier
  holds the new path's allow rule and no rule the kit derived for the old path. Origin: story S1 of
  NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE moves the procedures command to `tools/procedures/cli.mjs`
  (`agent-workflow-kit/tools/velocity-profile.mjs:153`), and its S2 the bridge tier's facts assembler from
  `tools/grounding.mjs` to `tools/grounding/cli.mjs`, with no retire step: the old rule fails safe and prompts
  (`:138-142`), a velocity run lists it among the pre-existing entries to remove by hand (`:691-697`), and the
  upgrade's `kit-tools-tier` item, or its `bridge-tier` item for the assembler, offers the new rule where its
  locations are seedable (`:793-795`, `agent-workflow-kit/tools/recommendations.mjs:537-579`). Narrow fix: S2 of PROMPTING-COMMAND-REACHES-THE-USER lists
  under its one yes, and removes on it, every entry of the project file byte-equal to a shape the kit derives, over a path below the
  running kit's root whose file is proven absent, with no claim of who wrote it; any other outcome leaves the entry (A3 of its decisions).
  Proof: a velocity cell over a tier seeded under the old path. Residual exposure, not live: dead lines in settings; the
  extra prompt of a moved tool ends when the new rule is applied, and the retirement removes no prompt; decided at the
  plan's yes (2026-12-01), re-pointed to S2 and corrected on 2026-12-03.

- **KIT-TIER-TOOL-PATHS-HAVE-TWO-DEFINITIONS** — invariant: each kit tool path the read-only tier seeds is defined
  once. Origin: `agent-workflow-kit/tools/procedures/tool-paths.mjs:7-16` holds the procedures render's tool paths and
  `agent-workflow-kit/tools/velocity-profile.mjs:154,167,174,177` spells the same four as tier literals; the
  read-only module may not import that write module (`agent-workflow-kit/test/read-graph-purity.test.mjs:30`), and
  S1's edit of the tier was `:154` alone (the dependent-file ruling). A cell keeps each pair equal
  (`agent-workflow-kit/tools/procedures/tool-paths.test.mjs:74`). Narrow fix: S2 of PROMPTING-COMMAND-REACHES-THE-USER, which cleans
  `velocity-profile.mjs` whole, takes the tier's paths from one read-only definition both import. Proof: that cell
  rewritten to one import. Residual exposure, not live: a drift fails the cell; decided at the plan's yes (2026-12-01).

- **IMPORT-GRAPH-WALKERS-HAVE-TWO-DEFINITIONS** — invariant: one import-graph walker serves every closure check.
  Origin: procedures S9 walks static and dynamic edges in `agent-workflow-kit/tools/procedures/index.test.mjs:44`,
  beside the static walker of `agent-workflow-kit/test/read-graph-purity.test.mjs:55`, a dependent file whose S1
  edit was its roots and messages only. Narrow fix: one walker with a static-only option, imported by both suites.
  Proof: both suites green on the one walker, and its own cell on a temporary tree. Residual exposure, not live: two
  walkers can disagree on an edge form; decided at the plan's yes (2026-12-01).

- **SLOT-TABLE-THROWS-ON-AN-INHERITED-SLOT-NAME** — invariant: the shared slot and recipe validity table refuses a
  slot name an activity holds only by inheritance, with its usage message, for every caller. Origin:
  `agent-workflow-kit/tools/orchestration-config.mjs:62-64` and `:79-82` read `activityDef.slots[slot]` without an
  own-key check, so `constructor` passes the slot check and the recipe check throws a TypeError for set-recipe's
  `--set` and `--unset` (`:121`) and for `validateConfig`'s config read (`:249`); the procedures render refuses the
  name before the table since story S1 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE. Narrow fix: an own-key
  check in `assertSlot`. Proof: one set-recipe cell and one config-read cell with `constructor`. Residual exposure,
  not live: a crash with exit 1 instead of a usage error, on a name no user writes by intent.

- **FLOW-STORE-LAYOUT-PASSES-A-MISSING-ROOT-SILENTLY** — invariant: the layout suite fails when a root it walks names
  no file. Origin: `agent-workflow-kit/test/flow-store-layout.test.mjs:137` (`edges.get(file) ?? []`) gives a root
  with no file an empty closure. Narrow fix: the walk asserts each root is a key of the edge map. Proof: a cell with a
  root that names no file goes red. Residual exposure, not live: both procedures roots exist and the module's own
  closure cell asserts its entries.

- **CHANGED-SURFACE-AND-FINGERPRINT-FOLD-A-FAILED-READ-INTO-A-VALUE** — invariant: a read of the changed surface or
  of the tree's fingerprint that fails on anything but a proven absence fails the check that asked for it. Origin:
  `agent-workflow-kit/tools/changed-surface.mjs:128-134` reads an unreadable file as no lines, `:138-144` reads any
  failed status as a non-regular leaf (a note at `coverage-check.mjs:102-104`, never a failure), `:160-163` reads a
  failed git diff or listing as empty; `agent-workflow-kit/tools/core-evidence-tree.mjs:82-86` reads a failed status
  of an untracked file as a name-only note. Under the census's `stat` fault the last one runs before
  `coverage-check.mjs:75`, so a census run stays green on it. Narrow fix: each site tells ENOENT from every other
  failure and carries the other as a refusal of its caller. Proof: one cell per site with a status or a read that
  fails with EACCES. Residual exposure, not live: raised by the lens at the S2 spec review of
  KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-10) by reading, no run observed; S2 fixes the lcov status
  and the plan listing only.

- **CHECKER-RECORD-READS-AN-EXCEPTION-WITH-NO-MISS-KIND** — invariant: every red exception of the census record names
  at least one miss kind, so the record shrinks only to what is true. Origin:
  `agent-workflow-kit/tools/checker-verdict/record.mjs:111-122` checks each listed kind but not that the list holds
  one, and part checker-record says "one or more" while its refusal list leaves the empty list out; the stale check
  (`run-harness.test.mjs:139`) compares lengths, so an emptied entry is never reported. Narrow fix: one refusal
  sentence in part checker-record, the refusal in `assertRedException`, one S6 cell. Residual exposure, not live: no
  redExceptions entry is empty today (all name three kinds but spec-coverage-cli, which names two); an entry emptied
  instead of deleted would stay unreported, so the plan of S2 deletes an entry whose case follows the form. Raised by
  the lens and agy at the S1 diff review of KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-10).

- **CENSUS-READS-A-STACK-LINE-AS-A-HEAD-FINDING** — invariant: under a fired fault, the census counts the fault's
  phrase only in the verdict line or in a real finding line, never in a stack. Origin:
  `agent-workflow-kit/tools/checker-verdict/run-harness.test.mjs:69-79`, `readHead` admits any line whose text before
  `: ` is a valid place, and `judgePlace('Error')` is true, so `Error: checker-verdict fault at read` and its frames
  pass as a finding with continuations. Narrow fix: in a fault run count a head finding only when its place is `.` or
  a path that exists in the fixture project, with one S12 cell of a checker that prints a bare verdict line, then the
  stack. Proof: that cell red before the fix. Residual exposure, not live: spec-coverage-cli's error path prints the
  bare message with no verdict line (`spec-coverage-cli.mjs:174-176`); the two rotations, which open with a verdict
  line since S4, carry the error's first line in the verdict line itself, and the composer's remedy line stands before
  any stack and ends the head (`run-harness.test.mjs:69-79`). So no counted fault run passes through a stack line.
  Bound to S5 of that epic. Moved from S4 in its spec session (2026-11-11), the lens accepting: no fault run of S4's
  two command lines passes through a head finding, and the proof suite stood at 393 of its 400 lines. Raised by the
  lens at its S1 diff review (2026-11-10).

- **FORM-JUDGE-ACCEPTS-A-PLACE-THAT-OPENS-WITH-A-SPACE-OR-HOLDS-A-LINE-BREAK** — invariant: the form judge accepts a
  place only when a finding line opening with it is one line at column one. Origin:
  `agent-workflow-kit/tools/checker-verdict/form.mjs:21-32`, `judgePlace` tests the path for a backslash, a `..`
  segment and a leading `./` only, so a place of two spaces and a word, or one holding a line feed, is a place; the
  record reader judges a red case's places with it (`record.mjs`), and part form says a finding line opens at column
  one. Narrow fix: `judgePlace` refuses a place that opens with a space or holds a carriage return or a line feed,
  with two S2 cells. Proof: those cells red before the fix. Residual exposure, not live: the record is kept by hand
  and holds no such place, and the composer of story S3 refuses both itself (spec verdict-block, the closed list;
  its kit-side suite holds the two rules equal but for these two refusals). Raised at the S3 spec review of
  KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE by the orchestrator's self-review (2026-11-10).

- **VERDICT-BLOCK-SUITE-LEAVES-FOUR-MUTATIONS-ALIVE** — invariant: each rule of the composer's contract
  (`docs/ai/specs/memory/verdict-block.md`) goes red in its suite when the code breaks it. Origin
  (`agent-workflow-memory/references/scripts/shared/verdict-block.mjs`): (1) exit codes 1 and 255 are never tested as
  accepted, so a tightened bound at the guard's exit-code check passes; (2) dropping `': '` from the late-line check
  (`validateLateLine`) passes S1 and S6; (3) removing `error instanceof Error &&` from the stack read passes S3; (4) a
  thrown Error whose `stack` getter throws, or a revoked Proxy, makes the guard throw instead of answering
  `{ exitCode, lines }` (the process still exits 1). Narrow fix: an S4 cell where the guard accepts 1 and 255 and calls
  its run; an `after` line `.gitignore checked` beside place `.` in S1; an S3 row throwing `{ stack: 'a\nb' }`; the
  stack read under the same try as the error's line, with an S3 row. Proof: each cell red on its mutation. Residual
  exposure, not live: no checker calls the composer before S4, whose rotations pass literal lists and real Errors.
  Raised by the lens, round 1 of the S3 diff review of KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-11).

- **DIRECT-RUN-GUARD-EXITS-GREEN-WHEN-ITS-PATH-DOES-NOT-RESOLVE** — invariant: a kit command line whose own path
  cannot be resolved fails, never exits 0 without running. Origin: `agent-workflow-kit/tools/direct-run.mjs:36-46`,
  the guard's catch answers false, so `main` never runs and the process exits 0 with no output. Narrow fix: none
  agreed; a failed resolve of a path Node is already running is not reachable by a known state. Proof: none yet.
  Residual exposure, not live: no run shows it; the census's `stat` fault point leaves path resolving out for this
  reason (spec kit/checker-verdict, part census). Raised by the lens at the S1 spec review of
  KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-10).

- **PUBLISHED-VERSION-WITHOUT-A-TAG-IS-REFUSED-ON-MOVED-BYTES** — invariant: a version this repository published is
  never refused only because its tag push did not happen. Origin: `scripts/release/shipped-change.mjs:222`, a published
  version with no tag whose fresh pack's integrity differs exits 1 even when this commit published it (a run that
  stopped before its tag push, then npm's pack output moved), since nothing proves which commit was published (spec
  release/shipped-change, Stated limits). Narrow fix: none in code; the recovery is a lightweight tag pushed at the
  published commit, then a re-run. Proof: the S2 case `differing integrities with absent tag` (exit 1), a row of the
  judgment table at `scripts/release/shipped-change.test.mjs:257`. Residual exposure,
  not live: the published memory 11.0.1, engine 6.0.3 and kit 23.3.1 carry their tags on origin. Raised by the lens at the S20 spec review
  (2026-11-08).
- **RELEASE-SCRIPTS-REPEAT-THE-GIT-READER-PIECES** — invariant: no duplicated logic; a helper, constant or block two
  places need has one definition every user takes. Origin: `scripts/release/shipped-change.mjs` repeats three
  definitions of its neighbours: the commit-id pattern (`:64`, beside `GIT_OID` of `scripts/release/release-receipt.mjs:20`,
  which lacks the `i` flag), the git environment cleared of every `GIT_*` variable with `LC_ALL=C` (`:125`, beside
  `scripts/release/bridge-baseline.mjs:26`) and the realpath check of git's top level (`:150`, beside
  `bridge-baseline.mjs:91-92`, the rule the shipped-change spec cites). Raised by the review lens at S5's code-session
  self-review of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15) and left by the user's decision: one definition needs an
  export from, or a new module beside, `release-receipt.mjs` and `bridge-baseline.mjs`, which would then fall whole
  under every rule; the plan's amendment of 2026-12-16 names these three repeated definitions as an undone part, and
  its approval's yes covers it. Narrow fix: none. Direction: one release git
  reader module the three scripts import, each change of `release-receipt.mjs` and `bridge-baseline.mjs` an unavoidable
  edit, the case-insensitive flag settled by what git prints. Residual not live: the copies agree today but for the
  pattern's letter case, which git's lower-case output never meets. Proof: each script's suite in the unit-test gate.
- **WORKFLOW-SHELL-IS-PINNED-ONLY-BY-ITS-TEXT** — invariant: a test checks this project's code, never the text of a
  configuration file. Origin: the shell embedded in `.github/workflows/stats.yml` (the collector's call, the branch it
  writes, the empty first tree, no carried history) is guarded only by the four rows of `WORKFLOW_CASES`
  (`scripts/stats/snapshot.test.mjs:139`), and the publish shell of `.github/workflows/_publish-one.yml` (undraft, `draft_id_settled`) only by the
  text pins of `scripts/release/publish-workflow.test.mjs`; checked rows F217 and F218 keep those pins until the shell
  moves into a tested script or gains an equal check. Left by S5 of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15) with a
  named fact: moving CI shell is outside its claims. Narrow fix: none. Direction: each workflow's logic moves into a
  script its suite runs, then the text pins leave. Residual not live: the pins go red on a changed line; they read no
  behaviour, so a line kept with changed meaning passes. Proof: both suites run in the unit-test gate before every
  commit.
- **SNAPSHOT-HISTORY-READ-SWALLOWS-EVERY-ERROR** — invariant: no error is swallowed. Origin:
  `scripts/stats/snapshot.mjs:179-182` reads `history.csv` and treats every failure as a first run (an empty `catch`),
  so an unreadable history (a permission or an I/O error) is overwritten with a header and today's row. Left by S5 of
  TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15), whose plan keeps the code file untouched. Narrow fix: accept only `ENOENT`
  and rethrow the rest, red first through the suite's injected reader. Residual not live: the stats job writes to a
  fresh checkout of its own branch, where the file is either present and readable or absent. Proof: none today, since
  the suite's injected storage reader (`scripts/stats/snapshot.test.mjs:178`, used by its `main` cases) throws only a
  missing file; the narrow fix's case, a reader that throws EACCES, shows the error reaching the caller and the
  history kept.
- **SNAPSHOT-UTC-DATE-CASE-HOLDS-ONLY-OFF-UTC** — invariant: the snapshot's default date is the UTC date on every
  host. Origin: `scripts/stats/snapshot.test.mjs:367` fixes the clock at 2026-08-09T23:34:56Z and expects 2026-08-09,
  so it catches a local-date default only where the local date at that instant is 2026-08-10 (a zone east of UTC by
  at least 26 minutes); on a UTC host, CI's included, a local-date default passes. The base case compared with
  `toISOString` and had the same limit. Raised in the diff review of S5 of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-16).
  Narrow fix: none. Direction: run the case in a child with an explicit zone east of UTC (`TZ=Asia/Tokyo`) and show a
  local-date mutation of `scripts/stats/snapshot.mjs:205` red there. Residual exposure: the unit-tests gate sets no
  zone, so it catches the regression only on a host whose local date at that instant is already 2026-08-10, as on this
  repository's current host (+05); a gate or CI run on a UTC host passes it.
- **SHIPPED-CHANGE-IS-A-FLAT-FILE** — invariant: a module is a directory holding its code, its tests and its entry.
  Origin: `scripts/release/shipped-change.mjs` and its suite stay flat files in `scripts/release/`, and
  `.github/workflows/_publish-one.yml:209`, `:222` call the script's path. Left by S5 of TEST-SUITE-FITS-FIVE-MINUTES
  (2026-12-15), its plan's named undone part: the epic's approved Value puts moving flat code into a module outside a
  cut story, and the workflow lies outside its claims. Narrow fix: none. Direction: one story moves the script and its
  suite into `scripts/release/shipped-change/` with an index and the workflow's two calls together. Residual not live:
  layout only; behaviour unchanged. Proof: `scripts/release/publish-workflow.test.mjs` pins the workflow's call path.

- **CODEX-POSTURE-FUNCTIONS-ONE-HOME** — invariant: a posture function both codex wrappers run has one source.
  Origin: `codex-cli-bridge/bin/codex-exec.sh:633-669` and `codex-review.sh:541-584` carry the same posture functions
  by hand (out of scope for S19, spec testing/fixture-isolation). Narrow fix: one sourced file in the bridge's `bin/`
  both wrappers source, mirrored by `scripts/sync-mirrors.mjs`. Proof: the wrapper suites green with one definition and
  a drift cell gone. Residual exposure, not live: the two copies are equal today. Raised at the S19 spec review.
- **CENSUS-PASSES-A-GIT-LED-LIST-WITH-AN-OPERAND** — invariant: a literal `init` or `clone` that a literal `'git'`
  leads counts as invoking whatever follows it. Origin: `scripts/testing/fixture-scopes.test.mjs:163` takes a git-led
  list as invoking only when `isCommandShape` holds (an option or the end after `init`, three arguments from `clone`),
  so `['git', 'init', 'repository']` or `['git', 'clone', 'https://host/x']` falls to the word-list arm (`:166`) as
  passing; the call form `sh(dir, 'git', 'init', 'repository')` is unclassified, so it fails closed. Raised by the
  review lens at S5's code-session self-review of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-15); the approved S5 table
  names no such shape, so no case asks for the branch. Narrow fix: the list arm takes a git-led prefix for `init` and
  `clone` whatever follows, the operation check kept for `submodule`, with the shape added to the S5 table (a spec
  revision), red first. Residual not live: no tracked source holds a git-led `init` or `clone` list followed by a
  non-option literal (lens search, 2026-12-15). Proof: the tracked-tree census case runs in the unit-test gate.
- **CENSUS-SHAPE-ROWS-THAT-NEVER-REACH-THE-CLASSIFIER** — invariant: a case asserts an outcome a break can change.
  Origin: the S5 table's passing rows `"assert.ok(ok, 'git init for the move lines')"` and `'/git init .* failed/'`
  (`scripts/testing/fixture-scopes.test.mjs:197-198`) hold no literal whose whole text is a repository command, so
  `scanSources` (`:177`) never hands them to the classifier, and with the string or the regex arm of `TOKEN_GRAMMAR`
  removed they still pass; spec testing/fixture-isolation S5 pins both texts. Raised by the review lens at S5's
  code-session self-review (2026-12-15). Narrow fix: a spec revision trading each for a source holding a quoted word,
  such as `/'init' failed/`, so the regex arm's loss turns the row red. Residual not live: the other rows exercise the
  string arm. Proof: the shape-table case in the unit-test gate.
- **FIXTURE-HELPER-CONFIG-STATUS-UNREAD** — invariant: a failed `config maintenance.auto false` of the fixture helper
  fails its test. Origin: `agent-workflow-kit/test/tier-walk-harness.test.mjs:114` records the helper's config call
  under the label `init` (the getStep of `tier-walk-e2e.test.mjs:137` reads only the first), and
  `agent-workflow-kit/tools/core-evidence-store.test.mjs:282-285` reads any failed call as "no sha256" and skips.
  Narrow fix: label the config call apart and assert its status; collect only the init result for the skip. Proof: a
  runner whose config call fails turns each cell red. Residual exposure, not live: the config call has not failed on
  any host. Raised by the review lens at the S19 diff review (2026-11-07).
- **PACKAGE-SEAL-ROOT-NOT-REALPATH** — invariant: the restore unmounts every seal mount whatever symlink the workspace
  path holds. Origin: `scripts/testing/package-seal.mjs:9` resolves the checkout root without `realpathSync`, while the
  kernel records the resolved mount point, so `planRestore` (`:29-36`) matches no mount under a symlinked workspace.
  Narrow fix: `realpathSync` at `:9`. Proof: an S7 row with a symlinked root. Residual exposure, not live: GitHub-hosted
  runners have no symlink in the workspace path. Raised by the review lens at the S19 diff review (2026-11-07).

- **GATE-HOOK-RESTATES-THE-DECLARATION-SCHEMA** — invariant: every constant the bundled gate hook shares with a kit
  module is a generated, drift-checked copy of that module's export, never a hand copy. Origin:
  `agent-workflow-kit/references/hooks/gate-approve.mjs:102-108` restates the gate id rule, `GATE_KEYS` and
  `LCOV_PRODUCER_KEY` from `agent-workflow-kit/tools/gates-declaration.mjs:25-33`, and
  `agent-workflow-kit/references/hooks/gate-approve.mjs:100` restates `BASH_ALLOW_PATTERN` from
  `agent-workflow-kit/tools/velocity-profile.mjs:246`, by hand (the stated limit of the part gate-hook-lists, JEV S16). Since S1 of PROMPTING-COMMAND-REACHES-THE-USER the
  read-lane list is the generated `READ_LANE_CORE`, and these restatements are what is left.
  Narrow fix: a second generated region rendered by the `gate-hook-lists` family of `scripts/sync-mirrors.mjs` from
  `gates-declaration.mjs` and `velocity-profile.mjs`, each constant first exported by its source. Proof: a sync-mirrors
  cell where a changed source value makes `--check` name the hook at exit 1, and the hook's suite green on the region.
  Residual exposure, not live: today each restated value equals its source, and the hook suite's `lcovProducer` cells
  (`agent-workflow-kit/test/gate-approve-hook.test.mjs:227-265`) hold the hook and the runner to one verdict.

- **RELEASE-POLL-DIES-ON-ONE-GH-ERROR** — invariant: a transport failure of one `gh api` call while a dispatched run is
  polled is retried on the next tick within the poll timeout; it never ends the stage. Origin:
  `scripts/release/dispatch-publish.mjs:458-475` (`pollRunToConclusion` calls `ghApi` once per tick with no catch, and
  `ghApi` throws exit 4). Measured on the kit 23.2.0 release (2026-11-04): the live stage died at exit 4 while it
  polled the dry run; nothing was published. Narrow fix: a failure carrying `.transport` retries on the next tick.
  Proof: a dispatch-publish test whose fake `ghApi` throws a transport failure once, then reports a successful
  completed run, and the run concludes success. Residual exposure, not live: a fresh start after the manual
  adjudication below recovers, at the cost of one more release cycle.

- **RELEASE-LIVE-UNKNOWN-BEFORE-ANY-LIVE-DISPATCH** — invariant: the receipt marks the live dispatch unknown only when
  the live dispatch may have been sent; a failure in the dry-run phase leaves `live` failed and resumable with
  `--from live`. Origin: `scripts/release/release-run.mjs:336` judges the live stage by the dispatcher's exit code
  alone, and that code does not tell the dry-run phase from the live one. Measured twice on the kit 23.2.0 release:
  exit 4 and exit 6, both in the dry-run phase, left `dispatched: unknown`; `--from verify` was the only resume allowed
  and fails by design when nothing was published, so the receipt was adjudicated by hand (every run at HEAD a dry run,
  npm and the Release absent), removed, and the release started again with `--from preflight-remote`. Narrow fix: the
  dispatcher reports the phase it failed in and the live outcome maps a dry-run-phase failure to a plain fail. Proof:
  a release-run test whose live child fails before its live dispatch and whose receipt then admits `--from live`.
  Residual exposure, not live: the manual adjudication above.

- **RELEASE-VERIFY-WINDOW-SHORTER-THAN-REGISTRY-LAG** — invariant: the npm `@latest` verify waits at least as long as
  the registry's observed propagation lag. Origin: `scripts/release/dispatch-publish.mjs:116-117` (10 attempts, 10 s
  apart). Measured on the kit 23.2.0 release: published at 16:58:39Z, `latest` still 23.1.0 at 17:02:13Z and 23.2.0
  a minute later; the verify stage failed at exit 8 and `--from verify` then passed. Narrow fix: a window of about
  five minutes. Proof: a test pins the window's length. Residual exposure, not live: `--from verify` recovers without
  a second ask. Measured again on kit 23.3.0 (2026-11-06): the kit's `latest` lagged past all 10 attempts.

- **RELEASE-DISPATCH-GH-CALLS-HAVE-NO-DEADLINE** — invariant: every `gh api` call of the dispatch path ends within a
  bound, so a stalled connection fails the stage instead of holding it. Origin: `scripts/release/dispatch-publish.mjs:438`
  (`listRuns`) and `:481-489` call `ghApi` with no `deadlineMs`, unlike `:170` and `:536`. Measured on the kit 23.3.0
  release (2026-11-06): the pre-dispatch run listing of the live phase hung 21 minutes through the sandbox proxy; the
  run was stopped, nothing had been dispatched (every run at HEAD a dry run, npm and the Release absent), the receipt
  set aside and the release resumed `--from preflight-remote`. Narrow fix: the listing and poll GETs take the verify
  deadline; the POST stays unbounded only if a timeout cannot tell sent from unsent. Proof: a dispatch-publish test
  whose fake `ghApi` never returns for a listing GET without a deadline and ends at the deadline with one. Residual
  exposure, NOT live: the stop-and-resume recovery above, which sends nothing twice.
- **RELEASE-RUN-STAGE-REASON-HIDDEN-BY-COMMIT-OUTPUT** — invariant: a failed release-run stage prints its own reason
  where the operator reads it, after any earlier stage's output. Origin: `scripts/release/release-run.mjs` prints the
  commit stage's whole pre-commit output (a ~50 KB docs-size table) before `preflight-remote`; on kit 23.3.0
  (2026-11-06) `preflight-remote` refused at exit 3 for the second time in two releases and its reason was cut from
  view, while the same check passed alone a minute later. Narrow fix: the commit stage keeps only the hook's failure
  lines, or each stage's reason prints last. Proof: a release-run test whose fake commit prints 60 KB and whose
  preflight fails; the reason is the last line. Residual exposure, NOT live: the stage re-run alone shows it.
- **BRIDGE-BASELINE-ADMITS-A-LOWERED-VERSION** — invariant: changed bridge bytes ship with a bridge version greater
  than the baseline's. Origin: `scripts/release/bridge-baseline.mjs:81` compares `currentVersion === baselineVersion`
  (story S18 of JEV-JUDGE-BRIDGE-AND-GATE-LOG-TRIAGE, raised by the lens at its diff review). Narrow fix: refuse when the
  bytes changed and `compareSemver(currentVersion, baselineVersion) <= 0`, importing `compareSemver` from
  `agent-workflow-kit/tools/semver-lite.mjs` (no second comparator); the refusal names both versions. Proof: a
  bridge-baseline cell with changed bytes and a hand-lowered version, refused. Residual exposure, NOT live:
  `version-sync --bump` refuses a version below the current one (`scripts/release/version-sync.mjs:522-523`), so only a
  hand edit of a manifest reaches it.
- **BRIDGE-SETTINGS-OFFERED-CATALOG-HAS-THREE-SEAMS** — invariant: one predicate decides an offered-catalog posture
  entry across the settings reader and writer (the allowed label, the control-byte note, the catalog, the shadow line).
  Origin: `agent-workflow-kit/tools/bridge-settings-read.mjs:78` (`allowedLabel` falls back to the CLI text when
  `offered` is absent or not an array, and prints an empty label for an empty array), `bridge-settings-read.mjs:185`
  (`JUDGE_MODEL_KEY`), `agent-workflow-kit/tools/bridge-settings.mjs` (`usesManifestCatalog`); raised by codex, agy
  and the lens at the S18 diff review. Narrow fix: export one predicate from `bridge-settings-read.mjs` (an entry with
  `offered`, or a bridge with no CLI catalog bound) and key all four on it, the label reading "the bundled manifest has
  no usable offered list" when it is unusable; `CATALOG_BOUNDS_MILLISECONDS` moves to a leaf with no `node:child_process` import
  that both `bridge-catalog.mjs` and `bridge-settings-read.mjs` import, so the read-only core gains no spawn import.
  Proof: a bridge-settings-model cell over the S15 broken-bundle fixture whose read-out label names the unusable list;
  a cell with a fixture posture bridge that has neither a bound nor `offered`. Residual exposure, NOT live: `manifest
  validate --strict` refuses a present but unusable `offered`, `jev-ask.test.mjs` S20 pins that the shipped
  `JEV_MODEL` carries one, and the judge is the only posture bridge without a CLI catalog bound.

- **USER-SERVICES-LIST-READS-A-NON-REGULAR-FILE** — invariant: the user loader refuses a `services.json` that is not
  a regular file, as `agent-workflow-kit/tools/bridge-settings-read.mjs:119` does for its sibling settings file.
  Origin: `agent-workflow-kit/tools/services/index.mjs:112-120` (`loadUserServices` reads with no file-type check;
  story S15 of JEV-JUDGE-BRIDGE-AND-GATE-LOG-TRIAGE). Narrow fix: an lstat regular-file check before the read,
  refusing by name. Proof: a FIFO cell in S10 of spec kit/services that refuses without blocking. Residual exposure,
  not live: only a user who places a pipe at that path hangs setup, the refresh or the tier, and Ctrl-C ends it.

- **HOST-DIFF-NOTE-MISSES-USER-SERVICES** — invariant: the pre-dispatch host-diff note names every host a bridge run
  reaches. Origin: story S15 of JEV-JUDGE-BRIDGE-AND-GATE-LOG-TRIAGE adds the user's own services list
  (`~/.config/agent-workflow/services.json`, spec kit/services, part user-list), whose hosts join every placed bridge's
  `service-facts.txt` and the bridge tier; the note still says "the hosts of the services its manifest names" in the
  antigravity bridge's `capability.json:37` and `bin/agy-review.sh:167` (and their kit mirrors),
  `agent-workflow-kit/tools/detect-backends.mjs:146`, `agent-workflow-kit/tools/procedures/session/cost-lanes.mjs:8` and the engine's
  `orchestration.md:201` — the root's Out of scope. Narrow fix: each site says "the hosts of the services its manifest
  names and of your own services list", a bridge and engine release. Proof: a grep of the five sites finds the new
  wording and the procedures render prints it. Residual exposure, not live: an orchestrator that diffs only the
  manifest's hosts may miss a user host before a first dispatch; the run itself still reaches it through the tier.

- **JEV-SANDBOXED-WRAPPER-NEEDS-NO-USER-STEP** — invariant: a delegated run reaches Jev with no hand settings edit by
  the user. Origin: on 2026-10-06 Claude Code 2.1.291 ran an agent's plain `codex-review` inside its sandbox although
  the project lists it in `excludedCommands`. The hosts closed with AD-172 (kit 14.24.0), the state dirs and the
  `<wrapper> *` exclusions with story S2 of BRIDGES-WORK-UNDER-THE-SANDBOX: `velocity-profile --bridge-tier` seeds
  the used bridges' hosts into `sandbox.network.allowedDomains` and their state dirs into
  `sandbox.filesystem.allowWrite` on the upgrade's chat yes (spec velocity-profile). What stays: the no-step route —
  a harness that keeps an excluded wrapper sandboxed still needs that consented step. The fix launches the wrappers
  outside the Bash sandbox (e.g. through the kit's MCP server), a story, since it routes around a sandbox an admin may
  mandate. Proof, the only one that closes the row: a sandboxed agent's plain `codex-review` gets a Jev answer with no
  settings step at all.
- **RUN-GATES-PRODUCER-COMMENT-NAMES-A-RETIRED-FORM** — invariant: no comment in shipped code names a retired gate
  form as the kit's own. Origin: once story S2 of TEST-GATES-PRINT-ONLY-THEIR-FAILURES lands, the kit's one producer
  form is `node scripts/agent-workflow/run.mjs unit-tests`, yet the preflight comment at
  `agent-workflow-kit/tools/run-gates.mjs:201-202` still calls `${VAR:?word}` "the canonical producer destination"; the
  epic's Non-goals keep the gate runner untouched. Narrow fix: the comment says the required-parameter form is what a
  hand-written producer cmd carries. Raised by the S2 spec review (agy, lens).
- **COVERAGE-PRODUCER-GUARD-REMEDY-WORDING** — invariant: the line a failed unit-tests guard prints names a remedy
  that clears it. Origin: the S2 spec review's last re-read (lens) of `docs/ai/specs/kit/coverage-producer.md` "One
  guard on every write of the form". S2's tests session folded two clauses into the draft and pinned them in
  `agent-workflow-kit/tools/gates-init.test.mjs` (spec:coverage-producer/S3): a `run.mjs` that is a directory or a
  link is named as cleared by hand first (the specs op refuses beside it, `agent-workflow-kit/tools/ensure-specs.mjs:44,71,83,163,168`),
  and `buildOffer` returns `guardWithheld`, the advisor's signal. What stays: (a) a linked kit folder passes a guard that
  reads `run.mjs` as a regular file while the specs op refuses beside it; (b) "with none" leaves the unreadable
  Node-evidence probe unnamed (`docs/ai/specs/kit/node-evidence.md:26-27`), and the migration, which has no
  Node-evidence probe, cannot tell none from a kit folder not yet placed. Narrow fix: the guard judges the kit folder
  without following a link (as kit-command's proof (a) does) and names the probe's answer where one is read.
- **BRIDGE-TIER-FLAGLESS-READS-NO-MANIFEST-UNPINNED** — invariant: a flagless or `--kit-tools` velocity run reads no
  bridge manifest. Origin: spec velocity-profile S4 pins the manifest STOP only on `--bridge-tier`; the advisor's
  core plan has no catch (`agent-workflow-kit/tools/recommendations.mjs:446-449`), so a manifest read on every mode
  would turn a broken bundle into a crash there. Narrow fix: one cell running the flagless and `--kit-tools` writer
  over an unreadable bundle root with today's result. Raised by the S11 spec review (lens).
- **BRIDGE-TIER-ADVISOR-ON-WRONG-TYPED-NETWORK-KEY-UNPINNED** — invariant: a wrong-typed project network key or an
  unreadable manifest makes the Recommendations bridge-tier item a stated skip, never an offer the apply refuses.
  Origin: the shared velocity preflight takes no flag (`agent-workflow-kit/tools/velocity-profile.mjs:862`), so where
  the S11 network check lives decides the advisor's outcome (`recommendations.mjs:435-442,458-465`), and spec
  velocity-profile does not pin it. Narrow fix: one advisor cell over `allowedDomains: "<string>"` expecting the skip
  line. Raised by the S11 spec review (lens, round 2).
- **BRIDGE-TIER-S1-ZERO-HOSTS-COUNT-UNPINNED** — invariant: with no bridge placed a `--bridge-tier` run prints no
  `allowedDomains` count line. Origin: `agent-workflow-kit/tools/velocity-profile.test.mjs:1114` asserts no match on
  `entries: [1-9]`, which an `entries: 0` line passes; the code gates the three lines on `hostsToAdd +
  hostsAlreadyPresent` (`agent-workflow-kit/tools/velocity-profile.mjs:651`). Narrow fix:
  `assert.equal(listedHosts(r.stdout), undefined)`. Residual: not live, the line is not printed today. Raised by the
  S11 diff review (lens).
- **VELOCITY-PREFLIGHT-REFUSES-A-SETTINGS-AUTO-MODE** — invariant: a project whose settings run the harness in auto mode
  gets the apply ask rule like any other. Origin: the velocity preflight stops on any `permissions.defaultMode` outside
  `SAFE_DEFAULT_MODES` in either project settings file (`agent-workflow-kit/tools/velocity-profile.mjs:847`,
  `isUnsafeMode`), and the gate-hook preflight reads the same judgement through `resolveEffectiveMode`
  (`agent-workflow-kit/tools/gate-hook.mjs:289`), so admitting `auto` reaches beyond this writer. Narrow fix: none in
  story S7 of BRIDGES-WORK-UNDER-THE-SANDBOX (a non-goal of its plan); such a project's user takes the one plain step on
  each auto-mode refusal. Proof when one lands: a velocity apply on a project with `defaultMode: "auto"` seeds the rule
  and the gate-hook preflight's verdict on it is unchanged. Residual exposure, live and stated: that project never gets
  the rule; an `auto` in the user scope stops nothing.

- **JEV-KEY-IN-EVERY-DELEGATED-RUN** — invariant: a delegated run's environment carries no secret its task does not
  use. Origin: the shared key rule `aw_scrub_billing_keys` (every bridge wrapper, spec jev-every-run) passes
  `TYPESAFE_API_KEY` into every codex and agy run, its task needing Jev or not, and codex's server-side `web_search`
  reaches pages outside the permissions profile `jev` (P9), so the key sits beside a channel the profile does not
  bound (R2.17). Narrow fix: none today — the maintainer ruled Jev into every run (R1, R2, 2026-10-05), and both
  SKILL.md paragraphs state the residual. Proof when one lands: a run whose task names no Jev step sees no key, or a
  `web_search` run that cannot read the environment. Residual exposure, live and stated: a prompt-injected page
  reached through `web_search` could ask the delegate to send the key elsewhere; the profile refuses every host but
  `api.typesafe.ai` and `docs.typesafe.ai` for a command, not for the server-side tool. Raised by the S10 spec review.
- **JEV-S10-S23-TABLE-CELL-BLIND-SPOT** — invariant: no shipped bridge page states codex's network as forced off
  without naming the fallback. Origin: `agent-workflow-kit/test/jev-every-run.test.mjs:115`, `NETWORK_OFF` needs the
  word "network" beside OFF, so a Markdown table cell (`| OFF (we force it off) |` under a `Network?` column) never
  matches; the S10 diff review found such a row in `codex-cli-bridge/references/sandbox-and-flags.md` and fixed the
  text. Narrow fix: the S23 sweep also reads each table row with its column header. Proof: a cell `OFF` under a
  `Network?` header fails S23. Residual exposure, not live: no shipped page carries such a cell today. Raised by the
  review lens at the S10 diff review (2026-10-05).
- **JEV-S10-EXIT-72-DROPS-NESTED-SANDBOX-HINT** — invariant: a nested-sandbox failure always prints its recovery
  hint. Origin: `codex-cli-bridge/bin/codex-exec.sh:1707`, the exit-72 branch on `bwrap: execvp … Permission
  denied` returns before `aw_scan_nested_sandbox`, so the earlier diagnosis and its recovery lane are not printed.
  Narrow fix: run the nested-sandbox scan before the exit-72 return. Proof: a fake trace with that line exits 72
  and prints the recovery hint. Raised by codex at the S10 release review (2026-10-06).
- **CODEX-CATALOG-EMPTY-EFFORTS-REMEDY** — `codex-cli-bridge/bin/codex-exec.sh:1054` and
  `codex-review.sh:487` split the catalog parser's answer with `IFS=$'\t' read`; TAB is IFS
  whitespace, so an empty field collapses. An effective entry with `supported_reasoning_levels: []`
  sends `effort<TAB><TAB><slug><TAB><level>` and the refusal prints `offered: <slug>` and the remedy
  `CODEX_MODEL=<level>` / `CODEX_EFFORT=` (spec bridge-model S9 wants the default or one whole
  entry). The refusal itself is right. Narrow fix: a `\x1f` separator in the parser's join and the
  `IFS`, or an empty array read as unreadable like an absent one; one cell in
  `codex-model-posture.test.mjs`, mirrors synced. Raised by codex and the review lens at the S1 diff
  council (2026-10-03); the shape is one codex does not ship.
- **AGY-REVIEW-HARNESS-SANDBOX-LEAK** — `makeSandbox` in
  `antigravity-cli-bridge/bin/agy-review-harness.test.mjs:188` creates an `agy-review-test-*` dir
  under `tmpdir()` that nothing removes (the `after` hook at :161 removes only the shared root), so
  every suite importing it — `agy-model-posture.test.mjs:34` included — leaves one directory per
  cell. Narrow fix: create sandboxes under `SHARED_ROOT`, or register each `home` for removal in the
  harness. Raised by codex at the S1 diff council (2026-10-03).
- **CODEX-EXEC-ACCOUNTED-LANE-COMMENT** — the section comment at `codex-cli-bridge/bin/codex-exec.sh:682`
  says "everything below fires only for a NONCED run", but the catalog check (:998-1070) sits below it
  and runs on every invocation. Comment-only; move the catalog block above the section header or
  scope the sentence to the mint core. Found while folding the S1 diff council (2026-10-03).
- **POSTURE-READ-NUL-IS-SILENT** — `aw_read_posture` (the shared settings span, e.g.
  `codex-cli-bridge/bin/codex-exec.sh:279`, byte-identical in all four wrappers) reads the line with
  `grep "^${key}=" "$file"`; a NUL anywhere in the settings file switches GNU grep to binary mode, no
  line comes back, and the model key silently takes the default — spec bridge-model S17 wants a
  warning for a control byte. Narrow fix: a separate NUL check on the file before the read (bash
  drops NUL bytes in a command substitution, so the value screen can never see one) that warns once
  and keeps the default; a cell per bridge suite, the parity span kept byte-identical. Raised by codex at the S1 diff council round 2 (2026-10-03).
- **POSTURE-SUITES-ASSUME-TIMEOUT-BINARY** — `antigravity-cli-bridge/bin/agy-model-posture.test.mjs:14`
  resolves only `timeout`; on a host with only `gtimeout` (macOS + coreutils) `REAL_TIMEOUT` is empty and the
  fake-timeout cells `exec ""`. Narrow fix: resolve `timeout || gtimeout` and skip the bounded-read cells when neither
  exists. Raised by codex at the S1 diff council round 2 (2026-10-03). Its codex half left with S3 of
  TEST-SUITE-FITS-FIVE-MINUTES (2026-12-14): the codex suites write their own fake `timeout`.
- **POSTURE-KIND-ADMITS-LINE-SEPARATORS** — the `posture` kind (`agent-workflow-kit/tools/manifest/validate.mjs:59`)
  refuses only edge whitespace, so `--set 'AGY_MODEL=Bogus<U+2028>X' --apply` passes; `KEY_LINE_RE`'s `(.*)$`
  (`bridge-settings-read.mjs:27`) cannot cross U+2028, the judgment then sees no key, judges the default and writes an
  unoffered model (the wrappers' `grep` reads it and refuse every run). Narrow fix: the kind refuses
  `[  ]`, and `KEY_LINE_RE` reads `([^\n]*)` as grep does; one S7 cell. Raised by the review lens at the
  S2 diff council (2026-10-03). Same class: `hasControlByte` (`bridge-settings-read.mjs:166`) misses NUL, so a
  hand-edited `CODEX_MODEL=x<NUL>` file line reads `[setting]`, prints the raw NUL and refuses a later
  `--set CODEX_EFFORT`, while the wrappers' grep sees a binary file and runs the default; fix `[\x00-\x1f\x7f]`
  for the posture lane (raised by the lens at round 2).
- **CATALOG-LOOKUP-PATH-DIFFERS-FROM-WRAPPER** — invariant: the kit's catalog read finds the CLI the run would use.
  Origin: `agent-workflow-kit/tools/bridge-catalog.mjs`, its PATH search, raised by the review lens at the S2 diff
  council. Two cases are left: the search ignores PATHEXT, so a native-Windows `codex.cmd` reads "not installed"; and it
  skips a relative or empty `PATH` entry, which a plain `agy-run` still follows. Narrow fix: none; PATHEXT needs a Windows
  host to prove. Residual exposure, not live: "not installed" leaves a set unchecked and says so; with one agy behind a
  relative entry and another behind a later absolute one, a set is judged and written by the second one's list while a plain
  `agy-run` starts the first and judges the model again by its own; `agy-review` refuses such a `PATH` entry before any run. Proof: bridge-settings S21 holds the `$HOME/.local/bin` half.
- **AGY-PROBE-READS-A-GROWING-FILE-TO-ITS-END** — invariant: a probe of agy ends within its bound. Origin:
  `antigravity-cli-bridge/bin/agy-catalog.sh`, `print_agy_probe`: after agy itself exits 0, `cat` reads the private file to its
  end, so a descendant that kept writing faster than `cat` reads would hold the wrapper. Raised in the re-check of 2026-12-23.
  Narrow fix: a size limit on the read, an excess being a failed probe. Residual exposure, not live: `agy models`, `--help` and
  `--version` each print a few kilobytes, and no descendant that writes after them is known. Proof: bridge-model S26 and
  agy-review-boundary S5 hold a descendant that only keeps the output open.
- **SETTINGS-PATH-NORMALIZES-WHAT-WRAPPERS-KEEP** — invariant: the settings writer and the wrappers name one file. Origin:
  `agent-workflow-kit/tools/bridge-settings-read.mjs`, `settingsDir`: `join` folds `..` by text, while the wrappers hand
  `$XDG_CONFIG_HOME` to the system as it stands, so with a value holding a symlink followed by `..` the command reads and
  writes a file the wrappers never read. Raised in the re-check of 2026-12-23. Narrow fix: refuse, on a read and on a write, a
  folder that holds a `..` part. Residual exposure, not live: it needs an `XDG_CONFIG_HOME`, or with none set a `HOME`, of that shape.
  Proof: read from the code, not run.
- **AGY-SUITES-REPEAT-A-CHECK-OR-READ-A-SHAPE** — invariant: one case per break, and a check reads behaviour. Origin: the last
  re-check of 2026-12-23: `antigravity-cli-bridge/bin/agy-review.test.mjs`, the S1 case counts receipts as S9 does;
  `agent-workflow-kit/tools/bridge-settings-model.test.mjs`, agy-review-boundary S12 reads `value` and not `condition` of an
  enforced rule, and the agy bound case reads the shape of a shell assignment. Narrow fix: drop the count, read both fields,
  compare the arguments the fake `timeout` of S26 receives. Residual exposure, not live: the shipped code is right in all three.
- **AGY-DELIVERY-AND-UNCHECKED-TEXTS-PROMISE-TOO-MUCH** — invariant: a printed text is true in every state. Origin, the same
  re-check: the retired-setting notice in `antigravity-cli-bridge/bin/agy-review.sh`, `capability.json` and
  `references/models-and-flags.md` promise that an oversized code review is delivered and name no feed limit; the warning of
  `agent-workflow-kit/tools/bridge-settings.mjs` promises a check at run time that an unreadable catalog skips. Narrow fix:
  name the limits and the condition, as `SKILL.md` does. Residual exposure, not live: no run and no receipt depends on them.
- **TASK-TEMPLATE-AND-GUIDE-LEAVE-OUT-WHAT-EVERY-WRITER-HAS** — invariant: every form of a task prompt the kit ships leads to what
  the canon's *The task* says every writer has before the first edit. Origin: the lens, round 1 of the diff review of 2026-12-23:
  `agent-workflow-kit/tools/tier-guide-facts.mjs:200` tells the user only to fill the template's closed list, and the Reads of
  `agent-workflow-kit/references/authoring/TASK_TEMPLATE.md:10-12` hold a scenario line and the plan alone. Narrow fix: after "copied
  verbatim" at `:200` add "; then add what the engine's The task says every writer has before the first edit, its paths under ## Reads
  and its suites and gates under ## Run", with the same clause in the contract `docs/ai/specs/kit/tier/tier-guide/guide-stages.md:128`.
  Residual exposure, not live: the canon binds the one who writes the prompt (`procedures.md`, task step 1); the guide only does not
  remind of it. Proof: read, not run.
- **ONE-CHECK-SENTENCE-OMITS-THE-UNMAPPED-PATH-CHECK** — invariant: every sentence on a task's acceptance names each check that decides
  it. Origin: the lens and codex, the same round: "the row's tests are its one check" stands in
  `agent-workflow-engine/references/planning.md:352`, `agent-workflow-engine/references/procedures.md:544`, the contracts
  `docs/ai/specs/kit/tier/story-flow/task-run.md:16` and `docs/ai/specs/kit/carriers/activity-tiers.md:27`, and the pin
  `agent-workflow-engine/test/task-wave-canon.test.mjs:63-64`; `task-run.md:68-70` has only the tests repeated after a rollback. Narrow
  fix: "the row's tests, and the check plan-execution step 2 asks for a path without a mapped suite, are its only checks" ("a task's
  only checks" in `activity-tiers.md`), and `task-run.md:68-70` worded as `planning.md` *The task* now words a rollback. Residual
  exposure, not live: task step 3 and *The task* point to the acceptance rule of plan-execution step 2, which names every check.
  Proof: read from the texts, not run.
- **FOLD-ASK-SAYS-SAME-CHECK-NOT-A-GAP-IN-THE-BULLET** — invariant: a reviewer is asked for a replacement invariant only where the check
  bullet itself has a gap. Origin: codex, the same round: `ASK_FORMS` of `agent-workflow-kit/tools/procedures/review/review-loop.mjs` says "If a finding
  is the second case against the same check", which can be read as covering code that breaks an outcome the contract already states.
  The clause is quoted as exact in the contract `docs/ai/specs/kit/plan-review-loop/procedure.md`, so the fix needs that contract's
  revision. Narrow fix: "If a second finding exposes a gap in the same check bullet, propose a replacement invariant. If the code
  violates an outcome the contract already states, follow the late-state route and keep the contract unchanged." Residual exposure,
  not live: the clause is older than the new route, and the orchestrator folds by `procedures.md` plan-execution step 5, which says so.
  Proof: read from the texts, not run.
- **MODE-DOC-HARNESS-SHARED-WITH-NO-DOOR** — invariant: a test helper several slices use lives in a shared layer with an index. Origin:
  codex, round 2 of the diff review of 2026-12-23: `agent-workflow-kit/test/mode-doc-harness.test.mjs:37` is imported directly by five
  suites (`cheap-agents-executor`, `project-rules/code-themes`, `kit-lint-adopt/docs`, `kit-lint-adopt/project-harness`,
  `script-gate/docs`), and `agent-workflow-kit/test/` has no index. Narrow fix, a story of its own: a shared test layer of the kit with
  an index holds the harness and the five import through it; `references/scripts/test-support/` cannot, since it is a byte mirror whose
  contract `docs/ai/specs/memory/script-family.md` fixes its files. A new Module found after a plan's approval returns to the spec
  review (`planning.md`, the amendments paragraph), so the finding's own story could not carry it. Residual exposure, not live: import paths only. Proof: read from
  the imports, not run.
- **CATALOG-BOUND-WAITS-FOR-CLOSE** — invariant: a catalog read ends at its bound though a descendant holds its output.
  Origin: `codex-cli-bridge/bin/codex-exec.sh` and `codex-review.sh`, whose `$(timeout …)` waits for the pipe to close;
  raised by the review lens at the S2 diff council. The kit's reader and both agy wrappers no longer wait
  (bridge-settings S22, bridge-model S26). Narrow fix: the two codex wrappers write the read to a private file, as
  `antigravity-cli-bridge/bin/agy-catalog.sh` does, in the story that generates codex's default. Residual exposure, not
  live: no codex descendant that outlives `codex debug models` is known.
- **AGY-RUN-SETTINGS-CAN-NAME-A-MODEL** — invariant: the model of a run is the one the wrapper checked. Origin:
  `antigravity-cli-bridge/bin/agy.sh`, its passthrough refusals: `--model*` and `--effort*` after `--` are refused, a caller's
  `--settings` that itself names a model goes on unchanged. Raised in the spec review of
  AGY-BRIDGE-CURRENT-AND-DEFAULT-IS-HELIUM-MEDIUM (2026-12-23). Narrow fix: none measured; which of `--model` and such a
  setting wins in agy is not known. Residual exposure, not live: only a caller who writes that setting reaches it, `agy-run` is
  the probe role and writes no receipt, and `agy-review` takes no passthrough.
- **ADVISOR-COMMENT-KEEPS-THE-OLD-AGY-DENIAL-CLAIM** — invariant: a comment's fact is true of the tree. Origin:
  `agent-workflow-kit/tools/recommendations.mjs:1363` says that headless agy auto-denies its own `read_file` tool; on agy 1.6.2
  a plain run read a file of the current folder, and it is the review's own run settings that deny it. Left by
  AGY-BRIDGE-CURRENT-AND-DEFAULT-IS-HELIUM-MEDIUM (2026-12-23) with a named fact: the file is in no row of that plan.
  Narrow fix: the comment about a removed probe goes whole. Residual exposure, not live: a comment. Proof: a read.
- **AGY-CATALOG-SCRIPT-STANDS-IN-THE-WRAPPER-FOLDER** — invariant: a file's place is decided by its meaning, and a file
  holds one concern. Origin: `antigravity-cli-bridge/bin/agy-catalog.sh` holds what both agy wrappers share: the catalog
  check, the probe capture, the whitespace pattern, the `AGY_MAX_PROMPT_BYTES` check and the model report line. It stands beside the two wrappers
  that source it from their own folder, and it is one file because a second required file would change the load contract
  (bridge-model S25): both named exceptions of AGY-BRIDGE-CURRENT-AND-DEFAULT-IS-HELIUM-MEDIUM, approved by the user
  (2026-12-23). The two literals of the prompt ceiling stay in both wrappers, since `docs/ai/specs/kit/grounding/index.md`
  S7 reads them there. Narrow fix: none; direction: it moves into a module folder and splits by concern when the wrappers of
  that `bin/` are split. Residual exposure, not live: the place changes no behaviour, and a missing file is refused by name.
- **CATALOG-EFFORT-PARSE-DIVERGES** — `readEfforts` of `bridge-catalog.mjs`, through `isCatalogString`, refuses an empty
  effort and one with a control byte, which `effortsOf` of both codex wrappers (`codex-exec.sh`, `codex-review.sh`) does not: an entry with an empty effort reads "efforts
  unknown" in the kit (a set goes unchecked) and a list in the wrapper. Narrow fix: one rule in all three copies.
  Raised by the review lens at the S2 diff council.
- **POSTURE-RENDER-FOLDS-WHITESPACE** — `agent-workflow-kit/tools/bridge-posture.mjs:21` shows a posture value
  through `oneLine()`, so a value with a non-breaking or doubled space renders like the offered default while the
  wrapper passes the raw string and refuses it. Display only. Narrow fix: show the raw value JSON-escaped when it
  differs from `oneLine(value)`. Raised by the review lens at the S2 diff council.
- **POSTURE-SNAPSHOT-DROPS-REFUSAL** — `agent-workflow-kit/tools/bridge-settings-read.mjs:260` keeps no note in the
  snapshot's posture rows, so a control-byte env `CODEX_MODEL` renders `model=none (environment)` while the
  wrappers refuse the run. Display only. Narrow fix: carry a refused flag and render the refusal; keep `none` for
  an explicitly empty `AGY_MODEL`. Raised by codex at the S2 diff council (2026-10-03).
- **POSTURE-KIND-HEADER-COMMENTS** — `agent-workflow-kit/tools/manifest/validate.mjs:39-42` says every value the writer accepts passes the wrappers'
  `aw_settings_valid`; for the `posture` kind that function has no case (`*) return 1`, `codex-exec.sh:211`, the
  span byte-identical in all four wrappers) — the wrappers read those keys through `aw_read_posture` (non-empty, no
  control byte). Comment-only, no run-time effect. Narrow fix: scope the sentence to the applied kinds and name
  `aw_read_posture` as the wrapper side of `posture`. Raised by the review lens at the S2 attestation round.
- **STORY-FLOW-STEP-FIELDS-EQUAL-FLOW-STEPS** — invariant: every field of `planning.md`'s `## The story flow`
  step list states no less than the contract part `docs/ai/specs/kit/tier/story-flow/flow-steps.md`. Origin:
  `agent-workflow-engine/references/planning.md:11-51` (records after the review, repair runs, "Bridges"). Narrow
  fix shipped in the S1 diff review round 1: the three sentences, red first in `story-flow-canon.test.mjs` (S1).
  Proof: that cell. Residual exposure, not live: a later edit of another field (Epic, Spec, Plan) drifting from
  flow-steps; the S1 cell checks field labels only. Raised by the review lens and codex (2026-10-04).
- **STORY-FLOW-S5-DOCS-PATH-SELF-CHECK** — `agent-workflow-kit/test/template-region-parity.test.mjs:134` proves
  "reads nothing under docs/ai" only by its own source lacking the literal `docs/ai`; a path built from segments
  passes. Narrow fix: refuse any quoted `docs` path segment in the source. Raised by the review lens (2026-10-04).
- **PLAN-AUTHORING-STEP2-SUBAGENT-DRAFTS-THE-PLAN** — `agent-workflow-engine/references/procedures.md:61-65`: the
  Subagent author carrier "drafts the plan and any create / modify spec row", while `planning.md`'s Plan step
  names the orchestrator as the plan's maker. Narrow fix: the carrier drafts the contracts, the orchestrator the
  plan beside them; `agent-workflow-engine/references/procedures.test.mjs:324` follows. Raised by the review lens (2026-10-04).
- **STORY-FLOW-CANON-TOKEN-CHECKS** — `agent-workflow-engine/test/story-flow-canon.test.mjs` checks S1-S3 by
  tokens: a second `Check:`, an eighth step bullet, "at least two" rounds or a plan review worded outside
  `/plan[- ]review/` (the lens suite's wider `PLAN_REVIEW_RE`) still pass. Narrow fix: compare normalized step
  blocks with literals, count the bullets, share the wider regex. Raised by codex and agy (2026-10-04).
  Narrowed in kit 28.0.0 (2026-12-05): the cells of the procedures canon (S11, S12, S15) and of the lens fragment
  (S4) it also named were rewritten whole when they moved to `agent-workflow-engine/references/procedures.test.mjs`
  and `agent-workflow-engine/references/rules/lens.test.mjs`; only the story-flow canon suite's cells stay.
- **STORY-FLOW-S3-CANON-RESIDUALS** — invariant: `procedures.md` names only steps the flow runs and every
  disposition the story-flow review-loop part gives. Origins and narrow fixes: (1) `agent-workflow-engine/references/
  procedures.md:146` step 2 still says "before `flow-writer adoption` on an armed flow" — drop the clause, keep the
  robustness-brief sentence; (2) plan-execution step 5 (`procedures.md:165`) gives no route for a maintainer ruling
  that keeps a vetoed change — add the contract's sentence: the change commits only after a fresh grounded code-mode run of each
  vetoing bridge, the ruling in its decided register, returns ship-class; (3) `procedures.md:112-113` step 6 runs the
  readers sweep after the last round — the sweep runs over every name a fold changes before that fold's ask, and
  step 6 only checks the shape. Proof: one `agent-workflow-engine/references/procedures.test.mjs` cell per item. Residual exposure, not live:
  (1) the conditional names a verb the flow never runs, the contract's stated flow-writer residual; (2)
  `commit-guard` refuses the veto receipt, so nothing commits unreviewed; (3) a row step 6 adds reaches the
  maintainer's approval and its code the diff review. Raised by the review lens at the S1-S3 diff review
  (2026-10-04).
  Item (2) closed in kit 28.7.0 and engine 8.3.0: no finding of a diff review goes to the maintainer, so no ruling
  keeps a vetoed change, and step 5 states that only a ship receipt the gate takes lifts a veto; proof: the
  S29 and S30 cells of `agent-workflow-engine/references/procedures.test.mjs`.
- **STORY-FLOW-S2-CANON-TEST-PATTERNS** — `agent-workflow-engine/test/task-wave-canon.test.mjs`: the S11 pattern
  `/\brestore <oid> --nonce\b/` misses a nonced restore without the `<oid>` literal; `RETIRED_COMMANDS` refuses
  `dispatch open|return` but not a bare `dispatch` verb. Narrow fix: widen to `/\brestore\b.*?--nonce\b/`, add
  `/\bdispatch\s+(?!contract\b)/i`. Raised by agy at the S2 diff review (2026-10-04). Narrowed in kit 28.0.0
  (2026-12-05): the planning canon's S7 loop, moved to `agent-workflow-engine/references/planning.test.mjs:86-98`,
  now advances past each match's end.
- **STORY-FLOW-S8-PROMPT-AND-ACCEPTANCE-CLAUSES** — `agent-workflow-engine/test/task-wave-canon.test.mjs:44-45,65`:
  the S8 prompt tokens (`prompt`, `one … row`, `file`) match anywhere in The task, so "one prompt file for the rows
  of a hand-out" passes; the acceptance pin matches "was interrupted or returned no edit" alone, so "is accepted:"
  passes. Narrow fix: `/The orchestrator writes one prompt file from one ledger row/` replaces the three tokens; pin
  the whole "A run whose tests answer otherwise, or that was interrupted or returned no edit, is not accepted:".
  Raised by the review lens and codex at the S2 diff review round 2 (2026-10-04).
- **SLOTS-NO-STEP-READS-STILL-RENDER-A-BRIDGE** — invariant: no surface renders a bridge run for a slot no flow
  step reads: `epic.review` (the lens reviews every epic whatever it resolves to, story-flow S15, S17) and
  `task.author` (the orchestrator writes each row's prompt, task-run). Origin: a silent `epic.review` takes the
  computed `reviewed` (`agent-workflow-kit/tools/recipes.mjs:265-266`), so `recipes --active-line` prints
  `epic.review = reviewed (computed default) → codex-review` (`recipes-shorthand.test.mjs:28`) and `status` prints
  `epic.review: reviewed (default)` (`family-registry.test.mjs:1114`); `orchestration-readme.mjs:74` and the seed
  `references/templates/orchestration.json:2` say it "is reviewed as soon as a review backend is ready"; the tier
  offer previews `epic.review = reviewed` (`tier-preview.test.mjs:92`; since KIT-DEFAULT-POSTURE S1 its
  `task.author` previews `subagent`, no bridge); a delegated
  `task.author` renders `→ codex-exec` in the active line (`recipes-shorthand.test.mjs:47`) and the codex-exec
  driving contract under `procedures task` (`procedures/dispatch/slots.mjs:32`, pinned by `procedures/dispatch/slots.test.mjs:90`).
  Narrow fix: those surfaces render `epic.review` as the lens review and `task.author` as the orchestrator's prompt,
  and the README default sentence says so; the slot keys and accepted values stay. Proof: a recipes-shorthand cell,
  a procedures dispatch/slots cell and a tier-preview cell. Residual exposure, not live: display only, no step dispatches
  either slot. Recorded by the S3 spec review and the release copy pass (2026-10-04).
- **STORY-FLOW-S5-SPEC-REVIEW-MINORS** — nine minors of the S5 spec review round 2 (2026-10-05), none folded; each
  checked against the staged code. Live: (1) `agent-workflow-kit/tools/tier-guide-facts.mjs:194-196` carries only
  the row before the first gap, so prompts written in a batch get the stage line of the last row alone (agy); narrow
  fix: S4's stage line covers every LEDGER ROW (`git add` is idempotent), or guide-stages states the limit. (2)
  `tier-guide-facts.mjs:257-259`: an E3 or E4 epic without a leftover renders no action and no story while another
  epic has one, with no line saying why (lens); narrow fix: a fact naming the epic that holds the leftover. (3)-(5)
  `docs/ai/specs/kit/tier/tier-guide/index.md:110` (S6): "reaches the close" while the walk goes on to the close
  commit and the refused second close (agy); "write the file the stage names" while the landing and close-commit
  steps stage and commit (lens); the walk's own staging of the epic (`agent-workflow-kit/test/tier-walk-e2e.test.mjs:91,99`)
  is neither a printed tool step nor an authoring step (lens); narrow fix: S6 names the walk's end state, "carry out
  the write action the stage names", and admits the epic's staging under that write action. (6) `index.md:44` says
  the guide spawns only two git queries while S7 (`agent-workflow-kit/tools/tier-guide.test.mjs:191`) proves
  read-only by whole snapshots, so a third query passes (lens); narrow fix: an S7 cell counting spawned git calls
  through a PATH shim, or the bullet drops the count. Not live after the cut (kept for the record): (7) a row on a
  git-ignored path outside `docs/ai/` (agy) is the stated limit of guide-stages's LEDGER ROWS; (8) the two-epic
  leftover printing the removal (lens): with the index differing the state carries no action and both entries
  none (`tier-guide-facts.mjs:218-225`); (9) E4 handing to E5 after the last removal (lens): E4 renders the
  leftover first, then the close (`tier-guide-facts.mjs:257`). Proof: one cell per live item in its suite.
  Known live exposure: for (1), a story whose prompts went out in one batch gets the stage line of its last row
  alone, so its one commit misses the earlier rows' paths unless they are staged by hand or the diff read catches
  them; the rest is display and contract wording; the walk and every guided line pass. Raised by agy and the review
  lens at the S5 spec review.
- **STORY-FLOW-S5-DIFF-REVIEW-TEST-PINS** — invariant: each tier-guide cell pins the exact actions its scenario
  states; the code is right today. (1) closed 2026-12-25 by TEST-SUITE
  S12: the index-refusal cells compare the whole action list of every entry
  (`agent-workflow-kit/tools/tier-guide.test/states.test.mjs:139`), so a removal after a refused index read is red. (2) `agent-workflow-kit/tools/tier-guide-facts.test.mjs:25`:
  `REMOVAL` never pins which prompts the removal names, so a removal naming "none on disk" beside a prompt on disk
  passes; fix: the named list per cell. (3) No cell stages a path that needs quoting, so an unquoted `row.path`
  (`tier-guide-facts.mjs:61-63`) passes; fix: one S4 cell with `src/my greet.mjs` (the stage line `git
  --literal-pathspecs add -- 'src/my greet.mjs'`). The sweep half landed at the release review: cell `S4-sweep`. Proof: each cell fails on the walk-around it names.
  Residual exposure, not live: the code quotes, filters and refuses as stated. Raised by codex and the review lens
  at the S5 diff review (2026-10-05).
- **STORY-FLOW-ADVISOR-ROUND-2-LABEL** — invariant: the advisor and the bridges state one round two (the canon's,
  `agent-workflow-engine/references/procedures.md:63-66`: every member gets the folded artifact whole, which a
  `--continue` delta cannot carry) and label
  `--continue` as the resume lane the fold ask rides. Origin: `agent-workflow-kit/tools/procedures/dispatch/contract-lines.mjs:5` prints
  `round-2 delta (resume — never re-send the reviewed artifact):` over each bridge's `continue` descriptors;
  `agent-workflow-kit/README.md:240` and `agent-workflow-kit/tools/commands.mjs:211` repeat it; the label is the
  bridges' own too (`antigravity-cli-bridge/capability.json`, `bin/agy-review.sh`). Narrow fix, with a bridge release:
  the bridges' help and the advisor line read "resume lane (the same session: the fold ask, or a fold of code a bridge
  wrote; round two of a review is a fresh run over the folded artifact whole):", README and the catalog line "resume
  lane". Not folded alone: the wrapper's own `--help` heads the same descriptors `Round-2 / resume:` with "a
  continuation sends a small delta" (`antigravity-cli-bridge/bin/agy-review.sh:109-112`), so an advisor-only edit
  leaves the kit's bundled bridge naming a second round two. Proof: a procedures cell pinning the label beside a
  bridge help cell. Residual exposure, live, one run or one weaker round: an orchestrator following the label runs
  agy's round two as `--continue`; in the diff review its continuation receipt never satisfies `review-state`
  (`review-state.mjs:47-49`), so nothing commits unreviewed and one run is lost; in the spec review agy judges the
  delta against the round-one artifact it holds (`agy-review.sh:112`) while the other members read the folded
  artifact whole. Raised by the review lens at the release review (2026-10-05).
- **TIER-GUIDE-EPIC-REVIEW-AS-THE-LENS** — invariant: the guide renders the epic's review once per epic, before its
  first story, as the lens read; the user's own reading is the stated degrade when no lens runs
  (`agent-workflow-engine/references/planning.md:15-17`, `procedures.md:213-216`, kit `README.md:255`,
  `references/modes/agents.md:11`). Origin: `agent-workflow-kit/tools/tier-guide-facts.mjs:53`, rendered at `:167`
  and `:170` for every story without a plan: "read the review brief of the epic <path>; the solo review is the
  reading of it". Narrow fix, contract and code together (`guide-stages.md:114-116` and `tier-walk.md:69` pin the
  current wording): `:53` reads "read the review brief of the epic <path>: the review lens reads it, once per epic
  before its first story; in the solo walk you read it yourself and state that no lens ran", rendered only before
  the epic's first story. Proof: an S1 cell where a second story of the epic renders no review step. Residual
  exposure, live, display only: every story's first stage names the epic review a solo review instead of the lens
  read or its stated degrade, and each later story re-reads the brief; nothing commits on it. Raised by the review
  lens at the release review (2026-10-05).
- **TIER-GUIDE-ONE-RELEASE-OF-SEVERAL-STORIES** — invariant: the canon and the tier guide state one rule for stories
  of one release. Origin: `agent-workflow-kit/tools/tier-guide-facts.mjs:257-259` renders no other story while a
  landed story's leftover stands and prints its own `git commit` first (`:230-233`), while
  `agent-workflow-engine/references/procedures.md:115-117` and `:156` (contract `review-loop.md:24-25,90`) let
  stories of one release stage together and share one commit. Narrow fix, one of: `tier-guide.mjs:52` adds "(a
  release that stages several stories together is walked by the canon, not this guide)" with tier-guide S1 and its
  contract; or the canon scopes the several-stories release. Proof: the tier-guide S1 cell pins the sentence.
  Residual exposure, not live: a per-story commit from HEAD is legal under the canon, so a guided user never commits
  unreviewed; the guide only cannot walk the one-commit release. Raised by the review lens at the release review
  (2026-10-05).
- **INIT-DOCTOR-VERIFY-VERDICT-AFTER-INSTALL** — invariant: a doctor verify verdict printed after its
  `install completed` line is shown, never a failed apply (spec kit/install/init-project, "Order and consent").
  Origin: `agent-workflow-kit/tools/init-project.mjs` apply success test accepts only exit 0, or exit 5 with
  `install completed`; the verify lane can also end 3 (`renderOffer`, `autonomy-doctor.mjs:306`) or 6 after it.
  Narrow fix: a valid exit whose stdout carries `install completed` is applied-and-shown, with an S11 cell for exit 3
  after `install completed`. Proof: that cell. Residual exposure, not live: the install itself completed; only the
  later variants of that batch are left unapplied and named, and the next `init` previews them again. Raised by the
  review lens at the S13 diff review, round 1 (2026-10-07).
- **INIT-RECORD-READDIR-REFUSAL** — invariant: every read `init`'s consent record depends on fails into its named
  refusal (`not applied: <variant> — <path> could not be read: <code>`), never an uncaught throw. Origin:
  `agent-workflow-kit/tools/init-project.mjs` readEntries calls readdir with no catch; it runs from collectPaths in the
  mask scan (outside any try) and in takeRecord before its try, so a recorded directory lstat sees and readdir refuses
  (`EACCES`) ends `init` with a stack trace before the key line; two more callers, outside any try, read after an apply
  wrote: refreshWrites (`init-project.mjs:140`) reads a written directory, and runPass's restart check
  (`init-project.mjs:288`) runs collectPaths again after the batch. Narrow fix: readEntries answers `[]` when readdir
  throws, so the directory's own record key is named by the refusal before any preview; a batch cell with a mode-000
  `.claude/hooks`. Proof: that cell. Residual exposure, not live: the mask scan throws before any write; takeRecord
  can throw after the key line saved the key, or in the second pass after the first pass's applies; on refreshWrites
  the throw comes after that apply wrote and leaves the later variants unapplied and unnamed; on the restart check it
  comes after the batch and drops the restart line and the second pass; the read can fail in any repository git
  accepts, a mode-000 directory of the current user included. Raised by the review lens at the S13 diff review, round
  2 (2026-10-07).

- **INIT-LISTS-ONLY-USER-ITEMS-UNDER-ARGV-SELECTION** — invariant: `init` lists, besides its previewed variants, only
  the user-lane variants with no argv, never a pending chat item. Origin: under argv-presence selection every chat
  variant answers no argv (`agent-workflow-kit/tools/write-lanes.mjs:172`), so the spec init-project sentence "a
  pending variant with no argv is listed with its text" would list chat items (`init-project.mjs:185`, `:233-235`).
  Narrow fix: name the listed set in the root's Order-and-consent bullet. Raised by the S1 spec review (lens 12).
- **DANGER-CHECK-USAGE-EXITS-INCOMPLETE** — invariant: every malformed invocation of the danger check exits 2 with
  nothing read. Origin: the part apply-danger-check's exit table names no exit for a missing `--variant`, a missing
  `--cwd` or a relative `--claude-dir` (jev-skill rejects a relative dir, `agent-workflow-kit/tools/jev-skill.mjs:49-50`).
  Narrow fix: the three join exit 2 and S23. Raised by the S1 spec review (lens 14; agy round 2, minor 2).
- **DANGER-CHECK-DIGEST-BINDS-WRITTEN-BYTES-UNPINNED** — invariant: the bytes an apply writes are the bytes whose sha256
  the user saw. Origin: S22's real-apply cell compares settings diffs and changed paths, not the printed `writes: …
  sha256:` values with the written bytes (`agent-workflow-kit/tools/gate-hook.mjs:343`, `cheap-agents.mjs:168`), and no
  cell changes a planned file's content between check and apply. Narrow fix: compare the hashes, and one cell changing
  the content after the check expects exit 5 with nothing spawned. Raised by the S1 spec review (codex round 2, minor 2).
- **DANGER-CHECK-EXIT-3-SPAWNS-NOTHING-UNPINNED** — invariant: no exit of the danger check other than an equal digest
  spawns a writer. Origin: S23 names nothing spawned on 1, 2 and 5, not on 3 (a writer's dry-run refusal or a masked
  file). Narrow fix: S23 reads "1, 2, 3 or 5". Raised by the S1 spec review (agy round 2, minor 1).
- **DANGER-CHECK-TYPESAFE-PREFIX-LITERAL** — invariant: the danger check keeps the jev word-surface rule. Origin: the
  part prints `temporary: <parent>/.typesafe-ai.kit-tmp-*`; the prefixes are private to jev-skill.mjs (:22-23) and the
  surface rule (jev-guide S12, `agent-workflow-kit/tools/jev-guide.test/surface.test.mjs:18`, `:257`) refuses a line
  carrying the word outside a jev key or leaf. Narrow fix: derive the prefix from the `typesafe-ai` basename of
  skillTargets' path, or export the prefixes from the facts leaf. Raised by the S1 spec review (lens round 2, minor 5).
- **APPLY-SLOT-DIGEST-SUFFIX-QUOTING** — invariant: the slot's apply line ends in the literal ` --apply --expect
  <digest>`. Origin: the part write-lanes says each element after `node` passes through `quoteArg`, which would render
  `'<digest>'` (`<` and `>` are outside its safe set, `agent-workflow-kit/tools/jev-facts.mjs:16-17`). Narrow fix: quoteArg
  builds the check line; the suffix is literal. Raised by the S1 spec review (lens round 2, minor 6).
- **DANGER-CHECK-CREATED-DIR-TWO-PRINT-FORMS** — invariant: each path the check prints has exactly one line form. Origin:
  the part apply-danger-check prints a created directory as `writes: <dir>/ created` (scope bullet) while the result
  bullet prints "every other file or directory it would create or replace" as `writes: <path> sha256:<hex>`, so
  cheap-agents creating `.claude/agents` (`agent-workflow-kit/tools/cheap-agents.mjs:166`) matches both. Narrow fix: the
  result bullet reads "every other file, and each directory it fills whole". Raised by the S1 re-read (lens).
- **DANGER-CHECK-IN-INIT-READS-PROCESS-ENV** — invariant: `init`'s in-process check judges the environment its spawned
  writers get. Origin: `findOnPath` reads `process.env` (`agent-workflow-kit/tools/velocity-profile.mjs:241`) while
  init spawns writers with `deps.env` minus the GIT_* variables (`init-project.mjs:160`, `:337-339`); equal in
  production, different in every batch cell; outside a project the check of either Jev variant (`jev-skill` and, from
  story S17, the kit item `jev-skill.not-current`) has no root. Narrow fix: `checkApply` derives `findWrapper` and `env`
  from `facts.env` and takes root null for both Jev variants. Raised by the S1 spec review (lens 16).
- **JEV-CONNECT-USER-STEP-WIN32-QUOTING** — invariant: a user step printed for the user's own terminal is quoted for
  that terminal. Origin: the part write-lanes quotes the jev-connect user step with `quoteArg` on every platform, while
  on win32 the place is a PowerShell terminal and `connectLine` has a PowerShell form
  (`agent-workflow-kit/tools/jev-facts.mjs:17`, `:22-24`). Narrow fix: on win32 the user step uses `connectLine`'s form.
  Residual: native Windows is unmeasured. Raised by the S1 spec review (lens 17).
- **DANGER-CHECK-SCALAR-REMOVAL-CLASS** — invariant: a scalar key removed from the settings is classed by the default
  it falls back to. Origin: the part apply-danger-check classes list removals only; `classOf` classes every scalar
  removal as `nothing widened` (`agent-workflow-kit/tools/apply-danger-check.mjs:126`), so removing `sandbox.enabled:
  true` (the sandbox off by default) prints `nothing widened`, and autonomy-render's scope admits it (its value `true`).
  No harness writer removes a scalar today. Narrow fix: the table names scalar removals (`sandbox.enabled` and
  `sandbox.autoAllowBashIfSandboxed` removed: `prompts removed`; `permissions.defaultMode` removed: `nothing widened`)
  and a scope admits no scalar removal. Same class: an altered credentials entry (`sandbox.credentials.envVars`,
  `deny` changed to another mode) prints `nothing widened` beside its refusal (`apply-danger-check.mjs:144`, `:69`).
  Raised by the S1 code session's self-review; the credentials case by the S1 release lens; its line by the S6 re-check
  lens.
- **JEV-SKILL-BENEFIT-SAYS-YOU-RUN-IT** — invariant: no shipped benefit names who runs an item contrary to its lane.
  Origin: `BENEFITS['jev-skill']` ends `from one command you run` (`agent-workflow-kit/tools/recommendations.mjs:379`,
  pinned by `agent-workflow-kit/tools/jev-guide.test/offer.test.mjs:202`), while the offer is applied by the agent on
  the chat yes or by `init` on its y. Narrow fix: `one pinned verified copy per agent root, installed on your yes`.
  Residual, not live: only the offer shows it (the kit item has its own `VARIANT_BENEFITS` row) and no write decision
  reads it. Raised by the S17 diff review's copy pre-pass.
- **JEV-SKIP-CELLS-OMIT-THE-SILENT-ROWS** — invariant: the `NO_APPLY_LINE` skip shows only where a jev-skill arm would
  render. Origin: the tabbed-`CLAUDE_CONFIG_DIR` cells (`agent-workflow-kit/tools/jev-guide.test/copy.test.mjs:112-118`,
  `agent-workflow-kit/tools/jev-guide.test/offer.test.mjs:307-313`) use homes where an arm renders, so a probe calling
  `skillLine` (`agent-workflow-kit/tools/recommendations.mjs:1497`) before its gates (`:1490-1496`) passes them. Narrow
  fix: two cells, each `{ items: [], skips: [] }`: a tabbed `CLAUDE_CONFIG_DIR` whose own target
  (`homeTargets(home, tabbed)[1]`) and the Codex and Antigravity targets all hold the current pair, and a tabbed
  `CLAUDE_CONFIG_DIR` over a key-unset home with every target absent. Residual, not live: the probe orders its gates
  before `skillLine` today; no write decision reads the cells. Raised by the S17 diff review (lens round 1).
- **JEV-SKILL-PLACE-HINT-NAMES-A-DIGEST-LINE** — invariant: a hint telling the user to run "the apply" points to a line
  that runs on its own. Origin: `run the apply in <place>` on the harness jev-skill item
  (`agent-workflow-kit/tools/recommendations.mjs:1513`), whose apply line needs the check's digest
  (`agent-workflow-kit/tools/write-lanes.mjs:200`). Narrow fix: "run the check line, then the apply line with its
  digest, in <place>". Residual: a pasted `--expect <digest>` is a parse error in bash, zsh, fish and PowerShell;
  nothing runs. Raised by the S1 diff review (lens round 1).
- **DANGER-CHECK-DIGEST-OMITS-THE-ROOT** — invariant: the consent digest binds where the change lands. Origin:
  checkApply prints root-relative lines (`agent-workflow-kit/tools/apply-danger-check.mjs:314-334`), so two projects with
  identical planned lines share a digest. Narrow fix: a first line `root: <abs>` inside the digest (a spec line-format
  revision). Residual: needs the agent itself to reuse one project's digest on another; the check and apply lines
  carry the same `--cwd`. Raised by the S1 diff review (lens round 1).
- **ADVISOR-READINESS-RESOLVES-AGAINST-THE-CALLER-CWD** — invariant: one advisor render reads one readiness. Origin:
  the bridge tier reads `detectAtRoot` (a relative `CODEX_HOME` resolves against the project root), while the
  advisor's other readiness reads (`composeReadiness`, `agent-workflow-kit/tools/recommendations.mjs:559`) call
  `detectBackends` against the process cwd, so run from outside the root with a relative override the `review-recipe`
  item can disagree with the `bridge-tier` item. Narrow fix: those reads take `detectAtRoot(root, …)`. No write decision
  rides it. Raised by the S2 diff review (lens round 1).
- **DETECTOR-KEEPS-A-LITERAL-TILDE-OVERRIDE** — invariant: readiness and the state-dir resolver read one env override
  the same way. Origin: `resolveDir` returns a non-empty override as given (`agent-workflow-kit/tools/detect-backends.mjs:206-209`),
  so a literal `CODEX_HOME='~/.codex'` is probed as `<root>/~/.codex/auth.json` (codex reads `needs-credentials` and the
  tier skips it), while `resolveWritableDir` reads it under the home. Before S2 the same path resolved against the
  process cwd and failed alike. Narrow fix: expand a literal `~`/`~/…` override against the home before the probe.
  Raised by the S2 diff review (codex round 2).
- **RESEED-PRINTS-NO-CLASS-FOR-RE-ARMED-APPROVAL** — invariant: a check result names what a write turns back on. Origin:
  the kit items `gate-hook.not-current` and `state-block.not-current` (spec init-project, part hook-writers revision 8)
  write a wired hook's file with the kit's body and print only a `writes:` line, no class, though the written hook turns
  gate auto-approval, the read-lane compounds or the Stop check back on; the harness `gate-hook` placement over a wired
  entry prints the same form (`plannedChange` in `agent-workflow-kit/tools/apply-danger-check.mjs`). Narrow fix: a class
  suffix on a hook-file `writes:` line naming what the hook approves. Raised by the S6 spec review (lens round 1, m4);
  reworded to the kit hook items during the DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
- **GATE-HOOK-DIVERGED-UNWIRED-RECOVERY-SKIPS-THE-CHECK** — invariant: every recovery the kit prints for a harness
  write is a check line. Origin: the read-lane's printed recoveries in `agent-workflow-kit/tools/gate-hook.mjs` — the
  `--apply --read-lane` refusals of a stale, absent or unwired hook and the read-lane dry run's `STALE` and wiring
  lines — name the raw `gate-hook --apply` line (`applyGateHookCommand`), a hook-file write with no danger check that
  also wires an unwired hook (spec init-project, part hook-writers revision 8), save while a core entry stands, where
  they name the core-seeds step (S1 of PROMPTING-COMMAND-REACHES-THE-USER). Narrow fix: those lines name the check
  line of `gate-hook.not-current` over a wired hook and of `gate-hook` over an unwired one. Raised by the S6 spec review
  (lens round 1, m5); reworded to the read-lane's recoveries during the DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
- **S6-LIVE-ACCEPTANCE-RUNS-NO-STOP-HOOK** — invariant: a live acceptance proves the placed hook runs, not only that the
  item leaves the list. Origin: the S6 plan's live bullet (story S6 of BRIDGES-WORK-UNDER-THE-SANDBOX) checks that the
  next advisor run no longer lists `state-block`, never that the wired Stop hook fires. Narrow fix: start a new session in
  the scratch project and see the guard's warning on a control message that drops the closing block. Raised by the S6
  re-read (codex, minor 2).
- **STATE-BLOCK-POSTURE-NOT-IN-THE-CONSENT-ROUTE** — invariant: the user hears a placed hook's trust posture before the
  yes. Origin: `state-block-guard.md` asks to state the posture when asking consent, while the advisor shows only the
  closed set of posture notes (`RISK_NOTED_KEYS`, pinned at
  `agent-workflow-kit/test/recommendations-language-contract.test.mjs:126`) and `state-block` is not in it; story S6
  of BRIDGES-WORK-UNDER-THE-SANDBOX gives the item a chat-yes writer. Narrow fix: a one-line `state-block` posture note
  in `references/modes/recommendations.md` and its `RISK_NOTED_KEYS` entry. Raised by the S6 re-read (lens, m5).
- **SETTINGS-WRITE-FOLLOWS-A-LATE-LINK** — invariant: a writer's file write never follows a link planted after its
  preflight. Origin: the in-place `.claude/settings.json` write (`agent-workflow-kit/tools/gate-hook.mjs:359`,
  `agent-workflow-kit/tools/state-block-hook.mjs:193`) opens with a plain flag after an lstat-only preflight
  (`assertSettingsWritable`); story S6 closed the same window for the hook file (`writeHookFile`). Narrow fix: the
  settings write through `writeHookFile`'s replace flags (create `wx` when absent). Proof: a cell swapping the settings
  file for a link before the write, refused, the link target unchanged. Residual declared not live: the window is
  between two calls of one run, and only a process already able to write the project's `.claude/` can use it, so it
  widens nothing that process lacks; the same residual covers a hard link at the hook path and the same window over a
  parent directory (`.claude` or `.claude/hooks` swapped for a link between the preflight and the write, which the
  recursive `mkdir`, `wx` and `O_NOFOLLOW` do not see). Raised by the S6 diff review (codex round 1, M1, the
  generalization; lens round 2, M1, the parent directory and the hard link). Widened during the
  DISTRIBUTION-FILES-STAY-CURRENT S16 spec review: in both hook writers the re-read of the placed hook right before the
  settings write is an `lstat` then a plain read, so a link swapped in between the two is read through; over a hook the
  user wired nothing is wired, so the kit items `gate-hook.not-current` and `state-block.not-current` never reach that
  window.
- **HOOK-REPLACE-OPEN-BLOCKS-ON-A-FIFO** — invariant: a writer refuses a non-regular entry, never blocks on it. Origin:
  `writeHookFile`'s replace flags (`agent-workflow-kit/tools/gate-hook.mjs:147`, `O_WRONLY | O_NOFOLLOW | O_TRUNC`) block
  on a FIFO swapped in at the hook path after the preflight until a reader opens it, and the danger check's apply spawn
  has no timeout. Narrow fix: `O_NONBLOCK` on the replace flags and `ENXIO` in `LATE_CHANGE_CODES`, as the kit's
  no-follow reader does (`agent-workflow-kit/tools/fs-read-nofollow.mjs`). Raised by the S6 diff review (lens round 2, m1).
- **HOOK-REPLACE-REFUSES-WITHOUT-NOFOLLOW** — invariant: a harness item the advisor offers can be applied on every
  platform the kit supports. Origin: `writeHookFile` (`agent-workflow-kit/tools/gate-hook.mjs`) refuses an in-place
  replace where `fs.constants.O_NOFOLLOW` is absent (native Windows), so the kit items `gate-hook.not-current` and
  `state-block.not-current` over a differing file, and the harness `gate-hook` and `state-block` offers over a differing
  unwired one, stay pending there and never converge. Narrow fix: without `O_NOFOLLOW`, unlink the entry (which removes
  a link, never its target) and create the file exclusively (`wx`). Proof: the no-follow-absent cell applies and leaves
  a planted link's target unchanged. Raised by the S6 diff review (codex fold ask, C-M1 correction); reworded to the two
  kit items during the DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
- **STATE-BLOCK-HOOK-PRINTS-NO-HIDDEN-MODE-NOTE** — invariant: every `.claude/` placing writer names the hide-footprint
  reconcile. Origin: `agent-workflow-kit/tools/state-block-hook.mjs` prints only the hot-reload line after a write, while
  `gate-hook.mjs` adds the hidden-mode note; on a hidden deployment with no gate hook the placed `.claude/hooks/` shows in
  `git status` until the next upgrade. Narrow fix: the same note line after a state-block write and one sentence in
  `state-block-guard.md`'s writer list. Raised by the S6 diff review (lens round 1, m1).
- **STATE-BLOCK-HOOK-TAKES-NO-DRY-RUN-FLAG** — invariant: the hook writers share one flag grammar. Origin:
  `state-block-hook.mjs` `parseArgs` refuses `--dry-run` (`unknown argument`), which `gate-hook.mjs` accepts; the preview
  is already the default. Narrow fix: accept `--dry-run` and refuse it beside `--apply`, as gate-hook does. Raised by the
  S6 diff review (agy round 1, n1).
- **STATE-BLOCK-CONVERGES-ON-THE-WIRING-ALONE** — invariant: an item converges only when what it installs runs. Origin:
  `isStopHookWired` (`agent-workflow-kit/tools/state-block-hook.mjs`) matches the runtime name in a Stop entry's command
  and reads only the settings. From story S16 of DISTRIBUTION-FILES-STAY-CURRENT a wired entry with the kit file absent
  renders `state-block.not-current`, so one state stays: a Stop entry running another copy of the runtime (this
  repository runs the kit source) whose file is missing accepts the hook, the kit file is placed though that entry does
  not run it, and the entry errors at each turn end while no state-block item renders. Narrow fix: the probe reads the
  path the accepting entry runs and states a skip naming it when that file is absent; one cell for that state. Raised
  by the S6 release (session 51); narrowed during the DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
- **HOOK-KEY-UNWIRED-READS-NO-DRY-RUN-UNPINNED** — invariant: an unwired hook's key renders its offer whatever the writer
  dry run would say. Origin: spec init-project S72 has no cell proving the dry run is not read while the hook is unwired
  — unwired beside a link at the kit hook path, an unsafe `permissions.defaultMode` or a malformed `hooks.PreToolUse`
  renders the offer, not a skip. Narrow fix: those three unwired rows in the S72 table of
  `agent-workflow-kit/tools/recommendations.test.mjs`. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
- **HOOK-KEY-STALE-STAMP-OVER-A-CURRENT-FILE-UNPINNED** — invariant: a stale stamp alone never renders a hook item or
  skip. Origin: spec init-project S72 pins the upgrade-first skip beside a planned file but no cell for a stale stamp over
  a current wired file rendering nothing (the agents precedent, S48). Narrow fix: one S72 row per key. Raised during the
  DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
- **INIT-PROJECT-R23-NAMES-GIT-HOOKS-WITH-NO-PASSAGE** — invariant: a part a revision names as following carries the
  passage it follows with. Origin: spec init-project revision 23 (its revision note and Links) names the part git-hooks
  among the parts that follow, though git-hooks carries one phrase of it and no revision-23 passage. Narrow fix: drop
  git-hooks from the revision-23 list, or give it the one passage. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S16
  spec review.
- **HOOK-WRITERS-STOPS-OMIT-AN-UNREADABLE-HOOK-FILE** — invariant: the part's STOP list is exact. Origin: spec
  init-project, part hook-writers, "Exactly the following stop either writer" omits a regular but unreadable kit hook
  file, which `planTarget` (`agent-workflow-kit/tools/gate-hook.mjs`) refuses as a typed `GATE_HOOK_MALFORMED` since S1 of
  PROMPTING-COMMAND-REACHES-THE-USER, both writers alike; the list still omits it. Narrow
  fix: the list names it, and one cell per writer pins the refusal. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S16
  spec review.
- **HOOK-WRITERS-MASK-LIMIT-TOO-BROAD-FOR-GATE-HOOK** — invariant: a stated limit is true for each key it names. Origin:
  spec init-project, part hook-writers, Stated limits, "over an unwired one the offer renders and its check stops on that
  refusal", is too broad for the gate-hook key: with no declaration that key renders `gates-declaration` alone. Narrow
  fix: "the offer, where it renders, stops on that refusal at its check (exit 3)". Raised during the
  DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
- **GIT-HOOKS-INSTALLER-SKIPS-ON-ANY-REV-PARSE-FAILURE** — invariant: the hook installer skips only outside a git
  checkout. Origin: any non-zero `git rev-parse --git-path hooks` exit (dubious ownership, git absent) reads as "not a
  git checkout" and exits 0 (`agent-workflow-kit/references/scripts/install-git-hooks.mjs:60-63,179-182`): the
  `enforcement` scripts land, the item converges on Node evidence and no hook exists. Narrow fix: the installer skips
  on git's own not-a-repository answer alone and exits non-zero on every other failure. Residual: a deployed installer
  keeps the old bytes until the project's copy is replaced. Raised by the S8 spec consult.
- **GIT-HOOKS-INSTALLER-ROOT-IS-NOT-THE-WORK-TREE-TOP** — invariant: the installed hook runs from the root it was
  written for. Origin: the installer's root is its own location (`install-git-hooks.mjs:45`) while git runs the hook
  from the work-tree top, where its `node scripts/…` lines resolve (`:167-172`): a project root below the top (a
  monorepo subfolder) gets a hook that fails every commit of the enclosing repository. Narrow fix: the hook changes to
  the installer's root first, or the installer refuses a root that is not the top. Residual: as the row above. Raised by
  the S8 spec consult.
- **GIT-HOOKS-READER-ACCEPTS-ANY-MARKER-NAME** — invariant: the advisor reads a hook as managed only when the installer
  would rewrite it. Origin: the reader takes any `<name>:install-git-hooks.mjs` marker as `managed`
  (`agent-workflow-kit/tools/recommendations.mjs:891`) while the installer accepts only its own root's name
  (`install-git-hooks.mjs:47-57,188`): a renamed root gets a `commit-guard` item, and with no kit script left an
  `enforcement` item, whose every apply the installer refuses (the check's exit 6, the copies removed), offered again
  each run. Narrow fix: the reader derives the marker name as the installer does. Raised by the S8 spec consult.
- **GIT-HOOKS-INSTALLER-WRITES-A-SHARED-HOOKS-DIR** — invariant: a hook placed through the kit's route governs that
  project's own repository alone. Origin: the installer writes into the dir `git rev-parse --git-path hooks` reports, a
  global `core.hooksPath` included (`agent-workflow-kit/references/scripts/install-git-hooks.mjs:60-63,183`), and the
  hook's relative `node scripts/…` lines (`:167-172`) then fail every commit of each other repository using that dir;
  pre-existing (the hand step ran the same installer). Narrow fix: the advisor withholds both items, a skip naming the
  dir, when git's hooks dir lies outside both the work tree and `--git-common-dir`. Residual: bootstrap step 8 and the
  `upgrade.md:47` refresh run the check without the advisor's reader, so the narrow fix leaves those routes writing into
  a shared dir; the installer's own refusal of a hooks dir outside the repository closes it, with the installer rows'
  residual (a deployed installer keeps the old bytes). Raised by the S8 diff review (lens round 1, M2).
- **GIT-HOOKS-ROLLBACK-JUDGES-SCRIPTS-PER-PATH** — invariant: the rollback judges `scripts/` once, no-follow, before any
  path under it, against the directory this run's own mkdir created or found; any other answer (absent, another kind,
  another inode, a throwing lstat) removes nothing under it and names it; `scripts/` is removed only when this run's
  mkdir created it and it is empty. Origin: `rollBack` lstats each created path before judging the dir
  (`agent-workflow-kit/tools/git-hooks.mjs:85-87`), so a `scripts/` swapped for a regular file throws ENOTDIR out of
  `fail` and nothing is named; "this run created it" is the dry run's absence (`:67`), so an empty `scripts/` another
  process makes after the lstat, and this run fills, is removed (`:97-111`). Narrow fix: the leaf's own non-recursive
  mkdir before the first copy, its inode recorded, EEXIST meaning the dir is not this run's; the rollback judges the
  dir first and a throwing lstat names the path. Residual: a concurrent writer of the project's `scripts/` during the
  apply. Raised by the S8 diff review (codex round 1, m2; lens round 1, m3).
- **COMMIT-GUARD-OFFERED-OVER-A-LINKED-INSTALLER** — invariant: the advisor renders a harness item only where its
  writer's dry run admits the tree. Origin: `probeCommitGuard` tests the installer with `existsSync`
  (`agent-workflow-kit/tools/recommendations.mjs:928`), which follows a link; the leaf refuses a linked `scripts/` or
  installer (exit 3), so the item is offered every run and never applies. Narrow fix: lstat `scripts/` and the
  installer; another node kind is a skip carrying the leaf's refusal text. Raised by the S8 diff review (lens round 1,
  m1).
- **GIT-HOOKS-REFUSES-A-LINK-IT-NEITHER-WRITES-NOR-RUNS** — invariant: the dry run refuses another node kind only at a
  path it writes or runs. Origin: kinds are checked per bundled name before `deployed` is known
  (`agent-workflow-kit/tools/git-hooks.mjs:49-53`), so under deployed scripts a linked `scripts/<x>.test.mjs` refuses
  the refresh route (exit 3). Narrow fix: record kinds, compute `deployed`, then refuse only among the copies (when not
  deployed) and at the installer. Raised by the S8 diff review (lens round 1, m4).
- **UPGRADE-HOOK-REFRESH-NAMES-AN-UNRENDERED-LINE** — invariant: every route a mode doc names is a line the agent can
  run. Origin: `agent-workflow-kit/references/modes/upgrade.md:47` names "the `enforcement` check line" in a state where
  the advisor renders no `enforcement` item (deployed scripts). Narrow fix: name `apply-danger-check.mjs --variant
  enforcement` (+21 B against upgrade's full read set, now 2 B under 81920: a documented budget bump with it). Raised by
  the S8 diff review (lens round 1, m6).
- **ENFORCEMENT-NOT-OFFERED-ON-A-FRESH-CLONE** — invariant: a project whose kit scripts are tracked gets its pre-commit
  hook offered on every checkout. Origin: a fresh clone of an already-deployed project carries `scripts/*.mjs` in git, so
  `probeNodeEvidence` answers `deployed-node-scripts` and `enforcementOffer` returns false
  (`agent-workflow-kit/tools/recommendations.mjs:961-962`), `enforcementAdmits` is false, no hook is installed and no
  `enforcement` item renders; only the `commit-guard` item, where a final-capable gate declaration lets it render, names
  the missing hook. Narrow fix: under `deployed-node-scripts` with an `absent` pre-commit state, render the `enforcement`
  item through its refresh route (the leaf copies nothing and runs the project's installer). Residual: a clone with no
  final-capable gates gets no item at all. Raised by the S8 lens (residual), recorded at the S10 spec session.
- **VELOCITY-WRITER-IMPORT-CLOSURE** — invariant: a settings writer loads only the modules its own modes run. Origin:
  `agent-workflow-kit/tools/velocity-profile.mjs:18` imports the grant derivation from `worktrees.mjs`, so every
  velocity run (and `apply-danger-check.mjs:16`, which imports both) loads the whole worktrees tool: the writer's
  import closure went from 22 to 51 modules, its load from ~30 to ~90 ms (measured at the S10 tests session). Narrow
  fix: move `worktreesGrantDir`, `worktreesGrantHoldsHome` and the derivation they read into one leaf that
  `worktrees.mjs` re-exports, the three readers importing that leaf. Proof: a closure-count cell over the writer.
  Residual, not live: load time only; no output, write or refusal changes.
- **INIT-CONSOLE-Y-REJUDGES-ONE-FORM** — invariant: a console y's record never holds host state a written value
  resolves through. Origin: `init` re-judges only the forms `isRejudged` names (`worktrees-dir`, and from S11
  `footprint-global`: `agent-workflow-kit/tools/write-lanes.mjs:209`, `agent-workflow-kit/tools/init-project.mjs:277,290`);
  every other form applies the record taken at the preview, and `autonomy-render` writes or drops its credential
  denials by the `claude` version on PATH (`agent-workflow-kit/tools/velocity-profile.mjs:1452-1466`), pre-existing.
  Narrow fix (S10, S45 of init-project): the `rejudged` form property, the batch re-running a rejudged item's check
  just before its launch. Generalization: every form whose written value reads host state is rejudged, or its record
  carries that state. Residual: a `claude` upgrade between the preview and the y changes the credential block written.
  Raised by the S10 diff review; recorded at S11.
- **STATUS-AND-UNINSTALL-READ-THE-LEGACY-ATTRIBUTION-KEY** — invariant: every reader of the project's attribution choice
  judges the effective settings through `attributionHidesText`, the one predicate the `attribution` item converges on.
  Origin: `status` reads `includeCoAuthoredBy` alone (`agent-workflow-kit/tools/family-registry.mjs:552-562`, rendered
  at `agent-workflow-kit/tools/renderers.mjs:141-145`), and `uninstall` names only that key as the kit's edit
  (`agent-workflow-kit/tools/uninstall.mjs:768,778,781`), so the `attribution` object the item writes is reported as
  absent and is not named for removal. Narrow fix: both readers import `effectiveAttribution` and
  `attributionHidesText` from `agent-workflow-kit/tools/attribution.mjs`; `uninstall` names the `attribution` key too.
  Proof: a status cell and an uninstall cell over a settings file holding only the object form. Residual, not live:
  report text only; no write or refusal changes. A non-goal of S11 (in-session-writes, stated limits).
- **CONSENT-BINDS-EVERY-REPLACED-TREE** — invariant: every check line for a write that replaces an existing tree
  carries the replaced tree's digest, as a write over an existing regular file now does. Origin: the skill variants'
  `replace` writes print the new tree's digest alone (`agent-workflow-kit/tools/apply-danger-check.mjs:304-310`,
  `directory: true`). Narrow fix (S11): `checkApply` derives `replaces` for every write over an existing regular file,
  which binds the executor re-derive. Proof: a skill cell with two different installed trees giving two digests.
  Residual, not live: the replaced tree is the kit-vendored pinned copy no user authors, and the window is one
  check-to-apply. Raised by the S11 diff review (codex; the lens's replacement invariant).
- **FOOTPRINT-GLOBAL-ONE-GIT-ENV** — invariant: the `footprint-global` probe, its check, its apply and `init` ask git
  for `core.excludesFile` under one env, so they judge one file. Origin: in an agent session the probe, the check and
  its spawned apply read one ambient env and agree; under `init` the in-process probe reads `process.env`
  (`agent-workflow-kit/tools/recommendations.mjs:1620`) while its preview and `checkApply` use `spawnEnv =
  stripGitLocationEnv(...)` (`agent-workflow-kit/tools/init-project.mjs:362,219,223`), which drops every `GIT_` key,
  `GIT_CONFIG_GLOBAL` included (`agent-workflow-kit/tools/git-env.mjs:16`). Fix: init's probe and its check read one
  env — the probe reads the env it is handed (`deps.env`, not `process.env` at `recommendations.mjs:1620`) and init
  hands its probe and its check the same env — then one env derivation inside `planGlobalRemoval`
  (`agent-workflow-kit/tools/hide-footprint.mjs:391`, spec review-domain/hide-footprint) after a decision on whether
  `GIT_CONFIG_GLOBAL` and `GIT_CONFIG_*` survive. Proof: init's queue probe and its check under a console env carrying
  `GIT_DIR` or `GIT_CONFIG_GLOBAL` plan the same file. Residual, not live (a console env carrying either, under
  `init` only): the item names a file A its probe judged while the check and the apply judge B; with no block in B the
  apply answers `nothing to change`, with a block in B the y removes B's block (the check shows it) and the item naming A
  is back on the next run, and with a block in B only `init` lists no item while the agent session does. Raised by the S11 diff review; cut from S9 by its spec
  review (codex, lens).
- **ADVISOR-WRITERS-PROFILE-GAP-ROW-FROM-REGISTRY** — invariant: the `profile-gap` row of
  `agent-workflow-kit/references/advisor-writers.md` names the writer of every `PROFILE_GAPS` entry
  (`agent-workflow-kit/tools/profile-gaps.mjs:246-253`), proven from the registry, not only from the entries a fixture
  renders. Origin: `agent-workflow-kit/tools/recommendations.test.mjs:4329-4387` compares the row with the rendered
  items' writers only, and `session-close-rules` never renders an item; the S54 clause of
  `docs/ai/specs/kit/install/init-project/index.md` ("for profile-gap every PROFILE_GAPS entry is covered") states this
  proof. Fix: the cell takes the expected set from the basenames of `PROFILE_GAPS.map((e) => e.apply(root))` and asserts
  it equals the row, keeping the rendered-union check. Proof: a fixture registry entry naming a new tool fails the cell.
  Residual, not live: today's row names `tier-preview.mjs` and `checker-gates.mjs`, every writer the four entries'
  applies use (the two rules-file entries and `rules-insert.mjs` retired with kit 20.0.0, AD-216). Raised by the S9
  diff review (lens).
- **USER-STEP-NAMES-KIT-DOC-RELATIVE** — invariant: a user step names a kit doc by a path the user can open from the
  project. Origin: the `gates-inert.unfillable` and `gates-inert.producer-unrecognized` steps
  (`agent-workflow-kit/tools/write-lanes.mjs:219-226`) cite `references/modes/gates.md`, a path inside the installed kit
  (bytes fixed by the advisor-writers part, D1). Fix: a later spec revision prints the resolved
  `<toolsDir>/../references/modes/gates.md`. Proof: a step cell asserting the printed path exists. Residual, not live: the
  agent presents the step and resolves the kit-relative `references/modes/` path, as every advisor note does. Raised by
  the S9 diff review (lens).
- **KIT-STAND-IN-COUNTS-IN-NO-VERDICT-CLASS** — invariant: the advisor's verdict never reads `nothing is broken` while
  a configured `subagent` slot degrades to `solo`. Origin: from story S15 `agents.not-current` renders in the base
  `executor-vehicle` arm's place over a missing or unusable executor in a placed component (spec carriers, part
  agent-files), and a kit item counts in no verdict class (`agent-workflow-kit/tools/recommendations.mjs:250-259`,
  `:1669-1670`); while its apply ends pending the verdict can read `nothing is broken`. From story S16 the kit items
  `gate-hook.not-current` and `state-block.not-current` count in no class either, so a wired hook whose file is absent or
  stale can read `nothing is broken` while its item stays pending (widened during the DISTRIBUTION-FILES-STAY-CURRENT S16
  spec review). From story S17 the kit item `jev-skill.not-current` counts in no class either, so an agent skill root
  absent or behind the pin beside a copy at a kit pin can read `nothing is broken` while its item stays pending.
  A fold that counted the stand-in as
  attention was tried at the S15 spec review and bred restatements (the mode doc's verdict paragraph, init-project S4 and
  S7, the item's label and sort), so it was withdrawn. Narrow fix: one design of the stand-in's class across the item,
  its label, its sort and the verdict paragraph. Proof: a verdict cell over that tree. Residual, not live: the kit route
  applies the item in the same upgrade, and a pending item is shown with its output. Raised by the S15 spec review
  (lens, round 2).
- **ROSTER-LENS-HAS-NO-RESERVED-FORM** — invariant: a user's own vehicle under `.claude/agents/` takes a name form no
  kit release ever takes. Origin: a review roster's lens member names `.claude/agents/<stem>.md`, its stem a slug with
  no dot (`agent-workflow-kit/tools/review-roster.mjs:8`), so a lens of the user's own in a review slot cannot take the
  reserved `.local` form, and a later release that bundles its stem writes over it with no question (spec carriers, part
  agent-files, stated limits). Narrow fix: the lens survey also reads `.claude/agents/<stem>.local.md` for a bare stem
  with no bundled template. Proof: a survey cell and a writer cell over that file. Residual, not live: no bundled name
  collides with a stem in use today. Raised by the S15 spec review (lens, round 1).
- **ROSTER-RENDERS-NAMES-A-MISSING-LENS-ITEM** — invariant: a spec names only advisor items the advisor renders.
  Origin: `docs/ai/specs/kit/review-roster/renders.md:71` and review-roster S9 describe a `review-lens` attention item
  for a missing roster-derived lens, while `agent-workflow-kit/tools/recommendations.mjs` has no `review-lens` key and
  `probeReviewRecipe` skips lens members. Narrow fix: drop the clause from renders.md and S9, or render the item.
  Proof: an advisor cell over a configured derived lens with no file. Residual, not live: from story S15 an accepted
  component places that lens through `agents.not-current`. Raised by the S15 spec session.
- **AGENTS-DIR-MASK-READ-TWO-WAYS** — invariant: the advisor and the danger check read `.claude/agents` itself alike.
  Origin: the advisor reads a device-node mask at an absent `.claude/agents` as absent and renders the `agents` offer,
  while the check's `assertDirSafe` (`agent-workflow-kit/tools/cheap-agents-read.mjs:170`) exits 3 "exists but is not a
  directory"; S15 exempts only paths under the folder. Narrow fix: the check prints `masked: .claude/agents` for the
  agent variants and exits 3 as for a masked settings file. Proof: a check cell over that mask. Residual, not live:
  predates S15 and sits inside the unmeasured single-file binds of init-project's stated limits. Raised by the S15 spec
  review (lens, round 2).
- **PROJECT-RULES-DOOR-DRAGS-THE-WRITER-GRAPH** — invariant: a read-only consumer of the project-rules registry or
  check imports no writer. Origin: `agent-workflow-kit/tools/project-rules/index.mjs` re-exports `ensureRules` beside
  `ruleThemes` and `checkRules` (project-rules revision 2), so a read-only tool importing the door would breach
  `agent-workflow-kit/test/read-graph-purity.test.mjs:79-82`; no read-only consumer exists before story S5. Narrow fix
  in S5: a read door beside the op entry. Raised by the S2 spec review (lens).
- **BOOTSTRAP-RULES-FAILED-LINE-UNSTATED** — invariant: every command a deploy step runs says what its failure means
  for the next step. Origin: bootstrap's step 10 runs the rules op (project-rules revision 2) and relays its line, but
  does not say whether a `rules: failed` line stops the stamp (`agent-workflow-kit/references/modes/bootstrap.md:37-49`).
  Narrow fix: one clause, "a failed line is relayed with its cause and the stamp still follows; the next upgrade lays
  the theme". Raised by the S2 spec review (lens, round 2).
- **BOOTSTRAP-RULES-COMMAND-NOT-SPAWNED** — invariant: the command a mode doc prints is the command a test runs.
  Origin: project-rules S25 pins that bootstrap's step 10 carries the rules run, while S23 spawns its own command, so
  a typo in the documented flag passes both. Narrow fix: S25 extracts the step-10 command by pattern and spawns it on
  the S23 fixture, as `agent-workflow-kit/test/fallback-bootstrap.test.mjs:26-30` does for step 7. Raised by the S2
  spec review (lens, round 2).
- **RULES-RECORD-NOT-UTF8-HAS-NO-WRITER** — invariant: every record the check reports as unreadable on a regular file
  has a writer that replaces it. Origin: `agent-workflow-kit/tools/fs-read-nofollow.mjs:89` answers `error` for
  invalid UTF-8, so the upgrade fails `unexpected-error` (`findPathStop` in `agent-workflow-kit/tools/project-rules/rules-ensure.mjs`)
  and `--record` refuses with the false `is not a regular file` (`agent-workflow-kit/tools/project-rules/rules-record.mjs:41`).
  Narrow fix: past `wrongNode`, read an `error` record as unreadable and replace it, the message naming the reader's
  code; a spec edit to rules-ensure. Raised by the S2 diff review (lens).
- **ROUTER-BUDGET-LITERALS-COPIED-IN-THE-RECOMMENDATIONS-SUITE** — invariant: each router byte budget is written once,
  with no copy in a suite. Origin: the copies in `recommendations-language-contract.test.mjs` and
  `tools/advisor-skip/skip.test.mjs` are gone, both suites importing the two shared budgets from
  `agent-workflow-kit/test/mode-budgets/index.test.mjs` (S1 of PROMPTING-COMMAND-REACHES-THE-USER, 2026-12-03); what is left
  is that `FILE_BUDGET` of `agent-workflow-kit/test/router-contract.test.mjs` keeps the three budgets one suite reads,
  beside the history comments of all five. Narrow fix: the history comments go, and those three stay or join the
  module. Residual, not live: no second suite reads them. Raised by the S3 spec review (orchestrator self-review).
- **SPEC-STORE-REFUSAL-WRITES-NOTHING-UNPINNED** — invariant: a `--write-baseline` run that meets a spec store present
  but not a directory refuses, exit 1, and leaves the config byte-unchanged. Origin: spec source-size S29 (revision 3)
  states the refusal; the S5 plan's T3 names a `--check` cell over a symlinked store and no writer cell proving
  nothing is written. Narrow fix: one layout-check cell running `--write-baseline` over a symlinked `docs/ai/specs`,
  asserting exit 1 and the config's bytes unchanged. Raised by the EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S5 spec
  review (lens, re-read).
- **GIT-HOOK-GUARD-PATH-ACCEPTS-SHELL-ACTIVE-BYTES** — invariant: the path a hook line runs is the file it names. Origin:
  the installer's `--commit-guard` writes `node "<abs>" --check` for any resolved path, so a path carrying `$`, a
  backtick, `"` or a backslash is expanded by the shell inside the quotes and the hook runs another command, while the
  reader still reads the line as armed (`install-git-hooks.mjs:98,173`). Not folded in S6: the two new flags refuse such
  a path, and the guard keeps today's behaviour byte for byte so the tests deployed beside the prior installer stay
  green. Narrow fix: the guard flag adopts the same one safe shell representation, its test cells updated in the same
  memory release. Raised by the EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S6 spec review (codex, round 1).
- **HOOK-CHECKS-RENDERS-WHILE-ITS-CHECK-REFUSES** — invariant: an offered item's check can succeed. Origin: with the
  rules line armed and the layout record declined, `hook-checks` still renders (its render condition counts a
  `source-size.layout` item in the same run) while its dry run has nothing to plan, exit 3, every run — harmless, a
  refusing check leaves the item pending. Narrow fix: that exit-3 line names the `source-size.layout` item as the step
  that comes first. Raised by the EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S6 spec review (lens, round 2).
- **LINKED-WORKTREE-COMMIT-STOPS-IN-THE-HOOK** — invariant: a commit from a linked worktree passes the deployed hook.
  Origin: measured 2026-10-20 on a deployment with the 8.3.0 bundle, a commit from a linked worktree stops at the hook's
  docs index check; behind it, the deployed `migrate-gates.test.mjs:467-469,488-491` and
  `migrate-gates-branches.test.mjs:134-135,291` run `git init` under the hook's inherited `GIT_DIR` and then write under
  their temp root's `.git`. Narrow fix: each deployed suite strips the hook's inherited git variables, and the index check
  is judged in the linked tree. Residual, live: every commit from a linked worktree of a deployment stops. Raised by the
  EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S9 spec review (lens, round 1).
- **S71-MODE-CHECK-FAILS-WHERE-CHMOD-IS-IGNORED** — invariant: the installer's deployed suites pass inside the hook on
  every filesystem a temp dir can sit on. Origin: the S71 commit helper asserts the local file it wrote with mode 0644
  carries no executable bit (`agent-workflow-memory/references/scripts/install-git-hooks-repo-exec.test.mjs:154`); on a
  filesystem that ignores chmod and reports every file executable (WSL DrvFs without metadata) that assertion fails,
  and under `set -e` the deployed suite stops every commit. Narrow fix: the cell skips the mode assertion when a chmod
  it just made does not read back, keeping the file at 0644 where the filesystem honours it. Residual, not live where
  the temp dir is a POSIX filesystem or Windows (which reports no exec bits). Raised by the
  DISTRIBUTION-FILES-STAY-CURRENT S1 diff review (lens, round 1).
- **SCRIPTS-REREAD-THROW-DROPS-THE-PARTIAL-NOTE** — invariant: a scripts or specs op that stops partway names every
  file it already wrote. Origin: an absent file that appeared before its create-only write is re-read with a plain
  `read` in both ops (`agent-workflow-kit/tools/distribution-files/scripts.mjs:115`,
  `agent-workflow-kit/tools/ensure-specs.mjs:109`); a file removed or turned into a directory in between throws, which
  reaches the CLI as `unexpected-error` without the lines naming the files already written. Narrow fix: each re-read
  caught, the op failing `race-unresolved` with its lines and partial note. Residual: a window inside one write, the
  writer re-checking the node after EEXIST (`atomic-write.mjs`); no write decision changes. Named by the
  DISTRIBUTION-FILES-STAY-CURRENT S3 plan; S14 moved the specs op's re-read here when it took the scripts op's rule.
- **FOREIGN-SPECS-NAME-THE-RETIRED-REPLACE-STEP** — invariant: no live spec sentence names a retired module or step.
  Origin: `docs/ai/specs/kit/repo-search.md:27` says the kept-aside writer imports `RESERVED_DIR`, retired by story
  S14 of DISTRIBUTION-FILES-STAY-CURRENT (`kept-aside.mjs` deleted). Narrow fix: the owning spec's next revision drops
  the clause. Residual, not live: no code or shipped text follows the sentence. Named by the
  DISTRIBUTION-FILES-STAY-CURRENT S14 plan; standalone-scripts revision 2 (KIT-SCRIPTS S5) dropped its clause.
- **SPECS-WRITE-LOOP-REPEATS-THE-SCRIPTS-LOOP** — invariant: one write loop and one partial note serve both ops that
  write kit files by the one rule. Origin: `agent-workflow-kit/tools/ensure-specs.mjs:78` (`partialNote`) and `:93`
  (`writeAll`) repeat `agent-workflow-kit/tools/distribution-files/scripts.mjs:94` and `:100` but for the store root's
  create-only branch, while distribution-files revision 7 limits the index to four exports. Narrow fix: a revision of
  distribution-files exports the loop and the note through the index, the store root handed in as one more create-only
  target. Proof: S1, S2 and S7 of that spec pass unchanged over the shared loop. Residual, not live: both copies compose
  the same lines from the same fates, so no write decision differs. Raised by the S14 diff review (self-review).
- **ENFORCEMENT-COPY-PLACES-AN-INSTALLER-BESIDE-A-KEPT-SUITE** — invariant: no git-hook writer places an installer
  beside suites of another release. Origin: the `enforcement` copy is create-only per file
  (`agent-workflow-kit/tools/git-hooks.mjs:161-162`), so a writer run over a `scripts/` holding an older
  `install-git-hooks.test.mjs` and no Node-evidence script, the installer included (the suites are not Node evidence),
  places the current installer beside the kept suite, which may fail inside the hook. Not folded in S9: since S9
  `hook-checks` no longer writes the installer and cannot introduce this mismatch. Narrow fix: the `enforcement` dry
  run refuses over a kept member of `INSTALLER_SET` and names the upgrade, whose scripts op makes the set current.
  Proof: an `enforcement` cell over a `scripts/` holding only the 8.3.0 suite. Residual, not live through the advisor,
  which offers the item only over a `scripts/` holding no bundled basename (`recommendations.mjs:1052-1055`): only a
  direct `git-hooks --enforcement` run meets it. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S9 spec review.
- **GIT-HOOK-INSTALLER-ABSENT-LINE-NAMES-NO-ROUTE** — invariant: every refusal of a git-hook writer names a route that
  works. Origin: the `commit-guard` and `hook-checks` dry runs refuse with `<installer> is absent — nothing here places
  the hook installer` (`agent-workflow-kit/tools/git-hooks.mjs:128,165`), naming no step. Narrow fix: end the line
  with the upgrade route when `scripts/` holds a kit script, else name the `enforcement` item when `enforcementAdmits`
  holds (`agent-workflow-kit/tools/recommendations.mjs:1061`), else the user's own step. Proof: one cell per arm over
  an absent installer. Residual, not live through the advisor: its skip lines for both items already name the
  `enforcement` item or the user's own step (`recommendations.mjs:984,1013`), so only a direct writer run meets the
  bare line. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S9 spec review.
- **HOOK-RULES-LINE-WAITS-FOR-AN-ENGINE-THEME** — invariant: the `hook-checks` item arms the rules line whenever
  `--check` would pass. Origin: the item arms it only when every theme answers `current`
  (`agent-workflow-kit/tools/git-hooks.mjs:112-113`), while `--check` also passes on `absent`; from KIT-TEXT S1 the
  engine-homed `lens` theme stays `absent` until an engine that supplies it is installed. Narrow fix: arm when every
  theme is `current` or `absent` and at least one is `current`. Residual exposure, live but truthful: the item says
  `lens: absent` and the line arms after the engine refresh the upgrade's not-laid line names. Raised by the KIT-TEXT
  S1 spec review (lens).
- **RULES-RECORD-VOUCHES-NO-PRECEDENCE-LINE** — invariant: a recorded effective rules file opens with the kit's
  precedence line. Origin: from KIT-TEXT S1 every theme template opens with `PRECEDENCE_LINE` and an agent's merge
  keeps it, but `--record` checks only the digests and the frontmatter (spec project-rules, part rules-record), so a
  merged effective file without the line is recorded `current`. Narrow fix: the record writer refuses a merged
  effective file whose first non-blank line after the title is not the constant. Residual exposure, live: an agent
  reading such a file misses which copy governs. Raised by the KIT-TEXT S1 spec review (lens).
- **KIT-BLOCK-FENCE-HIDES-ITS-MARKERS** — invariant: the kit block's finder never inserts a second block and never
  names fewer marker lines than the file shows. Origin: from KIT-TEXT S1 a fence hides a marker line when a later
  line closes it (spec entry-pointers, "Two marker lines"), so a stray opener above the block closed by a later code
  block hides both markers (absent, a second block inserted at the start), and an opener inside the block closed
  after it hides the end marker (a refusal naming one line). Likelihood low: the block is inserted at line 1 and stays
  there. Fix direction, to weigh when taken: name every fenced marker line in the refusal's line; treating a fenced
  marker line as blocking an insert also refuses a file that only quotes the markers in a sample, a new upgrade STOP,
  so the taker weighs that against the silent duplicate insert. Raised by the KIT-TEXT S1 spec review (lens).
- **CI-FLOOR-RUNS-TESTS-BEFORE-THE-ROOT-HOOK-ENDS** — invariant: every suite passes on the Node floor CI pins.
  Origin: on Node 22.0.0 (`.github/workflows/ci.yml:43`) the file-level async `before` of
  `agent-workflow-kit/test/tier-walk-e2e.test.mjs:146-152` is not awaited past its first `await`, so the `seeded`
  fixture and both `texts` are undefined when the tests read them (CI run 40652297583: 14 suites, TypeError on
  `records`); Node 24 passes. CI has been red on every release push since kit 19.1.0; only this cause was read.
  Narrow fix: build every fixture synchronously before the first `await`, or move the hook into a `describe`. Residual
  exposure, live: CI is red on main, so a real floor regression is not seen. Raised at the KIT-TEXT release.
- **CI-GLOBS-MISS-THE-NEW-SUITE-FOLDERS** — invariant: the publish step runs every tracked suite of its package the
  local gate runs. Origin: `.github/workflows/_publish-one.yml:189` lists the kit's test folders one by one;
  `agent-workflow-kit/tools/transition/*.test.mjs`, `agent-workflow-kit/tools/distribution-files/*.test.mjs` and
  `agent-workflow-kit/tools/project-rules/rules-ensure.test/*.test.mjs` are not in it (KIT-TEXT S1, S2 and later).
  The CI half closed in kit 28.2.0: CI's test step runs the suite list (`scripts/testing/suite-list/`), whose
  unreached-file refusal names every tracked `*.test.mjs` no listed suite reaches. Narrow fix: none (the publish
  step keeps its globs by spec `testing/suite-list`, Out of scope). Direction: the publish step's package test takes
  its files from the suite list or from a check like its refusal. Residual exposure, NOT live: every suite the
  publish step leaves out runs in the gate before every commit and in CI on every push to main and every pull request. Raised at the KIT-TEXT
  release; widened at round 2 of the S6 spec review (2026-11-13); narrowed to its publish half by TEST-SUITE S2.
- **BRIDGE-REVIEWS-CANNOT-CARRY-A-LARGE-RELEASE-DIFF** — invariant: a council code review of a release's staged diff
  runs with no host change. Origin: the KIT-TEXT diff (139 files, 1.09 M characters) passed codex's 1 048 576-character
  input only through the host setting `CODEX_REVIEW_MAX_TOTAL_BYTES` (a file the sandbox cannot write, set with the
  maintainer's consent), and agy's code mode refused it (`AGY_REVIEW_MAX_TOTAL_BYTES=240000`), so agy read it in four
  diff-mode parts and its code-mode receipt was a recorded degrade. Fix direction: the wrapper picks the file transport
  when the inline payload passes the model's own input cap; the review-state gate accepts a grounded diff-mode receipt
  set that covers the whole staged diff. Residual exposure, live: every large release review needs a consent or a
  degrade. Raised at the KIT-TEXT release.

- **KIT-FOLDER-GONE-RECORD-BRINGS-THE-SPLIT-FOCUS** — invariant: a review-focus line asking to confirm a decomposition
  prints only where one happened. Origin: spec source-size S54 (revision 8, KIT-SCRIPTS S1): a `baseline` or
  `layout.directories` record keyed under `scripts/agent-workflow` reads gone (`entry-gone`, `dir-gone`), a lowered kind
  (`agent-workflow-kit/tools/source-size-judge.mjs:40`), so a check that stops nothing adds `SPLIT_QUALITY_FOCUS`
  (`agent-workflow-kit/tools/source-size-report.mjs:228`, `:255`) as S43 already spares the store record. Fix direction: the
  gone records under the kit folder join the store record's no-focus arm. Residual exposure, live from kit 21.0.0
  (Issue-037): an upgraded deployment holds the folder. Raised at the KIT-SCRIPTS S1 spec review (lens, round 1).

- **KIT-FOLDER-SPEC-R8-WORDING-MINORS** — invariant: every sentence of spec source-size revision 8 is true of the code
  and pins one order. Origin: the lens, round 2 of the KIT-SCRIPTS S1 spec review, four minors: (1) S55 and the judge
  part count "tracked matches" before the kind filter (`agent-workflow-kit/tools/source-size-scope.mjs:146-147`, `:156`,
  `:168`), so a root with kit-folder files plus a symlinked `.mjs` outside it falls under neither note; state it as "a
  scope that judges no file only because the folder is taken away" and "a root that judges no file yet would judge one
  inside the folder"; (2) S52 and the judge part leave the kit-folder line's place against the empty-root notes open —
  the code prints it before them (`source-size-check.mjs:100-101`, `source-size-report.mjs:56-61` before `:250`): add "and before any
  empty-root note"; (3) the Contract bullet's "every run that judges the tree" covers `--adopt`, which prints no note
  (`source-size-check.mjs:23`, `:98`): name the three modes; (4) the judge part's "a usage, config, enumeration or scope error
  judge nothing" is false for the `--override` equality stop (`source-size-runs.mjs:179-180`): "they and a usage … error print none".
  Fix direction: the four text replacements, in the spec's next revision. Residual exposure, NOT live: specs only.

- **KIT-COMMAND-MIGRATE-GATES-MINORS** — invariant: the migration's reading of a matched customized gate is pinned,
  and its output never reads as done while a line asks for a hand. Origin: the lens, round 1 of the KIT-SCRIPTS S3
  diff review: `agent-workflow-memory/references/scripts/gates/migrate-gates.mjs:365` (`!deadTool`) and `:373` have
  no red test — the S9 dead-tool fixture is a compound cmd that is never matched — and spec S6 names no exception for
  a matched gate the rules hold customized (id `unit-tests`, a dead-tool flag); `:558-563` print "nothing to migrate
  — … already final-run-capable" above REPOINT or kit-not-current WARNING lines. Fix direction: one `main()` case for
  a matched customized gate (no SWITCH, its CUSTOMIZED line and recovery, one REPOINT) with one S6 sentence through a
  spec revision and its review; the no-op line takes the "the warnings below still need a hand" variant when repoints
  or withheld gates exist. Residual exposure, live from kit 21.0.0 (Issue-037).

- **KIT-TEXTS-GUARD-QUOTED-NAME** — invariant: the kit-texts guard flags a refused command name however the text
  quotes it. Origin: codex, the KIT-SCRIPTS S6 code review (verdict ship, one minor):
  `scripts/testing/kit-texts.test.mjs:25` (`RUN_RE`) captures no name after a quote, so
  `node scripts/agent-workflow/run.mjs "check-docs-size"` is spared although the command refuses it, exit 2; proved
  by a probe of the regex, and no packed text holds a quoted name today. Fix direction: read a name in single, double
  or back quotes, with a Markdown and a JSON case in the suite, through a script-family revision of S12 and its
  review. Residual exposure, NOT live: a repository suite, no current hit.

- **GIT-HOOKS-LIMIT-2-NAMES-THE-OLD-FAILURE** — invariant: the part git-hooks' stated limit (2) describes what a hook
  below the work-tree top does. Origin: the KIT-SCRIPTS S4 spec review's last re-read (lens) — kit-command revision 2
  runs the five kit lines behind a test of `scripts/agent-workflow/run.mjs` from the work-tree top, so a project root
  in a monorepo subfolder now commits with those checks skipped and a line naming a fix (merge or upgrade) that does
  not apply, while limit (2) (`docs/ai/specs/kit/install/init-project/git-hooks.md:54`) still says such a hook fails
  every commit. Narrow fix: limit (2) states the skip, its line and that neither named fix applies there.

- **KIT-SCRIPTS-S4-MOVE-MINORS** — invariant: every line the move prints is true of the tree it judges, and a removal
  runs only on proof that the kit folder holds the replacement through plain folders. Origin: round 1 of the
  KIT-SCRIPTS S4 diff review (codex ship, lens ship, each with minors), all in
  `agent-workflow-kit/tools/distribution-files/retired.mjs` unless named: (1) `:31` the suite line prints
  `node --test scripts/<file>` unquoted, so a name holding a space splits (codex); (2) `:46` reads git's exit 128 as
  "outside a git work tree", false under a refused (dubious-ownership) repository (codex); (3) `:13,58,83` `isRegular`
  lstats only the leaf, so a replacement under a linked `docs-size/` or `spec-schema/` folder counts as standing, and
  the scripts op's `FOLDERS` (`scripts.mjs:38`) leaves those folders out (lens); (4) `:51` a dry run of a hidden
  deployment whose kit folder does not exist yet prints the commit line — probed: with `/scripts/agent-workflow/` in
  the exclude, `git check-ignore -q scripts/agent-workflow` exits 1 while the folder is absent and 0 with a trailing
  slash (lens); (5) `:16-21,71-77` an unreadable bundled body is named as the flat file's read error (lens; the code
  record's own note); (6) `agent-workflow-memory/references/scripts/gates/kit-command-gates.mjs:28` `CHECK_FILE`
  admits only `\s"';&|<>()` after a file name, so a backtick or a comma after it gets no repoint line, while spec
  kit-command says only "standing whole" (lens, nit); (7) `retired.test.mjs:256-271` the failed-specs cell stays green
  with the `!result.failed` filter (`ensure-configs.mjs:151`) removed, since a failed outcome carries no
  `placedScripts` (lens, nit); (8) `move.integration.test.mjs:12` imports `KIT_COMMANDS` and never uses it (agy,
  nit). Narrow fixes: (1) quote the path with the kit's shell quoting; (2) name exit 128 as not
  confirmed with git's message; (3) lstat each folder of the replacement path; (4) ask about
  `scripts/agent-workflow/` with the trailing slash, a dry-run hidden cell red first; (5) read the bundle outside the
  flat file's `try` or name the bundled path; (6) add the backtick and comma or state the follow set in the spec;
  (7) a failing specs outcome that carries `placedScripts`; (8) drop the import. Residual exposure, live from kit 21.0.0
  (Issue-037).

- **EPIC-GATE-COUNTS-TAKE-NO-REASON** — invariant: an epic's own counts are signals, as a plan's are: an epic past its
  line count passes with a stated reason, and without one the count asks whether every part is needed. Origin:
  `agent-workflow-kit/tools/epic-shape.mjs:13` (`MAX_LINES` 60, frozen as the frontmatter `maxLines` at `:129`) and
  `:230` (`line-cap` refuses with no lift); the row's 200 bytes at `:14` bound one row's sentence and stay. Narrow fix:
  none in A-PLAN-CARRIES-NO-LINE-COUNTS, whose scope leaves the epic gate's caps as they are (its non-goals); its S2
  gives the plan gate the reason line (plan-review-loop revision 17). Fix direction: the same `One plan: `-style
  reason line for an epic, through a spec of the epic gate and its review. Proof owed: an epic past 60 lines with the
  line passes and prints a note, one without it refuses asking the plan question. Residual exposure, NOT live: no open
  epic stands past 60 lines. Written by S2 of A-PLAN-CARRIES-NO-LINE-COUNTS (2026-11-24).

- **MANIFEST-FIXTURES-KEEP-RETIRED-FIELD-NAMES** — invariant: a fixture's name says what it pins. Origin: JEV S12
  (kit 23.0.0): `agent-workflow-kit/tools/manifest/validate.test.mjs:259-260` keeps nine fixtures named
  `network-hosts-*` and `writable-dirs-*`, which now pin a manifest with no `services` key carrying the retired fields
  (valid, no fragment read) rather than the field rules the names describe. Narrow fix: rename them to the old-shape
  case they pin, with their descriptions, in the change that next touches the suite. Residual exposure, NOT live: the
  cells assert the right results; only the names mislead.

- **PLACED-NEWER-BRIDGE-NAMING-AN-UNKNOWN-SERVICE-READS-INVALID** — invariant: a placed bridge newer than the kit
  reads as newer, never as broken. Origin: JEV S12 (kit 23.0.0): `agent-workflow-kit/tools/manifest/validate.mjs:650`
  judges `services` against the fragments this kit ships, so a placed bridge from a later release naming a service
  this kit lacks is `invalid` before any reader compares versions. Narrow fix: none needed today. Fix direction: the
  readers that place or refresh bridges compare versions before they judge `services`, through a spec revision.
  Residual exposure, NOT live: every bridge ships inside the kit and the upgrade refreshes placed bridges from the
  kit's own bundle, so no placed bridge is newer than its kit.

- **SYNC-MIRRORS-NO-WRITE-CELL-CANNOT-GO-RED** — invariant: a cell's every assertion can fail on the regression its
  name states. Origin: the lens, JEV S12 re-check 3: `scripts/sync-mirrors/service-facts.test.mjs:16,21` breaks the FIRST bridge's
  manifest and checks the SECOND bridge's facts file stays absent, but the refusal throws before the second bridge is
  planned, so a write-as-you-go regression would leave it absent too. Narrow fix: break the second bridge's manifest
  and remove the first bridge's facts file, so any write before the refusal turns the cell red. Residual exposure, NOT
  live: `planAllMirrors` computes every plan before any apply (`scripts/sync-mirrors/cli.mjs:37`).

- **SYNC-MIRRORS-MODULE-HAS-NO-MIRRORED-SPEC** — invariant: a spec's path mirrors its module's path (project-layout).
  Origin: TEST-SUITE-FITS-FIVE-MINUTES S6, the split of `scripts/sync-mirrors.mjs` into `scripts/sync-mirrors/`: the
  module's contract lives in nine live specs, one per family (script-family, services, init-project and its part
  gate-hook-lists, stage-write-guard, bridge-model, upgrade-delivery, version-sync, from TEST-SUITE-FITS-FIVE-MINUTES
  S1 kit-command, whose S16 governs the kit-command-locations family, and from kit 28.13.0 a ninth, memory-note-check,
  which governs `harness-folders.mjs`, `harness-folder-regions.mjs` and the memory-note-folders family), and no spec names the folder in its
  Module (script-family's Module is a file list, and a Module is one folder or a file list). Narrow fix: none in a split,
  which may move no contract. Fix direction: a spec `docs/ai/specs/scripts/sync-mirrors/` whose Module is the folder,
  each family's rules re-homed there by revision of its spec; S1 left the eighth with the maintainer's yes at its
  plan's approval, and so did the memory note check's plan the ninth. Residual exposure, NOT live: every family's behaviour is governed and bound by its spec's scenarios,
  which the split re-bound to the module's suites.

- **MIRROR-TREE-CANON-REFUSAL-UNREACHED-BY-THE-FULL-PLAN** — invariant: the tree family refuses a missing canon
  folder itself. Origin: agy, the council's re-read of TEST-SUITE-FITS-FIVE-MINUTES S1's re-pointed plan
  (2026-12-07): with the canon-folder refusal one definition (`scripts/sync-mirrors/mirror-trees.mjs`, taken by the
  tree, templates and kit-command-locations families), the full plan's missing-canon cell
  (`scripts/sync-mirrors/mirror-trees.test.mjs:193-198`) stops at the kit-command-locations family, planned before the
  trees, and no cell calls `planTreeSync` directly. Narrow fix: one direct `planTreeSync` cell over a missing canon
  folder. Residual exposure, NOT live: the same definition refuses first, so the full plan still refuses by name.

- **BRIDGE-TEXTS-KEEP-STATE-DIR-DEFAULTS** — invariant: a bridge's state dir is written once, in its service
  fragment. Origin: JEV S14 (codex bridge 6.0.0, antigravity bridge 8.0.0): every `~/.codex`, `$HOME/.codex` or
  `~/.gemini/antigravity-cli` in the canon bridge folders outside the tests, among them
  `codex-cli-bridge/bin/codex-review.sh:667` (`${CODEX_HOME:-$HOME/.codex}`), `codex-exec.sh:11,32,34`, `agy.sh:10`
  and the SKILL.md, references and setup pages. Narrow fix: none needed today. Fix direction: the wrappers and pages
  take the state dir from the `WRITABLE_DIR` line service-facts.txt already carries, through a revision of spec
  kit/services. Residual exposure, NOT live: both defaults equal the shipped fragments' and are the CLIs' own fixed
  locations.

- **DETECTOR-UNKNOWN-CREDENTIALS-READ-AS-SIGN-IN** — invariant: a reasoned `unknown` credential state is shown with its
  reason wherever readiness is turned into a remedy. Origin: JEV S14 (kit 23.1.0): the detector's own hint and next
  step print the reason, but `remedyFor` (`agent-workflow-kit/tools/review-roster-resolve.mjs:14`) and
  `recommendRecipe` (`agent-workflow-kit/tools/recipes.mjs:216-243`) still say sign in for `needs-credentials`.
  Narrow fix: none needed today. Fix direction: both read `credentials.reason` before the readiness remedy, a red
  case each. Residual exposure, NOT live: a reason arises only when a shipped fragment cannot be loaded or has other
  than one writable dir, and the two fragments the detector selects for its credential-directory checks, codex.json
  and antigravity.json (`detect-backends.mjs:112,155`), load with one dir each under the loader's test.

- **FACTS-REFUSAL-CAN-NAME-A-VALID-RUN-HOST-LINE** — invariant: the line the refusal names is the first line that fails
  the table. Origin: the lens, JEV S14 diff review: `codex-cli-bridge/bin/codex-exec.sh:101,105` (the same block in
  all four wrappers): a file `<header>\nRUN_HOST=a.example\nHOST=a.example` with no final newline sets the last-line
  cell (3), then the membership pass, which never saw the unterminated HOST, overwrites it with 2, a valid line.
  Narrow fix: parse the unterminated last line through the same key checks before the membership pass
  (`codex-exec.sh:72`: `read -r line || [[ -n $line ]]`), and record it as failing for the missing newline only when
  no earlier line fails; two S25 cells: that file names line 3, and `<header>\nRUN_HOST=b.example\nHOST=a.example`
  with no final newline names line 2. Residual exposure, NOT live: the generator writes every HOST before every
  RUN_HOST and ends the file with a newline (`agent-workflow-kit/tools/services/index.mjs:16,126`); the refusal and
  its remedy stay right, only the line number is off.

- **PROFILE-CONDITION-LISTS-OMIT-THE-RUN-HOST** — invariant: every text that lists the conditions of the profile `jev`
  includes "a RUN_HOST line exists", which `aw_profile_choose` checks first (`codex-exec.sh:654`). Origin: JEV S14:
  every text in the canon codex bridge folder, and `detect-backends.mjs`'s role-contract copy, that lists the
  conditions under which the profile `jev` runs (the lines naming `codex-cli 0.160.0 or newer` or `0.160.0+`) omits
  it, except the exec guardrail `codex-cli-bridge/capability.json:84` and the SKILL.md Jev paragraph
  `codex-cli-bridge/SKILL.md:255`. Narrow fix: none needed today. Fix direction: add the run-host condition once per
  text, the manifest notes and help kept verbatim together. Residual exposure, NOT live: the shipped file carries two
  RUN_HOST lines, so every listed condition is the whole list today.

- **BRIDGE-FILES-IMPORT-ONLY-THEIR-OWN-FOLDER** — invariant: no relative import or path in a bridge file resolves
  outside the bridge folders, its own and its siblings (the kit mirrors them side by side); the local unit gate runs
  no byte-equal mirror bridge test by design since kit 28.2.0 (the suite list runs a byte-equal mirror once, at its canon, spec
  `testing/suite-list`). Generalization queued: a load-free check over every canon bridge file that names each
  relative import or path resolving outside those folders. Origin: JEV S14 release
  run 1 (2026-11-03): `codex-cli-bridge/bin/codex-exec-jev.test.mjs:8`, `codex-review-jev.test.mjs:10` and
  `antigravity-cli-bridge/bin/agy-jev.test.mjs:11` imported `../../agent-workflow-kit/tools/git-env.mjs`, which
  resolves from the canon folder but not from the kit mirror (`agent-workflow-kit/bridges/<bridge>/bin/`); the publish
  job's package test (`.github/workflows/_publish-one.yml:173`, `bridges/*/bin/*.test.mjs`) failed 3 of 12134 and
  nothing was published, while the local `--final` was green because the unit-tests gate in `docs/ai/gates.json` runs
  the canon bridge tests and, of the kit mirror, only `bridges/antigravity-cli-bridge/bin/agy-envelope.test.mjs`.
  Narrow fix: each of the three defines the one-line `GIT_*` filter in place (the memory suites' idiom). Proof: the
  three mirror files red before the fix (`ERR_MODULE_NOT_FOUND`, 3/3), green after (130/130 with the canon copies).
  Residual exposure, NOT live: `git grep "from '../../"` over both canon bridge folders is empty after the fix.

- **JUDGE-LANE-SETTINGS-NAMED-AFTER-THEIR-REVERSE** — invariant: a live contract names no story as holding what was taken back.
  Origin: JEV S6 reversed `8fb9cac` before any release shipped it, while `docs/ai/specs/kit/jev-judge/index.md:85-86` still names
  S3's opt-in and the old meaning of S5 and S6. The two sibling epics that named it too are closed (AD-277). Narrow fix: the next
  revision of that contract rewrites the sentence. Proof: a read of it. Residual exposure, NOT live: no release shipped the section.
- **SIZE-JUDGE-READS-AN-INHERITED-MEMBER-AS-A-PROJECTED-RECORD** — invariant: every lookup of a size record map keyed
  by a project-named path or root is an own-key lookup. Origin: `directoryFindings` read `projected[dir] ?? {}`
  (`agent-workflow-kit/tools/source-size-judge.mjs:139` before story S2), so a directory named `constructor` is projected as
  `Object.prototype.constructor`, and the `--check` right after the `--write-baseline --layout` that recorded it stops
  with `constructor: entries 1 exceeds the limit 20 beyond its band (up to 22)`; measured 2026-11-14 on today's code
  and on the S2 prototype. Narrow fix, shipped: `ownEntry(projected, dir)` (`:125` after it), in story S2 of
  THE-SIZE-PRACTICE-STOPS-ON-A-DESIGN-SIGNAL-AND-CAN-PAUSE, row k2, red first. Proof: `writer-root-named-like-a-prototype-member`
  (`agent-workflow-kit/tools/source-size-writer.test.mjs`) red on the prototype before the fix, green after it.
  Residual exposure, NOT live: `rootFindings` reads `projected.roots[root]` by plain lookup (`:107-108`), but
  `projectLayout` writes every measured root as an own key of `projected.roots`, so that lookup never reaches an
  inherited member.

- **EARLIER-KIT-NOTICE-COMES-ONLY-AFTER-MOST-SCHEMA-MOVING-WRITES** — invariant: every printed line and advisor item
  whose write leaves the size config at a schema an earlier kit stops on says so before the write. Origin: the
  unminted block, the schema-1 block, the green check of a schema-2 config with no sum, the absent refusals' template
  and the advisor's `source-size.layout`, `source-size.schema-1` and mint lines name no earlier kit. Narrow fix: one
  phrase from the report half's one constant on each of those lines where the config's schema is not the current
  one. Proof: a cell per line reads the phrase before the write. Residual exposure, live: a teammate on an earlier
  kit learns of the stop from the line after the write or from their own stop, which names the schema. Raised by
  the SIZE-PRACTICE S2 spec review (2026-11-13).

- **CONTROL-BYTES-SUITE-LEAVES-FIVE-STATES-UNPINNED** — invariant: every scenario of the control-byte contract
  (docs/ai/specs/kit/control-bytes.md, S1 to S5) goes red on a regression of the rule it names. Origin: five states no
  cell reaches, read at the spec review of story S16 of KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-18):
  S1, a symlink to an existing file holding a NUL outside the judged set, where
  `agent-workflow-kit/tools/control-bytes.test.mjs:63-82` uses a dangling link only
  (`agent-workflow-kit/tools/control-bytes.mjs:234-255`); S2, 0x7f refused on each of the three surfaces, where no
  cell refuses it on any surface (it stands in the predicate loop, `control-bytes.test.mjs:147-149`, and a render
  sample, `:169`); S3, a `-diff` attributed symlink whose target string holds a control byte
  (`control-bytes.test.mjs:178-210`); S4, a file of exactly the read cap reaching EOF, where the two injected readers
  always return the requested bytes and never signal EOF (`control-bytes.test.mjs:108-120`, `:271-285`,
  `agent-workflow-kit/tools/fs-read-nofollow.mjs:153-160`) and the real-file case uses cap+1 bytes
  (`agent-workflow-kit/tools/control-bytes-red-block.test.mjs:130`); S5, a relative `--cwd` given from a subdirectory
  (`control-bytes.test.mjs:303,312-319`). Narrow fix: one cell per state,
  in `agent-workflow-kit/tools/control-bytes-arms.test.mjs` or a file of their own, since `control-bytes.test.mjs`
  stands at its 400 lines. Proof: each cell red on the regression it names (a followed link, a surface that skips
  0x7f, a target skipped by attribute, a refusal at exactly the cap, a relative operand resolved elsewhere).
  Residual exposure, not live: the shipped code keeps all five rules; only their tests are missing.

- **S16-RED-BLOCKS-LEAVE-FIVE-GAPS** — invariant: every red-block rule of the control-byte, release-scan and
  doc-parity checks goes red on its regression, and a shared remedy line gives an action applicable to the findings
  it addresses or points readers to the reported cause, as each finding's remedy names only actions that clear it.
  Origin: the diff review of story S16 of KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-19): (1) the direct
  runs hand `main` to `runCheckerTail` (`agent-workflow-kit/tools/control-bytes.mjs:285`,
  `agent-workflow-kit/tools/doc-parity.mjs:357`), but the cells that read the guard's block wrap `main` themselves
  (`agent-workflow-kit/tools/control-bytes-red-block.test.mjs:202-215`,
  `agent-workflow-kit/tools/doc-parity/red-block.test.mjs:218-241`) and the census faults are caught inside `main`, so
  a direct run that dropped the guard stays green; (2) the S8 cell reads the verdict line's classes and its counts as
  two separate ordered sequences (`control-bytes-red-block.test.mjs:63-65`), so a count is never bound to its class:
  a verdict line that writes each count after its class (`control-byte finding(s) 1; path(s) not judged 3`) passes;
  (3) doc-parity's `--json` run without `--check` over a drift (exit 0, one JSON document, `ok: false`) has no cell
  (`doc-parity/red-block.test.mjs:294` reads a clean tree only); (4) doc-parity's one remedy line
  (`agent-workflow-kit/tools/doc-parity/index.mjs:5`), as the contract fixes it (docs/ai/specs/kit/doc-parity.md:42-43:
  update each named doc in the same edit as the code), tells to update a doc whose finding is `unreadable (<code>)`,
  where the fix is to restore read access: the outstanding exception to the remedy rule above; (5) the version-pin
  finding's text (`VERSION_PIN_REMEDY`, `agent-workflow-kit/tools/release-scan.mjs:123-126`) offers first a
  `probeHarnessVersion` pairing, which clears only a pin in a `.mjs` or `.js` file (`release-scan.mjs:147,163-164`),
  so a pin in a `.md` or `.sh` file under `tools/` is told an action that leaves the scan red. Narrow fix: (1) one
  spawned run each of `control-bytes` and `doc-parity` with a preload that installs a seam and returns, the seam
  throwing inside `main` outside its catches: the block on stdout, stderr empty, exit 1; (2) one assertion per count
  and class pair; (3) one cell; (4) a contract revision and one remedy line: restore read access to each unreadable
  doc, update each drifted doc in the same edit as the code it binds; (5) name the probe alternative only for a
  probe-callable file. Proof: each cell red on the regression it names. Residual exposure, not live: both direct runs
  pass through the guard today, the shipped code keeps rules (2) and (3), an unreadable doc is a broken kit install
  whose finding names its read error, and the version-pin finding also names the move into a test fixture or
  changelog entry, which clears every pin.

- **STRUCTURE-COMMAND-PRINTS-NO-PIN-SKIP-FOR-A-CREATE-ENTRY** — invariant: when the structure command cannot judge
  `package-pin` for a `create` entry, it prints the SKIP line `--check` prints for the same row. Origin:
  `agent-workflow-kit/tools/plan-shape.mjs:295` returns `skips: []` in the `entriesOnly` branch, while the ordinary
  authoring return at `:296-297` reports `pinSkip` for every `create` row whose path fact carries one;
  `agent-workflow-kit/tools/plan-structure/cli.mjs:46` prints skips. Narrow fix: plan-structure's command bullet
  names the skip (a contract change) and the `entriesOnly` branch maps the entries' `pinSkip` as `:296-297` do.
  Proof: an S7 cell with a `create` entry in a shipped
  package that has no `package-content.test.mjs`. Residual exposure, not live: a `create` entry whose pin is
  resolved is judged; an unresolved one passes silently, and the diff review reads every listed entry. Raised in the
  diff review of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN S2, round 1 (2026-11-21).

- **PLAN-CHECK-READS-THE-SOURCE-SCOPE-FOR-EVERY-ROW** — invariant: a plan check reads the size config only where a
  rule needs it: the red-first rule on a `create` row of a non-test path, and the story-scope rule. Origin:
  `agent-workflow-kit/tools/plan-shape.mjs:260` reads `pathFact?.inScope` before `row.verb === 'create'`, so
  `--check <plan>` loads `docs/ai/source-size.json` for every row, and
  `agent-workflow-kit/tools/plan-shape-cli.test.mjs:219` pins exit 2 for a storyless plan of one `modify` row on a
  malformed config. Narrow fix: the verb and the test path are tested before the fact, and the S12 cell expects exit 0
  for that plan and exit 2 for a plan with a `create` row on a source path. Proof: the S12 cell red on today's order.
  Residual exposure, not live: a malformed size config already stops
  `agent-workflow-kit/tools/source-size-check.mjs --check` and the gates, so the plan check's exit 2 stands beside a
  refusal that holds anyway. Raised by the lens in the diff review of S1 of A-PLAN-CARRIES-NO-LINE-COUNTS, round 1
  (2026-11-23).

- **CONTAINMENT-TEST-HAS-MANY-DEFINITIONS** — invariant: whether a path lies within a directory is judged by one
  helper. Origin: helpers of one test, segment by segment or by prefix, among them in `agent-workflow-kit/tools/`: `flow-writer.mjs:91`,
  `plan-shape-facts.mjs:30`, `jev-facts.mjs:94`, `task-brief.mjs:155`, `robustness-brief.mjs:19`,
  `worktrees.mjs:399`, `core-evidence-red-proof.mjs:55` and `lcov.mjs:81`, `feedback-record-cli.mjs:82`,
  `spec-check.mjs:38`, `review-rounds-cli.mjs:29`, `declared-paths.mjs:29`, `path-inventory.mjs:180` and
  `repo-search.mjs:253`, beside `archive-decisions.mjs:789` and
  `lint-plugin/import-through-index.mjs:7` of the memory package; S2 of
  NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE adds `grounding/location/containment.mjs`, whose judgement is by
  path segments. Narrow fix: the kit's readers take one shared helper, each in the story that cleans its file, the three that
  exclude the root itself (`core-evidence-red-proof.mjs:55`, `jev-facts.mjs:94`, `worktrees.mjs:399`) keeping that; the
  memory package's scripts keep theirs while they ship alone. Proof: one table of the shared helper, red on a prefix
  comparison. Residual exposure, not live: each helper answers its callers' cases today; decided at the plan's yes
  (2026-12-02).

- **GROUNDING-PLAN-AND-CONSTRAINTS-READ-ANY-NODE-KIND** — invariant: every file the facts assembler reads is read
  through a descriptor proven to be a regular file. Origin:
  `agent-workflow-kit/tools/grounding/facts/sources.mjs` reads `--plan` and `AGENTS.md` with `readFileSync`, as the
  replaced file did, so a FIFO at either path blocks the run; the `--extra` and `--rules` reads use the no-follow
  reader. Narrow fix: both reads take the no-follow reader, the contract naming that a link and bytes that are no
  UTF-8 then stop the run. Proof: a FIFO cell and an invalid-bytes cell of `sources.test.mjs`. Residual exposure, not
  live: both paths are the project's own files, named by the orchestrator; decided at the plan's yes (2026-12-02).

- **GROUNDING-TEMP-WRITE-TRUSTS-THE-PATH-AFTER-THE-GUARD** — invariant: the file a `temp` destination's write truncates
  is the one the guard judged. Origin: `agent-workflow-kit/tools/grounding/destination/output.mjs` opens the judged path
  by name, following no link at its leaf. Four states stay: between the guard and the write another process may put a
  FIFO or a device in the leaf's place (a write to a FIFO blocks), or swap a parent directory for a link (the write lands
  elsewhere); a regular leaf under a temporary root with a second hard link is rewritten through it; and a git dir kept
  under another name is judged in its own letter case, so another spelling of it on a case-insensitive file system passes.
  Narrow fix, the leaf states only: a descriptor-checked write (open, judge the kind and the link count, then truncate),
  moving the write seam's contract; a parent swap has no descriptor-relative open in Node. Proof: a FIFO cell and a
  hard-link cell of `output.test.mjs`. Residual exposure, not live: each needs another process of the same user acting
  on the scratch directory mid-run, or a hard link or a second spelling the user made.

- **AGY-REVIEW-SETTINGS-READ-ERROR-REACHES-STDERR** — invariant: a settings read that fails is named, never read as
  absent. Origin: `antigravity-cli-bridge/bin/agy-review.sh:517`, `[[ -f "$(aw_settings_file)" ]] && grep -q
  "^AGY_REVIEW_ALLOW_ADDDIR=" …`: a settings file that exists but cannot be read prints grep's own error to standard
  error and is read as "the retired key is not set", so its retired-key notice stays silent. Found by the test audit's
  check (TEST-SUITE-FITS-FIVE-MINUTES, 2026-12-08), outside its brief. Narrow fix: none taken (no story holds the
  wrapper). Direction: the wrapper tells an unreadable settings file from an absent key and names it, and its suite
  gets an unreadable-file cell. Residual exposure, NOT live: only the retired key's notice is
  lost, and the key arms nothing.

- **SHARED-LOCATION-NAMES-ABBREVIATED** — invariant: a name is made of full words (code-rules, Names). Origin:
  `agent-workflow-memory/references/scripts/shared/locations.mjs:5` and on (`CURSOR_DIR`, plus the names re-exported by
  its door `shared/index.mjs`: `CLAUDE_DIR`, `GIT_DIR`, `VSCODE_DIR`, `CODEIUM_DIR`, `WINDSURF_DIR`, `GITHUB_DIR`,
  `AIDER_CONF`, `CONTINUE_DIR`, `AGENTS_DIR`, `HOOKS_DIR`, `SKILLS_DIR`), read by about ninety files of the memory and
  kit trees and the root scripts (`git grep -l` over `*.mjs`). TEST-SUITE S2 edited the file first-level and left
  these names on the maintainer's yes (its plan's Goal and boundary): the rename changes memory's deployed scripts
  and so ships a memory release. `GIT_CONFIG` (`:62`), the same class, was found at the diff review and is left to
  the same story for the same reason. `KIT_LINT_CONFIG` (S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE,
  locations revision 7) keeps the class's `CONFIG` on that approved name until the same story. Narrow fix: none. Direction: one story renames them at the definition, the door and
  every reader, with the kit's mirror, and ships memory and the kit. Residual exposure, NOT live: a name only; no
  behaviour depends on its spelling.
- **STRICT-CONFIGURATION-HELPERS-HAVE-OLD-COPIES** — invariant: a helper has one definition every user takes
  (code-rules, Literals). Origin: TEST-SUITE S2 laid the kit module `agent-workflow-kit/tools/strict-configuration/`
  (the strict decode, the strict parse over `repo-lex.mjs` `parseStrictJson`, the exact-keys check, the clean-path
  check, the tree-suffix strip, the no-follow configuration read) for its two readers; older modules keep their own copies:
  `agent-workflow-kit/tools/stage-render/index.mjs:63` (`assertExactKeys`) and `:171` (a fatal decode),
  `agent-workflow-kit/tools/coverage-declared/config.mjs:87,97` (key checks) and `:129` (a fatal decode),
  `agent-workflow-kit/tools/profile-gaps.mjs:53`, `agent-workflow-kit/tools/fs-read-nofollow.mjs:25` and
  `scripts/sync-mirrors/text.mjs:6` (fatal decodes). Narrow fix: none (old code, untouched by S2). Direction: each
  copy moves to the module when a story edits its file first-level. Residual exposure, NOT live: each copy keeps its
  own contract (their orders and messages differ); a fix made in one is not made in the others.
- **LCOV-COMPOSER-HAS-FOUR-COPIES** — invariant: a helper and its constants have one definition every user takes
  (code-rules, Literals). Origin: TEST-SUITE S2 gave the coverage-check harness one lcov composer with named tags
  (`agent-workflow-kit/tools/coverage-check-harness.test.mjs` `composeLcov` and its four `LCOV_*` constants); older
  suites keep their own: `agent-workflow-kit/tools/coverage-check.test.mjs:37-40,213-216` (its four tag constants and
  `composeLcovRecord`) and `agent-workflow-kit/tools/coverage-declared/checker.test.mjs:91-92` (an `lcovFor` with the
  tags inline); `agent-workflow-kit/tools/coverage-check/block.test.mjs` took the harness's composer in story S1 of
  KIT-WRITES-ONLY-TESTS-THAT-PAY. Narrow fix: none (old code). Direction: each takes the harness's composer when a
  story edits its file first-level. Residual exposure, NOT live: test code only; a change of the lcov form is made
  three times.
- **HOSTILE-GIT-PROOFS-OUTSIDE-THEIR-MODULE** — invariant: a module is a directory holding its tests, next to the code
  they check (project-layout). Origin: TEST-SUITE S7 moved the git fixtures into `scripts/testing/hostile-git/` and
  left their 19 proofs in `agent-workflow-kit/tools/hostile-git-harness.test.mjs`, outside the module:
  `agent-workflow-kit/references/robustness-literals.json` names that file the source of sixteen literals,
  `agent-workflow-kit/tools/robustness-literals.test.mjs:65-73` resolves each source and
  `agent-workflow-kit/tools/robustness-brief.mjs:44` prints it, so the move ships a kit release, and no release's
  final run is lawful on this host until the suite fits (the maintainer's ruling of 2026-12-12). Narrow fix: none (a
  named fact blocks it, the S7 plan's reason). Direction: a story that ships a kit release once the suite fits moves the
  file into `scripts/testing/hostile-git/` and points the sixteen sources at its new path. Residual exposure, NOT live:
  test code only; the proofs run and gate as before, and a reader finds them outside the module.
- **APPROVAL-FIXTURE-SERVES-OTHER-SLICES** — invariant: a module's index is its one door, and a shared layer holds what
  several slices use (project-layout). Origin: `agent-workflow-kit/tools/plan-approval/approved-plan-harness.test.mjs`
  serves 28 suites of other slices (`checker-verdict/fixtures-git-harness`, `handoff-return.integration`,
  `plan-shape-cli`, `session-close-check`, `stage-render/cli` and 23 `worktrees*` suites), each importing it past
  plan-approval's door. TEST-SUITE S7 rewrote it to record in-process through the entry's `main`; on the maintainer's
  yes over its amendment 1, `agent-workflow-kit/tools/plan-approval/cli.test.mjs` keeps its own `cleanEnv` (:51) and
  `invoke` (:84), repeating the helper's `composeCleanEnvironment` and its stream collector. Narrow fix: none: the
  importers are dependents whose old breaks keep their place (project-layout, Old code), and the move needs
  plan-approval's door to export `main`. Direction: the helper moves to `scripts/testing/` once that door exports
  `main`, every importer taking it from there, and `cli.test.mjs` moves onto the helper's environment builder and
  stream collector. Residual exposure, NOT live: test code only; a change of the clean environment is made in two
  places.
- **REPOSITORY-TEMPLATE-BUILD-FLAGS-UNCHECKED** — invariant: each clause of a contract has a case that fails on the
  code that skips it. Origin: `docs/ai/specs/testing/repository-builders.md:59-60` states that the template build
  disables git's init templates (`--template=`) and stages the listed paths literally and by force;
  `scripts/testing/repository-builders/repository-template.mjs:11-12` does both, and no case of
  `repository-template.test.mjs` goes red when either is dropped. Found by the self-review of TEST-SUITE S7's tests
  session (2026-12-13). Narrow fix: none (a minor). Direction: a step of S1's case whose file set holds a name an
  ignore rule or a pathspec wildcard would drop, and a build under an init template holding a file. Residual
  exposure, NOT live: test code only; a dropped flag shows only on a host whose git init templates or ignore rules
  change what a build stages.
- **FIXTURE-SETUP-FAILURE-LEAVES-SCRATCH** — invariant: a fixture whose setup fails removes every scratch directory it
  made before it throws. Origin: `scripts/testing/hostile-git/fixtures.mjs:157` (`makeRedirectedFixture`: the first
  repository stays when the second one's build fails), the submodule fixture and the shim fixtures alike (`makePathFixture`,
  `fixtures.mjs:167`), and the `--only` hook fixture's own setup check. `makeRepository` itself removes its home on a
  failed build or copy (`scripts/testing/hostile-git/repositories.mjs`, hostile-git S2); a fixture that combines two
  resources does not. Found by the diff review of TEST-SUITE S7 (2026-12-13), round 2, a repeat of round 1's class at
  other sites, so routed to subtraction. Proof: the red run of the hook fixture's index-copy check left its home
  behind (removed by hand). Narrow fix: none per site. Direction: one per-process root under which every hostile-git
  repository and shim is made, its removal registered at the first allocation; a check that fails the second
  allocation and proves the process's exit removes the first. Residual exposure, NOT live: until that common cleanup
  exists, a randomly named directory under the temporary root may remain on disk after the process exits, and only
  after a setup that already failed its test; no case reads another case's directory.
- **SHARED-GIT-RUN-TAKES-NO-ENVIRONMENT** — invariant: one checked git run serves every shared test builder.
  Origin: `runGit(root, argumentsList)` of `scripts/testing/repository-builders/git-repositories.mjs` takes no extra
  environment, so `agent-workflow-kit/tools/dispatch.test/repository-tree.test.mjs` (`runRepositoryGit`: a temporary
  index, commit dates) and `scripts/testing/dispatch-workspace/workspace.mjs` (`makeBuildGitRunner`: commit dates and
  no init templates) each spawn and check git again. A run with an extra environment is a revision of the
  repository-builders contract, which names `runGit(root, argumentsList)` (`docs/ai/specs/testing/repository-builders.md:37-39`),
  and the approved plan of S11 of TEST-SUITE-FITS-FIVE-MINUTES allows no spec change but its four rows. Narrow fix:
  none. Direction: a repository-builders revision adds a two-parameter export such as
  `(root, { argumentsList, environment })`, which `runGit` delegates to, and both copies take it. Residual exposure,
  not live: the three runs check the same spawn error and exit; only a later change to one of them can drift.
  The same revision exports the step that writes the fixed identity apart from `git init`: `buildCommittedRepository`
  (`scripts/testing/dispatch-workspace/workspace.mjs`) runs init a second time only to reach it. Residual exposure,
  not live: the repeated init changes no state a suite reads.
- **DISPATCH-BASELINE-TEMPORARY-ROOT-READ-FROM-THE-ENVIRONMENT** — invariant: a test reaches a source's temporary
  root through an injected seam, never through the process environment. Origin: `withTemporaryIndex` of
  `agent-workflow-kit/tools/dispatch-baseline.mjs:50-57` makes its directory under `tmpdir()` and its io offers no
  temporary root, so the case "refuses when a temporary index directory cannot be created" of
  `agent-workflow-kit/tools/dispatch-baseline.test.mjs` sets and restores `process.env.TMPDIR`, under an
  `env-in-entry-files` exception in `docs/ai/kit-lint.json` (S11 of TEST-SUITE-FITS-FIVE-MINUTES changes no source).
  Narrow fix: none. Direction: the io carries a temporary root, the case injects it, and the exception goes.
  Residual exposure, not live: node:test runs one file's cases one at a time, so no other case reads the changed
  variable.
- **TASK-SCOPE-OPEN-SIBLING-REPEATS-THE-WAVE-FOLD** — invariant: a check another case already makes is not made
  twice (code rules, Tests). Origin: `checkOpenSibling` of `agent-workflow-kit/tools/dispatch.test/task-scope.test.mjs`
  (task-thread/S7) and the two-task case of `agent-workflow-kit/tools/dispatch.test/task-wave.test.mjs`
  (task-thread/S8) both open a task pair on one checkpoint, return the first, change the sibling's file, then fold
  both; no checked row of S11 merges them (the S11 tests session's lens). Narrow fix: none. Direction: the next
  first-level edit of either file judges whether S8's case already catches S7's break and removes one under a D6
  proof. Residual exposure, not live: one workspace build of time, no wrong verdict.
- **TASK-BRIEF-STAMP-REFUSALS-CHECKED-TWICE** — invariant: a check another case already makes is not made twice (code
  rules, Tests). Origin: the cases "refuses stamp before checkpoint zero exists" and "refuses stamp on an unborn HEAD
  after mint" of `agent-workflow-kit/tools/task-brief.test.mjs` repeat the `no-checkpoint` and `head` rows of the
  refusal table in `agent-workflow-kit/tools/task-brief.test/refusal-form.test.mjs` (scenario S12); the approved plan of
  S11 of TEST-SUITE-FITS-FIVE-MINUTES names the cases it deletes, and these two are not among them. Narrow fix: none.
  Direction: the next first-level edit of either file removes the two cases under a D6 proof that the table's rows
  catch their breaks. Residual exposure, not live: two workspace builds of time, no wrong verdict.
- **SHARED-SUITE-HELPERS-LIVE-IN-ONE-SLICE** — invariant: what several slices' tests share lives in a shared layer,
  never inside one slice's test folder (project-layout, Modules nest by meaning). Origin: the helpers of
  `agent-workflow-kit/tools/dispatch.test/` (`harness`, `ledger-records`, `repository-tree`, `dispatch-files`,
  `verb-drivers`) are imported by the checkpoint, task-brief, exec-producer, dispatch-store, dispatch-baseline and
  advisor suites, and `agent-workflow-kit/tools/ensure.test/harness.test.mjs` (`ACCESS_DENIED`, `MISSING_PATH_CODE`,
  `RECURSIVE`, `EMPTY_LENGTH`, `makeCodedError`, `denyAccessToPath`, `UNICODE_PATTERN`) is imported by the dispatch,
  checkpoint, task-brief, exec-producer, dispatch-store, dispatch-baseline and advisor suites, and `ACCESS_DENIED` and `makeCodedError`
  by `agent-workflow-kit/tools/worktrees-delegated.test.mjs`. The code they test is flat,
  with no module index, and S11 of TEST-SUITE-FITS-FIVE-MINUTES moves no source. S12 of the same epic adds `runInEnvironment` of
  `agent-workflow-kit/tools/flow-writer.test/harness.test.mjs`, imported by `agent-workflow-kit/tools/stage-render/cli.test.mjs`, and
  two more importers of `dispatch.test/harness`: `agent-workflow-kit/tools/flow-dogfood.integration.test.mjs` and
  `agent-workflow-kit/tools/flow-writer.test/quality-rungs.test.mjs`. Named fact: S12's approved row places that helper there and
  closes the list of exports. Narrow fix: none. Direction: when the flat dispatch, ensure and flow code moves into modules,
  the shared test helpers move with it into a shared test layer. Residual exposure, not live: import paths only, no behaviour.
  Proof: read, not run.
- **DISPATCH-WORKSPACE-SHAPE-KINDS-NOT-EXPORTED** — invariant: a value a module's callers must pass has one definition
  they import. Origin: `scripts/testing/dispatch-workspace/workspace.mjs` keeps the shape kinds (`committed`, `unborn`,
  `ignoring`) private, while its contract `docs/ai/specs/testing/dispatch-workspace.md` fixes the door's surface at
  exactly the names it lists, so `agent-workflow-kit/tools/dispatch.test/harness.test.mjs` (`COMMITTED_KIND`,
  `UNBORN_KIND`, `IGNORING_KIND`) and the door's own suite `scripts/testing/dispatch-workspace/workspace.test.mjs` keep
  consumer copies. Narrow fix: none (S11 of TEST-SUITE-FITS-FIVE-MINUTES allows no further spec revision). Direction: a
  revision of the dispatch-workspace contract exports the kinds through the door and both copies import them. Residual
  exposure, not live: a renamed kind fails the builder by name at its first use (`no dispatch workspace shape of kind`).
- **SESSION-RULES-S14-NAMES-A-DELETED-RATIO-CHECK** — invariant: a scenario line states only what its test checks.
  Origin: `docs/ai/specs/kit/tier/session-rules/index.md`, S14 ends with "and the procedures ratio holds", while the
  ratio case left the procedures suite as a size no contract states. Narrow fix: the clause leaves S14 at the
  contract's next revision. Proof: a read of the line. Residual exposure, NOT live: no reader acts on it.
- **PLAN-AUTHORING-ROSTER-LINES-DIFFER-FROM-THE-ROSTER-CONTRACT** — invariant: the contract and the render state the
  same lines. Origin: `docs/ai/specs/kit/review-roster/renders.md` states the emission and divergence lines of a
  lens-only plan-authoring roster otherwise than `agent-workflow-kit/tools/procedures/review/review-loop.mjs` prints
  them; the suite asserts that roster's heading and ask alone. Narrow fix: the contract's next revision decides which
  text stands, then the case compares the block whole. Proof: that case. Residual exposure, NOT live: plan-authoring's
  lines are the ones every other recipe prints.
- **DIFF-REVIEW-BLOCK-IS-HEADED-BY-THE-SPEC-REVIEW** — invariant: a pointer leads to the text that governs what stands
  under it. Origin: `agent-workflow-kit/tools/procedures/review/review-loop.mjs`, `REVIEW_LOOP_HEADER` opens the
  plan-execution block with "procedures.md Fold + loop", which is plan-authoring step 5 with its two rounds. Narrow
  fix: plan-execution's heading names its own step 5, with the eleventh difference of spec kit/procedures S12 and the
  suites' expected heading. Proof: the plan-execution cases of `procedures/parity.test.mjs`. Residual exposure, NOT
  live: the lines under the heading and the printed step 5 state the diff review's own end.
- **VETO-RECOVERY-NAMES-THE-FOLD-ALONE** — invariant: a tool's refusal names every route that works. Origin:
  `agent-workflow-kit/tools/review-state-judge.mjs:138` answers a recognized negative with "fold and re-review", while
  plan-execution step 5 also has a settled or withdrawn finding asked again on the same tree. Narrow fix: "settle it as
  plan-execution step 5 states, then a fresh grounded run", with the pinned words of `review-state.test.mjs`. Proof:
  that suite. Residual exposure, NOT live: the gate takes a fresh ship on the same tree either way.
- **LENS-THEME-SUBTRACTION-TRIGGER-KEEPS-ITS-OLD-NAME** — invariant: one trigger has one wording. Origin:
  `agent-workflow-engine/references/rules/lens.md:21` says the subtraction rule "fires on a repeat finding", while the
  Finding scope bullet above it now says a second finding on one fix. Narrow fix: the bullet's words, with spec
  project-rules, part themes, and the template's digest. Proof: the lens theme suite. Residual exposure, NOT live: the
  bullet names its own rule as the one above.
- **TREE-SNAPSHOT-HAS-MANY-COPIES** — invariant: no duplicated logic; a test that proves a folder unchanged takes one
  snapshot definition. Origin: `scripts/testing/tree-snapshot/` (kit 28.7.0) holds one line per entry with its path,
  type and a digest of its content or link target, and the suites of `agent-workflow-kit/tools/cheap-agents.test/` and
  `agent-workflow-kit/tools/project-rules/` take it, while others keep a walker of their own, among them
  `agent-workflow-kit/test/tier-walk-harness.test.mjs:34`, `agent-workflow-kit/tools/core-seeds/harness.test.mjs:102`,
  `agent-workflow-kit/tools/script-gate/project-harness.test.mjs:39`,
  `agent-workflow-kit/tools/kit-lint-adopt/project-harness.test.mjs:315`,
  `agent-workflow-kit/tools/epic-shape.test/cli.test.mjs:58` and, for the work tree alone,
  `agent-workflow-kit/tools/tier-guide.test.mjs:100`. Named facts: the first five are other stories' rewrites; the last was
  rewritten by TEST-SUITE S12, takes the shared snapshot for `.git` and keeps its walker for the work tree, since that one also
  records mode, size and modification time and marks an unreadable file, while `snapshotTree` throws on the two cells that
  hold a mode-000 file. Narrow fix: none. Direction: each suite takes the helper when it is
  rewritten whole. Residual exposure, NOT live: a copy that records fewer facts sees fewer changes, in its suite alone.
- **SIZE-ROUTE-ADMITS-ONE-REASON-FORM-OF-THREE** — invariant: the size route admits every reason form of the lens theme.
  Origin: `agent-workflow-engine/references/planning.md:178` lets only a named fact that blocks the fix take a recorded
  raise, while a repair may not split a file and its layout rests on the user's yes. Narrow fix: the line points to the
  lens theme's reason forms; spec kit/plan-review-loop S47 pins it, so it is a contract change. Proof: the S47 row of
  `planning.test.mjs`. Residual exposure, NOT live: the lens theme already admits the user's decision.
- **ADOPTED-PLAN-CANNOT-TAKE-ITS-OWN-AMENDMENT** — invariant: a plan may take the edits the canon tells its session to write.
  Origin: `agent-workflow-kit/tools/flow-writer.mjs:400` resolves an armed flow's plan by the bytes adoption bound, and
  `agent-workflow-kit/tools/flow-adoption-mint.mjs:59` refuses to adopt an edited plan again, while `planning.md` has a code
  session write `amendments:` entries and a repair write a file found late. Narrow fix: none, it needs a decision of the flow
  contract. Direction: adoption binds the approved part alone, or a record moves the bound bytes. Proof: a round opened after an
  amendment entry. Residual exposure: live on an armed flow only, for every plan; `round-open` refuses there by name.
- **SPEC-REVIEW-CLOSE-WORDS-OF-THREE-CONTRACTS** — invariant: a contract's sentence says which review it speaks of.
  Origin: the final re-read of the spec review, 2026-12-24; its other two sentences were corrected with kit 28.14.0.
  `docs/ai/specs/kit/plan-review-loop/index.md:69`, S18, "after the last round" does not say it is the spec review's,
  though the scenario covers plan-execution too. Narrow fix, with the next revision of that contract: "one fold ask per
  member per round in both review steps, with one per raising member per proposed set of folds after the last round of the
  spec review". Proof: a read of the line. Residual exposure, NOT live: `procedures.md` states it as meant.
- **AGENT-MODULES-HOLD-SEVERAL-CONCERNS-AND-REFUSED-NAMES** — invariant: a file holds one concern inside a module folder, and a name is
  made of full words and says its act (code rules, Names and Modules; project-layout). Origin: the plan of kit 28.10.0 left undone, on the maintainer's yes of
  2026-12-25: `agent-workflow-kit/tools/cheap-agents-read.mjs`, `cheap-agents.mjs`, `review-roster.mjs` and `vehicle-settings.mjs` stay flat in
  `tools/`; the read core and the suites `cheap-agents.test.mjs`, `cheap-agents-review-lens.test.mjs`, `review-roster.test.mjs` and
  `cheap-agents-executor.test.mjs` (its second one is the wording of the bundled body, flat in `tools/` too, left on the yes of 2026-12-27) hold several
  concerns; exported names such as `executorTemplate`, `lensMembersOf`, `readFsDeps`, `CHEAP_AGENTS_CONFIG`, `CHEAP_AGENTS_VEHICLES`, `rel` and `deps` stay.
  `cheap-agents-executor.test.mjs` also imports `tools/cheap-agents.test/harness.test.mjs` past an index, until the split gives that folder one.
  Narrow fix: none. Direction: one split session that makes the module folders and rewrites every importer. Residual exposure, not live: names and
  places alone, no behaviour. Proof: read.
- **UNREADABLE-STAMP-READS-AS-NO-STAMP** — invariant: an error names what failed and on which input. Origin: `readStamp` of
  `agent-workflow-kit/tools/cheap-agents-read.mjs:160` answers no stamp for a stamp file it cannot read; left undone by the same plan, on the same yes, since
  naming it changes what the advisor prints. Narrow fix: the preview and the stop name the read error, with the contract sentence that states it. Residual exposure, not
  live: the preview says no stamp was found and the apply writes nothing. Proof: read, not run.
- **CHEAP-WORDS-STAY-WHERE-THE-MODEL-IS-A-SETTING** — invariant: a printed text is true for every value of the setting it describes. Origin: the same plan, on the same
  yes: the `agents` offer (`agent-workflow-kit/tools/recommendations.mjs:398`), both help entries of `agent-workflow-kit/tools/commands.mjs:148,379` and
  `agent-workflow-kit/tools/procedures/session/cost-lanes.mjs:4` call the three agents of mechanical work cheap or small. Narrow fix: "by default" in each of the four.
  Residual exposure: live only for a user who sets a costly model or a higher effort; the agents report prints the real values. Proof: read.
- **AUTHOR-DISPATCH-LINE-SAYS-LOADED-AT-SESSION-START** — invariant: a text states the host's behaviour as it is. Origin: the same plan, on the same yes:
  `agent-workflow-kit/tools/carriers.mjs:156`, `agent-workflow-kit/references/modes/procedures.md:51` and
  `agent-workflow-engine/references/orchestration.md:104` say agent files load at session start, while Claude Code picks a written file up within seconds. Narrow fix:
  the words of `references/modes/agents.md` on when a file acts, in all three. Residual exposure, not live: the line errs to the safe side, the
  slice is carried solo. Proof: read.
- **BARE-LENS-SENTENCE-NAMES-NO-MOMENT** — invariant: a contract sentence on a setting says or points to when it acts. Origin: codex, the tenth
  re-read: the Vocabulary bullet of `docs/ai/specs/kit/review-roster/index.md` says the bare `review-lens` "runs the vehicle settings' lens posture"
  with no word on when a change acts. Narrow fix: a pointer to the bullet of `docs/ai/specs/kit/vehicle-settings.md` that says when a change takes
  effect. Residual exposure, not live: the same sentence names the writer as the way the setting reaches the file. Proof: read, not run.
- **AGENT-WRITERS-HOLD-THE-STAMP-AND-FOLDER-CHECKS-FOUR-TIMES** — invariant: one helper or constant has one definition. Origin: the self-review lens:
  `EXPECTED_WORKFLOW_VERSION`, `readStamp` and `assertDirSafe` of `agent-workflow-kit/tools/cheap-agents-read.mjs` stand again in
  `velocity-profile.mjs`, `gate-hook.mjs` and `family-registry.mjs`, and `describeFailure` in `procedures/failures.mjs`. Reason it stays: those files
  are in no row of the plan, and the read core may import no module that writes. Narrow fix: a leaf module every one of them imports. Residual
  exposure, not live: `transition/lineage-move.test.mjs:44-45` pins both version copies. Proof: read, not run.
- **VEHICLE-SECTION-NAMES-STAND-IN-TWO-MODULES** — invariant: one constant has one definition. Origin: the code session and the diff review: the four section
  names and `TEXT_ENCODING` are constants of `vehicle-settings.mjs` and of `cheap-agents-read.mjs`; `review-roster.mjs` names the three review recipes that
  `SLOT_RECIPES.review` of `carriers.mjs` holds as array values. Reason they stay: the approved plan fixes the export list of the first module and its suite
  pins it; `carriers.mjs` has no name to import and is outside the plan. Narrow fix: export the names and widen the pinned list; name the recipes in
  `carriers.mjs`. Residual exposure, not live: carriers S31 goes red when a section name
  drifts; `carriers.test.mjs` pins the recipe values and `review-roster.test.mjs` what each expands to, so a drift of the recipes is red too; `TEXT_ENCODING` has no such case. Proof: read, not run.
- **LENS-TEMPLATE-EXPORTS-SERVE-TESTS-ALONE** — invariant: a module exports only what is used outside it. Origin: the self-review lens:
  `reviewLensTemplate` and `readReviewLensPosture` have one importer, `cheap-agents-review-lens.test.mjs`; `AUTHOR_VEHICLE_REL` and `REVIEW_LENS_VEHICLE_REL`
  have test importers alone. Reason they stay: a code session changes no test, and `procedures/harness.test.mjs` is outside the plan. Narrow fix: the suites
  read the lens through the writer and write the two paths out, then the four go. Proof: search.
- **AGENT-BODY-READ-FAILS-WITHOUT-NAMING-ITS-FILE** — invariant: an error names what failed and on which input. Origin: the diff review:
  `readTemplates` and `planTemplate` of `agent-workflow-kit/tools/cheap-agents-read.mjs` hand on the raw read error, and `EISDIR` or `EIO` carries no path; older than
  kit 28.10.0. Input: a kit install where `references/agents/author.md` is a directory. Narrow fix: both reads name their file, as `listBundleEntries` does.
  Residual exposure, not live: the run stops before any write. Proof: read, not run.
- **A-FOLDER-SWAPPED-DURING-A-RUN-IS-CAUGHT-LATE** — invariant: a kit writer makes no folder through a link. Origin: the diff review:
  `writePlan` of `agent-workflow-kit/tools/cheap-agents.mjs` makes `.claude/agents` with a recursive `mkdir`; a root or a `.claude` swapped for a link after the second root check
  leaves an empty folder behind the link before the file write refuses; a swap during the stamp read gives a preview of the tree behind it, and an error of
  `orchestration.json` behind the link is named before the link. Older than kit 28.10.0. Narrow fix: one contained folder-making helper beside `writeContainedFileAtomic` for
  every kit writer. Residual exposure, not live: it needs a swap within one run. The file write itself refuses a link at the root, except where the root was spelled with a
  trailing `/` or `/.`, since the write takes the spelling as given: the same fix hands it the resolved root. The preview and
  the order of the config read need a root check of their own on those paths. Proof: read, not run.
- **A-YAML-WORD-AS-A-MODEL-LOSES-ITS-STRING** — invariant: a value the settings file accepts reaches the agent file as the same string. Origin: the diff review:
  `deriveLensTemplate` of `agent-workflow-kit/tools/review-roster-resolve.mjs` writes `model: null` for the accepted token `null`, which YAML reads as no value; older than
  kit 28.10.0. Narrow fix: quote a model or effort YAML would read as another type, the default bodies' bytes kept. Residual exposure, not live: no model
  and no effort of the host is such a word. Proof: read, not run.
- **TWO-VEHICLE-PROMPTS-CHECKED-FOR-NEVER-COMMIT** — invariant: each clause of a scenario has a case that goes red without it. Origin:
  `docs/ai/specs/kit/carriers/index.md:91` (S8) says each prompt carries never-commit, and `agent-workflow-kit/tools/cheap-agents.test.mjs` checks the author's and the
  executor's alone; older than kit 28.10.0. Narrow fix: S8 names the two vehicles that can write, since the others hold no shell and no write tool. Residual exposure, not
  live: a read-only vehicle cannot commit. Proof: read, not run.
- **OFFER-TO-MOVE-THE-TESTS-GATE-LIVES-ONLY-IN-THE-GATES-MODE** — invariant: an agent that follows the printed review steps alone meets every offer the kit makes about
  the final run. Origin: the diff review of kit 28.11.0 (codex): `agent-workflow-kit/references/modes/gates.md` tells the agent it may offer to move the tests gate after the
  checks; `agent-workflow-kit/tools/procedures/review/review-loop.mjs` names the final run and not the offer. No contract is broken: `kit/run-gates` names the homes of the rule and this file is none.
  Narrow fix: none. Direction: a pointer in the printed step, by a revision of the contract that pins its lines. Residual exposure, not live: where the tests gate stands
  first, the run goes on as before 28.11.0. Proof: read, not run.
- **MARKED-GATE-COMMENT-SPEAKS-OF-EVERY-RUN** — invariant: a comment is true of the tree. Origin: the code session of kit 28.11.0: `agent-workflow-kit/tools/coverage-producer.mjs:125`
  and its twin `agent-workflow-memory/references/scripts/gates/migrate-gates.mjs:171` (mirrored in the kit) say a mark is "about the DECLARATION, never the run", while since
  28.11.0 the final run also reads the mark to hold a gate back. Narrow fix: the sentence says the mark is no proof that an lcov was written. Residual exposure, not live:
  no reader acts on a comment. Proof: read.
- **FINAL-RECORD-REFUSAL-NAMES-ONE-CAUSE-OF-A-NULL-CODE** — invariant: a refusal names every state its field admits. Origin: the code session of kit 28.11.0:
  `agent-workflow-kit/tools/core-evidence-store-read.mjs:87` says "null on a spawn failure"; a gate ended by a signal and a gate that was held back have a null code too.
  Narrow fix: the text says "null where the gate gave no exit code". Residual exposure, not live: the check itself admits all three. Proof: read.
- **LINT-INVENTORY-CASE-READS-ABOVE-ITS-FIXTURE** — invariant: a test depends on nothing outside its fixture. Origin: the first final run of kit 28.11.0: the case "answers empty git
  inventories without a repository" of `agent-workflow-memory/references/scripts/kit-lint/rules-table.test.mjs:189` is red when an empty `.git` stands above the temp
  folder (`/tmp/.git`). Narrow fix: the fixture bounds git's upward search at its own root. Residual exposure, not live: a false red of a test run, never a false green.
  Proof: reproduced with an empty `.git` above a private temp folder; green twice without it.
- **ENDED-TEST-RUN-LEAVES-ITS-COVERAGE-FOLDER** — invariant: a run the kit ends leaves nothing behind. Origin: the same final run: the hang guard ended `unit-tests` and Node's raw
  coverage folder (`node-coverage-*`, 1.1 GB) stayed in `/tmp`. Narrow fix: none. Direction: the runner gives the run a temp folder of its own and
  removes it at every end. Residual exposure, declared: disk, and memory where `/tmp` is held in memory, until the folder is removed by hand. Proof: seen
  after two ended runs of 2026-12-25.
- **S1-EXISTING-MESSAGES-ARE-A-PIN** — invariant: a plan names each test's kind of proof. Origin: the lens, the same re-read: the exact messages for `codex-review:opus:high` and
  `review-lens:opus` pass on the code as it was (`agent-workflow-kit/tools/review-roster.mjs:46,48`). Narrow fix: the tests are named a characterization pin that catches the
  file-name explanation put on another refusal. Residual exposure, not live: the messages are checked. Proof: read, not run.
- **VALIDATE-VEHICLES-EMPTY-BODY-WORDS-ARE-COMPARED-WITH-THEMSELVES** — invariant: an expected value is written out in the tests, never returned by the checked module.
  Origin: codex, the last re-check of kit 28.10.0: `agent-workflow-kit/tools/vehicle-settings.test.mjs:261` compares `validateVehicles(body)` with the reason `readVehicles`
  returned, so a refusal of `{}` that says "unknown key" in place of "required key is missing" passes. Narrow fix: the row of `{}` carries the whole written reason.
  Residual exposure, not live: only the words of a refusal. Proof: read, not run.
- **FLOW-RECORD-HELPERS-STAND-IN-TWO-SUITES** — invariant: no duplicated logic; a fixture has one definition every user takes. Origin: TEST-SUITE S12:
  `agent-workflow-kit/tools/flow-writer.test.mjs:522,713-724` keeps its own manifest, receipt and last-round helpers beside those of
  `agent-workflow-kit/tools/flow-writer.test/harness.test.mjs`. Named fact: no row of that story edits the file, the largest suite of the area. Narrow fix: none. Direction: the
  suite takes the harness when it is rewritten whole. Residual exposure, not live: test code only; a change of the wire form is made in two places. The
  small constants `COUNCIL`, `GIT_OPTIONS`, `CONFIGURATION_FILE`, `DEBT_FILE`, `ADOPTION`, the tracked file `app.txt` and the text of an empty debt
  queue stand in the quality-rungs and the dogfood suites for the same fact: the approved row closes the harness's exports.
  Proof: read, not run.
- **GIT-SHIM-WRITER-STANDS-IN-THREE-PLACES** — invariant: no duplicated logic; a helper has one definition every user takes. Origin: TEST-SUITE S12:
  `agent-workflow-kit/tools/stage-write-guard/hook.test.mjs:181-186` and `agent-workflow-kit/tools/stage-render/cli.test.mjs:109,397-398`
  write their stand-in git beside `scripts/testing/hostile-git/shims.mjs:32-36`, whose door exports no writer and whose writer fixes the mode one case must change. Named fact: no approved row of that story edits `scripts/testing/hostile-git/`. Narrow fix: export the
  writer with a mode and take it. Residual exposure, not live: test code only. Proof: read, not run.
- **START-PROMPT-SENTENCE-STANDS-IN-TWO-SUITES** — invariant: what a contract states is written out once for its module's tests. Origin: TEST-SUITE S12: the sentence
  "To start: run …" stands at `agent-workflow-kit/tools/stage-render/index.test.mjs:290` and at `agent-workflow-kit/tools/stage-render/cli.test.mjs:237`. Named fact: no row of
  that story edits the first file. Narrow fix: none. Direction: one fixture of the module holds the sentence when `index.test.mjs` is rewritten. Residual exposure, not live:
  a change of the sentence turns both suites red. Proof: read, not run.
- **TIER-GUIDE-SECOND-POINTER-SEEN-ONLY-IN-ONE-SPELLING** — invariant: a check of one printed pointer sees every second one. Origin: codex and agy, the last re-check of
  TEST-SUITE S12: `agent-workflow-kit/tools/tier-guide.test.mjs:185` finds a pointer by the first two words of a line, so a second one with its path in double quotes, or in
  the middle of a line, passes. Narrow fix: count the lines that hold the tool's file name after `node`. Residual exposure, not live: the guide prints one. Proof: read, not run.
- **SUITES-PUT-ANOTHER-OBJECT-IN-PLACE-OF-THE-PROCESS-ENVIRONMENT** — invariant: a variable a case sets reaches every child the case starts. Origin: a red CI job of TEST-SUITE
  S12 on Node 24.24.0, `agent-workflow-kit/tools/flow-writer.test/harness.test.mjs:88`: a child started with no `env` gets the process's own variables, never those of an object put
  in place of `process.env`. That helper replaces them in place since. The object is still put in place at `agent-workflow-kit/tools/coverage-check-harness.test.mjs:60`,
  `agent-workflow-kit/tools/coverage-declared/checker.test.mjs:74`, `agent-workflow-kit/tools/coverage-declared/judge.test.mjs:58`, `agent-workflow-kit/tools/coverage-declared/final-run.test.mjs:43`,
  `agent-workflow-kit/tools/git-hooks.test.mjs:90`, `agent-workflow-kit/tools/init-project.test/batch.test.mjs:64`, `scripts/release/bridge-baseline.test.mjs:83` and
  `agent-workflow-kit/tools/plan-approval/approved-plan-harness.test.mjs:98`; `agent-workflow-kit/tools/apply-danger-check.test.mjs:1432` holds an in-place helper of its own. Narrow fix: one
  shared helper that replaces in place. Residual exposure, not live: the suites that put it in place then passed in that CI job, and the cases AD-286 (kit 28.26.0) adds on the harness's
  helper pass under coverage here. Proof: read, not run.
- **ADVISOR-COVERAGE-READS-A-KEY-AS-SOURCE-TEXT** — invariant: a constant has one definition; a test asserts an outcome, never the text of the code. Origin: the self-review of
  the agent model report (kit 28.12.0): `agent-workflow-kit/test/advisor-coverage.test.mjs:169` looks for the text `add('<key>'` in the advisor's source, so each hook probe
  of `agent-workflow-kit/tools/recommendations.mjs` (`probeStageGuard`, `probeAgentModel`, `probeMemoryNote`) writes its key twice, once in its descriptor and once in that call. Narrow fix: none, that guard blocks it; the wider fix is a guard that
  runs the probes and reads the keys they emit. Residual exposure, not live: a key mistyped in one of the two places turns the offer cells red. Proof: read, not run.
- **HOOK-WRITER-WRITES-THROUGH-A-HARD-LINK** — invariant: a kit writer changes only the files its report names. Origin: the spec review of
  the agent model report (kit 28.12.0): the kit's hook writers write a differing hook file and `.claude/settings.json` in place
  (`agent-workflow-kit/tools/hook-writer/index.mjs`, `agent-workflow-kit/tools/gate-hook.mjs`), so where the user made one of them a hard link of
  another file, `.claude/settings.local.json` included, that file changes too. Narrow fix: none; the limit is stated in `docs/ai/specs/kit/hook-writer.md`.
  Direction: a file with more than one link is refused by name, or replaced through a new file. Residual exposure, not live: it takes a hard link
  the user made by hand. Proof: read, not run.
- **SETTINGS-WRITERS-ROUND-A-LONG-NUMBER** — invariant: a kit write keeps every foreign value of a settings file. Origin: codex, the diff review of the agent
  model report (kit 28.12.0): every settings writer turns the text into values with `JSON.parse` and back with `JSON.stringify`, so a foreign
  `9007199254740993` comes back as `9007199254740992`. Narrow fix: none here, the way of all the writers is old; a number that does not survive the round trip
  is refused by name before any write. Residual exposure, not live: Claude Code's settings hold no such number. Proof: read, not run.
- **THREE-KIT-HOOKS-RESOLVE-PATHS-AT-IMPORT** — invariant: a hook file has no import effect. Origin: the lens, the diff review of the agent model report (kit 28.12.0); two hooks are left since kit
  28.13.0, where the stage write guard took the form below: `agent-workflow-kit/references/hooks/gate-approve.mjs` and `agent-workflow-kit/references/hooks/state-block-guard.mjs` call `realpathSync` at import, and run when their own path is the first argument of a `node --eval`
  that imports them. Narrow fix shipped: the agent model report, the stage write guard and the memory note check run by `import.meta.main`, and by the entry path where Node has no such field. Direction: the two take the same form. Residual exposure, not live:
  nothing imports them that way. Proof: the import case of `agent-workflow-kit/tools/agent-model-report/hook.test.mjs`, red on the old form.
- **AGENT-MODEL-SETTING-FOLLOWS-A-LATE-LINK-WHERE-NO-FLAG-REFUSES-IT** — invariant: the agent model report never reads its setting through a link. Origin: codex, the same
  review: `agent-workflow-kit/references/hooks/agent-model-report.mjs`, `openNoLink`: on a platform with no `O_NOFOLLOW` (Windows) a link put in place of
  `docs/ai/vehicles.json` between the look and the open is followed. Narrow fix shipped: the look refuses a link everywhere, the open refuses one where the
  platform can. Direction: the contract's next revision names the limit. Residual exposure, not live: the outcome is one more line for the user. Proof: read, not run.
- **STAGE-RENDER-ZONE-CASE-CANNOT-SEE-A-LOST-ZONE-ON-A-UTC-HOST** — invariant: an expected value does not move with the fault. Origin: codex, the diff review of TEST-SUITE S12: `agent-workflow-kit/tools/stage-render/cli.test.mjs:160` reads local noon in the zone in force, so with the case's `TZ` lost on a UTC host both the clock and the date are UTC and the case passes. Narrow fix: that case fixes the instant `2027-03-03T22:00:00Z`. Residual exposure, not live: the zone reaches the case. Proof: read, not run.
- **STAGE-RENDER-ROWS-HAND-THE-OVERRIDES-TWICE** — invariant: a case tells the operand from the process environment. Origin: the lens, the same review: `agent-workflow-kit/tools/stage-render/cli.test.mjs:158-163` gives a row's variables to `main`'s `env` and to the process, so a `main` that ignored its `env` would pass. Narrow fix: only the shared variables and the zone reach the process. Residual exposure, not live: the entry passes no `env`. Proof: read, not run.
- **AGENT-MODEL-IMPORT-CASE-CANNOT-SEE-A-BARE-BUILT-IN** — invariant: S8 of `docs/ai/specs/kit/agent-model-report/index.md`, the hook imports only `node:` modules. Origin: codex, the diff review of the agent model report (kit 28.12.0): `agent-workflow-kit/tools/agent-model-report/hook.test.mjs`, the S8 import case, passes for `fs` written without its prefix and for a package that resolves from an empty folder. Narrow fix: the case also reads the hook's import lines and compares their list. Residual exposure, not live: every import of the hook has the prefix. Proof: read, not run.
- **DANGER-CHECK-SECOND-COPY-CASE-LEAVES-THE-ENTRIES-UNREAD** — invariant: a refused list change is printed as no entry. Origin: agy, the diff review of the agent model report (kit 28.12.0): the case "over a wired hook refuse any change of the … list
  in either settings file" (`agent-workflow-kit/tools/apply-danger-check.test.mjs:2221`) compares `refused` alone, so a refused second copy printed as an entry, against the contract's
  "a list changes by the presence of equal entries", would pass it. Narrow fix: the case compares `{ entries: [], refused }`. Residual exposure, not live: the code prints no such entry. Proof: read, not run.
- **KIT-ITEM-APPLY-CAN-WIRE-A-HOOK-UNWIRED-AFTER-ITS-CHECK** — invariant: a kit item, written with no question, writes the hook file alone. Origin: the spec review of the memory note check
  (kit 28.13.0): an item such as `memory-note.not-current` is checked while the hook is wired, and its apply is the hook writer's own `--apply`
  (`agent-workflow-kit/tools/hook-writer/index.mjs`, `planHookWrites`), so where the user takes the entry out of the settings between the check and the write, the write adds it again. Every kit hook has that window.
  Narrow fix: none here, the way of all five hooks. Direction: a file-only form of the writer that refuses an unwired hook. Residual exposure, not live: it takes an edit by hand inside the
  seconds between the two. Proof: read, not run.
- **LOCAL-SETTINGS-READER-OPENS-WHAT-IS-NO-REGULAR-FILE** — invariant: a kit reader opens regular files alone and follows no link. Origin: the same review: `readSettingsFile` of
  `agent-workflow-kit/tools/velocity-profile.mjs` reads `.claude/settings.local.json` through a link to any node, a named pipe included, for the hook writers and the advisor. Narrow fix: none here, one old
  reader with many callers; uninstall reads neither settings file that way. Direction: the reader looks first and names a node it does not open. Residual exposure, not live: it takes a link or a pipe
  the user put there by hand. Proof: read, not run.
- **HOOK-MODULE-SUITES-REPEAT-THE-SAME-BLOCKS** — invariant: no duplicated logic; a helper has one definition every user takes. Origin: the self-review of the memory note check's tests (kit 28.13.0):
  the suites of `agent-workflow-kit/tools/memory-note-check/`, `agent-workflow-kit/tools/agent-model-report/` and `agent-workflow-kit/tools/stage-write-guard/` each hold the flags and exit codes of the writer's command (`index.test.mjs`); the first two
  repeat the lone import of the hook file (`hook.test.mjs`, their scenarios S10 and S8), `readProjectText` and `makeLinkedProject` (`index.test.mjs:88` and `:87`), and the first and the third the scan of the hook's imports. Narrow fix: none, by a named fact: their one home is `scripts/testing/repository-builders/`, whose contract
  lists the door's exports exactly, so a new export needs a revision of that contract. Residual exposure, not live: test code alone. Proof: read, not run.
- **GATE-HOOK-HAND-LINE-IS-COMPARED-BY-WORDS** — invariant: a check compares the whole expected value. Origin: codex, the diff review of the memory note check (kit 28.13.0): `assertGateHookKept` of
  `agent-workflow-kit/tools/uninstall.test.mjs` looks in the gate hook's hand line for the settings files' names, a word for the commands and the call to run uninstall again, so a line that lost the condition of that second run, or
  the step that looks at an unread file, passes. Narrow fix: the test composes the whole line per state and compares it. A finding on how strict a test is; not live. Proof: read, not run.
- **MEMORY-NOTE-SUITE-LAYS-NO-PIPE-AT-THE-NOTE** — invariant: the memory note check waits for nothing (docs/ai/specs/kit/memory-note-check/judgement.md). Origin: agy, the same review: no case of
  `agent-workflow-kit/tools/memory-note-check/hook.test.mjs` has a named pipe at the note's path, so an open without `O_NONBLOCK` would pass the suite and hang on one. Narrow fix: a row with a pipe laid by `mkfifo`, run in a
  child process with a time limit, since a hang inside the suite would stop it. Residual exposure, not live: the open has the flag. Proof: read, not run.
- **STAGE-GUARD-SUITE-GIVES-GIT-NO-LINKED-ANSWER** — invariant: git's two answers are compared at their real path (docs/ai/specs/kit/stage-write-guard.md). Origin: codex, the same review, round 3: no case of
  `agent-workflow-kit/tools/stage-write-guard/hook.test.mjs` has git answer a root or a git directory through a link whose text goes up through another link, so the plain `realpathSync` in `readGitAnswer` would pass the suite. Narrow fix:
  two rows with `writeGitShim`, one per answer. Residual exposure, not live: the code makes the native call, and git itself answers resolved paths. Proof: read, not run.
- **STAGE-GUARD-UNDECODABLE-NAME-CASE-NEEDS-A-FILE-SYSTEM-THAT-TAKES-IT** — invariant: a case fails only for the break it names. Origin: codex, round 6: `agent-workflow-kit/tools/stage-write-guard/hook.test.mjs:486`,
  `mkdirSync` of a folder name holding byte 0xff fails before the guard is called on a file system that takes UTF-8 names only (macOS). Direction: skip the case with its reason when the file system refuses that name, and
  throw any other error on. Exposure: a red test on such a host, never a wrong decision of the guard; CI and this host run Linux.
- **STAGE-CLOSE-SHOWS-A-START-PROMPT-INSIDE-ONE-SESSION** — invariant: a stage whose next one runs in the same session shows no start prompt. Origin: the review lens, round 2: the close of `agent-workflow-kit/tools/stage-render/index.mjs:322`
  is printed for every stage, and kit 28.14.0 adds the exception to the `doNot` of `tests` and `code` alone; `spec-and-plan` before `waiting-on-approval`, `waiting-on-approval` in a repair or back to
  `spec-and-plan`, and `split-modules` before `split-edits` keep the old close. Direction: one conditional sentence in the renderer's close in place of the two `doNot` entries. Exposure: a start by hand the user need not make, as today.
- **RULES-TEXTS-PLACE-THE-CODE-SELF-REVIEW-READ-IN-CODE** — invariant: a text that names the self-review's whole read says where it is made. Origin: the review lens, closing re-read: the last bullet of the lens theme
  (`agent-workflow-engine/references/rules/lens.md`, "and so does the self-review at the end of the tests and the code sessions") and `agent-workflow-kit/tools/procedures/review/rules-brief.mjs:7` say the read stands at the end of
  `code`, while plan-execution step 4 has it made in `diff-review` where both share a session. Direction: after "code sessions" in each, ", the second's made where plan-execution step 4 states". Exposure: the read made twice, never missed.
- **WORKTREE-PROMPT-NAMES-ANOTHER-HOME-OF-THE-SESSION-RECORD** — invariant: every text names one home of the session record. Origin: the review lens, the self-review of the code stage of kit 28.14.0, 2026-12-27:
  `agent-workflow-kit/tools/worktree-prompt.mjs:184-187` has "the session records" of a linked work tree go into its handoff file, while the Story sessions rule keeps the record at `docs/plans/<plan stem>-record-handoff.md` and has it copied
  to the work tree the story goes on in. Narrow fix: the prompt sends a digest to the handoff file and names the rule for the record and its copies, `references/modes/dispatch.md:38`, `references/modes/worktrees.md:274-276` and
  `tools/worktree-handoff-return.mjs:302` checked with it. Residual exposure: a story that changes its work tree between two stages may look for its record in the wrong file; then the rule has its facts shown again or the work stops. Proof: read, not run.
- **RULES-TEMPLATE-ASKS-AT-EACH-PHASE** — invariant: no shipped text asks for a start or a yes the story flow does not have. Origin: the same read: `agent-workflow-kit/references/templates/agent_rules.md:65,73` and
  `agent-workflow-memory/references/templates/agent_rules.md:67,75` tell a project to split a change that touches test and source files into sessions and to get a yes before the next phase. Narrow fix: line 65 points to the Story sessions rule, and
  line 73 asks before the commit alone; both templates are twins, so it takes a memory release and an answer for the files already deployed. Residual exposure: an agent may stop between two stages of the second session for a needless yes. Proof: read, not run.
- **TASK-TEMPLATE-LACKS-THE-WORDS-ON-A-WRONG-TEST** — invariant: every code prompt says a test found wrong is returned and that writers send each other no message (`planning.md`, *The task*). Origin: the same read:
  `agent-workflow-kit/references/authoring/TASK_TEMPLATE.md:14-18` holds neither, and a bridge has no agent body that says it. Narrow fix: both sentences for a code row, with the revision of the tier-templates contract that holds the closed list of
  keys. Residual exposure, not live: *The task* gives the orchestrator both to write into the prompt. Proof: read, not run.
- **REVIEW-BRIEF-DIFF-HIDES-A-TEST-UNDER-A-NO-DIFF-ATTRIBUTE** — invariant: the brief of a diff review holds the text of every changed test. Origin: codex, the diff review of kit 28.14.0, 2026-12-27: `agent-workflow-engine/references/procedures.md:271`
  names `git diff --cached --no-renames <base> -- <those paths>`; where a project's `.gitattributes` sets `-diff` on its tests, the file is not empty yet holds "Binary files ... differ" in place of the text. Named fact: the approved contract states that
  command (story-flow, part review-loop, and S12). Narrow fix, with the next revision of that part: `git --literal-pathspecs diff --cached --no-renames --no-ext-diff --no-textconv --text <base> -- <those paths>` there, in step 5 and in its case. Residual
  exposure, not live: the reader sees at that path that the text is absent, and the step has a required read whose bytes could not be given stated. Proof: read, not run.
- **TIER-GUIDE-SENTENCE-LEAVES-OUT-THE-PROJECT-THAT-KEEPS-MORE-SESSIONS** — invariant: a printed guide is true for every project that prints it. Origin: the review lens, the same review: `agent-workflow-kit/tools/tier-guide.mjs:53` says a story runs in two
  sessions, with no word on a Solo project or a host with no subagent and no bridge, where a stage keeps a session of its own. Named fact: the contract of tier-guide, revision 5, states the sentence. Narrow fix, with its next revision: "where the conditions
  of planning.md, The story flow, hold". Residual exposure: such a user reads two and starts more. Proof: read, not run.
- **TESTS-AND-CODE-STAGES-OFFER-NO-WAY-BACK-TO-THE-SPEC** — invariant: a stage's `next` holds every stage the canon sends its work to. Origin: the same read: `agent-workflow-kit/tools/stage-render/stages.json:51,61` give `tests` and `code` no `spec-and-plan`, while
  *The task* of `planning.md` sends a dispute the contract does not decide to the route for a contract change, and a change of an approved contract returns to the spec review. Older than kit 28.14.0. Narrow fix: `spec-and-plan` in both lists, with the revision of
  stage-render's part templates and one row per stage beside "the stage a next must hold". Residual exposure: the agent closes with `pause` or asks. Proof: read, not run.
- **SECOND-SESSION-NAMES-NO-END-IN-A-LINKED-WORK-TREE** — invariant: one text says where a session ends. Origin: the same read: `agent-workflow-engine/references/planning.md:62-64` has the second session run to the release and Cleanup, while
  `agent-workflow-kit/tools/worktree-prompt.mjs:44` forbids a commit, a push and a publish from a linked work tree. Named fact: the contract of the story flow and the theme state the same two sessions. Narrow fix, with their next revision: "In a linked work tree it
  ends when the review there has ended; the landing, the release and Cleanup run from the main tree." Residual exposure: the prompt of the work tree forbids those steps by itself, so nothing lands from it. Proof: read, not run.
- **SPLIT-EDITS-STAGE-NAMES-NO-CHECK-OF-THE-ORCHESTRATORS-OWN-CHANGE** — invariant: whoever renders a stage sees the check it owes. Origin: the spec review of kit 28.19.0, 2026-12-29: `agent-workflow-kit/tools/stage-render/stages.json:87` renders steps 3 and 4 of the
  Split part alone, so neither plan-execution step 3 nor its pointer in step 5 is shown. Narrow fix: step 3 of the Split part (`agent-workflow-engine/references/procedures.md:453-457`) ends on "Your own change takes the check of
  plan-execution step 3 before you stage it.", with its case. Residual exposure, not live: the code-rules theme gives the check to whoever changes a file, and the diff review stands behind it. Proof: read.
- **TIER-GUIDE-WALKS-A-ROW-PAST-ITS-CHECK** — invariant: a printed walk of a row leaves out no step the canon puts between its writing and its staging. Origin: the diff review of kit 28.19.0, 2026-12-30:
  `agent-workflow-kit/tools/tier-guide-facts.mjs:202-203` prints carry, run and stage, with no word on the check of a row carried by hand (`procedures.md`, plan-execution step 3).
  Narrow fix: end the carry action on "; before you run its commands, make the code rules' check *Before the work is handed on* on a row you wrote yourself", with the same clause in
  `docs/ai/specs/kit/tier/tier-guide/guide-stages.md:132-134`. Residual exposure, not live: the canon binds whoever carries the row; the guide only does not remind of it. Proof: read, not run.
- **EXECUTION-STEP-NUMBERS-ARE-CHECKED-TWICE** — invariant: a check another case already makes is a duplicate. Origin: the spec
  review of the change that takes the writer's second check out of the flow, 2026-12-31, older than that change: the step numbers of
  plan-execution are compared in `agent-workflow-engine/references/procedures.test.mjs` (`EXECUTION_STEP_NUMBERS`) for held-session S6 and in
  `agent-workflow-engine/test/task-wave-canon.test.mjs:122` for story-flow S10. Named fact: each case is its scenario's own binding, so
  joining them revises the held-session contract. Narrow fix: the next revision of that contract drops the step numbers from S6, and the case in
  `procedures.test.mjs` goes with it. Residual exposure, NOT live: a step added or dropped turns two cases red in place of one. Proof: read.
- **CARRIERS-TEST-COMMENT-SAYS-THE-KIT-READS-ONE-LINE** — invariant: no comment states what the code disproves. Origin: the diff review of kit 28.21.0, 2026-12-31, older than that
  change: `agent-workflow-kit/tools/carriers.test.mjs:218-219` says the kit parses only the `Slots:` lines, while `agent-workflow-kit/tools/stage-render/index.mjs:111-127` reads part headings, step
  numbers and indentation too. Narrow fix: the comment ends after "the engine canon's parseable `Slots:` lines." Residual exposure, NOT live: a comment in a test. Proof: read.

## Closed

- **VERIFY-STEP-PIN-MISSES-A-RETRY-RESTATED-BESIDE-THE-POINTER** — invariant: a check that a text restates no rule catches the rule restated anywhere in that text. Closed with kit 28.10.0: S24 of
  `agent-workflow-engine/references/procedures.test.mjs` compares the whole normalized text of task step 3. Proof: that case.
- **RENDERER-DROPPED-STEP-TEXT-IS-CAUGHT-BY-NO-TEST** — invariant: a stage prints the whole text of each step it names. Closed with kit 28.14.0: `agent-workflow-kit/tools/stage-render/stages.test.mjs` compares each
  step the renderer cuts with the canon's whole step, read by `readSteps` of the module's `harness.test.mjs`, and S3 of `index.test.mjs` finds the same whole steps in what a stage prints. Proof: those cases, red on a canon copy with one line of plan-authoring step 6 unindented.
- **HOOK-WRITERS-REPEAT-THE-REPORT-WRAPPER** — invariant: no duplicated logic. Origin: `agent-workflow-kit/tools/agent-model-report/index.mjs` and `agent-workflow-kit/tools/stage-write-guard/index.mjs` held
  the same write-and-report body, and `PostToolUse` was named twice. Closed with kit 28.13.0: `describeKitHook` of `agent-workflow-kit/tools/hook-writer/index.mjs` holds the body for the writers of the stage write guard, the
  agent model report and the memory note check, and `POST_TOOL_USE_EVENT` is that door's one name. Proof: `spec:hook-writer/S5` and the case that compares the door's exports.
- **HOOK-WRITER-CONTRACT-NAMES-ANOTHER-HOME-OF-THE-SETTINGS-READER** — invariant: a contract names the module a part is taken from. Closed with kit 28.13.0: revision 3 of
  `docs/ai/specs/kit/hook-writer.md` names `velocity-profile.mjs` as the home of `readSettingsFile`. Proof: read of both.
- **UNINSTALL-IS-SILENT-ON-A-LINKED-LOCAL-SETTINGS-FILE** — invariant: uninstall says what it left unread. Closed with kit 28.13.0: `agent-workflow-kit/tools/uninstall.mjs` judges both settings files
  by one rule and names an unread one, and it keeps the gate hook's file while either is unread. Proof: `spec:agent-model-report/S12`.
- **HOOK-PROJECT-HARNESS-REACHED-PAST-THE-WRITER-DOOR** — invariant: a module's index is its one door. Origin: TEST-SUITE S12: the stage guard and the
  state-block suites imported `hook-harness.test.mjs` of the kit's `hook-writer` module past its door, one of them under a settings exception. Closed with kit
  28.12.0: the project builder is `scripts/testing/repository-builders/hook-projects.mjs`, taken through that folder's index, and the exception is gone from
  `docs/ai/kit-lint.json`. Proof: the kit's lint gate.
- **EXECUTOR-CONTRACT-SAYS-THE-BODY-MAPS-THE-SUITES** — invariant: two bullets of one contract agree. Origin:
  `docs/ai/specs/kit/executor-vehicle.md`, revision 11's bullet had the executor map the suites, revision 12's had the brief name them. Closed with kit
  28.10.0: revision 13 says the body runs the suites and gate commands the brief names. Proof: read of both bullets.
- **REVIEW-LENS-PAGES-PUT-ITS-READ-AFTER-THE-BRIDGES** — invariant: a page describes the review as step 5 runs it. Origin: the agents row of
  `agent-workflow-kit/README.md` and `agent-workflow-kit/references/modes/agents.md` had the lens read code the backends "have already seen". Closed with kit 28.10.0:
  both say it reads beside the configured backends. Proof: read of both lines.
- **SPEC-STAGE-NAMES-NO-CONSULT-OR-EPIC-AS-ITS-NEXT** — invariant: a stage's next stages hold every stage its own rules
  lead to. Origin: `agent-workflow-kit/tools/stage-render/stages.json`, `spec-and-plan.next` offered neither a design
  consult nor an epic session, to which a spec session's stop leads. Closed with kit 28.9.0: the list holds
  `design-consult` and `epic`. Proof: the case of `agent-workflow-kit/tools/stage-render/stages.test.mjs` that compares
  the whole list (`spec:stage-render/S18`).
- **LENS-TEMPLATE-CHANGE-COUNTED-TWO-WAYS** — invariant: a count of changes is stated once and is true. Origin:
  `docs/ai/specs/kit/project-rules/rules-priors.md`, revision 27 said three bullets of the lens template change, and
  `themes.md` beside it states five. Closed with kit 28.8.0: rules-priors names the part themes and drops its count.
- **ORCHESTRATION-CANON-HAS-TWO-SUITES** — invariant: a text's tests live beside it, in one suite. Origin:
  `agent-workflow-engine/test/orchestration-canon.test.mjs` pinned `references/orchestration.md` from `test/` beside a
  second suite in `references/`. Closed in engine 8.3.0: the cells a contract or a consumer needs stand in `agent-workflow-engine/references/orchestration.test.mjs`, and the old suite is deleted.
- **ORCHESTRATION-NOTE-S2-SLOT-ORDER-UNPINNED** — invariant: every slot inside an activity keeps its order through
  the note's write. Origin: `agent-workflow-kit/tools/ensure-ops.test.mjs` compared `Object.entries(configOf(dir))`,
  and `assert.deepEqual` does not compare key order inside nested objects. Closed by S11 of
  TEST-SUITE-FITS-FIVE-MINUTES (2026-12-16, no release): the rewritten suite compares the serialized config with
  `JSON.stringify({ _README: CANON_README, ...RECIPES })` (`ensure-ops.test.mjs:646`). Proof: red in the tests session
  exactly when the plan-execution slots `execute` and `review` swap order.
- **FIXTURE-CENSUS-MISSES-A-GIT-LED-ARGV** — invariant: a literal subcommand that brings a repository into being counts
  as invoking where a literal `'git'` precedes it in the two shapes of the S5 table, a git-led list and a runner call
  inside a bare `assert(` (the git-led list followed by an operand is open, row
  CENSUS-PASSES-A-GIT-LED-LIST-WITH-AN-OPERAND). Origin: the census's classifier in
  `scripts/testing/fixture-scopes.test.mjs` answered an all-literal list `['git', 'init', '-q']` passing (the word-list
  arm) and any one-name call directly inside a bare `assert(` passing. Closed by S5 of TEST-SUITE-FITS-FIVE-MINUTES
  (2026-12-15, no release): the list arm takes a git-led prefix through the one definition the call arm uses
  (`hasGitInvocationPrefix`, `:118`), and an assertion needs the member form `assert.<method>(` (`isAssertion`, `:130`).
  Proof: both shapes joined the S5 shape table (`:191`), red first in the tests session (answered passing), green with
  the fix; the tracked-tree census stays clean.
- **TEST-HARNESS-BUILDERS-SERVE-OTHER-SLICES** — invariant: modules nest by meaning, and a shared layer holds what
  several slices use (project-layout). Origin: TEST-SUITE S2 made the kit's coverage-check harness serve the
  suite-list slice and the strict-configuration module with its generic builders, under its `coverage-check-` prefix,
  and wrote the init-then-identity setup twice. Closed by S7 of TEST-SUITE-FITS-FIVE-MINUTES (2026-12-13, no release):
  the generic builders live in `scripts/testing/repository-builders/`, with one `initializeRepositoryWithIdentity` and
  a prefix naming no slice, and the coverage-check suites, the suite-list suites and
  `strict-configuration/configuration-file.test.mjs` take them through its door (spec testing/repository-builders).

- **CARET-RANGE-ANSWER-SPELLED-TWICE** — invariant: a value two modules compare has one definition. Origin: the
  adoption module spelled `'inside'`, an answer the pins reader kept private. Closed in kit 28.4.0 and memory 12.3.0
  (2026-12-12): `agent-workflow-memory/references/scripts/kit-lint/pins.mjs` exports `VERSION_ANSWERS` beside
  `compareVersionToBounds`, the kit-lint door re-exports both, and every reader takes the answers from there (spec
  memory/kit-lint revision 5, S12).

- **MIGRATE-S20-CELLS-REPEAT-ONE-SKIP-BRANCH** — invariant: one case per break no other case catches. Origin: eight of
  the nine rows of `agent-workflow-kit/tools/kit-lint-adopt/migrate.test.mjs` `stops` repeated the first. Closed in
  kit 28.4.0 (2026-12-12): the table keeps one skip row beside no-manifest and no-files, and each cause is proven
  through the real judgement in `probe.test.mjs` (spec kit-lint-adopt revision 5, S20).

- **EMPTY-WORKING-DIRECTORY-READS-THE-CURRENT-ONE** — invariant: an empty `--cwd` is refused, never read as the
  current directory. Origin: `agent-workflow-kit/tools/kit-lint-adopt/cli.mjs` resolved an empty value to the current
  directory, so an apply could write there. Closed in kit 28.4.0 (2026-12-12): an empty value is the usage refusal, exit
  2, red first in `cli.test.mjs` S1's usage table (spec kit-lint-adopt revision 5).

- **KIT-LINT-ADOPT-SUITE-CELLS-THAT-CANNOT-TELL-TWO-PATHS** — invariant: each clause of a scenario has a cell that
  fails on the code that skips it. Origin: in `agent-workflow-kit/tools/kit-lint-adopt/`, `cli.test.mjs`'s `prune`
  dispatch case could not tell `--prune` from `--refresh`; a probe skip cell asserted no cause; adopt's `/armed/i`
  matched "not armed"; the old state suite's S6 claimed a tsconfig scope no code reads; no cell reached the refresh's
  failed restore of the record. Closed by S5 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE (2026-12-11, no
  release; S6 ships it): one cell per clause, each red on the code that skips it (`cli.test.mjs` S1's prune row,
  `probe.test.mjs` S16's cause table, `adopt.test.mjs` S10's armed-guard row, `refresh.test.mjs` S14's failed record
  restore); the tsconfig clause left the contract (spec kit-lint-adopt revision 4, S6).

- **SYNC-MIRRORS-DOOR-EXPORTS-ABBREVIATED-NAMES** — invariant: a name is made of full words (code-rules, Names).
  Origin: `scripts/sync-mirrors/manifest.mjs` `BRIDGE_DIRS` and `MANIFEST_FILE`, `scripts/sync-mirrors/agy-facts.mjs`
  `AGY_MANIFEST_REL`, exported by `scripts/sync-mirrors/index.mjs`. Closed in kit 28.2.0 (2026-12-08): renamed to
  `BRIDGE_DIRECTORIES`, `BRIDGE_MANIFEST_FILE` and `AGY_MANIFEST_PATH` at the door and in every importer (spec
  kit/jev-judge, revision 6). Proof: every importer's suite imports the new names.

- **COVERAGE-CHECK-READS-A-FAILED-GIT-QUERY-AS-NO-WORK-TREE** — invariant: the coverage check passes outside a git
  work tree only when git itself answers so; a git query that could not run fails the run. Origin:
  `agent-workflow-kit/tools/coverage-check.mjs` returned null for a failed start and for any non-zero status alike and
  read null as "not a git work tree — nothing to check", exit 0.
  Closed in kit 28.1.0 (2026-12-07): `runCheck` reads git's answers through `resolveGitLocation`; only
  `not-a-repository` stays green, every other state ends as the unexpected error, exit 1 (spec kit/coverage-check,
  revision 2). Proof: S9 of `agent-workflow-kit/tools/coverage-check.test.mjs`.

- **KIT-COMMAND-LAUNCHER-ERROR-PRINTS-A-STACK** — invariant: the stable kit command reports an error it has no name
  for in one line that names the check, never a stack. Origin: `agent-workflow-memory/references/scripts/run.mjs`, a
  throw of the file status or the process start left `main` uncaught.
  Closed in memory 12.1.0 (2026-12-07): `runCommand` answers every throw with the error's first line, exit 1 (spec
  memory/kit-command, revision 9). Proof: the throw cells of S3 in
  `agent-workflow-memory/references/scripts/run.test.mjs`.

- **REPORTER-READS-CWD-ONCE** — invariant: the reporter's relative names and its in-project frame filter use the working
  directory of the run's start. Origin: under `--test-isolation=none` a test that called `process.chdir()` moved what
  the reporter read per render (`agent-workflow-memory/references/scripts/test-reporter/reporter.mjs`).
  Closed in memory 12.1.0 (2026-12-07): the reporter reads the directory once when it starts (spec memory/test-reporter,
  revision 4). Proof: S8's changed-working-directory cell of
  `agent-workflow-memory/references/scripts/test-reporter/reporter.test.mjs`.

- **REPORTER-FRAME-PARSE-MISSES-NAMELESS-FRAMES** — invariant: the code line is the first stack frame inside the
  working directory and under no node_modules (test-reporter.md, the code-line bullet). Origin: the reporter's frame
  pattern took no `async ` prefix and lost a nameless frame's path up to a `(` it holds.
  Closed in memory 12.1.0 (2026-12-07): the reporter reads a nameless frame in each of its forms (spec
  memory/test-reporter, revision 4). Proof: S8's nameless-frame cells of
  `agent-workflow-memory/references/scripts/test-reporter/reporter.test.mjs`.

- **RAISE-FOCUS-CALLS-EVERY-RAISED-ENTRY-A-FILE** — invariant: the raise review-focus line names the raised entry, a
  root's files count or a directory's entries or depth as well as a file. Origin: `RAISE_FOCUS_END` in
  `agent-workflow-kit/tools/source-size-report.mjs` said "for that file".
  Closed in kit 28.0.0 (2026-12-05): the constant says "for that entry" and holds a raise only for a size the rules
  justify or a broken rule whose fix a named fact blocks; spec `kit/source-size/record.md` quotes it. Proof: the
  focus pins of `agent-workflow-kit/tools/source-size/red-block.test.mjs` and
  `agent-workflow-kit/tools/source-size-writer.test.mjs`.

- **SIZE-CHECK-KEEPS-ITS-OWN-COPY-OF-THE-FINDING-PLACE-RULE** — invariant: the rule that decides whether a path is a
  finding's place has one home in the kit. Origin: `findingPart` in `agent-workflow-kit/tools/source-size-report.mjs`
  judged a place by its own facts beside `agent-workflow-kit/tools/checker-block/place.mjs`.
  Closed in kit 28.0.0 (2026-12-05): the report places every finding through the checker-block door's `placeFinding`
  and escapes through its `escapeLineText`; `findingPart` is gone. Proof: S58 of
  `agent-workflow-kit/tools/source-size/red-block.test.mjs` and S5 of
  `agent-workflow-kit/tools/checker-block/tail.test.mjs`.

- **CANON-CLEANUP-GREP-CAN-NEVER-BE-EMPTY** — invariant: a plan's Cleanup check proves the plan and its scratch files
  left the tree and passes while the kept session records name them. Origin: `agent-workflow-engine/references/planning.md`
  asked `grep -rn "<slug>" . --exclude-dir=.git` to be empty, which the kept records never let pass.
  Closed in engine 8.0.0 (2026-12-05): the canon checks with `find docs/plans` and `git grep` over the tracked and
  staged trees, kept git-excluded records allowed to name the plan. Proof: the Cleanup cell of
  `agent-workflow-engine/references/planning.test.mjs`.

- **STORY-FLOW-SPLIT-BRIEF-BASE** — invariant: every changed test path is listed, and a red run is owed only by a test
  whose change adds or tightens an assertion. Origin: `agent-workflow-engine/references/procedures.md` listed tests
  from the recorded tests-session tree, which a split never records.
  Closed in engine 8.0.0 (2026-12-05): the brief lists tests from the recorded tree, for a split the base of its
  diff, and owes a red run only for a test that adds or tightens an assertion. Proof: S12 of
  `agent-workflow-engine/references/procedures.test.mjs`.

- **PROCEDURES-CANON-S9-PINS-WORDS-NOT-THE-RULE** — invariant: the plan-structure S9 cell refuses a canon text that
  drops one of its rules (the structure command exits 0 before each brief; the brief lists every entry; an entry
  takes no new approval). Origin: the S9 cell of the old `agent-workflow-engine/test/procedures-canon.test.mjs`
  matched loose words.
  Closed in engine 8.0.0 (2026-12-05): the moved cell pins each clause as a normalized literal and refuses the
  after-the-brief order. Proof: S9 of `agent-workflow-engine/references/procedures.test.mjs:211-233`.

- **KIT-FOLDER-FILES-HAVE-NO-SHIPPED-PRIORS** — invariant: a kit-folder file holding a body a released kit shipped
  reads "matches a body an earlier release shipped". Origin: `agent-workflow-kit/tools/script-priors.mjs:19-21`
  cataloged the 25 flat names only, so `agent-workflow-kit/tools/ensure-specs.mjs:85` classified kit 21.0.0's
  `scripts/agent-workflow/run.mjs` `custom` and the upgrade printed "differs from every body this kit knows it shipped"
  over it (the S2 diff review, agy, lens).
  Closed in kit 27.1.0 (2026-12-05): the module
  `agent-workflow-kit/tools/script-priors/` classifies by manifest path over `KIT_FOLDER_PRIORS`, a copy of the set
  derived from the release commits' history and checked both ways on every run. Proof: S7 and S8 of
  `agent-workflow-kit/tools/script-priors/kit-folder-catalog.test.mjs`.

- **RULES-TEMPLATE-EDIT-WITHOUT-ITS-PRIOR-UNPINNED** — invariant: a release that changes a theme template appends the
  outgoing body to the prior catalog. Origin: nothing redded when `agent-workflow-kit/references/rules/project-layout.md`
  changed without a catalog entry, so the upgrade of every deployment of the previous release would print the
  replaced line for an unknown body, naming the local file as the route for a rule nobody wrote (the S2 spec review,
  lens).
  Closed in S3 of NO-HALF-MEASURE-AND-TOUCHED-CODE-KEEPS-EVERY-RULE (2026-12-04): S24 pins, per theme, the catalog's
  digests followed by the current template's digest, so a changed template goes red until the suite's digest list is
  edited; an edit that swaps the template's digest instead of appending it after a new prior is the diff review's to
  read. Proof: the S24 cells of `agent-workflow-kit/tools/project-rules/rules-priors.test.mjs`.

- **KIT-LINT-S1-PINS-PART-OF-NAMING-CONVENTION** — invariant: S1 of spec kit-lint pins every option the rules-table
  part states. Origin: `agent-workflow-memory/references/scripts/kit-lint/rules-table.test.mjs:35-45` checked only the
  `default` and `typeLike` selectors of `@typescript-eslint/naming-convention` and substituted the rest back (agy, the
  diff review of CODE-RULES S3).
  Closed in S1 of NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK (2026-12-04): S1 deep-equals the whole option array. Proof:
  the S1 cells of `rules-table.test.mjs`.

- **JS-TS-THEME-HEAD-POINTS-AT-AN-UNSHIPPED-SPEC-FOR-THE-SETTINGS-FILE** — invariant: a location an agent writes into
  is found from what the kit ships. Origin: `agent-workflow-kit/references/rules/code-rules-js-ts.md:20` named the
  settings file only as "(spec kit-lint, part settings)", a spec never shipped.
  Closed in S1 of NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK (2026-12-04): the head names `docs/ai/kit-lint.json` and the
  entry form. Proof: the S49 cell of `agent-workflow-kit/tools/project-rules/code-themes.test.mjs`, the path equal to
  `KIT_LINT_SETTINGS`.

- **KIT-LINT-NAMES-ITS-PACKAGES-AND-LEVELS-TWICE** — invariant: a setting lives once. Origin: `kit-config.mjs` retyped
  the pinned package names `pins.mjs` held and the levels stood in three files (the lens, the diff review of
  CODE-RULES S3).
  Closed in S1 of NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK (2026-12-04): `pins.mjs` exports `PACKAGE_NAMES`,
  `rules-table.mjs` exports `RULE_LEVELS` and `LAYER_NAMES`, and `kit-config.mjs` and `settings.mjs` import them.
  Proof: the kit-run suites load the config through those exports.

- **GATE-APPROVE-HOOK-ASKS-ON-A-QUOTED-METACHARACTER** — invariant: a read-only search or a file write the agent has a
  no-prompt lane for reaches no human prompt. Origin: the hook asks on a seeded read-only command carrying a
  redirection, a command substitution, an `--output` flag or a line continuation, quoted or not, and only that ask
  hints the lane to the caller (`agent-workflow-kit/references/hooks/gate-approve.mjs:34-38,:318`); its opt-in
  read-lane allows no metacharacter at all, and any other command gets no decision from it and no hint (`:39-46`); it
  never denies (`:46`), so a quoted grep pattern or a shell redirect still prompts the maintainer. Narrow fix: none in the hook (the
  string-level scan cannot tell a quoted byte safely); the hint names the MCP `repo_search` and the Write tool.
  Residual exposure, live: every such call is one prompt. Raised by the S10 spec session of
  EVERY-PROJECT-IS-LAID-OUT-BY-MEANING.
  Closed for the read-only core in S1 of PROMPTING-COMMAND-REACHES-THE-USER (2026-12-03): the hook asks on no core
  command. Closed whole in S3 of the same epic (2026-12-03): it asks on no command, whatever path the command names.
  Proof: the cells of the former asks in `agent-workflow-kit/test/gate-approve-hook.test.mjs`.

- **HOOK-MD-CONSENT-STEPS-NOT-SCOPED-TO-AN-UNWIRED-HOOK** — invariant: a mode doc's consent steps apply only where a yes
  is asked. Origin: `agent-workflow-kit/references/modes/hook.md` consent steps 2 and 3 are not scoped to an unwired
  hook, so a wired hook whose file differs still reads as asking a yes; no S33 cell pins the scope. Narrow fix: the two
  steps open with the unwired case, and an S33 cell pins it. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S16 spec
  review.
  Closed in S1 of PROMPTING-COMMAND-REACHES-THE-USER (2026-12-03): both steps open with the unwired case. Proof: the
  hook.md consent cell of `agent-workflow-kit/test/recommendations-language-contract.test.mjs`.

- **GATE-APPROVE-SUITE-COMMENT-NAMES-THE-RESEED-ARM** — invariant: a suite's comments describe the shipped behaviour.
  Origin: `agent-workflow-kit/test/gate-approve-hook.test.mjs:257-260` still describes the "marker-scoped reseed arm",
  which story S16 of DISTRIBUTION-FILES-STAY-CURRENT retires for `gate-hook.not-current`. Narrow fix: the comment names
  the kit item. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S16 spec review.
  Closed in S1 of PROMPTING-COMMAND-REACHES-THE-USER (2026-12-03): the comment no longer names the arm. Proof: none
  needed (comment).

- **FAMILY-REGISTRY-COMMENT-SAYS-PRESERVED** — invariant: a code comment states what the code's writer does.
  Origin: `agent-workflow-kit/tools/family-registry.mjs:618-619` said a customized copy counts as placed because "the
  writer preserves it", while the agents writer writes it current. Raised by the S15 spec review (lens, round 2).
  Closed in S4 of A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN (2026-11-26): the comment reads "(it exists; the agents
  writer writes it current)" (`agent-workflow-kit/tools/family-registry.mjs:621`). Proof: none needed (comment).

- **WITHHELD-LANE-NAMES-HAND-ENTRIES-WHERE-NONE-FOLLOW** — invariant: the withheld lane names the hand entries and
  their placeholder only where entries follow it. Origin: `agent-workflow-kit/tools/source-size-report.mjs:85` (the
  lane's hand clause), printed by the stop block, the tighten warning and the reason-required refusal. Raised by the
  SIZE-PRACTICE S1 spec review (2026-11-13). Closed in S2 of A-PLAN-CARRIES-NO-LINE-COUNTS (2026-11-24, source-size
  revision 13): the lane names no hand entry, and the stop prints the hand-record remedy, lead and entries only where
  a file is raised. Proof: source-size S72 (`agent-workflow-kit/tools/source-size/red-block.test.mjs`).

- **PLAN-SHAPE-GATE-READS-NO-WAIVER** — invariant: a plan-shape finding the maintainer waived for one plan does not
  block that plan's commit. Origin: `agent-workflow-kit/tools/plan-shape.mjs:17` (the row cap, no waiver path); the
  KIT-SCRIPTS S4 plan carried 55 rows under the maintainer's waiver and the gate stayed red. Closed in S2 of
  A-PLAN-CARRIES-NO-LINE-COUNTS (2026-11-24, plan-review-loop revision 17), its config direction replaced: a plan past
  its lines, a section budget or its rows passes with one `One plan: <reason>` line in Goal and boundary, printed as a
  note by every printer of the whole result. Proof: plan-review-loop S43-S45 (`agent-workflow-kit/tools/plan-shape.test.mjs`).

- **PLAN-GATE-SWEEP-ROW-CANNOT-HOLD-EACH-RECORD** — invariant: a plan row over several files holds each file to its
  own size ceiling, so files of different recorded sizes can share one row. Origin: `plan-shape.mjs` held a row's one
  budget against every path's ceiling and a raise bullet naming the row's path lifted `budget-cap` for every file of
  the row at once, so each recorded file of a sweep took its own row (EVERY-LOCATION-IS-NAMED-ONCE story 3: 25 rows,
  15 of them one recorded file each). Raised by Fable's design consult in the spec review of that epic's story 3
  (2026-11-22). Closed by subtraction in S1 of A-PLAN-CARRIES-NO-LINE-COUNTS (2026-11-23): a row carries no size
  field and no plan rule reads a line count, a record or the cap (`agent-workflow-kit/tools/plan-shape.mjs`), so a
  sweep row holds files of any size and a file's size is judged by the size check at the diff. Proof: plan-review-loop
  S9 (`agent-workflow-kit/tools/plan-shape.test.mjs:220`) and S40 (`:262`).

- **POST-BUDGET-NAMES-THE-APPROVED-ROW-FOR-AN-AMENDED-BUDGET** — invariant: a `post-budget` finding names the row
  whose budget it judges. Origin: `plan-shape.mjs` cited the approved row's id beside the entry's budget, so a
  151-line file under approved R1 at 100 and entry A1 at 150 read `above R1 budget 150`. Raised in the diff review of
  A-SPEC-SESSION-CAN-WRITE-CODE-BEFORE-ITS-PLAN S2, round 1 (2026-11-21). Closed by subtraction in S1 of
  A-PLAN-CARRIES-NO-LINE-COUNTS (2026-11-23): `--verify` judges kinds and counts, so no `post-budget` finding exists,
  and an amendment entry on a path another row owns refuses `duplicate-path`, so no entry carries a budget. Proof:
  plan-review-loop S11 (`agent-workflow-kit/tools/plan-shape-cli.test.mjs`) and plan-structure S10
  (`agent-workflow-kit/tools/plan-shape.test.mjs:337`).

- **ADR-ROTATOR-SCHEME-IS-READ-FROM-ITS-COMMENTS** — invariant: the ADR layout detector tells a current
  decisions rotator from an earlier one by a fact the rotator's code carries and a suite pins, never by comment
  text. Origin: `agent-workflow-kit/tools/family-registry.mjs` read the deployed rotator's text for `'docs/ai/adr'`,
  which since story S1 of EVERY-LOCATION-IS-NAMED-ONCE stood only in the rotator's comments. Closed in story S3 of
  that epic (2026-11-22): `ADR_LAYOUT_PATHS.storeMarker` is `'export const ADR_DIR_REL'` (`:362`) and the probe
  reads the scheme as new only for a line that starts with it (`:407`); the rotator declares it on one line
  (`agent-workflow-memory/references/scripts/archives/archive-decisions.mjs:107`), and no project code is loaded.
  Proof: `agent-workflow-kit/tools/family-registry.test.mjs:398-409` (the shipped body without its line comments and
  the published 8.1.3 and 8.5.0 bodies need no migration; a pre-store body naming the declaration in a line comment
  reads old) and its drift guard (`:490`, the marker on exactly the declaration line). Residual, stated: a line that
  starts with the declaration inside a block comment, a string or a template text is read as one; no shipped body
  has one, and shipped scripts are never edited by hand.

- **SOURCE-SIZE-JUDGE-TIGHTEN-CLAUSE-OVERREACHES** — invariant: the judge part states which warnings bring the
  paste-ready regeneration. Origin: `docs/ai/specs/kit/source-size/judge.md:47-48` said "A lowered or removed record
  warns with the same paste-ready regeneration" while a removed aggregate budget brought none. Closed in story S2 of
  THE-SIZE-PRACTICE-STOPS-ON-A-DESIGN-SIGNAL-AND-CAN-PAUSE (2026-11-14): the aggregate kinds are gone, and the one
  warning of a deployed sum brings the regeneration line (`hasDroppedRecord`,
  `agent-workflow-kit/tools/source-size-judge.mjs:55`, `source-size-report.mjs:252`), so the sentence holds. Proof:
  S69's cells in `agent-workflow-kit/tools/source-size-aggregate.test.mjs`.

- **SIZE-EPIC-CLOSING-SAYS-EVERY-RUN-PRINTS-THE-EXCLUDE-LINES** — invariant: the size-practice epic's Closing says
  what its Acceptance says about the exclude lines. Closed in the spec session of story S2 of
  THE-SIZE-PRACTICE-STOPS-ON-A-DESIGN-SIGNAL-AND-CAN-PAUSE (2026-11-13): the epic's amendment made its Closing read
  "one line per exclude entry on every check, regeneration and override that judges the tree", as its Acceptance
  does. Proof: a read of both sentences (`docs/ai/epics/THE-SIZE-PRACTICE-STOPS-ON-A-DESIGN-SIGNAL-AND-CAN-PAUSE.md`).

- **SIZE-CHECK-COMMAND-LINE-HAS-NO-ROOM** — invariant: `source-size-check.mjs` stays one meaning, the command line,
  so its next change does not cram. Origin: `agent-workflow-kit/tools/source-size-check.mjs` at 400 of 400 lines.
  Closed in story S1 of THE-SIZE-PRACTICE-STOPS-ON-A-DESIGN-SIGNAL-AND-CAN-PAUSE (2026-11-13): the four runs and
  `usageFail` moved verbatim into `agent-workflow-kit/tools/source-size-runs.mjs`, outside the `tools/source-size/`
  door; `source-size-check.mjs` keeps the command line alone (130 lines) and re-exports no run; the adopt, setup and
  red-block suites import the runs from the new file. Proof: the size check and read-graph purity green, the purity
  suite asserting that no read root reaches the runs file.

- **ROTATION-RUN-LOSES-ENTRIES-ON-A-REFUSED-WRITE** — invariant: a default run of the changelog or issues rotation
  that fails at any step leaves every entry and issue section in at least one file, and the next run completes the
  rotation. Origin: `archive-changelog.mjs` rewrote `docs/ai/changelog.md` before the tier writes and wrote every file
  in place; `archive-issues.mjs` truncated `issues-resolved.md` and `known_issues.md` in place. Closed in story S1 of
  ROTATION-RUN-LOSES-ENTRIES-ON-A-REFUSED-WRITE (spec rotation-conservation): every write of both rotations goes whole
  through `archives/whole-write.mjs`; the changelog rotation writes a carry of every entry before any target and
  removes it last, and `--check` is red while one stands; the issues rotation parses its archive before any write,
  writes it first and appends no section twice. Proof: `archives/rotation-faults.test.mjs` fails every step of a clean
  run, thrown, partly written and killed, red first on the refused month-file rename (S5).

- **VERDICT-BLOCK-SPEC-REVIEW-MINORS** — invariant: the draft contract `docs/ai/specs/memory/verdict-block.md` and the
  shared index's header say what the code and its suites hold. Raised by the lens, round 2 of the S3 spec review of
  KIT-CHECKER-RED-OUTPUT-LEADS-WITH-ITS-FAILURE (2026-11-10). Closed in story S3 (2026-11-11): (2) scenario S6 states
  its places include none opening with the name used and (3) "Bound to the form" names `judgeRemedyLine`, both in the tests
  session before any binding; (1) the header of `shared/index.mjs:1` names no part of the module, in the code session
  with its mirror.

- **PUBLISH-PACK-RACES-THE-BRIDGE-FIXTURES** — invariant: the kit's publish test step passes whatever order its suites
  run in. Origin: the kit 20.0.0 publish run 40652332877 and the S18 run 42336443694 failed when a bridge suite wrote
  fixtures inside the package while the kit's pack walked it (Issue-034). Closed in story S19 of
  JEV-JUDGE-BRIDGE-AND-GATE-LOG-TRIAGE (AD-230), shipped with kit 23.4.0: no test writes under a package folder, the
  publish job seals every package folder read-only for its test step (`scripts/testing/package-seal.test.mjs`).

- **JEV-S10-PROFILE-SUITES-UNDER-TMP** — invariant: the profile suites pass wherever the checkout lives. Closed in story
  S19 of JEV-JUDGE-BRIDGE-AND-GATE-LOG-TRIAGE (AD-230): the profile suites take their roots from
  `codex-cli-bridge/bin/codex-fixtures-harness.test.mjs`, repositories in the git-ignored `.test-repos/`.

- **BRIDGE-BYTES-CHANGE-WITHOUT-A-VERSION-BUMP** — invariant: a byte change in a shipped bridge bundle ships with a new
  bridge version, the premise of the equal-version drift report (`agent-workflow-kit/tools/setup-backends.mjs:644`).
  Origin: kit 23.3.1 changed `typesafe-jev-bridge/bin/jev-ask.sh` with no checker to require the bump. Closed in story
  S18 of JEV-JUDGE-BRIDGE-AND-GATE-LOG-TRIAGE (kit 23.4.0, AD-229): version-sync lists the judge, and every `--expect`
  pass runs `scripts/release/bridge-baseline.mjs`, which refuses a bridge whose canon bytes differ from its kit mirror
  at the commit that set the kit version HEAD carries, at an equal version (`scripts/release/bridge-baseline.test.mjs`).

- **READMES-DIAGRAM-SAYS-SCRIPTS-COME-ON-A-YES** — invariant: every README line that says where the kit's scripts live
  and when they arrive is true of the release it ships in. Raised by the lens, round 1 of the KIT-SCRIPTS S9 diff
  review. Closed in story S10: both READMES draw `+ scripts/agent-workflow/` as the kit folder, the Node-path sentence
  names the kit folder and says an upgrade places the caps and index check and the ADR rotator even after a no, the
  hook row keeps "installed on a yes" (`enforcement-offer-docs.test.mjs`, `INSTALL_CLAIM_PINS` 3 per README and
  `README_SCRIPTS_PINS`, red at `60428f2` and green after the edit).

- **KIT-COMMAND-S4-SPECS-NAME-THE-COMMAND** — invariant: every sentence of the specs S4 revises is true of the tree
  with the stable kit command in it. Raised by the lens, round 1 of the KIT-SCRIPTS S3 spec review. Closed in story
  S4: distribution-files part scripts revision 7 names `run.mjs` at the kit folder's top (`scripts.md:17`) and
  node-evidence revision 9 names `node scripts/agent-workflow/run.mjs <name>` in the hook residual
  (`node-evidence.md:68`).

- **KIT-COMMAND-GATES-TOKEN-SPLIT** — invariant: every path token of a gate's cmd that names a kit check gets its
  repoint line. Raised by the lens, round 1 of the KIT-SCRIPTS S3 diff review. Closed in story S4: kit-command
  revision 2 reads the repoints by a plain search for each target's file name standing whole
  (`kit-command-gates.mjs:28`, `CHECK_FILE`), S8's cells for `;`, `&&`, `|`, `>`, `)`, `(` and single quotes red in
  the tests session and green after the code session.

- **HOLDERS-ABSENT-LOCAL-HOOK-IS-NO-CANDIDATE** — invariant: an absent `scripts/pre-commit.local` is no candidate of
  the holders scan. Raised by agy at the KIT-SCRIPTS S4 spec review's last re-read. Closed in story S4 by subtraction:
  the one-run move cut the holders scan (`holders.mjs`, `scanHolders`), so the part flat-move lists no candidate.

- **KIT-TEXTS-SPEC-REVIEW-MINORS** — invariant: every sentence of script-family revision 3's kit-texts bullet and S12
  is true of the packed texts and bindable to one test. Raised in round 2 of the KIT-SCRIPTS S6 spec review (all three
  members ship). Closed in S6's tests session, before any binding: the history exclusion names the kit's and memory's
  `CHANGELOG.md` and `migrations/` (the engine packs no `migrations/` and its changelog holds no hit yet); S12 spares
  the manifest's `run.mjs` JSON value; the bullet flags `run.mjs` at any deployment path but
  `scripts/agent-workflow/run.mjs` and `node` running a bare check file, S12 naming `node scripts/run.mjs docs-size`
  and `node check-docs-size.mjs --check-index`.

- **KIT-COMMAND-SPEC-REVIEW-MINORS** — invariant: every sentence of the draft spec kit-command and of script-family
  revision 2 is true of the code it governs. Raised by the lens in the two rounds of the KIT-SCRIPTS S3 spec review.
  Closed in S3's tests session, before any binding: a name is known only as an own key of `KIT_COMMANDS` (S4 adds
  `constructor` and `toString`); script-family's index rule and S4 add that a deployed file imports only deployed
  files; S1 pins the direct-run guard's fail-closed arm in-process; S8 reads a token with its surrounding double quotes
  dropped and adds a quoted compound cell. Its S4-bound minor moved to KIT-COMMAND-S4-SPECS-NAME-THE-COMMAND.

- **SCRIPT-FAMILY-DRAFT-WORDING-MINORS** — invariant: every sentence of the draft spec script-family is true of the
  tree it lays out and each scenario is bindable to one test. Raised by the lens at the last-round re-read of the
  KIT-SCRIPTS S2 spec review. Closed in S2's tests session, before any binding: the four text replacements in the draft
  (the finder's project paths beside the rotator's spawn edge, S4 narrowed to the canon's own imports and S11 added,
  the nested publish.yml glob named, the installer's own header comment in the hook bullet) and plan T12.

- **KIT-REFRESH-LEAVES-EMPTY-DIRECTORIES-TO-THE-USER** — invariant: a kit refresh leaves the home converged with no
  hand step. Raised at the 2026-10-28 host refresh to kit 20.0.0, which kept 70 emptied directories and printed 26
  "yours to remove by hand" lines on every run. Closed in kit 20.0.1 (AD-217): `payload-prune.mjs` removes each
  uncarried directory left empty after the orphan sweep, children first (upgrade-delivery revision 10, S13).

- **LINE-SAFETY-TEST-FULL-RANGE**, **LENS-RELAYS-NAME-NO-TARGET-REFUSAL**, **LENS-DOUBLED-CELL-PROVES-NO-LATER-WRITE**,
  **LENS-HEADING-MATCHER-STOPS-BEFORE-ITS-LABEL**, **LENS-REGION-TEST-COMMENT-NAMES-THE-PRESERVE-POSTURE**,
  **MEMORY-MAP-ROW-OUTRANKS-A-WITHHELD-POINTER** and **MEMORY-MAP-ANCHOR-WRAPPED-AFTER-A-PIPE-READS-WHOLE** — moot,
  closed in kit 20.0.0 (AD-216): each named a defect of `lens-region.mjs`, `rules-regions.mjs`,
  `project-rules/memory-map-row.mjs` or their suites, which KIT-TEXT S1 deletes with the section reconcile, the
  Memory Map row writer, the pointer slots and the entry-file cap they served.

- **STORY-FLOW-S6-EACH-PRIOR-REFRESHES** — invariant: a rules file on each story prior refreshes. Origin:
  `agent-workflow-kit/tools/rules-regions.test.mjs:324-343` pinned the prior count and prior 1's bytes only. Raised
  by codex and the review lens at the story-flow S1 diff review (2026-10-04). Closed by story S7 of
  DISTRIBUTION-FILES-STAY-CURRENT: `lens-region.test/differing-body.test.mjs` judges every Communication and Story
  sessions prior `refreshed` with the canon (rules-regions S22).
- **INIT-PROJECT-S66-REFRESH-CELLS-NAME-NO-ADR-STATE** — invariant: every cell of init-project S66 that expects the
  token `refreshed` names the ADR files' state that token needs. Raised by the EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S9
  spec review (lens, the re-read of round 2). Closed in kit 14.46.0 (AD-198): S66 retired with S65-S70; the scripts
  op's scenarios moved to spec distribution-files (its S14 among them), whose part scripts says a plain run never
  seeds, so no `refreshed` cell can meet `seeded`.
- **UPGRADE-SET-REFRESH-MAY-GROW-A-RECORDED-SIZE-UNSTATED** — invariant: every refresh the upgrade makes without a yes
  states, where the size practice measures `scripts/`, that its growth may stop the next size check. Raised by the
  EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S9 diff review (lens, round 1). Closed in kit 14.46.0 (AD-198): the
  enforcement-script paragraph of `references/modes/upgrade.md` names the growth and the size check's own reasoned
  `--write-baseline`.
- **REPLACE-RUN-EMPTY-UNION-MISSES-A-NEW-EDIT** — invariant: no line of a replace run points at a block below, and a
  file that turns edited during a replace run is reported so the upgrade asks again. Raised by the
  DISTRIBUTION-FILES-STAY-CURRENT S2 spec review (lens, the last-round re-read). Closed in kit 14.46.0 (AD-198):
  `runReplace` runs each owning op under the replace even on an empty union, so a file found edited there is
  `race-unresolved`, and each owning op's race-unresolved lines under the replace name no block below (only the
  digest-mismatch line, which a fresh block follows, points at one).

- **INSTALLER-SUITE-FAILS-INSIDE-ITS-OWN-HOOK** — invariant: a suite the kit deploys into `scripts/` passes inside the
  pre-commit hook that runs it. Origin: the 4.0.0-8.2.1 `install-git-hooks.test.mjs` linked-worktree cell spawns git
  with the hook's inherited `GIT_*` variables; measured 2026-10-20, a `git commit` whose hook runs that suite fails the
  cell. Narrow fix shipped in memory 8.3.0: both installer suites strip every inherited git variable. Residual, live: a
  deployment keeps its older suite, since the enforcement copy is create-only and no refresh lane carries the tests;
  the generalization is a refresh lane for the deployed suites. Raised by the EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S6
  live walk. Closed in kit 14.42.0 (AD-194) on the narrowed invariant, the installer's two suites pass inside the hook
  a commit from the main worktree runs: the upgrade's enforcement-script ensure refreshes the installer with its two
  suites as one set on every Node deployment; a commit from a linked worktree stays debt row
  LINKED-WORKTREE-COMMIT-STOPS-IN-THE-HOOK.
- **LAYOUT-DECLINE-IS-UNDONE-BY-A-HAND-DELETE** — invariant: turning layout judging off takes a recorded, reasoned
  step. Origin: under source-size revision 3 a present config without the machine key `layout` is not judged on
  layout, and an absent config is judged on layout but on no line, so hand-deleting `layout` or the whole config
  turns a judgement off with only the printed not-judged line to show it. Not folded in S5: the decline design is
  decided; S6's offer of the layout record (the advisor item that stays open on a no) is where it closes. Proof when
  it lands: a deployment whose `layout` key was deleted hears the offer again on its next advisor run. Raised by the
  EVERY-PROJECT-IS-LAID-OUT-BY-MEANING S5 spec review (lens, round 1).
  Closed in kit 14.41.0 (AD-193): the advisor's `source-size.layout` item is offered on every run while the record is
  missing and the setup does not hold it (a stopping check or a root inside `docs/ai/specs` is a stated skip), a no
  writing nothing; proved by S41's deleted-key cell and the S6 live walk.
- **PARITY-RESOLVE-TERNARY** — queued when the fix (one redundant `isAbsolute` ternary spelled twice)
  reached outside the phase that raised it, then FOLDED in a later round of the same step: correcting
  the wrapper-link resolution base required touching both call sites anyway, and the check is no
  longer redundant there — it now decides whether the physical parent has to be resolved at all.
- **PATH-INVENTORY-READS-A-FIELD-VALUE-AS-HELP** — invariant: a reader reached through the MCP lane never treats a
  field value as a flag. Origin: `agent-workflow-kit/tools/path-inventory.mjs:470` answers `--help` or `-h` anywhere
  in argv, so MCP `path_inventory {"paths":["--help"]}` returns the help as a success and inspects nothing. Narrow fix:
  the search's own fix in story S8 of DISTRIBUTION-FILES-STAY-CURRENT (help read only at a flag position, spec
  repo-search S9), repeated in path-inventory's parser with one cell naming `--help` as a path. Residual exposure, not
  live for a file a project holds: a path literally named `--help` or `-h` cannot be inspected through the MCP lane.
  Raised by the S8 spec review (lens).
- **MEMORY-HIDDEN-PLACED-SCRIPT-NEEDS-ITS-EXCLUDE-LINE** — invariant: in a hidden deployment a script the upgrade
  places is git-ignored before the report. Origin: the hidden reconcile runs before the script ensure in upgrade step 2
  and lists only "the `/scripts/*.mjs` you added" (`agent-workflow-memory/references/contracts.md:21`). Narrow fix:
  each placed file's anchored `/scripts/<name>` line appended, append-only, after its write. Residual exposure, as for
  the pair ensures today: the file shows in `git status` until the next upgrade. Raised during the
  DISTRIBUTION-FILES-STAY-CURRENT S4 spec review.
- **MEMORY-DELEGATED-STORE-RUN-THROUGH-A-LINKED-SCRIPTS** — invariant: in delegated mode the pair copy and the ADR
  store run never write through a `scripts` that is not a plain directory. Origin: no survey runs in delegated mode,
  `ls -l` resolves through a linked `scripts` (`agent-workflow-memory/SKILL.md:262-277`), and the rotator's
  `DEFAULT_ROOT` is the link target's parent (`agent-workflow-memory/references/scripts/archive-decisions.mjs:97`).
  Narrow fix: the store run's condition opens with "`ls -ld scripts` shows a plain directory", and in delegated mode a
  `scripts` that is not one is named, its line saying the composition root's upgrade owns it, with nothing copied into
  it and nothing of the store touched. Proof: an S3 token cell. Residual exposure, not live for a deployment whose
  `scripts` is a plain directory: a linked `scripts` in a kit-driven upgrade. Raised during the S4 diff review (lens).
- **MEMORY-SKILL-CONTRACT-ARMS-PINNED-WITHOUT-LABELS** — invariant: each component arm and each pair-ensure copy
  condition is pinned with its label. Origin: `agent-workflow-memory/scripts/skill-contract.test.mjs:53-55` and
  `:82-96` pin the arms and miss the copy condition. Narrow fix: the tokens "Accepted → this ensure owns every bundled
  name, standing or absent, and the pair ensures copy nothing", "Not accepted (a project that declined the enforcement
  offer) → it writes every standing bundled name", and in both the pair and the spec-layer ensure "unless the
  component is accepted (delegated mode judges none), copy a missing". Proof: the label-swap and the "where the
  component is accepted" mutants go red. Residual exposure, not live in the shipped text: a later edit could swap the
  arms with the suite green. Raised during the S4 diff review (lens).
- **SNAPSHOT-PARTIAL-DIR-LEFT-UNNAMED-WHEN-A-LATER-BASE-SUCCEEDS** — invariant: a partial snapshot directory the rotator
  could not remove is named on every exit. Origin: `writeSnapshot` keeps the removal failure only in `failures`
  (`agent-workflow-memory/references/scripts/archive-decisions.mjs:882`), printed only when no base succeeds; a later
  base's success returns at :875 and drops it. Narrow fix: return the notes with the snapshot and log them. Proof: a
  cell whose git-dir removal fails while the temp-dir base succeeds sees the note in the output. Residual
  exposure: a leftover directory under the git dir, outside the work tree, after a failed removal there. Raised during
  the DISTRIBUTION-FILES-STAY-CURRENT S11 diff review.
- **ENSURE-EXIT-1-WITH-A-LEFTOVER-TEMPORARY-FILE** — invariant: `--ensure-current` exits 1 only when the work tree is
  byte-identical. Origin: a failed write whose temporary-file cleanup also fails leaves the `.tmp` in the work tree
  (`agent-workflow-memory/references/scripts/archive-decisions.mjs:577-584`), yet nothing marks a change, so :1370
  returns 1. Narrow fix: the cleanup-failure branch marks the change, exit 3. Proof: a cell failing both the rename and
  the removal sees exit 3. Residual exposure: two failures in a row; the leftover never ends in `.md`, so no reader takes
  it for a document. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S11 diff review.
- **ENSURE-COMBINATION-MESSAGE-ORDER** — invariant: the usage error for `--ensure-current` beside another mode flag
  names `--ensure-current`. Origin: the `--migrate --apply --dry-run` check
  (`agent-workflow-memory/references/scripts/archive-decisions.mjs:988`) runs first, so that combination with
  `--ensure-current` names only the migrate flags. Narrow fix: the ensure check first. Proof: the S13 cell with all
  four flags. Residual exposure: the exit code is 2 either way; only the message is short. Raised during the
  DISTRIBUTION-FILES-STAY-CURRENT S11 diff review.
- **SNAPSHOT-INSIDE-CHECK-DOT-DOT-PREFIX** — invariant: a temp dir inside the project root is never a snapshot base.
  Origin: `isInside` (`agent-workflow-memory/references/scripts/archive-decisions.mjs:846`) reads any relative path
  starting with `..` as outside, so a TMPDIR at `<root>/..tmp` with no usable git dir takes the snapshot inside the
  project. Narrow fix: `rel === '..' || rel.startsWith('..' + sep)`. Proof: an S9 cell with that TMPDIR exits 1.
  Residual exposure: a TMPDIR named so inside the project, off git. Raised during the DISTRIBUTION-FILES-STAY-CURRENT
  S11 diff review.
- **ROTATOR-DIRECTORY-FSYNC-EBADF-ON-AIX** — invariant: once the rename is done, a directory sync the platform does not
  support never changes the exit code. Origin: `DIRECTORY_FSYNC_UNSUPPORTED`
  (`agent-workflow-memory/references/scripts/archive-decisions.mjs:564`) leaves out EBADF, which AIX returns for an
  fsync on a read-only descriptor, the only kind a directory opens as. Narrow fix: add `'EBADF'`. Proof: a cell whose
  injected `fsyncSync` throws EBADF on a directory fd exits 0. Residual exposure: AIX hosts only. Raised during the
  DISTRIBUTION-FILES-STAY-CURRENT S11 diff review.
- **ROTATOR-TEMP-NAME-TEST-PLANTS-THE-OLD-FORM** — invariant: the suite fails when a run's temporary name stops being
  fresh per run. Origin: the cell `a temporary file a killed run left under this pid never stops the re-run`
  (`agent-workflow-memory/scripts/archive-decisions-ensure.test.mjs:427-435`) plants `<target>.<pid>.tmp`, so a fixed
  per-pid name of another form stays green. Narrow fix: leave the leftover by a real interrupted run (rename and its
  cleanup both failing), then re-run. Proof: the cell goes red with `randomBytes` dropped. Residual exposure: the code
  draws a fresh name today; only a regression would go unseen. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S11
  diff review.
- **ROTATOR-TEMP-REOPEN-UNDER-A-NO-OWNER-WRITE-UMASK** — invariant: syncing the temporary file never fails where writing
  it succeeded. Origin: the `'r+'` reopen (`agent-workflow-memory/references/scripts/archive-decisions.mjs:574`) needs
  owner write, which a umask such as 0277 removes from the new file. Narrow fix: on EACCES from the `'r+'` open, sync
  through `'r'` (POSIX accepts it; Windows has no umask). Proof: a cell creating the file 0400 exits 0. Residual
  exposure: a non-root run under a umask that strips owner write. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S11
  diff review.
- **UNCATALOGED-FAMILY-NAMES-AN-OLD-BODY-WITH-A-ROUTE** — invariant: a kit file on an unchanged older kit body is never
  named as a customization. Origin: the agent files writer and the gate hook writer keep no catalog of earlier bodies
  (`agent-workflow-kit/tools/cheap-agents.mjs:199`, `agent-workflow-kit/tools/gate-hook.mjs:112`), so under the
  no-question rule an older body and a differing one read alike and both get the route line. Narrow fix: for a family
  with no catalog, the line stays neutral ("differs from the bundled body — written; a customization belongs in …").
  Carried by stories S6 and S7 when they write those families; story S16 carries it for the two hook writers, whose line
  for a differing kit hook file is `fileLine`'s state `hook` ("differs from the body the kit writes for it"), the same
  for an older body and an edited one. Raised at the epic revision (2026-10-23).
- **A-RED-BUFFER-DEEPEQUAL-EXHAUSTS-THE-HOST** — invariant: a red cell fails in bounded memory. Origin: Node 24's
  `assert.deepEqual` builds its diff on failure even with a message, printing a Buffer one byte per line, and its
  line diff takes memory of order N·D: one failed compare of a 20 KB Buffer against `null` peaks at 3.2 GB RSS,
  almost all of it outside the V8 heap (measured 2026-10-23). Red-first S12 suites compared script bodies as Buffers,
  and their HEAD run took down the 8 GB WSL host three times; S12's suites now compare sha256 digests. Still open: raw
  byte compares by `deepEqual` in older suites, e.g. `agent-workflow-kit/tools/git-hooks.test.mjs:112`,
  `:185`, `:202`, `:451` (35 suites match `deepEqual(readFileSync(`, the utf8 ones harmless). Narrow fix: a
  test-hygiene check refusing a `deepEqual` over a Buffer-valued operand, the compares moved to digests.
- **DRY-STORE-LINE-NAMES-WRITES-AND-NO-REFUSAL** — invariant: the scripts op's dry store line claims only writes that
  exist and names the refusal outcome. Origin: `agent-workflow-kit/tools/distribution-files/scripts.mjs:140`
  (`WOULD_STORE`) says the run "would run after the writes" on a dry run with nothing due, and promises "bringing the
  store current or writing nothing" where the plain run would fail `adr-store-not-current`. Narrow fix: the line reads
  `ADR store: scripts/archive-decisions.mjs --ensure-current would run last; it brings the store current, writes nothing
  when it already is, or fails this step when it refuses`, with the part and its cells. Residual: preview only; the
  upgrade never runs the dry run. Raised during the DISTRIBUTION-FILES-STAY-CURRENT S10 diff review (2026-10-23).
- **UPGRADE-STORE-RUN-TEXT-OMITS-SNAPSHOT-AND-QUIET-RELAY** — invariant: `upgrade.md` names every write of the scripts
  op's store run and says its lines are relayed only where they are. Origin:
  `agent-workflow-kit/references/modes/upgrade.md:37` lists the store run's writes without the migration snapshot (the git dir, or the OS temp dir off git), and `:47`
  says "its lines are relayed" while an `already-current` exit relays no standard output line. Narrow fix: `:37` adds
  "and snapshots the moved files into the git dir (the OS temp dir off git)"; `:47` reads "when it moves the store, its
  lines are relayed under `ADR store: `"; the byte pin in `recommendations-language-contract.test.mjs` follows.
  Residual: an omission in the agent-facing doc; the op's own lines are true. Raised during the
  DISTRIBUTION-FILES-STAY-CURRENT S10 diff review (2026-10-23).
- **ENTRY-POINTER-OLD-LINES-NAME-SLOT-AND-FRAGMENT** — invariant: no human sentence the entry-file reconcile prints
  names a slot, marker, fragment or anchor (`agent-workflow-kit/references/shared/deploy-tail.md:15`). Origin: two
  lines that predate story S18 do: the cap error `injection would push AGENTS.md to <n> lines (cap <m>) — trim the
  fragment or the file` (`agent-workflow-kit/tools/inject-methodology.mjs:177`) and the explicit form's
  `methodology slot already present and filled — nothing to do (zero-diff).` (`:412`). Narrow fix: `writing the
  pointer would push AGENTS.md to <n> lines (cap <m>) — trim the file` and `methodology pointer already present and
  filled — nothing to do (zero-diff).`, moving the machine key `isFillCapRefusal` and the chained lanes read
  (`injection would push`, `(cap `) with the words, and the cells that pin both lines. Raised by the
  DISTRIBUTION-FILES-STAY-CURRENT S18 spec review (round 1).
- **KIT-BLOCK-WRITER-IS-A-FLAT-FILE** — invariant: a module is a directory with one index as its door. Origin:
  `agent-workflow-kit/tools/inject-methodology.mjs` stands flat beside its suites' folder
  `agent-workflow-kit/tools/inject-methodology.test/`. Left by AD-283 by the approval of its
  plan: spec entry-pointers keeps the module's name, and the upgrade's run list and
  `agent-workflow-kit/references/shared/composition-handoff.md:17` call it by that path. Lifted by a revision of that
  spec that names a new command path and moves both callers. Residual not live: the layout alone, no behaviour.
- **KIT-BLOCK-WRITER-COPIES-THE-FENCE-RULES** — invariant: the fence opener and closer rules have one definition. Origin:
  `agent-workflow-kit/tools/inject-methodology.mjs:50-63` spells the rules of
  `agent-workflow-kit/references/scripts/shared/markdown-blocks.mjs`, whose door exports no fence predicate. Left by
  AD-283 by the approval of its plan: memory owns the shared module, and opening its door is a
  release of memory. Lifted by the next memory release that exports them. Residual not live: S1 and S15 of spec
  entry-pointers pin the copy's answers over open and closed fences.
- **THE-ENGINE-HOME-OF-A-THEME-IS-SPELLED-BY-ITS-READERS** — invariant: a value has one definition. Origin: the home
  `engine` of a rules theme is a private constant of `agent-workflow-kit/tools/project-rules/themes.mjs:16`, spelled
  again at `agent-workflow-kit/tools/project-rules/rules-check.mjs:316` and `agent-workflow-kit/tools/inject-methodology.mjs:185`.
  Left by AD-283 with a named fact: S15 of spec project-rules fixes the six exports of that
  module's index, the only door the writer may import, and its plan revises no such contract. Lifted by a revision that
  exports it. Residual not live: S5 of spec entry-pointers fails where the two values part.
- **A-FAMILY-MEMBER-IS-LOOKED-UP-IN-EACH-READER** — invariant: a family member is looked up by name, and its install command
  composed, in one place that every reader takes. Origin: the lookup stands at
  `agent-workflow-kit/tools/inject-methodology.mjs:18-21`, `agent-workflow-kit/tools/project-rules/rules-ensure-lines.mjs:20`,
  `agent-workflow-kit/tools/uninstall.mjs:341,668,751`, `agent-workflow-kit/tools/family-registry.mjs:702` and
  `agent-workflow-kit/bin/install.mjs:159,251`; the command is composed at `rules-ensure-lines.mjs:114`, `family-registry.mjs:714` and
  `bin/install.mjs:285,286,484,509`, and written whole at `agent-workflow-kit/tools/engine-source.mjs:124`,
  `agent-workflow-kit/tools/migration-blocks.mjs:13`, `agent-workflow-kit/tools/recommendations.mjs:1428,1436`,
  `agent-workflow-kit/tools/setup-backends.mjs:256`, `agent-workflow-kit/tools/transition/index.mjs:22`,
  `agent-workflow-kit/tools/write-lanes.mjs:202`,
  `family-registry.mjs:190-193,209,211,254` and `bin/install.mjs:275,357,364,413,527,558`. Left by AD-283 with a named fact: the package
  name has one definition, `FAMILY_MEMBERS`, and only a one-expression read of that table repeats. Lifted by a finder and
  a command composer beside the table. Residual not live: each lookup reads the one table; the commands written as whole
  literals would go stale only if a package were renamed.
- **KIT-BLOCK-TAKES-A-MARKER-FROM-A-FRAGMENT** — invariant: a composed kit block holds its two marker lines and no other. Origin:
  `composeKitBlock` of `agent-workflow-kit/tools/inject-methodology.mjs` takes an engine fragment as it is, so a fragment with a line
  that is a `workflow:kit` marker is written, and the next run refuses the file as malformed. Left by AD-283 by the
  contract's text: spec entry-pointers gives STOP three causes, and this is none of them. Lifted by a revision that adds the
  cause, with a case over such an engine. Residual not live: the S16 case of
  `agent-workflow-kit/tools/inject-methodology.test/block.test.mjs` finds no marker line in the three fragments this family ships,
  and an engine of another origin is no supported install.
- **RULES-MODE-ZERO-DIFF-OMITS-THE-CAP** — invariant: every zero-diff sentence about the entry file is true of an
  over-cap file. Origin: `docs/ai/specs/kit/project-rules/rules-mode.md:71-73` says a deployment whose pointers equal
  the engine's fragments and whose rows are current reconciles to a zero-diff no-op, while a file past 100 lines is
  the over-cap error, exit 1 (`agent-workflow-kit/tools/inject-methodology.mjs:234-236`); the gap predates story S18.
  Narrow fix: after `whose Memory Map rows are current` insert `, the file within the cap,`. Raised by the
  DISTRIBUTION-FILES-STAY-CURRENT S18 spec review (round 2).
- **MEMORY-MAP-ANCHOR-WHOLE-ROW-TEST-UNSTATED** — invariant: the anchor row's multi-line skip has one stated test.
  Origin: from story S18 a theme's row is whole by four unescaped `|` and an unescaped closing `|`
  (`docs/ai/specs/kit/project-rules/memory-map-row.md`), while the anchor's skip ("that row on more than one line")
  names no test and `agent-workflow-kit/tools/project-rules/memory-map-row.mjs:69` uses `isWhole`; an anchor broken
  after its read-when cell, ending with `|`, gets a row inserted between its halves under `isWhole`. Narrow fix: the
  anchor reason reads `it has that row on more than one line (its line does not, trailing spaces aside, end with |)`,
  or names the theme row's test, with one S28 cell. Raised by the DISTRIBUTION-FILES-STAY-CURRENT S18 spec review
  (round 2).
- **ENTRY-POINTERS-S11-BOUND-OPENS-A-BRACKET** — invariant: every slice bound a scenario names reads as one unit.
  Origin: spec entry-pointers S11's step-4 start bound is the literal `` `pointers` slot (workflow-methodology ``,
  whose `(` opens inside the scenario's own parenthetical and never closes, so a reader works out where the bound
  ends. Narrow fix: quote each bound in a code span. Raised by the DISTRIBUTION-FILES-STAY-CURRENT S18 spec review
  (round 2 re-read).
- **ENTRY-POINTER-OUTCOME-LISTS-OMIT-REFRESHED** — invariant: every shipped list of the pointers outcomes names each
  outcome the reconcile prints. Origin: a known earlier pointer prints `refreshed the <name> pointer to the current
  canon` (`agent-workflow-kit/tools/inject-methodology.mjs:284`), while the `pointers` row of
  `agent-workflow-kit/references/modes/upgrade.md:13`, its step-4 relay (`:117`) and the run-list's pointers outcomes
  (`agent-workflow-kit/tools/upgrade-runlist.mjs:26`) name no refreshed pointer; the gap predates story S18. Narrow
  fix: `refreshed` after `already present` in the three lists, moving the run-list cells
  (`agent-workflow-kit/test/upgrade-runlist.test.mjs`) and the upgrade.md byte pin
  (`agent-workflow-kit/test/recommendations-language-contract.test.mjs`). Raised by the DISTRIBUTION-FILES-STAY-CURRENT
  S18 diff review (copy pass).
- **ENTRY-POINTER-WRITE-REMOVES-A-NESTED-PAIR** — invariant: a write over a pointer never removes another pointer's
  marker. Origin: `reconcileMarkerSlot` (`agent-workflow-kit/tools/inject-methodology.mjs:226-244`) writes a differing
  slot whose content holds another slot's ordered pair (the methodology pair nested in the orchestration pair), so the
  file is written with no methodology pointer, exit 0, while its line reports the methodology pointer as landed
  (already present, filled, refreshed or written); each pair alone reads `ok`, though
  `agent-workflow-kit/references/shared/composition-handoff.md:42` names a nested slot malformed. Narrow fix: only a
  later slot whose content holds an earlier slot's marker (the methodology marker in the orchestration or autonomy
  slot, the orchestration marker in the autonomy slot) answers the error `the <label> pointer holds another pointer's
  marker — refusing to write`, the slot's STOP, with one S1 cell. Residual: only a hand-nested pair reaches
  it. Raised by the DISTRIBUTION-FILES-STAY-CURRENT S18 diff review (round 1).
- **ENTRY-POINTER-MALFORMED-STOP-CELL-READS-NO-STDERR** — invariant: a slot whose ensure answers error reads no
  fragment. Origin: the malformed-slot cell (`agent-workflow-kit/tools/inject-methodology.test.mjs:959-965`) asserts
  only a rejection and an unchanged file, so dropping the `markerSlotEnsurable` guard
  (`agent-workflow-kit/tools/inject-methodology.mjs:392`) STOPs on the absent engine instead and stays green. Narrow
  fix: run it through `runCli` with the engine absent, asserting exit 1, the `reconcile refused — expected exactly one
  start/end marker pair` line and no `engine not found`; the same for a markerless file with no anchor. Raised by the
  DISTRIBUTION-FILES-STAY-CURRENT S18 diff review (round 1).
- **MEMORY-MAP-ROW-TRAILING-SPACES-CELL-MISSING** — invariant: a whole row with spaces after its last `|` is written,
  never skipped as split. Origin: no cell of `agent-workflow-kit/tools/project-rules/memory-map-row.test.mjs:161-227`
  (S35, S37) has one, so `isOneRow` without `.trimEnd()` (`agent-workflow-kit/tools/project-rules/memory-map-row.mjs:29`)
  stays green. Narrow fix: an S35 cell over every theme's row with three trailing spaces, answering written. Raised by
  the DISTRIBUTION-FILES-STAY-CURRENT S18 diff review (round 1).
- **ORCHESTRATION-NOTE-CRLF-PRIOR-CELL-MISSING** — invariant: a note that is an earlier release's body reads prior in
  any line-end form. Origin: spec orchestration-note S1 judges every `KNOWN_PRIOR_README` entry only in its exact bytes,
  so a `readmeState` that normalizes only the current note reads a CRLF prior as differing and prints the written-over
  line with the route for a kit body. Narrow fix: S1 gains one prior entry with CRLF line ends and trailing spaces,
  answering prior. Raised by the DISTRIBUTION-FILES-STAY-CURRENT S19 spec review (round 1).
- **ORCHESTRATION-NOTE-NON-STRING-READS-TWO-WAYS** — invariant: every clause of the note's judgement gives one answer
  per input. Origin: spec orchestration-note's judgement bullet says current after `normalizeCanonical` and differing
  for a non-string value, but `normalizeCanonical` takes `String(value)`
  (`agent-workflow-kit/tools/orchestration-readme.mjs:1`), so `[CANON_README]` reads both ways; the op never meets one
  (`loadConfig` refuses a non-string `_README`, `agent-workflow-kit/tools/orchestration-config.mjs:220`). Narrow fix:
  a non-string value is differing, judged before any normalization, with one S1 cell over a one-element array. Raised
  by the DISTRIBUTION-FILES-STAY-CURRENT S19 spec review (round 1).
- **ORCHESTRATION-NOTE-RACE-LINE-UNPINNED** — invariant: the race's written line is the differing note's line with
  the seed's temp-file note after it. Origin: spec orchestration-note S3 pins the token and the file after the race,
  not its line, so a race path that drops the route or the temp-file note stays green. Narrow fix: S3 asserts the line
  ends with `NOTE_ROUTE` and, with a leftover temp file, the temp-file note follows it. Raised by the
  DISTRIBUTION-FILES-STAY-CURRENT S19 spec review (round 1).
- **NOTE-ROUTE-SENDS-TEXT-INTO-A-CAPPED-FILE** — invariant: following a route never stops the upgrade bringing a kit
  part current. Origin: `NOTE_ROUTE` and `POINTER_ROUTE` send the user's text into `AGENTS.md`, whose cap is 100 lines
  (`agent-workflow-kit/tools/inject-methodology.mjs:35`); a long note moved there can bring the file past the cap, and
  the next reconcile soft-skips the orchestration pointer (spec entry-pointers, the two chained slots). Narrow fix: the
  route sentence says a long note goes in a file of the user's own that a line beside the pointer names. Raised by the
  DISTRIBUTION-FILES-STAY-CURRENT S19 spec review (round 1).
- **ENSURE-OPS-ORCHESTRATION-COMMENTS-UNPINNED** — invariant: the module's own header and comments describe the
  orchestration op it runs. Origin: spec orchestration-note says the `ensure-ops.mjs` header and orchestration comments
  describe the rule, but no scenario reads them, so a header still naming `refreshReadme` and a still-canonical note
  (`agent-workflow-kit/tools/ensure-ops.mjs:17-19,107-110`) stays green, where distribution-files S24 pins the same
  header for the scripts rule. Narrow fix: S7 gains the header and its orchestration comments naming `readmeState` and
  no `refreshReadme`, still-canonical or customized. Raised by the DISTRIBUTION-FILES-STAY-CURRENT S19 spec review
  (round 2).
- **ORCHESTRATION-PARAGRAPH-MAY-NAME-THE-RETIRED-TOKEN** — invariant: no shipped orchestration paragraph says the op
  answers a token it never answers. Origin: spec orchestration-note S7 sets every backticked token of the closed
  vocabulary aside, `customized-preserved` included, and checks the token arm alone for that token, so a rewritten
  `agent-workflow-kit/references/modes/upgrade.md:39` keeping a tail such as "→ `customized-preserved`" stays green.
  Narrow fix: S7 and the contract's shipped-text bullet add that the orchestration paragraph names no
  `customized-preserved`. Raised by the DISTRIBUTION-FILES-STAY-CURRENT S19 spec review (last-round re-read).
- **REPO-SEARCH-OVERSIZED-FILE-ENDS-THE-WALK** — invariant: a file over the per-file bound is skipped and the walk goes
  on. Origin: `readRegularFile` sets `state.incomplete` for a file over `maxBytes`
  (`agent-workflow-kit/tools/repo-search.mjs:284-290`), and `walk` returns at once while `state.incomplete` is set
  (`:374`), so one large file (`docs/ai/history/queue-purge-archive.txt`) turns a search of the whole tree into "no
  matches" plus INCOMPLETE, exit 3. Narrow fix: the per-file skip records its own flag, reported as INCOMPLETE at the
  end, and only the result, walk and total budgets stop the walk; one cell with a large file before a matching one.
  Residual exposure, live: callers pass `--max-bytes 67108864`. Raised by the S10 plan session of
  EVERY-PROJECT-IS-LAID-OUT-BY-MEANING.
- **BRIDGES-HAVE-NO-CHOOSE-AN-OPTION-CONSULT-FORM** — invariant: a consult that asks a bridge to choose between options
  gets the choice back with a receipt. Origin: `codex-review plan` judges a plan and answers ship or revise, so a
  choice question came back as ship with no choice; `agy-review` refuses any verdict outside SHIP, SHIP WITH NITS and
  REWORK with exit 4 and no receipt (`antigravity-cli-bridge/bin/agy-review.sh:2249-2254`), so `Verdict: C` was lost.
  Narrow fix: none inside one bridge; a consult brief asks for a review verdict and puts the choice in the body.
  Residual exposure, live: each choice consult costs a re-run. Raised by the DISTRIBUTION-FILES-STAY-CURRENT S19 consult.
- **REVIEW-LOOP-COSTS-OF-THE-JEV-S13-RELEASE** — invariant: the review loop ends with no run spent on a known false
  stop. Origin, each measured on the JEV epic's S13 release (2026-10-07): (1) a codex `revise` carrying only minors is
  a recognized negative, so `review-state` vetoes it (`agent-workflow-kit/tools/review-state-judge.mjs:138,261`); (2)
  release copy written after the diff review is re-checked one sentence at a time (the re-check rule,
  `agent-workflow-engine/references/procedures.md:129-134`), three re-checks for 13 copy findings; (3) the one-run agy
  raise to 420000 bytes sits near the CLI's edge over the 240000 default (`antigravity-cli-bridge/bin/agy-review.sh:482`);
  (4) a ship verdict over a numbered Blocking item exits 4 with no receipt (`agy-review.sh:2257-2264`); (5) Fold + loop
  (`procedures.md:48`) names no stop when folds breed new states; (6) a re-check that is not ship-class goes to the
  maintainer (`procedures.md:131-133`), a stop only a human lifts. Narrow fix per item: (1) the canon tells codex to
  answer ship with minors; (2) the copy is staged and lens-read before round 1; (3) a facts file that keeps the total
  under 240000; (4) re-run once, then degrade; (5) Fold + loop names the stop the planning canon states; (6) none,
  the maintainer's rule. Residual exposure, live: each item costs a run or an ask.
  Items (1), (5) and (6) closed in kit 28.7.0 and engine 8.3.0: `procedures.md` plan-execution
  step 5 makes a verdict ship-class exactly when it lists no unsettled blocker or major, replaces a fix on a second
  finding on it or stops the work, and sends no finding to the maintainer; proof: the S29 and S30 cells of
  `agent-workflow-engine/references/procedures.test.mjs`.
- **KIT-TOOL-STOPS-OF-THE-JEV-S13-CODE-AND-RELEASE** — invariant: a kit tool's refusal names a route that works. Origin:
  (1) `run-gates --pre-review` runs no `coverage-check` (`agent-workflow-kit/tools/run-gates.mjs:105-106`), so an
  uncovered branch shows only at `--final`, after the council; (2) `--write-baseline` lists files through
  `git ls-files -s` (`agent-workflow-kit/tools/source-size-scope.mjs:64`), so a new untracked file is left out and the
  record under-counts it; (3) `dispatch open --retry-of` refuses a retry whose brief was stamped on a newer checkpoint
  (`agent-workflow-kit/tools/dispatch-store-read.mjs:211`) and names no route, while a fresh thread at retry index 0
  on the new checkpoint works. Narrow fix per item: (1) `--pre-review` prints the `coverage-check.mjs --check` line to
  run next; (2) the baseline writer names untracked files under a declared root; (3) the refusal names the fresh
  thread. Residual exposure, live: each costs a late red or a lost retry. Raised by the JEV S13 code session.
  Item (2) closed in story S1 of THE-SIZE-PRACTICE-STOPS-ON-A-DESIGN-SIGNAL-AND-CAN-PAUSE (2026-11-13): every check,
  regeneration and override asks git for the work tree's state and warns, naming them, of the untracked paths it would
  judge that the index-based scope did not include (`agent-workflow-kit/tools/source-size-scope.mjs:105`,
  `source-size-report.mjs:192`); proof `agent-workflow-kit/tools/source-size/scope-report.test.mjs` (S67).
- **KIT-APPLY-MEETS-THE-HARNESS-DIALOG** — invariant: a kit apply the user said yes to in chat reaches the user only as
  the harness's own consent. Origin: the sandbox protects `.claude/` (its settings files, skills and hooks), so an
  apply into it meets the harness dialog. Narrow fix: none the kit can make alone; a route with no dialog needs a
  narrow allow rule and a kit-writer exclusion, which is the maintainer's call. Residual exposure, live: one harness
  dialog per such apply. Raised by the S6 spec session of EVERY-PROJECT-IS-LAID-OUT-BY-MEANING.
- **COMMIT-HOOK-RUNS-THE-HOST-KIT-CHECKS** — invariant: a release that changes what the hook's checks read is told so
  before its own commit. Origin: the rules and layout lines name the tools path of the kit that wrote them
  (`agent-workflow-kit/tools/git-hooks.mjs:71-72`, `TOOLS`), in this repository the host install
  (`.git/hooks/pre-commit:17-18`, `~/.claude/skills/agent-workflow-kit/tools/…`), so the commit of a kit release runs
  the previous release's checks over the new tree; nothing says so before `release-run` reaches its commit stage.
  Narrow fix: `release-run --plan` names the hook lines whose tool differs from the repository's own and the host
  refresh that clears them. Residual exposure, live: the 19.4.0 release stopped at `commit` until a record went back
  with its reason and the host refresh; at kit 20.0.0 the host 19.5.0 rules check refused the moved record (`theme
  communication is not in the registry`) until the work-tree kit was installed on the host before the commit, the
  maintainer's choice. Raised by the S10-S12 release of EVERY-PROJECT-IS-LAID-OUT-BY-MEANING.
- **STANDALONE-HOOK-LINE-SKIPS-A-LINKED-HOOK** — invariant: after memory's standalone move removes the flat files, every
  managed hook that still names them gets a line naming the switch. Origin: the lens, round 1 of the KIT-SCRIPTS S5 spec
  review: spec standalone-scripts' hook line prints nothing for a symlinked or unreadable `pre-commit`, while the
  installer reads through links and treats such a hook as managed
  (`agent-workflow-memory/references/scripts/git-hooks/install-git-hooks.mjs:186-188`; the kit's `unreadable` state at
  `agent-workflow-kit/tools/git-hooks.mjs:105-111`). Narrow fix: a link or an unreadable hook is named with the switch
  command as the user's to check. Residual exposure, NOT live: unreleased, and memory's installer writes a regular hook.
- **ENGINE-INSTALLER-HOME-DOES-NOT-CONVERGE** — invariant: every family installer converges its skill home to its
  package. Origin: the KIT-SCRIPTS S8 author (2026-10-30): the engine's copy is additive
  (`agent-workflow-engine/bin/install.mjs:147`, its help "init is additive" at `:200`), so a file the engine package no
  longer carries stays in its home. Narrow fix: the engine installer takes the prune canon story S8 places in memory,
  by a generated copy as the kit does. Residual exposure, live but inert: no engine release has dropped a file a reader
  resolves by glob.
- **PLAN-SHAPE-ASKS-A-RAISE-THE-WRITER-WILL-NOT-RECORD** — invariant: plan-shape asks a reasoned baseline raise only
  for a size the source-size writer records. Origin: the KIT-SCRIPTS S9 spec review (2026-10-30): `plan-shape.mjs:302-305`
  refuses a `modify` budget above the cap with no `--write-baseline --reason` bullet naming the path, while the writer
  keeps no record for a size inside the tolerance band (`source-size-ratchet.test.mjs:286,290`), so a plan for an
  in-band file (426 of 400 + 10%) must carry a raise bullet that records nothing. Narrow fix: the budget-cap check takes
  the band's ceiling (cap × (1 + tolerance)) for an unrecorded file. Residual exposure, live but inert: the bullet is
  worded as a no-op and the check passes. Closed by subtraction in S1 of A-PLAN-CARRIES-NO-LINE-COUNTS (2026-11-23):
  the `budget-cap` check and the raise-bullet reader are gone from `agent-workflow-kit/tools/plan-shape.mjs`, so no
  plan is asked a raise and a record is the size practice's alone. Proof: plan-review-loop S9
  (`agent-workflow-kit/tools/plan-shape.test.mjs:220`).
- **MEMORY-RERUN-LINE-HAS-NO-DEFAULT-HOME-CELL** — invariant: memory's re-run line over its default home is the bare
  command. Origin: the lens, round 1 of the KIT-SCRIPTS S8 code review (2026-10-30): the recovery-command case loops
  only `--dir` and `env` (`agent-workflow-memory/bin/install.test.mjs:305`), so a `fromDefault` of constant `false` at
  `agent-workflow-memory/bin/install.mjs:277` passes every memory case. Narrow fix: a `default` route cell as the kit's
  at `agent-workflow-kit/tools/payload-prune.test.mjs:476-500`. Residual exposure, NOT live: the code is right.
- **REPORTER-PATH-OF-A-TEST-DECLARED-IN-A-HELPER** — invariant: a failing test's path of names holds every enclosing
  test, those declared in another module included. Origin: codex 4 and the lens 6, round 1 of the
  TEST-GATES-PRINT-ONLY-THEIR-FAILURES S1 spec review (2026-10-31): a test's `file` is where its `test()` call stands,
  so a test a shared helper declares inside a suite keys a name stack with none of its suites
  (`docs/plans/SHORT-GATE-OUTPUT-proto/reporter.mjs:69-72,80`). Narrow fix, once measured: one stream-wide stack by
  nesting, if the runner never interleaves files' `test:start` events. Residual exposure, live once S1 lands: the block
  still names the file, line, cause and code line.
- **REPORTER-NO-SUMMARY-RED-RUN-WITH-ZERO-COUNTS** — invariant: a red run never reads green, on every Node the kit
  supports. Origin: the lens's re-read of round 2 of the same spec review (2026-10-31): with no closing `test:summary`
  the reporter's verdict comes from the closing counts (test-reporter.md "A red run never reads green"), and a red run
  whose only cause is an error a test's work threw after it ended can count `fail 0` (the facts measured on Node 24 in
  `docs/plans/TEST-GATES-PRINT-ONLY-THEIR-FAILURES-S1-folds-r1-handoff.md`). Narrow fix: measure once on Node 22.0.0
  whether the closing summary arrives; if it does, the branch is synthetic only and the row closes. Residual exposure,
  live once S1 lands, only on a Node whose runner sends no closing summary, if one exists.
- **KIT-FOLDER-KEEPS-A-DROPPED-FAMILY-FILE** — invariant: after an upgrade a deployment's kit folder holds no file the
  family manifest no longer names as deployed. Origin: codex and the Fable seat, round 1 of the TEST-GATES-PRINT-ONLY-
  THEIR-FAILURES S1 coverage consult (2026-10-31): the specs op and memory's `kit-folder.mjs` only write, and
  `retired.mjs` removes flat `scripts/` files alone, so a family file the manifest renames or drops stays in
  `scripts/agent-workflow/` for good, run by a bare `node --test` if its name matches a test pattern. Narrow fix: the
  ops remove a kit-folder file that carries a body the kit shipped and the manifest no longer names, with one cell per
  op. Residual exposure, NOT live: no shipped family file was ever renamed or dropped; S1's rename removes this
  repository's untracked old copy by hand.
- **KIT-FOLDER-WRITE-ORDER-TIES** — invariant: the kit folder's write order is a total order. Origin: agy, the same
  round: `agent-workflow-memory/scripts/kit-folder.mjs:79` compares write keys with `< ? -1 : 1`, never 0, so two
  files of the `test-reporter` module (one key `run.mj`) would sort by engine order. Narrow fix: tie-break on the
  path; proof: a two-file module fixture in `kit-folder.test.mjs`. Residual exposure, NOT live: the module deploys one
  file.
- **JEV-ASK-POSTURE-LINE-WRITTEN-WITH-THE-OUTCOME** — invariant: the judge's posture line reaches stderr before the
  request is sent (spec bridges/typesafe-jev-bridge, part answer, "The output"). Origin: the JEV S2 plan review and
  codex in the S2 diff review (2026-11-05): `typesafe-jev-bridge/bin/jev-client.mjs:146` composes the line before the
  request, but `runJudgeCli` returns it prefixed to the outcome and the entry (`:154-155`) writes both after the exchange.
  Narrow fix: `runJudgeCli` takes a stderr writer and writes the line before it calls the transport; the entry passes
  the process's stderr. Proof: an S11 cell whose transport asserts the writer already holds the posture line when it
  is called. Residual exposure, NOT live: the line still opens stderr ahead of the outcome; only its timing differs,
  by at most the 10 s bound.
- **JEV-ASK-CLIENT-ERROR-PATH-MINORS** — invariant: every exit line names the class the exit table gives it, in one
  clean line, and no exported helper throws on input its callers may pass. Origin: the JEV S2 diff review
  (2026-11-05), lens and agy: (1) `typesafe-jev-bridge/bin/jev-client.mjs:149-151` maps an unexpected throw inside
  `runJudgeCli` to exit 8, a failure before any status, also before the posture line; (2) `:57-61` ends a cyclic
  cause chain in `caused by ` with an empty tail; (3) `:63` `keyIsSet` throws on a nullish `env`; (4) codex, round 2:
  `:111` maps a failure of `response.text()` (`:91`) after a 2xx status to exit 8 as well. Narrow fixes: (1) a spec
  revision gives the closed exit table an internal-error class and the catch maps to it, and S11's defect cell moves
  to that class; (2) the cycle stops the join, not the text; (3) `env?.[variable]`; (4) a body that fails to arrive
  after its status exits 6. Proof: one client cell each. Residual exposure, NOT live: nothing reachable throws in
  `runJudgeCli`, `fetch` builds no cyclic cause, every caller passes an object, and a cut body still exits non-zero
  with one scrubbed line.
- **SHIPPED-BRIDGE-LISTS-NAME-EVERY-BRIDGE** — invariant: every shipped kit line that says which bridges the kit
  bundles, detects or never places by `init` holds for every family bridge. Origin: the lens, round 1 of the JEV S17
  diff review (2026-11-06): `agent-workflow-kit/README.md:385` named two bridge mirrors while the tarball carries
  three; `:309`, `:224` and `agent-workflow-kit/tools/commands.mjs:106` listed codex and agy alone. Narrow fix: the four
  lines name the judge; proof: `readme-structure.test.mjs` "the kit README and help name every bundled bridge", red on
  the old four lines, green after. Residual exposure, NOT live: a by-name scan for `codex / agy` also hits
  `agent-workflow-kit/README.md:271` (the codex and agy hard timeouts) and `references/modes/worktrees.md:270` (the codex and agy review
  wrappers), both true of those two alone, and no other bridge-roster list was found.
- **JEV-S17-STALE-COMMENTS-AND-EXIT-8-EXAMPLES** — invariant: a fact a comment or a table states is true of the tree.
  Origin: the lens, the same round: `agent-workflow-kit/tools/family-registry.mjs:5` says KNOWN_BACKENDS holds 2
  bridges and `:13` that the drift guard pins 5 manifests (6 since S17); `agent-workflow-kit/tools/jev-facts.mjs:4-5`
  lists its importers without the detector; `typesafe-jev-bridge/SKILL.md:69`'s exit-8 examples omit a proxy refusing
  the tunnel (bridge spec revision 2). Narrow fix: the counts and the importer list corrected or dropped, the exit-8
  row names the refused tunnel. Proof: a read of each line. Residual exposure, NOT live: comments and an example list;
  no reader acts on them.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE-TREE** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/core-evidence-tree.mjs`, edited 2026-12-27 by the repair of the commit guard's moved
  parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted
  by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (3), a name in
  the wrong case (1), `let` (8), a block nested past two (7), more than two parameters (5); judged by a read: short
  names (`r`, `b`, `n`, `fd`), comments that tell history or restate code. Narrow fix: none, the repair may hold only
  what keeps its promise. Direction: the next story that edits this file for its own work brings the whole file to the
  rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE-STORE-READ** — invariant: a file meets every code rule and layout rule whole.
  Origin: `agent-workflow-kit/tools/core-evidence-store-read.mjs`, edited 2026-12-27 by the repair of the commit
  guard's moved parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they
  are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file
  (1), a name in the wrong case (1), `let` (3), a block nested past two (3), a nested conditional (3); judged by a
  read: short names (`r`, `v`, `k`, `i`), comments that tell history. Narrow fix: none, the repair may hold only what
  keeps its promise. Direction: the next story that edits this file for its own work brings the whole file to the
  rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/core-evidence.mjs`, edited 2026-12-27 by the repair of the commit guard's moved parent
  (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the
  kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (1), a block nested
  past two (4); judged by a read: a header comment that holds a contract the spec now states. Narrow fix: none, the
  repair may hold only what keeps its promise. Direction: the next story that edits this file for its own work brings
  the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE-SUMMARY** — invariant: a file meets every code rule and layout rule whole.
  Origin: `agent-workflow-kit/tools/core-evidence-summary.mjs`, edited 2026-12-27 by the repair of the commit guard's
  moved parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are;
  counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (1), a
  name in the wrong case (2); judged by a read: short names (`s`, `r`, `b`, `d`), comments
  that tell history. Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next story that
  edits this file for its own work brings the whole file to the rules. Residual exposure, NOT live: form, not
  behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-FLOW-DELTA-PROOF** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/flow-delta-proof.mjs`, edited 2026-12-27 by the repair of the commit guard's moved parent
  (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the
  kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (1), a name in the
  wrong case (3), `let` (5), more than two parameters (5); judged by a read: short names (`out`, `rel`, `st`, `ig`), a file
  that holds more than one concern. Narrow fix: none, the repair may hold only what keeps its promise. Direction: the
  next story that edits this file for its own work brings the whole file to the rules. Residual exposure, NOT live:
  form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-RUN-GATES** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/run-gates.mjs`, edited 2026-12-27 by the repair of the commit guard's moved parent (kit
  28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the kit's
  lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (2), a name in the wrong
  case (2), `let` (16), a block nested past two (66), more than two parameters (2); judged by a read: a file far past
  one concern, short names, comments that tell history. Narrow fix: none, the repair may hold only what keeps its
  promise. Direction: the next story that edits this file for its own work brings the whole file to the rules.
  Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-COMMIT-GUARD** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/commit-guard.mjs`, edited 2026-12-27 by the repair of the commit guard's moved parent (kit
  28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the kit's
  lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (2), a name in the wrong
  case (1), `let` (4), a block nested past two (2); judged by a read: a file past one concern, short names (`r`, `a`, `i`),
  comments that tell history. Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next
  story that edits this file for its own work brings the whole file to the rules. Residual exposure, NOT live: form,
  not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE-TREE-TEST** — invariant: a file meets every code rule and layout rule whole.
  Origin: `agent-workflow-kit/tools/core-evidence-tree.test.mjs`, edited 2026-12-27 by the repair of the commit
  guard's moved parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they
  are; the lint counts none; judged by a read: short names (`dir`, `p`), patterns where the whole value is known,
  folders left behind by a failed case. Narrow fix: none, the repair may hold only what keeps its promise. Direction:
  the next story that edits this file for its own work brings the whole file to the rules. Residual exposure, NOT
  live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE-STORE-READ-TEST** — invariant: a file meets every code rule and layout rule
  whole. Origin: `agent-workflow-kit/tools/core-evidence-store-read.test.mjs`, edited 2026-12-27 by the repair of the
  commit guard's moved parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout
  as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (1); judged
  by a read: short names (`r`, `v`, `rp`, `dg`), many checks in one case. Narrow fix: none, the repair may hold only
  what keeps its promise. Direction: the next story that edits this file for its own work brings the whole file to the
  rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/core-evidence.test.mjs`, edited 2026-12-27 by the repair of the commit guard's moved
  parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted
  by the kit's lint in `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (1); judged by a read: short
  names (`fp`, `r`), patterns where the whole line is known, folders left behind by a failed case. Narrow fix: none,
  the repair may hold only what keeps its promise. Direction: the next story that edits this file for its own work
  brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher
  count.
- **OLD-RULE-BREAKS-IN-CORE-EVIDENCE-HARNESS-TEST** — invariant: a file meets every code rule and layout rule whole.
  Origin: `agent-workflow-kit/tools/core-evidence-harness.test.mjs`, edited 2026-12-27 by the repair of the commit
  guard's moved parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they
  are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file
  (1), a name in the wrong case (1); judged by a read: short names (`g`, `dir`, `over`), the store path written
  out, comments that tell history. Narrow fix: none, the repair may hold only what keeps its promise. Direction: the
  next story that edits this file for its own work brings the whole file to the rules. Residual exposure, NOT live:
  form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-RUN-GATES-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/run-gates.test.mjs`, edited 2026-12-27 by the repair of the commit guard's moved parent
  (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the
  kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (22), a name in the
  wrong case (26), `let` (8), more than two parameters (10); judged by a read: a file far past one concern, short
  names, patterns where the whole value is known. Narrow fix: none, the repair may hold only what keeps its promise.
  Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual
  exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-COMMIT-GUARD-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/commit-guard.test.mjs`, edited 2026-12-27 by the repair of the commit guard's moved parent
  (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the
  kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (1), a name in the
  wrong case (4), `let` (4), more than two parameters (2), a name used before its definition (3); judged by a read: a
  file past one concern, short names (`g`, `fp`), imports in the middle of the file, patterns where the whole line is
  known. Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next story that edits this
  file for its own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint
  gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-COMMIT-GUARD-CONTENT-FREE-TEST** — invariant: a file meets every code rule and layout rule
  whole. Origin: `agent-workflow-kit/tools/commit-guard-content-free.test.mjs`, edited 2026-12-27 by the repair of the
  commit guard's moved parent (kit 28.14.1), whose approved plan leaves the old breaks of its unmoved text and layout
  as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an
  entry file (2), a name in the wrong case (2), `let` (2), more than two parameters (1); judged by a read: short names
  (`g`, `gs`, `gv`), a copy of the guard suite's fixture builders. Narrow fix: none, the repair may hold only what
  keeps its promise. Direction: the next story that edits this file for its own work brings the whole file to the
  rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **READ-HEAD-INSTANT-TAKES-A-DAMAGED-HEAD-FOR-A-BRANCH-WITH-NO-COMMIT** — invariant: a branch with no commit is
  proven, never read out of a failure. Origin: `readHeadInstant`
  (`agent-workflow-kit/tools/dispatch-store-read.mjs:86-100`) answers `unborn` when `git status --porcelain=v2
  --branch` says `# branch.oid (initial)`; measured 2026-12-27 on git 2.53.0, git says the same for a branch file that
  holds garbage, is empty or cannot be read. Found while the commit guard's moved parent was repaired (kit 28.14.1);
  an independent defect, so not in that repair. Narrow fix: after the failed `log` query it takes the proof
  `readHeadCommit` of `core-evidence-tree.mjs` gives (`rev-parse` exits 1 and `symbolic-ref` exits 0), red first with
  a damaged HEAD. Proof: one row of its suite's HEAD table. Residual exposure, NOT live: only a repository whose HEAD
  is already damaged reaches it, and there git itself refuses a commit.
- **THE-SUMMARY-SHOWS-A-RED-PROOF-OF-NO-COMMIT-OVER-AN-UNREADABLE-HEAD** — invariant: a record that names no commit
  matches only a branch proven to have none. Origin: `agent-workflow-kit/tools/core-evidence-summary.mjs:57` compares a
  red-proof's `base` with the state's `base`, which is null both on a branch with no commit and over a HEAD git cannot
  read, so over a damaged HEAD a red-proof recorded before the first commit is listed under "current base". Found in the
  diff review of the commit guard's moved parent (kit 28.14.1); the released version already does it, so it is not in
  that repair. Narrow fix: the filter also asks that HEAD was read, red first with a damaged HEAD. Proof: one row of the
  S14 table in `agent-workflow-kit/tools/core-evidence.test.mjs`. Residual exposure, NOT live: only a repository whose
  HEAD is already damaged reaches it, and there the final run and the guard refuse.
- **GUARD-AND-RUNNER-SUITES-TAKE-THE-HOST-GIT-ENVIRONMENT** — invariant: a test's git commands reach only the repository
  the test made. Origin: the older fixtures of the four suites the repair met under `agent-workflow-kit/tools/` run git
  with the host's environment: `commit-guard.test.mjs` (lines 42-63, 126, 137, 180, 222, 492, 1211-1246, 1524),
  `run-gates.test.mjs` (lines 460-480, 1505, 1980), `commit-guard-content-free.test.mjs` (lines 34-38, 117) and the
  sha256 case of `core-evidence-store.test.mjs` (lines 282-296), so under an ambient `GIT_DIR` they would write to that
  repository; measured 2026-12-27 on the shared harness of the core-evidence suites, which the repair of the commit
  guard's moved parent (kit 28.14.1) closed for itself. Old text of the released suites, so not in that repair. Other
  suites of that folder do the same (`changed-surface.test.mjs:27`, `review-state-harness.test.mjs:44,58`,
  `set-flow.test.mjs:16`, `flow-store.test.mjs:26` among them), so a search comes first for every git
  spawn whose env is absent or keeps the host's `GIT_*` (a `fixtureEnv` that drops only `AW_*` keeps them).
  Narrow fix: each fixture runs git through `makeFixtureGit` of `scripts/testing/fixture-git.mjs`. Proof: under
  `GIT_DIR` of a throwaway repository neither its branch nor its config moves. Residual exposure, NOT live: it needs a
  `GIT_DIR` set around a suite run, and the commit hook, where git may set one, runs the guard and never a suite.
- **OLD-RULE-BREAKS-IN-GATES-DECLARATION** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/gates-declaration.mjs`, edited 2026-12-28 by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (kit 28.15.0), whose approved plan leaves the
  old breaks outside the lines it writes; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (3), `let` (2), an import cycle (1), more than two parameters (4);
  judged by a read: a flat file, more than one concern, short names. Narrow fix: none. Direction: the next story that edits this file for its own work
  brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-GATES-DECLARATION-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/gates-declaration.test.mjs`, edited 2026-12-28 by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (kit 28.15.0), whose approved plan leaves the
  old breaks outside the lines it writes; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (2);
  judged by a read: a flat file, short names. Narrow fix: none. Direction: the next story that edits this file for its own work
  brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-GATES-INIT** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/gates-init.mjs`, edited 2026-12-28 by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (kit 28.15.0), whose approved plan leaves the
  old breaks outside the lines it writes; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (11), `let` (1), a block nested past two (1), more than two parameters (4), a nested conditional (1), a name used before its definition (1);
  judged by a read: a file past one concern, short names, comments that tell history. Narrow fix: none. Direction: the next story that edits this file for its own work
  brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-GATES-INIT-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/gates-init.test.mjs`, edited 2026-12-28 by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (kit 28.15.0), whose approved plan leaves the
  old breaks outside the lines it writes; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (2), a name in the wrong case (23), `let` (1), a block nested past two (1), more than two parameters (2), a name used before its definition (1);
  judged by a read: a file far past one concern, short names, patterns where the whole value is known. Narrow fix: none. Direction: the next story that edits this file for its own work
  brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-DISPATCH-PUBLISH** — invariant: a file meets every code rule and layout rule whole. Origin:
  `scripts/release/dispatch-publish.mjs`, edited 2026-12-28 by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (kit 28.15.0), whose approved plan leaves the
  old breaks outside the lines it writes; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (2), `let` (9), a block nested past two (22), more than two parameters (2), a nested conditional (1);
  judged by a read: a file far past one concern, short names, `null` for empty, comments that tell history. It is the publishing path, whose rewrite does not belong in a release that also changes how a release waits. Narrow fix: none. Direction: the next story that edits this file for its own work
  brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-DISPATCH-PUBLISH-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `scripts/release/dispatch-publish.test.mjs`, edited 2026-12-28 by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (kit 28.15.0), whose approved plan leaves the
  old breaks outside the lines it writes; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (6), a name in the wrong case (12), `let` (4), a block nested past two (1), more than two parameters (1);
  judged by a read: a file far past one concern, short names, patterns where the whole value is known. It is the publishing path, whose rewrite does not belong in a release that also changes how a release waits. Narrow fix: none. Direction: the next story that edits this file for its own work
  brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **A-RELEASE-DISPATCH-NAMES-NO-COMMIT** — invariant: a publication is of the commit CI answered for. Origin: `live` of
  `scripts/release/dispatch-publish.mjs` dispatches the publish workflow on a branch, not a commit, and reads `origin`
  anew, today as before A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (2026-12-28), which put `await-ci` before it. So a
  `main` moved after the dispatcher's own check, and an `origin` moved by hand to a repository that holds the same
  commit on the same ref, publish what CI did not answer for. Narrow fix: none, both halves change a workflow input or
  the receipt. Direction: the commit is an input of the publish workflow, which refuses another checkout, and the
  receipt records the repository `push` went to. Residual exposure, NOT live: one maintainer pushes to `main`, and
  `live` refuses where the branch is not at the local HEAD when it starts.
- **WORKFLOW-TEXT-HAS-TWO-READERS** — invariant: no duplicated logic; a workflow's text has one reader every suite
  takes. Origin: `scripts/testing/package-seal.test.mjs` and `scripts/release/publish-workflow.test.mjs` each read the
  steps of `.github/workflows/` by a reader of their own, as before A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI
  (2026-12-28). Left with a named fact: one shared reader is a new module, which an approved plan takes only through
  its spec review, and joining the suites would move the bindings of fixture-isolation S9 and S10. The suites under
  `scripts/`, `scripts/release/` and `scripts/testing/` stay flat for the same reason: the approved rows and bindings
  name these paths. The workflow form that `publish-workflow.test.mjs` holds rejects the spellings its refusal cases
  name. Two false failures remain limitations of `package-seal.test.mjs`: a trailing comma in the branch list and
  deeper indentation of the publish test block both pass the form check and fail its assertions, so the spelling used in
  the live workflows is kept. The form check also rejects valid double-quoted values containing a
  backslash, including workflow input descriptions, and valid single-quoted values containing doubled single quotes.
  An inline comment after an unquoted step name passes the form check, but `publish-workflow.test.mjs` treats the
  comment as part of the name and fails to find the step.
  Further differences are recorded here, and any false pass is assessed against the contract or project rule it
  defeats. Narrow fix: none. Direction: one reader in the shared test layer. Residual exposure, NOT live: each suite
  judges the live files and goes red on the step it owns.
- **CI-SUITE-FIXTURE-SERVES-OTHER-SLICES** — invariant: a module's index is its one door, and a shared layer holds what
  several slices use. Origin: `agent-workflow-kit/tools/ci-suite/ci-suite-harness.test.mjs` holds the CI row, the
  injected clock and the answers of `gh` that five suites outside the module take past its index (the exception
  `import-through-index` in `docs/ai/kit-lint.json` names them). Left by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI
  (2026-12-28) with a named fact: the index ships to the user and its contract exports three functions, never a
  fixture. Its writer of a `/bin/sh` program also has a private twin, `writeGitShim` of
  `scripts/testing/hostile-git/shims.mjs:32`, a file that story does not touch. Narrow fix: none. Direction: the
  shared part moves to the shared test layer, as for APPROVAL-FIXTURE-SERVES-OTHER-SLICES, and the twin joins it. Residual exposure, NOT live: tests alone.
- **TWO-PNPM-CASES-RUN-ON-NO-CI-MACHINE** — invariant: every case of the suite is judged by some gate. Origin:
  `agent-workflow-kit/tools/gates-init.test.mjs:281,506` skip where `pnpm` is absent, as on every runner of
  `.github/workflows/ci.yml` (seen by name on 2026-12-27); they ran in the local full suite until
  A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI gave the suite to CI, and `local-suites` holds only suites that read an
  ignored file or an uncommitted change. Narrow fix: `pnpm` on one runner of `ci.yml`, shown by the two cases running
  there. Residual exposure, NOT live: they judge the `exec` form of the offer for pnpm, which no change touches; a
  change of `gates-init.mjs` runs the suite on this host, where `pnpm` stands.
- **THE-NO-READ-NOTE-IS-NOT-HELD-TO-NAME-ITS-VARIABLE** — invariant: a case fails on the wording its contract retired.
  Origin: `agent-workflow-kit/tools/coverage-check.test.mjs:435-444` asks the note of a run that reads no lcov for the
  final run and the word "only", so the note of coverage-check revision 4, which spoke of `--final` alone, passes;
  revision 5 (A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI, 2026-12-28) names `AW_LCOV_FILE`. The plan has no row for that
  file. Narrow fix: `assertNoRead` compares the note whole, red on the old words. Residual exposure, NOT live: the
  code carries the new words.
- **CI-SUITE-CONTRACT-FIXES-ITS-FILES-AND-EXPORTS** — invariant: a constant has one definition, and a file holds one
  concern. Origin: `scripts/release/await-ci.mjs:16-33` writes the answer tags, the look interval, the two-minute
  limit and the host that `agent-workflow-kit/tools/ci-suite/` defines; `ci-suite/runs.mjs` also holds the bounded
  calls, `ci-suite/candidate.mjs` the temporary folder. Left by A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI (2026-12-28)
  with a named fact: its approved contract lists the module's files and the three names the index exports. Narrow fix:
  none. Direction: at the contract's next revision the index exports the tags and the two durations, and `calls.mjs`
  and `temporary-folder.mjs` join the list. Residual exposure, NOT live: `await-ci.test.mjs` runs the real `findRun`
  and `waitForRun`, so a changed tag is red there.
- **TWO-SHELL-CASES-PASS-UNRUN-WHERE-THE-SHELL-IS-ABSENT** — invariant: a case that judged nothing says it was skipped.
  Origin: `jev-connect.test/shells.test.mjs:107` (fish) and `save.test.mjs:179` (zsh) return with a printed line and
  count as passed where the shell is absent. Found by the search of A-PROJECT-MAY-RUN-ITS-FULL-SUITE-IN-CI
  (2026-12-28), which touches neither file; this host has neither shell, so moving the suite to CI lost nothing. Narrow
  fix: the runner's own skip. Residual exposure, NOT live: tests alone.
- **THE-CI-CHOICE-TEXT-LEAVES-THE-USER-TO-FIND-OUT** — invariant: a text that asks for a yes tells the user what the yes does and
  what to run. Origin: the live walk of the kit user's CI route (2026-12-28, the kit of 28.15.0) over
  `agent-workflow-kit/references/modes/gates.md`, "The suite may run in CI": it names no command for arming the commit guard; it
  does not ask to name the owner, the repository and its visibility; it does not say that plain runs leave the suite out,
  that a tracked declaration publishes the kit's path, or what a git-ignored `docs/ai` changes;
  "signed in" is not "may push", and git and `gh` may use two accounts; it has no workflow example; its probe does not show that
  the row is recognised, while a plain run's `left out` line does. Narrow fix: those sentences and one workflow example in that
  section. Residual exposure, not live: the choice is never recommended, and a declaration that does not work ends red at the final
  run. Proof: the walk.
- **THE-COMMIT-GUARD-PRINTS-A-PATH-NO-PROJECT-HAS** — invariant: a printed command runs where it is printed. Origin: the same walk;
  older than the CI choice: `agent-workflow-kit/tools/commit-guard.mjs:270` prints `node agent-workflow-kit/tools/run-gates.mjs --final`,
  a path only this repository has, while the index-lag refusal prints the resolved one. Narrow fix: the resolved path in that
  refusal, red first. Residual exposure: live for a user with an armed guard and no final record, who gets a refusal that is right with a
  command that is not found. Proof: the walk.
- **A-MEMORY-REFUSAL-COUNTS-AS-A-RED-ATTEMPT** — invariant: a run refused before it starts is no red. Origin:
  `docs/ai/specs/memory/kit-command.md` promises exit 1 for a memory refusal of `run.mjs unit-tests`
  (`agent-workflow-memory/references/scripts/run.mjs:457`), so `run-gates.mjs --pre-review` records it as a red attempt
  (`agent-workflow-kit/tools/run-gates.mjs:863-880`). Narrow fix: none. Direction: the refusal has an outcome of its own, handed over
  explicitly and never by a bare exit code, its recognition covering a command with a variable prefix and flags; `--pre-review` stays not
  green and leaves the attempt unrecorded only when every gate that is not green was refused for memory, an ordinary red beside it being
  recorded as today; `--final` stays red. Residual exposure: live on a host short of memory with an armed flow, where refusals can use up
  the red attempts. Proof: read.
- **LOCAL-SUITES-RUN-OUTSIDE-THE-ADMISSION** — invariant: a test run on this host passes the memory admission first. Origin: `local-suites`
  of `docs/ai/gates.json` is a bare `node --test`. Narrow fix: the command
  `AW_LCOV_FILE= node scripts/agent-workflow/run.mjs unit-tests --test-concurrency=2 <the four suites>`, with the sentence of
  `docs/ai/specs/testing/suite-list.md`; before the switch it is shown that a refusal comes before any test starts, that the final lcov
  comes from CI alone and that the CI run's file survives. Residual exposure: this repository alone, four short suites. Proof: read.
- **A-WRONG-TEST-RETURNED-IN-A-REVIEW-FOLD-MEETS-TWO-TEXTS** — invariant: one case has one route. Origin: the spec review of
  A-WRITER-CHECKS-ITS-OWN-WORK (2026-12-28), older than that story, shipped with story-flow revision 19: a fold handed out in
  `diff-review` whose run returns a wrong test meets two texts of `agent-workflow-engine/references/planning.md`, *The task*: the
  paragraph that corrects it on a copy of the `tests` tree and the one that proves a test a fold asks for on the staged tree. Part
  task-run of story-flow (its bullet on a test the writer of code finds wrong) and part review-loop (its bullet Red proofs without
  records or parking) say the same two things. Narrow fix: the first sentence of the paragraph and of the bullet names the `code`
  stage, and the staged-tree sentence names a test a run returns as wrong in `diff-review`, as does the exception in part review-loop.
  Residual exposure, not live: the orchestrator settles it either way, and the final gate judges the tree. Proof: read.
- **STAGE-RENDER-SUITES-DEFINE-STAGE-IDS-AGAIN** — invariant: one definition per constant. Origin: the stage ids, the gated
  list and the kit and engine roots stand in `agent-workflow-kit/tools/stage-render/harness.test.mjs` and again in
  `cli.test.mjs:44-52,119-120` and `index.test.mjs:17-18` beside it; found by the self-review of A-WRITER-CHECKS-ITS-OWN-WORK
  (2026-12-28). Narrow fix: both suites import them from the harness. Residual exposure, not live: tests alone. Proof: read.
- **KIT-LINT-ITEM-CALLS-AN-EMPTY-FILE-SET-A-FAILED-PROBE** — invariant: a skip names its real reason. Origin: in a project
  whose only JS and TS files are the kit's own under `scripts/agent-workflow/`, the advisor prints "skipped item kit-lint —
  probe failed: the run file set is empty", and its verdict says "optimality NOT attested" on every run until the project has
  a JS or TS file. `judgeProject` of `agent-workflow-kit/tools/kit-lint-adopt/probe.mjs` answers `no-files` only when the
  tracked files are empty too; `agent-workflow-kit/tools/advisor-skip/index.mjs:15` adds "probe failed". Seen on the upgrade
  walk of the same story (2026-12-29). Narrow fix: with no kit-lint record and only kit paths among the tracked files the
  answer is `no-files`, `docs/ai/specs/kit/kit-lint-adopt/advisor.md` and its S16 revised with it. Residual exposure, not
  live: a wrong word in the advisor's text, nothing is written. Proof: the advisor's output of that walk.
- **OLD-RULE-BREAKS-IN-CODEX-EXEC** — invariant: a file meets every code rule and layout rule whole. Origin:
  `codex-cli-bridge/bin/codex-exec.sh`, edited 2026-12-29 by the repair of the bridges' forced-kill message (kit 28.17.1),
  whose approved plan leaves the old breaks of its unmoved text and layout as they are; judged by a read, no lint covers
  shell: short names (`rc`, `src`, `dir`, `k`, `v`, `n`), comments that tell history or cite a decision id, several
  concerns in one file (settings, preflight, shim, run, receipt), Node programs held as text with no lint.
  Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next story that edits this file for its
  own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour.
- **OLD-RULE-BREAKS-IN-CODEX-REVIEW** — invariant: a file meets every code rule and layout rule whole. Origin:
  `codex-cli-bridge/bin/codex-review.sh`, edited 2026-12-29 by the repair of the bridges' forced-kill message (kit 28.17.1),
  whose approved plan leaves the old breaks of its unmoved text and layout as they are; judged by a read, no lint covers
  shell: short names (`rc`, `src`, `dir`, `k`, `v`, `n`), comments that tell history or cite a decision id, several
  concerns in one file (settings, preflight, change set, run, receipt), Node programs held as text with no lint.
  Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next story that edits this file for its
  own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour.
- **OLD-RULE-BREAKS-IN-AGY-RUN** — invariant: a file meets every code rule and layout rule whole. Origin:
  `antigravity-cli-bridge/bin/agy.sh`, edited 2026-12-29 by the repair of the bridges' forced-kill message (kit 28.17.1),
  whose approved plan leaves the old breaks of its unmoved text and layout as they are; judged by a read, no lint covers
  shell: short names (`rc`, `src`, `dir`, `k`, `v`, `n`), comments that tell history or cite a decision id, settings,
  preflight and run in one file.
  Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next story that edits this file for its
  own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour.
- **OLD-RULE-BREAKS-IN-AGY-RUN-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `antigravity-cli-bridge/bin/agy.test.mjs`, edited 2026-12-29 by the repair of the bridges' forced-kill message (kit 28.17.1),
  whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (9), a name in the wrong case (8), `let` (2),
  a block nested past two (4), more than two parameters (3), a name used before its declaration (2); by a read: short names (`r`).
  Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next story that edits this file for its
  own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour.
- **CODEX-SUITES-WRITE-THE-ERROR-PREFIX-TWICE** — invariant: one definition per constant. Origin: the bridges' forced-kill repair (kit
  28.17.1, 2026-12-29) gave `codex-cli-bridge/bin/codex-wrapper-harness.test.mjs` the constants `WRAPPER_ERROR_PREFIX` and `RECEIPT_TAIL`, while
  `codex-cli-bridge/bin/codex-exec.test.mjs:70` writes the text of the first as a literal and `:39` holds the text of the second, `exec receipt:`, as
  `EXEC_RECEIPT_PREFIX`; that file is outside what the repair may edit. Narrow fix: the harness exports the error prefix and the receipt prefix, builds
  `RECEIPT_TAIL` from the latter, and the suite takes both. Residual exposure, NOT live: tests alone. Proof: read.
- **A-RULES-FAILURE-NAMES-THE-RECORD-TWICE** — invariant: a failure line names each file the run already wrote once. Origin,
  by the lines of kit 28.17.1, before the op's text moved to `rules-ensure-lines.mjs`:
  `agent-workflow-kit/tools/project-rules/rules-ensure.mjs:214` adds the record's path once per theme whose entry it writes and
  `:174` joins the list as it is, so a run that lays three themes with no local rules file and no record, the third one's write
  refused, prints the path of `effective/sources.json` twice. Narrow fix: name each path once, red first. Residual exposure, not
  live: the line is right, only longer. Proof: read at a spec review (2026-12-29).
- **OLD-RULE-BREAKS-IN-CODEX-MODEL-POSTURE-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `codex-cli-bridge/bin/codex-model-posture.test.mjs`, edited 2026-12-30 by the repair of the killed catalog read (kit 28.19.1),
  whose approved plan leaves the old breaks of its unmoved text and layout as they are; the lint counts none; by a read: the exit
  code `'3'` of the row "a failing read" has no name and is written again inside its reason; the check of the S10 table keeps only
  the lines of standard error that hold "catalog", so a second warning line without that word would pass, though S10 allows one line;
  patterns and membership checks stand where the whole refusal text is known.
  Narrow fix: none, the repair may hold only what keeps its promise. Direction: the next story that edits this file for its
  own work brings the whole file to the rules. Residual exposure, NOT live: both wrappers print one line today.
- **AGY-SUITES-DEFINE-THE-SAME-NAMES-IN-SEVERAL-FILES** — invariant: one definition per constant, helper and fixture. Origin: the self-review and the diff review of commit `1586321e`, 2026-12-31; left there since the only shared home is a file that change could not edit.
  The agy test suites write the same definitions in several files: the command names `agy`, `agy-run`, `timeout` and `gtimeout` (agy-review-harness, agy-review, agy-model-posture, agy-model-report, agy-jev, agy-review-model-screen, agy.test), the file names
  `agy-catalog.sh` and `agy.sh` (agy-jev, agy-model-posture, agy-model-report, agy-review, agy.test), the command name `agy-review` (agy-model-posture, agy-model-report, agy-review), the direct run's arguments `['a probe prompt']` (agy-jev, agy-model-posture,
  agy-model-report), the banner opening `review posture: ` and the helper that places a bridge copy (agy-model-posture `copyPlacedBridge`, agy-model-report `placeBridge`). Narrow fix: one definition of each in `antigravity-cli-bridge/bin/agy-review-harness.test.mjs`.
  Residual exposure, NOT live: tests alone. Proof: read.
- **CODEX-MODEL-REPORT-TEST-KEEPS-A-PLURAL-NAME-FOR-ONE-STRING** — invariant: only a collection carries a plural name. Origin: `codex-cli-bridge/bin/codex-model-report.test.mjs:35`, `REROUTE_WORDS` holds one string; the approved plan of commit `1586321e` gave that name, so it stayed.
  Narrow fix: rename it in the next change of that file. Residual exposure, NOT live: a name in a test. Proof: read.
- **DOCS-INDEX-COUNTS-GIT-IGNORED-SCRATCH-FOLDERS** — invariant: the docs index lists the project's own files. Origin: `scripts/agent-workflow/docs-size/check-docs-size.mjs:59`, `SKIP_DIRS` leaves out neither `.test-repos/` nor a linked work tree, so `docs/ai/index.md` lists a leftover
  `.test-repos/codex-model-posture-6dqPfw/sb-eJKcT1/repo/AGENTS.md`, and `--check-index` goes red while a codex suite runs beside it (seen 2026-12-31, green when run apart). Narrow fix: the walk leaves out what git ignores, red first. Residual exposure: a false red of one gate when a codex suite
  runs at the same time; until the fix the two are not run together. Proof: the red run and the code.
- **OLD-RULE-BREAKS-IN-JEV-GUIDE** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/jev-guide.mjs`, edited 2026-12-31 by JEV-GUIDE-ADVISES-DROPPED-USES (kit 28.20.0), whose approved plan leaves
  the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the
  environment read outside an entry file (1), a name in the wrong case (2), more than two parameters (5); judged by a read: a flat file
  beside its own `jev-guide.test/` folder, an import nothing uses (`basename`, `:5`), short names (`io`, `err`, `arg`), a nested conditional
  written with spreads. Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the
  rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-JEV-GUIDE-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/jev-guide.test.mjs`, edited 2026-12-31 by JEV-GUIDE-ADVISES-DROPPED-USES (kit 28.20.0), whose approved plan
  leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the
  environment read outside an entry file (1), a name in the wrong case (4), more than two parameters (1); judged by a read: a flat file,
  short names (`io`, `err`, `tmp`), mutable state at the top level (`made`, `cells`), patterns where the whole sentence is known (S11).
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual exposure,
  NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-COMMANDS** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/commands.mjs`, edited 2026-12-31 by JEV-GUIDE-ADVISES-DROPPED-USES (kit 28.20.0), whose approved plan leaves
  the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: a name in
  the wrong case (4); judged by a read: a flat file, header comments that tell history and restate the code (`:2-20`). Narrow fix: none.
  Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual exposure, NOT live: form,
  not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-RECOMMENDATIONS-LANGUAGE-CONTRACT-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/test/recommendations-language-contract.test.mjs`, edited 2026-12-31 by JEV-GUIDE-ADVISES-DROPPED-USES (kit
  28.20.0) and 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0), by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0) and on 2027-01-02 by
  APPLY-ALL-ROUTE-LETS-ONE-APPLY-VOID-ANOTHER-CHECK, whose approved plans leave the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (27), a block nested past two (2), more than two parameters (3), a nested
  conditional (1); judged by a read: one file far past one concern (its size stands as an exception in `docs/ai/source-size.json`), a test
  apart from the module it checks, short names, checks another case already makes over the same text (the worktrees-dir literals, for one), a slice
  of one posture note written out beside `readPostureNote`, which wraps it, child runs of `recommendations.mjs --help` beside its direct call, comments that tell
  history or are false today, an assertion's label that is false today, and a title that retells its scenario and cites lines of other files that have
  moved; these are kinds, their places not listed whole. Narrow fix: none. Direction: the next story that edits this file for its own
  work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-THE-KIT-README** — invariant: a fact is written once, and a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/README.md`, two table rows edited, the jev row 2026-12-31 by JEV-GUIDE-ADVISES-DROPPED-USES (kit 28.20.0) and the recommendations row 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text as they are; judged by a read: 17 lines over 1000 bytes, all rows of the command table, and rows
  that retell each mode's own doc, with no check that the two agree. Narrow fix: none. Direction: the next story on the README's command
  table takes its rows from one definition. Residual exposure, NOT live: a row can fall behind its mode doc; the jev
  row and its mode doc agree today.
- **OLD-RULE-BREAKS-IN-THE-JEV-MODE-DOC** — invariant: a fact is written once. Origin: `agent-workflow-kit/references/modes/jev.md`,
  edited 2026-12-31 by JEV-GUIDE-ADVISES-DROPPED-USES (kit 28.20.0), whose approved plan leaves the old breaks of its unmoved text as they
  are; judged by a read: its exit table retells the guide's `HELP`, and its opening retells the invariants line of the same doc. Narrow fix:
  none. Direction: the next story that edits this doc for its own work settles which copy stays. Residual exposure, NOT live: both copies
  agree today; `agent-workflow-kit/tools/jev-guide.test.mjs` pins the invariants line, no case compares the two exit tables.
- **OLD-RULE-BREAKS-IN-THE-RECOMMENDATIONS-MODE-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/modes/recommendations.md`, edited 2026-12-31 by JEV-GUIDE-ADVISES-DROPPED-USES (kit 28.20.0) and
  2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0), by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0) and on 2027-01-02 by
  APPLY-ALL-ROUTE-LETS-ONE-APPLY-VOID-ANOTHER-CHECK, whose approved plans leave the old breaks of its unmoved text as they are; judged by a read: 25 lines over 1000 bytes, one paragraph per
  posture note, and one doc for the advisor's steps, the consent routes and every item's note; the re-reading of the naming exceptions
  written out here (:43) and again in upgrade.md (:59); the slip `NO no ack renders` stands twice (:20, :38),
  the first pinned by that suite (:132, `WORKTREES_LANE_SENTENCE`). Narrow fix: none. Direction: the next story
  that edits this doc for its own work splits it along those seams. Residual exposure, NOT live: form, not behaviour; the mode's byte
  budget is checked by `agent-workflow-kit/test/recommendations-language-contract.test.mjs`.
- **JEV-GUIDE-NOT-SEEN-LINES-ADMIT-AN-EXTRA-LINE** — invariant: STEP 2 of the Jev guide holds exactly the lines the part jev-steps states.
  Origin: read at the spec review of JEV-GUIDE-ADVISES-DROPPED-USES, 2026-12-31, older than that change: where no skill is found, S4 matches
  only the first of the "not seen" lines by a pattern (`agent-workflow-kit/tools/jev-guide.test/marks.test.mjs:278`) and S2 only searches for
  the others (`:195-202`). Input: a line added among them in `NOT_SEEN` of `agent-workflow-kit/tools/jev-guide.mjs`; both cases stay green.
  Narrow fix: S4 compares those lines whole, by equality, in the cells with nothing found. Residual exposure, NOT live: the guide prints the
  lines the contract states today. Proof: read.
- **OLD-RULE-BREAKS-IN-RECOMMENDATIONS** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/recommendations.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (3), a name in the wrong case (12), a `let` (12), a
  block nested past two (22), more than two parameters (7), a nested conditional (2), a name used before its declaration (3); judged by a
  read: one file far past one concern (its size stands as an exception in `docs/ai/source-size.json`), a flat file with its suites beside
  it, comments that tell history. Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file
  to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **ADVISOR-PICKS-THE-WITHHELD-NOTES-BY-THEIR-OPENING** — invariant: one wording has one definition every reader takes. Origin: the
  opening `script gate <id> withheld:` is composed at `agent-workflow-kit/tools/gates-init.mjs:310` and written a second time in
  `listWithheldNotes` of `agent-workflow-kit/tools/recommendations.mjs:713`, which prints the notes of the withheld scripts alone. Left by
  ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) by the user's decision: its approved plan does not edit `gates-init.mjs`.
  Narrow fix: none. Direction: each `guardWithheld` entry carries its own note, with spec `kit/coverage-producer`. Residual exposure, NOT
  live: a changed opening turns S4 and S5 of `tools/advisor-waits/waits.test.mjs` red, which run the real offer.
- **OLD-RULE-BREAKS-IN-RECOMMENDATIONS-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/recommendations.test.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (5), a name in the wrong case (45), a `let` (1), a
  block nested past two (8), more than two parameters (14), a nested conditional (6), a name used before its declaration (1); judged by a
  read: one file for every probe of the advisor (its size stands as an exception in `docs/ai/source-size.json`), short names, fixtures of
  one kind built in several places. Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole
  file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-RECOMMENDATIONS-SOURCE-SIZE-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/recommendations-source-size.test.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN
  (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (4), a name in the wrong case (11), a `let` (3); judged
  by a read: a flat file, short names (`cwd`, `seq`, `i`), mutable state at the top level, patterns where a whole sentence is known.
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual exposure,
  NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-RECOMMENDATIONS-SOURCE-SIZE-REASON-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/recommendations-source-size-reason.test.mjs`, edited 2027-01-01 by
  ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text and layout
  as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`: the environment read outside an entry file (4), a name
  in the wrong case (8), more than two parameters (2); judged by a read: a flat file apart from a module folder, abbreviated names. Narrow
  fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual exposure, NOT
  live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-WRITE-LANES** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/write-lanes.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (12), an import cycle (1), more than two parameters (1); judged by a
  read: a flat file, abbreviated names. Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole
  file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-WRITE-LANES-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/write-lanes.test.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (13); judged by a read: a flat file past its
  size limit (an exception in `docs/ai/source-size.json`), short names. Narrow fix: none. Direction: the next story that edits this file
  for its own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher
  count.
- **OLD-RULE-BREAKS-IN-DOC-PARITY** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/doc-parity.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0), whose
  approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (3), a `let` (1), more than two parameters (1); judged by a read: a flat
  file beside its own `doc-parity/` folder, comments that tell history. Narrow fix: none. Direction: the next story that edits this file
  for its own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher
  count.
- **OLD-RULE-BREAKS-IN-ADVISOR-WRITERS-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/test/advisor-writers.test.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (1); judged by a read: a test apart from the module it checks, a title
  that tells every revision, short names. Narrow fix: none. Direction: the next story that edits this file for its own work brings the
  whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-REPORT-CONTRACT-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/test/report-contract.test.mjs`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0),
  whose approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (5), more than two parameters (1); judged by a read: a test apart from
  what it checks, short names (`s`), patterns where a whole sentence is known. Narrow fix: none. Direction: the next story that edits this
  file for its own work brings the whole file to the rules. Residual exposure, NOT live: form, not behaviour; the lint gate refuses a
  higher count.
- **OLD-RULE-BREAKS-IN-THE-UPGRADE-MODE-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/modes/upgrade.md`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0), by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0) and on 2027-01-02 by
  AD-286 (kit 28.26.0) and by APPLY-ALL-ROUTE-LETS-ONE-APPLY-VOID-ANOTHER-CHECK, whose approved plans leave the old breaks of its unmoved text as they are; judged by a read: 15 lines over 1000 bytes, paragraphs
  that hold several subjects each, and the re-reading of the naming exceptions (:59) written out in recommendations.md (:43) too. Narrow fix: none. Direction: the next story that edits this doc for its own work splits it along those
  seams. Residual exposure, NOT live: form, not behaviour; the mode's byte budget is checked by `agent-workflow-kit/test/mode-budgets/`'s
  readers.
- **OLD-RULE-BREAKS-IN-THE-BOOTSTRAP-MODE-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/modes/bootstrap.md`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text as they are; judged by a read: 2 lines over 1000 bytes and paragraphs that
  hold several subjects each. Narrow fix: none. Direction: the next story that edits this doc for its own work splits it along those
  seams. Residual exposure, NOT live: form, not behaviour; the mode's byte budget is checked by `agent-workflow-kit/test/mode-budgets/`'s
  readers.
- **OLD-RULE-BREAKS-IN-THE-GATES-MODE-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/modes/gates.md`, edited 2027-01-01 by ADVISOR-OFFERS-WHAT-A-FRESH-PROJECT-CANNOT-RUN (kit 28.24.0) and by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plans leave the old breaks of its unmoved text as they are; judged by a read: 12 lines over 1000 bytes and paragraphs that hold
  several subjects each. Narrow fix: none. Direction: the next story that edits this doc for its own work splits it along those seams.
  Residual exposure, NOT live: form, not behaviour; the mode's byte budget is checked by `agent-workflow-kit/test/mode-budgets/`'s
  readers.
- **OLD-RULE-BREAKS-IN-VELOCITY-PROFILE** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/velocity-profile.mjs`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan
  leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`:
  the environment read outside an entry file (3), a name in the wrong case (4), a `let` (1), an import cycle (1), a block nested past two (1),
  more than two parameters (13), a name used before its declaration (2); judged by a read: a flat file past its size limit (an exception in
  `docs/ai/source-size.json`), comments that tell history.
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual
  exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-GATE-HOOK** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/gate-hook.mjs`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan
  leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`:
  a name in the wrong case (4), a `let` (3), a block nested past two (1), more than two parameters (5); judged by a read: a flat file past its size limit (an exception in
  `docs/ai/source-size.json`), a header that tells history.
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual
  exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-GIT-HOOKS** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/git-hooks.mjs`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan
  leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`:
  the environment read outside an entry file (2), a name in the wrong case (5), a `let` (5), a block nested past two (2), more than two
  parameters (3), a nested conditional (4); judged by a read: a flat file.
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual
  exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-VELOCITY-PROFILE-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/velocity-profile.test.mjs`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan
  leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`:
  the environment read outside an entry file (1), a name in the wrong case (17), more than two parameters (9), a name used before its
  declaration (7); judged by a read: one file far past its size limit (an exception in
  `docs/ai/source-size.json`), short names.
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual
  exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-GATE-HOOK-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/gate-hook.test.mjs`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan
  leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`:
  a name in the wrong case (12), a `let` (2), a block nested past two (3), more than two parameters (1); judged by a read: a flat file past its size limit (an exception in
  `docs/ai/source-size.json`), short names.
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual
  exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-GIT-HOOKS-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/tools/git-hooks.test.mjs`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan
  leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in `docs/ai/kit-lint-suppressions.json`:
  the environment read outside an entry file (7), a name in the wrong case (16), a block nested past two (2), more than two parameters (4),
  a nested conditional (3); judged by a read: a flat file past its size limit (an exception in
  `docs/ai/source-size.json`), the path of the hook unnamed in the older cases.
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual
  exposure, NOT live: form, not behaviour; the lint gate refuses a higher count.
- **OLD-RULE-BREAKS-IN-THE-HOOK-MODE-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/modes/hook.md`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan leaves the
  old breaks of its unmoved text as they are; judged by a read: 4 lines over 1000 bytes and paragraphs
  that hold several subjects each. Narrow fix: none. Direction: the next story
  that edits this doc for its own work splits it along its seams. Residual exposure, NOT live: form, not behaviour.
- **OLD-RULE-BREAKS-IN-THE-VELOCITY-MODE-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/modes/velocity.md`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan leaves the
  old breaks of its unmoved text as they are; judged by a read: 5 lines over 1000 bytes and paragraphs
  that hold several subjects each. Narrow fix: none. Direction: the next story
  that edits this doc for its own work splits it along its seams. Residual exposure, NOT live: form, not behaviour.
- **OLD-RULE-BREAKS-IN-THE-CONTRACTS-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/contracts.md`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan leaves the
  old breaks of its unmoved text as they are; judged by a read: 3 lines over 1000 bytes and paragraphs
  that hold several subjects each. Narrow fix: none. Direction: the next story
  that edits this doc for its own work splits it along its seams. Residual exposure, NOT live: form, not behaviour.
- **OLD-RULE-BREAKS-IN-THE-DEPLOY-TAIL-DOC** — invariant: a shipped text keeps the rules whole. Origin:
  `agent-workflow-kit/references/shared/deploy-tail.md`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose approved plan leaves the
  old breaks of its unmoved text as they are; judged by a read: 2 lines over 1000 bytes and paragraphs
  that hold several subjects each. Narrow fix: none. Direction: the next story
  that edits this doc for its own work splits it along its seams. Residual exposure, NOT live: form, not behaviour.
- **CAPTURE-ERROR-STANDS-IN-FOUR-SUITES** — invariant: a helper a second place needs has one definition. Origin: read in the tests stage
  of USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), older than it: `captureError`, which returns what an operation throws, stands privately in
  `agent-workflow-kit/tools/attribution.test.mjs:72`, `cheap-agents-executor.test.mjs:65`, `source-size/red-block.test.mjs:102` and
  `worktrees-delegated.test.mjs`. Narrow fix: one definition in `scripts/testing/`, four imports. Residual exposure, NOT live: test form.
- **BUNDLE-FOLDER-IS-SPELLED-IN-EIGHT-PLACES** — invariant: a location lives once and every reader takes it from there. Origin: read in the diff
  review of USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), which added the last of the eight: `references/scripts`, the kit's folder of bundled scripts, is
  spelled under `agent-workflow-kit/tools/` in `agent-step/agent-step.mjs`, `node-evidence.mjs`, `recommendations.mjs`, `gates-init.mjs`,
  `delegation.mjs`, `upgrade-runlist.mjs`, `checker-verdict/record.mjs` and `script-priors/release-check/git-history.mjs`. Named fact: the one owner is `node-evidence.mjs`, a file that story's
  approved plan does not name, whose contract lists its exports and whose whole file, its flat place included, its editor would owe. Narrow
  fix: none. Direction: the next story that edits `node-evidence.mjs` for its own work exports the folder there, and the others take it.
  Residual exposure, NOT live: no test compares the spellings; a move of the folder breaks an import of `agent-step.mjs`.
- **GUARD-PATH-IS-JOINED-IN-THE-DANGER-CHECK-TOO** — invariant: a location has one definition every reader takes. Origin: read in the diff
  review of USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), older than it: `agent-workflow-kit/tools/apply-danger-check.mjs:353` joins
  the path of `commit-guard.mjs` that `resolveGuardPath` of `git-hooks.mjs` defines; the two role tools' paths at :350 and :351 are the
  same case beside `ROLES`. Why not now: the story's plan does not name that file, whose whole text its editor would owe. Narrow fix:
  none. Direction: the next story that edits `apply-danger-check.mjs` for its own work takes the three paths from `git-hooks.mjs`.
  Residual exposure, NOT live: a moved tool makes the check refuse the kit's own run, and its suites go red.
- **ANCHOR-SLICE-HAS-PRIVATE-COPIES** — invariant: a helper a second place needs has one definition. Origin: read in the diff review of
  USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), older than it: the slice of a text between two anchors, red on a missing one, is
  exported as `cutRegion` by `agent-workflow-kit/test/doc-region-harness.test.mjs`, and private copies stand in
  `agent-workflow-kit/test/` `backend-status-line.test.mjs`, `enforcement-offer-docs.test.mjs`, `init-refresh-lens.test.mjs`,
  `recommendations-language-contract.test.mjs`, `report-contract.test.mjs`, `report-facts-contract.test.mjs`,
  `report-footer-rotation.test.mjs` and `router-contract.test.mjs`, in `agent-workflow-kit/tools/inject-methodology.test/reconcile.test.mjs`
  (`cutSlice`), and in `agent-workflow-memory/scripts/` `skill-contract.test.mjs`,
  `skill-report-contract.test.mjs` and `standalone-bootstrap.test.mjs`. Narrow fix: the kit suites import `cutRegion`. Direction: the
  definition moves to `scripts/testing/`, where the memory suites take it too. Residual exposure, NOT live: test form.
- **OLD-RULE-BREAKS-IN-ADVISOR-THIRD-OUTCOMES-TEST** — invariant: a file meets every code rule and layout rule whole. Origin:
  `agent-workflow-kit/test/advisor-third-outcomes.test.mjs`, edited 2027-01-01 by USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), whose
  approved plan leaves the old breaks of its unmoved text and layout as they are; counted by the kit's lint in
  `docs/ai/kit-lint-suppressions.json`: a name in the wrong case (11), more than two parameters (1); judged by a read: a test apart from the
  module it checks, short names, comments that tell history, and patterns over an apply line already compared whole (`:166-168`, `:172`).
  Narrow fix: none. Direction: the next story that edits this file for its own work brings the whole file to the rules. Residual exposure,
  NOT live: form, not behaviour; the lint gate refuses a higher count.
- **CONFIGS-RUN-SAYS-THE-HOOK-RUNS-ITS-FILES-OVER-A-FOREIGN-HOOK** — invariant: a printed line is true of the project it is printed in. Origin: acceptance walk of
  USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), older than it: `hookLine` of `agent-workflow-kit/tools/distribution-files/scripts.mjs:104-106` says "the commit hook
  runs the files written above" from `accepted` (`:68`), which is judged by the placed scripts and never by the hook; over a project's own hook that runs no kit file it is
  false. Narrow fix: the conditional wording of the same function for a hook the kit did not write. Residual exposure, NOT live: a warning too many, nothing is written or stopped.
- **ADDED-HOOK-LINE-DOES-NOT-SAY-HOW-ITS-FAILURE-STOPS-THE-COMMIT** — invariant: a step an agent carries names what it takes to end well. Origin: acceptance walk of
  USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0): the skip over a foreign hook (`agent-workflow-kit/tools/recommendations.mjs`) asks that a failure of the added line stops
  the commit and does not say how; in a hook without `set -e` a line that is not the last prints its finding and the commit goes on, and the trailing role comment swallows an
  appended `|| exit 1`. Narrow fix: one clause in the contract git-hooks.md and that skip, by the next story that edits them. Residual exposure, NOT live: the step states the
  requirement and the mode doc says the advisor does not prove it.
- **AN-UPGRADE-WITH-THE-TIER-FILLS-DOCS-AI-TO-ITS-LAYOUT-BAND** — invariant: the kit's own files leave a project inside the limits the kit checks. Origin: acceptance walk of
  USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), older than it: after an upgrade that takes the tier, `docs/ai` holds 22 entries, the top of the band of
  `agent-workflow-kit/tools/source-size-check.mjs`, and the next file of the kit's own, `docs/ai/acks.json`, makes the following commit stop. Narrow fix: none. Direction: the
  story that owns the places of the kit's files. Residual exposure, NOT live: the failure names its remedy, and with no size config the next advisor run offers the layout record.
- **RECONCILE-OVER-AN-ABSENT-ENTRY-FILE-PRINTS-A-STACK-TRACE** — invariant: an error names what failed and on which input. Origin: acceptance walk of
  USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), older than it: `inject-methodology.mjs reconcile <root>/AGENTS.md` over an absent file ends in Node's raw `ENOENT`
  trace (`agent-workflow-kit/tools/inject-methodology.mjs:279`), an exit `references/modes/upgrade.md` does not name. Narrow fix: one refusal line with the path. Residual
  exposure, NOT live: it writes nothing, and bootstrap creates AGENTS.md before writing the stamp.
- **FOREIGN-LINE-IS-WORDED-NARROWER-THAN-THE-CODE-JUDGES-IT** — invariant: a contract states what the code does. Origin: read in the spec review of
  USER-STEP-NAMES-WORK-AN-AGENT-CAN-CARRY (kit 28.25.0), older than it: `docs/ai/specs/kit/install/init-project/git-hooks.md` (the reader's arms and the hook-checks variant) and
  S61 and S64 of its index define a foreign line by "another path", while `agent-workflow-kit/tools/git-hooks.mjs` counts every uncommented line that ends on the role's comment
  and differs from the kit's own, a doubled space included; S80 states it as the code does. Narrow fix: those four texts take S80's wording, by the next story that revises them.
  Residual exposure, NOT live: the code is the stricter of the two, and its suites pin it.
- **OLD-RULE-BREAKS-IN-THE-PLAN-APPROVAL-RECORD** — invariant: a file meets every code rule whole, and a value has one definition every user takes. Origin:
  `agent-workflow-kit/tools/plan-approval/record.mjs`, brought to the rules by AD-286 (kit 28.26.0) but for what no change inside that plan's files can
  mend: the name `OUTCOME_LINES`, which the contract's door exports, and the names of its functions, which start with no verb and which the contract, `worktrees.mjs`
  and `stage-render/cli.mjs` read; the import cycle through `flow-vocabulary.mjs`, `orchestration-config.mjs`, `recipes.mjs`,
  `velocity-profile.mjs` and `worktrees.mjs` back to that door (the name and the cycle are exceptions in `docs/ai/kit-lint.json`); the optional flags `missingEntry` and `needsRecording` on the
  answer of `readApproval`, which `worktrees.mjs` and `stage-render/cli.mjs` read; the accepted answers of `readApproval` and `appendApproval`, told apart by the flag
  `written` and by `match` or `entry`, which `cli.mjs` and `worktrees.mjs` read; and the values other files define as well: the two origin words and the line ending
  (`entries.mjs`), the read outcomes and the `; ` separator (`plan-shape-facts.mjs`), `isOperand` (`stage-render/cli.mjs`), the `--cwd` flag (`script-gate/probe.mjs` and ten
  more), the exit codes (`plan-structure/cli.mjs`), the string type (`plan-shape-ownership.mjs`), the flag prefix (`hook-writer/command.mjs`), the lock suffix
  (`dispatch-store.mjs`, `flow-store-read.mjs`) and, in `cli.mjs` beside it, the index of the first argument (`kit-lint-adopt/cli.mjs`). Narrow fix: none. Direction: the next revision of docs/ai/specs/kit/plan-approval.md tags the answer with one discriminant and renames the table with its readers; the
  cycle goes with the story that parts `velocity-profile.mjs` from `worktrees.mjs`. Residual exposure, NOT live: form; the suites compare the printed lines of
  each state the clean-up moved.
- **OLD-RULE-BREAKS-IN-THE-PLAN-APPROVAL-CLI-TEST** — invariant: a file meets every code rule whole. Origin:
  `agent-workflow-kit/tools/plan-approval/cli.test.mjs`, whose old cases the approved plan of AD-286 (kit 28.26.0) keeps unmoved, since they show that the
  clean-up of `record.mjs` changes no behaviour; exceptions in `docs/ai/kit-lint.json`: names in the wrong case (5), up to four parameters (12), one block three deep, one nested
  conditional; judged by a read: one-letter names, helper names with no verb, `CLI` and `result` among them, and cases that check several states each. Narrow fix: none. Direction:
  the next story that edits this suite for its own work brings it to the rules and removes the four exceptions. Residual exposure, NOT live: test form; the exceptions hide a new
  break of these four checks in this one file, which review reads for.
- **UPGRADE-RUN-LIST-STANDS-FLAT** — invariant: a module is a folder holding its code and its tests (project-layout). Origin: `agent-workflow-kit/tools/upgrade-runlist.mjs` stands
  flat in the tools folder and its suite `agent-workflow-kit/test/upgrade-runlist.test.mjs` apart from it, both left there by the approved plan of AD-286
  (kit 28.26.0). Narrow fix: none. Direction: the next story that changes what the run list exports moves both into `agent-workflow-kit/tools/upgrade-runlist/` behind an index.
  Residual exposure, NOT live: layout, not behaviour.
- **CONTRACT-REFUSAL-CAUSES-LEAVE-OUT-THE-DIGEST** — invariant: a contract states what the code does. Origin: read in the diff review of AD-286 (kit 28.26.0), older than it:
  `docs/ai/specs/kit/plan-approval.md` says twice "exactly when" a contract is refused, unreadable or refused by the spec reader, and leaves out a third cause the code always had: a contract
  the spec reader takes and `digestContract` cannot read, such as one whose closing front matter line is `--- ` with a bare `---` line later (`agent-workflow-kit/tools/plan-approval/record.mjs`,
  `digestContractText`, exit 1). Narrow fix: both sentences name that cause, by the next revision of the contract. Residual exposure, NOT live: the code refuses by name, and a row of
  `cli.test.mjs` pins the line.
- **OLD-RULE-BREAKS-IN-THE-INIT-PROJECT-CONTRACTS** — invariant: a fact is written once, and a contract states what holds now. Origin:
  `docs/ai/specs/kit/install/init-project/index.md` and its part `apply-route.md`, edited 2027-01-02 by APPLY-ALL-ROUTE-LETS-ONE-APPLY-VOID-ANOTHER-CHECK, whose approved
  plan leaves the old breaks of their unmoved text as they are; judged by a read: 43 lines of the index over 1000 bytes, its two last lines recounting
  much of its revision history, a part that tells what revisions 3 to 49 changed between the rules that hold
  today, and S57, whose line numbers of other files have moved in part. Narrow fix: none. Direction:
  the next story that revises this contract for its own work moves the history to the decision record and splits the index along its parts. Residual
  exposure, NOT live: form, not behaviour; `spec-check --all` accepts both.
