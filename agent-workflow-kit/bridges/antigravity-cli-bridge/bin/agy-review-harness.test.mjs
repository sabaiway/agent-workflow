// Shared harness for the agy-review wrapper suites. PORTING TRAP: agy takes the prompt as the
// `-p` ARGV value, NOT stdin — the fake captures the -p value from argv.
import assert from 'node:assert/strict';
import { after } from 'node:test';
import {
  mkdtempSync, mkdirSync, writeFileSync, chmodSync, rmSync, readFileSync,
  existsSync, readdirSync, symlinkSync, cpSync, renameSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFile } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url));
export const DEFAULT_MODEL = JSON.parse(readFileSync(join(HERE, '..', 'capability.json'), 'utf8')).posture.model;
export const OFFERED_MODEL = 'gemini-3.7-flash-low';
export const REVIEW_ARGUMENTS = ['code', '--facts', 'a verified fact'];
const ESCAPE_BYTE = 27;
export const escapeCharacter = String.fromCharCode(ESCAPE_BYTE);
export const WRAPPER = join(HERE, 'agy-review.sh');
export const REMOVE_SANDBOX = { recursive: true, force: true };
export const EXECUTABLE_MODE = 0o755;
export const escapeSingleQuotes = (text) => text.replaceAll("'", String.raw`'\''`);
const fakeDefaultModel = escapeSingleQuotes(DEFAULT_MODEL);
const FAKE_AGY_VERSION = '1.6.2';
export const SETTINGS_OPTION = '--settings';
const FAKE_AGY_FLAGS = `--output-format --json-schema --disable-slash-commands --effort --mode ${SETTINGS_OPTION}`;
export const extractSettingsArguments = (argumentsPassed) => argumentsPassed.flatMap((argument, index) => {
  if (argument === SETTINGS_OPTION) return [argument, argumentsPassed[index + 1]];
  if (argument.startsWith(`${SETTINGS_OPTION}=`)) return [argument];
  return [];
});

const FAKE_ENVELOPE_ENCODER = [
  'const text = require("node:fs").readFileSync(0, "utf8");',
  'const [conversationId, status, shape, deniedActions] = process.argv.slice(1);',
  'const envelope = { conversation_id: conversationId, status, response: text, duration_seconds: 1.5, num_turns: 1,',
  '  usage: { input_tokens: 10, output_tokens: 5, thinking_tokens: 0, cache_read_tokens: 0, total_tokens: 15 } };',
  'if (shape === "missing") delete envelope.conversation_id;',
  'if (shape === "number") envelope.conversation_id = 42;',
  'if (deniedActions !== "") envelope.denied_actions = JSON.parse(deniedActions);',
  'process.stdout.write(`${JSON.stringify(envelope)}\\n`);',
].join('\n');

