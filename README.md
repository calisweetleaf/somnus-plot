<p align="center">
  <img src="docs/assets/plot-banner.svg" alt="Somnus Plot: a 9 KB seed that grows its own environments" width="920"/>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Core-9%2C060%20bytes-f5b94a?style=for-the-badge&labelColor=14181d" alt="Core 9,060 bytes"/>
  <img src="https://img.shields.io/badge/Dependencies-none-9fd8c4?style=for-the-badge&labelColor=14181d" alt="No dependencies"/>
  <img src="https://img.shields.io/badge/Status-experiment-e7d3a8?style=for-the-badge&labelColor=14181d" alt="Experiment"/>
</p>

<p align="center">
  <a href="docs/guide/01-start-here.md">Start here</a> ·
  <a href="docs/guide/08-seed-bank.md">Seed bank</a> ·
  <a href="docs/guide/use-cases.md">What it's good for</a> ·
  <a href="docs/guide/03-recipes.md">Recipes</a> ·
  <a href="docs/guide/04-agents.md">For agents</a> ·
  <a href="docs/guide/07-faq.md">FAQ</a> ·
  <a href="SECURITY.md">Security</a>
</p>

---

**Plot is capability acquisition through itself.** One file of plain Node, the seed, reads recipes and
acquires what they describe. What it acquires can acquire more: the seed fetches a CPython, takes in the
tool that assembles packages, and builds the layers from those. Everything lands in one folder, the
**grave**, appears only when it is complete, and is reused from then on.

It is not a virtual environment manager and not a virtual machine. Nothing is installed on your system,
and no Python on the host is needed.

```sh
plot compose default '{"python":["rich==13.9.4"]}'      # the seed fetches CPython, then the packages
plot run default python -c 'import rich; print("acquired")'
```

```
main.js (9,060 bytes of Node)
  └─ recipe → CPython, checksum-pinned, unpacked into the grave
       └─ recipe → the assembler, taken into the grave
            └─ recipe → your wheel layer and npm layer
                 └─ run · jobs · sessions
```

## One command

```sh
./up                        # run this folder's demo
/path/to/plot/up my-project # set up a project: uses its manifest.json, or makes my-project/.plot
```

Windows: `.\up.ps1`. What is missing is fetched at pinned versions into `.grave/`, Node included.
`--offline` refuses to fetch; `--no-run` builds without running. A manifest's steps are trusted native
code, so read the `manifest.json` of a folder you did not write first.

Give a manifest a `seeds` declaration and `up` composes it:

```json
"seeds": { "bank": "seeds", "python": ["requests", "flask"], "node": ["express"] }
```

With a **[seed bank](docs/guide/08-seed-bank.md)** (a folder of wheels, npm packages and the runtime
archive) this works with no network at all.

## What you get

| | |
| --- | --- |
| **Its own runtime** | A pinned CPython, acquired by the seed. No host Python, no venv. |
| **Nothing acquired twice** | Identical recipes reuse what is there. Switching versions back and forth rebinds old objects. |
| **Your own tools** | Any binary or toolchain becomes a capability: a few literal steps and a check. |
| **Jobs that outlive your terminal** | Submit a command, close the shell, come back and read its output. |
| **Consoles that keep their state** | A Python or Node session whose variables survive between calls, from any terminal. |
| **Offline** | Wheels and npm packages from a folder, digests checked, no pip and no npm. |

## What is in the box

| Piece | What it does |
| --- | --- |
| `main.js` (built from `src/plot.mjs`) | Plan, acquire, reuse and run |
| `capabilities/compose.mjs` | Turn a `seeds` declaration into recipes |
| `capabilities/resident.mjs` | Background jobs and persistent sessions |
| `capabilities/cartographer.mjs` | Work out the smallest npm package set for a request, offline |
| `capabilities/assembler.mjs` | Lay down wheels and npm packages from local files |
| `capabilities/bootstrap.mjs` | Fetch pinned Node, Python and Git for a machine that lacks them |
| `adapters/` | One `plot` command over all of the above, plus an MCP server and skill for agents |
| `up`, `up.ps1` | One command from nothing to a running environment |

## The `plot` command

With Node 22 or newer, from this directory:

```sh
npm install -g ./adapters      # links the `plot` command; downloads nothing
plot doctor
cd ~/some-project && plot init # this project gets its own .plot/
```

Then [Start here](docs/guide/01-start-here.md). Without installing anything, `node main.js` runs the
bundled demo (it uses host Python) and `node capabilities/compose.mjs` composes this folder.

## A folder to ship

```sh
node scripts/pack.mjs ../somnus-plot-pack            # only what runs, plus pack.json (size and sha256 per file)
node scripts/pack.mjs --verify ../somnus-plot-pack
```

`pack.json` is not signed. Compare the digest the command prints with one you got from somewhere you trust.

## Where it works

| Host | Status |
| --- | --- |
| Linux x64, arm64 | Full gate on clean CI machines, composition included. x64 also certified in a Debian 12 container without Node |
| macOS arm64, Windows x64 | `up`, and composition with jobs and sessions, pass on CI. The other suites have not run. See [Hosts](docs/guide/05-hosts.md) |
| Android (Termux) | Never run; you must supply Node yourself, and there is no pinned CPython for it |
| iOS, browser | Not supported |

## It isn't a sandbox

Anything Plot runs has your permissions. Read [SECURITY.md](SECURITY.md) before you point an agent at it.

## Read more

- [ARCHITECTURE.md](ARCHITECTURE.md): how the whole system works.
- [STAGE-1.md](STAGE-1.md): acquisition, views and Python. [PERSISTENT-NATIVE.md](PERSISTENT-NATIVE.md): jobs, sessions, recovery and limits.
- [evidence/RESULTS.md](evidence/RESULTS.md): measured v0.7 results, including the ones that failed.
- [docs/Plot-Fable.md](docs/Plot-Fable.md): the vision, written as narrative.

Run every check with `scripts/gate.sh` (it works in a disposable copy). Agents start at [AGENTS.md](AGENTS.md).

---

<sub>Somnus Plot v0.7.0 "The Seventh Flash". Built by Daeron Blackfyre. An experiment, shared as-is.</sub>
