export interface DocumentConfig {
  /** Prefix of the metadata line carrying the update timestamp. */
  readonly updatedPrefix: string;
  /** Prefix of the metadata line carrying the column/topic description. */
  readonly columnPrefix: string;
  /** Label expected to appear in the column metadata line. */
  readonly columnLabel: string;
  /** Heading introducing the abstract section. */
  readonly summaryHeading: string;
  /** Heading introducing the main article body. */
  readonly bodyHeading: string;
  /** Heading introducing the news digest section. */
  readonly digestHeading: string;
  /** Heading of the first required digest section. */
  readonly sectionHeading: string;
  /** Prefix of each source attribution line. */
  readonly sourcePrefix: string;
  /** Expected number of source entries in a complete document. */
  readonly expectedSourceCount: number;
  /** Expected number of article body paragraphs. */
  readonly expectedBodyParagraphs: number;
  /** Line ending used when serializing documents. */
  readonly lineEnding: '\r\n' | '\n';
}

export interface CorpusConfig {
  /** Root directory containing corpus markdown files. */
  readonly rootDir: string;
  /** File extension of corpus documents. */
  readonly extension: string;
  /** Whether to validate every source URL as http(s). */
  readonly validateSourceUrls: boolean;
}

export interface ToolkitConfig {
  readonly document: DocumentConfig;
  readonly corpus: CorpusConfig;
}
