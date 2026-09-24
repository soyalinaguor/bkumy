import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { IoError } from '../shared/errors.ts';

const SOURCE_EXTENSIONS = new Set(['.ts', '.mjs']);

export interface FsGraphSourceOptions {
  readonly rootDir: string;
  readonly exclude?: readonly string[];
}

function walk(dir: string, root: string, exclude: readonly string[], out: Record<string, string>): void {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch (cause) {
    throw new IoError(`无法读取源码目录: ${dir}`, { cause });
  }
  for (const entry of entries) {
    const fullPath = join(dir, entry);
    const rel = relative(root, fullPath).split(sep).join('/');
    if (exclude.some(pattern => rel === pattern || rel.startsWith(`${pattern}/`))) continue;
    const stat = statSync(fullPath);
    if (stat.isDirectory()) {
      walk(fullPath, root, exclude, out);
    } else if (SOURCE_EXTENSIONS.has(entry.slice(entry.lastIndexOf('.')))) {
      out[rel] = readFileSync(fullPath, 'utf8');
    }
  }
}

/** Load a directory's TypeScript/ESM sources into graph-friendly module map. */
export function loadGraphSources(options: FsGraphSourceOptions): Record<string, string> {
  const root = resolve(options.rootDir);
  try {
    if (!statSync(root).isDirectory()) throw new IoError(`不是目录: ${root}`);
  } catch (cause) {
    if (cause instanceof IoError) throw cause;
    throw new IoError(`无法访问目录: ${root}`, { cause });
  }
  const sources: Record<string, string> = {};
  walk(root, root, options.exclude ?? ['node_modules', '.git'], sources);
  return sources;
}
