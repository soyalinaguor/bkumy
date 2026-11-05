export type ErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'PARSE_ERROR'
  | 'VALIDATION_ERROR'
  | 'IO_ERROR'
  | 'EXTERNAL_ERROR'
  | 'CYCLE_DETECTED'
  | 'INTERNAL_ERROR';

/** Structured, machine-readable context attached to a ToolkitError. */
export interface ErrorContext {
  /** Name or path of the offending input (e.g. "options.expectedSourceCount"). */
  readonly field?: string;
  /** Rule that was violated (e.g. "positiveInteger", "enum", "unique"). */
  readonly rule?: string;
  /** Human-readable expectation (e.g. ">= 1", "crlf | lf"). */
  readonly expected?: string;
  /** Offending value or index, kept for diagnostics. */
  readonly received?: unknown;
  /** One-based line number or collection index where the failure occurred. */
  readonly location?: number | string;
  readonly [key: string]: unknown;
}

export interface ToolkitErrorOptions {
  readonly cause?: unknown;
  readonly context?: ErrorContext;
}

const CONTEXT_LABELS: Readonly<Record<string, string>> = {
  field: '字段',
  rule: '规则',
  expected: '期望',
  received: '实际',
  location: '位置',
};

function formatValue(value: unknown): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'bigint' || typeof value === 'symbol') return String(value);
  try {
    const json = JSON.stringify(value);
    return json === undefined ? String(value) : json;
  } catch {
    return String(value);
  }
}

/** Append deterministic, locatable context to an error message. */
export function formatErrorContext(context: ErrorContext | undefined): string {
  if (!context) return '';
  const parts: string[] = [];
  for (const [key, label] of Object.entries(CONTEXT_LABELS)) {
    const value = context[key];
    if (value === undefined) continue;
    parts.push(`${label}=${key === 'received' ? formatValue(value) : String(value)}`);
  }
  for (const [key, value] of Object.entries(context)) {
    if (key in CONTEXT_LABELS || value === undefined) continue;
    parts.push(`${key}=${formatValue(value)}`);
  }
  return parts.length === 0 ? '' : ` [${parts.join(', ')}]`;
}

export class ToolkitError extends Error {
  readonly code: ErrorCode;
  readonly cause?: unknown;
  readonly context?: ErrorContext;

  constructor(code: ErrorCode, message: string, options: ToolkitErrorOptions = {}) {
    super(message + formatErrorContext(options.context));
    this.name = new.target.name;
    this.code = code;
    this.cause = options.cause;
    this.context = options.context;
  }
}

export class InvalidInputError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('INVALID_INPUT', message, options);
  }
}

export class NotFoundError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('NOT_FOUND', message, options);
  }
}

export class ParseError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('PARSE_ERROR', message, options);
  }
}

export class ValidationError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('VALIDATION_ERROR', message, options);
  }
}

export class IoError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('IO_ERROR', message, options);
  }
}

/** Failure raised by an external dependency or out-of-process call. */
export class ExternalError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('EXTERNAL_ERROR', message, options);
  }
}

export class CycleDetectedError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('CYCLE_DETECTED', message, options);
  }
}

/** Unexpected failure that should not expose internal details to callers. */
export class InternalError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('INTERNAL_ERROR', message, options);
  }
}

export function isToolkitError(value: unknown): value is ToolkitError {
  return value instanceof ToolkitError;
}

const ERROR_CODE_SET = new Set<ErrorCode>([
  'INVALID_INPUT',
  'NOT_FOUND',
  'PARSE_ERROR',
  'VALIDATION_ERROR',
  'IO_ERROR',
  'EXTERNAL_ERROR',
  'CYCLE_DETECTED',
  'INTERNAL_ERROR',
]);

export function isErrorCode(value: unknown): value is ErrorCode {
  return typeof value === 'string' && ERROR_CODE_SET.has(value as ErrorCode);
}

/** Error code corresponding to each error class, for stable machine handling. */
export const ERROR_CODES = Object.freeze({
  INVALID_INPUT: 'INVALID_INPUT',
  NOT_FOUND: 'NOT_FOUND',
  PARSE_ERROR: 'PARSE_ERROR',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  IO_ERROR: 'IO_ERROR',
  EXTERNAL_ERROR: 'EXTERNAL_ERROR',
  CYCLE_DETECTED: 'CYCLE_DETECTED',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
} as const satisfies Record<ErrorCode, ErrorCode>);

