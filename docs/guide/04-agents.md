# For agents

Plot gives a coding agent the three things it usually fakes: an environment it doesn't rebuild
every turn, work that keeps running after its turn ends, and memory (a live REPL) that survives
between turns and says so honestly when it doesn't.

Agents and humans use the **same verbs and the same root rules**. The agent surfaces are thin
layers over the `plot` CLI, never a second implementation.

> Read [SECURITY.md](../../SECURITY.md) first. An agent with Plot can run anything the user
> running it can.

## Option 1: MCP (Claude Code, Codex, OpenCode, any stdio MCP client)

After `npm install -g ./adapters`:

```json
{ "mcpServers": { "plot": { "command": "plot-mcp" } } }
```

21 tools, each one a child run of the `plot` CLI:

| Group | Tools |
| --- | --- |
| Where am I | `plot_doctor`, `plot_roots`, `plot_which`, `plot_init` |
| One step | `plot_up`, `plot_compose` |
| Environments | `plot_env_list`, `plot_env_show`, `plot_env_make`, `plot_run`, `plot_plan_closure` |
| Background jobs | `plot_resident` (start/stop), `plot_job_submit`, `plot_job_inspect`, `plot_job_output`, `plot_job_cancel` |
| Sessions | `plot_session_open`, `plot_session_exec`, `plot_session_inspect`, `plot_session_close` |
| Cleanup | `plot_maintain` |

Every tool accepts optional `root`, `global` and `cwd` (the folder to resolve the root from).
Read-only tools are marked `readOnlyHint`; `plot_maintain`, `plot_job_cancel` and
`plot_session_close` are marked `destructiveHint`. A failing command comes back as a normal tool
result with `isError: true` and the error text, never as a protocol failure.

Tested: 12/12 protocol and tool checks on Linux x64, Node 22 (2027-01-01).

## Option 2: the skill file

Agents without MCP get [`adapters/skills/plot/SKILL.md`](../../adapters/skills/plot/SKILL.md): a
one-page note on when to reach for Plot and the handful of commands that matter. Drop it wherever
your agent reads skills or instructions.

## Option 3: just the CLI

Every command prints JSON on stdout. Failures print `{"error": …}` on stderr and exit 1. An agent
with a shell needs nothing else.

## Patterns that work well

**Compose once, reuse forever.** Name views by purpose (`analysis`, `scraper`), not by turn.
Asking for an existing combination returns in tens of milliseconds.

**Submit, then poll.** For anything longer than a turn: `plot_job_submit` returns an id right away,
after a worker has durably claimed the job. Check with `plot_job_inspect`, read with
`plot_job_output`.

**Retry safely.** `plot session exec … --rid R` with the same `R` returns the recorded turn instead
of running the code twice. Jobs submitted with your own id behave the same way.

**Trust "lost".** If a session's process died, the next call reports the state as lost. Open a new
session and rebuild state; don't assume old variables exist.

## What an agent can't do with Plot

- Contain itself. There's no confinement, no quotas, no network policy.
- Survive a host reboot with a session's memory intact (sessions are processes).
- Move a root to another machine and keep using its objects.
- Edit objects in the grave safely. They're shared; write to `$PLOT_STATE`.
