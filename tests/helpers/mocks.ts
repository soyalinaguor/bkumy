import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { CorpusSource } from '../../src/core/corpus.ts';

export interface MockCorpusSource extends CorpusSource {
  readonly readCalls: string[];
  readonly failOn: ReadonlySet<string>;
}

/** In-memory CorpusSource with read-call tracking and injectable read failures. */
