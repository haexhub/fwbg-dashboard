---
id: review-position-is-derived
kind: constitution_fragment
atom_source: atoms.review-discipline
modality: MUST
tags: [review, delivery]
---
A finding is pinned to a line of the diff only when that line can be derived: take it from the diff of the pinned commit, on the new side for added or unchanged code and on the old side for removed code, and use the diff version's own base, start and head commits for the position. A reviewer **MUST NOT** guess a line, because a finding attached to code it is not about misleads the author more than one with no position. When no line can be derived (praise, a design question, a finding about code outside the diff, a review of files that have no diff lines), the thread is posted without a position and says why in one clause.
