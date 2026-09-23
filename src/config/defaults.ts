import { DOCUMENT_MARKERS } from './constants.ts';
import type { CorpusConfig, DocumentConfig, ToolkitConfig } from './types.ts';

export const DEFAULT_DOCUMENT_CONFIG: Readonly<DocumentConfig> = Object.freeze({
  updatedPrefix: DOCUMENT_MARKERS.updatedPrefix,
  columnPrefix: DOCUMENT_MARKERS.columnPrefix,
  columnLabel: DOCUMENT_MARKERS.columnLabel,
  summaryHeading: DOCUMENT_MARKERS.summaryHeading,
  bodyHeading: DOCUMENT_MARKERS.bodyHeading,
  digestHeading: DOCUMENT_MARKERS.digestHeading,
  sectionHeading: DOCUMENT_MARKERS.sectionHeading,
  sourcePrefix: DOCUMENT_MARKERS.sourcePrefix,
  expectedSourceCount: DOCUMENT_MARKERS.expectedSourceCount,
  expectedBodyParagraphs: DOCUMENT_MARKERS.expectedBodyParagraphs,
  lineEnding: '\r\n',
});

export const DEFAULT_CORPUS_CONFIG: Readonly<CorpusConfig> = Object.freeze({
  rootDir: '.',
  extension: '.md',
  validateSourceUrls: true,
});

export const DEFAULT_CONFIG: Readonly<ToolkitConfig> = Object.freeze({
  document: DEFAULT_DOCUMENT_CONFIG,
  corpus: DEFAULT_CORPUS_CONFIG,
});

export function createConfig(overrides: Partial<ToolkitConfig> = {}): ToolkitConfig {
  return {
    document: Object.freeze({ ...DEFAULT_DOCUMENT_CONFIG, ...overrides.document }),
    corpus: Object.freeze({ ...DEFAULT_CORPUS_CONFIG, ...overrides.corpus }),
  };
}
