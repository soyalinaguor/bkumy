import { DEFAULT_CONFIG } from '../config/index.ts';
import type { ToolkitConfig } from '../config/index.ts';
import { InvalidInputError, NotFoundError } from '../shared/errors.ts';
import { assertNonEmptyString } from '../shared/guards.ts';
import { err, ok, type Result } from '../shared/result.ts';
import { parseHttpUrl } from '../shared/text.ts';
import { parseDocument } from './parser.ts';
import { validateDocument } from './validator.ts';
import type { CorpusSummary, DigestDocument, ValidationReport } from './types.ts';

export interface CorpusFile {
  readonly name: string;
  readonly raw: string;
  readonly document: DigestDocument;
  readonly report: ValidationReport;
}

export interface CorpusSource {
  readonly names: readonly string[];
  readonly read: (name: string) => string;
}

export interface AnalyzeOptions {
  readonly config?: ToolkitConfig;
}
