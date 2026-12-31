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
| `up`, `up.ps1` | One command from nothing to a running environment |

## One command

```sh
./up                        # run this folder's demo
/path/to/plot/up my-project # set up a project: uses its manifest.json, or makes my-project/.plot
```

Windows: `.\up.ps1`. It needs no Node or Python: what is missing is fetched at pinned versions into `.grave/`,
and nothing is installed on the system. `--offline` refuses to fetch; `--no-run` builds without running.

A manifest's steps are trusted native code, so read the `manifest.json` of a folder you did not write first.

`up` uses the core and, when Python is missing, `bootstrap`. It does not yet drive the cartographer or assembler:
`tests/e2e.mjs` shows that full sequence with a hand-written manifest.

## A folder to ship

```sh
node scripts/pack.mjs ../somnus-plot-pack            # only what runs, plus pack.json (size and sha256 per file)
node scripts/pack.mjs --verify ../somnus-plot-pack
```

`pack.json` is not signed. Compare the digest the command prints with one you got from somewhere you trust.

## The `plot` command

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

`node capabilities/bootstrap.mjs plan` shows what a host needs before anything is written.

## Platforms

| Host | Status |
| --- | --- |
| Linux x64 | Full gate passes on a clean machine; also certified in a Debian 12 container without Node |
| Linux arm64, macOS arm64, Windows x64 | `up` on the demo, including fetching Node and Python. The test suites, jobs and sessions have not run |
| Android (Termux) | Never run; you must supply Node yourself |
| iOS, browser | Not supported |

## Read more

- [ARCHITECTURE.md](ARCHITECTURE.md): how the whole system works. Start here.
- [STAGE-1.md](STAGE-1.md): installing, views and Python. [PERSISTENT-NATIVE.md](PERSISTENT-NATIVE.md): jobs, sessions, recovery and limits.
- [evidence/RESULTS.md](evidence/RESULTS.md): measured results and what is unverified. [bootstrap/hosts/README.md](bootstrap/hosts/README.md): testing other hosts.
- [docs/Plot-Fable.md](docs/Plot-Fable.md): the vision, written as narrative.

Run every check with `scripts/gate.sh` (it works in a disposable copy). `.github/workflows/gate.yml` runs it on each push. Agents start at [AGENTS.md](AGENTS.md).
