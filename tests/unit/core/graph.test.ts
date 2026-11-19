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

describe('buildDependencyGraph', () => {
  it('normalizes nodes, resolves only internal edges and leaves acyclic graphs clean', () => {
    const sources = createGraphSources({
      'src/shared/text.ts': [],
      'src/core/parser.ts': ['../shared/text.ts'],
      'src/core/validator.ts': ['./parser.ts'],
    });
    const result = buildDependencyGraph(sources);

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.deepEqual(result.value.nodes, [
      'src/core/parser',
      'src/core/validator',
      'src/shared/text',
    ]);
    assert.equal(result.value.edges.length, 2);
    assert.deepEqual(result.value.cycles, []);
    assert.deepEqual(result.value.layerViolations, []);
    assert.doesNotThrow(() => assertAcyclic(result.value));
  });

  it('detects a two-node dependency cycle and makes assertAcyclic throw', () => {
    const sources = createGraphSources({
      'src/core/a.ts': ['./b.ts'],
      'src/core/b.ts': ['./a.ts'],
    });
    const result = buildDependencyGraph(sources);

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.cycles.length, 1);
    assert.deepEqual(result.value.cycles[0], ['src/core/a', 'src/core/b', 'src/core/a']);
    assert.throws(() => assertAcyclic(result.value), CycleDetectedError);
  });

  it('reports layer violations for same-layer or upward imports', () => {
    const sources = createGraphSources({
      'src/shared/base.ts': [],
      'src/core/service.ts': ['../shared/base.ts'],
      'src/shared/bad.ts': ['../core/service.ts'],
    });
    const result = buildDependencyGraph(sources, { layerOf: layerOfModuleId });

    assert.equal(result.ok, true);
    if (!result.ok) return;
    assert.equal(result.value.layerViolations.length, 1);
    assert.match(result.value.layerViolations[0], /src\/shared\/bad \(shared\) -> src\/core\/service \(core\)/);
  });

  it('returns InvalidInputError for an empty module map', () => {
    const result = buildDependencyGraph({});
    assert.equal(result.ok, false);
    if (result.ok) return;
    assert.ok(result.error instanceof InvalidInputError);
  });
});
