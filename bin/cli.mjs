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

function printUsage() {
  return [
    '用法: node bin/cli.mjs <command> [target]',
    '',
    '命令:',
    '  validate <file.md>   校验单篇快报文档结构与来源链接',
    '  corpus [dir]         汇总语料目录并输出统计报告',
    '  graph <dir>          分析源码模块依赖图与分层边界',
    '  help                 显示本帮助',
  ].join('\n');
}

function readTarget(target) {
  const path = resolve(target);
  const stat = statSync(path);
  if (!stat.isFile()) throw new Error(`目标不是文件: ${path}`);
  return readFileSync(path, 'utf8');
}

