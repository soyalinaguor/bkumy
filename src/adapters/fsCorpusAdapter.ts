import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DEFAULT_CONFIG } from '../config/index.ts';
import type { ToolkitConfig } from '../config/index.ts';
import { IoError } from '../shared/errors.ts';
import type { CorpusSource } from '../core/corpus.ts';

export interface FsCorpusAdapterOptions {
  readonly rootDir?: string;
  readonly config?: ToolkitConfig;
}

/** Filesystem adapter implementing the core CorpusSource contract. */
export class FsCorpusAdapter implements CorpusSource {
  readonly rootDir: string;
  readonly names: readonly string[];
  private readonly config: ToolkitConfig;

  constructor(options: FsCorpusAdapterOptions = {}) {
    this.config = options.config ?? DEFAULT_CONFIG;
    this.rootDir = resolve(options.rootDir ?? this.config.corpus.rootDir);
    this.names = FsCorpusAdapter.listMarkdownFiles(this.rootDir, this.config.corpus.extension);
  }

  private static listMarkdownFiles(rootDir: string, extension: string): string[] {
    let entries: string[];
    try {
      const stat = statSync(rootDir);
      if (!stat.isDirectory()) {
        throw new IoError(`语料根目录不是目录: ${rootDir}`);
      }
      entries = readdirSync(rootDir);
    } catch (cause) {
      if (cause instanceof IoError) throw cause;
      throw new IoError(`无法读取语料根目录: ${rootDir}`, { cause });
    }
    return entries
      .filter(name => name.endsWith(extension) && statSync(join(rootDir, name)).isFile())
      .sort();
  }

  read(name: string): string {
    if (!this.names.includes(name)) {
      throw new IoError(`语料文件不存在: ${name}`);
    }
    try {
      return readFileSync(join(this.rootDir, name), 'utf8');
    } catch (cause) {
      throw new IoError(`无法读取语料文件: ${name}`, { cause });
    }
  }
}

export function createFsCorpusAdapter(options?: FsCorpusAdapterOptions): FsCorpusAdapter {
  return new FsCorpusAdapter(options);
}

/** Load all corpus files in a directory into an in-memory map for analysis. */
export function loadCorpusFiles(rootDir: string, extension = '.md'): Record<string, string> {
  const adapter = new FsCorpusAdapter({ rootDir, config: { ...DEFAULT_CONFIG, corpus: { ...DEFAULT_CONFIG.corpus, extension } } });
  const files: Record<string, string> = {};
  for (const name of adapter.names) files[name] = adapter.read(name);
  return files;
}
