---
type: rules
lastUpdated: 2026-12-29
scope: permanent
staleAfter: never
owner: kit
maxLines: 102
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
- A case starts from the wrong code it must catch: each new or changed assertion has the nearest wrong code, an input on which right and wrong code differ, and the whole expected value, compared by equality; a pattern or a membership check stands only for a part the scenario leaves free; and the row or case name says which wrong code it catches.
- An expected value does not change when that fault is introduced: what the checked module's contract states is written out in the tests, once for that module's tests, never imported from or returned by that module, while a value independent of the fault is taken from its one definition, as an input is.
- Each kind of test shows its own proof: a test of new behaviour fails for the reason its scenario, acceptance bullet or finding states, and before the code exists a red on the absence of a name the plan adds, imported inside the test, is accepted as "the code is not there yet", beside the separating input and the assertion that rejects the wrong outcome, never in their place; a characterization pin passes and names the unintended change it catches; a rewrite that keeps the checked contract passes and shows the account the next rule asks; a scenario an existing case already catches adds only its marker to that case's file, naming the passing case and the assertion that catch its break.
- Before a test is changed or deleted, every old assertion it touches, counted from the base of the change, those in called helpers and every table row included, stands in the session record with its input beside the quoted assertion that now catches the same break and that this input reaches, or beside the approved contract change that retires it; "covered by" is no answer.

## Before the work is handed on

Whoever changes a source, test or shipped text file, by laying down a given text too, goes through its finished change once, as a step of its own, within the files given to it and against their state when the work started, new, deleted and restored files included, to find what breaks it, and fixes that before handing it on:

- Each new function, constant, literal, fixture and case: search, in the change itself first and then in the project, by its literal, its call and the words of its purpose, each that it has; only a case's name, an empty value, 0 and 1 need no search. A literal the rules want named gets its name; a second place that keeps the same contract takes the one definition, except a value the Tests section has a test write out.
- Each new or changed assertion: take away what it guards (the value absent, null or empty, the line or the field gone, the error of another kind, a search that answers "not found") and name the assertion that then fails. Where none does, follow the Tests section.
- Each contract sentence, scenario or acceptance line the work covers, each promise that something stays as it was and, in a fix of a review finding, the whole rule or promise it restores with the settled findings on that text: name an input or a state that breaks it, each kind of input the sentence names in turn, and follow it through the code or the text to the outcome; in a test, to the assertion that fails.
- Each name, path or text removed or reworded: search by the old wording; every reader the change makes wrong is fixed.
- Each first-level file: read it whole against the project's rules; a dependent file, or in a fix of a review finding a file already read whole, only where it changed.

A break counts only with the rule or contract sentence it breaks, or with the input and the wrong outcome; a wish for something better is none, and finding none is a normal end. A fix touches only the break and leaves what is right as it is; the suites named for the work run again after it, and the work is handed on. A break whose fix lies outside the files or the role given, or in an exact text someone else gave, is named with its place, the rule or sentence it breaks or the input and the wrong outcome, and why it was left. No list of what was checked is written.
