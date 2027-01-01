# Hosts

The seed is plain Node and every runtime recipe names its host, so the same declaration can be acquired on
each. What has actually run is listed here and nothing more.

| Host | Status | What was run |
| --- | --- | --- |
| Linux x64 (glibc) | **TESTED** | Full gate on GitHub's clean runners; composition with real packages (2027-01-01). Measured v0.7 numbers are from a bare-metal x64 host (2026-10-22) |
| Linux x64, clean Debian 12 container, no Node | **TESTED** | Bootstrap fetched Node and ran the v0.7 gate, 14/14 steps |
| Linux arm64 (glibc) | **TESTED** | Full gate on GitHub's arm64 runners (2027-01-01) |
| macOS arm64, Windows x64 | **PARTLY TESTED** | `up`, and the composition suite (acquired CPython, `run`, jobs, sessions, prune) on CI (2027-01-01). The resident, core and bootstrap suites have not run there |
| Linux musl, macOS x64 | **NOT RUN** | Pinned Node and CPython recipes exist |
| Android / Termux (aarch64) | **NOT RUN** | No pinned CPython; give `seeds.runtime` your own recipe. The Node bootstrap refuses Android on purpose |

"Not run" means exactly that. It doesn't mean broken, and it doesn't mean works.

## What you need

| To | You need |
| --- | --- |
| Use `plot` | Node 22+ (`./up` fetches one if there is none) |
| Python and npm packages | Nothing else: `compose` acquires CPython. Network, or a [seed bank](08-seed-bank.md) |
| `plot env make` with the shallow tenant or the repo's demo | A system `python3` |
| Run Plot's own test gate | node, python3 with venv, pip and headers, a C compiler |

## Known performance gap

Plot aims for under 6 ms at the 95th percentile on each named operation. On the x64 evidence host 8 of 9 hit
it. The miss: under sustained load (10 job submissions a second) the warm worker pool empties and p95 rises
to 16.4 ms. That stays listed as an open exception, not a pass. Numbers are in
[evidence/RESULTS.md](../../evidence/RESULTS.md).

## Running it on a new host

The gate is the honest test:

```sh
scripts/gate.sh          # runs every suite in a disposable copy
node tests/compose.mjs   # just composition: acquired CPython, jobs, sessions
```

Don't run the smoke test or `--evidence` directly in the repo; they rewrite `evidence/`.
[bootstrap/hosts/README.md](../../bootstrap/hosts/README.md) explains how to build an offline kit.
