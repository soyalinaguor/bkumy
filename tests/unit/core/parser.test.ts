import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_CONFIG,
  ParseError,
  assertCrLfDocument,
  assertDocumentLineEnding,
  parseDocument,
  parseDocumentOrThrow,
} from '../../../src/index.ts';
import { createCompactConfig, createDocumentFixture, createDigestItems } from '../../fixtures/document.ts';

const compactConfig = createCompactConfig(3, 2);

function compactDocument(overrides: Parameters<typeof createDocumentFixture>[0] = {}): string {
  return createDocumentFixture({ config: compactConfig, ...overrides });
}
