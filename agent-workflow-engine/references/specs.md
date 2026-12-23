# Feature Specs

The durable per-feature CONTRACT layer of `docs/ai/`: what a feature accepts and returns, which
scenarios pin it, and — the core value — what is OUT of scope. A plan is the ephemeral delta; a spec
is the living, name-addressed WHAT; an ADR is the immutable, numbered WHY. Specs are not numbered.

The layer is a continuation of the family's own practice, not a methodology import: the existing
plan-approval checkpoint confirms a contract, the existing `maxLines` caps bound every file, the
existing `[[AD-NNN]]` convention links the why, and hidden mode covers the store with no new
machinery. **No new blocking checkpoints**: statuses are lifecycle markers, never approval gates.

## Where specs live

- `docs/ai/specs/`, inside the memory substrate, hierarchical by domain and feature slice, built for
  thousands of specs. The store root `docs/ai/specs/index.md` links up to `technical_specification.md`
  (the top spec stays the system root).
- Every folder's `index.md` lists ONLY its immediate children; there is no global per-spec index.
  The always-loaded navigator `docs/ai/index.md` carries ONE counted `specs/` row (specs / parts /
  indexes) generated from the store, so adding or removing a valid spec changes the navigator and the
  freshness gate sees it. A file the reader refuses keeps its own visible navigator row — never
  swallowed by the aggregate.
- "Well-formed" has ONE definition: the deployed reader `scripts/agent-workflow/spec-schema/spec-schema.mjs`
  (`readSpecDocument(text, rel)`), read through by the navigator collapse and by the structural
  checker alike. It is pure text — it imports only the spec store's location, `SPEC_STORE` through
  the shared index, opens no file, and models no markdown code (a fence line refuses; a spec carries no code sample, so no line is ever ambiguous); an inline
  backtick span is opaque to the clause split and to nothing else, and an unmatched backtick leaves
  the rest of the bullet opaque.

## The frozen schema

These values are frozen; the reader's `SPEC_SCHEMA` carries them and the canon test pins this file
against it.

- **Frontmatter**: the substrate six keys — `type: spec`, `lastUpdated`, `scope`, `staleAfter`,
  `owner`, `maxLines` — plus `kind`; the key set is CLOSED (an unknown or repeated key refuses).
  `status` and an integer `revision >= 1` ride ONLY on
  `kind: spec` (the contract root owns them); a `part` or an `index` carrying either REFUSES.
- **kind** — `index` | `spec` | `part` (the entity discriminant: an `index.md` with `kind: spec` is a
  promoted contract root, with `kind: index` a domain navigator).
- **status** — `draft` | `live` | `retired`. Transitions run forward only: draft -> live (the
  landing row of the approved plan) and live -> retired (the removal row), never backwards.
  `revision` increments by one per live contract change.
- **Caps and thresholds** — `maxLines: 80` on an index, `maxLines: 150` on a spec or a part. The
  reader counts no children: wherever the layout check runs, a folder's entries are bounded by the
  layout check's entries per directory, and everywhere every index stays within its own
  `maxLines: 80`; a folder that grows subdivides along feature-slice / subdomain boundaries, never
  into arbitrary buckets. Promotion: a spec over its own `maxLines: 150` becomes `<slug>/index.md`
  (`kind: spec`) plus `part` files beside it — recursive, no depth limit.
- **slug** — the file stem of a flat spec, the folder name of a promoted root or a domain index:
  `^[a-z0-9]+(-[a-z0-9]+)*$`. Every path segment under the store is a slug.
- **Scenario line** — `- S<N> <name> :: <repo-relative test path> :: spec:<slug>/S<N>` or
  `- S<N> <name> :: unbound`; N runs contiguously from 1; the marker equals the line's own id.
- **`## Scenarios`** — at least one scenario line; `*(empty)*` is NOT an escape here (it refuses as
  `scenario-line`), because an `unbound` line already covers a scenario no test pins yet. A contract
  that pins nothing is the one shape the layer exists to refuse.
- **`## Module`** — bullets of repo-relative paths: ONE `dir/` root OR a literal file list. `..`,
  an absolute path, a backslash, a glob, and a dir + file mix each REFUSE. A retired spec may carry
  `*(empty)*`.
