import {
  InvalidInputError,
  ValidationError,
  type ErrorContext,
} from '../shared/errors.ts';
import { ok, err, type Result } from '../shared/result.ts';
import { requireEnum, requireInteger, requireText, requireUniqueStrings } from './contracts.ts';

/** Ordered parser phases; transitions may only move forward by one step. */
export const PARSER_STATES = Object.freeze([
  'empty',
  'title',
  'meta',
  'summary',
  'body',
  'digest',
  'section',
  'complete',
] as const);

export type ParserState = (typeof PARSER_STATES)[number];

/** Ordered dependency graph lifecycle states. */
export const GRAPH_STATES = Object.freeze(['idle', 'loaded', 'analyzed', 'checked'] as const);
export type GraphState = (typeof GRAPH_STATES)[number];

/** Ordered corpus analysis lifecycle states. */
export const CORPUS_STATES = Object.freeze(['idle', 'opened', 'analyzed'] as const);
export type CorpusState = (typeof CORPUS_STATES)[number];

function nextState<T extends string>(
  states: readonly T[],
  current: unknown,
  expected: unknown,
  transition: string,
  options: { field?: string; location?: number | string } = {},
): T {
  const field = options.field ?? 'state';
  const from = requireEnum(current, states, { field: `${field}.current` });
  const to = requireEnum(expected, states, { field: `${field}.expected` });
  const fromIndex = states.indexOf(from);
  const toIndex = states.indexOf(to);
  if (toIndex !== fromIndex + 1) {
    const context: ErrorContext = {
      field,
      rule: 'stateTransition',
      expected: `${from} -> ${states[fromIndex + 1] ?? '(终态)'}`,
      received: `${from} -> ${to}`,
      transition,
      ...(options.location === undefined ? {} : { location: options.location }),
    };
    throw new ValidationError(`非法状态转换 ${from} -> ${to} (${transition})`, { context });
  }
  return to;
}

/** Assert a single-step forward parser transition and return the new state. */
export function transitionParserState(
  current: unknown,
  expected: unknown,
  transition: string,
  options?: { location?: number | string },
): ParserState {
  return nextState(PARSER_STATES, current, expected, transition, { ...options, field: 'parserState' });
}

/** Assert a single-step forward graph lifecycle transition. */
export function transitionGraphState(
  current: unknown,
  expected: unknown,
  transition: string,
): GraphState {
  return nextState(GRAPH_STATES, current, expected, transition, { field: 'graphState' });
}

/** Assert a single-step forward corpus lifecycle transition. */
export function transitionCorpusState(
  current: unknown,
  expected: unknown,
  transition: string,
): CorpusState {
  return nextState(CORPUS_STATES, current, expected, transition, { field: 'corpusState' });
}

/** Require a state to be one of the allowed states for an operation. */
export function requireState<T extends string>(
  current: unknown,
  allowed: readonly T[],
  operation: string,
  field = 'state',
): T {
  return requireEnum(current, allowed, {
    field,
    rule: 'statePrecondition',
    expected: allowed.join(' | '),
  });
}

/** Verify the section headings appear in strict ascending order (no duplicates). */
export function assertHeadingOrder(
  headings: readonly string[],
  expected: readonly string[],
  field = 'headings',
): void {
  requireUniqueStrings([...expected], { field: `${field}.expected` });
  const positions = expected.map(heading => {
    const index = headings.indexOf(heading);
    if (index < 0) {
      throw new ValidationError(`文档缺少章节 "${heading}"`, {
        context: { field, rule: 'requiredHeading', expected: heading, received: headings },
      });
    }
    return index;
  });
  for (let i = 1; i < positions.length; i += 1) {
    if (positions[i] <= positions[i - 1]) {
      throw new ValidationError(
        `章节顺序不正确: "${expected[i - 1]}" 必须位于 "${expected[i]}" 之前`,
        {
          context: {
            field,
            rule: 'headingOrder',
            expected: `${expected.join(' -> ')}`,
            received: `${expected[i - 1]}@${positions[i - 1] + 1}, ${expected[i]}@${positions[i] + 1}`,
          },
        },
      );
    }
  }
}

/** Ensure an item appears only after its required predecessor in a collection. */
export function assertPairingOrder(
  items: readonly { readonly headline: string; readonly sourceRaw: string; readonly lineNumber: number }[],
  field = 'digestItems',
): Result<void> {
  requireInteger(items.length, 0, 100000, { field: `${field}.length` });
  let pendingHeadline: string | undefined;
  for (const item of items) {
    const lineNumber = requireInteger(item.lineNumber, 1, Number.MAX_SAFE_INTEGER, {
      field: `${field}.lineNumber`,
    });
    if (item.sourceRaw.length > 0) {
      if (pendingHeadline === undefined) {
        return err(new ValidationError('来源行之前缺少标题', {
          context: { field, rule: 'sourceRequiresHeadline', location: lineNumber },
        }));
      }
      pendingHeadline = undefined;
    } else {
      if (pendingHeadline !== undefined) {
        return err(new ValidationError(`标题 "${pendingHeadline.slice(0, 40)}" 缺少来源行`, {
          context: { field, rule: 'headlineRequiresSource', location: lineNumber },
        }));
      }
      pendingHeadline = requireText(item.headline, { field: `${field}.headline`, location: lineNumber });
    }
  }
  if (pendingHeadline !== undefined) {
    return err(new ValidationError('末尾标题缺少来源行', {
      context: { field, rule: 'headlineRequiresSource', location: 'EOF' },
    }));
  }
  return ok(undefined);
}

/** Guard against feature use before the owning subsystem has been initialized. */
export function assertInitialized(
  value: unknown,
  subsystem: string,
  operation: string,
): void {
  if (value === null || value === undefined) {
    throw new InvalidInputError(`${subsystem} 尚未初始化，无法执行 ${operation}`, {
      context: {
        field: subsystem,
        rule: 'initialized',
        expected: '已初始化实例',
        received: value,
        operation,
      },
    });
  }
}
