#!/usr/bin/env node
// version-sync.mjs — the release-cycle version-sync verifier AND bump writer (repo-local, tracked).
//
// Each family package carries its version in up to FOUR places: package.json, capability.json,
// SKILL.md frontmatter `metadata.version`, and the newest `## X.Y.Z` heading of its CHANGELOG.md.
// A bridge ALSO carries a FIFTH constant the four miss — `AW_BRIDGE_VERSION` in every `bin/*.sh`
// wrapper that MINTS a receipt (and the kit mirror) — verified and bumped by the dedicated lane below.
// A release bump used to be ~12-20 hand-edits, and the old failure mode is one source silently
// left behind. This script IS the deterministic check the release cycle runs instead of a
// frontier re-read: for every package dir it collects each source THE PACKAGE ACTUALLY CARRIES
// (a bridge has no package.json — sources are resolved per package, never assumed), compares
// them, and reports the per-package sync state.
//
//   node scripts/release/version-sync.mjs [--expect <pkg>=X.Y.Z]... [--json] [--root <dir>]
//   node scripts/release/version-sync.mjs --bump <pkg>=X.Y.Z [--bump <pkg>=X.Y.Z]... [--root <dir>]
//
// `--expect` (repeatable) asserts an INTENDED bump: the package must be in sync AND at exactly
// that version. `<pkg>` accepts the directory name or its short alias (memory / engine / kit /
// codex / agy). Exit 0 ONLY when every package is fully in sync and every expectation is met;
// exit 1 names each offending file and the value it carries; exit 2 = usage.
//
// `--bump` (repeatable) WRITES an intended bump across every source the package must carry:
// an npm package (memory / engine / kit) carries all four sources — an ABSENT one is a loud
// refusal (absence is invisible to the verify pass, so the writer must catch it); a bridge
// carries capability.json + SKILL.md PLUS the `AW_BRIDGE_VERSION` wrapper constant in `bin/*.sh`
// (every anchor rewritten, under the closed one-anchor-PER-FILE rule), and a bridge bump re-syncs that bridge's kit mirror
// via scripts/sync-mirrors.mjs. Discipline: preflight-then-mutate (every target source parses
// BEFORE any write), per-source idempotent apply (a source already at the target is skipped
// with a stated note — a killed half-write is repaired by re-running), never a downgrade (an
// uncommitted wrong bump is repaired by git, not by a downgrade flag). The CHANGELOG write
// inserts a loud RELEASE-STUB heading (undated-heading convention, date + marker inside the
// text) that the dispatcher's live preflight refuses to ship. `--bump` and `--expect` in ONE
// invocation is refused at parse time — the verify pass runs as a separate post-bump
// invocation, keeping it the independent check.
//
// The authoritative-source precedence (package.json first, SKILL.md fallback) is reused from the
// kit's manifest validator (readAuthoritativeVersion) as the BASE line; the other sources are
// parsed here independently — the cross-source comparison is the whole point of this script.
// Dependency-free, Node >= 22. No side effects on import.

import { readFileSync, writeFileSync, existsSync, readdirSync, realpathSync } from 'node:fs';
import { join, resolve, dirname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readAuthoritativeVersion } from '../../agent-workflow-kit/tools/manifest/validate.mjs';
import { syncBridgeMirror, BRIDGE_DIRECTORIES } from '../sync-mirrors/index.mjs';
import { checkBridgeBaselines } from './bridge-baseline.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = resolve(HERE, '..', '..');

// Every family package dir this repo carries, in the canonical order. Sources are resolved per
// package against the real files — a dir that lacks a source simply contributes fewer entries.
export const FAMILY_DIRS = Object.freeze([
  'agent-workflow-memory',
  'agent-workflow-engine',
  'agent-workflow-kit',
  'codex-cli-bridge',
  'antigravity-cli-bridge',
  'typesafe-jev-bridge',
]);

// Short aliases (the publish.yml package vocabulary + the bridge shorthands) → package dir.
export const PACKAGE_ALIASES = Object.freeze({
  memory: 'agent-workflow-memory',
  engine: 'agent-workflow-engine',
  kit: 'agent-workflow-kit',
  codex: 'codex-cli-bridge',
  agy: 'antigravity-cli-bridge',
  antigravity: 'antigravity-cli-bridge',
  jev: 'typesafe-jev-bridge',
});

export const fail = (exitCode, message) => Object.assign(new Error(message), { exitCode });

export const resolvePackageDir = (token) => {
  if (FAMILY_DIRS.includes(token)) return token;
  const aliased = PACKAGE_ALIASES[token];
  if (aliased) return aliased;
  throw fail(2, `unknown package "${token}" (dirs: ${FAMILY_DIRS.join(', ')}; aliases: ${Object.keys(PACKAGE_ALIASES).join(', ')})`);
};

