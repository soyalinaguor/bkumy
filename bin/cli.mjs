#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  analyzeCorpus,
  buildDependencyGraph,
  configFromEnv,
  formatCorpusSummary,
  formatDependencyGraph,
  formatValidationReport,
  loadCorpusFiles,
  loadGraphSources,
  validateDocument,
} from '../src/index.ts';

const COMMANDS = new Set(['validate', 'corpus', 'graph', 'help']);

