import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as core from '@actions/core';
import * as exec from '@actions/exec';
import { buildAnnotations } from './annotate.js';
import { buildCommand, quoteCommand, readSummary, formatSummary } from './cli.js';

/** The linter that scripts/build-linter.js puts beside this file in dist/. */
function bundledLinter() {
  const dir = join(dirname(fileURLToPath(import.meta.url)), 'linter', 'node_modules', '@mermaid-lint', 'cli');
  const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  return { version, path: join(dir, 'dist', 'cli.js'), node: process.execPath };
}

async function run() {
  // No trim: buildCliArgs splits on whitespace and drops empties.
  const files = core.getInput('files');
  const strict = core.getBooleanInput('strict');
  const version = core.getInput('version').trim();
  const workingDir = core.getInput('working-directory').trim() || '.';

  const { command, args } = buildCommand({ files, strict, version }, bundledLinter());

  let stdout = '';
  let stderr = '';
  const exitCode = await exec.exec(quoteCommand(command), args, {
    cwd: workingDir,
    ignoreReturnCode: true,
    silent: true,
    listeners: {
      stdout: (data) => { stdout += data.toString(); },
      stderr: (data) => { stderr += data.toString(); },
    },
  });

  let results;
  try {
    results = JSON.parse(stdout);
  } catch {
    core.setFailed(`mermaid-lint produced unexpected output.\nstdout: ${stdout}\nstderr: ${stderr}`);
    return;
  }

  const { errors, warnings } = buildAnnotations(results);
  for (const err of errors) {
    core.error(err.message, { file: err.file, startLine: err.startLine });
  }
  for (const w of warnings) {
    core.warning(w.message, { file: w.file, startLine: w.startLine });
  }

  const summary = readSummary(results);
  core.setOutput('diagrams', String(summary.diagrams));
  core.setOutput('errors', String(summary.errors));
  core.setOutput('warnings', String(summary.warnings));

  const msg = formatSummary(summary);
  if (exitCode !== 0) {
    core.setFailed(msg);
  } else {
    core.info(`✓ ${msg}`);
  }
}

run().catch(core.setFailed);
