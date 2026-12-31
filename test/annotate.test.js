'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { buildAnnotations } = require('../src/annotate.js');

// ---------------------------------------------------------------------------
// Line-number conventions. The CLI has changed these twice (see CONVENTIONS in
// src/annotate.js); buildAnnotations picks one from `results.version`.
//
// Legacy, captured from real `@mermaid-lint/cli@0.35.1` output. The CLI
// reports two different offsets and they do NOT agree:
//
//   error.line    0-indexed within the diagram body
//   warning.line  1-indexed within the diagram body
//
// `diagram.line` is the line of the opening ``` fence in both cases, so:
//
//   error   -> file line = diagram.line + error.line + 1
//   warning -> file line = diagram.line + warning.line
//
// The payloads below are verbatim CLI output, kept as literals so this file
// stays offline and fast. They are illustrative, not tied to any fixture —
// test/integration/annotations.test.js is what checks the conventions against
// the real CLI. Don't "simplify" the two formulas into one; they differ.
// ---------------------------------------------------------------------------

const realError = {
  version: '0.35.1',
  files: [
    {
      path: 'deep.md',
      diagrams: [
        {
          line: 5,
          col: 1,
          type: 'flowchart',
          ok: false,
          warnings: [],
          error: { message: "Expecting 'LINK', got 'MINUS'", line: 3, col: 6 },
        },
      ],
    },
  ],
  summary: { files: 1, diagrams: 1, ok: 0, errors: 1, warnings: 0, types: { flowchart: 1 } },
};

const realWarning = {
  version: '0.35.1',
  files: [
    {
      path: 'warn.md',
      diagrams: [
        {
          line: 4,
          col: 1,
          type: 'flowchart',
          ok: true,
          warnings: [
            {
              rule: 'duplicate-ids',
              severity: 'error',
              message: 'node "A" declared with label "First" (line 2) and "Duplicate Label" (line 3)',
              line: 3,
            },
          ],
        },
      ],
    },
  ],
  summary: { files: 1, diagrams: 1, ok: 1, errors: 0, warnings: 1, types: { flowchart: 1 } },
};

const clean = {
  files: [
    {
      path: 'docs/api.md',
      diagrams: [{ line: 10, col: 1, type: 'flowchart', ok: true, warnings: [] }],
    },
  ],
  summary: { files: 1, diagrams: 1, ok: 1, errors: 0, warnings: 0, types: {} },
};

/**
 * Wraps diagrams in the surrounding result shape, so each edge-case test below
 * shows only the diagram it is actually about.
 */
const resultOf = (path, ...diagrams) => ({ version: '0.35.1', files: [{ path, diagrams }], summary: {} });

test('clean result produces no annotations', () => {
  const { errors, warnings } = buildAnnotations(clean);
  assert.equal(errors.length, 0);
  assert.equal(warnings.length, 0);
});

test('error annotation lands on the real source line (0-indexed error.line)', () => {
  const { errors } = buildAnnotations(realError);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].file, 'deep.md');
  // fence at 5, error.line 3 is 0-indexed within the body -> file line 9
  assert.equal(errors[0].startLine, 9);
});

// Note there is no strict argument: the CLI exits non-zero for a warning whose
// rule severity is "error" (duplicate-ids does) with or without --strict, so
// gating annotations on it would leave that run failing with nothing to read.
test('warning annotation lands on the real source line (1-indexed warning.line)', () => {
  const { warnings } = buildAnnotations(realWarning);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].file, 'warn.md');
  assert.match(warnings[0].message, /^duplicate-ids: /);
  // fence at 4, warning.line 3 is 1-indexed within the body -> file line 7
  assert.equal(warnings[0].startLine, 7);
});

test('error with no line falls back to the fence line, not fence+1', () => {
  const result = resultOf('a.md', { line: 5, ok: false, error: { message: 'bad' }, warnings: [] });
  const { errors } = buildAnnotations(result);
  // Offset unknown -> point at the fence rather than guessing one line in.
  assert.equal(errors[0].startLine, 5);
});

test('error.line of 0 points at the first body line', () => {
  const result = resultOf('a.md', { line: 3, ok: false, error: { message: 'bad', line: 0 }, warnings: [] });
  const { errors } = buildAnnotations(result);
  assert.equal(errors[0].startLine, 4);
});

test('missing error object still produces an annotation', () => {
  const { errors } = buildAnnotations(resultOf('a.md', { line: 7, ok: false, warnings: [] }));
  assert.equal(errors.length, 1);
  assert.equal(errors[0].message, 'parse error');
  assert.equal(errors[0].startLine, 7);
});

test('startLine is at least 1 even when diagram.line is 0', () => {
  const result = resultOf('a.md', { line: 0, ok: false, error: { message: 'cannot read file: ENOENT' }, warnings: [] });
  const { errors } = buildAnnotations(result);
  assert.equal(errors[0].startLine, 1);
});

test('diagram with no warnings array does not throw', () => {
  const { errors, warnings } = buildAnnotations(resultOf('a.md', { line: 2, ok: true }));
  assert.equal(errors.length, 0);
  assert.equal(warnings.length, 0);
});