export const FAKE_AGY = [
  '#!/usr/bin/env bash',
  'set -u',
  // --help / --version answer BEFORE any capture file is touched — a probe is never a paid dispatch.
  'case "${1:-}" in',
  '  --help|-h)',
  '    if [[ -n "${AGY_FAKE_HELP_EXIT:-}" ]]; then echo "fake agy: help unavailable" >&2; exit "$AGY_FAKE_HELP_EXIT"; fi',
  `    for flag in ${FAKE_AGY_FLAGS}; do`,
  '      if [[ "$flag" == "${AGY_FAKE_HELP_OMIT:-}" ]]; then continue; fi',
  '      printf "  %s   fake capability line\\n" "$flag"',
  '    done',
  '    if [[ -n "${AGY_FAKE_HELP_EXTRA:-}" ]]; then printf "%s\\n" "$AGY_FAKE_HELP_EXTRA"; fi',
  '    exit 0 ;;',
  '  --version)',
  '    if [[ -z "${AGY_FAKE_VERSION_SILENT:-}" ]]; then',
  `      printf "%s\\n" "\${AGY_FAKE_VERSION:-${FAKE_AGY_VERSION}}"`,
  '    fi',
  '    exit "${AGY_FAKE_VERSION_EXIT:-0}" ;;',
  '  models)',
  '    printf "models %s %s\\n" "${FOO_API_KEY:-unset}" "${ANTIGRAVITY_API_KEY:-unset}" >> "${AGY_FAKE_MODELS_LOG:-/dev/null}"',
  '    if [[ -n "${AGY_FAKE_MODELS+x}" ]]; then printf "%s" "$AGY_FAKE_MODELS"; else',
  `      printf "%s\\t%s\\n" '${fakeDefaultModel}' '${fakeDefaultModel}' ${OFFERED_MODEL} "Gemini 3.7 Flash (Low)" claude-opus-4-6-thinking "Claude Opus 4.6 (Thinking)"`,
  '    fi',
  '    exit "${AGY_FAKE_MODELS_STATUS:-0}" ;;',
  'esac',
  ': "${AGY_FAKE_ARGV:=/dev/null}"',
  ': "${AGY_FAKE_ENV:=/dev/null}"',
  ': "${AGY_FAKE_PROMPT:=/dev/null}"',
  ': "${AGY_FAKE_SENTINEL:=/dev/null}"',
  'printf invoked > "$AGY_FAKE_SENTINEL"',
  'printf "%s" "$PWD" > "${AGY_FAKE_CWD:-/dev/null}"',
  '{ for a in "$@"; do printf "%s\\n" "$a"; done; } > "$AGY_FAKE_ARGV"',
  '{ echo "FOO_API_KEY=${FOO_API_KEY:-<unset>}"; echo "ANTIGRAVITY_API_KEY=${ANTIGRAVITY_API_KEY:-<unset>}"; } > "$AGY_FAKE_ENV"',
  'prompt=""',
  'prev=""; for a in "$@"; do if [[ "$prev" == "-p" ]]; then prompt="$a"; printf "%s" "$a" > "$AGY_FAKE_PROMPT"; fi; prev="$a"; done',
  'aw_fmt=""',
  'prev=""; for a in "$@"; do if [[ "$prev" == "--output-format" ]]; then aw_fmt="$a"; fi; prev="$a"; done',
  // AGY_FAKE_BAD_TURN scopes the transport-breaking knobs to ONE turn; AGY_FAKE_RAW_STDOUT bypasses
  // the envelope encoder entirely.
  'aw_fake_matches_turn() {',
  '  [[ "$1" == "$turn" || ( "$1" == final && "$prompt" == *"Requested addresses"* ) ]]',
  '}',
  'aw_fake_emit() {',
  '  local response="$1" status="${AGY_FAKE_STATUS:-SUCCESS}" raw="" denied_actions=""',
  '  if [[ -n "${AGY_FAKE_RAW_STDOUT+x}" ]]; then raw=1; fi',
  '  if [[ -n "${AGY_FAKE_BAD_TURN:-}" && "$turn" != "${AGY_FAKE_BAD_TURN}" ]]; then',
  '    status="SUCCESS"',
  '    raw=""',
  '  fi',
  '  if [[ -n "${AGY_FAKE_STDERR:-}" ]]; then printf "%s\\n" "$AGY_FAKE_STDERR" >&2; fi',
  '  if [[ -n "$raw" ]]; then',
  '    printf "%s" "$AGY_FAKE_RAW_STDOUT"',
  '    return 0',
  '  fi',
  "  if [[ \"${2:-}\" != exact ]]; then response+=$'\\n'; fi",
  '  if [[ "$aw_fmt" != "json" ]]; then',
  '    printf "%s" "$response"',
  '    return 0',
  '  fi',
  '  if aw_fake_matches_turn "${AGY_FAKE_DENIED_TURN:-$turn}"; then denied_actions="${AGY_FAKE_DENIED_ACTIONS:-}"; fi',
  `  printf "%s" "$response" | node -e '${FAKE_ENVELOPE_ENCODER}' -- \\`,
  '    "${AGY_FAKE_CONV_ID:-11111111-2222-3333-4444-555555555555}" "$status" "${AGY_FAKE_CONV_SHAPE:-ok}" "$denied_actions"',
  '}',
  'prev=""; for a in "$@"; do',
  '  if [[ "$prev" == "--add-dir" ]]; then',
  '    printf "%s" "$a" > "${AGY_FAKE_ADDDIR:-/dev/null}"',
  '    stat -c "%a" "$a" > "${AGY_FAKE_ADDDIR_MODE:-/dev/null}" 2>/dev/null || true',
  '    art="$a/precomputed-change-set"',
  '    if [[ -f "$art" ]]; then stat -c "%a" "$art" > "${AGY_FAKE_ARTIFACT_MODE:-/dev/null}" 2>/dev/null || true; cp "$art" "${AGY_FAKE_ARTIFACT_COPY:-/dev/null}" 2>/dev/null || true; fi',
  '  fi; prev="$a"',
  'done',
  'if [[ -n "${AGY_FAKE_SLEEP:-}" ]]; then sleep "$AGY_FAKE_SLEEP"; fi',
  // The fed lane needs a PER-TURN record: each invocation writes prompt/argv to "<file>.<turn>".
  'turn=1',
  'if [[ -n "${AGY_FAKE_TURNS:-}" ]]; then',
  '  if [[ -s "$AGY_FAKE_TURNS" ]]; then turn=$(( $(cat "$AGY_FAKE_TURNS") + 1 )); fi',
  '  printf "%s" "$turn" > "$AGY_FAKE_TURNS"',
  '  printf "%s" "$prompt" > "${AGY_FAKE_PROMPT}.$turn"',
  '  { for a in "$@"; do printf "%s\\n" "$a"; done; } > "${AGY_FAKE_ARGV}.$turn"',
  'fi',
  'if [[ -n "${AGY_FAKE_FAIL_TURN:-}" && "$turn" == "${AGY_FAKE_FAIL_TURN}" ]]; then',
  '  printf "FAKE_TURN_FAILURE\\n" >&2; exit 3',
  'fi',
  'if aw_fake_matches_turn "${AGY_FAKE_BLANK_TURN:-}"; then',
  '  aw_fake_emit "${AGY_FAKE_BLANK_RESPONSE:-}" exact',
  '  exit 0',
  'fi',
  // A FEED turn deliberately misbehaves (a premature verdict) so the isolation invariant is proven
  // against the worst case.
  'if [[ -z "${AGY_FAKE_OUTPUT+x}" && "$prompt" == *"--- BEGIN CHANGE-SET PART "* && "$prompt" != *"Requested addresses"* ]]; then',
  '  aw_fake_emit "$(printf "PREMATURE_FEED_CHATTER\\n### Verdict\\nREWORK")"; exit 0',
  'fi',
  // The FINAL turn answers the delivery-proof request honestly: by reading the bodies it was fed.
  'if [[ -z "${AGY_FAKE_OUTPUT+x}" && "$prompt" == *"Requested addresses"* ]]; then',
  '  req="$(printf "%s" "$prompt" | awk "/^Requested addresses/{f=1; next} f && /^###/{exit} f{print}")"',
  '  entries=()',
  '  mapfile -t _items <<< "$req"',
  '  for _it in "${_items[@]}"; do',
  '    [[ -n "$_it" ]] || continue',
  '    k="$(printf "%s" "$_it" | awk "{print \\$2}")"; l="$(printf "%s" "$_it" | awk "{print \\$4}")"',
  '    src="$k"',
  '    if [[ "${AGY_FAKE_PROOF_DUP:-}" == "1" ]]; then src=1; fi',
  '    if [[ "${AGY_FAKE_PROOF_OMIT:-}" == "$k" ]]; then continue; fi',
  '    body="$(awk -v want="$l" "f && /^--- END CHANGE-SET PART /{exit} f{c++; if (c==want) {print; exit}} /^--- BEGIN CHANGE-SET PART /{f=1}" "${AGY_FAKE_PROMPT}.$src")"',
  '    if [[ "${AGY_FAKE_PROOF_CORRUPT:-}" == "$k" ]]; then body="${body}X"; fi',
  '    entry="$(printf "part %s line %s: %s" "$k" "$l" "$body")"',
  '    if [[ "${AGY_FAKE_PROOF_BULLET:-}" == "1" ]]; then entry="- $entry"; fi',
  '    if [[ "${AGY_FAKE_PROOF_NESTED:-}" == "$k" ]]; then entry="note: I believe $entry"; fi',
  '    if [[ "${AGY_FAKE_PROOF_PAD:-}" == "1" ]]; then entry="$(printf "part %02d line %04d: %s" "$k" "$l" "$body")"; fi',
  '    if [[ "${AGY_FAKE_PROOF_CASE:-}" == "1" ]]; then entry="$(printf "Part %s Line %s: %s" "$k" "$l" "$body")"; fi',
  '    if [[ "${AGY_FAKE_PROOF_HUGE:-}" == "$k" ]]; then entry="$(printf "part %s line 99999999999999999999: %s" "$k" "$body")"; fi',
  '    entries+=("$entry")',
  '    if [[ "${AGY_FAKE_PROOF_TWICE:-}" == "1" ]]; then entries+=("$entry"); fi',
  '  done',
  '  if [[ "${AGY_FAKE_PROOF_EXTRA:-}" == "1" ]]; then entries+=("part 99 line 1: an address nobody asked for"); fi',
  '  if [[ "${AGY_FAKE_PROOF_HUGE_EXTRA:-}" == "1" ]]; then entries+=("part 99999999999999999999 line 1: an invented giant address"); fi',
  '  out="$( {',
  '    if [[ "${AGY_FAKE_PROOF_LATE:-}" == "1" ]]; then printf "### Verdict\\nSHIP\\n"; fi',
  '    if [[ "${AGY_FAKE_PROOF_CASE:-}" == "1" ]]; then printf "### Delivery Proof\\n"; else printf "### Delivery proof\\n"; fi',
  '    if [[ "${AGY_FAKE_PROOF_OUTSIDE:-}" == "1" ]]; then',
  '      printf "(nothing here)\\n### Verdict\\nSHIP\\n"',
  '      if (( ${#entries[@]} > 0 )); then printf "%s\\n" "${entries[@]}"; fi',
  '    else',
  '      if (( ${#entries[@]} > 0 )); then printf "%s\\n" "${entries[@]}"; fi',
  '      printf "### Verdict\\n%s\\n" "${AGY_FAKE_FINAL_VERDICT:-SHIP}"',
  '    fi',
  '    if [[ -n "${AGY_FAKE_FINAL_APPEND:-}" ]]; then printf "%s\\n" "$AGY_FAKE_FINAL_APPEND"; fi',
  '  } )"',
  '  aw_fake_emit "$out"',
  '  exit 0',
  'fi',
  'if [[ -z "${AGY_FAKE_OUTPUT+x}" ]]; then aw_fake_emit "$(printf "FAKE_AGY_REVIEW_OUTPUT\\n### Verdict\\nSHIP")"; else aw_fake_emit "$AGY_FAKE_OUTPUT"; fi',
  'exit "${AGY_FAKE_EXIT:-0}"',
  '',
].join('\n');