// ── the four independent source parsers ───────────────────────────────────────────────

const SEMVER_RE = /^\d+\.\d+\.\d+$/;

const readJsonVersion = (path) => {
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return typeof parsed.version === 'string' ? parsed.version : null;
  } catch {
    return null;
  }
};

// SKILL.md frontmatter `metadata: version:` — parsed independently of the kit helper (quoted or
// bare), scoped to the frontmatter block so a version in the body never matches. Indent-aware
// DIRECT-CHILD parse (the manifest validator's behavior): only a `version:` at the first indent
// level under `metadata:` counts — a decoy nested deeper (or under another sub-key) never does.
export const readSkillMetadataVersion = (text) => {
  const frontmatter = text.match(/^---\n([\s\S]*?)\n---/);
  if (!frontmatter) return null;
  const lines = frontmatter[1].split('\n');
  const metaIdx = lines.findIndex((line) => /^metadata:\s*$/.test(line));
  if (metaIdx === -1) return null;
  const block = [];
  for (const line of lines.slice(metaIdx + 1)) {
    if (line.trim() === '') continue;
    if (/^\S/.test(line)) break; // dedent → left the metadata block
    block.push(line);
  }
  if (block.length === 0) return null;
  const childIndent = block[0].match(/^(\s+)/)[1];
  const directChild = new RegExp(`^${childIndent}version:\\s*['"]?(\\d+\\.\\d+\\.\\d+)['"]?\\s*$`);
  const match = block.map((line) => line.match(directChild)).find(Boolean);
  return match ? match[1] : null;
};

