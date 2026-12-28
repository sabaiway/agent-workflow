### Mode: worktrees

<!-- opt-in-capability: worktrees-dir -->

Parallel feature worktrees (v1) — several features implemented simultaneously in DIFFERENT agent
sessions on one machine/repo, zero interference on working-tree files (the ONE exception: the
default `node_modules` symlink is a shared MUTABLE dependency cache — see below), unambiguous
ownership. One thin tool over git; every verification datum is recomputed live from git, never
read from stored metadata.
The ONE stored-metadata exception is the PREPARED OID recorded in the handoff: land and cleanup read it back only for recovery.

**Run** — `node ${CLAUDE_SKILL_DIR}/tools/worktrees.mjs <subcommand> …`:

Git ≥ 2.36 is required for NUL-terminated worktree porcelain; an older Git fails closed with its
own verbatim error through the existing Git-error surface.

**The MCP registration is never HANDED to a worktree, and never owned by one.** The scope is the
untracked lanes this tool drives — the registry copy set and `--include` (refused pre-mutation, and
a recorded include from an older handoff is filtered out too); a TRACKED `.mcp.json` still arrives
with `git worktree add`, because that is the checkout, not a copy. `/.mcp.json` names an absolute
machine path and its consent is per checkout, so it is excluded from the copy set, from the provision
containment sweep, and from what `cleanup` may remove — a satellite's own `.mcp.json` therefore stays
classified as foreign work and blocks cleanup, rather than being deleted as ours. The settings half
is rewritten only under ONE conjunction of proven facts: untracked, bytes still MAIN's (or their
rebased form), and a launcher proven ABSENT — then the copy loses our `enabledMcpjsonServers`
membership and our two derived allow rules and nothing else. Every other state keeps its registration
TOKENS — not necessarily its bytes, since `rebasePins` may still rewrite absolute pins in that same
file on its own lane — and, where the settings file is readable, well-formed and actually carries
tokens, gets a neutral line naming them; orphanhood is claimed only where it is proven.

