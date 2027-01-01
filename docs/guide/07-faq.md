# FAQ

**Is this a venv manager?**
No. Nothing here creates a virtual environment. The seed acquires a standalone CPython, and packages are
separate layers that a view binds together. Python is one capability among any number.

**Why not uv?**
uv is a far better Python installer than Plot will ever be, and Plot doesn't try to be one. Plot is about
acquisition composing from a very small start: runtimes, tools, Python and Node packages in one model, from
one 9 KB file, with or without a network.

**Why not Docker?**
Docker isolates. Plot doesn't. Plot builds environments natively on your machine, in milliseconds
when they already exist, with no daemon, image or root. If you need isolation, use Docker. If you
need fast reusable environments on a machine you already trust, Plot is the lighter experiment.

**Why not Nix or Guix?**
Same family of idea (build things once, identify them by how they were made, never mutate them),
far smaller ambition. Nix is a language, an OS and a binary cache. Plot is a 9 KB seed and some
JSON recipes, with no store-wide guarantees and no reproducibility across machines.

**Is it safe?**
It's as safe as running the commands yourself, because that's what it does. It's not a sandbox.
See [SECURITY.md](../../SECURITY.md).

**Can I let an AI agent use it?**
Yes, that's half of why it exists. Do it on a machine or account where "the agent can run anything
I can" is acceptable. See [For agents](04-agents.md).

**Does it work on my Mac / Windows / phone?**
Composing packages, jobs and sessions pass on macOS and Windows CI runners; daily use is untried. Android
has never been run. See
[Hosts](05-hosts.md).

**Why is the core capped at 9,063 bytes?**
Pressure. A cap you can't negotiate forces every feature to live outside the core as something
built on demand. It's the experiment's central constraint, not a gimmick.

**Why "grave"?**
Things are planted there and stay buried until something needs them. It's a plot.

**Where does my data go?**
Nowhere. There's no telemetry, no account and no hosted service. Downloads happen only when a recipe
you wrote asks for one.

**Why can't my job find `script.py`?**
Jobs and sessions start in the plot root. Pass an absolute path. `plot run` uses your folder.

**How do I uninstall it?**
`npm uninstall -g somnus-plot-cli`, then delete `~/.plot` and any `.plot/` folders in your projects.
Nothing else was touched.

**Is this production-ready?**
No. It's an experiment that works, with its gaps written down.
