AGY_CATALOG_TIMEOUT=30s
AGY_CATALOG_KILL_GRACE=5s
readonly AGY_CATALOG_TIMEOUT AGY_CATALOG_KILL_GRACE
readonly AGY_PROBE_CAPTURE_EXIT=125
readonly AGY_UNOFFERED_MODEL_EXIT=2
readonly AGY_PROMPT_CEILING_EXIT=2
readonly AGY_CATALOG_SEPARATOR=$'\t'
readonly AGY_CATALOG_LINE_END=$'\r'
# The whitespace in the manifest's posture validator, matched as UTF-8 under LC_ALL=C.
readonly AGY_WHITESPACE_PATTERN=$'[[:space:]]|\xc2\xa0|\xe1\x9a\x80|\xe2\x80[\x80-\x8a\xa8\xa9\xaf]|\xe2\x81\x9f|\xe3\x80\x80|\xef\xbb\xbf'

# Runs in a command substitution, so descriptors 7 and 8 of the caller stay as they were.
# Unlink before agy can leave a descendant holding the file open.
print_agy_probe() {
  local timeout_binary="$1" probe_argument="$2" probe_file probe_status=0
  local probe_command=(agy "$probe_argument")
  probe_file="$(command mktemp 2>/dev/null)" || return "$AGY_PROBE_CAPTURE_EXIT"
  if ! {
    exec 7>"$probe_file" 8<"$probe_file"
  } 2>/dev/null; then
    command rm -f -- "$probe_file" 2>/dev/null
    return "$AGY_PROBE_CAPTURE_EXIT"
  fi
  command rm -f -- "$probe_file" 7>&- 8<&- 2>/dev/null || return "$AGY_PROBE_CAPTURE_EXIT"
  if [[ -n "$timeout_binary" ]]; then
    probe_command=("$timeout_binary" --kill-after="$AGY_CATALOG_KILL_GRACE" "$AGY_CATALOG_TIMEOUT" "${probe_command[@]}")
  fi
  if [[ "$probe_argument" == --help ]]; then
    command "${probe_command[@]}" </dev/null >&7 2>&1 7>&- 8<&- || probe_status=$?
  else
    command "${probe_command[@]}" </dev/null >&7 7>&- 8<&- 2>/dev/null || probe_status=$?
  fi
  (( probe_status == 0 )) || return "$probe_status"
  command cat <&8 7>&- 8<&- 2>/dev/null || return "$AGY_PROBE_CAPTURE_EXIT"
}

# The caller supplies a local probe_output.
capture_agy_probe() {
  probe_output="$(print_agy_probe "$1" "$2")"
}

# Sets AGY_MAX_PROMPT_BYTES. Call it directly: in a command substitution the value would be lost.
resolve_agy_prompt_ceiling() {
  local ceiling="$1" hard_maximum="$2"
  if [[ ! "$ceiling" =~ ^[0-9]+$ ]]; then
    echo "error: AGY_MAX_PROMPT_BYTES='$ceiling' is not a non-negative integer." >&2
    exit "$AGY_PROMPT_CEILING_EXIT"
  fi
  ceiling="${ceiling#"${ceiling%%[!0]*}"}"
  ceiling="${ceiling:-0}"
  if ! aw_int_in_range "$ceiling" 0 "$hard_maximum"; then
    echo "error: AGY_MAX_PROMPT_BYTES=${ceiling} is over the ${hard_maximum} bytes this wrapper allows." >&2
    echo "       The prompt is passed as ONE -p argv, and past Linux's limit for one argument, just above that number, the run" >&2
    echo "       only fails with the cryptic 'Argument list too long'." >&2
    exit "$AGY_PROMPT_CEILING_EXIT"
  fi
  AGY_MAX_PROMPT_BYTES="$ceiling"
}

# A glob, not a regex variable: bash 3.2 may drop a raw \x01 from a regex, and the class then matches a hyphen.
has_agy_control_byte() {
  local LC_ALL=C
  [[ "$1" == *[$'\x01'-$'\x1f'$'\x7f']* ]]
}

aw_agy_remedy() {
  if [[ -z "$1" ]]; then
    echo "       remedy: unset AGY_MODEL in the environment (the host posture then decides)." >&2
    return 0
  fi
  echo "       remedy: set this line in $(aw_settings_file):" >&2
  echo "         AGY_MODEL=$1" >&2
  echo "       and unset AGY_MODEL in the environment." >&2
}

aw_agy_shown_model() {
  if [[ -z "$AGY_MODEL" ]]; then
    printf '%s' "AGY_MODEL= (explicitly empty)"
    return 0
  fi
  if has_agy_control_byte "$AGY_MODEL"; then
    printf '%s' "AGY_MODEL (a value carrying a control byte)"
    return 0
  fi
  printf '%s' "AGY_MODEL='$AGY_MODEL'"
}

warn_unreadable_agy_catalog() {
  local probe_status="$1" reason
  if (( probe_status != 0 )); then
    reason="the 'agy models' probe failed (exit $probe_status)"
  else
    reason="it offers no model"
  fi
  echo "warning: the agy model catalog is unreadable ($reason) — the run proceeds unchecked; agy itself refuses a model it does not serve." >&2
}

refuse_unoffered_agy_model() {
  local offered="$1" remedy="$2"
  echo "error: $(aw_agy_shown_model) ($AGY_MODEL_SOURCE) is not a model the installed agy offers — refusing before any run is spent." >&2
  echo "       offered: $offered" >&2
  aw_agy_remedy "$remedy"
  echo "       To choose another offered model: /agent-workflow-kit bridge-settings" >&2
  exit "$AGY_UNOFFERED_MODEL_EXIT"
}

aw_agy_catalog_check() {
  local timeout_binary="$1" default_model="$2" LC_ALL=C
  local probe_output="" catalog_line identifier display_name remedy="" offered=""
  local posture_edge_pattern="^(${AGY_WHITESPACE_PATTERN})|(${AGY_WHITESPACE_PATTERN})$"
  capture_agy_probe "$timeout_binary" models || {
    warn_unreadable_agy_catalog "$?"
    return 0
  }
  while IFS= read -r catalog_line; do
    catalog_line="${catalog_line%"$AGY_CATALOG_LINE_END"}"
    [[ "$catalog_line" == *"$AGY_CATALOG_SEPARATOR"* ]] || continue
    identifier="${catalog_line%%"$AGY_CATALOG_SEPARATOR"*}"
    display_name="${catalog_line#*"$AGY_CATALOG_SEPARATOR"}"
    [[ -n "$identifier" && -n "$display_name" ]] || continue
    if has_agy_control_byte "$identifier$display_name"; then continue; fi
    if [[ "$AGY_MODEL" == "$identifier" ||
      ( "$AGY_MODEL_SOURCE" != default && "$AGY_MODEL" == "$display_name" ) ]]; then
      return 0
    fi
    offered+="${offered:+, }$identifier ($display_name)"
    if [[ "$identifier" == "$default_model" ]]; then
      remedy="$default_model"
    elif [[ -z "$remedy" && ! "$identifier" =~ $posture_edge_pattern ]]; then
      remedy="$identifier"
    fi
  done <<<"$probe_output"
  if [[ -z "$offered" ]]; then
    warn_unreadable_agy_catalog 0
    return 0
  fi
  refuse_unoffered_agy_model "$offered" "$remedy"
}
