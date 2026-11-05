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

export function toToolkitError(value: unknown, fallbackCode: ErrorCode = 'INVALID_INPUT'): ToolkitError {
  if (isToolkitError(value)) return value;
  const message = value instanceof Error ? value.message : String(value);
  return new ToolkitError(fallbackCode, message, { cause: value });
}
