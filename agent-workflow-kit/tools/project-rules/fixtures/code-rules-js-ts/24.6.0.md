---
type: rules
lastUpdated: 2026-12-01
scope: permanent
staleAfter: never
owner: kit
maxLines: 60
---

# Code rules: JS and TS

The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.

These rules hold for files ending `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts`, `.mts`, `.cts` and `.tsx`. The core code rules hold for these files too and are not restated here.

A rule that ends with checker ids is checked where the kit's lint check runs, for the files its layer covers: a TS id on TS files, a typed id on the files the project's tsconfig includes. Every other rule here, and every core or layout rule the ids below do not name, is judged at review.

For JS and TS files these ids check the core and layout rules this theme does not restate, each named against its rule: no `else` after a `return` `no-else-return`; an `else` holding only an `if` `no-lonely-if`; no nested conditional `no-nested-ternary`; blocks at most two deep `max-depth`; only entry files read the environment `agent-workflow/env-in-entry-files`; nothing goes round the type checker `@typescript-eslint/no-explicit-any`, `@typescript-eslint/consistent-type-assertions`, `@typescript-eslint/no-non-null-assertion`; every variant handled `@typescript-eslint/switch-exhaustiveness-check`; no unhandled asynchronous result `@typescript-eslint/no-floating-promises`; no import cycle and no self-import `import-x/no-cycle`, `import-x/no-self-import`; no inline silencing `@typescript-eslint/ban-ts-comment` and the option `linterOptions.noInlineConfig` (an option, not a rule id); imports go through the index `agent-workflow/import-through-index`.

A local rule that replaces a rule here replaces its ids with it, and records each replaced id's exception, with a reason naming the local rule, in the project's kit lint settings file (spec kit-lint, part settings); so does a local rule of the core theme that replaces a core or layout rule the ids unit names, for those ids, since the merge is per theme and a rule in the core's local file cannot change the ids unit here.

The guarantee, its condition and its two limits: where the kit's commit guard is armed, the kit's lint gate never lets a commit raise a file's count of violations of one check, only the kit's suppress step does, and the diff review reads the suppressions file's change; within one change a fix can offset a new violation of the same check in the same file, which the diff review reads for; where the guard is not armed the gate runs whenever the gate matrix runs and refuses no commit; in a hidden deployment the suppressions file is not tracked, so no review sees a grown count; and a commit from a host without the kit can raise a count that turns the next commit on a host with the kit red on code it did not write (spec kit-lint-adopt).

The project's inline directive comments hold nothing in the kit's lint check: a violation one hides there is counted like any other.

Where the kit's lint gate is declared, a fix of old code runs the kit's prune step in the same change, never in a linked work tree whose suppressions file is tracked: the gate stops on a suppression that no longer occurs, and the prune is the one step that writes it away (the gates mode names its command).

Where the kit's lint check and the project's own lint ask for things that conflict, so that a change meeting one breaks the other, the conflict is brought to the user, who decides; the agent never picks one.

## JS and TS files

- Only `const`: `prefer-const`, `no-var`, `agent-workflow/no-let`.
- No class, unless a platform or library API requires one; behaviour lives in pure functions, closures and modules: `agent-workflow/no-class`.
- Arrow functions; `function` only for a generator, an overload set or a bound `this`: `agent-workflow/arrow-functions`.
- At most two parameters; more go as one object: `max-params`.
- Named exports only, unless a loader requires a default export: `agent-workflow/no-default-export`.
- Only `Error`s are thrown: `no-throw-literal`, `@typescript-eslint/only-throw-error`.
- No empty block, a `catch` block included: `no-empty`.
- A name is declared before its use: `no-use-before-define`, `@typescript-eslint/no-use-before-define`.
- camelCase bindings, PascalCase types and components, and UPPER_CASE only for a module-level literal constant: `agent-workflow/names-case`, `@typescript-eslint/naming-convention`.
- `undefined` stands for empty; `null` only where a contract or a platform API carries it.

## TS files only

- `type`, not `interface`, unless the declaration augments a library's own: `@typescript-eslint/consistent-type-definitions`.
- `unknown`, narrowed by a guard, only at the boundary.
