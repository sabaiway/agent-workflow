// Router-contract drift guard for the SKILL.md progressive-disclosure split (AD-039).
//
// The kit SKILL.md is a thin ROUTER: every invocation loads it whole, then reads exactly one
// references/modes/<key>.md (plus that file's `Requires:`-declared references/shared/*.md). The
// token cut only survives if four invariant families hold over the REAL files:
//   (a) the router still carries its decision core (safe-routing + version-status routing note +
//       the composition-root tokens) — region-scoped, non-vacuous;
//   (b) one router line per catalog mode, carrying the catalog `kind` EXACTLY and the
//       ${CLAUDE_SKILL_DIR}/references/modes/<mode>.md pointer spelling;
//   (c) the router carries NO actionable writer steps (the moved step-list tokens must not return);
//   (d) the D4 pointer audits, permanent: every `Requires:` resolves; no italic *Mode: x* / plain
//       (Mode: x) cross-reference; no bare kit-relative link; moved shared-section title refs carry
//       their report-footer pointer;
//   (e) the D6 byte budgets, read sets computed from the parsed `Requires:` lines.
// There is no runtime that "executes" SKILL.md prose, so this static guard is the automatable half
// of the "No changes without tests" Hard Constraint for the split.
//
// Dev-only repo test (test/ is outside the package `files` whitelist — not shipped in the tarball).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { COMMANDS, kindOf } from '../tools/commands.mjs';

const kitRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MODES_DIR = join(kitRoot, 'references', 'modes');
const SHARED_DIR = join(kitRoot, 'references', 'shared');
const VAR = '${CLAUDE_SKILL_DIR}';

const ROUTER = readFileSync(join(kitRoot, 'SKILL.md'), 'utf8');
const modeKeys = COMMANDS.map((c) => c.key);
const readMode = (k) => readFileSync(join(MODES_DIR, `${k}.md`), 'utf8');
const sharedNames = readdirSync(SHARED_DIR).filter((f) => f.endsWith('.md'));
const readShared = (f) => readFileSync(join(SHARED_DIR, f), 'utf8');
const bytesOf = (p) => statSync(p).size;

// Every split file, labelled — the D4 audits sweep all of them.
const CORPUS = [
  { label: 'SKILL.md (router)', text: ROUTER },
  ...modeKeys.map((k) => ({ label: `references/modes/${k}.md`, text: readMode(k) })),
  ...sharedNames.map((f) => ({ label: `references/shared/${f}`, text: readShared(f) })),
];

// ── helpers ─────────────────────────────────────────────────────────────────
// Region slice with asserted anchors (a renamed heading fails loudly, never matches nothing).
const region = (text, from, to, where) => {
  const a = text.indexOf(from);
  assert.notEqual(a, -1, `${where}: missing region anchor "${from}"`);
  const b = to ? text.indexOf(to, a + from.length) : text.length;
  assert.notEqual(b, -1, `${where}: missing region anchor "${to}"`);
  return text.slice(a, b);
};
const missingTokens = (regionText, tokens) => {
  const haystack = regionText.toLowerCase().replace(/\s+/g, ' ');
  return tokens.filter((t) => !haystack.includes(t.toLowerCase()));
};
// Parse a mode file's ONE optional `Requires:` line into shared basenames.
const parseRequires = (text, where) => {
  const lines = text.split('\n').filter((l) => l.startsWith('Requires: '));
  assert.ok(lines.length <= 1, `${where}: at most ONE Requires: line (found ${lines.length})`);
  if (!lines.length) return [];
  return lines[0]
    .slice('Requires: '.length)
    .split(' · ')
    .map((p) => p.trim());
};

// ── (a) the router decision core, region-scoped + non-vacuous ───────────────
describe('router contract — the decision core stays on the router (a)', () => {
  const COMPOSITION_TOKENS = [
    'composition root', 'prefers to delegate', 'own bundled copy', 'use the bundled copy',
    'tools/delegation.mjs', 'ask before committing', 'once placed', '--no-bridges',
  ];
  const ROUTING_TOKENS = [
    'Safe-routing rule', 'no unrecognized/garbage invocation ever triggers a write',
    'never-downgrade gate', 'Two independent version axes', 'restart the session',
  ];

  it('keeps the composition-root decision tokens inside ## Memory substrate → ## Modes', () => {
    const slice = region(ROUTER, '## Memory substrate', '## Modes', 'router');
    assert.deepEqual(missingTokens(slice, COMPOSITION_TOKENS), []);
  });

  it('keeps the safe-routing rule + version-status routing note inside ### Version status → the first mode header', () => {
    const slice = region(ROUTER, '### Version status & the two axes', '### Mode: ', 'router');
    assert.deepEqual(missingTokens(slice, ROUTING_TOKENS), []);
  });

  it('is non-vacuous: a doctored router with a stripped token is reported missing (red→green probe)', () => {
    const doctored = ROUTER.replaceAll('Safe-routing rule', 'REDACTED rule');
    const slice = region(doctored, '### Version status & the two axes', '### Mode: ', 'doctored router');
    assert.deepEqual(missingTokens(slice, ['Safe-routing rule']), ['Safe-routing rule']);
  });
});