// A PATH whose entries are symlinks to the real PATH binaries EXCEPT the excluded names.
const makePathWithout = (root, exclude = []) => {
  const skip = new Set(exclude);
  const dir = mkdtempSync(join(root, 'nobin-'));
  for (const d of (process.env.PATH || '').split(':').filter(Boolean)) {
    let names;
    try { names = readdirSync(d); } catch { continue; }
    for (const name of names) {
      if (skip.has(name)) continue;
      const link = join(dir, name);
      if (existsSync(link)) continue;
      try { symlinkSync(resolve(d, name), link); } catch { /* dup / race — ignore */ }
    }
  }
  return dir;
};

// Farms and the sandbox template are read-only per invocation, so both are built ONCE and shared.
const SHARED_ROOT = mkdtempSync(join(tmpdir(), 'agy-review-shared-'));
after(() => rmSync(SHARED_ROOT, { recursive: true, force: true }));
const farms = new Map();
export const farmFor = (exclude) => {
  const key = exclude.join('|');
  if (!farms.has(key)) farms.set(key, makePathWithout(SHARED_ROOT, exclude));
  return farms.get(key);
};

const HELD_OUTPUT_SECONDS = 20;
const CATALOG_ARGUMENT = 'models';
const TIMEOUT_EXIT = 124;
const fakeBoundTimeout = [
  '#!/usr/bin/env bash',
  'previous=""',
  'for argument in "$@"; do',
  '  if [[ "${previous##*/}" == agy && "$argument" == "$AGY_FAKE_TIMEOUT_ARGUMENT" ]]; then',
  '    exec 3>&1 4>&2',
  // Close the readiness pipe before waiting, but hold the probe streams until sleep is reaped.
  '    IFS= read -r holder < <(',
  `      sleep ${HELD_OUTPUT_SECONDS} >&3 2>&4 3>&- 4>&- &`,
  '      holder=$!',
  '      printf "%s\\n" "$holder"',
  '      exec >/dev/null 2>/dev/null',
  '      wait "$holder"',
  '    )',
  '    printf "%s\\n" "$holder" >> "$AGY_FAKE_TIMEOUT_PID_FILE"',
  `    exit ${TIMEOUT_EXIT}`,
  '  fi',
  '  previous="$argument"',
  'done',
  'exec "$AGY_FAKE_REAL_TIMEOUT" "$@"',
  '',
].join('\n');

