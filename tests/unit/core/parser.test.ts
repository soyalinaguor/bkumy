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

describe('parseDocument', () => {
  it('returns a fully structured DigestDocument from a valid fixture', () => {
    const raw = compactDocument({ title: '数字贸易博览会' });
    const result = parseDocument(raw, { config: compactConfig });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    const doc = result.value;
    assert.equal(doc.title, '数字贸易博览会');
    assert.equal(doc.meta.updatedAt, '2026-11-27 01:24');
    assert.equal(doc.meta.column, 'AI Builders Digest');
    assert.equal(doc.meta.topic, '数字经济赋能开放合作');
    assert.equal(doc.summary, '本届展会聚焦数字孪生、跨境数据流通与人工智能商用。');
    assert.equal(doc.body.length, 2);
    assert.equal(doc.digestHeading, compactConfig.document.digestHeading);
    assert.equal(doc.sections.length, 1);
    assert.equal(doc.sections[0].heading, compactConfig.document.sectionHeading);
    assert.equal(doc.sourceCount, 3);
    assert.equal(doc.sections[0].items.length, 6);
  });

  it('pairs each headline with its source URL and one-based line number', () => {
    const items = createDigestItems(2, 'example.org');
    const raw = compactDocument({ items });
    const result = parseDocument(raw, { config: createCompactConfig(2, 2) });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    const parsedItems = result.value.sections[0].items;
    assert.equal(parsedItems.length, 4);
    assert.equal(parsedItems[0].headline, items[0].headline);
    assert.equal(parsedItems[0].sourceRaw, '');
    assert.equal(parsedItems[1].headline, items[0].headline);
    assert.equal(parsedItems[1].sourceRaw, items[0].sourceRaw);
    assert.equal(parsedItems[1].url?.hostname, 'example.org');
    assert.ok(parsedItems[1].lineNumber > parsedItems[0].lineNumber);
  });

  it('preserves raw source strings without URL parsing when validateUrls is false', () => {
    const raw = compactDocument({
      items: [{ headline: '标题', sourceRaw: 'not-a-url' }],
    });
    const result = parseDocument(raw, { config: compactConfig, validateUrls: false });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.sourceCount, 1);
    assert.equal(result.value.sections[0].items[1].sourceRaw, 'not-a-url');
    assert.equal(result.value.sections[0].items[1].url, undefined);
  });

  it('returns ParseError instead of throwing on malformed documents', () => {
    const cases: readonly [string, string][] = [
      ['', '文档内容为空'],
      ['\r\n\r\n更新时间：2026\r\n', '文档缺少标题'],
      [compactDocument({ title: '   ' }), '文档缺少标题'],
      [compactDocument({ updatedAt: '' }), '缺少内容'],
      [compactDocument({ topic: '' }), '栏目或主题字段为空'],
      [compactDocument({ summary: '' }), '摘要内容为空'],
      [compactDocument({ bodyParagraphs: [] }), '正文内容为空'],
      [compactDocument({ sectionHeading: '二、国际动态' }), '快报缺少板块标题'],
      [
        compactDocument({
          items: [{ headline: '标题', sourceRaw: 'ftp://example.org/file' }],
        }),
        '来源 URL 非法',
      ],
    ];
    for (const [raw, expectedMessage] of cases) {
      const result = parseDocument(raw, { config: compactConfig });
      assert.equal(result.ok, false, `expected failure for: ${expectedMessage}`);
      if (result.ok) continue;
      assert.ok(result.error instanceof ParseError);
      assert.match(result.error.message, new RegExp(expectedMessage));
    }
  });

  it('returns InvalidInputError when raw content is not a string', () => {
    const result = parseDocument(42 as unknown as string);
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.equal(result.error.code, 'INVALID_INPUT');
  });

  it('throws ParseError via parseDocumentOrThrow on invalid documents', () => {
    assert.throws(() => parseDocumentOrThrow('bad content'), ParseError);
    const doc = parseDocumentOrThrow(compactDocument(), { config: compactConfig });
    assert.equal(doc.sourceCount, 3);
  });
});

describe('document line-ending assertions', () => {
  it('accepts matching CRLF and LF endings and rejects mismatches', () => {
    const crlf = compactDocument({ lineEnding: '\r\n' });
    const lf = compactDocument({ lineEnding: '\n' });

    assert.doesNotThrow(() => assertDocumentLineEnding(crlf));
    assert.doesNotThrow(() => assertCrLfDocument(crlf));
    assert.doesNotThrow(() => assertDocumentLineEnding(lf, { ...DEFAULT_CONFIG, document: { ...DEFAULT_CONFIG.document, lineEnding: '\n' } }));
    assert.throws(() => assertDocumentLineEnding(lf), /CRLF/);
  });
});
