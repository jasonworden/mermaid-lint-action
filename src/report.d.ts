/**
 * What the action reads from `mermaid-lint --format json`.
 *
 * The shape comes from the CLI's own published types, so it follows the
 * pinned `@mermaid-lint/cli`. It is loosened here because the `version` input
 * lets a run use any older CLI, and because a CLI that bails early can print
 * valid JSON with parts missing: everything the action guards at run time is
 * optional. Types only; nothing here reaches dist/.
 */
import type { DiagramResult, FileResult, JsonOutput } from '@mermaid-lint/cli';

type Finding = DiagramResult['warnings'][number];

export interface LintWarning {
  message: Finding['message'];
  line?: number | null;
  /** The rule's name, from CLI 0.70.0 on. */
  ruleId?: Finding['ruleId'];
  /** The rule's name before CLI 0.70.0. */
  rule?: string;
}

export interface LintDiagram {
  line: DiagramResult['line'];
  ok: DiagramResult['ok'];
  error?: { message?: string; line?: number | null };
  warnings?: LintWarning[];
}

export interface LintFile {
  path: FileResult['path'];
  diagrams?: LintDiagram[];
}

export interface LintReport {
  version?: JsonOutput['version'];
  files?: LintFile[];
  summary?: Partial<Pick<JsonOutput['summary'], 'files' | 'diagrams' | 'errors' | 'warnings'>>;
}
