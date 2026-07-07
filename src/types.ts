export interface KnowledgeNode {
  id: string;
  label: string;
  type: 'concept' | 'person' | 'event' | 'formula' | 'fact' | 'other';
  description: string;
  properties?: Record<string, string>;
  chapterIndex: number;
}

export interface KnowledgeRelation {
  id: string;
  source: string; // node label or node id
  target: string; // node label or node id
  relationType: 'CAUSES' | 'DEPENDS_ON' | 'MUTEX' | 'INSTANCE_OF' | 'DERIVES' | 'ASSOCIATED_WITH' | 'PART_OF';
  description: string;
  chapterIndex: number;
}

export interface ChapterDoDReport {
  passed: boolean;
  nodeDensityPassed: boolean;
  logicClosurePassed: boolean;
  formatPassed: boolean;
  messages: string[];
}

export interface ChapterTask {
  id: string;
  chapterIndex: number; // 1-indexed
  title: string;
  rawText: string;
  status: 'pending' | 'extracting' | 'dod_failed' | 'completed' | 'pending_review';
  nodeCount: number;
  minRequiredNodes: number;
  retryCount: number;
  openIssues: string[];
  nodes: KnowledgeNode[];
  relations: KnowledgeRelation[];
  dodReport?: ChapterDoDReport;
  logs: string[];
  wordCount?: number;
  tokenUsage?: { inputTokens: number; outputTokens: number; totalTokens: number };
}

export interface GlobalDoDReport {
  passed: boolean;
  details: string;
  chapterMetrics: {
    chapterIndex: number;
    title: string;
    nodeCount: number;
    passed: boolean;
  }[];
  crossChapterIssues: string[];
  entityAlignmentCount: number;
  resolvedOpenIssuesCount: number;
  createdAt: string;
}

export interface Book {
  id: string;
  title: string;
  author: string;
  description: string;
  coverUrl?: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  bookType: 'novel' | 'technical' | 'legal' | 'poetry' | 'philosophy' | 'general';
  chapters: ChapterTask[];
  config: {
    minNodesPer500Words: number; // default: 1
    enableLogicalClosure: boolean;
    maxRetries: number; // default: 3
    modelEngine: 'gemini' | 'deepseek';
  };
  finalGraph: {
    nodes: KnowledgeNode[];
    relations: KnowledgeRelation[];
  };
  dodReport?: GlobalDoDReport;
  wordCount?: number;
  totalTokenUsage?: { inputTokens: number; outputTokens: number; totalTokens: number };
  createdAt: string;
}