// ── (b) one router line per catalog mode: kind EXACTLY + the pointer spelling ─
describe('router contract — one kind-exact pointer line per mode (b)', () => {
  const routerLines = ROUTER.split('\n');
  // The section under a mode header = the lines up to the next heading or horizontal rule
  // (grounding is the last header — its section ends at the `---` before ## References).
  const sectionUnder = (key) => {
    const at = routerLines.indexOf(`### Mode: ${key}`);
    assert.notEqual(at, -1, `the bare header ### Mode: ${key} must survive on the router`);
    const body = [];
    for (let i = at + 1; i < routerLines.length; i++) {
      const line = routerLines[i];
      if (/^(#|---)/.test(line)) break;
      if (line.trim()) body.push(line.trim());
    }
    return body;
  };
  for (const key of modeKeys) {
    it(`### Mode: ${key} carries "${kindOf(key)}" and the ${VAR} pointer to its mode file`, () => {
      const body = sectionUnder(key);
      assert.equal(body.length, 1, `exactly ONE router line under ### Mode: ${key} (got ${body.length})`);
      const expected = `${kindOf(key)} — read \`${VAR}/references/modes/${key}.md\` before acting.`;
      assert.equal(body[0], expected, 'the router line = catalog kind EXACTLY + the mode-file pointer');
    });
  }
});

// ── (c) the router carries no actionable writer steps ───────────────────────
describe('router contract — no writer steps on the router (c)', () => {
  // Step-list tokens that MOVED into mode files; any one of them reappearing on the router means
  // a mode body is bleeding back into the always-loaded surface.
  const MOVED_STEP_TOKENS = [
    'Re-stamp `docs/ai/.workflow-version`', // upgrade step 8
    'tools/set-recipe.mjs', // the set-recipe dispatch line
    'tools/run-gates.mjs', // the gates dispatch line
    'tools/setup-backends.mjs', // the setup dispatch line
    'tools/uninstall.mjs', // the uninstall dispatch line
    'tools/hide-footprint.mjs', // bootstrap step 9 / the upgrade reconcile
    'AskUserQuestion', // the bootstrap question protocol
  ];
  for (const token of MOVED_STEP_TOKENS) {
    it(`router does not carry "${token}"`, () => {
      assert.ok(!ROUTER.includes(token), `the router must not carry the moved step token "${token}"`);
    });
  }
});

// ── (d) the D4 pointer audits, permanent ─────────────────────────────────────
describe('router contract — D4 pointer audits over the whole split corpus (d)', () => {
  it('every Requires:-declared shared file resolves to an existing, non-empty references/shared/ file', () => {
    for (const key of modeKeys) {
      for (const declared of parseRequires(readMode(key), `modes/${key}.md`)) {
        assert.ok(declared.startsWith(`${VAR}/references/shared/`),
          `modes/${key}.md declares "${declared}" — must use the ${VAR}/references/shared/ spelling`);
        const base = declared.slice(`${VAR}/references/shared/`.length);
        const abs = join(SHARED_DIR, base);
        assert.ok(existsSync(abs), `modes/${key}.md requires ${base} — file missing`);
        assert.ok(statSync(abs).size > 0, `modes/${key}.md requires ${base} — file empty`);
      }
    }
  });

  it('no file carries an italic *Mode: x* or plain (Mode: x) cross-reference (pointers only)', () => {
    for (const { label, text } of CORPUS) {
      const hits = [...(text.match(/\*Mode: [a-z-]+\*/g) ?? []), ...(text.match(/\(Mode: [a-z-]+\)/g) ?? [])];
      assert.deepEqual(hits, [], `${label} carries un-plumbed cross-mode refs`);
    }
  });

  it('no file carries a bare kit-relative references/tools/migrations/bridges/launchers link', () => {
    for (const { label, text } of CORPUS) {
      const hits = text.match(/\]\((references|tools|migrations|bridges|launchers)\/[^)]*\)/g) ?? [];
      assert.deepEqual(hits, [], `${label} carries bare kit-relative links (must be ${VAR}/…)`);
    }
  });

  it('moved shared-section title references carry the report-footer pointer (outside report-footer itself)', () => {
    const POINTER = ` in \`${VAR}/references/shared/report-footer.md\``;
    for (const { label, text } of CORPUS) {
      if (label.endsWith('report-footer.md')) continue; // intra-file refs moved together — stay bare
      const flat = text.replace(/\s+/g, ' ');
      for (const title of ['*Version disclosure*', '*The version block + welcome mat*']) {
        let at = flat.indexOf(title);
        while (at !== -1) {
          const follows = flat.slice(at + title.length, at + title.length + POINTER.length);
          assert.equal(follows, POINTER, `${label}: "${title}" must point at report-footer.md`);
          at = flat.indexOf(title, at + title.length);
        }
      }
      assert.ok(!flat.includes('the shared contracts above'),
        `${label}: "the shared contracts above" must have become a report-footer pointer`);
    }
  });
});

