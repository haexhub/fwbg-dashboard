---
id: graphify-context-map
kind: constitution_fragment
atom_source: graphify-context-map
tags: [graphify, context, tokens, retrieval]
---
# Capability: graphify context maps

**Status**: Opt-in through molecule `com.github.haexmas.atoms.graphify-first-authoring`.
**Applies to**: agents working in a project with a usable `graphify-out/graph.json`.

## Purpose

Use a bounded, task-specific context map before reading broad portions of a
repository. A context map is a compact list of the files, symbols, and
relationships most relevant to one intent. It is a navigation aid, not a
replacement for reading the source of a selected artifact.

This capability complements the graphify-first authoring rule. It does not
replace the required graph consultation, and it must not cause a full graph or
full repository dump to be copied into the agent context.

## Context-map operation

The graph holds named code artifacts and the relations between them. It
answers **structural questions** and does not answer **literal questions**.

For a structural question, the agent SHOULD run this operation first,
before a raw `grep`/`rg` search or broad file reads:

- where a symbol is defined, used or called from;
- how two parts of the code relate, or what a change to one of them reaches;
- which existing artifact might already serve a purpose (the question the
  graphify-first authoring rule asks);
- how a symptom traces back through calls to its source.

This includes exploratory lookups incidental to a larger task, not only
questions phrased as the task itself.

For a literal question, the agent SHOULD search the text directly (`rg`, or
`ast-grep` for a syntax pattern) and skip the graph:

- an exact string, an error message, a log line;
- a configuration key, an environment variable, a file name;
- documentation, comments, specifications and other prose;
- anything asked in words that name no code artifact.

A question that mixes both ("where are skills and MCP servers loaded?") is
structural once it names the artifact: find the name by searching the text,
then ask the graph about that name.

Perform this operation:

1. State the concrete intent as a question, for example
   `where is the install transaction assembled and what calls it?`.
2. Choose a small token budget appropriate to the task. Start around 800–1500
   tokens and increase it only when the returned relationships are insufficient.
3. Run the plain CLI query with an explicit budget:

   ```text
   graphify query "<intent>" --budget <N>
   ```

   Use `--dfs` for a narrow dependency path and `graphify path` or
   `graphify explain` when the map needs one specific relationship or symbol.
4. Treat the result as a map. Extract the cited source locations, symbols, and
   relationships; then read only the smallest source slices needed to answer
   the task.
5. If the result is truncated or ambiguous, narrow the question or make one
   additional focused query. Do not compensate by dumping the repository.
6. If the result is unrelated to the intent, do not rephrase it again and
   again: after one narrower query, search the text and say that the graph did
   not answer.

The resulting map SHOULD preserve, when available:

- the task intent and token budget;
- selected files and symbols;
- the relevant edge or call relationship;
- source locations for every claim; and
- an explicit truncation or failed-consultation note.

A structural question needs no graph query for a
local one-file edit at a symbol whose location the agent already has from
earlier in the same task. Any other structural exploration — including a first
look for a symbol or "where is X defined" — should default to graphify before
a raw grep. For authoring a new named artifact, the
graphify-first authoring rule still applies even when a context map would be
unnecessary.
