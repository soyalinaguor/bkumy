import {
  InvalidInputError,
  ValidationError,
  type ErrorContext,
  type ToolkitError,
} from '../shared/errors.ts';
import { ok, err, type Result } from '../shared/result.ts';

/** Maximum accepted length of a single configuration string marker. */
export const MAX_MARKER_LENGTH = 200;
/** Maximum accepted length of a file path or module identifier. */
export const MAX_IDENTIFIER_LENGTH = 1024;
/** Maximum accepted number of modules in a dependency graph or files in a corpus. */
export const MAX_COLLECTION_SIZE = 10000;

export interface ValidationOptions {
  /** Field path used in error messages and context (e.g. "document.lineEnding"). */
  readonly field?: string;
  /** One-based line number or collection index for precise diagnostics. */
  readonly location?: number | string;
  /** Error class to throw; defaults to InvalidInputError. */
  readonly errorClass?: new (message: string, options?: { context?: ErrorContext; cause?: unknown }) => ToolkitError;
}

function context(
  value: unknown,
  rule: string,
  expected: string,
  options: ValidationOptions,
): ErrorContext {
  return {
    field: options.field ?? 'value',
    rule,
    expected,
    received: value,
    ...(options.location === undefined ? {} : { location: options.location }),
  };
}

function fail(
  message: string,
  value: unknown,
  rule: string,
  expected: string,
  options: ValidationOptions,
): never {
  const ErrorCtor = options.errorClass ?? InvalidInputError;
  throw new ErrorCtor(message, { context: context(value, rule, expected, options) });
}

/** Require a non-empty string within an explicit length range. */
export function requireText(
  value: unknown,
  options: ValidationOptions = {},
  minLength = 1,
  maxLength = MAX_MARKER_LENGTH,
): string {
  const name = options.field ?? 'value';
  if (typeof value !== 'string') {
    fail(`${name} 必须是字符串`, value, 'string', 'string', options);
  }
  const trimmed = value.trim();
  if (trimmed.length < minLength) {
    fail(
      `${name} 不能为空`,
      value,
      'nonEmptyString',
      `长度 >= ${minLength}`,
      options,
    );
  }
  if (value.length > maxLength) {
    fail(`${name} 超出长度上限 ${maxLength}`, value, 'maxLength', `长度 <= ${maxLength}`, options);
  }
  return trimmed;
}

/** Require a finite integer within the inclusive [min, max] range. */
export function requireInteger(
  value: unknown,
  min: number,
  max: number,
  options: ValidationOptions = {},
): number {
  const name = options.field ?? 'value';
  if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value)) {
    fail(`${name} 必须是整数`, value, 'integer', 'integer', options);
  }
  if (value < min || value > max) {
    fail(`${name} 超出允许范围 [${min}, ${max}]`, value, 'range', `[${min}, ${max}]`, options);
  }
  return value;
}

/** Require a non-negative, finite line number. */
export function requireLineNumber(value: unknown, options: ValidationOptions = {}): number {
  return requireInteger(value, 1, Number.MAX_SAFE_INTEGER, {
    ...options,
    field: options.field ?? 'lineNumber',
  });
}

/** Require a value to be one of a fixed set of allowed values. */
export function requireEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  options: ValidationOptions = {},
): T {
  const name = options.field ?? 'value';
  if (allowed.length === 0) {
    fail(`${name} 的枚举定义不能为空`, allowed, 'nonEmptyEnum', '至少一项', options);
  }
  if (typeof value !== 'string' || !allowed.includes(value as T)) {
    fail(`${name} 必须是 ${allowed.join(' | ')} 之一`, value, 'enum', allowed.join(' | '), options);
  }
  return value as T;
}

/** Require a plain object (not null, not an array). */
export function requireRecord(
  value: unknown,
  options: ValidationOptions = {},
): Record<string, unknown> {
  const name = options.field ?? 'value';
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    fail(`${name} 必须是普通对象`, value, 'record', 'plain object', options);
  }
  return value as Record<string, unknown>;
}

