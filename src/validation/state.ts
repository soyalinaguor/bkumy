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

