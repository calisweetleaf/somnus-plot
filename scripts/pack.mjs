#!/usr/bin/env node
// The shippable Plot folder, and its description.
//   node scripts/pack.mjs OUT             copy what ships into an empty OUT and write OUT/pack.json
//   node scripts/pack.mjs --verify DIR    check every file pack.json names
// pack.json lists each file with its size and sha256. It does not sign them: compare the printed
// digest of pack.json with one obtained from somewhere you trust.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Everything that ships. Tests, evidence, design documents and history stay behind.
const SHIPS = ['up', 'up.ps1', 'main.js', 'manifest.json', 'package.json', 'README.md', 'capabilities',
  'bootstrap/plot.sh', 'bootstrap/plot.ps1', 'bootstrap/recipes',
  'adapters/README.md', 'adapters/package.json', 'adapters/cli', 'adapters/mcp', 'adapters/skills'];

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const die = message => { process.stderr.write(message + '\n'); process.exit(1); };
const files = (base, rel) => fs.statSync(path.join(base, rel)).isDirectory()
  ? fs.readdirSync(path.join(base, rel)).sort().flatMap(name => files(base, `${rel}/${name}`))
  : [rel];

function pack(out) {
  if (fs.existsSync(out) && fs.readdirSync(out).length) die(`not empty: ${out}`);
  const list = SHIPS.flatMap(rel => files(root, rel)).map(rel => {
    const bytes = fs.readFileSync(path.join(root, rel)), to = path.join(out, rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(root, rel), to);
    fs.chmodSync(to, fs.statSync(path.join(root, rel)).mode & 0o755);
    return { path: rel, bytes: bytes.length, sha256: sha256(bytes) };
  });
  const about = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  const description = JSON.stringify({
    schema: 'plot.pack/1', name: about.name, version: about.version,
    entry: { posix: './up', windows: 'up.ps1' }, needs: ['sh and curl or wget, or Node 22+'],
    execution: 'trusted native code; not a sandbox', files: list,
  }, null, 2) + '\n';
  fs.writeFileSync(path.join(out, 'pack.json'), description);
  return { out, files: list.length, bytes: list.reduce((sum, f) => sum + f.bytes, 0), packSha256: sha256(description) };
}

function verify(dir) {
  const description = fs.readFileSync(path.join(dir, 'pack.json')), about = JSON.parse(description);
  if (about.schema !== 'plot.pack/1') die('not a plot pack');
  const bad = about.files.filter(f => {
    try { return sha256(fs.readFileSync(path.join(dir, f.path))) !== f.sha256; } catch { return true; }
  }).map(f => f.path);
  return { ok: !bad.length, files: about.files.length, changed: bad, packSha256: sha256(description) };
}

const [first, second] = process.argv.slice(2);
if (!first || (first === '--verify' && !second)) die('usage: node scripts/pack.mjs OUT | --verify DIR');
const result = first === '--verify' ? verify(path.resolve(second)) : pack(path.resolve(first));
process.stdout.write(JSON.stringify(result) + '\n');
if (result.ok === false) process.exitCode = 1;
