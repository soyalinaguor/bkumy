import { DEFAULT_CONFIG, joinLines, type LineEnding, type ToolkitConfig } from '../../src/index.ts';

export interface DocumentFixtureOptions {
  readonly title?: string;
  readonly updatedAt?: string;
  readonly column?: string;
  readonly topic?: string;
  readonly summary?: string;
  readonly bodyParagraphs?: readonly string[];
  readonly items?: readonly { readonly headline: string; readonly sourceRaw: string }[];
  readonly sectionHeading?: string;
  readonly lineEnding?: LineEnding;
  readonly config?: ToolkitConfig;
}

const DEFAULT_HOST = 'github.com';

/** Build a valid pair of headline and source lines for a digest item. */
export function createDigestItem(index: number, host = DEFAULT_HOST): {
  readonly headline: string;
  readonly sourceRaw: string;
} {
  const id = `item-${index}`;
  return {
    headline: `热点标题 ${index}：AI 基础设施动态`,
    sourceRaw: `https://${host}/org/repo/blob/main/${id}.md?ref=${index}`,
  };
}

/** Create a set of unique digest items with predictable headlines and URLs. */
export function createDigestItems(count: number, host = DEFAULT_HOST): {
  readonly headline: string;
  readonly sourceRaw: string;
}[] {
  return Array.from({ length: count }, (_, i) => createDigestItem(i + 1, host));
}

/**
 * Build a structurally valid digest document string from explicit parts or
 * defaults derived from ToolkitConfig. Callers can override any field to
 * produce malformed documents for negative-path tests.
 */
export function createDocumentFixture(options: DocumentFixtureOptions = {}): string {
  const config = options.config ?? DEFAULT_CONFIG;
  const marker = config.document;
  const bodyParagraphs = options.bodyParagraphs ?? Array.from(
    { length: marker.expectedBodyParagraphs },
    (_, i) => `正文段落 ${i + 1}：数字经济赋能产业升级与开放合作。`,
  );
  const items = options.items ?? createDigestItems(marker.expectedSourceCount);
  const lines: string[] = [
    options.title ?? '2026 中国国际数字贸易博览会：创新驱动数实融合',
    '',
    `${marker.updatedPrefix}${options.updatedAt ?? '2026-11-27 01:24'}`,
    '',
    `${marker.columnPrefix}${options.column ?? marker.columnLabel} 主题：${options.topic ?? '数字经济赋能开放合作'}`,
    '',
    marker.summaryHeading,
    options.summary ?? '本届展会聚焦数字孪生、跨境数据流通与人工智能商用。',
    '',
    marker.bodyHeading,
  ];
  for (const paragraph of bodyParagraphs) {
    lines.push(paragraph, '');
  }
  lines.push(marker.digestHeading, '', options.sectionHeading ?? marker.sectionHeading);
  for (const item of items) {
    lines.push(item.headline, `${marker.sourcePrefix}${item.sourceRaw}`);
  }
  return joinLines(lines, options.lineEnding ?? marker.lineEnding);
}

/** Build a compact config paired with a fixture containing `sourceCount` items. */
export function createCompactConfig(sourceCount: number, bodyParagraphs = 1): ToolkitConfig {
  return {
    document: {
      ...DEFAULT_CONFIG.document,
      expectedSourceCount: sourceCount,
      expectedBodyParagraphs: bodyParagraphs,
    },
    corpus: { ...DEFAULT_CONFIG.corpus },
  };
}