// The NEWEST `## X.Y.Z` heading — the first one in the file (CHANGELOGs here are newest-first).
export const readChangelogHeadingVersion = (text) => {
  const match = text.match(/^##\s+(\d+\.\d+\.\d+)\b/m);
  return match ? match[1] : null;
};

// ── the AW_BRIDGE_VERSION wrapper constant (the AD-053 defect: a FIFTH source, invisible above) ──

// A bridge receipt-minting wrapper carries `AW_BRIDGE_VERSION="X.Y.Z"` (the receipt identity,
// AD-038) — a version constant the four-source verify pass never collected, so a bump silently left
// it behind (2 real release blockers on AD-053, hand-fixed). The kit mirror carries a byte-identical
// copy, so the drift class spans every such constant on BOTH surfaces (each bridge's canonical
// wrappers + its kit mirror). The closed rule is per FILE, not per bridge: **at most ONE anchored
// assignment in any one bin/*.sh, and at least one across them**. Two anchors in ONE file is the
// SHADOW the rule exists to catch (bash resolves the LAST assignment, so the receipt drifts);
// two anchors in TWO files is ordinary — codex-cli-bridge mints a receipt from BOTH its review
// wrapper (AD-038) and its exec wrapper (the delegation exec receipt), and each needs the version it
// stamps. Match ANY assignment line (canonical or not) and count EVERY occurrence — a valid
// line plus a later malformed/unquoted one would pass a canonical-only match while bash actually uses
// the LAST assignment (receipt drift); its canonical form is validated separately. The detection
// spans every shell assignment FORM that sets the scalar, not only a bare statement-start one, so a
// canonical anchor plus a later shadow must count as TWO (else verify stays green while bash uses the
// shadow — R2 fold). The forms recognized: a declaration-keyword prefix
// (`export`/`declare`/`readonly`/`typeset`/`local`) with any flags — BOTH `-x`-style (set) and
// `+x`-style (unset, e.g. `declare +x AW_BRIDGE_VERSION=…`) — AND the bare `--` option terminator
// (`export -- AW_BRIDGE_VERSION=…`); and the append form `AW_BRIDGE_VERSION+=…` (a `+=` shadow bash
// resolves LAST). The `[+-][A-Za-z]+` flag class closes the flag dimension entirely (no per-flag
// enumeration — R3 fold). Only the bare canonical spelling is accepted as VALID (below), so every
// recognized non-bare form is DETECTED (counted) then rejected as non-canonical. What is out of scope
// is every form that sets the name WITHOUT the literal `AW_BRIDGE_VERSION=`/`+=` token — an array
// element (`AW_BRIDGE_VERSION[0]=…`, which bash resolves as the scalar), a SPACED arithmetic
// assignment (`(( AW_BRIDGE_VERSION = 9 ))`; the unspaced form carries the token and is detected), an
// eval-constructed name. Probed live, the first two change the value and are MISSED here.
// POSITION-INDEPENDENT on purpose. A line-anchored match missed `OTHER=x AW_BRIDGE_VERSION="9.9.9"`
// and its `export`-prefixed twin — both valid shell, both applied LAST by bash, both invisible to
// verify and to the bump. Rather than enumerate the prefixes that may precede an assignment (which is
// modelling shell again, the thing this lane has spent four rounds removing), ANY occurrence anywhere
// in a line counts. The policy that makes that safe is textual and fail-closed: an occurrence that is
// not the DECLARED anchor is refused, wherever it sits — comment, --help text or heredoc body
// included. A false alarm is a one-line fix an operator can see; a missed shadow ships a version
// nobody chose.
const AW_BRIDGE_VERSION_ASSIGN = /AW_BRIDGE_VERSION\+?=/;
// The anchor is DECLARED, not inferred. It carries a marker no decoy picks up by accident:
//
//     AW_BRIDGE_VERSION="3.4.1"  # aw-version-anchor
//
// Everything before this was a scanner that had to model shell structure, and each one had a blind
// spot: an apostrophe scanner that ended early, an anchor scan that took heredoc decoys as real, a
// heredoc tracker that MASKED real anchors, and then the same tracker admitting decoys because it
// does not know `<<\JS`, `$'JS'`, or the second tag in `cmd <<A <<B`. Four edges in one subarea is
// the signal to remove the surface rather than narrow it: with a declared marker there is NO heredoc
// knowledge left in this script, and the rule is checkable by eye — one marked line, and no other
// assignment-shaped line anywhere in the file.
//
// Honest bound, stated because it is not what "structurally unambiguous" would mean literally: the
// marker defeats an ACCIDENTAL decoy (a JS core that happens to contain the text), not a deliberate
// one. That is the threat model here — the failure this class actually produced was accident.
//
// What a missing anchor really costs, corrected: it is NOT simply an empty version. Under
// `set -euo pipefail` a path that reaches the expansion dies loudly with "unbound variable" — but a
// nonce-LESS codex-exec never reaches it, and an INHERITED environment value would be recorded
// instead, so a wrapper stripped of its anchor can stamp a version nobody in this repo chose.
const AW_BRIDGE_VERSION_MARKER = '# aw-version-anchor';
const AW_BRIDGE_VERSION_CANONICAL = /^[ \t]*AW_BRIDGE_VERSION="(\d+\.\d+\.\d+)"[ \t]+# aw-version-anchor[ \t]*$/;

export const findBridgeVersionAnchors = (pkgDir) => {
  const binDir = join(pkgDir, 'bin');
  if (!existsSync(binDir)) return [];
  return readdirSync(binDir)
    .filter((name) => name.endsWith('.sh'))
    .sort()
    .flatMap((name) => {
      const path = join(binDir, name);
      const text = readFileSync(path, 'utf8');
      return text.split('\n')
        .map((raw, index) => ({ raw, index }))
        .filter(({ raw }) => AW_BRIDGE_VERSION_ASSIGN.test(raw))
        .map(({ index, raw }) => {
          const m = raw.match(AW_BRIDGE_VERSION_CANONICAL);
          return { path, text, raw, index, current: m ? m[1] : null, valid: m !== null };
        });
    });
};

// A wrapper that USES the constant must anchor it. Without this, "at least one anchor per surface"
// hides a deletion: drop `AW_BRIDGE_VERSION=` from the exec wrapper while the review wrapper keeps
// its own, and verify calls the package in sync while the exec receipts stamp an empty version and
// the bump has nothing to restore. The predicate is the USE — a shell expansion of the name — so it
// maintains itself: a wrapper that stops minting receipts stops referencing it and drops out, and a
// new one that starts is caught the moment it reads the variable. (An explicit list would have to be
// edited by hand in exactly the case nobody remembers to.)
const AW_BRIDGE_VERSION_USE = /\$\{?AW_BRIDGE_VERSION\b/;

export const findBridgeVersionUsers = (pkgDir) => {
  const binDir = join(pkgDir, 'bin');
  if (!existsSync(binDir)) return [];
  return readdirSync(binDir)
    .filter((name) => name.endsWith('.sh'))
    .sort()
    .map((name) => ({ path: join(binDir, name), text: readFileSync(join(binDir, name), 'utf8') }))
    // FAIL-CLOSED on purpose: ANY occurrence counts, heredoc bodies and comments included. Demanding
    // an anchor from a wrapper that merely MENTIONS the constant is a loud one-line fix; missing a
    // real use ships an empty version into every receipt that wrapper mints. The earlier
    // heredoc-aware version was the fail-OPEN half of the same mistake as the anchor filter.
    .filter((file) => AW_BRIDGE_VERSION_USE.test(file.text));
};

// The two surfaces a bridge's AW_BRIDGE_VERSION lives on — the canonical wrapper and its kit mirror.
const bridgeWrapperSurfaces = (root, dir) => [
  { where: `${dir}/bin`, pkgDir: join(root, dir) },
  { where: `agent-workflow-kit/bridges/${dir}/bin`, pkgDir: join(root, 'agent-workflow-kit', 'bridges', dir) },
];

// Group the anchors by the FILE they live in — the shadow rule is per file, the presence rule is
// per surface. Insertion order follows findBridgeVersionAnchors' sorted walk, so diagnostics are
// stable.
const anchorsByFile = (anchors) => {
  const byFile = new Map();
  for (const anchor of anchors) {
    if (!byFile.has(anchor.path)) byFile.set(anchor.path, []);
    byFile.get(anchor.path).push(anchor);
  }
  return byFile;
};

// Verify AW_BRIDGE_VERSION ⟷ capability.json (plan 4.2) on BOTH surfaces (mirror included): at most
// one anchor per bin/*.sh, at least one across them, each value == the bridge's capability.json
// version. The comparison source is capability.json DIRECTLY (not the authoritative base, which is
// SKILL.md-derived for a bridge) so the diagnostic names the true source; an unparseable
// capability.json is the source pass's problem, not this one. Any drift, a missing anchor, or a
// same-file shadow is a named problem (a mirror-only drift reds too), and EVERY anchor is checked —
// stopping at the first would let a second wrapper's stale constant ship.
export const checkBridgeWrapperVersion = (root, dir) => {
  const problems = [];
  const capVersion = readJsonVersion(join(root, dir, 'capability.json'));
  if (capVersion === null) return problems;
  for (const { where, pkgDir } of bridgeWrapperSurfaces(root, dir)) {
    const anchors = findBridgeVersionAnchors(pkgDir);
    if (anchors.length === 0) {
      problems.push(`${where}/*.sh: expected AT LEAST ONE AW_BRIDGE_VERSION anchor, found 0`);
      continue;
    }
    const anchored = new Set(anchors.filter((a) => a.valid).map((a) => a.path));
    for (const user of findBridgeVersionUsers(pkgDir)) {
      if (!anchored.has(user.path)) {
        problems.push(`${where}/${basename(user.path)}: USES $AW_BRIDGE_VERSION but carries no anchor — it would stamp an empty version into every receipt it mints, and the bump has nothing to rewrite`);
      }
    }
    for (const [path, fileAnchors] of anchorsByFile(anchors)) {
      const marked = fileAnchors.filter((a) => a.valid);
      const unmarked = fileAnchors.filter((a) => !a.valid);
      // Any assignment-shaped line that is NOT the declared anchor: a genuine shadow bash would
      // resolve last, or a decoy that could stand in for a deleted anchor. Both are refused by line,
      // and neither needs anyone to know whether it sits inside a heredoc.
      for (const stray of unmarked) {
        problems.push(`${where}/${basename(path)} line ${stray.index + 1}: an AW_BRIDGE_VERSION assignment that is not the declared anchor (${stray.raw.trim()}) — the anchor is the ONE line spelled \`AW_BRIDGE_VERSION="X.Y.Z"  ${AW_BRIDGE_VERSION_MARKER}\`; every other assignment-shaped line is refused, whether it is a shadow bash would resolve last or text that could stand in for a deleted anchor`);
      }
      if (marked.length > 1) {
        problems.push(`${where}/${basename(path)}: expected AT MOST ONE declared AW_BRIDGE_VERSION anchor in one file, found ${marked.length} — bash resolves the LAST assignment, so a shadow drifts the receipt`);
        continue;
      }
      if (marked.length === 0) continue; // reported by the USE rule above when the wrapper needs one
      if (marked[0].current !== capVersion) {
        problems.push(`${where}/${basename(path)}: AW_BRIDGE_VERSION ${marked[0].current} ≠ ${capVersion} (capability.json)`);
      }
    }
  }
  return problems;
};

// ── per-package collection + comparison ───────────────────────────────────────────────

// Collect every version source the package dir actually carries. Each entry: { file, version }
// (version null = the file exists but no version could be parsed — reported as a defect, never
// silently skipped).
export const collectSources = (root, dir) => {
  const sources = [];
  const push = (rel, version) => sources.push({ file: `${dir}/${rel}`, version });
  const pkgPath = join(root, dir, 'package.json');
  if (existsSync(pkgPath)) push('package.json', readJsonVersion(pkgPath));
  const capPath = join(root, dir, 'capability.json');
  if (existsSync(capPath)) push('capability.json', readJsonVersion(capPath));
  const skillPath = join(root, dir, 'SKILL.md');
  if (existsSync(skillPath)) push('SKILL.md', readSkillMetadataVersion(readFileSync(skillPath, 'utf8')));
  const changelogPath = join(root, dir, 'CHANGELOG.md');
  if (existsSync(changelogPath)) push('CHANGELOG.md', readChangelogHeadingVersion(readFileSync(changelogPath, 'utf8')));
  return sources;
};

// Compare one package's sources → { dir, base, sources, inSync, problems[] }. The kit's
// readAuthoritativeVersion supplies the BASE (package.json first, SKILL.md fallback); every
// other source must equal it exactly.
export const checkPackage = (root, dir) => {
  const sources = collectSources(root, dir);
  const problems = [];
  if (sources.length === 0) {
    return { dir, base: null, sources, inSync: false, problems: [`${dir}: no version source found (no package.json / capability.json / SKILL.md / CHANGELOG.md)`] };
  }
  const authoritative = readAuthoritativeVersion(join(root, dir));
  const base = authoritative.version;
  if (base === null || !SEMVER_RE.test(base)) {
    problems.push(`${dir}: authoritative version unreadable (${authoritative.from})`);
  }
  for (const source of sources) {
    if (source.version === null) {
      problems.push(`${source.file}: carries no parseable version`);
    } else if (base !== null && source.version !== base) {
      problems.push(`${source.file}: ${source.version} ≠ ${base} (authoritative ${authoritative.from})`);
    }
  }
  // A bridge carries a FIFTH constant the four sources miss — AW_BRIDGE_VERSION in bin/*.sh, on the
  // canonical wrapper AND its kit mirror. Verify both against capability.json (4.2 — AD-053 drift).
  if (BRIDGE_DIRECTORIES.includes(dir)) {
    problems.push(...checkBridgeWrapperVersion(root, dir));
  }
  return { dir, base, sources, inSync: problems.length === 0, problems };
};

// Assert an intended bump on an already-checked package report.
export const checkExpectation = (report, expectedVersion) => {
  const problems = [];
  if (!report.inSync) {
    problems.push(`${report.dir}: expected ${expectedVersion} but the package is not in sync`);
  } else if (report.base !== expectedVersion) {
    problems.push(`${report.dir}: expected ${expectedVersion}, found ${report.base}`);
  }
  return problems;
};

// ── the --bump writer ─────────────────────────────────────────────────────────────────

// The source set a package MUST carry for a bump (stricter than the verify pass, whose
// collectSources is existence-driven and therefore blind to an absent file): npm packages carry
// all four sources; only bridges legitimately carry just capability.json + SKILL.md (their
// AW_BRIDGE_VERSION wrapper constant is a SEPARATE lane, appended to the bump plan below).
const NPM_SOURCE_FILES = Object.freeze(['package.json', 'capability.json', 'SKILL.md', 'CHANGELOG.md']);
const BRIDGE_SOURCE_FILES = Object.freeze(['capability.json', 'SKILL.md']);
export const expectedSourceFiles = (dir) => (BRIDGE_DIRECTORIES.includes(dir) ? BRIDGE_SOURCE_FILES : NPM_SOURCE_FILES);

const compareSemver = (a, b) => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) {
    if (pa[i] !== pb[i]) return pa[i] - pb[i];
  }
  return 0;
};

