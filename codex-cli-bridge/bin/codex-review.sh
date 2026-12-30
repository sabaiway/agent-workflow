#!/usr/bin/env bash
# Read-only ADVISORY review BY the OpenAI Codex CLI. Runs read-only — on Linux with
# codex-cli 0.160.0 or newer, off a codex version and profile digest recorded as
# refused, under the permissions profile `jev` with no write entry
# (network to the run hosts its service-facts.txt lists), elsewhere under --sandbox
# read-only — so codex structurally CANNOT edit/create/delete files or write to git
# — it can only read and emit findings. The orchestrator reads those findings and
# decides what to act on; codex never applies them itself.
#
# Project-agnostic wrapper for the codex-cli-bridge skill. Codex reads the target
# project's Hard Constraints from the root AGENTS.md auto-merged into its context.
#
# Modes:
#   codex-review plan <plan-file>       # critique an implementation plan
#   codex-review code [extra focus...]  # review the current working-tree diff
#
# For `code`, the wrapper PRECOMPUTES the full change set (repo map, git status,
# staged + unstaged diffs, untracked file CONTENTS — binaries skipped, symlinks
# shown as targets, directories/vanished paths noted; never-committable untracked
# paths (devices/FIFOs/sockets) are excluded from the review domain entirely) and
# feeds it in, so codex does not burn a run rediscovering it. A clean tree exits 0
# BEFORE a run is spent; an oversized payload goes via a git-dir-local temp file
# (never silently truncated). Optionally (CODEX_REVIEW_SCHEMA=1) the findings come
# back as a validated JSON object, with a raw-text fallback.
#
# Auth/policy: subscription-only, identical to codex-exec.sh. The review runs on the host
# posture — the built-in default gpt-6.2-sol at effort high unless the user set another with
# `/agent-workflow-kit bridge-settings` (advisory findings still bear on what ships, so the same
# one-off refusal applies; CODEX_PROBE=1 is the one route to a one-off, and a probe receipt never
# attests).
#
# Best-effort read hygiene: the review runs under a temporary HOME / XDG_* with an
# ABSOLUTE CODEX_HOME so codex auth + history still resolve, but its default config
# / cache roots point at a throwaway dir instead of the real $HOME; the user's real
# skill root ($HOME/.agents/skills) is linked into it when it exists, so a review can
# load a skill. This trims roaming noise; it is NOT a security boundary (absolute paths
# anywhere on disk remain readable under read-only — read-scoping is a prompt concern).
set -euo pipefail

