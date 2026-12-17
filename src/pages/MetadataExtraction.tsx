import React, { useEffect, useMemo, useState } from 'react';
import {
  Upload,
  Sparkles,
  Copy,
  Check,
  AlertCircle,
  Eye,
  Code,
  Play,
  Layers,
  FileText,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { FEW_SHOT_EXAMPLES } from '../data/fewShotExamples';
import { fetchDocumentText } from '../services/datasetService';
import {
  EXTRACTION_JSON_SCHEMA,
  buildExtractionPrompt,
} from '../services/promptBuilderService';
import { runMetadataExtraction } from '../services/extractionService';
import type {
  ExtractedMetadata,
  ExtractionResult,
  InputVariant,
  PromptMode,
} from '../types';

export const MetadataExtraction: React.FC = () => {
  const {
    records,
    providerConfig,
    addExtractionResults,
    addUploadedFiles,
  } = useAppContext();

  const [selectedDocId, setSelectedDocId] = useState<string>('DOC-0851');
  const [splitFilter, setSplitFilter] = useState<'all' | 'train' | 'validation' | 'test'>('test');
  const [inputVariant, setInputVariant] = useState<InputVariant>('cleaned');
  const [mode, setMode] = useState<PromptMode>('few-shot');
  const [selectedExampleIds, setSelectedExampleIds] = useState<string[]>([
    'ex-a',
    'ex-b',
    'ex-d',
    'ex-e',
  ]);
  const [documentText, setDocumentText] = useState('');
  const [previewTab, setPreviewTab] = useState<'document' | 'prompt' | 'schema'>('document');

  const [isProcessing, setIsProcessing] = useState(false);
  const [batchStatus, setBatchStatus] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [currentResult, setCurrentResult] = useState<ExtractionResult | null>(null);
  const [editableMeta, setEditableMeta] = useState<ExtractedMetadata | null>(null);
  const [copied, setCopied] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const filteredDocs = useMemo(() => {
    const list =
      splitFilter === 'all' ? records : records.filter((r) => r.split === splitFilter);
    return list;
  }, [records, splitFilter]);

  const selectedDoc = useMemo(
    () => records.find((r) => r.document_id === selectedDocId) ?? filteredDocs[0] ?? null,
    [records, filteredDocs, selectedDocId]
  );

  useEffect(() => {
    if (!selectedDoc) return;
    let active = true;
    fetchDocumentText(selectedDoc, inputVariant)
      .then((txt) => {
        if (active) setDocumentText(txt);
      })
      .catch(() => {
        if (active) setDocumentText('');
      });
    return () => {
      active = false;
    };
  }, [selectedDoc, inputVariant]);

  const selectedExamples = useMemo(
    () => FEW_SHOT_EXAMPLES.filter((e) => selectedExampleIds.includes(e.id)),
    [selectedExampleIds]
  );

  const builtPrompt = useMemo(
    () =>
      buildExtractionPrompt({
        documentId: selectedDoc?.document_id ?? 'DOC-0000',
        documentText,
        mode,
        selectedExamples,
      }),
    [selectedDoc, documentText, mode, selectedExamples]
  );

  const toggleExample = (id: string) => {
    setSelectedExampleIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const txtFiles = Array.from(fileList).filter((f) => f.name.toLowerCase().endsWith('.txt'));
    if (txtFiles.length === 0) {
      setErrorMsg('Please upload .txt files.');
      return;
    }
    setErrorMsg(null);
    const created = await addUploadedFiles(txtFiles);
    if (created.length > 0) {
      setSplitFilter('all');
      setSelectedDocId(created[0].document_id);
    }
  };

  const handleExtractSingle = async () => {
    if (!selectedDoc) return;
    setIsProcessing(true);
    setErrorMsg(null);
    try {
      const res = await runMetadataExtraction({
        documentId: selectedDoc.document_id,
        documentText,
        inputVariant,
        mode,
        selectedExamples,
        providerConfig,
      });
      setCurrentResult(res);
      setEditableMeta(res.metadata);
      addExtractionResults([res]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Extraction failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRunComparisonBatch = async () => {
    const testDocs = records.filter((r) => r.split === 'test' && !r.isUploaded).slice(0, 15);
    if (testDocs.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);
    const results: ExtractionResult[] = [];
    try {
      for (let i = 0; i < testDocs.length; i++) {
        const doc = testDocs[i];
        setBatchStatus(`Evaluating ${i + 1}/${testDocs.length} (${doc.document_id})…`);
        const txt = await fetchDocumentText(doc, inputVariant);
        const zero = await runMetadataExtraction({
          documentId: doc.document_id,
          documentText: txt,
          inputVariant,
          mode: 'zero-shot',
          selectedExamples: [],
          providerConfig,
        });
        const few = await runMetadataExtraction({
          documentId: doc.document_id,
          documentText: txt,
          inputVariant,
          mode: 'few-shot',
          selectedExamples,
          providerConfig,
        });
        results.push(zero, few);
      }
      addExtractionResults(results);
      setBatchStatus(
        `Completed Zero-Shot & Few-Shot extraction on ${testDocs.length} test documents. View results in Evaluation.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Batch extraction failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleCopyJson = () => {
    if (!editableMeta) return;
    navigator.clipboard.writeText(JSON.stringify(editableMeta, null, 2));
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const isDemo = !providerConfig.enabled || providerConfig.providerId === 'demo-heuristic';

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
            Metadata Extraction Workspace
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Configure zero-shot or few-shot prompts, inspect the exact JSON schema, and extract structured metadata.
          </p>
        </div>

        <button
          disabled={isProcessing}
          onClick={handleRunComparisonBatch}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E39] bg-[#181A20] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:bg-[#22252E] disabled:opacity-50"
        >
          <Layers className="h-3.5 w-3.5 text-indigo-400" />
          Run 15-Doc Test Experiment (Zero vs Few-Shot)
        </button>
      </div>

      {/* Provider Mode Banner */}
      <div
        className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs ${
          isDemo
            ? 'border-amber-500/25 bg-amber-500/5 text-amber-200'
            : 'border-indigo-500/25 bg-indigo-500/5 text-indigo-200'
        }`}
      >
        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
        <div>
          {isDemo ? (
            <>
              <span className="font-medium text-amber-300">
                Demonstration Mode Active (No External AI Provider Connected):
              </span>{' '}
              Running deterministic local heuristic demonstrator. Configure an OpenAI-compatible or
              Gemini provider in <strong>Settings</strong> for real LLM inference.
            </>
          ) : (
            <>
              <span className="font-medium text-indigo-300">Connected Provider:</span>{' '}
              {providerConfig.providerId} ({providerConfig.modelName}). Gold labels remain strictly
              isolated.
            </>
          )}
        </div>
      </div>

      {batchStatus && (
        <div className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {batchStatus}
        </div>
      )}

      {errorMsg && (
        <div className="rounded-md border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Top Controls: Document Selection + Upload + Mode */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Document & Upload Card */}
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4 lg:col-span-5 space-y-3">
          <div className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
            1. Document Input
          </div>

          <div className="grid grid-cols-2 gap-2">
            <select
              value={splitFilter}
              onChange={(e) => setSplitFilter(e.target.value as typeof splitFilter)}
              className="rounded-md border border-[#22252C] bg-[#0B0C0E] px-2.5 py-1.5 text-xs text-[#F3F4F6]"
            >
              <option value="test">Test Split (150)</option>
              <option value="validation">Validation Split (150)</option>
              <option value="train">Train Split (700)</option>
              <option value="all">All Documents</option>
            </select>

            <select
              value={selectedDoc?.document_id ?? ''}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="rounded-md border border-[#22252C] bg-[#0B0C0E] px-2.5 py-1.5 font-mono text-xs text-[#F3F4F6]"
            >
              {filteredDocs.map((d) => (
                <option key={d.document_id} value={d.document_id}>
                  {d.document_id} ({d.document_type})
                </option>
              ))}
            </select>
          </div>

          {/* Input Variant */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#9CA3AF]">Input Variant:</span>
            <div className="flex rounded-md border border-[#22252C] bg-[#0B0C0E] p-0.5">
              {(['raw', 'cleaned'] as const).map((v) => (
                <button
                  key={v}
                  onClick={() => setInputVariant(v)}
                  className={`rounded px-2.5 py-1 capitalize ${
                    inputVariant === v
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : 'text-[#9CA3AF] hover:text-white'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {/* Drag & Drop TXT Upload */}
          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              handleFiles(e.dataTransfer.files);
            }}
            className={`flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed p-3 text-center transition-colors ${
              dragActive
                ? 'border-indigo-400 bg-indigo-500/10'
                : 'border-[#2A2E37] bg-[#0B0C0E] hover:border-[#3A404D]'
            }`}
          >
            <Upload className="h-4 w-4 text-[#9CA3AF]" />
            <span className="mt-1 text-[11px] text-[#9CA3AF]">
              Drop .txt files here or <span className="text-indigo-400">browse</span>
            </span>
            <input
              type="file"
              accept=".txt"
              multiple
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </label>
        </div>

        {/* Prompting Mode & Few-Shot Selector */}
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4 lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <div className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
              2. Prompting Strategy
            </div>
            <div className="flex rounded-md border border-[#22252C] bg-[#0B0C0E] p-0.5 text-xs">
              <button
                onClick={() => setMode('zero-shot')}
                className={`rounded px-3 py-1 ${
                  mode === 'zero-shot'
                    ? 'bg-indigo-500/20 text-indigo-300'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Zero-Shot
              </button>
              <button
                onClick={() => setMode('few-shot')}
                className={`rounded px-3 py-1 ${
                  mode === 'few-shot'
                    ? 'bg-indigo-500/20 text-indigo-300'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                Few-Shot ({selectedExamples.length} selected)
              </button>
            </div>
          </div>

          {mode === 'few-shot' ? (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FEW_SHOT_EXAMPLES.map((ex) => {
                const active = selectedExampleIds.includes(ex.id);
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => toggleExample(ex.id)}
                    className={`rounded-md border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-indigo-500/50 bg-indigo-500/10'
                        : 'border-[#1E2128] bg-[#0B0C0E] hover:border-[#2E323D]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#F3F4F6] truncate">
                        {ex.label}
                      </span>
                      <span
                        className={`h-2 w-2 rounded-full shrink-0 ${
                          active ? 'bg-indigo-400' : 'bg-[#374151]'
                        }`}
                      />
                    </div>
                    <div className="mt-1 text-[11px] text-[#6B7280] line-clamp-2">
                      {ex.challenge}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-md border border-[#1E2128] bg-[#0B0C0E] p-3 text-xs text-[#9CA3AF]">
              Zero-Shot mode sends only system instructions, extraction rules, the target JSON
              schema, and the document text — no in-context examples.
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              disabled={isProcessing || !selectedDoc}
              onClick={handleExtractSingle}
              className="inline-flex items-center gap-2 rounded-md bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {isProcessing ? (
                <>Processing…</>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  Extract Metadata ({mode === 'few-shot' ? 'Few-Shot' : 'Zero-Shot'})
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Workspace Split: Document/Prompt/Schema Preview vs Extracted Result */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Document Text, Prompt & Schema Inspector */}
        <div className="rounded-lg border border-[#22252C] bg-[#121418] lg:col-span-6 flex flex-col">
          <div className="flex items-center justify-between border-b border-[#22252C] px-4 py-2.5">
            <div className="flex gap-1 text-xs">
              <button
                onClick={() => setPreviewTab('document')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
                  previewTab === 'document'
                    ? 'bg-[#1C1F26] text-[#F3F4F6]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <FileText className="h-3.5 w-3.5" /> Document Text
              </button>
              <button
                onClick={() => setPreviewTab('prompt')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
                  previewTab === 'prompt'
                    ? 'bg-[#1C1F26] text-[#F3F4F6]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Eye className="h-3.5 w-3.5" /> Prompt Preview
              </button>
              <button
                onClick={() => setPreviewTab('schema')}
                className={`inline-flex items-center gap-1 rounded px-2.5 py-1 ${
                  previewTab === 'schema'
                    ? 'bg-[#1C1F26] text-[#F3F4F6]'
                    : 'text-[#9CA3AF] hover:text-white'
                }`}
              >
                <Code className="h-3.5 w-3.5" /> JSON Schema
              </button>
            </div>
            <span className="font-mono text-[11px] text-[#6B7280]">
              {previewTab === 'document'
                ? `${selectedDoc?.document_id ?? ''} · ${inputVariant} (${documentText.length} ch)`
                : `${builtPrompt.selectedExampleCount} examples`}
            </span>
          </div>

          <pre className="p-4 font-mono text-[11px] leading-relaxed text-[#D1D5DB] whitespace-pre-wrap max-h-[520px] overflow-y-auto bg-[#0B0C0E] rounded-b-lg">
            {previewTab === 'document'
              ? documentText || 'Loading document text…'
              : previewTab === 'prompt'
              ? builtPrompt.fullPrompt
              : JSON.stringify(EXTRACTION_JSON_SCHEMA, null, 2)}
          </pre>
        </div>

        {/* Right: Extracted Metadata (Editable) & JSON Output */}
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4 lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[#22252C] pb-2.5">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
              <Sparkles className="h-3.5 w-3.5 text-indigo-400" />
              Extracted Metadata
            </div>
            {editableMeta && (
              <button
                onClick={handleCopyJson}
                className="inline-flex items-center gap-1.5 rounded border border-[#22252C] bg-[#0B0C0E] px-2.5 py-1 text-xs text-[#D1D5DB] hover:border-[#3A3F4B]"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy JSON
                  </>
                )}
              </button>
            )}
          </div>

          {!editableMeta || !currentResult ? (
            <div className="py-20 text-center text-xs text-[#6B7280]">
              Select a document and click <strong>Extract Metadata</strong> to run extraction.
            </div>
          ) : (
            <div className="space-y-3">
              {/* Editable Fields */}
              <div>
                <label className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>Title</span>
                  {editableMeta.title === null && (
                    <span className="text-amber-400">Not found (null)</span>
                  )}
                </label>
                <input
                  type="text"
                  value={editableMeta.title ?? ''}
                  placeholder="Not found (null)"
                  onChange={(e) =>
                    setEditableMeta({
                      ...editableMeta,
                      title: e.target.value.trim() ? e.target.value : null,
                    })
                  }
                  className="mt-1 w-full rounded border border-[#22252C] bg-[#0B0C0E] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#4B5563]"
                />
                {currentResult.evidence.title && (
                  <div className="mt-1 font-mono text-[10px] text-[#6B7280] truncate">
                    Evidence: “{currentResult.evidence.title}”
                  </div>
                )}
              </div>

              <div>
                <label className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>Authors (semicolon-separated)</span>
                  {editableMeta.authors.length === 0 && (
                    <span className="text-amber-400">Not found ([])</span>
                  )}
                </label>
                <input
                  type="text"
                  value={editableMeta.authors.join('; ')}
                  placeholder="Not found ([])"
                  onChange={(e) =>
                    setEditableMeta({
                      ...editableMeta,
                      authors: e.target.value
                        .split(';')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="mt-1 w-full rounded border border-[#22252C] bg-[#0B0C0E] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#4B5563]"
                />
                {currentResult.evidence.authors && (
                  <div className="mt-1 font-mono text-[10px] text-[#6B7280] truncate">
                    Evidence: “{currentResult.evidence.authors}”
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                    <span>Submission Date</span>
                    {editableMeta.submission_date === null && (
                      <span className="text-amber-400">Not found (null)</span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={editableMeta.submission_date ?? ''}
                    placeholder="YYYY-MM-DD or null"
                    onChange={(e) =>
                      setEditableMeta({
                        ...editableMeta,
                        submission_date: e.target.value.trim() ? e.target.value : null,
                      })
                    }
                    className="mt-1 w-full rounded border border-[#22252C] bg-[#0B0C0E] px-3 py-1.5 font-mono text-xs text-[#F3F4F6] placeholder-[#4B5563]"
                  />
                </div>

                <div>
                  <label className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                    <span>Academic Unit</span>
                    {editableMeta.academic_unit === null && (
                      <span className="text-amber-400">Not found (null)</span>
                    )}
                  </label>
                  <input
                    type="text"
                    value={editableMeta.academic_unit ?? ''}
                    placeholder="Not found (null)"
                    onChange={(e) =>
                      setEditableMeta({
                        ...editableMeta,
                        academic_unit: e.target.value.trim() ? e.target.value : null,
                      })
                    }
                    className="mt-1 w-full rounded border border-[#22252C] bg-[#0B0C0E] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#4B5563]"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center justify-between text-[11px] text-[#9CA3AF]">
                  <span>Keywords (comma-separated)</span>
                  {editableMeta.keywords.length === 0 && (
                    <span className="text-amber-400">Not found ([])</span>
                  )}
                </label>
                <input
                  type="text"
                  value={editableMeta.keywords.join(', ')}
                  placeholder="Not found ([])"
                  onChange={(e) =>
                    setEditableMeta({
                      ...editableMeta,
                      keywords: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                  className="mt-1 w-full rounded border border-[#22252C] bg-[#0B0C0E] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#4B5563]"
                />
              </div>

              {/* JSON Output */}
              <div className="pt-2">
                <div className="mb-1.5 text-[11px] font-medium text-[#9CA3AF]">
                  Structured JSON Output
                </div>
                <pre className="rounded-md border border-[#22252C] bg-[#0B0C0E] p-3 font-mono text-[11px] text-emerald-300 overflow-x-auto">
                  {JSON.stringify(editableMeta, null, 2)}
                </pre>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