const escapeRe = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export const STUB_MARKER = 'RELEASE-STUB';

// D4: the stub keeps the packages' UNDATED heading convention (`## X.Y.Z — Title`) and carries
// the date + the loud marker INSIDE the text; the same release session replaces it with the real
// entry (wording stays frontier), and the dispatcher's live preflight refuses to ship it.
export const makeChangelogStubHeading = (version, today) =>
  `## ${version} — ${STUB_MARKER} (bumped ${today} — replace with the real entry title)`;

// Each prepare* parses one source and returns a pending write WITHOUT touching the file:
// { label, path, action: 'write' | 'skip', note, nextText? }. Any parse miss throws a loud
// refusal naming the file — and because every prepare runs before any apply, zero writes happen.

const prepareJsonVersionWrite = (path, label, target) => {
  const text = readFileSync(path, 'utf8');
  const current = readJsonVersion(path);
  if (current === null) throw fail(1, `${label}: carries no parseable version — refusing the bump (zero writes)`);
  if (current === target) return { label, path, action: 'skip', note: `already at ${target}` };
  // Line-anchored, value-exact: only the version-carrying line changes; formatting is preserved.
  const lineRe = new RegExp(`^(\\s*"version"\\s*:\\s*")${escapeRe(current)}(")`, 'm');
  if (!lineRe.test(text)) throw fail(1, `${label}: cannot locate the "version" line carrying ${current} — refusing the bump (zero writes)`);
  return { label, path, action: 'write', note: `${current} → ${target}`, nextText: text.replace(lineRe, `$1${target}$2`) };
};

