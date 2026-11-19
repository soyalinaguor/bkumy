import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  CycleDetectedError,
  InvalidInputError,
  assertAcyclic,
  buildDependencyGraph,
  extractEdges,
  layerOfModuleId,
} from '../../../src/index.ts';
import { createGraphSources } from '../../helpers/mocks.ts';

describe('extractEdges', () => {
  it('extracts static imports, re-exports and side-effect imports with line numbers', () => {
    const source = [
      "import { a } from './a.ts';",
      "export * from '../b/index.ts';",
      "import './side.mjs';",
      "import { ext } from 'node:fs';",
    ].join('\n');
    const edges = extractEdges('src/core/x.ts', source);

    assert.deepEqual(edges.map(e => [e.to, e.specifier, e.line]), [
      ['src/core/a', './a.ts', 1],
      ['src/b/index', '../b/index.ts', 2],
      ['src/core/side', './side.mjs', 3],
    ]);
  });
});
