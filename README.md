# Somnus Plot v0.7

Plot is a very small JavaScript program that builds, reuses and keeps alive Python and Node environments.
You describe what an environment needs in `manifest.json`; Plot works out the order, installs each piece once
into `.grave/`, and runs your commands against a lightweight named view of those pieces.

The core (`main.js`) is 9,061 bytes and uses only the Node standard library: no npm install. Everything heavier
is an optional file outside it.

It is **not** a virtual machine, a container or a sandbox. Commands run as trusted native processes with your
full permissions. Do not use it to isolate untrusted code.

## What is in the box

| Piece | What it does |
| --- | --- |
| `main.js` (built from `src/plot.mjs`) | Plan, install, reuse and run environments |
| `capabilities/resident.mjs` | Background jobs that outlive the terminal; Python/Node sessions that keep their memory |
| `capabilities/cartographer.mjs` | Plan the smallest npm package set for a request, offline |
| `capabilities/assembler.mjs` | Install Python wheels and npm packages from local files, without pip or npm |
| `capabilities/bootstrap.mjs` | Fetch pinned Node, Python and Git for a machine that lacks them |
| `adapters/` | One `plot` command over all of the above, plus an MCP server and skill for agents |

The capabilities are separate tools. Nothing chains them automatically yet: `tests/e2e.mjs` shows the full
bootstrap, plan, assemble and run sequence with a hand-written manifest.

## Start

With Node 22 or newer, from this directory:

```sh
npm install -g ./adapters      # links the `plot` command; downloads nothing
plot doctor
plot env make demo '{"use":[]}'
plot run demo node -e 'console.log("hello from", process.env.PLOT_STATE)'

plot job start                 # background jobs
plot job submit demo node -e 'setTimeout(()=>console.log("finished"),1000)'
plot job list                  # then: plot job output JOB_ID
plot job stop                  # stops the supervisor; running jobs continue
```

[adapters/README.md](adapters/README.md) covers sessions, per-project roots and MCP setup. Without installing
anything, `node main.js` runs the bundled Node and Python demo (needs host Python), and
`node capabilities/resident.mjs` exposes the job commands directly.

Without Node, `sh bootstrap/plot.sh` (or `bootstrap/plot.ps1` on Windows) obtains a pinned Node into
`.grave/host/` and runs the same core. `node capabilities/bootstrap.mjs plan` shows what a host needs before
anything is written.

## Platforms

| Host | Status |
| --- | --- |
| Linux x64 | Tested, including a fresh Debian 12 container without Node |
| Linux arm64 | Partly tested |
| Windows, macOS | Code and runners exist; never run |
| Android (Termux) | Never run; you must supply Node yourself |
| iOS, browser | Not supported |

## Read more

- [ARCHITECTURE.md](ARCHITECTURE.md): how the whole system works. Start here.
- [STAGE-1.md](STAGE-1.md): installing, views and Python. [PERSISTENT-NATIVE.md](PERSISTENT-NATIVE.md): jobs, sessions, recovery and limits.
- [evidence/RESULTS.md](evidence/RESULTS.md): measured results and what is unverified. [bootstrap/hosts/README.md](bootstrap/hosts/README.md): testing other hosts.
- [docs/Plot-Fable.md](docs/Plot-Fable.md): the vision, written as narrative.

Run every check with `scripts/gate.sh` (it works in a disposable copy). Agents start at [AGENTS.md](AGENTS.md).
