# Seed bank

A **bank** is a folder of raw material: package archives and, if you want to be fully offline, the runtime.
It is not an environment. Plot assembles only what a declaration asks for, and one bank can serve many
different plots.

```
seeds/
  cpython-3.12.15+…-install_only.tar.gz   the pinned runtime archive
  wheels/*.whl                            Python packages
  npm/<package>/package.json              npm packages, as folders
  anything.tgz                            npm packages, as `npm pack` archives
```

Sub-folders are searched, so lay it out however you like.

## Declare and compose

In `.plot/manifest.json`:

```json
"seeds": { "bank": "../seeds", "python": ["requests", "flask"], "node": ["express", "chalk@^4"] }
```

`bank` is relative to the folder that holds `manifest.json`. Then:

```sh
plot up . --offline          # or: plot compose --offline
plot run default python -c 'import requests, flask'
plot run default node -e 'require("express")'
```

Or say it on the command line, where `bank` is relative to where you are:

```sh
plot compose default '{"bank":"seeds","python":["requests"],"node":["express"]}'
```

## Fill it

Let Plot fetch the material once, with what it has already acquired.

**The runtime** (straight into the bank, checksum-verified):

```sh
plot host kit seeds python --hosts linux-x64
```

Hosts: `linux-x64`, `linux-arm64`, `linux-x64-musl`, `linux-arm64-musl`, `darwin-x64`, `darwin-arm64`,
`win32-x64`. Put several in one bank to carry it between machines.

**Wheels**, using the pip inside the acquired CPython:

```sh
plot compose default '{"python":[]}'
plot run default '${cap:python}/bin/python3' -m pip download --only-binary=:all: -d "$PWD/seeds/wheels" requests flask
```

(On Windows the interpreter is `${cap:python}/python.exe`.)

**npm packages**, with their dependencies, using your npm:

```sh
npm install --prefix /tmp/fill express chalk@4
cp -r /tmp/fill/node_modules seeds/npm
```

TESTED on Linux x64 (2027-01-01) with `requests`, `rich`, `flask`, `express` and `chalk@4`, filled exactly
like this and composed with `--offline`.

## What happens

1. The seed acquires CPython from the bank (or keeps the one the grave already holds).
2. For Python, Plot reads the wheels' metadata, follows their dependencies (environment markers and extras
   included) and picks the newest version that satisfies everything.
3. For Node, the [cartographer](06-how-it-works.md) works out the smallest closure without running any
   package code.
4. Each plan is stored under its own digest. Change a file in the bank and you get a new object; change
   nothing and everything is reused.
5. The seed acquires the assembler, then has it build the two layers. Wheels are checked against their
   `RECORD` digests before a byte is written.

If the bank cannot satisfy the declaration, you get the reason and nothing changes, `manifest.json`
included.

## More views from one bank

```sh
plot compose old '{"bank":"seeds","python":["flask==3.0.3"]}'
plot run old python -c 'import importlib.metadata as m; print(m.version("flask"))'
```

A named view is built beside the default one and shares whatever it can. Only the default view's recipes
stay in `manifest.json`.

## Limits

- One version of a Python package per view. If two packages disagree, pin the version yourself; Plot does
  not backtrack. A dependency it cannot evaluate fails the plan instead of being skipped.
- No source builds: the bank needs wheels.
- Node layers are reached through `NODE_PATH`, so `require()` works and ESM `import` does not.
- npm `bin` commands are not linked; run them as `plot run default node '${cap:npm}/node_modules/…'`.
- Copying `node_modules` leaves out nested `node_modules` (version conflicts). Add those packages with
  `npm pack` if the plan says they are missing.
