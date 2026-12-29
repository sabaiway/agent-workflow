readonly MODEL_REPORT_VALUE_LIMIT=200
readonly MODEL_REPORT_CUT_MARK=...
readonly MODEL_REPORT_BYTE_MARK='?'
readonly MODEL_REPORT_NUL_STAND_IN='\002'

# Runs under LC_ALL=C: a length counts bytes and the printable range is ASCII alone.
print_report_value() {
  local shown_value="${1:0:MODEL_REPORT_VALUE_LIMIT}" cut_mark=""
  if (( ${#1} > MODEL_REPORT_VALUE_LIMIT )); then cut_mark="$MODEL_REPORT_CUT_MARK"; fi
  printf '%s%s' "${shown_value//[^ -~]/$MODEL_REPORT_BYTE_MARK}" "$cut_mark"
}

# bash drops a NUL byte, which has to count toward the length and to be told from a printable one, so it becomes
# another control byte first. A DEL byte, which JSON lets stand raw in a string, becomes its printed mark, so an id
# may hold it.
list_reroute_messages() {
  tr '\000\177' "$MODEL_REPORT_NUL_STAND_IN$MODEL_REPORT_BYTE_MARK" <"$1" | sed -nE '
    /^\{"type":"item\.completed","item":\{("id":"([^"\\[:cntrl:]]|\\[^[:cntrl:]])*",)?"type":"error","message":"(model rerouted: )/{
      s//\3/
      s/^(([^"\\]|\\.)*)".*/\1/
      p
    }'
}

print_model_report() {
  local stream="$3" opening messages message
  opening="agent model report: $1, asked for $(print_report_value "$2");"
  if [[ ! -f "$stream" ]] || ! messages="$(list_reroute_messages "$stream" 2>/dev/null)"; then
    printf "%s the run's stream could not be read\n" "$opening"
    return
  fi
  if [[ -z "$messages" ]]; then
    printf '%s the CLI reports no model it ran on, and no change of model\n' "$opening"
    return
  fi
  printf '%s\n' "$messages" | while IFS= read -r message; do
    printf '%s the CLI reports a change of model: %s\n' "$opening" "$(print_report_value "$message")"
  done
}

# Contract: docs/ai/specs/bridges/bridge-model-report.md. A write to a pipe whose reader has gone ends the
# shell that makes it, so that shell is a subshell.
report_codex_model() {
  (
    export LC_ALL=C
    set -o pipefail
    print_model_report "$@"
  ) >&2 || true
}