- **`## Out of scope`** — at least one non-blank bullet, or exactly `*(empty)*` when the emptiness is a decision.
- **Open-list clause** — `checkVerbs: ['refuse', 'refusal', 'REFUSE', 'REFUSAL']` (case-sensitive
  substring match); `enumerationForms: [[',', ' or '], [' · ']]` (one form's tokens occur in order);
  `closureTokens: ['only if', 'only when', 'the only', 'everything else', 'anything else', 'nothing else', 'every other', 'any other', 'otherwise', 'exactly', 'one of', 'closed']`
  (case-insensitive whole words) plus the case-sensitive whole-word `emphaticToken: 'ONLY'`. A word
  boundary is the clause boundary or a byte other than an ASCII letter, digit, underscore or hyphen.
  A `kind: spec` judges top-level bullets in `## Contract`; a `kind: part` judges every top-level
  bullet; an index, prose outside bullets and continuation text after a blank or ATX heading are not
  judged. A bullet joins its continuation lines with collapsed whitespace and splits into clauses at
  `. ` or `; `; a run of `*`, backtick, `)` or `]` after that punctuation stays with the ending
  clause. A verb and enumeration without a closure in the same clause refuse; a single-case check is
  its own closure. Splitting the verb from its list is the stated bound, not another reader case.
- An `unbound` scenario on a `live` spec is an advisory warning, never a refusal.

## Shape per kind

- **`index`** — frontmatter: the six keys + `kind: index` (+ `maxLines: 80`). Headings: `# <title>`,
  `## Children` — each immediate child exactly once as `- [name](./<child>.md)` or
  `- [name](./<child>/index.md)`. No `status`, no `revision`, no `## Scenarios`,
  `## Out of scope`, `## Module` or `## Parts`. The store root additionally carries, before its
  first section, exactly the line `> Up: [technical_specification.md](../technical_specification.md)`.
- **`spec`** — frontmatter: the six keys + `kind: spec` + `status` + `revision` (+ `maxLines: 150`).
  File: `<slug>.md` (flat) or `<slug>/index.md` (promoted). Headings in order: `# Spec: <title>`,
  `## Contract`, `## Scenarios`, `## Out of scope`, `## Module`, optional `## Parts` (promoted roots
  only: each part exactly once as `- [name](./<part>.md)`), optional `## Links` (`[[AD-NNN]]`, page
  citations).
- **`part`** — frontmatter: the six keys + `kind: part` (+ `maxLines: 150`). File: `<name>.md` beside
  a promoted root. Heading: `# Part: <title>`. No `status`, `revision`, `## Scenarios`,
  `## Out of scope`, `## Module` or `## Parts` — the root owns them.

## Refusals

The reader names exactly one rule per defect. The repo-only fixture corpus carries at least one
refuse case per rule and an accept case per kind; a refuse fixture yields exactly its rule.

| Rule | Refuses |
|------|---------|
| `frontmatter` | no YAML frontmatter |
| `frontmatter-key` | an unknown key, a repeated key, or a line that is not `key: value` (the key set is closed; this ends the read) |
| `substrate-key` | one of the six substrate keys is missing |
| `type` | `type` is not `spec` |
| `kind` | `kind` missing or outside `index`, `spec`, `part` |
| `maxlines` | `maxLines` differs from the kind's frozen cap |
| `status` | a spec's `status` missing or outside `draft`, `live`, `retired` |
| `revision` | a spec's `revision` missing or not an integer >= 1 |
| `root-owns` | a part or an index carrying `status` or `revision` |
| `slug` | a path segment outside the slug pattern |
| `kind-path` | an index not named `index.md`, a part named `index.md` or placed at the store root, a contract root at the store root |
| `root-uplink` | the store root without the exact up-link line before its first section |
| `title` | the first heading is not the kind's title form, or a section opens before it |
| `section-missing` | a required section absent |
| `section-order` | the required and optional sections out of order |
| `section-forbidden` | a section the kind never carries |
| `fence` | a code fence line — a spec document carries no code sample; the reader models no markdown code |
| `open-list` | a judged clause has a check verb and a two-or-more-item enumeration but no closing form in that clause |
| `children-link` | a `## Children` line that is not a child link to a slug |
| `children-duplicate` | a child listed twice |
| `scenario-line` | a `## Scenarios` line outside the scenario grammar |
| `scenario-number` | scenario ids not contiguous from 1 |
| `scenario-marker` | a marker whose slug or id differs from its own line |
| `scenario-path` | a binding's test path that is not a repo-relative file |
| `scenarios-empty` | a `## Scenarios` section carrying no scenario line |
| `out-of-scope` | no non-blank bullet and not exactly `*(empty)*` |
| `module-line` | a `## Module` line that is not a `- <path>` bullet |
| `module-empty` | no module path and not exactly `*(empty)*` (a retired spec may carry the marker instead of a path) |
| `module-traversal` | a module path with `..` |
| `module-absolute` | an absolute module path |
| `module-backslash` | a module path with a backslash |
| `module-glob` | a module path with a wildcard |
| `module-mix` | neither ONE `dir/` root nor a literal file list |
| `parts` | `## Parts` on a flat spec, a malformed part link, or a part listed twice |

## Lifecycle, binding and approval

- **One entity.** A spec is the durable contract; the ephemeral plan is the delta vehicle; the spec
  revision lands with the code. There is no change-spec entity.
- **Governing specs are plural.** A plan cites ZERO — naming the adoption state it relies on:
  `not adopted` (no store) or `adopting` (no live contract yet), either with a recorded decline, or
  `nothing spec-covered touched`; a bare zero is never a licence — ONE or MANY governing specs —
  one per touched spec-covered slice; a shared-module change cites the specs of every slice whose
  contract it can alter.
- **Out of scope composes PER GOVERNING SLICE — there is no global union.** Each cited spec's
  exclusions bound only the work inside that slice, and the plan's non-goals restate them per slice.
  A cross-spec conflict is resolved by a spec REVISION BEFORE plan approval — never by silent
  precedence or review-time improvisation.
- **Every contract change is reviewable at the spec review, before the plan's approval.** A NEW
  feature's draft spec is authored in the session that writes its plan and exists AT the spec review
  (a `create` ledger row); a plan that ALTERS a governed contract carries the proposed revision, read
  at the spec review the same way (a `modify` row). Approval confirms the plan
  and every cited draft or revision atomically; the rows then land them. A contract is never
  "confirmed" before it is visible.
- **A revision waits in its plan's home; code the plan creates is pending ground.** A proposed
  revision of a live contract, and a new part of a live root, are written at
  `docs/plans/<plan stem>.specs/` plus the document's path under the store (`docs/ai/specs/billing/index.md`
  waits at `docs/plans/<plan stem>.specs/billing/index.md`), never in the store (a navigator carries
  no contract and is edited in the store); the landing rows bind its scenarios there and copy it
  into the store, and Cleanup deletes the home. A draft, or a revision in the home, may claim an
  absent Module file covered by a `create` row of its one plan, or an absent Module directory
  covered by a `create` row for a file strictly inside it: the spec gate accepts such a path only
  as pending ground, and a live contract of the store always names ground that exists. The spec
  gate of a spec-and-plan session, before the first review and after every fold, is
  `node <kit>/tools/spec-check-cli.mjs --plan docs/plans/<stem>.md` (the home judged in place of its
  targets), then `node <kit>/tools/spec-check-cli.mjs --all` unless `docs/ai/specs` is proven absent.
