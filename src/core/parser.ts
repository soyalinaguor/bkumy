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

function parseColumnLine(line: string, config: ToolkitConfig): Result<DocumentMeta> {
  const parsed = stripPrefix(line, config.document.columnPrefix);
  if (!parsed.ok) return parsed;

  const value = parsed.value;
  if (!value.startsWith(config.document.columnLabel)) {
    return err(new ParseError(`栏目元数据缺少 "${config.document.columnLabel}" 标识: ${value}`));
  }
  const topicStart = value.indexOf(TOPIC_LABEL);
  if (topicStart < 0) {
    return err(new ParseError(`栏目元数据缺少 "${TOPIC_LABEL}" 字段: ${value}`));
  }
  const column = value.slice(0, topicStart).trim();
  const topic = value.slice(topicStart + TOPIC_LABEL.length).trim();
  if (column.length === 0 || topic.length === 0) {
    return err(new ParseError('栏目或主题字段为空'));
  }
  return ok({ updatedAt: '', column, topic });
}

function parseDigestItems(
  lines: readonly string[],
  startIndex: number,
  config: ToolkitConfig,
  validateUrls: boolean,
): Result<DigestSection> {
  const heading = lines[startIndex];
  const items: DigestItem[] = [];
  let i = startIndex + 1;

  while (i < lines.length) {
    const line = lines[i];
    if (isBlank(line)) {
      i += 1;
      continue;
    }
    if (/^[一二三四五六七八九十]+、/.test(line) || line === config.document.digestHeading) {
      break;
    }
    if (line.startsWith(config.document.sourcePrefix)) {
      const raw = line.slice(config.document.sourcePrefix.length).trim();
      if (raw.length === 0) {
        return err(new ParseError(`来源行缺少 URL: 第 ${i + 1} 行`));
      }
      const preceding = items.length > 0 ? items[items.length - 1].headline : undefined;
      if (preceding === undefined) {
        return err(new ParseError(`来源行之前缺少标题: 第 ${i + 1} 行`));
      }
      const item: DigestItem = { headline: preceding, sourceRaw: raw, lineNumber: i + 1 };
      if (validateUrls) {
        const urlResult = parseHttpUrl(raw);
        if (!urlResult.ok) {
          return err(new ParseError(`第 ${i + 1} 行来源 URL 非法: ${urlResult.error.message}`));
        }
        item.url = urlResult.value;
      }
      items.push(item);
    } else {
      items.push({ headline: line, sourceRaw: '', lineNumber: i + 1 });
    }
    i += 1;
  }

  return ok({ heading, items });
}
