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
