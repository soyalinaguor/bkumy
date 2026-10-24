import { MODULE_LAYERS, type ModuleLayer } from './constants.ts';

const LAYER_NAMES = new Set<string>(Object.keys(MODULE_LAYERS));

/** Determine the architectural layer of a normalized module id. */
export function layerOfModuleId(id: string): ModuleLayer | undefined {
  if (id.startsWith('bin/') || id === 'bin/cli') return 'entrypoints';
  const match = /^src\/([^/]+)\//.exec(id);
  if (match && LAYER_NAMES.has(match[1])) return match[1] as ModuleLayer;
  return undefined;
}

/** True when an edge from `from` to `to` respects the strict layer order. */
export function isAllowedLayerEdge(
  from: ModuleLayer,
  to: ModuleLayer,
): boolean {
  return MODULE_LAYERS[from] > MODULE_LAYERS[to];
}
