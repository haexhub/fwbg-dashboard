---
id: haex-vault-devshell-commands
kind: constitution_fragment
atom_source: haex-vault-devshell-commands
tags: [haex-vault, nix, devshell, node, pnpm, cargo, prettier]
---
# Capability: run haex-vault's tooling inside its Nix devShell

**Status**: Part of molecule `com.github.haexmas.atoms.haex-vault`.
**Applies to**: agents that build, test or format code in a haex-vault checkout or worktree.

## Rule

`node`, `pnpm` and the Rust toolchain exist only inside haex-vault's Nix devShell. An agent's
shell does not load it (direnv's hook fires at an interactive prompt, not for a single
command), so a bare `node`, `pnpm`, `prettier` or `cargo` is either not found or is a
different version than CI uses. The agent SHOULD run them through
`nix develop --command <command>` from the checkout it is working in.

## Operating protocol

1. Frontend and script commands: `nix develop --command pnpm <script>`, for example
   `pnpm exec prettier --write <paths>`, `pnpm lint`, `pnpm typecheck`.
2. Cargo runs the same way: `nix develop --command cargo <args> --manifest-path
   src-tauri/Cargo.toml`. Every library, WebKitGTK included, comes from the devShell;
   nothing points the build at the host's libraries.
3. A fresh worktree has no `node_modules`. Run `nix develop --command pnpm install
   --frozen-lockfile` in it before using `pnpm exec`; do not call the
   `node_modules/.bin/*` of another checkout from outside the devShell (its shim runs
   `node`, which is missing there), and do not symlink `node_modules` between worktrees.
4. Prettier covers the whole repository, including `specs/` and `docs/`. Run
   `pnpm exec prettier --write` on every Markdown or JSON file the change touches before
   committing, because `pnpm format:check` is a CI check.
5. When a command fails with `node: not found`, `tauri: not found` or a GTK/WebKit
   linker error, first check that it ran through `nix develop --command` (the variable
   `IN_NIX_SHELL` is set inside the devShell) before looking for another cause.
6. Cargo runs of reviews, tests and CI-parity checks in a worktree go through
   `nix develop --command pnpm worktrees cargo <args>`. It builds in ONE target shared by
   every worktree (`<repo>/.worktrees/.targets/shared`) with `CARGO_INCREMENTAL=0` and
   `CARGO_PROFILE_DEV_DEBUG=line-tables-only`. Do not copy or reflink the primary checkout's
   `src-tauri/target` into a worktree for such a run, and do not put `CARGO_INCREMENTAL=0`
   in `.cargo/config.toml` (`tauri dev` wants incremental builds). Only a worktree in which
   someone runs `tauri dev` gets its own target. Run tests with
   `nix develop --command pnpm worktrees test [<build arguments>] [-- <nextest run arguments>]`:
   it holds the build lock only while it builds, while `cargo test` holds it until the last test
   ended. Do not wrap either command in `flock`.
7. The shared target still grows, because the workspace crate's hash includes its path: every
   worktree and feature set links its own copy of each integration test, 0.5 to 3.7 GB each
   with full debug info. When the disk runs low, delete the test executables in
   `.worktrees/.targets/shared/debug/deps` (no extension, over 20 MB, untouched for more than
   90 minutes) and `debug/incremental` while no `cargo` or `rustc` runs; Cargo rebuilds them.
   `pnpm worktrees prune` lists the worktrees whose pull request is merged or closed (add
   `--remove` to delete them); remove such a worktree before it keeps a target of its own.
