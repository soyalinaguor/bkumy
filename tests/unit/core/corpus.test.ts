import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  InvalidInputError,
  NotFoundError,
  analyzeCorpus,
  groupSourcesByHost,
  loadCorpusFile,
  parseDocumentOrThrow,
} from '../../../src/index.ts';
import { createCompactConfig, createDocumentFixture, createDigestItems } from '../../fixtures/document.ts';
import { createMockCorpusSource } from '../../helpers/mocks.ts';

const compactConfig = createCompactConfig(2, 1);
const makeDoc = (overrides: Parameters<typeof createDocumentFixture>[0] = {}) =>
  createDocumentFixture({ config: compactConfig, ...overrides });
