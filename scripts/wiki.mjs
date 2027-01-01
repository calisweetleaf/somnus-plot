#!/usr/bin/env node
// docs/guide/ is the source of the GitHub wiki.  node scripts/wiki.mjs OUT
// Writes each page into OUT (a clone of <repo>.wiki.git): README.md becomes Home.md, links between
// pages lose their .md, and links into the repository become absolute.
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const guide = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'guide');
const blob = `https://github.com/${process.env.GITHUB_REPOSITORY || 'calisweetleaf/somnus-plot'}/blob/main/`;
const out = process.argv[2];
if (!out) { process.stderr.write('usage: node scripts/wiki.mjs OUT\n'); process.exit(2); }

const page = name => name === 'README' ? 'Home' : name;
const link = target => {
  if (/^([a-z]+:|#)/i.test(target)) return target;
  const [file, anchor] = target.split('#'), hash = anchor ? '#' + anchor : '';
  if (!file.startsWith('..')) return page(file.replace(/\.md$/, '')) + hash;
  return blob + path.posix.normalize(path.posix.join('docs/guide', file)) + hash;
};

fs.mkdirSync(out, { recursive: true });
const pages = fs.readdirSync(guide).filter(n => n.endsWith('.md')).sort();
for (const name of pages) {
  const text = fs.readFileSync(path.join(guide, name), 'utf8').replace(/\]\(([^)\s]+)\)/g, (_, target) => `](${link(target)})`);
  fs.writeFileSync(path.join(out, page(name.slice(0, -3)) + '.md'), text);
}
process.stdout.write(JSON.stringify({ out, pages: pages.length }) + '\n');
