# Security

## The one paragraph

**Plot runs native code with the full authority of the user who runs it.** It is not a sandbox,
container or VM. Anything a manifest, a view, a job or a session runs can read and write what that
user can, use the network, and start processes. That holds whether the caller is you, a script or
an AI agent. Plot requires every root to declare `"execution": "trusted"` so this is never implicit.
Run it, or hand it to an agent, only where that is acceptable.

## What Plot does enforce

- **Archives:** extraction refuses path traversal, absolute paths, duplicate entries, links that
  escape, special files, and oversized or overlong archives. A symlink is judged by where it finally
  lands, which must be inside the object.
- **Downloads and wheels:** SHA-256 pins where given; wheels are checked against their RECORD
  digests before anything is written; a changed offline bank is refused.
- **Job runner endpoints:** loopback only, random per-service and per-worker tokens, bounded frame
  size and connection count.
- **Composition:** planning and assembling a bank never runs package code or lifecycle scripts. Running
  what you composed does, like running anything else.
- **Signals:** Plot only signals processes it started and still holds a handle to. It never
  signals a PID read from disk.
- **Files:** job records and runner state are written with private permissions (0600/0700).

## What it doesn't do

- No filesystem, network or syscall confinement. `permissions.fs` in a manifest is a declaration.
- No CPU, memory or disk quotas.
- No verification of who wrote a recipe. A manifest is code; review it like code.
- No protection for secrets in your environment: job records keep the environment a job was
  submitted with. Don't publish `.grave/resident/jobs`, and don't paste runner tokens into prompts
  or logs.

## Agents

An agent with Plot (through MCP, the skill file or a shell) can do anything listed in the first
paragraph, unattended. Good homes for that: a dedicated user account, a VM, a disposable VPS, or a
container you control. Plot works inside all of them.

## Reporting

If you find a way to make Plot do something outside what this file says it does (for example, an
archive that escapes extraction, or cleanup that deletes a pinned object), that's a real bug.
Contact the maintainer through the repository's profile.
