export type Dependency = {
  source: string;
  target: string;
  line: number;
  import_text: string;
  additional_lines: number[];
  additional_import_texts: string[];
  inferred: boolean;
  type_checking: boolean;
};

export type ImportEntry = { source: string; line: number; name: string };

export type Graph = {
  files: string[];
  file_lines?: Record<string, number>;
  dependencies: Dependency[];
  external: ImportEntry[];
  unresolved: ImportEntry[];
  ambiguous: (ImportEntry & { candidates: string[] })[];
  cycles: string[][];
  cycle_count: number;
  errors: { file: string; message: string }[];
};
