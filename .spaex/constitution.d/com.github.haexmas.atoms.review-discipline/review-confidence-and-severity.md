---
id: review-confidence-and-severity
kind: constitution_fragment
atom_source: atoms.review-discipline
modality: MUST
tags: [review]
---
Every review finding **MUST** carry a confidence from 0 to 10 and a severity from 1 to 5. Confidence is how certain the reviewer is that this is a real problem the change introduces and that it will matter in practice: 9-10 is verified in the code with a concrete trigger, 7-8 is very likely: the mechanism is verified in the code, and it depends on one assumption that the repository cannot settle (runtime configuration, data, a caller outside the repository), 5-6 is plausible but unverified, below 5 is a guess. A finding below 7 **MUST NOT** be reported; the ledger drops it. Severity 1 is critical (data loss, security hole, crash on the main path), 2 major (wrong behavior in a normal case), 3 minor (wrong behavior in a rare case, a real maintainability defect), 4 trivial, 5 suggestion. A finding at 7 or 8 is worded as a lead and names the assumption it rests on ("if `retry` can be called twice, …"); only a finding at 9 or 10 is stated as a fact, and a mechanism the reviewer did not check never goes out as one. Severity does not raise confidence: a critical problem that the reviewer has not verified is still below the threshold until it is verified. A finding carries one tag: `bug`, `security`, `performance`, `maintainability`, `compatibility`, `architecture` or `standards`.