aw_script_dir() {
  local src="${BASH_SOURCE[0]}" dir hops=0 max_hops=16
  while :; do
    case "$src" in */*) dir="${src%/*}"; dir="${dir:-/}" ;; *) dir=. ;; esac
    dir="$(CDPATH= builtin cd -P -- "$dir" 2>/dev/null && builtin pwd -P)" || break
    [[ -L "$src" ]] || { printf '%s\n' "$dir"; return 0; }
    if (( hops >= max_hops )); then
      printf 'error: exceeded %s symlink hops; could not resolve its OWN directory\n' "$max_hops" >&2
      return 127
    fi
    hops=$((hops + 1))
    src="$(command readlink -- "$src" 2>/dev/null)" || break
    case "$src" in /*) ;; *) src="$dir/$src" ;; esac
  done
  printf 'error: could not resolve its OWN directory\n' >&2
  return 127
}
aw_read_service_facts() {
  local path="${1%/*}/service-facts.txt" line key value entry number=0 bad=0 valid seen=() run_lines=()
  local host_re='^(\*\.)?[abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789]([abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-]*[abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789])?(\.[abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789]([abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-]*[abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789])?)+$'
  local variable_re='^[ABCDEFGHIJKLMNOPQRSTUVWXYZ][ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_]*$'
  local command_re='^[abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789][abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789._-]* \*$'
  local env directory segments LC_ALL=C
  AW_FACT_HOST=() AW_FACT_RUN_HOST=() AW_FACT_PASSED_VARIABLE=()
  if [[ -f "$path" && -r "$path" ]]; then
    while IFS= read -r line; do
      number=$((number + 1)); valid=1
      if (( number == 1 )); then
        [[ "$line" == "# generated from the kit's service fragments (agent-workflow-kit/tools/services/); do not edit" ]] || bad=1
        continue
      fi
      key="${line%%=*}"; value="${line#*=}"
      [[ "$line" == *=* ]] || valid=0
      case "$key" in
        HOST|RUN_HOST) [[ "$value" =~ $host_re ]] || valid=0
          if [[ "$key" == RUN_HOST && "$value" == '*.'* ]]; then valid=0; fi ;;
        PASSED_VARIABLE) [[ "$value" =~ $variable_re && "$value" != OPENAI_BASE_URL ]] || valid=0 ;;
        EXCLUDED_COMMAND) [[ "$value" =~ $command_re ]] || valid=0 ;;
        WRITABLE_DIR)
          env="${value%%:*}"; directory="${value#*:}"; segments="/${directory//\\//}/"
          [[ "$value" == *:* && ( -z "$env" || "$env" =~ $variable_re ) &&
            ( "$directory" == '~/'* || "$directory" == /* ) && "$directory" != */ &&
            "$directory" != *[\*\?\[\]]* && ! "$directory" =~ [[:cntrl:]] && "$segments" != */../* ]] || valid=0 ;;
        *) valid=0 ;;
      esac
      for entry in ${seen[@]+"${seen[@]}"}; do [[ "$entry" != "$line" ]] || valid=0; done
      if (( ! valid )); then (( bad )) || bad=$number; continue; fi
      seen+=("$line")
      case "$key" in
        HOST) AW_FACT_HOST+=("$value") ;; RUN_HOST) AW_FACT_RUN_HOST+=("$value"); run_lines+=("$number") ;;
        PASSED_VARIABLE) AW_FACT_PASSED_VARIABLE+=("$value") ;;
      esac
    done <"$path"
    if (( ! number )); then bad=1; fi
    if [[ -n "$line" ]] && (( ! bad )); then bad=$((number + 1)); fi
    for ((number=0; number<${#AW_FACT_RUN_HOST[@]}; number++)); do
      valid=0
      for entry in ${AW_FACT_HOST[@]+"${AW_FACT_HOST[@]}"}; do [[ "$entry" != "${AW_FACT_RUN_HOST[number]}" ]] || valid=1; done
      if (( ! valid && (! bad || run_lines[number] < bad) )); then bad=${run_lines[number]}; fi
    done
    (( bad )) || return 0
    printf 'error: %s: invalid facts at line %s; remove whatever is at that path and run /agent-workflow-kit upgrade to write it again\n' "$path" "$bad" >&2
  else
    printf 'error: %s: not a readable regular file; remove whatever is at that path and run /agent-workflow-kit upgrade to write it again\n' "$path" >&2
  fi
  exit 127
}
HERE="$(aw_script_dir)" || exit 127
aw_read_service_facts "$HERE"

# --- --help / -h (pre-preflight: no codex, no login, no git tree needed) -------
# Keyed ONLY on the FIRST argument — never a scan of all args (uniform rule across
# the four wrappers, so an open wrapper's passthrough payload is never intercepted).
# The contract below is drift-guarded against capability.json roles.review.contract.
case "${1:-}" in
  --help|-h)
    cat <<'HELP'
codex-review — read-only ADVISORY review by the OpenAI Codex CLI (subscription-only; the host posture's model and effort).

Usage:
  codex-review plan <plan-file> [--nonce <n>]
  codex-review code [--nonce <n>] [extra focus...]

Grounding:
  automatic — the wrapper precomputes the full working-tree change set (repo map,
  status, diffs, untracked contents) and codex auto-merges the root AGENTS.md;
  no grounding flags

Round-2 / resume:
  (none — one-shot; a follow-up review is a fresh run)

Receipt:
  side effect — a successful review appends one JSON receipt line to
  <git dir>/agent-workflow-review-receipts.jsonl (AW_REVIEW_RECEIPTS overrides): fingerprint =
  sha256 over the canonical uncommitted-state payload (staged diff + unstaged diff +
  untracked-not-ignored contents — the review-payload domain; never-committable untracked paths —
  character/block devices, FIFOs, sockets — are excluded from the domain entirely, untracked
  symlinks/directories ride as name-only notes) in code mode, the artifact-file
  sha256 in plan mode; durationS = integer wall-clock seconds from CLI start through verdict parsing
  and the wrapper prints review duration: <n>s; blocking = the count of [blocker] and [major] lines
  (schema mode: findings with either severity; a payload whose findings cannot be counted fails
  the run, no receipt); artifactPath = the normalized realpath on plan receipts only (repo-relative
  inside the work tree, absolute otherwise), while a double quote,
  backslash or control byte refuses pre-spend because the receipt encoder cannot carry it; verdict
  parsed from the mandated literal verdict line (schema mode: the verdict field); always
  fresh:true (one-shot) + grounded:true (native AGENTS.md auto-merge,
  factsHash null); probe = whether the run relaxed the quality guards (CODEX_PROBE=1), written on
  EVERY receipt so it self-declares — the kit's review-state gate rejects a probe-marked receipt (a
  probe review never attests) and equally rejects an unmarked one (silence is not a declaration);
  posture = the posture asked for {model, effort, tier} (tier null on the standard tier), written
  on EVERY receipt (D5) — the gate rejects a receipt with an absent/invalid posture (a pre-D5
  wrapper minted it; re-run the review), one stderr banner line states the same posture, and a
  posture value carrying control bytes refuses pre-spend in every mode; a run whose final message
  carries NO recognized 'Verdict: <ship|revise|rethink>' line — empty or missing output included —
  exits 4 with NO receipt (D4: a FAILED review to RE-RUN, never a fatal session error); when the
  dispatch nonce seam is supplied — the AW_REVIEW_NONCE environment value or its plain-argument
  equivalent --nonce <n> (one seam: the flag assigns the same value; supplying both with
  different values refuses pre-spend) — under the safe grammar [A-Za-z0-9._-]{1,64} (anything
  else refuses pre-spend), the wrapper first mints the finding MANIFEST {schema, backend, nonce,
  fingerprint, findings} beside the receipts file (agent-workflow-finding-manifest-<backend>-<nonce>.json;
  atomic, no-clobber — a byte-identical rewrite is an idempotent no-op, different bytes refuse
  loudly) ORDERED before the receipt append — a failed manifest write EXCLUDES the receipt append,
  so a nonce-supplied dispatch can never land a receipt without its readable manifest; a nonce-less
  invocation adds NO nonce field and mints NO finding manifest (the existing wrapperVersion field
  still changes with each bridge release); a write
  failure warns, never fails the review

Settings file (KEY=VALUE, parsed never sourced; env wins over file, file wins over built-in default):
  ${XDG_CONFIG_HOME:-~/.config}/agent-workflow/bridge-settings.conf
  CODEX_SERVICE_TIER — service tier: 'priority' (Fast — "2x speed, increased usage", the codex catalog's own words for gpt-6.2-sol, cache fetched 2026-11-18; it states no credit-rate figure); a consented SPEND knob, default off (standard tier)
  CODEX_HARD_TIMEOUT — hard wall-clock cap, integer seconds 1..86400 (built-in default 1800)
  CODEX_REVIEW_MAX_TOTAL_BYTES — inline-payload cap, integer bytes 1..100000000 (default 1500000); above it the diff rides via a git-dir temp file

Notes:
  the review posture banner states what the run reaches in a jev= field: the run hosts its
  service-facts.txt lists when the run carries the read-only permissions profile `jev` (Linux,
  codex-cli 0.160.0 or newer, a version and profile digest not recorded as refused), else
  jev=unreachable (<reason>) under --sandbox read-only; a run whose codex refuses the profile
  exits 72 with no receipt; then a banner-only source=model:<s>,effort:<s> field — where each
  value came from: default, setting or environment — then a banner-only timeout=<duration> field —
  exactly the duration handed to timeout(1); the hard-timeout preflight fails CLOSED when no
  timeout/gtimeout binary exists (the wrapper refuses by name before any CLI run, so an uncapped
  review run can no longer happen), and none of the three fields enters the receipt posture or the
  D5 banner↔receipt parity
  quote the posture banner verbatim when labeling this dispatch — the banner is the machine-stated
  posture; a prose re-type drifts; the banner names the model asked for; whenever the agent model
  report line names a change of model, tell the user so in plain words, in the message that reports
  the verdict or the work

Honesty + posture (D4/D5):
  a run whose final message carries NO recognized 'Verdict: <ship|revise|rethink>' line — empty or
  missing output included — exits 4 with NO receipt: a FAILED review to RE-RUN, never a fatal
  session error. One stderr banner line states the posture asked for (review posture: model=…
  effort=… tier=… jev=… source=… timeout=…) and the receipt records the same posture {model, effort, tier} (tier
  null on the standard tier; the jev= and timeout= fields are banner-only — never a receipt field). Quote the
  posture banner verbatim when labeling this dispatch: the banner names the model asked for; whenever
  the agent model report line names a change of model, tell the user so in plain words, in the message
  that reports the verdict or the work. A posture value carrying control bytes refuses pre-spend in
  every mode.

Environment: CODEX_REVIEW_SCHEMA=1 (structured JSON findings), CODEX_HARD_TIMEOUT (seconds, default 1800), CODEX_PROBE=1 (throwaway probe only), AW_REVIEW_RECEIPTS (receipt file override), AW_REVIEW_NONCE (dispatch nonce — mints the finding manifest beside the receipt; the --nonce <n> flag is its plain-argument equivalent).
Requires at run time: the codex CLI on PATH, a ChatGPT-subscription login, Node >= 22.21, a git work tree with a root AGENTS.md (--help needs none of these).
HELP
    exit 0
    ;;
esac

MODEL_REPORT_SCRIPT="$HERE/codex-model-report.sh"
if [[ ! -f "$MODEL_REPORT_SCRIPT" || ! -r "$MODEL_REPORT_SCRIPT" ]]; then
  printf 'error: %s is not a readable regular file. Refresh the placed bridges: /agent-workflow-kit setup --refresh-placed\n' "$MODEL_REPORT_SCRIPT" >&2
  exit 127
fi
source "$MODEL_REPORT_SCRIPT"

# This wrapper's applied settings-file subset (see the shared reader block below).
AW_SETTINGS_APPLIED="CODEX_SERVICE_TIER CODEX_HARD_TIMEOUT CODEX_REVIEW_MAX_TOTAL_BYTES"
DEFAULT_CODEX_MODEL="gpt-6.2-sol"
DEFAULT_CODEX_EFFORT="high"
# This wrapper's filesystem part of the permissions profile `jev` (the shared block below): the whole disk read
# and no write entry at all (P14: the tree, .git and /tmp refused writes).
AW_PROFILE_FILESYSTEM='{":root"="read"}'

# --- Bridge settings file (host-level, kit-independent) — byte-identical across the four wrappers ---
# ${XDG_CONFIG_HOME:-$HOME/.config}/agent-workflow/bridge-settings.conf holds KEY=VALUE lines,
# PARSED (grep/case), NEVER sourced — a file line can never execute code. Precedence: explicit
# env (even empty: KEY= disables the knob for one run) > file > built-in default. Each wrapper
# APPLIES only its own subset ($AW_SETTINGS_APPLIED, set above this block) but RECOGNIZES the
# whole registry: a key belonging to another wrapper or another bridge is skipped silently; only
# a key unknown to the entire registry warns (once per key), naming this file as the source.
# A malformed line warns and is ignored; a value failing the key's typed validation warns and
# falls back to the built-in default (never passed to the binary); duplicate key → the LAST
# occurrence wins; a missing file is silent; an existing-but-unreadable or non-regular file
# warns loudly and falls back to built-in defaults (a directory or FIFO is never opened).
# Diagnostics are emitted once per user-visible run: a delegating wrapper (agy-review →
# agy-run) exports AW_SETTINGS_NOTIFIED so the child never repeats the same file's warnings.
# The registry, per-wrapper subsets, and typed constants mirror
# the bridges' capability.json `settings` blocks (manifest-as-source, drift-guarded by tests).
aw_settings_file() {
  printf '%s/agent-workflow/bridge-settings.conf' "${XDG_CONFIG_HOME:-$HOME/.config}"
}
aw_settings_known() {
  case " CODEX_SERVICE_TIER CODEX_HARD_TIMEOUT CODEX_REVIEW_MAX_TOTAL_BYTES AGY_HARD_TIMEOUT AGY_REVIEW_ALLOW_ADDDIR AGY_REVIEW_MAX_TOTAL_BYTES CODEX_MODEL CODEX_EFFORT AGY_MODEL JEV_MODEL " in
    *" $1 "*) return 0 ;;
    *) return 1 ;;
  esac
}
aw_int_in_range() {
  # All-digits $1 vs [min,max] WITHOUT 64-bit wrap (Issue-012): strip leading zeros, then a longer
  # digit count than max's is unconditionally out of range — never do the arithmetic on a huge string.
  # A leading-zero in-range value still passes (its stripped count is small); all-zeros collapses to
  # "0" (below min>=1). Mirrors the JS settingValueValid safe-integer bound, verified by parity test.
  local n="${1#"${1%%[!0]*}"}" min="$2" max="$3"
  n="${n:-0}"
  (( ${#n} > ${#max} )) && return 1
  (( n >= min && n <= max ))
}
aw_settings_valid() {
  local k="$1" v="$2" int_re='^[0-9]+$' dur_re='^[0-9]+(\.[0-9]+)?[smhd]$' zero_re='^0+(\.0+)?[smhd]$'
  case "$k" in
    CODEX_SERVICE_TIER) [[ "$v" == "priority" ]] ;;
    CODEX_HARD_TIMEOUT) [[ "$v" =~ $int_re ]] && aw_int_in_range "$v" 1 86400 ;;
    CODEX_REVIEW_MAX_TOTAL_BYTES) [[ "$v" =~ $int_re ]] && aw_int_in_range "$v" 1 100000000 ;;
    AGY_HARD_TIMEOUT) [[ "$v" =~ $dur_re && ! "$v" =~ $zero_re ]] ;;
    AGY_REVIEW_ALLOW_ADDDIR) [[ "$v" == "0" || "$v" == "1" ]] ;;
    AGY_REVIEW_MAX_TOTAL_BYTES) [[ "$v" =~ $int_re ]] && aw_int_in_range "$v" 1 100000000 ;;
    *) return 1 ;;
  esac
}
aw_apply_settings() {
  local file line key value warned notify
  file="$(aw_settings_file)"
  [[ -e "$file" ]] || return 0
  notify=1
  [[ -n "${AW_SETTINGS_NOTIFIED:-}" ]] && notify=0
  export AW_SETTINGS_NOTIFIED=1
  if [[ ! -f "$file" || ! -r "$file" ]]; then
    if (( notify )); then
      echo "warning: bridge settings file '$file' exists but is unreadable or not a regular file — using built-in defaults." >&2
    fi
    return 0
  fi
  if (( notify )); then
    warned=" "
    while IFS= read -r line || [[ -n "$line" ]]; do
      [[ -z "${line//[[:space:]]/}" ]] && continue
      case "${line#"${line%%[![:space:]]*}"}" in "#"*) continue ;; esac
      if [[ ! "$line" =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; then
        echo "warning: malformed line in bridge settings file '$file' (ignored): $line" >&2
        continue
      fi
      key="${line%%=*}"
      if ! aw_settings_known "$key"; then
        case "$warned" in
          *" $key "*) : ;;
          *)
            warned="$warned$key "
            echo "warning: unknown key '$key' in bridge settings file '$file' (ignored)." >&2
            ;;
        esac
      fi
    done <"$file"
  fi
  for key in $AW_SETTINGS_APPLIED; do
    if [[ -n "${!key+x}" ]]; then continue; fi
    value="$(grep "^${key}=" "$file" 2>/dev/null || true)"
    [[ -n "$value" ]] || continue
    value="${value##*$'\n'}"
    value="${value#*=}"
    if ! aw_settings_valid "$key" "$value"; then
      if (( notify )); then
        echo "warning: invalid value '$value' for $key in bridge settings file '$file' — using the built-in default." >&2
      fi
      continue
    fi
    # Normalize an all-digit (integer) value to DECIMAL before export: a leading-zero value the integer
    # arms legitimately accept (000…086400 == 86400) would otherwise read as OCTAL in downstream Bash
    # arithmetic ("value too great for base"). Strip leading zeros, floor "0"; enum/duration (non-digit)
    # and boolean 0/1 are unaffected.
    if [[ "$value" =~ ^[0-9]+$ ]]; then
      value="${value#"${value%%[!0]*}"}"
      value="${value:-0}"
    fi
    export "$key=$value"
  done
  return 0
}
aw_read_posture() {
  local key="$1" default="$2" empty="$3" file line value notify=1
  AW_HOST_VALUE="$default"
  AW_HOST_SOURCE="default"
  file="$(aw_settings_file)"
  [[ -n "${AW_SETTINGS_NOTIFIED:-}" ]] && notify=0
  if [[ -f "$file" && -r "$file" ]]; then
    line="$(grep "^${key}=" "$file" 2>/dev/null || true)"
    if [[ -n "$line" ]]; then
      value="${line##*$'\n'}"
      value="${value#*=}"
      if [[ -n "$value" && "$value" != *[$'\x01'-$'\x1f'$'\x7f']* ]]; then
        AW_HOST_VALUE="$value"
        AW_HOST_SOURCE="setting"
      elif (( notify )); then
        if [[ -n "$default" ]]; then
          echo "warning: $key in bridge settings file '$file' is empty or carries a control byte — using the built-in default '$default'." >&2
        else
          echo "warning: $key in bridge settings file '$file' is empty or carries a control byte — using the manifest's default." >&2
        fi
      fi
    fi
  fi
  AW_RUN_VALUE="$AW_HOST_VALUE"
  AW_RUN_SOURCE="$AW_HOST_SOURCE"
  if [[ -n "${!key+x}" ]]; then
    AW_RUN_VALUE="${!key:-$empty}"
    AW_RUN_SOURCE="environment"
  fi
  return 0
}
aw_read_posture CODEX_MODEL "$DEFAULT_CODEX_MODEL" "$DEFAULT_CODEX_MODEL"
HOST_CODEX_MODEL="$AW_HOST_VALUE"; CODEX_MODEL="$AW_RUN_VALUE"; CODEX_MODEL_SOURCE="$AW_RUN_SOURCE"
aw_read_posture CODEX_EFFORT "$DEFAULT_CODEX_EFFORT" "$DEFAULT_CODEX_EFFORT"
HOST_CODEX_EFFORT="$AW_HOST_VALUE"; CODEX_EFFORT="$AW_RUN_VALUE"; CODEX_EFFORT_SOURCE="$AW_RUN_SOURCE"
aw_apply_settings

# --- Effective-timeout resolver (D5 banner honesty; AD-061) --------------------
# ONE rule, both bridges: the posture banner prints EXACTLY the duration handed to timeout(1) —
# an integer-seconds value rendered with the `s` suffix, a duration string verbatim; without a
# capping binary the EXEC wrappers print `timeout=uncapped` and run, while the REVIEW wrappers
# refuse pre-spend (fail-closed preflight) — never a fabricated number.
# The EFFECTIVE value (env included — closing the aw_settings_valid env bypass) is validated by
# the same per-key rule as the settings file, plus a 7-digit integer-part bound (overflow); an
# invalid value warns + falls back to the built-in default — a typo never silently masquerades
# as a cap. AGY_TIMEOUT shares AGY_HARD_TIMEOUT's duration rule (it has no settings-file arm).
aw_effective_timeout() {
  local key="$1" default="$2" value="${!1:-}" rule="$1" intpart
  [[ "$rule" == "AGY_TIMEOUT" ]] && rule="AGY_HARD_TIMEOUT"
  [[ -n "$value" ]] || { printf '%s' "$default"; return 0; }
  intpart="${value%%[!0-9]*}"
  if ! aw_settings_valid "$rule" "$value" || (( ${#intpart} > 7 )); then
    # %q escapes the raw value so a control byte in it can never forge an extra diagnostic line
    # (the direct agy-run lane has no pre-spend screen — the warning itself must be injection-proof).
    printf "warning: invalid value '%q' for %s — using the built-in default %s.\n" "$value" "$key" "$default" >&2
    printf '%s' "$default"
    return 0
  fi
  printf '%s' "$value"
}
aw_timeout_label() {
  local bin="$1" value="$2"
  [[ -n "$bin" ]] || { printf 'uncapped'; return 0; }
  case "$value" in
    *[!0-9]*) printf '%s' "$value" ;;
    *) printf '%ss' "$value" ;;
  esac
}
aw_resolve_timeout_bin() {
  local bin dir base
  bin="$(builtin type -P timeout 2>/dev/null || true)"
  [[ -n "$bin" ]] || bin="$(builtin type -P gtimeout 2>/dev/null || true)"
  [[ -n "$bin" ]] || { printf ''; return 0; }
  case "$bin" in
    /*) ;;
    *)
      case "$bin" in
        */*) dir="${bin%/*}"; base="${bin##*/}" ;;
        *) dir="."; base="$bin" ;;
      esac
      dir="$(builtin cd -- "$dir" 2>/dev/null && builtin pwd -P)" || { printf ''; return 0; }
      bin="$dir/$base"
      ;;
  esac
  [[ -f "$bin" && -x "$bin" ]] || { printf ''; return 0; }
  printf '%s' "$bin"
}
aw_scrub_billing_keys() {
  local name passed keep
  unset OPENAI_BASE_URL 2>/dev/null || true
  for name in $(compgen -v); do
    [[ "$name" == *_API_KEY ]] || continue
    keep=0
    for passed in ${AW_FACT_PASSED_VARIABLE[@]+"${AW_FACT_PASSED_VARIABLE[@]}"}; do
      [[ "$name" != "$passed" ]] || keep=1
    done
    if (( ! keep )); then unset "$name" 2>/dev/null || true; fi
  done
  return 0
}

