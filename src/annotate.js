'use strict';

/**
 * Turns a diagram's fence line and a reported line into a line of the file.
 *
 * @callback ResolveLine
 * @param {number} fence - line of the opening fence, 1-indexed in the file
 * @param {number|null|undefined} off - the line the CLI reported, if any
 * @returns {number}
 */

/**
 * The CLI has changed how it reports line numbers twice. Measured against
 * test/fixtures/{invalid,warning}.md across every release from 0.35.1:
 *
 *   CLI version        error.line                 warning.line
 *   < 0.36.0           0-indexed in diagram body  1-indexed in diagram body
 *   0.36.0 – 0.42.1    0-indexed in file          1-indexed in file
 *   >= 0.42.2          1-indexed in file          1-indexed in file
 *
 * `diagram.line` (the opening ``` fence, 1-indexed in the file) is stable.
 * Users can pin any of these through the action's `version` input, so the
 * convention is picked from the `version` field the CLI puts in its own JSON.
 * Output without a parseable version is treated as current.
 *
 * When an offset is absent we can't do better than the fence itself; guessing
 * one line in would put the annotation on the wrong statement.
 */

/** @type {Array<{since: number[], error: ResolveLine, warning: ResolveLine}>} */
const CONVENTIONS = [
  {
    // >= 0.42.2: both already file line numbers.
    since: [0, 42, 2],
    error: (fence, off) => off ?? fence,
    warning: (fence, off) => off ?? fence,
  },
  {
    // 0.36.0 – 0.42.1: file-relative, but errors still count from 0.
    since: [0, 36, 0],
    error: (fence, off) => (off == null ? fence : off + 1),
    warning: (fence, off) => off ?? fence,
  },
  {
    // < 0.36.0: relative to the fence, and the two disagree on their base.
    since: [0, 0, 0],
    error: (fence, off) => (off == null ? fence : fence + off + 1),
    warning: (fence, off) => (off == null ? fence : fence + off),
  },
];

/**
 * @param {unknown} version
 * @returns {number[]|null} [major, minor, patch], or null if unparseable
 */
function parseVersion(version) {
  const m = /^(\d+)\.(\d+)\.(\d+)/.exec(String(version ?? ''));
  return m ? m.slice(1, 4).map(Number) : null;
}

/**
 * @param {number[]} v
 * @param {number[]} min
 */
function isAtLeast(v, min) {
  for (let i = 0; i < 3; i++) {
    if (v[i] !== min[i]) return v[i] > min[i];
  }
  return true;
}

/** @param {unknown} version */
function conventionFor(version) {
  const v = parseVersion(version);
  if (!v) return CONVENTIONS[0];
  // The last convention is since 0.0.0, so one always matches.
  return CONVENTIONS.find((c) => isAtLeast(v, c.since)) ?? CONVENTIONS[CONVENTIONS.length - 1];
}

/**
 * Converts mermaid-lint JSON output into GitHub Actions annotation objects.
 *
 * Line numbers are resolved per CLI version; see CONVENTIONS above.
 *
 * Warnings are always returned. A rule whose severity is "error" (duplicate-ids
 * is one) makes the CLI exit non-zero with or without `--strict`, so suppressing
 * warning annotations would produce a failed job with nothing pointing at why.
 *
 * @param {import('./report').LintReport} results - Parsed JSON from `mermaid-lint --format json`
 * @returns {{ errors: Array<{message: string, file: string, startLine: number}>,
 *             warnings: Array<{message: string, file: string, startLine: number}> }}
 */
function buildAnnotations(results) {
  const errors = [];
  const warnings = [];
  const convention = conventionFor(results.version);
  /**
   * @param {ResolveLine} resolve
   * @param {number} fence
   * @param {number|null|undefined} off
   */
  const toFileLine = (resolve, fence, off) => Math.max(1, resolve(fence, off));
  for (const file of results.files ?? []) {
    for (const diagram of file.diagrams ?? []) {
      if (!diagram.ok) {
        errors.push({
          message: diagram.error?.message ?? 'parse error',
          file: file.path,
          startLine: toFileLine(convention.error, diagram.line, diagram.error?.line),
        });
      }
      for (const w of diagram.warnings ?? []) {
        warnings.push({
          message: `${w.ruleId ?? w.rule}: ${w.message}`,
          file: file.path,
          startLine: toFileLine(convention.warning, diagram.line, w.line),
        });
      }
    }
  }
  return { errors, warnings };
}

module.exports = { buildAnnotations };
