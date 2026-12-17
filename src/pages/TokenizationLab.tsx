import React, { useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { Play, Square, Download, AlertTriangle, Info } from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { StatCard } from '../components/common/StatCard';
import {
  TOKENIZER_OPTIONS,
  computeTokenReductionPct,
} from '../services/tokenizerService';
import type { TokenizerModelId } from '../types';
import { buildHistogram, pearsonCorrelation } from '../utils/stats';
import { serializeCSV } from '../utils/csv';

const TOOLTIP_STYLE = {
  backgroundColor: '#16181D',
  border: '1px solid #2A2E37',
  borderRadius: '6px',
  fontSize: '12px',
  color: '#F3F4F6',
};

const PAGE_SIZE = 15;

export const TokenizationLab: React.FC = () => {
  const {
    records,
    tokenizerId,
    setTokenizerId,
    tokenizerMeta,
    isTokenizing,
    tokenizationProgress,
    runCorpusTokenization,
    stopTokenization,
  } = useAppContext();

  const [splitFilter, setSplitFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const categories = useMemo(
    () => Array.from(new Set(records.map((r) => r.document_type))).sort(),
    [records]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (splitFilter !== 'all' && r.split !== splitFilter) return false;
      if (categoryFilter !== 'all' && r.document_type !== categoryFilter) return false;
      if (q && !r.document_id.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [records, splitFilter, categoryFilter, search]);

  const measured = useMemo(
    () =>
      filtered.filter(
        (r): r is typeof r & { raw_token_count: number; cleaned_token_count: number } =>
          r.raw_token_count !== null && r.cleaned_token_count !== null
      ),
    [filtered]
  );

  const metrics = useMemo(() => {
    const totalWords = filtered.reduce((s, r) => s + r.raw_word_count, 0);
    if (measured.length === 0) {
      return {
        analysedCount: 0,
        totalWords,
        totalRawTokens: null,
        totalCleanedTokens: null,
        avgTokens: null,
        reductionPct: null,
        maxTokens: null,
        minTokens: null,
      };
    }

    const totalRawTokens = measured.reduce((s, r) => s + r.raw_token_count, 0);
    const totalCleanedTokens = measured.reduce((s, r) => s + r.cleaned_token_count, 0);
    const avgTokens = totalRawTokens / measured.length;
    const reductionPct = computeTokenReductionPct(totalRawTokens, totalCleanedTokens);
    const maxTokens = Math.max(...measured.map((r) => r.raw_token_count));
    const minTokens = Math.min(...measured.map((r) => r.raw_token_count));

    return {
      analysedCount: measured.length,
      totalWords,
      totalRawTokens,
      totalCleanedTokens,
      avgTokens,
      reductionPct,
      maxTokens,
      minTokens,
    };
  }, [filtered, measured]);

  const chartsAndInsights = useMemo(() => {
    if (measured.length === 0) return null;

    // Sample up to 200 points for scatter readability
    const scatterSample = measured.slice(0, 200).map((r) => ({
      id: r.document_id,
      rawWords: r.raw_word_count,
      rawTokens: r.raw_token_count,
      cleanedTokens: r.cleaned_token_count,
      brackets: r.bracket_count,
      punctuation: r.punctuation_count,
    }));

    // 1. Raw vs Cleaned by split
    const bySplit = (['train', 'validation', 'test'] as const)
      .map((sp) => {
        const sub = measured.filter((r) => r.split === sp);
        if (sub.length === 0) return null;
        return {
          split: sp,
          rawTokens: sub.reduce((s, r) => s + r.raw_token_count, 0),
          cleanedTokens: sub.reduce((s, r) => s + r.cleaned_token_count, 0),
          avgRaw: Math.round(sub.reduce((s, r) => s + r.raw_token_count, 0) / sub.length),
        };
      })
      .filter(Boolean);

    // 2. Reduction distribution
    const reductions = measured.map(
      (r) => computeTokenReductionPct(r.raw_token_count, r.cleaned_token_count) ?? 0
    );
    const reductionHist = buildHistogram(
      reductions.map((v) => Number(v.toFixed(1))),
      6,
      '%'
    );

    // 3. By category
    const catMap = new Map<string, { raw: number; cleaned: number; count: number }>();
    for (const r of measured) {
      const cur = catMap.get(r.document_type) ?? { raw: 0, cleaned: 0, count: 0 };
      cur.raw += r.raw_token_count;
      cur.cleaned += r.cleaned_token_count;
      cur.count += 1;
      catMap.set(r.document_type, cur);
    }
    const byCategory = Array.from(catMap.entries())
      .map(([category, v]) => ({
        category,
        avgRawTokens: Math.round(v.raw / v.count),
        avgCleanedTokens: Math.round(v.cleaned / v.count),
      }))
      .sort((a, b) => b.avgRawTokens - a.avgRawTokens);

    // Insights
    const topConsumer = [...measured].sort((a, b) => b.raw_token_count - a.raw_token_count)[0];
    const reducedDocs = measured.filter((r) => r.cleaned_token_count < r.raw_token_count).length;
    const rPunct = pearsonCorrelation(
      measured.map((r) => r.punctuation_count),
      measured.map((r) => r.raw_token_count)
    );
    const rBrackets = pearsonCorrelation(
      measured.map((r) => r.bracket_count),
      measured.map((r) => r.raw_token_count)
    );

    return {
      scatterSample,
      bySplit,
      reductionHist,
      byCategory,
      topConsumer,
      reducedDocs,
      rPunct,
      rBrackets,
    };
  }, [measured]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const handleExportCSV = () => {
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
      'tokenizer',
    ];
    const rows = filtered.map((r) => ({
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
      tokenizer: tokenizerId,
    }));
    const csv = serializeCSV(headers, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `token_analysis_${tokenizerId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#F3F4F6]">Tokenization Lab</h1>
          <p className="text-xs text-[#9CA3AF]">
            Model-specific BPE token measurement running 100% locally via js-tiktoken (zero API calls).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={tokenizerId}
            disabled={isTokenizing}
            onChange={(e) => setTokenizerId(e.target.value as TokenizerModelId)}
            className="rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#F3F4F6] focus:border-indigo-500 focus:outline-none"
          >
            {TOKENIZER_OPTIONS.map((opt) => (
              <option key={opt.tokenizerId} value={opt.tokenizerId}>
                {opt.modelName}
              </option>
            ))}
          </select>

          {!isTokenizing ? (
            <>
              <button
                onClick={() => runCorpusTokenization(records.slice(0, 100).map((r) => r.document_id))}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E39] bg-[#181A20] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:bg-[#22252E]"
              >
                <Play className="h-3.5 w-3.5 text-indigo-400" />
                Measure 100 Sample
              </button>
              <button
                onClick={() =>
                  runCorpusTokenization(
                    records.filter((r) => r.split === 'test').map((r) => r.document_id)
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-md border border-[#2A2E39] bg-[#181A20] px-3 py-1.5 text-xs font-medium text-[#E5E7EB] hover:bg-[#22252E]"
              >
                <Play className="h-3.5 w-3.5 text-emerald-400" />
                Measure Test (150)
              </button>
              <button
                onClick={() => runCorpusTokenization()}
                className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                <Play className="h-3.5 w-3.5" />
                Measure All ({records.length})
              </button>
            </>
          ) : (
            <button
              onClick={stopTokenization}
              className="inline-flex items-center gap-1.5 rounded-md bg-red-600/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-500"
            >
              <Square className="h-3.5 w-3.5" />
              Stop ({tokenizationProgress?.completed ?? 0}/{tokenizationProgress?.total ?? 0})
            </button>
          )}

          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#9CA3AF] hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      {/* Tokenizer Adapter Metadata Card */}
      <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#22252C] bg-[#121418] p-4 sm:grid-cols-4 text-xs">
        <div>
          <div className="text-[#6B7280]">Selected Model</div>
          <div className="mt-0.5 font-medium text-[#F3F4F6]">{tokenizerMeta.modelName}</div>
        </div>
        <div>
          <div className="text-[#6B7280]">Tokenizer Encoding</div>
          <div className="mt-0.5 font-mono text-indigo-400">{tokenizerMeta.tokenizerName}</div>
        </div>
        <div>
          <div className="text-[#6B7280]">Measurement Status</div>
          <div className="mt-0.5 font-medium text-[#F3F4F6]">
            {tokenizerMeta.status} ({tokenizerMeta.measuredCount}/{tokenizerMeta.totalCount})
          </div>
        </div>
        <div>
          <div className="text-[#6B7280]">Last Analysis Timestamp</div>
          <div className="mt-0.5 font-mono text-[#9CA3AF]">
            {tokenizerMeta.lastUpdated
              ? new Date(tokenizerMeta.lastUpdated).toLocaleTimeString()
              : 'Not yet run'}
          </div>
        </div>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <StatCard
          label="Docs Analysed"
          value={
            metrics.analysedCount === 0
              ? 'Pending'
              : `${metrics.analysedCount}/${filtered.length}`
          }
          accent={metrics.analysedCount === 0 ? 'amber' : 'indigo'}
        />
        <StatCard label="Total Words" value={metrics.totalWords.toLocaleString()} />
        <StatCard
          label="Total Raw Tokens"
          value={
            metrics.totalRawTokens === null
              ? 'Pending'
              : metrics.totalRawTokens.toLocaleString()
          }
        />
        <StatCard
          label="Total Cleaned Tokens"
          value={
            metrics.totalCleanedTokens === null
              ? 'Pending'
              : metrics.totalCleanedTokens.toLocaleString()
          }
        />
        <StatCard
          label="Avg Tokens / Doc"
          value={metrics.avgTokens === null ? 'Pending' : metrics.avgTokens.toFixed(1)}
        />
        <StatCard
          label="Token Reduction %"
          value={
            metrics.reductionPct === null ? 'Pending' : `${metrics.reductionPct.toFixed(2)}%`
          }
          accent="emerald"
        />
        <StatCard
          label="Min / Max Tokens"
          value={
            metrics.minTokens === null
              ? 'Pending'
              : `${metrics.minTokens} / ${metrics.maxTokens}`
          }
        />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2.5">
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Filter by DOC-ID…"
          className="rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#F3F4F6] placeholder-[#6B7280] focus:border-indigo-500 focus:outline-none"
        />
        <select
          value={splitFilter}
          onChange={(e) => {
            setSplitFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#F3F4F6]"
        >
          <option value="all">All Splits</option>
          <option value="train">Train</option>
          <option value="validation">Validation</option>
          <option value="test">Test</option>
        </select>
        <select
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-md border border-[#22252C] bg-[#121418] px-3 py-1.5 text-xs text-[#F3F4F6]"
        >
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      {/* Charts & Insights (only when real measurements exist) */}
      {!chartsAndInsights ? (
        <div className="flex items-center gap-3 rounded-lg border border-amber-500/25 bg-amber-500/5 p-5 text-xs text-amber-200">
          <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <div className="font-medium text-amber-300">Token Measurements Pending</div>
            <div className="mt-0.5 text-[#9CA3AF]">
              Starter CSV columns are intentionally blank. Click{' '}
              <strong>Measure 100 Sample</strong>, <strong>Measure Test (150)</strong>, or{' '}
              <strong>Measure All</strong> above to run the local BPE tokenizer and populate
              charts and statistical insights.
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Research Insights */}
          <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4 space-y-2">
            <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-indigo-400">
              <Info className="h-3.5 w-3.5" />
              Observed Statistical Findings ({measured.length} measured documents)
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4 text-xs text-[#D1D5DB]">
              <div className="rounded border border-[#1E2128] bg-[#0B0C0E] p-3">
                <div className="text-[#6B7280]">Highest Token Consumer</div>
                <div className="mt-1 font-mono font-medium text-[#F3F4F6]">
                  {chartsAndInsights.topConsumer.document_id} (
                  {chartsAndInsights.topConsumer.raw_token_count} raw tokens)
                </div>
              </div>
              <div className="rounded border border-[#1E2128] bg-[#0B0C0E] p-3">
                <div className="text-[#6B7280]">Effect of Cleaning on Tokens</div>
                <div className="mt-1 text-[#F3F4F6]">
                  {chartsAndInsights.reducedDocs}/{measured.length} docs saw fewer tokens (avg{' '}
                  {metrics.reductionPct?.toFixed(2)}% reduction)
                </div>
              </div>
              <div className="rounded border border-[#1E2128] bg-[#0B0C0E] p-3">
                <div className="text-[#6B7280]">Punctuation vs Token Correlation</div>
                <div className="mt-1 font-mono text-[#F3F4F6]">
                  Pearson r ={' '}
                  {chartsAndInsights.rPunct !== null
                    ? chartsAndInsights.rPunct.toFixed(3)
                    : 'N/A'}
                </div>
                <div className="text-[10px] text-[#6B7280]">Observed association only</div>
              </div>
              <div className="rounded border border-[#1E2128] bg-[#0B0C0E] p-3">
                <div className="text-[#6B7280]">Brackets vs Token Correlation</div>
                <div className="mt-1 font-mono text-[#F3F4F6]">
                  Pearson r ={' '}
                  {chartsAndInsights.rBrackets !== null
                    ? chartsAndInsights.rBrackets.toFixed(3)
                    : 'N/A'}
                </div>
                <div className="text-[10px] text-[#6B7280]">Observed association only</div>
              </div>
            </div>
          </div>

          {/* 7 Charts Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* 1. Raw vs Cleaned Token Counts by Split */}
            <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                1. Raw vs Cleaned Token Counts by Split
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartsAndInsights.bySplit}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                    <XAxis dataKey="split" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="rawTokens" name="Raw Tokens" fill="#6366F1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="cleanedTokens" name="Cleaned Tokens" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Word Count vs Token Count */}
            <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                2. Word Count vs Raw Token Count
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                    <XAxis
                      dataKey="rawWords"
                      name="Raw Words"
                      type="number"
                      tick={{ fill: '#9CA3AF', fontSize: 11 }}
                    />
                    <YAxis
                      dataKey="rawTokens"
                      name="Raw Tokens"
                      type="number"
                      tick={{ fill: '#9CA3AF', fontSize: 11 }}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter data={chartsAndInsights.scatterSample} fill="#818CF8" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Bracket Count vs Token Count */}
            <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                3. Bracket Count vs Raw Token Count
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                    <XAxis
                      dataKey="brackets"
                      name="Brackets"
                      type="number"
                      tick={{ fill: '#9CA3AF', fontSize: 11 }}
                    />
                    <YAxis
                      dataKey="rawTokens"
                      name="Raw Tokens"
                      type="number"
                      tick={{ fill: '#9CA3AF', fontSize: 11 }}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Scatter data={chartsAndInsights.scatterSample} fill="#F59E0B" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Punctuation Count vs Token Count */}
            <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                4. Punctuation Count vs Raw Token Count
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                    <XAxis
                      dataKey="punctuation"
                      name="Punctuation"
                      type="number"
                      tick={{ fill: '#9CA3AF', fontSize: 11 }}
                    />
                    <YAxis
                      dataKey="rawTokens"
                      name="Raw Tokens"
                      type="number"
                      tick={{ fill: '#9CA3AF', fontSize: 11 }}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Scatter data={chartsAndInsights.scatterSample} fill="#10B981" />
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 5. Token Reduction Distribution */}
            <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                5. Token Reduction % Distribution
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartsAndInsights.reductionHist}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                    <XAxis dataKey="range" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="count" name="Documents" fill="#34D399" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 6. Average Token Consumption by Category */}
            <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
              <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
                6. Avg Token Consumption by Category
              </h3>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartsAndInsights.byCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                    <XAxis
                      dataKey="category"
                      tick={{ fill: '#9CA3AF', fontSize: 10 }}
                      interval={0}
                      angle={-18}
                      textAnchor="end"
                      height={50}
                    />
                    <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar dataKey="avgRawTokens" name="Avg Raw Tokens" fill="#6366F1" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="avgCleanedTokens" name="Avg Cleaned Tokens" fill="#10B981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* 7. Average Token Consumption by Split */}
          <div className="rounded-lg border border-[#22252C] bg-[#121418] p-4">
            <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-[#9CA3AF]">
              7. Average Tokens per Document by Dataset Split
            </h3>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartsAndInsights.bySplit}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2128" />
                  <XAxis dataKey="split" tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#9CA3AF', fontSize: 11 }} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="avgRaw" name="Avg Raw Tokens" fill="#818CF8" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* Document-level Table */}
      <div className="rounded-lg border border-[#22252C] bg-[#121418] overflow-hidden">
        <div className="border-b border-[#22252C] px-4 py-3 flex items-center justify-between text-xs text-[#9CA3AF]">
          <span>Document-Level Token Analysis ({filtered.length} records)</span>
          <span>
            Page {currentPage} / {totalPages}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#22252C] bg-[#0E1014] text-[11px] uppercase text-[#6B7280]">
              <tr>
                <th className="px-4 py-2.5">Doc ID</th>
                <th className="px-3 py-2.5">Raw Words</th>
                <th className="px-3 py-2.5">Clean Words</th>
                <th className="px-3 py-2.5">Raw Tokens</th>
                <th className="px-3 py-2.5">Clean Tokens</th>
                <th className="px-3 py-2.5">Brackets</th>
                <th className="px-3 py-2.5">Punctuation</th>
                <th className="px-3 py-2.5">Token Diff</th>
                <th className="px-4 py-2.5">Reduction %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1B1E25]">
              {pageItems.map((r) => {
                const diff =
                  r.raw_token_count !== null && r.cleaned_token_count !== null
                    ? r.raw_token_count - r.cleaned_token_count
                    : null;
                const pct = computeTokenReductionPct(r.raw_token_count, r.cleaned_token_count);
                return (
                  <tr key={r.document_id} className="hover:bg-[#161920]">
                    <td className="px-4 py-2 font-mono text-[#F3F4F6]">{r.document_id}</td>
                    <td className="px-3 py-2 font-mono text-[#9CA3AF]">{r.raw_word_count}</td>
                    <td className="px-3 py-2 font-mono text-[#9CA3AF]">{r.cleaned_word_count}</td>
                    <td className="px-3 py-2 font-mono text-[#D1D5DB]">
                      {r.raw_token_count ?? <span className="text-[#6B7280]">Pending</span>}
                    </td>
                    <td className="px-3 py-2 font-mono text-[#D1D5DB]">
                      {r.cleaned_token_count ?? <span className="text-[#6B7280]">Pending</span>}
                    </td>
                    <td className="px-3 py-2 font-mono text-[#9CA3AF]">{r.bracket_count}</td>
                    <td className="px-3 py-2 font-mono text-[#9CA3AF]">{r.punctuation_count}</td>
                    <td className="px-3 py-2 font-mono text-[#9CA3AF]">
                      {diff === null ? '—' : diff}
                    </td>
                    <td className="px-4 py-2 font-mono text-emerald-400">
                      {pct === null ? '—' : `${pct.toFixed(2)}%`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between border-t border-[#22252C] px-4 py-2.5 text-xs">
          <button
            disabled={currentPage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded border border-[#22252C] px-2.5 py-1 text-[#9CA3AF] hover:text-white disabled:opacity-40"
          >
            Previous
          </button>
          <button
            disabled={currentPage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded border border-[#22252C] px-2.5 py-1 text-[#9CA3AF] hover:text-white disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
};