# Review-receipt identity (AD-038). AW_BRIDGE_VERSION mirrors this bridge's SKILL.md/capability.json
# version (drift-guarded by codex-review.test.mjs against capability.json).
AW_RECEIPT_BACKEND="codex"
AW_BRIDGE_VERSION="7.1.2"  # aw-version-anchor
# Generous hard cap for a slow review at the host posture's effort (subscription latency varies).
CODEX_HARD_TIMEOUT="${CODEX_HARD_TIMEOUT:-1800}"
CODEX_CAP_EXIT=124
CODEX_FORCED_KILL_EXIT=137
# Above this assembled-payload size (bytes), the diff goes via a git-dir-local temp
# file instead of inline — never truncated.
CODEX_REVIEW_MAX_TOTAL_BYTES="${CODEX_REVIEW_MAX_TOTAL_BYTES:-1500000}"
# The repo file map's share of the assembled payload (see emit_repo_file_map). A PINNED constant,
# not a knob: a plain assignment, so an inherited environment value can never move it. codex has no
# single-argv ceiling (the payload rides stdin, and past CODEX_REVIEW_MAX_TOTAL_BYTES a git-dir temp
# file), so the budget is pinned at the DEFAULT inline-payload cap — the map can never outgrow the
# whole payload, and every realistic repo's map assembles byte-unchanged.
AW_REVIEW_MAP_BUDGET_BYTES=1500000
# Codex service tier (quality-neutral speed knob): default EMPTY ⇒ no
# service_tier flag (standard tier) — enabling Fast is a consented per-host SPEND act, never a
# silent default. The only server-catalog tier id on this subscription is 'priority' (catalog
# display name "Fast": "2x speed, increased usage" in the catalog's own words for gpt-6.2-sol, cache
# fetched 2026-11-18; it states no credit-rate figure; quality-neutral — same model). codex itself
# accepts ANY -c service_tier string silently (probe-verified), so
# the wrapper validates the effective value: an unsupported one warns and runs on the standard
# tier — a typo can never silently masquerade as Fast.
CODEX_SERVICE_TIER="${CODEX_SERVICE_TIER:-}"
# D5 pre-spend control-byte screen — BEFORE tier validation (a malformed value is not a policy
# question; validating first would echo the hostile value into a multiline warning and then run
# on the standard tier, defeating the stated refusal). Screens the RAW model/effort/tier.
for _posture_pair in "CODEX_MODEL=$CODEX_MODEL" "CODEX_EFFORT=$CODEX_EFFORT" "CODEX_SERVICE_TIER=$CODEX_SERVICE_TIER" "CODEX_HARD_TIMEOUT=$CODEX_HARD_TIMEOUT"; do
  if [[ "${_posture_pair#*=}" == *[$'\x01'-$'\x1f'$'\x7f']* ]]; then
    echo "error: ${_posture_pair%%=*} contains control bytes — fix the setting (env or bridge-settings.conf) and re-run." >&2
    exit 2
  fi
done
# The dispatch nonce seam (flow-orchestration Decision 2/P5): validated pre-spend under the SAFE
# grammar — a nonce that would escape the derived manifest name refuses before any CLI run. The
# bracket expression ENUMERATES the ASCII set (no ranges): a range like A-Z is locale-collation-
# dependent and could admit a non-ASCII nonce the kit's JS reader then refuses.
if [[ -n "${AW_REVIEW_NONCE:-}" && ! "${AW_REVIEW_NONCE}" =~ ^[ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-]{1,64}$ ]]; then
  echo "error: AW_REVIEW_NONCE fails the safe nonce grammar ([A-Za-z0-9._-]{1,64}) — the derived manifest name would be unsafe; fix the nonce and re-run." >&2
  exit 2
fi
CODEX_HARD_TIMEOUT="$(aw_effective_timeout CODEX_HARD_TIMEOUT 1800)"
if [[ -n "$CODEX_SERVICE_TIER" ]] && ! aw_settings_valid CODEX_SERVICE_TIER "$CODEX_SERVICE_TIER"; then
  echo "warning: CODEX_SERVICE_TIER='$CODEX_SERVICE_TIER' is not a supported service tier ('priority') — running on the standard tier." >&2
  CODEX_SERVICE_TIER=""
fi
tier_flags=()
if [[ -n "$CODEX_SERVICE_TIER" ]]; then
  tier_flags=(-c "service_tier=$CODEX_SERVICE_TIER")
fi
CHATGPT_LOGIN_GUARD="Logged in using ChatGPT"

# --- Subscription-only guard (see codex-exec.sh): the shared key rule, before the first spawn of codex ---
aw_scrub_billing_keys

# --- D5 banner (one line, the posture asked for) --------------------------------------------
# The control-byte screen already ran above (BEFORE tier validation); the banner states the
# EFFECTIVE posture (post tier validation) and the receipt records the same fields — except
# `timeout`, a BANNER-ONLY informational field (AD-061): it prints exactly the duration handed
# to timeout(1) (the fail-closed preflight below guarantees a capping binary) and never enters
# the receipt.
# aw_resolve_timeout_bin: builtin type -P (an exported function can shadow neither `timeout` nor
# `type` itself), normalized to an ABSOLUTE path fail-closed; the dispatch below reuses this SAME
# resolved path (banner and run never make independent conclusions). The preflight fails CLOSED
# without a capping binary (flow-orchestration #26): an uncapped review run is refused pre-spend.
timeout_bin="$(aw_resolve_timeout_bin)"
if [[ -z "$timeout_bin" ]]; then
  echo "error: no 'timeout'/'gtimeout' binary on PATH — the hard-timeout preflight fails CLOSED:" >&2
  echo "       an uncapped review run is refused before any CLI spend. Install coreutils (timeout;" >&2
  echo "       on macOS: brew install coreutils for gtimeout), then re-run." >&2
  exit 127
fi

# --- The permissions profile `jev` (spec jev-every-run) — byte-identical in codex-exec.sh and codex-review.sh ---
# The run hosts come from service-facts.txt.
AW_PROFILE_FLOOR="0.160.0"
aw_profile_domains="" aw_run_hosts="" aw_reachable_hosts=""
for aw_host in ${AW_FACT_RUN_HOST[@]+"${AW_FACT_RUN_HOST[@]}"}; do
  aw_profile_domains+="${aw_profile_domains:+,}\"$aw_host\"=\"allow\""
  aw_run_hosts+="${aw_run_hosts:+,}$aw_host"
  aw_reachable_hosts+="${aw_reachable_hosts:+, }$aw_host"
done
AW_PROFILE_FLAGS=(-c default_permissions=jev -c permissions.jev.network.enabled=true
  -c "permissions.jev.network.domains={$aw_profile_domains}"
  -c "permissions.jev.filesystem=$AW_PROFILE_FILESYSTEM")
