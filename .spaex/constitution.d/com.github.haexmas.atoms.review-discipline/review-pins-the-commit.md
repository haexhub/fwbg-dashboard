---
id: review-pins-the-commit
kind: constitution_fragment
atom_source: atoms.review-discipline
modality: MUST
tags: [review, iteration]
---
A review **MUST** be made against one named commit: the reviewer states its SHA, checks that the working tree is clean, and passes the SHA to `record --reviewed`. When the branch moved during the review, the findings are not recorded; the review starts again from the new head. The ledger refuses a dirty working tree and a head that differs from the reviewed commit, and a reviewer **MUST NOT** work around either with `--allow-dirty` unless the operator asks for a review of uncommitted changes. What is reviewed is the branch's own work: after fetching, the base is the remote-tracked ref, never a local branch that may be stale, and on a branch stacked on another unmerged branch the range starts at the first commit of this branch, not at the target branch, so findings about the other branch's commits are not raised here.
