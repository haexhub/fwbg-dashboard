---
id: pr-required-for-main
kind: constitution_fragment
atom_source: atoms.git-workflow
modality: MUST
tags: [workflow, git]
---
`main` is branch-protected: the remote rejects direct commits and pushes to it. A rejected push to `main` is the signal to push the topic branch and open a pull request, never to look for a way around the protection. The pull-request requirement itself is stated once, in `general-coding`. This does not prescribe a universal branch-name format: work performed through project tooling follows that tooling's own configured convention.