// ── (e) the D6 byte budgets, read sets from the parsed Requires: lines ───────
const FILE_BUDGET = {
  router: 12288, // router alone. 11264 → 12288 (12 KB): delegation Plan 1 Phase 3 — the dispatch
  // mode header lands in the router (~120 B) against 35 B of headroom, so it overflows by 85 B — a
  // documented KB-multiple bump, never a silent re-pin. History: 10240 → 11264 (11 KB): AD-044
  // Plan 4 adds the sandbox-masks and recommendations modes to the router (~110 B each) against
  // 27 B of headroom — the same documented bump.
  // routerPlusMode, the constant of mode-budgets/index.test.mjs. 56320 → 58368 (57 KB): router + any single mode file. AD-248 — upgrade.md's Old code rules paragraph merges each old code rule on the upgrade's one yes (requirement by requirement, the list, the lint exceptions and the settings file, the prune, the one removal condition), measured 57670 B (router 12086 + upgrade 45584), 1350 B over the 56320 ceiling; 698 B of headroom. History: 54272 → 56320 (55 KB): story S4 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED, on the maintainer's word (2026-11-29) — upgrade.md gains the kit-lint operation, measured 55508 B (router 12086 + upgrade 43422), 1236 B over the 54272 ceiling; 812 B of headroom. History: 53248 → 54272 (53 KB): story S1 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED — upgrade.md's project-rules paragraph names the unproved-merge rerun and the what-changed list (+149 B).
  // Measured 53391 B (router 12086 + upgrade 41305), 143 B over the 53248 ceiling; 881 B of headroom — one documented KB-multiple bump. History: 52224 → 53248 (52 KB): project-rules story S3 — the rules mode header lands in the router and references/modes/upgrade.md gains the Memory Map row and rules-mode words.
  // Measured 52573 B (router 12213 + upgrade 40360), 349 B over the 52224 ceiling; 675 B of headroom — one documented KB-multiple bump. History: 51200 → 52224 (51 KB): Consumers epic story S6 — upgrade.md gains the `full-flow-profile` declaration (46 B), measured 51232 B.
  // History: 50176 → 51200 (50 KB): story S3 — references/modes/upgrade.md gains the `tier` run-list row and rationale block, hands the lens ask to it and names `tier` in the step-4/8 reports (+1138 B).
  // Measured 50971 B (router 11947 + upgrade 39024), 795 B over the 50176 ceiling; 229 B of headroom — one documented KB-multiple bump. History: 49152 → 50176 (49 KB): story S2 — the story-sessions outcome set in upgrade.md (+533 B), measured 49634 B.
  // History: 47104 → 49152 (48 KB): AD-123 — upgrade.md gains the Node-evidence rule inside the enforcement-script and spec-layer rationale blocks (the
  // retired proxy named, the new token + cause, the adoption-state report) and the contradicted-skip
  // finding rule on the equal-head exit; measured 48307 B, 1203 B over the 46 KB ceiling — a documented
  // KB-multiple bump, never a silent re-pin (845 B of headroom).
  // History: 46080 → 47104 (46 KB): spec layer 1b —
  // upgrade.md gains the sixth `configs` ensure (the `refreshed` token on the run-list row, the
  // specs token set, the "what the spec-layer ensure does" rationale block with the seed-behind-
  // checker rule and its remedy) against 1107 B of headroom; measured 46312 B after a compression
  // pass (the refresh-class sentence defers to the block instead of restating it), 232 B over the
  // 45 KB ceiling — a documented KB-multiple bump, never a silent re-pin (792 B of headroom).
  // History: 43008 → 46080 (45 KB): the index-navigator
  // hotfix — upgrade.md gains the fifth `configs` ensure (the run-list token row, the
  // "what the navigator ensure does" rationale, the two-refresh-class correction), the LATE
  // `--only index` rung documented at BOTH exits with its step-4/8 report rows, the closed
  // failure-cause enumeration, and the round-3 both-outcomes correction. FINAL measurement, taken
  // after the last council fold: 44973 B (router 11349 + upgrade 33624). Both intermediate
  // multiples are rejected on this file's own precedent — 43008 sits below the measurement and
  // 45056 would leave 83 B, which this very comment calls a re-pin waiting to happen rather than a
  // budget — so it takes 45 KB (1107 B of headroom). A documented KB-multiple bump, never a silent
  // re-pin.
  // History: 41984 → 43008 (42 KB): the Phase-2 round-2
  // council fold — steps 4 and 8 enumerate every run-list operation (the seven backticked ids +
  // the gates-migration outcome row on both exits), overflowing the fresh 41 KB ceiling by 130 B;
  // measured 41975 B after the as-step-4-words-it dedup, which would leave 9 B of headroom — a
  // re-pin waiting to happen rather than a budget (the daily precedent), so this takes the next
  // multiple. History: 39936 → 41984 (41 KB): feedback-hardening
  // Plan 3 Phase 2 — upgrade.md step 3 becomes a normative run-list: the leading seven-row
  // checklist (each row quoting its registry command + outcome vocabulary) plus the per-operation
  // rationale anchors land against a pair sitting at 39929 B — 7 B under the 39 KB ceiling — so
  // nearly every added byte overflows. Measured 41186 B after a compression pass (the rationale
  // bodies' duplicated command sentences deduped into the checklist rows); the 40 KB multiple is
  // already below that measurement, so the next fitting multiple is 41 KB (798 B of headroom).
  // A documented KB-multiple bump, never a silent re-pin.
  // History: 38912 → 39936 (39 KB): delegation Plan 1
  // Phase 3 — the dispatch mode header rides EVERY pair, and the heaviest (upgrade) measures
  // 38964 B, 52 B over the 38 KB ceiling; the same documented KB-multiple bump.
  // History: 37888 → 38912 (38 KB): AD-061 Phase 3 —
  // upgrade.md gains the Communication-section reconcile contract (the enumerated outcome set on
  // steps 3 and 4, the step-8 row) and the pair measures 37985 B, over the 37 KB ceiling — a
  // documented KB-multiple bump, never a silent re-pin.
  // History: 35840 → 37888 (37 KB): the REPORT-FACTS
  // train (Item A, AD-054) adds the report-facts binding line to upgrade.md steps 4 AND 8 (the
  // single-home pointer + the four pinned tokens on each exit) — the pair measures 36931 B, over the
  // 35 KB ceiling; a documented KB-multiple bump, never a silent re-pin.
  // History: 32768 → 35840 (35 KB): AD-044 Plan 4
  // Segment B — upgrade.md gains the mandatory Recommendations section contract on BOTH exits
  // (~1.1 KB: the section render, the pinned order, the apply lane) PLUS the autonomy-declaration
  // ensure paragraph + its step-4/8 outcome rows (~1.2 KB) against a pair already at its 32 KB
  // ceiling — a documented KB-multiple bump, never a silent re-pin. (History: 28672 → 29696: the
  // AD-042 documented
  // AD-039 amendment — the F11 both-blocks batching caveat is +422 B of new upgrade.md contract
  // content against 154 B of headroom; then 29696 → 30720 (30 KB): AD-043 adds the bridge-settings
  // reconcile paragraph + its step-4/8 report mentions to upgrade.md, ~628 B of new contract content
  // that overflows the 29696 pair by 90 B — a documented KB-multiple bump, never a silent re-pin;
  // then 30720 → 31744 (31 KB): AD-049 adds the doc-parity mode to the router (offset by a router
  // trim to stay FLAT ≤ 10240) AND the carry-in `verification-profile.json` clause to upgrade.md's
  // equal-head report checklist, which overflows the 30720 pair by 120 B — another documented
  // KB-multiple bump. The router itself stays FLAT ≤ 10240 for the new mode.
  // Then 31744 → 32768 (32 KB): AD-044 Plan 3 takes upgrade.md's two-pointer reconcile contract to
  // THREE pointers (the autonomy slot: step-3 wording, the (a)(iii) anchor-absent soft-skip lane,
  // the No-Node walk, the step-4/8 report row) — ~575 B of new contract content over 179 B of
  // headroom; a documented KB-multiple bump, never a silent re-pin.)
  fullReadSet: 91136, // 90112 → 91136 (89 KB): AD-286 — upgrade.md relays the report of the plans in flight, measured 91026 B, 914 B over the 90112 ceiling, the following multiple.
  // History: 89088 → 90112 (88 KB): kit 28.10.0 — the version in SKILL.md is one character longer, measured 89089 B for upgrade, 1 B over, the following multiple. History: 88064 → 89088 (87 KB): story S1 of TEST-SUITE-FITS-FIVE-MINUTES — upgrade.md points at the bounds offer and reports its outcome, measured 88327 B (pair 60541 + its four shared files 27786), 263 B over the 88064 ceiling, the following multiple. History: 86016 → 88064 (86 KB): story S1 of NAME-AND-CYCLE-RULES-SAY-WHAT-THEY-CHECK — the same upgrade.md change, measured 87607 B (pair 59821 + its four shared files 27786), 1591 B over the 86016 ceiling; 457 B of headroom. History: 83968 → 86016 (84 KB): router + mode + its declared shared files. AD-248 — the same upgrade.md paragraph, measured 85733 B (pair 57670 + report-footer.md, composition-handoff.md, deploy-tail.md and command-shapes.md 28063), 1765 B over the 83968 ceiling; 283 B of headroom.
  // 82944 → 83968 (82 KB): story S18 of DISTRIBUTION-FILES-STAY-CURRENT — upgrade.md and composition-handoff.md name the pointer and the Memory Map row written current, with their routes. Measured 83367 B (pair 53109 + report-footer.md, composition-handoff.md, deploy-tail.md and command-shapes.md 30258), 423 B over the 82944 ceiling; 601 B of headroom — a documented KB-multiple bump. History: 81920 → 82944 (81 KB): project-rules story S3, measured 82569 B; 79872 → 81920 (80 KB): Consumers epic story S3 (+1138 B), measured 80983 B; 78848 → 79872 (78 KB): story S2 (+733 B), measured 79569 B.
  // History: 76800 → 78848 (77 KB): AD-123 —
  // upgrade's set carries its own growth (see routerPlusMode above) plus deploy-tail.md's Node-evidence
  // + contradicted-skip gotcha; measures 78084 B, 1284 B over the 75 KB ceiling, and the 76 KB
  // multiple would leave -260 B, so this takes the following multiple (764 B of headroom). A
  // documented KB-multiple bump, never a silent re-pin.
  // History: 75776 → 76800 (75 KB): spec
  // layer 1b — upgrade's set carries the same growth (see routerPlusMode above) and measures
  // 75498 B, which would leave 278 B under the 74 KB ceiling — the re-pin-waiting shape this file
  // rejects — so it takes the following multiple (1302 B of headroom). A documented KB-multiple
  // bump, never a silent re-pin.
  // History: 70656 → 75776 (74 KB): the
  // index-navigator hotfix — upgrade's set carries BOTH its own growth (see routerPlusMode above)
  // and composition-handoff.md's navigator-finalizer block. FINAL measurement after the last
  // council fold: 74159 B (the 44973 pair + report-footer 11299 + composition-handoff 6253 +
  // deploy-tail 9185 + command-shapes 2449). 74752 would leave 593 B — the same re-pin-waiting
  // shape the pair budget rejects — so this takes the following multiple (1617 B of headroom).
  // History: 68608 → 70656 (69 KB):
  // feedback-hardening Plan 3 Phase 2 — the step-3 run-list checklist grows upgrade.md (see
  // routerPlusMode above) against 267 B of set headroom; upgrade's set measures 69598 B, and the
  // 68 KB multiple would leave 34 B of headroom — a re-pin waiting to happen rather than a budget
  // (the daily-budget precedent), so this takes the following multiple and keeps ~1 KB.
  // History: 67584 → 68608 (67 KB):
  // feedback-hardening Plan 3 Phase 1 — deploy-tail.md's internals Gotcha gains the L2
  // composed-lines rule (user-grade lines, the machine-line channel, the detected-abnormal alarm
  // gate, the ensure token-slot exception; ~0.8 KB) against ~3 B of headroom; upgrade's set
  // measures 68341 B — the same documented KB-multiple bump, never a silent re-pin.
  // History: 66560 → 67584 (66 KB):
  // delegation Plan 1 Phase 3 — the dispatch mode header rides EVERY read set, and the heaviest
  // (upgrade + its shared files) overflows the 65 KB ceiling; the same documented KB-multiple bump,
  // never a silent re-pin. History: 65536 → 66560 (65 KB): flow
  // Plan 3 Phase 3 — the set-flow + flow-writer mode headers land in the router (two lines riding
  // EVERY read set), overflowing upgrade's set (65745 B) by 209 B — the same documented KB-multiple
  // bump, never a silent re-pin. History: 63488 → 65536 (64 KB):
  // AD-061 Phase 3 — upgrade.md gains the Communication-section reconcile contract (the
  // enumerated outcome set on steps 3/4, the step-8 row) AND composition-handoff.md gains the
  // Communication half of the both-paths refresh paragraph, against 83 B of headroom; the
  // heaviest set (upgrade + its 4 shared files) measures 64526 B — a documented KB-multiple
  // bump, never a silent re-pin. History: 62464 → 63488 (62 KB):
  // AD-061 — the shared command-shapes contract (references/shared/command-shapes.md, ~1.6 KB)
  // joins the probe-instructing modes' read sets; the heaviest set (upgrade + its now-4 shared
  // files) measures 63405 B, over the 61 KB ceiling — a documented KB-multiple bump, never a
  // silent re-pin. Then 61440 → 62464 (61 KB):
  // strip-the-kit 3.6 — upgrade.md gains the consented D8 legacy gates.json migration paragraph
  // (~0.9 KB) against a pair already at its 60 KB ceiling (the deleted verification-profile
  // ensure freed less than the migration costs) — a documented KB-multiple bump, never a silent
  // re-pin. History: 59392 → 61440 (60 KB): the
  // REPORT-FACTS train (Item A, AD-054) — the report-facts full clause lands in report-footer.md
  // (~1 KB, in upgrade.md's read set) and the two binding lines grow upgrade.md itself; the heaviest
  // read set (upgrade + its 3 shared files) measures 61367 B, over the 58 KB budget — a documented
  // KB-multiple bump, never a silent re-pin.
  // History: 58368 → 59392 (58 KB): AD-044
  // Plan 4 Segment B closing fold — report-footer.md documents the autonomy
  // segment on the backend-status placeholder (the composer appends it; the contract must match
  // the pasted surface), ~340 B of new shared contract content vs 86 B over the 57 KB budget —
  // the same documented KB-multiple bump, never a silent re-pin.
  // History: 55296 → 56320 (55 KB): AD-044
  // Plan 4 — the new router mode lines (sandbox-masks, recommendations) ride EVERY mode's read set
  // and upgrade.md gains the Recommendations final section + the autonomy-seed ensure row against
  // 12 B of headroom — a documented KB-multiple bump, never a silent re-pin. Then 56320 → 58368
  // (57 KB): the LANDED Segment-B upgrade.md contract measures ~2.3 KB — the Recommendations
  // section on both exits (~1.1 KB) + the autonomy-declaration ensure paragraph with its step-4/8
  // outcome rows (~1.2 KB) — vs the ~0.5 KB anticipated at Segment A; the same documented
  // KB-multiple bump.
  // History: 53248 → 54272 (53 KB): AD-049 —
  // the heaviest read set (upgrade + its 3 shared files) sat 6 B under the 52 KB budget, so the new
  // doc-parity router line (present in EVERY mode's read set) plus the carry-in verification-profile
  // clause on upgrade.md overflow it by 190 B — a documented KB-multiple bump, never a silent re-pin.
  // Then 54272 → 55296 (54 KB): AD-044 Plan 3 — the same three-pointer contract also lands in
  // composition-handoff.md (a shared file in upgrade's read set), overflowing the pair by ~949 B;
  // the same documented KB-multiple bump.
  daily: 44032, // the no-shared daily modes; 37888 -> 44032 (43 KB): the suite run in CI - gates.md gains that choice, the facts told before the yes, the workflow's part and the runner's rules over the row, against 0 B of headroom;
  // measured 43686 B (router 12087 + gates.md 31599), 5798 B over, 346 B of headroom. History: 36864 → 37888: story S1 of TEST-SUITE-FITS-FIVE-MINUTES — gates.md gains the bounds-file offer, measured 37741 B, 877 B over, the following multiple (the daily precedent). 35840 → 36864: story S5 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED — gates.md gains the script-gate candidate paragraph, measured 35953 B, 113 B over, the following multiple keeping 911 B (the daily precedent). 32768 → 35840: story S4 of CODE-RULES-ARE-THIN-AND-THEIR-MERGE-UNCHECKED, on the maintainer's word (2026-11-29) — gates.md gains the kit-lint candidate paragraph, measured 34581 B, the following multiple keeping 1259 B (the daily precedent). 31744 → 32768: the jev guide adds a header, a router line and a description sentence to SKILL.md, measured 31798 B. 30720 → 31744: S4's checker paragraph, 31626 B. 27648 →
  // 30720 (30 KB): feedback-hardening Plan 2 Phase 2 — gates.md gains the marker's copyable
  // declaration FRAGMENT (a fenced entry carrying `"lcovProducer": true`, validated through
  // validateDeclaration by a named test, so the shown shape can never drift from the schema), the
  // THREE-outcome vocabulary for a declared checker (producer-unrecognized · coverage-domain-narrow ·
  // the ordering arm they are not, plus the tracked-tree census rule and its strict-dominance and
  // no-census-no-claim edges), the three-CLAIM vocabulary for the source-size candidate line
  // (canonical · tool-elsewhere · not-the-tool, in precedence), and the marker's hook-currency
  // consequence with the remove-then-reseed recovery. ~2.5 KB of new contract content against 481 B
  // of headroom. Each outcome's convergence, posture note and risk profile were deliberately routed
  // to recommendations.md — the consent moment owns them, and duplicating them here would have cost
  // a further KB for prose the daily read set never needs. Measured 29702 B after two compression
  // passes: a 29 KB ceiling would leave SIX bytes of headroom, which is a re-pin waiting to happen
  // rather than a budget, so this takes the next multiple and keeps ~1 KB. History: 26624 →
  // 27648 (27 KB): feedback-hardening Plan 2 Phase 1 — the gate schema gains its ONE optional key
  // (`lcovProducer`), so gates.md carries the schema sentence plus the marker's contract inside the
  // producer paragraph (only the literal true claims · the claim binds the DECLARATION, not the run
  // · forward-only, an older kit refuses by name): the pair sat 12 B under the 26 KB ceiling, so
  // every added byte overflows. Measured 27167 B after a compression pass; the same documented
  // KB-multiple bump, never a silent re-pin. History: 25600 →
  // 26624 (26 KB): baseline-practices Plan 1 Phase 4 — gates.md gains the source-size candidate line
  // (the MINTED-only offer condition + the one-line --adopt verb and its idempotence/refusal
  // contract) and the fill's PLACEMENT rule (a non-checker entry lands before a trailing canonical
  // checker; existing entries are never reordered), 1460 B of new contract content against 941 B of
  // headroom — measured 26119 B after a compression pass; the same documented KB-multiple bump,
  // never a silent re-pin. History: 24576 →
  // 25600 (25 KB): delegation Plan 1 Phase 3 — the dispatch mode header rides EVERY daily read set,
  // and the heaviest (gates) measures 24659 B, 83 B over the 24 KB ceiling; the same documented
  // KB-multiple bump, never a silent re-pin. History: 23552 →
  // 24576 (24 KB): kit-inert-gate Phase 2 — gates.md gains the `coverage=` summary contract (the
  // CLOSED four-value set with one value defined per run outcome, the DETAIL-not-a-new-state rule,
  // and the derived-from-the-checker's-own-anchored-lines honesty, then the round-1 fold's
  // cross-read + contradiction rule) against 872 B of headroom; measured 24139 B after a
  // compression pass — a documented KB-multiple bump, never a silent re-pin. History: 20480 →
  // 23552 (23 KB): kit-inert-gate Phase 1 — gates.md gains the coverage producer/checker pairing
  // contract (the CLOSED producer form, its path-shaped-tail rule WITH the stated residual, the
  // AW_GIT_DIR destination rule, the withhold + the three write-time refusals on both declaration
  // paths) and the zero-project-verification-gate note: ~2.2 KB of new contract content against
  // ZERO headroom — the pair sat at EXACTLY 20480 B, so every added byte overflows. Measured
  // 22680 B after a compression pass; a documented KB-multiple bump, never a silent re-pin.
  // History: 19456 →
  // 20480 (20 KB): flow Plan 4 Phase 1 — gates.md gains the Decision-7/8 armed --pre-review
  // recording-lane contract (the subset-attempt counting context, the diagnosis/fresh-eyes hard
  // stop) and the D10 evidenceHashes.flow binding on --final, ~1.2 KB of new contract content
  // against ~230 B of headroom — a documented KB-multiple bump, never a silent re-pin. 16384 →
  // 17408 (17 KB): AD-052 replaces gates.md's one-sentence offer description with the closed-world
  // contract paragraph (allowlist membership + the uniform `<pm> exec` hook-free form + the per-PM
  // fail-closed floor + the runtime-residual disclosure), 738 B of new contract content against
  // 471 B of headroom, overflowing by 267 B after trimming — a documented KB-multiple bump, never
  // a silent re-pin. Then 17408 → 18432 (18 KB): AD-060 — the worktrees mode header lands in the
  // router (one line riding EVERY daily read set), overflowing gates by 67 B; the same documented
  // KB-multiple bump. Then 18432 → 19456 (19 KB): flow Plan 3 Phase 3 — the set-flow + flow-writer
  // mode headers land in the router (two lines riding EVERY daily read set), overflowing gates
  // (18639 B) by 207 B; the same documented KB-multiple bump.
};
const readBudget = async () => {
  const { ROUTER_PLUS_MODE_BUDGET: routerPlusModeBudget } = await import('./mode-budgets/index.test.mjs');
  return { ...FILE_BUDGET, routerPlusMode: routerPlusModeBudget };
};
const DAILY = ['help', 'backends', 'recipes', 'procedures', 'gates'];

