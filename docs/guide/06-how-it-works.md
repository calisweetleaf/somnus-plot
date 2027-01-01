# How it works

For people who got hooked. This is the short version of [ARCHITECTURE.md](../../ARCHITECTURE.md),
which is the spec and wins any disagreement.

## The rules the code obeys

| Rule | What it means in practice |
| --- | --- |
| **The core can't grow** | The seed is capped at 9,063 bytes. New features arrive as capabilities built into the grave, never as code in the seed. The build fails above the cap, and a rebuild must be byte-identical. |
| **Identity by derivation** | An object is identified by its recipe, the host, and what it was built from. No content hashing for identity; SHA-256 is used only to check downloads. |
| **Complete or invisible** | An object's record is written last, atomically. A half-built folder is never used. |
| **Reuse first** | Before building, Plot checks the current ledger, then every older object in the grave. Reusing an old object spawns no processes. |
| **Pin, then check** | Running something writes a pin before validating; cleanup marks objects before re-reading pins. Whichever moves second sees the other, so nothing in use gets deleted, without locks. |
| **No fake recovery** | Plot never signals a PID it read from a file, never replays work, never silently restarts a dead session. If it can't tell what happened, it says `determinate: false`. |
| **Jobs and sessions don't mix** | A job never runs inside a session's memory. |
| **Not a sandbox** | Execution must be declared `trusted`. Permission fields are declarations, not walls. |
| **Unrun is unrun** | A host nobody tested is NOT RUN, whatever the code looks like. |

## What happens on `plot compose`

1. Read the `seeds` declaration.
2. Write a `python` recipe (pinned URL and sha256, or the bank's copy) and have the seed acquire it.
3. With a bank: write an `assembler` recipe, plan wheels against that runtime and npm packages against the
   host, and store each plan under its digest.
4. Write the layer recipes and have the seed acquire them. From here on it is an ordinary view.

Nothing in `compose.mjs` installs anything; it only writes recipes.

## What happens on `plot env make`

1. Read `manifest.json`; refuse unless execution is `trusted`.
2. Order the requested capabilities (refuse cycles and missing pieces) and pick each one's recipe
   for this host.
3. Take the root's writer lock (`.grave/.lock`).
4. For each capability, compute its identity. Reuse the ledger's object if valid; else any older
   valid object in the grave; else build it in a fresh folder, run its checks, and write
   `.plot.json` last.
5. Write the view file and release the lock. Any unstamped folder from this run is deleted.

## What happens on `plot job submit`

The job runner (started with `plot job start`) keeps two single-use workers already booted. On
submit it hands the job to one; the worker durably records that it owns the job, and only then does
`submit` reply. Measured reply time: 3.3 ms p95 warm on the x64 evidence host. The runner can die
and jobs keep going; restarting it reconnects.

## What happens in a session

`plot session open` starts an environment host with a Python and/or Node process that keeps its
variables. Each `exec` is one turn: output is captured per turn, results come back as JSON, and a
turn has a deadline (30 s by default). If the host or its tenant dies, the session is retired with
`stateEffect: "lost"`.

## The pieces

| Piece | Size | Does |
| --- | ---: | --- |
| `main.js` (from `src/plot.mjs`) | 9,060 B | Plan, acquire, view, run |
| `capabilities/compose.mjs` | 9 KB | `seeds` declaration → recipes |
| `capabilities/resident.mjs` | 71 KB | Job runner, workers, sessions, cleanup |
| `capabilities/cartographer.mjs` | 31 KB | Works out an npm dependency closure offline, without running package code |
| `capabilities/assembler.mjs` | 56 KB | Lays down wheels and npm packages from a local folder, no pip/npm/network |
| `capabilities/bootstrap.mjs` | 38 KB | Brings Node, CPython and Git to a bare host, pinned and checksummed |
| `adapters/` | 41 KB | The `plot` command and the MCP server |

## Further reading

- [STAGE-1.md](../../STAGE-1.md): environments and the Python contract in detail
- [PERSISTENT-NATIVE.md](../../PERSISTENT-NATIVE.md): jobs, sessions, recovery, limits
- [docs/V07-CONTRACTS.md](../V07-CONTRACTS.md): exact on-disk and wire formats
- [WHITEPAPER.md](../../WHITEPAPER.md): the v0.7 closeout paper with every measured table
- [docs/Plot-Fable.md](../Plot-Fable.md): the story the design came from
