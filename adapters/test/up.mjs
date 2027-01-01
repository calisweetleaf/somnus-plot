// `plot up` and the shippable folder, run for real. The demo acquires Plot's pinned CPython (one download);
// the host-interpreter route is exercised up to its offline refusal.
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'plot-up-')));
const shipped = path.join(tmp, 'pack'), env = { ...process.env, PLOT_HOME: path.join(tmp, 'home') };
delete env.PLOT_ROOT;
let passed = 0, total = 0;
const test = (name, body) => {
  total++;
  try { body(); passed++; console.log('ok ' + name); } catch (e) { console.log('FAIL ' + name + ': ' + e.message); }
};
const run = (cmd, args, options = {}) => spawnSync(cmd, args, { encoding: 'utf8', env, ...options });
const summary = r => JSON.parse(r.stdout.trim().split('\n').pop());
const dir = (name, manifest) => {
  const d = path.join(tmp, name);
  fs.mkdirSync(d);
  if (manifest) fs.writeFileSync(path.join(d, 'manifest.json'), JSON.stringify(manifest));
  return d;
};
const withPython = { id: 't', hosts: ['node'], execution: 'trusted', permissions: { spawn: true },
  tenants: { python: { depth: 'shallow', packages: [] } }, steps: [{ cmd: 'python', args: ['-c', 'print(6 * 7)'] }] };
const up = (...args) => run(path.join(shipped, 'up'), args);

test('pack writes a folder that verifies, and a changed file is named', () => {
  const made = run(process.execPath, [path.join(repo, 'scripts/pack.mjs'), shipped]);
  assert.equal(made.status, 0, made.stderr);
  const check = () => run(process.execPath, [path.join(repo, 'scripts/pack.mjs'), '--verify', shipped]);
  assert.equal(summary(check()).ok, true);
  const main = path.join(shipped, 'main.js'), original = fs.readFileSync(main);
  fs.appendFileSync(main, '\n//');
  const changed = check();
  assert.equal(changed.status, 1);
  assert.deepEqual(summary(changed).changed, ['main.js']);
  fs.writeFileSync(main, original);
  assert.ok(!fs.existsSync(path.join(shipped, 'tests')));
});

test('./up in the shipped folder runs the demo', () => {
  const r = up(shipped);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /Node consumed/);
  assert.equal(summary(r).via, 'manifest');
  assert.equal(summary(r).python, 'acquired');
  const view = JSON.parse(fs.readFileSync(path.join(shipped, '.grave/envs/default.json'), 'utf8'));
  assert.ok(view.python.startsWith(path.join(shipped, '.grave', 'objects')), 'the demo runs on a grave object: ' + view.python);
});

test('an empty project gets a .plot once and reuses it', () => {
  const d = dir('project');
  assert.equal(summary(up(d)).via, 'created');
  assert.ok(fs.existsSync(path.join(d, '.plot/manifest.json')));
  assert.equal(summary(up(d)).via, 'project');
});

test("another program's manifest.json is left alone", () => {
  const theirs = { manifest_version: 3, name: 'extension' }, d = dir('extension', theirs);
  assert.equal(summary(up(d)).via, 'created');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'manifest.json'))), theirs);
});

test('--no-run builds the view and runs nothing; a failing step is the exit code', () => {
  const d = dir('steps', { ...withPython, steps: [{ cmd: process.execPath, args: ['-e', 'process.exit(7)'] }] });
  const built = up(d, '--no-run');
  assert.equal(built.status, 0, built.stderr);
  assert.equal(summary(built).steps, 0);
  const ran = up(d);
  assert.equal(ran.status, 7);
  assert.equal(summary(ran).ok, false);
});

test('without a usable Python, offline and no kit: refused with the reason, nothing built', () => {
  const bin = dir('only-node');
  fs.symlinkSync(process.execPath, path.join(bin, 'node'));
  const d = dir('no-python', withPython);
  const r = run(process.execPath, [path.join(shipped, 'adapters/cli/plot.mjs'), 'up', d, '--offline'], { env: { ...env, PATH: bin } });
  assert.equal(r.status, 1);
  assert.match(r.stderr, /no usable Python/);
  assert.match(r.stderr, /offline and no kit carries/);
  assert.ok(!fs.existsSync(path.join(d, '.grave/envs')));
});

fs.rmSync(tmp, { recursive: true, force: true });
console.log(`${passed}/${total} up checks`);
if (passed !== total) process.exitCode = 1;