- `provision <slug> --plan <path> [--as <name>.md] [--dir <path>] [--branch <name>] [--include <path>]... [--install] [--resume] [--stage <id>]`
  — create a feature worktree (default: the visible sibling `<repoParent>/<repoName>--<slug>`,
  branch `aw/<slug>`) and populate it: the registry-derived footprint copy-if-missing (a tracked
  file is NEVER overwritten, and `/.mcp.json` is never copied or owned — see below), EXACTLY ONE seeded
  feature plan, the `handoff-<slug>.md` stub
  (written at provision — the tool's own record; `list` and `cleanup` read it), a
  `node_modules` symlink when main has one and the link stays ignored — a SHARED MUTABLE cache:
  writes through it hit MAIN's node_modules; for isolation RUN the printed isolated-install
  command (`--install` only prints it), and on `--resume` an existing symlink is kept — run the
  printed unlink-first recovery first. That recovery is printed ONLY for a link this tool can prove
  it placed — BOTH halves of the ownership rule below: raw target bytes equal to MAIN's
  `node_modules`, AND the ignored lane. Every other state is reported in its own words and advises no
  removal, because deleting a node whose provenance was never established is not a recovery: a
  FOREIGN target (read, and not equal to that path — which says where it points, never who placed
  it), a TRACKED path (matching target, but repository content the landing lane protects), a
  LANE-UNPROVEN path (matching target, but the ignore probe did not settle, carrying the probe's own
  cause), and an UNREADABLE link (the target read itself failed, carrying its errno). The same five
  verdicts render the same way in `provision`'s report and in the `prompt` output, so the two can
  never describe one link differently. Absolute root-pinned gate commands are rebased on UNTRACKED copies only — and only
  while their bytes still equal the MAIN source (or its rebased form); user-modified copies stay
  byte-untouched. `--install` only PRINTS the install command — zero spawn, zero write.
  `--resume <slug>` completes a half-done provision (identity fail-closed; handoff user sections,
  the seeded plan, and edited copies are preserved byte-exact; the provision-record section is
  refreshed atomically; copy-if-missing everywhere).
  The record check (spec `kit/plan-approval`): fresh, with `--as` and with `--resume` alike,
  provision acts on ONE plan instance — the plan placed in the worktree when one is placed, else the
  `--plan` source — and proceeds only when that instance matches the worktree's own approval record
  or matches in MAIN (`plan-approval/cli.mjs check`'s match, structure verdict included); a fresh
  provision makes the MAIN match before `git worktree add`, a resume before any provision write.
  When the match is MAIN's, its entry is appended to the worktree's own record as `from:
  provision` once the plan is seeded. With `AW_REVIEW_RECEIPTS` non-empty, fresh provision and
  `--resume` alike refuse at the record check before the first write, naming the variable and
  asking that it be unset. Where no worktree exists yet, MAIN is the read; otherwise MAIN is
  consulted only when the worktree's own read reports no entry for the current plan digest. Every
  other state refuses with plan-approval's refused line, its cause's own step included (the record
  command only where that step is recording).
  `--stage <id>` (one of the record-gated stages `tests`, `code`, `diff-review`, `split-edits`;
  `tests` when absent; any other id is a usage STOP) names the stage the worktree's slot file
  `docs/plans/next-session.json` carries (spec `kit/stage-render`). Provision composes it with the
  stage renderer's `composeSlotText` and writes it through its own journaled write after the plan is
  seeded and its record carried, before the post-provision verify; it is the journaled surface `slot-file`, a path
  an `--include` may not overlap, and a plans-chain path: tracked, it refuses in both lanes as the
  handoff and the seeded plan do (below). A link or any other non-regular node at its path refuses
  before the first provision write. With `--stage`, `--resume` rewrites the slot
  file; without it, `--resume` writes the `tests` slot file when none is there, keeps one that
  validates, names the placed plan and names a record-gated stage, and refuses any other naming it.
  Every composed retry and fallback command keeps an explicitly given `--stage`.
  Resume identity also binds the EXISTING handoff: at most one `handoff-<slug>.md` may exist and
  its recorded slug AND branch must match the live invocation — a second handoff, a name/record
  mismatch, or a handoff that is not a regular file is a typed STOP before anything is written
  (the writability probe itself runs only after these checks on a resume). The provision record
  is read from exactly one REQUIRED `## Provision record` section (a decoy field elsewhere cannot
  hijack identity); a missing or repeated section, or a duplicated single-valued field, is a typed
  STOP, never last-wins.
  A TRACKED plans-chain path — the handoff or the seeded plan — refuses fail-closed in BOTH lanes (its drift is undeliverable at land, a manufactured dead end): a fresh provision proves both paths untracked at ONE captured commit before `git worktree add` and re-probes the new worktree's index and branch HEAD before any provision write; `--resume` probes the branch HEAD tree and the live index before reading the handoff identity; recovery is surgical (an index-only entry names a literal index removal — plus the ignore restoration where the rule was lost; a HEAD-tracked regular file names salvage first, then consented abandon only where identity binds) and never routes through land.
  The provision record is refreshed LAST, after the post-provision verify, in both lanes — the
  record attests only a verified provision, and a failed run leaves the prior record bytes: on a
  first provision that failed after the stub write, the stub; a refusal BEFORE any provision
  write (the tracked-plans-chain and probe-error STOPs) leaves no handoff at all.
  The post-provision verify is lane-specific:
  the resume verify proves only what THIS run placed or kept: every journaled leaf must be tracked or ignored in the worktree, an untracked owned leaf or any probe error stops the run naming the exact leaf, and every other path — the session's own work — is never probed and never a stop cause; a first provision keeps the blanket clean-tree verify.
  The proof list is THIS run's live placement journal — the closed-world placement registry (the
  handoff stub, the seeded plan, the slot file, copy-set leaves, include leaves, the `node_modules` link,
  `.vscode/settings.json`, the pin-rebase targets, and the record refresh at its already-journaled
  path), leaf-only (files and symlinks; directories are containers, never proof obligations) and
  kind-gated: membership requires the live node's kind to match what that lane's SOURCE places, so
  a directory, a special node, or a kind-mismatched link at an owned path is session content the
  verifier never probes. The journal FREEZES at the verify. Lane probes are LITERAL — pathspec
  magic in a placed name is inert — and tracked-priority (tracked > ignored > untracked). An
  untracked owned leaf STOPs with the convergent fix first: restore the ignore rule (the only
  convergent fix for a mandatory copy-set leaf, the `node_modules` link, and
  `.vscode/settings.json` — each is placed only where a check-ignore gate proved the destination
  ignored, and removing the node is non-convergent because the next resume re-places it). A
  droppable `--include` instead gets ONE grouped instruction on its destination ROOT — dropping the
  flag orphans every copy under that root, since cleanup derives ownership from the recorded
  includes — namely: salvage or relocate the whole root OUT of the worktree AND drop
  `--include <root>` in the same run, either alone recurs. No removal is ever derived there: the
  journal cannot see session content or kind-excluded nodes inside that root, so no `rm` over it
  could be proven safe; and leaving it in place is not offered either, because an orphaned
  destination is exactly what stops land. A kept node is never advised away, an excluded dir
  (`docs/plans`, `docs/ai`) never gets a tracking arm, and a probe error carries NO recovery
  command. The tracked lane is proven by a byte-exact path match, never by a non-empty listing — a
  pathspec naming a directory lists its descendants, which prove nothing about the path itself. Membership itself is kind-gated only for a KEPT node: a
  node THIS attempt created is owned by construction and stays in the proof set whatever its live
  kind became. So a `--resume` in a worked-in satellite completes
  with the session's uncommitted tracked edits, untracked scratch, and hook-created files
  untouched — while the FIRST provision stays deliberately stricter, refusing any dirt at the
  blanket clean-tree verify (its untracked visibility is explicit, so repo `status` configuration
  cannot blind it).
  `--include` sources are identity-bound: preflight records each include root's identity (device,
  inode, and kind of the canonical node) BEFORE `git worktree add`, and a root that is neither a
  regular file nor a directory — or whose identity probe fails — is refused before any mutation.
  An include that overlaps a path provision itself populates (the frozen registry footprint, the
  seeded plan, the handoff, the slot file) or another include root is refused pre-mutation too — an overlapped
  destination would meet the copy-if-missing kept-exit and skip the identity door. On a FRESH
  (non-resume) provision an include destination that already exists at walk time is a fail-closed
  STOP (nothing legitimate pre-populates it — filesystem aliasing the overlap compare missed is
  caught at the door). On `--resume`
  an include destination already present from the prior run is KEPT (copy-if-missing by design):
  the door proves what THIS run copies, never re-proves prior content.
  An --include source is copied only through the identity door: a file include must still match the identity preflight recorded (device, inode, kind), a directory include root is re-checked at walk start, and every copied file is proven, with both descriptors open, not to be the node that IS the door-time queue — an absent queue keeps the lexical guard alone, and anything unprovable stops the copy.
  The queue identity is read at descriptor-open time (following links, non-blocking — a
  FIFO-shaped queue classifies non-regular and stops) and is never cached across door crossings;
  a dangling, unreadable, or non-regular queue stops the copy. Honest residuals: the child
  path-walk under a directory include stays path-based, the walk-start root recheck leaves a
  recheck→walk window, and the identity/queue compares are point-in-time inode proofs, not
  pathname bindings — a node recreated at the same device and inode within the window passes,
  inherent to an inode proof — a self-discipline door, not a security boundary.