# The version on the first line of `codex --version` ("codex-cli X.Y.Z[-pre]"); nothing when unreadable.
aw_codex_version() {   # $1 = the timeout binary or ""
  local raw="" line="" re='^codex-cli[[:space:]]+([0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?)[[:space:]]*$'
  if [[ -n "$1" ]]; then
    raw="$("$1" --kill-after=5s 15 codex --version </dev/null 2>/dev/null)" || raw=""
  else
    raw="$(codex --version </dev/null 2>/dev/null)" || raw=""
  fi
  line="${raw%%$'\n'*}"
  line="${line%$'\r'}"
  if [[ "$line" =~ $re ]]; then printf '%s' "${BASH_REMATCH[1]}"; fi
  return 0
}
# 0 when version $1 is at or above $2, compared as major.minor.patch; a prerelease sorts below its release.
aw_version_at_least() {
  local core="${1%%-*}" have=() want=() i
  IFS=. read -r -a have <<<"$core"
  IFS=. read -r -a want <<<"$2"
  for i in 0 1 2; do
    if (( 10#${have[i]} != 10#${want[i]} )); then
      (( 10#${have[i]} > 10#${want[i]} ))
      return
    fi
  done
  [[ "$1" == "$core" ]]
}
aw_profile_state_file() {
  printf '%s/agent-workflow/codex-jev-profile-refused' "${XDG_STATE_HOME:-$HOME/.local/state}"
}
# sha256 of this run's profile overrides, one per line; nothing without a sha256 tool.
aw_profile_digest() {
  local sum=""
  if command -v sha256sum >/dev/null 2>&1; then
    sum="$(printf '%s\n' "${AW_PROFILE_FLAGS[@]}" | sha256sum 2>/dev/null)" || sum=""
  elif command -v shasum >/dev/null 2>&1; then
    sum="$(printf '%s\n' "${AW_PROFILE_FLAGS[@]}" | shasum -a 256 2>/dev/null)" || sum=""
  fi
  printf '%s' "${sum%% *}"
}
# 0 when the state file $1 lists "<version $2> <digest $3>"; an unreadable file reads as empty.
aw_profile_refused() {
  local line=""
  [[ -n "$3" && -f "$1" && -r "$1" ]] || return 1
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "${line%$'\r'}" == "$2 $3" ]]; then return 0; fi
  done <"$1"
  return 1
}
# Appends "<version $2> <digest $3>" to the state file $1, its directory made 0700; one stderr line when it cannot.
aw_profile_record() {
  local dir="${1%/*}"
  if [[ -n "$3" ]] && { ( umask 077 && mkdir -p -- "$dir" ) && chmod 700 -- "$dir" && printf '%s %s\n' "$2" "$3" >>"$1"; } 2>/dev/null; then
    return 0
  fi
  echo "warning: could not append the refused profile to $1 — until it can be written, every run on this codex version spends one run on the refusal." >&2
  return 1
}
# Chooses this run's posture: profile_on (1 or 0), profile_reason, and the banner's jev= value in profile_label.
aw_profile_choose() {   # $1 = the timeout binary or "", $2 = the repository's temp root or ""
  local os=""
  profile_on=0
  profile_reason=""
  profile_version="$(aw_codex_version "$1")"
  profile_digest="$(aw_profile_digest)"
  os="$(uname -s 2>/dev/null)" || os=""
  if (( ! ${#AW_FACT_RUN_HOST[@]} )); then
    profile_reason="no run host in service-facts.txt"
  elif [[ "$os" != "Linux" ]]; then
    profile_reason="not linux (${os:-unreadable})"
  elif [[ -z "$profile_version" ]]; then
    profile_reason="codex version unreadable"
  elif ! aw_version_at_least "$profile_version" "$AW_PROFILE_FLOOR"; then
    profile_reason="codex $profile_version below $AW_PROFILE_FLOOR"
  elif [[ -n "$2" ]]; then
    profile_reason="repository under $2"
  elif aw_profile_refused "$(aw_profile_state_file)" "$profile_version" "$profile_digest"; then
    profile_reason="profile not recognized by codex $profile_version, recorded in $(aw_profile_state_file)"
  else
    profile_on=1
  fi
  if (( profile_on )); then profile_label="$aw_run_hosts"; else profile_label="unreachable ($profile_reason)"; fi
  profile_label="${profile_label//[$'\x01'-$'\x1f'$'\x7f']/?}"
  return 0
}
# The loud failure, judged on ONE attempt's trace: 0 on a match, its kind in profile_refusal (1 = a P1/P13-shaped
# error item before the first turn.started, 2 = `bwrap: execvp` in a command item whose failure is proven) and
# the matched text in profile_refusal_text. The same strings in a successful command or the final message never fire.
aw_profile_scan() {   # $1 = the trace
  local line="" started=0
  local item_re='^\{"type":"item\.completed","item":\{("id":"[^"]*",)?"type":"error","message":"((Permissions profile `jev` |Configured filesystem path `[^`"]*` is not recognized )[^"\\]*)"'
  profile_refusal=0
  profile_refusal_text=""
  [[ -r "$1" ]] || return 1
  while IFS= read -r line || [[ -n "$line" ]]; do
    if [[ "$line" == '{"type":"turn.started"'* ]]; then started=1; fi
    if (( ! started )) && [[ "$line" =~ $item_re ]]; then
      profile_refusal=1
      profile_refusal_text="${BASH_REMATCH[2]}"
      return 0
    fi
    if aw_ns_item_evidence "$line" && [[ "$AW_NS_OUTPUT" == *'bwrap: execvp'* ]]; then
      profile_refusal=2
      profile_refusal_text="${AW_NS_OUTPUT%%\\n*}"
      return 0
    fi
  done <"$1"
  return 1
}
# Prints the matched refusal (no "update codex" remedy: none is known) and records a refused profile key.
aw_profile_refusal_report() {
  local file=""
  echo "error: codex refused this run's permissions profile \`jev\` (exit 72): $profile_refusal_text" >&2
  if (( profile_refusal == 1 )); then
    file="$(aw_profile_state_file)"
    if aw_profile_record "$file" "$profile_version" "$profile_digest"; then
      echo "       recorded in $file: the next run on codex $profile_version with this profile runs today's flags (jev=unreachable)." >&2
    fi
  fi
  return 0
}

# codex-exec.sh's command-item walk, byte-identical (its comments state the shape and the measured slice costs):
# 0 when a trace line is a command_execution item with a PROVEN failure, its aggregated_output in AW_NS_OUTPUT.
aw_ns_is_string_content() {
  if grep -qE '(^|[^\\])(\\\\)*"' <<<"$1"; then return 1; fi
  return 0
}
aw_ns_item_evidence() {
  local LC_ALL=C
  local line="$1" d1='","aggregated_output":"' d2='","exit_code":' rest tail cmd agg code after off
  case "$line" in '{'*) ;; *) return 1 ;; esac
  rest="${line#*'"type":"command_execution","command":"'}"
  if [[ "$rest" == "$line" ]]; then return 1; fi
  tail="${rest#*"$d1"}"
  if [[ "$tail" == "$rest" ]]; then return 1; fi
  cmd="${rest:0:$(( ${#rest} - ${#tail} - ${#d1} ))}"
  aw_ns_is_string_content "$cmd" || return 1
  while IFS=: read -r off _; do break; done < <(grep -aboF -- "$d2" <<<"$tail")
  if [[ -z "$off" ]]; then return 1; fi
  agg="${tail:0:off}"
  after="${tail:$(( off + ${#d2} ))}"
  aw_ns_is_string_content "$agg" || return 1
  code="${after%%,*}"
  if [[ "$code" =~ ^-?[0-9]+$ && "$code" != "0" ]]; then
    :
  elif [[ "${after#"$code",}" == '"status":"failed"'* ]]; then
    :
  else
    return 1
  fi
  AW_NS_OUTPUT="$agg"
  return 0
}

# A review has no temp-root rule: its profile writes nothing, so a .git under a temp root stays read-only (P14).
aw_profile_choose "$timeout_bin" ""
aw_timeout_banner="$(aw_timeout_label "$timeout_bin" "$CODEX_HARD_TIMEOUT")"
echo "review posture: model=$CODEX_MODEL effort=$CODEX_EFFORT tier=${CODEX_SERVICE_TIER:-standard} jev=$profile_label source=model:$CODEX_MODEL_SOURCE,effort:$CODEX_EFFORT_SOURCE timeout=$aw_timeout_banner" >&2

# A probe run is RECORDED, not just warned about: the receipt carries probe:true so the kit's
# review-state gate rejects it — "do NOT use this as a real review" becomes a mechanism, not a plea.
REVIEW_PROBE=false
if [[ "${CODEX_PROBE:-}" == "1" ]]; then
  REVIEW_PROBE=true
  echo "warning: CODEX_PROBE=1 — THROWAWAY PROBE MODE. Quality guards relaxed; do NOT use this run's" >&2
  echo "         output as a real review (model='$CODEX_MODEL' effort='$CODEX_EFFORT')." >&2
fi

# Resolve the real CODEX_HOME (where the cached ChatGPT login lives) to an ABSOLUTE
# path BEFORE the env fence repoints HOME — auth must keep resolving.
real_codex_home="${CODEX_HOME:-$HOME/.codex}"
case "$real_codex_home" in
  "~")    real_codex_home="$HOME" ;;                          # literal tilde
  "~/"*)  real_codex_home="$HOME/${real_codex_home#"~/"}" ;;  # unexpanded ~/...
  /*)     : ;;                                                # already absolute
  *)      real_codex_home="$PWD/$real_codex_home" ;;          # relative → anchor
esac

# --- Environment preflight (fail fast) ---------------------------------------
if ! command -v codex >/dev/null 2>&1; then
  echo "error: 'codex' (OpenAI Codex CLI) not found on PATH. See this skill's setup/README.md." >&2
  exit 127
fi
if ! codex login status 2>&1 | grep -qF "$CHATGPT_LOGIN_GUARD"; then
  echo "error: codex is not on a ChatGPT subscription (expected '$CHATGPT_LOGIN_GUARD'). Run 'codex login' once." >&2
  exit 1
fi
if ! git rev-parse --is-inside-work-tree >/dev/null 2>&1; then
  echo "error: codex-review must run inside a git working tree." >&2
  exit 2
fi
if [[ ! -f AGENTS.md ]]; then
  echo "error: no root AGENTS.md in the current directory — run from the target project root." >&2
  exit 2
fi

# --- The effective model checked against the installed CLI's catalog, then the one-off rule ---
# Both refuse BEFORE any spend; the read runs with the review's CODEX_HOME and the built-in provider.
catalog_env=(env CODEX_HOME="$real_codex_home")
CODEX_CATALOG_TIMEOUT_S=15
aw_codex_remedy() {
  echo "       remedy: set these lines in $(aw_settings_file):" >&2
  echo "         CODEX_MODEL=$1" >&2
  echo "         CODEX_EFFORT=$2" >&2
  echo "       and unset CODEX_MODEL and CODEX_EFFORT in the environment." >&2
}
aw_codex_catalog_check() {
  local raw="" rc=0 verdict="" kind="" offered="" model="" effort="" catalog_js=""
  if [[ -n "$timeout_bin" ]]; then
    raw="$("${catalog_env[@]}" "$timeout_bin" --kill-after=5s "$CODEX_CATALOG_TIMEOUT_S" codex debug models -c model_provider=openai </dev/null 2>/dev/null)" || rc=$?
  else
    raw="$("${catalog_env[@]}" codex debug models -c model_provider=openai </dev/null 2>/dev/null)" || rc=$?
  fi
  local stop_reason="it exceeded ${CODEX_CATALOG_TIMEOUT_S}s"
  if (( rc == CODEX_FORCED_KILL_EXIT )); then
    stop_reason="it was killed by force (exit $CODEX_FORCED_KILL_EXIT): by its time limit, where it had one, or by the system; the exit code does not tell which"
  fi
  if (( rc == CODEX_CAP_EXIT || rc == CODEX_FORCED_KILL_EXIT )); then
    verdict="unreadable"$'\t'"$stop_reason"
  elif (( rc != 0 )); then
    verdict="unreadable"$'\t'"codex debug models exited $rc"
  elif ! command -v node >/dev/null 2>&1; then
    verdict="unreadable"$'\t'"no node to parse it"
  else
    IFS= read -r -d '' catalog_js <<'CATALOG_JS' || true
const [model, effort, defaultModel, defaultEffort] = process.argv.slice(1);
const answer = (...fields) => { process.stdout.write(fields.join("\t")); process.exit(0); };
const CONTROL = /[\u0000-\u001f\u007f]/;
let doc;
try { doc = JSON.parse(require("node:fs").readFileSync(0, "utf8")); } catch { answer("unreadable", "its output is not JSON"); }
if (doc === null || typeof doc !== "object" || !Array.isArray(doc.models)) answer("unreadable", "it carries no models[]");
const offered = doc.models.filter((m) => m !== null && typeof m === "object" && m.visibility === "list");
if (offered.some((m) => typeof m.slug !== "string" || m.slug === "" || CONTROL.test(m.slug))) answer("unreadable", "an offered entry carries no usable slug");
if (offered.length === 0) answer("unreadable", "it offers no model");
const effortsOf = (m) => (Array.isArray(m.supported_reasoning_levels)
  && m.supported_reasoning_levels.every((l) => l !== null && typeof l === "object" && typeof l.effort === "string" && !CONTROL.test(l.effort))
  ? m.supported_reasoning_levels.map((l) => l.effort) : null);
const rank = (m) => (typeof m.priority === "number" ? m.priority : Number.MAX_SAFE_INTEGER);
const refuse = (kind, list) => {
  const builtIn = offered.find((m) => m.slug === defaultModel);
  if (builtIn && (effortsOf(builtIn) ?? []).includes(defaultEffort)) answer(kind, list, defaultModel, defaultEffort);
  const first = [...offered].sort((a, b) => rank(a) - rank(b))[0];
  const level = first.default_reasoning_level;
  if (typeof level !== "string" || level === "" || CONTROL.test(level)) answer("unreadable", "the entry for " + first.slug + " carries no default_reasoning_level");
  answer(kind, list, first.slug, level);
};
const entry = offered.find((m) => m.slug === model);
if (entry === undefined) refuse("model", offered.map((m) => m.slug).join(", "));
const efforts = effortsOf(entry);
if (efforts === null) answer("unreadable", "the entry for " + model + " carries no supported_reasoning_levels");
if (!efforts.includes(effort)) refuse("effort", efforts.join(", "));
answer("ok");
CATALOG_JS
    verdict="$(printf '%s' "$raw" | NODE_OPTIONS= node -e "$catalog_js" -- "$CODEX_MODEL" "$CODEX_EFFORT" "$DEFAULT_CODEX_MODEL" "$DEFAULT_CODEX_EFFORT" 2>/dev/null)" || verdict="unreadable"$'\t'"its parser failed"
  fi
  IFS=$'\t' read -r kind offered model effort <<<"$verdict" || true
  case "$kind" in
    ok) return 0 ;;
    model)
      echo "error: CODEX_MODEL='$CODEX_MODEL' ($CODEX_MODEL_SOURCE) is not a model the installed codex offers — refusing before any run is spent." >&2
      echo "       offered: $offered" >&2 ;;
    effort)
      echo "error: CODEX_EFFORT='$CODEX_EFFORT' ($CODEX_EFFORT_SOURCE) is not an effort the installed codex offers for $CODEX_MODEL — refusing before any run is spent." >&2
      echo "       offered: $offered" >&2 ;;
    *)
      echo "warning: the codex model catalog is unreadable (${offered:-no answer}) — the run proceeds unchecked; codex itself refuses a model it does not serve." >&2
      return 0 ;;
  esac
  aw_codex_remedy "$model" "$effort"
  exit 2
}
aw_codex_catalog_check
if [[ "$CODEX_MODEL" != "$HOST_CODEX_MODEL" || "$CODEX_EFFORT" != "$HOST_CODEX_EFFORT" ]]; then
  if [[ "${CODEX_PROBE:-}" != "1" ]]; then
    echo "error: model=$CODEX_MODEL effort=$CODEX_EFFORT is a one-off — the host posture is model=$HOST_CODEX_MODEL effort=$HOST_CODEX_EFFORT, and only a probe (CODEX_PROBE=1) runs a one-off; refusing before any run is spent." >&2
    aw_codex_remedy "$CODEX_MODEL" "$CODEX_EFFORT"
    exit 2
  fi
fi

# Register the cleanup trap up front (before allocating any temp path), so a
# failure mid-assembly cannot leak the diff temp file, the schema, or the fence.
fence_home=""
out=""
trace=""
schema_file=""
review_diff_file=""
trap 'rm -rf "$fence_home" 2>/dev/null; rm -f "$out" "$trace" "$schema_file" "$review_diff_file" 2>/dev/null; true' EXIT

# Output-format instruction — schema-aware so it never contradicts the structured
# mode. When CODEX_REVIEW_SCHEMA=1 the model must return schema-shaped JSON; else
# the classic one-finding-per-line text.
if [[ "${CODEX_REVIEW_SCHEMA:-}" == "1" ]]; then
  _json_fmt="Return your review STRICTLY as a JSON object matching the provided output schema: a \"findings\" array (each item: \"severity\" one of blocker|major|minor|nit, plus \"location\", \"issue\", \"suggested_change\", and optional \"evidence\"), an overall \"verdict\" (ship|revise|rethink), and optional free-text \"notes\"."
  OUTPUT_FORMAT_CODE="$_json_fmt"
  OUTPUT_FORMAT_PLAN="$_json_fmt"
else
  # The verdict line is machine-parsed into the review receipt (AD-038) — mandate ONE exact literal.
  _verdict_fmt="End with EXACTLY ONE final verdict line in this literal, machine-parsed form (that word pair alone on the line, nothing else): 'Verdict: ship' or 'Verdict: revise' or 'Verdict: rethink'."
  OUTPUT_FORMAT_CODE="Output findings ONLY, one per line, as: [blocker|major|minor|nit] — file:line — issue — suggested fix. ${_verdict_fmt}"
  OUTPUT_FORMAT_PLAN="Output findings ONLY, one per line, as: [blocker|major|minor|nit] — location — issue — suggested change. ${_verdict_fmt}"
fi

# True (exit 0) when $1 looks BINARY: a NUL byte in the first 8 KiB (git's own
# heuristic). `tr -dc` keeps ONLY NUL bytes, `wc -c` counts them — never captures
# NUL into a variable. Empty / text files → not binary.
is_binary() {
  local nul
  nul="$(LC_ALL=C head -c 8192 -- "$1" 2>/dev/null | LC_ALL=C tr -dc '\000' | wc -c)"
  [[ "${nul:-0}" -gt 0 ]]
}

# --- Review receipts (AD-038) — byte-identical in codex-review.sh and agy-review.sh ---------------
# sha256 hex of stdin. sha256sum, else shasum -a 256; neither → warn + fail (the caller records a
# null fingerprint — a null never satisfies the review-state checker, fail-safe direction).
sha256_stdin() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum | awk '{print $1}'
  elif command -v shasum >/dev/null 2>&1; then shasum -a 256 | awk '{print $1}'
  else
    echo "warning: no sha256sum/shasum on PATH — cannot compute the review fingerprint." >&2
    return 1
  fi
}

# Never-committable untracked stat class (Decision 1, AD-044 Plan 4): character/block devices,
# FIFOs, sockets — git content can never carry them, so they are excluded from the ENTIRE review
# domain (fingerprint payload, assembled change set, status section, no-diff preflight). Symlinks
# (checked first, never followed) and directories (an embedded repo lists as `dir/` — a committable
# gitlink) STAY in the domain. The class surfaces where a sandbox injects device masks whose dirent
# LIES to git's walk; the stat here sees the truth.
is_never_committable_untracked() {
  [[ ! -L "$1" && ( -p "$1" || -S "$1" || -c "$1" || -b "$1" ) ]]
}

# The ONE untracked-not-ignored walk every review-domain surface iterates (fingerprint payload,
# assembled change set, no-diff preflight): NUL-delimited paths with the never-committable classes
# filtered out.
emit_untracked_paths_z() {
  local path
  while IFS= read -r -d '' path; do
    if is_never_committable_untracked "$path"; then continue; fi
    printf '%s\0' "$path"
  done < <(git ls-files --others --exclude-standard -z)
}

# True when at least one untracked-not-ignored path survives the never-committable filter — the
# no-diff preflight twin of the fingerprint walk (a tree whose ONLY untracked paths are
# device/FIFO/socket masks reads clean).
has_reviewable_untracked() {
  [[ "$(emit_untracked_paths_z | wc -c)" -gt 0 ]]
}

# `git status --porcelain=v1` with never-committable untracked records dropped, so the assembled
# review payload is byte-identical with and without a device mask (the fingerprint==payload domain
# identity). Quote/space-safe: each filtered path's DISPLAYED line comes from git itself (never a
# re-implemented C-quoting), then exact whole-line removal — only untracked (??) records can match
# by construction. A mask nested in an otherwise-empty untracked directory leaves the collapsed
# `?? dir/` record (a directory is not in the filtered class); the real sandbox masks land beside
# tracked content, where status lists them individually.
emit_status_porcelain_filtered() {
  local path line drop=""
  while IFS= read -r -d '' path; do
    if is_never_committable_untracked "$path"; then
      line="$(git status --porcelain=v1 -- ":(literal)$path")"
      if [[ -n "$line" ]]; then drop+="$line"$'\n'; fi
    fi
  done < <(git ls-files --others --exclude-standard -z)
  if [[ -z "$drop" ]]; then
    git status --porcelain=v1
  else
    git status --porcelain=v1 | grep -Fvxf <(printf '%s' "$drop") || true
  fi
}

# ONE non-failing advisory when the walk observes never-committable untracked paths: they are
# ignored by the review domain BY CONSTRUCTION; the kit's sandbox-masks lane can hide them from
# `git status` too. Never an error, never a detector.
warn_never_committable_untracked() {
  local path n=0
  while IFS= read -r -d '' path; do
    if is_never_committable_untracked "$path"; then n=$((n + 1)); fi
  done < <(git ls-files --others --exclude-standard -z)
  if (( n > 0 )); then
    echo "notice: $n never-committable untracked path(s) (device/FIFO/socket) ignored by the review domain — for a clean 'git status' see the kit's sandbox-masks lane (/agent-workflow-kit sandbox-masks)." >&2
  fi
}

# The canonical uncommitted-state fingerprint payload (code mode). Domain == the review payload:
# tracked staged + unstaged changes + untracked-not-ignored file contents (binary untracked files,
# symlinks, and directories/gitlinks ride as name-only notes, mirroring the assembled change set;
# never-committable untracked paths — devices/FIFOs/sockets — are EXCLUDED entirely, see
# emit_untracked_paths_z). The prose definition lives in capability.json
# roles.review.contract.receipt (both bridges, lockstep); the kit checker (tools/review-state.mjs)
# implements the SAME serialization in node — cross-checked by the kit's
# review-fingerprint-parity.test.mjs.
emit_fingerprint_payload() {
  git diff --cached --no-ext-diff --no-textconv --ignore-submodules=none
  git diff --no-ext-diff --no-textconv --ignore-submodules=none
  local path
  while IFS= read -r -d '' path; do
    if [[ -L "$path" ]]; then
      printf 'untracked-symlink:%s -> %s\n' "$path" "$(readlink -- "$path" 2>/dev/null || echo '?')"
    elif [[ ! -f "$path" ]]; then
      printf 'untracked-nonregular:%s\n' "$path"
    elif is_binary "$path"; then
      printf 'untracked-binary:%s\n' "$path"
    else
      printf 'untracked:%s\n' "$path"
      cat -- "$path"
    fi
  done < <(emit_untracked_paths_z)
}

# sha256 of the canonical payload, emitted from the work-tree ROOT (a subdir invocation hashes the
# same bytes). Empty output on failure (no git tree / no sha256 tool) — recorded as null.
compute_tree_fingerprint() {
  ( cd "$(git rev-parse --show-toplevel)" && emit_fingerprint_payload ) | sha256_stdin
}

# JSON-encode a receipt scalar: empty → null, else a quoted string (every value comes from a closed
# vocabulary or a hex digest — no escaping needed by construction).
receipt_json_scalar() {
  if [[ -z "${1:-}" ]]; then printf 'null'; else printf '"%s"' "$1"; fi
}

# refuse_uncarriable_artifact_byte <label> <value> — the receipt encoder escapes nothing beyond its
# grammar-bound fields, so an artifact path is BOUNDED, never escaped: a byte the line could not
# carry refuses pre-spend, by name.
refuse_uncarriable_artifact_byte() {
  local label="$1" value="$2" byte=""
  case "$value" in
    *'"'*) byte="a double quote" ;;
    *'\'*) byte="a backslash" ;;
    *[$'\x01'-$'\x1f'$'\x7f']*) byte="a control" ;;
  esac
  if [[ -z "$byte" ]]; then return 0; fi
  echo "error: $label contains $byte byte, which the receipt encoder cannot carry." >&2
  return 2
}

normalize_artifact_path() {
  local input="$1" normalized
  refuse_uncarriable_artifact_byte "artifact path" "$input" || return 2
  if ! normalized="$(node -e '
const { realpathSync } = require("node:fs");
const { isAbsolute, relative, sep } = require("node:path");
const { spawnSync } = require("node:child_process");
const absolute = realpathSync(process.argv[1]);
const git = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
const root = git.status === 0 ? realpathSync(git.stdout.replace(/\r?\n$/, "")) : null;
const rel = root === null ? null : relative(root, absolute);
const contained = rel !== null && rel !== ".." && !rel.startsWith(`..${sep}`) && !isAbsolute(rel);
process.stdout.write((contained ? rel : absolute).split(sep).join("/"));
' -- "$input" 2>/dev/null)"; then
    echo "error: artifact path '$input' could not be normalized to a real path." >&2
    return 2
  fi
  refuse_uncarriable_artifact_byte "normalized artifact path" "$normalized" || return 2
  printf '%s' "$normalized"
}

# STRICT JSON string encoding for the free-form posture fields (model/effort ride env/settings):
# backslash then double-quote escaped. Control bytes never reach here — the D5 pre-spend gate
# refuses them, so these two escapes make the encoding total.
json_string_escape() {
  local s="${1//\\/\\\\}"
  s="${s//\"/\\\"}"
  printf '%s' "$s"
}

# The D5 posture object this wrapper writes into EVERY receipt: the {model, effort, tier} the run
# asked for (tier null on the standard tier — the validated CODEX_SERVICE_TIER is the one source).
posture_json() {
  local tier_json='null'
  if [[ -n "${CODEX_SERVICE_TIER:-}" ]]; then tier_json="\"$(json_string_escape "$CODEX_SERVICE_TIER")\""; fi
  printf '{"model":"%s","effort":"%s","tier":%s}' \
    "$(json_string_escape "$CODEX_MODEL")" "$(json_string_escape "$CODEX_EFFORT")" "$tier_json"
}

# write_finding_manifest <receipts-path> <fingerprint|""> <findings-file> — the wrapper-minted
# finding MANIFEST (flow-orchestration Decision 2 / P5 / P24-25), minted ONLY when the dispatch
# nonce seam AW_REVIEW_NONCE is supplied: {schema, backend, nonce, fingerprint, findings} lands
# beside the receipts file under the {backend, nonce}-derived name. The write is ATOMIC (temp +
# hard-link publish) and NO-CLOBBER: a byte-identical re-write is an idempotent no-op, different
# bytes refuse loudly. Returns non-zero on ANY failure — the caller then EXCLUDES the receipt
# append, so a nonce-supplied dispatch can never land a receipt without its readable manifest.
# A nonce-less invocation returns 0 untouched (no nonce field, no manifest — the receipt
# otherwise proceeds unchanged).
write_finding_manifest() {
  local receipts="$1" fingerprint="$2" findings_file="$3" nonce="${AW_REVIEW_NONCE:-}"
  [[ -n "$nonce" ]] || return 0
  if [[ ! "$nonce" =~ ^[ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-]{1,64}$ ]]; then
    echo "error: AW_REVIEW_NONCE fails the safe nonce grammar ([A-Za-z0-9._-]{1,64}) — the derived manifest name would be unsafe; NO manifest was written." >&2
    return 1
  fi
  if [[ -z "$findings_file" || ! -f "$findings_file" ]]; then
    echo "error: no captured findings file to mint the manifest from — NO manifest was written." >&2
    return 1
  fi
  local manifest mint_rc
  manifest="$(dirname -- "$receipts")/agent-workflow-finding-manifest-${AW_RECEIPT_BACKEND}-${nonce}.json"
  # The WHOLE mint core rides ONE node script (a family floor; the verdict parse already leans on
  # it): FATAL UTF-8 compose (BOM kept — invalid bytes refuse rather than silently mutate the
  # digest domain), an UNPREDICTABLE sibling temp opened with "wx" (O_CREAT|O_EXCL — a planted
  # node at the name refuses, and ONLY a temp we provably created is ever unlinked), a hard-link
  # publish (atomic no-clobber), and an EEXIST loser judged through ONE O_NOFOLLOW|O_NONBLOCK
  # descriptor whose fstat must say REGULAR before the same-fd byte compare — no TOCTOU window,
  # no symlink read-through, no FIFO hang. Exit: 0 minted or byte-identical no-op; 3 different
  # bytes or a non-regular/symlink manifest; 5 minted-but-temp-left (SUCCESS with the orphan path
  # on stdout — the caller warns loudly, never silently); 1 unreadable/non-UTF-8 findings or an
  # fs failure.
  local mint_out
  mint_out="$( umask 077; node -e '
const fs = require("node:fs");
const { join, dirname, basename } = require("node:path");
const { randomBytes } = require("node:crypto");
const [file, backend, nonce, fingerprint, manifest] = process.argv.slice(1);
let code = 1;
let tmp = null;
try {
  const findings = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(fs.readFileSync(file));
  const bytes = Buffer.from(`${JSON.stringify({ schema: 1, backend, nonce, fingerprint: fingerprint || null, findings })}\n`);
  const candidate = join(dirname(manifest), `.${basename(manifest)}.${process.pid}.${randomBytes(8).toString("hex")}.tmp`);
  const fd = fs.openSync(candidate, "wx", 0o600);
  tmp = candidate;
  try {
    fs.writeFileSync(fd, bytes);
  } finally {
    fs.closeSync(fd);
  }
  try {
    fs.linkSync(tmp, manifest);
    code = 0;
  } catch (err) {
    if (err && err.code === "EEXIST") {
      try {
        const mfd = fs.openSync(manifest, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
        try {
          code = !fs.fstatSync(mfd).isFile() ? 3 : fs.readFileSync(mfd).equals(bytes) ? 0 : 3;
        } finally {
          fs.closeSync(mfd);
        }
      } catch {
        code = 3;
      }
    }
  }
} catch {
  code = 1;
}
if (tmp !== null) { try { fs.unlinkSync(tmp); } catch { if (code === 0) code = 5; process.stdout.write(tmp); } }
process.exit(code);
' "$findings_file" "$AW_RECEIPT_BACKEND" "$nonce" "$fingerprint" "$manifest" 2>/dev/null )"
  mint_rc=$?
  if [[ $mint_rc -eq 5 ]]; then
    echo "warning: the finding manifest was minted, but its temporary sibling could not be removed —" >&2
    echo "         orphan left at: ${mint_out} — remove it by hand (the manifest and the receipt are intact)." >&2
    return 0
  fi
  if [[ $mint_rc -eq 3 ]]; then
    echo "error: the finding manifest $manifest already exists with DIFFERENT bytes or is not a regular file — no-clobber refuses loudly (one dispatch identity, one manifest)." >&2
    if [[ -n "$mint_out" ]]; then
      echo "       orphan left at: ${mint_out} — its temporary sibling could not be removed either; remove it by hand." >&2
    fi
    return 1
  fi
  if [[ $mint_rc -ne 0 ]]; then
    echo "error: could not compose or write the finding manifest (unreadable or non-UTF-8 findings, or an fs failure) — NO manifest was written." >&2
    if [[ -n "$mint_out" ]]; then
      echo "       orphan left at: ${mint_out} — its temporary sibling could not be removed either; remove it by hand." >&2
    fi
    return 1
  fi
  return 0
}

# write_review_receipt <artifact|""> <fresh: true|false> <fingerprint|""> <verdict> <grounded: true|false> <factsHash|""> [probe: true|false] [delivery|""] [findings-file] [artifact-path] [durationS] [blocking]
# Appends ONE receipt line (the AD-038 fixture shape) as a side effect of a SUCCESSFUL review —
# to $AW_REVIEW_RECEIPTS when set, else <git dir>/agent-workflow-review-receipts.jsonl (inside the
# git dir by construction, so it is never committable). Fail-safe: every failure here warns loudly
# and returns 0 — a missing receipt fails the kit's review-state CHECKER, never the review run.
# The optional 7th argument marks a PROBE run (CODEX_PROBE=1 / AGY_PROBE=1 — the quality guards
# relaxed), which the kit's review-state gate rejects: a probe review must never attest a tree. The
# marker is written ALWAYS, true or false: the receipt SELF-DECLARES, so the gate reads the fact
# itself instead of inferring it from this wrapper's version (which bumps in a different release
# phase). Silence is not a declaration — an unmarked receipt is untrustworthy and the gate rejects it.
# The 9th argument feeds the finding-manifest mint: on a nonce-supplied dispatch the manifest is
# minted FIRST (atomic, no-clobber, ORDERED) and a failed mint EXCLUDES the receipt append.
write_review_receipt() {
  local artifact="$1" fresh="$2" fingerprint="$3" verdict="$4" grounded="$5" facts_hash="$6" probe="${7:-false}" delivery="${8:-}" findings_file="${9:-}"
  local artifact_path="${10:-}" duration_s="${11:-0}" blocking="${12:-0}"
  local receipts="${AW_REVIEW_RECEIPTS:-}"
  if [[ -z "$receipts" ]]; then
    local receipt_git_dir
    if ! receipt_git_dir="$(git rev-parse --absolute-git-dir 2>/dev/null)"; then
      echo "warning: not inside a git work tree and AW_REVIEW_RECEIPTS is unset — skipping the review receipt." >&2
      return 0
    fi
    receipts="$receipt_git_dir/agent-workflow-review-receipts.jsonl"
  fi
  if ! write_finding_manifest "$receipts" "$fingerprint" "$findings_file"; then
    echo "warning: the finding manifest could not be minted — the receipt append is EXCLUDED (a" >&2
    echo "         nonce-supplied dispatch never lands a receipt without its readable manifest);" >&2
    echo "         the review itself succeeded — re-run it to mint the pair." >&2
    return 0
  fi
  # A nonce-SUPPLIED dispatch stamps its nonce into the receipt too (the flow round-land matcher
  # requires exact {backend, nonce} equality — dispatch identity end-to-end); the nonce is
  # grammar-safe by the pre-spend check; a nonce-less receipt adds NO nonce field.
  local line probe_field=',"probe":false' artifact_path_field="" delivery_field="" nonce_field=""
  if [[ "$probe" == "true" ]]; then probe_field=',"probe":true'; fi
  if [[ -n "$artifact_path" ]]; then artifact_path_field=",\"artifactPath\":\"$artifact_path\""; fi
  if [[ -n "$delivery" ]]; then delivery_field=",\"delivery\":\"$delivery\""; fi
  if [[ -n "${AW_REVIEW_NONCE:-}" ]]; then nonce_field=",\"nonce\":\"${AW_REVIEW_NONCE}\""; fi
  line="$(printf '{"schema":1,"artifact":%s,"fresh":%s,"fingerprint":%s,"backend":"%s","verdict":"%s","grounded":%s,"factsHash":%s,"wrapperVersion":"%s","timestamp":"%s"%s,"durationS":%s,"blocking":%s%s,"posture":%s%s%s}' \
    "$(receipt_json_scalar "$artifact")" "$fresh" "$(receipt_json_scalar "$fingerprint")" \
    "$AW_RECEIPT_BACKEND" "$verdict" "$grounded" "$(receipt_json_scalar "$facts_hash")" \
    "$AW_BRIDGE_VERSION" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$probe_field" "$duration_s" "$blocking" "$artifact_path_field" "$(posture_json)" "$delivery_field" "$nonce_field")"
  if ! printf '%s\n' "$line" >>"$receipts" 2>/dev/null; then
    echo "warning: could not append the review receipt to $receipts — the review itself succeeded;" >&2
    echo "         the review-state gate will read the current tree as un-receipted." >&2
  fi
}

# The repo file map is a FIXED cost that scales with REPO SIZE, not change size (measured 28,735
# bytes in the home repo — 24% of agy's 120000-byte single-argv ceiling), so an unbounded map taxes
# the change budget of every review. AW_REVIEW_MAP_BUDGET_BYTES bounds it; the value is set by each
# wrapper so THIS BODY stays byte-identical across both (review-fingerprint-parity.test.mjs
# lockstep). Unset/0 = unbounded. Past the budget the map degrades to the CHANGED-path subset — cut
# at the SAME budget, so a change touching very many long paths cannot re-breach the bound — plus a
# stated omitted count; a truncation-with-count, never a silent cut. The map was never part of the
# fingerprint domain (emit_fingerprint_payload does not contain it), so bounding it moves no receipt.
emit_repo_file_map() {
  local budget="${AW_REVIEW_MAP_BUDGET_BYTES:-0}" total shown omitted subset tracked
  # ONE deduplicated tracked-path SNAPSHOT, captured once and reused for all four uses — the
  # byte-budget predicate, the printed map, `total`, and the index intersection. Re-running the query
  # per use let a concurrent index change make the budget decision, the map and the counts describe
  # DIFFERENT snapshots. Dedupe: an UNMERGED index lists a path once per stage, so a predicate
  # counting duplicates against a map printing unique paths would push a map that fits into the
  # truncated arm. `ls-files` output is sorted by path, so one path's stages are adjacent and `uniq`
  # is exact — no git version floor needed.
  tracked="$(git ls-files | LC_ALL=C uniq)"
  if (( budget <= 0 )) || (( $(printf '%s\n' "$tracked" | wc -c) <= budget )); then
    if [[ -n "$tracked" ]]; then printf '%s\n' "$tracked"; fi
    return 0
  fi
  total=$(( $(printf '%s\n' "$tracked" | wc -l) ))
  # The subset is INTERSECTED with the index before budgeting, so `shown` and `total` live in ONE
  # domain and `shown + omitted == total` holds exactly: a STAGED DELETION is a changed path that is
  # no longer in `git ls-files`, and counting it as shown would make the stated arithmetic a lie.
  # (The NR==FNR reader is safe here: an empty index returns through the in-budget arm above.)
  # awk never `exit`s early: a closed pipe would SIGPIPE `sort` and pipefail would abort the run.
  subset="$(LC_ALL=C awk 'NR == FNR { known[$0] = 1; next } ($0 in known)' <(printf '%s\n' "$tracked") <(git diff --name-only --no-ext-diff; git diff --cached --name-only --no-ext-diff) |
    LC_ALL=C sort -u |
    LC_ALL=C awk -v cap="$budget" '{ n = length($0) + 1; if (!over && used + n <= cap) { used += n; print } else over = 1 }')"
  shown=0
  if [[ -n "$subset" ]]; then
    printf '%s\n' "$subset"
    shown=$(( $(printf '%s\n' "$subset" | wc -l) ))
  fi
  omitted=$(( total - shown ))
  if (( omitted < 0 )); then omitted=0; fi
  printf '=== repo file map TRUNCATED to the changed-path subset: %s of %s tracked paths shown, %s omitted (map budget %s bytes) ===\n' \
    "$shown" "$total" "$omitted" "$budget"
}

# Emit the full review surface to stdout: repo map (bounded, see emit_repo_file_map), status
# (never-committable untracked records filtered), staged + unstaged diffs, and the CONTENTS of every
# untracked REGULAR file (NUL-safe iteration over the SAME filtered walk as the fingerprint — the
# payload is byte-identical with and without a device mask). Symlinks are shown as their target
# (never followed — no out-of-repo leak); directories/vanished paths are noted, never read (a `cat`
# on a FIFO would hang BEFORE the hard timeout applies — that class never reaches this loop).
assemble_code_diff() {
  echo "=== repo file map (git ls-files) ==="
  emit_repo_file_map
  echo
  echo "=== git status (porcelain) ==="
  emit_status_porcelain_filtered
  echo
  echo "=== staged diff (git diff --cached) ==="
  git diff --cached --no-ext-diff --no-textconv --ignore-submodules=none
  echo
  echo "=== unstaged diff (git diff) ==="
  git diff --no-ext-diff --no-textconv --ignore-submodules=none
  echo
  echo "=== untracked file contents ==="
  local path
  while IFS= read -r -d '' path; do
    if [[ -L "$path" ]]; then
      printf '=== untracked (symlink): %s -> %s ===\n' "$path" "$(readlink -- "$path" 2>/dev/null || echo '?')"
    elif [[ ! -f "$path" ]]; then
      printf '=== untracked (non-regular, skipped): %s ===\n' "$path"
    elif is_binary "$path"; then
      printf '=== untracked (binary, skipped): %s ===\n' "$path"
    else
      printf '=== untracked: %s ===\n' "$path"
      cat -- "$path"
      printf '\n'
    fi
  done < <(emit_untracked_paths_z)
}

mode="${1:-}"
shift || true

# --nonce <v> — the plain-argument lane onto the EXISTING AW_REVIEW_NONCE seam (flow
# FLOW-NONCE-DISPATCH-LANE): a host whose dispatch policy has no env-prefix lane passes the
# round-open nonce as an argument instead. Stripped for EVERY mode before mode handling
# (plan-mode consult dispatches carry nonces too); the flag and a non-empty env value must
# AGREE — two disagreeing sources would mint an ambiguous dispatch identity (fail closed).
# Grammar screen identical to the env screen above (enumerated ASCII — locale-independent),
# pre-spend. The NEXT argument is taken unconditionally (only end-of-args refuses here): the
# closed grammar is the single validity door, so a grammar-valid leading-dash value is legal —
# and presence rides its own flag, so an EMPTY value still hits the grammar screen and a
# duplicate after it still refuses.
nonce_flag=""
nonce_flag_set=0
scan_args=()
while [[ $# -gt 0 ]]; do
  case "$1" in
    --nonce)
      if [[ $# -lt 2 ]]; then
        echo "error: --nonce needs a value; got '<end of args>'." >&2
        exit 2
      fi
      if [[ "$nonce_flag_set" == "1" ]]; then
        echo "error: duplicate --nonce — one dispatch carries one nonce." >&2
        exit 2
      fi
      nonce_flag="$2"; nonce_flag_set=1; shift 2 ;;
    *)
      scan_args+=("$1"); shift ;;
  esac
done
if [[ "$nonce_flag_set" == "1" ]]; then
  if [[ ! "$nonce_flag" =~ ^[ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789._-]{1,64}$ ]]; then
    echo "error: --nonce fails the safe nonce grammar ([A-Za-z0-9._-]{1,64}) — the derived manifest name would be unsafe; fix the nonce and re-run." >&2
    exit 2
  fi
  if [[ -n "${AW_REVIEW_NONCE:-}" && "${AW_REVIEW_NONCE}" != "$nonce_flag" ]]; then
    echo "error: --nonce disagrees with the AW_REVIEW_NONCE environment value — one dispatch carries one nonce; drop one source and re-run." >&2
    exit 2
  fi
  AW_REVIEW_NONCE="$nonce_flag"
fi
set -- "${scan_args[@]+"${scan_args[@]}"}"

# Pre-spend node probe (the agy twin's posture): the plan artifact-path normalization, the schema
# parse and the nonce finding-manifest mint run in node, so a missing or too-old node refuses by
# name BEFORE any codex run — never a spent run with the wrong diagnostic.
AW_MIN_NODE_MAJOR=22
AW_MIN_NODE_MINOR=21
if ! command -v node >/dev/null 2>&1; then
  echo "error: 'node' is not on PATH. This review runs node for the plan artifact-path normalization," >&2
  echo "       the CODEX_REVIEW_SCHEMA parse and the nonce finding-manifest mint (family floor: Node >= ${AW_MIN_NODE_MAJOR}.${AW_MIN_NODE_MINOR})." >&2
  echo "       Refusing BEFORE any run is spent. Install Node >= ${AW_MIN_NODE_MAJOR}.${AW_MIN_NODE_MINOR}, then re-run." >&2
  exit 127
fi
aw_node_version="$(node --version 2>/dev/null || true)"
aw_node_major="${aw_node_version#v}"; aw_node_major="${aw_node_major%%.*}"
aw_node_minor="${aw_node_version#*.}"; aw_node_minor="${aw_node_minor%%.*}"
if [[ ! "$aw_node_major" =~ ^[0-9]+$ || ! "$aw_node_minor" =~ ^[0-9]+$ ]] ||
    (( 10#$aw_node_major < AW_MIN_NODE_MAJOR || (10#$aw_node_major == AW_MIN_NODE_MAJOR && 10#$aw_node_minor < AW_MIN_NODE_MINOR) )); then
  echo "error: node '${aw_node_version:-<unreadable>}' is below the family floor (Node >= ${AW_MIN_NODE_MAJOR}.${AW_MIN_NODE_MINOR}) this review needs." >&2
  echo "       Refusing BEFORE any run is spent. Upgrade Node to >= ${AW_MIN_NODE_MAJOR}.${AW_MIN_NODE_MINOR}, then re-run." >&2
  exit 127
fi

REVIEW_ARTIFACT=""
REVIEW_FINGERPRINT=""
REVIEW_ARTIFACT_PATH=""

# The user's real Codex skill root, resolved before the fence home repoints HOME (spec jev-every-run): when it
# exists, the fence home links .agents/skills to it on a profile and a fallback run alike, read-only in both, and
# the fence directives admit reading it; on a profile run they also name the run hosts.
skills_root="$(builtin cd -P -- "$HOME/.agents/skills" 2>/dev/null && builtin pwd -P)" || skills_root=""
fence_skills=""
if [[ -n "$skills_root" ]]; then
  fence_skills=" A skill under ~/.agents/skills (linked into this run's home) may be read when the review needs one."
fi
fence_hosts=""
if (( profile_on )); then
  fence_hosts=" The reachable host list is $aw_reachable_hosts; every other host is refused, and still no file may be edited, created or deleted."
fi

case "$mode" in
  plan)
    target="${1:-}"
    shift || true
    if [[ ! -f "$target" ]]; then
      echo "error: plan file '$target' not found" >&2
      exit 2
    fi
    if [[ $# -gt 0 ]]; then
      echo "error: unexpected arguments after plan file: $*" >&2
      exit 2
    fi
    if ! REVIEW_ARTIFACT_PATH="$(normalize_artifact_path "$target")"; then exit 2; fi
    # Plan-mode receipt identity: the artifact-file sha256 (informational-only for the tree checker).
    REVIEW_ARTIFACT="plan"
    REVIEW_FINGERPRINT="$(sha256_stdin <"$target" || true)"
    fence_plan="Do not read files outside this git working tree; the plan above plus the in-repo code it references are your whole surface.${fence_skills}${fence_hosts}"
    directive="You are REVIEWING an implementation plan — ADVISORY ONLY. You are in a read-only sandbox: do NOT edit, create, or delete any file, and do NOT rewrite the plan. Obey the project's Hard Constraints from its root AGENTS.md (already merged into your context). Read the plan below and the relevant repository code it references. ${fence_plan} ${OUTPUT_FORMAT_PLAN} Cover: correctness risks, missing or mis-ordered steps, ambiguities a cold executor would trip on, violated project Hard Constraints, scope creep, and missing verification/gates."
    prompt="${directive}"$'\n\nPLAN:\n'"$(cat -- "$target")"
    ;;
  code)
    # No-diff preflight — never spend a subscription run on a clean tree. Never-committable
    # untracked masks do not count: the FILTERED domain is the review surface.
    if git diff --quiet --no-ext-diff --no-textconv --ignore-submodules=none && git diff --cached --quiet --no-ext-diff --no-textconv --ignore-submodules=none && ! has_reviewable_untracked; then
      echo "codex-review: no uncommitted changes to review — the working tree is clean." >&2
      warn_never_committable_untracked
      exit 0
    fi
    warn_never_committable_untracked
    # The canonical fingerprint of the tree codex is about to review — computed at assembly time
    # (BEFORE the EXIT trap can fire), so the receipt attests exactly the reviewed state.
    REVIEW_ARTIFACT="code"
    REVIEW_FINGERPRINT="$(compute_tree_fingerprint || true)"
    # Assemble DIRECTLY to a git-dir-local temp file (git-invisible + worktree /
    # submodule safe; 600 perms). Measuring size from the file keeps the whole
    # change set off the bash-variable path (no NUL drop, byte-accurate size).
    git_dir="$(git rev-parse --absolute-git-dir 2>/dev/null || git rev-parse --git-dir)"
    review_diff_file="$git_dir/codex-review-diff.$$"
    ( umask 077; assemble_code_diff >"$review_diff_file" )
    payload_bytes="$(wc -c <"$review_diff_file")"
    base_directive="You are REVIEWING the uncommitted working-tree changes of a git repository — ADVISORY ONLY. You are in a read-only sandbox: do NOT edit, create, or delete any file and do NOT run any git write command. The COMPLETE change set (repo file map, git status, staged + unstaged diffs, and untracked file contents — binaries noted but skipped, symlinks shown as targets) has been assembled FOR you; you do NOT need to run git yourself, though you MAY read other in-repo files for surrounding context. Obey the project's Hard Constraints from its root AGENTS.md (already merged into your context)."
    if [[ "$payload_bytes" -gt "$CODEX_REVIEW_MAX_TOTAL_BYTES" ]]; then
      fence_code="Do not read files outside this git working tree, with ONE exception — the precomputed-diff file at ${review_diff_file}; read it IN FULL before reviewing. That file plus the in-repo code are your whole surface.${fence_skills}${fence_hosts}"
      directive="${base_directive} ${fence_code} ${OUTPUT_FORMAT_CODE}"
      if [[ $# -gt 0 ]]; then directive="${directive} Extra focus: $*"; fi
      prompt="$directive"
    else
      fence_code="Do not read files outside this git working tree; the assembled change set below plus the in-repo code are your whole surface.${fence_skills}${fence_hosts}"
      directive="${base_directive} ${fence_code} ${OUTPUT_FORMAT_CODE}"
      if [[ $# -gt 0 ]]; then directive="${directive} Extra focus: $*"; fi
      prompt="${directive}"$'\n\nASSEMBLED CHANGE SET:\n'"$(cat -- "$review_diff_file")"
    fi
    ;;
  *)
    echo "usage: $0 plan <plan-file> [--nonce <n>] | code [--nonce <n>] [extra focus...]" >&2
    exit 2
    ;;
esac

# --- Best-effort env read-fence ----------------------------------------------
# A throwaway HOME + XDG roots so codex's default config / cache / skill-scan land
# in an empty dir (trims the ~MB roaming + skill-scan noise), while an ABSOLUTE
# CODEX_HOME keeps the subscription login + history reachable (probe-confirmed).
fence_home="$(mktemp -d)"
out="$(mktemp)"
trace="$(mktemp)"
mkdir -p "$fence_home/.config" "$fence_home/.cache" "$fence_home/.local/share"
if [[ -n "$skills_root" ]]; then
  mkdir -p "$fence_home/.agents"
  ln -s "$skills_root" "$fence_home/.agents/skills"
fi

# --- Optional structured findings (CODEX_REVIEW_SCHEMA=1) ---------------------
# A FLEXIBLE schema (optional evidence, free-text notes) so codex can almost always
# conform (a live probe confirmed --output-schema CONSTRAINS the output rather than
# failing); a raw-text retry covers the rare validation/run failure. Default OFF.
if (( profile_on )); then
  posture_flags=("${AW_PROFILE_FLAGS[@]}")
else
  posture_flags=(--sandbox read-only)
fi
codex_flags=(codex exec
  --ignore-user-config
  "${posture_flags[@]}"
  -c approval_policy="never"
  -c model_reasoning_effort="$CODEX_EFFORT"
  -c hide_agent_reasoning=true
  -c model_reasoning_summary=none
  "${tier_flags[@]+"${tier_flags[@]}"}"
  --color never
  -o "$out"
  --json
  -m "$CODEX_MODEL")
if [[ "${CODEX_REVIEW_SCHEMA:-}" == "1" ]]; then
  schema_file="$(mktemp)"
  cat >"$schema_file" <<'SCHEMA'
{
  "type": "object",
  "additionalProperties": false,
  "required": ["findings", "verdict"],
  "properties": {
    "findings": {
      "type": "array",
      "items": {
        "type": "object",
        "additionalProperties": false,
        "required": ["severity", "location", "issue", "suggested_change"],
        "properties": {
          "severity": { "type": "string", "enum": ["blocker", "major", "minor", "nit"] },
          "location": { "type": "string" },
          "issue": { "type": "string" },
          "suggested_change": { "type": "string" },
          "evidence": { "type": "string" }
        }
      }
    },
    "verdict": { "type": "string", "enum": ["ship", "revise", "rethink"] },
    "notes": { "type": "string" }
  }
}
SCHEMA
  codex_flags+=(--output-schema "$schema_file")
fi

fence_env=(env
  HOME="$fence_home"
  XDG_CONFIG_HOME="$fence_home/.config"
  XDG_CACHE_HOME="$fence_home/.cache"
  XDG_DATA_HOME="$fence_home/.local/share"
  CODEX_HOME="$real_codex_home")

# --- Hard wall-clock cap via timeout(1) (gtimeout on macOS) -------------------
# $timeout_bin was resolved ONCE (absolute path, type -P) at the banner emit above and is
# guaranteed non-empty there (the fail-closed preflight) — the run reuses the exact binary the
# banner reported.

# Run codex with the current ${codex_cmd[@]}; capture rc, stream → $trace. Each attempt's own trace is scanned
# for the loud failure (spec jev-every-run) before a retry and before any output: a match exits 72, no receipt.
invoke_codex() {
  set +e
  printf '%s' "$prompt" \
    | "${fence_env[@]}" "$timeout_bin" --kill-after=15s "$CODEX_HARD_TIMEOUT" "${codex_cmd[@]}" >"$trace" 2>&1
  rc=$?
  set -e
  report_codex_model codex-review "$CODEX_MODEL" "$trace" || true
  if (( profile_on )) && aw_profile_scan "$trace"; then
    aw_profile_refusal_report
    exit 72
  fi
}

codex_cmd=("${codex_flags[@]}" -)
review_started_at="$(date +%s)"
invoke_codex

# Raw-text fallback: if the structured-findings run failed (neither the cap nor a forced kill), retry
# once WITHOUT the schema rather than lose the review — loud, never silent. The verdict parse
# tracks the run that actually SUCCEEDED: a fallback run emits the TEXT verdict line, so parsing
# it in schema mode would read every fallback as verdict-less (a guaranteed D4 failure).
verdict_parse_mode="text"
if [[ -n "$schema_file" ]]; then verdict_parse_mode="schema"; fi
if [[ -n "$schema_file" && $rc -ne 0 && $rc -ne 124 && $rc -ne 137 ]]; then
  echo "warning: the --output-schema run failed (exit $rc) — retrying once without the schema constraint." >&2
  codex_cmd=()
  for _f in "${codex_flags[@]}"; do
    [[ "$_f" == "--output-schema" || "$_f" == "$schema_file" ]] && continue
    codex_cmd+=("$_f")
  done
  codex_cmd+=(-)
  verdict_parse_mode="text"
  invoke_codex
fi

if [[ $rc -eq $CODEX_CAP_EXIT ]]; then
  echo "error: codex review exceeded the hard cap CODEX_HARD_TIMEOUT=${CODEX_HARD_TIMEOUT}s and was terminated (exit $CODEX_CAP_EXIT)." >&2
  echo "       Raise CODEX_HARD_TIMEOUT for a known-healthy slow review, or narrow the focus, then retry." >&2
  exit $rc
fi
if [[ $rc -eq $CODEX_FORCED_KILL_EXIT ]]; then
  echo "error: codex review was killed by force (exit $CODEX_FORCED_KILL_EXIT): by the time cap, where the run had one, or by the system," >&2
  echo "       for example for lack of memory. The exit code does not tell which." >&2
  exit $rc
fi
if [[ $rc -ne 0 ]]; then
  echo "error: codex review failed (exit $rc). Last lines of the run trace:" >&2
  tail -n 40 "$trace" >&2
  exit $rc
fi

# Surface the session id (stderr only — a review session is one-shot; never write
# the shared .codex-last-session sidecar, which is codex-exec's resume target).
session_id="$(grep -m1 '"type":"thread.started"' "$trace" 2>/dev/null \
  | grep -o '"thread_id":"[^"]*"' | cut -d'"' -f4 || true)"
if [[ -n "$session_id" ]]; then
  echo "session: $session_id" >&2
fi

if [[ -f "$out" && -s "$out" ]]; then
  cat "$out"
else
  echo "warning: codex produced no final-message file — printing the run-trace tail instead." >&2
  tail -n 40 "$trace"
fi

# --- Review receipt (AD-038): parse the verdict, append one receipt line ------
# Text mode parses the mandated literal 'Verdict: <ship|revise|rethink>' line; CODEX_REVIEW_SCHEMA=1
# reads the schema's "verdict" field instead. D4 (wrapper honesty): NO recognized verdict —
# empty/missing final message included — is a FAILED review: non-zero exit, NO receipt; a failed
# review to RE-RUN, never a fatal session error (documented in --help).
verdict=""
if [[ -f "$out" && -s "$out" ]]; then
  if [[ "$verdict_parse_mode" == "schema" ]]; then
    # STRUCTURAL parse: the TOP-LEVEL `verdict` inside the closed enum AND `findings` an array whose
    # every item carries a severity inside the closed enum, read ONCE — a legal multiline layout
    # parses, a decoy "verdict" inside a findings string never substitutes, malformed / out-of-enum /
    # uncountable stays empty (the D4 failed-run arm): a payload the wrapper cannot count is never
    # receipted as "0 blocking". Node >=22.21 is a family floor, so the one-liner adds no dependency.
    schema_parse="$(node -e 'try{const v=JSON.parse(require("node:fs").readFileSync(process.argv[1],"utf8"));const sev=["blocker","major","minor","nit"];if(["ship","revise","rethink"].includes(v.verdict)&&Array.isArray(v.findings)&&v.findings.every((f)=>f!==null&&typeof f==="object"&&sev.includes(f.severity)))process.stdout.write(v.verdict+"\t"+v.findings.filter((f)=>f.severity==="blocker"||f.severity==="major").length);}catch{}' "$out" 2>/dev/null || true)"
    verdict="${schema_parse%%$'\t'*}"
    blocking_count="${schema_parse#*$'\t'}"
  else
    verdict="$(sed -nE 's/^Verdict: (ship|revise|rethink)[[:space:]]*$/\1/p' "$out" | tail -n1)"
    blocking_count="$(awk '/^\[(blocker|major)\]([[:space:]]|$)/{n++} END{print n+0}' "$out")"
  fi
fi
if [[ -z "$verdict" ]]; then
  echo "error: the review produced no recognized 'Verdict: <ship|revise|rethink>' line (empty or" >&2
  echo "       verdict-less final message; in schema mode also a findings array the wrapper cannot" >&2
  echo "       count) — a FAILED review; NO receipt was written. Re-run the review; if it recurs," >&2
  echo "       inspect the captured output for what the model produced." >&2
  exit 4
fi
review_duration_s=$(( $(date +%s) - review_started_at ))
# codex is grounded by construction (AGENTS.md auto-merge + the precomputed change set): grounded
# true, factsHash null (native grounding — no separate facts payload exists). Every codex run is a
# full fresh run (one-shot, no resume) → fresh:true. $REVIEW_PROBE marks a guards-relaxed run.
write_review_receipt "$REVIEW_ARTIFACT" true "$REVIEW_FINGERPRINT" "$verdict" true "" "$REVIEW_PROBE" "" "$out" "$REVIEW_ARTIFACT_PATH" "$review_duration_s" "$blocking_count"
echo "review duration: ${review_duration_s}s" >&2
