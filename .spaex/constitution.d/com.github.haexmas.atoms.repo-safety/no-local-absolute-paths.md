---
id: no-local-absolute-paths
kind: constitution_fragment
atom_source: atoms.repo-safety
modality: MUST_NOT
tags: [portability]
---
**MUST NOT** commit anything to a harness or consuming repo that assumes one OS's layout: no `/home/...` paths, no `C:\Users\...` paths, no `~/...` paths that point into a home directory. An import alias that the project's own tooling resolves inside the repository, such as Nuxt's or Vite's `~/` for the source directory, is not such a path, and neither is a path inside a container image the repository itself builds, such as `/home/app` in its Dockerfile or Compose file. Everything committed MUST resolve identically on Linux, macOS, and WSL2. Cross-repo references use `repository + revision + repo-relative path` instead of a local path; a developer's own local path mappings stay in their own environment, outside version control. A committed path that assumes one layout silently breaks on another, usually mid-session and hard to diagnose.
