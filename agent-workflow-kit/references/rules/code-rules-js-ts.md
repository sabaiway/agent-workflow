---
type: rules
lastUpdated: 2026-12-04
scope: permanent
staleAfter: never
owner: kit
maxLines: 60
---

# Code rules: JS and TS

The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.

These rules hold for files ending `.js`, `.mjs`, `.cjs`, `.jsx`, `.ts`, `.mts`, `.cts` and `.tsx`. The core code rules hold for these files too and are not restated here.

A rule that ends with checker ids is checked where the kit's lint check runs, for the files its layer covers (a TS id on TS files, a typed id on the files the project's tsconfig includes), as far as its checker sees. A green check is no proof that a rule is kept: review judges every rule here, and every core and layout rule, whole, with ids or without.

For JS and TS files these ids check the core and layout rules this theme does not restate, each named against its rule: no `else` after a `return` `no-else-return`; an `else` holding only an `if` `no-lonely-if`; no nested conditional `no-nested-ternary`; blocks at most two deep `max-depth`; only entry files read the environment `agent-workflow/env-in-entry-files`; nothing goes round the type checker `@typescript-eslint/no-explicit-any`, `@typescript-eslint/consistent-type-assertions`, `@typescript-eslint/no-non-null-assertion`; every variant handled `@typescript-eslint/switch-exhaustiveness-check`; no unhandled asynchronous result `@typescript-eslint/no-floating-promises`; no import cycle and no self-import `import-x/no-cycle`, `import-x/no-self-import`, where in a cycle an `import type` statement, `import type x = require()` among them, and an `import()` in a type position are no edge, and every other import, re-export, `require()` or `import()` call is one, an `export type … from` and a mixed import of types and values included; the check does not see a cycle through an import whose path is not a plain string or that it cannot resolve, one holding an import whose every name is marked `type`, one holding two or more edges that are each a `require()`, an `import = require` or a type re-export, nor one holding a JS file's `require()` of a TS file, and review judges those; a self-import is refused, a type-only one included, and the check does not see one written as an `import()` in a type position, one whose path is not a plain string and one it cannot resolve, and review judges those; no inline silencing `@typescript-eslint/ban-ts-comment` and the option `linterOptions.noInlineConfig` (an option, not a rule id); imports go through the index `agent-workflow/import-through-index`.

A local rule that replaces a rule here replaces its ids with it and records, for each replaced id, the least exception that lets the local rule pass, in the settings file docs/ai/kit-lint.json, as an entry of `exceptions` with `id`, `setting`, a `reason` naming the local rule and, where the local rule holds for some files only, `files` naming them, or, where the settings file says `"schema": 2`, as one it creates does, `fileKind` (`js` or `ts`) where it holds for one kind of file: the setting `off`, or, where the check has options that check the local rule, `error` followed by all of them, since they replace the kit's whole, with what that reports beyond the kit's form fixed in the same change, since a setting moves no recorded state; where the file's `options` key can say what the local rule allows, and no more, the change is made there and no exception is written. So does a local rule of the core theme that replaces a core or layout rule the ids unit names, for those ids, since the merge is per theme and a rule in the core's local file cannot change the ids unit here.

The guarantee, its condition and its two limits: where the kit's commit guard is armed, the kit's lint gate never lets a commit raise a file's count of violations of one check, only the kit's suppress step does, and the diff review reads the suppressions file's change; within one change a fix can offset a new violation of the same check in the same file, which the diff review reads for; where the guard is not armed the gate runs whenever the gate matrix runs and refuses no commit; in a hidden deployment the suppressions file is not tracked, so no review sees a grown count; and a commit from a host without the kit can raise a count that turns the next commit on a host with the kit red on code it did not write.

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
- camelCase bindings and PascalCase types, classes and components, a PascalCase name of a variable, a function or a class holding a lower-case letter; a constant always takes UPPER_CASE, and UPPER_CASE is only for a constant: a module-level `const` bound to one name whose whole value is written in place from literals, other UPPER_CASE names, spreads and arithmetic, bitwise, comparison, logical or conditional operators over them, `Object.freeze` around such a value or a part of it and, in TS files, `as const`, `<const>` and `satisfies`, which keep it one; a function, a class, any other call, a tagged template, JSX, `await`, `new`, a member read or any other name makes it no constant; in TS files a module-level `const` declared with no value, which only an ambient declaration can be in code the TS compiler accepts, takes camelCase, PascalCase or UPPER_CASE, since its value is written elsewhere and its name is taken at its word; a function takes a PascalCase name only when it is a component, where the framework's style names components so, and a file holds at most one component; a `const` holding neither a constant nor a function takes camelCase, or PascalCase where its value is no string, number, bigint or boolean literal, signed number or template with no expression; every other binding takes camelCase: `agent-workflow/names-case`, `@typescript-eslint/naming-convention`.
- `undefined` stands for empty; `null` only where a contract or a platform API carries it.

## TS files only

- `type`, not `interface`, unless the declaration augments a library's own: `@typescript-eslint/consistent-type-definitions`.
- `unknown`, narrowed by a guard, only at the boundary.
- An import whose every name is marked `type` is written as one `import type` statement: `@typescript-eslint/no-import-type-side-effects`.