- `list` — read-only: every worktree of this repo with slug (from the handoff file; none →
  "unknown (foreign)"), path, branch, base OID (the worktree HEAD — under the v1 no-commit bar
  that IS the provision base; a manual satellite commit moves it, and land derives its own base
  live), dirty flag, handoff presence, opener suggestion. Honest read errors: only a genuinely
  ABSENT docs/plans under a symlink-free, present worktree dir reads as `handoff: no`; a
  symlinked docs/plans (or ancestor), a handoff-named entry that is not a regular file, a
  vanished worktree dir, or any other read failure renders `handoff: (unreadable)` — never a
  silent "no".
- `prompt <slug>` — read-only: re-print the satellite's cold-start prompt, the same text
  `provision` ends its report with. It carries the worktree path and branch, the ONE seeded plan,
  the handoff as the one return channel, MAIN's orientation (the shared series index and the landing)
  and — under its own heading, because it is probed on the SATELLITE and not in MAIN — that
  checkout's install posture. Every value is derived LIVE, never replayed from the provision record:
  the record FREEZES them at provision time, so a moved MAIN or a hand-edited field would otherwise
  put a stale runnable command in front of a satellite. A recorded value that no longer matches is
  NAMED as a divergence beside the live one, with the cause its own source makes likely (a moved MAIN
  or a hand edit for the MAIN-derived pair; a changed dependency declaration for the install
  posture), and a field an earlier kit never wrote is no divergence at all. Every command the prompt
  offers is a marked line naming WHO runs it: `MAIN $ …` for the landing, `HERE $ …` for the render
  command of this checkout's slot file (`node <kit>/tools/stage-render/cli.mjs
  docs/plans/next-session.json` with `<kit>` resolved, the command the satellite session runs first)
  and for this checkout's own install — including the removal of a provisioned `node_modules` symlink, which is
  runnable even where the install command itself is not derivable. A posture with nothing to run
  stays prose, and the recorded posture string is never printed loose: it IS a command in the
  ordinary case, and an unattributed one reads as an instruction. A `node_modules` symlink is
  claimed to point into MAIN only when its RAW TARGET says so — the same evidence cleanup binds
  ownership on; any other target reads as a link this tool did not place, with nothing claimed about
  it and no removal advised. A control character in any value it would render is a
  typed STOP, not a sanitized string: the prompt is line-oriented, so a newline in a filename would
  otherwise forge a line — including a line imitating a command. Run it from MAIN — a cwd inside a
  linked worktree is the same refusal `provision`/`land`/`cleanup` make. It resolves the satellite
  through the handoff identity (the duplicate-identity, missing-record and slug/branch-mismatch STOPs
  are the same ones `cleanup` binds on), and it writes nothing.
  One writer per worktree is a BAR the prompt states and nothing enforces:
  ONE writer per worktree: this session is the only agent writing in this checkout, and nothing enforces that — a second session writing here interleaves two agents into one tree, which neither this tool nor git can detect or undo. It is a bar you keep, not a lock you hold.
- `land <slug> --prepare` — stage the satellite's finished diff onto a CLEAN main; the commit is
  NEVER run by the tool — it stays a dialogue ask at the primary session. Land takes the transient
  common-git-dir lock, refuses a dirty main, graph divergence, visible `docs/ai` drift, excluded
  staged paths, unstaged/untracked leftovers, an empty diff, or a red satellite review-state. The
  complete satellite working-tree diff versus its base is inspected (staged and unstaged); every
  unstaged/untracked path is listed and refused, so an accepted transfer cannot silently omit it.
  The binary/no-ext-diff/no-textconv transfer excludes exactly `docs/ai` and `docs/plans`, applies
  into the index, optionally runs the porcelain-visible sync adapter, then runs the main gate
  matrix. Where `run-gates --final` accepts the declaration, the plain matrix leaves out the CI gate and
  names it in one line. It reports main HEAD, TRANSFER, PREPARED, and sync delta OIDs/data; the primary re-attests
  that prepared tree and confirms main HEAD still equals the printed OID before the commit ask.
- `cleanup <slug> [--branch <name>] [--abandon]` — take the same transient lock and remove a LANDED
  worktree fail-closed after live landed-verification against main HEAD. Verification uses exactly
  the land exclusions (`docs/ai`, `docs/plans`), then checks untracked and ignored content before a
  plain worktree remove, branch `-d`, and prune. Provision-derived ignored containers are ephemeral —
  except `node_modules`, which is never assumed provision-owned:
  node_modules ownership is decided live: only a symlink whose raw target bytes equal MAIN's node_modules path, in the ignored lane, is provision-ephemeral; an absent node with no index entry is clean; every other state stops cleanup to protect user data or because inspection failed.
  The verdict is
  computed once, after landed verification and before the untracked/ignored inventories (it also
  catches tracked `node_modules` and empty untracked directories git never lists); the lane is
  tracked-first (a tracked path or tracked descendant wins over any ignore rule; an absent node with
  a live index entry is never clean-absent); the single exempt state is re-proven — same class, same
  lane — immediately before `git worktree remove`, and any deviation or probe error is a fail-closed
  STOP with no removal performed. STOP recovery is surgical and lane-specific: untracked/ignored
  symlink, file, or special node → a single-node `rm`; directory → the recursive form; then re-run
  cleanup — `--abandon` is always named second; a tracked `node_modules` never gets an `rm` (land the
  removal from MAIN instead); a probe error gets no removal command at all. A clean-absent verdict
  follows the legacy cleanup path and carries no post-reset ownership proof: git-invisible or ignored
  content appearing after the inventories, or surviving inside a reset-restored tracked directory,
  remains a pre-existing generic worktree-removal residual (not `node_modules`-specific). On Windows
  a strict-bytes mismatch degrades to the surgical STOP — fail-closed friction, never deletion.
  Foreign content stops cleanup. `--abandon` is the ONE destructive arm: it DESTROYS unlanded work,
  requires the handoff identity, and is the only path where `--force` may appear.

**Provision record (`docs/plans/handoff-<slug>.md`, `## Provision record` — tool-owned):** resume
IDENTITY (`slug`, `branch`, and the seeded plan name — a mismatch STOPs) · recorded provision FACTS
that never authorize a resume (`include`, `node_modules`, `vscode-settings`) · and, after a prepare,
`prepared-tree` plus `prepared-head` (MAIN's HEAD at prepare time — what lets the handoff-return
rung tell a still-pending prepared set from an already-committed one, since a clean post-commit
index reproduces the committed tree; a record from an earlier kit simply lacks it and the rung
refuses by name), a land/cleanup/handoff-return attestation-and-recovery surface, not resume
identity —
PLUS the three facts a fresh satellite session cannot derive from its own checkout:

- `shared-queue` — the ABSOLUTE path to MAIN's `docs/plans/queue.md`, followed by the rule the record states verbatim: the series index is SHARED and lives ONLY in main: read it at the absolute path above, and never copy it into this worktree, because docs/plans is git-ignored and machine-local, so a copy silently diverges from what main and every other worktree are writing. This worktree never WRITES that file: reaching outside it is an fs_outside_repo action the autonomy policy denies by default. Put new findings in THIS handoff record instead — it is the channel that survives the landing, and main appends them to the index from here. Provision never seeds a copy: the queue is deliberately absent from the satellite, and the absolute path is the only pointer — `--include` refuses to copy the index (or any directory containing it) into the worktree.
- `landing` — landing runs FROM MAIN, never from this worktree, with the runnable
  `… land <slug> --prepare` command already `cd`-ing back to main.
- `install` — the install posture the tool resolved for THIS worktree: the runnable
  isolated-install command when the package manager is unambiguous, the honest install-by-hand
  advice when it is not, and — when the provisioned `node_modules` is a SYMLINK into main — the
  unlink-first form, because a plain install through the symlink writes into MAIN and is never
  presented as isolated. When the WORKTREE'S OWN LIVE CHECKOUT is provably dependency-free (its `package.json` declares no dependencies, no `workspaces` field of any shape, no install-lifecycle script, no native-addon manifest, no external workspace manifest beside it — the evidence is what an install run in the satellite would actually read: the checkout's LIVE files at the moment the posture is resolved; on `--resume` that includes the session's own uncommitted edits, which the per-owned-path verify tolerates, and a failed resume leaves the prior record bytes) the record and the default-lane report both state `no install needed — the project declares no dependencies` and print no install command. A workspace tree is NEVER provably install-free — a workspace install materializes member links and `.bin` shims even with zero dependencies — and anything else the tool cannot enumerate (an absent or unparseable `package.json`, a malformed dependency or scripts field, an install-lifecycle script — dependency-free is not install-free) leaves the posture UNKNOWN and keeps the existing advice: a false "nothing to install" is worse than a redundant hint. `--install` remains an EXPLICIT request and is always answered with the
  isolated-install command.
  All manifest/lockfile install evidence — the dependency-free proof AND the package-manager selection (the `packageManager` field, lockfiles) — is read from the worktree's own LIVE files at the moment the posture is resolved (on `--resume` too, over the session's own live edits); MAIN's mutable working tree never steers manager selection.

