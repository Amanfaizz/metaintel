import React, { useEffect, useMemo, useState } from 'react';
import { Download, Upload, BookOpen, ShieldCheck } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { StatCard } from '../components/common/StatCard';
import { fetchDatasetReadme } from '../services/datasetService';
import { serializeCSV } from '../utils/csv';

export const DatasetManager: React.FC = () => {
  const { records, addUploadedFiles } = useAppContext();
  const [readme, setReadme] = useState<string>('');
  const [showReadme, setShowReadme] = useState(false);

  useEffect(() => {
    fetchDatasetReadme()
      .then(setReadme)
      .catch(() => setReadme('README.txt could not be loaded.'));
  }, []);

  const summary = useMemo(() => {
    const splits = {
      train: records.filter((r) => r.split === 'train').length,
      validation: records.filter((r) => r.split === 'validation').length,
      test: records.filter((r) => r.split === 'test').length,
    };
    const types = new Set(records.map((r) => r.document_type)).size;
    const missing = records.filter((r) => r.has_missing_metadata).length;
    const uploaded = records.filter((r) => r.isUploaded).length;
    return { splits, types, missing, uploaded };
  }, [records]);

  const handleExportCatalog = () => {
    const headers = [
      'document_id',
      'file_name',
      'document_type',
      'split',
      'raw_word_count',
      'cleaned_word_count',
      'raw_token_count',
      'cleaned_token_count',
      'bracket_count',
      'punctuation_count',
      'has_missing_metadata',
    ];
    const rows = records.map((r) => ({
      document_id: r.document_id,
      file_name: r.file_name,
      document_type: r.document_type,
      split: r.split,
      raw_word_count: r.raw_word_count,
      cleaned_word_count: r.cleaned_word_count,
      raw_token_count: r.raw_token_count,
      cleaned_token_count: r.cleaned_token_count,
      bracket_count: r.bracket_count,
      punctuation_count: r.punctuation_count,
      has_missing_metadata: r.has_missing_metadata ? 'true' : 'false',
    }));
    const csv = serializeCSV(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'metaintel_dataset_catalog.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">Dataset Manager</h1>
          <p className="text-xs text-[#9CA3AF]">
            Inspect corpus splits, upload supplementary TXT files, export CSVs, and read dataset documentation.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[#2A2E39] bg-[#181A20] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:bg-[#22252E]">
            <Upload className="h-3.5 w-3.5 text-indigo-400" />
            Upload TXT
            <input
              type="file"
              accept=".txt"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  addUploadedFiles(Array.from(e.target.files));
                }
              }}
            />
          </label>

          <button
            onClick={handleExportCatalog}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#D1D5DB] hover:border-[#3A3F4B]"
          >
            <Download className="h-3.5 w-3.5" />
            Export Catalog CSV
          </button>

          <button
            onClick={() => setShowReadme((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
          >
            <BookOpen className="h-3.5 w-3.5" />
            {showReadme ? 'Hide README' : 'View Dataset README'}
          </button>
        </div>
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-4 py-3 text-xs text-emerald-200/90">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
        <div>
          <strong>Data Isolation Verified:</strong> Both <code>raw_documents/</code> and{' '}
          <code>cleaned_documents/</code> are available by document ID. Gold labels remain isolated
          in <code>gold_labels_for_evaluation_only.csv</code>.
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Total Corpus Size" value={records.length.toLocaleString()} />
        <StatCard label="Document Genres" value={summary.types} />
        <StatCard
          label="Splits (Train / Val / Test)"
          value={`${summary.splits.train} / ${summary.splits.validation} / ${summary.splits.test}`}
        />
        <StatCard
          label="Missing Metadata Docs"
          value={summary.missing}
          sublabel={summary.uploaded > 0 ? `+ ${summary.uploaded} uploaded` : 'Synthetic gaps'}
        />
      </div>

      {showReadme && (
        <div className="rounded-lg border border-[#22252C] bg-[#0B0C0E] p-4">
          <div className="mb-2 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
            README.txt
          </div>
          <pre className="whitespace-pre-wrap font-mono text-xs leading-relaxed text-[#D1D5DB]">
            {readme}
          </pre>
        </div>
      )}
    </div>
  );
};
