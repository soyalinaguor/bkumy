import { createConfig, DEFAULT_CONFIG } from '../config/index.ts';
import type { ToolkitConfig } from '../config/index.ts';
import { InvalidInputError, ParseError, ValidationError } from '../shared/errors.ts';
import { assertNonEmptyString, assertString } from '../shared/guards.ts';
import { err, ok, type Result } from '../shared/result.ts';
import { isBlank, parseHttpUrl, splitLines, stripPrefix } from '../shared/text.ts';
import type {
  DigestDocument,
  DigestItem,
  DigestSection,
  DocumentMeta,
} from './types.ts';

const TOPIC_LABEL = '主题：';

export interface ParseOptions {
  readonly config?: ToolkitConfig;
  /** When false, source URLs are kept as raw strings without http(s) validation. */
  readonly validateUrls?: boolean;
}

function parseMetaLine(lines: readonly string[], index: number, prefix: string): Result<string> {
  const line = lines[index];
  if (line === undefined) {
    return err(new ParseError(`文档缺少第 ${index + 1} 行元数据 (${prefix})`));
  }
  return stripPrefix(line, prefix);
}