describe('router contract — D6 byte budgets hold over the real files (e)', () => {
  const routerBytes = bytesOf(join(kitRoot, 'SKILL.md'));

  it(`router ≤ ${FILE_BUDGET.router} B`, () => {
    assert.ok(routerBytes <= FILE_BUDGET.router, `router is ${routerBytes} B (> ${FILE_BUDGET.router})`);
  });

  for (const key of modeKeys) {
    it(`${key}: router+mode and the full read set stay within their budgets`, async () => {
      const budget = await readBudget();
      const modeBytes = bytesOf(join(MODES_DIR, `${key}.md`));
      const sharedBytes = parseRequires(readMode(key), `modes/${key}.md`)
        .map((d) => bytesOf(join(SHARED_DIR, d.slice(`${VAR}/references/shared/`.length))))
        .reduce((a, b) => a + b, 0);
      const pair = routerBytes + modeBytes;
      const full = pair + sharedBytes;
      assert.ok(pair <= budget.routerPlusMode, `${key}: router+mode = ${pair} B (> ${budget.routerPlusMode})`);
      assert.ok(full <= budget.fullReadSet, `${key}: full read set = ${full} B (> ${budget.fullReadSet})`);
    });
  }

  it(`the daily modes declare no shared files and stay ≤ ${FILE_BUDGET.daily} B with the router`, () => {
    for (const key of DAILY) {
      assert.deepEqual(parseRequires(readMode(key), `modes/${key}.md`), [],
        `${key} is a daily mode — it must not declare shared files`);
      const set = routerBytes + bytesOf(join(MODES_DIR, `${key}.md`));
      assert.ok(set <= FILE_BUDGET.daily, `${key}: daily read set = ${set} B (> ${FILE_BUDGET.daily})`);
    }
  });

  it("spec:jev-guide/S14 BUDGET's keys are exactly router, routerPlusMode, fullReadSet and daily, each a whole multiple of 1024", async () => {
    assert.deepEqual(Object.entries(await readBudget()).map(([key, v]) => [key, Number.isInteger(v / 1024) && v > 0]), [['router', true], ['fullReadSet', true], ['daily', true], ['routerPlusMode', true]]);
  });

  it('is non-vacuous: an inflated synthetic read set trips the same budget comparison (red→green probe)', async () => {
    const { routerPlusMode } = await readBudget();
    const inflated = routerBytes + routerPlusMode; // guaranteed over any real mode size
    assert.ok(!(inflated <= routerPlusMode), 'the budget comparison must reject an oversized read set');
  });
});

