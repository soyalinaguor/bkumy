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
