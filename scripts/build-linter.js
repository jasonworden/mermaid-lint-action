#!/usr/bin/env node
'use strict';

/**
 * Bundles the linter into dist/linter/, so the action runs it without
 * downloading anything.
 *
 * One bundle per package, in a node_modules layout, rather than a single
 * file: core finds mermaid with `require.resolve('mermaid')`, reads the
 * versions of itself and of mermaid from the package.json above each, and the
 * CLI reads its own from `../package.json`. Keeping the three as packages
 * lets all of that work with no patches. Everything else they depend on is
 * inlined.
 *
 * Versions come from package-lock.json, through node_modules. The output is
 * not minified, so that a reviewer can read it.
 *
 * Run: npm run build (or, checked against git, npm run verify-dist)
 */

const { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { dirname, join, relative, resolve, sep } = require('node:path');
const esbuild = require('esbuild');

const root = resolve(__dirname, '..');
const outRoot = join(root, 'dist', 'linter');

const PACKAGES = [
  { name: '@mermaid-lint/cli', entry: 'dist/cli.js', external: ['@mermaid-lint/core'] },
  { name: '@mermaid-lint/core', entry: 'dist/index.js', external: ['mermaid'] },
  // Split, so a run loads only the diagram types it meets, as from npm.
  { name: 'mermaid', entry: 'dist/index.js', external: [], splitting: true },
];

// CommonJS dependencies (fast-glob, micromatch) call `require` for Node's own
// modules, which an ES module does not have.
const REQUIRE_BANNER = "import { createRequire as __createRequire } from 'node:module';\n"
  + 'const require = __createRequire(import.meta.url);';

/**
 * The folder of the installed package that `file` belongs to.
 *
 * @param {string} file
 */
function packageDirOf(file) {
  const parts = file.split(sep);
  const at = parts.lastIndexOf('node_modules');
  if (at === -1) return undefined;
  const depth = parts[at + 1].startsWith('@') ? 3 : 2;
  return parts.slice(0, at + depth).join(sep);
}

/**
 * @param {{name: string, entry: string, external: string[], splitting?: boolean}} options
 * @returns {Promise<string[]>} the folders of every package that was inlined
 */
async function bundle({ name, entry, external, splitting = false }) {
  const from = join(root, 'node_modules', name);
  const to = join(outRoot, 'node_modules', name);
  const pkg = JSON.parse(readFileSync(join(from, 'package.json'), 'utf8'));
  const result = await esbuild.build({
    absWorkingDir: root,
    entryPoints: [join(from, entry)],
    outdir: join(to, dirname(entry)),
    outbase: join(from, dirname(entry)),
    bundle: true,
    splitting,
    chunkNames: 'chunks/[name]-[hash]',
    external,
    format: 'esm',
    platform: 'node',
    target: 'node22',
    legalComments: 'inline',
    banner: { js: REQUIRE_BANNER },
    metafile: true,
    logLevel: 'warning',
  });
  const { version, license, repository } = pkg;
  writeFileSync(join(to, 'package.json'), `${JSON.stringify(
    { name, version, license, repository, type: 'module', exports: `./${entry}` }, null, 2,
  )}\n`);
  return Object.keys(result.metafile.inputs)
    .map((f) => packageDirOf(resolve(root, f)))
    .filter((dir) => dir !== undefined);
}

/**
 * Every license the bundle redistributes; fails when a package has none.
 *
 * @param {string[]} dirs
 */
function licenses(dirs) {
  const seen = new Map();
  for (const dir of dirs) {
    const pkg = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    seen.set(`${pkg.name}@${pkg.version}`, { dir, pkg });
  }
  return [...seen.keys()].sort().map((id) => {
    const { dir, pkg } = seen.get(id);
    const files = readdirSync(dir).filter((f) => /^(licen[cs]e|notice|third_party_notices)/i.test(f)).sort();
    const own = pkg.name.startsWith('@mermaid-lint/') ? [join(root, 'LICENSE')] : [];
    const paths = files.length ? files.map((f) => join(dir, f)) : own;
    if (!paths.length) throw new Error(`${id} ships no license file (${relative(root, dir)})`);
    const text = paths.map((p) => readFileSync(p, 'utf8').replaceAll('\r\n', '\n').trim()).join('\n\n');
    return `${'='.repeat(78)}\n${id}\n${'='.repeat(78)}\n\n${text}\n`;
  }).join('\n');
}

async function main() {
  // Emptied first: chunk names carry a hash, so old ones would pile up.
  if (existsSync(outRoot)) rmSync(outRoot, { recursive: true });
  mkdirSync(outRoot, { recursive: true });
  const dirs = (await Promise.all(PACKAGES.map(bundle))).flat();
  writeFileSync(join(outRoot, 'LICENSES.txt'), licenses(dirs));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
