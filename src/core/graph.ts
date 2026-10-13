import { MODULE_LAYERS, type ModuleLayer } from '../config/index.ts';
import { CycleDetectedError, InvalidInputError } from '../shared/errors.ts';
import { assertNonEmptyString } from '../shared/guards.ts';
import { err, ok, type Result } from '../shared/result.ts';

export interface ModuleEdge {
  readonly from: string;
  readonly to: string;
  readonly specifier: string;
  readonly line: number;
}

export interface DependencyGraph {
  readonly nodes: readonly string[];
  readonly edges: readonly ModuleEdge[];
  readonly cycles: readonly (readonly string[])[];
  readonly layerViolations: readonly string[];
}

export interface GraphOptions {
  /** Map a module id to a layer name for layering checks. */
  readonly layerOf?: (id: string) => ModuleLayer | undefined;
}

const IMPORT_RE = /^\s*(?:import|export)\b[\s\S]*?\bfrom\s+['"]([^'"]+)['"]/gm;
const SIDE_EFFECT_IMPORT_RE = /^\s*import\s+['"]([^'"]+)['"]/gm;

function resolveModuleId(fromFile: string, specifier: string): string | undefined {
  const withoutQuery = specifier.split(/[?#]/)[0];
  if (!withoutQuery.startsWith('.')) return undefined;
  const segments = fromFile.split('/').slice(0, -1);
  for (const part of withoutQuery.split('/')) {
    if (part === '.' || part === '') continue;
    if (part === '..') segments.pop();
    else segments.push(part);
  }
  let id = segments.join('/');
  if (id.endsWith('.ts') || id.endsWith('.mjs')) id = id.slice(0, -3);
  return id;
}

/** Extract relative import edges from a source file's text. */
export function extractEdges(fromFile: string, source: string): ModuleEdge[] {
  const edges: ModuleEdge[] = [];
  const patterns = [IMPORT_RE, SIDE_EFFECT_IMPORT_RE];
  for (const pattern of patterns) {
    pattern.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(source)) !== null) {
      const specifier = match[1];
      const to = resolveModuleId(fromFile, specifier);
      if (to === undefined) continue;
      const line = source.slice(0, match.index).split('\n').length;
      edges.push({ from: fromFile, to, specifier, line });
    }
  }
  return edges;
}

/**
 * Build a dependency graph from in-memory module sources and detect import
 * cycles plus upward/downward layer violations. Pure function: no filesystem I/O.
 */
export function buildDependencyGraph(
  sources: Readonly<Record<string, string>>,
  options: GraphOptions = {},
): Result<DependencyGraph> {
  try {
    assertNonEmptyString(Object.keys(sources).join(','), '模块列表');
  } catch (cause) {
    return err(cause as InvalidInputError);
  }
  const nodes = Object.keys(sources).sort().map(id => id.replace(/\.(ts|mjs)$/, ''));
  const edges: ModuleEdge[] = [];
  for (const [file, text] of Object.entries(sources)) {
    for (const edge of extractEdges(file, text)) {
      if (nodes.includes(edge.to)) edges.push(edge);
    }
  }

  // Tarjan-style DFS cycle enumeration on normalized edges.
  const adjacency = new Map<string, string[]>();
  for (const node of nodes) adjacency.set(node, []);
  for (const edge of edges) adjacency.get(edge.from)?.push(edge.to);

  const cycles: string[][] = [];
  const seen = new Set<string>();
  const visit = (node: string, path: string[], visiting: Set<string>): void => {
    if (visiting.has(node)) {
      const start = path.indexOf(node);
      const cycle = [...path.slice(start), node];
      const key = cycle.slice(0, -1).sort().join('->');
      if (!seen.has(key)) {
        seen.add(key);
        cycles.push(cycle);
      }
      return;
    }
    if (path.length > nodes.length) return;
    visiting.add(node);
    path.push(node);
    for (const next of adjacency.get(node) ?? []) visit(next, path, visiting);
    path.pop();
    visiting.delete(node);
  };
  for (const node of nodes) visit(node, [], new Set());

  const layerViolations: string[] = [];
  if (options.layerOf) {
    for (const edge of edges) {
      const fromLayer = options.layerOf(edge.from);
      const toLayer = options.layerOf(edge.to);
      if (fromLayer === undefined || toLayer === undefined) continue;
      if (MODULE_LAYERS[fromLayer] > MODULE_LAYERS[toLayer]) continue;
      // Imports must flow strictly from higher layer index to lower index.
      layerViolations.push(
        `${edge.from} (${fromLayer}) -> ${edge.to} (${toLayer}) 违反分层依赖方向`,
      );
    }
  }

  return ok({ nodes, edges, cycles, layerViolations });
}

export function assertAcyclic(graph: DependencyGraph): void {
  if (graph.cycles.length > 0) {
    throw new CycleDetectedError(`检测到循环依赖: ${graph.cycles.map(c => c.join(' -> ')).join('; ')}`);
  }
}
