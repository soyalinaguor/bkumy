export interface DocumentMeta {
  readonly updatedAt: string;
  readonly column: string;
  readonly topic: string;
}

export interface DigestItem {
  /** Headline line preceding the source attribution. */
  readonly headline: string;
  /** Raw text following the source prefix. */
  readonly sourceRaw: string;
  /** One-based line number of the source line in the original document. */
  readonly lineNumber: number;
  /** Parsed and validated URL, when validation succeeds. */
  readonly url?: URL;
}

export interface DigestSection {
  readonly heading: string;
  readonly items: readonly DigestItem[];
}

export interface DigestDocument {
  readonly title: string;
  readonly meta: DocumentMeta;
  readonly summary: string;
  readonly body: readonly string[];
  readonly digestHeading: string;
  readonly sections: readonly DigestSection[];
  readonly sourceCount: number;
}

export interface ValidationIssue {
  readonly code: string;
  readonly message: string;
  readonly lineNumber?: number;
}

export interface ValidationReport {
  readonly ok: boolean;
  readonly issues: readonly ValidationIssue[];
  readonly stats: {
    readonly title: string;
    readonly bodyParagraphs: number;
    readonly sourceCount: number;
    readonly sectionCount: number;
  };
}

export interface CorpusSummary {
  readonly fileCount: number;
  readonly totalSources: number;
  readonly totalHeadlines: number;
  readonly invalidFiles: readonly string[];
  readonly distinctHosts: readonly string[];
  readonly updatedAtValues: readonly string[];
}
