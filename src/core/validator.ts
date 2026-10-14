import { createConfig, DEFAULT_CONFIG } from '../config/index.ts';
import type { ToolkitConfig } from '../config/index.ts';
import { ValidationError } from '../shared/errors.ts';
import { parseHttpUrl, splitLines } from '../shared/text.ts';
import { parseDocument } from './parser.ts';
import type { ValidationIssue, ValidationReport } from './types.ts';

export interface ValidateOptions {
  readonly config?: ToolkitConfig;
  /** Absolute count of source entries required; defaults to config.document.expectedSourceCount. */
  readonly expectedSourceCount?: number;
}

/** Validate a document and return a structured report of every detected issue. */
