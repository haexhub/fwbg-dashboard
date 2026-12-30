---
id: constitution-enforcement-tooling
kind: constitution_fragment
atom_source: atoms.harness-governance
modality: MUST
tags: [governance, enforcement]
---
`/speckit-analyze` MUST check cross-artifact consistency against this constitution. CI does not yet mechanically enforce this; when introduced, it MUST validate that no committed file violates the no-secrets-in-git, no-local-absolute-paths, or cross-repo-refs-pin-immutable-revisions principles.