**Honesty:** there is NO preview step on the writers — over-warned by design. The tool never
commits, never pushes, never runs a subscription CLI. Every content read and regular-file copy
goes through its one no-follow descriptor door (identity-bound source, exclusive destination,
descriptor mode update), and tripwire tests keep them the only paths.

**Settings:** the parent dir for new worktrees is the `docs/ai/worktrees.json` `{"parentDir": …}`
project setting (hand-editable strict JSON; absent file → the sibling default; malformed → a
typed STOP, never a guess). The file must be a REGULAR, non-symlink file reached through a
symlink-free path — anything else is a typed STOP (the advisor renders the same shape as a
stated skip), and the ancestor chain is verified even when the leaf is ABSENT (a symlinked
`docs/` or `docs/ai` never reads as plain absence). `--dir` overrides per invocation.

**Host-specific consent (zero-prompt only where the host honors it):** every sibling-dir mutation
runs a REAL create+delete writability probe first. An unwritable parent prints the `worktrees-dir`
check line and the full terminal command. The agent runs that check line and, on the chat yes on
its result, its apply line by the consent route: one `sandbox.filesystem.allowWrite` entry naming
the parent, written to this copy's `.claude/settings.local.json` only; where the host honors the
key, later provision/cleanup then run promptless. When the check refuses, prints nothing to
change, or grants a dir that does not hold the command's target, use the printed terminal command
for each operation. The `recommendations` mode surfaces this lane and converges it two ways:
a declared `sandbox.filesystem.allowWrite` entry covering the probed parent (either settings
scope), or — on a host that ignores that key — the neutral dir-bound acknowledgement
`worktreesDirAck` in `docs/ai/acks.json`, recorded by the `ack-write` line the item's `recipe:`
line carries, the fallback instead of the grant. Neither is proof of write
capability: the create+delete probe above stays the runtime truth, and the ack binds to the
resolved probe dir, so the item re-fires only when that resolved dir changes.