// Rewrite the SKILL.md frontmatter `metadata.version` with EXACTLY the reader's scoping
// (readSkillMetadataVersion above): frontmatter block → `metadata:` → first-indent direct child.
// The replacement targets the resolved LINE INDEX, so an identically-indented decoy under a
// later top-level key (or nested deeper) is never touched. Returns null when the reader would.
export const writeSkillMetadataVersion = (text, target) => {
  const frontmatter = text.match(/^---\n([\s\S]*?)\n---/);
  if (!frontmatter) return null;
  const lines = frontmatter[1].split('\n');
  const metaIdx = lines.findIndex((line) => /^metadata:\s*$/.test(line));
  if (metaIdx === -1) return null;
  const blockIdx = [];
  for (let i = metaIdx + 1; i < lines.length; i += 1) {
    if (lines[i].trim() === '') continue;
    if (/^\S/.test(lines[i])) break; // dedent → left the metadata block
    blockIdx.push(i);
  }
  if (blockIdx.length === 0) return null;
  const childIndent = lines[blockIdx[0]].match(/^(\s+)/)[1];
  const directChild = new RegExp(`^(${childIndent}version:\\s*['"]?)\\d+\\.\\d+\\.\\d+(['"]?\\s*)$`);
  const hit = blockIdx.find((i) => directChild.test(lines[i]));
  if (hit === undefined) return null;
  lines[hit] = lines[hit].replace(directChild, `$1${target}$2`);
  return `---\n${lines.join('\n')}${text.slice(4 + frontmatter[1].length)}`;
};

