import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CorpusSource } from '../../src/core/corpus.ts';

export interface MockCorpusSource extends CorpusSource {
  readonly readCalls: string[];
  readonly failOn: ReadonlySet<string>;
}

/** In-memory CorpusSource with read-call tracking and injectable read failures. */
export function createMockCorpusSource(
  files: Readonly<Record<string, string>>,
  options: { readonly failOn?: readonly string[] } = {},
): MockCorpusSource {
  const readCalls: string[] = [];
  const failOn = new Set(options.failOn ?? []);
  return {
    names: Object.keys(files).sort(),
    readCalls,
    failOn,
    read(name: string): string {
      readCalls.push(name);
      if (failOn.has(name) || !(name in files)) {
        throw new Error(`mock read failure: ${name}`);
      }
      return files[name];
    },
  };
}

/** Create a temporary directory with fixture files and a cleanup callback. */
export function createTempFixtureDir(
  files: Readonly<Record<string, string>>,
  directories: readonly string[] = [],
): { readonly rootDir: string; readonly cleanup: () => void } {
  const rootDir = mkdtempSync(join(tmpdir(), 'bkumy-test-'));
  for (const dir of directories) mkdirSync(join(rootDir, dir), { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    const path = join(rootDir, name);
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, content, 'utf8');
  }
  return { rootDir, cleanup: () => rmSync(rootDir, { recursive: true, force: true }) };
}

/** Build a normalized in-memory module map for dependency-graph tests. */
export function createGraphSources(
  modules: Readonly<Record<string, readonly string[]>>,
): Record<string, string> {
  const sources: Record<string, string> = {};
  for (const [file, imports] of Object.entries(modules)) {
    sources[file] = imports
      .map(specifier => `import { value } from '${specifier}';\nexport const result = value;\n`)
      .join('\n');
  }
  return sources;
}
