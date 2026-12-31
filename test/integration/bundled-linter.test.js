'use strict';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

// The default version must run from the files in dist/ alone: no npm, no
// npx, no network. These tests copy dist/ out of the checkout, so it cannot
// lean on this repository's node_modules, and put an `npx` on PATH that
// records any call.

const root = resolve(__dirname, '..', '..');
const VERSION = require('../../package.json').devDependencies['@mermaid-lint/cli'];

let dir;
let project;
before(() => {
  dir = realpathSync(mkdtempSync(join(tmpdir(), 'mermaid-lint-action-')));
  cpSync(join(root, 'dist'), join(dir, 'action', 'dist'), { recursive: true });
  mkdirSync(join(dir, 'bin'));
  writeFileSync(join(dir, 'bin', 'npx'), `#!/bin/sh\necho "$@" >> "${join(dir, 'npx-calls')}"\nexit 97\n`, { mode: 0o755 });
  project = join(dir, 'project');
  mkdirSync(project);
});
after(() => rmSync(dir, { recursive: true, force: true }));

function npxCalls() {
  try {
    return readFileSync(join(dir, 'npx-calls'), 'utf8');
  } catch {
    return '';
  }
}

function runAction({ files, version = VERSION, node = process.execPath }) {
  const res = spawnSync(node, [join(dir, 'action', 'dist', 'index.mjs')], {
    cwd: project,
    encoding: 'utf8',
    env: {
      // git is needed to list the project's files; node is not on PATH.
      PATH: `${join(dir, 'bin')}:/usr/bin:/bin`,
      HOME: dir,
      'INPUT_FILES': files,
      'INPUT_STRICT': 'false',
      'INPUT_VERSION': version,
      'INPUT_WORKING-DIRECTORY': '.',
    },
  });
  return { stdout: res.stdout, status: res.status };
}

const md = (body) => `# Doc\n\n\`\`\`mermaid\n${body}\n\`\`\`\n`;

test('the default version runs without npx or anything outside dist/', () => {
  writeFileSync(join(project, 'good.md'), md('flowchart LR\n  A --> B'));
  const { stdout, status } = runAction({ files: 'good.md' });
  assert.equal(status, 0, stdout);
  assert.match(stdout, /Checked 1 diagram\(s\) in 1 file\(s\)/);
  assert.equal(npxCalls(), '');
});

// A self-hosted runner can sit under a path with a space in it, and the
// action starts the linter with the Node it runs on. A copy, because a
// symlink would be resolved back to the real path.
test('a Node under a path with a space in it still runs the bundled linter', () => {
  const node = join(dir, 'my runner', 'node');
  mkdirSync(join(dir, 'my runner'));
  cpSync(process.execPath, node);
  const { stdout, status } = runAction({ files: 'good.md', node });
  assert.equal(status, 0, stdout);
  assert.match(stdout, /Checked 1 diagram\(s\) in 1 file\(s\)/);
});

test('a broken diagram still fails, with an annotation', () => {
  writeFileSync(join(project, 'bad.md'), md('flowchart LR\n  A[a (b)] --> C'));
  const { stdout, status } = runAction({ files: 'bad.md' });
  assert.equal(status, 1, stdout);
  assert.match(stdout, /^::error file=bad\.md,line=5::/m);
});

test('"mermaid": "project" still loads the project\'s own mermaid', () => {
  const own = join(dir, 'own');
  mkdirSync(join(own, 'node_modules'), { recursive: true });
  // A copy that identifies itself by failing: the bundled one would pass.
  const pkg = join(own, 'node_modules', 'mermaid');
  mkdirSync(pkg);
  writeFileSync(join(pkg, 'package.json'), '{"name":"mermaid","version":"13.0.0","type":"module","exports":"./i.js"}');
  writeFileSync(join(pkg, 'i.js'), 'export const createMermaid = undefined;\n');
  writeFileSync(join(own, '.mermaidlintrc.json'), '{"mermaid":"project"}');
  writeFileSync(join(own, 'a.md'), md('flowchart LR\n  A --> B'));
  const previous = project;
  project = own;
  try {
    const { stdout, status } = runAction({ files: 'a.md' });
    assert.equal(status, 1, stdout);
    assert.match(stdout, /does not export createMermaid/);
  } finally {
    project = previous;
  }
});

test('another version still goes through npx', () => {
  runAction({ files: 'good.md', version: '0.88.0' });
  assert.match(npxCalls(), /^--yes @mermaid-lint\/cli@0\.88\.0 --format json good\.md$/m);
});
