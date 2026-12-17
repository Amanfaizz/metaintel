import type { DatasetSplit, DocumentRecord, InputVariant } from '../types';
import { parseCSV } from '../utils/csv';
import {
  cleanText,
  countBrackets,
  countPunctuation,
  countWords,
} from './preprocessingService';

const textCache = new Map<string, string>();

let cachedRecords: DocumentRecord[] | null = null;
let cachedReadme: string | null = null;
let cachedPreprocessPy: string | null = null;

function parseNullableInt(val: string | undefined): number | null {
  if (!val || val.trim() === '') return null;
  const n = Number.parseInt(val, 10);
  return Number.isNaN(n) ? null : n;
}

export async function loadDatasetCatalog(): Promise<DocumentRecord[]> {
  if (cachedRecords) return cachedRecords;

  const [starterRes, auditRes, missingRes] = await Promise.all([
    fetch('/dataset/token_analysis_starter.csv'),
    fetch('/dataset/cleaning_audit.csv'),
    // Only extract missing_fields indicator for aggregate statistics and filtering;
    // actual gold label values are NEVER stored in DocumentRecord.
    fetch('/dataset/gold_labels_for_evaluation_only.csv'),
  ]);

  if (!starterRes.ok || !auditRes.ok || !missingRes.ok) {
    throw new Error('Failed to load dataset CSV metadata from /dataset/.');
  }

  const [starterCSV, auditCSV, goldCSV] = await Promise.all([
    starterRes.text(),
    auditRes.text(),
    missingRes.text(),
  ]);

  const starterRows = parseCSV(starterCSV);
  const auditRows = parseCSV(auditCSV);
  const goldRows = parseCSV(goldCSV);

  const auditMap = new Map<string, Record<string, string>>();
  for (const row of auditRows) {
    auditMap.set(row.document_id, row);
  }

  const missingMap = new Map<string, string[]>();
  for (const row of goldRows) {
    const rawMissing = (row.missing_fields || '').trim();
    const fields = rawMissing
      ? rawMissing.split(/[;,]/).map((s) => s.trim()).filter(Boolean)
      : [];
    missingMap.set(row.document_id, fields);
  }

  cachedRecords = starterRows.map((row) => {
    const audit = auditMap.get(row.document_id);
    const missingFields = missingMap.get(row.document_id) ?? [];
    return {
      document_id: row.document_id,
      file_name: row.file_name,
      document_type: row.document_type,
      split: (row.split as DatasetSplit) || 'train',
      raw_word_count: parseNullableInt(row.raw_word_count) ?? 0,
      cleaned_word_count: parseNullableInt(row.cleaned_word_count) ?? 0,
      raw_token_count: parseNullableInt(row.raw_token_count),
      cleaned_token_count: parseNullableInt(row.cleaned_token_count),
      bracket_count: parseNullableInt(row.bracket_count) ?? 0,
      punctuation_count: parseNullableInt(row.punctuation_count) ?? 0,
      raw_characters: parseNullableInt(audit?.raw_characters) ?? 0,
      cleaned_characters: parseNullableInt(audit?.cleaned_characters) ?? 0,
      characters_removed: parseNullableInt(audit?.characters_removed) ?? 0,
      operations: audit?.operations ?? '',
      has_missing_metadata: missingFields.length > 0,
      missing_field_names: missingFields,
    };
  });

  return cachedRecords;
}

export async function fetchDocumentText(
  record: DocumentRecord,
  variant: InputVariant
): Promise<string> {
  if (record.isUploaded) {
    return variant === 'raw'
      ? record.uploadedRawText ?? ''
      : record.uploadedCleanedText ?? '';
  }

  const cacheKey = `${variant}:${record.file_name}`;
  const cached = textCache.get(cacheKey);
  if (cached !== undefined) return cached;

  const folder = variant === 'raw' ? 'raw_documents' : 'cleaned_documents';
  const res = await fetch(`/dataset/${folder}/${record.file_name}`);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${variant} document: ${record.file_name}`);
  }
  const text = await res.text();
  textCache.set(cacheKey, text);
  return text;
}

export function createUploadedDocumentRecord(
  fileName: string,
  rawText: string,
  index: number
): DocumentRecord {
  const cleaned = cleanText(rawText);
  const docId = `UP-${String(index).padStart(4, '0')}`;
  return {
    document_id: docId,
    file_name: fileName,
    document_type: 'uploaded txt',
    split: 'test',
    raw_word_count: countWords(rawText),
    cleaned_word_count: countWords(cleaned),
    raw_token_count: null,
    cleaned_token_count: null,
    bracket_count: countBrackets(rawText),
    punctuation_count: countPunctuation(rawText),
    raw_characters: rawText.length,
    cleaned_characters: cleaned.length,
    characters_removed: rawText.length - cleaned.length,
    operations: 'NFC; newline normalization; invisible control/format removal; whitespace normalization; blank-line collapse; trim',
    has_missing_metadata: false,
    missing_field_names: [],
    isUploaded: true,
    uploadedRawText: rawText,
    uploadedCleanedText: cleaned,
  };
}

export async function fetchDatasetReadme(): Promise<string> {
  if (cachedReadme) return cachedReadme;
  const res = await fetch('/dataset/README.txt');
  if (!res.ok) throw new Error('Failed to load README.txt');
  cachedReadme = await res.text();
  return cachedReadme;
}

export async function fetchPreprocessScript(): Promise<string> {
  if (cachedPreprocessPy) return cachedPreprocessPy;
  const res = await fetch('/dataset/preprocess.py');
  if (!res.ok) throw new Error('Failed to load preprocess.py');
  cachedPreprocessPy = await res.text();
  return cachedPreprocessPy;
}
