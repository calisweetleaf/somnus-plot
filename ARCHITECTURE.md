# Architecture

Plot is capability acquisition through itself: a small seed reads recipes and acquires what they describe,
and what it acquired can acquire the next thing. This page says how the code on disk does that. Where it and
the source disagree, the source wins.

## 1. The chain

```
main.js (seed)
 ├─ manifest.json ──► plan (capability graph) ──► acquire into .grave/objects ──► view
 │                                                   ▲
 ├─ compose: "seeds" ──► recipes: python, assembler, python-packages, npm
 └─ view ──► run (foreground) · job (detached) · session (warm heap)
```

Two rules hold it together. The core cannot grow with the catalog: it is capped at 9,063 bytes, and
everything else is a capability or a tool outside it. Nothing is visible until it is complete.

## 2. Pieces

| Piece | Does |
| --- | --- |
| `src/plot.mjs` → `main.js` | The seed: plan, acquire, publish, view, run. Exports `openPlot`. `build.mjs` compacts it deterministically and fails above the cap |
| `capabilities/compose.mjs` | Turns a `seeds` declaration into recipes. Installs nothing itself |
| `capabilities/resident.mjs` | Acquired supervisor: jobs, standby workers, sessions, cleanup |
| `capabilities/cartographer.mjs` | Smallest npm dependency closure from a local corpus; never runs package code |
| `capabilities/assembler.mjs` | Wheels and npm packages from a local folder into a layer; no pip, npm or network |
| `capabilities/bootstrap.mjs`, `bootstrap/` | Pinned Node, CPython and Git for a host that lacks them |
| `adapters/` | The `plot` command, MCP server and agent skill. A front door, never a second implementation |

Node standard library only; `package.json` has no dependencies.

## 3. Recipes

A capability in `manifest.json` is one of:

- `install` / `check`: literal commands run in a fresh folder that becomes the object;
- `python`: a runtime. `depth: "deep"` fetches a standalone CPython `.tar.gz` (`url`, `sha256`, `exe`);
  `shallow` builds on a host interpreter;
- `packages`: a pip layer installed with the runtime's own pip.

`needs` orders them, `on` picks a recipe per host (`linux/x64`, then `linux`, then `*`), and `${root}`,
`${stage}` and `${cap:NAME}` expand to paths. `tenants.python` is shorthand for the `python` and
`python-packages` pair. Through the `plot` command, a tenant that names neither a depth nor an interpreter
gets the pinned CPython; the bare seed treats it as `shallow`.

## 4. The grave

```
<root>/
  manifest.json                 recipes
  data.json                     ledger: latest object per capability
  .grave/
    objects/<cap>-XXXXXX/       acquired objects, each with .plot.json
    envs/<name>.json            views
    work/<name>/                writable state per view (PLOT_STATE)
    plans/<sha256>.json         compose plans
    pins/  tombstones/          what is in use, what is being deleted
    .lock/  .recovery/          writer lock and its recovery guard
    interrupted/                stale locks kept as evidence
    requests/                   job request ids
    host/                       bootstrap-acquired tools
    resident/                   supervisor, standby, jobs, sessions
```

**Identity** is `[recipe, [platform, arch], paths of what it needs]`. Content hashes are not identity;
`sha256` only checks downloads. The same recipe on the same host is the same object.

**Publication** is complete or invisible: `.plot.json` is written last and atomically, and an unstamped
folder is never adopted.

**Reuse** goes ledger first, then any older finished object with the same identity, so switching back to an
earlier version acquires nothing.

**Views** point at objects and copy nothing.

**Archives** are read by the seed itself: regular files and symlinks only, no entry below a link, and every
link must finally resolve inside the object.

## 5. Pins and cleanup

Running anything writes a pin, then validates. `prune` writes its delete intent, then re-reads pins.
Whichever moves second sees the other, so nothing in use is deleted and no lock is needed. Prune is a dry run
unless asked to apply. It keeps everything reached from the ledger, views, pins, retained jobs and live or
interrupted sessions; cleanly closed sessions hold nothing.

## 6. Jobs and sessions

`resident.mjs` is itself acquired into the grave and runs as a local supervisor (loopback TCP, random
tokens).

- **Jobs.** The supervisor keeps booted single-use workers. A worker durably records that it owns a job
  before `submit` replies, so killing the supervisor cannot orphan it. Workers are never reused.
- **Sessions.** One detached host per incarnation owns Python and Node tenants whose memory persists
  between turns. If the host or a tenant dies the incarnation is `interrupted` and its state reported lost.
- **Recovery.** Plot never signals a PID it read from disk, never replays work, and never restarts a dead
  session. Where it cannot tell what happened it says `determinate: false`.

Command surface and failure behavior: [PERSISTENT-NATIVE.md](PERSISTENT-NATIVE.md).

## 7. Compose

`"seeds": { "bank", "python", "node", "runtime" }` becomes four ordinary capabilities:

1. `python`: the pinned CPython, from the grave if held, else the bank or kit, else the pinned URL.
2. `assembler`: the assembler copied into the grave under its digest.
3. `python-packages`: that assembler over a wheel plan (environment markers, extras and version
   comparators evaluated; anything undecidable fails). Without a bank, the runtime's own pip.
4. `npm`: that assembler over a cartographer plan. A view with it sets `NODE_PATH`, so `require` resolves
   and ESM `import` does not.

Plans are stored under their digest: changed bank contents mean a new object. The default view's recipes
stay in `manifest.json`; a named view is built and the manifest restored.

## 8. Trust

Execution is trusted native code with your authority. A manifest must say `"execution": "trusted"`.
`permissions.fs` is a declaration, not confinement. See [SECURITY.md](SECURITY.md).

## 9. What has run where

| Host | Status |
| --- | --- |
| Linux x64, arm64 | Full gate on clean CI runners (2027-01-01); x64 also in a Debian 12 container without Node |
| macOS arm64, Windows x64 | `up` and `tests/compose.mjs` (jobs and sessions included) on CI. Other suites not run |
| Linux musl, macOS x64, Android/Termux | Not run |

`scripts/gate.sh` runs every suite in a disposable copy.

## 10. Performance

The target is under 6 ms at p95 for each warm operation. Measured 2026-10-22 on Linux x64 (Ryzen 5 5625U,
Node 24, scratch on tmpfs, so no stable-storage fsync cost):

| Operation | p95 ms |
| --- | ---: |
| View switch between two versions (0 processes spawned) | 0.495 |
| Job submit until a worker owns it | 3.364 |
| Warm Python session turn | 1.156 |
| Warm Node session turn | 0.899 |
| **Submit under sustained load, 10/s** | **16.365 (misses the target)** |

Cold costs are separate: a worker takes about 45 ms to spawn. Re-measure with `scripts/gate.sh --evidence`.

## 11. Limits

- No sandbox, quotas or process-tree ownership; cancel covers direct children.
- Power-loss and reboot durability are untested. Windows has no directory fsync.
- One version of a Python package per view; no dependency backtracking, no source builds.
- Objects record absolute paths, so a grave cannot be moved.
- The seed has 3 bytes of headroom under its cap.
