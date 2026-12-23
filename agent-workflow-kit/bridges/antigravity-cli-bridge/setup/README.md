# Setting up Antigravity CLI (`agy`) on a clean machine

This setup is **secret-free**. `agy` itself is **not** bundled — it requires a binary install and a
one-time interactive sign-in with your own subscription. Do this once per machine, then the skill
works in any project.

## 1. Install the binary

```bash
curl -fsSL https://antigravity.google/cli/install.sh | bash
export PATH="$HOME/.local/bin:$PATH"   # add to ~/.bashrc / ~/.zshrc to persist
agy --version                          # captured here from 1.6.2; reviews need 1.5.7 or newer
```

- The binary is **`agy`** (not `antigravity`); it installs to `~/.local/bin/agy`.
- Keep `$HOME/.local/bin` on `PATH` (the wrapper also prepends it defensively).
- **A review needs agy 1.5.7 or newer.** From that version strict permissions win over agy's automatic mode, which
  is what lets a review deny its model file edits, file reads and commands (measured on agy 1.6.2 with no allow rule in
  your own agy settings). An older install is updated with **`agy update`**. The docs in this skill were captured from **v1.6.2**.
- `agy-review` checks the install BEFORE spending a run: the version, the flags **`--output-format`**,
  **`--disable-slash-commands`** and **`--settings`** in `agy --help`, no relative or empty `PATH` entry at or before the
  one that holds `agy`, **Node ≥ 22.21** on `PATH` (the review parses agy's JSON envelope in node) and the skill's
  own `bin/agy-envelope.mjs`. Each refusal names what is missing and the recovery. `agy-run` needs none of these.

## 2. Sign in once (subscription only)

Run `agy` once interactively and complete the **OAuth** sign-in with a **Google AI Pro/Ultra**
account:

```bash
agy
```

This caches an OAuth token under `~/.gemini/antigravity-cli/` (`antigravity-oauth-token`). That token
is **personal** — never copy, commit, package, print, or share that directory or token. This skill
needs no API keys and must not be configured with API-key billing; the wrapper unsets every
`*_API_KEY` except the passed variables its service-facts.txt lists (which pass as given) so billing can never
silently fall back to pay-as-you-go.

## 3. Put the wrappers on `PATH` (`agy-run` + `agy-review`)

The skill ships **two** wrappers: `bin/agy.sh` (the `probe` role, exposed as `agy-run`) and
`bin/agy-review.sh` (the grounded `review` role, exposed as `agy-review`). Expose **both** on `PATH`
(idempotent; refuses to clobber a non-symlink). The kit's `setup-backends.mjs` does this automatically;
by hand:

```bash
mkdir -p "$HOME/.local/bin"
skill_dir="$HOME/.claude/skills/antigravity-cli-bridge"   # adjust if installed elsewhere
for pair in "agy-run:bin/agy.sh" "agy-review:bin/agy-review.sh"; do
  name="${pair%%:*}"; src="$skill_dir/${pair#*:}"
  dst="$HOME/.local/bin/$name"
  if [ -e "$dst" ] && [ ! -L "$dst" ]; then
    echo "STOP: $dst exists and is not a symlink"; exit 1
  fi
  chmod +x "$src"
  ln -sfn "$src" "$dst"
done
export PATH="$HOME/.local/bin:$PATH"
command -v agy-run agy-review
```

## 4. Smoke test

```bash
agy --version
echo "say OK" | agy-run -
```

Expected: a version prints (1.5.7 or newer for `agy-review`; `agy-run` checks no version), then a short reply containing `OK`. If `agy-run` reports
`'agy' not found`, fix your `PATH` (step 1). If it asks you to sign in, complete step 2. If
`agy-review` later refuses naming the version, a missing flag or Node, that is the check from step 1,
not a broken install — follow the recovery it prints.

## Notes

- `agy-run` is headless and text: `--output-format json` can ride passthrough
  (`-- --output-format json`) but that wrapper adds no parsing/validation. `agy-review` is the one
  that drives `--output-format json` first-class and reads the envelope (a successful run still
  prints text; when its single dispatch or FINAL fed turn exits non-zero it publishes that captured
  stdout unchanged, never an intermediate feed turn's).
- `AGY_MODEL` names a model by its id or display string, exactly as `agy models` prints it; `AGY_TIMEOUT` controls `--print-timeout`.
- Extra `agy` flags go after `--`, e.g. `agy-run @prompt.md -- --add-dir .`.
- Re-run interactive `agy` only when the OAuth token expires or the account changes.
