import { ParseError, ValidationError } from './errors.ts';
import { err, ok, type Result } from './result.ts';

export const CRLF = '\r\n';
export const LF = '\n';

export type LineEnding = typeof CRLF | typeof LF;

export function normalizeLineEndings(text: string): string {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
}

/** Split text into logical lines, discarding only the trailing newline. */
export function splitLines(text: string): string[] {
  if (text.length === 0) return [];
  const normalized = normalizeLineEndings(text);
  const lines = normalized.split('\n');
  if (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** Rebuild text with the requested line ending and a single trailing newline. */
export function joinLines(lines: readonly string[], ending: LineEnding = CRLF): string {
  if (lines.length === 0) return '';
  return `${lines.join(ending)}${ending}`;
}

/** Check that raw text consistently uses the requested line-ending style. */
export function usesLineEnding(raw: string, ending: LineEnding): boolean {
  return ending === CRLF ? raw.includes(CRLF) : !raw.includes(CRLF);
}

/** Shared line-ending validation for document parsing and validation. */
export function checkLineEnding(raw: string, ending: LineEnding): Result<void> {
  if (usesLineEnding(raw, ending)) return ok(undefined);
  const label = ending === CRLF ? 'CRLF' : 'LF';
  return err(new ValidationError(`文档应使用 ${label} 行尾`));
}

export function isBlank(line: string): boolean {
  return line.trim().length === 0;
}

export function parseHttpUrl(raw: string): Result<URL> {
  if (isBlank(raw)) {
    return err(new ValidationError('URL 不能为空'));
  }
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch (cause) {
    return err(new ParseError(`URL 格式非法: ${raw}`, { cause }));
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return err(new ValidationError(`URL 协议必须为 http(s): ${raw}`));
  }
  if (url.username !== '' || url.password !== '') {
    return err(new ValidationError(`URL 不允许包含凭据: ${raw}`));
  }
  if (url.hostname.length === 0) {
    return err(new ValidationError(`URL 缺少主机名: ${raw}`));
  }
  return ok(url);
}

export function stripPrefix(line: string, prefix: string): Result<string> {
  if (!line.startsWith(prefix)) {
    return err(new ParseError(`行缺少前缀 "${prefix}": ${line.slice(0, 80)}`));
  }
  const value = line.slice(prefix.length).trim();
  if (value.length === 0) {
    return err(new ParseError(`前缀 "${prefix}" 后缺少内容`));
  }
  return ok(value);
}

/** Extract the source URL text from a source attribution line. */
export function stripSourcePrefix(line: string, prefix: string): Result<string> {
  if (!line.startsWith(prefix)) return err(new ParseError('来源行缺少前缀'));
  const raw = line.slice(prefix.length).trim();
  if (raw.length === 0) return err(new ParseError('来源行缺少 URL'));
  return ok(raw);
}
