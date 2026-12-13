import type { Level } from './schemas/course';

export interface ChunkInfo {
  file: string;
  bytes: number;
}

export interface ContentManifest {
  version: string;
  chunks: Record<string, ChunkInfo>;
}

export interface UnitSummary {
  id: string;
  level: string;
  order: number;
  titleAz: string;
  titleEn: string;
  canDoAz: string;
  canDoEn: string;
  themes: string[];
  estimatedMinutes: number;
  wordCount: number;
  chunkCount: number;
  exerciseCount: number;
  hasStory: boolean;
}

export interface CoreChunk {
  levels: Level[];
  units: UnitSummary[];
}

export interface CreditEntry {
  id: string;
  name: string;
  use: string;
  licence: string;
  attribution: string;
  url?: string;
  licenceUrl?: string;
  shareAlike?: boolean;
}

export interface CreditLibrary {
  name: string;
  version: string;
  licence: string;
}

export interface Credits {
  sources: CreditEntry[];
  assets: CreditEntry[];
  libraries: CreditLibrary[];
}
