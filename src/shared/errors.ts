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

