---
id: review-findings-are-threads
kind: constitution_fragment
atom_source: atoms.review-discipline
modality: MUST
tags: [review, delivery]
---
Every review finding that is posted **MUST** be its own resolvable thread on the pull request or merge request, so the author can answer and resolve each one and the platform shows which are handled. A review of several findings is several threads, never one comment that lists them; a plain comment, which cannot be resolved, is not a review finding; and a finding is never posted on the ticket or work item, not as a copy or as a summary. On GitLab a thread is a discussion (`POST projects/:id/merge_requests/:iid/discussions`, or a draft note per finding published with `…/draft_notes/bulk_publish`), never `glab mr note` or the notes endpoint. On GitHub it is an inline comment of a pull request review. After posting, check that each finding is a resolvable thread. Only the findings `record` returned as `new` or `reopened` get a thread; a `still_open` finding already has one and is not posted again, and a `reopened` one is answered in its existing thread. Each posted finding is linked to its thread with `link`, and before the next review the state of the linked threads goes to `threads`, so a thread the author resolved settles its finding. The posted text refers to other findings by content ("the same call as above"), never by ledger id, because the ids mean nothing to the author.
