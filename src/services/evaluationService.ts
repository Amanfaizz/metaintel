import type {
  DatasetSplit,
  EvaluationSummary,
  ExtractionResult,
  FieldMetrics,
  GoldLabelRecord,
} from '../types';
import { parseCSV } from '../utils/csv';

let cachedGoldLabels: Map<string, GoldLabelRecord> | null = null;

/**
 * Loads gold_labels_for_evaluation_only.csv strictly for post-extraction evaluation.
 */
export async function loadGoldLabels(): Promise<Map<string, GoldLabelRecord>> {
  if (cachedGoldLabels) return cachedGoldLabels;

  const res = await fetch('/dataset/gold_labels_for_evaluation_only.csv');
  if (!res.ok) {
    throw new Error('Failed to load gold_labels_for_evaluation_only.csv');
  }
  const text = await res.text();
  const rows = parseCSV(text);

  const map = new Map<string, GoldLabelRecord>();
  for (const row of rows) {
    const authors = (row.gold_authors || '')
      .split(';')
      .map((s) => s.trim())
      .filter(Boolean);
    const keywords = (row.gold_keywords || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const missing = (row.missing_fields || '')
      .split(/[;,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    map.set(row.document_id, {
      document_id: row.document_id,
      file_name: row.file_name,
      gold_title: row.gold_title?.trim() ? row.gold_title.trim() : null,
      gold_authors: authors,
      gold_date: row.gold_date?.trim() ? row.gold_date.trim() : null,
      gold_department: row.gold_department?.trim() ? row.gold_department.trim() : null,
      gold_keywords: keywords,
      missing_fields: missing,
      split: (row.split as DatasetSplit) || 'train',
    });
  }

  cachedGoldLabels = map;
  return map;
}

function normStr(s: string | null | undefined): string {
  return (s ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function normSet(items: string[]): Set<string> {
  return new Set(items.map((x) => normStr(x)).filter(Boolean));
}

export function evaluatePredictions(
  predictions: ExtractionResult[],
  goldMap: Map<string, GoldLabelRecord>
): EvaluationSummary | null {
  const matched = predictions
    .map((pred) => ({ pred, gold: goldMap.get(pred.document_id) }))
    .filter((item): item is { pred: ExtractionResult; gold: GoldLabelRecord } => Boolean(item.gold));

  if (matched.length === 0) return null;

  const splitBreakdown: Record<DatasetSplit, number> = { train: 0, validation: 0, test: 0 };
  for (const { gold } of matched) {
    splitBreakdown[gold.split]++;
  }

  const mismatches: EvaluationSummary['mismatches'] = [];

  const evalScalar = (
    field: 'title' | 'submission_date' | 'academic_unit',
    label: string,
    getGold: (g: GoldLabelRecord) => string | null,
    getPred: (p: ExtractionResult) => string | null
  ): FieldMetrics => {
    let exact = 0;
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let missingCorrect = 0;

    for (const { pred, gold } of matched) {
      const g = normStr(getGold(gold));
      const p = normStr(getPred(pred));
      const gEmpty = g === '';
      const pEmpty = p === '';

      if (gEmpty === pEmpty) missingCorrect++;
      if (g === p) exact++;

      if (!gEmpty && !pEmpty && g === p) {
        tp++;
      } else {
        if (!pEmpty && g !== p) fp++;
        if (!gEmpty && g !== p) fn++;
      }

      if (g !== p && mismatches.length < 50) {
        mismatches.push({
          document_id: gold.document_id,
          field: label,
          gold: getGold(gold) ?? 'null (Not found)',
          predicted: getPred(pred) ?? 'null (Not found)',
        });
      }
    }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    return {
      field,
      label,
      totalEvaluated: matched.length,
      exactMatches: exact,
      exactMatchRate: exact / matched.length,
      precision,
      recall,
      f1,
      missingDetectionAccuracy: missingCorrect / matched.length,
    };
  };

  const evalList = (
    field: 'authors' | 'keywords',
    label: string,
    getGold: (g: GoldLabelRecord) => string[],
    getPred: (p: ExtractionResult) => string[]
  ): FieldMetrics => {
    let exact = 0;
    let tp = 0;
    let fp = 0;
    let fn = 0;
    let missingCorrect = 0;

    for (const { pred, gold } of matched) {
      const gSet = normSet(getGold(gold));
      const pSet = normSet(getPred(pred));
      const gEmpty = gSet.size === 0;
      const pEmpty = pSet.size === 0;

      if (gEmpty === pEmpty) missingCorrect++;

      const isExact =
        gSet.size === pSet.size && [...gSet].every((item) => pSet.has(item));
      if (isExact) exact++;

      for (const item of pSet) {
        if (gSet.has(item)) tp++;
        else fp++;
      }
      for (const item of gSet) {
        if (!pSet.has(item)) fn++;
      }

      if (!isExact && mismatches.length < 50) {
        mismatches.push({
          document_id: gold.document_id,
          field: label,
          gold: getGold(gold).join('; ') || '[] (Not found)',
          predicted: getPred(pred).join('; ') || '[] (Not found)',
        });
      }
    }

    const precision = tp + fp > 0 ? tp / (tp + fp) : 0;
    const recall = tp + fn > 0 ? tp / (tp + fn) : 0;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    return {
      field,
      label,
      totalEvaluated: matched.length,
      exactMatches: exact,
      exactMatchRate: exact / matched.length,
      precision,
      recall,
      f1,
      missingDetectionAccuracy: missingCorrect / matched.length,
    };
  };

  const fields: FieldMetrics[] = [
    evalScalar('title', 'Title', (g) => g.gold_title, (p) => p.metadata.title),
    evalList('authors', 'Authors', (g) => g.gold_authors, (p) => p.metadata.authors),
    evalScalar('submission_date', 'Submission Date', (g) => g.gold_date, (p) => p.metadata.submission_date),
    evalScalar('academic_unit', 'Academic Unit', (g) => g.gold_department, (p) => p.metadata.academic_unit),
    evalList('keywords', 'Keywords', (g) => g.gold_keywords, (p) => p.metadata.keywords),
  ];

  const overallExactMatch =
    fields.reduce((acc, f) => acc + f.exactMatchRate, 0) / fields.length;
  const overallMacroF1 = fields.reduce((acc, f) => acc + f.f1, 0) / fields.length;
  const missingFieldDetectionRate =
    fields.reduce((acc, f) => acc + f.missingDetectionAccuracy, 0) / fields.length;

  const first = matched[0].pred;
  return {
    mode: first.mode,
    inputVariant: first.inputVariant,
    providerName: first.modelName,
    evaluatedCount: matched.length,
    splitBreakdown,
    overallExactMatch,
    overallMacroF1,
    missingFieldDetectionRate,
    fields,
    mismatches,
  };
}
