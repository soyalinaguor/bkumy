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

function main(argv = process.argv.slice(2)) {
  const [command, ...args] = argv;
  if (command === undefined || command === 'help' || command === '--help' || command === '-h') {
    console.log(printUsage());
    return 0;
  }
  if (!COMMANDS.has(command)) {
    console.error(`未知命令: ${command}\n${printUsage()}`);
    return 1;
  }

  const config = configFromEnv();

  if (command === 'validate') {
    const target = args[0];
    if (!target) throw new Error('validate 需要指定一个 markdown 文件路径');
    const report = validateDocument(readTarget(target), { config });
    console.log(formatValidationReport(report, target));
    return report.ok ? 0 : 1;
  }

  if (command === 'corpus') {
    const rootDir = resolve(args[0] ?? config.corpus.rootDir);
    const files = loadCorpusFiles(rootDir, config.corpus.extension);
    const result = analyzeCorpus(
      { names: Object.keys(files), read: name => files[name] },
      { config: { ...config, corpus: { ...config.corpus, rootDir } } },
    );
    if (!result.ok) throw result.error;
    console.log(formatCorpusSummary(result.value));
    return result.value.invalidFiles.length === 0 ? 0 : 1;
  }

  const target = args[0];
  if (!target) throw new Error('graph 需要指定源码目录路径');
  const sources = loadGraphSources({ rootDir: target });
  const layerOf = id => {
    if (id.startsWith('bin/')) return 'entrypoints';
    const match = /^src\/([^/]+)\//.exec(id);
    return match && ['shared', 'config', 'core', 'adapters'].includes(match[1]) ? match[1] : undefined;
  };
  const graphResult = buildDependencyGraph(sources, { layerOf });
  if (!graphResult.ok) throw graphResult.error;
  console.log(formatDependencyGraph(graphResult.value));
  return graphResult.value.cycles.length === 0 && graphResult.value.layerViolations.length === 0 ? 0 : 1;
}

try {
  process.exitCode = main();
} catch (error) {
  console.error(`错误: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
