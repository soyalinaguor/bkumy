import { toToolkitError, type ToolkitError } from './errors.ts';

export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E = ToolkitError> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E = ToolkitError> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

export function err<E = ToolkitError>(error: E): Err<E> {
  return { ok: false, error };
}

export function unwrap<T, E>(result: Result<T, E>): T {
  if (result.ok) return result.value;
  const error = result.error;
  throw error instanceof Error ? error : new Error(String(error));
}

export function mapResult<T, U, E>(
  result: Result<T, E>,
  mapper: (value: T) => U,
): Result<U, E> {
  return result.ok ? ok(mapper(result.value)) : result;
}

export function tryResult<T>(fn: () => T): Result<T> {
  try {
    return ok(fn());
  } catch (cause) {
    return { ok: false, error: toToolkitError(cause) };
  }
}

export async function tryAsyncResult<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await fn());
  } catch (cause) {
    return { ok: false, error: toToolkitError(cause, 'IO_ERROR') };
  }
}
