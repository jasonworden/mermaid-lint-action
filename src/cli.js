'use strict';

const CLI_PACKAGE = '@mermaid-lint/cli';

/** The CLI's own arguments, however it is started. */
function buildCliArgs({ files = '', strict = false } = {}) {
  const args = ['--format', 'json'];
  if (strict) args.push('--strict');
  args.push(...files.split(/\s+/).filter(Boolean));
  return args;
}

/**
 * Builds the argv handed to `npx`, for a version other than the bundled one.
 *
 * A range is passed through to npm as given, and an empty string means
 * "whatever npm says is latest".
 *
 * @param {{files?: string, strict?: boolean, version?: string}} opts
 * @returns {string[]}
 */
function buildNpxArgs({ files = '', strict = false, version = '' } = {}) {
  const spec = version ? `${CLI_PACKAGE}@${version}` : CLI_PACKAGE;
  return ['--yes', spec, ...buildCliArgs({ files, strict })];
}

/**
 * Picks the linter to run. `version` defaults to the bundled release (see
 * action.yml), which runs from dist/linter with nothing downloaded, on the
 * same Node that runs the action. Any other value is fetched with npx.
 *
 * @param {{files?: string, strict?: boolean, version?: string}} opts
 * @param {{version: string, path: string, node: string}} bundled
 * @returns {{command: string, args: string[]}}
 */
function buildCommand(opts, bundled) {
  if (opts.version === bundled.version) {
    return { command: bundled.node, args: [bundled.path, ...buildCliArgs(opts)] };
  }
  return { command: 'npx', args: buildNpxArgs(opts) };
}

/**
 * Wraps a command for `exec.exec`, which reads its first argument as a command
 * line and splits it on spaces. Without the quotes, a runner installed under
 * a path with a space in it (`C:\Program Files`, `/Users/Jo Doe`) would have
 * its Node cut in two.
 *
 * @param {string} command
 * @returns {string}
 */
function quoteCommand(command) {
  return `"${command.replaceAll('"', '\\"')}"`;
}

/**
 * Reads the `summary` block defensively — a CLI that bailed early can emit
 * valid JSON with no summary, and reporting zeros beats throwing.
 *
 * @param {import('./report').LintReport} results
 * @returns {{files: number, diagrams: number, errors: number, warnings: number}}
 */
function readSummary(results) {
  const s = results.summary ?? {};
  return {
    files: s.files ?? 0,
    diagrams: s.diagrams ?? 0,
    errors: s.errors ?? 0,
    warnings: s.warnings ?? 0,
  };
}

/**
 * @param {{files: number, diagrams: number, errors: number, warnings: number}} summary
 * @returns {string}
 */
function formatSummary(summary) {
  return `Checked ${summary.diagrams} diagram(s) in ${summary.files} file(s) — `
    + `${summary.errors} error(s), ${summary.warnings} warning(s)`;
}

module.exports = { CLI_PACKAGE, buildCommand, buildNpxArgs, quoteCommand, readSummary, formatSummary };
