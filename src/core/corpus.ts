import { DEFAULT_CONFIG, resolveOptionsConfig } from '../config/index.ts';
import type { ConfigAwareOptions, ToolkitConfig } from '../config/index.ts';
import { InvalidInputError, NotFoundError } from '../shared/errors.ts';
import { assertNonEmptyString } from '../shared/guards.ts';
import { err, ok, type Result } from '../shared/result.ts';
import { parseHttpUrl } from '../shared/text.ts';
import { parseDocument } from './parser.ts';
import { validateDocument } from './validator.ts';
import type { CorpusSummary, DigestDocument, ValidationReport } from './types.ts';

export interface CorpusFile {
  readonly name: string;
  readonly raw: string;
  readonly document: DigestDocument;
  readonly report: ValidationReport;
}

export interface CorpusSource {
  readonly names: readonly string[];
  readonly read: (name: string) => string;
}

export interface AnalyzeOptions {
  readonly config?: ToolkitConfig;
}

/** Analyze an in-memory corpus supplied by an adapter (no direct filesystem I/O). */
export function analyzeCorpus(source: CorpusSource, options: AnalyzeOptions = {}): Result<CorpusSummary> {
  if (!Array.isArray(source.names) || typeof source.read !== 'function') {
    return err(new InvalidInputError('语料来源必须提供 names 数组与 read 函数'));
  }
  const config = options.config ?? DEFAULT_CONFIG;
  const files = source.names
    .filter(name => name.endsWith(config.corpus.extension))
    .sort();

  const invalidFiles: string[] = [];
  const hosts = new Set<string>();
  const updatedAt = new Set<string>();
  let totalSources = 0;
  let totalHeadlines = 0;

  for (const name of files) {
    let raw: string;
    try {
      raw = source.read(name);
    } catch (cause) {
      invalidFiles.push(`${name} (读取失败)`);
      continue;
    }
    const parsed = parseDocument(raw, { config });
    if (!parsed.ok) {
      invalidFiles.push(`${name} (${parsed.error.message})`);
      continue;
    }
    const report = validateDocument(raw, {
      config,
      expectedSourceCount: config.document.expectedSourceCount,
    });
    if (!report.ok) invalidFiles.push(name);

    const doc = parsed.value;
    totalSources += doc.sourceCount;
    totalHeadlines += doc.sections.reduce(
      (sum, section) => sum + section.items.filter(item => item.sourceRaw.length > 0).length,
      0,
    );
    updatedAt.add(doc.meta.updatedAt);
    for (const section of doc.sections) {
      for (const item of section.items) {
        if (item.sourceRaw.length === 0) continue;
        const urlResult = parseHttpUrl(item.sourceRaw);
        if (urlResult.ok) hosts.add(urlResult.value.hostname);
      }
    }
  }

  return ok({
    fileCount: files.length,
    totalSources,
    totalHeadlines,
    invalidFiles,
    distinctHosts: [...hosts].sort(),
    updatedAtValues: [...updatedAt].sort(),
  });
}

/** Read and parse a single corpus file through the adapter boundary. */
export function loadCorpusFile(
  source: CorpusSource,
  name: string,
  options: AnalyzeOptions = {},
): Result<CorpusFile> {
  assertNonEmptyString(name, '文件名');
  const config = options.config ?? DEFAULT_CONFIG;
  if (!source.names.includes(name)) {
    return err(new NotFoundError(`语料中不存在文件: ${name}`));
  }
  let raw: string;
  try {
    raw = source.read(name);
  } catch (cause) {
    return err(new NotFoundError(`无法读取文件: ${name}`, { cause }));
  }
  const parsed = parseDocument(raw, { config });
  if (!parsed.ok) return parsed;
  const report = validateDocument(raw, { config });
  return ok({ name, raw, document: parsed.value, report });
}

/** Group source URLs by hostname for a single parsed document. */
export function groupSourcesByHost(document: DigestDocument): Record<string, string[]> {
  const grouped: Record<string, string[]> = {};
  for (const section of document.sections) {
    for (const item of section.items) {
      if (!item.url) continue;
      const host = item.url.hostname;
      if (!grouped[host]) grouped[host] = [];
      grouped[host].push(item.sourceRaw);
    }
  }
  return grouped;
}
