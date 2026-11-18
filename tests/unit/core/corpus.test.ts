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

describe('analyzeCorpus', () => {
  it('aggregates counts, hosts, timestamps and invalid files across adapters', () => {
    const files = {
      'b.md': makeDoc({
        items: createDigestItems(2, 'github.com'),
        updatedAt: '2026-11-27 01:24',
      }),
      'a.md': makeDoc({
        items: createDigestItems(2, 'example.org'),
        updatedAt: '2026-11-20 09:00',
      }),
      'notes.txt': 'ignored non-markdown file',
    };
    const source = createMockCorpusSource(files);
    const result = analyzeCorpus(source, { config: compactConfig });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value, {
      fileCount: 2,
      totalSources: 4,
      totalHeadlines: 4,
      invalidFiles: [],
      distinctHosts: ['example.org', 'github.com'],
      updatedAtValues: ['2026-11-20 09:00', '2026-11-27 01:24'],
    });
    assert.deepEqual(source.readCalls, ['a.md', 'b.md']);
  });

  it('records unreadable and malformed files in invalidFiles without aborting', () => {
    const source = createMockCorpusSource(
      { 'good.md': makeDoc(), 'broken.md': 'malformed' },
      { failOn: ['unreadable.md'] },
    );
    const result = analyzeCorpus(source, { config: compactConfig });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.fileCount, 3);
    assert.equal(result.value.totalSources, 2);
    assert.equal(result.value.invalidFiles.length, 2);
    assert.match(result.value.invalidFiles[0], /broken\.md/);
    assert.match(result.value.invalidFiles[1], /unreadable\.md \(读取失败\)/);
  });

  it('respects a custom corpus extension', () => {
    const source = createMockCorpusSource({ 'a.md': makeDoc(), 'b.digest': makeDoc() });
    const config = {
      ...compactConfig,
      corpus: { ...compactConfig.corpus, extension: '.digest' },
    };
    const result = analyzeCorpus(source, { config });
    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.fileCount, 1);
    assert.deepEqual(source.readCalls, ['b.digest']);
  });

  it('rejects an invalid CorpusSource contract', () => {
    const result = analyzeCorpus({ names: null, read: undefined } as never);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.ok(result.error instanceof InvalidInputError);
  });
});
