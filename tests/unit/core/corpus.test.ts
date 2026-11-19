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

describe('loadCorpusFile', () => {
  it('returns name, raw content, parsed document and validation report', () => {
    const raw = makeDoc({ title: '单文件快报' });
    const source = createMockCorpusSource({ 'a.md': raw });
    const result = loadCorpusFile(source, 'a.md', { config: compactConfig });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.name, 'a.md');
    assert.equal(result.value.raw, raw);
    assert.equal(result.value.document.title, '单文件快报');
    assert.equal(result.value.report.ok, true);
  });

  it('returns NotFoundError for missing or unreadable files and InvalidInputError for empty names', () => {
    const source = createMockCorpusSource({ 'a.md': makeDoc() }, { failOn: ['a.md'] });
    const missing = loadCorpusFile(source, 'z.md', { config: compactConfig });
    const unreadable = loadCorpusFile(source, 'a.md', { config: compactConfig });
    const emptyName = loadCorpusFile(source, '  ', { config: compactConfig });

    assert.equal(missing.ok, false);
    if (!missing.ok) assert.ok(missing.error instanceof NotFoundError);
    assert.equal(unreadable.ok, false);
    if (!unreadable.ok) assert.ok(unreadable.error instanceof NotFoundError);
    assert.equal(emptyName.ok, false);
    if (!emptyName.ok) assert.equal(emptyName.error.code, 'INVALID_INPUT');
  });

  it('returns ParseError when the file content is malformed', () => {
    const source = createMockCorpusSource({ 'a.md': 'broken' });
    const result = loadCorpusFile(source, 'a.md', { config: compactConfig });
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'PARSE_ERROR');
  });
});

describe('groupSourcesByHost', () => {
  it('groups source URLs by hostname preserving order', () => {
    const doc = parseDocumentOrThrow(
      makeDoc({
        items: [
          { headline: 'A', sourceRaw: 'https://github.com/org/a' },
          { headline: 'B', sourceRaw: 'https://example.org/b' },
          { headline: 'C', sourceRaw: 'https://github.com/org/c' },
        ],
      }),
      { config: compactConfig },
    );
    const grouped = groupSourcesByHost(doc);

    assert.deepEqual(grouped, {
      'github.com': ['https://github.com/org/a', 'https://github.com/org/c'],
      'example.org': ['https://example.org/b'],
    });
  });
});
