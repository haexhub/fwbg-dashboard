---
id: review-comment-answer-first
kind: constitution_fragment
atom_source: atoms.review-comment-labels
modality: MUST
tags: [review, delivery]
---
A review comment **MUST** put its conclusion in the first line, readable on its own, and keep any support below it. A point that can be said in a line stays a line: no collapsible, no rationale written only to fill a layer. Only a finding that carries real evidence (a reproduction, the mechanics, alternatives that were weighed) puts that evidence in one collapsible `<details>` under the first line, with a cost hint in its `<summary>` ("repro and fix"), a blank line after `</summary>` and blank lines around the block so the inner Markdown renders. Collapsibles show depth, never a list: a short finding is never collapsed, and a collapsible never holds a list of findings. The first line is never inside a `<details>`, and nesting goes at most two levels deep.