const prepareSkillWrite = (path, label, target) => {
  const text = readFileSync(path, 'utf8');
  const current = readSkillMetadataVersion(text);
  if (current === null) throw fail(1, `${label}: carries no parseable metadata.version — refusing the bump (zero writes)`);
  if (current === target) return { label, path, action: 'skip', note: `already at ${target}` };
  const nextText = writeSkillMetadataVersion(text, target);
  if (nextText === null) throw fail(1, `${label}: cannot rewrite metadata.version — refusing the bump (zero writes)`);
  return { label, path, action: 'write', note: `${current} → ${target}`, nextText };
};

const prepareChangelogWrite = (path, label, target, today) => {
  const text = readFileSync(path, 'utf8');
  const current = readChangelogHeadingVersion(text);
  if (current === null) throw fail(1, `${label}: carries no parseable version heading — refusing the bump (zero writes)`);
  if (current === target) return { label, path, action: 'skip', note: `newest heading already at ${target} (no duplicate stub)` };
  const headingMatch = text.match(/^##\s+\d+\.\d+\.\d+\b.*$/m);
  const stub = `${makeChangelogStubHeading(target, today)}\n\n`;
  return {
    label,
    path,
    action: 'write',
    note: `${STUB_MARKER} heading inserted above ${current}`,
    nextText: text.slice(0, headingMatch.index) + stub + text.slice(headingMatch.index),
  };
};

// The bridge wrappers' AW_BRIDGE_VERSION bump (4.1): rewrite EVERY anchored assignment across the
// bridge's bin/*.sh under the closed rule — zero anchors across them, or a SAME-FILE shadow, is a
// loud preflight refusal with zero writes. One write per anchored FILE, so a bridge whose review and
// exec wrappers both mint receipts moves both constants in one bump; a sibling carrying no anchor is
// never touched. Only the CANONICAL wrappers are rewritten here; the kit mirror is re-synced from
// them by syncBridgeMirror after the applies (buildBumpPlan's caller), so the mirror moves
// byte-identical.
// The anchor rules over ONE surface, throwing on the first violation. Run over BOTH surfaces before
// any write is prepared: the mirror is regenerated from the canonical copy AFTER the applies, so a
// mirror-only missing, doubled or unmarked anchor used to be silently overwritten — the bump never
// looked, and syncBridgeMirror erased the evidence the verify pass had reported. Refuse rather than
// repair: the mirror is where AD-053 actually bit, a hand-edited mirror is itself a defect worth
// seeing, and preflight-before-mutate is the property that makes every other refusal here credible.
const assertBridgeAnchorRules = (pkgDir, where) => {
  const anchors = findBridgeVersionAnchors(pkgDir);
  if (anchors.filter((a) => a.valid).length === 0) {
    throw fail(1, `${where}/*.sh: expected AT LEAST ONE declared AW_BRIDGE_VERSION="X.Y.Z"  ${AW_BRIDGE_VERSION_MARKER} across bin/*.sh, found 0 — refusing the bump (zero writes)`);
  }
  const anchored = new Set(anchors.filter((a) => a.valid).map((a) => a.path));
  const orphan = findBridgeVersionUsers(pkgDir).find((user) => !anchored.has(user.path));
  if (orphan !== undefined) {
    throw fail(1, `${where}/${basename(orphan.path)}: USES $AW_BRIDGE_VERSION but carries no anchor to rewrite — refusing the bump (zero writes); restore the anchor or stop using the constant`);
  }
  for (const [path, fileAnchors] of anchorsByFile(anchors)) {
    const stray = fileAnchors.find((a) => !a.valid);
    if (stray !== undefined) {
      throw fail(1, `${where}/${basename(path)} line ${stray.index + 1}: an AW_BRIDGE_VERSION assignment that is not the declared anchor (${stray.raw.trim()}) — the bump rewrites only the ONE line spelled AW_BRIDGE_VERSION="X.Y.Z"  ${AW_BRIDGE_VERSION_MARKER}; fix this line by hand (zero writes)`);
    }
    if (fileAnchors.length > 1) {
      throw fail(1, `${where}/${basename(path)}: expected AT MOST ONE declared AW_BRIDGE_VERSION anchor in one file, found ${fileAnchors.length} — bash resolves the LAST assignment, so a shadow drifts the receipt; refusing the bump (zero writes)`);
    }
  }
  return anchors;
};

const prepareBridgeVersionWrites = (root, dir, target) => {
  const surfaces = bridgeWrapperSurfaces(root, dir);
  // BOTH surfaces are validated before ANY write is prepared; only the canonical one is rewritten.
  for (const { where, pkgDir } of surfaces) assertBridgeAnchorRules(pkgDir, where);
  const anchors = findBridgeVersionAnchors(surfaces[0].pkgDir);
  return [...anchorsByFile(anchors)].map(([path, fileAnchors]) => {
    const relLabel = `${dir}/bin/${basename(path)}`;
    const { text, current, index } = fileAnchors[0];
    // A canonical anchor can still drift AHEAD of the authoritative source (which is all the outer
    // downgrade check guards), so guard the anchor itself against a downgrade too.
    if (compareSemver(current, target) > 0) {
      throw fail(1, `${relLabel}: AW_BRIDGE_VERSION ${current} is ABOVE --bump ${target} — wrapper downgrade refused (repair an uncommitted wrong bump with git, never a downgrade flag)`);
    }
    if (current === target) return { label: relLabel, path, action: 'skip', note: `AW_BRIDGE_VERSION already at ${target}` };
    // The rewrite targets the LINE the scan matched, by index — never the first textual hit. A decoy
    // inside a heredoc sits earlier in some files, and a positional `.replace(/…/m)` would edit that
    // one and leave the real constant behind.
    const rewritten = text.split('\n');
    rewritten[index] = `AW_BRIDGE_VERSION="${target}"  ${AW_BRIDGE_VERSION_MARKER}`;
    return {
      label: relLabel,
      path,
      action: 'write',
      note: `AW_BRIDGE_VERSION ${current} → ${target}`,
      nextText: rewritten.join('\n'),
    };
  });
};

// Preflight ONE bump target: existence of every required source, downgrade refusal, and a
// prepared (parsed, not yet applied) write per source. Throws loud, exit-1 refusals; the CLI
// runs every plan's preflight before applying ANY of them.
export const buildBumpPlan = (root, dir, targetVersion, today) => {
  const pkgDir = join(root, dir);
  if (!existsSync(pkgDir)) throw fail(1, `${dir}: package dir is absent under ${root} — refusing the bump`);
  const requiredFiles = expectedSourceFiles(dir);
  for (const file of requiredFiles) {
    if (!existsSync(join(pkgDir, file))) {
      throw fail(1, `${dir}/${file}: expected source is ABSENT — refusing the bump (zero writes; the verify pass cannot see an absent source, so the writer must)`);
    }
  }
  const authoritative = readAuthoritativeVersion(pkgDir);
  if (authoritative.version === null || !SEMVER_RE.test(authoritative.version)) {
    throw fail(1, `${dir}: authoritative version unreadable (${authoritative.from}) — refusing the bump`);
  }
  if (compareSemver(targetVersion, authoritative.version) < 0) {
    throw fail(1, `${dir}: --bump ${targetVersion} is BELOW the current ${authoritative.version} — downgrade refused (repair an uncommitted wrong bump with git, never with a downgrade)`);
  }
  const writes = requiredFiles.map((file) => {
    const path = join(pkgDir, file);
    const label = `${dir}/${file}`;
    if (file === 'SKILL.md') return prepareSkillWrite(path, label, targetVersion);
    if (file === 'CHANGELOG.md') return prepareChangelogWrite(path, label, targetVersion, today);
    return prepareJsonVersionWrite(path, label, targetVersion);
  });
  // A bridge carries the AW_BRIDGE_VERSION wrapper constant too, once per receipt-minting wrapper —
  // bump each under the closed one-anchor-PER-FILE rule (part of THIS preflight, so a bad anchor
  // refuses before any write across every target).
  if (BRIDGE_DIRECTORIES.includes(dir)) writes.push(...prepareBridgeVersionWrites(root, dir, targetVersion));
  return { dir, targetVersion, writes };
};

// ── CLI ───────────────────────────────────────────────────────────────────────────────

const USAGE =
  'usage: version-sync.mjs [--expect <pkg>=X.Y.Z]... [--json] [--root <dir>]\n' +
  '       version-sync.mjs --bump <pkg>=X.Y.Z [--bump <pkg>=X.Y.Z]... [--root <dir>]';

const parsePkgVersionToken = (flag, token) => {
  if (token === undefined) throw fail(2, `${flag} requires <pkg>=X.Y.Z`);
  const eq = token.indexOf('=');
  if (eq <= 0 || eq === token.length - 1) throw fail(2, `${flag} must be <pkg>=X.Y.Z (got "${token}")`);
  const version = token.slice(eq + 1);
  if (!SEMVER_RE.test(version)) throw fail(2, `${flag} version must be X.Y.Z (got "${version}")`);
  return { dir: resolvePackageDir(token.slice(0, eq)), version };
};

const parseArgs = (argv) => {
  const opts = { expect: [], bump: [], json: false, root: null, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--root') {
      i += 1;
      if (argv[i] === undefined) throw fail(2, '--root requires a directory argument');
      opts.root = argv[i];
    } else if (arg === '--expect') {
      i += 1;
      opts.expect.push(parsePkgVersionToken('--expect', argv[i]));
    } else if (arg === '--bump') {
      i += 1;
      const bump = parsePkgVersionToken('--bump', argv[i]);
      if (opts.bump.some((entry) => entry.dir === bump.dir)) {
        throw fail(2, `--bump lists "${bump.dir}" twice — one target version per package`);
      }
      opts.bump.push(bump);
    } else {
      throw fail(2, `unknown argument "${arg}"\n${USAGE}`);
    }
  }
  if (opts.bump.length > 0 && opts.expect.length > 0) {
    throw fail(2, '--bump and --expect cannot share one invocation — run the verify pass (--expect) as a SEPARATE post-bump invocation so it stays the independent check');
  }
  return opts;
};

