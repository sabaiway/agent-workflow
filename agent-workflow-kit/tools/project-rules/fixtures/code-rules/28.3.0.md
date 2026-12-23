---
type: rules
lastUpdated: 2026-12-10
scope: permanent
staleAfter: never
owner: kit
maxLines: 90
---

# Code rules

The kit block of AGENTS.md is the kit's and is rewritten on every upgrade; it and docs/ai/rules/effective/ govern over any copy of kit text elsewhere in this project's files; text of your own goes outside the block, and a change to a kit rule goes in its theme's file under docs/ai/rules/local/.

A rule of this theme holds in every language. A language's own rules live in its kit theme; a language with no kit theme gets a headed section of its own in the project's docs/ai/rules/local/code-rules.md.

## Names

- A name is made of full words: no abbreviation and no one-letter name.
- A function's name starts with a verb.
- Only a collection (a list, a set, a map or a record of entries) carries a plural name.
- A name says unambiguously what it holds, so a bare word that fits many things, such as `data`, `result` or `value`, is not a name.

## Functions

- One function does one thing.
- An early return replaces an `else`: no `else` follows a `return`.
- An `else` that holds only an `if` is written as an `else if`.
- No conditional expression is nested inside another.
- Blocks nest at most two deep, and the second level only where nothing else works.

## Effects and state

- A pure function changes neither its arguments nor outer state; side effects (files, network, logs, the clock) stay at named edges whose contract names the effect.
- Only the entry files read the environment.
- No module holds mutable state at its top level.

## Data and types

- External data (a file, a request, a message) is checked once, where it enters, and is typed from then on.
- Nothing goes round the type checker: no escape it cannot verify, such as an anything-type, an unchecked cast or a claim that a value is not null.
- Every variant is handled.
- Variants are one union tagged by a discriminant field, never a set of optional fields and flags.

## Errors and async

- No error is swallowed.
- An error names what failed and on which input.
- No asynchronous result is left unhandled: it is awaited, returned, handled, or released on purpose.

## Modules

- No import cycle, and no file imports itself.
- No checker is silenced inline: no directive turns a check off for a line or a file, the type checker's suppression comments included.
- A file holds one concern: a file grown past one is split along its own seams, its tests moving with it; a size check's alarm asks whether these rules were kept, never for a split by the number, and a file kept past a limit is a recorded exception with its reason.

## Literals and comments

- No magic literal: a string or number constant gets a named constant at module level.
- No duplicated logic: the moment a second place needs the same helper, constant, fixture or block, it has one definition every user takes, through an import where the language has one.
- A comment stands only where the code cannot carry the fact (a non-obvious invariant, a fail-closed reason, a subtle edge); the code is made self-explaining first, and no comment restates it; an explanation lives in the spec, the decision record or the changelog, and the code carries at most a one-line pointer to it.

## Tests

- Cases of one kind are one table.
- A test reaches no network beyond loopback and depends on no clock, and no case waits real time where an injected outcome serves.
- A fixture several cases share is built once, and each case takes a copy of it where the copy is equivalent.
- A test checks only this project's code: a tool, a library, the runtime itself and the text of a configuration file are never tested, and the words of a doc or help text are pinned only where a contract or a consumer of the text depends on them.
- A case asserts an outcome: running a line is no check, and a check another case already makes is a duplicate.
- One case per break that no other case catches: a pure function is tested by a direct call, and a child process only for an entry file's wiring, one run per exit class and stream the entry maps, one of them passing an argument whose loss changes its outcome.
- A break is caught in this order: by an existing case that already catches it, unchanged; else by a tightened case or a new row of the table that owns the behaviour; by a new case only where none does.