// ── (f) the shared command-shapes contract: the declaring set + the router's inline bar ──────
describe('router contract — command-shapes promptless bar (f)', () => {
  const SHAPES = `${VAR}/references/shared/command-shapes.md`;
  // Exactly the probe-instructing modes declare the contract (bootstrap's recon block, upgrade
  // step 1, velocity's version-status routing, the rules mode's record step that has the agent run its
  // own digest command) — NOT universal: minimal modes stay minimal. The
  // pin is closed-world over the KNOWN probe-instructing modes; a future mode that instructs its
  // own improvised probes must be added to DECLARING at review — no mechanical catch exists for
  // it. The router's inline bar below covers only the shared stamp-read every mode routes through.
  const DECLARING = ['bootstrap', 'upgrade', 'velocity', 'rules'];
  const SHAPES_TEXT = readShared('command-shapes.md');
  // The contract's own content pins: the promptless bar, the honest host/config-dependent
  // residual (never a promised prompt), the scope boundary, and the lens citation.
  const SHAPES_TOKENS = [
    'file-read tool', 'ONE plain undecorated command', 'one probe per invocation',
    'no redirects', 'no pipes', 'no command substitution', 'file-edit tools',
    'OUTSIDE this contract', 'plain pipeline per call', 'host/config-dependent',
    'read-lane may auto-approve', 'slip past a prefix allow rule',
    // The search clause: the ordered lanes, the tool, the byte-carrying lane, and the honest
    // residual. Pinned by token so the clause cannot be dropped or softened silently.
    'Searching for TEXT', 'repo-search.mjs', '--pattern-file', 'never enter the command string',
    // A byte-carrying TARGET has the same problem as a byte-carrying pattern, and the canon taught
    // only the pattern half — which is the doc an agent reads when choosing its shell shape, so a
    // stale half here is the reason to improvise a compound.
    '--paths-file',
  ];

  it('the probe-instructing modes — and ONLY those — declare command-shapes.md', () => {
    const declaring = modeKeys
      .filter((k) => parseRequires(readMode(k), `modes/${k}.md`).includes(SHAPES))
      .sort();
    assert.deepEqual(declaring, [...DECLARING].sort(),
      'the command-shapes declaring set drifted from the probe-instructing modes');
  });

  it('the router stamp-read carries the inline bar (file-read tool or one plain command)', () => {
    const slice = region(ROUTER, '### Version status & the two axes', '### Mode: ', 'router');
    assert.deepEqual(missingTokens(slice, ['file-read tool', 'ONE plain undecorated command']), []);
  });

  it('the contract file carries the promptless-bar tokens (content-pin)', () => {
    assert.deepEqual(missingTokens(SHAPES_TEXT, SHAPES_TOKENS), []);
  });

  it('the contract file names no seeded core and no scanned tool and calls no shell form promptless by construction', () => {
    const shapes = SHAPES_TEXT.toLowerCase().replace(/\s+/gu, ' ');
    assert.deepEqual(['seeded-core', 'promptless by construction', 'scanned kit tool', 'quoting is not a workaround']
      .filter((words) => shapes.includes(words)), []);
  });

  it('the contract file promises NO guaranteed prompt (negative pin on the withdrawn claim)', () => {
    assert.ok(!SHAPES_TEXT.toLowerCase().includes('always prompts'),
      'the contract must state the host/config-dependent residual, never promise a prompt');
  });

  it('is non-vacuous: a doctored contract with a stripped token is reported missing (red→green probe)', () => {
    const doctored = SHAPES_TEXT.replaceAll('host/config-dependent', 'REDACTED');
    assert.deepEqual(missingTokens(doctored, SHAPES_TOKENS), ['host/config-dependent']);
  });

  it('the router References line labels every shared contract (references-label-map)', () => {
    // Closed-world basename → human-label map: keys must equal the real references/shared/ set,
    // every label must render in the router's ## References region.
    const LABELS = {
      'report-footer.md': 'report footer',
      'composition-handoff.md': 'composition hand-off',
      'deploy-tail.md': 'deploy tail',
      'command-shapes.md': 'command shapes',
    };
    assert.deepEqual(Object.keys(LABELS).sort(), [...sharedNames].sort(),
      'the basename → label map must cover exactly the real references/shared/ files');
    const refs = region(ROUTER, '## References', null, 'router');
    for (const label of Object.values(LABELS)) {
      assert.ok(refs.includes(label),
        `the router References region is missing the "${label}" shared-contract label`);
    }
  });
});