- **Test-as-spec binding is per scenario.** Every scenario names the test that pins it; a NEW
  scenario on a live spec is individually `unbound` until its test lands within the same plan — the
  spec's status never regresses for an extension. The binding is literal and language-agnostic: the
  marker `spec:<slug>/S<N>` must occur exactly once in the named file. The honest claim is an
  advisory structural pin; runnability and greenness stay the test suite's own gate. A marker is an
  ORDINARY source line — it counts toward the source-size practice like any other, and a pinning file
  already at its cap raises the recorded ratchet to host one. There is NO sidecar binding form:
  retroactive coverage of a PUBLISHED package rides a release train, because the marker moves that
  package's subtree.
- **The contract decides the outcome of every state before the code.** Author and reviewer both match
  each read and each write the change adds or whose handling it changes, found from the calls the code
  makes, what a child process itself reads included, to the governing contract, or with no governing
  spec to a Verification bullet, which is a check and never more completeness. The contract, or that
  bullet, says what must be proven to proceed, the outcome of each difference that changes what the
  user sees, and one closing outcome for every other state; an expected absence is a state with its own
  answer, and unreadable is never absence. A write proceeds only while its target is still the proven
  one, and the contract says what stands when it fails. The outcome is fixed whole: it names the input
  and the fact not proven and, where another program's answer is relayed, which parts: its exit, its
  signal and every line of both streams; "with its cause" decides nothing. A scenario covers the
  closing outcome by at least one state the contract does not list among its rows, an existing
  assertion that already tells it apart used first. A state found late that fails a listed proof takes
  the closing outcome: an existing assertion that catches the break is used unchanged, otherwise one
  test row is added or tightened before the code is fixed, in the tests session before the diff review
  or red first in the diff-review fold. A state found late that needs another outcome is a change of
  the contract.
