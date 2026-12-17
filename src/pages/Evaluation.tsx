import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { AlertTriangle, Trash2, ShieldAlert } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { StatCard } from '../components/common/StatCard';
import { evaluatePredictions, loadGoldLabels } from '../services/evaluationService';
import type { GoldLabelRecord } from '../types';

const TOOLTIP_STYLE = {
  backgroundColor: '#16181D',
  border: '1px solid #2A2E37',
  borderRadius: '6px',
  fontSize: '12px',
  color: '#F3F4F6',
};

export const Evaluation: React.FC = () => {
  const { extractionResults, clearExtractionResults } = useAppContext();
  const [goldMap, setGoldMap] = useState<Map<string, GoldLabelRecord> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadGoldLabels()
      .then(setGoldMap)
      .catch((err: unknown) =>
        setError(err instanceof Error ? err.message : 'Failed to load gold labels.')
      );
  }, []);

  const zeroShotResults = useMemo(
    () => extractionResults.filter((r) => r.mode === 'zero-shot'),
    [extractionResults]
  );
  const fewShotResults = useMemo(
    () => extractionResults.filter((r) => r.mode === 'few-shot'),
    [extractionResults]
  );

  const zeroEval = useMemo(
    () => (goldMap ? evaluatePredictions(zeroShotResults, goldMap) : null),
    [goldMap, zeroShotResults]
  );
  const fewEval = useMemo(
    () => (goldMap ? evaluatePredictions(fewShotResults, goldMap) : null),
    [goldMap, fewShotResults]
  );

  const comparisonChartData = useMemo(() => {
    const fields = ['Title', 'Authors', 'Submission Date', 'Academic Unit', 'Keywords'];
    return fields.map((label) => {
      const z = zeroEval?.fields.find((f) => f.label === label);
      const f = fewEval?.fields.find((fl) => fl.label === label);
      return {
        field: label,
        zeroShotF1: z ? Number((z.f1 * 100).toFixed(1)) : 0,
        fewShotF1: f ? Number((f.f1 * 100).toFixed(1)) : 0,
      };
    });
  }, [zeroEval, fewEval]);

  if (error) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">
            Extraction Evaluation
          </h1>
          <p className="text-xs text-[#9CA3AF]">
            Post-extraction evaluation against isolated gold_labels_for_evaluation_only.csv.
          </p>
        </div>

        {extractionResults.length > 0 && (
          <button
            onClick={clearExtractionResults}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-red-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear Predictions ({extractionResults.length})
          </button>
        )}
      </div>

      <div className="flex items-start gap-2.5 rounded-lg border border-indigo-500/25 bg-indigo-500/5 px-4 py-3 text-xs text-indigo-200/90">
        <ShieldAlert className="h-4 w-4 shrink-0 text-indigo-400 mt-0.5" />
        <div>
          Gold labels are loaded exclusively inside this evaluation module after predictions are
          generated. They are never supplied to the prompt builder or extraction service.
        </div>
      </div>

      {!zeroEval && !fewEval ? (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/25 bg-amber-500/5 p-6 text-xs text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <div className="font-medium text-amber-300">Evaluation Pending Predictions</div>
            <div className="mt-1 text-[#9CA3AF]">
              No extraction predictions have been generated yet. Go to{' '}
              <strong>Metadata Extraction</strong> and run either single-document extraction or{' '}
              <strong>Run 15-Doc Test Experiment (Zero vs Few-Shot)</strong> to populate real
              evaluation metrics here.
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Summary Comparison Cards */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {[
              { title: 'Zero-Shot Summary', data: zeroEval },
              { title: 'Few-Shot Summary', data: fewEval },
            ].map(({ title, data }) => (
              <div
                key={title}
                className="rounded-lg border border-[#22252C] bg-[#121418] p-4 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                    {title}
                  </h2>
                  <span className="font-mono text-[11px] text-[#6B7280]">
                    {data ? `${data.evaluatedCount} docs evaluated` : 'No predictions'}
                  </span>
                </div>
                {data ? (
                  <div className="grid grid-cols-3 gap-2.5">
                    <StatCard
                      label="Macro F1"
                      value={`${(data.overallMacroF1 * 100).toFixed(1)}%`}
                      accent="indigo"
                    />
                    <StatCard
                      label="Exact Match"
                      value={`${(data.overallExactMatch * 100).toFixed(1)}%`}
                      accent="emerald"
                    />
                    <StatCard
                      label="Missing Detection"
                      value={`${(data.missingFieldDetectionRate * 100).toFixed(1)}%`}
                    />
                  </div>
                ) : (
                  <div className="py-6 text-center text-xs text-[#6B7280]">
                    Run {title.toLowerCase().includes('zero') ? 'Zero-Shot' : 'Few-Shot'} extraction
                    to compare.
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* F1 Comparison Chart */}
          <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
            <h2 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
              Field-wise F1 Score: Zero-Shot vs Few-Shot (%)
            </h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={comparisonChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                  <XAxis dataKey="field" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="zeroShotF1" name="Zero-Shot F1 %" fill="#6B7280" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="fewShotF1" name="Few-Shot F1 %" fill="#6366F1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Field-wise Breakdown Table */}
          {[
            { label: 'Few-Shot Field Metrics', summary: fewEval },
            { label: 'Zero-Shot Field Metrics', summary: zeroEval },
          ]
            .filter((x): x is { label: string; summary: NonNullable<typeof fewEval> } => Boolean(x.summary))
            .map(({ label, summary }) => (
              <div
                key={label}
                className="rounded-lg border border-[#22252C] bg-[#121418] overflow-hidden"
              >
                <div className="border-b border-[#22252C] px-4 py-2.5 text-xs font-medium text-[#D1D5DB]">
                  {label} ({summary.providerName})
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[#22252C] bg-[#0E1014] text-[11px] uppercase text-[#6B7280]">
                      <tr>
                        <th className="px-4 py-2.5">Field</th>
                        <th className="px-3 py-2.5">Exact Match</th>
                        <th className="px-3 py-2.5">Precision</th>
                        <th className="px-3 py-2.5">Recall</th>
                        <th className="px-3 py-2.5">F1 Score</th>
                        <th className="px-4 py-2.5">Missing-Field Acc.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#1B1E25]">
                      {summary.fields.map((f) => (
                        <tr key={f.field} className="hover:bg-[#161920]">
                          <td className="px-4 py-2 font-medium text-[#F3F4F6]">{f.label}</td>
                          <td className="px-3 py-2 font-mono text-[#D1D5DB]">
                            {(f.exactMatchRate * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 font-mono text-[#D1D5DB]">
                            {(f.precision * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 font-mono text-[#D1D5DB]">
                            {(f.recall * 100).toFixed(1)}%
                          </td>
                          <td className="px-3 py-2 font-mono text-indigo-400">
                            {(f.f1 * 100).toFixed(1)}%
                          </td>
                          <td className="px-4 py-2 font-mono text-emerald-400">
                            {(f.missingDetectionAccuracy * 100).toFixed(1)}%
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}

          {/* Mismatch Examples */}
          {(fewEval?.mismatches.length || zeroEval?.mismatches.length) ? (
            <div className="rounded-lg border border-[#22252C] bg-[#121418] overflow-hidden">
              <div className="border-b border-[#22252C] px-4 py-2.5 text-xs font-medium text-[#D1D5DB]">
                Ground Truth vs Prediction Mismatches (Sample)
              </div>
              <div className="overflow-x-auto max-h-80 overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#22252C] bg-[#0E1014] text-[11px] uppercase text-[#6B7280]">
                    <tr>
                      <th className="px-4 py-2">Doc ID</th>
                      <th className="px-3 py-2">Field</th>
                      <th className="px-3 py-2">Gold Label</th>
                      <th className="px-4 py-2">Predicted</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1B1E25]">
                    {(fewEval?.mismatches ?? zeroEval?.mismatches ?? []).slice(0, 25).map((m, idx) => (
                      <tr key={idx} className="hover:bg-[#161920]">
                        <td className="px-4 py-2 font-mono text-[#F3F4F6]">{m.document_id}</td>
                        <td className="px-3 py-2 text-[#9CA3AF]">{m.field}</td>
                        <td className="px-3 py-2 font-mono text-emerald-300">{m.gold}</td>
                        <td className="px-4 py-2 font-mono text-amber-300">{m.predicted}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
};
