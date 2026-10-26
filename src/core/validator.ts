import {
  DEFAULT_CONFIG,
  resolveOptionsConfig,
  type ConfigAwareOptions,
  type ToolkitConfig,
} from '../config/index.ts';
import { ValidationError } from '../shared/errors.ts';
import { checkLineEnding, parseHttpUrl, splitLines } from '../shared/text.ts';
import { parseDocument } from './parser.ts';
import type { ValidationIssue, ValidationReport } from './types.ts';

export interface ValidateOptions {
  readonly config?: ToolkitConfig;
  /** Absolute count of source entries required; defaults to config.document.expectedSourceCount. */
  readonly expectedSourceCount?: number;
}

/** Validate a document and return a structured report of every detected issue. */
export function validateDocument(raw: string, options: ValidateOptions = {}): ValidationReport {
  const config = options.config ?? DEFAULT_CONFIG;
  const expectedSources = options.expectedSourceCount ?? config.document.expectedSourceCount;
  const issues: ValidationIssue[] = [];
  const parsed = parseDocument(raw, { config, validateUrls: false });

  if (!parsed.ok) {
    return {
      ok: false,
      issues: [{ code: parsed.error.code, message: parsed.error.message }],
      stats: { title: '', bodyParagraphs: 0, sourceCount: 0, sectionCount: 0 },
    };
  }

  const doc = parsed.value;
  const lines = splitLines(raw);
  const expectedTitle = lines[0]?.trim() ?? '';

  if (doc.body.length !== config.document.expectedBodyParagraphs) {
    issues.push({
      code: 'BODY_PARAGRAPH_COUNT',
      message: `正文段落数应为 ${config.document.expectedBodyParagraphs}，实际为 ${doc.body.length}`,
    });
  }
  if (doc.sourceCount !== expectedSources) {
    issues.push({
      code: 'SOURCE_COUNT',
      message: `来源条目数应为 ${expectedSources}，实际为 ${doc.sourceCount}`,
    });
  }
  if (doc.sections.length === 0) {
    issues.push({ code: 'NO_SECTIONS', message: '快报缺少板块' });
  }

  const hosts = new Set<string>();
  for (const section of doc.sections) {
    let pendingHeadline: string | undefined;
    for (const item of section.items) {
      if (item.sourceRaw.length > 0) {
        if (pendingHeadline === undefined) {
          issues.push({
            code: 'SOURCE_WITHOUT_HEADLINE',
            message: '来源行之前缺少标题',
            lineNumber: item.lineNumber,
          });
        }
        if (config.corpus.validateSourceUrls) {
          const urlResult = parseHttpUrl(item.sourceRaw);
          if (!urlResult.ok) {
            issues.push({
              code: 'INVALID_SOURCE_URL',
              message: urlResult.error.message,
              lineNumber: item.lineNumber,
            });
          } else {
            hosts.add(urlResult.value.hostname);
          }
        }
        pendingHeadline = undefined;
      } else {
        if (pendingHeadline !== undefined) {
          issues.push({
            code: 'HEADLINE_WITHOUT_SOURCE',
            message: `标题 "${pendingHeadline.slice(0, 40)}" 缺少来源行`,
            lineNumber: item.lineNumber,
          });
        }
        pendingHeadline = item.headline;
      }
    }
    if (pendingHeadline !== undefined) {
      issues.push({ code: 'HEADLINE_WITHOUT_SOURCE', message: '末尾标题缺少来源行' });
    }
  }

  if (config.document.lineEnding === '\r\n' && !raw.includes('\r\n')) {
    issues.push({ code: 'LINE_ENDING', message: '文档应使用 CRLF 行尾' });
  }
  if (config.document.lineEnding === '\n' && raw.includes('\r\n')) {
    issues.push({ code: 'LINE_ENDING', message: '文档应使用 LF 行尾' });
  }

  return {
    ok: issues.length === 0,
    issues,
    stats: {
      title: expectedTitle,
      bodyParagraphs: doc.body.length,
      sourceCount: doc.sourceCount,
      sectionCount: doc.sections.length,
    },
  };
}

/** Throw a ValidationError when the document fails validation. */
export function assertValidDocument(raw: string, options?: ValidateOptions): void {
  const report = validateDocument(raw, options);
  if (!report.ok) {
    const first = report.issues[0];
    throw new ValidationError(`${first.code}: ${first.message}`, { cause: report.issues });
  }
}

/** Build a fresh config with adjusted expectations (helper for custom corpora). */
export function validationConfig(overrides: Partial<ToolkitConfig> = {}): ToolkitConfig {
  return createConfig(overrides);
}
