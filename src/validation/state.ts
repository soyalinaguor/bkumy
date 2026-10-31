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
