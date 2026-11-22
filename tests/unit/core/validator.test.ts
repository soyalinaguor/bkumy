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

describe('validateDocument', () => {
  it('returns ok:true with accurate stats for a valid document', () => {
    const raw = compact({ title: '展会快报' });
    const report = validateDocument(raw, { config: compactConfig });

    assert.equal(report.ok, true);
    assert.deepEqual(report.issues, []);
    assert.deepEqual(report.stats, {
      title: '展会快报',
      bodyParagraphs: 2,
      sourceCount: 3,
      sectionCount: 1,
    });
  });

  it('collects expectedCount and line-ending issues without aborting', () => {
    const raw = compact({ items: createDigestItems(4), lineEnding: '\n' });
    const report = validateDocument(raw, { config: compactConfig });

    assert.equal(report.ok, false);
    assert.deepEqual(report.issues.map(i => i.code), ['SOURCE_COUNT', 'LINE_ENDING']);
    assert.equal(report.stats.sourceCount, 4);
    assert.equal(report.stats.bodyParagraphs, 2);
  });

  it('reports a structural parse issue as a single report issue', () => {
    const report = validateDocument('not a document', { config: compactConfig });
    assert.equal(report.ok, false);
    assert.equal(report.issues.length, 1);
    assert.equal(report.issues[0].code, 'PARSE_ERROR');
    assert.equal(report.stats.sourceCount, 0);
  });

  it('honors expectedSourceCount overrides', () => {
    const raw = compact({ items: createDigestItems(4) });
    const strict = validateDocument(raw, { config: compactConfig, expectedSourceCount: 3 });
    const relaxed = validateDocument(raw, { config: compactConfig, expectedSourceCount: 4 });

    assert.equal(strict.ok, false);
    assert.ok(strict.issues.some(i => i.code === 'SOURCE_COUNT'));
    assert.equal(relaxed.ok, true);
  });

  it('flags invalid source URLs when corpus.validateSourceUrls is enabled', () => {
    const raw = compact({
      items: [
        { headline: '标题 A', sourceRaw: 'javascript:alert(1)' },
        { headline: '标题 B', sourceRaw: 'https://github.com/org/repo' },
        { headline: '标题 C', sourceRaw: 'https://example.org/item' },
      ],
    });
    const report = validateDocument(raw, { config: compactConfig });

    assert.equal(report.ok, false);
    assert.ok(report.issues.some(i => i.code === 'INVALID_SOURCE_URL' && i.lineNumber !== undefined));
  });

  it('skips URL validation when configured to do so', () => {
    const raw = compact({
      items: [
        { headline: '标题 A', sourceRaw: 'ftp://example.org/a' },
        { headline: '标题 B', sourceRaw: 'https://example.org/b' },
        { headline: '标题 C', sourceRaw: 'https://example.org/c' },
      ],
    });
    const config = validationConfig({
      ...compactConfig,
      corpus: { ...compactConfig.corpus, validateSourceUrls: false },
    });
    assert.equal(validateDocument(raw, { config }).ok, true);
  });

  it('throws ValidationError with issue codes via assertValidDocument', () => {
    const raw = compact({ bodyParagraphs: ['仅一段'] });
    assert.throws(() => assertValidDocument(raw, { config: compactConfig }), (error: unknown) => {
      return error instanceof ValidationError
        && error.code === 'VALIDATION_ERROR'
        && error.message.includes('BODY_PARAGRAPH_COUNT');
    });
    assert.doesNotThrow(() => assertValidDocument(compact(), { config: compactConfig }));
  });
});