const readHolderPids = (pidFile) => {
  if (!existsSync(pidFile)) return [];
  const holderPids = readFileSync(pidFile, 'utf8').trim().split('\n').map(Number);
  assert.ok(holderPids.every((pid) => Number.isSafeInteger(pid) && pid > 0), `invalid output holder PID in ${pidFile}`);
  return holderPids;
};

const stopOutputHolder = (holderPid) => {
  try {
    process.kill(holderPid);
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
};

export const runWithTimedOutAgyProbe = async (sandbox, { argument, dispatch }) => {
  const timeout = join(sandbox.bin, 'timeout');
  const pidFile = join(sandbox.home, 'timeout-holder.pid');
  const farm = farmFor(['agy', 'agy-run']);
  const realTimeout = ['timeout', 'gtimeout'].map((name) => join(farm, name)).find(existsSync);
  assert.ok(realTimeout, 'the fixture requires a real timeout for commands outside the timed-out probe');
  writeFileSync(timeout, fakeBoundTimeout, { mode: EXECUTABLE_MODE });
  try {
    const review = await dispatch({
      AGY_FAKE_TIMEOUT_ARGUMENT: argument,
      AGY_FAKE_TIMEOUT_PID_FILE: pidFile,
      AGY_FAKE_REAL_TIMEOUT: realTimeout,
    });
    const holderPids = readHolderPids(pidFile);
    assert.ok(holderPids.length > 0, `expected a bounded agy ${argument} probe`);
    if (argument === CATALOG_ARGUMENT) assert.equal(holderPids.length, 1, 'the catalog is read once');
    for (const holderPid of holderPids) {
      assert.doesNotThrow(() => process.kill(holderPid, 0), `wrapper waited for the output of agy ${argument} to close`);
    }
    return review;
  } finally {
    for (const holderPid of readHolderPids(pidFile)) stopOutputHolder(holderPid);
  }
};

export const makeFixtureRepo = (run, dir, initArgs = []) => {
  run(['init', ...initArgs, dir]);
  run(['-C', dir, 'config', 'maintenance.auto', 'false']);
  return dir;
};

const templateHome = join(SHARED_ROOT, 'template-home');
const buildTemplateHome = () => {
  const draftHome = mkdtempSync(join(SHARED_ROOT, 'template-home-'));
  const bin = join(draftHome, '.local', 'bin');
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, 'agy'), FAKE_AGY, { mode: EXECUTABLE_MODE });
  const repo = join(draftHome, 'repo');
  mkdirSync(repo);
  const runGit = (...args) => {
    const outcome = spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
    assert.equal(outcome.status, 0, `git ${args.join(' ')}: ${outcome.stderr ?? outcome.error}`);
  };
  makeFixtureRepo((args) => runGit(...args), repo, ['-q']);
  runGit('config', 'user.email', 'probe@example.com');
  runGit('config', 'user.name', 'probe');
  writeFileSync(join(repo, 'base.txt'), 'committed base\n');
  runGit('add', '-A');
  runGit('commit', '-qm', 'base');
  // Renamed last, so an interrupted build never stands as the template.
  renameSync(draftHome, templateHome);
};

