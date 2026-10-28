export type ErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'PARSE_ERROR'
  | 'VALIDATION_ERROR'
  | 'IO_ERROR'
  | 'CYCLE_DETECTED';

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
}

export class ToolkitError extends Error {
  readonly code: ErrorCode;
  readonly cause?: unknown;

  constructor(code: ErrorCode, message: string, options: ToolkitErrorOptions = {}) {
    super(message);
    this.name = new.target.name;
    this.code = code;
    this.cause = options.cause;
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

export class CycleDetectedError extends ToolkitError {
  constructor(message: string, options?: ToolkitErrorOptions) {
    super('CYCLE_DETECTED', message, options);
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
