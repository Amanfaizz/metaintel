import React, { useEffect, useMemo, useState } from 'react';
import { Search, ChevronLeft, ChevronRight, ArrowUpDown, FileText } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import type { DocumentRecord } from '../types';
import { fetchDocumentText } from '../services/datasetService';

const PAGE_SIZE = 20;

export const DocumentExplorer: React.FC = () => {
  const { records, loadingDataset } = useAppContext();

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [splitFilter, setSplitFilter] = useState<string>('all');
  const [missingFilter, setMissingFilter] = useState<'all' | 'missing' | 'complete'>('all');
  const [sortOrder, setSortOrder] = useState<'id-asc' | 'words-desc' | 'words-asc'>('id-asc');
  const [page, setPage] = useState(1);

  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [rawText, setRawText] = useState<string>('');
  const [cleanedText, setCleanedText] = useState<string>('');
  const [loadingText, setLoadingText] = useState(false);

  const docTypes = useMemo(() => {
    const set = new Set(records.map((r) => r.document_type));
    return Array.from(set).sort();
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = records.filter((r) => {
      if (q && !r.document_id.toLowerCase().includes(q) && !r.file_name.toLowerCase().includes(q)) {
        return false;
      }
      if (typeFilter !== 'all' && r.document_type !== typeFilter) return false;
      if (splitFilter !== 'all' && r.split !== splitFilter) return false;
      if (missingFilter === 'missing' && !r.has_missing_metadata) return false;
      if (missingFilter === 'complete' && r.has_missing_metadata) return false;
      return true;
    });

    if (sortOrder === 'words-desc') {
      list.sort((a, b) => b.raw_word_count - a.raw_word_count);
    } else if (sortOrder === 'words-asc') {
      list.sort((a, b) => a.raw_word_count - b.raw_word_count);
    } else {
      list.sort((a, b) => a.document_id.localeCompare(b.document_id));
    }
    return list;
  }, [records, search, typeFilter, splitFilter, missingFilter, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter, splitFilter, missingFilter, sortOrder]);

  useEffect(() => {
    if (!selectedDoc && records.length > 0) {
      setSelectedDoc(records[0]);
    }
  }, [records, selectedDoc]);

  useEffect(() => {
    if (!selectedDoc) return;
    let active = true;
    setLoadingText(true);
    Promise.all([
      fetchDocumentText(selectedDoc, 'raw'),
      fetchDocumentText(selectedDoc, 'cleaned'),
    ])
      .then(([raw, cleaned]) => {
        if (!active) return;
        setRawText(raw);
        setCleanedText(cleaned);
        setLoadingText(false);
      })
      .catch(() => {
        if (!active) return;
        setRawText('Failed to load raw text.');
        setCleanedText('Failed to load cleaned text.');
        setLoadingText(false);
      });
    return () => {
      active = false;
    };
  }, [selectedDoc]);

  if (loadingDataset) {
    return <div className="py-16 text-center text-sm text-[#9CA3AF]">Loading document index…</div>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">Document Explorer</h1>
        <p className="text-xs text-[#9CA3AF]">
          Browse all {records.length.toLocaleString()} documents. Raw and cleaned TXT files are loaded on demand.
        </p>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#6B7280]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by DOC-ID or filename…"
            className="w-full rounded-md border border-[#22252C] bg-[#121418] py-2 pl-9 pr-3 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-md border border-[#22252C] bg-[#121418] px-3 py-2 text-xs text-[#F3F4F6] focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">All Document Types</option>
          {docTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <select
          value={splitFilter}
          onChange={(e) => setSplitFilter(e.target.value)}
          className="rounded-md border border-[#22252C] bg-[#121418] px-3 py-2 text-xs text-[#F3F4F6] focus:border-indigo-500 focus:outline-none"
        >
          <option value="all">All Splits</option>
          <option value="train">Train</option>
          <option value="validation">Validation</option>
          <option value="test">Test</option>
        </select>

        <div className="flex gap-2">
          <select
            value={missingFilter}
            onChange={(e) => setMissingFilter(e.target.value as 'all' | 'missing' | 'complete')}
            className="flex-1 rounded-md border border-[#22252C] bg-[#121418] px-2.5 py-2 text-xs text-[#F3F4F6] focus:border-indigo-500 focus:outline-none"
          >
            <option value="all">All Metadata</option>
            <option value="missing">Has Missing Fields</option>
            <option value="complete">Complete Metadata</option>
          </select>

          <button
            onClick={() =>
              setSortOrder((prev) =>
                prev === 'id-asc' ? 'words-desc' : prev === 'words-desc' ? 'words-asc' : 'id-asc'
              )
            }
            title="Toggle sort order"
            className="inline-flex items-center gap-1 rounded-md border border-[#22252C] bg-[#121418] px-2.5 py-2 text-xs text-[#9CA3AF] hover:border-[#3A3F4B] hover:text-white"
          >
            <ArrowUpDown className="h-3.5 w-3.5" />
            {sortOrder === 'id-asc' ? 'ID' : sortOrder === 'words-desc' ? 'Words ↓' : 'Words ↑'}
          </button>
        </div>
      </div>

      {/* Main Split View: Table + Preview */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Document List */}
        <div className="rounded-lg border border-[#22252C] bg-[#121418] xl:col-span-5 flex flex-col">
          <div className="flex items-center justify-between border-b border-[#22252C] px-4 py-2.5 text-xs text-[#9CA3AF]">
            <span>{filtered.length.toLocaleString()} matching documents</span>
            <span>
              Page {currentPage} / {totalPages}
            </span>
          </div>

          <div className="divide-y divide-[#1B1E25] max-h-[540px] overflow-y-auto">
            {pageItems.map((doc) => {
              const isSelected = selectedDoc?.document_id === doc.document_id;
              return (
                <button
                  key={doc.document_id}
                  onClick={() => setSelectedDoc(doc)}
                  className={`w-full text-left px-4 py-2.5 transition-colors flex items-center justify-between gap-2 ${
                    isSelected ? 'bg-indigo-500/10 border-l-2 border-l-indigo-500' : 'hover:bg-[#171A20]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-[#6B7280] shrink-0" />
                      <span className="font-mono text-xs font-medium text-[#F3F4F6]">
                        {doc.document_id}
                      </span>
                      <span className="rounded bg-[#1C1F26] px-1.5 py-0.5 text-[10px] text-[#9CA3AF]">
                        {doc.split}
                      </span>
                      {doc.has_missing_metadata && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-300">
                          missing
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[#6B7280] truncate">
                      {doc.document_type} · {doc.file_name}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs text-[#D1D5DB]">{doc.raw_word_count} w</div>
                    <div className="text-[10px] text-[#6B7280]">{doc.raw_characters} ch</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-[#22252C] px-4 py-2.5">
            <button
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 rounded border border-[#22252C] px-2.5 py-1 text-xs text-[#9CA3AF] hover:text-white disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" /> Prev
            </button>
            <span className="text-xs text-[#6B7280]">
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filtered.length)}
            </span>
            <button
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 rounded border border-[#22252C] px-2.5 py-1 text-xs text-[#9CA3AF] hover:text-white disabled:opacity-40"
            >
              Next <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Selected Document Inspector */}
        <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4 xl:col-span-7 space-y-4">
          {selectedDoc ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#22252C] pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-semibold text-[#F3F4F6]">
                      {selectedDoc.document_id}
                    </span>
                    <span className="rounded bg-[#1C1F26] px-2 py-0.5 text-[11px] text-[#9CA3AF]">
                      {selectedDoc.document_type}
                    </span>
                    <span className="rounded bg-indigo-500/15 px-2 py-0.5 text-[11px] text-indigo-300">
                      {selectedDoc.split}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-[#6B7280]">{selectedDoc.file_name}</div>
                </div>
              </div>

              {/* Document Metrics Strip */}
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                <div className="rounded border border-[#1E2128] bg-[#0E1014] p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Words (Raw / Clean)</div>
                  <div className="font-mono text-xs text-[#F3F4F6] mt-0.5">
                    {selectedDoc.raw_word_count} / {selectedDoc.cleaned_word_count}
                  </div>
                </div>
                <div className="rounded border border-[#1E2128] bg-[#0E1014] p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Chars (Raw / Clean)</div>
                  <div className="font-mono text-xs text-[#F3F4F6] mt-0.5">
                    {selectedDoc.raw_characters} / {selectedDoc.cleaned_characters}
                  </div>
                </div>
                <div className="rounded border border-[#1E2128] bg-[#0E1014] p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Brackets</div>
                  <div className="font-mono text-xs text-[#F3F4F6] mt-0.5">
                    {selectedDoc.bracket_count}
                  </div>
                </div>
                <div className="rounded border border-[#1E2128] bg-[#0E1014] p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Punctuation</div>
                  <div className="font-mono text-xs text-[#F3F4F6] mt-0.5">
                    {selectedDoc.punctuation_count}
                  </div>
                </div>
                <div className="rounded border border-[#1E2128] bg-[#0E1014] p-2.5">
                  <div className="text-[10px] text-[#6B7280]">Chars Delta</div>
                  <div className="font-mono text-xs text-emerald-400 mt-0.5">
                    {selectedDoc.characters_removed >= 0
                      ? `-${selectedDoc.characters_removed}`
                      : `+${Math.abs(selectedDoc.characters_removed)}`}
                  </div>
                </div>
              </div>

              {/* Side-by-side Raw vs Cleaned */}
              {loadingText ? (
                <div className="py-12 text-center text-xs text-[#9CA3AF]">
                  Loading raw and cleaned TXT files…
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="flex flex-col rounded-md border border-[#22252C] bg-[#0B0C0E]">
                    <div className="border-b border-[#22252C] px-3 py-1.5 text-[11px] font-medium text-[#9CA3AF]">
                      LEFT: Original Raw Text
                    </div>
                    <pre className="p-3 font-mono text-[11px] leading-relaxed text-[#D1D5DB] whitespace-pre-wrap max-h-[380px] overflow-y-auto">
                      {rawText}
                    </pre>
                  </div>

                  <div className="flex flex-col rounded-md border border-[#22252C] bg-[#0B0C0E]">
                    <div className="border-b border-[#22252C] px-3 py-1.5 text-[11px] font-medium text-emerald-400">
                      RIGHT: Cleaned Text
                    </div>
                    <pre className="p-3 font-mono text-[11px] leading-relaxed text-[#D1D5DB] whitespace-pre-wrap max-h-[380px] overflow-y-auto">
                      {cleanedText}
                    </pre>
                  </div>
                </div>
              )}

              <div className="rounded border border-[#1E2128] bg-[#0E1014] px-3 py-2 text-[11px] text-[#9CA3AF]">
                <span className="font-medium text-[#D1D5DB]">Cleaning audit operations:</span>{' '}
                {selectedDoc.operations || 'None recorded'}
              </div>
            </>
          ) : (
            <div className="py-16 text-center text-xs text-[#9CA3AF]">
              Select a document from the list to inspect raw vs cleaned text.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