// `clean: true` leaves a pristine committed tree; the default leaves one untracked file so `code`
// mode has a diff to review.
export const makeSandbox = ({ clean = false } = {}) => {
  if (!existsSync(templateHome)) buildTemplateHome();
  const home = mkdtempSync(join(tmpdir(), 'agy-review-test-'));
  cpSync(templateHome, home, { recursive: true });
  const bin = join(home, '.local', 'bin');
  chmodSync(join(bin, 'agy'), EXECUTABLE_MODE);
  const repo = join(home, 'repo');
  const g = (...args) => spawnSync('git', args, { cwd: repo, encoding: 'utf8' });
  if (!clean) writeFileSync(join(repo, 'pending.txt'), 'PENDING_UNTRACKED_BODY\n');
  return { home, bin, repo, g };
};

let runSeq = 0;
// Asynchronous on purpose: a blocking spawnSync pinned the whole suite to one core.
export const run = (sb, { args, env = {}, cwd, wrapper } = {}) => new Promise((settle) => {
  const { home, bin, repo } = sb;
  const farm = farmFor(['agy', 'agy-run']);
  const tag = `cap-${++runSeq}`;
  const cap = {
    argv: join(home, `${tag}-argv`), env: join(home, `${tag}-env`), prompt: join(home, `${tag}-prompt`),
    sentinel: join(home, `${tag}-sentinel`), adddir: join(home, `${tag}-adddir`),
    adddirMode: join(home, `${tag}-adddir-mode`), artifactMode: join(home, `${tag}-artifact-mode`),
    artifactCopy: join(home, `${tag}-artifact-copy`), turns: join(home, `${tag}-turns`),
    dispatchCwd: join(home, `${tag}-dispatch-cwd`), models: join(home, `${tag}-models`),
  };
  const child = execFile('bash', [wrapper || WRAPPER, ...args], {
    cwd: cwd || repo,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 64 * 1024 * 1024,
    env: {
      HOME: home,
      PATH: `${bin}:${farm}`,
      TMPDIR: process.env.TMPDIR ?? '/tmp',
      AGY_FAKE_ARGV: cap.argv, AGY_FAKE_ENV: cap.env, AGY_FAKE_PROMPT: cap.prompt,
      AGY_FAKE_SENTINEL: cap.sentinel, AGY_FAKE_ADDDIR: cap.adddir, AGY_FAKE_ADDDIR_MODE: cap.adddirMode,
      AGY_FAKE_ARTIFACT_MODE: cap.artifactMode, AGY_FAKE_ARTIFACT_COPY: cap.artifactCopy,
      AGY_FAKE_TURNS: cap.turns, AGY_FAKE_CWD: cap.dispatchCwd, AGY_FAKE_MODELS_LOG: cap.models,
      ...env,
    },
  }, (error, stdout, stderr) => {
    const readIf = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
    const turns = existsSync(cap.turns) ? Number(readFileSync(cap.turns, 'utf8')) : 0;
    const prompts = [];
    const argvs = [];
    for (let i = 1; i <= turns; i += 1) {
      prompts.push(readIf(`${cap.prompt}.${i}`));
      argvs.push(readIf(`${cap.argv}.${i}`));
    }
    settle({
      status: error ? (error.code ?? 1) : 0, signal: error?.signal ?? null, stdout, stderr,
      invoked: existsSync(cap.sentinel),
      argv: readIf(cap.argv), capEnv: readIf(cap.env), prompt: readIf(cap.prompt),
      adddir: readIf(cap.adddir).trim(), adddirMode: readIf(cap.adddirMode).trim(),
      artifactMode: readIf(cap.artifactMode).trim(), artifactCopy: readIf(cap.artifactCopy),
      dispatchCwd: readIf(cap.dispatchCwd).trim(), turns, prompts, argvs, modelsLog: readIf(cap.models),
    });
  });
  // Only EPIPE is a refusal working — any other stdin write failure must reach the test.
  child.stdin.on('error', (err) => { if (err.code !== 'EPIPE') throw err; });
  child.stdin.end();
});

