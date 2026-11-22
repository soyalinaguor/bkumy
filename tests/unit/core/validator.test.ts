import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ValidationError,
  assertValidDocument,
  validateDocument,
  validationConfig,
} from '../../../src/index.ts';
import { createCompactConfig, createDocumentFixture, createDigestItems } from '../../fixtures/document.ts';

const compactConfig = createCompactConfig(3, 2);
const compact = (overrides: Parameters<typeof createDocumentFixture>[0] = {}) =>
  createDocumentFixture({ config: compactConfig, ...overrides });