- **Containment** is lexical AND realpath on every path-bearing field (bindings, child links, module
  roots). The reader judges the lexical half; realpath and symlink escapes are the structural
  checker's duty (`spec-check`), together with marker existence and uniqueness, link
  resolution and the global invariants (slug uniqueness, module-root overlap, tree acyclicity) that
  only a full-tree sweep can prove. The store ROOT is never an op target of `--op` or `--ops-file`
  and needs no `root` verb: it is the navigator, judged as the listing parent of its declared child,
  and under `--plan` also by the plan's own `modify` row on it.

## Precedence — feature spec and page spec

| Feature spec | Page spec | Governs |
|--------------|-----------|---------|
| present | present | the feature spec; `pages/<page>.md` is a subordinate view-layer document cited from it |
| absent | present | the page spec, as an ADOPTION SHIM — the citing plan states Out of scope + Revision inline |
| present | absent | the feature spec |

`PAGE_TEMPLATE.md` is not upgraded for this; the durable fix is authoring the feature spec through
the retroactive path below.

## Spec and code

- **A discoverable bijection.** The spec path mirrors the feature-slice path; a slug is IDENTICAL to
  the slice or module name for NEW and deliberately refactored slices. A LEGACY module keeps its
  existing name — the spec's declared module root IS the mapping, no rename ride-alongs; folder
  promotion keeps the slug. A module root is a DIRECTORY or a DECLARED FILE SET, so a file-based
  boundary binds without an architectural refactor.
- **Spec drives modular, feature-sliced architecture.** A spec's drill-down mirrors the module
  boundaries the code is laid out by; the pure rule / IO shell split is the default module anatomy,
  composing with the source-size practice (a module you can hold whole is the unit of review). Where
  code, tests and specs go is the project-layout rules' (in a kit deployment
  `docs/ai/rules/effective/project-layout.md`).
- **ONE dependency rule: the dependency graph is explicit and acyclic.** A slice depends on `shared`
  and on another slice's PUBLIC contract only when that edge is DECLARED in its spec; an undeclared
  cross-slice reach-in is refused at review.
- **Enforcement altitude, stated honestly.** The dependency and reach-in rules are REVIEW-level
  canon defaults for NEW and deliberately refactored slices: no tool checks that an edge is declared
  in a spec. Where the kit's lint check runs, it reports import cycles and imports past a module's
  index in JS and TS files, as far as its checkers see. A legacy layered project is not rendered
  nonconforming and adopts per feature through the retroactive path.

## Spec and ADR

Complementary, never competing: an ADR is the immutable, numbered, chronological WHY; a spec is the
living, name-addressed WHAT. A spec cites its shaping ADRs in `## Links` via `[[AD-NNN]]`; an ADR
that changes a contract triggers a spec revision.

## Retroactive coverage

The onboarding path for an existing feature: read the code, author a `draft` spec from it (the
contract it actually keeps, the scenarios its tests already pin, the Out of scope its boundaries
imply), then human review promotes it to `live` through a plan. The promoting event of a retroactive
draft is PLAN APPROVAL — `live` lands in the SAME slice that authors the draft, once every scenario
is bound; a slice whose whole deliverable is the specs needs no later plan to leave them provisional.
Used to dogfood the family's own subsystems; a legacy module binds through a declared file set, never
a refactor ride-along.

## Scale

The navigator walk is O(all docs) per pre-commit; the spec store joins it. The budget is a numeric
release gate: 1500 ms for both hook runs over a valid 1000-spec, 30-per-folder tree (the median of
three trials), measured by the repo's scale probe before every release of the checker — exceeding it
is fixed inside the walk (cheaper per-file work, early exits), never queued. The structural checker
takes explicit spec paths: `--op` and `--ops-file` the paths they name, `--all` the whole store, and
`--plan` its plan's contract rows with a complete census of the store for overlap; a git-derived
"changed" lane is refused, because hidden mode ignores `docs/ai/**` and git would see no spec at all.
Only two demands read the plans in flight under `docs/plans`, at most once per run: the `--plan`
lane before it judges, and pending ground at the first Module path it could admit; a run with
neither never lists `docs/plans` to find the plans in flight. A run that reads them judges each as
`node <kit>/tools/plan-shape-cli.mjs --check --in-flight` does, reading only the facts its structural
rules request; with no plan in flight, that read lists `docs/plans` when it exists, reads its
candidate Markdown files and loads no plan fact.
