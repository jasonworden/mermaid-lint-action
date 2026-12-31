'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');

const root = resolve(__dirname, '..');
const read = (path) => readFileSync(resolve(root, path), 'utf8');
const bundled = () => JSON.parse(read('dist/linter/node_modules/@mermaid-lint/cli/package.json')).version;

// The action runs its bundled linter only when `version` equals the bundled
// version. Were these to drift apart, the default would quietly fall back to
// npx: green tests, and a download in every consumer's job.
test('the bundled linter is the version package.json pins, exactly', () => {
  assert.equal(JSON.parse(read('package.json')).devDependencies['@mermaid-lint/cli'], bundled());
});

test('the default of the `version` input is the bundled version', () => {
  const block = /\n  version:\n[\s\S]*?\n    default: '([^']*)'/.exec(read('action.yml'));
  assert.equal(block?.[1], bundled());
});

test('the README names the bundled version as the default', () => {
  assert.match(read('README.md'), new RegExp(`\\| \`version\` \\| No \\| \`${bundled().replaceAll('.', '\\.')}\` \\|`));
});
