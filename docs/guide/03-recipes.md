# Recipes

Copy-paste answers to real tasks. Each one is marked:

- **TESTED**: run as written on Linux (x64, 2027-01-01, unless it says otherwise)
- **PATTERN**: uses features that are tested, but this exact recipe wasn't run

Recipes that add a capability mean: open your root's `manifest.json` (`plot which` shows the root)
and add the entry under `"capabilities"`.

---

## Python

### Packages on an acquired Python: TESTED

```sh
cd ~/my-project && plot init
plot compose default '{"python":["requests","rich"]}'
plot run default python app.py
plot run default python -m pytest tests
plot run default python                       # console
```

### Run a package's command-line tool: TESTED

Use `--entry` for console scripts (`flask`, `black`, `ruff`…):

```sh
plot compose default '{"python":["flask"]}'
plot run default python --entry flask --version
```

### Two versions side by side: TESTED (composition suite)

```sh
plot compose default '{"python":["flask==3.1.3"]}'
plot compose old     '{"python":["flask==3.0.3"]}'
```

Both layers stay and share one runtime. Going back to a version you had before acquires nothing.

### Share one install across many projects: PATTERN

Use the global root and one view per project:

```sh
plot --global compose site-a '{"python":["flask==3.0.3"]}'
plot --global compose site-b '{"python":["flask==3.0.3"]}'     # reused
plot --global run site-a python app.py
```

### No network at all: TESTED

See [Seed bank](08-seed-bank.md).

### Your own Python instead: PATTERN

Where there is no pinned CPython (Termux), or you want a particular one, give the declaration a recipe:

```json
"seeds": { "runtime": { "depth": "shallow", "command": "python3.11" }, "python": ["requests"] }
```

`shallow` builds on a Python already on the machine. `{"depth":"deep","url":…,"sha256":…,"exe":"bin/python3"}`
acquires any standalone CPython `.tar.gz`.

---

## Tools and build environments

### Pin a command-line tool: TESTED (arm64, 2026-11-06)

```json
"ripgrep": {
  "on": {
    "linux/arm64": {
      "install": [
        {"cmd": "curl", "args": ["-fsSLo", "rg.tgz", "https://github.com/BurntSushi/ripgrep/releases/download/14.1.1/ripgrep-14.1.1-aarch64-unknown-linux-gnu.tar.gz"]},
        {"cmd": "sh", "args": ["-c", "echo 'c827481c4ff4ea10c9dc7a4022c8de5db34a5737cb74484d62eb94a95841ab2f  rg.tgz' | sha256sum -c - && tar xzf rg.tgz --strip-components=1 && rm rg.tgz"]}
      ],
      "check": [{"cmd": "./rg", "args": ["--version"]}]
    }
  }
}
```

```sh
plot env make search '{"use":["ripgrep"]}'
plot run search '${cap:ripgrep}/rg' TODO .
```

Keep the single quotes around `${cap:…}` so your shell leaves it for Plot. Add a `linux/x64` (or
`darwin/arm64`) branch with that platform's archive and checksum; a host with no matching branch
refuses with `host recipe`.

### A toolchain for builds: PATTERN

The same shape works for compilers and build tools (Go, Zig, Node versions, protoc, CMake). One
capability per tool, `needs` to chain them, one view for the build:

```json
"go": { "on": { "linux/x64": {
  "install": [
    {"cmd": "curl", "args": ["-fsSLo", "go.tgz", "https://go.dev/dl/go1.23.4.linux-amd64.tar.gz"]},
    {"cmd": "sh", "args": ["-c", "echo '<sha256 from go.dev>  go.tgz' | sha256sum -c - && tar xzf go.tgz --strip-components=1 && rm go.tgz"]}
  ],
  "check": [{"cmd": "./bin/go", "args": ["version"]}] } } }
```

```sh
plot env make build '{"use":["go"]}'
plot job submit build '${cap:go}/bin/go' build -C "$PWD" ./...     # jobs start in the root
```

Change the version and you get a new object; the old toolchain stays for older branches until you
prune it.

### Your personal tool belt: PATTERN

Put the tools you always want (ripgrep, jq, fd, a pinned Node) in the global root's manifest and
make one view with all of them. A new machine with the same manifest rebuilds the same set.

---

## Long work

### A job that survives closing SSH: TESTED

```sh
plot job start
plot job submit default python "$PWD/train.py"
# disconnect, reconnect later
plot job list
plot job inspect <id>
plot job output <id> stdout 0 1048576
```

`plot job cancel <id>` stops it. Plot only ever signals the process it started itself, never a
PID it read from a file.

### Same request twice, one run: TESTED

Give a job your own id through the JSON request surface and a retry can't start it twice:

```sh
plot job request <<'JSON'
{"op":"submit","id":"nightly-2026-11-06","name":"default","steps":[{"cmd":"python","args":["-c","print('once')"]}]}
JSON
```

Same id and same request returns the existing job; same id with a different request is refused.

### A warm Python session: TESTED

```sh
plot session open lab --view default
plot session exec lab python 'import requests; s = requests.Session()'
plot session exec lab python 's.headers["User-Agent"]'
plot session inspect lab
plot session close lab
```

Code can also come from stdin: `plot session exec lab python < analysis.py`.

---

## Housekeeping

```sh
plot env list               # views here
plot env show dev           # exactly which objects dev uses
plot roots                  # every root on this machine
plot maintain               # dry run across all roots
plot maintain --apply --max-age-days 30
plot forget old-project     # drop from the index (the folder is untouched)
plot adopt ~/old-project    # put it back
```

---

## Rough edges in v0.7

- `plot run` runs in your folder; **jobs and sessions run from the root**, so give them absolute paths.
- A program that starts a **new** Python with `-I`, `-E` or a scrubbed environment won't see the view's
  packages. Plain `subprocess` calls to `sys.executable` do.
- Changing the package list builds a whole new layer rather than adding one package.
- A `.plot` folder can't be copied to another machine or path and reused; objects record absolute paths.
  Copy `manifest.json` (and the bank) and compose again.
