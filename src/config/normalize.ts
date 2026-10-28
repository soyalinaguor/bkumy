import { InvalidInputError } from '../shared/errors.ts';
import { assertRecord } from '../shared/guards.ts';
import { requireInteger, requireText } from '../validation/contracts.ts';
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
  if (!extension.startsWith('.') || extension.length < 2 || extension.length > 32 || /\s/.test(extension)) {
    throw new InvalidInputError(`${name} 必须是以 "." 开头的扩展名，收到: ${raw}`, {
      context: {
        field: name,
        rule: 'extension',
        expected: '以 "." 开头且长度 2..32、无空白',
        received: raw,
      },
    });
  }
  return extension.toLowerCase();
}

/** Normalize a user-facing line-ending name into the canonical CRLF/LF pair. */
export function normalizeLineEnding(raw: string, name = 'lineEnding'): LineEnding {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'crlf' || normalized === '\\r\\n') return '\r\n';
  if (normalized === 'lf' || normalized === '\\n') return '\n';
  throw new InvalidInputError(`${name} 只能是 crlf 或 lf，收到: ${raw}`, {
    context: { field: name, rule: 'enum', expected: 'crlf | lf', received: raw },
  });
}

/** Parse a boolean flag from string configuration or environment variables. */
export function parseConfigBoolean(raw: string, name = 'boolean'): boolean {
  const normalized = raw.trim().toLowerCase();
  if (normalized === 'true' || normalized === '1' || normalized === 'yes' || normalized === 'on') {
    return true;
  }
  if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === 'off') {
    return false;
  }
  throw new InvalidInputError(`${name} 必须是布尔值，收到: ${raw}`, {
    context: {
      field: name,
      rule: 'enum',
      expected: 'true | false | 1 | 0 | yes | no | on | off',
      received: raw,
    },
  });
}

function definedOnly<T extends object>(value: T | undefined): Partial<T> {
  if (value === undefined) return {};
  assertRecord(value, '配置对象');
  const result: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value)) {
    if (entry !== undefined) result[key] = entry;
  }
  return result as Partial<T>;
}

function assertPositiveCount(value: unknown, name: string): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new InvalidInputError(`${name} 必须是正整数，收到: ${String(value)}`);
  }
  return value;
}

function assertNonEmptyConfigString(value: unknown, name: string): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new InvalidInputError(`${name} 必须是非空字符串`);
  }
  return value;
}

function assertBoolean(value: unknown, name: string): boolean {
  if (typeof value !== 'boolean') {
    throw new InvalidInputError(`${name} 必须是布尔值`);
  }
  return value;
}

/** Create a validated, frozen ToolkitConfig from partial overrides. */
export function createConfig(overrides: Partial<ToolkitConfig> = {}): ToolkitConfig {
  const merged = definedOnly(overrides);
  return Object.freeze({
    document: normalizeDocumentConfig(merged.document),
    corpus: normalizeCorpusConfig(merged.corpus),
  });
}

/** Validate and merge document overrides with the canonical defaults. */
export function normalizeDocumentConfig(
  overrides: Partial<DocumentConfig> = {},
): DocumentConfig {
  const merged = { ...DEFAULT_CONFIG.document, ...definedOnly(overrides) };
  const stringFields: readonly (keyof DocumentConfig)[] = [
    'updatedPrefix',
    'columnPrefix',
    'columnLabel',
    'summaryHeading',
    'bodyHeading',
    'digestHeading',
    'sectionHeading',
    'sourcePrefix',
  ];
  for (const field of stringFields) {
    assertNonEmptyConfigString(merged[field], `document.${field}`);
  }
  const lineEnding = merged.lineEnding === '\n' || merged.lineEnding === '\r\n'
    ? merged.lineEnding
    : normalizeLineEnding(String(merged.lineEnding), 'document.lineEnding');
  return Object.freeze({
    ...merged,
    lineEnding,
    expectedSourceCount: assertPositiveCount(
      merged.expectedSourceCount,
      'document.expectedSourceCount',
    ),
    expectedBodyParagraphs: assertPositiveCount(
      merged.expectedBodyParagraphs,
      'document.expectedBodyParagraphs',
    ),
  });
}

/** Validate and merge corpus overrides with the canonical defaults. */
export function normalizeCorpusConfig(overrides: Partial<CorpusConfig> = {}): CorpusConfig {
  const merged = { ...DEFAULT_CONFIG.corpus, ...definedOnly(overrides) };
  return Object.freeze({
    rootDir: assertNonEmptyConfigString(merged.rootDir, 'corpus.rootDir'),
    extension: normalizeExtension(String(merged.extension), 'corpus.extension'),
    validateSourceUrls: assertBoolean(merged.validateSourceUrls, 'corpus.validateSourceUrls'),
  });
}

/** Single normalization point for every config object entering the toolkit. */
export function normalizeConfig(overrides: Partial<ToolkitConfig> = {}): ToolkitConfig {
  const merged = definedOnly(overrides);
  return createConfig({
    document: normalizeDocumentConfig(merged.document),
    corpus: normalizeCorpusConfig(merged.corpus),
  });
}

/** Resolve the config carried by a service options object (defaults when absent). */
export function resolveOptionsConfig(options: ConfigAwareOptions = {}): ToolkitConfig {
  return options.config === undefined ? DEFAULT_CONFIG : normalizeConfig(options.config);
}

/** Marker-backed helper for building expectation overrides in custom corpora. */
export function defaultDocumentExpectations(): Pick<
  DocumentConfig,
  'expectedSourceCount' | 'expectedBodyParagraphs'
> {
  return {
    expectedSourceCount: DOCUMENT_MARKERS.expectedSourceCount,
    expectedBodyParagraphs: DOCUMENT_MARKERS.expectedBodyParagraphs,
  };
}