export const runCli = (argv, deps = {}) => {
  const {
    log = console.log,
    logError = console.error,
    root: defaultRoot = REPO_ROOT,
    today = new Date().toISOString().slice(0, 10),
  } = deps;
  try {
    const opts = parseArgs(argv);
    if (opts.help) {
      log(USAGE);
      return 0;
    }
    const root = opts.root ?? defaultRoot;

    if (opts.bump.length > 0) {
      // Preflight EVERY plan before applying ANY write — a refusal on the last target must
      // leave the first target's files untouched too.
      const plans = opts.bump.map(({ dir, version }) => buildBumpPlan(root, dir, version, today));
      for (const plan of plans) {
        for (const write of plan.writes) {
          if (write.action === 'skip') {
            log(`[version-sync] ${write.label}: skipped — ${write.note}`);
            continue;
          }
          writeFileSync(write.path, write.nextText);
          log(`[version-sync] ${write.label}: ${write.note}`);
        }
        if (BRIDGE_DIRECTORIES.includes(plan.dir)) {
          const changes = syncBridgeMirror(root, plan.dir);
          log(`[version-sync] ${plan.dir}: kit bridge mirror re-synced (${changes.length} file(s) changed)`);
        }
        log(`[version-sync] ${plan.dir}: bumped to ${plan.targetVersion}.`);
      }
      log('[version-sync] done — run the no-flag / --expect verify pass as the separate, independent check.');
      return 0;
    }

    const reports = FAMILY_DIRS.filter((dir) => existsSync(join(root, dir))).map((dir) => checkPackage(root, dir));
    if (reports.length === 0) throw fail(2, `no family package dir found under ${root}`);
    const problems = reports.flatMap((report) => report.problems);
    for (const { dir, version } of opts.expect) {
      const report = reports.find((entry) => entry.dir === dir);
      if (!report) problems.push(`${dir}: expected ${version} but the package dir is absent`);
      else problems.push(...checkExpectation(report, version));
    }
    if (opts.expect.length > 0) problems.push(...checkBridgeBaselines(root, BRIDGE_DIRECTORIES));
    if (opts.json) {
      log(JSON.stringify({ inSync: problems.length === 0, packages: reports, problems }, null, 2));
    } else {
      for (const report of reports) {
        const state = report.inSync ? 'in sync' : 'OUT OF SYNC';
        log(`${report.dir}: ${report.base ?? '?'} — ${state} (${report.sources.length} sources)`);
      }
      for (const problem of problems) logError(`[version-sync] ${problem}`);
      log(problems.length === 0 ? '[version-sync] all sources in sync.' : `[version-sync] ${problems.length} problem(s).`);
    }
    return problems.length === 0 ? 0 : 1;
  } catch (err) {
    logError(`[version-sync] ${err.message}`);
    return err.exitCode ?? 1;
  }
};

// Run main() only when executed directly, never on import. Compare by REAL path: an entry point
// reached through a symlink resolves to its target, so a raw string compare reads the two as
// different and the CLI never runs. realpathSync collapses the link so both sides match.
const isDirectRun = (() => {
  const invoked = process.argv[1];
  if (!invoked) return false;
  try {
    return realpathSync(invoked) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (isDirectRun) process.exitCode = runCli(process.argv.slice(2));
