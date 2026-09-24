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
