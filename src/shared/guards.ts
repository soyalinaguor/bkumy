import { InvalidInputError, type ErrorContext } from './errors.ts';

function contextOf(name: string, rule: string, expected: string, received?: unknown, location?: number | string): ErrorContext {
  return { field: name, rule, expected, received, location };
}

export function assertNonEmptyString(value: unknown, name: string): asserts value is string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new InvalidInputError(`${name} 必须是非空字符串`, {
      context: contextOf(name, 'nonEmptyString', '非空字符串', value),
    });
  }
}

export function assertString(value: unknown, name: string): asserts value is string {
  if (typeof value !== 'string') {
    throw new InvalidInputError(`${name} 必须是字符串`, {
      context: contextOf(name, 'string', 'string', value),
    });
  }
}

export function assertPositiveInteger(value: unknown, name: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new InvalidInputError(`${name} 必须是正整数`, {
      context: contextOf(name, 'positiveInteger', '>= 1 的整数', value),
    });
  }
}

export function assertArray(value: unknown, name: string): asserts value is unknown[] {
  if (!Array.isArray(value)) {
    throw new InvalidInputError(`${name} 必须是数组`, {
      context: contextOf(name, 'array', 'Array', value),
    });
  }
}

export function assertRecord(
  value: unknown,
  name: string,
): asserts value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new InvalidInputError(`${name} 必须是普通对象`, {
      context: contextOf(name, 'record', 'plain object', value),
    });
  }
}