/** Require an array with a bounded, non-empty size. */
export function requireArray<T>(
  value: unknown,
  options: ValidationOptions = {},
  minLength = 1,
  maxLength = MAX_COLLECTION_SIZE,
): T[] {
  const name = options.field ?? 'value';
  if (!Array.isArray(value)) {
    fail(`${name} 必须是数组`, value, 'array', 'Array', options);
  }
  if (value.length < minLength) {
    fail(`${name} 至少需要 ${minLength} 项`, value, 'minLength', `长度 >= ${minLength}`, options);
  }
  if (value.length > maxLength) {
    fail(`${name} 最多允许 ${maxLength} 项`, value, 'maxLength', `长度 <= ${maxLength}`, options);
  }
  return value as T[];
}

/** Require an array whose string items are non-empty and contain no duplicates. */
export function requireUniqueStrings(
  value: unknown,
  options: ValidationOptions = {},
  maxLength = MAX_COLLECTION_SIZE,
): string[] {
  const items = requireArray<unknown>(value, options, 1, maxLength);
  const seen = new Map<string, number>();
  const result: string[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const item = requireText(items[i], {
      ...options,
      location: options.location === undefined ? i + 1 : `${options.location}[${i + 1}]`,
    });
    const key = item.toLowerCase();
    const previous = seen.get(key);
    if (previous !== undefined) {
      fail(
        `${options.field ?? 'value'} 存在重复项 "${item}" (第 ${previous} 项与第 ${i + 1} 项)`,
        item,
        'unique',
        '无重复项',
        { ...options, location: options.location === undefined ? i + 1 : `${options.location}[${i + 1}]` },
      );
    }
    seen.set(key, i + 1);
    result.push(item);
  }
  return result;
}

/** Validate a source URL via a caller-supplied parser and reject duplicates. */
export function requireUniqueSources<T>(
  raws: readonly string[],
  parse: (raw: string) => Result<T>,
  options: ValidationOptions = {},
): string[] {
  seenSources(raws, parse, options);
  return [...raws];
}

function seenSources<T>(
  raws: readonly string[],
  parse: (raw: string) => Result<T>,
  options: ValidationOptions,
): Map<string, number> {
  const seen = new Map<string, number>();
  for (let i = 0; i < raws.length; i += 1) {
    const raw = raws[i];
    const location = options.location === undefined ? i + 1 : `${options.location}[${i + 1}]`;
    try {
      requireText(raw, { ...options, location });
    } catch (cause) {
      throw new ValidationError(`第 ${location} 条来源 URL 为空`, {
        context: context(raw, 'nonEmptyString', '非空 URL', { ...options, location }),
        cause,
      });
    }
    const parsed = parse(raw);
    if (!parsed.ok) {
      throw new ValidationError(`第 ${location} 条来源 URL 非法`, {
        context: context(raw, 'httpUrl', 'http(s) URL', { ...options, location }),
        cause: parsed.error,
      });
    }
    const normalized = parsed.value instanceof URL ? parsed.value.href : raw.trim();
    const key = normalized.toLowerCase();
    const previous = seen.get(key);
    if (previous !== undefined) {
      throw new ValidationError(
        `来源 URL 重复: 第 ${previous} 条与第 ${location} 条 (${raw})`,
        { context: context(raw, 'unique', '无重复来源', { ...options, location }) },
      );
    }
    seen.set(key, location as number);
  }
  return seen;
}

/** Collect structured validation issues without aborting on the first failure. */
export function collectIssues<T>(
  items: readonly T[],
  check: (item: T, index: number) => Result<void>,
  options: ValidationOptions = {},
): Result<void> {
  const issues: string[] = [];
  for (let i = 0; i < items.length; i += 1) {
    const result = check(items[i], i);
    if (!result.ok) {
      issues.push(`第 ${i + 1} 项: ${result.error.message}`);
    }
  }
  if (issues.length > 0) {
    const name = options.field ?? 'value';
    return err(new ValidationError(`${name} 存在 ${issues.length} 处校验错误: ${issues.join('; ')}`, {
      context: context(issues.length, 'collect', '0 处错误', options),
    }));
  }
  return ok(undefined);
}
