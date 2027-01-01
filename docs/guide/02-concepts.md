# Concepts

Plot is not a package manager with environments bolted on. It is one idea repeated: **a small thing acquires
capability, and what it acquired acquires the next.** Seven words cover it: **seed, root, grave, capability,
view, bank, and the ways to run**.

```mermaid
flowchart TD
  S[seed<br/>main.js · 9,060 B] -->|acquires| R[CPython<br/>pinned, sha256]
  S -->|acquires| A[assembler<br/>a Plot tool, in the grave]
  B[(bank<br/>wheels · npm · archives)] --> A
  R --> L[package layers]
  A --> L
  L -->|bound into| V[view]
  V --> F[plot run]
  V --> J[plot job<br/>outlives you]
  V --> SE[plot session<br/>keeps state]
```

## Seed

The permanent part of Plot: one file of plain Node, 9,060 bytes, with a hard ceiling of 9,063.
It reads recipes, plans what's needed, builds what's missing, and runs commands. It cannot grow,
so everything else Plot can do lives outside it as capabilities.

## Root

A folder with a `manifest.json` (the recipes) and a `.grave/` (what's been built). There are two
kinds, and both are first class:

| | Global root | Project root |
| --- | --- | --- |
| Where | `~/.plot/global` | `<project>/.plot` |
| Made by | first use, or `plot init --global` | `plot init` in the project |
| Best for | Sharing one Python and one copy of each package across many projects | Keeping a project's environments, jobs and sessions with the project |

<a id="roots"></a>
Plot picks a root in this order: `--root DIR`, then `--global`, then `$PLOT_ROOT`, then the nearest
`.plot/` above your current folder, then the global root. `plot which` tells you which one won.
Put `--global` before the subcommand: `plot --global env list`.

Objects are reused **within** a root, never across roots. `~/.plot/registry.json` is just an index
so `plot roots` and `plot maintain` can find them; delete it and every root still works.

## Grave

Where everything Plot builds lives, one folder per **object** in `.grave/objects/`. An object
becomes visible only when its last file, a small record called `.plot.json`, is written. If an
install dies halfway, there's no record, so the half-built folder is never used. This is
**complete or invisible**.

```
.plot/
  manifest.json
  .grave/
    objects/
      python-rK2o0O/            one runtime for this root
      python-packages-uPSnVA/   rich 13.9.4
      python-packages-AvapSS/   rich 13.9.4 + pygments 2.18.0
      ripgrep-2wYsoi/           a pinned tool
    envs/dev.json               a view
    work/dev/                   dev's writable state ($PLOT_STATE)
```

Treat objects as read-only. Write to `$PLOT_STATE` instead; every view gets its own.

## Capability

A recipe in `manifest.json` that says how to make one thing. The seed knows how to acquire a Python runtime
and a Python package set; anything else is a few literal commands, which may use what earlier recipes acquired:

```json
"ripgrep": {
  "on": { "linux/arm64": {
    "install": [ {"cmd": "curl", "args": ["-fsSLo", "rg.tgz", "https://…/ripgrep-14.1.1-aarch64-unknown-linux-gnu.tar.gz"]},
                 {"cmd": "sh", "args": ["-c", "echo '<sha256>  rg.tgz' | sha256sum -c - && tar xzf rg.tgz --strip-components=1"]} ],
    "check":   [ {"cmd": "./rg", "args": ["--version"]} ] } }
}
```

- `install` runs inside a fresh, empty folder that becomes the object.
- `check` must pass or the object is thrown away.
- `needs` lists other capabilities to build first.
- `on` picks a recipe per host (`linux/arm64`, then `linux`, then `*`).
- `${stage}` is the folder being built, `${cap:NAME}` is another capability's object, `${root}` is the root.

An object's **identity** is its recipe, the host, and the identities of what it needs. Same recipe
on the same host means the same object, so it's reused. Change one character and you get a new
object; the old one stays until you prune it.

## View

A named environment: a small file that points at a set of objects. Making a view never copies
anything. Two views asking for the same packages share them; a view asking for a new combination
gets a new package layer and reuses the runtime.

## Seeds and the bank

You rarely write those recipes by hand for packages. A `seeds` declaration names what you want, and
`plot compose` writes the recipes: runtime, assembler, Python layer, npm layer. The **bank** is the folder of
raw material they draw from. See [Seed bank](08-seed-bank.md).

## Running: foreground, jobs, sessions

| | `plot run` | `plot job` | `plot session` |
| --- | --- | --- | --- |
| Lives | while your command runs | until it finishes, whatever happens to your terminal | until you close it |
| State | none | none: every job starts clean | kept between calls |
| Good for | scripts, tests, builds | long builds, training, scrapes, anything you'd tmux | data work, warm clients, notebook-like work |

Jobs and sessions are deliberately separate. A job never runs inside a session's memory, so a
job's result can't depend on what someone typed into a REPL earlier.

**Pins** protect what's in use. Running a view writes a pin first; `plot maintain` will never delete
a pinned object. Cleanup is always a dry run until you add `--apply`.

## Next

[Seed bank](08-seed-bank.md) · [Recipes](03-recipes.md) · [How it works](06-how-it-works.md)
