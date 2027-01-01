# What it's good for

Plot started as an experiment for agents, but nothing in it is AI-specific. Underneath it: **a seed that
acquires capability through what it already acquired, never shows anything half-built, and lets work
outlive the terminal that started it.**

Each use case is marked:

- **WORKS TODAY**: the pieces it needs are tested (see [Recipes](03-recipes.md) for the commands)
- **GOOD FIT, UNTRIED**: the design supports it; nobody has run it end to end yet
- **NOT YET**: blocked by a known gap, named

---

## Everyday development

**Python where there is none.** WORKS TODAY
`plot init` in a repo, one `plot compose`, then `plot run default python …`. The seed brings its own CPython:
no system Python, no `.venv` in every folder.

**Python and npm packages from one declaration.** WORKS TODAY
`"seeds"` in a manifest names both; `plot up` builds both.

**Testing against two versions of a dependency.** WORKS TODAY
`old` and `new` views side by side. Going back to a version you had before acquires nothing.

**Scratch environments you're not afraid to make.** WORKS TODAY
Identical requests are free and cleanup is a dry run by default. `plot maintain --apply` sweeps what
nothing uses.

**A warm console from any terminal.** WORKS TODAY
Load a big dataset or a slow client once in a session, then poke at it from any shell or script.

## Builds and tools

**Pinned build toolchains.** GOOD FIT, UNTRIED (single tool TESTED)
Go, Zig, protoc, CMake, a specific Node: each a capability with a checksum and a check step. Old
branches keep their old toolchain object; new branches get a new one. Pinning one binary tool
(ripgrep) is tested.

**A personal tool belt that follows you.** GOOD FIT, UNTRIED
Keep one `manifest.json` with the CLIs you always want. On a new Linux box, `plot env make tools`
rebuilds the same set into your home folder. No sudo, no system package manager.

**Long builds and jobs without tmux.** WORKS TODAY
`plot job submit dev make -C "$PWD"`, close the laptop, check `plot job output` later. Each job
starts clean and only ever gets signalled by the process that started it.

**Nightly or cron work that can't double-run.** WORKS TODAY
Give a job your own id. A retry with the same request returns the existing job instead of running
a second copy.

## Machines and places

**Offline or air-gapped machines.** WORKS TODAY
Carry a [seed bank](08-seed-bank.md): the runtime, wheels and npm packages. `--offline` composes from it with
no pip, npm or network (TESTED with real packages on x64).

**A fresh box with no Node.** WORKS TODAY
`./up` fetches a pinned, checksum-verified Node and then does the rest. Tested in a clean Debian 12
container, and `up` runs on Linux arm64, macOS and Windows CI runners.

**Small servers and VPSs.** GOOD FIT, UNTRIED
Nothing to install system-wide, no daemon unless you start one, and the whole thing is about
260 KB. Background jobs plus warm sessions cover a lot of what people run tmux and supervisors for.

**Workshops, classrooms, shared lab boxes.** GOOD FIT, UNTRIED
One global root per user with the course's packages; every student's "environment" is a
40-millisecond view instead of a 2-minute install.

**CI caches.** NOT YET
Objects record absolute paths, so a cached `.plot` only works if it's restored to the exact same
path on the same kind of host. Copying the manifest and rebuilding is the honest route today.

**macOS and Windows daily use.** GOOD FIT, UNTRIED
Composition, jobs and sessions pass on CI; see [Hosts](05-hosts.md). **Android/Termux.** NOT YET: never run.

## Agents

**Capability for a coding agent.** WORKS TODAY
The MCP server gives an agent the same verbs you have: compose packages, run, submit a job,
keep a session. See [For agents](04-agents.md).

**Long-running agent work.** WORKS TODAY
Jobs keep going when the agent's turn ends; sessions keep its working state between turns, and
report it lost instead of pretending.

---

## What it's the wrong tool for

- **Running code you don't trust.** Plot is not a sandbox. See [SECURITY.md](../../SECURITY.md).
- **Shipping to production.** Use containers, system packages or your platform's tooling.
- **Resolving dependencies.** Plot hands your package list to pip; it doesn't solve versions for you.
- **Editable installs, `.pth` hooks, shell activation.** Not implemented.
