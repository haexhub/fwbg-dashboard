---
id: review-findings-ledger
kind: constitution_fragment
atom_source: atoms.review-discipline
modality: MUST
tags: [review, iteration]
---
A review can be run again on the same branch or pull request, and a finding the author fixed or the operator rejected **MUST NOT** come back. Every review therefore goes through the findings ledger, run as `python3 .review-state/review_state.py <command>` (the delivered file is not executable), which keeps the findings of one branch across runs, in the Git directory and never in the working tree or in a commit.

1. Before reviewing, pass the state of the linked review threads to `threads` (a thread the author resolved closes its finding), run `reconcile` (findings whose code is gone are marked fixed) and read `prior`: findings still open, findings fixed, findings the operator rejected with their reason, and the commit last reviewed. Do not re-raise a fixed or rejected finding, and do not reword an open one: when a new problem is the same as a listed finding whose code was only moved or edited, pass that finding's id as `matches`.
2. Review as usual, then hand every finding to `record --reviewed <sha>` as JSON, each with the verbatim source lines it concerns as `anchor` (no diff markers). The ledger decides what is new, what is still open, what is a regression (a fixed finding that fires again) and what is suppressed (rejected); report from its answer, not from your own list. Lead with the new findings and the regressions, list the still open ones in one line each without repeating their text, and give only a count for what was fixed or suppressed.
3. A finding is rejected only by a person: the operator or the author, with a reason through `reject`, or by resolving its thread. The reviewer **MUST NOT** reject a finding on its own, mark one fixed without the code showing it, or edit the ledger file by hand. When the author says a finding is fixed, run `reconcile` and look at the code; when it is not fixed, say so and keep it open.
4. A rejection holds for the code it was made for. When the rejected code is changed, the same problem there is a new finding, unless the reviewer links it with `matches`.

The ledger belongs to one clone: it is not shared between machines, and a branch that is deleted and recreated under the same name starts from the old ledger until `forget` clears it.
