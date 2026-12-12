---
id: review-comment-label
kind: constitution_fragment
atom_source: atoms.review-comment-labels
modality: MUST
tags: [review, delivery]
---
Every review comment **MUST** open with a label that says what kind of comment it is, followed by a decoration that says how much it weighs, and then one line that holds the whole point: `**issue (blocking):** <what is wrong and what to do>`. The labels are those of the Conventional Comments convention: `issue` (a specific problem), `suggestion` (a proposed improvement, with what and why), `nitpick` (a trivial preference), `question` (a concern the reviewer is not sure applies), `todo` (a small change that must happen), `thought` (an idea, never blocking), `note` (an FYI, never blocking) and `chore` (a task before the change can be accepted). No label carries praise: `note` and `thought` are for a point the author needs, never for a compliment. The decorations are `(blocking)` and `(non-blocking)`, and `(if-minor)` for a change the author may skip when it turns out to be large. "Blocking" is the reviewer's advice to the author; it does not set a gate or verdict. A review that follows `review-discipline` maps its findings like this: severity 1 or 2 is `issue (blocking)` unless the reviewer explains why it is non-blocking, severity 3 is `issue (non-blocking)`, severity 4 is `nitpick (non-blocking)`, severity 5 is `suggestion (non-blocking)`, and a finding worded as a lead (confidence 7 or 8) may use `question`.
