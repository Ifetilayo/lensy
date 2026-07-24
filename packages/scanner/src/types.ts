import type {
  RawFileData,
  RawFunction,
  RawClass,
  RawImport,
  RawExport,
  RawDocument,
} from "@terrain/graph";

export type { RawFileData, RawFunction, RawClass, RawImport, RawExport, RawDocument };

export interface ScanOptions {
  /** Glob patterns for files to include */
  include?: string[];
  /** Glob patterns for files to ignore */
  ignore?: string[];
  /** Callback for progress reporting */
  onProgress?: (current: number, total: number, filePath: string) => void;
}

export interface ScanResult {
  files: RawFileData[];
  documents: RawDocument[];
  errors: ScanError[];
  duration: number;
}

export interface ScanError {
  filePath: string;
  error: string;
}
