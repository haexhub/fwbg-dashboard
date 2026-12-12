---
id: review-standards-name-their-rule
kind: constitution_fragment
atom_source: atoms.review-discipline
modality: MUST
tags: [review]
---
A review finding that says the change breaks a project rule (a constitution fragment, a coding guideline, an ADR, a contributor guide) **MUST** name the rule and the file that states it, and **MUST** only be raised when that rule explicitly covers the changed code. A reviewer **MUST NOT** invent rules, stretch a rule to code it does not mention, or report a rule the code waives. Such a finding carries the tag `standards`. A rule that the repository's own checks already enforce (a failing hook, a CI check) is not reported again by the reviewer.
