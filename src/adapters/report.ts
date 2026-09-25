import type { DependencyGraph, CorpusSummary, ValidationReport } from '../core/index.ts';
import { joinLines } from '../shared/text.ts';

/** Serialize a validation report into human-readable lines. */
export function formatValidationReport(report: ValidationReport, name = 'document'): string {
  const lines = [
    `[${name}] ${report.ok ? 'PASS' : 'FAIL'}`,
    `标题: ${report.stats.title}`,
    `正文段落: ${report.stats.bodyParagraphs}`,
    `来源条目: ${report.stats.sourceCount}`,
    `板块数量: ${report.stats.sectionCount}`,
  ];
  for (const issue of report.issues) {
    lines.push(`  - ${issue.code}: ${issue.message}${issue.lineNumber ? ` (第 ${issue.lineNumber} 行)` : ''}`);
  }
  return lines.join('\n');
}

/** Serialize a corpus summary into human-readable lines. */
export function formatCorpusSummary(summary: CorpusSummary): string {
  return [
    `文件数: ${summary.fileCount}`,
    `来源总数: ${summary.totalSources}`,
    `标题总数: ${summary.totalHeadlines}`,
    `主机名: ${summary.distinctHosts.join(', ') || '(无)'}`,
    `更新时间集合: ${summary.updatedAtValues.join(', ') || '(无)'}`,
    `异常文件数: ${summary.invalidFiles.length}`,
    ...summary.invalidFiles.map(name => `  - ${name}`),
  ].join('\n');
}

/** Serialize a dependency graph and its boundary diagnostics. */
export function formatDependencyGraph(graph: DependencyGraph): string {
  const lines = [
    `模块数: ${graph.nodes.length}`,
    `依赖边数: ${graph.edges.length}`,
    `循环数: ${graph.cycles.length}`,
    `分层违规数: ${graph.layerViolations.length}`,
  ];
  for (const cycle of graph.cycles) lines.push(`  循环: ${cycle.join(' -> ')}`);
  for (const violation of graph.layerViolations) lines.push(`  违规: ${violation}`);
  return joinLines(lines);
}
