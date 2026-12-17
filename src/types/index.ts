export type DatasetSplit = 'train' | 'validation' | 'test';

export type InputVariant = 'raw' | 'cleaned';

export type PromptMode = 'zero-shot' | 'few-shot';

export interface DocumentRecord {
  document_id: string;
  file_name: string;
  document_type: string;
  split: DatasetSplit;
  raw_word_count: number;
  cleaned_word_count: number;
  raw_token_count: number | null;
  cleaned_token_count: number | null;
  bracket_count: number;
  punctuation_count: number;
  // Joined from cleaning_audit.csv
  raw_characters: number;
  cleaned_characters: number;
  characters_removed: number;
  operations: string;
  // Aggregate flag only (derived from missing_fields column without exposing gold values)
  has_missing_metadata: boolean;
  missing_field_names: string[];
  // Optional user-uploaded document support
  isUploaded?: boolean;
  uploadedRawText?: string;
  uploadedCleanedText?: string;
}

/**
 * Gold labels are strictly isolated for post-extraction evaluation only.
 * Never pass GoldLabelRecord to extractionService or promptBuilderService.
 */
export interface GoldLabelRecord {
  document_id: string;
  file_name: string;
  gold_title: string | null;
  gold_authors: string[];
  gold_date: string | null;
  gold_department: string | null;
  gold_keywords: string[];
  missing_fields: string[];
  split: DatasetSplit;
}

export interface ExtractedMetadata {
  document_id: string;
  title: string | null;
  authors: string[];
  submission_date: string | null;
  academic_unit: string | null;
  keywords: string[];
}

export interface ExtractionEvidence {
  title?: string;
  authors?: string;
  submission_date?: string;
  academic_unit?: string;
  keywords?: string;
}

export interface ExtractionResult {
  document_id: string;
  mode: PromptMode;
  inputVariant: InputVariant;
  provider: ProviderId;
  modelName: string;
  timestamp: string;
  metadata: ExtractedMetadata;
  evidence: ExtractionEvidence;
  rawResponseText: string;
  promptTokenEstimate: number | null;
  isDemoMode: boolean;
}

export interface FewShotExample {
  id: string;
  label: string;
  category: string;
  challenge: string;
  input: string;
  expectedOutput: Omit<ExtractedMetadata, 'document_id'> & { document_id: string };
}

export type ProviderId = 'demo-heuristic' | 'openai-compatible' | 'gemini';

export interface ProviderConfig {
  providerId: ProviderId;
  modelName: string;
  apiKey: string;
  baseUrl: string;
  enabled: boolean;
}

export type TokenizerModelId = 'cl100k_base' | 'o200k_base';

export interface TokenizerMetadata {
  modelName: string;
  tokenizerName: TokenizerModelId;
  status: 'Pending measurement' | 'Partial' | 'Completed';
  measuredCount: number;
  totalCount: number;
  lastUpdated: string | null;
}

export interface PreprocessingStepResult {
  name: string;
  description: string;
  changed: boolean;
  charsDelta: number;
}

export interface PreprocessingComparison {
  rawText: string;
  cleanedText: string;
  rawChars: number;
  cleanedChars: number;
  rawWords: number;
  cleanedWords: number;
  rawBrackets: number;
  cleanedBrackets: number;
  rawPunctuation: number;
  cleanedPunctuation: number;
  steps: PreprocessingStepResult[];
}

export interface FieldMetrics {
  field: 'title' | 'authors' | 'submission_date' | 'academic_unit' | 'keywords';
  label: string;
  totalEvaluated: number;
  exactMatches: number;
  exactMatchRate: number;
  precision: number;
  recall: number;
  f1: number;
  missingDetectionAccuracy: number;
}

export interface EvaluationSummary {
  mode: PromptMode;
  inputVariant: InputVariant;
  providerName: string;
  evaluatedCount: number;
  splitBreakdown: Record<DatasetSplit, number>;
  overallExactMatch: number;
  overallMacroF1: number;
  missingFieldDetectionRate: number;
  fields: FieldMetrics[];
  mismatches: Array<{
    document_id: string;
    field: string;
    gold: string;
    predicted: string;
  }>;
}
