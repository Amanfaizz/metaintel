import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Code2, MinusCircle, ShieldCheck } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { fetchDocumentText, fetchPreprocessScript } from '../services/datasetService';
import { analyzePreprocessing } from '../services/preprocessingService';

export const Preprocessing: React.FC = () => {
  const { records } = useAppContext();
  const [selectedId, setSelectedId] = useState<string>('DOC-0001');
  const [customMode, setCustomMode] = useState(false);
  const [customInput, setCustomInput] = useState(
    'Title:   Sample\u200B Document\r\n\r\n\r\nAuthors:  A. Rao;  B. Sen   \r\nContent [with brackets] and punctuation!'
  );
  const [rawDocText, setRawDocText] = useState('');
  const [cleanedDocText, setCleanedDocText] = useState('');
  const [preprocessPy, setPreprocessPy] = useState('');
  const [showScript, setShowScript] = useState(false);

  const selectedRecord = useMemo(
    () => records.find((r) => r.document_id === selectedId) ?? records[0],
    [records, selectedId]
  );

  useEffect(() => {
    fetchPreprocessScript()
      .then(setPreprocessPy)
      .catch(() => setPreprocessPy(''));
  }, []);

  useEffect(() => {
    if (customMode || !selectedRecord) return;
    let active = true;
    Promise.all([
      fetchDocumentText(selectedRecord, 'raw'),
      fetchDocumentText(selectedRecord, 'cleaned'),
    ]).then(([raw, cleaned]) => {
      if (!active) return;
      setRawDocText(raw);
      setCleanedDocText(cleaned);
    });
    return () => {
      active = false;
    };
  }, [customMode, selectedRecord]);

  const comparison = useMemo(() => {
    if (customMode) {
      return analyzePreprocessing(customInput);
    }
    return analyzePreprocessing(rawDocText, cleanedDocText || undefined);
  }, [customMode, customInput, rawDocText, cleanedDocText]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
            Conservative Preprocessing Pipeline
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            6-step deterministic normalisation. Preserves names, dates, punctuation, brackets, and semantics.
          </p>
        </div>

        <button
          onClick={() => setShowScript((s) => !s)}
          className="inline-flex items-center gap-1.5 rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#D1D5DB] hover:border-[#3A3F4B]"
        >
          <Code2 className="h-3.5 w-3.5 text-indigo-400" />
          {showScript ? 'Hide preprocess.py' : 'View preprocess.py'}
        </button>
      </div>

      {/* Policy Banner */}
      <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs text-emerald-200/90">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
        <div>
          <span className="font-medium text-emerald-300">Conservative Cleaning Guarantee:</span>{' '}
          This pipeline does <strong>not</strong> perform stemming, lemmatisation, stop-word removal,
          OCR rewriting, or case folding. Brackets and punctuation are preserved intact.
        </div>
      </div>

      {showScript && preprocessPy && (
        <div className="rounded-lg border border-[#22252C] bg-[#0B0C0E] p-4">
          <div className="mb-2 text-xs font-medium text-[#9CA3AF]">
            Reference Implementation: dataset/preprocess.py
          </div>
          <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-[#D1D5DB]">
            {preprocessPy}
          </pre>
        </div>
      )}

      {/* Source Selector */}
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#22252C] bg-[#121418] p-3">
        <div className="flex rounded-md border border-[#22252C] bg-[#0B0C0E] p-0.5 text-xs">
          <button
            onClick={() => setCustomMode(false)}
            className={`rounded px-3 py-1 transition-colors ${
              !customMode ? 'bg-indigo-500/20 text-indigo-300' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Dataset Document
          </button>
          <button
            onClick={() => setCustomMode(true)}
            className={`rounded px-3 py-1 transition-colors ${
              customMode ? 'bg-indigo-500/20 text-indigo-300' : 'text-[#9CA3AF] hover:text-white'
            }`}
          >
            Custom Text Sandbox
          </button>
        </div>

        {!customMode && (
          <select
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-md border border-[#22252C] bg-[#0B0C0E] px-3 py-1.5 font-mono text-xs text-[#F3F4F6] focus:border-indigo-500 focus:outline-none"
          >
            {records.slice(0, 200).map((r) => (
              <option key={r.document_id} value={r.document_id}>
                {r.document_id} ({r.document_type})
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Before / After Stats */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-3.5">
          <div className="text-[11px] text-[#9CA3AF]">Characters (Raw → Cleaned)</div>
          <div className="mt-1 font-mono text-base font-semibold text-[#F3F4F6]">
            {comparison.rawChars} → {comparison.cleanedChars}
          </div>
        </div>
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-3.5">
          <div className="text-[11px] text-[#9CA3AF]">Words (Raw → Cleaned)</div>
          <div className="mt-1 font-mono text-base font-semibold text-[#F3F4F6]">
            {comparison.rawWords} → {comparison.cleanedWords}
          </div>
        </div>
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-3.5">
          <div className="text-[11px] text-[#9CA3AF]">Brackets Preserved</div>
          <div className="mt-1 font-mono text-base font-semibold text-indigo-400">
            {comparison.rawBrackets} → {comparison.cleanedBrackets}
          </div>
        </div>
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-3.5">
          <div className="text-[11px] text-[#9CA3AF]">Punctuation Preserved</div>
          <div className="mt-1 font-mono text-base font-semibold text-emerald-400">
            {comparison.rawPunctuation} → {comparison.cleanedPunctuation}
          </div>
        </div>
      </div>

      {/* 6-Step Pipeline Audit */}
      <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
          Step-by-Step Cleaning Audit
        </h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {comparison.steps.map((step) => (
            <div
              key={step.name}
              className="rounded-md border border-[#1E2128] bg-[#0B0C0E] p-3 flex items-start gap-2.5"
            >
              {step.changed ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
              ) : (
                <MinusCircle className="h-4 w-4 shrink-0 text-[#4B5563] mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#F3F4F6]">{step.name}</div>
                <div className="mt-0.5 text-[11px] text-[#6B7280]">{step.description}</div>
                <div className="mt-1 font-mono text-[11px] text-[#9CA3AF]">
                  {step.changed
                    ? `Modified (${step.charsDelta >= 0 ? `+${step.charsDelta}` : step.charsDelta} chars)`
                    : 'No changes needed'}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Raw vs Cleaned Side-by-Side */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-lg border border-[#22252C] bg-[#121418] flex flex-col">
          <div className="border-b border-[#22252C] px-4 py-2 text-xs font-medium text-[#9CA3AF]">
            Raw Input
          </div>
          {customMode ? (
            <textarea
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              rows={14}
              className="w-full bg-[#0B0C0E] p-4 font-mono text-xs text-[#E5E7EB] focus:outline-none"
            />
          ) : (
            <pre className="p-4 font-mono text-xs leading-relaxed text-[#D1D5DB] whitespace-pre-wrap max-h-[380px] overflow-y-auto">
              {comparison.rawText}
            </pre>
          )}
        </div>

        <div className="rounded-lg border border-[#22252C] bg-[#121418] flex flex-col">
          <div className="border-b border-[#22252C] px-4 py-2 text-xs font-medium text-emerald-400">
            Cleaned Output
          </div>
          <pre className="p-4 font-mono text-xs leading-relaxed text-[#D1D5DB] whitespace-pre-wrap max-h-[380px] overflow-y-auto">
            {comparison.cleanedText}
          </pre>
        </div>
      </div>
    </div>
  );
};
