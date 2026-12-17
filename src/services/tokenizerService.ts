import { getEncoding, type Tiktoken } from 'js-tiktoken';
import type { DocumentRecord, TokenizerMetadata, TokenizerModelId } from '../types';
import { fetchDocumentText } from './datasetService';

export interface TokenizerAdapterOption {
  tokenizerId: TokenizerModelId;
  modelName: string;
  description: string;
}

export const TOKENIZER_OPTIONS: TokenizerAdapterOption[] = [
  {
    tokenizerId: 'cl100k_base',
    modelName: 'GPT-4 / GPT-3.5-Turbo (cl100k_base)',
    description: '100k BPE vocabulary used by GPT-4 and GPT-3.5-Turbo',
  },
  {
    tokenizerId: 'o200k_base',
    modelName: 'GPT-4o / o1 / o3 (o200k_base)',
    description: '200k BPE vocabulary used by GPT-4o family models',
  },
];

const encoderCache = new Map<TokenizerModelId, Tiktoken>();

function getEncoder(tokenizerId: TokenizerModelId): Tiktoken {
  const existing = encoderCache.get(tokenizerId);
  if (existing) return existing;
  const enc = getEncoding(tokenizerId);
  encoderCache.set(tokenizerId, enc);
  return enc;
}

export function countTokens(text: string, tokenizerId: TokenizerModelId): number {
  if (!text) return 0;
  const enc = getEncoder(tokenizerId);
  return enc.encode(text).length;
}

export function computeTokenReductionPct(
  rawTokens: number | null,
  cleanedTokens: number | null
): number | null {
  if (rawTokens === null || cleanedTokens === null) return null;
  if (rawTokens === 0) return 0;
  return ((rawTokens - cleanedTokens) / rawTokens) * 100;
}

export function buildTokenizerMetadata(
  records: DocumentRecord[],
  tokenizerId: TokenizerModelId,
  lastUpdated: string | null
): TokenizerMetadata {
  const option =
    TOKENIZER_OPTIONS.find((o) => o.tokenizerId === tokenizerId) ?? TOKENIZER_OPTIONS[0];
  const measuredCount = records.filter(
    (r) => r.raw_token_count !== null && r.cleaned_token_count !== null
  ).length;
  const totalCount = records.length;

  let status: TokenizerMetadata['status'] = 'Pending measurement';
  if (measuredCount > 0 && measuredCount < totalCount) {
    status = 'Partial';
  } else if (totalCount > 0 && measuredCount === totalCount) {
    status = 'Completed';
  }

  return {
    modelName: option.modelName,
    tokenizerName: option.tokenizerId,
    status,
    measuredCount,
    totalCount,
    lastUpdated,
  };
}

export async function measureDocumentTokensBatch(
  records: DocumentRecord[],
  tokenizerId: TokenizerModelId,
  onProgress: (completed: number, total: number, updatedBatch: Map<string, { raw: number; cleaned: number }>) => void,
  signal?: AbortSignal
): Promise<Map<string, { raw: number; cleaned: number }>> {
  const results = new Map<string, { raw: number; cleaned: number }>();
  const batchSize = 20;

  for (let i = 0; i < records.length; i += batchSize) {
    if (signal?.aborted) break;
    const slice = records.slice(i, i + batchSize);
    const chunkUpdates = new Map<string, { raw: number; cleaned: number }>();

    await Promise.all(
      slice.map(async (doc) => {
        if (signal?.aborted) return;
        const [rawText, cleanedText] = await Promise.all([
          fetchDocumentText(doc, 'raw'),
          fetchDocumentText(doc, 'cleaned'),
        ]);
        const raw = countTokens(rawText, tokenizerId);
        const cleaned = countTokens(cleanedText, tokenizerId);
        results.set(doc.document_id, { raw, cleaned });
        chunkUpdates.set(doc.document_id, { raw, cleaned });
      })
    );

    onProgress(Math.min(i + slice.length, records.length), records.length, chunkUpdates);
    // Yield to browser UI thread
    await new Promise((r) => setTimeout(r, 0));
  }

  return results;
}
