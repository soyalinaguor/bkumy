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
