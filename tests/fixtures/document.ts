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
