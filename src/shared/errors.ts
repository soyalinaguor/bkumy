export type ErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'PARSE_ERROR'
  | 'VALIDATION_ERROR'
  | 'IO_ERROR'
  | 'CYCLE_DETECTED';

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
