import { DEFAULT_CONFIG, resolveOptionsConfig } from '../config/index.ts';
import type { ConfigAwareOptions, ToolkitConfig } from '../config/index.ts';
import { InvalidInputError, ParseError } from '../shared/errors.ts';
import { assertString } from '../shared/guards.ts';
import { err, ok, type Result } from '../shared/result.ts';
import {
  checkLineEnding,
  isBlank,
  parseHttpUrl,
  splitLines,
  stripPrefix,
  stripSourcePrefix,
} from '../shared/text.ts';
import type {
  DigestDocument,
  DigestItem,
  DigestSection,
  DocumentMeta,
} from './types.ts';

const TOPIC_LABEL = '主题：';

export interface ParseOptions extends ConfigAwareOptions {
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
      const rawResult = stripSourcePrefix(line, config.document.sourcePrefix);
      if (!rawResult.ok) {
        return err(new ParseError(`${rawResult.error.message}: 第 ${i + 1} 行`));
      }
      const raw = rawResult.value;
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

/**
 * Parse one digest document. Structural errors are returned as a Result instead
 * of throwing, so callers can collect per-file problems in a batch run.
 */
export function parseDocument(raw: string, options: ParseOptions = {}): Result<DigestDocument> {
  try {
    assertString(raw, '文档内容');
  } catch (cause) {
    return err(cause as InvalidInputError);
  }
  if (raw.length === 0) return err(new ParseError('文档内容为空'));

  const config = resolveOptionsConfig(options);
  const validateUrls = options.validateUrls ?? config.corpus.validateSourceUrls;
  const lines = splitLines(raw);
  const title = lines[0]?.trim() ?? '';
  if (title.length === 0) return err(new ParseError('文档缺少标题'));

  const updatedAt = parseMetaLine(lines, 2, config.document.updatedPrefix);
  if (!updatedAt.ok) return updatedAt;

  const columnLine = lines[4];
  if (columnLine === undefined) {
    return err(new ParseError('文档缺少第 5 行栏目元数据'));
  }
  const metaBase = parseColumnLine(columnLine, config);
  if (!metaBase.ok) return metaBase;
  const meta: DocumentMeta = { ...metaBase.value, updatedAt: updatedAt.value };

  const summaryIndex = lines.indexOf(config.document.summaryHeading);
  const bodyIndex = lines.indexOf(config.document.bodyHeading);
  const digestIndex = lines.indexOf(config.document.digestHeading);
  if (summaryIndex < 0 || bodyIndex < 0 || digestIndex < 0) {
    return err(new ParseError('文档缺少摘要、正文或快报标题'));
  }
  if (!(summaryIndex < bodyIndex && bodyIndex < digestIndex)) {
    return err(new ParseError('文档章节顺序不正确，应为 摘要 -> 正文 -> 快报'));
  }

  const summary = lines.slice(summaryIndex + 1, bodyIndex).filter(l => !isBlank(l)).join('\n');
  if (summary.length === 0) return err(new ParseError('摘要内容为空'));

  const body = lines.slice(bodyIndex + 1, digestIndex).filter(l => !isBlank(l));
  if (body.length === 0) return err(new ParseError('正文内容为空'));

  const sectionStart = lines.findIndex(
    (line, index) => index > digestIndex && line === config.document.sectionHeading,
  );
  if (sectionStart < 0) {
    return err(new ParseError(`快报缺少板块标题 "${config.document.sectionHeading}"`));
  }

  const sectionResult = parseDigestItems(lines, sectionStart, config, validateUrls);
  if (!sectionResult.ok) return sectionResult;
  const sections: DigestSection[] = [sectionResult.value];
  const sourceCount = sections.reduce(
    (sum, section) => sum + section.items.filter(item => item.sourceRaw.length > 0).length,
    0,
  );

  return ok({
    title,
    meta,
    summary,
    body,
    digestHeading: lines[digestIndex],
    sections,
    sourceCount,
  });
}

/** Parse a document or throw a ParseError on malformed input. */
export function parseDocumentOrThrow(raw: string, options?: ParseOptions): DigestDocument {
  const result = parseDocument(raw, options);
  if (!result.ok) throw result.error;
  return result.value;
}

/** Validate that a serialized document preserves its configured line-ending contract. */
export function assertDocumentLineEnding(raw: string, config: ToolkitConfig = DEFAULT_CONFIG): void {
  const result = checkLineEnding(raw, config.document.lineEnding);
  if (!result.ok) throw result.error;
}

/** Backward-compatible alias of assertDocumentLineEnding. */
export const assertCrLfDocument = assertDocumentLineEnding;
