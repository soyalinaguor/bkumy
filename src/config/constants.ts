/** Stable markers of the AI Builders Digest document format. */
export const DOCUMENT_MARKERS = Object.freeze({
  titleLineIndex: 0,
  updatedPrefix: '更新时间：',
  columnPrefix: '栏目：',
  columnLabel: 'AI Builders Digest',
  summaryHeading: '摘要',
  bodyHeading: '正文',
  digestHeading: 'AI Builders Digest 今日热点快报',
  sectionHeading: '一、国内时政',
  sourcePrefix: '｜来源：',
  sourceUrlHost: 'github.com',
  expectedSourceCount: 400,
  expectedBodyParagraphs: 6,
});

/** Canonical dependency order for the layered module boundaries. */
export const MODULE_LAYERS = Object.freeze({
  shared: 0,
  config: 1,
  core: 2,
  adapters: 3,
  entrypoints: 4,
} as const);

export type ModuleLayer = keyof typeof MODULE_LAYERS;