test('file with no diagrams array does not throw', () => {
  const noDiagrams = { files: [{ path: 'empty.md' }], summary: {} };
  const { errors, warnings } = buildAnnotations(noDiagrams);
  assert.equal(errors.length, 0);
  assert.equal(warnings.length, 0);
});

test('result with no files array does not throw', () => {
  const { errors, warnings } = buildAnnotations({ summary: {} });
  assert.equal(errors.length, 0);
  assert.equal(warnings.length, 0);
});

test('multiple files and diagrams all annotated in order', () => {
  const multi = {
    version: '0.35.1',
    files: [
      {
        path: 'a.md',
        diagrams: [
          { line: 1, ok: false, error: { message: 'err1', line: 0 }, warnings: [] },
          { line: 5, ok: true, warnings: [] },
        ],
      },
      {
        path: 'b.md',
        diagrams: [{ line: 2, ok: false, error: { message: 'err2', line: 1 }, warnings: [] }],
      },
    ],
    summary: {},
  };
  const { errors } = buildAnnotations(multi);
  assert.equal(errors.length, 2);
  assert.equal(errors[0].file, 'a.md');
  assert.equal(errors[0].startLine, 2); // 1 + 0 + 1
  assert.equal(errors[1].file, 'b.md');
  assert.equal(errors[1].startLine, 4); // 2 + 1 + 1
});

test('errors and warnings on the same diagram are both reported', () => {
  const result = resultOf('a.md', {
    line: 10,
    ok: false,
    error: { message: 'boom', line: 1 },
    warnings: [{ rule: 'r', message: 'm', line: 2 }],
  });
  const { errors, warnings } = buildAnnotations(result);
  assert.equal(errors.length, 1);
  assert.equal(errors[0].startLine, 12); // 10 + 1 + 1
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].startLine, 12); // 10 + 2
});

// ---------------------------------------------------------------------------
// Newer CLI conventions. Payloads mirror real output for test/fixtures/
// invalid.md (fence 10, `->` on 14) and warning.md (fence 11, duplicate on 14).
// ---------------------------------------------------------------------------

const fixtureError = (version, line) =>
  ({ version, files: [{ path: 'invalid.md', diagrams: [{ line: 10, ok: false, warnings: [], error: { message: 'bad', line } }] }] });
const fixtureWarning = (version, line) =>
  ({ version, files: [{ path: 'warning.md', diagrams: [{ line: 11, ok: true, warnings: [{ rule: 'duplicate-ids', message: 'm', line }] }] }] });

test('0.36.0 – 0.42.1: error.line is 0-indexed in the file', () => {
  assert.equal(buildAnnotations(fixtureError('0.36.0', 13)).errors[0].startLine, 14);
  assert.equal(buildAnnotations(fixtureError('0.42.1', 13)).errors[0].startLine, 14);
});

test('0.36.0 – 0.42.1: warning.line is 1-indexed in the file', () => {
  assert.equal(buildAnnotations(fixtureWarning('0.36.0', 14)).warnings[0].startLine, 14);
});

test('>= 0.42.2: error.line and warning.line are both file line numbers', () => {
  assert.equal(buildAnnotations(fixtureError('0.42.2', 14)).errors[0].startLine, 14);
  assert.equal(buildAnnotations(fixtureError('0.53.2', 14)).errors[0].startLine, 14);
  assert.equal(buildAnnotations(fixtureWarning('0.53.2', 14)).warnings[0].startLine, 14);
});

test('a future major version uses the current convention', () => {
  assert.equal(buildAnnotations(fixtureError('1.0.0', 14)).errors[0].startLine, 14);
});

test('missing or unparseable version is treated as the current convention', () => {
  assert.equal(buildAnnotations(fixtureError(undefined, 14)).errors[0].startLine, 14);
  assert.equal(buildAnnotations(fixtureError('dev', 14)).errors[0].startLine, 14);
});

test('newer CLI with no error.line still falls back to the fence', () => {
  assert.equal(buildAnnotations(fixtureError('0.53.2', undefined)).errors[0].startLine, 10);
});

// The CLI named a warning's rule `rule` until 0.70.0 and `ruleId` since. The
// action read only `rule`, so every warning from a current CLI was annotated
// "undefined: …".
const warningNamed = (naming) => ({
  version: '0.90.0',
  files: [{ path: 'a.md', diagrams: [{ line: 1, ok: true, warnings: [{ ...naming, message: 'm', line: 2 }] }] }],
});

test("a warning is named by the CLI's ruleId", () => {
  const { warnings } = buildAnnotations(warningNamed({ ruleId: 'duplicate-ids' }));
  assert.equal(warnings[0].message, 'duplicate-ids: m');
});

test('a warning from a CLI older than 0.70.0 is named by its rule', () => {
  const { warnings } = buildAnnotations(warningNamed({ rule: 'duplicate-ids' }));
  assert.equal(warnings[0].message, 'duplicate-ids: m');
});
