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
