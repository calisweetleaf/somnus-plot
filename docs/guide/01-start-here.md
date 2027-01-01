# Start here

Five minutes, one project. The seed acquires everything, Python included.

> Commands below were run on Linux x64, 2027-01-01. Output is JSON so scripts and agents can read it;
> it's trimmed here.

## 1. Link the `plot` command

You need **Node 22+**. Nothing is downloaded from npm: the command has zero dependencies.

```sh
git clone https://github.com/calisweetleaf/somnus-plot && cd somnus-plot
npm install -g ./adapters
plot doctor
```

<a id="no-node"></a>
**No Node on the machine?** `./up my-project` (Windows: `.\up.ps1`) fetches a pinned, checksum-verified
Node into `.grave/host/` first and then does the same thing. No sudo.

## 2. Give a project its own plot

```sh
cd ~/my-project
plot init
```

That `.plot/` folder is the project's **root**: its recipes (`manifest.json`) and its **grave**
(everything Plot acquires). Outside any project, Plot uses one shared global root in `~/.plot/global`.

## 3. Declare what you need

```sh
plot compose default '{"python":["rich==13.9.4"]}'
```

The first time, the seed downloads a pinned CPython, checks its sha256, unpacks it into the grave, and
has that CPython's own pip fetch `rich` into its own layer (about 5 seconds here). No Python on your
machine is used. Run it again and nothing is acquired (about 0.06 seconds).

The declaration is saved as `seeds` in `.plot/manifest.json`, so `plot up` rebuilds it anywhere.

## 4. Run in it

```sh
plot run default python script.py --flag     # your folder, as you'd expect
plot run default python -m pytest tests
plot run default python                      # a console with the packages loaded
```

No activation step and nothing to deactivate.

## 5. Run something that outlives your terminal

```sh
plot job start
plot job submit default python -c 'import time; time.sleep(60); print("done")'
# → {"id": "60b8d9a5-…", "state": "submitted", "claimed": true, …}
```

Close the terminal. Open a new one later:

```sh
plot job inspect 60b8d9a5-…        # state: succeeded, exitCode: 0
plot job output 60b8d9a5-…
```

Jobs start in the plot root, not your folder: pass absolute paths. `plot job stop` stops the runner; jobs
already running keep going.

## 6. Keep a console warm

```sh
plot session open lab --view default
plot session exec lab python 'x = 41'
plot session exec lab python 'x + 1'          # → "result": "42"
plot session close lab
```

The variables live in a background process, so any terminal, or an agent, can pick the session up. If that
process dies, Plot says the state is **lost**. It never quietly restarts you with an empty one.

## 7. Look around, clean up

```sh
plot env list          # views in this root
plot roots             # every root on this machine
plot maintain          # what could be deleted (dry run)
plot maintain --apply --max-age-days 30
```

## Next

- [Seed bank](08-seed-bank.md): the same thing with no network, npm packages included
- [Recipes](03-recipes.md): your own tools, several versions, long jobs
- [For agents](04-agents.md)