**Landing flow:** provision → work → handoff → land --prepare → handoff-return → fold → re-stage →
configured review → run-gates --final → commit-guard --check → commit ask → cleanup. The
`dispatch handoff-return` rung (see the dispatch mode) delivers the handoff's user-owned content
byte verbatim, re-attests the prepared pair against MAIN, and records the worktree-stream
observation where the change set allows one; what follows it is one order, stated exactly:
a fold landed AFTER the gates leaves those gates STALE — the order is fold → re-stage (git add) → the configured review → run-gates --final (the receipt is minted over the CURRENT post-fold staged tree) → commit-guard --check (the final re-attestation) → the commit ask.
Satellite
commits are outside v1: graph divergence stops land and prints cherry-pick/rebase recovery. A gate
failure keeps the prepared main tree and names both recovery lanes. A second prepare is reset-only:
the STOP prints the current staged write-tree, compares it with the PREPARED OID recorded in the
handoff, distinguishes a converged re-run from foreign staged work, and lists removal commands for
untracked crash residue before the reset-and-re-run lane. A killed process may leave
`aw-prepare-lock`; after confirming no land/cleanup process owns it, remove that directory by hand.

The optional `scripts/sync-mirrors.mjs` adapter runs as a child. Its contract is porcelain-visible
output: tracked modifications/deletions or untracked-not-ignored creations. Ignored writes and
changes inside an already-untracked file are outside observation and therefore out of contract.
Cleanup reports EBUSY as likely lingering processes/open file descriptors (including a sandbox
mount); close them and retry, outside the sandbox when needed. Hidden satellite `docs/ai` state is
ephemeral by design; durable content belongs in the handoff before landing — the handoff carries a
free-form session-records digest slot (every section outside `## Provision record` is user-owned
and byte-preserved by the tool).

**Ownership:** MAIN owns MAIN-tree files, commits, pushes, releases, the gate matrix, every
docs/ai record, `docs/plans/queue.md` (the satellite READS it at the absolute main path and never
writes it — its findings ride the handoff and main appends them; see **Provision record** above),
and all shared git state — stash, hooks, repo config,
`.git/info/exclude`, and every ref except the satellite's configured branch. The SATELLITE owns
that one branch (`aw/<slug>` or the `--branch` override), its feature edits, its seeded plan, and
the user-owned handoff sections; `## Provision record` remains tool-owned. Satellite forbidden
verbs (the v1 docs-only bar): no `git commit`/`push`/`tag`/`git stash`/history rewrite — the ONE
legal rewrite is the tool-printed `git reset --hard` recovery of the satellite's OWN configured
branch (`aw/<slug>` or the `--branch` override) — no kit lifecycle writers
(`init`/`upgrade`/`setup`/`hide-footprint`/`install-git-hooks`/`sandbox-masks`/`ack-write`), no
queue.md writes and no LOCAL queue.md copy — findings go into the handoff record, which main folds
into the index at landing, no version bumps or publishes, no edits to MAIN's files from the satellite
session — divergence and the landed verification enforce the observable half; the rest is the
stated contract. A symlinked `node_modules` under npm workspaces resolves
workspace self-links to MAIN-tree sources — use the printed isolated install when that matters.

**Other harnesses:** PROVEN — the host-installed codex/agy review wrappers run with a provisioned
worktree as their cwd; the footprint carries the root `AGENTS.md` required by the codex wrappers
and available to agy as its fallback project context. The host-level `bridge-settings.conf` under
`${XDG_CONFIG_HOME:-~/.config}/agent-workflow/` is per-host, shared by every worktree, and is not
copied into the worktree. ASSUMED until probed per harness — each target harness's project-local
settings and context pickup in a fresh worktree session; treat that as unverified until the target
harness demonstrates it.