export const runAsync = run;

export const RECEIPTS_REL = join('.git', 'agent-workflow-review-receipts.jsonl');
export const readReceipts = (repo) => {
  const p = join(repo, RECEIPTS_REL);
  if (!existsSync(p)) return [];
  return readFileSync(p, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
};

// The chunked-feed lane: an over-cap change set is DELIVERED over turns and its delivery is PROVEN
// by verbatim line echoes the final answer must reproduce.
export const ARTIFACT_HEADER = '## The change set under review (assembled working-tree diff — repo-complete)';
export const SHAPE_HEADER = '\n## Output — Markdown, this exact shape, nothing else';
export const FED_CAP = 6000;
export const MAX_COUNTABLE_PROOF_ADDRESS = 40;
export const FED_WIDE_CAP = 24000;
export const isAssemblerBanner = (line) =>
  /^=== (repo file map|git status|staged diff|unstaged diff|untracked)/.test(line) && line.endsWith(' ===');

export const seedFedChangeSet = (sb, { lines = 400, multibyte = false } = {}) => {
  const body = Array.from({ length: lines }, (_, i) =>
    multibyte
      ? `line ${String(i).padStart(4, '0')} — multibyte marker ${'\u044e'.repeat(20)}`
      : `unique change-set line ${String(i).padStart(4, '0')} — a distinctive body marker ${'x'.repeat(20)}`).join('\n');
  writeFileSync(join(sb.repo, 'oversized.txt'), `${body}\n`);
};

export const inlineArtifactOf = (prompt) => prompt.slice(prompt.indexOf(ARTIFACT_HEADER), prompt.indexOf(SHAPE_HEADER));
export const bodyOf = (turnPrompt) => {
  const begin = turnPrompt.match(/--- BEGIN CHANGE-SET PART \d+ OF \d+ ---\n/);
  if (!begin) return null;
  const start = begin.index + begin[0].length;
  return turnPrompt.slice(start, turnPrompt.indexOf('\n--- END CHANGE-SET PART ', start));
};
export const requestedBlockOf = (finalPrompt) => {
  const start = finalPrompt.indexOf('Requested addresses');
  assert.notEqual(start, -1, 'the final turn states which lines it requires');
  const after2 = finalPrompt.slice(finalPrompt.indexOf('\n', start) + 1);
  return after2.slice(0, after2.indexOf('\n###')).split('\n').filter(Boolean);
};
export const requestedOf = (finalPrompt) => requestedBlockOf(finalPrompt).map((item) => {
  const [, part, line] = item.match(/^part (\d+) line (\d+)$/);
  return { part: Number(part), line: Number(line) };
});
export const fedRun = (sb, extraEnv = {}) =>
  run(sb, { args: ['code', '--facts', 'grounded fact'], env: { AGY_MAX_PROMPT_BYTES: String(FED_CAP), ...extraEnv } });