/** Class to instantiate for a given code; unknown codes fall back to ToolkitError. */
export function errorClassForCode(code: ErrorCode): new (message: string, options?: ToolkitErrorOptions) => ToolkitError {
  switch (code) {
    case 'INVALID_INPUT': return InvalidInputError;
    case 'NOT_FOUND': return NotFoundError;
    case 'PARSE_ERROR': return ParseError;
    case 'VALIDATION_ERROR': return ValidationError;
    case 'IO_ERROR': return IoError;
    case 'EXTERNAL_ERROR': return ExternalError;
    case 'CYCLE_DETECTED': return CycleDetectedError;
    case 'INTERNAL_ERROR': return InternalError;
    default: return ToolkitError;
  }
}

/** Build a typed error from a code, preserving cause and context. */
export function createError(
  code: ErrorCode,
  message: string,
  options: ToolkitErrorOptions = {},
): ToolkitError {
  return new (errorClassForCode(code))(message, options);
}

const SENSITIVE_KEY_RE = /^(?:authorization|cookie|set-cookie|token|access[-_]?token|refresh[-_]?token|api[-_]?key|secret|password|passwd|credential|private[-_]?key|session|bearer)$/i;
const SECRET_VALUE_RE = /\b((?:api[-_]?key|access[-_]?token|refresh[-_]?token|token|secret|password|passwd))\s*([:=])\s*[^\s,;]+/gi;

/** Redact sensitive context keys and credential-like substrings in diagnostics. */
export function redactSensitive(value: unknown, seen: WeakSet<object> = new WeakSet()): unknown {
  if (typeof value === 'string') {
    return value
      .replace(SECRET_VALUE_RE, '$1$2***')
      .replace(/Bearer\s+\S+/gi, 'Bearer ***');
  }
  if (Array.isArray(value)) return value.map(item => redactSensitive(item, seen));
  if (value !== null && typeof value === 'object') {
    if (seen.has(value)) return '[Circular]';
    seen.add(value);
    if (value instanceof Error) {
      return { name: value.name, message: redactSensitive(value.message, seen) };
    }
    if (value instanceof URL) {
      const copy = new URL(value.href);
      copy.username = '';
      copy.password = '';
      for (const key of [...copy.searchParams.keys()]) {
        if (SENSITIVE_KEY_RE.test(key)) copy.searchParams.set(key, '***');
      }
      return copy.href;
    }
    if (value instanceof Date || value instanceof RegExp) return value.toString();
    if (Array.isArray(value)) return value.map(item => redactSensitive(item, seen));
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      out[key] = SENSITIVE_KEY_RE.test(key) ? '***' : redactSensitive(entry, seen);
    }
    return out;
  }
  return value;
}

/** Return a safe, redacted copy of an error context for logging or serialization. */
export function sanitizeContext(context: ErrorContext | undefined): ErrorContext | undefined {
  if (!context) return undefined;
  return redactSensitive(context) as ErrorContext;
}

/** Produce a stable single-line summary of any failure for logs, without secrets. */
export function describeError(value: unknown): string {
  if (isToolkitError(value)) {
    return `[${value.code}] ${redactSensitive(value.message)}`;
  }
  const message = value instanceof Error ? value.message : String(value);
  return `[UNKNOWN] ${redactSensitive(message)}`;
}

/** Normalize any thrown value into a ToolkitError, preserving structured failures. */
export function toToolkitError(value: unknown, fallbackCode: ErrorCode = 'INVALID_INPUT'): ToolkitError {
  if (isToolkitError(value)) return value;
  const message = value instanceof Error ? value.message : String(value);
  return new ToolkitError(fallbackCode, message, { cause: value });
}

/** Wrap an arbitrary failure as a typed error with a safe public message. */
export function wrapError(
  value: unknown,
  code: ErrorCode,
  publicMessage: string,
  context?: ErrorContext,
): ToolkitError {
  const cause = isToolkitError(value)
    ? value
    : value instanceof Error
      ? value
      : new Error(String(value));
  const safeContext = sanitizeContext(context);
  if (isToolkitError(value) && safeContext === undefined) return value;
  return createError(code, publicMessage, { cause, context: safeContext });
}
