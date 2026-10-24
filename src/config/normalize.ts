import { InvalidInputError } from '../shared/errors.ts';
import { assertRecord } from '../shared/guards.ts';
import { DOCUMENT_MARKERS } from './constants.ts';
import { createConfig, DEFAULT_CONFIG } from './defaults.ts';
import type { CorpusConfig, DocumentConfig, ToolkitConfig } from './types.ts';

export type LineEnding = DocumentConfig['lineEnding'];

export interface ConfigAwareOptions {
  readonly config?: ToolkitConfig;
}

/** Trim an extension and require a leading dot plus at least one character. */
export function normalizeExtension(raw: string, name = 'extension'): string {
  const extension = raw.trim();
  if (!extension.startsWith('.') || extension.length < 2 || /\s/.test(extension)) {
    throw new InvalidInputError(`${name} 必须是以 "." 开头的扩展名，收到: ${raw}`);
  }
  return extension.toLowerCase();
}

/** Normalize a user-facing line-ending name into the canonical CRLF/LF pair. */
export function normalizeLineEnding(raw: string, name = 'lineEnding'): LineEnding {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'crlf' || normalized === '\\r\\n') return '\r\n';
  if (normalized === 'lf' || normalized === '\\n') return '\n';
  throw new InvalidInputError(`${name} 只能是 crlf 或 lf，收到: ${raw}`);
}

/** Parse a boolean flag from string configuration or environment variables. */
