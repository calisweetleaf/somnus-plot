#!/usr/bin/env node
// Run `plot up` on the demo with nothing but Node on PATH, so Python has to be fetched.
// Used by .github/workflows/gate.yml on each host family; safe to run by hand.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bin = fs.mkdtempSync(path.join(os.tmpdir(), 'plot-only-node-'));
const node = path.join(bin, path.basename(process.execPath));
process.platform === 'win32' ? fs.copyFileSync(process.execPath, node) : fs.symlinkSync(process.execPath, node);
// Windows spells the variable `Path`; drop every spelling before setting one.
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => key.toUpperCase() !== 'PATH'));
for (const stale of ['.grave', 'data.json']) fs.rmSync(path.join(root, stale), { recursive: true, force: true });

const r = spawnSync(node, [path.join(root, 'adapters/cli/plot.mjs'), 'up', root],
  { env: { ...env, PATH: bin }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] });
process.stdout.write(r.stdout ?? '');
fs.rmSync(bin, { recursive: true, force: true });
let summary = {};
try { summary = JSON.parse(r.stdout.trim().split('\n').pop()); } catch {}
if (r.status !== 0 || summary.python !== 'acquired') {
  process.stderr.write(`expected a fetched Python and exit 0; got python=${summary.python} exit=${r.status}\n`);
  process.exitCode = 1;
}
