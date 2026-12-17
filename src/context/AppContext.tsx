import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  DocumentRecord,
  ExtractionResult,
  ProviderConfig,
  TokenizerMetadata,
  TokenizerModelId,
} from '../types';
import {
  createUploadedDocumentRecord,
  loadDatasetCatalog,
} from '../services/datasetService';
import {
  buildTokenizerMetadata,
  measureDocumentTokensBatch,
} from '../services/tokenizerService';

interface AppContextValue {
  records: DocumentRecord[];
  loadingDataset: boolean;
  datasetError: string | null;
  tokenizerId: TokenizerModelId;
  setTokenizerId: (id: TokenizerModelId) => void;
  tokenizerMeta: TokenizerMetadata;
  isTokenizing: boolean;
  tokenizationProgress: { completed: number; total: number } | null;
  runCorpusTokenization: (targetIds?: string[]) => Promise<void>;
  stopTokenization: () => void;
  providerConfig: ProviderConfig;
  setProviderConfig: (cfg: ProviderConfig) => void;
  extractionResults: ExtractionResult[];
  addExtractionResults: (results: ExtractionResult[]) => void;
  clearExtractionResults: () => void;
  addUploadedFiles: (files: File[]) => Promise<DocumentRecord[]>;
}

const DEFAULT_PROVIDER: ProviderConfig = {
  providerId: 'demo-heuristic',
  modelName: 'Local Heuristic Demonstrator',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  enabled: false,
};

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [records, setRecords] = useState<DocumentRecord[]>([]);
  const [loadingDataset, setLoadingDataset] = useState(true);
  const [datasetError, setDatasetError] = useState<string | null>(null);

  const [tokenizerId, setTokenizerIdState] = useState<TokenizerModelId>('cl100k_base');
  const [tokenizerLastUpdated, setTokenizerLastUpdated] = useState<string | null>(null);
  const [isTokenizing, setIsTokenizing] = useState(false);
  const [tokenizationProgress, setTokenizationProgress] = useState<{
    completed: number;
    total: number;
  } | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [providerConfig, setProviderConfigState] = useState<ProviderConfig>(() => {
    try {
      const saved = localStorage.getItem('metaintel_provider_config');
      if (saved) return { ...DEFAULT_PROVIDER, ...JSON.parse(saved) };
    } catch {
      // ignore storage errors
    }
    return DEFAULT_PROVIDER;
  });

  const [extractionResults, setExtractionResults] = useState<ExtractionResult[]>([]);

  useEffect(() => {
    let active = true;
    loadDatasetCatalog()
      .then((data) => {
        if (!active) return;
        setRecords(data);
        setLoadingDataset(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setDatasetError(err instanceof Error ? err.message : 'Failed to load dataset');
        setLoadingDataset(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const setProviderConfig = useCallback((cfg: ProviderConfig) => {
    setProviderConfigState(cfg);
    try {
      localStorage.setItem('metaintel_provider_config', JSON.stringify(cfg));
    } catch {
      // ignore
    }
  }, []);

  const setTokenizerId = useCallback((id: TokenizerModelId) => {
    setTokenizerIdState(id);
    // Reset measured token counts when switching tokenizer vocabulary so measurements stay honest
    setRecords((prev) =>
      prev.map((r) => ({
        ...r,
        raw_token_count: null,
        cleaned_token_count: null,
      }))
    );
    setTokenizerLastUpdated(null);
  }, []);

  const stopTokenization = useCallback(() => {
    abortRef.current?.abort();
    setIsTokenizing(false);
  }, []);

  const runCorpusTokenization = useCallback(
    async (targetIds?: string[]) => {
      if (isTokenizing) return;
      const targets = targetIds
        ? records.filter((r) => targetIds.includes(r.document_id))
        : records;

      if (targets.length === 0) return;

      const controller = new AbortController();
      abortRef.current = controller;
      setIsTokenizing(true);
      setTokenizationProgress({ completed: 0, total: targets.length });

      try {
        await measureDocumentTokensBatch(
          targets,
          tokenizerId,
          (completed, total, batchUpdates) => {
            setTokenizationProgress({ completed, total });
            setRecords((prev) =>
              prev.map((rec) => {
                const upd = batchUpdates.get(rec.document_id);
                if (!upd) return rec;
                return {
                  ...rec,
                  raw_token_count: upd.raw,
                  cleaned_token_count: upd.cleaned,
                };
              })
            );
          },
          controller.signal
        );
        setTokenizerLastUpdated(new Date().toISOString());
      } finally {
        setIsTokenizing(false);
        setTokenizationProgress(null);
        abortRef.current = null;
      }
    },
    [isTokenizing, records, tokenizerId]
  );

  const addExtractionResults = useCallback((incoming: ExtractionResult[]) => {
    setExtractionResults((prev) => {
      const next = [...prev];
      for (const item of incoming) {
        const idx = next.findIndex(
          (x) =>
            x.document_id === item.document_id &&
            x.mode === item.mode &&
            x.inputVariant === item.inputVariant
        );
        if (idx >= 0) next[idx] = item;
        else next.unshift(item);
      }
      return next;
    });
  }, []);

  const clearExtractionResults = useCallback(() => {
    setExtractionResults([]);
  }, []);

  const addUploadedFiles = useCallback(
    async (files: File[]): Promise<DocumentRecord[]> => {
      const existingUploads = records.filter((r) => r.isUploaded).length;
      const created: DocumentRecord[] = [];
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const text = await file.text();
        created.push(createUploadedDocumentRecord(file.name, text, existingUploads + i + 1));
      }
      setRecords((prev) => [...created, ...prev]);
      return created;
    },
    [records]
  );

  const tokenizerMeta = useMemo(
    () => buildTokenizerMetadata(records, tokenizerId, tokenizerLastUpdated),
    [records, tokenizerId, tokenizerLastUpdated]
  );

  const value: AppContextValue = {
    records,
    loadingDataset,
    datasetError,
    tokenizerId,
    setTokenizerId,
    tokenizerMeta,
    isTokenizing,
    tokenizationProgress,
    runCorpusTokenization,
    stopTokenization,
    providerConfig,
    setProviderConfig,
    extractionResults,
    addExtractionResults,
    clearExtractionResults,
    addUploadedFiles,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useAppContext(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useAppContext must be used inside AppProvider');
  return ctx;
}
